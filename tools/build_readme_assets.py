import os
import random

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(REPO, "docs", "assets")
SITE = os.path.join(REPO, "public", "images")
# README art sits on GitHub's own light/dark canvases; site art on the portfolio's paper/slate
# (src/styles/tokens.css). Both carry the site's accent: vermilion on light, coral on dark.
GH_LIGHT, GH_DARK = "1f2328", "e6edf3"
SITE_LIGHT, SITE_DARK = "20263a", "ece4d6"
ACCENT_LIGHT, ACCENT_DARK = "a5341e", "ff7a59"


def glow_defs(gid, ink, op):
    return (
        '<radialGradient id="%s" cx="50%%" cy="50%%" r="50%%">'
        '<stop offset="0%%" stop-color="#%s" stop-opacity="%.2f"/>'
        '<stop offset="100%%" stop-color="#%s" stop-opacity="0"/></radialGradient>'
    ) % (gid, ink, op, ink)


def glow_body(gid, cx, cy, rx, ry):
    return '<ellipse cx="%d" cy="%d" rx="%d" ry="%d" fill="url(#%s)"/>' % (cx, cy, rx, ry, gid)


def field(ink, x0, x1, y0, y1, sx, sy, op=0.05):
    # Graph paper under the trace: the line reads as a measurement on a sheet, not a stray hair.
    d = "".join("M%d %d H%d" % (x0, y, x1) for y in range(y0, y1 + 1, sy))
    d += "".join("M%d %d V%d" % (x, y0, y1) for x in range(x0, x1 + 1, sx))
    return '<path d="%s" stroke="#%s" stroke-width="1" opacity="%.2f" fill="none"/>' % (d, ink, op)


def ruler_h(ink, y, x0, x1, step, h, op, major=5):
    ticks = ""
    for i, x in enumerate(range(x0, x1 + 1, step)):
        ticks += "M%d %d v%d" % (x, y, h * 2 if i % major == 0 else h)
    return '<path d="M%d %d H%d %s" stroke="#%s" stroke-width="1" opacity="%.2f" fill="none"/>' % (
        x0, y, x1, ticks, ink, op)


def ruler_v(ink, x, y0, y1, step, w, op, major=5):
    ticks = ""
    for i, y in enumerate(range(y0, y1 + 1, step)):
        ticks += "M%d %d h%d" % (x, y, w * 2 if i % major == 0 else w)
    return '<path d="M%d %d V%d %s" stroke="#%s" stroke-width="1" opacity="%.2f" fill="none"/>' % (
        x, y0, y1, ticks, ink, op)


def marks(ink, w, h, m=14, ln=10, op=0.35):
    # Registration marks, like the poster sheets the site is set on (C51).
    d = (
        "M%d %d h%d M%d %d v%d M%d %d h-%d M%d %d v%d "
        "M%d %d h%d M%d %d v-%d M%d %d h-%d M%d %d v-%d"
    ) % (m, m, ln, m, m, ln, w - m, m, ln, w - m, m, ln,
         m, h - m, ln, m, h - m, ln, w - m, h - m, ln, w - m, h - m, ln)
    return '<path d="%s" stroke="#%s" stroke-width="1" opacity="%.2f" fill="none"/>' % (d, ink, op)


def h_trace(y, events, x_end):
    # Flat run, then a trigger: up, overshoot below the baseline, settle back onto it.
    d, peaks, x = "M0 %d" % y, [], 0
    for ex, a, b in events:
        d += " H%d l16 %d l14 %d l12 %d" % (ex, -a, a + b, -b)
        peaks.append((ex + 16, y - a))
        x = ex + 42
    return d + " H%d" % x_end, peaks


def v_trace(x, events, y_end):
    d, centers, y = "M%d 0" % x, [], 0
    for ey, a, b in events:
        d += " V%d l%d 16 l%d 14 l%d 12" % (ey, -a, a + b, -b)
        centers.append((x - a, ey + 16))
        y = ey + 42
    return d + " V%d" % y_end, centers


def wash_h(ink, d, y, x_end, op=0.05):
    return '<path d="%s L%d %d L0 %d Z" fill="#%s" opacity="%.2f"/>' % (d, x_end, y, y, ink, op)


def wash_v(ink, d, x, y_end, op=0.05):
    return '<path d="%s L%d %d L%d 0 Z" fill="#%s" opacity="%.2f"/>' % (d, x, y_end, x, ink, op)


def drawn(ink, d, width=2.6):
    return (
        '<path d="%s" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" fill="none" '
        'stroke="#%s" stroke-width="%.1f" stroke-linejoin="round" vector-effect="non-scaling-stroke">'
        '<animate attributeName="stroke-dashoffset" from="1" to="0" dur="2.4s" fill="freeze"/></path>'
    ) % (d, ink, width)


def faint(ink, d, op=0.22):
    return (
        '<path d="%s" fill="none" stroke="#%s" stroke-width="1.2" opacity="%.2f" '
        'vector-effect="non-scaling-stroke"/>' % (d, ink, op)
    )


def runner(accent, d, dur):
    return (
        '<circle r="3" fill="#%s" opacity="0">'
        '<animate attributeName="opacity" values="0;0.9;0.9;0" keyTimes="0;0.06;0.94;1" dur="%ss" repeatCount="indefinite"/>'
        '<animateMotion dur="%ss" repeatCount="indefinite" path="%s"/></circle>'
    ) % (accent, dur, dur, d)


def nodes(accent, spots):
    return "".join(
        '<circle cx="%d" cy="%d" r="2.2" fill="#%s" opacity="0.9"/>' % (x, y, accent)
        for x, y in spots
    )


def pulses(accent, spots, dur=3.4):
    out = []
    for i, (x, y) in enumerate(spots):
        out.append(
            '<circle cx="%d" cy="%d" r="2" fill="none" stroke="#%s" stroke-width="1.4" opacity="0">'
            '<animate attributeName="opacity" values="0;0.65;0" dur="%.1fs" begin="-%.1fs" repeatCount="indefinite"/>'
            '<animate attributeName="r" values="2;8;2" dur="%.1fs" begin="-%.1fs" repeatCount="indefinite"/>'
            "</circle>" % (x, y, accent, dur, i * 0.9, dur, i * 0.9)
        )
    return "".join(out)


def drift(ink, spots, ln_range, span, axis="y", back=40):
    out = []
    for i, (x, y) in enumerate(spots):
        ln = random.randint(*ln_range)
        if axis == "y":
            d = "M%d %d L%d %d" % (x, y, x + random.randint(-4, 4), y + ln)
            vals = "0 -%d;0 %d" % (back, span)
        else:
            d = "M%d %d L%d %d" % (x, y, x + ln, y + random.randint(-4, 4))
            vals = "-%d 0;%d 0" % (back, span)
        out.append(
            '<path d="%s" stroke="#%s" stroke-width="1" opacity="0">'
            '<animate attributeName="opacity" values="0;0.3;0" dur="%.1fs" begin="-%.1fs" repeatCount="indefinite"/>'
            '<animateTransform attributeName="transform" type="translate" values="%s" dur="%.1fs" begin="-%.1fs" repeatCount="indefinite"/>'
            "</path>" % (d, ink, 1.7 + i * 0.15, i * 0.41, vals, 1.7 + i * 0.15, i * 0.41)
        )
    return "".join(out)


def hero_svg(ink, accent):
    main, peaks = h_trace(190, [(120, 78, 30), (300, 52, 20), (470, 88, 36), (660, 60, 24), (800, 44, 18)], 900)
    second, _ = h_trace(252, [(210, 30, 12), (430, 26, 10), (620, 34, 14), (790, 24, 10)], 900)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="380" viewBox="0 0 900 380">'
        '<defs>%s</defs>%s%s%s%s%s%s%s%s%s%s%s%s</svg>'
    ) % (glow_defs("g", ink, 0.07), glow_body("g", 450, 190, 360, 150),
         field(ink, 20, 880, 70, 310, 60, 40),
         ruler_h(ink, 88, 20, 880, 12, 5, 0.32), ruler_h(ink, 292, 20, 880, 12, 5, 0.32),
         marks(ink, 900, 380),
         wash_h(ink, main, 190, 900), faint(ink, second), drawn(ink, main),
         nodes(accent, peaks), runner(accent, main, 13), pulses(accent, peaks),
         drift(ink, [(150, 110), (330, 110), (510, 110), (690, 110), (810, 110)], (40, 90), 150))


def band_svg(ink, accent):
    main, peaks = h_trace(70, [(110, 34, 13), (280, 26, 10), (450, 38, 15), (640, 28, 11), (790, 32, 12)], 900)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="140" viewBox="0 0 900 140">'
        '%s%s%s%s%s%s%s%s%s</svg>'
    ) % (field(ink, 18, 882, 34, 106, 60, 24),
         ruler_h(ink, 22, 18, 882, 12, 4, 0.32), ruler_h(ink, 118, 18, 882, 12, 4, 0.32),
         wash_h(ink, main, 70, 900), drawn(ink, main, 2.4),
         nodes(accent, peaks), runner(accent, main, 9), pulses(accent, peaks),
         drift(ink, [(260, 40), (560, 40), (820, 40)], (24, 48), 52))


def site_band_svg(ink, accent):
    main, peaks = h_trace(
        130, [(140, 58, 22), (330, 44, 17), (520, 64, 26), (730, 48, 19), (920, 60, 24), (1080, 40, 16)], 1200)
    second, _ = h_trace(178, [(240, 26, 10), (480, 22, 9), (700, 28, 11), (940, 24, 10)], 1200)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="260" viewBox="0 0 1200 260">'
        '<defs>%s</defs>%s%s%s%s%s%s%s%s%s%s%s%s</svg>'
    ) % (glow_defs("g", ink, 0.06), glow_body("g", 600, 130, 480, 110),
         field(ink, 24, 1176, 60, 200, 60, 35),
         ruler_h(ink, 48, 24, 1176, 12, 5, 0.32), ruler_h(ink, 212, 24, 1176, 12, 5, 0.32),
         marks(ink, 1200, 260),
         wash_h(ink, main, 130, 1200), faint(ink, second), drawn(ink, main),
         nodes(accent, peaks), runner(accent, main, 11), pulses(accent, peaks),
         drift(ink, [(300, 76), (520, 76), (760, 76), (1000, 76)], (40, 90), 106))


def trace_svg(ink, accent):
    main, centers = v_trace(
        430, [(180, 110, 44), (420, 84, 34), (660, 120, 48), (900, 76, 30), (1140, 96, 38)], 1420)
    second, _ = v_trace(610, [(300, 60, 24), (560, 48, 20), (820, 64, 26), (1080, 52, 22)], 1420)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1420" viewBox="0 0 900 1420">'
        '<defs>%s</defs>%s%s%s%s%s%s%s%s%s%s%s%s</svg>'
    ) % (glow_defs("g", ink, 0.06), glow_body("g", 450, 710, 330, 620),
         field(ink, 280, 680, 40, 1380, 50, 56),
         ruler_v(ink, 260, 40, 1380, 14, 4, 0.32), ruler_v(ink, 700, 40, 1380, 14, 4, 0.32),
         marks(ink, 900, 1420),
         wash_v(ink, main, 430, 1420), faint(ink, second), drawn(ink, main, 3.2),
         nodes(accent, centers), runner(accent, main, 16), pulses(accent, centers),
         drift(ink, [(340, 260), (340, 540), (340, 820), (340, 1100)], (40, 90), 420, axis="x", back=60))


def badge(label, ink):
    w = 20 + round(len(label) * 7.2)
    return w, ('<g><rect x="1" y="1" width="%d" height="26" rx="6" fill="none" stroke="#%s" stroke-width="1.5"/>'
               '<text x="10" y="18.5" font-family="Menlo, Consolas, monospace" font-size="12" fill="#%s">%s</text></g>'
               % (w - 2, ink, ink, label))


def badges_svg(ink, accent):
    labels = ["Next.js 16", "React 19", "Tailwind CSS v4", "Playwright", "Vitest", "axe + Lighthouse CI"]
    parts, x, total = [], 0, 0
    for label in labels:
        w, g = badge(label, ink)
        parts.append('<g transform="translate(%d,0)">%s</g>' % (x, g))
        x += w + 12
        total = x - 12
    return '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="28" viewBox="0 0 %d 28">%s</svg>' % (total, total, "".join(parts))


for ink, accent, tag in ((GH_LIGHT, ACCENT_LIGHT, "light"), (GH_DARK, ACCENT_DARK, "dark")):
    for i, (name, fn) in enumerate((("readme-hero", hero_svg), ("readme-band", band_svg),
                                    ("readme-badges", badges_svg))):
        random.seed(31 + i)
        with open(os.path.join(OUT, "%s-%s.svg" % (name, tag)), "w") as f:
            f.write(fn(ink, accent))
print("done", sorted(n for n in os.listdir(OUT) if n.startswith("readme-")))

# Site art: the same trace vocabulary served from public/images for the live pages.
os.makedirs(SITE, exist_ok=True)
for ink, accent, tag in ((SITE_LIGHT, ACCENT_LIGHT, "light"), (SITE_DARK, ACCENT_DARK, "dark")):
    random.seed(101)
    with open(os.path.join(SITE, "site-band-%s.svg" % tag), "w") as f:
        f.write(site_band_svg(ink, accent))
    random.seed(102)
    with open(os.path.join(SITE, "site-trace-%s.svg" % tag), "w") as f:
        f.write(trace_svg(ink, accent))
print("done site", sorted(n for n in os.listdir(SITE) if n.startswith("site-")))