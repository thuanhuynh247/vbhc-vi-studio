// server/index.mjs — máy chủ trong máy của VBHC VI Studio (cổng Node của ban_soan_thao/may_chu.py).
// Chỉ nghe ở 127.0.0.1, chặn mọi kết nối ra ngoài, một việc mô hình một lúc.
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// ---------- chặn kết nối ra ngoài (giống socket monkeypatch của bản Python)
const NGOAI = [];
const _connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const opt = typeof args[0] === 'object' ? args[0] : null;
  const host = opt ? (opt.host || opt.path) : (typeof args[1] === 'string' ? args[1] : null);
  const NHA = new Set(['127.0.0.1', '::1', 'localhost', undefined, null]);
  if (host && !NHA.has(host)) {
    NGOAI.push(host);
    const err = new Error(`VBHC VI Studio chặn kết nối ra ngoài: ${host}`);
    const cb = args[args.length - 1];
    if (typeof cb === 'function') process.nextTick(() => this.emit('error', err));
    throw err;
  }
  return _connect.apply(this, args);
};

const UI_DIR = process.env.VBHC_UI_DIR;
const DATA_DIR = process.env.VBHC_DATA_DIR;
const USER_DATA_DIR = process.env.VBHC_USER_DATA_DIR || path.join(process.cwd(), '.local-data');
const MODEL_PATH = process.env.VBHC_MODEL_PATH || '';

import { LOAI_SOAN, LOAI_CHUA, TuChoi, kiemDauVao } from './loi.mjs';
import { NhatKy, mucSua } from './nhat_ky.mjs';
import { MayGia, MayThat, TEN_MO_HINH, GOC_MO_HINH } from './model.mjs';

function taoMay() {
  const opts = {
    chiMucDuongDan: path.join(DATA_DIR, 'm3', 'chi_muc.ndjson.gz'),
    dongVienDan: JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'm7', 'dong_vien_dan.json'), 'utf8')),
    soBoMayDuongDan: path.join(DATA_DIR, 'sot', 'bo_may.json'),
    soTBan: 'v0',
  };
  if (MODEL_PATH && fs.existsSync(MODEL_PATH)) {
    return { may: new MayThat({ ...opts, modelPath: MODEL_PATH }), cheDo: 'that', ten: TEN_MO_HINH, goc: GOC_MO_HINH };
  }
  return {
    may: new MayGia({ ...opts, testDapAnPath: path.join(DATA_DIR, 'm3', 'test_dap_an.jsonl'), mauP20Path: path.join(DATA_DIR, 'mau', 'p20_qwen3_8b_tinh_chinh_v6.jsonl') }),
    cheDo: 'thu', ten: 'chế độ thử, không phải mô hình', goc: '',
  };
}

class Ban {
  constructor(may, duLieu, cheDo, ten, goc) {
    this.may = may; this.cheDo = cheDo; this.ten = ten; this.goc = goc;
    this.nk = new NhatKy(duLieu);
    this.viec = new Map(); this.thuTu = []; this.hangCho = []; this.dangChay = false;
    this.fLoi = path.join(duLieu, 'loi.txt');
  }
  them(o, dauVao) {
    const id = crypto.randomBytes(6).toString('hex');
    const v = { id, o, dau_vao: dauVao, trang_thai: 'cho', t_tao: Date.now() };
    this.viec.set(id, v); this.thuTu.push(id); this.hangCho.push(id);
    this._chay();
    return id;
  }
  async _chay() {
    if (this.dangChay) return;
    this.dangChay = true;
    while (this.hangCho.length) {
      const id = this.hangCho.shift();
      const v = this.viec.get(id);
      v.trang_thai = 'dang_chay'; v.t_chay = Date.now();
      try {
        const d = v.dau_vao;
        const kq = v.o === 'soan'
          ? await this.may.soanNhap(d.loai, d.co_quan, d.so_ky_hieu, d.ngay, d.trich_yeu)
          : await this.may.trichThongTin(d.van_ban);
        v.ket_qua = kq; v.trang_thai = 'xong';
        if (v.o === 'soan') {
          this.nk.ghi({
            su_kien: 'tao', id: v.id, o: 'soan', dau_vao: d, can_cu_dua: kq.can_cu_dua, ban_nhap: kq.ban_nhap, ban_nhap_tho: kq.ban_nhap_tho,
            co: kq.co.concat(kq.the_thuc.loi.map((x) => ({ nhom: 'the_thuc', ma: x.ma }))), sach: kq.sach, thoi_gian: kq.giay,
          });
        } else {
          this.nk.ghi({
            su_kien: 'tao', id: v.id, o: 'trich', dau_vao: d, can_cu_dua: [],
            ban_nhap: kq.truong ? JSON.stringify(kq.truong) : kq.tho,
            co: kq.truong ? [] : [{ nhom: 'trich', ma: 'khong_ra_du_bon_truong' }], sach: kq.truong != null, thoi_gian: kq.giay,
          });
        }
      } catch (e) {
        if (e instanceof TuChoi) { v.trang_thai = 'tu_choi'; v.loi = e.message; }
        else {
          v.trang_thai = 'loi'; v.loi = `${e.constructor.name}: ${String(e.message || e).slice(0, 300)}`;
          console.error('LỖI khi chạy việc:', v.loi);
          try { fs.appendFileSync(this.fLoi, new Date().toISOString() + ' ' + v.o + '\n' + (e.stack || String(e)) + '\n', 'utf8'); } catch { /* bỏ qua */ }
        }
      }
      v.t_xong = Date.now();
    }
    this.dangChay = false;
  }
  xem(id) {
    const v = this.viec.get(id);
    if (!v) return null;
    const i = this.thuTu.indexOf(id);
    const truoc = this.thuTu.slice(0, i).filter((j) => ['cho', 'dang_chay'].includes(this.viec.get(j).trang_thai)).length;
    const r = { id, o: v.o, trang_thai: v.trang_thai, truoc, da_cho: Math.round((Date.now() - v.t_tao) / 100) / 10 };
    if (v.trang_thai === 'xong') { const { ban_nhap_tho, ...rest } = v.ket_qua; r.ket_qua = rest; }
    if ('loi' in v) r.loi = v.loi;
    return r;
  }
  chot(id, banChotIn) {
    const v = this.viec.get(id);
    if (!v || v.trang_thai !== 'xong') throw new TuChoi('Không có phiên đã xong với mã này.');
    const goc = v.o === 'soan' ? v.ket_qua.ban_nhap : JSON.stringify(v.ket_qua.truong);
    let banChot = banChotIn;
    if (v.o === 'trich') {
      const b = banChotIn || {};
      banChot = JSON.stringify({ so_ky_hieu: String(b.so_ky_hieu || ''), ngay_ban_hanh: String(b.ngay_ban_hanh || ''), loai_van_ban: String(b.loai_van_ban || ''), trich_yeu: String(b.trich_yeu || '') });
    }
    const ms = mucSua(goc, typeof banChot === 'string' ? banChot : JSON.stringify(banChot));
    this.nk.ghi({ su_kien: 'chot', id, ban_chot: banChot, muc_sua: ms, giay_sua: Math.round((Date.now() - v.t_xong) / 100) / 10 });
    return ms;
  }
  trangThai() {
    return {
      che_do: this.cheDo, mo_hinh: this.ten, goc: this.goc, loai_soan: LOAI_SOAN, loai_chua: LOAI_CHUA,
      dang_cho: [...this.viec.values()].filter((v) => ['cho', 'dang_chay'].includes(v.trang_thai)).length,
      ket_noi_ngoai_bi_chan: NGOAI.length,
    };
  }
}

const { may, cheDo, ten, goc } = taoMay();
const ban = new Ban(may, USER_DATA_DIR, cheDo, ten, goc);
const TRANG_HTML = fs.readFileSync(path.join(UI_DIR, 'index.html'));

function gui(res, ma, than, kieu = 'application/json; charset=utf-8') {
  const b = Buffer.isBuffer(than) ? than : Buffer.from(JSON.stringify(than), 'utf8');
  res.writeHead(ma, {
    'Content-Type': kieu, 'Content-Length': b.length, 'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'self' 'unsafe-inline'; connect-src 'self'",
  });
  res.end(b);
}

const server = http.createServer((req, res) => {
  const hostDuoc = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);
  if (!hostDuoc.has(req.headers.host)) return gui(res, 403, { loi: 'Chỉ nhận yêu cầu tới 127.0.0.1.' });
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;

  if (req.method === 'GET') {
    if (p === '/') return gui(res, 200, TRANG_HTML, 'text/html; charset=utf-8');
    if (p === '/api/trang_thai') return gui(res, 200, ban.trangThai());
    if (p === '/api/thong_ke') return gui(res, 200, ban.nk.thongKe());
    if (p.startsWith('/api/viec/')) { const r = ban.xem(p.split('/').pop()); return gui(res, r ? 200 : 404, r || { loi: 'Không có việc này.' }); }
    if (p === '/favicon.ico') return gui(res, 204, Buffer.alloc(0), 'image/x-icon');
    return gui(res, 404, { loi: 'Không có trang này.' });
  }

  if (req.method === 'POST') {
    const ct = req.headers['content-type'] || '';
    if (!ct.startsWith('application/json')) return gui(res, 415, { loi: 'Chỉ nhận JSON.' });
    const n = Number(req.headers['content-length'] || 0);
    if (n > 1_000_000) return gui(res, 413, { loi: 'Yêu cầu quá lớn.' });
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      let d;
      try { d = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return gui(res, 400, { loi: 'JSON không hợp lệ.' }); }
      try {
        if (p === '/api/soan') {
          const [tr] = kiemDauVao(d.loai || '', d.co_quan || '', d.so_ky_hieu || '', d.ngay || '', d.trich_yeu || '');
          const id = ban.them('soan', { loai: tr[0], co_quan: tr[1], so_ky_hieu: tr[2], ngay: tr[3], trich_yeu: tr[4] });
          return gui(res, 200, { id });
        }
        if (p === '/api/trich') {
          const vb = d.van_ban || '';
          if (!vb.trim()) throw new TuChoi('Văn bản rỗng.');
          if (vb.length > 200_000) throw new TuChoi('Văn bản quá dài (trên 200.000 ký tự).');
          const id = ban.them('trich', { van_ban: vb });
          return gui(res, 200, { id });
        }
        if (p === '/api/chot') return gui(res, 200, { muc_sua: ban.chot(d.id || '', d.ban_chot) });
        return gui(res, 404, { loi: 'Không có trang này.' });
      } catch (e) {
        if (e instanceof TuChoi) {
          if (p === '/api/soan' || p === '/api/trich') {
            ban.nk.ghi({ su_kien: 'tu_choi', id: crypto.randomBytes(6).toString('hex'), o: p.split('/').pop(), loai: p === '/api/soan' ? String(d.loai || '').slice(0, 40) : '', ly_do: String(e.message).slice(0, 200) });
          }
          return gui(res, 422, { tu_choi: e.message });
        }
        return gui(res, 500, { loi: String(e.message || e) });
      }
    });
    return;
  }
  gui(res, 404, { loi: 'Không có trang này.' });
});

const PORT = Number(process.env.PORT || 47521);
const HOST = process.env.HOST || '127.0.0.1';
server.listen(PORT, HOST, () => {
  console.log(`VBHC_VI_LISTENING=http://${HOST}:${server.address().port}`);
});
