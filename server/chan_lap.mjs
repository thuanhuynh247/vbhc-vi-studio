// Cổng Node của scripts/chan_lap.py — chặn lặp nguyên khối khi sinh văn bản (giao thức 1.3, QĐ-14).
function chuan(x) {
  return x.trim().toLowerCase().replace(/^\s*(\d+|[a-zđ])[.)]\s*/, '').replace(/\s+/g, ' ');
}
/** Trả về vị trí cắt nếu đoạn hoàn chỉnh cuối cùng trùng một đoạn trước; null nếu chưa lặp. */
export function khoiLap(vanBan) {
  const phan = vanBan.split(/(\n\s*\n)/);
  const doan = phan.filter((_, i) => i % 2 === 0);
  if (doan.length < 3) return null;
  const xong = doan.slice(0, -1);
  const cuoi = chuan(xong[xong.length - 1]);
  if (cuoi.length >= 60 && new Set(xong.slice(0, -1).map(chuan)).has(cuoi)) {
    return phan.slice(0, 2 * (xong.length - 1)).join('').length;
  }
  return null;
}
