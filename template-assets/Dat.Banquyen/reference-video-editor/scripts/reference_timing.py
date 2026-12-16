#!/usr/bin/env python3
"""Find reference cut candidates and check an edit plan against reviewed cut frames."""
import argparse
import json
import re
import subprocess
from pathlib import Path


def run(args):
    return subprocess.run(args, check=True, capture_output=True, text=True)


def candidates(reference, output):
    meta = json.loads(run(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                           '-show_entries', 'stream=r_frame_rate:format=duration',
                           '-of', 'json', str(reference)]).stdout)
    num, den = map(int, meta['streams'][0]['r_frame_rate'].split('/'))
    fps = num / den
    found = {}
    for threshold in (0.16, 0.25):
        result = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'info', '-i', str(reference),
                                 '-vf', f"select='gt(scene,{threshold})',showinfo", '-an', '-f', 'null', '-'],
                                capture_output=True, text=True, check=True)
        for value in re.findall(r'pts_time:([0-9.]+)', result.stderr):
            frame = round(float(value) * fps)
            found.setdefault(frame, set()).add(threshold)
    report = {
        'reference_file': str(reference.resolve()), 'reference_fps': fps,
        'duration_seconds': float(meta['format']['duration']),
        'candidate_cuts': [{'frame': frame, 'seconds': round(frame / fps, 4),
                            'thresholds': sorted(found[frame])} for frame in sorted(found)],
        'warning': 'Candidates only. Inspect frames before/after and the audio; do not treat every candidate as a cut or beat.'
    }
    output.write_text(json.dumps(report, indent=2), encoding='utf-8')
    return report


def check(timing, plan):
    fps = float(plan.get('fps', 30))
    if abs(float(timing['fps']) - fps) > 0.001:
        raise ValueError('Timing FPS differs from edit-plan FPS')
    reference = [int(x) for x in timing['reference_cut_frames']]
    target = [int(x) for x in timing.get('target_cut_frames', reference)]
    end = int(timing['end_frame'])
    if any(a >= b for a, b in zip(reference, reference[1:])):
        raise ValueError('Reference cuts must be strictly increasing')
    if target != reference and not str(timing.get('adaptation_reason', '')).strip():
        raise ValueError('Changed reference cuts require an adaptation_reason')
    if any(a >= b for a, b in zip(target, target[1:])) or (target and target[-1] >= end):
        raise ValueError('Target cuts must be strictly increasing and before end_frame')
    positions = []
    frame = 0
    for clip in plan['clips']:
        duration = float(clip['duration']) * fps
        if abs(duration - round(duration)) > 0.001:
            raise ValueError('Clip duration is not frame-aligned')
        frame += round(duration)
        positions.append(frame)
    actual = positions[:-1]
    if len(actual) != len(target):
        raise ValueError(f'Cut count mismatch: edit has {len(actual)}, reviewed timing has {len(target)}')
    errors = [(i + 1, a, b) for i, (a, b) in enumerate(zip(actual, target)) if abs(a - b) > 1]
    if errors:
        raise ValueError(f'Cuts differ by more than one frame (index, edit, target): {errors}')
    if abs(frame - end) > 1:
        raise ValueError(f'End differs: edit {frame} frames, target {end} frames')
    return {'status': 'matched', 'cuts': len(actual), 'end_frame': frame,
            'max_error_frames': max((abs(a - b) for a, b in zip(actual, target)), default=0)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    a = sub.add_parser('candidates')
    a.add_argument('reference', type=Path)
    a.add_argument('--out', type=Path, required=True)
    b = sub.add_parser('check')
    b.add_argument('timing', type=Path)
    b.add_argument('plan', type=Path)
    args = parser.parse_args()
    if args.command == 'candidates':
        result = candidates(args.reference.resolve(strict=True), args.out)
    else:
        result = check(json.loads(args.timing.read_text(encoding='utf-8')),
                       json.loads(args.plan.read_text(encoding='utf-8')))
    print(json.dumps(result, ensure_ascii=False))


if __name__ == '__main__':
    main()
