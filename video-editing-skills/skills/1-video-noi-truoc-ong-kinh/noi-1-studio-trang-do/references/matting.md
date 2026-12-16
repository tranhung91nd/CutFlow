# Tách người và dựng cảnh studio

Các lệnh dưới đây chạy trong thư mục của job. `SKILL` là đường dẫn đến skill đã giải nén hoặc đã cài cho Claude. `PY` là Python do `setup_runtime.py` in ra. `work/cut.mp4` là video **đã cắt lời, chuẩn hóa khung dọc và frame rate** mà lớp đồ họa sẽ dùng. Tạo mặt nạ sau bước này để các đầu vào khớp từng khung.

## Chọn lớp cần giữ

- Chỉ người nói. Chọn profile `person` ở bước setup và chạy RVM trên video liên tục để giữ viền tóc/tay ổn định. Dùng `--reset-at` với các mốc cắt cứng trên timeline đã dựng khi cần khởi tạo lại trạng thái.
- Người và ghế. Chọn profile `chair` trên Mac Apple Silicon có Xcode Command Line Tools. Chụp một khung từ **đoạn đã cắt**, chọn ghế bằng điểm nằm trong cánh ghế luôn nhìn thấy, rồi kiểm tra thêm khi người nghiêng sang hai bên. Nếu video đổi góc máy, xử lý riêng từng góc hoặc sử dụng một mặt nạ đã được tracking cho toàn đoạn.
- Đã có mặt nạ đạt chất lượng. Đưa video mặt nạ trắng trên nền đen cùng kích thước, số khung và fps vào `studio_base.py --mask`. Có thể dùng mặt nạ tổng hợp từ phần mềm dựng khác.

Ví dụ chạy tới lớp người và ghế trên một cảnh quay cố định:

```sh
python3 "$SKILL/scripts/setup_runtime.py" --profile chair
"$PY" "$SKILL/scripts/prepare_matte.py" --cut work/cut.mp4 \
  --out-dir work/matte --chair chair.json
```

`--model-dir` hoặc `STUDIO_REEL_MODEL_DIR` chọn thư mục chứa `rvm/rvm_resnet50_fp32.torchscript` và `sam2.1-tiny-coreml/` nếu máy đã có hai mô hình. Cũng có thể chỉ định `--rvm-model`, `--sam-dir`. RVM dùng MPS/CUDA/CPU tùy máy. SAM trong gói này chạy bộ mã hóa ảnh Core ML trên các khung lấy mẫu, sau đó dùng biên ảnh gốc để làm mượt phần ghế. Lệnh in lỗi khi thiếu mô hình; kiểm tra đúng môi trường Python và profile. [RVM](https://github.com/PeterL1n/RobustVideoMatting) · [SAM 2.1](https://github.com/facebookresearch/sam2) · [SAM 2.1 Tiny Core ML](https://huggingface.co/apple/coreml-sam2.1-tiny)

## Hiệu chỉnh ghế và tóc

`chair.json` tối thiểu cho một **ví dụ** có kích thước 1080×1920:

```json
{
  "imageSize": [1080, 1920],
  "crop": [0, 720, 1000, 1190],
  "point": [0.12, 0.26891],
  "stride": 6
}
```

`crop` dùng `[x, y, rộng, cao]` theo pixel khung hình xuất phát từ góc trên trái. `point` dùng hai tọa độ 0–1 **bên trong crop**. Nếu không biết tọa độ, xuất frame bằng `ffmpeg -ss 3 -i work/cut.mp4 -frames:v 1 chair-seed.png`, quan sát kích thước và chọn điểm. `stride` dùng đơn vị **số khung đầu vào**. 6 tương ứng 5 lần lấy mẫu/giây ở 30 fps, dùng cho ghế ít di chuyển. Giảm còn 1 cho vật di chuyển và xem lại ở tốc độ phát bình thường. Chấm lại điểm nếu SAM chọn nhầm người hoặc tủ.

Ghế cùng tông với tủ gỗ có thể cần đường bao ở độ phân giải gốc. Thêm `outline` là những cặp `[x,y]` pixel chạy theo chiều kim đồng hồ quanh tựa ghế; `template` là vùng chi tiết trên ghế còn nhìn thấy để bám chuyển động; `referenceFrame` là số khung bắt đầu từ 0. Template dùng tọa độ pixel của **toàn khung**. `search` là số pixel tìm kiếm quanh vùng template. Phương pháp này khớp outline với biên màu nguồn ở mỗi khung, dùng SAM làm chỉ dẫn khi biên mơ hồ. Có thể xem [hiệu chỉnh Hanta](../examples/hanta-chair.json) cho đúng footage mẫu. Với nguồn khác, đo lại điểm, crop, outline và template.

Nếu tóc vẫn có viền màu gỗ hoặc đầu hơi răng cưa, truyền `--hair-box X Y W H` cho `prepare_matte.py`. Chọn **một vùng nhỏ bao đường chân tóc trong suốt đoạn đang xử lý**, dùng PyMatting ước lượng mức trong suốt ở biên trên RGB gốc, trộn hạn chế với alpha ổn định từ RVM. Trên cảnh có chuyển động lớn, chia theo shot hoặc dùng mặt nạ tóc đã tracking. [PyMatting](https://github.com/pymatting/pymatting)

Kết quả tiêu chuẩn gồm `union.mkv` làm mặt nạ ghép, `person.mkv` làm mặt nạ người và `foreground.mp4` làm màu tiền cảnh của RVM. Khi cấp `--person-mask` và tùy chọn `--foreground`, bước inference RVM được bỏ qua. Lúc ghép, dùng đường dẫn mặt nạ người và màu đã cấp ở đầu vào.

## Ghép nền và giữ hình thể

```sh
"$PY" "$SKILL/scripts/studio_base.py" \
  --cut work/cut.mp4 --plan edit.json --mask work/matte/union.mkv \
  --person work/matte/person.mkv --foreground work/matte/foreground.mp4 \
  --plate "$SKILL/assets/studio-background.png" --output hf/assets/base.mp4
```

`modes` trong `edit.json` dùng các cặp `[giây nguồn, "studio" | "full" | "bg"]`. `full` lấy lại đúng cảnh quay văn phòng. `bg` chỉ hiện phông để đặt thẻ ảnh hoặc đồ họa. Lỗi thiếu matte ở cảnh `studio` cần được xử lý trước khi render. Âm thanh lấy từ `work/cut.mp4` ở bước trộn. Bỏ `--plate` để dùng nền tím xám trung tính.

`studio` trong `edit.json` điều khiển crop sau khi ghép alpha. Mặc định tỷ lệ 1, gốc (0,0), hướng quay gốc. `scale` phóng lớp người, `x,y` là vị trí góc trên trái bằng pixel trên canvas. `xKeys` là các cặp `[giây bản cắt, x]` nội suy ngang, thay cho `x`. `--framing FILE.json` đọc một object có cùng cấu trúc. [Bố cục Hanta](../examples/hanta-studio.json) dùng lật ngang để chừa chỗ cho thẻ và crop sao cho mép bàn che bụng nằm ngoài khung. Chỉ dùng phép lật khi hình và chữ trên áo/đạo cụ cho phép.

Khi khung gốc cắt mất eo hoặc khuỷu tay, đặt đường cắt trùng mép canvas, crop gần hơn hoặc giữ mặt bàn tiền cảnh có chủ đích. Lớp làm mờ ngang phần thân sẽ làm đầu ngón tay biến mất khi diễn giả hạ tay. Xem trên nền sáng và nền tối ở 100%, chú ý khe giữa ngón, tóc bay, cạnh lưng ghế và khung đầu tiên sau mỗi lần đổi mode. Khi sửa matte, giữ cùng timeline và bản âm thanh đã duyệt.

Khi đổi giữa cảnh gốc và một cảnh studio đã lật, xem chậm khoảng một giây hai bên điểm cắt. Nếu ngón tay đang chỉ hoặc cánh tay đang quét ngang, chọn khung diễn giả vừa hạ tay, khép hai tay gần giữa người hoặc nghỉ giữa hai ý. Đặt mốc đổi nền, trả zoom và hiệu ứng chuyển cảnh theo cùng khung. Số giây của lời thoại gốc vẫn dùng để đồng bộ phụ đề và chữ nhấn.
