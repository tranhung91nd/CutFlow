# Cài skill "du-lich-2-nhip-tiktok" cho Codex hoặc Claude Code

Skill này dựng video bán tour dọc 9:16, dài khoảng 55 giây, theo mẫu **Kiệu Tử Sơn 4N4Đ**.

Video dựng ra có:
- Thẻ NGÀY màu vàng, bản đồ mini, thanh tiến độ ngày
- Khung "Tour đã gồm" tick theo lời đọc
- Phụ đề Roboto, từ khoá tô vàng
- Màn kết có giá
- Giọng VieNeu **Đoan Trang**; nhạc nền tự cung cấp (gói không kèm nhạc vì bản quyền)
- Giao diện mẫu 2 Nhịp TikTok: chữ Montserrat in hoa nghiêng, xanh chuối + hồng, thẻ ngày cắt chéo, phụ đề karaoke sáng từng từ theo giọng đọc

## Máy cần có
- Mac chip Apple (M1–M4). Bộ chấm giọng mlx-whisper chỉ chạy trên chip này.
- Homebrew (https://brew.sh).
- Khoảng 10 GB ổ trống. Lần đầu chạy, máy sẽ tải mô hình giọng đọc và Whisper.

## Cài (làm một lần)
1. Giải nén file ZIP.
2. Chép thư mục `du-lich-2-nhip-tiktok` vào thư mục skill:
   - **Codex:** `~/.codex/skills/du-lich-2-nhip-tiktok`
   - **Claude Code:** `~/.claude/skills/du-lich-2-nhip-tiktok`

   Trong Finder: bấm Cmd+Shift+G, gõ đường dẫn thư mục. Thư mục `skills` chưa có thì tạo mới.
3. Mở Terminal, chạy:
   ```bash
   bash ~/.codex/skills/du-lich-2-nhip-tiktok/scripts/setup.sh
   ```
   (Với Claude Code, thay `~/.codex` bằng `~/.claude`.)

   Lệnh này cài ffmpeg, Node, yt-dlp, rclone, Python 3.10, VieNeu và mlx-whisper, mất khoảng 10–20 phút.
4. Kiểm tra bằng lệnh dưới đây. Mọi dòng phải là `OK`.
   ```bash
   bash ~/.codex/skills/du-lich-2-nhip-tiktok/scripts/doctor.sh
   ```
5. Mở phiên Codex hoặc Claude Code mới để skill được nhận.

## Cách dùng
Mở Codex hoặc Claude Code trong một thư mục làm việc, rồi nhắn ví dụ:

> Dựng video tour theo skill du-lich-2-nhip-tiktok cho tuyến này: <link Drive lịch trình + poster>. Hotline: 09xx xxx xxx.

Agent sẽ làm lần lượt:
1. Đọc lịch trình và viết lời đọc, rồi **gửi bạn duyệt**.
2. Tạo giọng Đoan Trang.
3. Tìm cảnh TikTok nhiều view, sạch chữ.
4. Ghép cảnh đúng theo từng cụm lời.
5. Xuất bản nháp 720p.

Bạn duyệt xong thì nhắn "chốt" để xuất bản 1080p.

Muốn đổi giọng, nhạc hay logo thì nói thẳng với agent, ví dụ "dùng nhạc này: <link TikTok>". Không nói gì thì skill giữ đúng như mẫu.

## Lưu ý
- **Tìm cảnh trên TikTok:** trang hashtag TikTok chỉ đọc được qua trình duyệt. Nếu agent không mở được trình duyệt, bạn gửi thêm link video TikTok hoặc tên kênh có cảnh đẹp.
- **Bản quyền nhạc:** nhạc nền mặc định lấy từ TikTok (@chinesemusic68). Đăng bài thường thì ổn. Chạy quảng cáo trả tiền thì nên dùng nhạc trong thư viện thương mại của TikTok hoặc Facebook.
- **Font:** Roboto theo giấy phép OFL, dùng thương mại được.
