"""Place bundled stereo effects on the edited timeline at 48 kHz."""
from functools import lru_cache
from pathlib import Path
import subprocess as sp
import wave
import numpy as np

ROOT = Path(__file__).resolve().parents[1] / 'assets/sfx'
SR = 48000
AMBIENCE = {'wind', 'water', 'night'}
NAMES = AMBIENCE | {'glass', 'whoosh', 'click', 'typing', 'chime', 'sparkle', 'notify'}


@lru_cache(maxsize=None)
def sample(name):
    if name not in NAMES:
        raise ValueError(f'Unknown SFX: {name}')
    raw = sp.check_output(['ffmpeg', '-v', 'error', '-i', str(ROOT / (name + '.flac')),
                           '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(raw, dtype='<f4').reshape(-1, 2)


def automatic(plan):
    for a, b, kind, title, value, _, *flags in plan['layers']:
        words = f'{title} {value}'.lower()
        if kind in ('board', 'grid'):
            for i, (delay, *_) in enumerate(value):
                yield a + delay, 'click' if i else 'chime', .79
        elif kind == 'search':
            yield a, 'typing'
        elif 'inbox' in words or 'nhắn tin' in words:
            yield a + .07, 'notify'
        elif 'ly vang' in words or 'nâng ly' in words:
            yield a + (b - a) * .42, 'glass'
        elif 'pick' in flags:
            yield a + 17/30, 'click'
        elif kind == 'tag':
            yield a + .04, 'click', .78
        elif kind == 'hero':
            yield a + .06, 'chime', .73
    last_window = None
    for a, b, _, _, mode, label, *_ in plan['shots']:
        if mode == 'window' and last_window != round(a * 30):
            yield max(0, a - .24), 'whoosh'
        last_window = round(b * 30) if mode == 'window' else None
        label = label.lower()
        if any(w in label for w in ('bể bơi', 'hồ bơi', 'ngâm mình', 'làn nước')):
            yield a, 'water', .9, b - a
        elif 'bầu trời đêm' in label or 'trời sao' in label:
            yield a, 'night', 1, b - a
            yield a + .22, 'sparkle', .78
        elif any(w in label for w in ('sườn núi', 'đỉnh núi', 'núi rừng', 'hoàng hôn')):
            yield a, 'wind', .9, b - a


def render_sfx(plan, frames, dest):
    out = np.zeros((frames * 1600, 2), dtype=np.float32)
    cfg = plan.get('sfx', {})
    if cfg is False:
        cfg = {'auto': False}
    if not isinstance(cfg, dict) or not isinstance(cfg.get('auto', True), bool):
        raise ValueError('Use an sfx object or false')
    gain = cfg.get('volume', 1)
    if not 0 <= gain <= 2:
        raise ValueError('sfx.volume must be between 0 and 2')
    manual = cfg.get('cues', [])
    events = list(manual)
    if cfg.get('auto', True):
        for cue in automatic(plan):
            a, name = cue[:2]
            if a >= frames / 30:
                continue
            gap = 5 if name == 'notify' else .35
            if not any(old[1] == name and abs(old[0] - a) < gap for old in events):
                events.append(cue)
    for at, name, *args in events:
        level = args[0] if args else 1
        length = args[1] if len(args) > 1 else None
        if len(args) > 2 or not 0 <= at < frames / 30 or not 0 <= level <= 2:
            raise ValueError(f'Invalid SFX cue at {at}: {name}')
        start = round(at * SR)
        audio = sample(name)
        remaining = len(out) - start
        if length is not None:
            if name not in AMBIENCE or not length > 0:
                raise ValueError('Only ambience takes a positive duration')
            remaining = min(remaining, round(length * SR))
            if remaining > len(audio):
                audio = np.tile(audio, ((remaining + len(audio) - 1) // len(audio), 1))
        audio = audio[:remaining] * (level * gain)
        fade = min(len(audio), round(SR * (.25 if name in AMBIENCE else .012)))
        if fade:
            audio[-fade:] *= np.linspace(1, 0, fade)[:, None]
        out[start:start + len(audio)] += audio
    with wave.open(str(dest), 'wb') as w:
        w.setparams((2, 2, SR, 0, 'NONE', ''))
        w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
