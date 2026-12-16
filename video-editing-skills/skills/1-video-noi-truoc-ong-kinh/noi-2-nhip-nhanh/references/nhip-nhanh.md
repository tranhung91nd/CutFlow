# Mẫu Nhịp Nhanh

Kiểu reel của Herk Edit Kit (Nate Herk, MIT). Video đổi cảnh dứt khoát khoảng 1–2 giây một lần:

- màn chia đôi: cảnh chèn ở trên, người nói ở dưới
- cận mặt
- thẻ kính mờ trượt vào từ trái

Phụ đề 1–3 từ nằm trong hộp tối viền sáng, có nhạc nền thấp và tiếng động nhẹ. Hợp với video bán dịch vụ hoặc chia sẻ kiến thức cần giữ người xem tới cuối.

Chạy `cat_cut.py` trước. Mọi mốc thời gian trong kế hoạch là giây của `media/cut.mp4`, đọc trong `analysis/transcript_cut.txt` và `words_cut.json`.

## `nhip-nhanh.json`

```json
{
  "faceY": 1056,
  "music": "assets/music.mp3", "musicDb": 11,
  "accent": ["rủi ro", "người khác", "dòng tiền"],
  "shots": [
    {"t": 0,     "layout": "split", "broll": "assets/khach-san.mp4", "brollStart": 0},
    {"t": 1.75,  "layout": "card",  "card": {"tag": "Rủi ro", "title": "Nền tảng OTA<br>xuyên biên giới"}},
    {"t": 3.85,  "layout": "punch"},
    {"t": 5.65,  "layout": "full"},
    {"t": 13.55, "layout": "card",  "card": {"tag": "Quyền kiểm soát", "title": "Bạn đang đánh mất",
                                              "items": [{"label": "Dòng tiền", "at": 13.58}, {"label": "Dữ liệu khách hàng", "at": 14.46}]}}
  ]
}
```

### Các trường

- `faceY`: tâm khuôn mặt tính bằng px trong khung 1080×1920 của `cut.mp4`. Mở một khung hình để đo, vì giá trị này quyết định chỗ cắt nửa dưới của màn chia đôi và tâm phóng khi cận mặt.
- `shots`: mỗi cảnh chạy tới khi cảnh sau bắt đầu, mọi lần chuyển đều là cắt thẳng.
  - `split`: `broll` là video chèn (trong `media/`) đặt ở phần trên, cao 880px, tự phóng chậm.
  - `full`: người nói đầy khung.
  - `punch`: cận mặt 134–140%.
  - `card`: người nói phóng nhẹ, thẻ kính ở trên. Thẻ có `tag` (nhãn nhỏ), `title` (cho phép `<br>`) và `items` (mục hiện ra đúng mốc `at`).
- `accent`: vài cụm (khoảng 5–20%) đổi sang chữ nghiêng Playfair cho nhấn nhá. Không để hai cụm nghiêng liền nhau.
- `chunks` (tuỳ chọn): tự chia cụm phụ đề thay cho cách chia tự động; xem `scripts/vn_words.py`.
- `music`: âm lượng nhạc đặt thấp hơn giọng `musicDb` dB (từ 9 đến 14).

## Quy tắc của mẫu

Các quy tắc này rút từ EDITING-PLAYBOOK của Herk.

**Nhịp cảnh**
- Mỗi cảnh dài khoảng 1,1–1,4 giây, không cảnh nào quá 2,8 giây.
- Lần cắt đầu tiên rơi vào giây 0,6–1,0, đúng từ có sức nặng đầu tiên.
- Khung đầu tiên nên là màn chia đôi, phía trên đặt sản phẩm hoặc chủ đề.
- Người nói không vắng mặt quá khoảng 3,5 giây.
- Mỗi mục trong một danh sách được nói ra có cảnh riêng.

**Cảnh chèn**
- Video luôn tốt hơn ảnh tĩnh. Thứ tự ưu tiên: cảnh thật của thứ đang nhắc tới, rồi quay màn hình, rồi giao diện dựng lại.
- Không bịa số liệu.

**Phụ đề**
- Không bao giờ đè lên miệng hay cằm, nhất là trong giây đầu tiên.
- Ở màn chia đôi, phụ đề nằm trên đường nối. Ở cảnh cận, phụ đề nằm trên áo.

**Âm thanh**
- Tiếng động chỉ theo hành động nhìn thấy được: whoosh khi chuyển sang màn chia đôi, tiếng gõ khi thẻ đáp xuống, tiếng click khi mục hiện ra.
- Bản xuất được chuẩn về -14 LUFS.

## Chạy

```bash
python3 scripts/nhip_nhanh.py job-x --draft    # bản nháp 720p: out/nhip-nhanh-nhap.mp4
python3 scripts/nhip_nhanh.py job-x            # bản 1080p khi người dùng chốt
```

Dự án HyperFrames sửa được nằm ở `job-x/build-nhip-nhanh/index.html`. Xem bảng ảnh trong `out/qc-*`, rồi mở cỡ thật vài khung có thẻ và có phụ đề để soát dấu tiếng Việt.
