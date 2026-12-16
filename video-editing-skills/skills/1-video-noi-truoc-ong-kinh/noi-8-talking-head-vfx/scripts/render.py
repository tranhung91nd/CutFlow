#!/usr/bin/env python3
import json
import math
import os
import subprocess as sp
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

from audio import make_audio

SCRIPTS = Path(__file__).resolve().parent
FF = ["ffmpeg", "-nostdin", "-v", "error", "-xerror"]
TYPES = {"title", "trail", "tag", "spectrum", "writing", "sticker", "orb", "wardrobe", "route"}


def check(ok, why):
    if not ok:
        raise ValueError(why)


def probe(file):
    streams = json.loads(sp.check_output(["ffprobe", "-v", "error", "-show_streams",
                                         "-of", "json", str(file)]))["streams"]
    check(any(s["codec_type"] == "audio" for s in streams), "Cần video có lời thoại.")
    video = next(s for s in streams if s["codec_type"] == "video")
    w, h = video["width"], video["height"]
    if any(side.get("rotation", 0) % 180 for side in video.get("side_data_list", [])):
        w, h = h, w
    check(w % 2 == h % 2 == 0, "Cần kích thước video chẵn.")
    rate = Fraction(video["avg_frame_rate"]).limit_denominator(100000)
    return w, h, rate, float(video["duration"])


def prepare(plan, folder, fps, duration):
    tracks = plan.get("tracks", {})
    def xy(p):
        return isinstance(p, list) and len(p) == 2 and all(0 <= v <= 1 for v in p)

    for name, points in tracks.items():
        prev = -1
        check(points, "Thiếu điểm bám " + name)
        for row in points:
            check(len(row) == 3 and prev < row[0] <= duration+.05 and row[0] >= 0 and xy(row[1:]),
                  "Kiểm tra mốc giây và tọa độ của " + name)
            prev = row[0]
    check(plan.get("events"), "Kế hoạch chưa có hiệu ứng.")
    windows = []
    for e in plan["events"]:
        kind = e["type"]
        check(kind in TYPES, "Hiệu ứng chưa hỗ trợ " + kind)
        s, end = e["start"], e["end"]
        first, last = math.ceil(s*fps), math.ceil(end*fps)
        check(0 <= s < end <= duration+.05 and first < last, "Sai mốc thời gian " + str(e))
        e.update(first=first, last=last)
        for key in (["anchor", "to"] if kind in {"sticker", "route"} or "to" in e else ["anchor"]):
            p = e.get(key)
            check(xy(p) or (isinstance(p, str) and p in tracks), "Thiếu điểm " + key + " cho " + kind)
        if kind in {"title", "tag", "spectrum", "writing", "route"}:
            check(e.get("text", "").strip(), "Thiếu chữ cho " + kind)
        if kind == "sticker":
            file = (folder / e["file"]).resolve()
            check(file.is_file() and file.suffix.lower() in {".png", ".webp", ".svg"},
                  "Thiếu minh họa " + str(file))
            check(0 < e.get("size", .25) <= 1, "Sai kích thước minh họa.")
            e["file"] = str(file)
        if kind == "wardrobe":
            x, y, x2, y2 = e["rect"]
            check(0 <= x < x2 <= 1 and 0 <= y < y2 <= 1 and not e.get("behind"), "Sai vùng áo.")
        if e.get("behind") or kind == "wardrobe":
            windows.append(f"between(n,{first},{last-1})")
    for cue in plan.get("sounds", []):
        check(0 <= cue["at"] < duration, "Âm thanh ngoài thời lượng video.")
    return windows


def pipe(commands, work, output=None):
    procs = []
    prev = None
    try:
        for i, cmd in enumerate(commands):
            proc = sp.Popen(cmd, cwd=work, stdin=prev, stdout=output if i == len(commands)-1 else sp.PIPE)
            procs.append(proc)
            if prev:
                prev.close()
            prev = proc.stdout
        for p in reversed(procs):
            if p.wait():
                raise RuntimeError("Không thể hoàn thành bước " + p.args[0])
    finally:
        for p in procs:
            if p.poll() is None:
                p.kill()
                p.wait()


def render(src, plan_file, dest):
    check(dest.suffix.lower() == ".mp4" and not dest.exists(), "Dùng tên MP4 mới để giữ nguyên bản cũ.")
    plan = json.loads(plan_file.read_text())
    w, h, rate, duration = probe(src)
    fps = float(rate)
    windows = prepare(plan, plan_file.parent, fps, duration)
    mw, mh = (540, round(540*h/w)) if w <= h else (round(540*w/h), 540)
    plan.update(width=w, height=h, fps=fps, maskWidth=mw, maskHeight=mh)
    decode = FF + ["-i", str(src), "-map", "0:v:0", "-an", "-vf"]
    raw = ["-fps_mode", "passthrough", "-f", "rawvideo", "pipe:1"]
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent, prefix=".vfx-") as tmp:
        work = Path(tmp)
        (work/"scene.json").write_text(json.dumps(plan, allow_nan=False))
        make_audio(src, plan, work, fps)
        if windows:
            sp.run(["swiftc", "-O", str(SCRIPTS/"matte.swift"), "-o", str(work/"matte")], check=True)
            filt = f"fps={rate},select='" + "+".join(windows) + f"',scale={mw}:{mh},format=bgra"
            with (work/"subject.raw").open("wb") as masks:
                pipe([decode + [filt] + raw, ["./matte", str(mw), str(mh)]], work, masks)
        encode = FF + [
            "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-framerate", str(rate), "-i", "pipe:0",
            "-i", "mix.wav", "-map", "0:v:0", "-map", "1:a:0",
            "-t", str(duration), "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1",
            "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-colorspace", "bt709", "-color_trc", "bt709",
            "-color_primaries", "bt709", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "vfx.mp4"]
        pipe([decode + [f"fps={rate},format=rgba"] + raw, ["node", str(SCRIPTS/"effects.cjs")], encode], work)
        ow, oh, _, length = probe(work/"vfx.mp4")
        check((w, h) == (ow, oh) and abs(length-duration) <= 1/fps+.01, "Cần kiểm tra thời lượng và khung hình.")
        os.link(work/"vfx.mp4", dest)
    print(dest)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("scripts/render.sh BASE.mp4 PLAN.json OUTPUT.mp4")
    render(*(Path(arg).resolve() for arg in sys.argv[1:]))

