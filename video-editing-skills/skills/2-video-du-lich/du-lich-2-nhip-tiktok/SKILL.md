---
name: du-lich-2-nhip-tiktok
description: Mẫu 2 Nhịp TikTok: dựng video bán tour dọc 9:16 (TikTok/Reels, 50–60 giây) theo template "lịch trình theo ngày" của VNExpress Tour. Có thẻ ngày, bản đồ mini, thanh tiến độ, khung "Tour đã gồm" tick theo lời đọc, phụ đề và màn kết giá. Lồng giọng VieNeu Đoan Trang, nhạc nền tự cung cấp, footage TikTok nhiều view sạch chữ, mỗi cảnh cắt đúng lúc giọng đọc nói tới. Render bằng HyperFrames. Dùng khi người dùng gửi lịch trình hoặc poster tour (Drive, file, text) và muốn video giống mẫu Kiệu Tử Sơn hoặc kênh @nextgen.china, kể cả khi chỉ nói "dựng video tour hôm nay", "làm video mỗi ngày cho tuyến X". Khác tour-itinerary-video (video ngang 16:9, Remotion) và itinerary-overlay-video (chèn đồ hoạ lên source đã có sẵn tiếng). Giao diện mẫu 2: chữ Montserrat in hoa nghiêng, xanh chuối + hồng, thẻ ngày cắt chéo, phụ đề karaoke sáng từng từ theo giọng đọc.
---

# Mẫu 2 · Nhịp TikTok: video tour lịch trình theo ngày (mẫu Kiệu Tử Sơn 4N4Đ)

Giao diện: chữ Montserrat in hoa nghiêng, xanh chuối + hồng, thẻ ngày cắt chéo, phụ đề karaoke sáng từng từ theo giọng đọc. Các mẫu khác cùng thư mục: `du-lich-1-vang-navy`, `du-lich-2-nhip-tiktok`, `du-lich-3-kinh-mo` (cùng `job.json`, chỉ khác hình thức).

Mẫu đã duyệt nằm ở `examples/kieu-tu-son/`:
- `script.json`: lời đọc 9 câu
- `job.json`: toàn bộ chữ, mốc thời gian và 35 cảnh
- `cands.txt`: 23 clip TikTok đã dùng, kèm view và tim

Font, màu, cỡ chữ và vị trí từng thành phần ghi trong `references/design-spec.md`. Template đã cài sẵn các thông số đó; **không đổi font, màu, giọng hay nhạc nếu người dùng không yêu cầu.**

Mặc định của mẫu (chỉ đổi khi người dùng yêu cầu):
- **Font:** Montserrat 900/800 in hoa nghiêng, file trong `themes/nhip-tiktok/fonts/`.
- **Giọng:** VieNeu **Đoan Trang** (nữ, giọng Bắc), tốc độ ×1,1.
- **Nhạc:** đàn tranh và sáo trúc. File nhạc không kèm trong gói vì bản quyền: tự đặt vào `assets/music/bgm.mp3` (mọi job mới dùng) hoặc `<job>/music/bgm.wav`. Âm lượng 0,11 khi có giọng đọc, 0,28 ở màn kết.
- **Màu:** xanh chuối `#C6FF3D`, hồng `#FF3D7F`, đen, trắng. Logo `assets/hyperframes/assets/logo-white.png`.

Đường dẫn công cụ (cài một lần bằng `bash scripts/setup.sh`, kiểm tra bằng `bash scripts/doctor.sh`):
- `SK` = thư mục skill này
- `TTS=~/.tour-ad-video/tts/bin/python`: VieNeu
- `ASR=~/.tour-ad-video/asr/bin/python`: mlx-whisper, Pillow
- Các script còn lại chạy bằng `python3` của hệ thống (chỉ cần thư viện chuẩn) hoặc `bash`.

## 0. Tạo job
```bash
bash $SK/scripts/new_job.sh <job>
```
Lệnh này tạo `voice/`, `music/bgm.wav` (nhạc mặc định), `source/raw/`, `hyperframes/` (template, font, logo), `out/`.

## 1. Đọc thông tin tour
- **Drive:** `rclone lsf -R vne: --drive-root-folder-id <id>`.
  - Poster là Google Docs: tải bằng `--drive-export-formats txt`.
  - Lịch trình ra PDF: đọc bằng `swift $SK/scripts/pdf2txt.swift file.pdf`.
- **Lấy đúng file:** giá, ngày khởi hành, điểm tham quan, quà tặng, "đã bao gồm". Không thêm điều file không ghi.
  - Ví dụ: poster ghi "No Shopping" nhưng lịch trình có ghé cửa hàng. Khi đó không đọc "không mua sắm" và báo người dùng chỗ vênh.
- **Bỏ phần cho đại lý:** "com", "tuyển cộng tác viên" là nội dung cho đại lý, không đưa vào video.
- **Hotline:** poster để trống "Liên hệ" thì hỏi người dùng, không tự điền.

## 2. Viết lời đọc (`voice/script.json`)
Công thức kênh @nextgen.china, khoảng 330–380 âm tiết (giọng ×1,1 đọc ra 47–51 giây):

| Câu | Nội dung | Ví dụ |
|---|---|---|
| s01 | Hook giá | "Cầm sáu củ chín trăm chín mươi, vi vu săn tuyết Vân Nam bốn ngày bốn đêm, bao luôn visa!" |
| s02 | Điểm nhấn của điểm đến | "Núi tuyết Kiệu Tử cao hơn bốn nghìn mét, được mệnh danh là đệ nhất sơn của Vân Nam." |
| s03 → s07 | Mỗi ngày 1–2 câu, kể theo buổi (sáng/chiều/tối). Mỗi cụm nói đúng một thứ quay được | |
| s08 | "Tour đã gồm: …", đọc đúng từng dòng của khung, theo thứ tự | |
| s09 | Kêu gọi: lịch mở bán và cách giữ chỗ | |

Định dạng mỗi câu: `{"id": "s01", "tts": "...", "pause": 0.3}`. Trường `voice` để `"Đoan Trang"`.

Quy tắc viết `tts`:
- Số viết bằng chữ: "sáu củ chín trăm chín mươi", "bốn ngày bốn đêm", "tháng mười hai".
- Không viết IN HOA, vì máy sẽ đánh vần.
- Ký hiệu viết thành chữ: "KS 4★" đọc thành "khách sạn bốn sao".

**Gửi lời đọc cho người dùng duyệt trước khi tạo giọng.**

## 3. Tạo giọng (khoảng 5 phút)
```bash
$TTS $SK/scripts/voice_generate.py <job>/voice 5
$ASR $SK/scripts/voice_analyze.py <job>/voice
$ASR $SK/scripts/voice_assemble.py <job>/voice --tempo 1.1 --lead 0.4 --tail 4.4
python3 $SK/scripts/show_words.py <job>       # in từng từ: s03:6=sáng@11.78
```
- **Câu điểm thấp:** tạo thêm bản bằng `voice_generate.py <job>/voice 8 s01`, rồi chạy `voice_analyze.py <job>/voice s01`.
- **Lỗi nghe của Whisper:** Whisper nghe giọng Bắc sai "cáp" thành "cắp", "trại" thành "chạy", "chợ" thành "trợ", "vi vu" thành "vì vù". Đó là lỗi nghe, không phải lỗi đọc. Riêng các chữ "củ", "Kiệu Tử" thì giọng Đoan Trang hay đọc sai thật, nên luôn tạo dư bản.
- **Nghe lại:** agent không nghe được, phải nhờ người dùng nghe lại.

## 4. Tìm source TikTok
Mỗi cụm lời cần một cảnh **đúng nội dung câu đó**. Liệt kê cụm lời trước, ví dụ "sáng qua cửa khẩu Hà Khẩu" thì cần cổng hoặc cầu cửa khẩu, rồi mới tìm cảnh.

**Lấy link ứng viên:**
- Trang `https://www.tiktok.com/tag/<hashtag>` chỉ đọc được bằng trình duyệt thật. Lấy link bằng JS:
  ```js
  [...new Set([...document.querySelectorAll('a[href*="/video/"]')].map(a => a.href))]
  ```
- Không có trình duyệt thì dùng `yt-dlp --flat-playlist -j https://www.tiktok.com/@<user>` (trang cá nhân chạy được), hoặc nhờ người dùng gửi link.
- Trang tìm kiếm `/search` và `yt-dlp` với URL `/tag/` không chạy.
- Hashtag địa danh cho kết quả tốt. Hashtag tiếng Trung cũng dùng được (`轿子雪山`, `宫廷宴`).
- Mẫu đã dùng: `jiaozisnowmountain`, `kunming`, `dianchi`, `kunmingseagull`, `kunmingnight`, `mushroomhotpot`, `hanfuphotoshoot`, `snowcampfire`, `hanoinight`, `hakhau`, `cuakhaulaocai`, `chinahighspeedtrain`, `crossingbridgenoodles`.

**Lọc và tải:**
- Ghi `source/cands.txt`, mỗi dòng `<nhóm> @user/video/<id>`.
- Chạy `python3 $SK/scripts/tiktok_meta.py <job>/source/cands.txt --download --min-views 1000`. Clip ưu tiên **nhiều view và tim**, quay dọc.
- Bỏ clip của **bên bán tour khác**. Kiểm tra caption hoặc trang kênh: có giá, "liên hệ", bán tour là bỏ, kể cả khi cảnh rất đẹp.
- Bỏ hoạt hình AI.

**Lọc chữ:**
```bash
python3 $SK/scripts/screen_text.py <job>/source/raw/*.mp4 --out <job>/work/screen
$ASR $SK/scripts/contact_sheet.py <job>
```
- OCR **bỏ sót** chữ Thái, chữ viết tay và phụ đề nhỏ sát đáy. Luôn xem bằng mắt ảnh khung hình 1–2 hình/giây.
- Chữ có sẵn trong cảnh (biển cổng cửa khẩu, biển hiệu) được giữ. Chữ chèn sau (caption, sticker, watermark) thì bỏ cả đoạn.

**Chọn giây trong clip:** ảnh 8 khung của `screen_text` lấy mẫu đều theo thời lượng clip, nên đoán giây từ đó dễ lệch. Xuất ảnh 1 hình/giây quanh đoạn định dùng để lấy đúng giây:
```bash
ffmpeg -ss 26 -t 16 -i clip.mp4 -vf "fps=1,scale=160:-1,tile=8x2" -frames:v 1 sheet.jpg
```

## 5. Viết `job.json`
Chép `examples/kieu-tu-son/job.json` rồi sửa. Mọi thời gian ghi theo mốc từ trong lời đọc (`"s04:7"` là từ thứ 7 của câu s04, `"s09:end+4.3"`), không ghi số giây cứng. Nhờ vậy đổi giọng đọc thì cảnh và chữ tự khớp lại.

| Trường | Ghi gì |
|---|---|
| `shots` | Mỗi cụm lời một cảnh: `{"at": "s03:6-0.1", "clip": "border-<id>", "from": 5.2, "note": "sáng qua cửa khẩu Hà Khẩu"}`. Cảnh kéo dài tới `at` của cảnh sau. Cảnh dưới 12 khung (0,4 giây) sẽ có cảnh báo. |
| `hook.pills[].at`, `title.*.at` | Mốc từ mà chữ đó được nói. |
| `legs[].bullets[].at` | Mốc gạch đầu dòng hiện. `stop` là chỉ số điểm trên bản đồ; `last_day` là số ô tô vàng. |
| `includes.items` | Đúng thứ tự giọng đọc ở câu s08; `at` = từ đầu tiên của dòng đó. |
| `captions` | Cụm lời của các câu kể lịch trình và câu kêu gọi. Không làm phụ đề cho s01, s02, s08, vì đã có chữ lớn. |
| `map` | `bbox` [lon0, lon1, lat0, lat1], toạ độ thật của các điểm. `border` để vẽ vạch biên giới (bỏ đi nếu tour không qua biên giới). |
| `endcard` | Tên tour, giá, các ô thông tin (lịch khởi hành, hotline), lời kêu gọi. |

## 6. Dựng và render
**Giao diện Nhịp TikTok** được áp sẵn khi tạo job (`new_job.sh` gọi `use_theme.sh <job> nhip-tiktok`). Thư mục `themes/nhip-tiktok/` gồm `theme.css` (chèn vào cuối `<style>` của template gốc), `theme.json` (tuỳ chọn chuyển động cho `build_html.py`) và font. Muốn quay về giao diện vàng-navy: `bash $SK/scripts/use_theme.sh <job> goc` rồi chạy lại `build_html.py`. Font, màu và vị trí trong `references/design-spec.md` là của giao diện gốc; giao diện này ghi đè trong `theme.css`.

```bash
python3 $SK/scripts/cut_footage.py <job>
python3 $SK/scripts/mix_audio.py <job>
python3 $SK/scripts/build_html.py <job>
(cd <job>/hyperframes && npx --yes hyperframes@0.8.181 check)
bash $SK/scripts/render.sh <job> draft <tên>        # out/<tên>-draft-720p.mp4
$ASR $SK/scripts/qc_sheet.py <job>/out/<tên>-draft-720p.mp4 <job>/work/qc
```
- **Bản nháp:** các vòng sửa chỉ xuất bản nháp 720p. Bản 1080p (`render.sh <job> final <tên>`) chỉ render một lần, khi người dùng chốt.
- **Chỉ đổi nhạc hoặc âm lượng:** chạy lại `mix_audio.py`, rồi ghép tiếng vào video đã render (`ffmpeg -i video.mp4 -i hyperframes/assets/audio.wav -map 0:v -map 1:a -c:v copy`). Không cần render lại hình.

## 7. Soát trước khi gửi
1. **Cảnh khớp lời:** xem ảnh 2 hình/giây. Mỗi cụm lời phải hiện đúng cảnh đó, ví dụ "thác băng" phải là thác đóng băng, không phải cây.
2. **Không còn chữ chèn:** không caption, không phụ đề nước ngoài, không logo hay hotline của bên khác.
3. **Chữ không che nội dung chính:** không che mặt người. Phụ đề không ngắt giữa từ khoá.
4. **Thông tin đúng nguồn:** giá, ngày khởi hành, "đã gồm" đúng file nguồn. Hotline do người dùng cung cấp.
5. **Báo cảnh thay thế:** cảnh nào chưa tìm được bản đúng nơi (ví dụ yến tiệc quay ở Bắc Kinh) thì nói rõ với người dùng.

## Đổi mặc định khi người dùng yêu cầu
- **Giọng:** đổi `voice` trong `script.json`. Liệt kê giọng có sẵn bằng `$TTS -c "from vieneu import Vieneu; print(Vieneu().list_preset_voices())"`.
- **Nhạc từ link TikTok:**
  1. Tải: `yt-dlp -o music/src.mp4 <link>`, rồi `ffmpeg -i music/src.mp4 -vn -ac 2 -ar 48000 music/bgm.wav`.
  2. Đo độ to: `ffmpeg -i music/bgm.wav -af astats -f null - 2>&1 | grep "RMS level dB" | tail -1`.
  3. Chỉnh `audio.music_gain`: bài khoảng −13 dB thì để 0,11, bài khoảng −20 dB thì để khoảng 0,25.
  4. Nhắc người dùng: nhạc lấy từ TikTok có thể vướng bản quyền nếu chạy quảng cáo.
- **Logo:** thay `hyperframes/assets/logo-white.png` (PNG nền trong, chữ trắng).
