---
name: "chuyen-gia-bds"
description: "Dựng video TikTok dọc talking-head kiểu chuyên gia BĐS: chữ vàng gold nảy lò xo theo voice (UTM Avo), chữ sau đầu, thẻ polaroid, pill icon, cảnh cây thẻ vàng, zoom nhẹ, SFX SOUND_HAY_DAY, 2K."
---

# Chuyen Gia BĐS

Biến một clip talking-head dọc (tiếng Việt) thành video TikTok/Reels theo phong cách "chuyên gia bất động sản" lấy từ video mẫu vani.editor: chữ in hoa vàng gold đậm nghiêng rơi xuống từng chữ cái theo đà lò xo, chữ nhỏ trắng nghiêng hiện theo từng từ, chữ to sau đầu, thẻ polaroid + emoji 🤔, pill có icon, cảnh nền nâu-vàng với các thẻ viền vàng nối bằng đường cong, vệt sáng cam chuyển cảnh, zoom nhẹ ease in/out, SFX từ gói SOUND_HAY_DAY. Xuất 1440x2560 (2K dọc), 30fps, H.264 CRF 15, AAC 256k.

Đầu vào: clip talking-head, gói SFX SOUND_HAY_DAY.MP3 (người dùng đính kèm mỗi lần, hoặc lấy từ gói ZIP Chuyen_Gia_BDS), font UTM Avo (UTM_Avo, UTM_AvoBold, UTM_AvoItalic, UTM_AvoBold_Italic — người dùng đính kèm hoặc từ ZIP), tùy chọn ảnh/B-roll thật để thay hình minh họa. Các script tham chiếu (gfx.py, textfx.py, render_example.py, mix.py, matte.py) nằm trong ZIP Chuyen_Gia_BDS; nếu không có ZIP thì tự viết lại theo mô tả dưới đây.

## 0. Quy trình
1. Nói một dòng việc sẽ làm, tạo task list: phân tích voice → dựng timeline → test stills → render + mix → kiểm tra.
2. Nếu có video mẫu, phân tích trước: contact sheet `fps=2,tile`, crop vùng nội dung ở 10–30fps để xem chuyển động chữ.
3. ASR lấy thời gian từng từ (mục 1). Viết lại transcript sạch (sửa từ mượn: "Spa", "clean", "Geography", "glow", "zoom in zoom out", "text"...).
4. Lên timeline theo voice (mục 3–6): mỗi câu chọn **một từ khóa** to màu vàng; chọn chỗ dùng cảnh đặc biệt (chữ sau đầu, polaroid, pill, cây thẻ vàng, chips).
5. Test stills có khung safe-zone, xem sheet, sửa bố cục rồi mới render toàn bộ (~0.37s/khung trên 2 CPU).
6. Mix SFX riêng (danh sách sự kiện trong script mix), mux, kiểm tra contact sheet rồi gửi.

## 1. Công cụ (sandbox cloud; PyPI có thể bị chặn, GitHub releases dùng được)
- ASR tiếng Việt: sherpa-onnx static `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2` + model `.../releases/download/asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2`. Chạy `sherpa-onnx-offline --tokens --encoder --decoder --joiner --num-threads=2 a16.wav` (wav mono 16k). Token không có dấu cách đầu thì nối vào từ trước. Thời điểm hiện chữ = timestamp + 0.06s.
- Tách người (chữ sau đầu): `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx` (input 320, chuẩn hoá ImageNet) trên khung 1080x1920, guided filter `cv2.ximgproc.guidedFilter(gray, m*255, 8, 1e-2*255*255)`, rồi `clip((m-0.15)/0.7)`; chỉ tính cho các khung có chữ sau đầu. Không dùng BiRefNet (thiếu RAM).
- Vị trí mặt/cằm: xuất 1 khung `scale=540:960,drawgrid=w=54:h=96`, đọc đỉnh đầu, cằm, tâm mặt; ×2.667 ra toạ độ 1440x2560. Tâm zoom FOC đặt giữa mắt và miệng; CHIN1 = cằm ở zoom 1.
- Python: numpy, scipy, opencv(-contrib), PIL, onnxruntime, fontTools. Đợi render nền: `kill -0 <pid>`.

## 2. Cắt vấp
- Tìm khoảng lặng bằng RMS 20ms (ngưỡng max−32dB). Nếu voice liền mạch (khoảng nghỉ < 0.2s, không vấp) thì **không cắt**. Nếu có vấp/lặp: cắt theo biên khung (1/30s), dùng chung danh sách đoạn cho hình và tiếng, crossfade 8ms, ASR lại để kiểm tra; giấu jump cut bằng vệt sáng hoặc defocus.
- Nếu chữ cuối dừng sát cuối clip, kéo dài hình 0.6s bằng khung cuối (zoom vẫn chạy chậm) để kịp đọc.

## 3. Phong cách chữ (giống video mẫu)
**Font UTM Avo**: từ khóa = UTM Avo Bold Italic, IN HOA; chữ nhỏ = UTM Avo Italic; pill/nhãn thẻ = UTM Avo Bold. Font đủ dấu tiếng Việt; không có emoji → emoji và icon vẽ bằng code.

**Bố cục một nhóm chữ** (như "to have your own / HOME INSPECTION / is that"):
- Dòng nhỏ trắng nghiêng (60px) phía trên, lệch trái theo mép chữ to (baseline cách đỉnh chữ hoa 0.16·size).
- Từ khóa to vàng (150–200px, tự co để rộng ≤1040px), căn giữa x=675.
- Dòng đuôi nhỏ (60px) căn phải theo mép phải chữ to, ngay dưới.

**Màu vàng gold**: gradient dọc theo chiều cao chữ hoa: (255,250,228) 0% → (253,226,152) 30% → (238,182,84) 62% → (186,120,40) 100%. Glow (255,168,62) cộng sáng: blur σ0.045·size ×0.42 + σ0.17·size ×0.48. Bóng tối dưới σ0.07·size ×0.55. Chữ nhỏ trắng: bóng đen σ5 ×0.6 + glow trắng nhẹ.

**Chuyển động** (cảm giác Easy Ease After Effects):
- Từ khóa: **rơi từ trên xuống từng chữ cái theo lò xo** — dịch y = −0.62·size·e^(−11.9t)·cos(19.6t), lệch 0.034s mỗi chữ cái, opacity 0→1 trong 0.07s, motion-blur dọc 0.05·size giảm về 0 trong 0.13s. Mỗi từ bắt đầu đúng lúc được nói.
- Chữ nhỏ: hiện từng từ đúng lúc nói, 0.24s easeOutCubic: trượt lên 0.32·size, mờ → nét, opacity 0→1.
- Cả nhóm phóng rất chậm 1.00→1.03 (easeInOutSine) suốt thời gian hiển thị.
- Thoát nhóm: 0.2s, mờ dần + blur + phóng 1.04.
- Thay từ tại chỗ (vd "ZOOM IN" → "ZOOM OUT"): từ cũ rơi xuống biến mất (0.14s), từ mới rơi vào đúng vị trí đó.

**QUY TẮC THỜI GIAN CHỮ (bắt buộc — người dùng đã yêu cầu)**
- Chữ phải khớp voice nhưng **không được biến mất quá nhanh**. Mỗi nhóm giữ trên màn hình tới khi từ khóa kế tiếp sắp xuất hiện — mục tiêu 1–1.7s sau từ khóa, tối thiểu ~0.5s sau từ cuối của nhóm.
- Để có chỗ, dòng chữ nhỏ của nhóm sau chỉ hiện **2–4 từ ngay trước từ khóa** (vd "ưu tiên những cái" thay vì cả "thì mình sẽ ưu tiên những cái"), xuất hiện đúng lúc các từ đó được nói.
- Phần tử phụ (thẻ, pill, chips) giữ tới khi nhóm sau chiếm chỗ; được phép trễ ~0.3s so với lời nếu cần để nhóm trước đứng đủ lâu.

**Vị trí**: chữ ở ngực, luôn dưới cằm. Đỉnh nhóm = cằm ở mức zoom lớn nhất trong thời gian nhóm hiển thị + 48px, đáy ≤ 1914. Tiêu đề trong cảnh đồ họa đặt cố định ở y≈280–300.

## 4. Safe zone TikTok (1440x2560)
Mọi chữ, thẻ, icon nằm trong x 100–1250, y 220–1920; căn giữa x=675 (cột phải có nút TikTok). Test stills vẽ khung này.

## 5. Camera & zoom — HẠN CHẾ (người dùng yêu cầu)
- Warp 1 lần bằng `warpAffine` từ nguồn đã thu 0.75 (scale flags=area trong ffmpeg), tâm zoom cố định ở mặt.
- Nền: đẩy vào rất chậm 1.04→1.07 (easeInOutSine). **Không** zoom mỗi câu.
- Tối đa ~3 điểm nhấn trong 20s, mỗi điểm chỉ lên **1.12–1.16** trong 0.45–0.5s (easeInOutCubic), rồi trả về bằng easeInOutSine 0.5–0.8s (có thể giấu dưới vệt sáng). Ví dụ: từ khóa quan trọng nhất, chỗ nói "zoom in/zoom out" (vào 1.14 rồi ra 1.03 đúng lời), từ khóa kết.
- Không zoom-reveal mạnh, không punch zoom liên tiếp.
- Grade nhẹ: contrast ×1.07, saturation ×1.06, vignette −30% ở góc.

## 6. Cảnh & phần tử (chọn theo nội dung voice)
1. **Mở đầu**: KHÔNG dùng hiệu ứng xuất hiện (không hạt vàng, không defocus-in, không zoom-reveal) — người dùng đã bỏ. Vào thẳng với chữ nhỏ hiện theo từ đầu tiên.
2. **Chữ to sau đầu** (1 lần mỗi ~15–20s, ưu tiên từ ngắn 3–4 chữ cái như "SPA"): size ~520, đỉnh chữ y≈420 để tóc che phần giữa-dưới; dòng nhỏ đặt phía trên (y≈300). Vẽ lên khung → ghép người đã tách lên trên (`fr*(1-m)+base*m`) → vẽ phần tử phía trước.
3. **Polaroid so sánh** (khi liệt kê 2 ví dụ): thẻ trắng 300x350 bo 20, ảnh trong 268x245, nhãn vàng Bold Italic 34px; nghiêng −7°/+6°, đặt ở ngực (y≈1710–1720), bay lên từ +420px với easeOutBack(1.5) 0.5s + xoay về góc, mỗi thẻ đúng lúc nói tên. Emoji 🤔 vẽ tay (118px) bật lên cạnh thẻ trái + 2 chấm bong bóng trắng, lắc nhẹ. Ảnh thật nếu có → dùng; không có → vẽ minh họa bằng code.
4. **Pill có icon** (khi liệt kê đặc điểm, giống "HEATING/COOLING"): cao 96, bo 28%, gradient vàng (238,192,112)→(196,136,58) hoặc xanh (128,182,238)→(74,128,204) xen kẽ, ô icon trắng bên trái (Aa, ảnh, lưới, ghim, diện tích, đồng xu), chữ trắng Bold. Xếp dọc cách 108px dưới cằm. Vào: scale 0.55→1 easeOutBack(1.8) 0.42s + blur→nét. Ra: blur + mờ.
5. **Chips** (thông tin dự án): pill nhỏ cao 76 xếp hàng ngang dưới từ khóa, bật lần lượt cách 0.09s.
6. **Cây thẻ vàng** (khi giải thích khái niệm có nhiều nhánh, giống cảnh "Information → You / Realtor"): nền đen với dải sáng nâu vàng chéo (126,82,36) + quầng góc phải dưới. Thẻ cha 440x500 phía trên, 3 thẻ con 330x380 bên dưới (x 300/675/1050). Thẻ viền vàng gradient (240,196,122)→(190,132,58) bo 30, glow vàng, ảnh bên trong bo 18, nhãn trắng Bold ở thanh dưới. Đường cong bezier vàng phát sáng vẽ dần (0.4s, easeInOutCubic) trước mỗi thẻ con; thẻ con rơi xuống bằng lò xo đúng lúc nói. Camera: bắt đầu 1.12 vào thẻ cha → kéo ra 1.0 (0.8s) → trôi rất nhẹ. Ảnh trong thẻ có thể động (vùng glow nhấp nháy, vòng radar). Tiêu đề chữ vàng đổi theo voice ở đỉnh.
7. **Chuyển cảnh**: vào cảnh đồ họa = defocus khung người (σ→34 trong 0.14s) + vệt sáng cam + cảnh mới mờ→nét 0.11s; ra = cảnh đồ họa phóng 1→1.25 + blur + mờ dần 0.2s, khung người defocus-in. Vệt sáng cam (light leak) trượt chéo, screen blend, cường độ 0.6–0.7 (không làm cháy sáng mặt) dùng ở chỗ ngắt ý.

## 7. Âm thanh — gói SOUND_HAY_DAY.MP3 (16.17s, 18 clip; chuyển 48kHz stereo, cắt theo thời gian dưới, pad −0.01/+0.03)
| id | thời gian | âm | dùng cho |
|---|---|---|---|
| c00 | 0.15–0.24 | click nhỏ | UI |
| c01 | 0.58–0.91 | plop | thẻ/polaroid bật lên |
| c02 | 1.19–2.96 | chuông nảy | hiếm |
| c03 | 3.20–3.41 | trống ngắn | từ khóa to |
| c04 | 3.57–6.40 | gõ phím | gõ chữ (cắt ~1s) |
| c05 | 6.64–6.83 | tick đôi | UI |
| c06 | 7.01–7.42 | thud trầm | pill/thẻ |
| c07 | 7.64–7.80 | beep 1kHz | radar/UI |
| c08 | 7.98–8.52 | lấp lánh | vệt sáng |
| c09 | 8.81–9.36 | synth bass | từ khóa to |
| c10 | 9.51–9.92 | thud trầm | pill/thẻ |
| c11 | 10.12–11.79 | ka-ching | giá/tiền |
| c12 | 11.96–12.23 | hit | từ khóa to |
| c13 | 12.52–13.00 | ding | thông báo |
| c14 | 13.15–13.55 | thud trầm | thẻ |
| c15 | 13.81–14.31 | whoosh | chuyển cảnh lớn (≤1/10s) |
| c16 | 14.53–14.67 | tick lạch cạch | UI |
| c17 | 14.92–15.93 | boom lớn | chữ sau đầu, từ khóa kết (≤2/video) |
- Chỉ đặt SFX khi **từ khóa chính hoặc phần tử chính xuất hiện**; chữ nhỏ, pill thứ 2, chips im lặng. Xoay vòng c12 → c09 → c03, không lặp cùng clip liên tiếp, cách nhau ≥0.45s, tối đa ~1 SFX/giây.
- Canh theo đỉnh: start = t_visual − peak_offset − 0.03 (peak = max RMS 10ms).
- **Âm lượng to, rõ, không chìm**: voice highpass 70 + compressor 2.5:1 + loudnorm I=−14 TP=−1.5; mỗi SFX chỉnh RMS (−50ms..+100ms quanh đỉnh) = **1.4×** RMS voice, ±dB theo sự kiện (pop/beep −1..−3, boom +1), peak ≤0.95; cộng lại rồi `alimiter limit=0.89` → ~−13 LUFS.
- Giữ danh sách sự kiện SFX trong script mix riêng → chỉnh tiếng chỉ cần mix lại + mux, không render lại.

## 8. Xuất & giao
- Mux: `ffmpeg -i video.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart out.mp4`.
- Kiểm contact sheet (fps=2, tile 10x4): chữ đè miệng? ngoài safe zone? chữ biến mất trước khi kịp đọc? zoom có rối không?
- Gửi file bằng SendUserFile + tóm tắt: transcript, có cắt gì không, danh sách cảnh theo thời gian, SFX, font, phần tử vẽ minh họa (đề nghị thay bằng ảnh thật nếu người dùng có).

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/chuyen-gia-bds/_assets/ — gồm: fonts/Avo.ttf, fonts/SVN-Avo.ttf, fonts/UTM AvoBold.ttf, fonts/UTM AvoBold_Italic.ttf, fonts/UTM AvoItalic.ttf, sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
