# Mẫu Phụ Đề Karaoke

Mẫu dựa trên remotion-template của Video Alchemy (Bootoshi, MIT).

- **Phụ đề:** chữ trắng đậm có bóng, hiện thành từng trang khoảng 1,4 giây (4–6 âm tiết). Từ đang nói đổi màu cam, hoặc màu `highlight` nếu đặt.
- **Cảnh chèn:** phủ kín khung trong lúc tiếng nói vẫn chạy bên dưới.

Đây là mẫu nhẹ và nhanh nhất. Hợp với video dài, phỏng vấn hoặc podcast cắt ngắn, khi chỉ cần phụ đề rõ và vài cảnh minh hoạ.

Chạy `cat_cut.py` trước. Mốc thời gian là giây của `media/cut.mp4`.

## `phu-de-karaoke.json` (tuỳ chọn)

```json
{"broll": [{"src": "assets/khach-san.mp4", "t": 2.3, "dur": 1.8, "start": 0},
           {"src": "assets/bai-bien.mp4", "t": 8.0, "dur": 1.7}],
 "highlight": "#FF9F1C", "pageMs": 1400, "fontSize": 76, "bottom": 420,
 "music": "assets/music.mp3", "musicVolume": 0.08}
```

Không có file này thì video chỉ có phụ đề.

**Phụ đề**
- Từ ghép tiếng Việt như "rủi ro" hay "dòng tiền" tự gộp thành một đơn vị để đổi màu cả cụm. Danh sách từ ghép nằm trong `scripts/vn_words.py`.
- Muốn tự chia cụm thì thêm `chunks`.
- `bottom` là khoảng cách từ đáy khung tới phụ đề, mặc định 420px, để tránh nút bấm của TikTok và Reels.

**Cảnh chèn**
- Đặt cảnh chèn đúng câu nói nhắc tới thứ có thể cho xem. Mỗi cảnh dài 1,5–3 giây.
- Video chèn phải sạch chữ, không lẫn logo hay hotline của bên khác.

## Chạy

```bash
python3 scripts/phu_de_karaoke.py job-x --draft   # 720p
python3 scripts/phu_de_karaoke.py job-x           # 1080p khi người dùng chốt
```
