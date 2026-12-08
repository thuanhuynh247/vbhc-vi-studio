// Cổng Node của ban_soan_thao/loi.py — lõi của Bàn soạn thảo VBHC (không cần mô hình: tra cứu
// trước khi viết, điền và kiểm sau khi viết). Nguyên bản (Python, chạy qua MLX trên Mac) của
// nclamvn/vbhc-benchmark — xem NOTICE.md ở gốc dự án này để biết đầy đủ nguồn gốc và giấy phép.
import * as traCuu from './tra_cuu.mjs';
import * as dienCanCu from './dien_can_cu.mjs';
import * as chanLap from './chan_lap.mjs';
import * as KT from './kiem_trung_thuc.mjs';
import * as v1 from './the_thuc_nd30.mjs';
import * as v2 from './the_thuc_nd30_v2.mjs';
import * as MOC from './moc_khong_mo_hinh.mjs';
import * as SOT from './sot_bo_may.mjs';

export const HE = 'Bạn là trợ lý soạn thảo và rà soát văn bản hành chính Việt Nam theo Nghị định 30/2020/NĐ-CP.';
export const LOAI_SOAN = ['Công văn', 'Thông báo', 'Quyết định (cá biệt)', 'Công điện'];
export const LOAI_CHUA = {
  'Chỉ thị': 'v6 chưa học loại này',
  'Kế hoạch': 'v6 chưa học loại này, v7 chưa qua cổng (M9)',
  'Báo cáo': 'v6 chưa học loại này, v7 chưa qua cổng (M9)',
  'Tờ trình': 'chưa có dữ liệu huấn luyện (bỏ khỏi phạm vi M8 vì thiếu nguồn công khai)',
};
export const LOAI_TRICH = ['Công văn', 'Thông báo', 'Quyết định (cá biệt)', 'Công điện', 'Chỉ thị'];
const MOC_ND30 = '2020-03-05';
export const TEN_LOI = {
  KHONG_LOI: 'không có lỗi nào trong danh sách', quoc_hieu_viet_tat: 'Quốc hiệu viết tắt hoặc thiếu', tieu_ngu_hoa_sai: 'Tiêu ngữ viết hoa sai',
  so_thieu_hai_cham: 'Dòng số, ký hiệu thiếu dấu hai chấm sau chữ Số', ky_hieu_dao: 'Ký hiệu đảo thứ tự tên loại và cơ quan',
  ngay_dang_so: 'Ngày ban hành viết dạng số thay vì "ngày ... tháng ... năm ..."', ngay_thieu_so_0: 'Ngày dưới 10 hoặc tháng 1, 2 thiếu số 0 ở trước',
  ten_loai_viet_thuong: 'Tên loại văn bản không viết hoa', cong_van_thieu_trich_yeu: 'Công văn thiếu trích yếu V/v', thieu_noi_nhan: 'Thiếu mục Nơi nhận',
  luu_sai: 'Mục lưu không ghi "Lưu: VT"', thieu_ket_thuc: 'Nội dung không kết thúc bằng "./."',
};
const THU_TU = ['L01', 'L13', 'L03', 'L05', 'L15', 'L06', 'L07', 'L09', 'L10', 'L12', 'L14'];
const GIAI_THICH = {
  khong_co: 'nghị định này không có trong chỉ mục', sai_ngay: 'ngày ghi không khớp ngày ban hành thật',
  sau_ngay_van_ban: 'văn bản được dẫn ban hành sau ngày của văn bản đang soạn', sai_noi_dung: 'mô tả không khớp trích yếu thật',
  khong_kiem_duoc: 'máy không kiểm được, người soát',
};

// ---------- phần đầu văn bản: tách khối tên cơ quan khỏi khối quốc hiệu, tiêu ngữ (chỉ để trình bày)
const RE_QH = /CỘNG\s+H(?:OÀ|ÒA)\s+XÃ\s+HỘI\s+CHỦ\s+NGHĨA\s+VIỆT\s+NAM/i;
const RE_TN = /Độc\s+lập\s*[-–—]\s*Tự\s+do\s*[-–—]\s*Hạnh\s+phúc/i;
const RE_SO = /Số\s*:\s*\d+[a-z]?\s*\/\s*[^\s,;]+/;
const RE_DDN = /\S[^\n]*?,\s*ngày\s+\d{1,2}\s+tháng\s+\d{1,2}\s+năm\s+\d{4}/;

export function tachPhanDau(vanBan) {
  const D = vanBan.split('\n');
  const i0 = D.findIndex((d) => d.trim());
  if (i0 < 0 || !RE_QH.test(D[i0])) return null;
  let it = -1;
  for (let i = i0; i < Math.min(i0 + 3, D.length); i++) if (RE_TN.test(D[i])) { it = i; break; }
  if (it < 0) return null;
  let iso = -1;
  for (let i = it; i < Math.min(it + 5, D.length); i++) if (RE_SO.test(D[i])) { iso = i; break; }
  if (iso < 0) return null;
  let ing = -1;
  for (let i = it; i < Math.min(iso + 3, D.length); i++) if (RE_DDN.test(D[i].replace(RE_TN, ''))) { ing = i; break; }
  const ic = Math.max(iso, ing >= 0 ? ing : iso);
  const trai = [];
  const r = { quoc_hieu: '', tieu_ngu: '', dia_danh_ngay: '', so: '' };
  for (let i = i0; i <= ic; i++) {
    let d = D[i];
    for (const [khoa, mau] of [['quoc_hieu', RE_QH], ['tieu_ngu', RE_TN], ['so', RE_SO]]) {
      const m = mau.exec(d);
      if (m && !r[khoa]) { r[khoa] = m[0].replace(/\s+/g, ' ').trim(); d = d.slice(0, m.index) + '\x00' + d.slice(m.index + m[0].length); }
    }
    let m2 = null;
    if (!r.dia_danh_ngay) m2 = RE_DDN.exec(d.replace(/\x00/g, ' ').trim());
    if (m2) { r.dia_danh_ngay = m2[0].replace(/\s+/g, ' ').trim(); d = d.replace(m2[0], '\x00'); }
    for (let manh of d.split('\x00')) {
      manh = manh.replace(/[—–_-]{3,}/g, ' ').trim().replace(/^[ \t:`']+|[ \t:`']+$/g, '');
      if (manh.length >= 2) trai.push(manh.replace(/\s+/g, ' '));
    }
  }
  if (!trai.length || trai.length > 3 || !r.so || trai.some((x) => x.length > 90)) return null;
  const dau = D.slice(0, ic + 1).join('\n') + (ic + 1 < D.length ? '\n' : '');
  const con = vanBan.slice(dau.length);
  const noiMatch = con.match(/^\n*/);
  const noi = noiMatch ? noiMatch[0] : '';
  return { ...r, co_quan: trai, dau_tho: dau, noi };
}

export class TuChoi extends Error {}

// ---------- lời yêu cầu (phải trùng với bản gốc)
export function deSoan(loai, coQuan, soKyHieu, ngay, trichYeu) {
  const [y, m, d] = ngay.split('-');
  const mm = Number(m) < 3 ? m : String(Number(m));
  return `Soạn hoàn chỉnh một văn bản loại "${loai}" đúng thể thức Nghị định 30/2020/NĐ-CP với thông tin sau:\n- Cơ quan ban hành: ${coQuan}\n- Số, ký hiệu: ${soKyHieu}\n`
    + `- Ngày ban hành: ngày ${d} tháng ${mm} năm ${y}\n- Trích yếu nội dung: ${trichYeu}\nViết đủ các thành phần thể thức và phần nội dung phù hợp với trích yếu. Chỉ trả về văn bản.`;
}
export function deTrich(t) {
  return 'Đọc văn bản và trả về JSON với đúng bốn khóa: "so_ky_hieu", "ngay_ban_hanh" (dạng YYYY-MM-DD), "loai_van_ban" (một trong: ' + LOAI_TRICH.join(', ') + '), "trich_yeu".\n\nVĂN BẢN:\n'
    + t.slice(0, 5000) + (t.length > 6200 ? '\n[...]\n' + t.slice(-1200) : t.slice(5000));
}

function ngayHopLe(ngay) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ngay);
  if (!m) return false;
  const [, y, mo, d] = m.map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

// ---------- chặn đầu vào
export function kiemDauVao(loai, coQuan, soKyHieu, ngay, trichYeu, ngoaiPhamVi = false) {
  if (!LOAI_SOAN.includes(loai) && !ngoaiPhamVi) {
    throw new TuChoi(`Loại "${loai}" chưa hỗ trợ: ${LOAI_CHUA[loai] || 'ngoài bốn loại v6 đã học'}. Bản 1 soạn: ${LOAI_SOAN.join(', ')}.`);
  }
  [coQuan, soKyHieu, trichYeu] = [coQuan, soKyHieu, trichYeu].map((x) => (x || '').replace(/\s*\n\s*/g, ' ').trim());
  for (const [ten, x] of [['Cơ quan ban hành', coQuan], ['Số, ký hiệu', soKyHieu], ['Trích yếu', trichYeu]]) {
    if (!x) throw new TuChoi(`Thiếu trường "${ten}".`);
  }
  if (!/^\d+[a-z]?\/\S+$/.test(soKyHieu)) throw new TuChoi(`Số, ký hiệu "${soKyHieu}" không đúng dạng <số>/<ký hiệu>, ví dụ 145/TB-UBND.`);
  if (!ngayHopLe(ngay)) throw new TuChoi(`Ngày "${ngay}" phải ở dạng YYYY-MM-DD.`);
  if (ngay < MOC_ND30) throw new TuChoi('Ngày trước 05/3/2020: Nghị định 30/2020 chưa có hiệu lực, ngoài phạm vi dữ liệu.');
  const cb = [];
  if (ngay >= '2026-01-01') cb.push('Văn bản từ năm 2026: trên 20 văn bản năm 2026 mà mô hình chưa từng học, chỉ 65% bản nháp sạch lỗi, phần lớn sai tên cơ quan hoặc địa danh theo thời điểm. Soát kỹ tên người, tên cơ quan.');
  const tl = v2.TL[loai];
  if (tl && !new RegExp(`^\\d+[a-z]?/${tl}-.+$`).test(soKyHieu)) cb.push(`Ký hiệu của ${loai} thường mang chữ viết tắt ${tl} (ví dụ 12/${tl}-UBND).`);
  return [[loai, coQuan, soKyHieu, ngay, trichYeu], cb];
}

// ---------- rà thể thức: luật viết tay, không mô hình
export function raTheThuc(vanBan, soKyHieu = null, loai = null) {
  const t = vanBan || '';
  let code, dao;
  if (soKyHieu == null || loai == null) {
    code = MOC.ma(t);
    [loai, dao] = MOC.loai(code);
  } else { code = soKyHieu; dao = false; }
  const k = v2.kiem({ text: t, so_ky_hieu_chuan: code || '0/X', loai_van_ban: loai });
  const loi = [], kxd = [];
  if (dao) loi.push({ ma: 'ky_hieu_dao', ten: TEN_LOI.ky_hieu_dao, chi_tiet: `Ký hiệu đọc được: ${code}`, can_cu: v2.LUAT.L14[2] });
  for (const L of THU_TU) {
    if (!k[L]) continue;
    if (k[L] === v1.KXD) { kxd.push(MOC.M[L]); continue; }
    if (!loi.some((x) => x.ma === MOC.M[L])) loi.push({ ma: MOC.M[L], ten: TEN_LOI[MOC.M[L]], chi_tiet: k[L], can_cu: v2.LUAT[L][2] });
  }
  return { so_ky_hieu_doc_duoc: code, loai_doc_duoc: loai, ma_dau: loi.length ? loi[0].ma : 'KHONG_LOI', loi, khong_xac_dinh: kxd };
}

function dm(x) { return x.split('-').reverse().join('/'); }

// ---------- lõi không mô hình
export class Loi {
  constructor({ chiMucDuongDan, dongVienDan, soBoMayDuongDan, soTBan = 'v0' } = {}) {
    SOT.datDuongDan(soBoMayDuongDan);
    this.TC = new traCuu.TraCuu({ chiMucDuongDan, dongVienDan, soTBan });
    this.I = KT.napChiMuc(chiMucDuongDan);
  }
  chuanBiSoan(loai, coQuan, soKyHieu, ngay, trichYeu, ngoaiPhamVi = false) {
    const [truong, cb] = kiemDauVao(loai, coQuan, soKyHieu, ngay, trichYeu, ngoaiPhamVi);
    const u = traCuu.lamGiauDe(deSoan(...truong), this.TC, 8);
    const ds = [...traCuu.dsTraCuuGanNhat()];
    return { truong, loi_yeu_cau: u, can_cu_dua: ds, canh_bao: cb };
  }
  _goiY(c) {
    if (c.nhom === 'vien_dan' && ['sai_ngay', 'sai_noi_dung', 'sau_ngay_van_ban'].includes(c.ma)) {
      const U = [...new Map((this.I.get(KT.chuan(c.doi_tuong)) || []).map((x) => [JSON.stringify(x), x])).values()]
        .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0)));
      if (U.length === 1) c.goi_y = `Trong chỉ mục: ban hành ngày ${dm(U[0][0])}, ${U[0][1][0].toLowerCase() + U[0][1].slice(1)}`;
      else if (U.length > 1 && U.length <= 4) c.goi_y = 'Trong chỉ mục có các ngày ban hành: ' + U.map((x) => dm(x[0])).join(', ');
    } else if (['bo_cu', 'tinh_cu'].includes(c.ma)) {
      for (const r of SOT.docSo().ban_ghi) {
        const tien = r.loai === 'bo' ? 'Bộ ' : '';
        if (c.ma === 'bo_cu' && ['bo', 'co_quan_ngang_bo'].includes(r.loai) && r.den && r.nay_la
          && [r.ten, ...(r.bien_the || [])].map((x) => tien + x).includes(c.doi_tuong)) {
          const tu = new Date(new Date(r.den + 'T00:00:00Z').getTime() + 86400000).toISOString().slice(0, 10);
          const moi = tien + r.nay_la;
          c.goi_y = `Từ ${dm(tu)} là ${moi}` + (r.can_cu ? ` (theo ${r.can_cu})` : '');
          c.thay = { tu: c.doi_tuong, bang: moi };
          break;
        }
        if (c.ma === 'tinh_cu' && r.loai === 'tinh_cu' && r.ten === c.doi_tuong && r.ghi_chu) {
          c.goi_y = r.ghi_chu[0].toUpperCase() + r.ghi_chu.slice(1) + (r.can_cu ? ` (theo ${r.can_cu})` : '');
          break;
        }
      }
    }
    return c;
  }
  hauXuLy(tho, cb) {
    const [loai, coQuan, soKyHieu, ngay] = cb.truong;
    const bai = dienCanCu.dien(tho, cb.can_cu_dua);
    const td = KT.kiemTrichDan(bai, this.I, ngay, soKyHieu);
    const [vai, thoi] = KT.kiemKhac(bai, soKyHieu.split('/').pop(), ngay);
    const lapCo = KT.lap(bai);
    let co = td.filter(([, kq]) => !['dung', 'khong_kiem_duoc'].includes(kq))
      .map(([kh, kq]) => ({ nhom: 'vien_dan', ma: kq, doi_tuong: kh, giai_thich: GIAI_THICH[kq] }));
    co = co.concat(vai.map((x) => ({ nhom: 'vai', ma: x, doi_tuong: '', giai_thich: 'người ký hoặc chức danh không khớp cơ quan, nhiệm kỳ' })));
    co = co.concat(thoi.map((x) => ({ nhom: 'thoi_diem', ma: x.split(':')[0], doi_tuong: x.includes(':') ? x.slice(x.indexOf(':') + 1) : '', giai_thich: 'tên cơ quan hoặc địa danh không còn đúng ở ngày ban hành' })));
    if (lapCo) co.push({ nhom: 'lap', ma: 'lap', doi_tuong: '', giai_thich: 'bài có đoạn lặp lại' });
    co = co.map((c) => this._goiY(c));
    return {
      ban_nhap_tho: tho, ban_nhap: bai, da_dien_can_cu: bai !== tho, co, sach: !co.length,
      vien_dan_dung: [...new Set(td.filter(([, kq]) => kq === 'dung').map(([kh]) => kh))],
      vien_dan_nguoi_soat: [...new Set(td.filter(([, kq]) => kq === 'khong_kiem_duoc').map(([kh]) => kh))],
      the_thuc: raTheThuc(bai, soKyHieu, loai), phan_dau: tachPhanDau(bai),
      can_cu_dua: cb.can_cu_dua.map((x) => ({ ky_hieu: x[0], ngay: x[1], trich_yeu: x[2] })), canh_bao: cb.canh_bao,
    };
  }
}
