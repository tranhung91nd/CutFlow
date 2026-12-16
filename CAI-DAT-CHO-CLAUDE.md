# CutFlow nâng cao trên macOS

Hướng dẫn cấu hình đầy đủ dành cho Mac dùng chip Apple Silicon. Chạy tại **http://127.0.0.1:5175**. Cần mạng để cài thư viện, tải mô hình, lấy nguồn trực tuyến và gọi dịch vụ AI.

**Bạn có thể gửi yêu cầu dưới đây cho trợ lý cài đặt cùng thư mục đã giải nén.**

> Hãy đọc CAI-DAT-CHO-CLAUDE.md, kiểm tra máy của tôi, cài các thành phần còn thiếu cho CutFlow và mở bản web trên cổng 5175. Kiểm tra kho mẫu, chức năng chép lời và xuất thử một clip ngắn. Dùng tài khoản AI của tôi. Hãy để tôi tự đăng nhập và báo cho tôi nếu cần dùng hạn mức AI.

## Hướng dẫn cài cho trợ lý AI

1. Kiểm tra `uname -s` và `uname -m`. Bản này dùng Swift, AppKit, AVFoundation và MLX trên macOS arm64. Trên Windows hoặc Linux, làm theo README.md để chạy chế độ đa nền tảng. Nếu máy đang có CutFlow, kiểm tra phiên bản và dữ liệu đang dùng trước khi cài. Giữ nguyên bản cũ.
2. Giải nén một lần. Đặt cả thư mục `CutFlow` ở nơi tài khoản hiện tại có quyền ghi, chẳng hạn `~/Applications/CutFlow`. Giữ ba thư mục `web-app-mockup`, `video-editing-skills` và `template-assets` cạnh nhau. Mở Terminal tại thư mục có tệp này.
3. Kiểm tra `xcode-select -p` và `xcrun --find swiftc`. Nếu thiếu, dùng `xcode-select --install` rồi chờ cài xong. Cần Node.js 22 trở lên kèm npm, Python 3, FFmpeg có ffprobe, libx264, AAC và bộ lọc subtitles, cùng yt-dlp cho nguồn trực tuyến. Dùng Homebrew để bổ sung gói còn thiếu. Ví dụ nếu máy chưa có các thành phần này, chạy `brew install node ffmpeg yt-dlp python@3.12`. Kiểm tra lại `ffmpeg -hide_banner -filters | grep subtitles` và `ffmpeg -hide_banner -encoders | grep -E 'libx264| aac '`. Hãy bảo đảm Terminal tìm đúng bản qua PATH. Web server dùng mô-đun sẵn có của Node.
4. Cấu hình ít nhất một công cụ AI bằng tài khoản của bạn. Ưu tiên Claude Code nếu có lệnh `claude`. Hãy để chủ máy đăng nhập trực tiếp. Các lựa chọn khác gồm `codex` có app-server hoặc `agy` hỗ trợ `acp --stdio` trong Gemini.app. Kiểm tra công cụ và quyền dùng mô hình trên máy, rồi chọn đúng mô hình ở góc dưới khung chat. Danh sách hiển thị sẵn trong app có thể gồm mô hình tài khoản chưa có quyền dùng. Giữ bước duyệt lệnh cho đến khi chủ máy chủ động chọn tự duyệt.
5. Chạy kiểm tra rồi khởi động từ thư mục gốc.

```bash
bash "Mo CutFlow.command" --check
bash "Mo CutFlow.command"
```

Lần đầu cần đợi Swift biên dịch. Sau đó có thể mở bằng cách nhấp đúp **Mo CutFlow.command**. Nếu tệp mất quyền chạy, dùng `chmod +x "Mo CutFlow.command"`. Khi cổng 5175 bận, xác định ứng dụng đang dùng cổng đó trước. Giữ cửa sổ Terminal trong lúc dựng, nhấn **Control + C** khi đã xong để tắt máy chủ.

## Chép lời, giọng đọc và mẫu dựng

- **Chép lời Talking Head.** CutFlow đọc mô hình đã tải về máy. Nếu chưa có môi trường nhận dạng, dùng Python arm64 3.12 cho các lệnh dưới đây. Nếu đã có môi trường, kiểm tra nó trước khi bổ sung gói. Quá trình tải mô hình lần đầu cần mạng và dung lượng đĩa.

```bash
ASR="$HOME/.tour-ad-video/asr"
[ -x "$ASR/bin/python" ] || python3.12 -m venv "$ASR"
"$ASR/bin/python" -m pip install 'mlx-whisper==0.4.3' numpy pillow soundfile huggingface_hub
"$ASR/bin/python" -c 'from huggingface_hub import snapshot_download; from pathlib import Path; snapshot_download("mlx-community/whisper-large-v3-turbo", cache_dir=str(Path.home()/".cache/huggingface/hub"))'
"$ASR/bin/python" -c 'import mlx_whisper, numpy'
```

- **Neon.** Cần Google Chrome. Từ thư mục CutFlow, chạy `bash video-editing-skills/skills/1-video-noi-truoc-ong-kinh/noi-7-talking-head-neon/scripts/setup.sh`. Script cài playwright-core theo tệp khóa rồi kiểm tra bộ vẽ, hai phông và tám biểu tượng.
- **Mẫu khác.** Có 14 bộ mẫu gốc và 17 mẫu bổ sung, cùng một chế độ theo video tham chiếu. Mở hướng dẫn của mẫu đã chọn theo `skillGuide` trong `cutflow.json` của dự án. Kiểm tra `scripts/doctor.sh` hoặc `scripts/doctor.py` nếu có. Xem nội dung `scripts/setup.sh` của mẫu rồi cài phần cần thiết. Một số mẫu dùng HyperFrames hoặc Remotion. Một số mẫu bổ sung có hướng dẫn, tài nguyên và video minh họa để AI dựng theo, có thể thiếu mã dựng gốc. Tệp minh họa chỉ để xem phong cách.
- **Giọng quảng cáo.** Năm đoạn nghe thử đi kèm là âm thanh mẫu. Để tạo lời đọc cho mẫu du lịch, xem `video-editing-skills/skills/2-video-du-lich/du-lich-1-vang-navy/scripts/setup.sh` để thiết lập VieNeu. Script cũng có thể cài thêm Homebrew packages, môi trường Whisper, rclone và HyperFrames. Kiểm tra những phần đã có trước khi chạy.
- **OmniVoice tùy chọn.** Chỉ dùng giọng đã được cấp quyền. Thư mục riêng là `~/Documents/CutFlow/OmniVoice`. Nếu có `tools/omnivoice/.venv/bin/omnivoice-infer` và `voice/models/OmniVoice` trong đó, thêm `voices.json` dạng `[{"id":"mau","name":"Giọng mẫu","audio":"mau.wav","text":"Lời chính xác trong tệp WAV"}]` và tệp WAV tương ứng rồi mở lại app.

## Kiểm tra bàn giao

- Kiểm tra **Mẫu dựng** có video demo. Chọn **Theo video tham chiếu** và kiểm tra mục gắn link hoặc tệp riêng. Mục xem trước chính hiển thị nguồn hoặc bản dựng.
- Mở một video thử ngắn có giọng nói, kiểm tra chép lời rồi bấm **Tạo câu lệnh**. Sao chép câu lệnh sang Claude Code hoặc Gemini để dựng. Chat viết lại câu lệnh có dùng hạn mức của tài khoản AI.
- Dự án mặc định nằm tại `~/Documents/CutFlow/CutFlow Projects`. Video hoàn tất nằm trong thư mục `renders` của từng dự án. Kho nguồn nằm cạnh thư mục dự án tại `~/Documents/CutFlow/CutFlow Sources`. Khi đổi nơi lưu trong Cài đặt, CutFlow ghi đường dẫn vào `.cutflow-storage` trên máy hiện tại.
- Gói chỉ kèm mã, hướng dẫn và tài nguyên mẫu. Tài khoản, lịch sử chat, dự án làm việc, kho nguồn cá nhân, hồ sơ giọng riêng, môi trường cài đặt và mô hình AI cần được thiết lập riêng trên máy mới.
