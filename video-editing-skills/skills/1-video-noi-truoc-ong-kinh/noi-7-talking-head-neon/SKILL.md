---
name: noi-7-talking-head-neon
description: Dựng video nói trước ống kính theo mẫu Talking Head Neon của CutFlow. Dùng khi người dùng chọn Neon hoặc yêu cầu kiểu Topas Neon với chữ trắng đậm, chữ nghiêng xanh ngọc phát sáng và icon theo lời nói. Giữ giọng thật và giữ sáng toàn bộ khung hình.
---

# Talking Head Neon

## Dựng hình và tiếng

- Đọc cấu hình của dự án trong `cutflow.json` và dùng đúng tệp người dùng chọn. Video mẫu chỉ để xem. Giữ nguyên các tệp nguồn và bản xuất trước.
- Chạy `scripts/doctor.sh` từ thư mục skill. Nếu thiếu thư viện Node, chạy `scripts/setup.sh` với Node 20 trở lên. Trên máy này, bộ vẽ dùng Chrome, FFmpeg, hai phông AvoB và DejaVu Serif Bold Italic cùng mã hiệu ứng chữ từ panel cục bộ ở `CutFlow/template-assets/Talking Head Neon`. Có thể trỏ `CUTFLOW_NEON` sang thư mục tài nguyên tương ứng. Nếu thiếu tài nguyên, báo rõ thành phần còn thiếu.
- Dùng `scripts/new_job.sh "$JOB"` để tạo thư mục làm việc mới và `neon-plan.json` trống bên trong dự án. Dùng đường dẫn tuyệt đối khi gọi từ ngoài thư mục skill.
- Dựng `base.mp4` sạch theo tỷ lệ, độ phân giải và thiết lập người dùng. Giữ tiếng người nói. Đồng bộ các đoạn giữ với hình, tiếng và phụ đề đã sửa. Chỉ lọc âm, cắt lặng, cắt nói vấp, chèn cảnh minh họa tắt tiếng hoặc trộn nhạc khi cấu hình cho phép. Chọn cảnh khớp câu, giữ nhịp tự nhiên. Giữ màu, ánh sáng và chủ thể đến sát mép khung. Không thêm dải đen, nền mờ dưới chữ hay lớp chuyển tối.
- Nếu sửa một bản đã dựng, lấy lại kế hoạch cắt của bản đó và xuất nền sạch, bỏ tất cả lớp chữ, sticker và gạch chân cũ. Chỉ lấy tiếng từ bản xuất cũ khi hình và tiếng khớp toàn bộ mốc cắt. Giữ nguyên những phần người dùng không yêu cầu sửa.

## Đặt chữ và icon

Điền `neon-plan.json` theo giây trên bản **sau khi cắt**. Chia mỗi câu thành một cụm trắng in hoa và một điểm nhấn xanh ngọc. Có thể bỏ dòng xanh khi câu đã ngắn. Không tự đổi tên riêng, giá hoặc lời hứa trong quảng cáo. Ví dụ một cụm trong video dọc

~~~json
{
  "subtitles": true,
  "cues": [
    {
      "start": 0.85, "end": 3.355,
      "title": "CHỈ VỚI HƠN", "words": [0, 0.31, 0.61],
      "emphasis": "2 triệu/người", "emphasisAt": 1.86,
      "icon": "gia", "iconAt": 1.98,
      "y": 0.18203125, "iconY": 0.10520833333333333,
      "titleSize": 117, "emphasisSize": 150, "gap": 162, "sweep": true
    }
  ]
}
~~~

- `words` là số giây từ đầu cụm tới từng từ trắng. `emphasisAt` và `iconAt` là giây tuyệt đối. Cho icon xuất hiện nhẹ theo từ khóa rồi tan cùng cụm chữ. Cỡ chữ và khoảng cách hai dòng tính theo cạnh ngắn quy ước 1440. Giữ mỗi dòng ngắn, dễ đọc trên điện thoại.
- Chỉ đặt một icon ở câu có thông tin chính. Dùng thẻ giá `gia`, núi `sa-pa`, địa cầu `quoc-te`, hoa sen `nghi-duong`, nhà `bungalow`, tin nhắn `tin-nhan`, quà `mon-qua` hoặc lịch `dat-lich`. Nếu câu không khớp, bỏ trường icon. Không thêm ký hiệu trang trí thay thế.
- Căn giữa cả cụm theo chiều ngang. `y` là tâm dòng trắng, `iconY` là tâm icon phía trên, tính theo tỷ lệ chiều cao từ mép trên. Cạnh icon bằng 10,83% cạnh ngắn. Xem khung đầu, giữa và cuối mỗi cụm trước khi đặt. Tránh mắt, môi, bàn tay ra hiệu và chi tiết chính của cảnh.
- Khung dọc có trời trống có thể đặt `y` ở 0,18–0,24 và icon ở 0,105–0,15. Khi cần giữ đường chân trời hoặc phần trên có người, đặt chữ ở khoảng 0,71 và icon ở 0,63 nếu đủ khoảng trống. Khung ngang thử 0,62 cho chữ. Bỏ `iconY` để tự tính khoảng cách. Giữ vị trí ổn định trong từng cụm. Dự án khác cần căn theo chính cảnh của dự án đó.
- Khi người dùng tắt phụ đề, dùng `{"subtitles":false,"cues":[]}` để giữ nền và tiếng, bỏ toàn bộ chữ và icon.

## Xuất và kiểm tra

Chạy từ thư mục skill. Biến OUTPUT trỏ tới tên MP4 mới trong thư mục renders của dự án. Video nền phải có tiếng, hoặc thêm đối số cuối là tệp tiếng đã khớp thời lượng.

~~~sh
node scripts/render.cjs "$JOB/base.mp4" "$JOB/neon-plan.json" "$OUTPUT"
~~~

Kiểm tra tệp bằng ffprobe, nghe lại tiếng và xem các khung tại mỗi điểm nhấn cùng hai phía mốc cắt. Kiểm tra dấu tiếng Việt, vị trí, tương phản, icon không đè chữ hoặc người, không còn ký hiệu cũ. Lưu kế hoạch cùng dự án để có thể sửa lại.
