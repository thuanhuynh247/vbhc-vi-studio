# Chuẩn bị tệp mô hình (.gguf) cho VBHC VI Studio

VBHC VI Studio không mang theo trọng số mô hình. Phần này không chạy thử được trong môi
trường dựng dự án (không tải được mô hình gốc từ đó), nên các lệnh dưới đây **chưa được
chạy thử** — hãy đối chiếu `--help` của từng công cụ và thử trước với một đề ngắn.

Việc này cần làm trên máy có mạng ra `huggingface.co` — ví dụ đúng chiếc Mac bạn đã dùng để
chạy `bash scripts/mo_ban_soan_thao.sh` của kho `nclamvn/vbhc-benchmark`.

## Vì sao cần bước này

Mô hình gốc của dự án (adapter LoRA 78 MB ở `mo_hinh/vbhc_v1_8b/`, tinh chỉnh trên nền
Qwen3-8B) chỉ chạy qua **MLX — chỉ có trên Mac Apple Silicon**. Windows cần một tệp **GGUF**
để chạy qua `llama.cpp` (thư viện mà VBHC VI Studio dùng qua gói `node-llama-cpp`). Việc này
gồm ba bước: gộp adapter vào mô hình nền (fuse), chuyển sang GGUF, rồi nén (quantize).

## Bước 1 — Gộp adapter vào mô hình nền (trên Mac, có `mlx_lm`)

```bash
cd vbhc-benchmark   # thư mục kho gốc đã clone
python3 -m venv .venv && source .venv/bin/activate
pip install -U mlx-lm

# Adapter được tinh chỉnh (QLoRA) trên nền Qwen3-8B đã nén 4-bit, nên khi gộp cần
# "de-quantize" để ra một mô hình fp16 đầy đủ, mới chuyển GGUF được đúng.
python3 -m mlx_lm.fuse \
  --model mlx-community/Qwen3-8B-4bit \
  --adapter-path mo_hinh/vbhc_v1_8b \
  --save-path vbhc-v1-8b-fused \
  --de-quantize
```

Kiểm nhanh bản gộp trước khi đi tiếp:

```bash
python3 -m mlx_lm.generate --model vbhc-v1-8b-fused --prompt "Xin chào" --max-tokens 30
```

## Bước 2 — Chuyển sang GGUF (cần `llama.cpp`)

```bash
git clone https://github.com/ggml-org/llama.cpp
cd llama.cpp
pip install -r requirements.txt

python3 convert_hf_to_gguf.py ../vbhc-v1-8b-fused \
  --outfile ../vbhc-v1-8b-f16.gguf --outtype f16
```

## Bước 3 — Nén (quantize)

```bash
# Biên dịch llama.cpp một lần (cmake, hoặc dùng bản tải sẵn release của llama.cpp)
cmake -B build && cmake --build build --config Release -j

./build/bin/llama-quantize ../vbhc-v1-8b-f16.gguf ../vbhc-v1-8b-q4_k_m.gguf Q4_K_M
```

`Q4_K_M` cho kích thước khoảng 4,5–5 GB, cân bằng giữa chất lượng và dung lượng. Nếu cần
tệp nhỏ hơn để dễ tải/phân phối, có thể thử `Q4_K_S` hoặc `IQ4_XS` (nhỏ hơn, chất lượng
giảm nhẹ) — so sánh bằng cách chạy thử cùng một đề và đọc lại bằng mắt.

Kiểm bằng `llama-cli` trước khi đưa vào app:

```bash
./build/bin/llama-cli -m ../vbhc-v1-8b-q4_k_m.gguf -p "Xin chào" -n 30
```

## Bước 4 — Đưa mô hình vào để MỌI MÁY ĐÃ CÀI tự tải (không cần cài lại)

Ứng dụng đã có sẵn cơ chế tự tải mô hình lần chạy đầu (xem `electron/tai_mo_hinh.mjs`):
mở app lên, nếu máy chưa có mô hình, app hiện khung "Tải mô hình để soạn thật" với thanh
tiến độ, tự kiểm mã sha256 sau khi tải xong — người dùng chỉ cần bấm "Tải ngay", không
cần biết gì về GGUF hay tự chọn tệp. App đọc *nguồn* mô hình (URL + sha256 + phiên bản) từ
tệp `model-source.json` ở gốc repo; tệp này được đọc **qua mạng ở nhánh `main`** mỗi lần mở
app, nên cập nhật được **không cần build lại hay gửi lại bộ cài cho ai**.

1. Đăng tệp `.gguf` lên một nơi tải trực tiếp được bằng link (không cần đăng nhập):
   - **GitHub Release** của `vbhc-vi-studio`, nếu tệp dưới giới hạn dung lượng asset hiện tại
     của GitHub (kiểm lại lúc đăng).
   - Hoặc một kho mô hình trên **Hugging Face** (tài khoản của bạn) — dùng link
     `resolve/main/...` để tải thẳng tệp, không qua trang xem trước.
2. Tính mã kiểm để app verify tệp tải về không bị lỗi giữa chừng:
   ```bash
   sha256sum vbhc-v1-8b-q4_k_m.gguf
   ```
3. Sửa `model-source.json` ở gốc repo (sửa trực tiếp trên GitHub web cũng được, không cần
   máy lập trình) với 4 giá trị thật:
   ```json
   {
     "phien_ban": "1.0.0",
     "ten_tep": "vbhc-v1-8b-q4_k_m.gguf",
     "url": "https://.../vbhc-v1-8b-q4_k_m.gguf",
     "sha256": "<kết quả sha256sum ở bước 2>",
     "kich_thuoc_byte": 4900000000
   }
   ```
4. Đẩy (commit) lên nhánh `main`. Xong — không cần build lại `.exe`, không cần gửi lại cho
   ai. Lần sau mỗi người mở VBHC VI Studio, app tự thấy mô hình đã sẵn sàng và hiện khung tải.

Người đã có máy quét/thư mục mạng riêng (không muốn mỗi máy tự tải qua Internet) vẫn có thể
dùng nút **"Chọn tệp mô hình khác (.gguf)…"** ở góc dưới bên trái để trỏ thẳng tới một bản
đã có sẵn trên ổ mạng công ty, không cần qua bước tải.

## Tự động cập nhật ứng dụng

Từ bản này, VBHC VI Studio tự kiểm bản mới mỗi lần mở (qua GitHub Releases), tự tải nền và
chỉ hỏi khi cần khởi động lại để áp dụng — không ai phải tự gỡ cài đặt / cài lại. Việc duy
nhất cần làm khi ra bản mới: tăng `version` trong `package.json`, build, rồi để GitHub Actions
tự đăng Release (xem `.github/workflows/package-win.yml`).
