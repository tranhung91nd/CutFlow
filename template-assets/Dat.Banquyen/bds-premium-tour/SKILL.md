---
name: "bds-premium-tour"
description: "Dựng video TikTok dọc review/tour bất động sản sang trọng từ các clip MOV (người dẫn đi tour + b-roll nội thất): chữ teal/gold phát sáng, chữ ký FZ Photograph, chữ sau người, bảng giá, bản đồ, zoom mượt, SFX, 2K."
---

# BDS PREMIUM TOUR

Dựng video review nhà/bất động sản cao cấp dạng dọc 9:16 từ footage quay điện thoại: vài clip **người dẫn nói** (đi tour, đứng trước nhà/trong nhà) + nhiều clip **b-roll câm** (phòng khách, bếp, WC, sân...). Phong cách gốc bóc tách từ 2 video mẫu review BĐS (chữ teal glow kiểu "Về thẳng TRUNG TÂM Quận 1", b-roll panel trên, chuyển cảnh flash/strip, số đếm, dải xanh lục "data rain" dưới đáy).

Đầu ra: MP4 **1440×2560, 30fps**, H.264 CRF 15, AAC 256k, dài theo voice (thường 60–90 s).

Thư mục skill:
- `scripts/` — engine dùng lại: `gfx.py` (chữ glow + hình), `matte.py` (tách người u2net), `track.py` (dò vị trí mặt), `cut.py` (cắt ngắt/tiếng đệm), `words.py` + `asr.sh` (ASR tiếng Việt có timestamp), `transcode.sh`, `split_sfx.py`, `mix.py`, `run2.sh`.
- `examples/render_cuong_2ty550.py` — **bản dựng hoàn chỉnh** (video "Cường 2ty550", 83 s) làm khuôn: copy rồi thay timeline. Kèm `cut_config_…json`, `sfx_events_…json`.
- `assets/fonts/` — Fz-Photograph.ttf, VL_Oswald-Bold.otf, SVN-Gilroy (Light/Medium/SemiBold/XBold), VNF-Bodoni Regular.ttf.
- `assets/sfx/SFX_B_S.mp3` — gói SFX chuẩn của skill (12 tiếng).

Nếu không thấy các thư mục trên cạnh SKILL.md: lấy Project doc `bds-premium-tour/package.zip.b64.txt` (`project_read`), `tr -d ' \n\r' < file | base64 -d > pkg.zip`, giải nén.

## 0. Quy trình
1. **Lấy footage** (mục 1). Copy vào `/home/claude/src/` (không sửa file gốc). `ffprobe` từng clip: thời lượng, có tiếng nói không (mean_volume), xoay (MOV iPhone 4K HEVC xoay −90 → dọc 2160×3840).
2. **Dựng môi trường** (mục 2): copy `scripts/*` → `/home/claude/edit/` (riêng `cut.py`, `words.py`, `asr.sh` → `/home/claude/`), fonts → `/home/claude/fonts/`, `python3 split_sfx.py`, tải sherpa-onnx + model ASR + u2net.
3. Contact sheet mọi clip (`fps=1/1.5,scale=110:-1,tile=10x2`, có `drawtext` timecode) → phân loại clip voice / b-roll, ghi lại đoạn b-roll đẹp (giây) cho từng phòng.
4. **ASR từng clip voice** → đọc nội dung → chọn **thứ tự nội dung** (thường: giá → vị trí → diện tích/công năng → nội thất → pháp lý → tài chính/vay → CTA số điện thoại → chào). Viết `cut_config.json`, chạy `cut.py` → `segs.json` + `voice_cut.wav`; ASR lại `voice_cut16.wav` để có timestamp từng từ trên timeline output.
5. `bash transcode.sh <các clip dùng>` (chạy nền, ~1.3 s xử lý / 1 s video) → `python3 track.py <clip voice…>` → `track.json`.
6. Copy `examples/render_cuong_2ty550.py` → `/home/claude/edit/render.py`, **viết lại phần timeline** (mục 4–7): ZOOM, TEXTS `T(...)`, CHIPS, DIGITS/PHONE, SCENES, nội dung price/map scene.
7. `python3 render.py still t1 t2 …` (ảnh 540×960 có khung safe-zone đỏ 100–1250 × 220–1920) tại **mọi** mốc chữ chính + giữa mỗi chuyển cảnh. Ghép sheet, xem, sửa. Lặp tới khi sạch.
8. Render theo khối (mục 9) → concat → `mix.py` (mục 8) → mux → contact sheet `fps=1.5,scale=180:-1,tile` kiểm tra → gửi bằng SendUserFile kèm tóm tắt cảnh/font/SFX.

## 1. Lấy footage từ Google Drive (đã kiểm chứng)
- Shell sandbox **không** tải được drive.google.com (proxy 403); GitHub thì được.
- Nếu có connector Google Drive: dùng nó. Nếu không mà máy người dùng đang link: mở thư mục bằng built-in browser (`request_access` drive.google.com), lấy danh sách `[role=row]` (data-id + tên + dung lượng) bằng `javascript_tool`.
- Tải: trong trang drive, chèn iframe ẩn tuần tự cách nhau 4 s tới `https://drive.usercontent.google.com/download?id=ID&export=download&confirm=t`. File về `~/Downloads` (xin quyền thư mục đó). **Trình duyệt hay để lại `<uuid>.tmp` đủ dung lượng mà không đổi tên** — so dung lượng với Drive, thứ tự mtime = thứ tự tải → stage thẳng file .tmp rồi symlink thành `IMG_xxxx.MOV`. Stage ngay, đừng điều hướng tab (tmp có thể bị xoá).
- Fonts người dùng cài thêm nằm ở `~/AppData/Local/Microsoft/Windows/Fonts` (Windows) — có thể stage nếu cần font khác.
- Nhắc người dùng xoá các .tmp còn trong Downloads khi xong.

## 2. Công cụ
- Có sẵn: numpy, OpenCV (có ximgproc), PIL, scipy, onnxruntime, ffmpeg. Không pip được.
- Tải bằng curl từ GitHub vào `/home/claude/tools/`:
  - `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2`
  - `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2` (encoder/decoder/joiner `-epoch-12-avg-8.onnx`)
  - `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx`
- `asr.sh <wav16k>` in JSON; `words.py a.wav …` → `a.words.json` = [[từ, giây]] (timestamp = đầu từ +0.10 s).

## 3. Cắt voice (`cut.py`)
- RMS 20 ms, ngưỡng = max−32 dB, nới 40 ms đầu / 80 ms cuối mỗi đoạn có tiếng, gộp khe ≤150 ms, bỏ đoạn <80 ms, fade 8 ms mỗi mối nối. Kết quả nhịp nói liền, không hụt chữ.
- `fill`: bỏ tiếng đệm "rồi / ha / đó / à" (lấy mốc từ ASR: [đầu từ đệm − 0.08, đầu từ kế]). Kiểm tra lại bằng ASR bản cắt; nếu còn thì nới mốc.
- Bỏ các đoạn nhiễu ngắn sau từ cuối cùng.
- In bảng ranh giới clip trên timeline output (`CUM`) — **mọi chuyển cảnh giữa 2 clip voice phải đặt đúng ranh giới này**; các vết cắt giữa câu trong cùng clip thì giấu bằng b-roll/chuyển cảnh hoặc đổi mức zoom.

## 4. Phong cách chữ (gfx.py + `sprite()` trong render)
| style | Font | Màu | Dùng cho |
|---|---|---|---|
| `big` | VL_Oswald-Bold, IN HOA, tracking .012 | TEAL gradient (235,255,252)→(40,205,200)→(0,132,145), glow (0,235,215) | từ khoá chính |
| `gold` | Oswald | GOLD (255,250,228)→(236,186,96)→(176,120,40), glow (255,176,60) | tiền, số, SĐT |
| `silver` | Oswald | trắng–bạc | giá cũ (gạch đỏ) |
| `small` / `smallb` | SVN-Gilroy Medium / SemiBold, trắng, bóng đổ | | dòng dẫn nhỏ phía trên |
| `script` / `scriptg` | **Fz-Photograph.ttf**, ×1.5 cỡ khai báo, stroke 1, glow | trắng / vàng | chữ ký tay (font phụ có chân viết tay) |
| `serif` | VNF-Bodoni, bạc | | chữ khổng lồ **sau người** (3KM, 70%) |
- Glow = blur σ 0.05·size ×0.6 + σ 0.17·size ×0.38, cộng kiểu add; bóng đổ σ 0.06·size. Toàn bộ khung là **RGB float 0..1** (frame OpenCV đọc vào thì `[..., ::-1]`), nếu không màu teal/gold bị đảo.
- Bố cục một nhóm chữ (giống video mẫu): `small` y≈820–860 → `big` y≈1000–1010 (200–250 px) → `script` lệch phải, y≈1180–1300, xoay ±4–8°. Tâm x = 675 (safe-zone TikTok x 100–1250, y 220–1920). Tự co chữ nếu rộng >1060 px.
- **Chữ sau người**: trong cảnh người nói, mọi chữ `big/gold/silver/serif/script` có y ≥ 1150 tự động vẽ **sau** người (matte u2net trên khung nền, guided filter) — mặt không bao giờ bị che. Chữ `small` luôn ở trước. Chữ khổng lồ `serif` (500–600 px, y≈1240) đặt sau đầu như mẫu "RIVER".
- Chuyển động:
  - `big`: từng ký tự vào lệch 0.035–0.045 s, mỗi ký tự 0.36 s easeOutCubic: alpha, trượt từ phải 0.22·size, blur 0.10·size→0, glow tăng ×1.6→1; cả cụm scale 1.06→1 trong 0.5 s; vệt sáng chéo (`shine`) quét qua ~0.4 s sau khi hiện.
  - `small`: gõ từng ký tự 0.028 s, mỗi ký tự trồi lên 0.35·size.
  - `script`: wipe trái→phải 0.55 s easeInOutSine như đang viết.
  - Suốt đời chữ: scale 1→1.035 (drift). Thoát: 0.22 s mờ + blur + trôi lên 30 px + scale 1.05.
  - Số đếm: `counter=(t0,t1,v0,v1,fmt)` easeOutCubic (0→300 TRIỆU, 2,85→2,55 TỶ, 0→70%, 0→800 TRIỆU).
  - Giá cũ: `strike=t` vẽ vạch đỏ glow chéo 0.3 s, rồi `dim` còn 45 %.
- Mỗi câu voice quan trọng phải có chữ; chữ hiện đúng **đầu từ** theo ASR output.

## 5. Cảnh (SCENES) & chuyển cảnh
Loại cảnh:
- `speaker` — clip voice theo `segs` (frame nguồn khớp thời gian voice). Camera: `ZOOM` keyframe (t0,t1,v0,v1,ease); tiêu điểm = mặt (track.json, median+trung bình trượt); khi zoom ≥1.3 kéo mặt dần về (675, 0.53·H); kẹp để không lộ viền. Có thể thêm `panel=(clip_broll, giây_nguồn, ta, tb)`: b-roll chiếm 1180 px trên, mép dưới feather 320 px + đường sáng teal, trượt xuống 0.5 s / trượt lên 0.4 s (kiểu video mẫu 1).
- `broll` — b-roll toàn màn, push 1.0→1.10 (hoặc 1.12→1.0), `band=True` thêm dải xanh lục đáy (gradient tối + vệt sáng dọc chạy lên) + hạt bụi sáng vàng/teal; `sparkle=True` thêm quầng sáng ấm.
- `card` — b-roll trong khung bo 56 px 1000×1500 ở giữa, nền là chính b-roll mờ tối + quầng teal/vàng, viền teal tự vẽ quanh chu vi 0.9 s, khung bồng bềnh nhẹ, vào bằng easeOutBack.
- `price` — cảnh đồ hoạ giá: nền b-roll mặt tiền mờ tối, quầng màu, dải xanh đáy, hạt; "Hôm nay" + script vàng "chủ đại hạ giá" + giá cũ bạc bị gạch + "giảm còn" + giá mới vàng 330 px đếm lùi; khung viền vàng tự vẽ + 4 góc ngoặc teal trượt vào; lúc chốt số: vòng sáng lan + shine.
- `map` — bản đồ tối tự sinh (đường phố xiên, ô nhà, sông, lưới), camera trôi/zoom 1→1.12; pin A teal (nhãn kính "CHỢ …") → tuyến đường neon vẽ dần có chấm đầu → nhãn tên đường chạy dọc tuyến → huy hiệu vàng "3 KM" bật easeOutBack → pin B vàng "KHU NHÀ". Đổi tên/điểm theo lời voice.

Chuyển cảnh (`trans` của cảnh vào): `flash` (light-leak ấm + bloom trắng, ±0.3 s), `whip` (lia dọc 900 px + motion blur, 0.12 s ra / 0.22 s vào), `zoomblur` (1.25→1 + radial blur 0.3 s), `strip` (6 dải dọc trượt lên lệch 0.045 s, mép sáng teal), `cardswap` (thẻ cũ trượt trái, thẻ mới từ phải). Luân phiên, không lặp cùng kiểu 2 lần liền.

Khung mẫu (83 s): hook speaker (zoom-out 1.40→1.06) → panel b-roll khi nói giá cũ → `price` (flash) → speaker vị trí + "3KM" sau đầu → `map` (strip) → speaker diện tích → montage b-roll công năng 5 shot (phòng ngủ/WC/phòng thờ/sân trước/sân sau, mỗi shot 1.1–2.4 s, chữ 1 dòng lớn y≈1490) → b-roll nội thất (flash) → speaker "dọn vào ở liền" → speaker pháp lý (panel) + "70%" sau đầu → `card` "nơi an cư" (flash) → speaker "800 triệu" → 3 `card` + chip tick gói vay → speaker "8–10 triệu" → b-roll sang trọng "an cư lý tưởng" (flash, sparkle) → speaker CTA: SĐT + chip "Video nhà / Vị trí / Pháp lý" + "gọi ngay" + "Em … xin chào" (zoom-out 1.18→1.0, fade cuối 0.35 s).

## 6. Zoom nhấn (mượt, không giật)
- Đầu mỗi cảnh speaker: zoom-out 1.30–1.40 → 1.05–1.08 easeOutQuint 0.5–0.7 s; sau đó trôi chậm +0.06 (easeInOutSine) tới hết cảnh.
- Từ khoá nhấn (số tiền, diện tích, sổ hồng, góp/tháng, SĐT): punch-in 1.1 → 1.45–1.62 easeInOutCubic 0.6 s, bắt đầu ~0.2 s **trước** từ; giữ, rồi nhả về 1.1 trong 0.6 s.
- Vết cắt giữa câu cùng clip: đổi hẳn mức zoom ngay tại vết cắt (1.14 → 1.22…) để thành "jump zoom" có chủ đích.

## 7. Phần tử chuyển động khác
- Chip kính (`CHIPS`): pill tối 62 %, viền teal glow, icon tick, chữ Gilroy SemiBold 58; bật easeOutBack 0.4 s, xếp chồng cách 140 px, hiện đúng từ.
- Pill SĐT: kính tối + viền vàng tự vẽ 2 chiều + icon điện thoại; từng chữ số bật đúng lúc đọc (`DIGITS` = mốc ASR các từ "không/bảy/tám…"); đọc xong thu nhỏ 0.64 và trượt xuống y≈1790, giữ tới hết video.
- Hạt bụi sáng, quầng màu, vignette, grade (sat ×1.07, contrast ×1.06) toàn cục.

## 8. Âm thanh (`split_sfx.py` → `mix.py T_END`)
- Voice: highpass 70 Hz → compressor 2.5:1 → loudnorm I −14.
- Gói `SFX_B_S.mp3` cắt thành c00–c11:
  - c00 shimmer/chuông lấp lánh → flash, chữ sang trọng
  - c01 synth bounce → chữ lớn (kết, an cư)
  - c02 click gỗ ngắn → tick từng chữ số SĐT (−6 dB), chữ phụ
  - c03 synth stinger → giá, pháp lý, chữ chính
  - c04 sub boom → chốt số tiền / 70% / khoảnh khắc lớn nhất (≥8 s mới dùng lại)
  - c05 tick đều → chạy số đếm (−4 dB)
  - c06 whoosh → whip/strip/zoomblur, trượt pill
  - c07 glitch số → strip, gạch giá
  - c08 tonal plop · c09 plop/pop · c10 pop ngắn → chip, pin, thẻ
  - c11 drum hit ngắn → chữ chính thường
- Quy tắc: mỗi chữ chính 1 SFX; chuyển cảnh trùng chữ (<0.1 s) chỉ dùng 1 SFX; không 2 tiếng giống nhau liền nhau; đặt peak SFX đúng frame chữ bung (start = t − peak − 0.03).
- Âm lượng: chuẩn hoá theo RMS quanh peak = **1.45× RMS voice** ± gain từng sự kiện → SFX to, rõ, không chìm. Limiter 0.89. Đích ≈ −13 LUFS.
- `sfx_events.json` = [[t, clip, dB], …] (~0.5–0.9 sự kiện/giây; xem ví dụ 71 sự kiện).

## 9. Render — tránh OOM
- Sandbox giới hạn ~4.5 GB RAM cho cả cgroup. Mỗi tiến trình render ~1.2–1.5 GB nếu: chỉ giữ **≤3 VideoCapture** mở (LRU), `SP_CACHE` sprite ≤12, cache hình động tự xoá khi >60 khoá, onnxruntime `enable_cpu_mem_arena=False`. (Đều có sẵn trong file ví dụ.)
- Chia 6 khối ~417 frame, chạy **2 tiến trình song song**, từng cặp (`run2.sh` dạng `… & … & wait`), bằng Bash `run_in_background`, không dùng nohup. Tốc độ ~1 s/frame/tiến trình → 83 s video ≈ 30–35 phút.
- Chờ bằng `until [ -s <output task> ]` hoặc `kill -0 <pid>` — **không** `pgrep -f` (tự khớp chính lệnh chờ).
- Concat `-f concat -c copy`, mux `mix.wav` AAC 256k `-shortest -movflags +faststart`. Kiểm tra số frame từng khối = 417.

## 10. Kiểm tra trước khi gửi
- Chữ không tràn safe-zone; không chữ nào đè mặt; script FZ Photograph đủ dấu tiếng Việt (kiểm cmap); số tiền/SĐT đúng lời voice.
- Không khựng hình ở ranh giới cảnh; zoom không lộ viền.
- Gửi file + tóm tắt: thứ tự nội dung, font, các cảnh đồ hoạ, số SFX; ghi chú những gì không làm được (vd. thiếu font) và file rác (.tmp) cần xoá.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/bds-premium-tour/_assets/ — gồm: fonts/Fz-Photograph.ttf, fonts/FzPhotograph.ttf, fonts/Oswald-Bold.ttf, fonts/Oswald-ExtraLight.ttf, fonts/Oswald-Light.ttf, fonts/Oswald-Medium.ttf, fonts/Oswald.ttf, fonts/SVN-GILROY BLACK ITALIC.OTF, fonts/SVN-GILROY BLACK.OTF, fonts/SVN-GILROY BOLD ITALIC.OTF, fonts/SVN-GILROY BOLD.OTF, fonts/SVN-GILROY HEAVY ITALIC.OTF, fonts/SVN-GILROY HEAVY.OTF, fonts/VnBodoni.TTF, fonts/VnBodoniH.TTF, fonts/VNF-Bodoni Regular.ttf, sfx/SFX_B_S.mp3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
