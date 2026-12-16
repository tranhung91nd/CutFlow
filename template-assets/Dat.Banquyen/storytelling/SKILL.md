---
name: "storytelling"
description: "Edit a vertical talking-head clip in the collage storytelling style: newspaper photo, red starburst cut-out, glowing kinetic words, grain and blind light, SFX, 2K."
---

# Storytelling (talking head, collage style)

Turns a raw vertical talking-head clip (tested on Vietnamese) into a fast TikTok/Reels "storytelling" edit modelled on the reference "05. storytelling": paper/collage scenes, a red-starburst cut-out of the speaker, huge lowercase words that slam in letter by letter and fly off, small white word-by-word subtitles at the bottom, eased zooms, and restrained SFX from the house pack. Text glows (pink gradient fill + additive glow), per the user's standard.

Output: 1440x2560 (2K vertical), 30fps, H.264 CRF 15, AAC 256k.

Files in this skill (when installed from the ZIP):
- `scripts/render_reference.py` – full working renderer from the first job (6.5s clip). Copy it and edit the timing/scene section; do not start from zero.
- `scripts/cut.py` – frame-aligned audio cutter with 8ms crossfades.
- `scripts/matte.py` – person matte per frame (u2net_human_seg + guided filter).
- `scripts/mix.py` – voice chain + SFX placement by peak + limiter.
- `assets/SOUND_HAY_DAY.MP3` – the house SFX pack (16.17s, 18 clips). If missing, it is also stored in the claude.ai Project as `sfx/SOUND_HAY_DAY.MP3.b64.txt`: `project_read` it, then `tr -d '\n\r ' < file | base64 -d > SOUND_HAY_DAY.MP3`.

## 0. Workflow
1. One line saying what you will do, then a task list: analyse → cut voice → renderer → stills check → full render → mix → check → send.
2. Map attachments in order (video 1 = first attached). The raw talking head is usually the 4K clip; the reference is the long one. State the mapping in the reply.
3. If a reference is given: contact sheet `fps=1,scale=180:-1,tile=10x5`, then 10fps tiles (`-ss X -t 3.2 -vf fps=10,scale=144:-1,tile=8x4`) of 4–5 segments to study motion.
4. SFX: use the pack from assets or the Project doc (above). Only ask the user if neither exists.
5. Render test stills (with the safe-zone rectangle drawn) before the full render. Fix, then render. Render in the background and wait with `while kill -0 PID; do sleep 10; done`.
6. Deliver the mp4 with SendUserFile + short summary (cuts, scene table, SFX table, font substitution).

## 1. Tooling (cloud sandbox: PyPI may be blocked, GitHub releases work)
- ASR: sherpa-onnx static `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2` + `.../asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2`. Run `sherpa-onnx-offline --tokens= --encoder=encoder-epoch-12-avg-8.onnx --decoder=decoder-epoch-12-avg-8.onnx --joiner=joiner-epoch-12-avg-8.onnx file16k.wav` (all four flags are required). Join tokens without a leading space into words. Real word start ≈ timestamp + 0.10s; show text at timestamp + 0.06s.
- Matte: `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx`, 320 input, ImageNet norm, on 1080x1920 frames, guidedFilter(8, 1e-2·255²), `clip((m-0.15)/0.7)`. Compute all frames in the background at the start (≈0.1s/frame). The decoded frame count can be one less than duration×fps — clamp source indices to the real matte count.
- Face position: grab a frame at 540x960 with `drawgrid=w=54:h=96`, read head top, chin, face centre; ×2.667 for output coords.
- Fonts: Helvetica Neue is preferred but usually missing → Inter Display Black (big words), Inter SemiBold (subtitles), Inter Bold (pill), Lora Variable `set_variation_by_name('Bold')` for the newspaper serif. Tell the user about the substitution.

## 2. Cutting
- RMS 20ms, threshold max−32dB; shorten pauses >150ms.
- Remove fillers ("ấy", "ờ", repeats): test 3–4 boundary pairs in 1-frame steps, re-run ASR on each cut, keep the one where the filler is gone and neighbours stay intact (ASR can also drop a real word – check the full text).
- Same (start_frame, end_frame) list for video and audio. If the clip ends right on the last word, extend the picture ~0.4s by ping-ponging the last 12 source frames while audio is silent.

## 3. Look (from the reference)
- **Grain** every frame (normal noise at half res, ±0.022).
- **Window-blind light**: diagonal soft stripes (period ≈210px, angle ≈40°, drifting 60px/s), multiply 1−a·mask; a = 0.20 on paper, 0.12 on red, 0.07 on head shots.
- Head shots: contrast ×1.07, saturation ×1.06, vignette −30% corners.
- **Big words**: lowercase, Inter Display Black, tracking −0.035em, 230px (top keyword), 380–640px (behind-head word). Fill = vertical gradient (255,236,252)→(255,120,232)@55%→(214,70,255)@95%; glow (255,50,215) additive σ0.045·size×0.8 + σ0.16·size×0.55; shadow σ0.05·size 35%.
  - In: letter stagger 0.04–0.06s, 0.34s each: opacity, y +0.35·size→0, scale 1.25→1 easeOutBack(1.6), blur 0.09·size→0. Glow overshoots ×1.8 then settles.
  - Out (like "cabeça"/"legal" in the reference): letters stagger 0.025s, 0.22s easeInCubic: up 0.5·size, blur +0.12·size, fade.
  - Group slowly scales 1→1.035 (easeInOutSine) while on screen.
- **Small subtitles**: Inter SemiBold 62px white, glow σ0.12·size 55%, black shadow σ0.10·size 55%, centred x=675, baseline y≈1880. Each word fades/rises in on its spoken time (0.22s easeOutCubic). One phrase chunk at a time; hard-switch chunks (no overlap). On light paper add a soft dark band (−45%, Gaussian ±120px) behind them.
- **Final pill**: (255,60,205), radius 22% of height, wipes from left 0.28s, text fades in 0.08s later, pink glow.
- **Marker strokes**: red (215,25,45) 12–13px with soft red glow, drawn progressively (easeInOutCubic): hand-drawn ellipse around the face (start 110°, sweep 400°, slightly spiralling, rotated −12°), wobbly underline under a headline word.
- Placement: big words in the top band (y 220–700) above the head, subtitles under the chin. Never over the mouth: compute the mouth's output y at the current zoom and keep the pill/subtitle top below it.

## 4. Safe zone (1440x2560)
All text/cards inside x 100–1250, y 220–1920; centre groups on x = 675.

## 5. Camera
- Source pre-scaled to 1620x2880 (INTER_AREA), one `warpAffine` per frame, BORDER_REFLECT. `out = K·s·(P − F/K) + D`, K = 1440/1620, F = focal in zoom-1 output coords.
- Every zoom/focal value is keyframed with easing (no linear moves):
  - Opening reveal 1.32→1.06 easeOutQuint over 0.85s, then drift 1.06→1.09 easeInOutSine.
  - After a flash: 1.15→1.06 easeOutQuint.
  - Emphasis: 1.07→1.25 easeInOutCubic over 0.45s landing on the stressed word. Move the focal point up to the head top (y≈760) at the same time so the head stays low and the top band stays free for the behind-head word. Keep ≤1.27 so the mouth stays above the bottom subtitle.
  - Final zoom-out to ~1.12 easeOutQuint.
  - Scene cameras on composed graphics: paper 1.0→1.10 easeInOutSine; red scene 1.0→1.03, then a punch to 1.10 easeOutCubic in 0.26s on the keyword.

## 6. Scenes (reorder to the script; one scene every 1–3s like the reference)
1. **Hook head shot** – zoom-out reveal, subtitles, top keyword in glow + glowing squiggle underline.
2. **Newspaper photo** (for "back then / it used to take…"):
   - Procedural paper: (236,231,220) + fine noise + fibre noise, masthead + double rule, 3 columns of small Lora text (Vietnamese filler words), right-side light falloff.
   - Transition in 0.36s easeInOutCubic: the live head frame shrinks to scale 0.54, rotates −2.5°, moves to (675,1135), its crop tightens to y 450–2400, and it fades to B&W/sepia with contrast 1.18 and a faint halftone; drop shadow on the paper.
   - Red marker circle around the face (0.45s), serif headline typed at 0.042s/char (Lora Bold 104px, ink), red underline under the key word when it is spoken.
3. **Red starburst cut-out** (for the turn: "nhưng kể từ khi có…"):
   - Red cloth background (0.78,0.07,0.14) with two moving sine shading bands.
   - Yellow 13-point starburst (outer ≈820 ±12% jitter, inner ≈470) pops with easeOutBack(1.9) in 0.42s and rotates 0.25 rad/s.
   - Speaker matted, B&W, scale 0.85, face at (675,1480), with soft offset shadow. Small words above ("kể từ khi có") 96px, huge keyword (e.g. "AI", 640px) BEHIND the head (draw word, then composite the cut-out on top).
4. **Head shot with behind-head word** – invert-flash entry, top keyword in/out, then emphasis zoom + small white word ("thay") above a huge glowing word ("đổi") behind the hair: draw text, then `fr = fr*(1−m) + base*m` with the warped matte; baseline so the hair covers only the bottom ~10% of the letters.
5. **Closing** – zoom out, pink pill with the last phrase.
Other reference scenes to use on longer scripts: folder/archive tabs on a green cutting mat with ID cards sliding and a cursor clicking; corkboard with polaroids, red pins and strings, torn-paper sticker title; photo grid collage; stacked huge words on red/white torn strips; split-face (then vs now) on a starburst.

## 7. Transitions
- Head → newspaper: the shrink-to-photo move above (no cut).
- **Vertical whip** (into the red scene): 3 frames out (−900px easeIn), 6 in (+900→0 easeOutCubic), 7-sample motion blur.
- **Invert flash** (back to the head): frame before ×1.25+0.08; first frame washed negative (1−img)·0.75+0.25, zoom 1.06, blur σ6; second frame 45% negative blend.

## 8. SFX (house pack SOUND_HAY_DAY.MP3)
Clip times (seconds in the pack, pad −0.01/+0.03): c00 0.15–0.24 click · c01 0.58–0.91 plop · c02 1.19–2.96 boing chime · c03 3.20–3.41 drum hit · c04 3.57–6.40 typing · c05 6.64–6.83 double tick · c06 7.01–7.42 low thud · c07 7.64–7.80 beep · c08 7.98–8.52 sparkle · c09 8.81–9.36 synth bass hit · c10 9.51–9.92 thud · c11 10.12–11.79 ka-ching · c12 11.96–12.23 punchy hit · c13 12.52–13.00 ding · c14 13.15–13.55 thud · c15 13.81–14.31 whoosh · c16 14.53–14.67 rattle · c17 14.92–15.93 big boom.

Placement used in this style:
| visual | clip | gain |
|---|---|---|
| first top keyword | c12 | 0 dB |
| typewriter headline | c04 trimmed 0.85s, 80ms fade | −4 dB |
| whip into red scene | c15 | 0 |
| keyword behind cut-out ("AI") | c09 | +1 |
| invert flash | c08 | −2 |
| second top keyword | c03 | 0 |
| behind-head emphasis word | c17 | +1 |

Rules: sound only big keywords, scene changes, the typewriter and the closing emphasis; leave subtitles, pill, marker strokes silent. Never the same clip twice in a row; ≤1 whoosh per 10s; c17 at most twice per video; ≥0.5s between effects (typing bed excepted). Align each clip by its loudest point: start = visual − peak − 0.03s.
Levels: voice highpass 70Hz + compressor 2.5:1 + loudnorm I=−14 TP=−1.5; each SFX scaled to RMS(−50..+100ms around peak) = 1.25× active-voice RMS, then the gain above, peak cap 0.95; sum → `alimiter limit=0.89` (≈ −12 to −14 LUFS). Keep events in `mix.py` so sound changes only need a remix + remux (`-c:v copy`).

## 9. Delivery
- Mux `ffmpeg -i video.mp4 -i mix.wav -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart`.
- Check a contact sheet (fps=5) for text over the mouth, safe zone, legibility, transition frames.
- Reply: mapping of files, cuts, scene table, SFX table, font substitution, offer to tweak timing/positions/glow.
- Speed: ≈1.2s/frame on 2 CPUs (195 frames ≈ 4 min).

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/storytelling/_assets/ — gồm: sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
