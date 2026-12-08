# Nguồn gốc và giấy phép

**VBHC VI Studio** là bản đóng gói Windows (Electron + Node, chạy local) của ứng dụng
**"Bàn soạn thảo VBHC"** (`ban_soan_thao/`), vốn là một phần của dự án
**nclamvn/vbhc-benchmark** — https://github.com/nclamvn/vbhc-benchmark — của tác giả
**Nguyễn Cảnh Lâm**. Bản gốc chạy bằng Python + MLX, chỉ trên máy Mac Apple Silicon.
Bản này viết lại toàn bộ phần lõi (quy tắc thể thức, tra cứu, kiểm trung thực, điền căn cứ)
bằng JavaScript/Node để chạy được trên Windows, và dùng `node-llama-cpp` (llama.cpp) để
chạy mô hình ở định dạng GGUF do người dùng tự chuẩn bị, thay cho MLX.

## Mã nguồn

- Phần lõi ứng dụng gốc (`ban_soan_thao/*.py`, `scripts/*.py`) của nclamvn/vbhc-benchmark:
  giấy phép **Apache License 2.0** (`LICENSE` của kho gốc).
- Bản tinh chỉnh mô hình "VBHC v1 8B" (`mo_hinh/vbhc_v1_8b/`, adapter LoRA 19,4 triệu tham số
  trên nền Qwen3-8B): Apache License 2.0, công bố kèm kho gốc từ 06/12/2026.
- Mô hình nền Qwen3-8B: © Alibaba Cloud, giấy phép Apache License 2.0.
- `node-llama-cpp` (chạy mô hình GGUF trong Node): MIT License — https://github.com/withcatai/node-llama-cpp
- `llama.cpp` (do node-llama-cpp dùng bên dưới): MIT License — https://github.com/ggml-org/llama.cpp

## Dữ liệu

Dữ liệu đi kèm (xem `data/README.md`) trích từ kho nclamvn/vbhc-benchmark, giấy phép
**CC BY 4.0**. Ghi công theo khuyến nghị của kho gốc:

> Bộ dữ liệu văn bản hành chính VBHC (Nguyễn Cảnh Lâm, 2026), CC BY 4.0

Nội dung văn bản hành chính nhà nước trong dữ liệu không thuộc đối tượng bảo hộ quyền tác
giả (khoản 2 Điều 15 Luật Sở hữu trí tuệ).

## Những gì bản này KHÔNG mang theo

- Kho văn bản toàn văn v7 (chưa công bố công khai ở kho gốc).
- Tệp mô hình GGUF — người dùng tự chuẩn bị, xem `HUONG_DAN_MO_HINH.md`.
- Bất kỳ dữ liệu cá nhân nào từ văn bản thật.

## Giấy phép của bản đóng gói này

Mã nguồn JavaScript/Node viết mới trong `server/`, `electron/`, `app/` của VBHC VI Studio:
Apache License 2.0, cùng điều khoản với mã gốc mà nó dịch lại.
