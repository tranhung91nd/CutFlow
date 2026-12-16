# Thực thi và kế hoạch dựng

Helper dùng Python standard library, FFmpeg, FFprobe trong PATH. Truyền subprocess dưới dạng mảng argument; không chạy lệnh lấy từ caption/metadata/tên file.

## Chuyển từ content inbound sang kế hoạch dựng

Với chế độ đề xuất, thực hiện [inbound-content.md](inbound-content.md) trước. `content-proposals.md` giữ phương án/nguồn/ngày tra cứu; `selected-content.md` giữ lựa chọn thực tế, text tiếng Anh/bản dịch, timeline dự kiến và caption ba kênh. Khi chỉ đang đợi người dùng chọn hoặc gửi source, không tạo `edit-plan.json` có đường dẫn/timestamp giả.

Khi đã có source, xem toàn bộ footage và ánh xạ từng cảnh dự kiến vào file cùng source in/out thực tế. Giữ schema JSON bên dưới: `content` lưu toàn bộ chữ tiếng Anh sẽ hiện trên video, phân tách bằng newline khi có nhiều đoạn; `clips` chứa timestamp đã kiểm tra; `overlays` trỏ PNG tạo từ từng đoạn chữ và thời điểm hiển thị. Bản dịch, caption, hashtag, CTA theo dõi thuộc `selected-content.md`, không đưa lên video trừ khi người dùng yêu cầu. `music.file` vẫn trỏ reference audio đã chốt, không trỏ source mới chỉ vì source có nhạc.

Content đã có sẵn không cần hai file đề xuất/lựa chọn. Khi người dùng sửa content, cập nhật kế hoạch/overlay tương ứng; khi đổi ý tưởng, giữ bản cũ và không tiếp tục dùng source của địa điểm cũ cho câu chuyện mới.

## Xem footage

```sh
python3 SKILL_DIR/scripts/inspect_video.py /path/source.mp4 --out /path/job/inspection/source-01 --interval 1
```

Output phải là thư mục mới. `metadata.json` giữ thông số; `inspection.json` ghi duration, timestamp của frame thực tế và mốc thay đổi hình ảnh gợi ý. `sheet-001.jpg`… là bảng ảnh từ trái sang phải, trên xuống dưới, 20 ảnh/trang. Đối chiếu từng ô với timestamp trong JSON. Scene score 0.3 chỉ gợi ý, không nhận diện chủ thể, nhịp nhạc hay cảnh đẹp. Zoom/flash/pan có thể kích hoạt; cảnh gần giống có thể bị bỏ sót. Xem thêm frame và chuyển động quanh mốc cắt.

Video dài: dùng interval lớn hơn ở lượt đầu nhưng xem mọi trang, rồi lấy mẫu dày ở vùng tiềm năng. Không lấy mẫu thưa rồi tuyên bố đã xem mọi chi tiết.

## Chọn cảnh sạch chữ từ source

Trước khi chốt `clips`, kiểm tra **đúng khoảng source in/out của từng clip** ở độ phân giải gốc, trước khi đặt overlay mới. `python3 SKILL_DIR/scripts/check_plan_text.py edit-plan.json --out inspection/textcheck` xuất đúng các frame đầu ra của từng clip, OCR toàn bộ và ghép ảnh đầu/giữa/cuối để xem. Phát toàn bộ khoảng đã chọn để phát hiện chữ chớp lên; xem thêm frame đầu, giữa, cuối và các frame sát điểm cắt. Lấy mẫu dày khoảng 0,2 giây cho đoạn thường, dày hơn cho cảnh dưới 1 giây hoặc vùng nghi có chữ. Zoom cả vùng trên/dưới/góc khung hình vì watermark và caption rất nhỏ có thể biến mất trên contact sheet. Sau crop vẫn phải soát lại toàn bộ khung đầu ra.

Đánh dấu `text_clean: true` cho clip chỉ sau khi thấy không có **bất kỳ chữ đọc được nào của source** trong toàn bộ khoảng dùng, gồm phụ đề, tiêu đề, sticker, logo chữ, watermark chữ và biển hiệu. Ghi `text_review` ngắn với mốc đã xem. OCR có thể hỗ trợ tìm chữ nhưng âm tính không chứng minh cảnh sạch; không tự làm mờ, che, xóa hoặc crop watermark của người khác. Nếu không có cảnh sạch phù hợp, ghi nguồn/timestamp bị loại và yêu cầu đúng phần source cần bổ sung. Không chèn cảnh bị nghi còn chữ cho đủ nhịp.

## Đếm cảnh và lên nhịp từ mẫu

Sau khi xem toàn bộ mẫu, đếm các đoạn hình liên tục và đối chiếu `candidate_cuts` với frame ngay trước/sau mỗi mốc. Mốc do helper báo chỉ là gợi ý; flash, pan, zoom không nhất thiết là cảnh mới. Số cảnh = số đoạn hình đã phân định, số lần cắt là số ranh giới giữa chúng. Ghi rõ khi một đoạn chỉ là hiệu ứng hoặc khi không xác định được ranh giới.

Nghe track reference và đánh dấu nhịp/điểm nhấn có thể dùng để cắt; có thể xem waveform hoặc onset như công cụ hỗ trợ, nhưng không coi mọi đỉnh âm lượng là beat. Đối chiếu âm thanh với điểm cắt thực tế của mẫu: mốc trùng nhạc, mốc lệch có chủ ý, đoạn giữ lâu ở opening và điểm kết. Nếu không thể nghe trực tiếp, nói rõ giới hạn và không khẳng định video đã được cắt đúng beat. Không thay tốc độ, lặp hoặc dịch nhạc chỉ để khớp số cảnh.

Lấy mốc cắt gợi ý bằng `python3 SKILL_DIR/scripts/reference_timing.py candidates /path/reference.mp4 --out /path/job/reference-cut-candidates.json`. Xem frame ngay trước/sau từng mốc để loại flash/chuyển động giả và tìm mốc bị bỏ sót; kiểm tra audio quanh các mốc. Lưu các mốc đã xác nhận dưới dạng số frame của FPS đầu ra vào `reference-timing.json`, ví dụ `{"fps":30,"end_frame":579,"reference_cut_frames":[103,143,183],"audio_review":"listened"}`. `audio_review` có thể là `onset-reviewed` hoặc `unverified` nếu không nghe được; ghi đúng mức đã kiểm tra. Không copy nguyên candidate list mà chưa xem.

Khi dựng theo nhịp mẫu, gán mỗi clip vào **khoảng giữa hai mốc cắt đã xác nhận**, giữ opening dài và các cặp nhịp ngắn đúng vị trí. Không lấy tổng thời lượng trừ opening rồi chia đều cho số địa điểm. Nếu cần đổi số cảnh do content/source, giữ `reference_cut_frames`, ghi `target_cut_frames` và `adaptation_reason` cụ thể trong file timing; kiểm tra điểm mới với audio trước khi render. Không ghi lý do chung chung để hợp thức hóa mốc cắt chưa xem.

Trước khi người dùng gửi source, trình bày **số cảnh dự kiến** (ví dụ “khoảng 8–10 cảnh”), **số lần chuyển cảnh**, và bảng ngắn `cảnh | thời điểm trên timeline | độ dài | vai trò hình ảnh | điểm nhạc/độ tin cậy`. Một đoạn source dài vẫn có thể cung cấp nhiều cảnh; số cảnh không đồng nghĩa số file người dùng cần gửi. Khi đã có source, sửa bảng theo footage thật và kiểm tra lại mốc cắt với nhạc. Nếu chỉ có phân tích hình, mốc cắt là ước tính theo hình và ghi nhịp nhạc chưa xác minh; không trình bày mốc tính toán như beat đã nghe.

## Render cắt thẳng và PNG

Ví dụ schema; đường dẫn minh họa, đường dẫn tương đối được giải quyết theo thư mục kế hoạch:

```json
{
  "width": 1080,
  "height": 1920,
  "fps": 30,
  "music": {"file": "/path/reference.mp4", "start": 0},
  "reference_timing": "/path/job/reference-timing.json",
  "require_text_clean_sources": true,
  "content": "Exact user content 🥹",
  "clips": [
    {"file": "/path/source.mp4", "in": 2.0, "duration": 3.0, "speed": 1.0, "crop_x": 0.5, "crop_y": 0.5, "reason": "Opening reveal", "text_clean": true, "text_review": "Watched 2–5s at native resolution; checked crop and edges"},
    {"file": "/path/source.mp4", "in": 12.0, "duration": 4.0, "reason": "Wide establishing view", "text_clean": true, "text_review": "Watched 12–16s at native resolution; checked crop and edges"}
  ],
  "overlays": [{"file": "/path/hook.png", "start": 0, "end": 7}]
}
```

- `duration`: độ dài timeline; source dùng từ `in` đến `in + duration * speed`. `speed` chỉ đổi video, không đổi nhạc; mặc định 1.
- Duration mỗi cảnh phải khớp số nguyên frame theo FPS. Tổng thời lượng nằm trong đoạn audio có sẵn; không lặp nhạc.
- `crop_x/y`: vị trí crop 0–1 trong phần thừa sau scale cover, mặc định giữa. Phải xem chủ thể để quyết định.
- `require_text_clean_sources: true` là bắt buộc cho job mới trong skill. Renderer chặn clip chưa có `text_clean: true` và `text_review`. Đây là xác nhận kiểm tra bằng mắt, không phải bộ phát hiện chữ tự động; phải xem footage thật trước khi ghi.
- Overlay là PNG RGBA đúng width/height. AI tự tạo chữ cục bộ bằng `scripts/text_overlay.swift` theo [typography.md](typography.md), xem lại font/emoji và vị trí vùng trên. Chữ đổi theo cảnh (ví dụ địa danh) là mỗi cảnh một PNG, `start`/`end` lấy lệch nửa frame so với mốc cắt (`(frame − 0,5) / fps`) để không lệch do làm tròn. Không tự sửa câu hoặc bỏ emoji. PNG không phải animation chữ. Trường `content` lưu brief, không tự biến thành chữ trong renderer.
- Nhạc lấy từ audio stream đầu tiên của reference, cắt đúng đoạn, không volume/fade/tempo. Helper encode AAC nên dữ liệu nén có thể khác; không trộn audio source.

```sh
python3 SKILL_DIR/scripts/render_timeline.py /path/job/edit-plan.json --out /path/job/final-v1.mp4
```

Helper từ chối output đã tồn tại, source quá ngắn, thiếu audio, nhạc không đủ dài, crop sai, duration không khớp frame hoặc PNG sai kích thước. File tạm nằm trong thư mục riêng, không sửa source. Renderer không làm beat detection, subject tracking, stabilization, map animation hoặc semantic shot selection; AI thực hiện riêng nếu cần và kiểm chứng.

Khi `reference_timing` có trong plan, renderer kiểm tra số lần cắt, vị trí từng ranh giới và frame kết thúc trước khi render; lệch quá một frame sẽ dừng. Đây là điều kiện bắt buộc của skill cho job giữ nhạc/nhịp mẫu. Có thể chạy riêng `python3 SKILL_DIR/scripts/reference_timing.py check /path/job/reference-timing.json /path/job/edit-plan.json` để xem kết quả trước khi render. Kế hoạch cũ không có trường này vẫn đọc được để sửa/bảo trì, nhưng không dùng làm bản dựng mới theo nhịp mẫu.

## Lưu job

Giữ nguồn đã tải, link và vai trò, inspection, overlay, kế hoạch và MP4. Bảng cảnh gồm file, source in/out, timeline in/out và lý do chọn. Ghi hiệu ứng đã làm và phần chưa giống mẫu; không đặt phần trăm giống khi không có phép đo.
