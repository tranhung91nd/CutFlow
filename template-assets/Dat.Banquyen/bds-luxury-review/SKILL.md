---
name: "bds-luxury-review"
description: "Dựng video TikTok dọc review bất động sản sang trọng (nhà mẫu, căn hộ) từ clip talking-head + B-roll: chữ trong suốt nhấp nháy kiểu \"DỄ SỞ HỮU NHẤT\", chữ sau đầu, khung xanh ngọc, cảnh mặt bằng, zoom ease, SFX, 2K."
---

# BĐS Luxury Review

This skill turns a raw vertical real-estate tour clip (a presenter talking in a show flat, plus walking B-roll, with Vietnamese voice) into a luxury TikTok edit. The style is copied from the reference "Phối Trần BĐS" video.

The look combines four things:
- talking-head shots with a small word line plus a large **transparent keyword**;
- keywords placed behind the presenter's head;
- emerald-green lower-half panels over the B-roll;
- a custom cream "floor-plan card" scene.

Output: 1440x2560 (2K vertical), 30fps, H.264 CRF 15, AAC 256k.

**Bundled files** (in the ZIP version: bds-luxury-review.zip)
- `scripts/words.py`: converts sherpa-onnx JSON into a word list (`start end word`).
- `scripts/cut.py`: removes the pause and filler ranges you pass it. It writes `segs.json`, `cut_voice.wav` (with 8ms crossfades) and `cut16.wav` for re-running ASR.
- `scripts/matte.py`: builds person mattes (u2net_human_seg plus guided filter), only for the time windows that have behind-head text.
- `scripts/render.py`: the full renderer, a worked example of a 40s Parc Régent show-flat tour. Copy it into the work dir, then edit only `GROUPS`, `CAM`, `WHIP`, `LEAKS`, `PANELS`, `GS0/GS1`, `graphic()` and `make_card()`.
- `scripts/mix.py`: voice processing and SFX mix. Edit `EVENTS` and `VID_DUR`.
- `assets/SOUND_HAY_DAY.MP3`: the house SFX pack. If it is missing, the claude.ai Project doc `sfx/SOUND_HAY_DAY.MP3.b64.txt` holds it: `tr -d ' \n\r' < f | base64 -d > SOUND_HAY_DAY.MP3`.
- `assets/fonts/`: Montserrat (variable, upright and italic) and Dancing Script (both SIL OFL).
- `references/`: the style reference, zooms of the transparent keywords, the keyword entry flicker, the graphic-scene transition, and example stills and output.

If the scripts are missing, rebuild them from this spec. Structure: a numpy/OpenCV renderer that pipes raw RGB frames to ffmpeg, with text units pre-rendered with PIL and composited per frame.

## 0. Workflow
1. Say in one line what you will do. Make a task list: analyse/transcribe → plan text/scene/zoom/SFX → render → check & send.
2. **Map files.** The raw clip is the one with continuous speech and an unedited phone-camera look. The reference is the one that is already edited. State the mapping in the reply.
3. **Work dir.** `mkdir -p work/{src,ref,matte,fonts}`. Copy the clip to `src/v1.mp4` and the fonts to `fonts/`.
4. **ASR** (§1), then cut (§2), then a gridded proxy contact sheet of the cut (§2), then plan the timeline (§3–§7).
5. Run `matte.py` in the background while you write `GROUPS`/`CAM`.
6. **Test stills.** Run `python3 render.py stills t1 t2 …` at every keyword, panel and graphic beat, tile them into a sheet, check it, and fix the layout. The red rectangle is the TikTok safe zone (x .06–.86, y .08–.80).
7. **Full render** in the background: `python3 render.py full`, at about 5 fps on 2 CPUs. Then `python3 mix.py`, then mux: `ffmpeg -i video_noaudio.mp4 -i mix.wav -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart OUT.mp4`.
8. **QC.** Make a contact sheet of the output (`fps=3,scale=150:-1,tile=20x6`) plus a 30fps crop of one keyword entry. Check loudness with `ebur128`; aim for about −13 to −14 LUFS.
9. **Deliver** with SendUserFile and a short Vietnamese summary covering: the cuts, the scene/text list, the SFX placement, and anything unsure (project and developer names). Offer to adjust.

## 1. Tooling (cloud sandbox: pip is blocked, GitHub releases work)
- **ASR.** Download `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2` and `…/releases/download/asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2`. Run `bin/sherpa-onnx-offline --tokens= --encoder=encoder-epoch-12-avg-8.onnx --decoder=… --joiner=… --num-threads=2 audio16k.wav`, then `words.py`. Text appears at timestamp + 0.06s; the real word start is timestamp + 0.10s.
- **ASR mistakes.** It mishears names, for example "Parc Régent" came out as "LEBARK". Read project names off signage in frames (crop at full resolution). If a developer or project name is unsure, do not display it, and say so in the reply.
- **Matte.** `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx` with onnxruntime. Needs `cv2.ximgproc`.
- **Fonts.** If `assets/fonts` is missing, use `git clone --depth 1 --filter=blob:none --sparse https://github.com/google/fonts.git` with `sparse-checkout set ofl/montserrat ofl/dancingscript`. raw.githubusercontent.com is blocked. Montserrat is a variable font: set the weight with `font.set_variation_by_axes([wght])`, not by name.

## 2. Cut and positions
- **Pauses and fillers.** Compute RMS in 20ms windows. Cut "ờ/ừm" fillers and pauses longer than ~0.5s. Keep natural breaths, and keep walking B-roll pauses because they are visual. Then re-run ASR on `cut16.wav` and use the cut-timeline word times from then on.
- **Proxy.** Build the proxy with `trim`+`concat` at 360x640. Detect hard cuts with `scdet=threshold=8,metadata=print:file=sc.txt`; source hard cuts are good spots for transitions.
- **Head positions.** Use frames with `drawgrid` at the key beats. Note the head top (usually y≈.24–.27 for a full-body walk-and-talk), the face centre (zoom focal point) and the free space for text.

## 3. Text system (`GROUPS`)
Each group is `G(t_out, line(y, cx, [(text, appear_t), …], kind, behind=False, maxw=.74, size=None), …)`.
- Small words appear one at a time, at their ASR time.
- Lines auto-fit `maxw` and are clamped inside x .06–.86.
- Use `#COUNT111` as a text item for a number counter.

**Kinds**
- `small` (Montserrat Medium 64, white, soft glow plus dark shadow): the lead-in line, lowercase.
- `bold` (ExtraBold 128, white glow): lowercase phrases ("thiết kế", "cất vào nhà").
- `gloss`: the **transparent keyword** (big CAPS).
  - It is converted automatically into kind `trans`. All the words of the line merge into ONE unit that appears at the first word's time.
  - Fill = inverse-luminance blend, no glow. With `L` the background luminance: `col = NAVY(26,46,84) + (LIGHT(224,232,246) − NAVY) · (1−L)^1.1 + (bg − L)·0.45`.
  - Result: dark navy over light walls, light blue-white over hair or dark clothes, and fabric texture showing through. This matches "DỄ SỞ HỮU NHẤT" and "NHẬN NHÀ" in the reference.
  - Size 176, ExtraBold, maxw ≥ .80.
- `script` (Dancing Script Bold 104, white glow) and `italic` (Montserrat Italic ExtraBold 118, mint glow): used only on the emerald panels, script line above, italic CAPS keyword below.
- `sdark`, `dark`, `label`: for the cream graphic scene (emerald script title, emerald metallic counter, grey label).

**Animation, standard units (small/bold/script/italic)**
- Soft left-to-right wipe (0.34s), fade-in (0.22s), slide up from 0.30·size and blur from 0.11·size to 0, all easeOutCubic.
- Big kinds also pop from scale 1.16 to 1 with easeOutBack.
- Idle: scale up +3.5% over the group's life (easeInOutSine).
- Exit (last 0.26s): fade, rise 0.35·size, blur.

**Animation, transparent keyword (`trans`), copied frame by frame from the reference**
- The whole phrase pops in at once with a flicker. Per-frame visibility for the first 6 frames is `[1,1,0,1,0,1]`.
- At the same time it drops from −0.11·size to 0 over 0.14s.
- It holds perfectly still: no zoom, no glow.
- Exit (last 0.2s): fade, drift up 0.18·size and right 0.14·size, blur 0.06·size.

**Layouts (y = line centre, as a fraction of H)**
- Chest (presenter mid-shot): small .598, big .655.
- Above the head (full-body walk-and-talk, head top ≈ .25): small .12, big .178, optional third line .232.
- **Behind the head**: big keyword at y .262 with `behind=True`, so the hair covers the lower middle of the letters. Small label at .19, cx .30. Use it for the project name and one hero keyword.
- Panel: script .578, italic .640, small .692.
- B-roll interior: small .44, big .496.
- Move the small line off-centre (cx .36–.40) for a stair-step layout like the reference.

**Content rules.** Use the words actually spoken, lowercase for small lines, and roughly 1 big keyword per 2–3 s. Pick keywords that sell: area, rooms, "rộng rãi", the project name, amenities. Numbers from signage (area, PN/WC) may go on graphics.

## 4. Scenes
- **Footage** gets a grade LUT (contrast 1.07, highlight roll-off above .78, warm: R×1.015, B×.965) and a soft vignette (corners about −16%).
- **Emerald panel** (`PANELS`), for B-roll stretches (camera pans and walking between rooms):
  - It covers y .36→1, with alpha 0→.62 at .50 and .86 at .60.
  - Colour gradient (16,118,86)→(3,42,30), faint tower silhouettes with window grids, digital-rain streaks, and 55 glowing particles rising with a twinkle.
  - In: slide up 160px with easeOutCubic over 0.38s. Out: 0.3s fade.
- **Custom floor-plan scene** (`GS0–GS1`, about 3s, while the voice talks about area or layout):
  - Background: cream gradient (247,243,236)→(226,217,202) with blurred diagonal window-blind shadows.
  - Card: a still frame crop of the floor-plan sign, with a white 12px border, 44px radius and drop shadow. It rises from +900px, scales .86→1 and rotates −6°→0 (easeOutCubic 0.75s), then floats gently.
  - Emerald script title at y .118.
  - Three emerald pill chips (rooms) pop in with easeOutBack, 0.2s apart, at y .668.
  - Label "lên đến" at .722.
  - Emerald metallic counter from 0 to the area (easeOutCubic 0.9s) at .772.
  - Scene camera: settles from 1.12 to 1.0, slow push to 1.03, then pushes in from 1.03 to 1.15 just before exiting.
- **Transitions**
  - Light leak (warm orange/cream blobs, screen blend, 0.14s rise and 0.45s decay) at the start, in and out of the graphic scene, and at source hard cuts into the hero B-roll.
  - One horizontal whip (−950px easeIn over 0.1s, then +950→0 easeOut over 0.2s, with horizontal motion blur) when moving to the next room.
  - Into the graphic scene, the footage pushes from 1.03 to 1.24 with easeIn over 0.25s, under the leak.

## 5. Zoom (`CAM`)
Keys are `(t, scale, fx, fy, ease)`, where fx and fy are in source-normalised coordinates. `'cut'` jumps to the new key, which is used at jump cuts and source cuts. Scale is always ≥ 1, applied with an affine cubic warp (sub-pixel), so there is no jitter.

| Moment | Move |
|---|---|
| Opening | 1.30 → 1.06, outQuint 0.85s |
| Idle | drift ±0.03–0.05, inOutSine |
| Emphasis | push to 1.20–1.25 on the face, inOutCubic 0.5–0.65s, then ease back |
| Spacious words ("rộng rãi", "tiền sảnh", "phòng khách") | zoom OUT 1.13–1.16 → 1.0–1.02, inOutCubic 0.6s (reveal) |
| Behind-head keyword | ease out to about 1.02 so the word clears the head top |
| Each jump cut | punch to a new scale (1.08 ↔ 1.16) to hide the cut |
| Ending | 0.6s freeze tail (`FREEZE=20` frames) with a continuing slow push |

## 6. SFX (`mix.py`)
Pack catalogue (start–end in seconds inside SOUND_HAY_DAY.MP3):

| Clip | Range | Sound |
|---|---|---|
| c00 | .15–.24 | tick |
| c01 | .58–.91 | pop |
| c02 | 1.19–2.96 | riser |
| c03 | 3.20–3.41 | drum hit |
| c05 | 6.64–6.83 | double tick |
| c06 | 7.01–7.42 | thud |
| c07 | 7.64–7.80 | click |
| c08 | 7.98–8.52 | sparkle |
| c09 | 8.81–9.36 | synth hit |
| c10 | 9.51–9.92 | soft thud |
| c11 | 10.12–11.79 | swish + ka-ching |
| c12 | 11.96–12.23 | punchy hit |
| c13 | 12.52–13.00 | ding |
| c14 | 13.15–13.55 | thud |
| c15 | 13.81–14.31 | whoosh |
| c16 | 14.53–14.67 | rattle |
| c17 | 14.92–15.93 | boom |

**Placement**
- Align the clip's peak to the frame where the keyword pops.
- Big keywords rotate c03 → c17 → c12 → c09; keep c17 for the hero name and the final line.
- c08 sparkle on light leaks, c06 on the card landing, c05 on the chips, c11 on the area counter landing, c15 whoosh only for the opening and the whip (at most 2).
- Never use the same clip twice in a row. Aim for about 0.5–0.6 events per second.

**Levels**
- Voice chain: `highpass=70, acompressor ratio 2.5 thr −20dB, loudnorm I=−14`.
- Each SFX gain = **1.4 × active-voice RMS** (peak window), so the effects stay loud and clear above the voice.
- `alimiter 0.89` on the mix.

## 7. Gotchas
- `make_unit` gradients: broadcast `col[:, None, :]` to (h, w, 3).
- When the clip has very bright windows, white small text relies on its dark shadow. Keep `sha` at ≥ .5.
- Keep big text width at ≤ .80W so it stays clear of the TikTok right-side icons.
- A swapped SFX pack or a level change only needs `mix.py` plus a remux, not a re-render.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/bds-luxury-review/_assets/ — gồm: sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
