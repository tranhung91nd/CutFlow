"""Print every narrated word with its time reference, to write captions/shots in job.json.
Run: python3 show_words.py <job>"""
import sys
from tref import load_timeline

for sid, s in load_timeline(sys.argv[1]).items():
    print(f"{sid} [{s['start']:.2f}-{s['end']:.2f}]")
    print("   " + "  ".join(f"{sid}:{k}={w['w']}@{w['start']:.2f}" for k, w in enumerate(s["words"])))
