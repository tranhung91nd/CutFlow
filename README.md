# CutFlow

**[Tải CutFlow cho Windows, macOS và Linux (.zip)](https://github.com/tranhung91nd/CutFlow/releases/latest/download/CutFlow.zip)** · [Hướng dẫn macOS nâng cao](CAI-DAT-CHO-CLAUDE.md) · [Tất cả phiên bản](https://github.com/tranhung91nd/CutFlow/releases)

Ứng dụng soạn câu lệnh dựng video tiếng Việt, chạy trong trình duyệt trên máy của bạn. Chọn trong 31 mẫu có video minh họa hoặc video tham chiếu riêng, chọn nguồn, giọng đọc và nhạc rồi bấm **Tạo câu lệnh**. Câu lệnh hiện trong khung Chat với AI để bạn sửa tay hoặc nhờ AI viết lại, sau đó sao chép sang Claude Code hoặc Gemini để dựng. CutFlow không tự dựng video.

![Thư viện mẫu CutFlow](docs/mau.png)

## Mở lần đầu

1. Cài [Node.js LTS](https://nodejs.org/) phiên bản 22 trở lên. Để xem video trong kho ở chế độ đa nền tảng, cài thêm [FFmpeg](https://ffmpeg.org/download.html) có cả `ffmpeg` và `ffprobe` trong PATH.
2. Giải nén toàn bộ thư mục. Windows mở **Mo CutFlow.cmd**, macOS mở **Mo CutFlow.command**. Trên Linux hoặc khi máy chặn nhấp đúp, mở Terminal trong thư mục có `package.json` và chạy `node start.mjs`. Có thể dùng `npm start` mà không cần `npm install`.
3. Trình duyệt tự mở tại [127.0.0.1:5175](http://127.0.0.1:5175/). Nếu dùng Mac có công cụ Swift, đợi biên dịch lần đầu. Giữ Terminal mở trong khi dùng và nhấn Ctrl+C khi muốn tắt.

Xem mẫu và tạo câu lệnh chỉ cần Node.js. Tệp tải lên chỉ lưu tạm: nếu câu lệnh dùng tệp tải lên, giữ CutFlow mở đến khi Claude Code hoặc Gemini dựng xong.

### Cài nhanh bằng dòng lệnh

- Windows dùng `winget install OpenJS.NodeJS.LTS` rồi `winget install Gyan.FFmpeg`. Mở lại Terminal sau khi cài.
- macOS có Homebrew dùng `brew install node ffmpeg`. Cài thêm `xcode-select --install` để dùng tính năng native.
- Linux cài Node.js 22+ và FFmpeg bằng trình quản lý gói. Kiểm tra bằng `node -v`, `ffmpeg -version` và `ffprobe -version`.

## Dựng theo mẫu với AI

- 14 bộ skill trong [video-editing-skills/skills](video-editing-skills/skills) gồm 8 mẫu nói trước máy quay và 6 mẫu du lịch. Có Talking Head Neon và Talking Head VFX tương tác.
- [Tài nguyên mẫu](template-assets/Dat.Banquyen) gồm 17 mẫu bổ sung và skill dựng theo video tham chiếu. Một số bộ chỉ có hướng dẫn và tài nguyên để AI dựng theo. Video demo dùng để xem phong cách.
- **Tạo câu lệnh** ghi thiết lập vào `cutflow.json` trong thư mục dự án và đưa câu lệnh có đường dẫn dự án vào chat. Dán câu lệnh vào Claude Code hoặc Gemini để dựng.
- Chat viết lại câu lệnh dùng CLI đã cài và đăng nhập như Codex, Claude Code hoặc Gemini qua agy. AI chạy không có công cụ: không đọc, ghi tệp hay chạy lệnh, chỉ trả về câu lệnh mới. Lượt chat có dùng hạn mức của tài khoản và gửi nội dung câu lệnh tới nhà cung cấp AI. Không có khóa API hay tài khoản đi kèm.
- Mở `SKILL.md` của mẫu để biết thư viện cần thêm. Tùy mẫu có thể cần Python, Chrome, HyperFrames, Remotion, yt-dlp hoặc mô hình giọng đọc. Lệnh khởi động web không tự cài các bộ này.

## Chế độ và lưu trữ

Windows, Linux và Mac thiếu Swift chạy chế độ đa nền tảng. Chế độ này hỗ trợ kho mẫu, video cục bộ, tạo câu lệnh và chat viết lại câu lệnh qua CLI tương thích. Các chức năng native như đọc PDF, viết lời thoại bằng nút riêng, chọn thư mục qua hộp thoại và chép lời MLX cần môi trường Mac phù hợp. Xem [cài đặt nâng cao](CAI-DAT-CHO-CLAUDE.md).

Dự án nằm trong `~/Documents/CutFlow/CutFlow Projects`, thành phẩm trong `renders` và kho nguồn trong `CutFlow Sources` cạnh thư mục dự án. Các biến môi trường tùy chọn gồm `CUTFLOW_PROJECTS` (đường dẫn tuyệt đối), `CUTFLOW_PORT` (mặc định 5175), `CUTFLOW_PORTABLE=1` (bỏ qua Swift) và `CUTFLOW_NO_OPEN=1` (tắt tự mở trình duyệt).

Máy chủ chỉ nghe tại 127.0.0.1. Không chuyển tiếp cổng ra Internet. GitHub lưu mã và gói tải. Ứng dụng cần máy chủ cục bộ để đọc tệp và chạy công cụ dựng.

## Kiểm tra bản cài

Chạy `npm test`. Bài kiểm tra tạo dự án tạm, đọc 32 hướng dẫn, kiểm tra 31 cặp ảnh/video, tải một video nguồn và xác nhận các lệnh dựng video đã bị chặn. Trên Mac có Swift và Python, chạy thêm `bash "Mo CutFlow.command" --check`.

Giữ nguyên thông báo bản quyền của thư viện và phông chữ đi kèm. Kiểm tra quyền sử dụng riêng đối với video, nhạc, giọng đọc, phông chữ và tài nguyên bên thứ ba trước khi tái sử dụng hoặc phát hành sản phẩm.
