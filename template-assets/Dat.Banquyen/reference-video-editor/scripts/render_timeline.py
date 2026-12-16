#!/usr/bin/env python3
"""Render an AI-selected hard-cut timeline and timed PNGs with reference audio."""
import argparse
import json
import math
from pathlib import Path
import shutil
import subprocess
import tempfile
from reference_timing import check as check_reference_timing


def run(args):
    return subprocess.run(args, check=True, capture_output=True, text=True)


def probe(path):
    return json.loads(run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(path)]).stdout)


def number(value, label, minimum=0):
    result = float(value)
    if not math.isfinite(result) or result < minimum:
        raise ValueError(f'Invalid {label}: {value}')
    return result


def stream(meta, kind):
    matches = [s for s in meta['streams'] if s['codec_type'] == kind]
    if not matches:
        raise ValueError(f'Missing {kind} stream')
    return matches[0]


def length(meta, s):
    return float(s.get('duration') or meta['format']['duration'])


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('plan', type=Path)
    p.add_argument('--out', required=True, type=Path)
    a = p.parse_args()
    plan_path = a.plan.resolve(strict=True)
    plan = json.loads(plan_path.read_text(encoding='utf-8'))
    out = a.out.resolve()
    if out.exists():
        raise ValueError('Output exists; choose a new version')
    def path(value):
        f = Path(value).expanduser()
        return (f if f.is_absolute() else plan_path.parent / f).resolve(strict=True)
    w, h = int(plan.get('width', 1080)), int(plan.get('height', 1920))
    fps = number(plan.get('fps', 30), 'fps', 1)
    if w <= 0 or h <= 0 or w % 2 or h % 2:
        raise ValueError('Dimensions must be positive even numbers')
    clips = []
    for index, c in enumerate(plan['clips'], start=1):
        if plan.get('require_text_clean_sources'):
            if c.get('text_clean') is not True or not str(c.get('text_review', '')).strip():
                raise ValueError(f'Clip {index} has not been reviewed and confirmed free of source text')
        f = path(c['file'])
        meta = probe(f)
        start = number(c.get('in', 0), 'source in')
        dur = number(c['duration'], 'duration', 0.000001)
        speed = number(c.get('speed', 1), 'speed', 0.000001)
        x, y = number(c.get('crop_x', 0.5), 'crop_x'), number(c.get('crop_y', 0.5), 'crop_y')
        if x > 1 or y > 1:
            raise ValueError('Crop fractions must be between 0 and 1')
        if abs(dur * fps - round(dur * fps)) > 0.001:
            raise ValueError('Clip duration must align to a whole output frame')
        if start + dur * speed > length(meta, stream(meta, 'video')) + 0.001:
            raise ValueError(f'Source too short: {f}')
        clips.append((f, start, dur, speed, x, y))
    if not clips:
        raise ValueError('No clips')
    total = sum(c[2] for c in clips)
    if plan.get('reference_timing'):
        timing = json.loads(path(plan['reference_timing']).read_text(encoding='utf-8'))
        check_reference_timing(timing, plan)
    music = path(plan['music']['file'])
    music_start = number(plan['music'].get('start', 0), 'music start')
    mm = probe(music)
    if music_start + total > length(mm, stream(mm, 'audio')) + 0.001:
        raise ValueError('Reference audio is shorter than the timeline; do not loop it')
    overlays = []
    for o in plan.get('overlays', []):
        f = path(o['file'])
        s = stream(probe(f), 'video')
        if s['codec_name'] != 'png' or s['width'] != w or s['height'] != h:
            raise ValueError('Overlay must be a PNG at the exact output dimensions')
        start, end = number(o['start'], 'overlay start'), number(o['end'], 'overlay end')
        if not start < end <= total:
            raise ValueError('Overlay interval is outside the timeline')
        overlays.append((f, start, end))
    out.parent.mkdir(parents=True, exist_ok=True)
    base = ['ffmpeg', '-hide_banner', '-nostdin', '-v', 'error', '-n']
    with tempfile.TemporaryDirectory(prefix='reference-edit-', dir=out.parent) as td:
        temp = Path(td)
        for i, (f, start, dur, speed, x, y) in enumerate(clips):
            vf = (f'setpts=(PTS-STARTPTS)/{speed},scale={w}:{h}:force_original_aspect_ratio=increase,'
                  f'crop={w}:{h}:(iw-ow)*{x}:(ih-oh)*{y},setsar=1,fps={fps},format=yuv420p')
            run(base + ['-ss', str(start), '-i', str(f), '-map', '0:v:0', '-an', '-vf', vf,
                        '-frames:v', str(round(dur * fps)), '-c:v', 'libx264', '-preset', 'medium',
                        '-crf', '18', '-bf', '0', str(temp / f'clip-{i:04d}.mp4')])
        listing = temp / 'concat.txt'
        listing.write_text(''.join(f"file 'clip-{i:04d}.mp4'\n" for i in range(len(clips))), encoding='utf-8')
        joined = temp / 'joined.mp4'
        run(base + ['-f', 'concat', '-safe', '1', '-i', str(listing), '-c', 'copy', str(joined)])
        cmd = base + ['-i', str(joined), '-ss', str(music_start), '-i', str(music)]
        # Rebuild timestamps from the frame index so join jitter cannot make the overlay graph drop frames.
        filters = [f'[0:v:0]setpts=N/({fps}*TB)[base]']
        current = 'base'
        for i, (f, start, end) in enumerate(overlays):
            cmd += ['-loop', '1', '-framerate', str(fps), '-i', str(f)]
            label = f'ov{i}'
            filters.append(f'[{current}][{i+2}:v:0]overlay=0:0:enable=\'gte(t,{start})*lt(t,{end})\'[{label}]')
            current = label
        if filters:
            cmd += ['-filter_complex', ';'.join(filters), '-map', f'[{current}]',
                    '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p']
        else:
            cmd += ['-map', '0:v:0', '-c:v', 'copy']
        rendered = temp / 'rendered.mp4'
        cmd += ['-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k', '-t', str(total),
                '-movflags', '+faststart', str(rendered)]
        run(cmd)
        run(['ffmpeg', '-hide_banner', '-nostdin', '-v', 'error', '-xerror', '-i', str(rendered), '-f', 'null', '-'])
        final_meta = probe(rendered)
        v = stream(final_meta, 'video')
        stream(final_meta, 'audio')
        if abs(length(final_meta, v) - total) > 1 / fps + 0.001:
            raise ValueError('Rendered video duration differs from plan')
        counted = run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries',
                       'stream=nb_read_frames', '-of', 'csv=p=0', str(rendered)]).stdout.strip()
        if int(counted) != round(total * fps):
            raise ValueError(f'Rendered {counted} frames, plan needs {round(total * fps)} (dropped frames at a join)')
        with out.open('xb') as dest, rendered.open('rb') as src:
            shutil.copyfileobj(src, dest)
    print(json.dumps({'output': str(out), 'duration': total, 'clips': len(clips),
                      'music': str(music), 'music_start': music_start,
                      'audio_policy': 'Reference audio only; AAC encoding, no tempo/gain/fade changes'}))


if __name__ == '__main__':
    main()
