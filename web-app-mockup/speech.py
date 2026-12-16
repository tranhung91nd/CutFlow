import json
import os
from pathlib import Path
import subprocess
import sys

import numpy as np

os.environ['HF_HUB_OFFLINE'] = '1'
os.environ['HF_HUB_DISABLE_TELEMETRY'] = '1'
NO_SPEECH = 'Không nhận ra lời nói tiếng Việt. Hãy chọn video có tiếng nói rõ hơn.'


def fail(message):
    print(json.dumps({'error': message}))
    sys.exit()


def kept_ranges(metadata, duration):
    # Whisper can omit repeated speech. Only measured silence can remove audio.
    cuts, start = [], 0
    for line in metadata.splitlines():
        key, _, value = line.partition(b'=')
        if key == b'lavfi.silence_start':
            if start is not None and float(value) > start:
                cuts.append(dict(start=start, end=min(duration, round(float(value) + 0.14, 3))))
            start = None
        elif key == b'lavfi.silence_end':
            start = max(0, round(float(value) - 0.06, 3))
    if start is not None and start < duration:
        cuts.append(dict(start=start, end=duration))
    return cuts


def main(path):
    ffmpeg = 'ffmpeg'
    try:
        filters = r"silencedetect=n=-60dB:d=0.4,ametadata=mode=print:file='pipe\:2',aresample=async=1:first_pts=0"
        decoded = subprocess.run([ffmpeg, '-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe',
                                  '-i', path, '-vn', '-af', filters, '-ac', '1', '-ar', '16000', '-f', 'f32le', 'pipe:1'],
                                 check=True, capture_output=True)
    except (OSError, subprocess.CalledProcessError):
        fail('Không đọc được âm thanh. Hãy chọn một video có đường tiếng.')
    audio = np.frombuffer(decoded.stdout, dtype=np.float32)
    duration = len(audio) / 16000
    cuts = kept_ranges(decoded.stderr, duration)
    if not cuts or np.max(np.abs(audio)) < 0.0001:
        fail(NO_SPEECH)
    cache = Path.home() / '.cache/huggingface/hub/models--mlx-community--whisper-large-v3-turbo'
    ref = cache / 'refs/main'
    if not ref.is_file():
        fail('Chưa có mô hình Whisper large-v3-turbo trên máy.')
    model = cache / 'snapshots' / ref.read_text().strip()
    try:
        import mlx_whisper
    except ImportError:
        fail('Không mở được Whisper. Hãy kiểm tra môi trường MLX và quyền dùng GPU trên máy.')
    lines = []

    def recognize(start, end):
        clip = audio[round(start * 16000):round(end * 16000)]
        result = mlx_whisper.transcribe(clip, path_or_hf_repo=str(model), language='vi', word_timestamps=True)
        for segment in result['segments']:
            text = segment['text'].strip()
            a = max(start, round(start + segment['start'], 3))
            b = min(end, round(start + segment['end'], 3))
            if b > a and any(c.isalnum() for c in text):
                lines.append(dict(start=a, end=b, text=text))

    recognize(0, duration)
    retries = 0
    for cut in cuts:
        a, b = cut['start'], cut['end']
        if retries == 3:
            break
        if 0.5 < b - a < min(30, duration) and not any(s['end'] > a and s['start'] < b for s in lines):
            recognize(a, b)
            retries += 1
    if not lines:
        fail(NO_SPEECH)
    lines.sort(key=lambda s: s['start'])
    print(json.dumps(dict(segments=lines, cuts=cuts), ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv[1])
