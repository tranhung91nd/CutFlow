# Kịch bản chữ, thẻ và âm thanh

Các mốc trong `edit.json` dùng giây của footage nguồn. Khi dựng, `compose.py` đổi mốc sang timeline sau cắt. Tọa độ tính bằng pixel trên khung 1080 × 1920, gốc ở trên trái. Mỗi nhóm đồ họa có thể bỏ nếu không phục vụ câu đang nói. [Kịch bản Hanta 96 giây](../examples/hanta-edit.json) có thời điểm, kích cỡ, góc nghiêng và cách phối các nhóm của bản dựng.

| Trường | Nội dung |
|---|---|
| `headlines[]` | `t` hiện dòng dẫn, `bt` hiện từ khóa, `end` kết thúc, `lead` là câu dẫn, `big` là danh sách dòng chữ lớn. Dùng `big: []` khi chỉ cần câu dẫn. Từng tiêu đề có thể đặt `lead_x`, `lead_y`, `x`, `headline_y`, `indent`, `width`. Bộ dựng tính khoảng cách theo nét thực của font để chừa dấu tiếng Việt. |
| `cards[]` | `t,end,img,label,x,y,w,h,rot`. Đường dẫn `img` tính từ thư mục job. Dùng ảnh sự kiện hoặc tư liệu mà người dùng giao. |
| `labels[]` | `t,end,text,x,y,rot`. Chọn `style` trong `default`, `expert` (nhỏ hơn để xếp thành hàng), `side-note` (cho phép xuống dòng), hoặc `closing` (nhắc lại hành động, giữ tới cuối). |
| `checklists[]` | `t,end,title,x,y,w,rot` và `items` dạng `[[giây, "nội dung"], ...]`. Mỗi hàng có dấu tích và tiếng tách riêng. |
| `tiles` | `end,y,items` với mỗi item dạng `[giây, "doc" / "box" / "flow", "nhãn", x]`. |
| `date` | `t,end,x,y,rot,day,month,address,city`; `details_at` là lúc dòng địa chỉ và thành phố xuất hiện. |
| `comment` | `t,end,type_at,x,y,word,placeholder` cho ô gõ bình luận. |
| `badge`, `logo` | Mỗi thẻ có `t,end,x,y`. Badge thêm `symbol,mark`. Logo thêm `img,label`. |
| `dots`, `zooms` | `dots` là các khoảng `[t,end]` hiện chấm bán sắc. `zooms` gồm các cặp `[t,scale]` trên đoạn văn phòng. Tỷ lệ trở về 1 ở điểm đổi chế độ. |

Riêng kịch bản Hanta, chép [logo HANTA đủ tám cánh](../assets/hanta-logo.png) vào đường dẫn mà trường `logo.img` của job đang dùng. Ảnh được cắt ở giây 3 của tư liệu Tổng kết 2025, có khoảng trong suốt quanh cả cánh hoa và tên HANTA. Với nhãn hàng khác, đặt logo do người dùng cung cấp vào `logo.img`. Xem cả 0,5 giây đầu lúc thẻ bật, kiểm đủ đỉnh và chân chữ, nhãn ở trong khung, và khoảng cách với tóc.

Đặt x và y dựa trên vị trí đầu, ghế và tay sau khi làm nền. Dựng thử cả lúc thẻ bay vào và lúc đứng yên. Ở cảnh văn phòng, phần sáng mềm sau tiêu đề có sẵn trong template.

## Bản trộn

Mặc định dùng tiếng thật trong `work/cut.mp4`, đệm âm thanh tổng hợp theo mốc chữ, thẻ và điểm đổi cảnh. Thêm `audio.music` trỏ tới nhạc người dùng cung cấp để mix nền. Trên bản Hanta, `comment.arrow: true` vẽ mũi tên theo nhịp gõ từ khóa và dừng ngay phía trên nút gửi. Đặt ô trả lời ở vùng trống trên tóc khi quay bán thân.

Có thể chỉnh `audio.gain_db` để giảm âm lượng tổng sau khi trộn. So mức LUFS của bản xuất với mẫu ở cùng một phép đo. Có thể chỉnh `audio.voice_lufs` (mặc định −15), `audio.music_lufs` (−27) và `audio.sfx_gain` (1, đặt 0 để tắt hiệu ứng). Nếu đã có bản trộn hoàn chỉnh cùng timeline sau cắt, đặt `audio.master` trỏ vào file âm thanh hoặc MP4 đó. Bộ dựng dùng master thay cho bước trộn và có thể giữ nguyên dữ liệu âm thanh AAC khi xuất.

## Dựng và xuất

Đứng ở bất kỳ thư mục nào rồi gọi script theo vị trí skill. `JOB` chứa `edit.json`, bản base dọc tại `hf/assets/base.mp4` và nguồn tiếng đã cắt tại `work/cut.mp4`. `compose.py JOB` tạo HTML và mix. `compose.py JOB --visuals-only` thay chữ, ảnh và timeline trên nền đã có; chạy lại bước trộn khi thay các mốc tiếng. `compose.py JOB --render /đường/dẫn/tên-mới.mp4` chạy kiểm tra HyperFrames, xuất 30 fps, kiểm thông số và giải mã toàn bộ video. Mặc định một tiến trình render, có thể chọn `--workers 2` nếu máy đủ bộ nhớ.
