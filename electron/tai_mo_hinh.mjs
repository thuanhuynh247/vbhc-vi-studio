// electron/tai_mo_hinh.mjs — Tải mô hình GGUF về máy người dùng (chạy trong main process).
// Mục tiêu: "cài đặt 1 lần" cho dân văn phòng — không ai phải tự đi tìm, tự chuyển đổi hay
// tự chọn tệp .gguf. Ứng dụng đọc "nguồn mô hình" (một tệp JSON nhỏ, có thể cập nhật từ xa
// mà KHÔNG cần build lại bộ cài) rồi tự tải, tự kiểm sha256, rồi dùng luôn.
import https from 'node:https';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Đổi URL này nếu bạn đổi tên GitHub/nhánh. Khi đã có tệp .gguf thật, chỉ cần sửa
// model-source.json ở nhánh main của repo rồi đẩy lên — không cần build lại .exe.
export const NGUON_TU_XA = 'https://raw.githubusercontent.com/thuanhuynh247/vbhc-vi-studio/main/model-source.json';
const THOI_GIAN_CHO_MS = 6000;

function taiJsonTuUrl(url, thoiGianChoMs = THOI_GIAN_CHO_MS) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https:') ? https : http;
    const req = mod.get(url, { timeout: thoiGianChoMs }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        taiJsonTuUrl(new URL(res.headers.location, url).toString(), thoiGianChoMs).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      let dl = '';
      res.on('data', (c) => { dl += c; });
      res.on('end', () => { try { resolve(JSON.parse(dl)); } catch (e) { reject(e); } });
    });
    req.on('timeout', () => req.destroy(new Error('Hết thời gian chờ')));
    req.on('error', reject);
  });
}

/** Đọc nguồn mô hình: thử bản mới nhất trên mạng trước, lỗi/offline thì dùng bản đóng gói sẵn. */
export async function docNguonMoHinh(duongDanDuPhong) {
  try {
    const d = await taiJsonTuUrl(NGUON_TU_XA);
    if (d && d.url) return { ...d, nguon: 'mang' };
  } catch { /* offline hoặc lỗi mạng — dùng bản dự phòng đóng gói sẵn */ }
  try {
    const d = JSON.parse(fs.readFileSync(duongDanDuPhong, 'utf8'));
    return { ...d, nguon: 'du_phong' };
  } catch {
    return { phien_ban: '', ten_tep: '', url: '', sha256: '', kich_thuoc_byte: 0, nguon: 'khong_co' };
  }
}

function moKetNoi(url, tuyChon) {
  const mod = url.startsWith('https:') ? https : http;
  return mod.get(url, tuyChon);
}

/**
 * Tải một URL về tệp, có tiếp tục dở dang (Range) và theo dõi tiến độ.
 * onTienDo({ daTai, tong }) được gọi định kỳ (không gọi dồn dập).
 * Không tính sha256 trong lúc tải (tệp vài GB, tránh đọc lại toàn bộ vào bộ nhớ khi tiếp tục
 * dở dang) — gọi sha256CuaTep(tepTam) một lần, sau khi tải xong, để kiểm toàn vẹn.
 */
export function taiVe(url, tepDich, onTienDo, tinHieuHuy) {
  return new Promise((resolve, reject) => {
    const tepTam = tepDich + '.part';
    fs.mkdirSync(path.dirname(tepDich), { recursive: true });
    let daTaiTruoc = 0;
    try { daTaiTruoc = fs.statSync(tepTam).size; } catch { /* chưa có tệp tạm */ }

    const thuTai = (urlHienTai, soLanChuyenHuong) => {
      if (soLanChuyenHuong > 10) { reject(new Error('Chuyển hướng quá nhiều lần')); return; }
      const tuyChon = { headers: daTaiTruoc > 0 ? { Range: `bytes=${daTaiTruoc}-` } : {} };
      const req = moKetNoi(urlHienTai, tuyChon);
      if (tinHieuHuy) tinHieuHuy.onHuy = () => req.destroy(new Error('Đã huỷ'));

      req.on('error', reject);
      req.on('response', (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          thuTai(new URL(res.headers.location, urlHienTai).toString(), soLanChuyenHuong + 1);
          return;
        }
        // Máy chủ không hỗ trợ Range (trả 200 thay vì 206) => tải lại từ đầu.
        const tiepTuc = res.statusCode === 206;
        if (!tiepTuc) daTaiTruoc = 0;
        if (res.statusCode !== 200 && res.statusCode !== 206) {
          res.resume(); reject(new Error('HTTP ' + res.statusCode)); return;
        }
        const tongTuHeader = Number(res.headers['content-length'] || 0);
        const tong = tiepTuc ? tongTuHeader + daTaiTruoc : tongTuHeader;
        const ghi = fs.createWriteStream(tepTam, { flags: tiepTuc ? 'a' : 'w' });
        let daTai = daTaiTruoc;
        let lanBaoCuoi = 0;
        res.on('data', (chunk) => {
          daTai += chunk.length;
          const gio = Date.now();
          if (onTienDo && gio - lanBaoCuoi > 200) { lanBaoCuoi = gio; onTienDo({ daTai, tong }); }
        });
        res.pipe(ghi);
        ghi.on('finish', () => { if (onTienDo) onTienDo({ daTai, tong }); resolve({ tepTam }); });
        ghi.on('error', reject);
        res.on('error', reject);
      });
    };
    thuTai(url, 0);
  });
}

export function sha256CuaTep(tep) {
  return new Promise((resolve, reject) => {
    const bam = crypto.createHash('sha256');
    const doc = fs.createReadStream(tep);
    doc.on('data', (c) => bam.update(c));
    doc.on('end', () => resolve(bam.digest('hex')));
    doc.on('error', reject);
  });
}
