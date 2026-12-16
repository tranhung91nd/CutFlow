#!/usr/bin/env python3
"""Inspect a local video, align speech, build the vertical cut, or extract selected stills."""
import argparse
import io
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import tempfile


FPS = 30
W, H = 1080, 1920
# Respect anamorphic pixels as well as display-matrix rotation before framing.
SQUARE_PIXELS = "scale=w='max(2,round(iw*if(gt(sar,0),sar,1)/2)*2)':h=ih,setsar=1"


def run_ff(args, *, capture=False):
    return subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-y", *map(str, args)],
        check=True, stdout=subprocess.PIPE if capture else None,
    ).stdout


def info(file):
    if not file.is_file():
        raise ValueError(f"Missing local media: {file}")
    data = json.loads(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(file)]
    ))
    video = next((s for s in data["streams"] if s["codec_type"] == "video"
                  and not s.get("disposition", {}).get("attached_pic")), None)
    if not video:
        raise ValueError(f"No picture stream in {file}")
    audio = next((s for s in data["streams"] if s["codec_type"] == "audio"), None)
    duration = None
    for raw in (video.get("duration"), data["format"].get("duration")):
        if raw not in (None, "N/A"):
            duration = float(raw)
            break
    return data, video, audio, duration


def check_output(out, source):
    if out.resolve() == source.resolve():
        raise ValueError(f"Output would overwrite the source: {source}")
    out.parent.mkdir(parents=True, exist_ok=True)


def write_json(out, value):
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        staged = Path(tmp) / out.name
        staged.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        staged.replace(out)


def sample_frame(src, stream, time, *, vf=None, codec="png"):
    args = ["-ss", f"{time:.8f}", "-i", src, "-map", f"0:{stream}", "-frames:v", 1, "-an"]
    if vf:
        args += ["-vf", vf]
    data = run_ff([*args, "-vcodec", codec, "-f", "image2pipe", "-"], capture=True)
    if not data:
        raise ValueError(f"No image at {time:.3f}s in {src}")
    return data


def inspect(args):
    from PIL import Image, ImageDraw
    raw, video, audio, duration = info(args.media)
    if duration is None or duration <= 0:
        raise ValueError("Inspect expects a reference or source video with positive duration")
    if not 1 <= args.frames <= 100:
        raise ValueError("--frames must be in [1,100]")
    times = [duration * (i + .5) / args.frames for i in range(args.frames)]
    stream = video["index"]
    cw, ch, ncol = 220, 250, min(4, args.frames)
    sheet = Image.new("RGB", (cw*ncol, (ch+25)*math.ceil(len(times)/ncol)), "#1d1e22")
    draw = ImageDraw.Draw(sheet)
    for i, time in enumerate(times):
        # An accurate seek to the last fraction of a frame can pass the final PTS.
        # Retry slightly earlier, retaining the real sample time in the label.
        try:
            data = sample_frame(args.media, stream, time, vf=SQUARE_PIXELS+",scale=220:250:force_original_aspect_ratio=decrease")
        except ValueError:
            time = times[i] = max(0, time - .2)
            data = sample_frame(args.media, stream, time, vf=SQUARE_PIXELS+",scale=220:250:force_original_aspect_ratio=decrease")
        frame = Image.open(io.BytesIO(data)).convert("RGB")
        x, y = cw*(i%ncol), (ch+25)*(i//ncol)
        sheet.paste(frame, (x+(cw-frame.width)//2, y+(ch-frame.height)//2))
        draw.text((x+8, y+ch+4), f"{int(time//60):02}:{time%60:06.3f}", fill="white")
    args.out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.out) as tmp:
        f = Path(tmp) / "contact-sheet.jpg"
        sheet.save(f, quality=92)
        f.replace(args.out/f.name)
    metadata = {"duration":duration, "video_stream":stream, "audio_stream":audio["index"] if audio else None,
                "samples_seconds":times, "ffprobe":raw}
    write_json(args.out/"media.json", metadata)
    print(args.out/"contact-sheet.jpg")


def dimensions(framing):
    fit = framing.get("fit", "cover")
    if fit == "contain":
        return SQUARE_PIXELS+f",scale={W}:{H}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:black"
    if fit != "cover":
        raise ValueError("framing.fit must be cover or contain")
    x, y = float(framing.get("focus_x", .5)), float(framing.get("focus_y", .5))
    if not (0 <= x <= 1 and 0 <= y <= 1):
        raise ValueError("framing.focus_x and focus_y must lie in [0,1]")
    return (SQUARE_PIXELS+f",scale={W}:{H}:force_original_aspect_ratio=increase:force_divisible_by=2,"
            f"crop={W}:{H}:(iw-ow)*{x}:(ih-oh)*{y}")


def ranges_for_cut(plan, duration):
    ranges = plan.get("cuts") if isinstance(plan, dict) else plan
    if not isinstance(ranges, list) or not ranges:
        raise ValueError("Set cuts to an ordered list of [source_start, source_end] intervals")
    prev_end, elapsed, previous_frames = 0, 0., 0
    for pair in ranges:
        if not isinstance(pair, list) or len(pair) != 2:
            raise ValueError(f"Invalid cut {pair}; use [start,end]")
        start, end = map(float, pair)
        if not (math.isfinite(start) and math.isfinite(end) and prev_end <= start < end):
            raise ValueError(f"Overlapping, unordered, or invalid source cut {pair}")
        if end > duration + .002:
            raise ValueError(f"Cut {pair} exceeds source duration {duration:.6f}s")
        elapsed += end - start
        cumulative = round(elapsed * FPS)
        n = cumulative - previous_frames
        if n < 1:
            raise ValueError(f"Cut {pair} contributes zero frames at {FPS} fps")
        yield start, end, n
        previous_frames, prev_end = cumulative, end


def cut(args):
    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    check_output(args.output, args.source)
    check_output(args.output, args.plan)
    _, v, a, duration = info(args.source)
    if not duration or duration <= 0:
        raise ValueError("Could not determine source duration")
    spans = list(ranges_for_cut(plan, duration))
    framing = plan.get("framing", {}) if isinstance(plan, dict) else {}
    vf = dimensions(framing)
    with tempfile.TemporaryDirectory(dir=args.output.parent, prefix="reel-cut-") as tmp:
        folder = Path(tmp)
        concat = []
        for i, (start, end, count) in enumerate(spans):
            # Exact frame and sample counts use cumulative boundaries. PCM intermediates
            # avoid the AAC priming gap that would otherwise repeat at each splice.
            name = f"s{i:04}.mov"
            seek = max(0., start-1.)
            lead = start-seek
            inputs = ["-ss", f"{seek:.9f}", "-threads", 2, "-i", args.source]
            if a:
                aud = f"[0:{a['index']}]"
            else:
                inputs += ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]
                aud = "[1:a:0]"
            af = (f"{aud}aresample=48000:async=1:first_pts=0,aformat=channel_layouts=stereo,"
                  f"atrim=start={lead:.9f}:end={end-seek:.9f},asetpts=PTS-STARTPTS,apad,atrim=end_sample={count*1600},asetpts=N/SR/TB[a]")
            first_frame = round(lead*FPS)
            video = (f"[0:{v['index']}]fps=fps={FPS}:start_time=0:round=near,tpad=stop_mode=clone:stop_duration=0.1,"
                     f"trim=start_frame={first_frame}:end_frame={first_frame+count},setpts=N/({FPS}*TB),"
                     f"{vf},setsar=1,format=yuv420p[v]")
            run_ff([*inputs, "-filter_complex_threads", 2, "-filter_complex", video+";"+af,
                    "-map","[v]","-map","[a]","-c:v","libx264","-preset","veryfast","-threads",4,
                    "-crf",16,"-video_track_timescale",90000,"-c:a","pcm_s16le","-map_metadata",-1,
                    "-metadata:s:v:0","rotate=0",folder/name])
            _, encoded, _, _ = info(folder/name)
            if int(encoded.get("nb_frames", 0)) != count:
                raise ValueError(f"Source interval {start:.3f}–{end:.3f} could not supply {count} frames")
            concat.append(f"file '{name}'\nduration {count/FPS:.9f}\n")
        manifest = folder/"join.ffconcat"
        manifest.write_text("ffconcat version 1.0\n"+"".join(concat), encoding="ascii")
        result = folder/"cut.mp4"
        run_ff(["-f","concat","-safe",1,"-i",manifest,"-map","0:v:0","-map","0:a:0","-c:v","copy",
                "-video_track_timescale",90000,"-c:a","aac","-b:a","192k","-movflags","+faststart",result])
        _, v, a, _ = info(result)
        expected = sum(row[2] for row in spans)
        if int(v.get("nb_frames", 0)) != expected or not a:
            raise RuntimeError("Cut export stopped before the expected frame count or audio stream")
        result.replace(args.output)
    print(f"{args.output} ({expected} frames, {expected/FPS:.3f}s)")


def stills(args):
    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    entries = plan.get("stills", [])
    if not isinstance(entries, list):
        raise ValueError("stills must be an array")
    if not entries:
        print("No planned stills.")
        return
    args.out.mkdir(parents=True, exist_ok=True)
    names = set()
    with tempfile.TemporaryDirectory(dir=args.out) as tmp:
        for item in entries:
            name = item["name"]
            ext = Path(name).suffix.lower()
            if name != Path(name).name or name in names or ext not in {".jpg",".jpeg",".png"}:
                raise ValueError(f"Invalid or duplicate still output name: {name}")
            names.add(name)
            src = (args.plan.parent/Path(item["source"]).expanduser()).resolve()
            check_output(args.out/name, src)
            _, video, _, duration = info(src)
            t = float(item.get("time", 0))
            if not math.isfinite(t) or t < 0 or (duration and t >= duration):
                raise ValueError(f"Still time {t} outside {src.name}")
            img = sample_frame(src, video["index"], t, codec="png" if ext == ".png" else "mjpeg")
            (Path(tmp)/name).write_bytes(img)
        for name in names:
            (Path(tmp)/name).replace(args.out/name)
    print(f"{len(names)} stills in {args.out}")


def seconds(value):
    result = 0.
    for n in value.replace(",",".").split(":"):
        result = 60*result + float(n)
    return result


def speech_segments(data):
    if isinstance(data, dict):
        data = data.get("segments", data.get("words"))
    if not isinstance(data, list):
        raise ValueError("Transcript JSON must contain segments or timed words")
    result = []
    for row in data:
        start, end = float(row["start"]), float(row["end"])
        if not (0 <= start <= end and math.isfinite(end)):
            raise ValueError("Invalid segment timestamps")
        text = row.get("text",row.get("word",row.get("w",""))).strip()
        if not text:
            continue
        item = {"start": start, "end": end, "text": text}
        words = [{"word":w.get("word",w.get("w","")).strip(), "start":float(w["start"]), "end":float(w["end"])}
                 for w in (row.get("words") or []) if w.get("start") is not None and w.get("end") is not None]
        if words:
            item["words"] = words
        result.append(item)
    return result


def import_transcript(file):
    content = file.read_text(encoding="utf-8-sig").replace("\r\n","\n")
    if file.suffix.lower() == ".json":
        return speech_segments(json.loads(content))
    if file.suffix.lower() not in {".srt", ".vtt"}:
        raise ValueError("Supported timed transcripts are JSON, SRT and WebVTT")
    segments = []
    stamp = r"(?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3}"
    for block in re.split(r"\n[ \t]*\n", content):
        match = re.search(rf"(?m)^\s*({stamp})\s*-->\s*({stamp})[^\n]*\n(.+)",block,re.DOTALL)
        if match:
            text = re.sub(r"<[^>]+>", "",match.group(3))
            segments.append({"start":seconds(match.group(1)), "end":seconds(match.group(2)),
                             "text":" ".join(text.split())})
    return speech_segments(segments)


def transcribe(args):
    check_output(args.output, args.source)
    _, _, audio, _ = info(args.source)
    if args.existing:
        check_output(args.output, args.existing)
        segments = import_transcript(args.existing)
        if not segments:
            raise ValueError("No timestamped cues in the existing transcript")
    else:
        if not audio:
            raise ValueError("Source has no audio track to transcribe")
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp)/"speech.wav"
            run_ff(["-i",args.source,"-map",f"0:{audio['index']}","-vn","-ac",1,"-ar",16000,"-c:a","pcm_s16le",wav])
            lang = None if args.language == "auto" else args.language
            if args.backend == "mlx":
                import mlx_whisper
                result = mlx_whisper.transcribe(str(wav),path_or_hf_repo=args.model or "mlx-community/whisper-large-v3-turbo",
                                                language=lang,word_timestamps=True)
                segments = speech_segments(result)
            elif args.backend == "whisper-cpp":
                if not args.model or not Path(args.model).is_file():
                    raise ValueError("Pass an existing whisper.cpp GGML model file with --model")
                cli = shutil.which("whisper-cli")
                if not cli:
                    raise ValueError("whisper-cli is not installed")
                prefix = Path(tmp)/"timed"
                subprocess.run([cli,"-m",args.model,"-f",str(wav),"-l",args.language,
                                "-osrt","-of",str(prefix)],check=True)
                segments = import_transcript(prefix.with_suffix(".srt"))
            else:
                from faster_whisper import WhisperModel
                model = WhisperModel(args.model or "small",device="cpu",compute_type="int8")
                it, _ = model.transcribe(str(wav),language=lang,word_timestamps=True)
                segments = speech_segments([{"start":s.start, "end":s.end,"text":s.text,
                                             "words":[{"word":w.word,"start":w.start,"end":w.end} for w in (s.words or [])]}
                                            for s in it])
    write_json(args.output, {"timebase":"source_seconds","segments":segments})
    print(f"{args.output} ({len(segments)} segments)")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    cmd = sub.add_parser("inspect",help="Write ffprobe metadata and a time-labeled sample sheet")
    cmd.add_argument("media",type=Path); cmd.add_argument("--out",type=Path,required=True)
    cmd.add_argument("--frames",type=int,default=12); cmd.set_defaults(func=inspect)
    cmd = sub.add_parser("cut",help="Assemble source-time cuts as portrait 1080p30 with synchronized audio")
    cmd.add_argument("source",type=Path); cmd.add_argument("plan",type=Path)
    cmd.add_argument("--output",type=Path,required=True); cmd.set_defaults(func=cut)
    cmd = sub.add_parser("stills",help="Extract stills listed in the plan")
    cmd.add_argument("plan",type=Path); cmd.add_argument("--out",type=Path,required=True); cmd.set_defaults(func=stills)
    cmd = sub.add_parser("transcribe",help="Import a timed transcript or run local Whisper")
    cmd.add_argument("source",type=Path); cmd.add_argument("--output",type=Path,required=True)
    cmd.add_argument("--existing",type=Path); cmd.add_argument("--language",default="vi")
    cmd.add_argument("--backend",choices=["mlx","faster-whisper","whisper-cpp"],default="mlx")
    cmd.add_argument("--model"); cmd.set_defaults(func=transcribe)
    args = parser.parse_args()
    try:
        args.func(args)
    except (ValueError, KeyError, OSError, ImportError, subprocess.CalledProcessError) as e:
        parser.exit(1, f"prep_media: {e}\n")


if __name__ == "__main__":
    main()
