---
name: "review-bds"
description: "Dựng video TikTok dọc review bất động sản sang trọng từ clip talking-head: cắt vấp/lặp take, chữ mint glow + chữ viết tay Fz Photograph, số vàng 3D, light sweep, icon kính, cảnh bản đồ geography, số liệu chính thống, SFX thưa, 2K."
---

# Review BĐS

Biến một clip talking-head dọc (người dẫn đứng/đi nói tại dự án, giọng tiếng Việt, thường nói vấp và nói lại nhiều lần) thành video TikTok review bất động sản sang trọng.

Phong cách lấy từ 2 video mẫu của người dùng:
- **Video 1** (review MIK / "Tại KHU ĐÔNG", "Với ƯU ĐÃI 13%-15%"): chữ mint gradient trượt lên, chữ viết tay đè góc, số vàng.
- **Video 2** (Phối Trần BĐS): chữ trong suốt nhấp nháy, chữ sau đầu.

Ngoài ra có thêm cảnh **bản đồ geography** theo video mẫu Geolayer của người dùng.

**Đầu ra:** MP4 1440×2560 (2K), 30fps, H.264 CRF 15, AAC 256k, `+faststart`.

**File đi kèm** (trong bản ZIP `Review_BDS.zip`; nếu thiếu thì dựng lại theo đặc tả bên dưới)
- `scripts/words.py`: chuyển kết quả JSON của sherpa-onnx thành danh sách `start end word`.
- `scripts/cut.py`: cắt theo các đoạn take giữ lại, tự bỏ khoảng lặng > 0.45s. Xuất `segs.json`, `cut_voice.wav` (crossfade 8ms) và `cut16.wav`.
- `scripts/render.py`: renderer đầy đủ, là ví dụ thật của video Vinhomes Green Paradise Cần Giờ 36s. Chỉ sửa `plan()`, `CAM`, `WHIP`, `LEAKS`, `ICON_LABELS/ICONS`, `GS0/GS1`, `init_gs_units()` và counter trong `gs_texts()`.
- `scripts/mapscene.py`: cảnh bản đồ đồ hoạ mô phỏng (mây, nghiêng 3D, line trim path, ghim, vùng tô, radar, nhãn). Sửa vector địa lý, `KEYS` camera, nhãn và `MAP0/MAP1`.
- `scripts/mix.py`: xử lý voice + chèn SFX. Sửa `EVENTS` và `VID_DUR`.
- `assets/fonts/`:
  - Montserrat (variable, đứng + nghiêng): font không chân chính.
  - **FzPhotograph.ttf**: font viết tay bắt buộc, do người dùng cung cấp.
  - Dancing Script: dự phòng.
- `assets/SOUND_HAY_DAY.MP3`: gói SFX chuẩn của người dùng. Nếu thiếu, lấy từ Project doc `sfx/SOUND_HAY_DAY.MP3.b64.txt`: `tr -d ' \n\r' < f | base64 -d > SOUND_HAY_DAY.MP3`.
- `references/`:
  - Khung hình mẫu video 1, 2 và geography.
  - Chuỗi frame chữ vào "KHU ĐÔNG" và "ƯU ĐÃI" (30fps).
  - Ảnh tĩnh bản xuất cuối.

## 0. Quy trình
1. Nói 1 câu sẽ làm gì. Tạo task list: phân tích → ASR + cắt → kế hoạch chữ/cảnh/zoom/SFX → ảnh tĩnh → render → QC → gửi.
2. **Nhận file.**
   - File Google Drive > 10 MB không tải được qua connector, và `drive.usercontent.google.com` bị chặn. Báo ngay và xin người dùng đính kèm thẳng vào chat (hoặc xuất bản nhẹ 1080p).
   - Trong lúc chờ file, vẫn phân tích video mẫu trước.
3. **Thư mục làm việc.** `mkdir -p work/{src,fonts,tools,scripts,stills}`.
   - Copy clip vào `src/raw.mp4`, font vào `fonts/`, SFX vào thư mục gốc.
   - Copy script vào `work/` (`render.py`, `mapscene.py`, `mix.py`) và `work/scripts/`.
4. **Không dùng `trim` nhiều lần trên clip 2K** (ffmpeg bị OOM).
   - Proxy: `scale=360:640` cả clip trước, rồi mới trim + concat.
   - Renderer đọc khung bằng pipe `ffmpeg -ss` theo từng đoạn.
5. ASR (§1) → cắt (§2) → contact sheet có lưới (`drawgrid`) để lấy vị trí đầu/mặt → lập kế hoạch (§3–§8).
6. **Ảnh tĩnh:** `python3 render.py stills t1 t2 …` tại mọi mốc chữ/cảnh. Ghép sheet, khung đỏ là safe zone TikTok (x .06–.86, y .08–.80). Sửa đè chữ/bố cục rồi mới render.
7. **Render song song** 2 tiến trình (khoảng 1 giây/frame mỗi tiến trình):
   ```bash
   nohup python3 render.py full 0 N/2 partA.mp4 &
   nohup python3 render.py full N/2 N partB.mp4 &
   ```
   Chờ bằng `while pgrep -f "render.py full"`. Sau đó concat `-c copy` → `python3 mix.py` → mux `-c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart`.
8. **QC:**
   - Contact sheet `fps=3,scale=150:-1,tile=20x6`.
   - Crop 15fps một lần chữ vào.
   - `ebur128`, mục tiêu khoảng −13 đến −14 LUFS.
9. **Gửi** bằng SendUserFile, kèm tóm tắt tiếng Việt ngắn:
   - đã cắt gì;
   - danh sách cảnh/chữ;
   - vị trí SFX;
   - nguồn số liệu (có link);
   - những điểm chưa chắc (tên phân khu, tên riêng ASR nghe sai).

   Sửa nhỏ (chỉ đổi SFX/âm lượng) thì chỉ chạy lại `mix.py` + remux, không render lại hình.

## 1. ASR (sandbox: pip bị chặn, GitHub release tải được)
- Tải 2 file:
  - `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2`
  - `https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2`
- Chạy `bin/sherpa-onnx-offline --tokens --encoder=encoder-epoch-12-avg-8.onnx --decoder --joiner --num-threads=2 a16.wav > asr.txt`, rồi `python3 scripts/words.py asr.txt > words.txt`. Khoảng 4s cho 80s audio.
- ASR nghe sai tên riêng. Ví dụ "vin homri paris" là Vinhomes Green Paradise. Tên không chắc thì **không đưa lên màn hình** và nói rõ trong tin trả lời (ví dụ tên phân khu "Vĩnh/Bình Tiên").
- Matte người (chữ sau đầu) dùng `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx`, lưu vào `tools/u2.onnx`. Cần onnxruntime + `cv2.ximgproc`.
- Fonts: `git clone --depth 1 --filter=blob:none --sparse https://github.com/google/fonts.git`, rồi `sparse-checkout set ofl/montserrat ofl/dancingscript`. Montserrat là variable font: đặt độ đậm bằng `set_variation_by_axes([wght])`.

## 2. Cắt vấp / take lặp / khoảng lặng
- Người nói thường **nói lại cùng một câu 2–4 lần**. Đọc toàn bộ transcript và chọn **take trọn vẹn cuối cùng** của mỗi câu. Ghi các đoạn giữ lại dạng `"s-e,s-e,…"` (giây trên clip gốc).
- `python3 scripts/cut.py src/a16.wav src/raw.mp4 "9.15-20.55,31.85-41.85,63.95-78.75"`:
  - snap biên vào điểm RMS thấp nhất trong ±0.15s;
  - tự cắt khoảng lặng > 0.45s bên trong.
- Chạy lại ASR trên `cut16.wav` và dùng mốc từ của timeline đã cắt từ đó trở đi.
- Vết jump cut: che bằng punch zoom (1.05 ↔ 1.16), light leak hoặc chuyển sang cảnh đồ hoạ/bản đồ.

## 3. Hệ chữ — giống y video 1 + 2, chữ phát sáng (glow)
Khai báo: `G(tout, Line(y, cx, [(chữ, t_xuất_hiện), …], kind, behind=False, size=None, maxw=.74, left=None, sweep=False, tout=None), …)`.

**Kind**
| kind | font | dùng cho |
|---|---|---|
| `small` | Montserrat 600, 74px, trắng, glow nhẹ + bóng đen .8 | dòng dẫn chữ thường, hiện **từng chữ** theo ASR |
| `small2` | Montserrat 720, 92px + quầng tối mềm | dòng số/ý quan trọng trên nền sáng (ví dụ "150 – 180 triệu"): rõ hơn, **ngắn gọn**, tắt sớm (`tout=`) |
| `bold` | ExtraBold 124, trắng glow | cụm chữ thường nhấn ("rất nhiều thứ", "sẽ cho anh chị thấy") |
| `mint` | ExtraBold 150–196 CAPS, gradient (244,255,248)→(128,226,166), glow xanh (90,230,150) | **từ khoá chính** |
| `gold` | ExtraBold 168–196, gradient (255,248,212)→(228,162,42), **khối 3D 7 lớp** màu (120,78,18) | con số, giá, diện tích |
| `script` / `photo` / `sdark` | **Fz Photograph** 150–176, trắng glow + bóng .7 | chữ viết tay. **Mọi chữ viết tay đều dùng Fz Photograph** |
| `trans` | ExtraBold CAPS, fill nghịch độ sáng nền, không glow | chữ trong suốt nhấp nháy kiểu "DỄ SỞ HỮU NHẤT" |
| `label` | Montserrat 560 | nhãn icon / cảnh đồ hoạ |

**Bố cục kiểu video 1:** chữ viết tay **đè lên góc trên-trái** từ khoá CAPS. Dùng helper `SC(keyword_line, "Với tầm", t)`: left = mép trái keyword − .035W, y = keyword − .05H. Ví dụ:
- "Với tầm / TÀI CHÍNH / 150 – 180 / triệu/m²": số vàng lệch phải, đơn vị nhỏ dưới phải giống "1NĂM".
- "Đây là / DÃY NHÀ PHỐ".
- "không những thế / TIỆN ÍCH".

Không đặt script sát ngay dưới một dòng small (sẽ đè). Cách nhau ≥ .07H, hoặc bỏ script.

**Vị trí** (người toàn thân, đỉnh đầu y ≈ .49):
- Trên đầu: small .26–.27, big .32–.34, dòng 3 .37–.39.
- Sau đầu: `behind=True` y ≈ .53, chữ trans 210–230 (dùng cho câu kết).
- Trên cảnh bản đồ: đưa cả nhóm lên y .15–.28.
- Dòng small lệch tâm (cx .38–.44) tạo bậc thang.

**Chuyển động** (đã chép frame-by-frame từ video 1, rồi **làm chậm theo yêu cầu**):
- **Từ khoá lớn** (mint/gold/bold):
  - bắt đầu thấp hơn 0.55·size, to hơn 22%, mờ dọc mạnh (σy .26·size, σx .35·σy);
  - trượt lên, thu về và nét dần trong **0.58s** easeOutCubic, alpha trong 0.36s;
  - idle phóng nhẹ +3%;
  - không overshoot.
- **Chữ viết tay:** rơi nhẹ từ −0.30·size, mờ dọc, fade trong **0.50s**.
- **Chữ nhỏ:** từng chữ fade + trượt lên 0.30·size + wipe trái→phải trong **0.45s**.
- **Thoát:** **0.38s**, mờ + bay lên (trans 0.30s).
- **Trans:** nhấp nháy `[1,1,0,1,0,1]` 6 frame đầu, rơi −0.11·size trong 0.14s, đứng yên.
- **Light sweep** (kiểu CC Light Sweep): `sweep=True`. Dải sáng chéo (nghiêng .45) quét qua lõi chữ trong 0.75s, bắt đầu 0.5s sau khi chữ vào. Dùng **thỉnh thoảng**: khoảng 1 trên 2 từ khoá (giá, tên dự án, "DÃY NHÀ PHỐ", "ĐẦY ĐỦ", "TIỆN ÍCH", counter).

**Nhịp chữ (yêu cầu bắt buộc): KHÔNG để chữ tắt khi người nói chưa dứt câu.**
- Cuối `plan()` tự đặt `tout` mỗi nhóm = thời điểm nhóm kế tiếp bắt đầu + 0.12s, nên chữ cũ mờ đi đúng lúc chữ mới vào.
- Ngoại lệ là ranh giới cảnh (`BOUND` = mốc vào/ra bản đồ và cảnh đồ hoạ): tắt đúng lúc chuyển cảnh.
- Khoảng 1 từ khoá lớn mỗi 2–3s.
- Chữ dùng đúng lời nói. Số liệu chính thống được phép sửa con số nói sai, ví dụ nói "2.800 héc" thì hiển thị 2.870 HA theo nguồn, và báo người dùng.

## 4. Icon thay cho dải panel xanh
**Không dùng dải panel xanh lục nửa dưới** (người dùng chê xấu).
- Khi liệt kê tiện ích/hạ tầng ("điện, đường, trường, trạm"), mỗi từ bật lên một **badge kính tròn** đúng lúc từ đó được nói:
  - nền emerald trong mờ, highlight kính, viền trắng glow mint;
  - icon line trắng-mint (`make_icon`: tia sét / con đường / mũ tốt nghiệp / trạm y tế).
- Hàng 4 icon ở y .366, cx .20/.395/.59/.785, scale .86, nhãn `label` 62px ở y .432.
- Chuyển động: pop easeOutBack 0.45s từ .55, hết mờ, nổi lơ lửng.
- Thêm icon mới bằng cách vẽ thêm nhánh trong `make_icon`.

## 5. Cảnh bản đồ geography (khung hình riêng khi nhắc tới tên dự án)
Bắt buộc có khi voice nhắc tên dự án ("tại sao lại chọn Vinhomes…"). Cảnh dài khoảng 4–5s, thay hẳn footage (`MAP0/MAP1`), che luôn jump cut ở giữa. Phong cách theo video geography mẫu:

- **Mây bay qua** 0.55s mở cảnh, vào/ra bằng light leak.
- **Bản đồ vệ tinh tối** (đất xanh olive có noise, rừng ngập mặn tối có lạch, nước xanh navy, đô thị xám có lưới đường phát sáng).
- **Nghiêng 3D** tăng dần (`tilt` 0 → .85, hình thang 520·tilt), sương ở đường chân trời, làm tối dải trên để chữ nổi.
- **Camera** (`KEYS`): toàn cảnh (thấy cả trung tâm thành phố và dự án) → bay vào dự án (zoom ≈ 1.0) → trôi chậm. Tất cả easeInOut cubic.
- **Line tuyến đường chính** vàng-cam (lõi 11px, tâm trắng, glow 2 tầng), vẽ dần (trim path) 0.95s. Loé sáng ×1.7 lúc ghim dự án xuất hiện.
- **Line tham chiếu** (ví dụ đường sắt tốc độ cao) cyan nét đứt.
- **Nhãn** (đứng thẳng, không nghiêng):
  - ghim đỏ + nhãn đỏ "TP. HỒ CHÍ MINH";
  - tag vàng chữ đen tên đường;
  - tag cyan tuyến tham chiếu;
  - pill vàng khoảng cách "~50 KM";
  - ghim trắng lớn có icon nhà + thẻ trắng "TÊN DỰ ÁN";
  - "BIỂN ĐÔNG" xanh nhạt;
  - tag xanh "RỪNG NGẬP MẶN · UNESCO".
  - Nhãn mở ngang rồi dọc (easeBack).
- **Vùng dự án:** viền vàng trim 0.7s → tô cam phát sáng nhấp nháy nhẹ → **vòng radar** elip lan ra liên tục.
- Không có ảnh vệ tinh (sandbox chặn mạng) thì dựng bản đồ **đồ hoạ mô phỏng**:
  - sửa polygon/spline trong `mapscene.py` theo địa lý thật một cách tương đối;
  - gắn chữ nhỏ "MÔ PHỎNG";
  - nói rõ với người dùng và mời họ gửi ảnh Google Earth / clip bay để thay nền.
- World raster 2880×5120 được cache vào `map_world.npy`. **Xoá file này khi đổi địa lý.**

## 6. Thông tin chính thống + cảnh số liệu
- Người dùng muốn số liệu dự án lấy từ **nguồn chính thống trên mạng** (báo lớn, cổng pháp luật, tin chủ đầu tư) qua WebSearch: quy mô, chủ đầu tư, hạ tầng kết nối, thời gian di chuyển. Chèn vào video và **ghi nguồn có link** trong tin trả lời. Dự án chưa vận hành thì ghi "dự kiến".
- **Ảnh/video dự án từ mạng không tải được** (vinhomes.vn, wikimedia… bị chặn 403). Báo rõ, dùng khung hình cắt từ chính clip của người dùng làm thẻ ảnh, và mời họ gửi ảnh phối cảnh/clip chính thức để chèn.
- **Cảnh số liệu** (`GS0–GS1`, khoảng 3.4s, khi voice nói quy mô/tiện ích):
  - nền gradient xanh ngọc (62,196,170)→(12,110,102) có đốm sáng;
  - tiêu đề Fz Photograph "Vinhomes / Green Paradise";
  - thẻ ảnh viền trắng bo 48px rơi từ +900px, xoay −6°→0, rồi lơ lửng;
  - nhãn "quy mô lên đến";
  - **counter vàng 3D** chạy 0 → số chính thống (0.85s) kèm light sweep;
  - 2 **pill kính** số liệu ("121 km bờ biển", "~230.000 cư dân") pop lần lượt;
  - dòng "Chủ đầu tư: …".
  - Camera cảnh: settle 1.12 → 1, đẩy 1.03 → 1.15 trước khi ra.

## 7. Footage, zoom, chuyển cảnh
- **Grade:** tương phản 1.07, roll-off highlight > .78, ấm (R×1.015, B×.965), vignette góc −16%.
- **Zoom** (`CAM`: t, scale, fx, fy, ease, với `'cut'` để nhảy). Scale luôn ≥ 1 quanh điểm tiêu cự (affine cubic, không lộ viền):
  - mở đầu 1.30 → 1.06 (outQuint 0.85s);
  - nhấn 1.18–1.22 vào mặt (inOutCubic 0.5–0.6s) rồi thả về;
  - khi giới thiệu không gian ("đây là dãy nhà phố") zoom ra 1.15 → 1.0;
  - punch ở jump cut.
  - Vừa phải, không dồn dập.
- **Chuyển cảnh:**
  - light leak (blob cam/kem, screen, lên 0.14s, tắt 0.45s) ở đầu video, vào/ra bản đồ, vào/ra cảnh số liệu;
  - **1 whip ngang** khi sang ý mới;
  - push 1.03 → 1.24 easeIn trước cảnh đồ hoạ.
- **Đuôi:** freeze 20 frame, camera vẫn đẩy chậm.

## 8. SFX — THƯA (yêu cầu bắt buộc)
Người dùng thấy SFX dày gây khó chịu. **Tối đa khoảng 0.4 tiếng/giây (khoảng 14 tiếng cho 36s), cách nhau ≥ 1.5s.**
- Chỉ đặt ở khoảnh khắc chính: mở đầu (whoosh), từ khoá lớn quan trọng, giá (ka-ching), vào bản đồ (whoosh), tên dự án (boom), cú whip, cụm icon (**1 tiếng cho cả hàng**), thẻ ảnh hạ xuống (thud), counter dừng (ka-ching), câu kết (boom).
- **Không** đặt tiếng cho: dòng chữ phụ, từng nhãn bản đồ, từng icon, sparkle ở light leak.
- Căn đỉnh clip vào frame chữ nổi. Gain = 1.4 × RMS voice (giọng to rõ, SFX vẫn không chìm).
- Voice: `highpass=70, acompressor 2.5:1 −20dB, loudnorm I=−14`. Bus `alimiter 0.89`.

Danh mục `SOUND_HAY_DAY.MP3` (giây):

| Clip | Đoạn | Âm |
|---|---|---|
| c00 | .15–.24 | tick |
| c01 | .58–.91 | pop |
| c02 | 1.19–2.96 | riser |
| c03 | 3.20–3.41 | trống |
| c05 | 6.64–6.83 | tick đôi |
| c06 | 7.01–7.42 | thud |
| c07 | 7.64–7.80 | beep |
| c08 | 7.98–8.52 | lấp lánh |
| c09 | 8.81–9.36 | bass synth |
| c10 | 9.51–9.92 | thud trầm |
| c11 | 10.12–11.79 | swish + ka-ching |
| c12 | 11.96–12.23 | đập mạnh |
| c13 | 12.52–13.00 | ding |
| c14 | 13.15–13.55 | thud |
| c15 | 13.81–14.31 | whoosh |
| c16 | 14.53–14.67 | rè |
| c17 | 14.92–15.93 | boom |

Bộ mẫu đã duyệt (36s):
```
c15@0 · c03 SO SÁNH · c11 giá · c12 NHÀ PHỐ · c15 vào bản đồ · c17 tên dự án · c09 MUA ĐƯỢC GÌ · c03 DÃY NHÀ PHỐ · c15 whip · c05 icon · c12 TIỆN ÍCH · c06 thẻ ảnh · c11 counter · c17 kết
```

## 9. Lưu ý kỹ thuật
- Gradient trong `render_unit`: broadcast `fill[:, None, :]` lên (h, w, 3).
- Panel/alpha 1 chiều phải có `[..., None]` khi nhân với frame.
- `render.py` cần các file `src/raw.mp4`, `segs.json`, `fonts/`, `tools/u2.onnx` (chỉ khi có chữ `behind`) và `card_src.png`. `card_src.png` là khung crop từ clip, phần trên toà nhà, không lấy người.
- Mỗi lần sửa, render ảnh tĩnh kiểm tra trước, rồi mới render full (mất khoảng 9–10 phút cho 36s).

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/review-bds/_assets/ — gồm: fonts/Fz-Photograph.ttf, fonts/FzPhotograph.ttf, sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
