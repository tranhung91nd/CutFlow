---
name: "geography-bds"
description: "Dựng video TikTok dọc BĐS kiểu Geolayer + người dẫn: cắt vấp theo ASR, ảnh vệ tinh thật line glow, chữ 3D, thẻ kem clean, chữ không chân khớp voice, SFX, 2K."
---

# GEOGRAPHY BĐS

Dựng video giới thiệu căn / dự án bất động sản từ clip talking-head của người dẫn (có voice), phong cách Geolayer như video mẫu Geo_2. Mẫu chuẩn: Vinhomes Saigon Park – căn TL15-127 (bản v7). Đầu ra MP4 1440×2560, 30fps, H.264 CRF 17, AAC 256k, +faststart.

## Yêu cầu đã chốt
1. Chữ, element khớp 100% lời voice – luôn chạy nhận dạng giọng nói, không đoán nhịp.
2. Cắt vấp: "ờ", câu lỡ, câu đọc lại (giữ lần sau), khoảng lặng dài → còn 0.25s. Video người dẫn cắt cùng bảng đoạn với voice.
3. Ảnh vệ tinh thật cho bản đồ (tự lấy). Không bản đồ mô phỏng, không dùng ảnh phối cảnh của người dùng cho đoạn mở đầu.
4. Line glow kiểu trim path, mượt (polyline làm mượt + easeInOut), không rối: tối đa 2–3 line, vẽ lần lượt.
5. Zoom in/out rõ, mượt.
6. Font không chân cho tất cả chữ (UTM Avo / Roboto / Helvetica Neue; thiếu thì Inter Display).
7. Clean, không màu mè: thẻ nền kem, chữ navy, tiêu đề vàng đồng, nhãn vàng; glow chỉ cho line bản đồ và chữ lớn trên cảnh người dẫn.
8. Ít chữ, nhiều hình minh hoạ và element.
9. Người dẫn toàn màn hình ở đầu mỗi phần kèm chữ glow. KHÔNG đặt người dẫn thu nhỏ ở góc.
10. SFX của người dùng, đặt khi element chính hiện, to rõ (RMS 1.8× voice).
11. Chữ 3D cạnh lô đất / dự án nối bằng line sáng.
12. Safe-zone TikTok: chữ trong x 90–1260, y 260–1950.

## Quy trình
1. Copy upload, ffprobe, contact sheet mẫu.
2. ASR: tải từ GitHub (sandbox thường cho phép) sherpa-onnx v1.12.17 linux-x64-shared + model `sherpa-onnx-zipformer-vi-int8-2025-04-20` (release `asr-models`). Chạy `sherpa-onnx-offline` trên voice 16k chia đoạn ≤11s → từ + giây. So kịch bản, ghi CUTS, căn biên vào điểm năng lượng thấp. Cắt voice (fade 12ms) và video người dẫn (đọc OpenCV tuần tự; không dùng ffmpeg trim×N+concat vì hết RAM). Chạy ASR lần 2 trên voice đã cắt → `w(i)` = nucleus đầu tiên trong [t−0.1, t+0.35] − 0.08s; mọi element dùng `w(i)` của từ khoá.
3. Tra số liệu dự án bằng WebSearch, chỉ dùng nguồn báo chính thống.
4. Ảnh vệ tinh: sandbox chặn máy chủ ảnh → dùng Claude in Chrome: tab mới, navigate tile Esri `server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`, JS dựng mosaic tile toàn cửa sổ, screenshot save_to_disk (file ở /tmp/claude-tool-results/). Toạ độ địa danh: fetch Nominatim trong tab. Chụp 3 mức z12 / z14 / z16, ghi meta (toạ độ thế giới z16, hệ số 1501/1920). Render chung hệ toạ độ, mép alpha mờ, thấp→cao để zoom liên tục. Vẽ tuyến đường + ranh dự án trên z14 có lưới, làm mượt. Ghi nguồn "Ảnh vệ tinh: Esri World Imagery"; báo ranh dự án tự vẽ cần xác nhận. Không có Chrome → nói rõ, xin ảnh Google Earth hoặc cho phép domain.
5. Bảng cảnh → renderer → ảnh tĩnh mọi mốc + sheet safe-zone → sửa → render 2 tiến trình song song → mux → contact sheet + kiểm tra mượt → SendUserFile.

## Cấu trúc video chuẩn
- Mở đầu: người dẫn toàn màn hình (hook).
- Giới thiệu dự án: vệ tinh – mây tan, ghim trung tâm TP + mũi tên nét đứt, line vàng Quốc lộ + cyan Vành đai vẽ dần có tag, zoom mạnh vào dự án, ranh vàng trim + tô nhạt, chữ 3D tên dự án, nhãn đỏ tên gọi khác.
- Mỗi phần (mã căn, vị trí, thiết kế, giá, vay, phương án 1, phương án 2): người dẫn toàn màn hình + chữ glow dưới mặt (nền tối dải chữ, push-in 1→1.05) → thu nhỏ 76% bo góc + mờ 0.32s → cảnh đồ hoạ.
- Thẻ kem: logo/mã căn/ảnh/diện tích (số đếm)/pill bàn giao/tầng; giá (số đếm, pill "nhỉnh hơn"); vòng % vay; biểu đồ cột lãi suất từng mốc tháng; thanh ngang % cộng giá. Mỗi cột/số hiện đúng lúc đọc.
- Vị trí: mặt bằng phân khu – ghim lô + chữ 3D mã căn, line trục đường, mũi tên lộ giới, khung sáng + ảnh tiện ích bật ra, mũi tên nét đứt từ lô, camera trượt/zoom theo câu.

## Phong cách
Màu RGB: kem (243,239,230), navy (28,38,78), xám (95,100,115), vàng đồng (214,170,80)→(150,108,38), vàng nhãn (255,212,0), đỏ (200,36,44); line vàng (255,214,70)/glow (255,160,20), cyan (110,235,255)/glow (30,170,255). Thẻ 1220×1660 tại (110,300), bo 56, trượt lên 0.55s. Chữ thẻ fade + trượt 26px 0.4s; pill easeBack 0.35s. Chữ glow: Inter Display Black, từng ký tự scale 2.1→1 easeOutExpo, glow loé. Line lõi 6–9px + tâm trắng + glow 2 tầng, trim 1.1–1.4s. Chữ 3D: mặt vàng gradient, cạnh đùn nâu, viền trắng, glow, line sáng trim từ điểm neo. Punch zoom 0.025–0.04 tại từ khoá.

## Âm thanh
Voice: highpass 70, compressor −20dB 2.5:1, loudnorm −14. SFX: tách clip theo năng lượng, phân loại (whoosh, pop, tick, thud, bass, chime); căn đỉnh vào element − 0.03s; RMS 1.8× voice (±0.4s, sàn 0.06); kẹp 0.95; cách nhau ≥0.35s, không lặp liền; whoosh cho chuyển cảnh, bass cho số lớn. Mix ×0.5 → volume 2 + alimiter 0.89 ≈ −12.5…−13 LUFS.

## Kiểm tra
Chữ không chồng, không tràn thẻ, nhãn không cắt mép; diff khung không có mẫu nhảy cóc; ffprobe 1440×2560. Trả lời ngắn: kết quả, đoạn đã cắt, giả định cần xác nhận.

## Scripts tham chiếu
Bản ZIP có `scripts/` (render.py lõi, render4.py thẻ + timeline, satintro.py vệ tinh, render5.py ghép intro + font, render6.py người dẫn, timing4.py cắt vấp, mix4.py SFX, sheet.py) và `assets/` (2 file SFX). Đường dẫn và chỉ số từ là của dự án mẫu – sửa theo dự án mới.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/geography-bds/_assets/ — gồm: fonts/Avo.ttf, fonts/SVN-Avo.ttf.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
