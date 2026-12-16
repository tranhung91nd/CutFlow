"""Mẫu PHỤ ĐỀ KARAOKE (theo Video Alchemy, MIT): phụ đề từng trang, từ đang nói đổi màu, cảnh chèn phủ kín khung.

Dùng: python3 phu_de_karaoke.py <job_dir> [--draft] [--out ten.mp4]
Cần:  media/cut.mp4 + analysis/words_cut.json (chạy cat_cut.py trước); tuỳ chọn <job>/phu-de-karaoke.json:
  {"broll": [{"src": "assets/a.mp4", "t": 2.3, "dur": 1.8, "start": 0}],   t theo giây của cut.mp4
   "highlight": "#FF9F1C", "pageMs": 1400, "fontSize": 76, "bottom": 420,
   "music": "assets/music.mp3", "musicVolume": 0.08, "chunks": [...]}       chunks: xem vn_words.py
"""
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import vn_words  # noqa: E402

SK = Path(__file__).resolve().parent.parent
job = Path(sys.argv[1]).resolve()
draft = "--draft" in sys.argv
name = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else ("phu-de-karaoke-nhap.mp4" if draft else "phu-de-karaoke.mp4")
cfg = json.load(open(job / "phu-de-karaoke.json")) if (job / "phu-de-karaoke.json").exists() else {}
W = json.load(open(job / "analysis/words_cut.json"))
DUR = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                            str(job / "media/cut.mp4")], capture_output=True, text=True).stdout)

# Token = từ ghép (đổi màu cả "rủi ro"), trang = gom token trong ~1,4 giây như createTikTokStyleCaptions.
if cfg.get("chunks"):
    toks = [{"w": g["text"], "start": g["start"], "end": g["end"]} for g in vn_words.from_chunks(W, cfg["chunks"])]
else:
    toks = vn_words.units(W)
win = cfg.get("pageMs", 1400) / 1000
pages, cur = [], []
for k in toks:
    if cur and (k["start"] - cur[0]["start"] > win or cur[-1]["w"][-1:] in ".?!"):
        pages.append(cur); cur = []
    cur.append(k)
if cur:
    pages.append(cur)
P = []
for i, pg in enumerate(pages):
    nxt = pages[i + 1][0]["start"] if i + 1 < len(pages) else DUR
    P.append({"start": round(pg[0]["start"], 3), "end": round(min(nxt, pg[0]["start"] + win + 0.6, DUR) if i + 1 < len(pages) else DUR, 3),
              "tokens": [{"text": k["w"].strip(), "start": round(k["start"], 3)} for k in pg]})
props = {"video": "cut.mp4", "duration": DUR, "pages": P, "broll": cfg.get("broll", []),
         **{k: cfg[k] for k in ("highlight", "fontSize", "bottom", "music", "musicVolume") if k in cfg}}
pf = job / "analysis/phu-de-karaoke.props.json"
pf.write_text(json.dumps(props, ensure_ascii=False))

TPL = SK / "assets/remotion"
if not (TPL / "node_modules").exists():
    sys.exit("Chưa cài thư viện Remotion: chạy scripts/setup.sh trước.")
(job / "out").mkdir(exist_ok=True)
out = job / "out" / name
extra = ["--scale=0.6667"] if draft else []
subprocess.run(["npx", "remotion", "render", "src/index.tsx", "PhuDeKaraoke", str(out), f"--props={pf}",
                f"--public-dir={job / 'media'}", "--log=error", *extra], cwd=TPL, check=True)
qc = job / "out" / f"qc-{out.stem}"
qc.mkdir(exist_ok=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out), "-vf", "fps=1,scale=200:-1,tile=8x2", str(qc / "sheet-%02d.jpg")], check=True)
print(f"{len(P)} trang phụ đề, {len(props['broll'])} cảnh chèn -> {out}\nBảng ảnh QC: {qc}")
