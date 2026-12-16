"""Rank public video links and YouTube search results without downloading media."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import re
import subprocess
from urllib.parse import parse_qs, urlsplit


def direct_url(link):
    try:
        u = urlsplit(link)
    except ValueError:
        return None
    host, path, query = u.netloc.lower(), u.path.rstrip('/'), parse_qs(u.query, keep_blank_values=True)
    if u.scheme not in ('http', 'https') or 'list' in query:
        return None
    if host in ('www.tiktok.com', 'tiktok.com', 'm.tiktok.com') and re.fullmatch(r'/@[\w.]{1,30}/video/[0-9]{10,22}', path, re.ASCII):
        return 'https://www.tiktok.com' + path
    video = None
    if host in ('www.youtube.com', 'youtube.com', 'm.youtube.com'):
        if path == '/watch' and len(query.get('v', [])) == 1:
            video = query['v'][0]
        elif path.startswith('/shorts/'):
            video = path[8:]
    elif host == 'youtu.be':
        video = path[1:]
    if video and re.fullmatch(r'[A-Za-z0-9_-]{11}', video):
        return 'https://www.youtube.com/watch?v=' + video


def metadata(target, flat=False):
    cmd = ['yt-dlp', '--ignore-config', '--no-plugin-dirs', '--no-cache-dir', '--no-playlist',
           '--skip-download', '--dump-json', '--ignore-no-formats-error', '--socket-timeout', '8',
           '--retries', '1', '--extractor-retries', '1']
    try:
        out = subprocess.check_output(cmd + (['--flat-playlist'] if flat else []) + ['--', target],
                                      stderr=subprocess.DEVNULL, timeout=25)
        return [json.loads(line) for line in out.splitlines() if line.strip()]
    except (OSError, subprocess.SubprocessError, ValueError):
        return []


def rank(row):
    v, l = row['views'], row['likes']
    return (v is not None and l is not None, (v or 0)**.55 * (l or 0)**.45, v or 0, l or 0)


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--youtube', metavar='QUERY')
parser.add_argument('urls', nargs='*')
args = parser.parse_args()
if not (args.youtube or '').strip() and not args.urls:
    parser.error('Cần từ khóa YouTube hoặc đường dẫn video.')
if len(args.urls) > 12 or len(args.youtube or '') > 160:
    parser.error('Tối đa 12 liên kết và 160 ký tự tìm kiếm.')

warnings, sources = [], {}
for link in args.urls:
    url = direct_url(link)
    if not url:
        parser.error('Chỉ nhận liên kết video trực tiếp trên TikTok hoặc YouTube.')
    sources[url] = {}
enrich = set(sources)
if args.youtube:
    found = metadata('ytsearch8:' + args.youtube.strip(), flat=True)
    if not found:
        warnings.append('Không lấy được kết quả tìm kiếm YouTube.')
    for item in found[:8]:
        url = direct_url('https://youtu.be/' + str(item.get('id')))
        if url:
            sources[url] = item
    enrich.update(sorted(sources, key=lambda u: sources[u].get('view_count') or 0, reverse=True)[:4])

fields = dict(title='title', views='view_count', likes='like_count', duration='duration', width='width', height='height')
with ThreadPoolExecutor(4) as pool:
    for url, data in zip(enrich, pool.map(metadata, enrich)):
        if data:
            sources[url].update({k: v for k, v in data[0].items() if v is not None})
        else:
            warnings.append('Không xác minh được số liệu cho ' + url)
rows = [dict(url=url, **{k: item.get(v) for k, v in fields.items()}) for url, item in sources.items()]
print(json.dumps(dict(results=sorted(rows, key=rank, reverse=True), warnings=warnings), ensure_ascii=False))
