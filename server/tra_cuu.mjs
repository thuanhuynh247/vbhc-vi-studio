// Cổng Node của scripts/tra_cuu.py — bộ tra cứu cho giao thức 2.0: lời yêu cầu soạn văn bản kèm
// "tư liệu tra cứu" (văn bản quy phạm trung ương gần trích yếu + bộ máy nhà nước tại ngày ban hành).
import * as KT from './kiem_trung_thuc.mjs';
import * as SOT from './sot_bo_may.mjs';

const QP = /^(\d{1,4})\/(\d{4})\/(NĐ-CP|NQ-CP|QĐ-TTG|QH1[45]|UBTVQH1[45]|TT-[A-ZĐ]+|TTLT-[A-ZĐ-]+)$/;
const TEN_LOAI = {
  'NĐ-CP': ['Nghị định', 'Chính phủ'], 'NQ-CP': ['Nghị quyết', 'Chính phủ'], 'QĐ-TTG': ['Quyết định', 'Thủ tướng Chính phủ'],
  QH14: ['Luật/Nghị quyết', 'Quốc hội'], QH15: ['Luật/Nghị quyết', 'Quốc hội'],
  UBTVQH14: ['Nghị quyết', 'Ủy ban Thường vụ Quốc hội'], UBTVQH15: ['Nghị quyết', 'Ủy ban Thường vụ Quốc hội'],
};
const DUNG = new Set('của và về việc các một những này đó cho tại với đối là được đã có theo trong từ đến năm ngày tháng vv'.split(' '));

export function am(s) {
  const w = (s.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || []).filter((x) => !DUNG.has(x) && !/^\d+$/.test(x) && x.length > 1);
  const bigram = [];
  for (let i = 0; i < w.length - 1; i++) bigram.push(w[i] + '_' + w[i + 1]);
  return w.concat(bigram);
}

export let SOT_BAN = 'v0';

export class TraCuu {
  constructor({ chiMucDuongDan, dongVienDan, soTBan } = {}) {
    if (soTBan) SOT_BAN = soTBan;
    const I = KT.napChiMuc(chiMucDuongDan);
    this.vb = [];
    for (const [kh, ds] of I.entries()) {
      const m = QP.exec(kh);
      if (!m) continue;
      for (const [ngay, ty] of ds) if (ngay && ty) this.vb.push([kh, ngay, ty, am(ty)]);
    }
    this.df = new Map();
    for (const v of this.vb) for (const w of new Set(v[3])) this.df.set(w, (this.df.get(w) || 0) + 1);
    this.N = this.vb.length;
    this.tb = this.vb.reduce((s, v) => s + v[3].length, 0) / Math.max(1, this.N);
    this.ngay = new Map();
    for (const [kh, ngay, ty] of this.vb) if (!this.ngay.has(kh)) this.ngay.set(kh, [ngay, ty]);
    this.lang = [];
    if (dongVienDan && dongVienDan.length) {
      for (const r of dongVienDan) this.lang.push([am(r.trich_yeu), r.vien_dan]);
      this.df2 = new Map();
      for (const [w] of this.lang) for (const x of new Set(w)) this.df2.set(x, (this.df2.get(x) || 0) + 1);
      this.tb2 = this.lang.reduce((s, [w]) => s + w.length, 0) / Math.max(1, this.lang.length);
    }
  }
  _bm25(q, w, df, N, tb) {
    const tf = new Map();
    for (const x of w) tf.set(x, (tf.get(x) || 0) + 1);
    let s = 0.0;
    for (const t of q) {
      if (tf.has(t)) {
        const dfT = df.get(t) || 0;
        const idf = Math.log(1 + (N - dfT + 0.5) / (dfT + 0.5));
        s += idf * tf.get(t) * 2.2 / (tf.get(t) + 1.2 * (0.25 + 0.75 * w.length / tb));
      }
    }
    return s;
  }
  tim(truyVan, truocNgay, k_ = 8, { langGieng = 30, boTrichYeu = null } = {}) {
    const q = new Set(am(truyVan));
    const diem = new Map();
    if (this.lang.length) {
      const bo = boTrichYeu ? am(boTrichYeu) : null;
      const boKey = bo ? JSON.stringify(bo) : null;
      const gan = this.lang
        .filter(([w]) => (boKey ? JSON.stringify(w) !== boKey : true))
        .map(([w, vd]) => [this._bm25(q, w, this.df2, this.lang.length, this.tb2), vd])
        .sort((a, b) => b[0] - a[0])
        .slice(0, langGieng);
      for (const [s, vd] of gan) {
        for (const kh of vd) {
          if (this.ngay.has(kh) && this.ngay.get(kh)[0] < truocNgay) diem.set(kh, (diem.get(kh) || 0) + s);
        }
      }
    }
    const top = [...diem.entries()].sort((a, b) => b[1] - a[1]).slice(0, k_);
    let kq = top.map(([kh]) => [kh, ...this.ngay.get(kh)]);
    if (kq.length >= k_) return kq;
    const seen = new Set(kq.map((x) => x[0]));
    for (const x of this._timTuVung(q, truocNgay, k_ * 2)) {
      if (!seen.has(x[0])) { kq.push(x); seen.add(x[0]); }
      if (kq.length === k_) break;
    }
    return kq;
  }
  _timTuVung(q, truocNgay, k_) {
    const out = [];
    for (const [kh, ngay, ty, w] of this.vb) {
      if (ngay >= truocNgay) continue;
      const s = this._bm25(q, w, this.df, this.N, this.tb);
      if (s > 0) out.push([s, kh, ngay, ty]);
    }
    out.sort((a, b) => (b[0] - a[0]) || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0));
    const seen = new Set(), kq = [];
    for (const [, kh, ngay, ty] of out) {
      if (seen.has(kh)) continue;
      seen.add(kh); kq.push([kh, ngay, ty]);
      if (kq.length === k_) break;
    }
    return kq;
  }
}

function boMay(ngay) {
  const d = [
    `- Các bộ: ${SOT.bo(ngay).join(', ')}.`,
    `- Cơ quan ngang bộ: ${SOT.ngangBo(ngay).join(', ')}.`,
  ];
  const ttg = SOT.thuTuong(ngay);
  if (ttg && (SOT_BAN !== 'v0' || ngay < '2026-01-01')) d.push(`- Thủ tướng Chính phủ: ${ttg}.`);
  if (SOT_BAN !== 'v0' && SOT.phoThuTuong(ngay).length) d.push(`- Phó Thủ tướng Chính phủ: ${SOT.phoThuTuong(ngay).join(', ')}.`);
  d.push('- Chính quyền địa phương: ' + SOT.capChinhQuyen(ngay) + '.');
  if (!['v0', 'v1'].includes(SOT_BAN) && ngay >= '2025-07-01') d.push(`- Thành phố trực thuộc trung ương: ${SOT.thanhPhoTw(ngay).join(', ')}.`);
  if (SOT.tinh34(ngay).length) d.push(`- 34 đơn vị hành chính cấp tỉnh: ${SOT.tinh34(ngay).join(', ')}.`);
  return d.join('\n');
}

function dongVb(kh, ngay, ty) {
  const m = QP.exec(kh);
  const [so, nam, ky] = [m[1], m[2], m[3]];
  const [loai, cq] = TEN_LOAI[ky] || ['Thông tư', 'Bộ trưởng'];
  const [y, mth, d] = ngay.split('-');
  ty = ty.trim();
  if (ty.length > 180) ty = ty.slice(0, 177).replace(/\s+\S*$/, '') + '…';
  return `- ${loai} số ${kh.replace('QĐ-TTG', 'QĐ-TTg')} ngày ${String(Number(d)).padStart(2, '0')}/${String(Number(mth)).padStart(2, '0')}/${y} của ${cq}: ${ty}`;
}

const RE_DE = /Ngày ban hành: ngày (\d{1,2}) tháng (\d{1,2}) năm (\d{4})\n- Trích yếu nội dung: (.*)\n/s;
const diaDa = { ds: [] };
/** Thêm tư liệu tra cứu vào lời yêu cầu T1 (giao thức 2.0). Trả về đề đã làm giàu; kết quả tra cứu nằm ở diaDa.ds. */
export function lamGiauDe(de, tc, k_ = 8, { boChinhNo = false } = {}) {
  const m = RE_DE.exec(de);
  if (!m) return de;
  const ngay = `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
  const loaiM = de.match(/loại "([^"]+)"/);
  const loai = loaiM ? loaiM[1] : '';
  const ds = tc.tim(m[4] + ' ' + loai, ngay, k_, { boTrichYeu: boChinhNo ? m[4] : null });
  diaDa.ds = ds;
  const tl = '\n\nTư liệu tra cứu (chỉ viện dẫn văn bản có trong danh sách này; văn bản khác thì để "…" cho số và ngày):\n'
    + (ds.length ? ds.map((x) => dongVb(...x)).join('\n') : '- (không tìm được văn bản phù hợp)')
    + '\nBộ máy tại ngày ban hành:\n' + boMay(ngay);
  return de.replace('\nViết đủ các thành phần', tl + '\nViết đủ các thành phần');
}
export function dsTraCuuGanNhat() { return diaDa.ds; }
