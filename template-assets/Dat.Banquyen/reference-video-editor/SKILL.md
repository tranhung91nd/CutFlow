---
name: reference-video-editor
description: "Dựng video ngắn (Reels/TikTok) theo video mẫu: phân tích mẫu để báo số cảnh và mốc cắt theo nhạc, đề xuất 5 ý tưởng inbound Việt Nam hoặc dựng trực tiếp với content có sẵn, tự lựa cảnh từ source và xuất MP4 giữ nhạc mẫu. Khi được yêu cầu, tự tìm footage sạch chữ trên TikTok, chèn chữ/địa danh. Dùng skill này bất cứ khi nào người dùng gửi link video mẫu và muốn dựng video tương tự, nhắc đến cắt cảnh theo nhịp, đổi chữ/content của bản dựng cũ, hoặc tìm source cho video du lịch."
---

# Dựng video theo mẫu

## Chọn chế độ theo yêu cầu

- **Có content sẵn, yêu cầu dựng:** giữ nguyên content và đi vào quy trình dựng bên dưới. Không bắt nghiên cứu địa điểm hoặc chọn lại ý tưởng.
- **Yêu cầu đề xuất ý tưởng, hoặc có mẫu nhưng chưa có content:** đọc [references/inbound-content.md](references/inbound-content.md). Phân tích mẫu, tra cứu hiện tại, đưa 5 phương án xếp hạng và đợi người dùng chọn. Chưa cần source ở bước này; không hỏi họ tự viết content.
- **Đã chọn phương án:** hoàn thiện text/caption/kế hoạch cảnh, nhận source rồi tự chọn đoạn và dựng. Lựa chọn đã rõ trong hội thoại vẫn có hiệu lực; không hỏi lại. Không tự coi ví dụ hoặc phương án xếp đầu là lựa chọn của người dùng.
- Nếu người dùng vừa có content vừa muốn ý tưởng thay thế, đề xuất riêng, không ghi đè content cũ trước khi họ chọn. Một yêu cầu chỉnh sửa câu chữ không tự động mở lại bước chọn địa điểm.

Mặc định inbound: khách quốc tế lần đầu đến Việt Nam, địa điểm nổi tiếng trên toàn Việt Nam, tiếng Anh, mục tiêu lượt xem/theo dõi trên TikTok, Facebook Reels và Instagram Reels; nội dung dùng lâu dài có ghi chú mùa. Chưa gắn thương hiệu hoặc bán tour. Dùng cấu hình này cho các job sau, không hỏi lại bộ câu hỏi đã chốt trừ khi người dùng đổi mục tiêu.

## Hợp đồng đầu vào và đầu ra

Luồng dựng nhận **reference + content + source**. Luồng inbound bắt đầu từ **reference**, tạo content sau khi người dùng chọn ý tưởng rồi nhận source. Source có thể là một video đã dựng, một video dài hoặc nhiều file/link. Không biến yêu cầu thành danh sách cảnh bắt người dùng chuẩn bị khi source đã có. Giao tiếp bằng tiếng Việt; content inbound mới viết bằng tiếng Anh kèm bản dịch để kiểm tra. Với content đã cung cấp, giữ nguyên ngôn ngữ và câu chữ, kể cả emoji, trừ khi được yêu cầu sửa.

- `reference`: mẫu nhịp dựng, chữ, chuyển cảnh và nhạc. Nếu có A/B, phân biệt A là cảm hứng và B là mẫu thành phẩm theo chỉ dẫn của người dùng. Nếu khác nhau ở điểm quyết định chưa có chỉ dẫn, hỏi đúng điểm đó.
- `content`: chữ hiển thị. Không tự thêm CTA trên video, logo, intro/outro thương hiệu hoặc voice-over. Luồng inbound được phép viết CTA lưu/chia sẻ/theo dõi trong caption theo mục tiêu đã chốt; không thêm đoạn kết hoặc thay nhạc vì CTA.
- `source`: footage để AI tự lấy cảnh. Link chỉ được gửi làm nguồn thông tin không tự động thành footage; dùng ngữ cảnh và đính chính mới nhất để xác định vai trò.
- Opening “tự chọn”: ưu tiên cảnh phù hợp trong source. Không mặc định cần Trái Đất/zoom bản đồ. Nếu chọn hiệu ứng đó, phải có tài nguyên và khả năng dựng thực tế.
- Mặc định giữ nguyên đoạn nhạc mẫu, tốc độ và thời điểm bắt đầu. Không tự thay nhạc, remix, kéo tốc độ, lặp hoặc fade nhạc. Tắt audio source để tránh trộn hai bài.
- Đầu ra theo giai đoạn: `content-proposals.md` khi đề xuất; `selected-content.md` sau khi chọn; khi dựng có MP4, `edit-plan.json`, bảng cảnh/timestamp và ghi chú QA. Chỉ xuất project CapCut nếu được yêu cầu và đã kiểm chứng khả năng mở; JSON không phải project CapCut.

## Quy trình

### 1. Nhận file

Lưu mỗi job trong thư mục riêng, giữ nguyên file gốc. Dùng connector/API/CLI có sẵn để lấy media; nếu dùng trình duyệt, đọc skill trình duyệt tương ứng và tuân thủ cách tải được hỗ trợ. CLI công khai như yt-dlp có thể dùng cho nguồn truy cập hợp lệ; không trích cookie/profile hay thông tin đăng nhập. Không suy đoán nội dung từ thumbnail/caption. Khi không tải được, báo rõ và xin file gốc/đường dẫn file; không lặp cùng lỗi vô hạn hoặc giả vờ đã xem.

Khi người dùng yêu cầu tự tìm source (ví dụ "lên TikTok tìm cảnh…"), đọc [references/source-hunting.md](references/source-hunting.md): cách lấy link, sàng lọc chữ bằng máy trước khi xem bằng mắt, xác nhận địa danh, và dùng lại source của job cũ trước khi tìm mới.

Kiểm tra FFmpeg, FFprobe, Python 3. Chỉ tải link mới cần công cụ tải. Dựng trên Mac với công cụ hiện có, chưa thêm cloud render/dịch vụ trả phí. Không tải footage riêng tư lên dịch vụ ngoài nếu chưa được phép. Dựng video không bao gồm đăng bài hoặc gửi cho người khác.

### 2. Phân tích mẫu và toàn bộ source

Đọc [references/workflow.md](references/workflow.md) khi bắt đầu job. Dùng `scripts/inspect_video.py` lấy metadata, mốc chuyển cảnh gợi ý và bảng ảnh theo timestamp. **Phải xem ảnh đã tạo**; helper không nhận diện ngữ nghĩa hoặc tự chấm cảnh đẹp. Duyệt mọi trang của toàn bộ source; xem dày hơn/chuyển động quanh đoạn định dùng và điểm cắt, không kết luận chỉ từ vài ảnh đại diện.

Với mẫu, ghi thời lượng, tỉ lệ, opening/reveal/body/end, nhịp và điểm cắt, chữ, hiệu ứng và audio. **Ngay sau khi xem mẫu, nói rõ video sẽ dựng khoảng bao nhiêu cảnh và bao nhiêu lần cắt, cùng thời lượng/mốc dự kiến của từng cảnh để chạy theo nhịp nhạc.** Đếm cảnh quay liên tục, không đếm mọi khung hình hoặc thay đổi camera là một cảnh mới. Xem hình và nghe track nhạc khi có khả năng; đối chiếu điểm cắt mẫu với nhịp/điểm nhấn thực nghe, không suy beat chỉ từ bảng ảnh hoặc thuật toán gợi ý cắt. Nếu chưa nghe được, ghi số cảnh dựa trên hình là **ước tính**, nhịp nhạc **chưa xác minh**, và chỉ chốt mốc cắt sau khi kiểm tra audio cùng các điểm cắt đã nhìn thấy trong mẫu. Phân biệt điều đã quan sát với đề xuất. Không mặc định 5 cảnh, 14 giây hay timeline minh họa cũ là cấu trúc đo được. Đọc [references/workflow.md](references/workflow.md) để lập bảng cảnh/nhạc.

Với source, đánh dấu khoảng khả dụng theo chủ thể, góc quay, chuyển động, độ nét, ánh sáng, rung, chữ có sẵn và mức trùng lặp. Không tự gán địa danh chỉ từ kiến trúc. **Chỉ chọn đoạn nguồn không có chữ nhìn thấy được**: loại cảnh có caption, phụ đề, sticker, logo chữ, watermark chữ, chữ nhỏ hoặc chữ trên biển hiệu, kể cả khi chữ chỉ xuất hiện thoáng qua trong khoảng sẽ dùng. Xem đoạn ở độ phân giải gốc và khi phát chuyển động; ảnh contact sheet nhỏ hoặc OCR âm tính không đủ để kết luận sạch chữ. Không xóa/che/crop watermark bên thứ ba để hợp thức hóa cảnh. Nếu nguồn không có đoạn sạch đủ độ dài, báo đúng địa điểm và khoảng cần nguồn thay thế, không dựng cảnh dính chữ. Đọc [references/workflow.md](references/workflow.md) để ghi kiểm tra từng clip. `scripts/screen_text.py` loại nhanh clip dính chữ và `scripts/check_plan_text.py` OCR đúng các frame sẽ dùng; cả hai chỉ hỗ trợ, vẫn phải xem ảnh ở độ phân giải gốc.

### 3. Chọn cảnh và dựng

Tự chọn số cảnh và timestamp theo mẫu, nhịp nhạc, content và footage thực có. **Khi người dùng muốn giữ nhạc/nhịp mẫu, lấy các mốc cắt đã xác nhận của mẫu làm timeline gốc; không chia đều thời lượng theo số địa điểm hoặc số file.** Lưu `reference-timing.json` và đưa vào `edit-plan.json` theo [workflow.md](references/workflow.md); renderer sẽ chặn các điểm cắt lệch quá một frame. Nếu số nội dung và số khoảng nhịp khác nhau, dùng cảnh phụ/hai góc của một địa điểm ở vị trí có căn cứ hoặc ghi rõ mốc điều chỉnh; không tự trải đều toàn bộ timeline. Mỗi cảnh có file, source in/out, timeline in/out, crop và lý do chọn. Một file có thể dùng cho nhiều cảnh. Tránh lặp góc, cắt giữa chuyển động quan trọng hoặc mất chủ thể. Nếu source không đáp ứng đủ số cảnh ước tính, nêu số cảnh thực tế và lý do điều chỉnh; không kéo giãn hoặc lặp cảnh chỉ để đủ con số ban đầu.

Lưu kế hoạch có thể sửa. Với luồng inbound, lựa chọn ý tưởng phải đã rõ và content đã được hoàn thiện; sau đó không tạo thêm cổng duyệt content bắt buộc. Thông báo ngắn cấu trúc dự kiến rồi tiếp tục dựng khi đầu vào đủ. Nếu source sai địa điểm/không rõ nhận diện hoặc thiếu cảnh quan trọng, báo đúng phần cần bổ sung/làm rõ trước khi dựng; không tự đổi câu chuyện. Không bịa footage hay tự đi tìm source thay thế khi chưa được yêu cầu.

Giữ audio của reference đã xác định. Nếu nhạc lẫn thoại/hiệu ứng trong cùng track, nói rõ: giữ cả track mới giữ nguyên âm thanh; tách nhạc là xử lý khác, không hứa tách sạch. Nếu không có audio truy cập được, xin file mẫu có tiếng/nhạc gốc; không thay bài hoặc xuất bản câm như thành phẩm.

Với cắt thẳng và chữ tĩnh, dùng `scripts/render_timeline.py` theo schema trong workflow. Tạo overlay PNG trong suốt đúng kích thước bằng `scripts/text_overlay.swift` để giữ font/emoji. Helper chỉ render kế hoạch; **AI phải chọn cảnh và tạo typography trước**. Với animation/chuyển cảnh phức tạp/chữ động, dựng hiệu ứng bổ sung bằng công cụ hiện có rồi đưa clip đã xử lý vào timeline hoặc viết render riêng. Không gọi bản cắt thẳng là đã tái hiện hiệu ứng chưa làm.

Typography mặc định cho video inbound: đọc [references/typography.md](references/typography.md) trước khi tạo overlay. Dùng Avenir Next Demi Bold cho hook/CTA, Avenir Next Medium cho địa danh và chữ phụ; chữ trắng bóng mềm, một dòng, đặt ở phần trên khung hình, tránh vùng giữa che cảnh. Không dùng lại kiểu Arial Bold viền đen dày của bản dựng cũ, trừ khi người dùng yêu cầu riêng cho một job.

### 4. QA và bàn giao

Decode toàn bộ file. Soát đầu/cuối, mọi mốc cắt và chữ bằng ảnh; kiểm tra chuyển động bằng phát video nếu công cụ hỗ trợ. Nghe/kiểm tra audio khi có khả năng; nếu chưa nghe trực tiếp thì nêu rõ. Đối chiếu từng điểm cắt file xuất với `reference-timing.json` và kiểm tra lại các đoạn có nhịp nhanh/chậm; không chỉ kiểm tra tổng thời lượng hay bài nhạc. Đối chiếu nguồn audio, offset, thời lượng và tốc độ với mẫu; re-encode không đổi bài nhưng không được gọi là bit-identical.

Kiểm tra chữ đúng nguyên văn, emoji không lỗi, không che chủ thể/vùng UI; **ngoài overlay chủ động của job, thành phẩm không được có chữ nào từ source lọt vào khung hình**. Soát từng clip trước khi thêm overlay và trong MP4 cuối ở độ phân giải đủ để thấy chữ nhỏ; nếu thấy chữ, thay timestamp/cảnh sạch rồi render phiên bản mới. Kiểm tra crop không mất đối tượng; không khung đen/đóng băng ngoài dụng ý mẫu. Kiểm tra duration/FPS/kích thước/codec. Ưu tiên H.264 + AAC, faststart, tỉ lệ theo mẫu; 1080×1920 chỉ là mặc định cho 9:16, không ép mọi mẫu thành dọc.

Bàn giao link file tuyệt đối, số cảnh, nguồn nhạc và hạn chế. Khi sửa một cảnh, cập nhật kế hoạch và xuất phiên bản mới; không ghi đè nguồn/bản đã giao.

## Ví dụ hành vi

Chỉ gửi mẫu và muốn ý tưởng inbound: tra cứu, trả 5 phương án có nguồn rồi đợi chọn; không tự lấy phương án 1 để dựng. Sau khi người dùng chọn và gửi một video dài, tự lấy nhiều đoạn từ video đó, không yêu cầu chia cảnh thủ công.

Content: `I think I found the most beautiful Pagoda in Phu Quoc 🥹`.
Người dùng gửi mẫu A/B và source Phú Quốc. AI tự xem source, chọn timestamp và opening, dựng theo phong cách mẫu, giữ nhạc mẫu. Không yêu cầu họ quay riêng bốn cảnh, không coi nhạc source là nhạc mẫu. Đây là ví dụ, không phải preset cố định.
