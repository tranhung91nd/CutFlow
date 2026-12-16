---
name: "reviewapp2-datct"
description: "Dựng video TikTok dọc review app/công cụ (ReviewApp2-DatCT): talking-head + ảnh chụp/quay màn hình, chữ xanh dương gradient UTM Avo thẳng baseline, khung review nền black-wave, hook gõ prompt, SFX, 3K + panel Dat.Banquyen."
---

# ReviewApp2 - DatCT

Đầu vào: **video mẫu nói** (talking head dọc, thường 4K 2160x3840, có voice; có thể có **đoạn đen** = chỗ trống chèn cảnh review), **ảnh chụp màn hình** app/panel (và/hoặc video quay màn hình), video **nền black wave**, font **UTM Avo** (thường/Italic/Bold/Bold Italic), video mẫu phong cách. Đầu ra: MP4 **1620x2880 (3K) 30fps**, ~23 Mbps (≤ 400 MB), voice gốc giữ nguyên + dự án trong panel **Dat.Banquyen - Trình chỉnh sửa video**.

Video mẫu dựng bằng skill này: "Review Panel Claude" (2:02) – giới thiệu panel chỉnh sửa video trên Claude.

## Gói script
Project doc `reviewapp2-datct/package.zip.b64.txt` → `base64 -d > p.zip && unzip p.zip -d /home/claude/` → `ReviewApp2_DatCT/scripts/`:
- `gfx.py` – easing (eio/eout/eback/espring), sprite chữ (`gold_sprite` = chữ gradient xanh dương + glow xanh, `white_sprite`), `card_sprite` (polaroid), `cursor_sprite`, `paste`, `rrect_mask`. **`mask_text` dùng hộp dọc cố định theo font (`vbox`) và độ rộng = advance (`getlength`) → mọi từ/chữ cùng y nằm trên 1 baseline.**
- `render.py` – engine hoàn chỉnh. Chỉ sửa phần cấu hình: `FIX` (sửa chính tả ASR theo chỉ số từ), `GROUPS`, `REVIEWS`, `NOP`, `SHOTS`, `POLAS`, `TYPE_SEQ/TYPE_WIN`, `PROMPT`, `PUNCH`, `FACE`, `CARD/CROP`. Chạy: `python3 render.py out.mp4 f0 f1` hoặc stills `python3 render.py st.png 0 0 "t1,t2,…"` (lưới 6 cột). `RK=0.5 NOTEXT=1` = nền panel 720p.
- `asr_setup.sh` (zipformer-vi + sherpa binary + RVM từ GitHub release), `asr_words.py` (→ `words_raw.json` [từ, start, end]), `find_cuts.py` (→ `cuts.json`), `mix.py` (voice + SFX, cắt lặng), `gen_project.py` (project.json cho panel), `device_fetch.md` (lấy file lớn từ máy người dùng).
- SFX: project doc `sfx/SOUND_HAY_DAY.MP3.b64.txt` (đọc trả về file local) → tách clip theo silencedetect -45dB d=0.12 → `sfx/cNN.wav` (c00 tick, c01 plop, c05, c06 thud, c09 bass, c10 ding, c12 hit, c15 whoosh, c17 boom).
- Font: file người dùng gửi (`UTM_Avo*.ttf`) hoặc panel `fonts/Avo*.ttf` (read_file paths). Đường dẫn font ở `gfx.FONTS`.

## Quy trình (task list)
1. **Lấy nguồn**: file trên máy → `device_request_folder_access` thư mục, rồi theo `device_fetch.md` (device_bash ≤45 s, chia đoạn 10 s, nén 1440x2560 crf17, stage từng lô). Ghép ở workspace thành `src.mp4` (1440x2560).
2. **Phân tích mẫu**: contact sheet `fps=2,tile=10x3` có timecode; ghi lại kiểu chữ, element, zoom, chuyển cảnh. Sheet 1 ảnh/s của nguồn; dò đoạn đen bằng độ sáng trung bình.
3. **Voice**: `bash asr_setup.sh` → `asr_words.py voice16.wav`. **Luôn tự nhận dạng giọng – không bao giờ nói không đọc được; mạng GitHub đi qua proxy được, phải thử thật trước khi kết luận.** Sửa chính tả trong `FIX` (penal→panel, cáp cắt→CapCut, sko→Scale, polsion→Position, rots→Rotate, sped→split, chuộc/sục→source, tex/tach→text, clod/crop/cros→Claude, phong→font, prom→prompt, thamli→timeline, a i→AI).
4. **Cắt lặng**: `find_cuts.py` (ngưỡng -33 dB, ≥0.2 s, margin 0.05/0.04). Render theo thời gian gốc; render.py tự bỏ frame trong cuts.
5. **Kịch bản cảnh** (mọi thời điểm lấy từ chỉ số từ `T(i)`):
   - **Cảnh nói (full)**: nhóm chữ ngực = dòng nhỏ UTM Avo Italic trắng 58 hiện từng từ + **từ khoá UTM Avo Bold Italic xanh dương gradient** (#F0FAFF→#A5DCFF→#4696FF→#1E50DC, glow xanh) 150 px tự co ≤1080, + đuôi canh phải. Khối bắt đầu y=1688 (đơn vị 1440x2560), tâm x≈700. Xen kẽ anim `drop/pop/rise/fall`, thoát 0.22 s mờ+nhoè+phóng. Ảnh polaroid (chính ảnh chụp màn hình) bật **trên đầu** khi lời nhắc tới.
   - **Cảnh review** (`REVIEWS`): nền black-wave; khung màn hình trên (60,150)-(1380,1300); 1 dòng phụ đề Italic trắng 60 giữa y=1405; người nói trong khung bo góc viền xanh (250,1520)-(1190,2330). Chuyển full↔review 0.7 s easeInOutCubic (người co vào khung, màn hình trượt từ trên xuống).
   - **Đoạn đen trong nguồn** → layout `NOP` (không khung người): màn hình lớn (50,330)-(1390,1940), phụ đề y=2060; khung người phải rút hết trước khi đen bắt đầu.
   - **SHOTS**: `view` (ảnh lớn ≥1000 px, camera `(t,cx,cy,w)` theo px ảnh, w tự kẹp để lấp khung) hoặc `card` (ảnh nhỏ nổi như thẻ, w=None = vừa khung, phóng tối đa 4x). `highlights (t0,t1,rect)` = khung xanh lá glow + tối 30% ngoài vùng; con trỏ tự vẽ bay tới vùng đang nói. Mỗi mục được nhắc tên → zoom/khung đúng lúc đó; crossfade 0.32 s giữa shot.
   - **Hook gõ prompt** (đánh vào nỗi đau): ô nhập câu lệnh kính tối viền xanh trên đầu, gõ từng chữ → bấm gửi (nút xanh nhấp, khung rung) → xoá gõ lại; nhãn đỏ "Lần 1 → Lần 28" đếm vọt lúc nói "hàng chục lần". Cấu hình `TYPE_SEQ`.
   - **Thẻ câu lệnh** (`PROMPT`) khi mẫu đọc câu lệnh: thẻ kính tối, tiêu đề "Câu lệnh:" xanh, chữ gõ theo từng từ của voice.
   - **Zoom nhấn** `PUNCH` 4–5 câu đắt nhất: +12 %, vào 0.5 s easeInOutCubic, ra 0.8 s easeInOutSine; nền trôi 1.045±0.02; mở đầu 1.10→1.045.
6. **Stills trước**: 12–24 thời điểm (hook, mỗi chuyển cảnh, giữa mỗi highlight, CTA). Kiểm chữ chồng, che mặt, lệch khung, **soi crop độ phân giải thật để chắc chữ thẳng baseline**.
7. **Render**: `MALLOC_ARENA_MAX=2`, 2 tiến trình song song (0–1900, 1900–N) ~0.5 s/frame → ~15 phút cho 2 phút video. Kiểm số frame (= frame giữ lại).
8. **Mix** (`mix.py`): voice gốc nguyên bản; SFX đặt khi từ khoá/element bật, ~1 tiếng/2 s, whoosh −5 dB khi vào review, boom ≤2 lần; RMS quanh đỉnh SFX = 1.4× voice; chống vỡ bằng hạ SFX cục bộ; cắt theo cuts với fade 4 ms (không overlap để giữ đúng độ dài).
9. **Ghép**: concat 2 phần + mix.wav → libx264 fast **-b:v 23M** maxrate 30M, AAC 320k, faststart (≈360 MB). Gửi SendUserFile + device_commit_files vào thư mục nguồn của người dùng.
10. **Panel**: `RK=0.5 NOTEXT=1` render nền → concat → 1250 kbps (<20 MB); thumbs `fps=1,scale=40:72,tile=<giây>x1`; peaks 50/s; voice.mp3 = voice đã cắt; `gen_project.py` (thời gian đã remap theo cuts; từ khoá = item `gold` với font AvoBI, c1 #f0faff, c2 #3d8bff, glow #2f7bff; phụ đề/dòng nhỏ = `smalli` anim `word` + `wt`; polaroid = item image frame card; SFX tên panel pop/bass/bpop/ding/drum/thud/bhit/whoosh/boom). `publish_files` vào slug b9221d72-ba8e-40f3-b0c3-fa09c647f8de: `p/<id>/…` + cập nhật `projects.json` (giữ dự án cũ). Element động (ô gõ prompt, cảnh review) nằm sẵn trong nền – nói rõ với người dùng.

## Quy tắc bắt buộc
- **Chữ luôn thẳng hàng**: mọi từ/chữ cái trên một dòng cùng baseline, kể cả chữ có dấu (Ắ Ầ Ỹ) và anim bật từng chữ – chỉ dùng `mask_text`/`vbox` của gfx.py, đặt theo `getlength`, không căn theo bbox từng từ.
- Màu chữ nhấn mặc định **xanh dương gradient** (không vàng) trừ khi người dùng yêu cầu khác; viền khung người/thẻ cũng xanh.
- Không hỏi lại những gì tự làm được; ảnh/logo phải thật (chụp từ chính màn hình/nguồn), không tự chế logo.
- Chữ không chồng chữ; ảnh nằm trên đầu, không che mặt.
- Mỗi lần xuất video đều cập nhật dự án trong panel Dat.Banquyen.

## Lỗi đã gặp
- Căn mỗi từ theo tâm bbox riêng → chữ có dấu bị đẩy lệch lên/xuống. Đã sửa bằng hộp dọc cố định.
- device_bash: tiến trình nền (nohup/setsid) bị giết khi lệnh trả về → luôn chia việc ≤45 s.
- `rm` trong thư mục người dùng bị chặn → nhắc người dùng tự xoá `_tmp_claude`.
- Khung màn hình `view` với ảnh rất ngang trong khung gần vuông → trống xám; kẹp w ≤ 1.22·ih·(ww/wh).
- Crossfade audio có overlap làm hụt độ dài so với video → dùng fade không overlap.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/reviewapp2-datct/_assets/ — gồm: fonts/Avo.ttf, fonts/SVN-Avo.ttf, sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
