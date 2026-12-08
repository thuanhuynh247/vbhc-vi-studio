// Cổng Node của scripts/moc_khong_mo_hinh.py — dùng để đọc mã lỗi T2 từ văn bản mà không cần mô hình
// (máy giả MayGia dùng để "đọc" số ký hiệu/loại văn bản khi so khớp đề thử).
import * as v1 from './the_thuc_nd30.mjs';
import * as v2 from './the_thuc_nd30_v2.mjs';

const TL_NGUOC = Object.fromEntries(Object.entries(v2.TL).map(([k, v]) => [v, k]));
export const M = {
  L01: 'quoc_hieu_viet_tat', L13: 'tieu_ngu_hoa_sai', L03: 'so_thieu_hai_cham', L14: 'ky_hieu_dao',
  L05: 'ngay_dang_so', L15: 'ngay_thieu_so_0', L06: 'ten_loai_viet_thuong', L07: 'cong_van_thieu_trich_yeu',
  L09: 'thieu_noi_nhan', L10: 'luu_sai', L12: 'thieu_ket_thuc',
};
export function ma(t) {
  const m = v1.vungDau(t).match(/S[ốô]\s*:?\s*(\d+[a-z]?\s*\/\s*[A-Za-zĐđ0-9&.\-]+)/);
  return m ? m[1].replace(/\s+/g, '') : '';
}
export function loai(code) {
  const p = code.split('/').slice(1).join('/').split('-');
  if (p.length && TL_NGUOC[p[0]]) return [TL_NGUOC[p[0]], false];
  if (p.length > 1 && TL_NGUOC[p[p.length - 1]]) return [TL_NGUOC[p[p.length - 1]], true];
  return ['Công văn', false];
}
const THU_TU_T2 = ['L01', 'L13', 'L03', 'L05', 'L15', 'L06', 'L07', 'L09', 'L10', 'L12', 'L14'];
export function t2(t) {
  const code = ma(t);
  const [lo, dao] = loai(code);
  if (dao) return 'ky_hieu_dao';
  const k = v2.kiem({ text: t, so_ky_hieu_chuan: code || '0/X', loai_van_ban: lo });
  for (const L of THU_TU_T2) {
    if (k[L] && k[L] !== v1.KXD) return M[L];
  }
  return 'KHONG_LOI';
}
export function t3(t) {
  const code = ma(t);
  const [lo] = loai(code);
  const vd = v1.vungDau(t);
  const m = vd.match(/ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/);
  const ng = m ? `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}` : '';
  let ty = '';
  if (lo === 'Công văn') {
    const m2 = t.slice(0, 2500).match(/(V\s*\/\s*v[^\n]*(?:\n[^\n]{3,60}){0,4}?)\n\s*\n/);
    ty = m2 ? m2[1] : '';
  } else {
    const ten = lo.split(' (')[0].toUpperCase();
    const re = new RegExp('^\\s*' + ten + '\\s*\\n((?:[^\\n]+\\n){1,4}?)\\s*\\n', 'm');
    const m2 = t.slice(0, 3000).match(re);
    ty = m2 ? m2[1] : '';
  }
  return { so_ky_hieu: code, ngay_ban_hanh: ng, loai_van_ban: lo, trich_yeu: ty.replace(/\s+/g, ' ').trim() };
}
