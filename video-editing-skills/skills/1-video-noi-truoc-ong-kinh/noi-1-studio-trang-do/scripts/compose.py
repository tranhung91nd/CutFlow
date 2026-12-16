#!/usr/bin/env python3
"""Build the studio Reel graphics and audio in JOB/hf; optionally export a new MP4."""
import argparse
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

SKILL = Path(__file__).resolve().parents[1]


def probe(path):
    cmd = ["ffprobe", "-v", "error", "-show_entries",
           "stream=codec_type,codec_name,width,height,duration,nb_frames:format=duration",
           "-of", "json", str(path)]
    return json.loads(subprocess.check_output(cmd))


def edit_clock(cuts):
    if not cuts:
        raise ValueError("edit.json requires at least one source cut [start, end].")
    prev = 0
    for start, end in cuts:
        if not (math.isfinite(start) and math.isfinite(end) and prev <= start < end):
            raise ValueError("cuts must be finite, positive in length, ordered, and non-overlapping")
        prev = end

    def edit_time(t):
        before = 0
        for a, b in cuts:
            if t <= a:
                return before
            if t <= b:
                return before + t - a
            before += b - a
        return before

    return edit_time


def ensure_track(path, secs, kind, portrait=False):
    data = probe(path)
    streams = [s for s in data['streams'] if s['codec_type'] == kind]
    if not streams:
        raise ValueError(f"No {kind} stream in {path}")
    track = streams[0]
    if portrait and (track.get("width"), track.get("height")) != (1080, 1920):
        raise ValueError(f"Expected portrait 1080×1920 base: {path}")
    length = float(track.get("duration", data["format"]["duration"]))
    if abs(length - secs) > .105:
        raise ValueError(f"{path.name} has {length:.3f}s of {kind}, plan has {secs:.3f}s")
    return track


def run(args):
    from graphics import build_timeline
    from sound import make_mix
    from PIL import ImageFont
    job = args.job.resolve()
    plan = json.loads((job / "edit.json").read_text())
    edit_time = edit_clock(plan["cuts"])
    duration = round(edit_time(plan["cuts"][-1][1]), 3)
    modes = plan.get("modes", [])
    if any(m not in ("studio", "bg", "full") for _,m in modes) or any(a[0] >= b[0] for a,b in zip(modes,modes[1:])):
        raise ValueError("modes must be chronological and contain studio, full or bg")
    target = args.render.resolve() if args.render else None
    if target and (target.suffix.lower() != ".mp4" or target.exists()):
        raise ValueError("Choose an unused .mp4 path for --render")
    if args.visuals_only and target:
        raise ValueError("--visuals-only and --render cannot be combined")
    hf = job/"hf"
    assets = hf/"assets"
    assets.mkdir(parents=True,exist_ok=True)
    ensure_track(assets/"base.mp4", duration, "video", portrait=True)
    packaged = SKILL/"assets"
    fontpath = packaged/"fonts"/"Montserrat-Italic.ttf"
    shutil.copyfile(fontpath, assets/fontpath.name)
    shutil.copyfile(packaged/"vendor"/"gsap.min.js", assets/"gsap.min.js")
    font=ImageFont.truetype(str(fontpath),100)
    font.set_variation_by_axes([900])

    def stage_image(path, slot):
        source=(job/path).resolve()
        ext=source.suffix.lower()
        if not source.is_file() or ext not in (".png",".jpg",".jpeg",".webp",".avif"):
            raise ValueError(f"Missing or unsupported image for {slot}: {source}")
        name=slot + ext
        if source != assets/name:
            shutil.copyfile(source,assets/name)
        return name

    doc,cues=build_timeline(plan,duration,edit_time,font,stage_image,(packaged/"overlays.css").read_text())
    audio=plan.get("audio", {})
    if not args.visuals_only:
        if audio.get("master"):
            ensure_track(job/audio["master"],duration,"audio")
        else:
            ensure_track(job/"work"/"cut.mp4",duration,"audio")
        make_mix(job,audio,duration,cues,assets/"mix.wav")
        ensure_track(assets/"mix.wav",duration,"audio")
    with tempfile.NamedTemporaryFile("w",suffix=".html",encoding="utf-8",dir=hf,delete=False) as fh:
        fh.write(doc)
    os.replace(fh.name,hf/"index.html")
    print(f"{hf/'index.html'} • {duration:.3f}s • {len(cues)} audio cues",flush=True)
    if not target:
        return

    target.parent.mkdir(parents=True,exist_ok=True)
    tool = ["hyperframes"] if shutil.which("hyperframes") else ["npx","--yes","hyperframes@0.9.18"]
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        render=Path(tmp)/"render.mp4"
        ready=Path(tmp)/"ready.mp4"
        subprocess.run([*tool,"check","."],cwd=hf,check=True)
        subprocess.run([*tool,"render",".","--quality","delivery","--fps","30","--crf","17",
                        "--workers",str(args.workers),"--output",str(render)],cwd=hf,check=True)
        trim = []
        audio_args = ["-map","0:a:0","-c:a","copy"]
        if audio.get("master"):
            master=job/audio["master"]
            if ensure_track(master,duration,"audio")["codec_name"] == "aac":
                trim=["-i",str(master)]
                audio_args=["-map","1:a:0","-c:a","copy"]
        subprocess.run(["ffmpeg","-v","error","-y","-i",str(render),*trim,"-map","0:v:0","-c:v","copy",
                        *audio_args,"-t",str(duration),"-movflags","+faststart",str(ready)],check=True)
        video=ensure_track(ready,duration,"video",portrait=True)
        ensure_track(ready,duration,"audio")
        if abs(int(video.get("nb_frames",round(duration*30)))-round(duration*30))>1:
            raise ValueError("Rendered video does not match the 30fps edit length")
        subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(ready),"-map","0:v:0","-map","0:a:0","-f","null","-"],check=True)
        os.link(ready,target)
    print(target)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("job",type=Path,help="Job containing edit.json, work/cut.mp4 and hf/assets/base.mp4")
    cli.add_argument("--visuals-only",action="store_true",help="Rebuild HTML and images, keeping the existing audio mix")
    cli.add_argument("--render",metavar="OUTPUT.mp4",type=Path,help="Validate and export. Existing files are protected.")
    cli.add_argument("--workers",type=int,default=1,choices=range(1,9),help="HyperFrames render processes (default 1)")
    args=cli.parse_args()
    try:
        run(args)
    except (ValueError,KeyError,TypeError,OSError,subprocess.CalledProcessError) as exc:
        cli.exit(1,f"compose: {exc}\n")


if __name__=="__main__":
    main()
