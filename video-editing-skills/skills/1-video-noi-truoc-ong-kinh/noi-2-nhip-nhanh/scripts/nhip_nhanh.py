"""Mẫu NHỊP NHANH: dựng theo kiểu reel của Herk Edit Kit (Nate Herk, MIT) bằng HyperFrames.

Dùng: python3 nhip_nhanh.py <job_dir> [--draft] [--out ten.mp4]
Cần:  media/cut.mp4 + analysis/words_cut.json (chạy cat_cut.py trước), <job>/nhip-nhanh.json.
Ra:   <job>/build-nhip-nhanh/index.html (dự án HyperFrames sửa được) và <job>/out/<ten>.mp4.
Kế hoạch: xem references/nhip-nhanh.md.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import vn_words  # noqa: E402

SK = Path(__file__).resolve().parent.parent
job = Path(sys.argv[1]).resolve()
draft = "--draft" in sys.argv
name = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else ("nhip-nhanh-nhap.mp4" if draft else "nhip-nhanh.mp4")
P = json.load(open(job / "nhip-nhanh.json"))
W = json.load(open(job / "analysis/words_cut.json"))
DUR = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                            str(job / "media/cut.mp4")], capture_output=True, text=True).stdout)
LEAD = 2 / 30
FACE_Y = P.get("faceY", 1056)          # tâm mặt (px, khung 1080x1920 của cut.mp4)
SPLIT_TOP = P.get("splitTop", 880)     # đường nối cảnh chèn / người nói

B = job / "build-nhip-nhanh"
(B / "assets").mkdir(parents=True, exist_ok=True)


def link(src, dst):
    dst = B / "assets" / dst
    if dst.exists() or dst.is_symlink():
        dst.unlink()
    try:
        dst.hardlink_to(src)
    except OSError:
        shutil.copy(src, dst)


link(job / "media/cut.mp4", "source.mp4")
for f in ("Montserrat.ttf", "PlayfairDisplay-Italic.ttf"):
    link(SK / "assets/fonts" / f, f)
gsap = SK / "assets/vendor/gsap.min.js"
if not gsap.exists():
    sys.exit("Thiếu assets/vendor/gsap.min.js: chạy scripts/setup.sh trước.")
link(gsap, "gsap.min.js")

# ---- shots
shots = sorted(P["shots"], key=lambda s: s["t"])
for k, s in enumerate(shots):
    s["end"] = shots[k + 1]["t"] if k + 1 < len(shots) else DUR
CAP_Y = {"split": SPLIT_TOP, "full": P.get("capY", 1450), "punch": P.get("capY", 1450) + 70, "card": P.get("capY", 1450) + 20}


def shot_at(t):
    return next((s for s in shots if s["t"] <= t < s["end"]), shots[-1])


clips, anims, sfx = [], [], []
for k, s in enumerate(shots):
    a, b, lay = s["t"], s["end"], s["layout"]
    d = round(b - a, 3)
    anims.append(f'tl.set("#s{k}",{{visibility:"visible"}},{a});tl.set("#s{k}",{{visibility:"hidden"}},{b});')
    common = f'data-start="{a}" data-duration="{d}" data-media-start="{a}" muted playsinline preload="auto" src="assets/source.mp4"'
    if lay == "split":
        link(job / "media" / s["broll"], f"b{k}{Path(s['broll']).suffix}")
        top = -(FACE_Y - 436)
        clips.append(f'<div class="shot" id="s{k}"><div class="lower"><video id="v{k}" class="clip" data-track-index="2" {common} style="top:{top}px"></video></div>'
                     f'<div class="upper"><video id="b{k}" class="clip" data-track-index="3" data-start="{a}" data-duration="{d}" '
                     f'data-media-start="{s.get("brollStart", 0)}" muted playsinline preload="auto" src="assets/b{k}{Path(s["broll"]).suffix}"></video></div>'
                     f'<div class="seam"></div></div>')
        anims.append(f'tl.fromTo("#b{k}",{{scale:1}},{{scale:1.07,duration:{d},ease:"none"}},{a});')
        if k:
            sfx.append(("whoosh", a - 0.15, 0.9))
    else:
        clips.append(f'<div class="shot" id="s{k}"><video id="v{k}" class="clip full" data-track-index="2" {common}></video></div>')
        if lay == "punch":
            anims.append(f'tl.fromTo("#v{k}",{{scale:1.34}},{{scale:1.40,duration:{d},ease:"none"}},{a});')
        elif lay == "card":
            anims.append(f'tl.fromTo("#v{k}",{{scale:1.0}},{{scale:1.16,duration:0.8,ease:"power3.inOut"}},{a});')
        else:
            anims.append(f'tl.fromTo("#v{k}",{{scale:1.0}},{{scale:1.03,duration:{d},ease:"none"}},{a});')

# ---- glass cards
cards_html = []
for k, s in enumerate(shots):
    if s["layout"] != "card":
        continue
    c, a, b = s["card"], s["t"], s["end"]
    cid = f"card{k}"
    items = c.get("items", [])
    li = "".join(f'<li><span class="dash">—</span><span>{x["label"] if isinstance(x, dict) else x}</span></li>' for x in items)
    cards_html.append(f'<div id="{cid}" class="clip glass" data-start="{a}" data-duration="{round(b - a, 3)}" data-track-index="5">'
                      f'<div class="sheen"><div class="bar"></div></div><div class="gc"><div class="tag">{c.get("tag", "")}</div>'
                      f'<h2>{c["title"]}</h2>{"<ul>" + li + "</ul>" if items else ""}</div></div>')
    anims += [f'tl.fromTo("#{cid}",{{opacity:0,x:-92}},{{opacity:1,x:0,duration:0.52,ease:"power3.out"}},{a + 0.14});',
              f'tl.fromTo("#{cid} .tag, #{cid} h2",{{opacity:0,y:14}},{{opacity:1,y:0,duration:0.42,ease:"power3.out",stagger:0.06}},{a + 0.28});',
              f'tl.fromTo("#{cid} .bar",{{x:-200}},{{x:1000,duration:0.78,ease:"power2.out"}},{a + 0.18});']
    sfx.append(("tap", a + 0.14, 0.7))
    for n, it in enumerate(items):
        t = it["at"] - LEAD if isinstance(it, dict) and "at" in it else a + 0.6 + n * 0.5
        anims.append(f'tl.fromTo("#{cid} li:nth-child({n + 1})",{{opacity:0,x:-30}},{{opacity:1,x:0,duration:0.32,ease:"power3.out"}},{t});')
        sfx.append(("click", t, 0.6))

# ---- captions: 1-3 words, hard swap 2 frames early, one look (dark box, thin light edge), serif accent on few chunks
groups = vn_words.group(W, P.get("chunks"), 3)
accent = {vn_words.norm(x) for x in P.get("accent", [])}
caps = []
for g in groups:
    caps.append({"t": max(0, g["start"] - LEAD), "text": g["text"], "serif": vn_words.norm(g["text"]) in accent})
for x, y in zip(caps, caps[1:]):
    x["end"] = y["t"] if y["t"] - x["t"] < 1.2 else x["t"] + 1.2
caps[-1]["end"] = DUR
cap_html = [f'<div class="clip capwrap" data-start="{c["t"]:.3f}" data-duration="{c["end"] - c["t"]:.3f}" data-track-index="6" '
            f'style="top:{CAP_Y[shot_at(c["t"] + 0.07)["layout"]]}px"><span class="cap{" serif" if c["serif"] else ""}">{c["text"]}</span></div>'
            for c in caps]

# ---- audio: voice + music ~11 dB under + soft sfx, master -14 LUFS
for nm, expr, dur in (("whoosh", "anoisesrc=d=0.45:c=pink:a=0.6", None), ("tap", "aevalsrc=0.6*sin(2*PI*180*t)*exp(-38*t)+0.25*sin(2*PI*1200*t)*exp(-90*t):d=0.18", None),
                      ("click", "aevalsrc=0.5*sin(2*PI*2400*t)*exp(-140*t):d=0.06", None)):
    af = ["-af", "highpass=f=700,lowpass=f=5000,afade=t=in:d=0.25,afade=t=out:st=0.25:d=0.2,volume=0.5"] if nm == "whoosh" else []
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", expr, *af, "-ar", "48000", "-ac", "2", str(B / f"assets/{nm}.wav")], check=True)
inputs, chains, labels = ["-i", str(job / "media/cut.mp4")], ["[0:a]aresample=48000[v0]"], ["[v0]"]
n_in = 1
if P.get("music"):
    inputs += ["-stream_loop", "-1", "-i", str(job / "media" / P["music"])]
    chains.append(f"[{n_in}:a]atrim=0:{DUR},loudnorm=I={-16 - P.get('musicDb', 11)}:TP=-3,afade=t=in:d=1.6,afade=t=out:st={max(0, DUR - 0.8)}:d=0.8,aresample=48000[m]")
    labels.append("[m]"); n_in += 1
for i, (nm, t, vol) in enumerate(sfx):
    inputs += ["-i", str(B / f"assets/{nm}.wav")]
    ms = int(max(0, t) * 1000)
    chains.append(f"[{n_in}:a]adelay={ms}|{ms},volume={vol}[s{i}]")
    labels.append(f"[s{i}]"); n_in += 1
fc = ";".join(chains) + ";" + "".join(labels) + f"amix=inputs={len(labels)}:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[o]"
subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", fc, "-map", "[o]", "-t", str(DUR), "-ar", "48000",
                str(B / "assets/mix.wav")], check=True)

CSS = (SK / "assets/nhip-nhanh/style.css").read_text()
html = f"""<!doctype html>
<html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920">
<script src="assets/gsap.min.js"></script>
<style>{CSS}
.upper{{height:{SPLIT_TOP}px}}.lower{{top:{SPLIT_TOP}px;height:{1920 - SPLIT_TOP}px}}.seam{{top:{SPLIT_TOP - 2}px}}
.shot video.full{{transform-origin:50% {FACE_Y / 19.2:.1f}%}}</style></head><body>
<div id="root" data-composition-id="nhip-nhanh" data-start="0" data-duration="{DUR:.3f}" data-width="1080" data-height="1920">
{chr(10).join(clips)}
{chr(10).join(cards_html)}
{chr(10).join(cap_html)}
<audio id="mix" data-start="0" data-duration="{DUR:.3f}" data-track-index="9" data-media-start="0" data-volume="1" data-has-audio="true" src="assets/mix.wav" preload="auto"></audio>
</div>
<script>
window.__timelines=window.__timelines||{{}};
const tl=gsap.timeline({{paused:true}});
{chr(10).join(anims)}
tl.set({{}},{{}},{DUR:.3f});
window.__timelines["nhip-nhanh"]=tl;
</script></body></html>
"""
(B / "index.html").write_text(html)
(job / "out").mkdir(exist_ok=True)
tmp = B / "render.mp4"
subprocess.run(["hyperframes", "render", ".", "-o", str(tmp), "-q", "draft" if draft else "delivery"], cwd=B, check=True)
out = job / "out" / name
vf = ["-vf", "scale=720:1280:flags=lanczos"] if draft else []
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), *vf, "-c:v", "libx264", "-crf", "23" if draft else "18", "-preset", "medium",
                "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)], check=True)
tmp.unlink()
qc = job / "out" / f"qc-{out.stem}"
qc.mkdir(exist_ok=True)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(out), "-vf", "fps=2,scale=180:-1,tile=8x4", str(qc / "sheet-%02d.jpg")], check=True)
print(f"{len(shots)} cảnh, {len(caps)} cụm chữ -> {out}\nBảng ảnh QC: {qc}")
