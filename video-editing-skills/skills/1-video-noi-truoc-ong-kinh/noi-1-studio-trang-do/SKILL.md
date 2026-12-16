---
name: noi-1-studio-trang-do
description: Dựng Reel người nói 9:16 theo mẫu Hanta studio trắng–đỏ, từ footage tới MP4 1080p. Tách người và ghế, xen cảnh văn phòng, làm chữ tiếng Việt, thẻ logo và tiếng ting theo lời.
---

# Dựng Reel người nói theo mẫu studio Hanta

Bàn giao MP4 dọc 1080×1920, 30 fps, có tiếng, cùng timeline chỉnh được trong thư mục job. Mỗi video mới dùng lời thoại, tư liệu và nhịp nói của chính video đó.

## 1. Chọn nguồn và đọc mẫu

Dùng footage người nói, Reel tham chiếu nếu có, ảnh/logo/tư liệu và các chi tiết người dùng cung cấp. Với một link Reel, đối chiếu đúng ID với bản lưu trong dự án hoặc dùng file người dùng cung cấp. Mở video thật để xem cảnh tĩnh và chuyển động. Ghi lại vị trí người, các kiểu cảnh, bố cục chữ, nhịp xuất hiện và tiếng đi cùng. [Hướng dẫn đầu vào và chép lời](references/preproduction.md)

Trong Claude Code, đặt `SK` theo đường dẫn được Claude chèn ở dòng dưới. Ở môi trường giải nén ZIP, đặt `SK` bằng thư mục thực tế chứa `SKILL.md`. Đặt `JOB`, `SRC` và `REF` theo đường dẫn của người dùng.

```sh
SK="${CLAUDE_SKILL_DIR}"
python3 "$SK/scripts/setup_runtime.py" --profile chair
python3 "$SK/scripts/reel.py" init "$JOB" --source "$SRC" --reference "$REF"
```

Bỏ `--reference` khi dùng thiết kế studio đóng gói sẵn. Chọn profile `person` cho riêng người, `chair` cho người và ghế trên Mac Apple Silicon, hoặc `edit` khi đã có mặt nạ/lớp hình hay khi chỉ dựng cảnh gốc. Runtime và trọng số được tái sử dụng trên máy. Khi đã có transcript:

```sh
python3 "$SK/scripts/reel.py" prep transcribe "$SRC" --existing "$TRANSCRIPT" --output "$JOB/analysis/speech.json"
```

Nếu chưa có transcript, thêm `--asr mlx` vào lệnh setup trên Mac Apple Silicon hoặc `--asr faster-whisper` cho CPU, rồi chạy bước chép lời trong hướng dẫn đầu vào. Nghe lại tên, ngày, số liệu và câu kêu gọi hành động.

## 2. Lập kịch bản cho lời nói thực tế

Viết `JOB/edit.json` trước khi dựng. `init` tạo plan ban đầu và bảng khung hình cho nguồn và mẫu. Dùng `cuts` để chọn đoạn và bỏ vấp/lặp. Mốc chữ, thẻ, cảnh và zoom trong JSON tính theo **giây footage gốc**. Đặt dòng dẫn đúng đầu cụm; đặt `bt` lúc người nói phát âm từ khóa. Chọn từ khóa đủ ngắn để đọc trên điện thoại. Dùng ảnh hoặc thẻ giải thích ý người nói vừa nhắc, ưu tiên tư liệu có liên hệ trực tiếp với ý đó.

Dùng `studio` cho người trên phông sáng, `full` khi cần thấy không gian thật, `bg` để dành khung cho đồ họa. Đặt thẻ bên khoảng trống, kiểm vùng tay khi người nói nghiêng. Đoạn kết dùng CTA thật của video. [Kịch bản Hanta 96 giây](examples/hanta-edit.json) minh họa các thành phần. Tên sự kiện, CTA, ảnh và ngày trong đó thuộc riêng video ví dụ. [Các trường đồ họa và âm thanh](references/graphics.md)

## 3. Dựng lớp hình, chữ và tiếng

Khi giữ cả ghế, xem một khung của footage **sau cắt và định khung**, tạo `chair.json` với điểm chọn và vùng ghế của cảnh đó, rồi đặt `"matte": {"chair": "chair.json"}` trong plan. Với mặt nạ tổng đã khớp từng khung hình, đặt `matte.mask` trỏ tới video ấy. `matte.hair_box` nhận `[x, y, rộng, cao]` trong khung sau cắt để tinh chỉnh tóc. `plate` trỏ tới ảnh nền; gói có sẵn phông studio sáng với hai góc đỏ. `studio` nhận `scale, x, y, mirror` và khóa khung khi cần. Giữ hướng máy thật; cân nhắc bố cục, logo và chữ trên trang phục trước khi lật cảnh. [Tách tóc, tay và ghế](references/matting.md)

Tiêu đề dùng Montserrat nghiêng, dòng dẫn mảnh, từ khóa đậm chuyển sắc và hiện lần lượt. Giữ cách tính khoảng cách bằng nét chữ thật trong `title_spacing.py`, kể cả dấu phía trên và dưới như “LÝ”, “MỖI”, “TRỢ”. Mốc thiết kế ở 1080p là khoảng 38 px từ dòng dẫn tới tiêu đề và 25 px giữa hai dòng đậm. Nếu đổi font hoặc cỡ chữ, kiểm lại ảnh xuất ở lúc chữ vừa hiện và lúc đứng yên.

Giữ giọng thật. Bản trộn gắn tiếng ting vào chữ nhấn, tiếng tách vào checklist/nhãn và tiếng chuyển nhẹ khi đổi cảnh. `audio.music` nhận nhạc phù hợp mà người dùng có thể sử dụng. Khi có bản trộn hoàn chỉnh đúng timeline, đặt `audio.master` để giữ tiếng của bản đó.

## 4. Xem thử, xuất và kiểm tra

```sh
python3 "$SK/scripts/reel.py" build "$JOB"
hyperframes preview "$JOB/hf" --background
```

Lệnh đầu dựng cut, matte, nền, chữ và mix. Nếu HyperFrames được cài riêng bởi script setup, dùng `node/node_modules/.bin/hyperframes` dưới thư mục cache của skill. Khi chỉ sửa chữ, thẻ hoặc âm thanh, dùng lại lớp hình bằng `--from-stage compose`. Khi sửa mặt nạ hoặc nền, dùng `--from-stage base`. Khi sửa danh sách cắt hoặc crop nguồn, chạy lại từ đầu. Xuất vào một tên file mới.

```sh
python3 "$SK/scripts/reel.py" build "$JOB" --from-stage compose --output "$JOB/out/reel-v1.mp4"
python3 "$SK/scripts/reel.py" qa "$JOB/out/reel-v1.mp4" --plan "$JOB/edit.json" --out "$JOB/qa"
```

Thêm `--at` cùng các mốc **trên bản xuất** vào lệnh QA để lấy ảnh nguyên khung ở đoạn tay chuyển nhanh, cảnh đổi nền và tiêu đề có dấu cao. Đọc `quality.json` để so LUFS, đỉnh âm và tìm đoạn đen, đứng hình hoặc mất tiếng cần xem lại. Ghi nhận cảnh đồ họa cố ý giữ hình. So các lần cắt với mẫu ở điểm nhấc hoặc hạ tay, hướng nhìn và khẩu hình. Khi xen cảnh lật ngang với cảnh máy thật, chọn mốc tay hạ hoặc chạm nhau. Xem đoạn chuyển động ở tốc độ thật; kiểm tóc, kính, kẽ ngón tay, viền ghế, tiếng và khẩu hình. Khi người dùng chỉ ra lỗi bằng ảnh, so cùng cảnh trước và sau khi sửa.

### Mở lại đúng job Hanta cũ

Nếu còn thư mục sản xuất gốc, lệnh này tạo job mới đã nối đúng ảnh, phông, cut, lớp hình và audio master. Sau đó sửa plan và xuất bằng `--from-stage compose`. Khi thay nhịp hoặc lời thoại, bỏ `audio.master` để trộn tiếng theo cut mới.

```sh
python3 "$SK/scripts/stage_hanta.py" "$ORIGINAL_JOB" "$NEW_JOB"
python3 "$SK/scripts/reel.py" build "$NEW_JOB" --from-stage compose --output "$NEW_JOB/out/hanta.mp4"
```

