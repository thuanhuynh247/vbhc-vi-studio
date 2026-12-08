# VBHC VI Studio

Bàn soạn thảo văn bản hành chính Việt Nam (đúng thể thức Nghị định 30/2020/NĐ-CP) — bản
đóng gói **Windows** (Electron + Node, 100% chạy trong máy), chuyển thể từ ứng dụng
**"Bàn soạn thảo VBHC"** của dự án [nclamvn/vbhc-benchmark](https://github.com/nclamvn/vbhc-benchmark)
(bản gốc chạy Python + MLX, chỉ trên Mac Apple Silicon). Xem `NOTICE.md` để biết đầy đủ
nguồn gốc và giấy phép.

## Cài đặt 1 lần — cho dân văn phòng

Bộ cài (`VBHC-VI-Studio-x.y.z-x64-setup.exe`) là **một cú bấm**: không hỏi gì, không cần
quyền admin (cài cho người dùng hiện tại), tự tạo lối tắt rồi tự mở app luôn. Mỗi người tự
tải và tự cài — không cần IT đẩy hàng loạt.

- **Hai chế độ**: mặc định app chạy **chế độ thử** (xem giao diện, bản nháp mẫu, chưa có mô
  hình sinh chữ thật). Khi đã có mô hình (xem `HUONG_DAN_MO_HINH.md`), lần mở đầu tiên app tự
  hiện khung "Tải mô hình để soạn thật" — người dùng chỉ bấm **Tải ngay**, không cần biết gì
  về tệp `.gguf`; tải xong là dùng **chế độ thật**, không phải cài lại hay chọn tệp thủ công.
- **Tự cập nhật**: mỗi lần mở, app tự kiểm bản mới trên GitHub Releases, tự tải nền, chỉ hỏi
  khi cần khởi động lại để áp dụng — giống Chrome/Zalo, không ai phải gỡ cài đặt/cài lại.
- Vẫn còn nút **"Chọn tệp mô hình khác (.gguf)…"** cho ai muốn trỏ tới một bản đã có sẵn trên
  ổ mạng nội bộ thay vì tải qua Internet.

## Bốn việc

Soạn nháp (công văn, thông báo, quyết định cá biệt, công điện) — máy viết, tự tra cứu văn
bản quy phạm liên quan, tự kiểm viện dẫn/thể thức/thời điểm, người duyệt và chốt; Trích
thông tin từ văn bản dán vào; Rà thể thức; Nhật ký các phiên đã chốt (lưu trong máy, không
gửi đi đâu).

## Phát triển

```bash
npm install
npm run server     # chạy riêng máy chủ, http://127.0.0.1:47521
npm start           # chạy cả Electron
npm test            # bộ kiểm cho phần lõi (quy tắc thể thức, tra cứu, chế độ thử)
npm run build:win   # đóng gói .exe (NSIS + portable), cần chạy trên Windows hoặc CI
```

`server/` là bản dịch Node của phần lõi Python gốc (`ban_soan_thao/loi.py` và
`scripts/*.py`) — xem comment đầu mỗi tệp để đối chiếu với bản gốc.

## Giấy phép

Apache License 2.0 cho mã nguồn; CC BY 4.0 cho dữ liệu đi kèm. Chi tiết ở `NOTICE.md`.

## Trang tải xuống

**vbhc.huynhanhthuan.com** (Cloudflare Pages, build từ thư mục `web/` — xem
`web/TRIEN_KHAI_CLOUDFLARE.md` để triển khai/cập nhật).
