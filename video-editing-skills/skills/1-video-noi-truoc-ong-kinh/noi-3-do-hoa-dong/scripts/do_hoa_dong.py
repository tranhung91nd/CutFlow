"""Mẫu ĐỒ HOẠ ĐỘNG: đồ hoạ chuyển động viết bằng code xen giữa người nói.
Dựa trên talking-head-editor của Griffin Wooldridge (MIT): bộ kit cine.js/motion-kit.js, mỗi đoạn đồ hoạ (run)
là một hàm render(t) thuần, render ở 4 lần khung hình rồi trộn lại thành nhoè chuyển động thật.

Dùng:
  python3 do_hoa_dong.py init   <job>                 tạo <job>/do-hoa-dong/ (kit, plan.json mẫu, runs/_template.js)
  python3 do_hoa_dong.py build  <job> [r01 ...]       plan.json + runs/*.js -> trang HyperFrames rNN.html
  python3 do_hoa_dong.py snap   <job> r01 0.4,1.2     ảnh chụp run ở các giây (tính từ đầu run) để soát
  python3 do_hoa_dong.py render <job> [--draft] [--out ten.mp4]
Cần media/cut.mp4 + analysis/words_cut.json (cat_cut.py). Kế hoạch: references/do-hoa-dong.md.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import vn_words  # noqa: E402

SK = Path(__file__).resolve().parent.parent
A = SK / "assets/do-hoa-dong"
cmd, job = sys.argv[1], Path(sys.argv[2]).resolve()
M = job / "do-hoa-dong"
FPS = 30


def sh(*a, **k):
    subprocess.run([str(x) for x in a], check=True, **k)


def dur_of(f):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)],
                                capture_output=True, text=True).stdout)


if cmd == "init":
    (M / "runs").mkdir(parents=True, exist_ok=True)
    (M / "renders").mkdir(exist_ok=True)
    for d in ("kit", "assets"):
        shutil.copytree(A / d, M / d, dirs_exist_ok=True)
    (M / "fonts").mkdir(exist_ok=True)
    for f in list((A / "fonts").iterdir()) + [SK / "assets/fonts" / x for x in ("Montserrat.ttf", "PlayfairDisplay.ttf")]:
        shutil.copy(f, M / "fonts" / f.name)
    (M / "vendor").mkdir(exist_ok=True)
    g = SK / "assets/vendor/gsap.min.js"
    if not g.exists():
        sys.exit("Thiếu assets/vendor/gsap.min.js: chạy scripts/setup.sh trước.")
    shutil.copy(g, M / "vendor/gsap.min.js")
    shutil.copy(A / "examples/_template.js", M / "runs/_template.js")
    if not (M / "plan.json").exists():
        (M / "plan.json").write_text(json.dumps({"faceY": 1056, "punch": [], "capY": 0.70, "runs": [
            {"id": "r01", "a": 1.0, "b": 3.0, "note": "một câu: vật gì xuất hiện, biến thành gì, trên từ nào"}]}, ensure_ascii=False, indent=1))
    print(f"Đã tạo {M}. Viết runs/rNN.js (xem {A / 'examples'}), sửa plan.json rồi chạy build.")
    sys.exit()

P = json.load(open(M / "plan.json"))
WC = json.load(open(job / "analysis/words_cut.json"))
DUR = dur_of(job / "media/cut.mp4")

if cmd == "build":
    only = sys.argv[3:]
    WORDS = [[w["w"], w["start"]] for w in WC]
    for r in P["runs"]:
        if only and r["id"] not in only:
            continue
        s, e = round(r["a"] * FPS), round(r["b"] * FPS)
        a0, d = s / FPS, (e - s) / FPS
        js = (M / "runs" / f"{r['id']}.js").read_text()
        media = ""
        if "/*MEDIA" in js:
            for m in json.loads(js.split("/*MEDIA")[1].split("MEDIA*/")[0]):
                md = round(min(m.get("dur", d), d - m.get("start", 0)), 4)
                media += (f'<div id="vw_{m["id"]}" class="vw" style="left:{m["x"]}px;top:{m["y"]}px;width:{m["w"]}px;height:{m["h"]}px;opacity:0">'
                          f'<video id="v_{m["id"]}" class="clip" src="{m["src"]}" muted playsinline data-start="{m.get("start", 0)}" data-duration="{md}" '
                          f'data-media-start="{m.get("mstart", 0)}" data-track-index="{m.get("track", 1)}"></video></div>')
        html = f"""<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=1080, height=1920">
<link rel="stylesheet" href="kit/cine.css"><style>#root,#stage{{width:1080px;height:1920px}}</style></head><body>
<div id="root" data-composition-id="root" data-start="0" data-duration="{d:.4f}" data-fps="{FPS}" data-width="1080" data-height="1920" style="width:1080px;height:1920px">
<div id="stage"><div class="bgl"></div><div id="media">{media}</div></div><div class="vig"></div>
</div>
<script src="vendor/gsap.min.js"></script><script src="kit/motion-kit.js"></script><script src="kit/cine.js"></script>
<script>window.T0={a0:.5f};window.DUR={d:.4f};window.W=1080;window.H=1920;const WORDS={json.dumps(WORDS, ensure_ascii=False)};
const at=(t)=>t-{a0:.5f};
const nz=(s)=>s.normalize('NFC').toLowerCase().replace(/[^\\p{{L}}\\p{{N}}]/gu,'');
const wt=(w,n=0)=>{{const k=nz(w);let c=0;for(const[x,t]of WORDS){{if(t<{a0:.5f}-0.05)continue;if(nz(x)===k){{if(c===n)return t-{a0:.5f};c++;}}}}throw new Error('wt: không có "'+w+'" #'+n+' trong run');}};</script>
<script>{js}</script>
<script>C.boot();</script>
</body></html>"""
        (M / f"{r['id']}.html").write_text(html)
        print(r["id"], e - s, "khung", round(d, 2), "s")

elif cmd == "snap":
    rid, ts = sys.argv[3], [float(x) for x in sys.argv[4].split(",")]
    tmp = M / "renders" / f"{rid}_snap.mp4"
    sh("hyperframes", "render", ".", "-c", f"{rid}.html", "-o", tmp, "-q", "draft", cwd=M)
    ims = []
    for i, t in enumerate(ts):
        f = M / "renders" / f"{rid}_snap{i}.jpg"
        sh("ffmpeg", "-v", "error", "-y", "-ss", t, "-i", tmp, "-frames:v", 1, "-vf", "scale=360:-1", f)
        ims.append(f)
    args = sum([["-i", str(f)] for f in ims], [])
    sh("ffmpeg", "-v", "error", "-y", *args, "-filter_complex", "".join(f"[{i}]" for i in range(len(ims))) + f"hstack={len(ims)}" if len(ims) > 1 else "null",
       M / "renders" / f"{rid}_snap.jpg")
    print(M / "renders" / f"{rid}_snap.jpg")

elif cmd == "render":
    draft = "--draft" in sys.argv
    name = sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else ("do-hoa-dong-nhap.mp4" if draft else "do-hoa-dong.mp4")
    R = M / "renders"
    sub = 2 if draft else 4
    for r in P["runs"]:   # nhoè chuyển động: render sub× khung hình rồi trộn tmix (giống render.sh của Griffin)
        hi = R / f"{r['id']}_hi.mp4"
        sh("hyperframes", "render", ".", "-c", f"{r['id']}.html", "-o", hi, "--fps", FPS * sub, "-q", "draft" if draft else "high", cwd=M)
        wts = " ".join(["1"] * sub)
        sh("ffmpeg", "-v", "error", "-y", "-i", hi, "-vf", f"tmix=frames={sub}:weights='{wts}',select='not(mod(n-{sub - 1}\\,{sub}))',setpts=N/{FPS}/TB",
           "-r", FPS, "-c:v", "libx264", "-preset", "slow", "-crf", 14, "-pix_fmt", "yuv420p", R / f"{r['id']}.mp4")
        hi.unlink()
    # phụ đề: cụm tối đa 4 âm tiết, từ đang nói màu nhấn, ẩn trong lúc có run
    ff = [(r["a"], r["b"]) for r in P["runs"]]
    cards = []
    for g in vn_words.group(WC, P.get("chunks"), 4):
        t0 = g["start"]
        if any(a - 0.05 <= t0 < b for a, b in ff):
            continue
        cards.append({"t0": t0, "w": [[u["w"], u["start"], u["end"]] for u in g["words"]]})
    for i, c in enumerate(cards):
        nxt = cards[i + 1]["t0"] if i + 1 < len(cards) else DUR
        last = c["w"][-1][2]
        t1 = nxt if nxt - last < 1.0 else last + 0.25
        c["t1"] = round(min([t1] + [a for a, b in ff if a > c["t0"]]), 3)
    acc = P.get("accent", "#FEC529")
    cap = f"""<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="kit/cine.css">
<style>html,body,#root{{background:transparent!important}}#root{{width:1080px;height:1920px;position:relative}}
.cap{{position:absolute;left:50%;top:{P.get('capY', 0.70) * 100:.1f}%;transform:translate(-50%,-50%);padding:14px 28px;border-radius:18px;background:rgba(10,10,10,.62);
font-family:Geist;font-weight:600;font-size:{P.get('capSize', 60)}px;letter-spacing:-.01em;color:#fff;white-space:nowrap;display:none}}
.cap span{{display:inline-block;margin:0 .13em}}</style></head><body>
<div id="root" data-composition-id="root" data-start="0" data-duration="{DUR:.4f}" data-fps="{FPS}" data-width="1080" data-height="1920"></div>
<script src="vendor/gsap.min.js"></script><script src="kit/motion-kit.js"></script>
<script>const CARDS={json.dumps(cards, ensure_ascii=False)};const root=document.getElementById('root');
const els=CARDS.map(c=>{{const d=document.createElement('div');d.className='cap';d.innerHTML=c.w.map(w=>`<span>${{w[0]}}</span>`).join('');root.appendChild(d);return d;}});
function render(t){{CARDS.forEach((c,i)=>{{const on=t>=c.t0&&t<c.t1;els[i].style.display=on?'block':'none';if(!on)return;
const sp=els[i].children;c.w.forEach((w,j)=>{{const nx=j+1<c.w.length?c.w[j+1][1]:c.t1;sp[j].style.color=(t>=w[1]&&t<Math.max(w[2],Math.min(nx,w[2]+0.25)))?'{acc}':'#fff';}});}});}}
const tl=gsap.timeline({{paused:true}});MK.drive(tl,{DUR:.4f},render);window.__timelines={{root:tl}};</script></body></html>"""
    (M / "captions.html").write_text(cap)
    sh("hyperframes", "render", ".", "-c", "captions.html", "-o", R / "captions.mov", "--format", "mov", "--fps", FPS, "--workers", 1, cwd=M)
    # khung người nói: cảnh thường 110% mặt giữa, punch-in 130% (theo render_cut.py của Griffin)
    fy, edges = P.get("faceY", 1056), sorted({0.0, DUR, *[x for p in P.get("punch", []) for x in p]})
    parts = []
    for i, (a, b) in enumerate(zip(edges, edges[1:])):
        z = 1.30 if any(p[0] <= a < p[1] for p in P.get("punch", [])) else 1.10
        w, h = round(1080 / z / 2) * 2, round(1920 / z / 2) * 2
        y = int(min(max(fy - (0.42 if z > 1.2 else 0.5) * h, 0), 1920 - h))
        parts.append(f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS,crop={w}:{h}:{(1080 - w) // 2}:{y},scale=1080:1920:flags=lanczos,setsar=1[v{i}]")
    n = len(parts)
    fc = ";".join(parts) + ";" + "".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[base]"
    ins, last = ["-i", str(job / "media/cut.mp4")], "[base]"
    for k, r in enumerate(P["runs"]):
        ins += ["-i", str(R / f"{r['id']}.mp4")]
        fc += f";[{k + 1}:v]setpts=PTS+{r['a']}/TB[r{k}];{last}[r{k}]overlay=eof_action=pass[o{k}]"
        last = f"[o{k}]"
    ins += ["-i", str(R / "captions.mov")]
    ci = len(P["runs"]) + 1
    fc += f";{last}[{ci}:v]overlay=eof_action=pass,format=yuv420p" + (",scale=720:1280:flags=lanczos" if draft else "") + "[v]"
    fc += ";[0:a]highpass=f=70,loudnorm=I=-14:TP=-1.5:LRA=11[au]"
    (job / "out").mkdir(exist_ok=True)
    out = job / "out" / name
    sh("ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", fc, "-map", "[v]", "-map", "[au]", "-t", DUR,
       "-c:v", "libx264", "-crf", 23 if draft else 18, "-preset", "medium", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out)
    qc = job / "out" / f"qc-{out.stem}"
    qc.mkdir(exist_ok=True)
    sh("ffmpeg", "-v", "error", "-y", "-i", out, "-vf", "fps=2,scale=180:-1,tile=8x4", qc / "sheet-%02d.jpg")
    print(f"{len(P['runs'])} đoạn đồ hoạ, {len(cards)} cụm phụ đề -> {out}\nBảng ảnh QC: {qc}")
