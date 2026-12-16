# Tự tìm source trên TikTok

Đọc file này khi người dùng yêu cầu tự tìm footage (ví dụ "lên TikTok tìm cảnh hang động, núi, biển, không dính chữ"). Yêu cầu đó đã bao gồm việc tải clip về máy để dựng; không cần hỏi lại từng file. Khi người dùng chỉ gửi source sẵn, bỏ qua file này.

Phần tốn công nhất của một job là tìm và sàng lọc clip, nên làm theo thứ tự rẻ trước, đắt sau: dùng lại cái đã có → lọc bằng máy → chỉ xem bằng mắt những clip còn lại.

## 1. Dùng lại trước khi tìm mới

Trước khi lên TikTok, kiểm tra thư mục các job cũ trong workspace (`job-*/source/`, `inspection/screen/report.json`) và kho source của người dùng nếu họ đã chỉ định. Clip đã qua sàng lọc chữ và đã biết địa danh thì dùng lại được ngay. Khi người dùng gửi lại đúng mẫu cũ và chỉ đổi chữ, không tìm lại source: tạo overlay và kế hoạch phiên bản mới từ kế hoạch cũ.

## 2. Lấy link ứng viên bằng hashtag (cách mặc định)

Người dùng muốn tìm bằng hashtag cho nhanh. Mỗi cảnh cần một nhãn ngắn (`plane`, `car7`, `van16`, `bus29`, `city`, `night`…) và 1–3 hashtag cho nhãn đó.

- Mở `https://www.tiktok.com/tag/<hashtag>` trong trình duyệt (built-in browser chạy được, không cần đăng nhập) rồi chạy đoạn JS dưới đây. Mỗi trang cho khoảng 30 link, in sẵn dạng `<nhãn> <link>` để dán thẳng vào `candidates.txt`. Ghép nhiều cặp navigate + JS trong một `browser_batch`.
- `yt-dlp` không đọc được trang hashtag (lỗi "No working app info"), nhưng đọc được lượt xem/thích của từng video, nên bước xếp hạng để script làm.
- Trang hashtag không hiện lượt xem; đừng chọn tay theo mô tả. `/search/video?q=` vẫn dùng được khi hashtag quá hẹp (nếu báo "Đã xảy ra lỗi", bấm "Thử lại").
- Hashtag địa danh cho kết quả tốt (`tansonnhatairport`, `sanbaytansonnhat`, `sondoong`, `kyco`, `mucangchai`, `trangan`…). Hashtag chung như `flycamvietnam`, `dronevietnam` chủ yếu là quảng cáo bán drone.

```js
const TAG = 'plane';  // nhãn cảnh, thành tiền tố tên file
const sl = ms => new Promise(r => setTimeout(r, ms)); await sl(3500);
for (let i = 1; i <= 3; i++) { window.scrollTo(0, i * 4000); await sl(2000); }
[...new Set([...document.querySelectorAll('a[href*="/video/"]')].map(a => a.href.split('?')[0].replace('https://www.tiktok.com/', '')))]
  .slice(0, 40).map(h => TAG + ' ' + h).join('\n')
```

## 3. Xếp hạng theo lượt xem, tải, rồi sàng lọc chữ

```sh
python3 SKILL_DIR/scripts/tiktok_pick.py source/candidates.txt --out source/cand --top 4 --min-views 20000
python3 SKILL_DIR/scripts/screen_text.py source/cand/*.mp4 --out inspection/screen
```

`tiktok_pick.py` lấy lượt xem/thích/độ dài/kích thước của mọi link (song song), bỏ clip ngang (trừ `--allow-landscape`), dưới 1280p, dài quá `--max-duration`, xếp theo lượt xem trong từng nhãn rồi tải top N mỗi nhãn kèm `.info.json` thành `source/cand/<nhãn>--<id>.mp4`. File đã có thì bỏ qua, nên chạy lại với `--top` lớn hơn để lấy thêm khi clip đầu bị loại vì chữ. Bảng `ranking.tsv` ghi lượt xem và lý do loại để báo người dùng. Khoảng 55–60% clip tải về sạch chữ, nên tải dư gấp ba đến bốn lần số cảnh cần.

`screen_text.py` (macOS, cần `swiftc`) lấy 2 frame/giây, OCR, in ra clip nào có chữ, khoảng nào sạch, độ phân giải và bitrate; mỗi clip có một dải 8 ảnh `<tên>.strip.jpg`. Chỉ ghép và xem dải ảnh của những clip gần như không có chữ. Kết quả lưu ở `report.json`, chạy lại không quét lại clip cũ.

Khi chọn đoạn:
- Clip dựng sẵn nhiều shot ngắn: dò ranh giới shot (`select='gt(scene,0.15)',showinfo`) để đoạn lấy nằm trọn trong một shot.
- Cảnh dài (trên 1,5 giây) cần nguồn 1080p, bitrate khá. Nguồn 720p hoặc bitrate thấp chỉ nên dùng cho cảnh chớp dưới 0,5 giây.
- Tránh ba cảnh cùng một địa danh nếu video sẽ có nhãn địa danh hoặc câu hỏi kiểu "Which place…": nhãn lặp lại làm yếu nội dung.

## 4. Xác nhận địa danh

Không gán địa danh từ hình. Lấy caption gốc của từng clip:

```sh
yt-dlp -q --no-warnings --skip-download --print "%(uploader)s | %(description).160s" <url>
```

Tài khoản repost hay gắn nhãn sai (cảnh Thái Lan ghi "Ha Long Bay"). Nếu caption và hình không khớp nhau, hoặc tài khoản chỉ đăng lại clip của người khác, bỏ clip đó.

## 5. Kiểm tra chữ trên đúng đoạn sẽ dùng

Sau khi có `edit-plan.json` (chưa cần overlay):

```sh
python3 SKILL_DIR/scripts/check_plan_text.py edit-plan.json --out inspection/textcheck
```

Script xuất đúng các frame đầu ra của từng clip, OCR toàn bộ và ghép ảnh đầu/giữa/cuối ở độ phân giải gốc. Đọc kết quả OCR và mở ảnh ghép; chỉ ghi `text_clean: true` sau cả hai. Với MP4 cuối, xuất mọi frame rồi chạy `inspection/textcheck/ocr_frames <thư mục frame>`: chữ đọc được chỉ được là overlay của job.

## 6. Ghi nguồn

Ghi `source_url` cho từng clip trong kế hoạch và bảng cảnh. Footage thuộc về creator; nhắc người dùng ghi nguồn hoặc xin phép nếu đăng thương mại.
