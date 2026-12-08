// Cổng Node của phần cần dùng lúc chạy từ scripts/cham_diem.py (chỉ lay_json — trích JSON từ
// chữ mô hình trả về cho ô "Trích thông tin"). Bộ chấm điểm đầy đủ không cần cho ứng dụng.
export function layJson(s) {
  const re = /\{[^{}]*\}/gs;
  let m;
  while ((m = re.exec(s || '')) !== null) {
    try { return JSON.parse(m[0]); } catch { /* thử khớp kế tiếp */ }
  }
  return {};
}
