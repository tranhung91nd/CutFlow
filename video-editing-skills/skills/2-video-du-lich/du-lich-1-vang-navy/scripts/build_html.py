"""Write <job>/hyperframes/index.html from <job>/job.json (layout = references/design-spec.md).
Times may be seconds or word refs "s03:4" (see tref.py). Text fields accept <y>..</y> for yellow.
Run: python3 build_html.py <job>"""
import json, re, sys
from html import escape
from pathlib import Path
from tref import resolver, load_timeline

JOB = Path(sys.argv[1]).resolve()
HF = JOB / "hyperframes"
C = json.loads((JOB / "job.json").read_text(encoding="utf-8"))
T = resolver(JOB)
# theme behaviour (themes/<name>/theme.json, copied in by use_theme.sh); no file = the original template
TH_FILE = HF / "src/theme.json"
TH = json.loads(TH_FILE.read_text(encoding="utf-8")) if TH_FILE.exists() else {}


def r(x):
    return round(float(x), 3)


def txt(s):
    """escape, then turn <y>..</y> into the yellow span."""
    return re.sub(r"&lt;y&gt;(.*?)&lt;/y&gt;", r'<span class="y">\1</span>', escape(s))


END, END_CARD = T(C["end"]), T(C["end_card"])
HK, TI, INC, LEGS = C["hook"], C["title"], C.get("includes"), C["legs"]
HOOK_END, TITLE_END = T(HK["end"]), T(TI["end"])
# no "includes" checklist: the day cards / map / progress bar end at "legs_end"
INCL_START = T(INC["start"]) if INC else T(C.get("legs_end", C["end_card"]))
INCL_END = T(INC["end"]) if INC else INCL_START

ICON = {
    "car": '<path d="M4 16v-4l2-5h12l2 5v4zM4 16v2M20 16v2"/><circle cx="7.5" cy="13.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/>',
    "train": '<rect x="6" y="3" width="12" height="13" rx="3"/><path d="M6 10h12M9 20l-2 2M15 20l2 2M9 16l-1 4M15 16l1 4"/>',
    "boat": '<path d="M3 15l2 5h14l2-5zM12 3v10M12 4l6 8h-6M12 6l-5 6h5"/>',
    "plane": '<path d="M2 13l8-2 4-8h2l-1 8 6 1 1-2h1v6h-1l-1-2-6 1 1 8h-2l-4-8-8-2z"/>',
}
html, js = [], []
fade_in = lambda sel, at, y=20, d=0.3: js.append(f'tl.fromTo("{sel}", {{opacity: 0, y: {y}}}, {{opacity: 1, y: 0, duration: {d}, ease: "power3.out"}}, {r(at)});')
pop_in = lambda sel, at, s=0.85, d=0.4: js.append(f'tl.fromTo("{sel}", {{opacity: 0, scale: {s}}}, {{opacity: 1, scale: 1, duration: {d}, ease: "back.out(1.6)"}}, {r(at)});')

html.append(f'<video id="footage" class="clip shot" src="assets/footage.mp4" muted playsinline data-start="0" data-duration="{END}" data-track-index="0"></video>')
html.append(f'<audio id="vo" src="assets/audio.wav" data-start="0" data-duration="{END}" data-track-index="1" data-volume="1"></audio>')
html.append(f'<div id="shade" class="clip overlay" data-start="0" data-duration="{END_CARD}" data-track-index="2"><div class="top-shade"></div><div class="bot-shade"></div></div>')
if TH.get("letterbox"):   # cinematic bars, open at the start, retract for the end card
    html.append(f'<div id="lbox" class="clip overlay" data-start="0" data-duration="{END_CARD}" data-track-index="11"><div class="lb lb-top" id="lbt"></div><div class="lb lb-bot" id="lbb"></div></div>')
    js += ['tl.fromTo(".lb", {scaleY: 0}, {scaleY: 1, duration: 0.6, ease: "power3.out"}, 0);',
           f'tl.to(".lb", {{scaleY: 0, duration: 0.4, ease: "power2.in"}}, {r(END_CARD - 0.4)});']

# ---------- hook: kicker + big price line + 1-2 pills, each shown when the voice says it ----------
pills = HK.get("pills", [])
html.append(f'<div id="hook" class="clip overlay" data-start="0" data-duration="{HOOK_END}" data-track-index="3"><div class="mid-shade"></div><div class="hook">'
            f'<div class="h-kicker soft" id="hk">{txt(HK["kicker"])}</div><div class="h-big soft" id="hb1">{txt(HK["big"])}</div>'
            + "".join(f'<div class="h-sub{" alt" if i == len(pills) - 1 and len(pills) > 1 else ""}" id="hs{i}">{txt(p["text"])}</div>' for i, p in enumerate(pills))
            + '</div></div>')
fade_in("#hk", 0.1)
pop_in("#hb1", T(HK.get("big_at", 0.1)))
for i, p in enumerate(pills):
    fade_in(f"#hs{i}", T(p["at"]))
    if i + 1 < len(pills):
        js.append(f'tl.to("#hs{i}", {{opacity: 0, y: -10, duration: 0.2, ease: "power2.in"}}, {r(T(pills[i + 1]["at"]) - 0.2)});')
js.append(f'tl.to("#hook .hook", {{opacity: 0, duration: 0.25, ease: "none"}}, {r(HOOK_END - 0.25)});')

# ---------- title: logo, place name (yellow), 2 lines, route pill ----------
html.append(f'<div id="title" class="clip overlay" data-start="{HOOK_END}" data-duration="{r(TITLE_END - HOOK_END)}" data-track-index="4">'
            '<div class="mid-shade"></div><div class="title"><div class="t-logo" id="tlogo"><img src="assets/logo-white.png" alt="logo"/></div>'
            f'<div class="t-num soft" id="tnum">{txt(TI["name"]["text"])}</div><div class="t-in soft" id="tin">{txt(TI["line2"]["text"])}</div>'
            f'<div class="t-sub soft" id="tsub">{txt(TI["line3"]["text"])}</div>'
            f'<div class="t-route" id="troute">{" &#8594; ".join(escape(x) for x in TI["route"]["stops"])}</div></div></div>')
js.append(f'tl.fromTo("#tlogo", {{opacity: 0, y: -16}}, {{opacity: 1, y: 0, duration: 0.45, ease: "power3.out"}}, {r(HOOK_END + 0.05)});')
pop_in("#tnum", T(TI["name"]["at"]), 0.8)
fade_in("#tin", T(TI["line2"]["at"]))
fade_in("#tsub", T(TI["line3"]["at"]))
fade_in("#troute", T(TI["route"]["at"]))
js.append(f'tl.to("#title .title", {{opacity: 0, duration: 0.25, ease: "none"}}, {r(TITLE_END - 0.25)});')

# ---------- mini route map (schematic panel, no country outline) ----------
M = C["map"]
MW, MH, PAD = M.get("w", 300), M.get("h", 400), 30
LON0, LON1, LAT0, LAT1 = M["bbox"]
proj = lambda lon, lat: (round(PAD + (lon - LON0) / (LON1 - LON0) * (MW - 2 * PAD), 1), round(PAD + (LAT1 - lat) / (LAT1 - LAT0) * (MH - 2 * PAD), 1))
pts = [proj(s["lon"], s["lat"]) for s in M["stops"]]
svg = [f'<svg class="map-svg" viewBox="0 0 {MW} {MH}" width="{MW}" height="{MH}"><rect x="0" y="0" width="{MW}" height="{MH}" rx="24" class="panel"/>']
if "border" in M:   # dashed line between two countries + their names
    (x1, y1), (x2, y2), (x3, y3) = (proj(*p) for p in M["border"]["points"])
    svg.append(f'<path d="M{x1},{y1} Q{x2},{y2 - 30} {x3},{y3}" class="border"/>')
    for name, lat in M["border"]["labels"]:
        svg.append(f'<text x="{MW - 22}" y="{proj(0, lat)[1]}" text-anchor="end" class="lab-sea">{escape(name)}</text>')
for k, sg in enumerate(M["segs"]):
    (x1, y1), (x2, y2) = pts[sg["from"]], pts[sg["to"]]
    d = f"M{x1},{y1} Q{r((x1 + x2) / 2 + 14)},{r((y1 + y2) / 2)} {x2},{y2}"
    svg.append(f'<path d="{d}" class="route-ghost"/><path id="seg{k}" d="{d}" class="route" pathLength="1"/>')
for k, (s, (x, y)) in enumerate(zip(M["stops"], pts)):
    left = s.get("side", "r") == "l"
    svg.append(f'<circle cx="{x}" cy="{y}" r="7" class="dot"/><circle id="dot{k}" cx="{x}" cy="{y}" r="9" class="dot-on"/>'
               f'<text id="lab{k}" x="{x - 14 if left else x + 14}" y="{y + 7}" text-anchor="{"end" if left else "start"}" class="lab">{escape(s["name"])}</text>')
svg.append("</svg>")
MAP_START = T(TI["route"]["at"])
html.append(f'<div id="map" class="clip overlay" data-start="{r(MAP_START)}" data-duration="{r(INCL_START - MAP_START)}" data-track-index="5"><div class="map" id="mapbox">{"".join(svg)}</div></div>')
js += [f'tl.fromTo("#mapbox", {{opacity: 0, x: 30}}, {{opacity: 1, x: 0, duration: 0.5, ease: "power3.out"}}, {r(MAP_START)});',
       'tl.set(".route", {strokeDashoffset: 1}, 0);', 'tl.set(".dot-on", {scale: 0, transformOrigin: "50% 50%"}, 0);', 'tl.set(".lab", {opacity: 0.6}, 0);']
for k in range(len(M["segs"])):   # preview: whole route draws once on the title card
    js.append(f'tl.to("#seg{k}", {{strokeDashoffset: 0, duration: 0.4, ease: "none"}}, {r(MAP_START + 0.1 + k * 0.2)});')
js.append(f'tl.to(".route", {{strokeDashoffset: 1, duration: 0.2, ease: "none"}}, {r(TITLE_END - 0.3)});')
js.append(f'tl.to("#dot{M.get("home", 0)}", {{scale: 1, duration: 0.3}}, {r(TITLE_END - 0.1)});')
LAB = TH.get("map_label", ["#ffffff", "#fec529"])   # [dim, current stop]
for li, L in enumerate(LEGS):
    a = T(L["start"])
    mine = [k for k, sg in enumerate(M["segs"]) if sg["leg"] == li]
    for n, k in enumerate(mine):
        js.append(f'tl.to("#seg{k}", {{strokeDashoffset: 0, duration: 0.6, ease: "power2.inOut"}}, {r(a + 0.1 + n * 0.5)});')
    js.append(f'tl.to(".lab", {{opacity: 0.6, fill: "{LAB[0]}", duration: 0.2}}, {r(a + 0.3)});')
    js.append(f'tl.to("#dot{L["stop"]}", {{scale: 1, duration: 0.35, ease: "back.out(2.5)"}}, {r(a + 0.8)});')
    js.append(f'tl.to("#lab{L["stop"]}", {{opacity: 1, fill: "{LAB[1]}", duration: 0.25}}, {r(a + 0.8)});')
js.append(f'tl.to("#mapbox", {{opacity: 0, duration: 0.3, ease: "none"}}, {r(INCL_START - 0.3)});')

# ---------- day progress bar ----------
ND = C["days"]
if TH.get("progress") == "flight":   # one line that fills day by day, a plane rides its tip
    bar = ('<div class="pline"><div class="pfill" id="pfill"></div>'
           + "".join(f'<div class="ptick" style="left:{r(100 * d / ND)}%"></div>' for d in range(1, ND))
           + f'<div class="phead" id="phead"><svg viewBox="0 0 24 24" class="ico">{ICON["plane"]}</svg></div></div>')
else:
    bar = '<div class="cells">' + "".join(f'<div class="cell"><div class="fill" id="f{d}"></div></div>' for d in range(1, ND + 1)) + '</div>'
html.append(f'<div id="prog" class="clip overlay" data-start="{r(TITLE_END - 0.3)}" data-duration="{r(INCL_START - TITLE_END + 0.3)}" data-track-index="6">'
            f'<div class="prog" id="progbox"><div class="prog-lab soft">{escape(C["days_label"])}</div>{bar}</div></div>')
js.append(f'tl.fromTo("#progbox", {{opacity: 0, y: -14}}, {{opacity: 1, y: 0, duration: 0.4, ease: "power3.out"}}, {r(TITLE_END - 0.3)});')
if TH.get("progress") == "flight":
    js += ['tl.set("#pfill", {width: "0%"}, 0);', 'tl.set("#phead", {left: "0%"}, 0);']
    for L in LEGS:
        pct = f'{r(100 * L["last_day"] / ND)}%'
        js.append(f'tl.to("#pfill", {{width: "{pct}", duration: 0.9, ease: "power2.inOut"}}, {r(T(L["start"]) + 0.2)});')
        js.append(f'tl.to("#phead", {{left: "{pct}", duration: 0.9, ease: "power2.inOut"}}, {r(T(L["start"]) + 0.2)});')
else:
    js.append('tl.set(".fill", {scaleX: 0, transformOrigin: "0% 50%"}, 0);')
    done = 0
    for L in LEGS:
        for d in range(done + 1, L["last_day"] + 1):
            js.append(f'tl.to("#f{d}", {{scaleX: 1, duration: 0.3, ease: "power2.out"}}, {r(T(L["start"]) + 0.2 + (d - done - 1) * 0.12)});')
        done = L["last_day"]
js.append(f'tl.to("#progbox", {{opacity: 0, duration: 0.3, ease: "none"}}, {r(INCL_START - 0.3)});')

# ---------- day cards: transport pill, yellow DAY pill, place, bullets timed to the voice ----------
for i, L in enumerate(LEGS):
    a = T(L["start"])
    b = T(LEGS[i + 1]["start"]) if i + 1 < len(LEGS) else INCL_START
    ic, label = L["transport"]
    rows = "".join(f'<div class="d-act soft" id="da{i}_{k}"><span class="bul"></span>{txt(x["text"])}</div>' for k, x in enumerate(L["bullets"]))
    html.append(f'<div id="day{i}" class="clip overlay" data-start="{r(a)}" data-duration="{r(b - a)}" data-track-index="7"><div class="dcard" id="dc{i}">'
                f'<div class="d-trans"><svg viewBox="0 0 24 24" class="ico">{ICON[ic]}</svg><span>{escape(label)}</span></div>'
                f'<div class="d-pill">{escape(L["day"])}</div><div class="d-place soft">{escape(L["place"])}</div><div class="d-acts">{rows}</div></div></div>')
    card_in = TH.get("card_in", "slide")
    if card_in == "wipe":     # reveal left to right
        js.append(f'tl.fromTo("#dc{i}", {{opacity: 1, clipPath: "inset(0% 100% 0% 0%)"}}, {{clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "power3.inOut"}}, {r(a + 0.05)});')
    elif card_in == "rise":
        js.append(f'tl.fromTo("#dc{i}", {{opacity: 0, y: 50}}, {{opacity: 1, y: 0, duration: 0.5, ease: "power3.out"}}, {r(a + 0.05)});')
    elif card_in == "fade":   # slow cinematic fade, slight drift
        js.append(f'tl.fromTo("#dc{i}", {{opacity: 0, y: 12}}, {{opacity: 1, y: 0, duration: 0.8, ease: "sine.out"}}, {r(a + 0.05)});')
    else:
        js.append(f'tl.fromTo("#dc{i}", {{opacity: 0, x: -40}}, {{opacity: 1, x: 0, duration: 0.4, ease: "power3.out"}}, {r(a + 0.05)});')
    if TH.get("day_stamp"):   # day pill lands like a rubber stamp
        js.append(f'tl.fromTo("#dc{i} .d-pill", {{opacity: 0, scale: 2.2, rotation: -20}}, {{opacity: 1, scale: 1, rotation: -6, duration: 0.35, ease: "back.out(2)"}}, {r(a + 0.3)});')
    for k, x in enumerate(L["bullets"]):
        fade_in(f"#da{i}_{k}", T(x["at"]), 14, 0.25)
    js.append(f'tl.to("#dc{i}", {{opacity: 0, x: -20, duration: 0.25, ease: "power2.in"}}, {r(b - 0.25)});')

# ---------- "tour đã gồm" checklist, each tick when the voice reads that line ----------
if INC:
    tick = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
    html.append(f'<div id="plan" class="clip overlay" data-start="{r(INCL_START)}" data-duration="{r(INCL_END - INCL_START)}" data-track-index="8">'
                f'<div class="incl" id="incl"><div class="i-head">{escape(INC["head"])}</div>'
                + "".join(f'<div class="i-row" id="ir{k}"><span class="tick">{tick}</span>{txt(x["text"])}</div>' for k, x in enumerate(INC["items"])) + '</div></div>')
    js.append(f'tl.fromTo("#incl", {{opacity: 0, y: 30}}, {{opacity: 1, y: 0, duration: 0.45, ease: "power3.out"}}, {r(INCL_START)});')
    js.append(f'tl.to("#incl", {{opacity: 0, duration: 0.3, ease: "none"}}, {r(INCL_END - 0.3)});')
    for k, x in enumerate(INC["items"]):
        t = r(T(x["at"]))
        js.append(f'tl.fromTo("#ir{k}", {{opacity: 0.25}}, {{opacity: 1, duration: 0.3, ease: "power2.out"}}, {t});')
        js.append(f'tl.fromTo("#ir{k} .tick", {{scale: 0}}, {{scale: 1, duration: 0.35, ease: "back.out(2.2)"}}, {t});')


# ---------- captions: one line each, keywords yellow, start = first word, end = next caption ----------
caps = C["captions"]
SPOKEN = [w for s in load_timeline(JOB).values() for w in s["words"]]
for n, cp in enumerate(caps):
    a = T(cp["at"])
    b = T(cp["until"]) if "until" in cp else (T(caps[n + 1]["at"]) - 0.06 if n + 1 < len(caps) else END_CARD)
    if TH.get("caption") == "karaoke":
        # each written word lights up with a spoken word inside [a, b); counts differ ("4" vs "bốn") -> spread by index
        words = cp["text"].split()
        said = [w["start"] for w in SPOKEN if a - 0.05 <= w["start"] < b] or [a]
        times = [said[round(k * (len(said) - 1) / max(1, len(words) - 1))] for k in range(len(words))]
        spans = " ".join(f'<span class="kw" id="kw{n}_{k}">{escape(w)}</span>' for k, w in enumerate(words))
        html.append(f'<div id="cap{n}" class="clip overlay" data-start="{r(a)}" data-duration="{r(b - a)}" data-track-index="9"><div class="cap soft" id="cp{n}">{spans}</div></div>')
        js.append(f'tl.fromTo("#cp{n}", {{opacity: 0, scale: 0.9}}, {{opacity: 1, scale: 1, duration: 0.12, ease: "back.out(2)"}}, {r(a)});')
        for k, t0 in enumerate(times):
            js.append(f'tl.set("#kw{n}_{k}", {{attr: {{class: "kw on"}}}}, {r(t0)});')
            if k + 1 < len(times):
                js.append(f'tl.set("#kw{n}_{k}", {{attr: {{class: "kw done"}}}}, {r(times[k + 1])});')
        continue
    t = escape(cp["text"])
    for k in sorted(C.get("keywords", []), key=len, reverse=True):
        t = re.sub(rf"(?<![>\w]){re.escape(escape(k))}(?![\w<])", f'<span class="y">{escape(k).replace(" ", "&nbsp;")}</span>', t)
    html.append(f'<div id="cap{n}" class="clip overlay" data-start="{r(a)}" data-duration="{r(b - a)}" data-track-index="9"><div class="cap soft" id="cp{n}">{t}</div></div>')
    js.append(f'tl.fromTo("#cp{n}", {{opacity: 0, y: 10}}, {{opacity: 1, y: 0, duration: 0.15, ease: "power2.out"}}, {r(a)});')

# ---------- end card ----------
EC = C["endcard"]
extra = "".join(f'<div class="end-wa" id="ewa{k}"><span>{txt(p)}</span></div>' for k, p in enumerate(EC.get("pills", [])))
html.append(f'<div id="endcard" class="clip overlay" data-start="{r(END_CARD)}" data-duration="{r(END - END_CARD)}" data-track-index="10">'
            '<div class="end-shade" id="eshade"></div><div class="end-inner"><div class="end-logo" id="elogo"><img src="assets/logo-white.png" alt="logo"/></div>'
            f'<div class="end-title" id="etitle">{txt(EC["title"])}</div><div class="end-web" id="eweb">{txt(EC["price"])}</div>{extra}'
            f'<div class="end-link" id="elink">{txt(EC["cta"])} <span class="arrow">&#8595;</span></div></div></div>')
E = END_CARD
js += [f'tl.fromTo("#eshade", {{opacity: 0}}, {{opacity: 1, duration: 0.4, ease: "none"}}, {r(E)});',
       f'tl.fromTo("#elogo", {{opacity: 0, scale: 0.9}}, {{opacity: 1, scale: 1, duration: 0.5, ease: "back.out(1.5)"}}, {r(E + 0.1)});']
fade_in("#etitle", E + 0.5)
pop_in("#eweb", E + 0.9, 0.85, 0.45)
for k in range(len(EC.get("pills", []))):
    fade_in(f"#ewa{k}", E + 1.4 + k * 0.4)
fade_in("#elink", E + 1.8 + 0.4 * max(0, len(EC.get("pills", [])) - 1), -10, 0.4)
js.append(f'tl.fromTo("#elink .arrow", {{y: 0}}, {{y: 12, duration: 0.5, ease: "sine.inOut", repeat: 4, yoyo: true}}, {r(E + 2.0)});')

page = (HF / "src/template.tpl").read_text(encoding="utf-8")
page = page.replace('lang="en"', 'lang="vi"').replace("%END%", str(r(END))).replace("%BODY%", "\n      ".join(html)).replace("%JS%", "\n      ".join(js))
(HF / "index.html").write_text(page, encoding="utf-8")
print(f"index.html: {len(LEGS)} days, {len(caps)} captions, {r(END)} s")
