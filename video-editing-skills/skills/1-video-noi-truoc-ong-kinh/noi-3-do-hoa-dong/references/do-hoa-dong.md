# Mẫu Đồ Hoạ Động

Mẫu này dựa trên talking-head-editor của Griffin Wooldridge (MIT). Ở những ý quan trọng, người nói nhường chỗ cho một đoạn đồ hoạ chuyển động phủ kín khung, gọi là **run**. Mỗi run được viết bằng code: một vật thể xuất hiện rồi biến thành vật thể khác, đúng vào từ đang được nói. Ngoài các run, người nói hiện ở cỡ 110%, có lúc cận 130%, và phụ đề đổi màu theo từ.

Nền mặc định là navy với chữ vàng, theo màu thương hiệu Vietnam Express Tour. Font là Playfair Display cho tiêu đề và Montserrat cho chữ thường; cả hai đủ dấu tiếng Việt. Muốn đổi thương hiệu thì sửa `kit/cine.css` và bảng màu `C.col` trong `kit/cine.js` của job.

## Các bước

```bash
python3 scripts/do_hoa_dong.py init job-x                  # tạo job-x/do-hoa-dong/
# viết job-x/do-hoa-dong/plan.json và runs/r01.js, r02.js ...
python3 scripts/do_hoa_dong.py build job-x
python3 scripts/do_hoa_dong.py snap job-x r01 0.3,1.0,1.8  # ảnh soát từng run
python3 scripts/do_hoa_dong.py render job-x --draft        # 720p, nhoè chuyển động 2×
python3 scripts/do_hoa_dong.py render job-x                # 1080p, nhoè 4×, khi người dùng chốt
```

## `plan.json`

```json
{"faceY": 1056, "capY": 0.70, "punch": [[4.86, 6.80], [11.10, 12.36]],
 "runs": [{"id": "r01", "a": 1.75, "b": 3.85, "note": "thẻ đặt phòng bị cửa sổ OTA nuốt trên từ 'OTA', đường biên giới cắt ngang trên 'xuyên'"}]}
```

- `a` và `b` là giây trong `cut.mp4`. Run bắt đầu ở từ đầu tiên của ý, sớm khoảng 1 khung, và kết thúc ở chỗ ngắt cụm.
- Đồ hoạ nên chiếm khoảng 40–60% thời lượng. Giữ mặt người nói ở 3 giây đầu và ở những câu mang tính cá nhân.
- `punch` là các đoạn cận 130%.
- `capY` là vị trí phụ đề tính theo tỉ lệ chiều cao, mặc định 0,70, tức dưới cằm.
- Trong lúc có run, phụ đề bị ẩn.

## Viết run (`runs/rNN.js`)

Bắt đầu từ `runs/_template.js`. Có ba ví dụ dọc đầy đủ trong `assets/do-hoa-dong/examples/` (r01–r03, chủ đề OTA):

- thẻ đặt phòng bị nuốt vào cửa sổ OTA
- ngôi nhà xây trên đất OTA
- dòng tiền và dữ liệu bay đi; đây cũng là phần gọi lại hình ảnh từ r01.

**Quy tắc viết**
- `render(t)` là hàm thuần của t: không giữ trạng thái, không hẹn giờ.
- Khung là 1080×1920.
- Định giờ bằng `wt("từ")` (so khớp có dấu, không phân biệt hoa thường) hoặc `at(giây_cut)`.
- Hàm có sẵn:
  - chuyển động: `C.enter`, `C.exit`, `C.life` (lò xo, nhoè theo tốc độ), `C.sp`, `C.p`, `C.kf`
  - chữ: `C.words`, `C.chars`, `C.type`
  - thành phần: `C.win`, `C.card`, `C.chip`, `C.icon`
  - vị trí: `C.abs(parent, x, y, w, h, cls)`
- Không căn giữa bằng `translate(-50%)` cho phần tử đang được JS di chuyển. Không dùng `backdrop-filter`.

**Chuẩn chuyển động** (theo motion.md của Griffin)
1. Một vật biến thành vật tiếp theo; không cắt cảnh giữa hai ý.
2. Cho thấy cơ chế theo đúng nghĩa đen, có nguyên nhân và kết quả.
3. Mỗi danh từ, con số hay động từ quan trọng có một sự kiện trên hình, rơi đúng từ hoặc sớm tối đa 0,15 giây.
4. Vào bằng lò xo, ra bằng tăng tốc kèm nhoè; không mờ dần chậm, không trôi lơ lửng.
5. Ít chữ, chữ to. Một màu nhấn duy nhất.
6. Một hình ảnh lặp lại xuyên suốt video, và cuối video gọi lại vật xuất hiện ở đầu.

Trước khi render, xem ảnh `snap` như một người làm đồ hoạ chuyển động:
- Có gì tràn khung không?
- Có nửa khung nào trống quá 1,5 giây không?
- Dấu tiếng Việt có đủ không?
- Mỗi trạng thái có đứng yên ít nhất khoảng 1 giây để đọc kịp không?
