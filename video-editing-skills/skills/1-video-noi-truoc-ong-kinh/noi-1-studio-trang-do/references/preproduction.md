# Chuẩn bị nguồn và đọc Reel mẫu

Đặt video người nói, bản Reel mẫu có thể mở được và tư liệu chèn của dự án vào thư mục job, hoặc trỏ tới file có sẵn. Với nhiều lượt quay, nghe câu mở đầu và kết thúc để chọn đúng bài trước khi chép lời. Khi người dùng gửi liên kết, xác nhận file mẫu bằng ID, tiêu đề hoặc hình ảnh đối chiếu. Một ảnh chụp màn hình chỉ cho biết bố cục tại mốc đó.

Các lệnh dưới đây dùng `SK` là thư mục skill đã cài, `JOB` là thư mục công việc, `SRC` và `REF` là hai file video. Các lệnh chuẩn bị video dùng FFmpeg và FFprobe; bước tạo bảng ảnh cần thêm Pillow trong Python đang chạy.

## Đo mẫu và chọn cảnh

```bash
python3 "$SK/scripts/reel.py" prep inspect "$REF" --out "$JOB/analysis/reference" --frames 18
python3 "$SK/scripts/reel.py" prep inspect "$SRC" --out "$JOB/analysis/footage" --frames 12
```

Mở `contact-sheet.jpg` để chọn mốc khung studio, cảnh văn phòng, thẻ minh họa và CTA. Đọc `media.json` để biết kích thước, FPS và thời lượng đo thực tế. Ở các mốc đã chọn, phát mẫu có âm thanh và xem vài khung liên tiếp khi chữ bắt đầu hiện. Ghi phần trăm khung dành cho đầu, tay và chữ, vị trí họa tiết nền, độ bóng, thứ tự chữ dẫn/chữ khóa, độ trễ đến tiếng “ting” và khoảng giữ thẻ đủ đọc. Nếu chỉ kiểm tra bằng hình, ghi rõ phần âm thanh chưa được đối chiếu.

So với footage mới để chọn cách lấy khung. Nếu bàn che eo hoặc tay đã chạm biên nguồn, chọn cỡ bán thân và lấy biên dưới ở chỗ cơ thể đi ra khỏi khung tự nhiên. Với ảnh minh họa, lập danh sách đoạn sự kiện và mốc ảnh đã kiểm tra. Dùng tên, ngày, địa điểm và CTA từ tư liệu của lần làm hiện tại.

## Chép lời theo giây của file người nói

```bash
python3 "$SK/scripts/reel.py" prep transcribe "$SRC" --existing "$JOB/media/speech.srt" --output "$JOB/analysis/speech.json"
```

Có thể nhập WebVTT hoặc Whisper JSON chứa `segments`, danh sách segment, hay danh sách từ có mốc. Script giữ mốc từ khi nguồn đã có. Khi chưa có transcript, chạy một backend cục bộ trong môi trường có thư viện tương ứng.

```bash
python3 "$SK/scripts/reel.py" prep transcribe "$SRC" --backend mlx --language vi --output "$JOB/analysis/speech.json"
# CPU với faster-whisper
python3 "$SK/scripts/reel.py" prep transcribe "$SRC" --backend faster-whisper --model small --language vi --output "$JOB/analysis/speech.json"
# whisper.cpp với model GGML đã có
python3 "$SK/scripts/reel.py" prep transcribe "$SRC" --backend whisper-cpp --model "$MODEL_FILE" --language vi --output "$JOB/analysis/speech.json"
```

MLX và faster-whisper có thể tải trọng số lần đầu. Có thể truyền đường dẫn model cục bộ qua `--model`. whisper.cpp nhập kết quả theo câu từ SRT. Nghe lại tên riêng, giá, ngày và CTA; đặt chữ nhấn đúng lúc phát âm. Giữ các khoảng ngắt mang ý nghĩa. Chỉ bỏ phần lặp, vấp tiếng hoặc khoảng lặng đã xác định.

## Cắt, định khung và chuẩn bị ảnh

Trong `edit.json` ở gốc job, `cuts` là các khoảng giữ lại theo **giây video nguồn**. Thứ tự tăng dần, điểm cuối của một khoảng có thể trùng điểm đầu của khoảng sau. Mọi mốc chuyển cảnh/chữ trong plan tiếp tục dùng giây video nguồn. Ví dụ phần dữ liệu đầu vào:

```json
{
  "source": "media/speaker.mp4",
  "cuts": [[0.45, 5.2], [5.56, 12.3]],
  "framing": {"fit": "cover", "focus_x": 0.54, "focus_y": 0.5},
  "stills": [
    {"source": "media/event.mp4", "time": 17.4, "name": "event-room.jpg"}
  ]
}
```

`cover` lấp đầy khung dọc. `focus_x` và `focus_y` chạy từ 0 đến 1 trên phần cần cắt bỏ; 0.5 là giữa. Chọn `contain` khi cần thấy toàn bộ hình và chấp nhận dải đen. `stills` là tùy chọn. Đường dẫn tư liệu ảnh tính từ thư mục chứa plan, hoặc dùng đường dẫn tuyệt đối.

```bash
python3 "$SK/scripts/reel.py" prep cut "$SRC" "$JOB/edit.json" --output "$JOB/work/cut.mp4"
python3 "$SK/scripts/reel.py" prep stills "$JOB/edit.json" --out "$JOB/hf/assets"
```

Lệnh cắt tạo bản 1080×1920, 30 fps. Nó giữ giọng gốc, chuẩn hóa âm thanh thành stereo 48 kHz và tạo track im lặng cho footage không tiếng. Lệnh `stills` xuất JPEG/PNG tại mốc đã chọn. Tên ảnh trong khâu dàn thẻ cần khớp với file đã xuất. Giữ `work/cut.mp4` làm mốc chung cho tách nền, trộn tiếng và kiểm tra khẩu hình.
