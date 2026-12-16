"""Cut job.json "shots" into <job>/hyperframes/assets/footage.mp4 (1080x1920, 30 fps, frame-exact).
Each shot = {"at": <time or word ref>, "clip": "<cat>-<id>", "from": <second in source>, "note": "cụm lời"}.
A shot lasts until the next shot's "at" (the last one until job "end"), so a cut lands on the word.
Run: python3 cut_footage.py <job>"""
import json, os, subprocess, sys
from pathlib import Path
from tref import resolver

JOB = Path(sys.argv[1]).resolve()
C = json.loads((JOB / "job.json").read_text(encoding="utf-8"))
T = resolver(JOB)
END = T(C["end"])
shots = C["shots"]
work = JOB / "work/shots"; work.mkdir(parents=True, exist_ok=True)
lst, plan = [], []
for i, s in enumerate(shots):
    a = T(s["at"])
    b = T(shots[i + 1]["at"]) if i + 1 < len(shots) else END
    nf = round(b * 30) - round(a * 30)
    if nf < 12:
        print(f"WARN shot {i} ({s.get('note', '')}) only {nf} frames")
    src = JOB / "source/raw" / f"{s['clip']}.mp4"
    out = work / f"{i:02d}.mp4"
    # iPhone clips are HDR (HLG, bt2020). Bring them to SDR bt709 here, otherwise HyperFrames renders
    # HDR and needs ~30 GB of temp frames. HLG ~ bt2020 gamma, so the colorspace filter is close enough.
    trc = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_transfer",
                          "-of", "csv=p=0", str(src)], capture_output=True, text=True).stdout.strip().strip(",").split(",")[0]
    pre = "colorspace=all=bt709:iall=bt2020:itrc=bt2020-10:format=yuv420p," if trc in ("arib-std-b67", "bt2020-10", "smpte2084") else ""
    if s.get("still"):   # shaky clip: hold its sharpest frame ("from") with a slow 100->106% push-in
        png = work / f"{i:02d}.png"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(s["from"]), "-i", str(src), "-frames:v", "1",
                        "-vf", pre + "scale=2160:3840:force_original_aspect_ratio=increase,crop=2160:3840", str(png)], check=True)
        inp = ["-loop", "1", "-framerate", "30", "-i", str(png)]
        vf = (f"zoompan=z='1+0.06*on/{nf}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,"
              "setsar=1,format=yuv420p")
    else:
        inp = ["-ss", str(s["from"]), "-i", str(src), "-t", str(nf / 30 + 0.5)]
        vf = pre + "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1,format=yuv420p"
    subprocess.run(["ffmpeg", "-v", "error", "-y", *inp, "-frames:v", str(nf), "-an",
                    "-vf", vf,
                    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
                    "-c:v", "libx264", "-crf", "18", "-preset", "fast", str(out)], check=True)
    lst.append(f"file '{out}'")
    plan.append({"at": round(a, 3), "frames": nf, **s})
(work / "list.txt").write_text("\n".join(lst))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(work / "list.txt"), "-c", "copy",
                str(JOB / "hyperframes/assets/footage.mp4")], check=True)
(JOB / "work/edit-plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(shots), "shots,", sum(p["frames"] for p in plan), "frames =", round(sum(p["frames"] for p in plan) / 30, 2), "s")
