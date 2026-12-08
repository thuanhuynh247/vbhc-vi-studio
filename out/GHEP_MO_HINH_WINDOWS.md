# Chuẩn bị tệp mô hình (.gguf) cho VBHC VI Studio — chạy trên Windows (máy bạn)

Không cần Mac, không cần MLX. Mở **PowerShell** (không cần quyền Admin), chạy từng khối
lệnh dưới đây theo thứ tự. Cần máy còn trống ~50GB ổ đĩa. Tổng thời gian ước chừng
30–90 phút, chủ yếu là lúc tải mô hình nền ~16GB — tuỳ tốc độ mạng.

## Bước 0 — Kiểm/cài Python và Git (bỏ qua nếu đã có)

```powershell
python --version
git --version
```

Nếu báo lỗi "không nhận lệnh": cài Python từ https://www.python.org/downloads/ (nhớ tích
"Add python.exe to PATH" lúc cài) và Git từ https://git-scm.com/download/win — cài xong
mở lại PowerShell rồi kiểm lại 2 lệnh trên.

## Bước 1 — Tạo thư mục làm việc + môi trường ảo Python

```powershell
mkdir $HOME\vbhc-ghep-mo-hinh
cd $HOME\vbhc-ghep-mo-hinh
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -q -U torch transformers safetensors huggingface_hub
```

Nếu PowerShell chặn script (`.venv\Scripts\Activate.ps1` báo lỗi "không chạy được script"),
chạy một lần: `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` rồi thử lại.

## Bước 2 — Tải mã nguồn adapter VBHC

```powershell
git clone --depth 1 https://github.com/nclamvn/vbhc-benchmark
```

## Bước 3 — Tải mô hình nền Qwen3-8B (~16GB, chờ lâu nhất ở đây)

Tạo tệp `tai_mo_hinh_nen.py` với nội dung:

```python
from huggingface_hub import snapshot_download

snapshot_download(
    "Qwen/Qwen3-8B",
    local_dir="qwen3-8b-base",
    allow_patterns=["*.json", "*.safetensors", "*.model", "tokenizer*", "*.txt"],
)
print("Xong tải mô hình nền.")
```

Chạy: `python tai_mo_hinh_nen.py`

## Bước 4 — Gộp adapter vào mô hình nền (không cần MLX)

Tạo tệp `ghep_adapter.py`:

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

Chạy: `python ghep_adapter.py`

Nếu dòng `assert` báo lỗi — dừng lại, đừng đi tiếp, báo tôi biết số lớp thực tế là bao nhiêu.

## Bước 5 — Chuyển sang GGUF (f16) — chỉ cần Python, chưa cần biên dịch gì

```powershell
git clone --depth 1 https://github.com/ggml-org/llama.cpp
pip install -q -r llama.cpp\requirements.txt
python llama.cpp\convert_hf_to_gguf.py vbhc-v1-8b-fused --outfile vbhc-v1-8b-f16.gguf --outtype f16
```

## Bước 6 — Nén (quantize) bằng bản .exe tải sẵn — KHÔNG cần cài Visual Studio/cmake

1. Mở https://github.com/ggml-org/llama.cpp/releases/latest trong trình duyệt.
2. Trong mục "Assets", tìm và tải tệp tên dạng `llama-bXXXX-bin-win-cpu-x64.zip`
   (bản CPU, không cần GPU) — nếu không thấy đúng tên, báo tôi, tên bản phát hành có
   thể đã đổi khác.
3. Giải nén vào `$HOME\vbhc-ghep-mo-hinh\llama-bin`.
4. Chạy:

```powershell
.\llama-bin\llama-quantize.exe vbhc-v1-8b-f16.gguf vbhc-v1-8b-q4_k_m.gguf Q4_K_M
```

## Bước 7 — Kiểm nhanh (đọc bằng mắt xem có ổn không)

```powershell
.\llama-bin\llama-cli.exe -m vbhc-v1-8b-q4_k_m.gguf -p "Soạn một công văn thông báo nghỉ lễ." -n 150
```

Đọc kỹ đoạn trả lời — nếu lộn xộn, sai thể thức rõ rệt, hoặc lặp vô nghĩa thì báo lại,
đừng vội dùng.

## Bước 8 — Tính mã kiểm (sha256)

```powershell
Get-FileHash .\vbhc-v1-8b-q4_k_m.gguf -Algorithm SHA256
(Get-Item .\vbhc-v1-8b-q4_k_m.gguf).Length
```

Gửi tôi **sha256** + **kích thước byte** (và file/link tải lên GitHub Release hoặc
Hugging Face của bạn) — tôi điền vào `model-source.json`, app sẽ tự nhận bản mới mà
không cần build lại .exe.

## Nếu mạng công ty chặn huggingface.co

Nếu Bước 3 bị treo/lỗi mạng (một số mạng văn phòng/firewall chặn huggingface.co),
dùng phương án Google Colab tôi gửi trước đó (`GHEP_MO_HINH_COLAB.md`) thay thế —
cùng một kịch bản, chỉ khác chỗ chạy.
