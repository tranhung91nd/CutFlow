"""Read a list of public TikTok URLs, rank each topic and optionally download."""
import argparse,csv,re,subprocess,json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

parser=argparse.ArgumentParser()
parser.add_argument('links',type=Path)
parser.add_argument('--top',type=int,default=0,help='downloads per topic')
parser.add_argument('--out',type=Path,default=Path('candidates'))
args=parser.parse_args()
args.out.mkdir(exist_ok=True,parents=True)
links={}
for row in args.links.read_text().splitlines():
    if not row.strip() or row.strip().startswith('#'):continue
    tag,url=row.split(None,1)
    match=re.fullmatch(r'(?:https://(?:www\.)?tiktok\.com/)?(@[\w.]+/video/\d+)',url.strip().split('?')[0])
    if not match:raise ValueError(row)
    links.setdefault('https://www.tiktok.com/'+match[1],tag)
def info(url):
    r=subprocess.run(['yt-dlp','--no-playlist','--no-warnings','-qj','--socket-timeout','15','--skip-download',url],capture_output=True,text=True)
    if r.returncode:return [links[url],url,'','','','','',0,'unavailable']
    d=json.loads(r.stdout)
    v,l=d.get('view_count'),d.get('like_count')
    score=(v or 0)**.55*(l or 0)**.45
    return [links[url],url,v,l,d.get('width'),d.get('height'),d.get('duration'),round(score,2),'']
with ThreadPoolExecutor(5) as pool:rows=sorted(pool.map(info,links),key=lambda x:(x[0],-x[-2]))
count={}
with (args.out/'ranking.csv').open('w',newline='') as f:
    w=csv.writer(f)
    w.writerow('group url views likes width height seconds score download'.split())
    for row in rows:
        tag,url=row[:2]
        if not row[-1] and count.get(tag,0)<args.top and (row[5] or 0)>(row[4] or 0):
            name=url.split('/')[-1]+'.mp4'
            r=subprocess.run(['yt-dlp','--no-playlist','-q','--no-warnings','-f','best[ext=mp4]/best','-o',str(args.out/name),url])
            row[-1]=name if not r.returncode else 'failed'
            if not r.returncode:count[tag]=count.get(tag,0)+1
        w.writerow(row)
