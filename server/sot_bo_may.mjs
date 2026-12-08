// Cổng Node của scripts/sot_bo_may.py — đọc sổ SOT bộ máy nhà nước theo thời điểm (data/sot/bo_may.json).
// Mọi hàm cần tên bộ, Thủ tướng, cấp chính quyền, tỉnh theo ngày đều đọc từ đây.
import fs from 'node:fs';
import path from 'node:path';

let SO = null;
let SO_PATH = null;

export function docSo(duongDan) {
  if (duongDan) SO_PATH = duongDan;
  if (SO === null || duongDan) SO = JSON.parse(fs.readFileSync(SO_PATH, 'utf8'));
  return SO;
}
export function datDuongDan(p) { SO_PATH = p; SO = null; }

function con(r, ngay) { return (r.tu == null || r.tu <= ngay) && (r.den == null || ngay <= r.den); }
function loc(loai, ngay) { return docSo().ban_ghi.filter((r) => r.loai === loai && con(r, ngay)); }
function xep(loai, ngay) {
  const k = ngay >= '2025-03-01' ? 'moi' : 'cu';
  return loc(loai, ngay).sort((a, b) => a.thu_tu[k] - b.thu_tu[k]).map((r) => r.ten);
}
export function bo(ngay) { return xep('bo', ngay); }
export function ngangBo(ngay) { return xep('co_quan_ngang_bo', ngay); }
export function thuTuong(ngay) { const t = loc('thu_tuong', ngay); return t.length ? t[0].ten : null; }
export function phoThuTuong(ngay) { return loc('pho_thu_tuong', ngay).map((r) => r.ten); }
export function capChinhQuyen(ngay) { return loc('cap_chinh_quyen', ngay)[0].ten; }
export function tinh34(ngay) { return loc('tinh_34', ngay).map((r) => r.ten); }
export function thanhPhoTw(ngay) { return loc('thanh_pho_tw', ngay).map((r) => r.ten); }
export function tinhDaLenThanhPho(ngay) {
  return docSo().ban_ghi.filter((r) => r.loai === 'thanh_pho_tw' && r.tu && r.tu >= '2026-01-01' && ngay >= r.tu).map((r) => r.ten);
}
export function nhiemKyThuTuong() {
  return docSo().ban_ghi.filter((r) => r.loai === 'thu_tuong').map((r) => [r.ten, r.tu, r.den]);
}
export function tenBoDaDoi(ngay) {
  const out = [];
  for (const r of docSo().ban_ghi) {
    if ((r.loai === 'bo' || r.loai === 'co_quan_ngang_bo') && r.den && ngay > r.den) {
      const tien = r.loai === 'bo' ? 'Bộ ' : '';
      out.push(...[r.ten, ...(r.bien_the || [])].map((x) => tien + x));
    }
  }
  return out;
}
export function tinhCu(ngay) {
  return docSo().ban_ghi.filter((r) => r.loai === 'tinh_cu' && r.den && ngay > r.den).map((r) => r.ten);
}
