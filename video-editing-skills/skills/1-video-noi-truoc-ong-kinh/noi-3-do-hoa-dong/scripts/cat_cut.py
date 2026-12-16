"""Cắt video theo analysis/cuts.json thành media/cut.mp4 và đổi mốc lời sang thời gian sau cắt.

Dùng: python3 cat_cut.py <job_dir> [--fix fix.json]
Ra:   media/cut.mp4 (1080x1920, 30 fps, tiếng chuẩn hoá -16 LUFS)
      analysis/words_cut.json  [{"w","start","end"}] theo giây của cut.mp4
      analysis/transcript_cut.txt  mỗi dòng một câu kèm mốc giây sau cắt (để viết kế hoạch cho các mẫu)
fix.json (tuỳ chọn): {"đây": "đấy", "le phật sĩ": "Legacy"} sửa chữ Whisper nghe sai, theo từng từ.
Mẫu Chữ Vàng không cần bước này (nó tự cắt từ edit.json); các mẫu Nhịp Nhanh, Đồ Hoạ Động, Phụ Đề Karaoke dùng nó.
"""
import json
import subprocess
import sys
from pathlib import Path

job = Path(sys.argv[1])
fix = json.load(open(sys.argv[sys.argv.index("--fix") + 1])) if "--fix" in sys.argv else {}
words = json.load(open(job / "analysis/words.json"))
cuts = json.load(open(job / "analysis/cuts.json"))
cuts = cuts.get("keep", cuts) if isinstance(cuts, dict) else cuts
src = job / "media/raw.mp4"

parts, acc, out = [], 0.0, []
for i, c in enumerate(cuts):
    a, b = c["start"], c["end"]
    parts.append(f"[0:v]trim={a}:{b},setpts=PTS-STARTPTS[v{i}];"
                 f"[0:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st={max(0, b - a - 0.02):.3f}:d=0.02[a{i}]")
    for w in words:
        if a <= w["start"] < b:
            t = fix.get(w["w"].lower(), w["w"])
            out.append({"w": t, "start": round(acc + w["start"] - a, 3), "end": round(acc + min(w["end"], b) - a, 3)})
    acc += b - a
n = len(cuts)
fc = ";".join(parts) + ";" + "".join(f"[v{i}][a{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[v][a];[v]fps=30,scale=1080:1920,setsar=1[vo];[a]loudnorm=I=-16:TP=-1.5:LRA=11[ao]"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-filter_complex", fc, "-map", "[vo]", "-map", "[ao]",
                "-c:v", "libx264", "-crf", "17", "-preset", "fast", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                str(job / "media/cut.mp4")], check=True)
(job / "analysis/words_cut.json").write_text(json.dumps(out, ensure_ascii=False))
lines, cur = [], []
for w in out:
    cur.append(w)
    if w["w"][-1:] in ".?!" or len(cur) >= 14:
        lines.append(cur); cur = []
if cur:
    lines.append(cur)
(job / "analysis/transcript_cut.txt").write_text(
    "\n".join(f"{l[0]['start']:6.2f}-{l[-1]['end']:6.2f}  " + " ".join(f"{w['w']}" for w in l) for l in lines) + "\n")
print(f"media/cut.mp4 {acc:.2f}s, {len(out)} từ -> analysis/words_cut.json, transcript_cut.txt")
