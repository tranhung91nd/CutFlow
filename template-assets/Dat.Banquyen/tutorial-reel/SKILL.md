---
name: "tutorial-reel"
description: "(Claude Tutorial) Dựng video TikTok dọc kiểu tutorial Claude mobile khoe nhiều skill dựng video: gõ /lệnh với phím bấm bật lên, video hiện từ chấm tròn, phóng toàn màn hình, lưới kết + Comment, SFX SOUND_HAY_DAY, vùng an toàn TikTok, 2K."
---

# Claude Tutorial

Dựng một video dọc 1440×2560 (2K, 30fps) giả lập app **Claude mobile (tab Code)**: lần lượt gõ từng lệnh `/tên-skill`, gửi, Claude "Editing with…", video kết quả hiện ra rồi phóng toàn màn hình; cuối video là lưới các video + lời kêu gọi Comment. Đầu vào là các video đã dựng sẵn (mỗi video = kết quả của một skill).

## Khi nào dùng
Người dùng gửi nhiều video đã dựng (talking-head, motion-graphics, product-review, explainer, storytelling, ranking-list…) và muốn một video "tutorial skill trên điện thoại" khoe tất cả, giống mẫu Claude mobile.

## Quy chuẩn đã được người dùng duyệt (giữ nguyên trừ khi họ yêu cầu khác)
1. **Thứ tự & thẻ**: mỗi video ứng với một thẻ `/tên` theo đúng tên file người dùng đặt, xếp theo số thứ tự file (01, 02, …). Mô tả ngắn tiếng Việt cho từng skill trong khung gợi ý.
2. **Độ dài mỗi video: 5–6 giây** (tính từ lúc video bắt đầu hiện). Chọn đoạn hay nhất (nhiều cảnh đồ hoạ/chữ nổi bật), cắt ở chỗ ngắt giọng: dò năng lượng âm thanh từng 50ms, lấy điểm thấp gần mốc mong muốn.
3. **Gõ lệnh kiểu máy đánh chữ**: gõ từng ký tự (2 frame/ký tự), mỗi chữ cái bật ô phóng to trên bàn phím iOS đúng lúc chữ hiện trong ô chat; thanh gợi ý hiện “chữ đang gõ”; khung autocomplete phía trên lọc theo chữ đã gõ; gõ xong tên đúng → chữ chuyển màu cam, bấm nút gửi cam.
4. **Chuyển cảnh**: bàn phím trượt xuống, ô nhập thành thanh "Reply to Claude...", ảnh thu nhỏ bay lên góc phải, thẻ `/tên` (chữ cam, nền hồng nhạt) bật ra; dòng "Editing with tên..." với ngôi sao xoay và chữ sáng lướt; video hiện ra từ các chấm tròn nâu-cam (dither) rồi rõ dần; giữ 1 giây trong thẻ bo góc rồi phóng toàn màn hình; cắt thẳng sang skill tiếp theo.
5. **Kết**: gõ từ khoá (mặc định `claude edit`) → bong bóng tin nhắn → Claude trả lời "Comment “Claude Edit” – mình gửi bạn cả 6 skill nhé" → lưới video (3×2) có nhãn `/tên` → phóng to → tiêu đề "6 SKILL DỰNG VIDEO / làm bằng Claude" → đổi sang **COMMENT “CLAUDE EDIT”** + thẻ cam "mình gửi bạn cả 6".
6. **Font & chuyển động chữ (giống video talking-head của người dùng)**: dòng chính chữ đậm in hoa (Helvetica Neue → dùng Inter ExtraBold khi không có), dòng phụ chữ nghiêng có glow (Lora Bold Italic, màu cam Claude phát sáng trên nền kem). Từng từ hiện ra từ mờ → rõ, hơi thu nhỏ và trượt nhẹ lên, cách nhau 4 frame; thoát bằng mờ + phóng nhẹ.
7. **Âm thanh**: mặc định **bỏ voice gốc, chỉ dùng sound effect từ SOUND_HAY_DAY.MP3**, không thêm âm thanh ngoài (`keep_voice: true` nếu người dùng muốn giữ giọng). Mỗi skill: tiếng tách nhỏ mỗi phím gõ, tiếng pop khi thẻ tên bật (đổi khác nhau mỗi skill), tiếng lấp lánh/vút khi video hiện, whoosh khi phóng toàn màn hình (2 loại xen kẽ). Kết: pop bong bóng, lấp lánh khi lưới hiện, tiếng trầm cho tiêu đề 1, lấp lánh cho dòng phụ, 1 tiếng cho tiêu đề 2, pop cho thẻ cam. Không đặt 2 tiếng dồn sát nhau. Mọi SFX chuẩn hoá đỉnh −1 dB (to rõ, không chìm), limiter mềm.
8. **Vùng an toàn TikTok** (khung 1440×2560): nội dung chính trong x 140–1260, y 200–2068 (trên 200, dưới ~490, phải 180 tránh cột nút, trái 140 — cả hai bên > 130px vì TikTok cắt ~9% mỗi bên trên máy 19,5:9). Toàn bộ giao diện Claude được thu 73% thành màn hình điện thoại bo góc có bóng, nền ngoài kem đậm. Lưới kết thu gọn trong vùng an toàn. Đoạn video toàn màn hình giữ nguyên (người dùng đã dựng an toàn sẵn).
9. **Xuất**: 1440×2560, 30fps, H.264 (crf 16, preset veryfast), AAC 320k.

## Thiết kế giao diện (đo từ video mẫu 720×1280, nhân 2)
Nền kem (246,246,241); thẻ trắng viền (226,224,217); cam Claude (217,119,87), chữ cam (196,98,66); bàn phím (206,211,216). Header: nút menu tròn trái, công tắc Chat/Code (Code được chọn), nút soạn mới tròn phải. Lời chào "Good evening" + ngôi sao cam (không ghi tên trừ khi người dùng cho tên). Thẻ video trong chat ở (58,620)–(986,2270), bo 36.

## Quy trình
1. Kiểm tra file: `ffprobe` từng video (cần 9:16). Tìm SOUND_HAY_DAY.MP3: file người dùng đính kèm; nếu không có, lấy từ tài liệu Project `sfx/SOUND_HAY_DAY.MP3.b64.txt` (base64 → mp3); hoặc `assets/SOUND_HAY_DAY.MP3` của skill nếu có.
2. Xem contact sheet mỗi video (`fps=1,tile`) và dò điểm ngắt giọng để chọn đoạn 5–6s hay nhất.
3. Viết các script trong phần Phụ lục ra thư mục làm việc (nếu skill chưa có sẵn `scripts/`). Tạo `config.json` (mẫu bên dưới).
4. Chạy `bash scripts/build.sh config.json` → `out_dir/final.mp4`. (2 CPU ≈ 2–3 phút cho 6 video.)
5. Kiểm tra: trích khung ở các mốc (đang gõ, dither, thẻ, lưới kết), vẽ khung đỏ vùng an toàn + vạch cắt 130px hai bên để chắc không có gì lọt ra; đo đỉnh âm thanh ở các mốc SFX.
6. Gửi file, tóm tắt ngắn đoạn đã chọn của từng video.

## config.json mẫu
```json
{
  "src_dir": "/path/to/clips", "out_dir": "/path/to/out", "sfx": "/path/to/SOUND_HAY_DAY.MP3",
  "greeting": "Good evening", "keep_voice": false,
  "items": [
    {"name": "talking-head",    "file": "01. talking-head.mp4",    "start": 4.95, "end": 10.70, "desc": "Cắt lỗi, chữ phát sáng theo từng từ, zoom & SFX"},
    {"name": "motion-graphics", "file": "02. motion-graphics.mp4", "start": 2.15, "end": 7.90,  "desc": "Cảnh đồ hoạ chuyển động, typography, infographic"},
    {"name": "product-review",  "file": "03. product-review.mp4",  "start": 0.95, "end": 6.60,  "desc": "Thông số nổi bật, ảnh sản phẩm, lưới hình"},
    {"name": "explainer",       "file": "04. explainer.mp4",       "start": 1.00, "end": 7.05,  "desc": "Giải thích từng bước, hình minh hoạ phía trên"},
    {"name": "storytelling",    "file": "05. storytelling.mp4",    "start": 0.30, "end": 6.05,  "desc": "Báo cũ, khoanh tròn, nền comic kể chuyện"},
    {"name": "ranking-list",    "file": "06. ranking-list.mp4",    "start": 4.30, "end": 9.90,  "desc": "Bảng xếp hạng S→F, thẻ rơi vào từng hạng"}
  ],
  "keyword": "claude edit",
  "reply": "Comment “Claude Edit” – mình gửi bạn cả 6 skill nhé",
  "title1_main": "6 SKILL DỰNG VIDEO", "title1_accent": "làm bằng Claude",
  "title2_main": "COMMENT “CLAUDE EDIT”", "title2_pill": "mình gửi bạn cả 6"
}
```
Hỗ trợ 1–6 video (lưới tự xếp 1, 2, 2×2, 3, 3×2). Tiêu đề tự thu nhỏ để vừa 1000px.

## Caption TikTok gợi ý (đưa trong khung code để dễ copy)
```
Comment "Claude Edit" là mình inbox liền 6 skill dựng video + file hướng dẫn setup từ A đến Z.
Chia sẻ hết, không giữ bí kíp 🔥

#claude #AI #dungvideo #edittiktok #contentcreator #claudeai
```
Nhắc người dùng: bật "Tải lên HD", không kéo/phóng khung trong trình soạn của TikTok.

## Phụ lục – scripts (ghi ra `scripts/` nếu chưa có)

### `scripts/render.py`
```python
#!/usr/bin/env python3
"""Claude Tutorial renderer (Claude mobile skill-demo video).
Usage: render.py config.json plan | render.py config.json <segment index>
Segments 0..N-1 = one per skill clip, segment N = ending grid."""
import numpy as np, subprocess, sys, math, json, os, glob
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1440, 2560, 30
CFG = json.load(open(sys.argv[1])) if len(sys.argv) > 1 and sys.argv[1].endswith('.json') else {}
SRC = CFG.get('src_dir', '.')
OUT = CFG.get('out_dir', './out')

def _find(pats):
    for pat in pats:
        g = sorted(glob.glob(pat, recursive=True))
        if g: return g[0]
    return None
_INTER_DIR = os.path.dirname(_find(['/usr/share/fonts/**/Inter-Regular.otf', '/usr/share/fonts/**/Inter-Regular.ttf']) or '/x/x')
_INTER_EXT = '.otf' if os.path.exists(_INTER_DIR + '/Inter-Regular.otf') else '.ttf'
_LORA = _find(['/usr/share/fonts/**/Lora-Italic*.ttf', '/usr/share/fonts/**/Lora*Italic*.ttf'])
_FALLBACK = {'Regular': 'DejaVuSans.ttf', 'Medium': 'DejaVuSans.ttf', 'Light': 'DejaVuSans-ExtraLight.ttf', 'ExtraBold': 'DejaVuSans-Bold.ttf'}

def font(name, size):
    # name like 'Inter-Regular.otf'; Inter stands in for Helvetica Neue
    p = os.path.join(_INTER_DIR, name.rsplit('.', 1)[0] + _INTER_EXT)
    if os.path.exists(p): return ImageFont.truetype(p, size)
    w = name.split('-')[1].split('.')[0]
    return ImageFont.truetype(_find(['/usr/share/fonts/**/' + _FALLBACK.get(w, 'DejaVuSans.ttf')]), size)
def lora(size, w=700):
    if _LORA:
        f = ImageFont.truetype(_LORA, size)
        try: f.set_variation_by_axes([w])
        except Exception: pass
        return f
    return ImageFont.truetype(_find(['/usr/share/fonts/**/DejaVuSerif-BoldItalic.ttf']), size)

BG = (246, 246, 241); WHITE = (253, 253, 251); BORDER = (226, 224, 217)
ORANGE = (217, 119, 87); ORANGE_T = (196, 98, 66); TAGBG = (250, 222, 205)
KB = (206, 211, 216); KEYSH = (140, 145, 155); DKEY = (172, 178, 188)
DARK = (31, 30, 28); GRAY = (128, 126, 120)

# (name, file, start, end, description) — from config
SKILLS = [(it['name'], it['file'], float(it['start']), float(it['end']), it.get('desc', '')) for it in CFG.get('items', [])]
NS = len(SKILLS)
KEYWORD = CFG.get('keyword', 'claude edit')
GREETING = CFG.get('greeting', 'Good evening')
REPLY_MSG = CFG.get('reply', 'Comment “Claude Edit” – mình gửi bạn cả 6 skill nhé')
T1_MAIN = CFG.get('title1_main', f'{NS} SKILL DỰNG VIDEO'); T1_ACC = CFG.get('title1_accent', 'làm bằng Claude')
T2_MAIN = CFG.get('title2_main', 'COMMENT “CLAUDE EDIT”'); T2_PILL = CFG.get('title2_pill', f'mình gửi bạn cả {NS}')
CH, DONE_HOLD, SEND, TRANS, DITHER, CARDF, ZOOM = 2, 9, 5, 14, 24, 30, 14
T1_HOLD, T_EXIT, T2_HOLD = 72, 7, 108
END_LEN = DITHER + 16 + T1_HOLD + T_EXIT + T2_HOLD

POPS = [(0.154, 0.40), (3.208, 3.40), (6.645, 6.83), (11.96, 12.21), (14.53, 14.67), (7.649, 7.80)]
REVEALS = [(1.197, 2.03), (0.59, 0.91), (12.52, 12.98), (14.93, 15.93), (2.179, 2.92), (7.983, 8.52)]

def plan(k):
    cmd = '/' + SKILLS[k][0] if k < NS else KEYWORD
    idle = 14 if k == 0 else 8
    A = idle + len(cmd) * CH + DONE_HOLD + SEND
    C = A + TRANS
    if k < NS:
        total = C + round((SKILLS[k][3] - SKILLS[k][2]) * FPS)
    else:
        total = C + END_LEN
    return dict(cmd=cmd, idle=idle, A=A, C=C, total=total)

def full_plan():
    t = 0; segs = []
    for k in range(NS + 1):
        p = plan(k); p['t0'] = t; segs.append(p); t += p['total']
    return segs

# ---------------------------------------------------------------- helpers
def clamp(x, a=0., b=1.): return max(a, min(b, x))
def ease(t):
    t = clamp(t); return 4*t*t*t if t < .5 else 1 - (-2*t + 2)**3 / 2
def easeout(t):
    t = clamp(t); return 1 - (1 - t)**3
def lerp(a, b, t): return a + (b - a) * t
def lerpc(a, b, t): return tuple(int(lerp(x, y, t)) for x, y in zip(a, b))

@lru_cache(maxsize=64)
def rmask(w, h, r):
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w-1, h-1), r, fill=255); return m

def with_alpha(im, a):
    if a >= 0.999: return im
    im = im.copy(); al = im.getchannel('A').point(lambda v: int(v * a)); im.putalpha(al); return im

def paste_rgba(base, im, x, y, a=1.0):
    if a <= 0.001: return
    base.paste(im if a >= .999 else with_alpha(im, a), (int(x), int(y)), im if a >= .999 else with_alpha(im, a))

def star(d, cx, cy, R, col, rot=0.0):
    lens = [1, .82, .95, .78, 1, .86, .92, .8, 1, .84, .96, .8]
    for i, L in enumerate(lens):
        a = math.radians(i * 30 + rot + (i % 3) * 4)
        x2, y2 = cx + math.cos(a) * R * L, cy + math.sin(a) * R * L
        w = max(3, int(R * .17))
        d.line((cx, cy, x2, y2), fill=col, width=w)
        d.ellipse((x2 - w/2, y2 - w/2, x2 + w/2, y2 + w/2), fill=col)

def icon_plus(d, cx, cy, s=22, w=5, col=(70, 68, 64)):
    d.line((cx - s, cy, cx + s, cy), fill=col, width=w); d.line((cx, cy - s, cx, cy + s), fill=col, width=w)
def icon_sliders(d, cx, cy, col=(70, 68, 64)):
    d.line((cx - 24, cy - 9, cx + 24, cy - 9), fill=col, width=4); d.line((cx - 24, cy + 9, cx + 24, cy + 9), fill=col, width=4)
    d.ellipse((cx + 2, cy - 16, cx + 16, cy - 2), fill=WHITE, outline=col, width=4)
    d.ellipse((cx - 16, cy + 2, cx - 2, cy + 16), fill=WHITE, outline=col, width=4)
def icon_mic(d, cx, cy, col=(90, 88, 84)):
    d.rounded_rectangle((cx - 9, cy - 26, cx + 9, cy + 6), 9, outline=col, width=4)
    d.arc((cx - 17, cy - 14, cx + 17, cy + 16), 0, 180, fill=col, width=4)
    d.line((cx, cy + 16, cx, cy + 26), fill=col, width=4)
def icon_up(d, cx, cy, col, w=6, s=20):
    d.line((cx, cy + s, cx, cy - s), fill=col, width=w)
    d.line((cx - s * .8, cy - s * .2, cx, cy - s), fill=col, width=w); d.line((cx + s * .8, cy - s * .2, cx, cy - s), fill=col, width=w)

# ---------------------------------------------------------------- static layers
F_UI = font('Inter-Medium.otf', 44)
F_GREET = font('Inter-Regular.otf', 76)
F_INPUT = font('Inter-Regular.otf', 60)
F_KEY = font('Inter-Regular.otf', 54)
F_POP = font('Inter-Light.otf', 100)
F_SUGT = font('Inter-Medium.otf', 44)
F_SUGD = font('Inter-Regular.otf', 32)
F_BAR = font('Inter-Regular.otf', 44)
F_TAG = font('Inter-Regular.otf', 50)
F_EDIT = font('Inter-Regular.otf', 42)
F_REPLY = font('Inter-Regular.otf', 54)
F_LABEL = font('Inter-Regular.otf', 40)

def build_header(edit=True):
    im = Image.new('RGBA', (W, 240), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((50, 54, 174, 178), fill=WHITE, outline=BORDER, width=2)
    d.line((88, 104, 136, 104), fill=DARK, width=5); d.line((88, 128, 120, 128), fill=DARK, width=5)
    d.rounded_rectangle((480, 56, 956, 176), 60, fill=(233, 232, 225))
    d.rounded_rectangle((724, 64, 948, 168), 52, fill=WHITE)
    d.text((600, 116), 'Chat', font=F_UI, fill=(125, 123, 118), anchor='mm')
    d.text((836, 116), 'Code', font=F_UI, fill=DARK, anchor='mm')
    return im

def build_editbtn():
    im = Image.new('RGBA', (140, 140), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((4, 4, 128, 128), fill=WHITE, outline=BORDER, width=2)
    d.rounded_rectangle((44, 46, 84, 86), 8, outline=DARK, width=4)
    d.rectangle((66, 40, 92, 62), fill=WHITE)
    d.line((60, 72, 88, 44), fill=DARK, width=5)
    return im

def build_greeting():
    im = Image.new('RGBA', (W, 260), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    star(d, 720, 60, 56, ORANGE)
    d.text((720, 192), GREETING, font=F_GREET, fill=(58, 56, 50), anchor='mm')
    return im  # placed at y=398

KEY_ROWS = [('qwertyuiop', 78, 1896), ('asdfghjkl', 148, 2100), ('zxcvbnm', 290, 2306)]
KSTEP, KW, KH = 140.8, 124, 164
KB_TOP = 1736

def key_pos(c):
    for row, x0, y in KEY_ROWS:
        if c in row: return x0 + KSTEP * row.index(c), y
    return None

def build_keyboard():
    im = Image.new('RGBA', (W, H - KB_TOP + 200), KB + (255,)); d = ImageDraw.Draw(im)
    o = KB_TOP
    d.line((480, 1772 - o, 480, 1830 - o), fill=(168, 173, 180), width=2)
    d.line((960, 1772 - o, 960, 1830 - o), fill=(168, 173, 180), width=2)
    def key(x1, y1, x2, y2, col=WHITE):
        d.rounded_rectangle((x1, y1 - o + 4, x2, y2 - o + 4), 14, fill=KEYSH)
        d.rounded_rectangle((x1, y1 - o, x2, y2 - o), 14, fill=col)
    for row, x0, y in KEY_ROWS:
        for i, c in enumerate(row):
            cx = x0 + KSTEP * i
            key(cx - KW/2, y, cx + KW/2, y + KH)
            d.text((cx, y + KH/2 - 6 - o), c, font=F_KEY, fill=(20, 20, 20), anchor='mm')
    y3 = 2306
    key(16, y3, 196, y3 + KH, DKEY); key(1244, y3, 1424, y3 + KH, DKEY)
    # shift icon & delete icon
    d.polygon([(106, y3 + 52 - o), (76, y3 + 86 - o), (94, y3 + 86 - o), (94, y3 + 110 - o), (118, y3 + 110 - o), (118, y3 + 86 - o), (136, y3 + 86 - o)], outline=DARK, width=4)
    cx, cy = 1334, y3 + 82 - o
    d.polygon([(cx - 44, cy), (cx - 22, cy - 24), (cx + 40, cy - 24), (cx + 40, cy + 24), (cx - 22, cy + 24)], outline=DARK, width=4)
    d.line((cx - 2, cy - 10, cx + 18, cy + 10), fill=DARK, width=4); d.line((cx - 2, cy + 10, cx + 18, cy - 10), fill=DARK, width=4)
    y4 = 2510
    key(16, y4, 196, y4 + KH, DKEY); key(374, y4, 1066, y4 + KH); key(1244, y4, 1424, y4 + KH, DKEY)
    d.text((106, y4 + 80 - o), '123', font=F_BAR, fill=DARK, anchor='mm')
    d.text((720, y4 + 80 - o), 'space', font=F_BAR, fill=DARK, anchor='mm')
    return im

def build_popup(c):
    im = Image.new('RGBA', (200, 360), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(sh).rounded_rectangle((9, 8, 191, 352), 22, fill=(0, 0, 0, 70))
    sh = sh.filter(ImageFilter.GaussianBlur(6)); im.alpha_composite(sh)
    d.rounded_rectangle((9, 4, 191, 348), 22, fill=WHITE)
    d.text((100, 92), c, font=F_POP, fill=(15, 15, 15), anchor='mm')
    return im

def build_input_card(top, thumb_space):
    h = 1696 - top
    im = Image.new('RGBA', (1372, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, 1371, h - 1), 56, fill=WHITE, outline=BORDER, width=2)
    by = h - 86
    icon_plus(d, 82, by); icon_sliders(d, 194, by); icon_mic(d, 1172, by)
    return im

def build_reply_bar():
    im = Image.new('RGBA', (1372, 180), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, 1371, 179), 90, fill=WHITE, outline=BORDER, width=2)
    icon_plus(d, 74, 90)
    d.text((148, 90), 'Reply to Claude...', font=F_REPLY, fill=(150, 148, 142), anchor='lm')
    icon_mic(d, 1154, 92)
    d.rounded_rectangle((1232, 32, 1346, 146), 57, fill=(231, 230, 219))
    icon_up(d, 1289, 89, (150, 148, 140), w=5, s=18)
    return im  # at (34,2324)

def build_tag(text, bg=TAGBG, col=ORANGE_T):
    tw = F_TAG.getbbox(text)[2]
    im = Image.new('RGBA', (tw + 84, 100), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, tw + 83, 99), 50, fill=bg)
    d.text((42, 50), text, font=F_TAG, fill=col, anchor='lm')
    return im

def build_autocomplete(items, hl=-1):
    ih = 124; h = 24 + ih * len(items)
    im = Image.new('RGBA', (1352, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, 1351, h - 1), 34, fill=WHITE, outline=BORDER, width=2)
    for i, (nm, desc) in enumerate(items):
        y = 12 + i * ih
        if i == hl: d.rounded_rectangle((8, y, 1343, y + ih), 28, fill=(237, 235, 227))
        d.text((40, y + 44), '/' + nm, font=F_SUGT, fill=DARK, anchor='lm')
        d.text((40, y + 92), desc, font=F_SUGD, fill=(128, 126, 120), anchor='lm')
    return im

# ---------------------------------------------------------------- video
class Reader:
    def __init__(self, f, start, dur, w, h, loop=False):
        self.f, self.start, self.dur, self.w, self.h, self.loop = f, start, dur, w, h, loop
        self.idx = -1; self.last = None; self._open()
    def _open(self):
        self.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', str(self.start), '-t', str(self.dur), '-i', os.path.join(SRC, self.f),
                                   '-vf', f'fps=30,scale={self.w}:{self.h}:flags=bicubic', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                                  stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    def get(self, j):
        n = self.w * self.h * 3
        while self.idx < j:
            b = self.p.stdout.read(n)
            if len(b) < n:
                if self.loop:
                    self.p.kill(); self._open(); continue
                self.idx = j; break
            self.last = Image.frombuffer('RGB', (self.w, self.h), b, 'raw', 'RGB', 0, 1); self.idx += 1
        return self.last

def grab(f, t, w=W, h=H):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', os.path.join(SRC, f), '-frames:v', '1', '-vf', f'scale={w}:{h}',
                        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    return Image.frombuffer('RGB', (w, h), b, 'raw', 'RGB', 0, 1).copy()

def thumb(src, w, h):
    w, h = max(2, int(w)), max(2, int(h)); sw, sh = src.size; ar = w / h
    cw = sw; ch = cw / ar
    if ch > sh: ch = sh; cw = ch * ar
    cy = sh * 0.36; y0 = max(0, min(sh - ch, cy - ch / 2)); x0 = (sw - cw) / 2
    return src.resize((w, h), Image.BILINEAR, box=(x0, y0, x0 + cw, y0 + ch))

STATIC_RND = np.random.default_rng(7).random((400, 400))
def dither(src, p, seed):
    w, h = src.size; cell = 18; cols, rows = w // cell, h // cell
    sm = np.asarray(src.convert('L').resize((cols, rows), Image.BILINEAR), float) / 255
    lo, hi = np.percentile(sm, 4), np.percentile(sm, 96)
    dark = 1 - np.clip((sm - lo) / (hi - lo + 1e-6), 0, 1)
    rnd = np.random.default_rng(seed).random((rows, cols))
    pp = clamp(p * 1.25)
    val = pp * dark + (1 - pp) * rnd * 0.75
    vis = STATIC_RND[:rows, :cols] < (0.18 + 1.3 * p)
    img = Image.new('RGB', (w, h), BG); d = ImageDraw.Draw(img)
    li = np.array([236, 158, 124]); dk = np.array([66, 36, 26])
    ox, oy = (w - cols * cell) / 2 + cell / 2, (h - rows * cell) / 2 + cell / 2
    for r in range(rows):
        for c in range(cols):
            if not vis[r, c]: continue
            v = val[r, c]
            if v < 0.06: continue
            rad = cell * 0.5 * (v ** 0.65)
            col = tuple(int(x) for x in li + (dk - li) * v)
            x, y = ox + c * cell, oy + r * cell
            d.ellipse((x - rad, y - rad, x + rad, y + rad), fill=col)
    return img

# ---------------------------------------------------------------- video-2 style titles (blur-in per word)
GLOW_ACC = (255, 150, 105)
def word_img(word, f, color, glow=None, shadow=True):
    b = f.getbbox(word); asc, desc = f.getmetrics(); pad = 60
    im = Image.new('RGBA', (b[2] - b[0] + pad * 2, asc + desc + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((pad - b[0], pad), word, font=f, fill=color)
    a = im.getchannel('A')
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    if glow:
        g = Image.new('RGBA', im.size, glow + (0,)); g.putalpha(a.filter(ImageFilter.GaussianBlur(22)).point(lambda v: min(255, int(v * 1.9))))
        out.alpha_composite(g)
        g2 = Image.new('RGBA', im.size, glow + (0,)); g2.putalpha(a.filter(ImageFilter.GaussianBlur(7)).point(lambda v: min(255, int(v * 1.2))))
        out.alpha_composite(g2)
    elif shadow:
        g = Image.new('RGBA', im.size, (0, 0, 0, 0)); g.putalpha(a.filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * .22)))
        out.alpha_composite(g, (0, 8))
    out.alpha_composite(im)
    return out, pad, b[2] - b[0]

def make_line(text, f, color, cx, cy, glow=None, start=0, stagger=4):
    words = text.split(' '); imgs = [word_img(w, f, color, glow) for w in words]
    sp = f.getlength(' ')
    total = sum(w for _, _, w in imgs) + sp * (len(words) - 1)
    asc, desc = f.getmetrics()
    x = cx - total / 2; out = []
    for i, (im, pad, wd) in enumerate(imgs):
        out.append(dict(im=im, x=x - pad, y=cy - (asc + desc) / 2 - pad, start=start + i * stagger))
        x += wd + sp
    return out

def draw_words(base, items, t, exit_t=None):
    """t: frames since title start; exit_t: frames since exit start"""
    for it in items:
        lt = t - it['start']
        if lt < 0: continue
        q = easeout(lt / 8)
        e = clamp(exit_t / T_EXIT) if exit_t is not None and exit_t >= 0 else 0
        alpha = q * (1 - e)
        if alpha <= 0.01: continue
        blur = (1 - q) * 18 + e * 24
        sc = 1 + 0.22 * (1 - q) + 0.12 * e
        im = it['im']
        if abs(sc - 1) > 0.005:
            im = im.resize((int(im.width * sc), int(im.height * sc)), Image.BILINEAR)
        if blur > 0.5: im = im.filter(ImageFilter.GaussianBlur(blur))
        im = with_alpha(im, alpha)
        cxw = it['x'] + it['im'].width / 2; cyw = it['y'] + it['im'].height / 2 + (1 - q) * 30
        base.alpha_composite(im, (int(cxw - im.width / 2), int(cyw - im.height / 2)))

def pill_item(text, cx, cy, start):
    f = lora(70)
    b = f.getbbox(text); tw = b[2] - b[0]; asc, desc = f.getmetrics()
    pw, ph = tw + 90, 118; pad = 60
    im = Image.new('RGBA', (pw + pad * 2, ph + pad * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    g = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(g).rounded_rectangle((pad, pad, pad + pw, pad + ph), 30, fill=ORANGE + (150,))
    im.alpha_composite(g.filter(ImageFilter.GaussianBlur(20)))
    d.rounded_rectangle((pad, pad, pad + pw, pad + ph), 30, fill=ORANGE)
    d.text((pad + pw / 2, pad + ph / 2 + 2), text, font=f, fill=(255, 255, 255), anchor='mm')
    return dict(im=im, x=cx - im.width / 2, y=cy - im.height / 2, start=start)

# ---------------------------------------------------------------- TikTok safe zone
# 1080x1920 guide (top ~150, bottom ~370, right ~135, left ~60) scaled x1.333 to 1440x2560
SAFE = (140, 200, 1260, 2068)   # left 140 / right 180 also covers side-crop on 19.5:9 phones
SS = 0.73                                  # phone-screen scale so the whole UI fits the safe box
SW_, SH_ = int(W * SS), int(H * SS)        # 1051 x 1868
SX0 = (SAFE[0] + SAFE[2]) // 2 - SW_ // 2  # centred in the safe band
SY0 = SAFE[1]
OUTER = (232, 230, 222)
_SCREEN_SHADOW = None
def compose(base):
    global _SCREEN_SHADOW
    if _SCREEN_SHADOW is None:
        o = Image.new('RGBA', (W, H), OUTER + (255,))
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle((SX0, SY0 + 14, SX0 + SW_, SY0 + SH_ + 14), 64, fill=(0, 0, 0, 55))
        o.alpha_composite(sh.filter(ImageFilter.GaussianBlur(28)))
        _SCREEN_SHADOW = o.convert('RGB')
    out = _SCREEN_SHADOW.copy()
    out.paste(base.convert('RGB').resize((SW_, SH_), Image.BILINEAR), (SX0, SY0), rmask(SW_, SH_, 64))
    return out

# ---------------------------------------------------------------- end layout (full frame, kept inside safe zone)
TILE_W, TILE_H = 320, 569
_CX = (SAFE[0] + SAFE[2]) // 2
TILE_X = [_CX - 510, _CX - 160, _CX + 190]
TILE_Y = [610, 1270] if NS > 3 else [840]
if NS in (1, 2, 4): TILE_X = [_CX - 335, _CX + 15, _CX + 15] if NS != 1 else [_CX - 160]
def tile_xy(i):
    cols = 2 if NS in (2, 4) else (1 if NS == 1 else 3)
    return TILE_X[i % cols], TILE_Y[i // cols]
def fit(name, size, text, maxw):
    f = font(name, size)
    while f.getlength(text) > maxw: f = font(name, f.size - 2)
    return f
class EndLayout:
    def __init__(self):
        self.readers = [Reader(s[1], s[2] + 0.8, s[3] - s[2] - 0.8, TILE_W, TILE_H, loop=True) for s in SKILLS]
        fm = fit('Inter-ExtraBold.otf', 104, T1_MAIN, 1000); fa = lora(96)
        self.t1 = make_line(T1_MAIN, fm, DARK, _CX, 330) + make_line(T1_ACC, fa, ORANGE_T, _CX, 470, glow=GLOW_ACC, start=14)
        fm2 = fit('Inter-ExtraBold.otf', 104, T2_MAIN, 1000)
        self.t2 = make_line(T2_MAIN, fm2, DARK, _CX, 330) + [pill_item(T2_PILL, _CX, 474, 12)]
        lab = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lab)
        for i, s in enumerate(SKILLS):
            x, y = tile_xy(i)
            d.text((x + TILE_W / 2, y + TILE_H + 48), '/' + s[0], font=F_LABEL, fill=(95, 93, 88), anchor='mm')
            sh = Image.new('RGBA', (TILE_W + 60, TILE_H + 60), (0, 0, 0, 0))
            ImageDraw.Draw(sh).rounded_rectangle((30, 36, 30 + TILE_W, 36 + TILE_H), 28, fill=(0, 0, 0, 40))
            lab.alpha_composite(sh.filter(ImageFilter.GaussianBlur(12)), (x - 30, y - 30))
        self.labels = lab
    def render(self, j, tt):
        """j: tile frame index, tt: frames since title start (None = no title)"""
        im = Image.new('RGBA', (W, H), BG + (255,)); im.alpha_composite(self.labels)
        m = rmask(TILE_W, TILE_H, 28)
        for i, r in enumerate(self.readers):
            fr = r.get(j); im.paste(fr, tile_xy(i), m)
        if tt is not None and tt >= 0:
            if tt < T1_HOLD + T_EXIT:
                draw_words(im, self.t1, tt, tt - T1_HOLD if tt >= T1_HOLD else None)
            else:
                draw_words(im, self.t2, tt - T1_HOLD - T_EXIT)
        return im.convert('RGB')

# ---------------------------------------------------------------- segment render
CARD = (58, 620, 986, 2270)
THUMB_IN = (76, 1136, 370, 1428)
THUMB_OUT = (986, 30, 1384, 326)

def render_segment(k):
    p = plan(k); end = (k == NS)
    cmd = p['cmd']; idle, A, C, total = p['idle'], p['A'], p['C'], p['total']
    header = build_header(); editbtn = build_editbtn(); greet = build_greeting(); kbd = build_keyboard()
    reply = build_reply_bar()
    in_top = 1390 if end else 1096
    incard = build_input_card(in_top, not end)
    popups = {}
    if not end:
        name, f, s0, s1, desc = SKILLS[k]
        thumb_src = grab(f, 0.4)
        tag = build_tag(cmd)
        reader = Reader(f, s0, s1 - s0, W, H)
        order = [SKILLS[k]] + [s for s in SKILLS if s is not SKILLS[k]]
        card = CARD
    else:
        tag = build_tag(KEYWORD, bg=(234, 232, 225), col=DARK)
        layout = EndLayout()
        card = (58, 600, 986, 2250)
    enc = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', str(FPS), f'{OUT}/seg{k}.mp4'],
                           stdin=subprocess.PIPE)
    full_start = C + DITHER + CARDF + ZOOM
    for fr in range(total):
        # fast path: full-screen clip
        if not end and fr >= full_start:
            enc.stdin.write(reader.get(fr - C).tobytes()); continue
        base = Image.new('RGBA', (W, H), BG + (255,))
        tb = 0.0 if fr < A else ease((fr - A) / TRANS)  # transition progress
        # --- typed text state
        nchar = int(clamp((fr - idle) / CH + 1, 0, len(cmd))) if fr >= idle else 0
        typed = cmd[:nchar]
        fc = idle + len(cmd) * CH  # complete frame
        # --- home layers
        if tb < 1:
            a = 1 - clamp(tb * 1.6)
            paste_rgba(base, greet, 0, 398, a)
            # autocomplete
            if not end and typed.startswith('/') and fr < fc + 4:
                items = [(s[0], s[4]) for s in order if ('/' + s[0]).startswith(typed)][:2]
                if items:
                    hl = 0 if fr >= fc else -1
                    ac = build_autocomplete(items, hl)
                    paste_rgba(base, ac, 44, 1072 - ac.height, a)
            ky = KB_TOP + tb * (H - KB_TOP + 40)
            ic = incard if tb == 0 else with_alpha(incard, 1 - clamp(tb * 1.4))
            iy = in_top + tb * 120
            base.alpha_composite(ic, (34, int(iy)))
            d = ImageDraw.Draw(base)
            ta = 1 - clamp(tb * 2)
            if ta > 0:
                done = (not end) and fr >= fc + 3
                col = ORANGE_T if done else DARK
                tx, ty = 80, iy + (412 if not end else 92)
                if typed:
                    d.text((tx, ty), typed, font=F_INPUT, fill=lerpc(BG, col, ta), anchor='lm')
                cw = F_INPUT.getlength(typed) if typed else 0
                if (fr // 15) % 2 == 0 or fr < fc:
                    d.rectangle((tx + cw + 4, ty - 36, tx + cw + 8, ty + 36), fill=lerpc(WHITE, ORANGE, ta))
                # send button
                press = 1.0 if not (A - SEND <= fr < A) else 0.88
                sx, sy, r = 1356, iy + (528 if not end else 222), 58 * press
                d.ellipse((sx - r, sy - r, sx + r, sy + r), fill=lerpc(WHITE, ORANGE, ta))
                icon_up(d, sx, sy, lerpc(ORANGE, (255, 255, 255), ta), w=6, s=int(20 * press))
            base.alpha_composite(kbd, (0, int(ky)))
            if tb == 0:
                d = ImageDraw.Draw(base)
                if typed: d.text((240, 1802), '“' + typed + '”', font=F_BAR, fill=DARK, anchor='mm')
                # key popup (typewriter): show for 3 frames after each char
                if fr >= idle and nchar > 0 and fr < fc + 1:
                    c = cmd[nchar - 1]; kp = key_pos(c)
                    if kp and (fr - idle) % CH < CH + 1:
                        if c not in popups: popups[c] = build_popup(c)
                        base.alpha_composite(popups[c], (int(kp[0] - 100), int(kp[1] - 180)))
        # --- chat layers
        if tb > 0:
            ra = clamp((tb - 0.25) / 0.75)
            paste_rgba(base, reply, 34, 2324 + (1 - ra) * 60, ra)
        base.alpha_composite(header, (0, 0))
        # thumbnail
        if not end:
            if tb < 1:
                bx = [lerp(a_, b_, tb) for a_, b_ in zip(THUMB_IN, THUMB_OUT)]
            else:
                bx = THUMB_OUT
            tw_, th_ = int(bx[2] - bx[0]), int(bx[3] - bx[1])
            tim = thumb(thumb_src, tw_, th_)
            if tb == 0 or True:
                base.paste(tim, (int(bx[0]), int(bx[1])), rmask(tw_, th_, 28))
            if tb < 0.3:
                d = ImageDraw.Draw(base); xa = 1 - tb / 0.3
                cx_, cy_ = bx[2] - 40, bx[1] + 40
                d.ellipse((cx_ - 22, cy_ - 22, cx_ + 22, cy_ + 22), fill=lerpc((200, 200, 200), (25, 25, 25), xa))
                d.line((cx_ - 8, cy_ - 8, cx_ + 8, cy_ + 8), fill=(255, 255, 255), width=4); d.line((cx_ - 8, cy_ + 8, cx_ + 8, cy_ - 8), fill=(255, 255, 255), width=4)
        base.alpha_composite(editbtn, (1262, 50))
        # tag pop
        if fr >= A + 8:
            q = (fr - A - 8) / 9
            sc = 0.6 + 0.5 * easeout(q) - 0.1 * clamp((q - 0.6) / 0.4) if q < 1 else 1.0
            al = clamp(q * 2.5)
            tg = tag if abs(sc - 1) < 0.01 else tag.resize((int(tag.width * sc), int(tag.height * sc)), Image.BILINEAR)
            ty0 = 352 if not end else 270
            cxr = 1384 - tag.width / 2; cyr = ty0 + 50
            paste_rgba(base, tg, cxr - tg.width / 2, cyr - tg.height / 2, al)
        # editing line + card
        if fr >= C:
            j = fr - C
            d = ImageDraw.Draw(base)
            ly = 546 if not end else 456
            star(d, 86, ly, 30, ORANGE, rot=j * 6 if j < DITHER else 0)
            if end:
                msg = REPLY_MSG
                ma = clamp(j / 8)
                d.text((150, ly), msg, font=F_EDIT, fill=lerpc(BG, (60, 58, 54), ma), anchor='lm')
            elif j < DITHER + 4:
                msg = f'Editing with {SKILLS[k][0]}...'
                x = 150; hp = (j / DITHER) * (len(msg) + 10) - 5
                fade = 1 - clamp((j - DITHER) / 4)
                for ci, ch in enumerate(msg):
                    t_ = clamp(1 - abs(ci - hp) / 5)
                    col = lerpc((160, 158, 152), (50, 48, 44), t_)
                    d.text((x, ly), ch, font=F_EDIT, fill=lerpc(BG, col, fade), anchor='lm')
                    x += F_EDIT.getlength(ch)
            # source frame
            if end:
                tt = j - DITHER if j >= DITHER else None
                full = layout.render(j, tt)
            else:
                full = reader.get(j)
            zq = ease((j - DITHER - CARDF) / ZOOM) if j >= DITHER + CARDF else 0
            if end: zq = ease((j - DITHER - 16) / ZOOM) if j >= DITHER + 16 else 0
            if zq >= 0.999:
                enc.stdin.write(full.convert('RGB').tobytes()); continue
            if zq <= 0:
                # card lives inside the (scaled) phone screen
                rw, rh = card[2] - card[0], card[3] - card[1]
                vid = full.resize((rw, rh), Image.BILINEAR)
                if j < DITHER:
                    dp = j / DITHER
                    dimg = dither(vid, dp, seed=fr)
                    va = clamp((dp - 0.62) / 0.38)
                    vid = Image.blend(dimg, vid, va) if va > 0 else dimg
                base.paste(vid, (card[0], card[1]), rmask(rw, rh, 36))
                out = compose(base)
            else:
                # zoom from the card's on-screen (safe-zone) rect to full frame
                out = compose(base)
                scard = [SX0 + card[0] * SS, SY0 + card[1] * SS, SX0 + card[2] * SS, SY0 + card[3] * SS]
                rect = [lerp(a_, b_, zq) for a_, b_ in zip(scard, (0, 0, W, H))]
                rw, rh = int(round(rect[2] - rect[0])), int(round(rect[3] - rect[1]))
                rad = int(36 * SS * (1 - zq))
                vid = full.resize((rw, rh), Image.BILINEAR)
                sh = Image.new('RGBA', (rw + 80, rh + 80), (0, 0, 0, 0))
                ImageDraw.Draw(sh).rounded_rectangle((40, 50, 40 + rw, 50 + rh), rad, fill=(0, 0, 0, int(60 * (1 - zq))))
                out = out.convert('RGBA'); out.alpha_composite(sh.filter(ImageFilter.GaussianBlur(18)), (int(rect[0]) - 40, int(rect[1]) - 40))
                out.paste(vid, (int(rect[0]), int(rect[1])), rmask(rw, rh, max(rad, 1)))
            enc.stdin.write(out.convert('RGB').tobytes()); continue
        enc.stdin.write(compose(base).tobytes())
    enc.stdin.close(); enc.wait()

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if sys.argv[2] == 'plan':
        print(json.dumps(full_plan(), indent=1, ensure_ascii=False))
    else:
        render_segment(int(sys.argv[2]))
```

### `scripts/audio.py`
```python
#!/usr/bin/env python3
"""Claude Tutorial audio mix. Usage: audio.py config.json
SFX only from SOUND_HAY_DAY.MP3 (no outside sounds). Voice of the clips only if config keep_voice=true."""
import sys, os, subprocess, wave, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render import *   # reads the same config from sys.argv[1]
SR = 48000
def dec(f):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True).stdout
    return np.frombuffer(b, np.int16).astype(np.float32).reshape(-1, 2) / 32768
segs = full_plan(); total = (segs[-1]['t0'] + segs[-1]['total']) / FPS
mix = np.zeros((int(total * SR) + SR, 2), np.float32)
sfx = dec(CFG.get('sfx', os.path.join(os.path.dirname(__file__), '..', 'assets', 'SOUND_HAY_DAY.MP3')))
log = []
def place(x, at, gain):
    i = int(at * SR); n = min(len(x), len(mix) - i); mix[i:i + n] += x[:n] * gain
def S(rng, fr, gain=1.0, tag=''):
    x = sfx[int(rng[0] * SR):int(rng[1] * SR)].copy()
    x[:150] *= np.linspace(0, 1, 150)[:, None]; m = int(0.04 * SR); x[-m:] *= np.linspace(1, 0, m)[:, None]
    x *= min(4.0, 0.89 / (np.abs(x).max() + 1e-9))          # every SFX peak-normalised to -1 dB: loud & clear
    place(x, fr / FPS, gain); log.append((round(fr / FPS, 2), tag))
# sound map inside SOUND_HAY_DAY.MP3 (seconds)
TICK = (0.154, 0.221)                                        # soft key tick (typewriter)
WHOOSH = [(0.59, 0.91), (12.52, 12.98)]                      # zoom-to-fullscreen, alternated
for k, p in enumerate(segs):
    t0 = p['t0']
    for i, c in enumerate(p['cmd']):
        S(TICK, t0 + p['idle'] + i * CH, 0.30, 'tick')
    if k < NS:
        if CFG.get('keep_voice', False):
            n, f, s, e, _ = SKILLS[k]
            a = dec(os.path.join(SRC, f))[int(s * SR):int(e * SR)].copy()
            a[:int(.04 * SR)] *= np.linspace(0, 1, int(.04 * SR))[:, None]; a[-int(.15 * SR):] *= np.linspace(1, 0, int(.15 * SR))[:, None]
            place(a, (t0 + p['C']) / FPS, 0.85)
        S(POPS[k % 6], t0 + p['A'] + 8, 1.0, 'tag pop')
        S(REVEALS[k % 6], t0 + p['C'], 0.9, 'reveal')
        w = WHOOSH[k % 2]
        if w == REVEALS[k % 6]: w = WHOOSH[(k + 1) % 2]
        S(w, t0 + p['C'] + DITHER + CARDF - 3, 0.85, 'zoom')
    else:
        S(POPS[0], t0 + p['A'] + 8, 1.0, 'bubble')
        S((10.12, 11.0), t0 + p['C'], 0.8, 'grid reveal')
        tt = t0 + p['C'] + DITHER
        S((8.816, 9.35), tt, 1.0, 'title1'); S((1.197, 2.03), tt + 14, 0.7, 'accent')
        S((13.81, 14.28), tt + T1_HOLD + T_EXIT, 1.0, 'title2'); S(POPS[3], tt + T1_HOLD + T_EXIT + 12, 1.0, 'pill')
mix = mix[:int(total * SR)]
mix = np.tanh(mix * 1.05) / np.tanh(1.05) * 0.97                 # soft limiter
os.makedirs(OUT, exist_ok=True)
w = wave.open(os.path.join(OUT, 'mix.wav'), 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.clip(mix, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
print(f'{total:.2f}s', [l for l in log if l[1] != 'tick'])
```

### `scripts/build.sh`
```bash
#!/usr/bin/env bash
# Usage: build.sh config.json   -> <out_dir>/final.mp4 (1440x2560, 30fps, H.264 + AAC 320k)
set -euo pipefail
CFG="$(realpath "$1")"; HERE="$(cd "$(dirname "$0")" && pwd)"
OUT=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1])).get('out_dir','./out'))" "$CFG")
N=$(python3 -c "import json,sys;print(len(json.load(open(sys.argv[1]))['items']))" "$CFG")
mkdir -p "$OUT"; rm -f "$OUT"/seg*.mp4
seq 0 "$N" | xargs -P "$(nproc)" -I{} python3 "$HERE/render.py" "$CFG" {}
python3 "$HERE/audio.py" "$CFG"
: > "$OUT/list.txt"; for k in $(seq 0 "$N"); do echo "file 'seg$k.mp4'" >> "$OUT/list.txt"; done
ffmpeg -y -v error -f concat -safe 0 -i "$OUT/list.txt" -i "$OUT/mix.wav" -map 0:v -map 1:a -c:v copy \
  -c:a aac -b:a 320k -shortest -movflags +faststart "$OUT/final.mp4"
ffprobe -v error -show_entries format=duration:stream=width,height -of compact "$OUT/final.mp4"
```

## Tài nguyên đi kèm mẫu (tool Dat.Banquyen tự thêm khi đóng gói)
Thư mục: {{SKILLS}}/tutorial-reel/_assets/ — gồm: fonts/DejaVuSans-Bold.ttf, fonts/DejaVuSans-ExtraLight.ttf, fonts/DejaVuSans.ttf, fonts/DejaVuSerif-BoldItalic.ttf, fonts/Inter-ExtraBold.otf, fonts/Inter-Light.otf, fonts/Inter-Medium.otf, fonts/Inter-Regular.otf, sfx/SOUND HAY DAY.MP3.
- Font, SFX skill nhắc tới: LUÔN lấy đúng file trong thư mục này (nạp font bằng đường dẫn file). Không thay font, SFX khác.
- Không cần xin người dùng gửi SFX/font nếu đã có ở đây.
