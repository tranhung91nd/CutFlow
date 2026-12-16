#!/usr/bin/env python3
"""Probe a local video and export contact sheets plus candidate cut times."""
import argparse
import json
import math
from pathlib import Path
import re
import subprocess


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('input', type=Path)
    p.add_argument('--out', type=Path, required=True)
    p.add_argument('--interval', type=float, default=1.0)
    a = p.parse_args()
    if not math.isfinite(a.interval) or a.interval <= 0:
        p.error('interval must be positive and finite')
    src = a.input.resolve(strict=True)
    def run(args):
        return subprocess.run(args, check=True, capture_output=True, text=True)
    meta = json.loads(run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(src)]).stdout)
    videos = [s for s in meta['streams'] if s['codec_type'] == 'video']
    if not videos:
        p.error('No video stream')
    duration = float(videos[0].get('duration') or meta['format']['duration'])
    a.out.mkdir(parents=True, exist_ok=False)
    (a.out / 'metadata.json').write_text(json.dumps(meta, indent=2), encoding='utf-8')
    vf = (f"select='isnan(prev_selected_t)+gte(t-prev_selected_t,{max(0, a.interval - 1e-6)})',showinfo,"
          'scale=240:426:force_original_aspect_ratio=decrease,'
          'pad=240:426:(ow-iw)/2:(oh-ih)/2,setsar=1,tile=5x4:padding=4:margin=4')
    proc = run(['ffmpeg', '-hide_banner', '-nostdin', '-v', 'info', '-i', str(src),
                '-an', '-vf', vf, '-fps_mode', 'vfr', '-q:v', '3', str(a.out / 'sheet-%03d.jpg')])
    times = [float(x) for x in re.findall(r'pts_time:([0-9.]+)', proc.stderr)]
    frames = [{'sheet': f'sheet-{i // 20 + 1:03d}.jpg', 'cell': i % 20 + 1, 'time': t}
              for i, t in enumerate(times)]
    cuts = run(['ffmpeg', '-hide_banner', '-nostdin', '-v', 'info', '-i', str(src),
                '-an', '-vf', "select='gt(scene,0.3)',showinfo", '-f', 'null', '-'])
    report = {'file': str(src), 'duration': duration, 'interval': a.interval, 'frames': frames,
              'candidate_cuts': [float(x) for x in re.findall(r'pts_time:([0-9.]+)', cuts.stderr)],
              'note': 'Inspect every sheet visually; cuts are candidates, not semantic scene decisions.'}
    (a.out / 'inspection.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps({'report': str((a.out / 'inspection.json').resolve()), 'frames': len(frames),
                      'sheets': len(list(a.out.glob('sheet-*.jpg')))}))


if __name__ == '__main__':
    main()
