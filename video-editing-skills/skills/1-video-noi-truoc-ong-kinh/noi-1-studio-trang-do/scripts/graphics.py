"""Render editable speech-synced graphics into a seekable HyperFrames timeline."""
import html
from title_spacing import title_positions


def build_timeline(plan, duration, edit_time, font, stage_image, css):
    DUR = duration
    MODES = plan.get("modes") or [(plan["cuts"][0][0], "full")]

    def width100(s):
        return font.getlength(s) * 1.06


    def headline(line, size, gradient_id):
        """Mỗi ký tự hiện riêng trên cùng một dải đỏ, giữ nguyên nét nghiêng và dấu tiếng Việt."""
        w = round(width100(line) * size / 100)
        glyphs = "".join(f'<tspan class="c">{html.escape(ch)}</tspan>' if ch != " " else " " for ch in line)
        return (f'<svg width="{w}" height="{size}" viewBox="0 0 {w} {size}" role="img" aria-label="{html.escape(line)}">'
                f'<defs><linearGradient id="{gradient_id}" gradientUnits="userSpaceOnUse" x2="{w}" y2="{size * .15:.1f}">'
                '<stop stop-color="#891913"/><stop offset=".38" stop-color="#ba291d"/>'
                '<stop offset=".72" stop-color="#d33325"/><stop offset="1" stop-color="#d1402d"/>'
                f'</linearGradient></defs><text x="0" y="{size * .835:.2f}" fill="url(#{gradient_id})" '
                f'xml:space="preserve">{glyphs}</text></svg>')


    def mode_at(t):
        m = MODES[0][1]
        for a, mm in MODES:
            if a <= t + 1e-6:
                m = mm
        return m


    def T(t):
        return round(min(edit_time(t), DUR), 3)


    def visible(event):
        return bool(event and T(event["end"]) > T(event["t"]))

    def events(name):
        return [event for event in plan.get(name, []) if visible(event)]

    esc = html.escape
    els, anim, sfx = [], [], []
    tid = [100]


    def track():
        tid[0] += 1
        return tid[0]


    def clip(cls, a, b, inner, style="", extra=""):
        a, b = max(0, a), min(DUR, b)
        return (f'<div class="clip {cls}" data-start="{a:.3f}" data-duration="{max(0.05, b - a):.3f}" '
                f'data-track-index="{track()}" style="{style}" {extra}>{inner}</div>')


    # ---------- chữ dẫn + chữ khoá
    layout = plan.get("layout", {})
    LEAD_Y, BIG_Y, MAXW = layout.get("lead_y", 232), layout.get("headline_y", 302), layout.get("max_width", 920)
    for k, c in enumerate(events("headlines")):
        a, b = max(0, T(c["t"]) - 0.04), T(c["end"])
        on_full = mode_at(c["t"] + 0.05) == "full"
        big = c["big"]
        x = int(c.get("x", layout.get("headline_x", 70)))
        lead_x = int(c.get("lead_x", layout.get("lead_x", 92)))
        indent = int(c.get("indent", layout.get("line_indent", 70)))
        maxw = int(c.get("width", MAXW))
        size = 150
        if big:
            cap = 215 if len("".join(big)) <= 4 else 160
            size = min(cap, *[(maxw - indent * i) / width100(s) * 100 for i, s in enumerate(big)])
            size = int(size)
            if size < 1:
                raise ValueError("Headline has no room: reduce line count or indent.")
        lead_y, line_tops = title_positions(font.path, c["lead"], big, size, c.get("lead_y", LEAD_Y), c.get("headline_y", BIG_Y))
        lines = "".join(f'<div class="bl" style="top:{line_tops[i]:.0f}px;left:{x + i * indent}px;font-size:{size}px">'
                        f'{headline(s, size, f"gradient{k}-{i}")}</div>' for i, s in enumerate(big))
        bw = max([width100(s) * size / 100 + indent * i for i, s in enumerate(big)] or [500])
        bh = (len(big) * size * 0.96) if big else 0
        glow = (f'<div class="glow" style="left:20px;top:{LEAD_Y - 70}px;width:{min(1060, bw + 160):.0f}px;'
                f'height:{bh + 200:.0f}px"></div>') if on_full else ""
        # ô pixel nhấp nháy như mẫu: (x, y, cỡ, độ đậm, lúc bật so với mốc)
        pxs = [(lead_x - 44, lead_y + 8, 20, 1, 0), (lead_x - 62, lead_y - 14, 14, .5, .06)] if c["lead"] else []
        if big:
            x0 = min(990, x + width100(big[0]) * size / 100 + 10)
            pxs += [(x0 + dx, BIG_Y - 10 + dy, s, op, d) for dx, dy, s, op, d in
                    ((0, 0, 26, 1, .02), (30, -30, 18, .7, .07), (34, 10, 14, .5, .12), (-6, -40, 12, .4, .17))]
        px = "".join(f'<i class="px" id="kw{k}p{j}" style="left:{x:.0f}px;top:{y:.0f}px;width:{s}px;height:{s}px"></i>'
                     for j, (x, y, s, op, d) in enumerate(pxs))
        lead = " ".join(f'<span class="w">{esc(w)}</span>' for w in c["lead"].split())
        inner = f'{glow}<div class="lead" style="left:{lead_x}px;top:{lead_y}px">{lead}</div>{lines}{px}'
        els.append(clip("kw", a, b, inner, extra=f'id="kw{k}"'))
        anim.append(f'tl.fromTo("#kw{k} .lead .w",{{opacity:0,filter:"blur(7px)"}},{{opacity:1,filter:"blur(0px)",duration:.2,ease:"power1.out",stagger:.065}},{a:.3f});')
        if glow:
            anim.append(f'tl.fromTo("#kw{k} .glow",{{opacity:0}},{{opacity:1,duration:.3}},{a:.3f});')
        bt = max(a, T(c.get("bt", c["t"])) - 0.06) if big else a
        for j, (x, y, s, op, d) in enumerate(pxs):
            t0 = (a if j < 2 and c["lead"] else bt) + d
            anim += [f'tl.fromTo("#kw{k}p{j}",{{opacity:0}},{{opacity:{op},duration:.01}},{t0:.3f});',
                     f'tl.to("#kw{k}p{j}",{{opacity:0,duration:.01}},{t0 + .1:.3f});',
                     f'tl.to("#kw{k}p{j}",{{opacity:{op},duration:.01}},{t0 + .17:.3f});',
                     f'tl.to("#kw{k}p{j}",{{opacity:0,duration:.01}},{t0 + .42:.3f});']
        if big:
            n = len("".join(big).replace(" ", ""))
            amt = min(.3, .018 * n)  # mẫu: ~10 ký tự hiện hết trong ~0,27 giây
            anim.append(f'tl.fromTo("#kw{k} .c",{{opacity:0,x:-12,filter:"blur(14px)"}},'
                        f'{{opacity:1,x:0,filter:"blur(0px)",duration:.16,ease:"power2.out",stagger:{{amount:{amt:.3f}}}}},{bt:.3f});')
            anim.append(f'tl.fromTo("#kw{k} .bl",{{x:0}},{{x:-14,duration:{max(.1, b - bt - .4):.2f},ease:"none"}},{bt + .4:.3f});')
            sfx.append(("ting", bt + min(.2, amt * .8), 0.6))
        if b < DUR - .001:
            anim.append(f'tl.to("#kw{k} > :not(.px)",{{opacity:0,filter:"blur(10px)",duration:.16}},{b - .16:.3f});')

    # ---------- thẻ ảnh
    for k, c in enumerate(events("cards")):
        a, b = max(0, T(c["t"]) - 0.04), T(c["end"])
        img = stage_image(c["img"], f"card-{k}")
        h = c["h"]
        inner = (f'<div class="ph" style="height:{h:.0f}px"><img src="assets/{img}"></div>'
                 f'<div class="tag">{esc(c["label"])}</div>')
        card_class = "card photo-side" if mode_at(c["t"]) == "studio" else "card"
        els.append(clip(card_class, a, b, inner, f'left:{c["x"]}px;top:{c["y"]}px;width:{c["w"]}px', f'id="cd{k}"'))
        anim.append(f'tl.fromTo("#cd{k}",{{opacity:0,scale:.55,y:80,rotation:{c["rot"] - 14}}},{{opacity:1,scale:1,y:0,rotation:{c["rot"]},duration:.5,ease:"back.out(1.5)"}},{a:.3f});')
        anim.append(f'tl.fromTo("#cd{k} img",{{scale:1}},{{scale:1.1,duration:{b - a:.2f},ease:"none"}},{a:.3f});')
        anim.append(f'tl.fromTo("#cd{k} .tag",{{scale:0}},{{scale:1,duration:.3,ease:"back.out(2.5)"}},{a + .25:.3f});')
        anim.append(f'tl.to("#cd{k}",{{opacity:0,scale:.85,duration:.18}},{b - .18:.3f});')
        sfx.append(("pop", a, 0.7))

    # ---------- nhãn đỏ
    for k, item in enumerate(events("labels")):
        a, end = max(0, T(item["t"]) - 0.04), T(item["end"])
        x, y, rot = item["x"], item["y"], item.get("rot", 0)
        variant = item.get("style", "default")
        if variant not in ("default", "expert", "side-note", "closing"):
            raise ValueError(f"Unknown label style: {variant}")
        els.append(clip("pill " + variant, a, end, esc(item["text"]), f'left:{x}px;top:{y}px', f'id="pl{k}"'))
        if variant == "closing":
            anim.append(f'tl.fromTo("#pl{k}",{{opacity:0,y:12}},{{opacity:1,y:0,duration:.25,ease:"power2.out"}},{a:.3f});')
            continue
        anim.append(f'tl.fromTo("#pl{k}",{{scale:0,rotation:{rot - 14}}},{{scale:1,rotation:{rot},duration:.32,ease:"back.out(2.2)"}},{a:.3f});')
        anim.append(f'tl.to("#pl{k}",{{opacity:0,scale:.8,duration:.15}},{end - .15:.3f});')
        sfx.append(("tick", a + .04, 0.6))

    # ---------- thẻ danh sách
    CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    for k, c in enumerate(events("checklists")):
        a, b = max(0, T(c["t"]) - 0.04), T(c["end"])
        rows = "".join(f'<div class="row"><b class="ic">{CHECK_SVG}</b><span>{esc(s)}</span></div>' for _, s in c["items"])
        inner = f'<div class="tag">{esc(c["title"])}</div>{rows}'
        els.append(clip("ck", a, b, inner, f'left:{c["x"]}px;top:{c["y"]}px;width:{c["w"]}px', f'id="ck{k}"'))
        anim.append(f'tl.fromTo("#ck{k}",{{opacity:0,scale:.6,y:70,rotation:{c["rot"] - 12}}},{{opacity:1,scale:1,y:0,rotation:{c["rot"]},duration:.45,ease:"back.out(1.5)"}},{a:.3f});')
        sfx.append(("pop", a, 0.7))
        for n, (t, _) in enumerate(c["items"]):
            tt = max(T(t) - 0.04, a + .3)
            anim.append(f'tl.fromTo("#ck{k} .row:nth-of-type({n + 2})",{{opacity:0,x:-40}},{{opacity:1,x:0,duration:.25,ease:"power3.out"}},{tt:.3f});')
            anim.append(f'tl.fromTo("#ck{k} .row:nth-of-type({n + 2}) .ic",{{scale:0}},{{scale:1,duration:.3,ease:"back.out(3)"}},{tt + .08:.3f});')
            sfx.append(("tick", tt + .08, 0.55))
        anim.append(f'tl.to("#ck{k}",{{opacity:0,scale:.85,duration:.18}},{b - .18:.3f});')

    # ---------- ô biểu tượng
    ICONS = {
        "doc": '<svg viewBox="0 0 64 64"><path d="M16 6h22l12 12v40H16z" fill="none" stroke="#e3342c" stroke-width="5" stroke-linejoin="round"/><path d="M37 6v13h13M24 32h18M24 41h18M24 50h12" stroke="#e3342c" stroke-width="5" stroke-linecap="round" fill="none"/></svg>',
        "box": '<svg viewBox="0 0 64 64"><path d="M32 6l24 12v28L32 58 8 46V18z" fill="none" stroke="#e3342c" stroke-width="5" stroke-linejoin="round"/><path d="M8 18l24 12 24-12M32 30v28" fill="none" stroke="#e3342c" stroke-width="5" stroke-linejoin="round"/></svg>',
        "flow": '<svg viewBox="0 0 64 64"><rect x="6" y="8" width="20" height="16" rx="4" fill="none" stroke="#e3342c" stroke-width="5"/><rect x="38" y="24" width="20" height="16" rx="4" fill="none" stroke="#e3342c" stroke-width="5"/><rect x="6" y="40" width="20" height="16" rx="4" fill="none" stroke="#e3342c" stroke-width="5"/><path d="M26 16h6v32h-6M32 32h6" fill="none" stroke="#e3342c" stroke-width="5" stroke-linejoin="round"/></svg>',
    }
    TILES = plan.get("tiles", {})
    b = T(TILES.get("end", 0))
    for k, (t, ic, label, x) in enumerate(TILES.get("items", [])):
        a = max(0, T(t) - 0.04)
        inner = f'<div class="tbox">{ICONS[ic]}</div><div class="tag">{esc(label)}</div>'
        els.append(clip("tile", a, b, inner, f'left:{x}px;top:{TILES["y"]}px', f'id="tl{k}"'))
        rot = (-5, 3, -3)[k % 3]
        anim.append(f'tl.fromTo("#tl{k}",{{opacity:0,scale:.4,y:60,rotation:{rot - 15}}},{{opacity:1,scale:1,y:0,rotation:{rot},duration:.42,ease:"back.out(2)"}},{a:.3f});')
        anim.append(f'tl.to("#tl{k}",{{opacity:0,scale:.8,duration:.16}},{b - .16:.3f});')
        sfx.append(("pop", a, 0.6))

    # ---------- thẻ ngày
    if visible(DATE := plan.get("date")):
        a, b = T(DATE["t"]) - 0.04, T(DATE["end"])
        PIN = '<svg viewBox="0 0 24 24"><path d="M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z" fill="#e3342c"/><circle cx="12" cy="9.5" r="2.6" fill="#fff"/></svg>'
        inner = (f'<div class="dl"><div class="dd">{esc(str(DATE["day"]))}</div><div class="dm">{esc(DATE["month"])}</div></div>'
                 f'<div class="dr"><div class="ad">{PIN}<span>{esc(DATE["address"])}</span></div><div class="ct">{esc(DATE["city"])}</div></div>')
        els.append(clip("date", a, b, inner, f'left:{DATE["x"]}px;top:{DATE["y"]}px', 'id="date"'))
        anim.append(f'tl.fromTo("#date",{{opacity:0,scale:.6,y:70,rotation:{DATE["rot"] - 12}}},{{opacity:1,scale:1,y:0,rotation:{DATE["rot"]},duration:.45,ease:"back.out(1.5)"}},{a:.3f});')
        anim.append(f'tl.fromTo("#date .dr > *",{{opacity:0,x:40}},{{opacity:1,x:0,duration:.3,stagger:.12}},{T(DATE.get("details_at", DATE["t"])):.3f});')
        anim.append(f'tl.to("#date",{{opacity:0,scale:.85,duration:.18}},{b - .18:.3f});')
        sfx += [("pop", a, 0.7), ("tick", T(DATE.get("details_at", DATE["t"])), 0.5)]

    # ---------- ô bình luận
    if visible(COMMENT := plan.get("comment")):
        a, b, ty = T(COMMENT["t"]) - 0.04, T(COMMENT["end"]), T(COMMENT["type_at"]) - 0.04
        SEND = '<svg viewBox="0 0 24 24"><path d="M3 11.5L21 3l-6.5 18-3-7.5z" fill="#fff"/></svg>'
        typed = "".join(f"<i>{esc(letter)}</i>" for letter in COMMENT["word"])
        inner = (f'<div class="av"></div><div class="tx"><span class="ph2">{esc(COMMENT.get("placeholder","…"))}</span><span class="ty">{typed}</span><b class="caret"></b></div>'
                 f'<div class="send">{SEND}</div>')
        if COMMENT.get("arrow"):
            inner += '<svg class="reply-arrow" viewBox="0 0 170 136" fill="none" stroke="#c72d27" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="shaft" pathLength="1" d="M9 8 C82 14 142 48 146 119"/><path class="tip" d="m127 102 20 20 15-23"/></svg>'
            anim += [f'tl.to("#cmt .shaft",{{strokeDashoffset:0,duration:.40,ease:"power2.out"}},{ty:.3f});',
                     f'tl.to("#cmt .tip",{{opacity:1,duration:.11}},{ty + .32:.3f});']
        els.append(clip("cmt", a, b, inner, f'left:{COMMENT.get("x",80)}px;top:{COMMENT["y"]}px', 'id="cmt"'))
        anim += [f'tl.fromTo("#cmt",{{opacity:0,y:60,scale:.8}},{{opacity:1,y:0,scale:1,duration:.4,ease:"back.out(1.6)"}},{a:.3f});',
                 f'tl.set("#cmt .ph2",{{opacity:0}},{ty:.3f});',
                 f'tl.fromTo("#cmt .ty i",{{opacity:0}},{{opacity:1,duration:.01,stagger:.13}},{ty:.3f});',
                 f'tl.fromTo("#cmt .caret",{{opacity:1}},{{opacity:0,duration:.25,repeat:{int((b - a) / .5)},yoyo:true,ease:"steps(1)"}},{a:.3f});',
                 f'tl.fromTo("#cmt .send",{{scale:1}},{{scale:1.25,duration:.15,yoyo:true,repeat:1}},{min(b-.1,ty + len(COMMENT["word"]) * .13 + .29):.3f});',
                 f'tl.to("#cmt",{{opacity:0,duration:.18}},{b - .18:.3f});']
        sfx.append(("pop", a, 0.6))
        sfx.extend(("click", ty + j * .13, .6) for j in range(len(COMMENT["word"])))
        sfx.append(("tick", min(b - .1, ty + len(COMMENT["word"]) * .13 + .29), .6))

    # ---------- không cần lập trình
    if visible(NOCODE := plan.get("badge")):
        a, b = T(NOCODE["t"]) - 0.04, T(NOCODE["end"])
        els.append(clip("nocode", a, b, f'<span>{esc(NOCODE.get("symbol","</>"))}</span><b class="xb">{esc(NOCODE.get("mark","✕"))}</b>' , f'left:{NOCODE["x"]}px;top:{NOCODE["y"]}px', 'id="nc"'))
        anim.append(f'tl.fromTo("#nc",{{scale:0,rotation:-20}},{{scale:1,rotation:6,duration:.3,ease:"back.out(2.4)"}},{a:.3f});')
        sfx.append(("pop", a, 0.6))

    # ---------- logo kết
    if visible(LOGO := plan.get("logo")):
        a, b = T(LOGO["t"]) - 0.04, T(LOGO["end"])
        logo_img = stage_image(LOGO["img"], "brand")
        els.append(clip("logo", a, b, f'<img src="assets/{logo_img}"><div class="tag">{esc(LOGO["label"])}</div>' , f'left:{LOGO.get("x",56)}px;top:{LOGO["y"]}px', 'id="logo"'))
        anim.append(f'tl.fromTo("#logo",{{opacity:0,scale:.5,rotation:-10}},{{opacity:1,scale:1,rotation:-3,duration:.5,ease:"back.out(1.6)"}},{a:.3f});')
        sfx.append(("pop", a, 0.7))

    # ---------- chấm bán sắc (cảnh đồ hoạ)
    for k, (t0, t1) in enumerate(plan.get("dots", [])):
        a, b = T(t0), T(t1)
        els.insert(0, clip("dots", a, b, "", extra=f'id="dt{k}"'))
        anim.append(f'tl.fromTo("#dt{k}",{{opacity:0}},{{opacity:1,duration:.4}},{a:.3f});')
        anim.append(f'tl.fromTo("#dt{k}",{{scale:.85}},{{scale:1.05,duration:{b - a:.2f},ease:"none"}},{a:.3f});')

    # ---------- phóng cảnh gốc
    for t, _ in MODES:
        anim.append(f'tl.set("#cam",{{scale:1}},{T(t):.3f});')
    for t, s in plan.get("zooms", []):
        if any(abs(t - a) < 1e-6 for a, _ in MODES):
            anim.append(f'tl.set("#cam",{{scale:{s}}},{T(t):.3f});')
        else:
            anim.append(f'tl.to("#cam",{{scale:{s},duration:.28,ease:"power2.out"}},{T(t) - .1:.3f});')
    for t, _ in MODES[1:]:
        sfx.append(("whoosh", T(t) - 0.12, 0.35))

    doc = f"""<!doctype html>
    <html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1920">
    <script src="assets/gsap.min.js"></script><style>{css}</style></head><body>
    <div id="root" data-composition-id="studio-reel" data-start="0" data-duration="{DUR:.3f}" data-width="1080" data-height="1920">
    <div id="cam"><video id="base" class="clip" data-start="0" data-duration="{DUR:.3f}" data-track-index="1" data-media-start="0" muted playsinline preload="auto" src="assets/base.mp4"></video></div>
    {chr(10).join(els)}
    <audio id="mix" data-start="0" data-duration="{DUR:.3f}" data-track-index="2" data-media-start="0" data-volume="1" data-has-audio="true" src="assets/mix.wav" preload="auto"></audio>
    </div>
    <script>
    window.__timelines=window.__timelines||{{}};
    const tl=gsap.timeline({{paused:true}});
    {chr(10).join(anim)}
    tl.set({{}},{{}},{DUR:.3f});
    window.__timelines["studio-reel"]=tl;
    </script></body></html>
    """
    return doc, sfx
