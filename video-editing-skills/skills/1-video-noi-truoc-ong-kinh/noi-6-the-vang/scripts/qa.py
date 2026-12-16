"""Decode, measure duration, print stream details and sample a visual review sheet."""
from pathlib import Path
import json, subprocess as sp,sys
path=Path(sys.argv[1]).resolve()
info=json.loads(sp.check_output(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_type,codec_name,width,height,nb_frames,r_frame_rate','-of','json',str(path)]))
print(info)
sp.run(['ffmpeg','-v','error','-xerror','-i',str(path),'-map','0:v:0','-map','0:a:0','-f','null','-'],check=True)
if len(sys.argv)>2:
    cuts=json.loads(Path(sys.argv[2]).read_text())['cuts']
    frames=sum(int(b*30+.5)-int(a*30+.5) for a,b in cuts)
    v=next(s for s in info['streams'] if s['codec_type']=='video')
    if int(v['nb_frames'])!=frames or v['r_frame_rate']!='30/1': raise ValueError('Unexpected frame count or fps')
sp.run(['ffmpeg','-v','error','-y','-i',str(path),'-vf','fps=2,scale=144:256,tile=8x7','-q:v','2',str(path.parent/(path.stem+'-qa-%02d.jpg'))],check=True)
