"""Mix voice/narration.wav + music/bgm.wav into <job>/hyperframes/assets/audio.wav.
job.json "audio": {"music_gain": 0.11, "music_gain_end": 0.28}  (gain under the voice / on the end card)
Reference: a -13 dB RMS track (đàn tranh) at 0.11 sat right for the user; a -20 dB Mixkit track needs ~0.25.
Measure a new track first:  ffmpeg -i music/bgm.wav -af astats -f null - 2>&1 | grep "RMS level dB" | tail -1
Run: python3 mix_audio.py <job>"""
import json, subprocess, sys
from pathlib import Path
from tref import resolver

JOB = Path(sys.argv[1]).resolve()
C = json.loads((JOB / "job.json").read_text(encoding="utf-8"))
T = resolver(JOB)
END, EC = T(C["end"]), T(C["end_card"])
A = C.get("audio", {})
g, ge = A.get("music_gain", 0.11), A.get("music_gain_end", 0.28)
fc = (f"[1]silenceremove=start_periods=1:start_threshold=-50dB,atrim=0:{END},asetpts=N/SR/TB,"
      f"volume='if(lt(t,{EC}),{g},{ge})':eval=frame,afade=t=in:d=0.3,afade=t=out:st={END - 1.7}:d=1.7[m];"
      f"[0]apad=whole_dur={END}[v];[v][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(JOB / "voice/narration.wav"), "-i", str(JOB / "music/bgm.wav"),
                "-filter_complex", fc, "-ar", "48000", "-ac", "2", str(JOB / "hyperframes/assets/audio.wav")], check=True)
print("audio.wav", END, "s; music", g, "->", ge, "at", EC)
