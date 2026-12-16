---
name: noi-8-talking-head-vfx
description: Dựng video Talking Head VFX tương tác trong CutFlow theo phong cách demo Hà Nội – Trường quay S6. Dùng khi người dùng chọn mẫu này hoặc muốn ánh sáng bám bàn tay, tung vật thể, chữ hiện theo lời, đổi màu áo, gắn nhãn vật thể hoặc vẽ đường đi phía sau người thật. Giữ lời nói gốc và tính lại chuyển động cho từng cảnh.
---

# Talking Head VFX tương tác

Dùng cử chỉ làm điểm phát hiệu ứng. Một động tác đưa tay có thể bật sáng, phóng hình minh họa rồi dẫn mắt tới nơi người nói đang chỉ. Chỉ dùng hiệu ứng có lý do trong lời kể hoặc hình ảnh.

## Chuẩn bị

1. Đọc `cutflow.json` nếu có. Tôn trọng video chính, tỷ lệ, độ phân giải, các đoạn **giữ lại**, lời đã sửa, phụ đề, cảnh minh họa và nhạc nền. Không sửa nguồn. Xem video thật và nghe lời gốc. Khi thiếu video chính, yêu cầu người dùng chọn nguồn.
2. Đặt `SKILL` bằng đường dẫn tuyệt đối tới thư mục thật chứa tệp này. Từ thư mục dự án, chạy `"$SKILL/scripts/doctor.sh"`. Nếu thiếu thư viện Canvas, chạy `"$SKILL/scripts/setup.sh"` một lần. Cần Node.js 18+, npm, FFmpeg, ffprobe và Python 3.9+. Phân tích phổ cần NumPy. Bám tay tự động và tách người dùng Vision trên macOS 13+ có Swift.
3. Trong CutFlow, có thể đối chiếu demo tại `$SKILL/../../../../web-app-mockup/studio/demo-noi-8-talking-head-vfx.mp4`. Xem các động tác và khoảng trống quanh người. Demo chỉ là tài liệu tham khảo. Tuyệt đối không lấy cảnh, tiếng, câu chữ, tọa độ hay mốc thời gian của demo để thay cho nguồn mới.
4. Chuẩn bị bản nền MP4 SDR, điểm ảnh vuông, kích thước chẵn, tốc độ hình cố định, hình và tiếng cùng bắt đầu ở giây 0. Cắt, ổn định, đổi khung và ghép cảnh **trước khi đo điểm bám**. Giữ giọng thật, ánh sáng gốc tới sát mép dưới. Không phủ dải đen hoặc lớp tối ở chân hình. Áp dụng các tùy chọn xử lý tiếng của dự án. Nếu có nhạc, ưu tiên trộn sau VFX để phổ tần chỉ phản ứng với giọng.

## Lên nhịp và bám chuyển động

- Xem toàn cảnh ở 2–4 hình/giây, rồi rà vùng cử chỉ ở 12 hình/giây. Đánh dấu mặt, bàn tay, micro, vị trí chân và vật thể thực sự được nhắc tới. Mỗi nhịp có một tâm điểm. Giữ khoảng nghỉ giữa các cụm hiệu ứng.
- Khi tay giơ lên, dùng vệt sáng ngắn theo đầu ngón. Dùng tia sáng hay quả cầu rời tay đúng khoảnh khắc vung, hướng về phía trống cùng bên tay. Nếu quỹ đạo đi qua mặt, đổi hướng, chuyển ra sau người hoặc bỏ hiệu ứng. Với cảnh cận thiếu bàn tay, bám vật thể, dùng sóng giọng hoặc nét viết theo từ khóa.
- Dùng chữ lớn xanh chanh, dòng dẫn trắng và dòng nghiêng cho ý mở. Thẻ kem bám đúng vật thể, đường đi vàng có điểm đến. Chữ viết tay vàng/trắng chỉ nhấn cụm ngắn. Chọn hình minh họa đúng chủ đề. Nếu bật phụ đề, đồng bộ các cụm ngắn theo bản chép đã sửa, tối đa hai dòng, tránh lặp chữ VFX và che mặt. Nếu tắt, bỏ lớp phụ đề.
- Đọc [cách tạo kế hoạch](references/plan.md). Tạo thư mục làm việc mới bằng `"$SKILL/scripts/new_job.sh" work-vfx`. Dùng tên mới nếu đã có thư mục, hoặc tiếp tục sửa kế hoạch đang có. Lưu tọa độ đã rà vào `work-vfx/vfx-plan.json`. Sau mỗi lần đổi nhịp cắt hay đổi khung, tính lại các điểm.

## Dựng và kiểm tra

Chạy từ thư mục dự án. Thay các tên ví dụ bằng đường dẫn thật.

```bash
"$SKILL/scripts/render.sh" "work-vfx/base.mp4" "work-vfx/vfx-plan.json" "work-vfx/vfx.mp4"
```

Kết quả giữ kích thước và tốc độ hình của bản nền. Đặt các lần thử ở thư mục làm việc. Nếu CutFlow chỉ định `previewFile`, xuất đoạn xem thử đã có VFX đúng vị trí đó. Hoàn thiện phụ đề và nhạc theo cấu hình. Đưa duy nhất bản MP4 H.264/AAC đã kiểm tra vào `outputFile` hoặc tên mới trong `renders/`. Không ghi đè bản cũ.

Rà đầu, giữa, cuối từng động tác và cả quỹ đạo ở tốc độ chậm. Kiểm tra dấu tiếng Việt, độ bám, biểu tượng xuyên mặt, da/tóc bị đổi màu, viền tách người, khoảng tối dưới khung và độ khớp tiếng. Dùng `ffprobe` kiểm tra đủ hai luồng, tỷ lệ và thời lượng. Nếu không tách được người, bỏ đổi màu và chuyển đường đi sang khoảng trống. Nêu rõ hiệu ứng nào đã bỏ nếu người dùng yêu cầu đích danh.

