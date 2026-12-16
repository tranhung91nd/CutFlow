"""Synthesize and mix the specific cues used by the studio reel template."""
import os
from pathlib import Path
import subprocess
import tempfile

SFX_SRC = {
    # đo từ mẫu: tiếng nằm ở dải 4-20 kHz; chữ to = "tách" + đuôi ngân sáng, nhãn = chuỗi "tách" giòn không đuôi
    "whoosh": ("anoisesrc=d=0.42:c=pink:a=0.7", "highpass=f=900,lowpass=f=11000,afade=t=in:d=0.22,afade=t=out:st=0.22:d=0.2,volume=0.55"),
    "ting": ("aevalsrc=0.8*(2*random(0)-1)*exp(-450*t)+0.5*(2*random(1)-1)*exp(-450*(t-0.024))*gte(t\\,0.024)"
             "+0.24*sin(2*PI*5230*t)*exp(-3*t)+0.19*sin(2*PI*7790*t)*exp(-4*t)+0.13*sin(2*PI*10460*t)*exp(-5*t)"
             "+0.09*sin(2*PI*13870*t)*exp(-6*t):d=0.6", "highpass=f=2200,afade=t=out:st=0.4:d=0.2,volume=0.8"),
    "pop": ("aevalsrc=0.6*sin(2*PI*(260+900*exp(-30*t))*t)*exp(-22*t)+0.35*(2*random(0)-1)*exp(-600*t)"
            "+0.1*sin(2*PI*9400*t)*exp(-25*t):d=0.22", "volume=0.8"),
    "tick": ("aevalsrc=0.6*(2*random(0)-1)*exp(-700*t)+0.4*(2*random(1)-1)*exp(-700*(t-0.02))*gte(t\\,0.02)"
             "+0.25*(2*random(2)-1)*exp(-700*(t-0.045))*gte(t\\,0.045)+0.12*sin(2*PI*8200*t)*exp(-40*t):d=0.15",
             "highpass=f=2500,volume=0.8"),
    "click": ("aevalsrc=0.5*(2*random(0)-1)*exp(-900*t)+0.15*sin(2*PI*6400*t)*exp(-120*t):d=0.05", "highpass=f=3000,volume=0.8"),
}
SFX_GAIN = {"tick": 2.2}  # khớp độ to tiếng "tách" đo ở mẫu

def make_mix(job, config, duration, cues, output):
    """Use an aligned master, or build the voice, cue and optional music mix."""
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        scratch = Path(tmp)
        ready = scratch / "mix.wav"
        ff = ["ffmpeg", "-nostdin", "-v", "error", "-y"]
        if config.get("master"):
            subprocess.run([*ff, "-i", str(job/config["master"]), "-map", "0:a:0",
                            "-t", str(duration), "-ar", "48000", "-ac", "2", str(ready)], check=True)
        else:
            inputs = ["-i", str(job/"work"/"cut.mp4")]
            voice = float(config.get("voice_lufs", -15))
            music_gain = float(config.get("music_lufs", -27))
            effect_gain = float(config.get("sfx_gain", 1))
            master_gain = float(config.get("gain_db", 0))
            if not -24 <= master_gain <= 0:
                raise ValueError("Final mix gain_db must be between -24 and 0 dB.")
            if not (-70 <= voice <= -5 and -70 <= music_gain <= -5 and 0 <= effect_gain <= 4):
                raise ValueError("Audio LUFS targets must be -70 to -5 and sfx_gain between 0 and 4.")
            chains = [f"[0:a]aresample=48000,loudnorm=I={voice}:TP=-2:LRA=9,aformat=channel_layouts=stereo[v]"]
            layers = ["[v]"]
            active = [(name, t, vol) for name,t,vol in cues if 0 <= t < duration and effect_gain]
            for index, name in enumerate(sorted({ev[0] for ev in active}), 1):
                src, af = SFX_SRC[name]
                wave = scratch / (name + ".wav")
                subprocess.run([*ff, "-f", "lavfi", "-i", src, "-af", af, "-ar", "48000", "-ac", "2", str(wave)],check=True)
                inputs.extend(["-i", str(wave)])
                events = [(t,v) for nm,t,v in active if nm == name]
                ports = [f"[{name}{j}]" for j in range(len(events))]
                chains.append(f"[{index}:a]asplit={len(events)}" + "".join(ports))
                for j, (timestamp, volume) in enumerate(events):
                    layer = f"[s{index}_{j}]"
                    delay = round(1000 * timestamp)
                    gain = volume * .5 * effect_gain * SFX_GAIN.get(name, 1)
                    chains.append(f"{ports[j]}adelay={delay}:all=1,volume={gain:.5f}{layer}")
                    layers.append(layer)
            if config.get("music"):
                i = len(inputs)//2
                inputs.extend(["-stream_loop", "-1", "-i", str(job/config["music"])])
                fade = min(1.8, duration)
                chains.append(f"[{i}:a]atrim=duration={duration},asetpts=PTS-STARTPTS,aresample=48000,"
                              f"loudnorm=I={music_gain}:TP=-6:LRA=7,afade=t=out:st={duration-fade:.3f}:d={fade:.3f}[mu]")
                layers.append("[mu]")
            chains.append("".join(layers) + f"amix=inputs={len(layers)}:normalize=0,alimiter=limit=0.8:latency=1,"
                          f"volume={master_gain}dB,aresample=48000,asetpts=N/SR/TB,apad,atrim=end_sample={round(duration*48000)}[out]")
            subprocess.run([*ff,*inputs,"-filter_complex",";".join(chains),"-map","[out]","-ac","2",str(ready)],check=True)
        os.replace(ready, output)
