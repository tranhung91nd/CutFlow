---
name: noi-4-phu-de-karaoke
description: Mẫu 4 Phụ Đề Karaoke: dựng video người nói dọc 9:16 với phụ đề trắng đậm, từ đang nói đổi màu, vài cảnh chèn phủ kín khung. Nhẹ và nhanh nhất; hợp video dài, phỏng vấn, podcast cắt ngắn. Tự chép lời, cắt khoảng lặng, gộp từ ghép tiếng Việt, render bằng Remotion. Dùng khi người dùng chọn mẫu 4 / Phụ Đề Karaoke hoặc chỉ cần phụ đề karaoke rõ ràng.
---

# Mẫu 4 · Phụ Đề Karaoke

Biến video quay người nói thành video dọc 1080×1920 có chữ, đồ hoạ và cảnh chèn bám sát lời nói, theo mẫu **Phụ Đề Karaoke** (dựng bằng Remotion). Giao tiếp bằng tiếng Việt. Các mẫu khác cùng thư mục: `noi-1-chu-vang`, `noi-2-nhip-nhanh`, `noi-3-do-hoa-dong`, `noi-4-phu-de-karaoke`, `noi-5-hanta`.

## Cài một lần

```bash
scripts/setup.sh     # Remotion (npm ci), Whisper (.venv); cuối cùng chạy doctor.sh
scripts/doctor.sh    # kiểm tra lại bất cứ lúc nào
```

Đã có sẵn thư viện thì trỏ tới để khỏi tải lại: `TH_NODE_MODULES=<node_modules Remotion 4.0.484> TH_PYTHON=<python có mlx_whisper> scripts/setup.sh`.

## Đầu vào

- **Video gốc** (bắt buộc): người nói nhìn máy quay, tốt nhất quay dọc.
- **Tư liệu chèn** (tuỳ chọn): ảnh, quay màn hình, cảnh minh hoạ, ảnh kết quả khách hàng, nhạc nền.

Chỉ dùng số liệu, tên người và ảnh bằng chứng do người dùng cung cấp hoặc có trong lời nói. Không bịa kết quả, không dựng ảnh giả làm bằng chứng. Thiếu tư liệu thì báo chỗ nên bổ sung.

## Các bước chung

Mỗi job một thư mục:

```
job-<tên>/
  media/raw.mp4        bản làm việc 1080x1920 30 fps
  media/assets/...     tư liệu chèn, nhạc
  analysis/            transcript.txt, words.json, cuts.json (+ words_cut.json, transcript_cut.txt)
  out/                 MP4 và bảng ảnh QC
```

1. **Tạo job và chép lời:** `scripts/new_job.sh <video> job-x`. Ra `transcript.txt`, `words.json` (mốc từng từ), `cuts.json` (đoạn giữ sau khi bỏ khoảng lặng > 0,4 s). Whisper hay nghe sai tên riêng và thuật ngữ: đọc lại, sửa theo ngữ cảnh. Xem vài khung hình để biết vị trí khuôn mặt và chữ/logo có sẵn.
2. **Chốt đoạn giữ:** sửa `cuts.json`, bỏ câu lỡ, lặp, ậm ừ; quay nhiều lần một câu thì giữ lần cuối; không cắt giữa từ.
3. **Dựng:** chạy `python3 scripts/cat_cut.py job-x [--fix fix.json]` để ra `media/cut.mp4` và lời theo thời gian sau cắt, rồi làm theo phần dưới.
4. **Bản nháp 720p trước** (`--draft`, hoặc `--scale=0.6667` với Chữ Vàng); chỉ render 1080p một lần khi người dùng chốt.
5. **Soát trước khi giao:** mở bảng ảnh trong `out/qc-*` và vài khung cỡ thật: chữ không tràn, không đè mặt/miệng, dấu tiếng Việt đủ, chữ khớp câu đang nói, cảnh chèn không méo, không lộ logo/hotline bên khác. Nghi cụt từ ở điểm cắt thì chép lời lại file xuất và so.

Nguyên tắc chung cho mọi mẫu:
- Ảnh và video chèn không che hết người nói lâu; với video bán dịch vụ du lịch ưu tiên cảnh có đông khách (nhất là khách nước ngoài).
- Phụ đề tiếng Việt không được ngắt giữa từ ghép ("rủi | ro"); các script tự gộp theo `scripts/vn_words.py`, chỗ nào sai thì viết `chunks` tay.
- Repo mẫu lạ tải từ GitHub phải quét mã độc trước khi chạy (xem [references/nguon-mau.md](references/nguon-mau.md)).

## Dựng mẫu Phụ Đề Karaoke

Làm theo [references/phu-de-karaoke.md](references/phu-de-karaoke.md): cấu trúc file kế hoạch, lệnh render bản nháp và bản cuối, cách soát.

Nguồn gốc và giấy phép: [references/nguon-mau.md](references/nguon-mau.md).
