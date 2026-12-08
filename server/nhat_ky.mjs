// Cổng Node của ban_soan_thao/nhat_ky.py — sổ nhật ký của Bàn soạn thảo: một tệp JSONL trong máy,
// không gửi đi đâu. Mức sửa = 1 − tỷ lệ giống nhau theo từ giữa bản nháp và bản chốt.
import fs from 'node:fs';
import path from 'node:path';
import { seqRatio } from './seq_ratio.mjs';

export function mucSua(a, b) {
  const wa = (a || '').match(/\S+/g) || [];
  const wb = (b || '').match(/\S+/g) || [];
  if (!wa.length && !wb.length) return 0.0;
  return Math.round((1 - seqRatio(wa, wb)) * 10000) / 10000;
}
function tomTat(p) {
  const d = p.dau_vao || {};
  if (p.o === 'soan') return `${d.so_ky_hieu || ''} · ${d.trich_yeu || ''}`.slice(0, 160);
  try {
    const t = JSON.parse(p.ban_nhap || '');
    return `${t.so_ky_hieu || ''} · ${t.trich_yeu || ''}`.slice(0, 160);
  } catch {
    return 'Văn bản dán, ' + String((d.van_ban || '').length) + ' ký tự';
  }
}
function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}
export class NhatKy {
  constructor(thuMuc) {
    fs.mkdirSync(thuMuc, { recursive: true });
    this.f = path.join(thuMuc, 'nhat_ky.jsonl');
  }
  ghi(rec) {
    const r = { ...rec, luc: new Date().toISOString().slice(0, 19) };
    fs.appendFileSync(this.f, JSON.stringify(r) + '\n', 'utf8');
  }
  _docDong() {
    if (!fs.existsSync(this.f)) return [];
    return fs.readFileSync(this.f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  }
  phien() {
    const P = new Map();
    for (const r of this._docDong()) {
      if (r.su_kien === 'tu_choi') continue;
      if (!P.has(r.id)) P.set(r.id, { id: r.id });
      const p = P.get(r.id);
      if (r.su_kien === 'tao') {
        for (const k of ['o', 'dau_vao', 'can_cu_dua', 'ban_nhap', 'co', 'sach', 'thoi_gian']) p[k] = r[k];
        p.luc_tao = r.luc;
      } else {
        p.ban_chot = r.ban_chot; p.muc_sua = r.muc_sua; p.giay_sua = r.giay_sua; p.luc_chot = r.luc;
      }
    }
    return [...P.values()];
  }
  tuChoi() {
    return this._docDong().filter((r) => r.su_kien === 'tu_choi');
  }
  thongKe() {
    const P = this.phien();
    const C = P.filter((p) => 'ban_chot' in p);
    const tk = (o) => {
      const X = P.filter((p) => p.o === o);
      const Y = X.filter((p) => 'ban_chot' in p);
      return {
        phien: X.length, da_chot: Y.length,
        muc_sua_trung_vi: Y.length ? Math.round(median(Y.map((p) => p.muc_sua)) * 10000) / 10000 : null,
        giu_nguyen: Y.filter((p) => p.muc_sua === 0).length,
        thoi_gian_trung_vi: X.length ? Math.round(median(X.map((p) => p.thoi_gian)) * 10) / 10 : null,
      };
    };
    const SAU_MUC = ['dau_vao', 'can_cu_dua', 'ban_nhap', 'co', 'ban_chot', 'thoi_gian'];
    return {
      soan: tk('soan'), trich: tk('trich'), tu_choi: this.tuChoi().length,
      du_sau_muc: C.filter((p) => SAU_MUC.every((k) => k in p && p[k] != null)).length, da_chot: C.length,
      gan_day: P.slice(-30).reverse().map((p) => ({
        id: p.id, o: p.o, luc_tao: p.luc_tao, sach: p.sach, thoi_gian: p.thoi_gian, muc_sua: p.muc_sua,
        so_co: (p.co || []).length, tom_tat: tomTat(p),
      })),
    };
  }
}
