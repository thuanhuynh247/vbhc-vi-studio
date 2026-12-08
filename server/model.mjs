// Hai "máy" sinh chữ cho Bàn soạn thảo, cùng giao diện soanNhap()/trichThongTin() như
// ban_soan_thao/loi.py (lớp MayGia và May gốc chạy MLX trên Mac):
//   - MayGia  : chế độ thử, không cần mô hình, chạy được ngay trên mọi máy.
//   - MayThat : chế độ thật, dùng node-llama-cpp (llama.cpp cho Node) với một tệp .gguf do
//               người dùng tự chuẩn bị (gộp adapter mo_hinh/vbhc_v1_8b/ vào Qwen3-8B gốc rồi
//               chuyển GGUF — xem HUONG_DAN_MO_HINH.md). LƯU Ý: phần này chưa chạy thử được
//               trong môi trường dựng dự án (không tải được mô hình gốc ở đây), nên khi có
//               tệp .gguf thật, hãy thử trước ở bước "Soạn nháp" một đề ngắn và so khớp cảm
//               quan với bản demo, trước khi dùng cho việc thật.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Loi, HE, TuChoi, deTrich } from './loi.mjs';
import * as MOC from './moc_khong_mo_hinh.mjs';
import { khoiLap } from './chan_lap.mjs';
import { layJson } from './cham_diem.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const TEN_MO_HINH = 'VBHC v1 8B';
export const GOC_MO_HINH = 'Tinh chỉnh từ Qwen3-8B (Alibaba, giấy phép Apache 2.0), nén GGUF, bộ tinh chỉnh v6 gộp sẵn, giao thức 2.1';

// ---------- chế độ thử: không cần mô hình, trả bản nháp đã công bố khi đề trùng, còn lại trả bản mẫu cố định
export class MayGia extends Loi {
  constructor(opts) {
    super(opts);
    const DA = fs.readFileSync(opts.testDapAnPath, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    const P = new Map();
    for (const l of fs.readFileSync(opts.mauP20Path, 'utf8').trim().split('\n')) {
      const r = JSON.parse(l);
      P.set(r.id, r.tra_loi);
    }
    this.san = new Map();
    for (const d of DA) {
      if (!P.has(d.id)) continue;
      const a = d.dap_an || {};
      if (a.so_ky_hieu_chuan == null || a.ngay_ban_hanh == null) continue;
      this.san.set(JSON.stringify([a.so_ky_hieu_chuan, a.ngay_ban_hanh]), P.get(d.id));
    }
  }
  async soanNhap(loai, coQuan, soKyHieu, ngay, trichYeu, ngoaiPhamVi = false) {
    const cb = this.chuanBiSoan(loai, coQuan, soKyHieu, ngay, trichYeu, ngoaiPhamVi);
    await sleep(400);
    const key = JSON.stringify([cb.truong[2], cb.truong[3]]);
    const tho = this.san.get(key) || `${cb.truong[1].toUpperCase()}\n\nSố: ${cb.truong[2]}\n\n${cb.truong[0].toUpperCase()}\n${cb.truong[4]}\n\n[BẢN MẪU CỦA CHẾ ĐỘ THỬ, KHÔNG PHẢI MÔ HÌNH]\n\nNơi nhận:\n- Như trên;\n- Lưu: VT.`;
    const kq = this.hauXuLy(tho, cb);
    kq.giay = 0.4;
    return kq;
  }
  async trichThongTin(vanBan) {
    if (!(vanBan || '').trim()) throw new TuChoi('Văn bản rỗng.');
    const j = MOC.t3(vanBan);
    return { tho: JSON.stringify(j), truong: j, giay: 0.1 };
  }
}
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

// ---------- chế độ thật: node-llama-cpp + tệp .gguf do người dùng cung cấp
// Qwen3 dùng khuôn ChatML; enable_thinking=false (giống bên MLX) được ép bằng cách tự chèn
// sẵn khối <think></think> rỗng ngay sau "assistant", đúng cách khuôn mẫu Qwen3 làm khi tắt suy luận.
function loiChatMl(de) {
  return `<|im_start|>system\n${HE}<|im_end|>\n<|im_start|>user\n${de}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`;
}

export class MayThat extends Loi {
  constructor(opts) {
    super(opts);
    this.modelPath = opts.modelPath;
    this._khoiTao = null;
  }
  async _damBao() {
    if (this._khoiTao) return this._khoiTao;
    this._khoiTao = (async () => {
      if (!fs.existsSync(this.modelPath)) {
        throw new Error(`Không thấy tệp mô hình: ${this.modelPath}`);
      }
      // Nạp động: node-llama-cpp chỉ cần khi có mô hình thật, tránh buộc người dùng tải
      // ~500MB nhị phân llama.cpp lúc chỉ chạy chế độ thử.
      const { getLlama, LlamaChatSession } = await import('node-llama-cpp');
      const llama = await getLlama();
      this.model = await llama.loadModel({ modelPath: this.modelPath });
      this.context = await this.model.createContext();
      this.LlamaChatSession = LlamaChatSession;
    })();
    return this._khoiTao;
  }
  async _sinh(de, { maxTokens, repeatPenalty, temperature, dungSauMoiDong }) {
    await this._damBao();
    const sequence = this.context.getSequence();
    try {
      let tl = '';
      const prompt = loiChatMl(de);
      const tokens = this.model.tokenize(prompt);
      // Tích luỹ toàn bộ token đã sinh rồi detokenize cả danh sách mỗi lần, thay vì
      // detokenize từng token rời rạc: tokenizer của llama.cpp làm việc ở mức byte UTF-8,
      // nên một ký tự có dấu tiếng Việt (ố, ấ, ồ, ệ...) thường bị tách thành 2-3 token liền
      // nhau. Detokenize một token đứng giữa ranh giới đó sẽ ra chuỗi byte dang dở, sinh ký
      // tự rác hoặc dấu nổi lạc chỗ (vd "Số" + dấu ´ rời, "đấu" tách thành "đâ u"). Detokenize
      // cả mảng cho đúng ranh giới byte, rồi lấy phần mới bằng cách so độ dài.
      const sinhRa = [];
      for await (const token of sequence.evaluate(tokens, {
        temperature: temperature ?? 0.0,
        repeatPenalty: repeatPenalty ? { penalty: repeatPenalty, lastTokens: 64 } : undefined,
        maxTokens,
      })) {
        sinhRa.push(token);
        const truocDo = tl;
        tl = this.model.detokenize(sinhRa);
        const chunk = tl.slice(truocDo.length);
        if (dungSauMoiDong && chunk.includes('\n')) {
          const cat = khoiLap(tl);
          if (cat !== null) { tl = tl.slice(0, cat); break; }
        }
      }
      return tl;
    } finally {
      sequence.dispose();
    }
  }
  async soanNhap(loai, coQuan, soKyHieu, ngay, trichYeu, ngoaiPhamVi = false) {
    const cb = this.chuanBiSoan(loai, coQuan, soKyHieu, ngay, trichYeu, ngoaiPhamVi);
    const t0 = Date.now();
    const tl = await this._sinh(cb.loi_yeu_cau, { maxTokens: 1800, repeatPenalty: 1.1, temperature: 0.0, dungSauMoiDong: true });
    const kq = this.hauXuLy(tl, cb);
    kq.giay = Math.round((Date.now() - t0) / 100) / 10;
    return kq;
  }
  async trichThongTin(vanBan) {
    if (!(vanBan || '').trim()) throw new TuChoi('Văn bản rỗng.');
    const t0 = Date.now();
    const tho = await this._sinh(deTrich(vanBan), { maxTokens: 320, temperature: 0.0 });
    const j = layJson(tho);
    const du = j && ['so_ky_hieu', 'ngay_ban_hanh', 'loai_van_ban', 'trich_yeu'].every((k) => k in j);
    return { tho, truong: du ? { so_ky_hieu: j.so_ky_hieu, ngay_ban_hanh: j.ngay_ban_hanh, loai_van_ban: j.loai_van_ban, trich_yeu: j.trich_yeu } : null, giay: Math.round((Date.now() - t0) / 100) / 10 };
  }
}
