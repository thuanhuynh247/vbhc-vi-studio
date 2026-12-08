# Chuẩn bị tệp mô hình (.gguf) cho VBHC VI Studio — chạy trên Google Colab

Không cần Mac, không cần MLX. Mở https://colab.research.google.com/ → New notebook,
rồi dán từng ô lệnh dưới đây theo thứ tự, chạy xong ô này mới qua ô sau (Shift+Enter).

Máy Colab miễn phí là đủ (không cần bật GPU). Tổng thời gian ước chừng 30–60 phút,
chủ yếu là lúc tải mô hình nền ~16GB.

## Ô 1 — Cài thư viện + tải mã nguồn

```python
!pip install -q -U transformers safetensors huggingface_hub
!git clone --depth 1 https://github.com/nclamvn/vbhc-benchmark
```

## Ô 2 — Tải mô hình nền Qwen3-8B (~16GB, chờ lâu nhất ở đây)

```python
from huggingface_hub import snapshot_download

snapshot_download(
    "Qwen/Qwen3-8B",
    local_dir="qwen3-8b-base",
    allow_patterns=["*.json", "*.safetensors", "*.model", "tokenizer*", "*.txt"],
)
print("Xong tải mô hình nền.")
```

## Ô 3 — Gộp adapter VBHC vào mô hình nền (không cần MLX)

Cách gộp này đọc thẳng cấu trúc trong `adapters.safetensors` (16 lớp cuối, 7 khối mỗi lớp:
q/k/v/o_proj và gate/up/down_proj), tính đúng công thức LoRA của `mlx-lm`
(delta = scale × Bᵀ·Aᵀ), rồi cộng vào từng mảnh tệp mô hình nền — làm theo từng
mảnh để đỡ tốn RAM, không cần nạp nguyên 16GB vào bộ nhớ cùng lúc.

```python
import os, re, json, shutil, glob
from safetensors.torch import load_file, save_file

ADAPTER_DIR = "vbhc-benchmark/mo_hinh/vbhc_v1_8b"
BASE_DIR    = "qwen3-8b-base"
OUT_DIR     = "vbhc-v1-8b-fused"

cfg = json.load(open(f"{ADAPTER_DIR}/adapter_config.json"))
scale = cfg["lora_parameters"]["scale"]
adapters = load_file(f"{ADAPTER_DIR}/adapters.safetensors")

os.makedirs(OUT_DIR, exist_ok=True)
applied_total = 0

for shard_path in sorted(glob.glob(f"{BASE_DIR}/*.safetensors")):
    tensors = load_file(shard_path)
    for key in list(tensors.keys()):
        m = re.match(r"(model\.layers\.\d+\.(?:self_attn|mlp)\.\w+)\.weight$", key)
        if not m:
            continue
        prefix = m.group(1)
        a_key, b_key = f"{prefix}.lora_a", f"{prefix}.lora_b"
        if a_key not in adapters:
            continue
        A, B = adapters[a_key], adapters[b_key]          # A:[in,r]  B:[r,out]
        delta = (scale * (B.t() @ A.t())).to(tensors[key].dtype)  # -> [out,in]
        assert delta.shape == tensors[key].shape, (key, delta.shape, tensors[key].shape)
        tensors[key] = tensors[key] + delta
        applied_total += 1
    save_file(tensors, os.path.join(OUT_DIR, os.path.basename(shard_path)), metadata={"format": "pt"})
    print("đã gộp mảnh:", os.path.basename(shard_path))

print(f"Tổng số lớp đã gộp: {applied_total} (phải đúng bằng 112 = 16 lớp x 7 khối)")
assert applied_total == 112, "SAI SỐ LỚP GỘP — dừng lại, đừng dùng kết quả này."

for f in glob.glob(f"{BASE_DIR}/*"):
    name = os.path.basename(f)
    if not name.endswith(".safetensors"):
        shutil.copy(f, os.path.join(OUT_DIR, name))

print("Xong bước gộp:", OUT_DIR)
```

Nếu dòng `assert` báo lỗi — dừng lại, đừng đi tiếp, báo tôi biết số lớp thực tế là bao nhiêu.

## Ô 4 — Chuyển sang GGUF (f16)

```python
!git clone --depth 1 https://github.com/ggml-org/llama.cpp
!pip install -q -r llama.cpp/requirements.txt
!python3 llama.cpp/convert_hf_to_gguf.py vbhc-v1-8b-fused --outfile vbhc-v1-8b-f16.gguf --outtype f16
```

## Ô 5 — Biên dịch llama.cpp rồi nén (quantize) xuống Q4_K_M

```python
!cmake -B llama.cpp/build -S llama.cpp
!cmake --build llama.cpp/build --config Release -j 4 --target llama-quantize llama-cli
!./llama.cpp/build/bin/llama-quantize vbhc-v1-8b-f16.gguf vbhc-v1-8b-q4_k_m.gguf Q4_K_M
```

## Ô 6 — Kiểm nhanh (chạy thử một đề, đọc bằng mắt xem có ổn không)

```python
!./llama.cpp/build/bin/llama-cli -m vbhc-v1-8b-q4_k_m.gguf -p "Soạn một công văn thông báo nghỉ lễ." -n 150
```

Đọc kỹ đoạn trả lời — nếu lộn xộn, sai thể thức rõ rệt, hoặc lặp vô nghĩa thì báo lại,
đừng vội dùng.

## Ô 7 — Tính mã kiểm và đưa file ra ngoài Colab

```python
import hashlib

h = hashlib.sha256()
with open("vbhc-v1-8b-q4_k_m.gguf", "rb") as f:
    for chunk in iter(lambda: f.read(1 << 20), b""):
        h.update(chunk)
print("sha256:", h.hexdigest())
print("kích thước byte:", os.path.getsize("vbhc-v1-8b-q4_k_m.gguf"))

from google.colab import drive
drive.mount("/content/drive")
shutil.copy("vbhc-v1-8b-q4_k_m.gguf", "/content/drive/MyDrive/vbhc-v1-8b-q4_k_m.gguf")
print("Đã chép vào Google Drive — tải về từ drive.google.com cho ổn định với file ~4.5GB.")
```

Chép lại **sha256** và **kích thước byte** ở Ô 7, gửi cho tôi cùng với file (hoặc link
Drive) — tôi sẽ điền vào `model-source.json`, đăng hướng dẫn upload lên GitHub
Release/Hugging Face, và app sẽ tự động nhận bản mới mà không cần build lại .exe.
