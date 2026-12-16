# Kế hoạch hiệu ứng

Các mốc là giây trên **bản nền sau cắt**. Tọa độ chuẩn hóa theo khung hiển thị, gốc ở góc trên trái. `[0.5, 0.5]` là tâm. Dùng các số trong khoảng 0–1. Mỗi sự kiện có `type`, `start`, `end` và `anchor`. `anchor` và `to` có thể là tọa độ hoặc tên một đường bám trong `tracks`.

## Lấy điểm bám

```bash
swift "$SKILL/scripts/track.swift" "work-vfx/base.mp4" 0.4 1.9 tip > "work-vfx/ngon-tay.json"
```

Thay hai mốc theo từng cử chỉ. `tip` là đầu ngón trỏ, `wrist` là cổ tay. Công cụ trả về tối đa 12 điểm/giây, có thể trả `[]`. Soát từng điểm, đặc biệt khi nhiều tay cùng xuất hiện. Dán mảng đã chỉnh vào `tracks` dưới một tên riêng. Với vật thể khác hoặc khi không nhận ra tay, đo thủ công bằng cách lấy x chia chiều rộng, y chia chiều cao khung hình.

Mỗi hàng là `[giây, x, y]` theo thời gian tăng dần. Bộ dựng nội suy tuyến tính giữa các mốc và giữ nguyên vị trí hai đầu nếu ra ngoài. Đặt mốc ở lúc đổi hướng. Tách sự kiện khi qua cảnh cắt, khuất tay hoặc mất dấu, tránh nối qua khoảng trống. Chỉ dùng số liệu ví dụ dưới đây để kiểm tra cú pháp.

```json
{
  "tracks": {
    "ngon": [[0.4, 0.69, 0.58], [0.62, 0.74, 0.48], [0.86, 0.78, 0.42], [1.2, 0.76, 0.39]]
  },
  "events": [
    {"type":"trail","start":0.4,"end":1.2,"anchor":"ngon"},
    {"type":"orb","start":0.66,"end":1.65,"anchor":"ngon","to":[0.8,0.19]},
    {"type":"tag","start":1.46,"end":3.2,"anchor":[0.8,0.19],"to":[0.43,0.2],"label":"ĐIỂM HẸN","text":"Sân ga"}
  ],
  "sounds": [{"name":"swish","at":1.12,"gain":0.12},{"name":"ping","at":1.48,"gain":0.17}]
}
```

## Hiệu ứng

Chọn những hiệu ứng hợp cảnh. Thứ tự trong `events` là thứ tự vẽ từ dưới lên. Thêm `"behind":true` cho lớp cần khuất sau người. Tính năng này và `wardrobe` cần Vision, tạo mặt nạ tạm trong những khung có hiệu ứng.

| Loại | Điểm và dữ liệu |
| --- | --- |
| `title` | `anchor` là tâm tiêu đề. `text` là từ khóa. `label` và `sub` là hai dòng phụ tùy chọn. Đặt ở khoảng trống trên cao. |
| `trail` | Bám ngón tay hoặc đầu vật đang chuyển động. Để vệt sáng xuất hiện trong pha tăng tốc. |
| `tag` | `anchor` chỉ vào chi tiết, `to` là tâm thẻ kem. Dùng `text` ngắn, có thể thêm `label` phía trên. |
| `spectrum` | `anchor` là tâm cụm micro và 26 dải âm. `text` là cụm từ ngắn. Đọc phổ tần thực của bản nền. |
| `writing` | `anchor` là tâm bảng viết. Dòng `label` tùy chọn hiện trước, `text` hiện sau theo nét sáng. |
| `sticker` | Hình bay từ `anchor` lúc bắt đầu đến `to`. `file` là tệp SVG, PNG hoặc WebP cục bộ, tuyệt đối hoặc tương đối với kế hoạch. `size` là tỷ lệ cạnh ngắn của video, mặc định 0.25. Giữ tối thiểu 0,8 giây. |
| `orb` | Cầu sáng lơ lửng trên bàn tay. Có `to` thì rời tay ở 48% thời lượng và nổ sáng tại đích, bỏ `to` để giữ cầu trên tay. |
| `wardrobe` | Chỉ dùng khi trang phục xanh đậm phù hợp chuyển thành đỏ rượu. `anchor` là tâm sóng sáng. `rect` là vùng [trái, trên, phải, dưới] giới hạn trang phục. Đã tách người, không thêm `behind`. Bỏ nếu đổi nhầm vùng. |
| `route` | Từ `anchor` sát chân tới `to` trên mặt đất. `text` là đích, `label` là dòng phụ tùy chọn. Thêm `behind` khi có người đi ngang. |

Chỉ dùng hình trong `assets/landmarks` nếu đúng địa danh. `khue.svg` là Khuê Văn Các, `cot.svg` là Chùa Một Cột, `rua.svg` là Tháp Rùa. Với địa điểm hoặc sản phẩm khác, chuẩn bị minh họa riêng tại dự án.

## Tiếng động

`sounds` nhận các mốc `at` theo giây, `name` và `gain` tuyến tính 0–1, mặc định 0.15. Chọn `swish` khi vung tay, `ping` hoặc `tap` khi chạm, `impact` khi đổi màu, `scan` cho phổ âm, `write` cho nét chữ, `twinkle` cho hình bay, `route` cho đường đi và `outro` cho kết. Bắt đầu ở 0.10–0.18, nghe lại để giọng luôn rõ. Dùng `[]` khi chỉ giữ tiếng thoại.

