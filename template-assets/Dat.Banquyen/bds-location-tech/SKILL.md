---
name: "bds-location-tech"
description: "Dựng video TikTok dọc bất động sản sang trọng từ clip talking-head đi bộ tại dự án: chữ glow mint + chữ viết tay, số vàng, thẻ logo, pill kính, cảnh nền xanh ngọc, bản đồ vị trí phát sáng, zoom mượt, SFX SOUND_HAY_DAY, 2K."
---

# BĐS Location Tech

This skill turns a raw vertical talking-head clip filmed at a real-estate project (a presenter walking or standing outside a showroom, sales gallery or site, speaking Vietnamese) into a luxury real-estate TikTok/Reels edit. The style comes from a reference reel of an "Imperia / Khu Đông" project promo. The skill was first used on "TT Genesis – WOW Center" (presenter Đức Lâm, 45s raw → 41.5s edit).

The look:
- **Upper-third text stack** over the sky or the building. A small white line appears word by word. Under it sits a big caps keyword in mint-white with a green glow; each letter goes from blurred and oversized to sharp. Some keywords get a handwritten script word over their top-left corner ("Tại", "Cực kỳ", "Chỉ từ", "Nằm tại", "Thông tin").
- **Gold italic numbers** with a warm glow, sometimes counting up (1%, 69 TRIỆU, 10 - 15 PHÚT).
- **Element frames**: a white luxury card with a thin gold inner border (developer or project wordmark), glass pills (a frosted rounded box with a white border) that grow from the centre, and a thin gold line that draws outward.
- **Full-screen graphic scenes**: a dark emerald gradient with drifting blobs for the offer or price section, and a dark-green glowing map (location pin with pulse rings, a highlighted neighbouring district, a route line drawing to the city centre, glass labels).
- **Cinema frame**: the bottom third of the live frame is progressively blurred and darkened (the reference's photo-card look).
- **Camera**: eased emphasis zooms on the keyword frames (ease-in-out cubic in, ease-out quint back), plus slow push-ins. One keyword (the project name) sits behind the presenter, using a person matte.
- **Transitions**: a soft white or warm light-leak bloom (screen blend) at hook, scene changes and cuts. Push-zoom with blur into and out of the graphic and map scenes. A 4-frame cross-dissolve on every jump cut.
- **Outro**: the frame blurs and darkens to near black; the project wordmark glows in with a gold line and a small tagline, then fades out.
- **Loud SFX** from SOUND_HAY_DAY on every main text hit.

Output: 1440x2560 (2K vertical), 30fps, H.264 CRF 14, AAC 256k.

## Bundled files (ZIP version of this skill)
- `scripts/lib.py`: easing, text sprites (core, glow and shadow precomputed into an 8-channel stack), the `draw()` compositor (scale, blur, x-stretch, wipe), logo card, glass pill, blobs and light leak.
- `scripts/render.py`: full renderer. It is a worked example of the TT Genesis edit. Copy it into the work dir, then edit only: `ZK` (zoom keys), the `groups` list (text/elements per voice phrase), the scene windows `CINEMA / GRAD / MAP`, map data (`P_GEN, P_Q1, PMH, ROUTE, MK`), `LEAKS` and `OUT_T`.
- `scripts/cut.py`: silence and stumble cutter. It writes `src/segs.json`, `src/cut16.wav` and `src/cut48.wav`. Reads `code/startend.json` = `{"start":s,"end":e}`; extra remove ranges go in argv pairs.
- `scripts/asr.sh <wav> <out.json>`: sherpa-onnx Vietnamese zipformer. Writes `[[word, start_s], ...]`.
- `scripts/matte.py` + `scripts/boxes.py`: u2net_human_seg person matte (every 3rd frame plus the behind-head window). `boxes.py` writes `src/boxes.json`, which drives the face focal point for zooms.
- `scripts/mix.py`: voice normalisation plus the SFX list `SFX = [(time, clip, gain)]`, with a tanh soft limiter.
- `assets/SOUND_HAY_DAY.MP3`: the house SFX pack. Fallback: Project doc `sfx/SOUND_HAY_DAY.MP3.b64.txt` → `base64 -d`.
- `assets/fonts/GreatVibes-Regular.ttf` (OFL): the script font. It supports Vietnamese.
- `references/`: contact sheets of the style reference and of the example output.

If the scripts are missing, rebuild them from this spec. The design is a numpy/OpenCV renderer that pipes raw RGB to ffmpeg, with PIL text sprites and per-frame affine placement.

## 0. Workflow
1. Say in one line what you will do, then make a task list: analyse reference → ASR + cuts → scenes + test stills → render, mix, check.
2. **Map files.** The raw clip is the unedited one with continuous speech. If the user sends a reference, check it against section 2 with a contact sheet (`fps=1,scale=180:-1,tile=10x6`) and 10fps crops of text reveals.
3. Work dir layout: `WD/src`, `WD/frames` (all source frames as JPG q2), `WD/matte`, `WD/code` (copy of scripts), `WD/sfx`, `WD/out`. Run scripts with cwd = WD, or set `WD=...`.

## 1. Tools setup (network via GitHub releases)
Only github.com release assets and `git clone` usually pass the proxy; pip, npm and raw.githubusercontent may be blocked.
- sherpa-onnx: `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2`
- Vietnamese model: `.../releases/download/asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2` (`encoder/decoder/joiner-epoch-12-avg-8.onnx`, `tokens.txt`)
- Person matte: `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx` (set `U2NET=path`)
- Google Fonts: `git clone --depth 1 --filter=blob:none --sparse https://github.com/google/fonts` then `git sparse-checkout set ofl/<font>`.
- Main font: Helvetica Neue Bold if installed. Otherwise use Inter Display Bold/ExtraBold, numbers in Inter Display Black Italic, small text in Inter Display SemiBold.

## 2. Style spec (1440x2560)
- **Small line**: SemiBold 50–60px, white, soft glow 0.45 and dark shadow 0.6. Each word appears at its spoken time: fade, blur 0.14·size → 0, rise 0.35·size, 0.26s ease-out cubic.
- **Big keyword**: Bold 150–210px (auto-fit width 1060), tracking −0.012. Fill gradient (246,255,248)→(196,246,210). Glow (120,255,160) at σ 0.05/0.18·size. Per letter: stagger 0.03s, 0.36s, scale 1.38→1, blur 0.16·size→0, glow overshoot +100%.
- **Script word**: Great Vibes 100–120px, white with a pale-green glow. Left→right soft wipe over 0.5s. Placed at the big word's top-left (x ≈ left − 60, y ≈ cy − 80).
- **Gold number**: Black Italic 200–300px. Gradient (255,250,170)→(255,196,30), glow (255,190,40). Pops with ease-out-back; optional count-up 0→N over 0.55s.
- **Logo card**: white 740x290 (r 46), thin gold inner border, navy ExtraBold wordmark with tracking 0.06, gold caption. Pop: scale 0.62→1 ease-out-back, blur 22→0, float ±8px.
- **Glass pill**: white fill 30→18% alpha, 3px white border, green-white glow. Box grows in x from the centre (0.34s), then the text blurs in. Stack pills about 125px apart.
- **Gold line**: 3px line drawing from the centre outward (0.5s).
- **Text zone**: centre x 675, y 450–850 (above the head, which sits at about 54% of frame height). Safe zone x 100–1250, y 220–1920.
- **Group exit**: fade, blur and +4% scale over 0.32s. Each group drifts in scale 1→1.03 while on screen.
- **Grade**: contrast 1.08, saturation 1.10, slight warm, top darkening 0.80→1.0 over the top 47%, vignette 0.32, unsharp mask after the 2× upscale.
- **Light leak**: radial bloom, radius (0.22+0.55p)·W, white or warm, screen-blended at 0.7. Never add-blend, or the sky blows out to full white.

## 3. Scene grammar
Write the transcript with corrected spelling: project, developer and place names often come out of ASR wrong, so web-search them. One group per phrase:
1. Hook: zoom 1.28→1.02 ease-out quint, white leak, small line.
2. Showroom name: small line, big keyword, gold line, small zoom punch.
3. Project name behind head: zoom to 1.6 on the face. A huge ExtraBold name sits behind the person (`behind=True` + matte composite), with its centre about 60px above the head top. Exit with leaks.
4. Hype word: script plus a gold word, zoom punch 1.24. Hold at least 0.6s.
5. Location: script "Tại" + big word + small bold line.
6. Developer: small lines and a logo card.
7. Event word: big word with zoom punch 1.30, placed on a jump cut.
8. Crowd: cinema frame with a big word, then a glass pill.
9. Offer: emerald gradient scene with a push-zoom blur entry, a logo card and a gold count-up.
10. Price: big line, then script "Chỉ từ" + count-up gold number + unit, with a zoom punch.
11. Project card.
12. Location map (5s): pin → neighbouring district glows → zoom out → route draws to the city centre → gold travel time.
13. Contact: big presenter name, gold line, zoom on the face.
14. Benefits: script + big word, then stacked glass pills.
15. Thanks: big CẢM ƠN, zoom out.
16. Outro: darken to black, glowing wordmark, gold line, tagline, fade out.

Timing rule: an element enters at `T(i) = word_start + 0.07s`, with times from the ASR of the cut audio. A big word's reveal must finish before its group ends.

## 4. Cuts
- Drop leading filler by testing start offsets with ASR. Remove stumbles by explicit ranges, found from the 20ms RMS profile (threshold max − 32 dB) next to the ASR times.
- `cut.py` trims pauses longer than 0.15s, with 8ms audio crossfades. Re-run ASR on `cut16.wav`.
- Hide each jump cut with the 4-frame source-continuation dissolve, a zoom change, a leak, or a graphic or map scene.

## 5. SFX (SOUND_HAY_DAY catalogue, start–end seconds)
c00 .15–.24 tick · c01 .58–.91 pop · c02 1.19–2.96 riser · c03 3.20–3.41 hit · c04 3.57–6.40 · c05 6.64–6.83 click · c06 7.01–7.42 thud · c07 7.64–7.80 beep · c08 7.98–8.52 shine · c09 8.81–9.36 synth · c10 9.51–9.92 · c11 10.12–11.79 cash · c12 11.96–12.23 impact · c13 12.52–13.00 ding · c14 13.15–13.55 · c15 13.81–14.31 whoosh · c16 14.53–14.67 · c17 14.92–15.93 boom.
Normalise each clip to 0.89 peak and mix at gain 0.7–1.0 against voice at RMS 0.105. Whooshes start 0.17s early. Use about 30 varied hits in 40s, with whooshes only at scene changes. SFX must be loud and clear, not buried under the voice.

## 6. Render and checks
- Pre-extract frames: `ffmpeg -i RAW -q:v 2 -start_number 0 frames/%05d.jpg`.
- Test stills: `python3 code/render.py still t1 t2 ...`. Check every reveal, the behind-head frame, the map, the gradient scene, the leak peaks (not pure white) and the outro.
- Full render with 2 workers (`render.py full a b out/pN.mp4`), then concat and mux `src/mix.wav` (AAC 256k).
- Final check: a contact sheet at 2fps and `volumedetect` (mean about −16 dB, max ≤ 0 dB).

## 7. Notes
- Logo cards are text wordmarks. If the user supplies a logo PNG, use it instead. Never redraw a real brand's logo by hand.
- A 720p source is upscaled 2× with an unsharp mask. Mention this to the user.
- Mumbled words stay in the audio; the on-screen text shows the intended wording.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/bds-location-tech/_assets/ — gồm: fonts/GreatVibes-Regular.ttf, sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
