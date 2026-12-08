# Đưa trang tải xuống lên Cloudflare Pages — vbhc.huynhanhthuan.com

Thư mục `web/` là một trang tĩnh (1 tệp `index.html` + `_headers`), không cần build.

## Bước 1 — Tạo dự án Cloudflare Pages

1. Đăng nhập **dash.cloudflare.com** → chọn tài khoản đã quản lý domain `huynhanhthuan.com`.
2. **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → chọn repo
   `thuanhuynh247/vbhc-vi-studio`.
3. Cấu hình build:
   - **Framework preset**: None
   - **Build command**: để trống
   - **Build output directory**: `web`
4. Bấm **Save and Deploy**. Vài giây sau có địa chỉ tạm dạng
   `vbhc-vi-studio.pages.dev` — mở thử để kiểm tra trang chạy đúng trước khi gắn domain.

## Bước 2 — Gắn domain phụ vbhc.huynhanhthuan.com

1. Trong dự án Pages vừa tạo → tab **Custom domains** → **Set up a custom domain**.
2. Gõ `vbhc.huynhanhthuan.com` → **Continue** → **Activate domain**.
3. Vì domain `huynhanhthuan.com` đã quản lý DNS trên cùng tài khoản Cloudflare này (giống
   các domain phụ khác như slide./pdf./ai.huynhanhthuan.com), Cloudflare tự thêm bản ghi CNAME
   — không cần sửa DNS tay. Vài phút sau `vbhc.huynhanhthuan.com` sẽ trỏ đúng vào trang.

## Bước 3 — Mỗi lần cập nhật trang

Chỉ cần đẩy (push) thay đổi trong `web/` lên nhánh `main` của repo — Cloudflare Pages tự
build lại và phát hành bản mới trong vài chục giây, không cần thao tác gì thêm ở Cloudflare.

## Ghi chú bảo mật

Tệp `_headers` thiết lập các header bảo mật chuẩn (CSP, X-Frame-Options, HSTS…), Cloudflare
Pages tự đọc và áp dụng — không cần cấu hình gì thêm trên dashboard.
