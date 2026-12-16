"""Time references shared by build_html.py and cut_footage.py.

A time in job.json is either a number of seconds or "sNN:k" = the start of word k (0-based)
of sentence sNN in voice/timeline.json (written by voice_assemble.py). Add "+0.2" / "-0.1"
to shift it: "s03:4-0.1". "sNN:end" = end of the sentence's last word.
Print the words with their indexes: python3 show_words.py <job>."""
import json, re
from pathlib import Path


def load_timeline(job):
    return {x["id"]: x for x in json.loads((Path(job) / "voice/timeline.json").read_text(encoding="utf-8"))}


def resolver(job):
    tl = load_timeline(job)

    def t(v):
        if isinstance(v, (int, float)):
            return float(v)
        m = re.fullmatch(r"(s\w+):(\d+|end)([+-][\d.]+)?", str(v).strip())
        if not m:
            raise ValueError(f"bad time ref {v!r}")
        sid, k, off = m.groups()
        words = tl[sid]["words"]
        base = words[-1]["end"] if k == "end" else words[int(k)]["start"]
        return round(base + float(off or 0), 3)
    return t
