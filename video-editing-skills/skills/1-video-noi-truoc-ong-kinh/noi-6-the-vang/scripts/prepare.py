"""Stage the selected media, build the voice edit, and cue an original score."""
from pathlib import Path
import json,subprocess as sp,shutil,sys,wave
import numpy as np
from sfx import render_sfx

root=Path(__file__).resolve().parents[1]
job=Path(sys.argv[1]).resolve()
p=json.loads((job/'edit-plan.json').read_text())
stage=job/'studio'
pub=stage/'public'
fps=30
sr=48000
def fr(t):return int(t*fps+.5)
def check(ok,msg):
    if not ok: raise ValueError(msg)

cuts=[(fr(a),fr(b)) for a,b in p['cuts']]
frames=sum(b-a for a,b in cuts)
dur=frames/fps
sources={p['main'],*(s[2] for s in p['shots'])}
length={}
for name in sources:
    check(name==Path(name).name and name not in ('.','..'),'Use plain filenames in media/')
    src=job/'media'/name
    info=json.loads(sp.check_output(['ffprobe','-v','error','-show_entries','stream=codec_type,duration:format=duration','-of','json',str(src)]))
    v=next(x for x in info['streams'] if x['codec_type']=='video')
    length[name]=float(v.get('duration',info['format']['duration']))
    if name==p['main']: check(any(x['codec_type']=='audio' for x in info['streams']),'Primary clip needs a voice track')
for a,b in cuts: check(0<=a<b<=fr(length[p['main']]),f'Invalid source cut {a}..{b}')
for group in ['shots','zoom','layers']:
    last=0
    for a,b,*s in p.get(group,[]):
        check(0<=fr(a)<fr(b)<=frames,f'Out of range: {group} {a}..{b}')
        if group!='layers':
            check(fr(a)>=last,f'Overlapping {group} at {a}')
            last=fr(b)
        if group=='shots':
            v,t,mode=s[:3]
            check(mode in ('full','window') and t>=0 and fr(t)+fr(b)-fr(a)<=fr(length[v]),f'Source overrun or invalid mode: {v}@{t}')
        if group=='layers':
            check(s[0] in ('cap','hero','tag','search','board','grid'),s[0])
            if s[0] in ('board','grid'):
                check(1<=len(s[2])<=4 and all(0<=r[0]<b-a-.22 for r in s[2]),f'Check card timing at {a}')
tpl=root/'assets/remotion'
shutil.copytree(tpl,stage,dirs_exist_ok=True,ignore=shutil.ignore_patterns('node_modules'))
if (tpl/'node_modules').is_dir() and not (stage/'node_modules').exists():
    (stage/'node_modules').symlink_to((tpl/'node_modules').resolve(),target_is_directory=True)
shutil.copyfile(job/'edit-plan.json',stage/'src/plan.json')
for name in sources:
    src=job/'media'/name
    dst=pub/name
    if not dst.exists() or not dst.samefile(src):shutil.copy2(src,dst)

filt=[]
for i,(a,b) in enumerate(cuts):
    filt.append(f'[0:a]atrim=start={a/fps}:end={b/fps},asetpts=PTS-STARTPTS,aresample=48000,apad,atrim=end_sample={(b-a)*1600},afade=t=in:d=0.006,afade=t=out:st={(b-a)/fps-.009}:d=0.009[v{i}]')
filt.append(''.join(f'[v{i}]' for i in range(len(cuts)))+f'concat=n={len(cuts)}:v=0:a=1,highpass=f=76,acompressor=threshold=0.16:ratio=2:attack=8:release=120,loudnorm=I=-16:LRA=7:TP=-2,aresample=48000')
def ff(*args):sp.run(['ffmpeg','-v','error','-y',*map(str,args)],check=True)
ff('-i',pub/p['main'],'-filter_complex',';'.join(filt),'-ac',1,stage/'dry.wav')
bus=np.zeros(frames*1600)
rng=np.random.default_rng(19)
def tone(at,hz,volume,d=.45,pan=0):
    k=int(at*sr)
    t=np.arange(min(len(bus)-k,int(d*sr)))/sr
    if not len(t): return
    phase=2*np.pi*(hz*t+pan*(1-np.exp(-30*t))/30)
    sig=(np.sin(phase)+.18*np.sin(2*phase))*np.exp(-5*t/d)*np.minimum(1,t/.006)
    bus[k:k+len(t)]+=volume*sig
if p.get('bed',False):
    beat=60/104
    chords=[[50,57,61,66,69],[45,52,59,61,64],[47,54,57,62,66],[43,50,57,59,62]]
    for i in range(int(dur/beat)+1):
        chord=chords[(i//4)%4]
        for j,offset in enumerate([0,.5]):
            n=chord[[0,3,2,4,1,2,3,1][i%4*2+j]]
            tone((i+offset)*beat,440*2**((n-69)/12),.034 if j==0 else .015,.91 if j==0 else .47)
        if i%2==0:tone(i*beat,58,.043,.24,66)
        else:
            k=int(i*beat*sr)
            n=min(3000,len(bus)-k)
            bus[k:k+n]+=.008*rng.standard_normal(n)*np.exp(-np.arange(n)/510)
render_sfx(p,frames,stage/'sfx.wav')
fade=min(sr,len(bus))
bus[-fade:]*=np.linspace(1,0,fade)
with wave.open(str(stage/'bed.wav'),'wb') as w:
    w.setparams((1,2,sr,0,'NONE',''))
    w.writeframes((bus.clip(-1,1)*32767).astype('<i2').tobytes())
ff('-i',stage/'dry.wav','-i',stage/'bed.wav','-i',stage/'sfx.wav','-filter_complex',
   '[0:a][1:a]amix=inputs=2:duration=first:normalize=0,pan=stereo|c0=c0|c1=c0[base];'
   '[base][2:a]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.89:level=false:latency=1',
   '-ar',sr,pub/'mix.wav')
print('Reel',frames,'frames,',dur,'seconds')
