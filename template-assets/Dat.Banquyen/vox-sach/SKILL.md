---
name: "vox-sach"
description: "Dựng video TikTok dọc giới thiệu sách theo phong cách VOX Sách (collage cổ điển, giấy xé, máy đánh chữ, 3D camera nhẹ, 15fps) từ file voice + clip sách, xuất 2K."
---

# VOX Sách – video collage cổ điển giới thiệu sách

Đầu vào: file voice mp3 kể chuyện (không có người trên hình), thư mục clip quay sách (thường 1920x1080 ngang, sách bị xoay 90°, có thể trên Google Drive), tuỳ chọn video mẫu và gói SFX.
Đầu ra: MP4 1440x2560 (2K dọc), 30fps, H.264 CRF 24 veryfast, AAC 256k.

Bộ đầy đủ (scripts lib.py, els.py, render.py, mix.py, asr.py, scenes_example.py + fonts + SOUND_HAY_DAY.MP3) nằm trong file VOX_Sach_skill.zip. Nếu chưa có trong phiên, nhờ người dùng đính kèm ZIP, giải nén, copy scripts vào thư mục làm việc w/, fonts vào w/fonts/, SFX vào w/hayday.mp3. Copy scenes_example.py thành scenes.py và viết lại phần scene, không viết từ đầu. SOUND_HAY_DAY cũng có trong claude.ai Project: sfx/SOUND_HAY_DAY.MP3.b64.txt (project_read rồi base64 -d).

## 0. Quy trình
1. Một câu nói sẽ làm gì → task list: phân tích → lấy clip/ảnh → ASR → scenes → stills → render → mix → kiểm tra → gửi.
2. Có video mẫu: contact sheet fps=2 + tile 10fps 4–5 đoạn.
3. Luôn render stills (có khung safe-zone) trước khi render full.

## 1. Lấy dữ liệu (shell chỉ ra GitHub/PyPI)
- Google Drive: browser pane trên máy người dùng → request_access drive.google.com → mở thư mục → "Tải xuống tất cả" → xin quyền ~/Downloads → file <uuid>.tmp (zip) → device_stage_files → unzip.
- Ảnh web: browser pane trên commons.wikimedia.org, JS gọi /w/api.php (generator=search, gsrnamespace=6, prop=imageinfo, iiurlwidth=1600), fetch blob → base64 → gộp MỘT file JSON → tải → stage → giải mã bằng python3 -I. Không dùng ảnh chân dung người nổi tiếng (dùng công ty, sản phẩm, đồ vật, logo), không ảnh tiền có chân dung lãnh tụ, không ảnh người riêng tư.
- Font thêm: gwfh.mranftl.com/api/fonts/<id>?subsets=latin,vietnamese qua browser pane, gộp JSON.
- ASR: sherpa-onnx static v1.12.15 + sherpa-onnx-zipformer-vi-2025-04-20 (GitHub releases) → asr.py → words.json. Sửa tên riêng ASR nghe sai (MIS→Mixue, BID→BYD, FRAN LEN→Franklin).

## 2. Clip sách – LUÔN xoay dọc
ffmpeg -ss off -t dur -i X.MP4 -vf transpose=2,fps=15,scale=1080:-1 seq/X/%03d.jpg (kiểm tra chữ bìa đứng thẳng; ngược thì transpose=1). Card clip là khung DỌC ~860–940 x 1080–1250, không để ngang.

## 3. Ngôn ngữ hình ảnh
Nền: giấy kraft nâu, giấy kem, giấy xám (chữ mono), nền đen giấy (card), notebook kẻ dòng trên bàn xám, ảnh full-bleed B&W sepia tối.
Ảnh: B&W + sepia 0.2–0.45; khung torn, polaroid, red (viền đỏ trên notebook), round (bo góc trên nền đen); đồ ăn/vật dùng warm.
Text: GIỮ ĐẦY ĐỦ chữ theo lời, chia cụm 2–6 từ, khớp từng từ với timestamp.
- label: giấy trắng xé, Lora Bold đen 90–130, lớn dần từng từ (tiêu đề).
- typed: Playfair Italic máy đánh chữ (câu dẫn).
- tag: thẻ vàng Patrick Hand (từ khoá).
- hand: chữ viết tay xanh (36,58,140)/đỏ (214,32,36), số 1. 2. 3.
- mono: Roboto Mono Bold xếp tầng trên giấy xám (nhấn mạnh).
- RedType: ô đỏ (176,24,28) chữ vàng Be Vietnam Pro 800 gõ từng chữ (khái niệm, tên sách, CTA).
- wtyp: FreeMono Bold trắng bóng đen trên ảnh tối.
- ycap: Lora Bold vàng (255,212,38) caption trên card nền đen.
- punchline vàng lớn có bóng; con dấu đỏ grunge (TỪ CHỐI); bong bóng chat mono.
Giữ mũi tên và gạch ngang có nghĩa; không thêm vòng tròn/gạch chân trang trí.
Bố cục: chữ/card trong x 100–1250, y 220–1950, tâm x≈700; tiêu đề y 350–600, card giữa, chú thích dưới card; mỗi cảnh 2–5s theo câu.

## 4. Chuyển động (mức ít hiệu ứng đã duyệt)
- Element lượng tử 15fps, boil jit 0.7.
- Anim: card (scale 1.18→1, xoay 7°→0 easeOutBack), pop/pop_small, rise, fade; slam chỉ cho con dấu, logo, "3 QUY TẮC". Không drop/slide.
- Camera 3D mượt 30fps, xen kẽ C1 = z 1.0→1.06, ry −1.5→1.2°, rx 1→−0.6° và C2 ngược lại; parallax nền 1.5, card 1.1–1.15, chữ 0.9. Mở đầu zoom 1.22→1 (0.8s); các cảnh khác blur-in 2 khung + punch zoom 5%.
- Không whip, không flash trắng, không rung máy.
- Film look: grain 0.022, vignette, flicker ±1.5%, 0–2 hạt bụi, không vệt xước.

## 5. SFX – SOUND_HAY_DAY.MP3
c00 0.15–0.24 click · c01 0.58–0.91 plop · c03 3.20–3.41 drum hit · c04 3.57–4.20 typing · c05 6.64–6.83 tick · c06 7.01–7.42 low thud · c07 7.64–7.80 beep · c08 7.98–8.52 sparkle · c09 8.81–9.36 bass hit · c10 9.51–9.92 thud · c11 10.12–11.79 ka-ching · c12 11.96–12.23 punchy hit · c13 12.52–13.00 ding · c14 13.15–13.55 thud · c15 13.81–14.31 whoosh · c16 14.53–14.67 rattle · c17 14.92–15.93 big boom.
Map: boom/stamp c17 (tối đa 2 lần) ×1.7 · big c12/c09/c03/c10 ×1.45 · redbox c06/c14 ×1.35 · label c12/c03/c10 ×1.35 · tag c01/c05/c13 ×1.3 · mono c03/c10/c14 ×1.3 · caption c07/c05 ×1.2 · type c04 ×0.9 · hand c00/c05 · bubble c01/c13/c07 · CTA giỏ hàng c11 ×1.4 (gain × RMS voice).
Quy tắc: chỉ khi chữ chính hiện; cách nhau ≥0.7s; không lặp clip liên tiếp; không SFX cho chuyển cảnh. Voice highpass 70 + comp 2.5:1 + loudnorm −14; tổng alimiter 0.93 (≈ −13.7 LUFS); SFX to, rõ, không chìm.
Gói SFX khác: tách đoạn theo RMS (max−40dB), phân loại, map lại bảng.

## 6. Render
python3 render.py still t… → stills/; full song song 2 nửa (≈8 phút/90s trên 2 CPU); python3 mix.py → mix.wav; concat + mux, CRF 24. Đổi SFX chỉ cần mix lại + mux -c:v copy. Sửa một đoạn: render lại khoảng khung và concat. Kiểm tra contact sheet fps=1.

## 7. Giao hàng
SendUserFile mp4 + tóm tắt: nguồn ảnh, chữ đã sửa từ ASR, chữ tự thêm cần duyệt, font, số SFX; đề nghị chỉnh theo mốc giây.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/vox-sach/_assets/ — gồm: sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
