import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { kiemDauVao, TuChoi } from '../server/loi.mjs';
import { MayGia } from '../server/model.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');

function taoMayGiaThu() {
  return new MayGia({
    chiMucDuongDan: path.join(DATA_DIR, 'm3', 'chi_muc.ndjson.gz'),
    dongVienDan: JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'm7', 'dong_vien_dan.json'), 'utf8')),
    soBoMayDuongDan: path.join(DATA_DIR, 'sot', 'bo_may.json'),
    testDapAnPath: path.join(DATA_DIR, 'm3', 'test_dap_an.jsonl'),
    mauP20Path: path.join(DATA_DIR, 'mau', 'p20_qwen3_8b_tinh_chinh_v6.jsonl'),
    soTBan: 'v0',
  });
}

test('kiemDauVao từ chối loại văn bản chưa hỗ trợ', () => {
  assert.throws(() => kiemDauVao('Tờ trình', 'x', '1/TT-X', '2024-01-01', 'x'), TuChoi);
});

test('kiemDauVao từ chối ngày trước Nghị định 30/2020', () => {
  assert.throws(() => kiemDauVao('Công văn', 'x', '1/CV-X', '2019-01-01', 'x'), TuChoi);
});

test('kiemDauVao chấp nhận đầu vào hợp lệ', () => {
  const [truong] = kiemDauVao('Thông báo', 'UBND tỉnh Thái Bình', '145/TB-UBND', '2024-10-29', 'Kết quả chỉ đạo, điều hành');
  assert.equal(truong[2], '145/TB-UBND');
});

test('MayGia soạn nháp khớp đề T1 đã công bố và không có cờ', async () => {
  const may = taoMayGiaThu();
  const kq = await may.soanNhap('Thông báo', 'UBND tỉnh Thái Bình', '145/TB-UBND', '2024-10-29', 'Kết quả chỉ đạo, điều hành');
  assert.equal(kq.sach, true);
  assert.equal(kq.the_thuc.so_ky_hieu_doc_duoc, '145/TB-UBND');
  assert.ok(kq.ban_nhap.includes('THÔNG BÁO'));
});

test('MayGia trích thông tin đọc được bốn trường từ văn bản dán vào', async () => {
  const may = taoMayGiaThu();
  const vb = 'ỦY BAN NHÂN DÂN\nTỈNH THÁI BÌNH\n\nSố: 145/TB-UBND\n\nTHÔNG BÁO\nKết quả chỉ đạo, điều hành\n\nngày 29 tháng 10 năm 2024\n';
  const kq = await may.trichThongTin(vb);
  assert.equal(kq.truong.so_ky_hieu, '145/TB-UBND');
  assert.equal(kq.truong.ngay_ban_hanh, '2024-10-29');
});
