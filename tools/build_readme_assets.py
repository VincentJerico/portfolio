import os
import random

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(REPO, "docs", "assets")
SITE = os.path.join(REPO, "public", "images")
LIGHT, DARK = "1f2328", "e6edf3"


def glow_defs(gid, ink, op):
    return (
        '<radialGradient id="%s" cx="50%%" cy="50%%" r="50%%">'
        '<stop offset="0%%" stop-color="#%s" stop-opacity="%.2f"/>'
        '<stop offset="100%%" stop-color="#%s" stop-opacity="0"/></radialGradient>'
    ) % (gid, ink, op, ink)


def glow_body(gid, cx, cy, rx, ry):
    return '<ellipse cx="%d" cy="%d" rx="%d" ry="%d" fill="url(#%s)"/>' % (cx, cy, rx, ry, gid)


def h_ruler(ink, y, x0, x1, step, h, op):
    ticks = "".join("M%d %d v%d" % (x, y, h) for x in range(x0, x1 + 1, step))
    return '<path d="%s" stroke="#%s" stroke-width="1" opacity="%.2f"/>' % (ticks, ink, op)


def v_ruler(ink, x, y0, y1, step, w, op):
    ticks = "".join("M%d %d h%d" % (x, y, w) for y in range(y0, y1 + 1, step))
    return '<path d="%s" stroke="#%s" stroke-width="1" opacity="%.2f"/>' % (ticks, ink, op)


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


def drawn(ink, d, width=2):
    return (
        '<path d="%s" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" fill="none" '
        'stroke="#%s" stroke-width="%d" stroke-linejoin="round">'
        '<animate attributeName="stroke-dashoffset" from="1" to="0" dur="2.4s" fill="freeze"/></path>'
    ) % (d, ink, width)


def faint(ink, d, op=0.16):
    return '<path d="%s" fill="none" stroke="#%s" stroke-width="1.2" opacity="%.2f"/>' % (d, ink, op)


def runner(ink, d, dur):
    return (
        '<circle r="2.6" fill="#%s" opacity="0">'
        '<animate attributeName="opacity" values="0;0.85;0.85;0" keyTimes="0;0.06;0.94;1" dur="%ss" repeatCount="indefinite"/>'
        '<animateMotion dur="%ss" repeatCount="indefinite" path="%s"/></circle>'
    ) % (ink, dur, dur, d)


def pulses(ink, spots, dur=3.4):
    out = []
    for i, (x, y) in enumerate(spots):
        out.append(
            '<circle cx="%d" cy="%d" r="2" fill="none" stroke="#%s" stroke-width="1.2" opacity="0">'
            '<animate attributeName="opacity" values="0;0.6;0" dur="%.1fs" begin="-%.1fs" repeatCount="indefinite"/>'
            '<animate attributeName="r" values="2;7;2" dur="%.1fs" begin="-%.1fs" repeatCount="indefinite"/>'
            "</circle>" % (x, y, ink, dur, i * 0.9, dur, i * 0.9)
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


def hero_svg(ink):
    main, peaks = h_trace(190, [(150, 74, 30), (400, 58, 24), (640, 80, 34)], 900)
    second, _ = h_trace(252, [(260, 34, 14), (560, 28, 12), (780, 36, 16)], 900)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="380" viewBox="0 0 900 380">'
        '<defs>%s</defs>%s%s%s%s%s%s%s%s</svg>'
    ) % (glow_defs("g", ink, 0.07), glow_body("g", 450, 190, 360, 150),
         h_ruler(ink, 26, 20, 880, 20, 6, 0.3), h_ruler(ink, 348, 20, 880, 20, 6, 0.3),
         faint(ink, second), drawn(ink, main), runner(ink, main, 13),
         pulses(ink, peaks), drift(ink, [(150, 60), (330, 60), (510, 60), (690, 60), (810, 60)], (40, 90), 180))


def band_svg(ink):
    main, peaks = h_trace(70, [(140, 32, 12), (430, 26, 10), (700, 34, 14)], 900)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="140" viewBox="0 0 900 140">'
        '%s%s%s%s%s%s</svg>'
    ) % (h_ruler(ink, 16, 18, 882, 18, 5, 0.3), h_ruler(ink, 119, 18, 882, 18, 5, 0.3),
         drawn(ink, main), runner(ink, main, 9), pulses(ink, peaks),
         drift(ink, [(260, 40), (560, 40), (820, 40)], (24, 48), 52))


def site_band_svg(ink):
    main, peaks = h_trace(130, [(180, 56, 22), (420, 44, 18), (700, 58, 24), (980, 40, 16)], 1200)
    second, _ = h_trace(176, [(300, 26, 10), (600, 22, 9), (860, 28, 12)], 1200)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="260" viewBox="0 0 1200 260">'
        '<defs>%s</defs>%s%s%s%s%s%s%s%s</svg>'
    ) % (glow_defs("g", ink, 0.06), glow_body("g", 600, 130, 480, 110),
         h_ruler(ink, 24, 24, 1176, 24, 6, 0.3), h_ruler(ink, 230, 24, 1176, 24, 6, 0.3),
         faint(ink, second), drawn(ink, main), runner(ink, main, 11),
         pulses(ink, peaks), drift(ink, [(300, 48), (520, 48), (760, 48), (1000, 48)], (40, 90), 106))


def trace_svg(ink):
    main, centers = v_trace(430, [(220, 110, 44), (520, 84, 34), (860, 120, 48), (1180, 76, 30)], 1420)
    second, _ = v_trace(640, [(360, 60, 24), (760, 48, 20), (1080, 64, 26)], 1420)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1420" viewBox="0 0 900 1420">'
        '<defs>%s</defs>%s%s%s%s%s%s%s</svg>'
    ) % (glow_defs("g", ink, 0.06), glow_body("g", 450, 710, 330, 620),
         v_ruler(ink, 70, 40, 1380, 28, 8, 0.3),
         faint(ink, second), drawn(ink, main), runner(ink, main, 16),
         pulses(ink, centers), drift(ink, [(180, 260), (180, 540), (180, 820), (180, 1100)], (40, 90), 420, axis="x", back=60))


def badge(label, ink):
    w = 20 + round(len(label) * 7.2)
    return w, ('<g><rect x="1" y="1" width="%d" height="26" rx="6" fill="none" stroke="#%s" stroke-width="1.5"/>'
               '<text x="10" y="18.5" font-family="Menlo, Consolas, monospace" font-size="12" fill="#%s">%s</text></g>'
               % (w - 2, ink, ink, label))


def badges_svg(ink):
    labels = ["Next.js 16", "React 19", "Tailwind CSS v4", "Playwright", "Vitest", "axe + Lighthouse CI"]
    parts, x, total = [], 0, 0
    for label in labels:
        w, g = badge(label, ink)
        parts.append('<g transform="translate(%d,0)">%s</g>' % (x, g))
        x += w + 12
        total = x - 12
    return '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="28" viewBox="0 0 %d 28">%s</svg>' % (total, total, "".join(parts))


for ink, tag in ((LIGHT, "light"), (DARK, "dark")):
    for i, (name, fn) in enumerate((("readme-hero", hero_svg), ("readme-band", band_svg),
                                    ("readme-badges", badges_svg))):
        random.seed(31 + i)
        with open(os.path.join(OUT, "%s-%s.svg" % (name, tag)), "w") as f:
            f.write(fn(ink))
print("done", sorted(n for n in os.listdir(OUT) if n.startswith("readme-")))

# Site art: the same trace vocabulary served from public/images for the live pages.
os.makedirs(SITE, exist_ok=True)
for ink, tag in ((LIGHT, "light"), (DARK, "dark")):
    random.seed(101)
    with open(os.path.join(SITE, "site-band-%s.svg" % tag), "w") as f:
        f.write(site_band_svg(ink))
    random.seed(102)
    with open(os.path.join(SITE, "site-trace-%s.svg" % tag), "w") as f:
        f.write(trace_svg(ink))
print("done site", sorted(n for n in os.listdir(SITE) if n.startswith("site-")))