---
name: "ranking-list"
description: "Edit a vertical talking-head clip into a TikTok tier-list ranking video (S–D board, glowing title behind head, word-synced captions, cards flying into tiers, eased zooms, SFX), 2K export."
---

# Ranking List (tier list) talking-head edit

Turns a raw vertical talking-head clip (any language, tested on Vietnamese) into a "ranking list" video in the style of the popular tier-list reels:
- an orange italic title at the top, sitting behind the speaker's head
- white captions synced word by word, with keywords in glowing yellow-orange
- a rainbow S–A–B–C–D tier board over the chest
- one card per item the speaker names: it pops up big, then flies into its tier
- eased zoom punches on the key words
- SFX on every main text beat

Output: 1440x2560 (2K vertical), 30fps, H.264 CRF 15, AAC 256k.

Inputs:
- the talking-head video
- optionally a reference (video or screenshot), an SFX pack and the user's ranking choices

## Files in this skill
- `scripts/render.py config.json stills 20,70,128`: renders PNG stills. `... full` renders `<work>/video_noaudio.mp4`.
- `scripts/mix.py config.json`: writes `<work>/mix.wav` (voice processing + SFX + limiter).
- `scripts/cut.py <work> '[[f0,f1],...]'`: removes frame ranges and writes `segs.json` and the cut wavs.
- `scripts/example_config.json`: a complete working config from the first edit ("3 công cụ làm content": ChatGPT A, Claude S, Vbee S). Copy it and edit it.
- `assets/SOUND_HAY_DAY.MP3`: the house SFX pack (16.17s, 18 clips, catalogue below).

If the scripts are not on disk (the skill was saved without them), rebuild them from the specs below, or ask the user to attach the `ranking-list.zip` they were given. If the assets folder is missing, the SFX pack is also stored in the claude.ai Project as `sfx/SOUND_HAY_DAY.MP3.b64.txt`. Read it with the Projects tool, then `base64 -d` it to an mp3.

## 0. Workflow
1. Say in one line what you will do, then create a task list: transcribe → cut → config + stills → render + mix → check → deliver.
2. If a reference is attached, look at it first. For a video, make a contact sheet: `ffmpeg -vf "fps=4,scale=240:-1,tile=8x4"`. If the user mentions "video 2" or an SFX file that did not arrive, say so plainly and ask once. If they are away, go ahead with this house style and the bundled SFX pack, and say so.
3. **Ranking choices belong to the user.** If the speaker doesn't say which tier each item goes in, pick a sensible order (the tool the speaker praises most goes to S) and list your choices in the reply so the user can correct them.
4. Make a still of the source with `drawgrid` at 540x960 and read the head top, eyes, mouth and chin positions off the grid.
5. Copy `example_config.json` to the work dir, fill it in, render 5–6 stills with the safe-zone rectangle drawn on them, fix the layout, then render the full video in the background. Rendering takes about 2s per frame with 2 CPUs, because the matte runs every frame. Poll with `kill -0 <pid>` inside a `run_in_background` until-loop.
6. Mix, mux, make a contact sheet of the final file, then deliver it with SendUserFile.

## 1. Tooling (cloud sandbox: GitHub releases work)
- **sherpa-onnx static binaries:** `https://github.com/k2-fsa/sherpa-onnx/releases/download/v1.12.15/sherpa-onnx-v1.12.15-linux-x64-static.tar.bz2`
- **Vietnamese ASR:** `.../releases/download/asr-models/sherpa-onnx-zipformer-vi-2025-04-20.tar.bz2`
  - It gives token timestamps; join tokens that have no leading space into words.
  - Real word start = timestamp + 0.10s. Show a word at timestamp + 0.06s.
- **Text cross-check:** `.../asr-models/sherpa-onnx-whisper-medium.tar.bz2` (int8, `--whisper-language=vi`).
  - Use it to correct brand names. Zipformer hears "ChatGPT" as "CHÁT GBT", "Claude" as "CROP", and "Vbee" as "V B".
  - Ask the user about any brand name you aren't sure of.
- **Person matte for the title behind the head:** `https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2net_human_seg.onnx`
  - Save it to `<work>/tools/` or set `matte_model` in the config.
  - Pipeline: 320 input → guidedFilter → `clip((m-0.15)/0.7)`.
- **Audio extraction:** `ffmpeg -i src -ac 1 -ar 16000 a16.wav` and `-ac 2 -ar 48000 a48.wav`.
- **Fonts:** Inter Display, already in `/usr/share/fonts/opentype/inter/`.
  - Title: BlackItalic. Captions: Bold. Keywords: ExtraBold. Tier letters and card names: Black.
  - Mention the font in the reply.

## 2. Cutting
- Find pauses with an RMS envelope: 20ms windows, threshold = max − 32 dB. Shorten pauses longer than 150ms to about 60ms.
- Cut fillers such as "ý/ấy/ờ" and repeated words. Cut on 1/30s frame boundaries.
- Verify each cut by re-running zipformer on the cut audio. Shift the cut in 1-frame steps until the filler is gone and the next word stays intact. In the first edit, cutting frames [85,89) removed "thì" instead of "ý"; [80,85) was correct.
- Re-run ASR on the cut audio: its timestamps are the output timings used in the config.
- Hide each jump cut under a card flight or a zoom punch. The renderer also blends 40% of the previous frame into the first frame after a cut.

## 3. Layout (1440x2560, TikTok safe zone x 100–1250, y 220–1920, centre x = 675)
- **Camera:** one `warpAffine` of the pre-downscaled source, zooming about the chin point.
  - `focal_src` = the chin in source pixels. `focal_out` is about [720, 1440], so the chin sits just above the captions.
  - The source is shifted up. The strip below about y 2350 is reflect-filled, then hidden by a bottom darkening of up to −95% below y 1900. Keep that darkening.
- **Title:** two lines, size about 104, centred at y about 268 and 372. Gradient (255,214,120) → (255,168,52) → (255,120,24).
  - Glow (255,120,20): σ 0.045·size ×0.8 and σ 0.16·size ×0.5, plus a dark shadow.
  - It is drawn behind the person (matte), so at baseline only the hair may cover the bottom centre of line 2. During zoom punches the head covers more of it, which is intended.
  - Keep each line at 12 characters or fewer; shorten the wording if needed.
- **Captions:** centred at y 1500, between the chin and the board.
  - 2–5 words per chunk. Normal words: white Bold 74px. Keywords: ExtraBold 88px with a gradient (255,244,170) → (255,150,30).
  - Glow (255,150,30): σ7 ×0.75 and σ24 ×0.5. Shadow σ8 at 60%.
  - The last chunk is the punchline, all keywords at 96px.
  - Fit the width to 1120px.
- **Tier board:** x 110–1240, top y 1562, row height 71, 5 tiers SABCD by default (5 × 71 ends at 1917, inside the safe zone).
  - Label squares are 92px wide. Colours: S (255,127,127), A (255,191,127), B (255,223,127), C (191,255,127), D (127,191,255), E (127,127,255), F (255,127,255).
  - Rows alternate (40,44,42) and (30,33,32) at 94%, inside a 5px dark border.
  - Use 7 tiers (S–F) only if the rows can stay at least 58px; otherwise keep 5.
- **Cards:** 330x62 in the slot.
  - Navy gradient, 12px radius and a light 55% border.
  - A 50px glossy icon tile with a gradient (c1 → c2) and a white symbol. Symbols: idea, edit, voice, chart, star, text, camera.
  - Name in Black 31px yellow (255,236,120) → (255,196,40). Subtitle in Bold 18px white at 85%.
  - Slots sit side by side: x = 110 + 92 + 14 + slot·(330 + 14). At most 3 cards per row.
  - Use the brand name as text and a generic symbol, never the real logo.

## 4. Animation (After Effects ease-in/out feel; all in render.py)
- **Title:** letter by letter, staggered 0.035s, 0.34s per letter.
  - Scale 1.25 → 1 with easeOutBack 1.6, y +0.35·size → 0, blur 0.09·size → 0.
  - The glow overshoots to 1.8× and settles back.
  - Line 1 lands on the spoken number or keyword, line 2 on its own spoken words.
- **Board:** slides up 420px → 0 over 0.55s (easeOutCubic) at `t_in`, about 1s, once the title is read.
  - Rows stagger in from the left: 0.06s apart, 120px offset.
- **Card:**
  - At `t_pop` (the spoken name), it pops at 2.4× scale in the centre of the board (easeOutBack 1.7, 0.32s), with a glow pulse.
  - At `t_fly` (about 0.4s later), it flies to its slot over 0.42s (easeInOutCubic). The path arcs 140px upward and carries a small motion blur.
  - On landing it bounces +10% and its tier row flashes in the tier colour (decay 0.25s), with a soft coloured glow.
- **Captions:**
  - Normal words fade and rise in 0.24s (easeOutCubic, blur → 0).
  - Keywords pop: scale 1.35 → 1 (easeOutBack 1.8) with a glow overshoot.
  - Each chunk slowly scales 1 → 1.035 (easeInOutSine) and fades out in 0.08s when the next chunk starts.
- **Zoom keyframes**, each segment eased so the velocity is 0 at every key (never jerky):
  - Open with a zoom-out reveal, 1.10 → 1.00 over 0.55s (easeOutQuint).
  - Slow push 1.00 → 1.04 (easeInOutSine).
  - Punch to 1.14 landing on the top-tier item's name (easeInOutCubic, about 0.45s).
  - Ease back to about 1.03.
  - Final punch to about 1.15 on the closing emphasis, then drift to 1.17.
  - Keep zoom ≤ 1.18 so the chin stays above the captions.
- **Final emphasis:** the top tier row pulses (`final_flash`) from the punchline onward.
- **Hold:** the last frame holds for 12 frames so the punchline can be read.
- **Grade:** contrast ×1.07, saturation ×1.06, vignette −30%.

## 5. SFX (house pack SOUND_HAY_DAY, clip ids in mix.py)
| id | sound | id | sound |
|---|---|---|---|
| c00 | tiny click | c09 | synth bass hit |
| c01 | soft plop | c10 | soft low thud |
| c03 | short drum hit | c12 | punchy hit |
| c06 | soft low thud | c14 | soft low thud |
| c07 | 1kHz beep | c15 | whoosh, peak at +0.17s |
| c08 | sparkle | c17 | big impact with tail |

Other clips: c02 boing chime, c04 typing, c05 double tick, c11 ka-ching, c13 glockenspiel ding, c16 rattle.

Role map for a ranking list:
- **Title line 1:** c03.
- **Board slide-in:** c15 whoosh, aligned to its peak at about t_in + 0.29.
- **Title line 2:** c00 at −3 dB.
- **Card pop:** c01 or c14 at −2 dB, alternating.
- **Card landing:** c12 → c03 → c09, rotating. Landing in the top tier: c17 boom at +1 dB, at most twice per video.
- **Punchline:** c09 at +1 dB.

Rules:
- Never play the same clip twice in a row, and keep at least 0.5s between effects.
- Aim for about 1 effect per second at most; a ranking list is denser than a talk.
- Leave normal caption words silent.
- `mix.py` aligns each clip's loudest point to the visual time and sets each SFX's RMS to 1.25× the voice RMS, plus the per-event dB trim.
- Voice chain: highpass 70Hz, compressor 2.5:1, loudnorm −14. Final `alimiter` 0.89 gives about −13.5 LUFS: SFX loud and clear, not buried under the voice.
- If no pack can be found, `mix.py` falls back to numpy-synthesised hit, whack, plop, tick, whoosh, boom and synth. Say so in the reply.

## 6. Config schema (see example_config.json)
- `source`, `work_dir`, `segments` (from cut.py), `hold_frames`
- `focal_src` [x, y] (chin, source px), `focal_out` [x, y]
- `zoom_keys` [[t, z, ease]] with ease one of eoq, eoc, eioc, eios. The first key has no ease.
- `title` {size, lines: [[text, t_in, centre_y]]}
- `caption_y`
- `captions` [[[word, t, kw?], ...], ...]: one inner list per chunk, with `t` = the spoken time − 0.04
- `tiers` such as "SABCD", `board` {y0, row_h, t_in}
- `cards` [{name, sub, icon, c1, c2, tier, slot, t_pop, t_fly}]
- `final_flash` {tier, t}
- `sfx_pack` (relative to the skill folder or absolute), `voice_cut_wav`, `total_seconds`
- `sfx` [[t, clip, dB]]

## 7. Delivery
- Mux: `ffmpeg -i video_noaudio.mp4 -i mix.wav -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart <name>_2K.mp4`
- Check a contact sheet at fps=3 for:
  - text over the mouth
  - anything outside the safe zone
  - card readability
  - the mirrored strip at the bottom staying dark
- Reply with:
  - the cuts made
  - the tier placement chosen
  - the scene timeline with the SFX clip ids
  - the font, and any brand names that were guessed
  - an offer to change tiers, card names, colours or timing. Most changes only need a config edit and a re-render. Sound changes only need `mix.py` and a remux.

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/ranking-list/_assets/ — gồm: sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
