---
name: "thuy-ngan-review-bds"
description: "Dựng video TikTok dọc review BĐS sang trọng theo chuẩn Thuy Ngan (mẫu nói + voice + flycam/sa bàn, chữ glow UTM Avo/Fz Photograph, bản đồ Google Earth 3D, SFX thưa, 2K) và mở panel Dat.Banquyen để chỉnh sửa."
---

# Thuy Ngan - Review BDS

Quy chuẩn dựng video review bất động sản sang trọng đã được người dùng duyệt qua dự án Bcons Riverside. Mỗi lần xuất video **luôn** giao kèm panel **Dat.Banquyen - Trình chỉnh sửa video**: dùng lại đúng artifact cũ, thêm dự án mới vào danh sách, không tạo panel mới.

**Đầu ra:** MP4 1440×2560 (2K), 30fps, H.264 CRF 15, AAC 256k, `+faststart`, loudness khoảng −14 đến −15 LUFS.

## 0. Quy trình tổng
1. Nói một câu sẽ làm gì. Tạo task list: lấy file → ASR → ghép timeline → kế hoạch chữ/cảnh/zoom/SFX → ảnh tĩnh → render 2K → mix → QC → panel → gửi.
2. Người dùng giao việc rồi đi vắng: **tự tìm, tự làm, không hỏi lại** những gì tự quyết được (vị trí trên bản đồ, chọn b-roll, bố cục). Chỗ chưa chắc thì ghi rõ trong tin trả lời cuối.
3. Trả lời bằng tiếng Việt, ngắn gọn.

## 1. Lấy file nguồn
- Kịch bản thường gồm:
  - **Clip mẫu nói** (DJI, 1728×3072 HEVC 60fps, có tiếng thu tại chỗ, nặng 75–190 MB).
  - **File voice** (iPhone `IMG_xxxx.MOV`: điện thoại úp quay trần nhà, chỉ dùng tiếng).
  - **B-roll**: sa bàn, biển hiệu, cổng công trường, flycam.
  - Ảnh mặt bằng PNG rất nặng, ảnh chụp Google Earth.
- **Công cụ Drive chỉ tải được file dưới 10 MB.** File lớn hơn thì dùng chuỗi sau:
  1. Xin quyền thư mục máy người dùng bằng `device_request_folder_access` (Downloads, hoặc thư mục `drive-download-…` họ đã tải sẵn).
  2. Tải về máy bằng Chrome: `navigate` tới `https://drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t`.
     - Mỗi file một lần navigate, chờ khoảng 15–20 s rồi `device_bash: ls -t` để kiểm tra trước khi tải file tiếp. Navigate dồn dập sẽ huỷ các lượt tải trước.
     - Gặp trang "Cảnh báo quét vi rút" thì chụp màn hình và bấm nút "Vẫn tải xuống".
  3. `device_stage_files`, tối đa 500 MB mỗi lần gọi.
  4. Tên file có dấu (ví dụ `CĂN A.png`) có thể không stage được: dùng `device_bash` chuyển sang tên không dấu trong thư mục con `_bcons_tmp/`, rồi stage file đó.
- `device_bash` chạy trong sandbox, giới hạn 45 s mỗi lệnh, tiến trình nền bị dừng khi lệnh kết thúc, không có mạng. Không giải nén hay chạy việc lâu trên máy người dùng, hãy stage về workspace.
- Cuối việc, liệt kê các file đã tải vào Downloads của người dùng để họ tự xoá.

## 2. ASR (nhận dạng giọng)
- Workspace không ra GitHub được, nên tải qua Chrome của người dùng rồi stage về:
  - `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2`
  - `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2`
- Giải nén binary bằng `--wildcards '*/bin/sherpa-onnx-offline'`. Chạy:
  `sherpa-onnx-offline --tokens --encoder=encoder-epoch-12-avg-8.onnx --decoder --joiner --num-threads=2 x.wav`
- Đọc dòng JSON `{"lang"…}`. Token bắt đầu bằng dấu cách là đầu một từ.
- Từ đầu tiên thường bị gán 0.00: nếu cách từ thứ hai hơn 0.6 s thì đặt lại bằng thời điểm từ thứ hai − 0.3 s, và đối chiếu thêm bằng VAD năng lượng.
- **Chạy ASR cho TẤT CẢ clip.** Kịch bản thường được chia ra: phần mở đầu và CTA nằm ở clip mẫu nói, phần giữa nằm ở file voice. Có thể có clip mẫu nói mà người dùng quên nhắc tới; ví dụ đoạn hook nằm trong một clip DJI khác trên Drive.
- ASR nghe sai tên riêng (Bcons → "BICON", Riverside → "REVER", Hồ Học Lãm → "LÃNG"). Chữ trên màn hình viết đúng tên, nhưng nội dung theo **lời nói thật** chứ không theo kịch bản giấy, và báo lại những chỗ khác kịch bản.

## 3. Ghép timeline
- Sắp các đoạn theo thứ tự kịch bản: mẫu nói (hook) → voice (vị trí/hạ tầng) → mẫu nói → voice → mẫu nói (chủ đầu tư) → voice → mẫu nói (CTA).
- Cắt mỗi đoạn theo mốc từ ASR, giữ khoảng 0.1–0.2 s đệm hai đầu. Hook có thể giữ khoảng 0.7 s camera lia trước khi nói.
- Audio từng đoạn:
  - Mẫu nói: `highpass=90, afftdn=nf=-22`.
  - Voice: `highpass=70, afftdn=nf=-30`.
  - Sau đó mọi đoạn đều qua `acompressor 2.5:1 −20dB`, `loudnorm I=-15`, fade 20–30 ms.
  - **Lưu ý:** fade phải dùng `-ss` đặt **trước** `-i`, nếu không đoạn audio bị câm.
- Ghi `timeline.json` gồm: segs (name, kind talk/vo, clip, src_in, src_out, t0, t1), words (seg, w, t tuyệt đối), dur.
- Khung đầu người trong từng clip mẫu nói: ghép contact sheet có kẻ lưới để đo, phục vụ zoom và chừa chỗ cho chữ.

## 4. Hình ảnh theo từng loại đoạn
- **Đoạn mẫu nói:**
  - Giữ người nói trong khung.
  - Khi bắt đầu cảnh: zoom 1.10 → 1.0 (easeOutQuint 0.8 s).
  - Ở từ nhấn (giá, tên dự án, số căn, CHỦ ĐẦU TƯ): zoom 1.14–1.22 vào mặt (easeInOut 0.45 s, giữ, rồi thả về).
  - Có thể chèn 1 đoạn b-roll ngắn khoảng 1.5–2 s, ví dụ sa bàn khi nói "dự án mới của tập đoàn…".
- **Đoạn chỉ có voice, phải lấp hình:**
  - Câu về vị trí/hạ tầng: dùng **bản đồ Geography** (§6).
  - Câu về số liệu (100% ban công…): dùng **cảnh nền be** (§7).
  - Phần còn lại: b-roll đa dạng (sa bàn hồ bơi, mô hình toà nhà, biển hiệu Bcons, cổng công trường, sa bàn tuyến đường). B-roll có camera movement: đẩy ra 1.12→1.02, biển hiệu thì đẩy vào; punch 1.06 ở điểm cắt; tốc độ 0.85–0.9.
- **Grade:** tương phản 1.08, roll-off highlight >0.8, ấm (R×1.02, B×0.96), saturation 1.08, vignette, unsharp nhẹ. Làm tối dần phần trên khung (khoảng 22%) để chữ nổi.

## 5. Hệ chữ (giữ đúng như đã duyệt)
- **Font:**
  - Chữ chính: **UTM Avo** (`Avo`, `AvoB`, `AvoI`, `AvoBI`). Font UTM không có dấu "–" và "²": dùng "-" thay cho "–", và tự vẽ số 2 nhỏ nâng lên cho "m²".
  - Chữ viết tay: **Fz Photograph**.

| kind | font / size (khung 1440) | style | dùng cho |
|---|---|---|---|
| `small` / `smalli` | AvoB / AvoI 66 | trắng, glow nhẹ, bóng .75 | dòng dẫn hiện **từng từ** đúng mốc ASR |
| `bold` | AvoB 96–140 | trắng, glow ấm | cụm nhấn, đơn vị (triệu/m², DỰ ÁN) |
| `mint` | AvoB 150–230 CAPS | gradient #F6FFFA→#7AE4AA, glow #50EB96 mạnh | **từ khoá chính** (QUẬN 8, BCONS, MẶT TIỀN, AN CƯ, ƯU ĐÃI) |
| `gold` | AvoB 170–300 | gradient #FFF9D6→#E6A028, **khối 3D 7 lớp** #784C10, glow cam | con số và counter (48, 169, 60M, 20+), CHỦ ĐẦU TƯ trên nền sáng |
| `cream` | AvoB 300–340 | gradient #FFFCF0→#EEBE8C, glow cam nhạt | số lớn trên nền be (100%) |
| `script` / `scriptg` | Fz Photograph 130–180 | trắng / vàng nhạt, glow | chữ viết tay đè **góc trên-trái** từ khoá ("Ngay", "chỉ từ", "Đó chính là", "đường Phú Định") |
| `thin` | AvoI 80–90 | trắng, bóng .35 | chữ mảnh trên nền be |

- **Chuyển động** (đều là easeInOut kiểu After Effects):
  - **rise** (từ khoá): bắt đầu thấp hơn 0.55·size, to hơn 22%, mờ dọc; vào trong 0.58 s (easeOutCubic), alpha 0.36 s; sau đó phóng nhẹ thêm 3%.
  - **drop** (chữ viết tay): rơi từ −0.3·size, mờ, 0.5 s.
  - **word** (dòng nhỏ): từng từ fade + trượt lên 0.3·size + wipe trái→phải 0.45 s, mỗi từ đúng thời điểm ASR của nó.
  - **pop** (thẻ/pill): easeOutBack từ 0.55.
  - **Thoát:** 0.38 s, mờ + bay lên.
  - **Light sweep** (dải sáng quét qua chữ): 0.75 s, bắt đầu 0.5 s sau khi chữ vào, dùng khoảng 1 trên 2 từ khoá.
  - **Counter** chạy từ 0 tới số đích trong 0.6–0.85 s.
- **Nhịp:** chữ cũ không tắt khi người nói chưa dứt câu. Mỗi nhóm chữ tắt vào lúc nhóm sau bắt đầu + 0.12 s; riêng ở ranh giới cảnh thì tắt đúng lúc chuyển cảnh.
- **Vị trí:**
  - Tâm chữ x = 668 (giữa safe zone TikTok: x .06–.86, y .08–.80).
  - Chữ đặt **trên đầu người nói** (đo đỉnh đầu từng clip): dòng nhỏ khoảng .19–.25H, từ khoá .25–.33H. Clip quay gần thì đẩy lên .10–.24H.
  - Trên bản đồ: dải trên .12–.22H.
- **Thẻ kính (pill):**
  - Nền emerald trong mờ, viền mint phát sáng, icon nét trắng: plan, tag, doc, pct, check, bed, home.
  - Dùng cho: 1 PN / 2 PN / 3 PN, ĐÃ BÀN GIAO, CTA (Mặt bằng, Bảng giá, Chính sách bán hàng, Chiết khấu).
  - CTA xếp **cột dọc** giữa khung, không dàn 2×2 vì sẽ đè nhau.
- **Thẻ ảnh:** viền trắng 10 px, bo 48, bóng đổ, bay vào từ phải xoay −6°→0 (0.8 s), sau đó lơ lửng. Ví dụ mặt bằng Căn hộ mẫu A khi nói "đa dạng thiết kế".

## 6. Geography (bản đồ) từ ảnh Google Earth
- Không mở được link Earth và KML có thể rỗng: dùng **ảnh chụp Earth** người dùng gửi.
- **Xoá nhãn của Google:** inpaint các box chứa nhãn (pixel sáng ít bão hoà + icon màu, dilate 5, `cv2.inpaint` Telea bán kính 4). Cắt dải UI ở đáy ảnh.
- **Texture:** upscale ×3 với INTER_CUBIC, unsharp, giảm bão hoà ×.82, tương phản 1.12, sáng ×.8, ám teal vào vùng tối.
- **Camera:** homography (tâm, zoom, xoay, tilt 0→.6) với `BORDER_REFLECT_101`, sương ở chân trời, làm tối dải trên.
  - Mở bằng mây tan 0.9 s + ảnh toàn cảnh (nhãn 3D "QUẬN 8" nằm trên mặt đất).
  - Loé trắng rồi chuyển sang ảnh cận, camera bay vào dự án.
- **Lớp đồ hoạ:**
  - **Ghim trắng** có icon nhà trong đĩa teal, vòng radar elip lan ra, nền dự án phát sáng cam.
  - **Chữ 3D đứng** "TÊN DỰ ÁN" vàng (ground_label với lift).
  - **Line** trim-path vẽ dần: đường mặt tiền màu vàng #FFC450, bờ kênh màu cyan #5AF0FF; mỗi line kèm nhãn nằm trên mặt đất.
  - **Hạ tầng không có trong ảnh** (ví dụ Hồ Học Lãm mở rộng 60 m): thẻ kính có con đường nở rộng + counter vàng "60M". Không vẽ bừa lên bản đồ.
- Tự đặt vị trí dự án/đường theo hiểu biết địa lý. Ghi rõ đây là ước lượng trong tin trả lời.

## 7. Cảnh nền be (giống "Gần 80% CĂN HỘ" của video mẫu)
- Nền gradient champagne (222,208,188)→(170,152,130) với các dải sáng chéo trôi chậm và grain.
- Phần tử đặt trên một canvas lớn chia trạm. Camera lia chéo giữa các trạm (eio3) có motion blur theo vận tốc.
- Ví dụ: counter cream 100% + "CĂN HỘ" + "đều có" (thin) + "BAN CÔNG" → lia sang thẻ ảnh view kênh (crop từ ảnh Earth) + nhãn hiện từng chữ.

## 8. Chuyển cảnh
- **Light leak** (blob cam/kem, screen): ở đầu video và khi vào các đoạn mẫu nói.
- **Loé trắng** (overexposure, bump 0.09 s): khi vào bản đồ, ở tên dự án, khi vào cảnh nền be.
- **Blur dissolve:** khi ra khỏi bản đồ và khi từ cảnh be sang b-roll.
- **Whip ngang** (±0.14 s): khi sang ý mới, ví dụ vào đoạn chủ đầu tư.

## 9. SFX (thưa, to rõ)
- **Gói của người dùng:**
  - `SOUND_HAY_DAY.MP3`: whoosh 13.78–14.33, boom 14.90–15.95, ka-ching 10.10–11.80, ding 12.50–13.02, pop 0.56–0.93, thud 7.0–7.44, drum 3.18–3.43, slam 11.94–12.25, bass 8.79–9.38.
  - `SFX_B_S.mp3`: bwhoosh 0.69–1.51, bhit 2.50–3.08, bimpact 3.46–4.29, bswish 6.57–7.01, briser 7.27–8.42, bpop 8.64–9.05, bshimmer 4.57–5.71.
- Cắt bằng `ffmpeg -ss A -t D -i file` (ss đặt **trước** -i).
- **Mật độ:** mỗi tiếng cách nhau ít nhất 1.3 s; khoảng 23 tiếng cho 65 s. Khi trùng thì giữ tiếng ưu tiên cao.
- **Vị trí đặt:**
  - whoosh: mỗi lần chuyển cảnh lớn.
  - ka-ching: lúc counter dừng.
  - bimpact / boom: tên dự án, CHỦ ĐẦU TƯ, câu kết.
  - thud: ghim bản đồ / thẻ ảnh hạ xuống.
  - pop: pill, từ khoá phụ.
  - ding: từ khoá mint.
- **Gain** = 1.5 × RMS voice / RMS của SFX (đo trên các mẫu lớn hơn 10% đỉnh). Căn đỉnh năng lượng của SFX vào đúng frame chữ nổi. Bus cuối `alimiter 0.89`.

## 10. Render & QC
- Renderer Python (numpy/cv2/PIL), vẽ frame 1440×2560 rồi pipe vào ffmpeg.
- Footage giải mã trước thành JPEG 1440×2560 30fps (`frames/<clip>/%04d.jpg`); cache tối đa khoảng 6 frame.
- **Render theo chunk 150 frame bằng 2 worker có file `.done`.** Sandbox có thể bị restart hoặc OOM (7 GB), nên giám sát và chạy lại các chunk còn thiếu. Ghép bằng `concat -c copy`, rồi mux audio đã mix.
- **Trước khi render full:** dựng ảnh tĩnh tại mọi mốc chữ/cảnh, ghép sheet có khung safe zone, sửa chỗ đè hoặc thiếu tương phản. Từ khoá trên nền trời sáng thì dùng `gold` thay `mint`.
- **QC:** contact sheet `fps=2`, đo `ebur128`, xem lại các cảnh vừa sửa; nếu chỉ sửa một đoạn thì render lại đúng chunk đó.

## 11. Panel Dat.Banquyen - Trình chỉnh sửa video (bắt buộc mỗi lần xuất)
- **Artifact cố định:** https://claude.ai/artifact/PrwZ6wLqvyi1Y9VwVMNLjf (slug `b9221d72-ba8e-40f3-b0c3-fa09c647f8de`).
  - Giao diện trắng kiểu CapCut, gồm: thư viện (Chữ, Ảnh, Source, Âm, Cảnh), màn xem 9:16, khung thuộc tính, timeline (Video gốc, Source phủ, Ảnh/element, Giọng đọc, Âm hiệu ứng, Chữ, Thẻ).
  - Công cụ: Tách (Ctrl+B), Cắt trái (Q), Cắt phải (W), Đóng băng, Đảo ngược, Lật, Xoay, Crop, Nhân bản, Hoàn tác.
  - Xuất 720p / 1080p / 2K bằng MediaRecorder; nút "Lưu cho Claude render 2K" lưu vào db `projects/<id>`.
  - Capabilities: db (`projects` read view / write interact), user, downloads, assets.
- **Thêm một video mới làm dự án `p/<id>/` (không tạo artifact mới):**
  1. **Video gốc không chữ:** render lại với `NOTEXT=1` (bỏ Txt và pill, giữ bản đồ, cảnh be, thẻ ảnh), `OUTW=720`. Encode CRF 28, `-g 15`, `+faststart`, `-an` → `base.mp4` (dưới 20 MB).
  2. **Audio và phụ trợ:** `voice.mp3` (artifact không nhận .m4a), `peaks.json` (đỉnh mỗi 1/50 s), `thumbs.jpg` (1 ảnh/giây 45×80 xếp ngang).
  3. **`project.json`:**
     - Các trường chính: version, title, width 1440, height 2560, fps, duration, audio {voice,sfx,master}, segments [{id,label,t0,t1,kind,scale,x,y}], sfx [{id,t,name,gain}].
     - `items`: text {kind,text,x,y,t0,t1,size,anim,sweep,track,wt,counter{start,end,d0,d1,suffix}} và pill {text,icon,h,size,x,y,t0,t1}. Xuất bằng `export_project.py` từ GROUPS của renderer.
     - `library`: images [{name,src:'img/…'}] và clips [{name,src:'src/…',dur}].
  4. **Thư viện của dự án:** ảnh → `img/`; proxy source 540×960 CRF 30 `-g 15` đã grade nhẹ → `src/`.
  5. **Cập nhật `projects.json`:** thêm `{id,name,updated}` lên đầu danh sách.
  6. **Publish:**
     - `publish_files` chế độ **patch** với slug trên, chỉ gửi các file của dự án mới cùng `projects.json`.
     - Giữ nguyên `index.html`, `fonts/`, `sfx/` dùng chung. Chỉ gửi lại `index.html` khi có tính năng mới, và **giữ nguyên định dạng giao diện**.
     - Giới hạn: 20 MB mỗi file, 64 MB mỗi lần gọi, đuôi được phép gồm mp4, mp3, wav, jpg, json, ttf.
  7. Mở thử một lần bằng Chrome (screenshot) rồi báo link.
- **Khi người dùng báo đã lưu bản chỉnh:**
  - Đọc db `projects/<id>` (trường `project` là JSON string).
  - Ánh xạ ngược sang renderer: text dùng font/c1/c2/glow/glowAmt/extrude/shadow/size/track làm `over` của `text_sprite`; image/sticker/clip vẽ chồng theo crop/rot/mir/scale/x/y; sfx/audio theo gain.
  - Render lại 2K.

## 12. Tin trả lời cuối
- Gửi file 2K bằng `SendUserFile`; nếu máy người dùng đang kết nối thì ghi thêm một bản vào thư mục làm việc của họ.
- **Tóm tắt ngắn:**
  - bố cục theo từng đoạn;
  - hiệu ứng, SFX và loudness;
  - các chỗ đã tự quyết hoặc chưa chắc (vị trí trên bản đồ, chữ khác kịch bản, hạ tầng không có trong ảnh);
  - các file đã tải vào Downloads;
  - link panel.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/thuy-ngan-review-bds/_assets/ — gồm: fonts/Avo.ttf, fonts/Fz-Photograph.ttf, fonts/FzPhotograph.ttf, fonts/SVN-Avo.ttf, sfx/SFX_B_S.mp3, sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
