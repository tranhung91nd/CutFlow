---
name: "bds-geography"
description: "Dựng video TikTok dọc bất động sản kiểu Geolayer từ voice + bản đồ: line glow trim-path bám bản đồ, vùng tô, radar, nhãn ghim, chữ bay glow, zoom mượt, 3D nghiêng, SFX, 2K."
---

# BĐS GEOGRAPHY (Geolayer bất động sản)

Dựng video giới thiệu quy hoạch / tuyến đường / vị trí dự án theo phong cách Geolayer (After Effects GEOlayers): bản đồ vệ tinh hoặc bản đồ đồ họa, đường line phát sáng vẽ dần (trim path), vùng khoanh tô màu, vòng quét bán kính, nhãn ghim đỏ, tag vàng, chữ to glow bay vào theo voice, zoom nhấn có easing, chuyển cảnh zoom-blur, góc nhìn 3D nghiêng.

- **Đầu vào:** file voice (hoặc video có voice) + hình bản đồ: clip quay Google Earth, ảnh vệ tinh, ảnh phối cảnh dự án. Nếu không có hình dùng được → bản đồ đồ họa tự dựng (mục 5).
- **Đầu ra:** MP4 1440×2560 (2K) 30fps, H.264 CRF 16–17, AAC 256k, `+faststart`.
- **Mẫu gốc:** Geo_2 (Ninh Hòa, tiếng Việt – nhãn, line, radar, ghim) và Geo_1 (Telangana – chữ to glow bay từng ký tự). Dự án đầu tiên: ĐT419B Chương Mỹ.

## 0. Quy trình
1. Copy file upload vào thư mục làm việc (không sửa bản gốc). `ffprobe` lấy kích thước, fps, thời lượng.
2. Contact sheet footage (`fps=1` hoặc `fps=2`, `tile`) + khung toàn phân giải tại vài mốc để tìm: thanh bên/UI, watermark, phụ đề cháy sẵn, tiêu đề cũ.
3. Căn voice (mục 1) → lập bảng kịch bản: thời gian | lời | hình | chữ | hiệu ứng | SFX.
4. Nguồn hình:
   - Có footage bản đồ → **tracking + làm mượt camera** (mục 4).
   - Người dùng muốn hình khác/rõ hơn mà sandbox không có mạng → nói rõ là không tải được ảnh, hỏi (AskUserQuestion): họ gửi ảnh/clip 4K, hay dựng **bản đồ đồ họa mô phỏng** (mục 5), hay cả hai. Không tự bịa đó là ảnh thật; gắn nhãn nhỏ "MÔ PHỎNG".
5. Viết `render.py`; render ảnh tĩnh tại mọi mốc chữ/chuyển cảnh, ghép sheet có khung safe-zone, sửa bố cục.
6. Render chia 2 tiến trình song song (mỗi tiến trình một khoảng frame, pipe rawvideo vào ffmpeg), concat `-c copy`. Khoảng 1.5 s/frame/tiến trình → 35s video ≈ 12 phút. Chạy nền với `nohup` rồi chờ (`while pgrep ...`) trước khi trả lời.
7. `mix.py` (mục 8) → mux → contact sheet `fps=2,tile=14x5` + kiểm tra độ mượt (mục 4.4) → SendUserFile kèm bảng cảnh ngắn.

## 1. Căn voice
- Sandbox thường không có ASR/mạng. Nếu video nguồn có **phụ đề cháy sẵn kiểu highlight từng chữ**: crop dải phụ đề, `fps=4`, `drawtext` in `%{pts\:hms}`, `tile=6x12` → đọc ra transcript + thời điểm từng từ (chính xác ~0.25s). Đây là nguồn căn tốt nhất.
- Không có phụ đề: xin kịch bản, dùng `silencedetect=n=-30dB:d=0.12` + chia theo âm tiết.
- Chữ chính xuất hiện **đúng lúc từ khóa được nói** (±0.05s); dòng phụ (“GẦN NHƯ”, “VÀ ĐÂY CHÍNH LÀ”) xuất hiện trước 0.2–0.3s.
- Video nguồn có thể cắt ngang câu cuối → giữ thêm 0.8s cuối (camera vẫn trôi chậm).

## 2. Bố cục & khung hình
- Output 1440×2560. Safe zone TikTok: chữ trong x 90–1260, y 260–1950.
- Footage có UI: chọn cửa sổ sạch (bỏ sidebar Google Earth, watermark, phụ đề cũ). Ví dụ nguồn 2160×3600: vùng sạch x 500–2160, y 420–2580 → cửa sổ 9:16 = 1215×2160, phóng 1.185× lên 2K. Zoom ảo luôn ≥1.04 để có lề.
- Đoạn đầu còn tiêu đề cũ → freeze khung ngay sau khi tiêu đề tắt (ví dụ frame 78) cho phần hook.
- Chữ to: vùng trên y 450–1000 khi bản đồ chính ở giữa; khi nền bận (ảnh phối cảnh, 3D) đưa xuống y 1500–1750 và tối dải nền (mục 6.6).
- Hai tuyến song song nên xoay bản đồ cho tuyến chạy **dọc** khung hình (tận dụng khung đứng).

## 3. Phong cách hình (đúng Geo_2 + Geo_1)
- **Font:** Inter Display Black (`/usr/share/fonts/opentype/inter/InterDisplay-Black.otf`) cho chữ to, ExtraBold cho dòng phụ/nhãn. Hỗ trợ tiếng Việt. Chữ IN HOA.
- **Màu (RGB):** trắng (250,252,255) glow (200,225,255); vàng GOLD (255,214,70) glow (255,160,20); cyan (110,235,255) glow (30,170,255); đỏ nhãn (214,22,34). OpenCV là BGR — đảo màu khi vẽ PIL→numpy.
- **Line tuyến chính** (ĐT/dự án): vàng-cam, lõi 10px + tâm trắng 1/3 + glow 2 tầng. **Tuyến tham chiếu** (QL): cyan 9px. Vẽ dần (trim path) 0.9–1.3s easeInOut cubic. Nhấn mạnh: tăng cường glow ×1.6–1.8 trong 0.5s.
- **Vùng khoanh** (khu dân cư/lô đất): viền vàng 6–7px trim 0.7s, rồi fill vàng alpha 0.16–0.20; nhãn teal “KHU DÂN CƯ” viền trắng ở tâm.
- **Radar bán kính:** quạt vàng quét 0→360° trong 0.95s, fill alpha 0.20, cung + tia glow; ghim nhà vàng bật lên stagger 0.07–0.09s.
- **Nhãn đỏ có ghim** (kiểu “Chợ Ninh Đông”): ghim rơi 60px + bật easeBack; thanh đỏ mở ngang (0.25s) rồi mở dọc (0.22s), chữ trắng hiện khi mở >50%; vòng sóng trắng ở chân ghim; nhãn phụ trắng chữ đen bên dưới (“ĐƯỜNG TỈNH QUY HOẠCH”, “Mặt cắt quy hoạch 60m”). Lệch nhãn ngang `dx` ±60–120px kèm dây trắng nếu sát mép.
- **Tag vàng chữ đen** cho quốc lộ (“QUỐC LỘ 6”). **Pill teal viền trắng** + icon bản đồ cho “BẢN ĐỒ QUY HOẠCH”.
- **Mục tiêu địa danh:** chấm trắng-viền đỏ + 2 vòng sóng, nhãn đỏ phía trên (HÀ ĐÔNG, CHƯƠNG MỸ). **Mũi tên nét đứt trắng** chạy dọc tuyến nối hai điểm (dash 40, gap 24, chạy theo thời gian), đầu mũi tên tam giác.
- **Badge:** la bàn (phía Bắc), “!” vàng (điểm đáng chú ý), mũi tên ⟷ giữa hai chữ ĐÔNG / TÂY.
- **Grade:** tương phản nhẹ + vignette; bản đồ tối vừa đủ để glow nổi nhưng vẫn rõ chi tiết.

## 4. Footage bản đồ: tracking + camera mượt (không giật khựng)
Clip Google Earth thường nhảy bước (~6 hình/giây khi bay) → giật. Giải pháp: ước lượng homography từng frame, làm mượt quỹ đạo, nội suy hình giữa các keyframe. Overlay vẽ trong hệ “ref” nên dính chặt bản đồ.

### 4.1 Tracking
```python
# trên vùng sạch, scale 0.35, ORB 4000, ratio 0.75, RANSAC 2.0
H_i: cur->prev (full-frame coords = T·Hs_scaled·T⁻¹, T = dịch (x0,y0) của crop)
d_i = mean absdiff gray với frame trước  (d<0.5 = frame trùng)
G_i = G_{i-1} @ H_i (chuẩn hoá G[2,2]=1);  G = I tại các điểm cắt cảnh (inlier < ~12)
```
Kiểm tra: vẽ polyline định nghĩa ở frame neo lên nhiều frame khác (`ref_to_frame = inv(G_i)`), xem có bám không.

### 4.2 Làm mượt + nội suy nội dung
```python
R = 4 góc cửa sổ sạch (frame coords); C_i = perspectiveTransform(R, G_i)
CS = gaussian_filter1d(C, sigma=5 frame, axis=0, mode='nearest')  # từng đoạn cảnh
V_i = getPerspectiveTransform(R, CS_i)          # frame -> ref (mượt)
KEYS = frame có d>0.5 + cut; với frame i: k1 = key<=i, k2 = key>i;
nếu k2-k1<=8: ảnh = blend(warp(k1), warp(k2), (i-k1)/(k2-k1))  # nội suy
warp(k) = warpPerspective(src_k, inv(G_k) @ V_i @ B(t), WARP_INVERSE_MAP, INTER_CUBIC)
B(t): output -> frame: s=(2160/2560)/z;  [[s,0,cx-720s],[0,s,cy-1280s]]
Overlay: Mout = inv(V_i @ B(t));  điểm neo frame a → ref = G_a·p
```
### 4.3 Camera ảo
- Keyframe (t, zoom, cx, cy) nội suy easeInOut cubic; cắt cảnh = 2 key cách nhau <0.1s.
- Punch zoom tại từ khóa: lên 0.30s easeOut, giữ 0.35s, về 0.9s cubic; biên độ 0.03–0.10.
- Hook: zoom thêm +0.75 → 0 trong 0.55s (easeOutExpo) + radial blur 0.16 → 0.
- Chuyển cảnh: 0.22s trước cắt zoom ×(1+0.30·e²) + radial blur tăng; 0.40s sau cắt từ ×1.35 về 1 + blur giảm. Radial blur = trung bình 7 bản scale 1..1+amt quanh (W/2, 0.45H), cộng sáng ≤0.25.
- Kẹp cx để cửa sổ không lộ UI.
### 4.4 Kiểm tra mượt
Diff trung bình giữa các frame output (thu nhỏ 180×320) in theo ký hiệu `. - m M`: không còn mẫu “M....M....” (bước nhảy) ở đoạn camera bay.

## 5. Bản đồ đồ họa mô phỏng (khi không có hình phù hợp)
Raster 10000×10000 (toạ độ geo 0..8000 + OFF 1000, ~2.5 m/px), pyramid L0–L3 (`pyrDown`), lưu `.npy` và mở `mmap_mode='r'`. Vẽ bằng OpenCV `shift=2`, LINE_AA:
1. Nền đất xanh than: noise thấp tần (160² blur→resize) pha (30,48,38)/(36,52,54) BGR + noise trung tần ±9.
2. Ruộng: 70k hình chữ nhật xoay (40–170 × 30–110 px), bảng màu xanh tối biến thiên ±2.5, viền mảnh (26,36,30).
3. Sông (spline): bờ (40,54,46) w+26, nước (78,58,30), lòng (96,72,40). Hồ: ellipse.
4. Đường nhỏ nối làng (2 láng giềng gần nhất, cong nhẹ): viền (40,46,46) 9px, mặt (92,98,102) 5px.
5. Khu dân cư: polygon đô thị + ~190 làng blob (bán kính 110–280, nhiều làng dọc tuyến chính); trong patch: lưới xoay, nhà 8–13px màu xám (64,70,76)/(74,80,88), ít mái đỏ (58,70,100); cây tròn (30,50,36); đường nội bộ; ghép bằng mask làm mềm.
6. Trục chính: quốc lộ xám sáng 24px có vạch tâm vàng; đại lộ 2 chiều; tuyến quy hoạch = đường cũ hẹp + 2 vạch trắng song song (60m ≈ ±13px); vành đai: 2 vạch trắng + đoạn đã làm.
7. Blur 0.7 + grain ±2. Lớp **quy hoạch** riêng (Q0..Q3): ô màu đất ở/công cộng/cây xanh dọc tuyến ±800px, viền trắng; trộn alpha ≤0.22 khi voice nói “bản đồ quy hoạch”.
8. Lưu vector (tuyến, polygon, tâm làng) vào `vec.json` để overlay dùng chung toạ độ.

Camera bản đồ đồ họa: `o → geo = c + s·Rφ·(o − (720,1280))`, s = viewW/1440/zoom; chọn pyramid level k = floor(log2(1.15·s)); warp = `diag(2⁻ᵏ)·T(OFF)·M`. Xoay φ để tuyến chính chạy dọc: φ = atan2(e_x, −e_y), e = hướng về phía Đông của tuyến. Grade LUT sáng: `clip(0.5+(v^0.85−0.5)·1.08)·1.38`, vignette nhẹ (0.35+0.65·VIG).

**Cảnh 3D nghiêng (thay ảnh phối cảnh):** homography 4 góc output ↔ hình thang geo: gần (rộng wn≈1500/z) tại p, xa (wf≈4300/z) tại p+d·D (D≈3600); camera trượt dọc tuyến 7s; lùi p về phía tuyến tham chiếu để cả hai tuyến cùng thấy. Sương xa: blur 2.2 + pha màu (62,50,40) theo `(1−y/0.42H)^1.6`. Polyline phải **bỏ điểm sau camera** (w≤0) và điểm y<−1500 (lấy đoạn liên tục dài nhất), nếu không sẽ có line “ma”.
Nhãn địa danh trên bản đồ: chữ nhỏ 30–44px dựng đứng (không xoay theo bản đồ), bóng mờ; tên sông màu xanh nhạt; bỏ ở 30% trên khi 3D.

## 6. Chữ & chuyển động (giống video mẫu 2)
- Sprite từng ký tự (PIL, đệm 0.7·size): fill gradient dọc, bóng đen mờ (σ 0.08·size, lệch 0.05·size, α 0.55), glow cộng = blur σ0.10·size×0.9 + σ0.28·size×0.55 màu glow. Toạ độ `cy` là tâm thị giác (baseline = cy + 0.36·size).
- **fly** (chữ chính): mỗi ký tự scale 2.1→1, trôi xuống 0.25·size, easeOutExpo 0.38–0.5s, stagger 0.03–0.06s; glow lóe ×1.9 lúc chạm.
- **type** (dòng phụ): hiện từng ký tự, trượt lên 0.25·size, easeOut 0.22–0.25s, stagger 0.018–0.04s.
- **Thoát:** 0.28s: mờ, scale ×1.12, bay lên 0.3·size.
- Cỡ: chữ hook/từ khóa đỉnh 230–270, chữ nhấn 140–190, dòng phụ 66–112.
- Nhịp ví dụ (ĐT419B): hook “ĐT.419B / SẮP THAY ĐỔI / CHƯƠNG MỸ RA SAO?” · “GẦN NHƯ / SONG SONG / VỚI QUỐC LỘ 6” · “CẮT XUYÊN QUA” · “NHIỀU KHU DÂN CƯ / CHƯƠNG MỸ” · “ĐIỀU / ĐÁNG NÓI” · “RẤT NHIỀU NGƯỜI / SỐNG NGAY CẠNH” · “VẪN CHƯA HỀ BIẾT / CON ĐƯỜNG ĐÓ” · “VÀ ĐÂY CHÍNH LÀ / ĐT.419B” (to nhất) · “ĐÔNG ⟷ TÂY” · “NẰM PHÍA / BẮC QUỐC LỘ 6” · “TRỤC GIAO THÔNG / SONG SONG QL6” · “ĐIỂM RẤT / ĐÁNG CHÚ Ý” · “BỞI QUỐC LỘ 6” · “MỘT TRONG NHỮNG / TRỤC GIAO THÔNG / QUAN TRỌNG NHẤT” · “KẾT NỐI” (+ mũi tên Hà Đông→Chương Mỹ) · “KHU VỰC / PHÍA TÂY / HÀ NỘI”.
- 6.6 Nền bận: nhân dải y 1250–2000 với `1 − 0.45·exp(−(g/0.55)²)` trước khi vẽ chữ.
- Không làm phụ đề chạy toàn bộ (mẫu 2 không có); chữ nhấn theo từng câu đóng vai trò phụ đề rút gọn. Hỏi nếu người dùng muốn phụ đề đầy đủ.

## 7. Kỹ thuật vẽ
- Glow line: vẽ mask ở nửa phân giải (độ dày w·0.9/2), blur σ9×0.95 + σ26×0.55, upscale, cộng màu; sau đó lõi full-res LINE_AA + tâm trắng α0.7.
- Trim path: cắt polyline theo độ dài tích luỹ (hàm `trim(pts, a, b)`), `dashed()` dựa trên trim.
- Sprite: float32 premultiplied RGBA; `warpAffine` vào ROI (scale/rot quanh tâm); glow là sprite cộng.
- Mỗi overlay bám bản đồ: định nghĩa điểm ở frame neo (đọc toạ độ bằng ảnh lưới có nhãn mỗi 100/200px), chuyển sang ref bằng G_a.

## 8. Âm thanh
- Voice: `highpass=f=70, acompressor thr −20dB ratio 2.5, loudnorm I=−14:TP=−1.5`, 48kHz stereo. Chỉ dùng voice gốc (bỏ nhạc/âm UI nếu tách được).
- SFX: `SOUND_HAY_DAY.MP3` (đính kèm, hoặc Project doc `sfx/SOUND_HAY_DAY.MP3.b64.txt` → `tr -d ' \n\r' | base64 -d`).
- Mỗi SFX: căn đỉnh (cửa sổ 10ms) vào thời điểm hình − 0.03s; RMS quanh đỉnh = **1.8×** RMS voice (±0.4s, sàn 0.06) — người dùng muốn SFX to, rõ, không chìm; kẹp đỉnh 0.95; fade cuối 20ms. Bus `alimiter=limit=0.89` → ~−12 LUFS.
- Mật độ: 1 SFX cho mỗi chữ chính/nhãn lớn/chuyển cảnh, cách nhau ≥0.35s (assert, trừ whoosh mở đầu), boom c17 chỉ cho 2–3 khoảnh khắc lớn nhất (hook, tên dự án, “quan trọng nhất”), whoosh c15 cho hook và chuyển cảnh, không lặp cùng clip liền nhau, xen kẽ âm khác nhau.
- Phân bổ chuẩn: hook c15+c17, dòng 2 c03, dòng 3 c12 · từ khóa c09/c03/c12 xen kẽ · vùng tô c06 · radar/line sáng c08 · ghim nhà/pill c01 · dòng phụ c05/c07 · tên dự án c17 · cắt cảnh c15 hoặc c10 · badge c06/c12 · mục tiêu c01 → c16 → c13 · chữ cuối c12 + c08.

### Danh mục SOUND_HAY_DAY.MP3 (16.17s; cắt −0.01/+0.03s)
| id | thời gian | âm | vai trò |
|---|---|---|---|
| c00 | 0.15–0.24 | click nhỏ | tick UI |
| c01 | 0.58–0.91 | pop mềm | nhãn/ghim pop |
| c02 | 1.19–2.96 | chime boing | hiếm dùng |
| c03 | 3.20–3.41 | trống ngắn | từ nhấn |
| c04 | 3.57–6.40 | gõ phím | đánh chữ |
| c05 | 6.64–6.83 | tick đôi | dòng phụ |
| c06 | 7.01–7.42 | thud trầm | vùng tô / badge |
| c07 | 7.64–7.80 | beep 1kHz | dòng phụ nổi bật |
| c08 | 7.98–8.52 | lấp lánh | radar / glow |
| c09 | 8.81–9.36 | bass synth | từ khóa |
| c10 | 9.51–9.92 | thud trầm | cắt cảnh |
| c11 | 10.12–11.79 | swish + ka-ching | giá tiền |
| c12 | 11.96–12.23 | đập mạnh | từ khóa lớn |
| c13 | 12.52–13.00 | ding | mục tiêu / chữ cuối |
| c14 | 13.15–13.55 | thud trầm | thay thế |
| c15 | 13.81–14.31 | whoosh | hook / chuyển cảnh |
| c16 | 14.53–14.67 | tick rè | mũi tên chạy |
| c17 | 14.92–15.93 | boom lớn | khoảnh khắc lớn nhất |

## 9. Kiểm tra & bàn giao
- Ảnh tĩnh tại mọi mốc chữ/chuyển cảnh, sheet có khung safe-zone; kiểm tra: nhãn không bị cắt mép, chữ không đè nhãn (đổi vị trí chữ hoặc `dx` nhãn), line bám đúng đường, không line “ma” ở 3D, glow không quá dày (lõi 9–10px).
- Contact sheet cuối `fps=2`; kiểm tra mượt (4.4); `ffprobe` 1440×2560, thời lượng.
- Trả lời: 1–2 câu kết quả, bảng cảnh ngắn (thời gian | lời | hình/chữ), các **giả định cần xác nhận** (tuyến nào là tuyến nào, bản đồ mô phỏng), cách gửi hình thật để thay.
- Bản ZIP của skill có thư mục `scripts/` (track.py, cam.py, render.py, render2.py, worldgen.py, mix.py, grid.py, verify.py) là bản cài đặt tham chiếu từ dự án ĐT419B — đường dẫn `/home/claude/w/...` cần sửa theo dự án mới.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/bds-geography/_assets/ — gồm: fonts/InterDisplay-Black.otf, sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
