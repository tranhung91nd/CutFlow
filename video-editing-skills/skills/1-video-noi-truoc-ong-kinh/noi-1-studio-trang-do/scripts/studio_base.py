#!/usr/bin/env python3
"""Composite studio, original camera and background-only shots onto a silent base."""
import argparse
from fractions import Fraction
import json
import math
from pathlib import Path
import subprocess
import tempfile


def stream(path):
    cmd = ["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets",
           "-show_entries", "stream=width,height,avg_frame_rate,nb_read_packets", "-of", "json", str(path)]
    rows = json.loads(subprocess.check_output(cmd))["streams"]
    if not rows:
        raise ValueError(f"No video stream: {path}")
    v = rows[0]
    return v["width"], v["height"], Fraction(v["avg_frame_rate"]), int(v["nb_read_packets"])


def finite(value):
    value = float(value)
    if not math.isfinite(value):
        raise ValueError("Expected a finite number")
    return value


def cut_time(t, cuts):
    if not cuts:
        return float(t)
    return sum(max(0., min(float(t), end) - start) for start, end in cuts)


def offset_x(config):
    x = finite(config.get("x", 0))
    keys = config.get("xKeys", [])
    if not keys:
        return str(x)
    keys = [(finite(t), finite(x)) for t, x in keys]
    parts = [str(keys[0][1])]
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if b <= a:
            raise ValueError("studio.xKeys must have strictly increasing cut-timeline seconds")
        if y != x:
            parts.append(f"({y-x})*clip((t-{a})/{b-a},0,1)")
    return "+".join(parts)


def composite(args):
    data = json.loads(args.plan.read_text())
    cuts = data.get("cuts", [])
    w, h, fps, source_frames = stream(args.cut)
    n = round(sum(end - start for start, end in cuts) * fps) if cuts else source_frames
    if n <= 0 or source_frames < n:
        raise ValueError(f"Expected {n} frames in the cut, found {source_frames}")
    dur = n / float(fps)
    intervals = {"studio": [], "full": [], "bg": []}
    points = [(0., "full")]
    for t, mode in data.get("modes", []):
        if mode not in intervals:
            raise ValueError(f"Unsupported mode {mode!r}")
        at = cut_time(t, cuts)
        if at < points[-1][0]:
            raise ValueError("modes must be in ascending source time")
        points.append((at, mode))
    for (a, m), (b, _) in zip(points, points[1:] + [(dur, "")]):
        if a < min(b, dur):
            intervals[m].append(f"gte(t+1e-6,{a:.8f})*lt(t+1e-6,{min(b,dur):.8f})")
    if intervals["studio"] and not args.mask:
        raise ValueError("Studio frames need --mask, a full-frame white-on-black matte")
    if bool(args.person) != bool(args.foreground):
        raise ValueError("--person and --foreground must be supplied together for spill correction")
    if args.hair and args.hair_box is None:
        raise ValueError("--hair requires --hair-box X Y for the delta crop's position")
    for p in [args.mask, args.person, args.foreground]:
        if p:
            mw, mh, mf, mn = stream(p)
            if (mw, mh, mf) != (w, h, fps) or mn < n:
                raise ValueError(f"Matte/foreground must match the cut {w}x{h} at {fps} fps for {n} frames: {p}")
    for p in [args.cut, args.plan, args.mask, args.person, args.foreground, args.plate, args.hair]:
        if p and p.resolve() == args.output.resolve():
            raise ValueError("Use an output path separate from all inputs")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    inputs = ["-i", str(args.cut)]
    graph = []
    next_id = 1

    def add_input(options):
        nonlocal next_id
        idx = next_id
        inputs.extend(options)
        next_id += 1
        return f"[{idx}:v]"

    def expr(mode):
        return "+".join(intervals[mode]) or "0"

    if not intervals["studio"] and not intervals["bg"]:
        graph.append("[0:v]setsar=1,format=yuv420p[out]")
    else:
        if args.plate:
            plate = add_input(["-loop", "1", "-framerate", str(fps), "-i", str(args.plate)])
        else:
            plate = add_input(["-f", "lavfi", "-i", f"color=c=0xebe9ee:s={w}x{h}:r={fps}"])
        graph.append(f"{plate}scale={w}:{h}:out_color_matrix=bt709:out_range=tv,setsar=1,format=yuv420p[plate]")
        base = "[plate]"
        camera = "[0:v]"
        if intervals["studio"]:
            raw = camera
            if intervals["full"]:
                graph.append("[0:v]split[source][office]")
                raw, camera = "[source]", "[office]"
            mask = add_input(["-i", str(args.mask)])
            graph.append(f"{mask}format=gray[union]")
            alpha = "[union]"
            if args.foreground:
                fgr = add_input(["-i", str(args.foreground)])
                person = add_input(["-i", str(args.person)])
                graph += ["[union]split[alpha][edges]", "[edges]lut=y='min(255,8*min(val,255-val))'[softedge]",
                          f"{person}format=gray,lut=y='min(255,4*val)'[person]",
                          "[softedge][person]blend=all_mode=multiply[despill]",
                          f"{fgr}scale=in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p[fgr]",
                          "[fgr][despill]alphamerge[edgecolor]", f"{raw}[edgecolor]overlay[clean]"]
                raw, alpha = "[clean]", "[alpha]"
            if args.hair:
                x, y = args.hair_box
                hw, hh, rate, frames = stream(args.hair)
                if x < 0 or y < 0 or x+hw > w or y+hh > h or rate != fps or frames < n:
                    raise ValueError("Hair delta geometry/rate/frame count does not match cut")
                hair = add_input(["-i", str(args.hair)])
                graph += [f"{hair}format=gray,pad={w}:{h}:{x}:{y}:color=0x808080[delta]",
                          f"{alpha}[delta]lut2=c0='clip(x+y-128,0,255)'[polished]"]
                alpha = "[polished]"
            cfg = json.loads(args.framing.read_text()) if args.framing else data.get("studio", {})
            scale = finite(cfg.get("scale", 1))
            if scale <= 0:
                raise ValueError("studio.scale must be positive")
            scaled_w, scaled_h = [max(2, round(v * scale / 2) * 2) for v in (w, h)]
            flip = ",hflip" if cfg.get("mirror", False) else ""
            graph.append(f"{raw}{alpha}alphamerge{flip},scale={scaled_w}:{scaled_h}:flags=bicubic,setsar=1[subject]")
            graph.append(f"[plate][subject]overlay=x='{offset_x(cfg)}':y={finite(cfg.get('y',0))}:enable='{expr('studio')}'[stage]")
            base = "[stage]"
        if intervals["full"]:
            graph.append(f"{base}{camera}overlay=enable='{expr('full')}'[modes]")
            base = "[modes]"
        graph.append(f"{base}setsar=1,format=yuv420p[out]")
    with tempfile.TemporaryDirectory(dir=args.output.parent, prefix=".studio-base-") as td:
        dst = Path(td) / "base.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-filter_complex_threads", "3",
                        *inputs, "-filter_complex", ";".join(graph), "-map", "[out]", "-an",
                        "-frames:v", str(n), "-c:v", "libx264", "-threads", "4", "-crf", "16",
                        "-preset", "veryfast", "-color_range", "tv", "-colorspace", "bt709",
                        "-color_trc", "bt709", "-color_primaries", "bt709", "-movflags", "+faststart", str(dst)], check=True)
        if stream(dst)[-1] != n:
            raise RuntimeError("The composite ended before the planned last frame")
        dst.replace(args.output)
    print(args.output)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for key in ("cut", "plan", "output", "mask", "plate", "person", "foreground", "hair", "framing"):
        p.add_argument("--"+key, type=Path, required=key in {"cut","plan","output"})
    p.add_argument("--hair-box", type=int, nargs=2, metavar=("X", "Y"), help="Upper left of an optional signed gray delta crop")
    args = p.parse_args()
    try:
        composite(args)
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        p.exit(1, f"studio_base: {error}\n")


if __name__ == "__main__":
    main()
