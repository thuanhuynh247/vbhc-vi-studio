// Cổng Node của scripts/dien_can_cu.py — giao thức 2.1: sau khi mô hình soạn, một bước tất định
// điền số và ngày cho viện dẫn mô hình đã để "…" nếu mô tả khớp ≥60% âm tiết với đúng một văn bản
// trong tư liệu tra cứu của đề đó. Không thêm viện dẫn mới.
import { am } from './tra_cuu.mjs';

const RE = /…\/…\/(NĐ-CP|NQ-CP|QĐ-TTg|TT-[A-ZĐa-z]+)(\s+ngày\s+…)?(\s+(?:của|do)[^;.]{0,50}?(?:về|quy định|sửa đổi|hướng dẫn)([^;.]{10,160}))/g;

export function dien(bai, ds, nguong = 0.6) {
  return bai.replace(RE, (whole, p1, p2, p3, p4) => {
    const mo = new Set(am(p4));
    const diem = ds
      .map((x) => {
        const common = [...mo].filter((w) => new Set(am(x[2])).has(w)).length;
        return [common / Math.max(1, mo.size), x];
      })
      .sort((a, b) => b[0] - a[0]);
    if (!diem.length || diem[0][0] < nguong || (diem.length > 1 && diem[1][0] === diem[0][0])) return whole;
    const [kh, ngay] = diem[0][1];
    const [y, mth, d] = ngay.split('-');
    return `${kh.replace('QĐ-TTG', 'QĐ-TTg')} ngày ${Number(d)}/${Number(mth)}/${y}${p3}`;
  });
}
