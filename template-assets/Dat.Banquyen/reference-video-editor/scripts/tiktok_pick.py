#!/usr/bin/env python3
"""Rank TikTok candidate links by views and download the best ones.

Input: a text file, one candidate per line: "<tag> <url-or-@user/video/id>".
Lines starting with # are ignored. <tag> becomes the filename prefix (plane, car7, city...).

  python3 tiktok_pick.py candidates.txt --out source/cand --top 4 --min-views 20000

Steps: fetch stats for every link with yt-dlp (parallel), keep vertical clips at
>= --min-height, sort by views inside each tag, download the top N per tag
(parallel, skips files already on disk), and write <out>/ranking.tsv.
Needs yt-dlp on PATH. Hashtag pages themselves cannot be listed by yt-dlp; collect
links from https://www.tiktok.com/tag/<hashtag> in the browser (see source-hunting.md).
"""
import argparse, concurrent.futures as cf, json, os, subprocess, sys

def norm(u):
    return u if u.startswith("http") else "https://www.tiktok.com/" + u.lstrip("/")

def stats(url):
    r = subprocess.run(["yt-dlp", "-q", "--no-warnings", "--socket-timeout", "20", "--skip-download", "-j", url],
                       capture_output=True, text=True)
    if r.returncode or not r.stdout.strip():
        return None
    j = json.loads(r.stdout.splitlines()[-1])
    return {k: j.get(k) for k in ("id", "uploader", "view_count", "like_count", "duration", "width", "height", "webpage_url")} | \
           {"desc": (j.get("description") or "").replace("\n", " ")[:80]}

def download(tag, s, out):
    stem = os.path.join(out, f"{tag}--{s['id']}")
    if os.path.exists(stem + ".mp4"):
        return stem + ".mp4 (exists)"
    r = subprocess.run(["yt-dlp", "-q", "--no-warnings", "--no-playlist", "--socket-timeout", "20",
                        "--write-info-json", "-o", stem + ".%(ext)s", s["webpage_url"]], capture_output=True, text=True)
    return stem + ".mp4" if r.returncode == 0 else f"FAIL {s['webpage_url']}: {r.stderr.strip()[-120:]}"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("candidates"); ap.add_argument("--out", default="source/cand")
    ap.add_argument("--top", type=int, default=4, help="downloads per tag")
    ap.add_argument("--min-views", type=int, default=0)
    ap.add_argument("--min-height", type=int, default=1280)
    ap.add_argument("--max-duration", type=float, default=180)
    ap.add_argument("--allow-landscape", action="store_true")
    ap.add_argument("--jobs", type=int, default=6)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    items, seen = [], set()
    for line in open(a.candidates, encoding="utf-8"):
        p = line.split()
        if len(p) < 2 or p[0].startswith("#"):
            continue
        u = norm(p[1]).split("?")[0]
        if u not in seen:
            seen.add(u); items.append((p[0], u))

    with cf.ThreadPoolExecutor(a.jobs) as ex:
        got = list(ex.map(lambda t: (t[0], stats(t[1])), items))

    rows, picks = [], []
    for tag in dict.fromkeys(t for t, _ in got):
        group = [s for t, s in got if t == tag and s]
        group.sort(key=lambda s: s["view_count"] or 0, reverse=True)
        n = 0
        for s in group:
            w, h = s["width"] or 0, s["height"] or 0
            why = []
            if (s["view_count"] or 0) < a.min_views: why.append("views")
            if max(w, h) < a.min_height: why.append("res")
            if w > h and not a.allow_landscape: why.append("landscape")
            if (s["duration"] or 0) > a.max_duration: why.append("long")
            ok = not why and n < a.top
            if ok: n += 1; picks.append((tag, s))
            rows.append([tag, "PICK" if ok else ("skip:" + ",".join(why) if why else "spare"),
                         s["view_count"], s["like_count"], s["duration"], f"{w}x{h}", s["uploader"], s["webpage_url"], s["desc"]])
    failed = [u for (t, u), (_, s) in zip(items, got) if not s]

    with cf.ThreadPoolExecutor(4) as ex:
        res = list(ex.map(lambda t: download(t[0], t[1], a.out), picks))

    with open(os.path.join(a.out, "ranking.tsv"), "w", encoding="utf-8") as f:
        f.write("tag\tstatus\tviews\tlikes\tsec\tsize\tuploader\turl\tdesc\n")
        for r in rows: f.write("\t".join(str(x) for x in r) + "\n")
    for r in rows:
        print(f"{r[0]:8} {r[1]:16} {r[2] or 0:>10,} views {r[4] or 0:>5}s {r[5]:>9}  {r[6]}")
    print("\n".join(res))
    if failed: print("no stats:", *failed, sep="\n  ", file=sys.stderr)

if __name__ == "__main__":
    main()
