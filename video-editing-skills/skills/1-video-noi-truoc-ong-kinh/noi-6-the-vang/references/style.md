# Nhịp dựng và cấu trúc edit-plan.json

## Mẫu quan sát

[Reel Facebook 1586551889462883](https://www.facebook.com/reel/1586551889462883/) dài khoảng 48,65 giây. Bản gốc là người nói giới thiệu công cụ dựng phim. Mượn nhịp và cách bố trí, tự tạo chữ, nhạc và đồ họa theo đề tài mới. Không cần chèn mọi hiệu ứng vào mọi video.

| Giây gần đúng | Hình trong bản tham khảo | Cách áp dụng |
|---|---|---|
| 0–1,85 | Cận người nói, năm sao và chữ nổi nền vàng | Đưa lợi ích chính lên đầu. Dùng nhãn chủ đề thay sao khi không có căn cứ xếp hạng. |
| 1,85–5 | Cảnh màn hình minh họa lời dẫn | Chuyển sang hình thật toàn khung trong khi giữ lời nói. |
| 5–10 | Cửa sổ bo góc trên nền mờ | Phóng cửa sổ lên nhanh, đặt nhãn phía trên và câu mô tả bên dưới. |
| 10–16 | Trở lại gương mặt và biểu tượng | Dùng cỡ cảnh khác, nhấn tên hoặc con số. |
| 16–21 | Thẻ xuất hiện theo lượt, hai cột | Cho từng lợi ích hiện khi người nói đề cập. |
| 21–25 | Ô tìm kiếm gõ chữ | Đưa tên chủ thể vào vùng trống trên đầu. |
| 25–31 | Bảng tối hiện từng dòng, rồi cảnh minh họa | Dùng cho so sánh, trình tự hoặc điều kiện. |
| 31–37,5 | Từ khóa được chọn với con trỏ | Dùng hiệu ứng chọn chữ một lần cho cụm quan trọng nhất. |
| 37,5–43,5 | Khung demo và tóm tắt trên nền tối | Ưu tiên hình chứng minh cụ thể, sau đó chốt thông tin khó nhớ. |
| 43,5–48,65 | Cận người nói, gợi bình luận | Kết bằng câu thật, giữ hơi cuối. |

Chữ Inter đậm, màu trắng ngà #FFFEF9, vàng #FFEB79 và đen #131217. Phụ đề tối đa hai dòng, mỗi dòng ưu tiên 2–6 từ. Dòng đầu nêu bối cảnh, dòng sau là cụm cần nhớ. Đặt gần 70–75% chiều cao, dịch lên vùng trống khi che mặt, tay hoặc chi tiết chính. Không đặt vào dải nút tương tác bên phải hoặc sát đáy. Khi nền sáng, kiểm tra tương phản cả lúc chữ đang hiện. Hình đổi theo ý, thường khoảng 1,5–3 giây. Cho người xem thời gian đọc trọn điều kiện.

## Dữ liệu

Xem [example.json](example.json) để đối chiếu. Dùng giây thập phân, tính khung bằng floor(t × 30 + 0,5), mốc cuối không tính vào đoạn. Độ dài là tổng của từng khung cuối trừ khung đầu sau làm tròn. Tất cả các trường bên dưới cần có, dùng [] nếu không dùng cảnh trám, phóng hình hoặc chữ.

- `main` là tên tệp trong media/ có hình và lời. Dùng tên tệp đơn, không kèm thư mục. Dành riêng Inter.ttf, OFL.txt và mix.wav cho mẫu.
- `cuts` là danh sách [vào, ra] tính theo video chính, theo thứ tự phát mong muốn. Cắt được nhiều đoạn, đổi thứ tự khi không đổi nghĩa. Âm thanh tự bám theo. Không cộng thời lượng cảnh trám vào thời lượng lời.
- `bed` nhận true để thêm nhạc tự tạo 104 BPM và false để tắt riêng nhạc. Nếu gốc đã có nhạc thì dùng false.
- `shots` là danh sách [bắt đầu, kết thúc, tên tệp, giây vào nguồn, kiểu, mô tả, mức phóng, tâm dọc]. Hai trường cuối có thể bỏ, mặc định 1 và 0,5. Hai mốc đầu trên bản dựng. Kiểu `full` phủ khung và phóng quanh tâm dọc, `window` dùng cửa sổ trên nền mờ và lấy vị trí dọc để cắt khung. Có thể lấy hình từ main nếu không lộ khẩu hình sai. Nguồn phải đủ dài cho cả đoạn.
- `zoom` là danh sách [bắt đầu, kết thúc, hệ số, tâm ngang, tâm dọc] trên bản dựng. Áp dụng cho toàn bộ đoạn thoại có khung đầu nằm trong khoảng đó. Hai tâm trong khoảng 0–1. Kiểm tra độ nét khi phóng. Không để các khoảng trong cùng danh sách shots hoặc zoom chồng lên nhau. Xếp tăng dần.
- `layers` là các lớp [bắt đầu, kết thúc, kiểu, dòng đầu, nội dung, tâm dọc, tùy chọn] trên bản dựng. Có thể chồng lớp nếu ở các vị trí khác nhau. Tâm dọc trong khoảng 0–1 trừ kiểu board. Chỉ đặt cờ tùy chọn khi cần.

| Kiểu | Nội dung và cách đặt |
|---|---|
| cap | Dòng sau màu vàng, dùng chuỗi rỗng khi chỉ cần dòng trắng. |
| hero | Dòng sau lớn. Với hero và cap, cờ mark đặt chữ đen lên nền vàng, pick thêm khung chọn và con trỏ. |
| tag | Nhãn hai dòng kèm biểu tượng núi. Dùng cho du lịch, hoặc thay hình SVG trong bản sao của mẫu cho chủ đề khác. |
| search | Dòng đầu được gõ vào ô, nội dung để chuỗi rỗng. |
| grid | Dòng đầu để trống. Nội dung là 1–4 thẻ [độ trễ, nhãn, giá trị], hiển thị hai cột. Ưu tiên 2 hoặc 4 thẻ. |
| board | Bảng toàn màn hình. Dòng đầu là tiêu đề, nội dung là 1–4 hàng như grid, thay trường tâm dọc bằng chuỗi chữ nhỏ trên tiêu đề. |

Độ trễ trên từng thẻ là số giây tính từ đầu lớp. Sắp xếp tăng dần và chừa khoảng đọc cho thẻ cuối. Khung window nằm gần 29–70% chiều cao. Khi dùng, thử đặt nhãn tại 0.18 và phụ đề tại 0.76. Tránh chồng bảng toàn màn hình với cảnh trám hoặc phụ đề khác.

## Hiệu ứng âm thanh

Mẫu có sẵn 10 hiệu ứng stereo, dùng được ngoại tuyến. Có thể bỏ trường `sfx` để dùng chế độ tự động. `"bed": false` chỉ tắt nhạc. `"sfx": false` chỉ tắt hiệu ứng. Giữ `shots` và `layers` là hai danh sách, kể cả khi trống.

| Tên | Khi nào tự phát |
|---|---|
| `click` | Nhãn, thẻ tiếp theo trong danh sách hoặc lúc con trỏ chọn chữ |
| `chime` | Tiêu đề lớn và thẻ đầu tiên |
| `typing` | Ô tìm kiếm đang gõ chữ |
| `whoosh` | Mở cửa sổ minh họa, một lần cho chuỗi cửa sổ liền nhau |
| `notify` | Lời mời “Inbox” hoặc “Nhắn tin” trên màn hình |
| `glass` | Phụ đề có “ly vang” hoặc “nâng ly” |
| `water` | Cảnh được mô tả có “hồ bơi”, “bể bơi”, “ngâm mình” hoặc “làn nước” |
| `wind` | Mô tả cảnh có “sườn núi”, “đỉnh núi”, “núi rừng” hoặc “hoàng hôn” |
| `night`, `sparkle` | Mô tả cảnh có “bầu trời đêm” hoặc “trời sao” |

Viết mô tả trong `shots` theo hình thực tế. Chế độ tự động đọc chữ và mốc thời gian trong kế hoạch. Khi cần căn tiếng theo một hành động cụ thể, thêm `sfx` vào cấp đầu của edit-plan.json như sau.

```json
{
  "sfx": {
    "auto": true,
    "volume": 0.85,
    "cues": [
      [1.2, "wind", 0.7, 3.4],
      [6.5, "glass", 0.8],
      [9.0, "notify"]
    ]
  }
}
```

Mỗi dòng là [giây bắt đầu trên bản dựng, tên, hệ số âm lượng, thời lượng tính bằng giây]. Hai số cuối là tùy chọn. Hệ số chung `volume` và hệ số riêng từng tiếng từ 0 đến 2, mặc định 1. Chỉ `wind`, `water`, `night` nhận thời lượng. Hiệu ứng thủ công được ưu tiên khi có tiếng cùng loại gần cùng thời điểm. Đặt `"auto": false` để chỉ phát danh sách `cues`.

Nghe riêng `studio/sfx.wav` rồi nghe cùng giọng và nhạc ở `studio/public/mix.wav`. Hạ âm khi che lời. Chạy lại sau khi thay đổi điểm cắt.
