---
name: "review-app-datct"
description: "Dựng video TikTok dọc review app AI từ clip mẫu nói + quay màn hình: hook logo sau đầu, chữ vàng UTM Avo, khung review + sub giữa, camera movement, cắt lặng, SFX, 3K + panel Dat.Banquyen."
---

# Review App - DatCT

Đầu vào: **video 1** = mẫu nói (talking head dọc 1440x2560, đã có voice), **video 2** = quay màn hình dùng app (1920x1200, thường 60fps, dài 10–20 phút), có thể kèm **video mẫu phong cách**, logo/ảnh web sản phẩm, nền black-wave. Đầu ra: video 1620x2880 (3K dọc) 30fps, voice gốc giữ nguyên chất lượng, + dự án trong panel **Dat.Banquyen - Trình chỉnh sửa video**.

Video mẫu dựng bằng skill này: "Hubitos Review" (review nền tảng AI hubitos.ai, 1:45).

Gói kèm (ZIP `Review_App_DatCT.zip`, hoặc project doc `review-app-datct/package.zip.b64.txt` chỉ chứa scripts → `base64 -d | unzip`). Giải nén vào `/home/claude/rad/` (scripts/, assets/):
- `scripts/render_example.py` – engine render hoàn chỉnh của video mẫu. Copy thành `/home/claude/work/render.py`, **chỉ sửa phần cấu hình**: `REVIEW`, `FULLSEG`, `PUNCH`, `GROUPS`, `BANDS`, `CARDS`, `ROWS`, `SHOTS`, các hàm `draw_hook/draw_social/draw_bulb/draw_end_logo`. Chạy: `TH=… SCR=… DUR=… python3 render.py out.mp4 f0 f1 [stills "t1,t2"]`. Biến `RK` = tỉ lệ so với 1440 (1.125 → 3K, 0.5 → 720p cho panel), `NOTEXT=1` = bỏ chữ (làm nền panel).
- `gfx.py` (easing, ghép lớp, chữ vàng gradient, logo card), `gfx2.py` (icon app Word/PPT/Excel/TikTok/Facebook/Instagram/YouTube/bóng đèn vẽ vector, ô icon + nhãn, polaroid, con trỏ mới, vòng sáng), `textfx2.py` (nhóm chữ ngực 4 kiểu động + phụ đề giữa).
- `asr_setup.sh` (tải whisper-turbo, zipformer-vi, sherpa binary, RVM từ GitHub release), `asr.py` (whisper turbo – câu + chính tả), `asr_words.py` (zipformer – thời điểm từng từ), `matte.py` (tách nền người RVM → matte.mp4), `track.py` (dò con trỏ chuột Windows trong video màn hình), `find_gaps.py` (cuts.json), `mix_example.py`, `assemble.sh`, `gen_project.py` (project.json cho panel), `gen_wave.py` (nền wave dự phòng).
- `assets/fonts/` UTM Avo (thường, Bold, Italic, Bold Italic) · `assets/sfx/SOUND_HAY_DAY.MP3` · `assets/icons/` openai/gemini/claude (SVG chính thức) · `assets/cursor/` mẫu con trỏ hand/arrow · `assets/bg/black_wave.mp4`.
- Thiếu font/SFX/nền: font lấy từ panel Dat.Banquyen (`fonts/AvoB.ttf`… qua read_file) hoặc file người dùng gửi; SFX ở project doc `sfx/SOUND_HAY_DAY.MP3.b64.txt`; nền chạy `gen_wave.py`; icon PNG tạo lại bằng `rsvg-convert -w 512` từ SVG.

## 0. Quy trình (task list)
1. Phân tích mẫu & nguồn → 2. ASR + cắt lặng → 3. Matte người → 4. Lên kịch bản cảnh (full / review) + chọn đoạn màn hình → 5. Dò con trỏ → 6. Render stills, sửa → 7. Render full theo phần → 8. Mix → 9. Ghép + cắt frame lặng → 10. Kiểm tra → 11. Panel → gửi.
Không hỏi lại người dùng những gì tự làm được (vị trí, chọn cảnh, tìm ảnh). Ảnh/logo phải là thật (SVG chính thức, chụp từ web/video quay màn hình), **không tự chế logo**.

## 1. Phân tích
- Mẫu: `fps=4,tile` contact sheet, crop riêng nửa "After" nếu là before/after. Ghi lại: kiểu chữ, vị trí, element, zoom, chuyển cảnh.
- Video màn hình: sheet 1 ảnh/10 s có timecode (`drawtext %{pts\:hms}`), rồi soi 1 s/ảnh ở đoạn quan trọng. Lập bảng **mốc nguồn**: lúc mở menu, lúc rê chuột vào từng mục, trang nào ở giây nào; đọc toạ độ pixel (lưới đỏ 100 px) của các thẻ/ô sẽ zoom vào.
- Video màn hình 60fps: mọi thứ tính theo giây nguồn, đọc frame `round((ts-s0)*60)`.

## 2. Voice
- `bash asr_setup.sh`; `ffmpeg -i TH -vn -ac 1 -ar 16000 voice16.wav`.
- `asr.py` (whisper turbo, chia đoạn ≤25 s tại khoảng lặng) → câu đúng chính tả, tên riêng; `asr_words.py` → thời điểm từng từ. Ghép lại: chữ theo whisper, thời gian theo zipformer. Tên model/sản phẩm viết theo **lời nói**; nếu khác giao diện (vd nói "GPT 5.1", app ghi "GPT-5.4 Mini") thì báo người dùng.
- **Cắt lặng mặc định** (người dùng thích nhịp nhanh): `find_gaps.py voice16.wav cuts.json --min 0.15 --margin 0.035 --keep <đoạn ngừng kịch tính>`. Giữ nguyên khoảng ngừng tạo kịch tính (vd "…email **thì ai làm?**"). Video mẫu cắt 46 chỗ ≈ 7 s (1:52 → 1:45).
- Mọi cấu hình giữ theo **thời gian voice gốc**; render theo thời gian gốc rồi `assemble.sh` bỏ frame trong cuts.json (jump-cut ở chỗ lặng). Mix cắt voice cùng frame, crossfade 8 ms, SFX dời bằng `remap()`.

## 3. Matte
`TH=… python3 matte.py` → `work/matte.mp4` (720x1280, ~2.5 fps trên 2 CPU – chạy nền ngay từ đầu). Dùng cho: logo pop sau đầu, ảnh polaroid sau người, làm tối nền giữ sáng mặt, đầu nhô khỏi khung review.

## 4. Bố cục & cảnh (đơn vị thiết kế 1440x2560, nhân `K` khi vẽ)
**A. Cảnh mẫu nói (full)** – zoom nền 1.04→1.07 trôi đều; mở đầu 1.10→1.04 (0.8 s). Zoom nhấn (`PUNCH`) 1.12–1.14 ở 4–5 câu đắt nhất (vd "KHOÁI LẮM", "PROMPT BẰNG TAY", "AI LÀM?", "BÍ Ý TƯỞNG", "1.500 CREDITS"), vào 0.5 s easeInOutCubic, ra 0.8 s easeInOutSine – không spam.

**Hook 5 s đầu**: khi voice đọc tên từng app → ô logo trắng bo góc 300 px, glow vàng, **bật mạnh** (scale 0→1 easeOutBack s=3, xoay +28°→góc, vòng sáng vàng toả 0.5 s), nằm **cao trên đầu**, chỉ chân ô bị tóc che (trái (300,520) −10°, giữa (720,330), phải (1140,520) +10°). Sau ô đầu tiên: **nền tối 50 %**, người giữ nguyên sáng (matte). Câu "gom vào một chỗ" → 3 ô dồn về cụm trên đầu; hết ý thì phóng nhẹ + mờ + nhoè.

**Chữ ngực (full)**: dòng nhỏ UTM Avo Italic trắng 58 px (hiện từng từ, trượt lên 0.26 s) + **từ khóa UTM Avo Bold Italic vàng gradient** (#FFFAE4→#FDE298→#EEB654→#BA7828), glow cam 2 lớp, bóng tối 2 lớp, 150 px (tự co ≤1080 px) + dòng đuôi canh phải. Khối bắt đầu y=1688, tâm x=675, dưới cằm, không quá y≈1960. Khoảng cách: dòng nhỏ → từ khóa `0.22·ks`, từ khóa → đuôi `0.30·ks` – **chữ không bao giờ chồng chữ**. **Xen kẽ 4 kiểu** từ khóa: `drop` (rơi nảy lò xo), `pop` (từng chữ bật scale), `rise` (trượt lên + nhoè), `fall` (rơi nhẹ). Cả khối phóng 1→1.03, tắt 0.22 s (mờ + nhoè + phóng 1.04).

**Hình khi mẫu nhắc tới** (như mẫu vani.editor): polaroid khung trắng 330 px, chú thích Avo Bold vàng nâu, 2 bên đầu (300,1150) −8° và (1140,1150) +7°, **sau người** (matte), bật scale 0.35→1 + xoay + trượt lên 0.55 s, trôi nhẹ. Ảnh cắt từ chính video màn hình (thumbnail template, sản phẩm, kết quả, danh sách model…). Ý liệt kê (Hình ảnh/Góc máy/Nhịp dựng, Kịch bản/Tài liệu/Email, **Word/PowerPoint/Excel bằng icon app thật**) → hàng ô icon 190 px **canh giữa khung** (x=720, cách 300), nhãn Avo Bold dưới ô, tâm y=1790, bật lần lượt theo từ. Ý "mạng xã hội" → 4 icon TikTok/Facebook/Instagram/YouTube vòng trên đầu; "bí ý tưởng" → bóng đèn; tên sản phẩm cuối video → thẻ logo trắng lớn trên đầu.

**B. Cảnh review** (như mẫu): khung quay màn hình **tràn ngang** y 0→1232 (có bóng đổ dưới) · **một dòng phụ đề duy nhất** ở giữa y=1340: UTM Avo **Italic thường**, trắng, 60 px, từng từ hiện nhẹ – không chữ vàng, không element, không font khác trong dải này · khung người x 290→1150 (860 rộng), mép trên y=1570, bo 64, kéo quá đáy; người thu nhỏ để thấy **vai + mic** (scale nguồn 860/1440, nguồn y=813 ở mép trên), **đầu nhô lên khỏi mép khung** nhờ matte.
- Chuyển full ↔ review **0.7 s easeInOutCubic**: người co từ toàn khung vào khung (nội suy affine), bo góc tăng dần, khung màn hình trượt từ trên xuống, chữ ngực mờ theo (1−p)², phụ đề hiện theo p².
- Logo sản phẩm khi được nhắc: ảnh trang web trong khung trên, tối 45 % + thẻ logo bật **giữa khung web** (không đè phụ đề).

**Màn hình quay (SHOTS)**: mỗi shot = `tmap` (thời gian voice → giây nguồn, đơn điệu) + `kf` camera `(t, cx, cy, w)` theo px nguồn + `hl` khung đánh dấu + `cur` (đường con trỏ cho ảnh tĩnh).
- **Khớp lời**: chỉnh `tmap` để đúng lúc nói tên mục thì nguồn đang rê chuột/chọn đúng mục đó (được cắt nhảy giữa các đoạn nguồn, crossfade 0.3 s). Không để màn hình trễ hơn lời nói.
- **Camera movement**: zoom/lướt trái-phải-trên-dưới **đúng vùng đang nói** (ô template theo loại, cột model, thẻ trợ lý), chuyển 0.4–0.9 s easeInOutCubic, giữ trôi nhẹ; khung xanh lá (150,225,70) glow + làm tối 16 % ngoài vùng. Vùng cắt luôn trong y 88→1160 (bỏ thanh trình duyệt/taskbar). Khung = 1440/1232.
- Danh sách/lưới tĩnh (ít chuyển động) → dùng **1 frame tĩnh** + camera đi từng ô + con trỏ tự vẽ đi theo.
- **Con trỏ**: `track.py` dò hand/arrow (TM_CCOEFF_NORMED ≥0.8) → xoá con trỏ gốc (inpaint TELEA) → vẽ con trỏ mới (mũi tên đen viền trắng 54 px, glow xanh), vị trí làm mượt Gaussian 0.07 s, mờ dần khi mất dấu.

## 5. Âm thanh (`mix_example.py`)
- **Voice giữ nguyên bản gốc** (không nén, không loudnorm, không đổi tiết tấu) – chỉ cắt lặng.
- SFX SOUND_HAY_DAY: c01 plop / c10 / c00 tick / c05 / c06 thud / c09 bass / c12 hit / c03 drum / c15 whoosh (−5 dB, chỉ khi vào khung review) / c17 boom (≤2 lần: logo sản phẩm) / c11 ka-ching (số credit/tiền). Đặt khi từ khóa chính hoặc element bật, **thưa** (~1 tiếng/2–2.5 s, pop thứ 2–3 trong một hàng −3..−4 dB, không lặp cùng clip liên tiếp). RMS quanh đỉnh = 1.4× voice. Chống vỡ tiếng bằng hạ SFX cục bộ (không limiter lên voice).

## 6. Render & giao
- Stills trước: `python3 render.py x 0 3360 "0.5,1.4,6.2,…"` → tile 6x2 xem chồng chữ, che mặt, lệch khung, chuyển cảnh (soi cả frame giữa chuyển cảnh).
- **Bộ nhớ** (sandbox ~7 GB): `MALLOC_ARENA_MAX=2`, render **tuần tự từng phần ~700–1000 frame** (2 tiến trình 3K song song bị OOM-kill). Kiểm số frame mỗi phần bằng `ffprobe -count_frames`, phần bị kill thì render tiếp từ frame cuối còn tốt. Tốc độ ~0.55–0.85 s/frame ở 3K.
- `bash assemble.sh out.mp4 part1.mp4 part2.mp4 …` → bỏ frame lặng, mux AAC 320k, H.264 25 Mbps (file 3K ~330–350 MB, giới hạn gửi 400 MB).
- Kiểm: seam giữa các phần, đồng bộ môi, tổng thời lượng = (frame giữ)/30.

## 7. Panel Dat.Banquyen
- Nền panel: `RK=0.5 NOTEXT=1 python3 render.py base_raw.mp4 0 N`, bỏ frame lặng, H.264 ~1.25 Mbps (≤20 MiB/file). `voice.mp3` = voice gốc đã cắt; `peaks.json` (50 giá trị/s), `thumbs.jpg` (1 ảnh/s 40x72 ghép ngang).
- `RENDER=work/render.py MIX=work/mix.py DUR=… CUTS=work/cuts.json TITLE=… OUT=… python3 gen_project.py` → project.json: nhóm chữ ngực = item `gold` (font AvoBI, anim drop/pop/rise) + `smalli` (AvoI, anim word, `wt`), phụ đề giữa = `smalli` x=720 y=1340; segments talk/vo; sfx theo tên panel; thư viện ảnh = các ảnh cắt.
- Ảnh/element (polaroid, ô icon, logo) phải **sửa được trong panel** (thêm/sửa/xoá/đổi cỡ): khi xuất nền tắt chúng và đưa vào item ảnh; ảnh nằm sau người thì giữ lớp sau người nếu panel hỗ trợ.
- Thêm vào panel có sẵn (slug b9221d72-ba8e-40f3-b0c3-fa09c647f8de): `p/<id>/…` + thêm dòng vào `projects.json`. Phiên không sửa được artifact đó (lỗi session_network_off) → tạo bản panel mới: index.html (read_file của panel gốc) + fonts + sfx + project, `declare_capabilities` giống bản gốc (assets, db rules projects view/interact, downloads, user), copy `fonts/FzPhotograph.ttf` bằng copy_file, rồi báo người dùng.

## 8. Lỗi đã gặp
- cv2.GaussianBlur viền mặc định reflect → sprite có khung mờ: gfx.py ép BORDER_CONSTANT + cắt alpha <0.015.
- Cache mask full-frame làm tràn RAM: giữ ≤6 mặt nạ, chỉ giữ ảnh panel của shot hiện tại và shot trước (crossfade).
- Phụ đề dải giữa vẫn vẽ khi khung đang trượt về full → nhân độ đậm theo p².
- huggingface / mediapipe model bị chặn; GitHub release tải được.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/review-app-datct/_assets/ — gồm: fonts/Avo.ttf, fonts/AvoB.ttf, fonts/Fz-Photograph.ttf, fonts/FzPhotograph.ttf, fonts/SVN-Avo.ttf, sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
