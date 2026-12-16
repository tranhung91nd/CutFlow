"""Rank public video links, YouTube search results and TikTok channel videos without downloading media."""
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
    cmd = ['yt-dlp', '--ignore-config', '--no-update', '--no-plugin-dirs', '--no-cache-dir', '--no-playlist',
           '--skip-download', '--dump-json', '--ignore-no-formats-error', '--socket-timeout', '8',
           '--retries', '1', '--extractor-retries', '1']
    try:
        out = subprocess.check_output(cmd + (['--flat-playlist'] if flat else []) + ['--', target],
                                      stderr=subprocess.DEVNULL, timeout=25)
        return [json.loads(line) for line in out.splitlines() if line.strip()]
    except (OSError, subprocess.SubprocessError, ValueError):
        return []


def channel(user, limit):
    # TikTok keyword and hashtag search needs a browser and hits a captcha; channel pages still list videos.
    cmd = ['yt-dlp', '--ignore-config', '--no-update', '--no-plugin-dirs', '--no-cache-dir', '--flat-playlist',
           '--dump-json', '--playlist-end', str(limit), '--socket-timeout', '10', '--retries', '1',
           '--', 'https://www.tiktok.com/@' + user]
    try:
        out = subprocess.check_output(cmd, stderr=subprocess.DEVNULL, timeout=90)
        return [json.loads(line) for line in out.splitlines() if line.strip()]
    except (OSError, subprocess.SubprocessError, ValueError):
        return []


def rank(row):
    v, l = row['views'], row['likes']
    return (v is not None and l is not None, (v or 0)**.55 * (l or 0)**.45, v or 0, l or 0)


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--youtube', metavar='QUERY')
parser.add_argument('--tiktok-user', action='append', default=[], metavar='@KÊNH',
                    help='Liệt kê video mới của kênh TikTok kèm lượt xem và tim. Dùng nhiều lần cho nhiều kênh.')
parser.add_argument('--match', metavar='TỪ,KHÓA', help='Chỉ giữ video TikTok của kênh có mô tả chứa một trong các từ khóa.')
parser.add_argument('--limit', type=int, default=40, help='Số video mới nhất đọc ở mỗi kênh TikTok (tối đa 100).')
parser.add_argument('urls', nargs='*')
args = parser.parse_args()
if not (args.youtube or '').strip() and not args.urls and not args.tiktok_user:
    parser.error('Cần từ khóa YouTube, kênh TikTok hoặc đường dẫn video.')
users = [u.lstrip('@') for u in args.tiktok_user]
if len(users) > 6 or not all(re.fullmatch(r'[\w.]{2,30}', u, re.ASCII) for u in users):
    parser.error('Tối đa 6 kênh TikTok, dạng @ten.kenh.')
if not 1 <= args.limit <= 100:
    parser.error('--limit từ 1 đến 100.')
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

keys = [k.strip().casefold() for k in (args.match or '').split(',') if k.strip()]
with ThreadPoolExecutor(3) as pool:
    for user, found in zip(users, pool.map(lambda u: channel(u, args.limit), users)):
        if not found:
            warnings.append('Không đọc được kênh TikTok @' + user + '. Kiểm tra tên kênh hoặc cập nhật yt-dlp.')
        for item in found:
            url = direct_url(str(item.get('url') or ''))
            text = str(item.get('description') or item.get('title') or '')
            if url and (not keys or any(k in text.casefold() for k in keys)):
                sources[url] = dict(item, title=text)

fields = dict(title='title', views='view_count', likes='like_count', duration='duration', width='width', height='height')
with ThreadPoolExecutor(4) as pool:
    for url, data in zip(enrich, pool.map(metadata, enrich)):
        if data:
            sources[url].update({k: v for k, v in data[0].items() if v is not None})
        else:
            warnings.append('Không xác minh được số liệu cho ' + url)
rows = [dict(url=url, **{k: item.get(v) for k, v in fields.items()}) for url, item in sources.items()]
print(json.dumps(dict(results=sorted(rows, key=rank, reverse=True), warnings=warnings), ensure_ascii=False))
