// Cổng Node của scripts/the_thuc_nd30_v2.py — bản 2: thêm 3 luật (hoa/thường Tiêu ngữ,
// chữ viết tắt tên loại trong ký hiệu, số 0 trong ngày tháng).
import { nfc, LUAT as _L1 } from './the_thuc_nd30.mjs';

export const TL = {
  'Thông báo': 'TB', 'Quyết định (cá biệt)': 'QĐ', 'Công điện': 'CĐ', 'Chỉ thị': 'CT',
  'Nghị quyết (cá biệt)': 'NQ', 'Kế hoạch': 'KH', 'Báo cáo': 'BC', 'Hướng dẫn': 'HD',
};

export function L13(t) {
  const m = t.slice(0, 1500).match(/Độc\s+[Ll]ập\s*[-–—]\s*Tự\s+[Dd]o\s*[-–—]\s*Hạnh\s+[Pp]húc/);
  return m && /Lập|Do\b|Phúc/.test(m[0]) ? 'Tiêu ngữ viết hoa sai (đúng: Độc lập - Tự do - Hạnh phúc)' : null;
}
export function L14(t, d) {
  const tl = TL[d.loai_van_ban];
  if (!tl) return null;
  const m = d.so_ky_hieu_chuan.match(/^\d+\/([A-ZĐ]+)-.+$/);
  return m && m[1] === tl ? null : `Ký hiệu không mang chữ viết tắt tên loại ${tl}: ${d.so_ky_hieu_chuan}`;
}
export function L15(t) {
  const m = t.slice(0, 2500).match(/ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+\d{4}/);
  if (!m) return null;
  const dd = m[1], mm = m[2];
  return ((dd.length === 1 && Number(dd) < 10) || (mm.length === 1 && Number(mm) < 3)) ? `Ngày tháng thiếu số 0 ở trước: ${m[0]}` : null;
}
export const LUAT = { ..._L1, L13: [L13, 'Hoa thường của Tiêu ngữ', 'PL I Phần I mục II.1.b'], L14: [L14, 'Chữ viết tắt tên loại trong ký hiệu', 'PL I Phần I mục II.3.b'], L15: [L15, 'Số 0 trong ngày tháng', 'PL I Phần I mục II.4.b'] };
export function kiem(d) {
  const t = nfc(d.text);
  const out = {};
  for (const [k, [f]] of Object.entries(LUAT)) out[k] = f(t, d);
  return out;
}
