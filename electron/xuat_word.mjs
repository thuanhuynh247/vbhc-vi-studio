// electron/xuat_word.mjs — Xuất bản nháp ra một tệp Word (.docx) thật, đúng khổ giấy và lề
// theo Phụ lục I, Nghị định 30/2020/NĐ-CP (khổ A4; lề trên 20-25mm, dưới 20-25mm, trái
// 30-35mm, phải 15-20mm — ở đây lấy trên 25mm, dưới 20mm, trái 30mm, phải 20mm).
// Cùng cấu trúc phần đầu (bảng 2 cột: cơ quan ban hành | quốc hiệu, tiêu ngữ) như hàm
// ban_html() phía renderer dùng để sao chép sang Word, nhưng ở đây sinh thẳng ra tệp
// .docx bằng thư viện "docx" (OOXML thật), không phụ thuộc Word tự diễn giải HTML dán vào.
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  AlignmentType, WidthType, BorderStyle, convertMillimetersToTwip, VerticalAlign,
} from 'docx';

const PHONG = 'Times New Roman';
const CO_CHU = 26; // 13pt (đơn vị nửa điểm của docx)

function doan(text, { dam, nghieng, gachChan, canGiua, canDeu, giaSauPt } = {}) {
  return new Paragraph({
    alignment: canGiua ? AlignmentType.CENTER : (canDeu ? AlignmentType.JUSTIFIED : undefined),
    spacing: { after: (giaSauPt ?? 0) * 20 },
    children: [new TextRun({
      text: String(text ?? ''),
      font: PHONG, size: CO_CHU, bold: !!dam, italics: !!nghieng, underline: gachChan ? {} : undefined,
    })],
  });
}

const KHONG_VIEN = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const O_KHONG_VIEN = { top: KHONG_VIEN, bottom: KHONG_VIEN, left: KHONG_VIEN, right: KHONG_VIEN };

function bangDau(dau) {
  const cq = dau.co_quan || [];
  const traiCon = cq.map((x, i) => doan(x, { dam: i === cq.length - 1, canGiua: true, giaSauPt: i === cq.length - 1 ? 6 : 0 }));
  traiCon.push(doan(dau.so || '', { canGiua: true }));
  const phaiCon = [
    doan(dau.quoc_hieu || '', { dam: true, canGiua: true }),
    doan(dau.tieu_ngu || '', { dam: true, gachChan: true, canGiua: true, giaSauPt: 6 }),
    doan(dau.dia_danh_ngay || '', { nghieng: true, canGiua: true }),
  ];
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: KHONG_VIEN, bottom: KHONG_VIEN, left: KHONG_VIEN, right: KHONG_VIEN, insideHorizontal: KHONG_VIEN, insideVertical: KHONG_VIEN },
    rows: [new TableRow({
      children: [
        new TableCell({ width: { size: 42, type: WidthType.PERCENTAGE }, borders: O_KHONG_VIEN, verticalAlign: VerticalAlign.TOP, children: traiCon }),
        new TableCell({ width: { size: 58, type: WidthType.PERCENTAGE }, borders: O_KHONG_VIEN, verticalAlign: VerticalAlign.TOP, children: phaiCon }),
      ],
    })],
  });
}

// dau: {co_quan:[], so, quoc_hieu, tieu_ngu, dia_danh_ngay} hoặc null (không nhận diện được phần đầu).
// than: toàn bộ phần thân văn bản (chuỗi nhiều dòng) — mỗi dòng không rỗng thành một đoạn.
export async function taoDocxBuffer({ dau, than }) {
  const doanThan = String(than || '').split('\n').filter((x) => x.trim())
    .map((x) => doan(x.trim(), { canDeu: true, giaSauPt: 6 }));
  const noiDung = [];
  if (dau) { noiDung.push(bangDau(dau)); noiDung.push(new Paragraph({ children: [] })); }
  noiDung.push(...(doanThan.length ? doanThan : [doan('')]));

  const tl = new Document({
    sections: [{
      properties: {
        page: {
          size: { width: convertMillimetersToTwip(210), height: convertMillimetersToTwip(297) }, // A4
          margin: {
            top: convertMillimetersToTwip(25), bottom: convertMillimetersToTwip(20),
            left: convertMillimetersToTwip(30), right: convertMillimetersToTwip(20),
          },
        },
      },
      children: noiDung,
    }],
  });
  return Packer.toBuffer(tl);
}

// Gợi ý tên tệp từ số, ký hiệu văn bản (vd "Số: 145/TB-UBND" -> "145-TB-UBND.docx").
export function tenTepGoiY(dau) {
  const so = (dau && dau.so || '').replace(/^Số\s*:?\s*/i, '').trim();
  if (!so) return 'Van-ban.docx';
  return so.replace(/[\\/]+/g, '-').replace(/[<>:"|?*]+/g, '').trim() + '.docx';
}
