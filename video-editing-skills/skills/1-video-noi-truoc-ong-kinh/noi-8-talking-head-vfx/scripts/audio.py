import json
import math
import subprocess
from pathlib import Path

SFX = {path.stem: path for path in (Path(__file__).resolve().parents[1] / "assets/sfx").glob("*.wav")}


def _spectrum(pcm, fps):
    import numpy as np

    samples = np.frombuffer(pcm, dtype="<f4")
    count = math.ceil(len(samples) * fps / 16000)
    samples = np.pad(samples, 580)
    window = np.hanning(1160)
    edges = np.geomspace(13, 560, 27).astype(int)
    levels = np.empty((count, 26))
    for i in range(count):
        start = round(i * 16000 / fps)
        bins = np.abs(np.fft.rfft(samples[start:start + 1160] * window, 2048))
        levels[i] = np.maximum.reduceat(bins[:edges[-1]], edges[:-1])

    peaks = np.maximum(np.percentile(levels, 97, axis=0), 0.08)
    levels = np.minimum(levels / peaks, 1) ** 0.65
    padded = np.pad(levels, ((2, 2), (0, 0)), mode="edge")
    smooth = sum(w * padded[i:i + count] for i, w in enumerate((1, 2, 3, 2, 1))) / 9
    return smooth.round(3).tolist()


def make_audio(src, plan, work, fps):
    spectrum = any(event["type"] == "spectrum" for event in plan.get("events", []))
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-i", str(src)]
    voice = "[0:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo"
    filters = [voice + (",asplit[voice][speech]" if spectrum else "[voice]")]
    tracks = ["[voice]"]
    for i, cue in enumerate(plan.get("sounds", []), 1):
        name, at, gain = cue["name"], float(cue["at"]), float(cue.get("gain", 0.15))
        if name not in SFX or not (0 <= gain <= 1 and 0 <= at < math.inf):
            raise ValueError(f"Hiệu ứng âm thanh không hợp lệ: {cue}")
        cmd += ["-i", str(SFX[name])]
        tracks.append(f"[fx{i}]")
        filters.append(f"[{i}:a:0]volume={gain},adelay={round(at * 48000)}S:all=1[fx{i}]")

    if len(tracks) > 1:
        filters.append("".join(tracks) + f"amix=inputs={len(tracks)}:normalize=0:duration=first,"
                       "alimiter=limit=0.84:level=0:latency=1[mix]")
    else:
        filters.append("[voice]anull[mix]")
    cmd += ["-filter_complex", ";".join(filters), "-map", "[mix]", "-c:a", "pcm_s16le", str(work / "mix.wav")]
    if spectrum:
        cmd += ["-map", "[speech]", "-ac", "1", "-ar", "16000", "-f", "f32le", "pipe:1"]
    pcm = subprocess.check_output(cmd)
    rows = _spectrum(pcm, fps) if spectrum else []
    (work / "voice.json").write_text(json.dumps(rows, allow_nan=False))
