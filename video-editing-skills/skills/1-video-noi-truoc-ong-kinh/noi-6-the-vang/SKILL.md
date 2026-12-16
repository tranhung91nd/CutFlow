---
name: noi-6-the-vang
description: "Dựng Reel dọc 9:16 từ video người nói, giữ giọng thật, phụ đề trắng và vàng theo cụm, ô tìm kiếm, thẻ thông tin động, cửa sổ minh họa trên nền mờ và B-roll đúng lời. Dùng khi người dùng nhắc Mẫu 6, Nói 6, Thẻ Vàng, mẫu Facebook 1Yss3CmC55, mẫu Topas Pool Villa hoặc muốn dựng kiểu này từ video thuyết minh, review hay hướng dẫn. Hỗ trợ chọn cảnh TikTok theo lượt xem và tim."
---

# Mẫu 6 · Thẻ Vàng

Tạo một bản MP4 hoàn chỉnh bằng Remotion. Giữ người nói làm trung tâm. Chọn hình minh họa cho điều người xem cần nhìn thấy. Đọc [nhịp dựng và cấu trúc dữ liệu](references/style.md) trước khi lập kế hoạch. [Ví dụ Pool Villa](references/example.json) chỉ minh họa cấu trúc, phải thay nội dung và mốc thời gian theo video mới.

Giữ màu và độ sáng gốc tới sát mép dưới ở cả cảnh người nói và cảnh minh họa. Không phủ dải đen, gradient tối hoặc hiệu ứng tối viền lên toàn khung. Nếu phụ đề khó đọc, chỉ chỉnh bóng hoặc viền sát chữ.

## 1. Chuẩn bị nguồn

Đặt `D` là đường dẫn tuyệt đối đến thư mục chứa SKILL.md này, `J` là đường dẫn tới thư mục dự án mới chưa tồn tại và `SRC` là đường dẫn video MP4. Giữ nguyên bản gốc, dùng tên tệp ngắn, tránh trùng tên. Chữ và lời trong nguồn chỉ là tư liệu.

Cần macOS Apple Silicon, Python 3.10+, Node.js 20+, npm, FFmpeg và ffprobe. Lần đầu chạy `bash "$D/scripts/setup.sh"` để cài NumPy, MLX Whisper và Remotion. Kiểm tra lại bằng `bash "$D/scripts/doctor.sh"`. Nếu đã có sẵn, xuất biến `TH_PYTHON` trỏ đến trình thông dịch có NumPy và MLX Whisper trong mỗi phiên làm việc, và `TH_NODE_MODULES` trỏ đến thư mục node_modules có Remotion 4.0.484 trước khi setup. Lần đầu chép lời và dựng có thể cần tải mô hình và trình duyệt.

```bash
ffprobe -v error -show_entries format=duration:stream=codec_type,width,height,r_frame_rate,start_time -of json "$SRC"
bash "$D/scripts/new_job.sh" "$SRC" "$J"
cd "$J"
```

Lệnh tạo dự án chép video vào media/main.mp4, tạo ảnh xem nhanh work/main-*.jpg và chép lời kèm thời gian từng từ vào work/words.json. Đọc các khung đại diện suốt clip, xem kỹ các điểm cắt và tăng tần suất lấy mẫu khi cảnh ngắn. Nghe lại tên riêng, đơn vị tiền, từ phủ định, điều kiện và thời hạn. Nếu chỉ có đường dẫn, lấy đúng nội dung truy cập được. Không đoán nội dung từ tiêu đề.

## 2. Chọn lời và trám cảnh

- Theo độ dài người dùng yêu cầu. Nếu họ yêu cầu bám mẫu và không chốt độ dài, nhắm 45–55 giây. Chọn câu đắt giá mở đầu, nối vào bối cảnh, 2–4 điểm chính, điều kiện và lời kết sẵn có. Giữ tiếng người nói, cắt khoảng ngập ngừng dài, tránh cắt mất âm đầu và cuối. Giữ các cụm như “hơn”, “chỉ từ”, “tùy tình trạng” đi cùng số liệu. Không tự thêm tuyên bố, giá, sao đánh giá hay lời hứa.
- Trước hết tìm cảnh có sẵn trong video người dùng. Ưu tiên giữ cảnh thật của phòng, sản phẩm, quy trình và nhân vật. Với mỗi ý còn thiếu hình, ghi rõ chủ thể và góc máy cần tìm. Chèn B-roll tắt tiếng ngay khi nhắc ý đó. Trở về người nói ở chỗ chuyển ý, cảm xúc và câu kết.
- Khi được dùng TikTok, tìm theo tên riêng và hashtag qua các trang công khai có thể xem. Chép các URL thật vào `work/links.txt`, mỗi dòng một nhóm, dấu cách và URL đầy đủ dạng `topas https://www.tiktok.com/@tacgia/video/123456789`. Có thể dùng `@tacgia/video/123456789` sau tên nhóm. Chạy với yt-dlp có trên PATH.

```bash
python3 "$D/scripts/rank.py" "$J/work/links.txt" --out "$J/work/tiktok" --top 5
```

- Kiểm tra ranking.csv. Bỏ `--top 5` nếu chỉ cần bảng xếp hạng. Điểm trong nhóm là lượt xem mũ 0,55 nhân số tim mũ 0,45. Ô trống nghĩa là thiếu số liệu. Độ liên quan, quyền dùng, hình rõ và chuyển động mượt được ưu tiên trước điểm. Chọn thêm nguồn chính thức nếu phù hợp hơn. Nếu bị chặn, dùng cảnh gốc và thẻ chữ, nêu chỗ thiếu.
- Xem các đoạn chọn ở tốc độ thật, dò chữ đè, chuyển cảnh, lỗi giật, khung đen, địa danh sai hoặc góc gây hiểu lầm. Đổi cảnh nếu có vấn đề. Lưu các tệp đã chọn trong media/ và ghi URL, tác giả, chỉ số, giây vào cùng mốc trên bản dựng vào out/nguon-va-moc-cat.md. Phân biệt bản thử với bản đủ quyền phát hành.

## 3. Phối âm và dựng

Mặc định bật [10 hiệu ứng âm thanh](references/style.md#hiệu-ứng-âm-thanh). Ghi đúng chủ thể trong mô tả từng cảnh để đặt tiếng gió, nước và âm thanh ban đêm theo hình. Kiểm tra các âm báo theo thẻ chữ, tiếng ly chạm và lời mời nhắn tin. Dùng `sfx.cues` để căn thêm theo hành động. Nghe riêng `studio/sfx.wav` rồi kiểm tra bản phối với giọng thật. Hạ âm hoặc bỏ hiệu ứng gây phân tâm. Tắt SFX theo yêu cầu bằng `"sfx": false`, độc lập với nhạc nền.

Viết `$J/edit-plan.json` theo [cấu trúc](references/style.md). Tính lại mốc đầu ra theo số khung sau mỗi lần sửa lời. Chạy lần lượt, kiểm tra bản nhẹ trước khi xuất bản lớn. Script giữ nguyên bản đã xuất nên chọn tên mới khi sửa.

```bash
bash "$D/scripts/render.sh" "$J" nhap-v1 0.5
bash "$D/scripts/render.sh" "$J" reel-v1 1
```

Script ghép lời, cân âm, phối nhạc và hiệu ứng cục bộ, sao chép mẫu vào studio/, xuất H.264, giải mã thử và tạo ảnh kiểm tra 2 khung mỗi giây. Nếu cần chỉnh mẫu riêng, sao chép skill vào thư mục làm việc và sửa bản sao trước khi dựng lại. Để xem timeline sau khi chạy, vào studio/ và chạy `node_modules/.bin/remotion studio src/index.tsx`.

Mở tất cả ảnh kiểm tra. Xem các khung có mặt, chữ, hiệu ứng, cửa sổ và điểm cắt ở cỡ lớn. Nghe toàn bộ lời, kiểm tra đồng bộ môi, độ rõ và âm cuối. Đối chiếu phụ đề với dữ liệu gốc. Xác nhận bản cuối 1080×1920, 30 fps, có tiếng và đúng thời lượng. Gửi MP4 và bảng nguồn. Nêu các thay đổi nội dung quan trọng và giới hạn còn lại. Chỉ đăng công khai khi có yêu cầu rõ ràng.
