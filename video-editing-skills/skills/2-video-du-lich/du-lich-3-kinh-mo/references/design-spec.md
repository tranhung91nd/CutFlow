# Thông số template "lịch trình theo ngày" (đã duyệt trên video Kiệu Tử Sơn)

Mọi giá trị dưới đây đã nằm sẵn trong `assets/hyperframes/src/template.tpl` và `scripts/build_html.py`. Tài liệu này để đối chiếu khi soát video, hoặc khi cần dựng lại bằng công cụ khác. Không tự đổi nếu người dùng không yêu cầu.

## Khung hình
- 1080×1920, 30 fps. Bản nháp xuất 720×1280; bản cuối 1080×1920 chỉ render khi người dùng đã chốt.
- Vùng an toàn cho Reels/TikTok: chừa khoảng 220 px phía trên, 380 px phía dưới, 64 px hai bên.

## Font
- **Roboto** (Google, giấy phép OFL). File đóng gói sẵn ở `assets/hyperframes/assets/fonts/Roboto-VariableFont.ttf`, nạp bằng `@font-face`, không cần mạng.
- Chỉ dùng 3 độ đậm:
  - 900 (Black): tiêu đề và giá
  - 700 (Bold): nhãn và phụ đề
  - 500 (Medium): dòng phụ và gạch đầu dòng
- Chữ tiếng Việt có dấu đầy đủ ("CÔN MINH", "Kiệu Tử Sơn"). Roboto hiển thị đủ dấu.
- Bóng chữ mềm (class `.soft`): `text-shadow: 0 2px 10px rgba(0,0,0,.5), 0 0 3px rgba(0,0,0,.35)`. Không dùng viền đen dày.

## Màu
| Tên | Mã | Dùng cho |
|---|---|---|
| Vàng | `#FEC529` | điểm nhấn, giá, ô NGÀY, tick, từ khoá trong phụ đề |
| Cam | `#F89B1D` | phụ (ít dùng) |
| Navy | `#1A2B48` | nền thẻ (độ đục 0,55–0,9), chữ trên ô vàng |
| Trắng | `#FFFFFF` | chữ chính |

Lớp tối trên video, để chữ đọc được khi nền là tuyết:
- Gradient trên: đen 0,66 → 0,45 → 0, cao 900 px.
- Dải dưới (từ y=1150, cao 470 px): đen 0 → 0,5 → 0.

## Các thành phần (theo thứ tự xuất hiện)

### 1. Hook (câu 1, khoảng 0–5 giây)
Khối căn giữa, top 640 px.
- Dòng nhỏ: 700, 44 px, giãn chữ 4 px, IN HOA (ví dụ "TOUR KIỆU TỬ SƠN").
- Dòng lớn: 900, 104 px. Giá tô vàng: `CẦM <y>6.990K</y>`. Hiện bằng scale 0,85 → 1 (back.out).
- 1–2 ô chữ, hiện đúng lúc giọng đọc nói tới:
  - Ô thường: 700, 44 px, nền navy 0,85, bo góc 16, padding 14/30.
  - Ô cuối: nền vàng, chữ navy (ví dụ "Bao luôn visa!").

### 2. Màn tiêu đề (câu 2)
Khối căn giữa, top 720 px.
- Logo trắng cao 120 px.
- Tên điểm đến: 900, 120 px, vàng.
- Dòng 2: 900, 64 px, giãn chữ 8 px (ví dụ "CAO HƠN 4.000 MÉT").
- Dòng 3: 500, 46 px.
- Ô tuyến đường: 700, 27 px, nền navy 0,85, viền vàng 2 px, bo tròn, ví dụ "HÀ NỘI → HÀ KHẨU → CÔN MINH → KIỆU TỬ".
- Bản đồ mini hiện cùng ô tuyến và vẽ thử cả tuyến một lượt.

### 3. Thanh tiến độ
- Vị trí: trái/phải 64 px, top 226 px.
- Nhãn: 700, 24 px, giãn chữ 3 px (ví dụ "4 NGÀY 4 ĐÊM").
- Mỗi ngày một ô cao 12 px, bo 6, cách nhau 8 px. Ô trắng 0,3, sang ngày nào thì ô đó tô vàng.

### 4. Thẻ ngày
Đặt ở trái 64 px, top 300 px, rộng 580 px. Trượt vào từ trái (x −40 → 0, 0,4 giây).
- Ô phương tiện: 700, 30 px, nền navy 0,85, bo tròn, icon nét vàng 36 px. Có 4 icon: `train`, `car`, `boat`, `plane`.
- Ô ngày: nền vàng, chữ navy 900, 40 px, bo 10 (ví dụ "NGÀY 1").
- Tên nơi: 900, 78 px, IN HOA.
- Gạch đầu dòng: 500, 38 px, chấm vàng 12 px. **Mỗi dòng hiện đúng lúc giọng đọc nhắc tới**, không hiện dồn một lúc.

### 5. Bản đồ mini
Đặt ở phải 40 px, top 290 px.
- Khung 300×400, nền navy 0,55, bo 24. Không vẽ đường biên quốc gia, chỉ có một vạch biên giới đứt nét và tên hai nước.
- Mỗi điểm dừng là một chấm trắng. Đến điểm nào thì chấm đó sáng vàng (bật nảy), tên chuyển sang vàng.
- Đường đi: nét vàng 4 px, vẽ dần khi sang chặng.

### 6. Khung "TOUR ĐÃ GỒM"
- Vị trí: trái/phải 64 px, top 250 px. Nền navy 0,88, bo 28, padding 32/44/36.
- Tiêu đề: 900, 44 px, vàng.
- Mỗi dòng: 700, 40 px, kèm tick tròn vàng 50 px có dấu ✓ navy.
- **Giọng đọc đọc đúng từng dòng của khung, theo thứ tự.** Dòng nào được đọc tới thì sáng lên (0,25 → 1) và tick bật ra. Chữ trên khung có thể viết tắt ("KS 4★"), còn lời đọc viết đủ ("khách sạn bốn sao").

### 7. Phụ đề
- Một dòng ở top 1330 px, trái/phải 90 px. Chữ 700, 52 px, căn giữa, có bóng mềm.
- Từ khoá trong danh sách `keywords` tô vàng và không bị ngắt dòng (dùng `&nbsp;`).
- Mỗi phụ đề bắt đầu ở từ đầu tiên của cụm lời và kết thúc trước cụm sau. Không hiện phụ đề khi trên màn đã có chữ lớn nói cùng nội dung (hook, tiêu đề).

### 8. Màn kết (khoảng 4,3 giây cuối)
- Nền: lớp navy 0,8 phủ lên cảnh cuối. Khối căn giữa, top 520 px.
- Logo cao 200 px.
- Tên tour: 900, 60 px.
- Giá: 900, 104 px, vàng (ví dụ "Chỉ từ 6.990K").
- Ô thông tin (lịch khởi hành, hotline): 700, 44 px, nền navy 0,9, viền vàng 3 px, bo tròn.
- Lời kêu gọi: 700, 44 px, kèm mũi tên vàng nhún 5 lần.

## Chuyển động
- Chữ hiện bằng trượt lên 10–20 px kèm hiện dần trong 0,15–0,4 giây, ease `power3.out`. Riêng giá và tên điểm đến dùng `back.out`.
- Cảnh cắt thẳng (không có hiệu ứng chuyển), đúng lúc từ đầu tiên của cụm lời bắt đầu, sớm hơn khoảng 0,1 giây.

## Âm thanh
- **Giọng:** VieNeu, giọng **Đoan Trang** (nữ, giọng Bắc). Mỗi câu tạo 5–8 bản, Whisper chọn bản đúng chữ nhất. Tăng tốc 1,1 lần (`--tempo 1.1`), nghỉ 0,3 giây giữa các câu, chừa 0,4 giây đầu và 4,3–4,4 giây cuối cho màn kết.
- **Nhạc:** "Beautiful Chinese Music – Guzheng & Bamboo Flute" (đàn tranh và sáo trúc, TikTok @chinesemusic68) (không kèm trong gói; tự đặt vào `assets/music/bgm.mp3`).
  - Hệ số âm lượng nhạc: 0,11 khi có giọng đọc, 0,28 ở màn kết. Fade in 0,3 giây, fade out 1,7 giây.
  - Cả bản trộn chuẩn hoá về −14 LUFS.
  - Người dùng đã duyệt mức này sau khi yêu cầu "to hơn một xíu".
