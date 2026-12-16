"""Chép lời video gốc bằng Whisper, kèm mốc từng từ và gợi ý đoạn giữ lại (bỏ khoảng lặng).

Chạy bằng Python có mlx_whisper (scripts/setup.sh ghi đường dẫn vào <skill>/.python):
  $(cat <skill>/.python) transcribe.py <video> <out_dir> [ngôn_ngữ]
"""
import json
import subprocess
import sys
from pathlib import Path

import mlx_whisper

GAP = 0.4  # khoảng lặng dài hơn mức này thì cắt
PAD_BEFORE, PAD_AFTER = 0.06, 0.14

video, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
wav = out / "audio.wav"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video), "-vn", "-ac", "1", "-ar", "16000", str(wav)], check=True)
dur = float(subprocess.run(
    ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(video)],
    capture_output=True, text=True, check=True).stdout)

r = mlx_whisper.transcribe(str(wav), path_or_hf_repo="mlx-community/whisper-large-v3-turbo",
                           language=sys.argv[3] if len(sys.argv) > 3 else "vi", word_timestamps=True,
                           condition_on_previous_text=False)

words = [{"w": w["word"].strip(), "start": round(w["start"], 2), "end": round(w["end"], 2)}
         for s in r["segments"] for w in s.get("words", [])]
(out / "words.json").write_text(json.dumps(words, ensure_ascii=False))
(out / "transcript.txt").write_text(
    "\n".join(f"{s['start']:7.2f}-{s['end']:7.2f}  {s['text'].strip()}" for s in r["segments"]) + "\n")

cuts = []
for w in words:
    if cuts and w["start"] - cuts[-1]["end"] <= GAP:
        cuts[-1]["end"] = w["end"]
    else:
        cuts.append({"start": w["start"], "end": w["end"]})
for i, c in enumerate(cuts):
    lo = cuts[i - 1]["end"] if i else 0.0
    hi = cuts[i + 1]["start"] if i + 1 < len(cuts) else dur
    c["start"] = round(max(lo, c["start"] - PAD_BEFORE), 2)
    c["end"] = round(min(hi, c["end"] + PAD_AFTER), 2)
(out / "cuts.json").write_text(json.dumps(cuts))

kept = sum(c["end"] - c["start"] for c in cuts)
print((out / "transcript.txt").read_text())
print(f"{len(words)} từ, {len(cuts)} đoạn giữ lại, {kept:.1f}s / {dur:.1f}s gốc -> {out}/cuts.json")
