// Cổng Node của scripts/the_thuc_nd30.py — bộ luật thể thức NĐ 30/2020/NĐ-CP (Điều 8, Phụ lục I)
// kiểm được trên VĂN BẢN CHỮ. Chỉ kiểm thành phần thể thức có mặt và đúng mẫu.
export function nfc(s) { return (s || '').normalize('NFC'); }
export function khongDau(s) {
  const d = s.replace(/Đ/g, 'D').replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
  return d.toUpperCase();
}
export const CO_TEN_LOAI = {
  'Thông báo': 'THONG BAO', 'Quyết định (cá biệt)': 'QUYET DINH', 'Công điện': 'CONG DIEN', 'Chỉ thị': 'CHI THI',
  'Nghị quyết (cá biệt)': 'NGHI QUYET', 'Kế hoạch': 'KE HOACH', 'Báo cáo': 'BAO CAO', 'Hướng dẫn': 'HUONG DAN',
};
export function chu(s) { return khongDau(s).replace(/[^A-Z0-9]/g, ''); }
export function duTrang(d) { return d.tong_so_trang == null || (d.trang_da_boc || []).length >= (d.tong_so_trang || 0); }
export const KXD = 'KXĐ'; // không xác định được

export function L01(t) { return chu(t.slice(0, 1500)).includes('CONGHOAXAHOICHUNGHIAVIETNAM') ? null : 'Thiếu Quốc hiệu'; }
export function L02(t) { return chu(t.slice(0, 1500)).includes('DOCLAPTUDOHANHPHUC') ? null : 'Thiếu hoặc sai Tiêu ngữ'; }
export function L03(t) { return /S[ốôóồo]\s*[:;]/i.test(t.slice(0, 2000)) ? null : 'Thiếu dòng "Số:"'; }
export function L04(t, d) {
  const k = d.so_ky_hieu_chuan;
  const X = '[A-Za-zĐđ0-9&.]+';
  if (d.loai_van_ban === 'Công văn') {
    return new RegExp(`^\\d+/${X}(-${X})*$`).test(k) ? null : `Ký hiệu công văn không theo mẫu số/CQ-ĐV: ${k}`;
  }
  return new RegExp(`^\\d+/[A-ZĐ]{2,6}-${X}(-${X})*$`).test(k) ? null : `Ký hiệu không theo mẫu số/TL-CQ: ${k}`;
}
export function vungDau(t) {
  const ls = t.slice(0, 3000).split('\n');
  let i0 = ls.findIndex((l) => chu(l).includes('DOCLAP') || chu(l).includes('HANHPHUC'));
  if (i0 < 0) i0 = 0;
  const out = ls.slice(0, i0 + 1);
  let n = 0;
  for (const l of ls.slice(i0 + 1)) {
    out.push(l);
    if (l.trim()) n += 1;
    if (n >= 6) break;
  }
  return out.join('\n');
}
export function L05(t) {
  return /ng[aà]y.{0,8}?th[aáả]ng.{0,8}?n[aăãầ]m\s*\d{4}/i.test(vungDau(t)) ? null : 'Thiếu dòng địa danh, ngày tháng năm ở phần đầu';
}
export function L06(t, d) {
  const ten = CO_TEN_LOAI[d.loai_van_ban];
  if (!ten) return null;
  const T = ten.replace(/ /g, '');
  for (const l of t.slice(0, 3000).split('\n')) {
    const c = chu(l);
    if (l.trim() && c.length <= 40 && (c.startsWith(T) || c.endsWith(T))) {
      const chuCai = [...l].filter((x) => /[A-Za-zÀ-ỹĐđ]/.test(x));
      const hoa = chuCai.filter((x) => x === x.toUpperCase() && x !== x.toLowerCase()).length;
      if (chuCai.length === 0 || hoa >= 0.8 * chuCai.length) return null;
    }
  }
  return `Thiếu dòng tên loại viết hoa (${d.loai_van_ban})`;
}
export function L07(t, d) {
  if (d.loai_van_ban !== 'Công văn') return null;
  return /V\s*[/⁄]\s*[vVwW]|Về việc/.test(t.slice(0, 2500)) ? null : 'Công văn thiếu trích yếu "V/v"';
}
export function L08(t, d) {
  if (d.loai_van_ban !== 'Công văn') return null;
  return chu(t.slice(0, 3500)).includes('KINHGUI') ? null : 'Công văn thiếu "Kính gửi"';
}
export function L09(t, d) {
  if (/N[ơo]i\s*nh[ậa]n/i.test(t)) return null;
  return duTrang(d) ? 'Thiếu "Nơi nhận"' : KXD;
}
export function L10(t, d) {
  if (/L[ưu]u\s*:?\s*(VT|V[ăa]n th[ưu])/i.test(t)) return null;
  return duTrang(d) ? 'Nơi nhận thiếu "Lưu: VT"' : KXD;
}
export function L11(t, d) {
  const sau = t.slice(Math.floor(t.length / 3));
  if (/\b(TM|KT|TL|TUQ)\s*\.|TH[ỦU]\s*T[ƯU][ỚO]NG|CH[ỦU]\s*T[ỊI]CH|B[ỘO]\s*TR[ƯU][ỞO]NG|GI[ÁA]M\s*[ĐD][ỐO]C|CH[ỦU]\s*NHI[ỆE]M|TR[ƯU][ỞO]NG|T[ƯU]\s*L[ỆE]NH/.test(sau)) return null;
  return duTrang(d) ? 'Thiếu quyền hạn, chức vụ người ký' : KXD;
}
export function L12(t, d) {
  if (/[/⁄]\s*\.(?!\w)/.test(t)) return null;
  return duTrang(d) ? 'Thiếu dấu kết thúc nội dung "./."' : KXD;
}
export const LUAT = {
  L01: [L01, 'Quốc hiệu', 'PL I Phần I mục II.1'],
  L02: [L02, 'Tiêu ngữ', 'PL I Phần I mục II.1.b'],
  L03: [L03, 'Có dòng Số', 'PL I Phần I mục II.3.c'],
  L04: [L04, 'Cấu trúc ký hiệu', 'PL I Phần I mục II.3.b'],
  L05: [L05, 'Địa danh, thời gian', 'PL I Phần I mục II.4.b'],
  L06: [L06, 'Tên loại', 'PL I Phần I mục II.5.b'],
  L07: [L07, 'Trích yếu công văn', 'PL I Phần I mục II.5.b'],
  L08: [L08, 'Kính gửi', 'PL I Phần I mục II.9'],
  L09: [L09, 'Nơi nhận', 'PL I Phần I mục II.9'],
  L10: [L10, 'Lưu VT', 'PL I Phần I mục II.9.d'],
  L11: [L11, 'Quyền hạn, chức vụ người ký', 'PL I Phần I mục II.7.b'],
  L12: [L12, 'Kết thúc nội dung', 'CHƯA XÁC MINH: không tìm thấy trong Phụ lục I; có thể chỉ là mẫu trình bày'],
};
export function kiem(d) {
  const t = nfc(d.text);
  const out = {};
  for (const [k, [f]] of Object.entries(LUAT)) out[k] = f(t, d);
  return out;
}
