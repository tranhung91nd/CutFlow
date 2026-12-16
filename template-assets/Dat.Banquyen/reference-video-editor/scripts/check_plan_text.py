#!/usr/bin/env python3
"""Check every output frame of each clip in an edit plan for source text.

For each clip it renders exactly the frames the renderer will use (same in-point,
speed, cover-scale and crop), OCRs all of them, and writes a first/middle/last
montage at full resolution. Read the OCR lines AND open the montages: OCR misses
small or stylised text, and it also invents the odd character on busy textures.
"""
import argparse
import json
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('plan', type=Path)
    p.add_argument('--out', required=True, type=Path, help='new folder for frames and montages')
    a = p.parse_args()
    plan_path = a.plan.resolve(strict=True)
    plan = json.loads(plan_path.read_text(encoding='utf-8'))
    out = a.out.resolve()
    out.mkdir(parents=True, exist_ok=False)
    exe = out / 'ocr_frames'
    subprocess.run(['swiftc', '-O', str(HERE / 'ocr_frames.swift'), '-o', str(exe)],
                   check=True, capture_output=True)
    w, h, fps = int(plan.get('width', 1080)), int(plan.get('height', 1920)), float(plan.get('fps', 30))
    for i, c in enumerate(plan['clips'], start=1):
        f = Path(c['file']).expanduser()
        f = f if f.is_absolute() else plan_path.parent / f
        n = round(float(c['duration']) * fps)
        d = out / f'c{i:02d}'
        d.mkdir()
        vf = (f"setpts=(PTS-STARTPTS)/{c.get('speed', 1)},scale={w}:{h}:force_original_aspect_ratio=increase,"
              f"crop={w}:{h}:(iw-ow)*{c.get('crop_x', 0.5)}:(ih-oh)*{c.get('crop_y', 0.5)},fps={fps}")
        subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(c.get('in', 0)), '-i', str(f), '-vf', vf,
                        '-frames:v', str(n), '-q:v', '2', str(d / 'f%03d.jpg')], check=True)
        hits = [line for line in subprocess.check_output([str(exe), str(d)]).decode().strip().split('\n')
                if line.partition('\t')[2].strip()]
        picks = [d / f'f{k:03d}.jpg' for k in (1, max(1, n // 2), n)]
        cmd = ['ffmpeg', '-v', 'error', '-y']
        for q in picks:
            cmd += ['-i', str(q)]
        subprocess.run(cmd + ['-filter_complex', 'hstack=inputs=3', str(out / f'c{i:02d}-first-mid-last.jpg')])
        print(f"clip {i:02d} {f.name} in={c.get('in', 0)} frames={n} ocr_hits={len(hits)}")
        for line in hits[:8]:
            print('   ', line)


if __name__ == '__main__':
    main()
