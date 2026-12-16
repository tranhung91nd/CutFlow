#!/usr/bin/env python3
"""Create, build, or review a local studio talking-head Reel."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import sys

from setup_runtime import CACHE, MODELS, PYTHON, SKILL

SCRIPTS = SKILL / "scripts"


def run_script(name, *arguments):
    python = os.environ.get("STUDIO_REEL_PYTHON") or (str(PYTHON) if PYTHON.is_file() else sys.executable)
    env = os.environ.copy()
    env["PATH"] = os.pathsep.join([str(CACHE/"node/node_modules/.bin"),env.get("PATH","")])
    env.setdefault("NUMBA_NUM_THREADS", "2")
    env.setdefault("OMP_NUM_THREADS", "2")
    env.setdefault("OPENBLAS_NUM_THREADS", "2")
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    subprocess.run([python,str(SCRIPTS/name),*map(str,arguments)],check=True,env=env)


def local(job, value):
    return (job / Path(value).expanduser()).resolve()


def probe(file):
    result = subprocess.check_output(["ffprobe","-v","error","-show_format","-show_streams","-of","json",str(file)])
    return json.loads(result)


def audio_levels(movie):
    output = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", str(movie), "-map", "0:a:0", "-vn",
         "-af", "loudnorm=print_format=json", "-f", "null", "-"],
        stderr=subprocess.PIPE, text=True, check=True
    ).stderr
    fields = json.loads(output[output.rindex("{"):output.rindex("}")+1])
    return {k: fields[src] for k, src in (("integrated_lufs", "input_i"), ("true_peak_dbtp", "input_tp"))}


def init(args):
    job = args.job.resolve()
    source = args.source.expanduser().resolve(strict=True)
    ref = args.reference.expanduser().resolve(strict=True) if args.reference else None
    meta = probe(source)
    camera = next(s for s in meta["streams"] if s["codec_type"]=="video" and not s.get("disposition",{}).get("attached_pic"))
    duration = float(camera.get("duration") or meta["format"]["duration"])
    job.mkdir(parents=True,exist_ok=True)
    spec = {"source":os.path.relpath(source,job),"cuts":[[0,duration]],"modes":[[0,"studio"]],
            "headlines":[],"cards":[],"labels":[],"audio":{}}
    if ref:
        spec["reference"] = os.path.relpath(ref,job)
    with (job/"edit.json").open("x",encoding="utf-8") as f:
        json.dump(spec,f,ensure_ascii=False,indent=2)
        f.write("\n")
    (job/"media").mkdir(exist_ok=True)
    print(job/"edit.json",flush=True)
    for key,media in [("source",source),("reference",ref)]:
        if media is not None:
            run_script("prep_media.py","inspect",media,"--out",job/"analysis"/key,"--frames",args.frames)


def review(args):
    movie = args.video.resolve(strict=True)
    data = probe(movie)
    video = next(s for s in data["streams"] if s["codec_type"]=="video")
    audio = next((s for s in data["streams"] if s["codec_type"]=="audio"),None)
    if (video["width"],video["height"]) != (1080,1920) or audio is None:
        raise ValueError("Expected a 1080x1920 video with an audio track")
    from fractions import Fraction
    if Fraction(video["avg_frame_rate"]) != 30:
        raise ValueError("Expected a 30 fps video")
    reference = args.reference
    if args.plan:
        plan = json.loads(args.plan.read_text())
        if not reference and plan.get("reference"):
            candidate = local(args.plan.resolve().parent, plan["reference"])
            if candidate.is_file():
                reference = candidate
        expected = round(sum(b-a for a,b in plan["cuts"])*30)
        if abs(int(video["nb_frames"])-expected)>1:
            raise ValueError(f"Unexpected frame count: {video['nb_frames']} vs {expected}")
    if abs(float(audio.get("duration",data["format"]["duration"]))-float(video["duration"]))>.11:
        raise ValueError("Audio and video end times differ by more than 110 ms")
    check = subprocess.run(["ffmpeg","-hide_banner","-nostats","-xerror","-i",str(movie),
                            "-map","0:v:0","-map","0:a:0",
                            "-vf","blackdetect=d=0.1:pix_th=0.06,freezedetect=n=-65dB:d=0.25",
                            "-af","silencedetect=n=-45dB:d=0.5","-f","null","-"],
                           stderr=subprocess.PIPE, text=True)
    if check.returncode:
        raise ValueError(check.stderr[-2200:])
    markers = ("black_start:", "freeze_start:", "freeze_end:", "silence_start:", "silence_end:")
    notes = [line.split("] ", 1)[-1] for line in check.stderr.splitlines() if any(tag in line for tag in markers)]
    run_script("prep_media.py","inspect",movie,"--out",args.out,"--frames",args.frames)
    report = {"duration_s":float(video["duration"]), "frames":int(video["nb_frames"]),
              "output_audio":audio_levels(movie), "review_intervals":notes}
    if reference:
        report["reference_audio"] = audio_levels(reference) if any(
            s["codec_type"] == "audio" for s in probe(reference)["streams"]) else None
    (args.out/"quality.json").write_text(json.dumps(report, ensure_ascii=False, indent=2)+"\n")
    for t in args.at:
        if not 0<=t<float(video["duration"]):
            raise ValueError(f"Review time outside the video: {t}")
        subprocess.run(["ffmpeg","-v","error","-y","-ss",str(t),"-i",str(movie),"-frames:v","1",
                        str(args.out/f"frame-{t:.3f}.png")],check=True)
    print(f"{movie.name}: {video['nb_frames']} frames, {video['duration']}s; {args.out}")


def build(args):
    job = args.job.resolve()
    planfile=job/"edit.json"
    plan=json.loads(planfile.read_text())
    work=job/"work"
    assets=job/"hf/assets"
    cut=work/"cut.mp4"
    base=assets/"base.mp4"
    work.mkdir(parents=True,exist_ok=True)
    assets.mkdir(parents=True,exist_ok=True)
    final=args.output.resolve() if args.output else None
    if final and final.exists():
        raise FileExistsError(f"Choose a new export name: {final}")
    if args.start=="cut":
        run_script("prep_media.py","cut",local(job,plan["source"]),planfile,"--output",cut)
    if args.start in ("cut","base"):
        modes = plan.get("modes",[])
        matte = plan.get("matte",{})
        cmd=["--cut",cut,"--plan",planfile,"--output",base,
             "--plate",local(job,plan["plate"]) if plan.get("plate") else SKILL/"assets/studio-background.png"]
        if any(mode=="studio" for _,mode in modes):
            if matte.get("mask"):
                cmd.extend(["--mask",local(job,matte["mask"])])
                if matte.get("person") and matte.get("foreground"):
                    cmd.extend(["--person",local(job,matte["person"]),"--foreground",local(job,matte["foreground"])])
            else:
                mdir = work/"matte"
                opts=["--cut",cut,"--out-dir",mdir,"--model-dir",MODELS]
                if matte.get("chair"):
                    opts.extend(["--chair",local(job,matte["chair"])])
                if matte.get("hair_box"):
                    opts.extend(["--hair-box",*matte["hair_box"]])
                reset_times=[]
                timeline=0.
                for start,end in plan["cuts"][:-1]:
                    timeline+=end-start
                    reset_times.append(round(timeline*30)/30)
                if reset_times:
                    opts.extend(["--reset-at",*reset_times])
                run_script("prepare_matte.py",*opts)
                cmd.extend(["--mask",mdir/"union.mkv","--person",mdir/"person.mkv","--foreground",mdir/"foreground.mp4"])
        run_script("studio_base.py",*cmd)
    if plan.get("stills"):
        run_script("prep_media.py","stills",planfile,"--out",assets)
    compose=[job]
    if final:
        final.parent.mkdir(parents=True,exist_ok=True)
        compose.extend(["--render",final,"--workers",args.workers])
    run_script("compose.py",*compose)
    print(final or job/"hf/index.html")


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    commands=ap.add_subparsers(dest="command",required=True)
    c=commands.add_parser("init",help="Create a non-overwriting starter edit.json and source/reference sheets")
    c.add_argument("job",type=Path);c.add_argument("--source",type=Path,required=True)
    c.add_argument("--reference",type=Path);c.add_argument("--frames",type=int,default=12);c.set_defaults(fn=init)
    c=commands.add_parser("prep",help="Inspect, transcribe, cut, or extract stills with the configured Python")
    c.add_argument("args",nargs=argparse.REMAINDER);c.set_defaults(fn=lambda args: run_script("prep_media.py",*args.args))
    c=commands.add_parser("build",help="Render the edited plan; omit --output to build an editable timeline")
    c.add_argument("job",type=Path);c.add_argument("--output",type=Path)
    c.add_argument("--from-stage",dest="start",choices=["cut","base","compose"],default="cut")
    c.add_argument("--workers",type=int,choices=range(1,9),default=1);c.set_defaults(fn=build)
    c=commands.add_parser("qa",help="Fully decode the export and save a timestamped sheet plus selected full frames")
    c.add_argument("video",type=Path);c.add_argument("--plan",type=Path);c.add_argument("--out",type=Path,required=True)
    c.add_argument("--reference",type=Path,help="Compare measured audio levels with this reference video")
    c.add_argument("--frames",type=int,default=12);c.add_argument("--at",type=float,nargs="*",default=[]);c.set_defaults(fn=review)
    args=ap.parse_args()
    try:
        args.fn(args)
    except (ValueError,OSError,KeyError,StopIteration,subprocess.CalledProcessError) as exc:
        ap.exit(1,f"reel: {exc}\n")


if __name__=="__main__":
    main()
