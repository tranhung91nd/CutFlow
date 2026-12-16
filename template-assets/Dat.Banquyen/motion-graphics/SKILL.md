---
name: "motion-graphics"
description: "Edit a vertical talking-head clip into a blue-glow motion-graphics TikTok video: flying italic letters, speaker-in-card graphic scenes, eased zooms, SFX, 2K export."
---

# Motion Graphics (talking head → motion-graphics edit)

Turns a raw vertical talking-head clip (any language, tested on Vietnamese) into a TikTok/Reels edit in the "motion graphics" style of the reference "02. motion-graphics (đồ họa chuyển động)":
- condensed italic letters that fly in one by one with a blue glow
- the speaker shrinking into a small rounded card under full-screen graphic cards
- smooth eased zooms and restrained, loud SFX

Output: 1440x2560 (2K vertical), 30fps, H.264 CRF 15, AAC 256k.

Inputs:
- the talking-head video
- optionally the reference video, SFX pack and B-roll/screenshots

If the person numbers files ("video 1", "video 2"), map them by content: the raw talking head is the one to edit (usually 4K, short, no graphics) and the reference is the edited one with graphics. State the mapping in the reply.

The full package (scripts/render.py, mix.py, cut.py, matte.py, Anton font, SOUND_HAY_DAY.MP3) is the motion-graphics.zip version of this skill. If the scripts are not available in this session, rebuild them from the spec below.

## 0. Workflow
1. Say in one line what you will do and create a task list:
   1. analyse the reference
   2. ASR + cuts
   3. build the renderer + render
   4. mix SFX + check frames
2. If a reference is given, analyse it first:
   - Make a contact sheet `ffmpeg -vf "fps=1,scale=180:-1,tile=8x6"`.
   - Make 8fps sheets of 3s windows to study the letter animation, the transitions and the card motion.
3. SFX: use SOUND_HAY_DAY.MP3, the house pack. Look for it in this order:
   - an attachment
   - this skill's `assets/sfx/`
   - the claude.ai Project doc `sfx/SOUND_HAY_DAY.MP3.b64.txt`: `project_read` it, then `grep -v '^#' FILE | tr -d ' \n\r' | base64 -d > SOUND_HAY_DAY.MP3`, and check that ffprobe reports about 16.17s
   - only if none of these exist, synthesise the sounds (boom, hit, synth, whack, pop, whoosh) with numpy and say so in the reply
4. Render test stills at key moments with the safe-zone box, fix the layout, then render the full video.
5. Deliver the mp4 with SendUserFile, plus a short summary: what was cut, the file mapping, the scene list, the SFX placement, and the font used.

## 1. Tooling (cloud sandbox: PyPI/npm/raw GitHub may be blocked; GitHub release assets and `git clone` of public repos work)
- **ASR:** sherpa-onnx static binaries `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2`.
  - Vietnamese model: `.../asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2` (files `encoder/decoder/joiner-epoch-12-avg-8.onnx`, no int8). Join tokens that have no leading space into words.
  - Zipformer timestamps run about 0.10s early: real word start = timestamp + 0.10.
  - Text cross-check: `sherpa-onnx-whisper-medium` with `--whisper-language=vi`, for brand words such as typography, infographic, 3D.
- **Font: Anton**, sheared to italic (shear 0.20). It is the closest free match to the reference's heavy condensed italic and it covers Vietnamese. If it is missing: `git clone --depth 1 --filter=blob:none --sparse https://github.com/google/fonts && git sparse-checkout set --no-cone /ofl/anton/`.
- **Person matte** (text behind the head): `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx`.
  - Run it at 320px input on a half-res source frame (ImageNet normalisation).
  - Refine with `cv2.ximgproc.guidedFilter(gray, m*255, 8, 1e-2*255*255)`, then `clip((m-0.15)/0.7)`.
  - Save one PNG per source frame, and only for frames where something sits behind the head.
- **Face position:** extract a 540x960 frame with `drawgrid=w=54:h=96`, then read head top, chin, mouth and face centre off the grid. Multiply by 2.667 for output coordinates.
- **Python:** numpy, scipy, opencv, PIL, onnxruntime. Raw BGR frames are piped through ffmpeg.
- **Speed and waiting:** about 1.3s per frame per process. Render 2 chunks in parallel and concat them. To wait, poll for the process in a background loop.

## 2. Cuts
- Cut fillers and stumbles ("ấy", "ờ", repeats) on 30fps frame boundaries. Keep a list of kept [start,end) source frames (segs.json), used for both video and audio. Join audio with 8ms crossfades.
- Confirm every cut by re-running ASR on the cut audio. Move the boundary 1 frame at a time until the filler is gone and the next word stays intact.
- If a filler can't be removed cleanly (e.g. "này" glued to "typography"), keep it rather than damage a word.
- The final ASR on the cut audio gives the output word timings.
- Place cuts inside a card/full-screen transition, where they are invisible. Otherwise blend 40% of the previous frame into the first frame after the cut.

## 3. Visual style (from the reference)
**Text.**
- Anton italic, ALL CAPS.
- Keywords: blue gradient fill, light top (BGR 255,225,190) → (255,150,70) → (250,95,30) at the bottom.
- Blue glow (BGR 255,95,25), additive: σ 0.05·size ×0.9 plus σ 0.18·size ×0.65.
- Other text: white, with white glow σ 0.10·size ×0.40.
- All text gets a dark shadow σ 0.06·size at 55%, offset +0.03·size.
- Blur glows at 1/4 resolution, on the text's ROI only.

**Sizes.**
| element | size |
|---|---|
| keyword | 150–180px |
| huge behind-head word | 420–480px |
| caption / small line | 60–76px |
| "3D"-type hero | 300px |

**Letter fly-in (signature move).**
- Each letter starts 0.25–0.6·size right and 0.45–0.9·size below its spot, rotated ±18–40°, at scale 1.6.
- It lands with easeOutBack 1.5 over 0.34s (stagger 0.035s, or 0.06–0.07 for huge words).
- Opacity uses easeOutCubic(2.2p). Motion blur is σ 0.10·size → 0.
- Once all letters land, the glow overshoots ×1.8 and settles back.
- Render each glyph once (PIL, italic shear), then warp it per frame into a local window.

**Small words.** Pop in over 0.22s: y +0.28·size → 0, blur → 0, letter stagger 0.012–0.045s.

**Exit.** 0.16s: fade, rise 0.18·size, blur.

**Groups.** Each group slowly scales 1 → 1.03 so nothing sits frozen.

**Blue band** (the "THE WEBSITE" move):
- A skewed band (BGR 245,110,40), 170px tall, with glow, wipes from left to right inside x 100–1250 over 0.28s (easeOutCubic).
- The white word flies in on top of it. On exit the band wipes away left to right.

**Graphic scene background.**
- Near-black (BGR 20,15,13) with a 48px dot grid.
- Soft blue glow top-left, magenta bottom-right, and a vignette.

**Cards.**
- Dark gradient fill, radius 30, 3px blue border (BGR 255,120,50) with glow σ22, drop shadow σ40.
- Card in: scale 0.88 → 1, rising 140px with easeOutBack, defocus blur 18 → 0. Card out: slides 900px left with blur (easeInCubic).
- A 3D card is perspective-warped with rotateY 55° → 10° (easeOutBack) and sways ±4°.

## 4. TikTok safe zone (1440x2560)
- Keep all text and cards inside x 100–1250, y 220–1920. Centre groups on x = 675.
- Head shots: keep text below the chin and never over the mouth. Use the chest band y 1660–1915. Darken a soft band behind it (−32%, Gaussian ±260px around y 1800) so text stays readable over moving hands.
- In graphic scenes, use this column:
  | element | y |
  |---|---|
  | title / big word | 300–700 |
  | card | 690–1230 |
  | caption | baseline ~1378 |
  | speaker card | 600x470 at (375, 1410), bottom 1880 |

## 5. Camera (never jerky)
- Warp the 0.75-downscaled source (1620x2880) once per frame with `warpAffine`.
  - Zoom about a fixed focal point: A = K·s, b = f·(1−s), with K = 1440/1620.
  - Focal point: face, around (707, 1500), for the hook. Chin, around (707, 1627), for emphasis zooms, so the chin stays put and the text band stays clear.
- Opening: zoom-out reveal 1.30 → 1.06 (easeOutQuint, 0.6s), then drift +0.03 (easeInOutSine).
- Emphasis: +0.14 to +0.15 (easeInOutCubic, about 0.4s), landing exactly on the stressed keyword.
- A soft punch on a slammed word: +0.025·sin(π·u) over 0.36s, never a step.
- **Speaker-into-card transition (signature):**
  - Interpolate the camera affine (A, b) and the rounded clip rect from full screen to the card (easeInOutCubic, about 0.46s). Corner radius goes 0 → 34 and the border fades in.
  - The card's camera maps a head-and-shoulders crop of the source (full width; source y from hair top to chin) into the card.
  - Reverse it to come back to full screen, ideally hiding a jump cut mid-motion.
- During graphic scenes, a global camera gc = 1 + 0.035·sin(π·u) over the whole scene, centred on (675, 1150). It returns to 1 so the transitions match.
- Grade: contrast ×1.07, saturation ×1.06, vignette −30%.

## 6. Scene recipes (reorder to fit the script)
1. **Hook head shot.** Zoom-out reveal, small words at the chest, then the first keyword. Once per video, a huge blue word goes behind the head (matte composited on top). Place it so the hair covers its bottom-centre; its top stays ≥ 300.
2. **Keyword + emphasis zoom.** Small line plus a big blue keyword at the chest, with an emphasis zoom on the chin focal point.
3. **Speaker into card → graphic scenes.** A caption above the speaker card follows the spoken phrase, word by word. One card per idea, swapping on its spoken word:
   - *Motion / easing:* a speed-graph card. A blue glowing curve draws itself, then morphs from a symmetric bell to a fast-attack speed ramp. Add a dashed yellow baseline, keyframe diamonds and an "EASE IN / EASE OUT" label. The big blue title flies in above it.
   - *Typography:* the blue band with the word, plus a card with a kinetic word ("TYPE": letters pop with easeOutBack, then wave), a blinking cursor, and "Aa" font-sample chips popping in.
   - *Infographic:* a 3D-tilted card with bars growing staggered (one green accent bar) and a donut ring drawing to a % with a live counter. The white title flies in.
   - *3D:* a glowing cube (translucent faces, glowing edges, floor shadow) springs in and spins faster on the word. The "HIỆU ỨNG" title flies in with a huge blue "3D" under it.
   - *Tool / UI / website:* a screenshot card with the blue band title, or several cards in 3D perspective.
4. **Card → full screen.** Return to the head shot for the conclusion. Small line, then a big white word, then the big blue final keyword on an emphasis zoom, then a small tail line.

Template timings from the 9.5s example (output seconds):
| time | beat |
|---|---|
| 0.10 | MỘT VIDEO |
| 0.64 | ĐẸP behind head |
| 1.80 | HÌNH ẢNH |
| 2.26–2.72 | shrink into card |
| 3.20 | CHUYỂN ĐỘNG |
| 3.92 | TYPOGRAPHY band |
| 4.98 | INFOGRAPHIC |
| 5.98 | cube |
| 6.40 | HIỆU ỨNG |
| 6.72 | 3D |
| 7.30–7.72 | grow back to full screen |
| 8.00 | NỘI DUNG |
| 8.60 | CUỐN HÚT |
| 8.96 | HƠN RẤT LÀ NHIỀU |

## 7. Sound (house pack SOUND_HAY_DAY.MP3, 18 clips)
Clip catalogue (pack seconds; pad −0.01/+0.03):
| id | time | sound |
|---|---|---|
| c00 | 0.15–0.24 | click |
| c01 | 0.58–0.91 | plop |
| c02 | 1.19–2.96 | boing chime |
| c03 | 3.20–3.41 | drum hit |
| c04 | 3.57–6.40 | typing |
| c05 | 6.64–6.83 | double tick |
| c06 | 7.01–7.42 | low thud |
| c07 | 7.64–7.80 | beep |
| c08 | 7.98–8.52 | sparkle |
| c09 | 8.81–9.36 | synth bass hit |
| c10 | 9.51–9.92 | thud |
| c11 | 10.12–11.79 | ka-ching |
| c12 | 11.96–12.23 | punchy hit |
| c13 | 12.52–13.00 | glockenspiel ding |
| c14 | 13.15–13.55 | thud |
| c15 | 13.81–14.31 | whoosh |
| c16 | 14.53–14.67 | rattle tick |
| c17 | 14.92–15.93 | big impact boom |

Role → clip:
| role | clip |
|---|---|
| boom | c17 |
| hit | c12 |
| synth | c09 |
| whack | c03 |
| pop | c01 |
| thud | c06 |
| whoosh | c15 |
| ding | c13 |
| money | c11 |
| typing | c04 (trim to ~1s) |
| click | c05 |

Placement rules:
- Sound every main keyword and every scene transition. In the example:
  - boom on ĐẸP and CUỐN HÚT (at most 2 per video)
  - hit on HÌNH ẢNH
  - synth on CHUYỂN ĐỘNG and 3D
  - whack on the TYPOGRAPHY band
  - pop on the infographic card
  - whoosh on the card shrink and the card grow
- Keep small words, captions and secondary elements silent. Never play the same clip twice in a row, and keep ≥ 0.5s between effects.
- Align each clip by its loudest point: start = visual time − peak − 0.03s.

Levels (the person wants SFX loud and clear, not buried under the voice):
- Voice: highpass 70 + compressor 2.5:1 + loudnorm I −14 / TP −1.5.
- Each SFX: set its RMS (−50ms…+100ms around its peak) to 1.4× the active-voice RMS, then apply the per-event dB. Cap each clip at peak 0.95.
- Sum, then `alimiter limit=0.89`. The result is about −12 to −13 LUFS.

Keep the event list (time, role, dB) in a separate mix script, so sound feedback only needs a remix and remux.

## 8. Delivery
- Concat the chunks, then mux: `ffmpeg -i vid.mp4 -i mix.wav -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart final.mp4`.
- Check a contact sheet of the final file (fps=5) for: text over the mouth, anything outside the safe zone, readability over hands, and transition smoothness.
- In the reply, list:
  - the cuts
  - the file mapping
  - the scenes and SFX placement
  - the font used (Anton substituted for the reference's paid font)
  - an offer to adjust timing, glow colour, zoom strength or SFX volume

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/motion-graphics/_assets/ — gồm: sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
