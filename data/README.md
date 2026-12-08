# Dữ liệu đi kèm

Các tệp trong thư mục này lấy từ kho **nclamvn/vbhc-benchmark** (https://github.com/nclamvn/vbhc-benchmark),
giấy phép dữ liệu **CC BY 4.0** (xem `LICENSE-DATA.md` của kho gốc). Ghi công: "Bộ dữ liệu văn bản
hành chính VBHC (Nguyễn Cảnh Lâm, 2026), CC BY 4.0". Xem đầy đủ ở `../NOTICE.md`.

| Tệp trong bản này | Nguồn trong kho gốc | Dùng để |
| --- | --- | --- |
| `m3/chi_muc.ndjson.gz` | `m3/chi_muc_kiem_trung_thuc.csv.xz` (giải nén .xz → .csv → nén lại NDJSON/gzip để đọc bằng Node không cần thư viện xz) | Chỉ mục 24.874 văn bản quy phạm — tra cứu và kiểm viện dẫn |
| `m7/dong_vien_dan.json` | `m7/dong_vien_dan.json` | Tra cứu "đồng viện dẫn" khi làm giàu đề soạn |
| `sot/bo_may.json` | `sot/bo_may.json` | Sổ bộ máy nhà nước theo thời điểm |
| `m3/test_dap_an.jsonl` | `m3/test_dap_an.jsonl` | Chế độ thử: khớp đúng đề để trả bản nháp mẫu đã công bố |
| `mau/p20_qwen3_8b_tinh_chinh_v6.jsonl` | `ket_qua/m7b/p20_qwen3_8b_tinh_chinh_v6.jsonl` | Chế độ thử: bản nháp mẫu đã công bố của mô hình gốc (Mac) |

Không có toàn văn văn bản thật nào (có thông tin cá nhân) trong các tệp này.
