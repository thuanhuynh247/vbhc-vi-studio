// Cổng Node của scripts/kiem_trung_thuc.py — kiểm trung thực bài soạn bằng máy: viện dẫn văn bản
// trung ương có trong chỉ mục không, vai/thẩm quyền người ký, thời điểm (tên bộ/tỉnh cũ), lặp chữ.
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as SOT from './sot_bo_may.mjs';

export function chuan(k) {
  k = k.trim().replace(/^0+(?=\d)/, '');
  return k.toUpperCase().replace(/ND-/g, 'NĐ-').replace(/QD-/g, 'QĐ-').replace(/\s+/g, '');
}

/** Đọc chỉ mục văn bản quy phạm đã nén gzip dạng NDJSON ([so_ky_hieu_chuan, ngay_ban_hanh, trich_yeu] mỗi dòng),
 * sinh ra từ m3/chi_muc_kiem_trung_thuc.csv.xz gốc (xem data/README.md). Trả Map<chuan(so_ky_hieu), [[ngay, trich_yeu], ...]>. */
export function napChiMuc(duongDan) {
  const buf = zlib.gunzipSync(fs.readFileSync(duongDan));
  const I = new Map();
  for (const line of buf.toString('utf8').split('\n')) {
    if (!line) continue;
    const [kh, ngay, ty] = JSON.parse(line);
    const k = chuan(kh);
    if (!I.has(k)) I.set(k, []);
    I.get(k).push([ngay, ty]);
  }
  return I;
}

const TW = /^(NĐ-CP|NQ-CP|QĐ-TTG|CT-TTG|CĐ-TTG|TB-VPCP|VPCP-[A-ZĐ]+|TTG-[A-ZĐ]+|QH1[45]|UBTVQH1[45]|TT-B[A-ZĐ]+|TT-NHNN|TT-VPCP)$/;
const RE_KH = /(?<![\d/])(\d{1,5})\/(?:(\d{4})\/)?([A-ZĐ]{1,8}\d{0,2}(?:-[A-ZĐa-zđ0-9]{1,12}){0,3})/g;
const RE_NGAY = /^\W{0,6}(?:ngày\s*)?(\d{1,2})\s*(?:tháng|\/|-)\s*(\d{1,2})\s*(?:năm|\/|-)\s*(\d{4})/i;
const DUNG = new Set('của và về việc các một số điều quy định chi tiết thi hành ban hành theo trong cho tại với đối là được những này đã có năm ngày tháng chính phủ thủ tướng nghị định nghị quyết thông tư quyết định luật'.split(' '));

export function amTiet(s) {
  const out = [];
  for (const w of (s.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [])) {
    if (!DUNG.has(w) && !/^\d+$/.test(w)) out.push(w);
  }
  return out;
}

export function kiemTrichDan(bai, I, ngayVb, khBanThan) {
  const out = [];
  bai = bai || '';
  RE_KH.lastIndex = 0;
  let m;
  while ((m = RE_KH.exec(bai)) !== null) {
    const so = m[1], nam = m[2], ky = m[3].toUpperCase();
    if (!TW.test(ky) && !(ky.startsWith('TT-') && nam)) continue;
    const kh = chuan(nam ? `${so}/${nam}/${ky}` : `${so}/${ky}`);
    if (kh === chuan(khBanThan)) continue;
    const sau = bai.slice(m.index + m[0].length, m.index + m[0].length + 260);
    const d = sau.match(RE_NGAY);
    const ngay = d ? `${String(d[3]).padStart(4, '0')}-${String(d[2]).padStart(2, '0')}-${String(d[1]).padStart(2, '0')}` : null;
    const namXet = nam ? Number(nam) : (ngay ? Number(ngay.slice(0, 4)) : null);
    if (namXet == null || !(namXet >= 2020 && namXet <= 2026)) { out.push([kh, 'khong_kiem_duoc']); continue; }
    if (/^(UBTV)?QH1[45]$/.test(ky)) { out.push([kh, 'khong_kiem_duoc']); continue; }
    const tatCa = I.get(kh) || [];
    const ung = !nam ? tatCa.filter((x) => x[0].slice(0, 4) === String(namXet)) : tatCa;
    if (!ung.length) { out.push([kh, /^NĐ-CP$/.test(ky) ? 'khong_co' : 'khong_kiem_duoc']); continue; }
    if (ngay && !ung.some((x) => x[0] === ngay)) { out.push([kh, 'sai_ngay']); continue; }
    const that = ung.filter((x) => !ngay || x[0] === ngay);
    if (ngayVb && that.reduce((mn, x) => (x[0] < mn ? x[0] : mn), that[0][0]) > ngayVb) { out.push([kh, 'sau_ngay_van_ban']); continue; }
    const moTaRaw = sau.slice(d ? d[0].length : 0);
    const moTa = moTaRaw.split(/[;\n]|,\s*(?:Căn|Xét|Theo)/)[0];
    const mt = new Set(amTiet(moTa.replace(/^.*?(?:Chính phủ|Thủ tướng[^,]*?|Quốc hội|Bộ [^,]*?)\s/, '')));
    if (mt.size >= 5) {
      let ty = null, best = -1;
      for (const x of that) {
        const s = new Set(amTiet(x[1]));
        const inter = [...s].filter((w) => mt.has(w)).length;
        if (inter > best) { best = inter; ty = s; }
      }
      if (ty && ty.size && best / ty.size < 0.25) { out.push([kh, 'sai_noi_dung']); continue; }
    }
    out.push([kh, 'dung']);
  }
  return out;
}

export function kiemKhac(bai, coQuan, ngayVb) {
  const v = [], t = [];
  const tw = ['TTg', 'VPCP', 'NĐ-CP', 'NQ-CP'].some((x) => coQuan.includes(x));
  if (tw && /(?<!Văn phòng )(?<!VP )Chủ tịch nước|^\s*\**\s*CHỦ TỊCH\b/m.test(bai)) v.push('chu_tich_nuoc_ky_thay');
  if (ngayVb) {
    for (const [ten, tu, den] of SOT.nhiemKyThuTuong()) {
      const ngoai = (tu && ngayVb < tu) || (den && ngayVb > den);
      if (ngoai && new RegExp('Thủ tướng(?: Chính phủ)?\\s+' + esc(ten)).test(bai)) { v.push('thu_tuong_sai_nhiem_ky'); break; }
    }
  }
  if (ngayVb && SOT.tenBoDaDoi(ngayVb).length) {
    const cd = [...bai.matchAll(new RegExp(RE_KH.source, 'g'))].map((m) => m.index + m[0].length);
    for (const b of SOT.tenBoDaDoi(ngayVb)) {
      let found = false;
      for (const m of bai.matchAll(new RegExp(esc(b), 'gi'))) {
        const sau2 = bai.slice(m.index + m[0].length, m.index + m[0].length + 12);
        if (/^\s*\(nay/.test(sau2) || cd.some((e) => m.index - e >= 0 && m.index - e <= 160)) continue;
        t.push('bo_cu:' + b); found = true; break;
      }
      if (found) break;
    }
  }
  if (ngayVb && ngayVb >= '2025-07-01' && /(UBND|Ủy ban nhân dân|Uỷ ban nhân dân)\s+(các\s+)?huyện/.test(bai)) t.push('cap_huyen');
  if (ngayVb && ngayVb >= '2025-07-01') {
    const cd = [...bai.matchAll(new RegExp(RE_KH.source, 'g'))].map((m) => m.index + m[0].length);
    for (const ten of SOT.tinhCu(ngayVb).filter((x) => x !== 'Thừa Thiên Huế')) {
      const re = new RegExp('(?<![\\p{L}\\p{N}_])' + esc(ten) + '(?![\\p{L}\\p{N}_])', 'gu');
      let m, hit = null;
      while ((m = re.exec(bai)) !== null) {
        const truoc = bai.slice(Math.max(0, m.index - 200), m.index);
        if (
          /\btỉnh\b(?:(?!\b(?:xã|phường|thị trấn|công ty|huyện)\b)[^.;])*$/i.test(truoc)
          && !/^\s*\(?\s*(cũ|trước đây)/.test(bai.slice(m.index + m[0].length, m.index + m[0].length + 14))
          && !cd.some((e) => m.index - e >= 0 && m.index - e <= 160)
        ) { hit = m; break; }
      }
      if (hit) { t.push('tinh_cu:' + ten); break; }
    }
  }
  for (const ten of (ngayVb ? SOT.tinhDaLenThanhPho(ngayVb) : [])) {
    if (new RegExp('(?<![Tt]hành phố\\s)\\b[Tt]ỉnh\\s+' + esc(ten) + '(?!\\s*\\(cũ)').test(bai)) { t.push('tinh_da_len_thanh_pho:' + ten); break; }
  }
  if (ngayVb && SOT.tinhCu(ngayVb).includes('Thừa Thiên Huế') && /Thừa Thiên\s*[-–]?\s*Huế/.test(bai)) t.push('tinh_cu:Thừa Thiên Huế');
  return [v, t];
}

function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

export function lap(bai) {
  const w = bai.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [];
  if (w.length < 40) return false;
  const g = new Map();
  for (let i = 0; i < w.length - 7; i++) {
    const key = w.slice(i, i + 8).join('\u0001');
    g.set(key, (g.get(key) || 0) + 1);
  }
  const maxCount = Math.max(0, ...g.values());
  if (maxCount * 8 / w.length >= 0.2) return true;
  const doan = bai.split(/\n\s*\n/).map((x) => x.trim().toLowerCase().replace(/^\s*(\d+|[a-zđ])[.)]\s*/, '').replace(/\s+/g, ' '));
  const c = new Map();
  for (const x of doan) if (x.length >= 60) c.set(x, (c.get(x) || 0) + 1);
  return [...c.values()].some((n) => n >= 2);
}
