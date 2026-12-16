---
name: "talking-head-v1"
description: "Edit a vertical talking-head video in the neon-glow TikTok style: cut stumbles, glowing text per word, text behind head, zoom, graphic scenes, SFX, 2K export."
---

# Talking Head ver 1

Turns a raw vertical talking-head clip (any language, tested on Vietnamese) into a TikTok/Reels edit styled after the "Before/After" neon reference: glowing pink text synced word by word to the voice, occasional text behind the head, smooth eased zooms, full-screen graphic scenes, inserted B-roll cards, and restrained, varied SFX. Output is 1440x2560 (2K vertical), 30fps, H.264 CRF 15, AAC 256k.

Inputs: the talking-head video, optionally an SFX pack (one audio file with many sounds separated by silence), optionally a reference video, B-roll videos/images to insert, and a font file.

## 0. Workflow
1. Say in one line what you will do, then create a task list: cut voice → build renderer → render + mix → check frames.
2. If a reference video is given, analyse it first: contact sheet with `ffmpeg -vf "fps=4,scale=240:-1,tile=8x4"`, then crop the content area at 10fps to study the text animation frame by frame.
3. If the user numbers attached files ("video 2", "ảnh 5"), map the numbers in attachment order (main video = 1). Make a contact sheet of every insert to pick its best moment. State your mapping in the reply so the user can correct it.
4. Render test stills at key moments with a safe-zone rectangle overlaid before the full render. Fix layout, then render everything.
5. Deliver the mp4 with SendUserFile, plus a short summary: what was cut, the scene list, and the font used.

## 1. Tooling (cloud sandbox: PyPI may be blocked, GitHub releases work)
- ASR + word timestamps: sherpa-onnx static binaries `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2`.
  - Vietnamese model: `.../releases/download/asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2`, run with `sherpa-onnx-offline --tokens --encoder --decoder --joiner`. It gives token timestamps; join tokens that have no leading space into words.
  - Text cross-check: `sherpa-onnx-whisper-medium` (int8) with `--whisper-language=vi`. Use it to fix brand words such as "ChatGPT" and "editor".
  - Zipformer timestamps run about 0.10s early: actual word start = timestamp + 0.10. Make the text appear at timestamp + 0.06.
- SFX labelling: `.../releases/download/audio-tagging-models/sherpa-onnx-ced-base-audio-tagging-2024-04-19.tar.bz2` with `sherpa-onnx-offline-audio-tagging`. Use it to name each clip in the pack (whoosh, typing, ding, boom, pop...).
- Person matte (text/element behind head): `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx` (320 input, ImageNet norm) on a half-res frame, refined with `cv2.ximgproc.guidedFilter(guide, mask, 8, 1e-2*255*255)`, then `clip((m-0.15)/0.7)`. Save as PNG per source frame, and only compute frames where something sits behind the head. BiRefNet runs out of memory with 7GB RAM, so don't use it.
- Python: numpy, opencv, PIL, onnxruntime. Pipe raw BGR frames into ffmpeg.
- To wait for a background render, poll its PID with `kill -0 <pid>`. `pgrep -f` matches the waiting shell's own command line and never ends.

## 2. Cutting stumbles and repeats
- Find pauses from an RMS envelope (20ms windows, threshold = max − 32 dB). Shorten pauses longer than 150ms to about 60ms of tail.
- Find fillers and stumbles ("ấy/ý", repeated words) from the ASR. Confirm each cut by re-running ASR on audio windows around it, moving the boundary in 30–40ms steps until the filler disappears and the next word stays intact.
- Cut on frame boundaries (multiples of 1/30s) and keep a list of (src_start_frame, src_end_frame) segments. Use the same list for video and audio. Join audio with 8ms crossfades.
- After cutting, re-run ASR on the cut audio: the transcript must be clean, and its timestamps become the output word timings.
- Hide jump cuts with a transition (invert flash, defocus or whip) or a scene change. Ideally put cuts inside B-roll or graphic scenes, where they are invisible. When a cut has to stay inside a head scene, blend 40% of the previous frame into the first new frame.

## 3. Visual style
**Font.** Main font: Helvetica Neue. If it is unavailable, use Inter Display and tell the user.
- Big words: ExtraBold, tracking −0.025em, 210–250px. Behind-head words are 380–560px, auto-shrunk so they fit 1050px wide.
- Small words: SemiBold, 54–66px. Labels: Medium.
- Hierarchy: 1 big glowing keyword per beat, with small white words around it (above-left, below-right), like "Không biết anh em / **Editor** / suy nghĩ sao?".

**Colours.**
- Big word fill: vertical gradient (255,236,252) top 0–30% → (255,120,232) at 55% → (214,70,255) at 95%.
- Glow: (255,50,215), additive. Two blurs of the alpha: σ = 0.045·size ×0.8 plus σ = 0.16·size ×0.55. Add a soft dark shadow σ = 0.05·size at 35%.
- Small text: white, white glow σ = 0.12·size at 55%, black shadow σ = 0.10·size at 55%.
- Accent pill: (255,60,205), corner radius 22% of its height.

**Text animation** (all eased, After Effects ease-in/out feel).
- Small words appear exactly at the spoken word: over 0.22s, opacity 0→1, y +0.25·size→0, blur 0.06·size→0 (easeOutCubic).
- Big word, letter by letter (stagger 0.03–0.05s, 0.32–0.36s each): opacity, y +0.35·size→0, scale 1.25→1 (easeOutBack 1.6), blur 0.09·size→0. The glow overshoots to 1.8× and settles to 1×.
- Pill highlight: the box wipes from the left over 0.28s (easeOutCubic), then its text fades in 0.08s later.
- Squiggle underline: a glowing line that ends in a heartbeat zig-zag, drawn progressively over about 0.42s (easeInOutCubic). Core (255,225,250); glow blurs σ7 ×1.6 and σ22 ×1.2.
- Strike-through (for "không cần X nữa"): a red-glow line drawn across the big word over 0.3s.
- Each text group slowly scales 1.0→1.035 through the scene (easeInOutSine) so nothing sits frozen.
- Typewriter heading (graphic scenes): 0.045s per character. The newest characters start blue (80,165,255) and fade to white over 0.35s.

**Placement.**
- Text goes at chest level, always below the chin. Compute the chin's output position at the current zoom and never put text over the mouth.
- About once every 15–20s: one huge word or an illustration card goes behind the head. Draw it onto the frame, then composite the matted person on top (`fr = fr*(1-m) + base*m`) and draw the front text after.
- Position the behind-head element so the hair covers only the bottom-centre of it and the word stays readable. Its cap top must still be inside the safe zone.

## 4. TikTok safe zone (1440x2560)
Keep every text, icon and card inside x 100–1250, y 220–1920 (from 1080x1920 margins: top 160, bottom 480, right 140, left 75). Centre groups on x = 675, not 720, because the right column holds the action buttons. Check stills with this rectangle drawn on them. With camera zoom in graphic scenes, compute the zoomed extents and keep them inside too.

## 5. Camera and zoom (never jerky)
- Warp the 4K source with one `warpAffine`. Pre-downscale it with INTER_AREA to 0.75 first, then use INTER_LINEAR with BORDER_REFLECT. Zoom is about a focal point that stays fixed: `M = T(K*fx, K*fy) @ S(K*s) @ T(-fx, -fy)`, with K = 1440/2160.
- Zoom values are interpolated per frame between keyframes with easing:
  - Default push-in 1.00→1.07 (easeInOutSine).
  - Emphasis zoom-in on the face, 1.04→1.40 over about 0.7s (easeInOutCubic), timed to land on the stressed word.
  - Zoom-out reveal 1.30→1.07 (easeOutQuint) at the start of a scene with a big keyword.
- Light grade: contrast ×1.07, saturation ×1.06, soft vignette (−30% at the corners).

## 6. Transitions
- **Invert flash** (hides a jump cut): the frame before is brightened ×1.25+0.08. The first new frame is a washed negative (1−img)·0.75+0.25, zoomed 1.06 and defocused; the second frame is a 45% blend.
- **Defocus out/in**: blur ramps σ 0→34–40 with dim to 0.8 over 0.11–0.13s, then back over 0.16–0.17s. Do the blur at 1/4 resolution.
- **Vertical whip**: 3 frames out (shift up to −900px, easeIn) and 6 frames in (from +900px, easeOutCubic), with 7-sample motion blur proportional to velocity.
- **Head → B-roll**: the sharp head dissolves into its own heavily blurred background over 0.25s while the first card slides in.

## 7. Scene recipes (reorder to fit the script)
1. **Hook head shot**: small words + big keyword glow + small tail words.
2. **Head shot + illustration card behind the head**: a glass card (dark fill 62%, neon pink 5px border with glow, radius 44) rising from behind the hair with easeOutBack. Inside it: app header, a typed prompt, a progress % counting up in green (90,255,150), and a gradient progress bar plus mini timeline tracks growing. The keyword text stays at the chest.
3. **Emphasis**: zoom to the face, huge word behind the head, small words + squiggle at the chest.
4. **Whip in + zoom out**: small line, pink pill, big keyword.
5. **Full-screen graphic** ("what you used to do manually", "for every industry"):
   - Dark background (10,9,18) with blurred blue (bottom-left), magenta (bottom-right) and violet (top) blobs, moving with 40% parallax.
   - Typewriter heading, then a 2x2 grid of glossy app icons (300px: gradient tile, top gloss, white symbol such as Aa, image, sparkles, waveform, mic, house, bottle or car, coloured glow). Each icon flies in from a bottom corner with motion blur exactly on its spoken word, and a label fades in.
   - Camera drifts 18% toward the newest icon and zooms 1.00→1.15. All icons pulse (scale +9%, sine) on the closing rhetorical question.
6. **Solution scene**:
   - Background: the speaker blurred heavily and darkened to 55%, plus blue/magenta glows.
   - A rounded phone frame (about 690x1226, white 55% border, shadow, blue glow) plays the live speaker, scaling 0.78→1 and floating ±6px.
   - Small line + big brand word above it.
   - iOS-style white notification cards drop in one by one (easeOutBack, y −140→0, scale 0.86→1), stacked 220px apart over the frame. The frame dims to 0.8.
7. **B-roll card montage** (when the speaker lists video types, industries or examples):
   - Background: the speaker's own frame, blurred and darkened to 50%, with glows.
   - Each insert plays muted in a 700x1244 rounded card (radius 56, white 60% border, shadow, pink glow), centred at (675, 1230). Inside the card the clip slowly pushes in 1.00→1.05.
   - Card in: from x+1050, scale 0.9→1, easeOutCubic 0.42s, 4-sample motion blur. Previous card out: x−380, scale 1→0.8, fade and blur.
   - A big glowing label at the top (y about 300) changes with each card on its spoken word, and small words sit under the card.
   - Use each insert's best 1–2s (pick from the contact sheet). An item with no footage gets a graphic card instead (dark background + glossy icon).
8. **Screenshot / UI walkthrough** (when the speaker mentions a tool, panel or settings):
   - The screenshot rises as a rounded card on the dark background.
   - The camera then zooms into each region exactly when it is named, using panel-coordinate keyframes (easeInOutCubic, scale capped at about 2× so UI text stays sharp).
   - On each region: a glowing pink ellipse drawn progressively (0.45s, gentle pulse) plus a big label at the top.
   - Add one small animation per idea: colour swatches popping for colour, a rule-of-thirds grid drawing for layout, "Aa" samples in 3 fonts for typography, a cursor dragging a slider with a click ripple for "edit directly".
   - Zoom back out to the full screenshot at the end.
9. **Customer thanks** (orders, testimonials):
   - The client's profile screenshot appears as a card, sharpened and upscaled to 1060px wide.
   - "Đơn order mới" notification cards drop in under it.
   - Then a card montage of the client videos, each with a pink pill caption and a big "Cảm ơn" label at the top.
   - Point out in the reply any personal data visible in the screenshot, such as phone numbers, and offer to blur it.
10. **Closing CTA**: zoom-out reveal, small line, big keyword (e.g. Comment "Skill"), a white comment bubble at the top typing the keyword, and a pill.

Rendering speed with 2 CPUs is about 0.45–0.6s per frame.

## 8. Sound effects (restrained and varied)
- Split the pack at digital silence into clips, then label them with audio tagging.
- **Density:** about 0.6 SFX per second at most, which is roughly 24 in a 40s video. Keep at least 0.5s between two effects; the typing bed is the only exception.
- **Sound only the beats that matter:**
  - every big keyword
  - scene changes
  - the first card of a montage, and every second card after it
  - the main highlight in a UI walkthrough
  - one notification out of a stacked series
  - the CTA
- **Leave silent:** pills, small words, labels, squiggles and secondary icons. In a 4-icon grid, give sound to about 2 of the icons.
- **Whoosh:** only for big scene transitions (whips, montage start), at most about 1 per 10s. Never put a whoosh on a text pop.
- **Variety:** never play the same clip twice in a row. Rotate the sounds by role:
  - Big keyword: hit, whack and synth, alternating.
  - Biggest emphasis (behind-head word): boom, at most 2 per video.
  - Card and icon pops: plop, wood block and drum, alternating.
  - UI clicks: tick.
  - Notifications: glockenspiel, bell and ding.
  - Typewriter heading: typing, trimmed to about 1s with an 80ms fade.
  - Invert flash: shutter, used only on a cut that has no other sound.
  - Final keyword: synth hit.
- Start each SFX 0.02–0.08s before the visual so the transient lands with it.
- **Levels:**
  - Voice: highpass 70Hz + compressor 2.5:1 + loudnorm I=−14, TP=−1.5.
  - SFX: set each clip to an RMS of 1.25× the active-voice RMS, then adjust per event: −2 to −3 dB for small pops and dings, +1 dB for booms. Cap each clip at peak 0.95.
  - Sum everything, then `alimiter limit=0.89`. The result is about −13 LUFS, with SFX clear but not crowding the voice.
- Keep the SFX list (time, clip, gain) in a separate mix script, so sound feedback only needs a remix and remux, not a re-render.

## 9. Delivery
- Mux: `ffmpeg -i video.mp4 -i mix.wav -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart`.
- Check a contact sheet of the final file (fps=2–6) before sending. Look for text over the mouth, anything outside the safe zone, legibility, and transitions.
- In the reply, list:
  - the cuts made
  - the file-number mapping
  - the scenes and SFX placement
  - the font substitution, if any
  - an offer to adjust timing, positions or glow colour