---
name: "product-review"
description: "Edit a vertical talking-head product review in the cream-and-orange Apple-promo style: glowing orange text per word, spec behind head, disc + product card, card-grid scenes, eased zooms, SOUND_HAY_DAY SFX, 2K export."
---

# Product Review

Turns a raw vertical talking-head product review (tested on Vietnamese, 4K 2160x3840) into a TikTok/Reels edit styled after an Apple "iPhone 17 Pro" promo reference. The look combines three things:
- head-shot scenes with glowing orange-gradient text synced word by word to the voice;
- full-screen cream graphic scenes: an orange disc with the product rising through it, and a scrolling grid of rounded video cards;
- huge spec words (PRO, 120Hz) behind the head, plus eased emphasis zooms.

Output: 1440x2560 (2K vertical), 30fps, H.264 CRF 15, AAC 256k.

Bundled files (in the ZIP version of this skill):
- `scripts/render.py`: full renderer, a worked example (iPhone 17 Pro Max review, 10.9s). Copy it, then edit only the SCENE DATA block, the camera functions and the `frame_at()` scene timings.
- `scripts/mix.py`: voice processing and SFX mix. Edit `EVENTS` and `VID_DUR`.
- `assets/SOUND_HAY_DAY.MP3`: the house SFX pack (catalogue in section 8). If assets are not installed, the pack is also in the claude.ai Project doc `sfx/SOUND_HAY_DAY.MP3.b64.txt`. Read it with `Projects project_read`, then run `tr -d ' \n\r' < file | base64 -d > SOUND_HAY_DAY.MP3`.
- `references/`: contact sheets of the style reference and of an example output.

If the scripts are not present, rebuild them from this spec. Structure: a numpy/OpenCV renderer piping raw RGB frames to ffmpeg; per-word text units built with PIL, with the glow and shadow precomputed; per-frame affine placement.

## 0. Workflow
1. Say in one line what you will do, then make a task list: analyse reference → transcribe/cut → build scenes + test stills → render, mix, check.
2. **Map files.** If the user numbers attachments ("video 1 / video 2"), the raw talking head is the one with a 4K/phone-camera resolution and continuous speech. The reference is the one that is already edited. State the mapping in the reply.
3. **Reference analysis.** Make a contact sheet with `fps=4,scale=180:-1,tile=10x8`. Then make 10fps crops of the text moments to study the animation, and list each scene, text move, zoom and transition.
4. **SFX.** Use the bundled pack, or the attached file, or the Project doc. Only when none is available, mix with synthesised SFX and say so. Swapping the pack in later only needs a remix and remux, not a re-render.
5. **Test stills.** Render stills with a safe-zone rectangle at every key beat before the full render, then fix the layout.
6. **Deliver.** Send the mp4 with SendUserFile, plus a short summary: the cuts, a scene table (time / content / SFX), the font substitution, and an offer to adjust.

## 1. Tooling (cloud sandbox: GitHub releases work)
- **ASR.** sherpa-onnx static `v1.12.15` (https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2) plus `asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2` (encoder/decoder/joiner epoch-12-avg-8). It gives token timestamps; join tokens that have no leading space into words. Real word start = timestamp + 0.10s, and text appears at timestamp + 0.06s.
- **Person matte** for behind-head text: `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx`. Run it at 320 input (ImageNet norm) on a 1080x1920 frame, then refine with `cv2.ximgproc.guidedFilter(gray, m, 8, 1e-2*255²)` and `clip((m-.15)/.7)`. Warp the matte with the same camera matrix (scaled 1620/1080). Only compute it on frames that have a behind-head word.
- **Face position.** Extract frames at 540x960 with `drawgrid=w=54:h=96`, and read the eye line, head top and chin off the grid. In the example the focal point was (0.40, 0.47) of the source.
- **Pauses.** RMS in 20ms windows, threshold max − 32 dB. Cutting rules are as in Talking Head ver 1: shorten pauses over 150ms to about 60ms, and cut fillers confirmed by re-running ASR. If the speech is continuous, cut nothing and say so.
- **Waiting on a background render.** `timeout N tail --pid=$PID -f /dev/null`.
- **Speed.** About 0.3s per frame at 2 CPUs.

## 2. Visual style (from the reference)
**Fonts.** Helvetica Neue is preferred. If it is missing, use Inter Display and tell the user.
- Spec / title words: Black, tracking −0.02 to −0.03em. Examples: PRO, THIẾT KẾ MỚI, 120Hz, CONTENT.
- Accent words, the italic of "Technology/perfection" in the reference: BoldItalic or SemiBoldItalic. Examples: "sang trọng", "mượt mà", "48MP".
- Small words: SemiBold, 66–72px, on footage. On cream: Medium, 76–80px, grey (112,108,104).
- Labels: Medium, 50–54px, grey (e.g. "iPhone 17 Pro Max" above a title).

**Colours.**
- Big-word fill: vertical gradient across the cap height, with stops (255,226,196) 0 → (255,196,150) 0.30 → (255,132,72) 0.60 → (226,78,34) 1.0.
- Glow: (255,110,40). Use two blurs of the alpha, σ 0.045·size ×0.85 and σ 0.16·size ×0.6.
  - On dark footage the glow is additive.
  - On cream it is a normal blend at 38%.
- Drop shadow: σ 0.05·size at 35%. White small words get σ 0.10·size at 55%, plus a white glow σ 0.12·size ×0.5.
- Pill: (255,100,40) with a soft orange glow, radius 22% of its height, white Bold text.
- Cream background: (250,247,241) with a 6% radial darkening at the edges.
- Disc: radius 410, gradient (228,98,42) at the top → (252,196,160) at the bottom, a soft top-left highlight and a drop shadow (σ34, dy 36, 28%).
- Footage grade: contrast ×1.07, saturation ×1.06, vignette −30%.

**Text animations** (all eased, After Effects style):
- **settle** (small words; the reference's "Apple is designed refined to perfection"):
  - Each word appears exactly on its spoken word, starting offset by (+40–90px x, +1.1·size y) with blur 0.09·size.
  - It glides into its tight line position over 0.6s with easeOutQuart. Opacity runs 0→1 over 0.24s.
  - The line visibly gathers as words arrive.
- **pop** (Black spec words), letter by letter:
  - Stagger 0.035–0.06s, 0.34s per letter.
  - y +0.35·size → 0, scale 1.25 → 1 (easeOutBack 1.6), blur 0.09·size → 0.
  - The glow pulses to 1.8× and settles.
- **rise** (italic accent; the reference's "Technology"), letter by letter with stagger 0.03:
  - Slides from (+0.25·size, +0.55·size) with easeOutQuart over 0.42s.
  - Scale 1.08 → 1, blur 0.12·size → 0.
- **Group drift and exit.**
  - Every text group scales 1.0 → 1.035 through its scene (easeInOutSine).
  - Exit: over 0.22–0.3s, fade out, rise 0.5·size (easeIn) and blur.
- **Pill.** The box wipes in from the left over 0.28s (easeOutCubic). Its words appear on their spoken times, 0.08s after the box at the earliest.
- **Squiggle underline.** A glowing line ending in a heartbeat zig-zag, drawn over 0.32s (easeInOutCubic).

**Placement.**
- In a product review the product usually fills the chest area, so put text **above the head** (y 250–650). Never put it over the mouth.
- Small line at y 300–390, big word under it. Side labels go right of the face (e.g. right-aligned at x 1235, y 760).
- Behind-head word: 3–5 characters, size fitted to 1040–1060px wide. Place its baseline so the hair covers only the bottom-centre. Draw it, then composite the matted person on top, then draw any front text.
- TikTok safe zone: x 100–1250, y 220–1920. Centre groups on x = 675.

## 3. Camera (never jerky)
- One `warpAffine` of the source, pre-scaled to 1620x2880 with INTER_AREA, using BORDER_REFLECT.
- Zoom about a fixed focal point: `M = [[K·s,0,K·fx−K·s·fx],[0,K·s,K·fy−K·s·fy]]`, where K = 1440/1620.
- Keyframes, eased per frame:
  - Opening reveal 1.30 → 1.07 over 0.8s (easeOutQuint).
  - Idle push 1.07 → 1.11/1.13 (easeInOutSine).
  - Emphasis zoom on the face 1.11 → 1.34 over about 0.66s (easeInOutCubic), landing on the stressed word.
  - Re-entry reveal into the last scene 1.30 → 1.07.
  - Final emphasis 1.10 → 1.28 landing on the last word.
- Graphic scenes: slow push 1.00 → 1.05/1.06 (easeInOutSine) about the content centre.

## 4. Transitions (rotate them, one per scene change)
- **Vertical whip** (head → graphic):
  - 3 frames out: shift to −900px (easeIn).
  - 6 frames in: from +900px (easeOutCubic).
  - 7-sample motion blur proportional to velocity.
- **Defocus** (graphic → head): blur σ 0→36 with dim to 0.85 over 0.13s, then back over 0.17s. Do the blur at 1/4 resolution.
- **Invert flash** (head → graphic):
  - Last frame brightened ×1.25+0.08.
  - First new frame is the washed negative (1−img)·0.75+0.25, zoomed 1.06 and blurred.
  - Second new frame is a 45% blend of the negative.
- **Zoom-blur** (graphic → head): the graphic scales 1 → 1.25 with blur over 0.12s. The head then enters at zoom 1.30 with blur σ 26 → 0 over 0.16s.

## 5. Scene recipes (example timings for a 10–11s clip; scale them to the script)
**A. Hook + spec behind head** ("Đây là chiếc iPhone 17 Pro Max")
- Zoom-out reveal.
- A settle line "Đây là chiếc iPhone 17" at y 330, which exits on the model word.
- PRO pops behind the head (Black, about 560px, baseline 640).
- An orange "MAX" pill wipes in front, right of the face (cx 1050, cy 760).
- SFX: c17 boom on PRO.

**B. Cream disc + product card** (design, look; the reference's opening):
- Whip in.
- The disc pops in (scale 0.86 → 1, easeOutBack) at (675, 1050).
- The product card rises through the disc:
  - 560x780, radius 60, white 5px border, shadow.
  - Content is a still crop of the speaker's own phone shot, slow push 1.0 → 1.06.
  - Motion: y +620 → 0 (easeOutCubic 0.8s), rotation 9° → 0, blur 10 → 0, fade-in 0.45s.
- Text:
  - Grey label at y 330.
  - Black gradient title, letter pop, at y 540.
  - Grey settle words at y 1680.
  - Italic gradient "rise" accent at y 1840.
- SFX: c15 whoosh on the whip, c12 on the title, c03 on the accent.

**C. Spec emphasis on the head** ("màn hình 120Hz… cực kỳ mượt mà")
- Defocus in.
- Spec word pops behind the head, digits first and the unit on its own word.
- Side label right-aligned.
- At the next phrase:
  - Exit the spec.
  - Settle the small line at y 320.
  - Emphasis zoom 1.11 → 1.34.
  - Italic accent "rise" at y 540, plus the squiggle at y 640.
- SFX: c09 on the spec, c12 on the accent.

**D. Card-grid spec scene** (resolution, camera, any list; the reference's "It's not just Technology" grid):
- Invert flash in, cream background.
- Three rows of rounded cards (540x360, radius 44, soft shadow), cropped from the speaker's own stills (face, phone, camera module, hands):
  - Rows enter staggered by 0.1s (easeOutCubic 0.62s) with blur.
  - Rows 1 and 3 marquee in opposite directions at 110px/s. The middle row stays still.
- Text: grey settle line top-left (x 190, y 330), then a big italic gradient spec ("48MP", tight word gap 0.12 space) "rising" at y 640.
- On the unit word, the hero card scales 1 → 1.16 (easeOutBack) with an orange glow and border. The other cards in its row dim 35%.
- SFX: c08 on the flash, c17 boom on the spec, c07 beep on the hero card.

**E. Closing / audience**
- Zoom-blur in, then re-entry reveal.
- Two settle lines (y 300, 385). Big Black keyword pops at y 600.
- A pill phrase wipes in at y 330 as the lines exit. The keyword exits a little later.
- Final emphasis zoom lands on the last word. Hold the picture about 0.5s after the voice ends.
- SFX: c10 thud on the scene change, c12 on the keyword, c09 on the pill, c13 ding on the last word.

For longer scripts, repeat B, C and D per feature and keep scene lengths of 1.4–2.5s.

## 6. Cutting
Same rules as Talking Head ver 1: frame-aligned segments, 8ms audio crossfades, and hide cuts inside graphic scenes or behind transitions. If the clip runs past the source end, freeze the last source frame and keep the zoom moving.

## 7. Audio mix
- **Voice:** `highpass=f=70, acompressor ratio 2.5 thr −20dB, loudnorm I=−14:TP=−1.5`.
- **Each SFX:**
  - Align its loudest 10ms point to the visual time, minus 0.03s.
  - Set its RMS (measured −50 to +100ms around the peak) to 1.25× the active-voice RMS, then apply the per-event dB.
  - Cap its peak at 0.95.
- **Bus:** `alimiter=limit=0.89`. The result is about −12 LUFS, with the SFX clearly audible over the voice.
- **Density:** one SFX on every main text reveal and scene change; nothing on small words or labels. At most 2 booms (c17) per video and at most 1 whoosh per 10s. Never repeat the same clip twice in a row, and keep ≥0.4s between effects.
- Keep the event list in a separate mix script, so sound changes need only a remix and remux.

## 8. SOUND_HAY_DAY.MP3 catalogue
16.17s, 44.1kHz stereo. Clip times in the pack are in seconds; pad −0.01/+0.03.

| id | time | sound | role |
|---|---|---|---|
| c00 | 0.15–0.24 | tiny click | UI tick |
| c01 | 0.58–0.91 | soft pop | card pop |
| c02 | 1.19–2.96 | rising boing chime | playful reveal (rare) |
| c03 | 3.20–3.41 | short drum | accent word |
| c04 | 3.57–6.40 | typing (trim to 1s) | typewriter |
| c05 | 6.64–6.83 | double tick | UI click |
| c06 | 7.01–7.42 | soft low thud | scene change |
| c07 | 7.64–7.80 | 1kHz beep | highlight card |
| c08 | 7.98–8.52 | sparkle / shutter | invert flash |
| c09 | 8.81–9.36 | synth bass hit | spec word, final pill |
| c10 | 9.51–9.92 | soft low thud | scene change (alternate) |
| c11 | 10.12–11.79 | swish + ka-ching | price, money |
| c12 | 11.96–12.23 | punchy hit | big keyword |
| c13 | 12.52–13.00 | glockenspiel ding | last word, notification |
| c14 | 13.15–13.55 | soft low thud | alternate thud |
| c15 | 13.81–14.31 | whoosh (peak +0.17s) | whip transition |
| c16 | 14.53–14.67 | rattle tick | UI click |
| c17 | 14.92–15.93 | big impact | biggest spec / behind-head word |

## 9. Delivery
1. Mux: `ffmpeg -i video.mp4 -i mix.wav -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart`.
2. Check a final contact sheet (fps=3) before sending. Look for:
   - text over the mouth;
   - anything outside the safe zone;
   - accent words cut off by a transition (give each at least 0.3s on screen before the scene ends; extend the scene into the next word if needed);
   - word gaps in per-letter words.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/product-review/_assets/ — gồm: sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
