import base64, math, os, random, shutil

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(REPO, "docs", "assets")
LIGHT, DARK = "1f2328", "e6edf3"

from feather_lib import feather

FILTERS = (
    '<filter id="bF" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.2"/></filter>'
    '<filter id="bN" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="0.9"/></filter>'
)


def placed(x, y, rot, s, inner):
    return '<g transform="translate(%d,%d) rotate(%d) scale(%.2f)">%s</g>' % (x, y, rot, s, inner)


def glow_defs(gid, ink, op):
    return (
        '<radialGradient id="%s" cx="50%%" cy="50%%" r="50%%">'
        '<stop offset="0%%" stop-color="#%s" stop-opacity="%.2f"/>'
        '<stop offset="100%%" stop-color="#%s" stop-opacity="0"/></radialGradient>'
    ) % (gid, ink, op, ink)


def glow_body(gid, cx, cy, rx, ry):
    return '<ellipse cx="%d" cy="%d" rx="%d" ry="%d" fill="url(#%s)"/>' % (cx, cy, rx, ry, gid)


def particles(ink, spots, fall):
    out = []
    for i, (x, y, r) in enumerate(spots):
        out.append(
            '<circle cx="%d" cy="%d" r="%.1f" fill="#%s" opacity="0">'
            '<animate attributeName="opacity" values="0;0.7;0" dur="%ss" begin="-%ds" repeatCount="indefinite"/>'
            '<animateTransform attributeName="transform" type="translate" values="0 0;%d %d" dur="%ss" begin="-%ds" repeatCount="indefinite"/>'
            "</circle>" % (x, y, r, ink, fall, i * 1.3, random.randint(-14, 14), fall, fall, i * 1.3))
    return "".join(out)


def streaks(ink, xs, y0, span, n=6):
    out = []
    for i, x in enumerate(xs[:n]):
        ln = random.randint(40, 90)
        out.append(
            '<path d="M%d,%d L%d,%d" stroke="#%s" stroke-width="1" opacity="0">'
            '<animate attributeName="opacity" values="0;0.35;0" dur="%.1fs" begin="-%.1fs" repeatCount="indefinite"/>'
            '<animateTransform attributeName="transform" type="translate" values="0 -60;0 %d" dur="%.1fs" begin="-%.1fs" repeatCount="indefinite"/>'
            "</path>" % (x, y0, x + random.randint(-5, 5), y0 + ln, ink, 1.7 + i * 0.15, i * 0.41, span, 1.7 + i * 0.15, i * 0.41))
    return "".join(out)


def sun_svg(ink, fall=90, fy=-52):
    rays = []
    for i in range(44):
        a = i * 2 * math.pi / 44 + random.uniform(-0.02, 0.02)
        ln = random.uniform(26, 50)
        r0, r1 = 46.0, 46.0 + ln
        px, py = -math.sin(a), math.cos(a)
        x0, y0 = math.cos(a) * r0, math.sin(a) * r0
        x1, y1 = math.cos(a) * r1, math.sin(a) * r1
        m1x = math.cos(a) * (r0 + ln / 3) + px * random.uniform(-3, 3)
        m1y = math.sin(a) * (r0 + ln / 3) + py * random.uniform(-3, 3)
        m2x = math.cos(a) * (r0 + 2 * ln / 3) + px * random.uniform(-3, 3)
        m2y = math.sin(a) * (r0 + 2 * ln / 3) + py * random.uniform(-3, 3)
        rays.append('<path d="M%.1f,%.1f C%.1f,%.1f %.1f,%.1f %.1f,%.1f"/>' % (x0, y0, m1x, m1y, m2x, m2y, x1, y1))
    ticks = []
    for i in range(24):
        a = i * 2 * math.pi / 24 + 0.13
        ticks.append('<path d="M%.1f,%.1f L%.1f,%.1f"/>' % (
            math.cos(a) * 42, math.sin(a) * 42, math.cos(a) * 46, math.sin(a) * 46))
    back = (placed(-70, -30, -40, 0.5, feather(ink, 7, 8, "-2", 0.4, "bF"))
            + placed(62, 34, 30, 0.42, feather(ink, 6, 7, "-4", 0.35, "bF")))
    front = (placed(-46, 22, -28, 0.55, feather(ink, 6, 7, "-1", 0.9))
             + placed(38, fy, 150, 0.46, feather(ink, 7, 8, "-3", 0.75, "bN")))
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="300" viewBox="-120 -120 240 300">'
        '<defs>%s%s</defs>%s%s'
        '<g fill="none" stroke="#%s" stroke-linecap="round">'
        '<g stroke-width="1.1"><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="120s" repeatCount="indefinite"/>%s</g>'
        '<g stroke-width="0.8" opacity="0.8">%s</g>'
        '<circle r="40" stroke-width="1.4"/>'
        '<circle r="40" cx="0.8" cy="0.6" stroke-width="0.7" opacity="0.6"/>'
        "</g>%s%s</svg>"
    ) % (glow_defs("gs", ink, 0.16), FILTERS, glow_body("gs", 0, 0, 105, 105), back,
         ink, "".join(rays), "".join(ticks), front,
         particles(ink, [(-18, 60, 1.6), (8, 74, 1.2), (26, 58, 1.4), (-4, 92, 1.0), (16, 104, 1.3)], fall))


def hero_svg(ink):
    sun = sun_svg(ink).replace('<svg xmlns', '<svg x="330" y="10" xmlns', 1)
    behind = (placed(120, 90, -35, 0.6, feather(ink, 7, 8, "-1", 0.45, "bF"))
              + placed(790, 70, 28, 0.55, feather(ink, 6, 8, "-2", 0.4, "bF"))
              + placed(230, 250, -18, 0.5, feather(ink, 6, 7, "-3", 0.5, "bN")))
    front = (placed(660, 240, 36, 0.62, feather(ink, 7, 8, "-4", 0.8))
             + placed(90, 300, 55, 0.48, feather(ink, 5, 6, "-5", 0.7, "bN"))
             + placed(820, 300, -24, 0.5, feather(ink, 6, 7, "-6", 0.65, "bN")))
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="380" viewBox="0 0 900 380">'
        '<defs>%s</defs>%s%s%s%s%s%s</svg>'
    ) % (FILTERS, glow_body("gh", 450, 150, 320, 150),
         streaks(ink, [180, 300, 420, 540, 660, 780], 6, 300, 6), behind, sun, front,
         particles(ink, [(200, 120, 1.4), (700, 100, 1.2), (360, 300, 1.5), (560, 320, 1.1)], 56))


def band_svg(ink):
    spots = [(60, 40, -25, 0.45, 0.5), (250, 56, 20, 0.5, 0.75), (450, 30, -40, 0.45, 0.6),
             (650, 50, 30, 0.55, 0.9), (830, 45, -15, 0.5, 0.7)]
    body = "".join('<g transform="translate(%d,%d) rotate(%d) scale(%.2f)" opacity="%.2f">%s</g>'
                   % (x, y, r, s, op, feather(ink, 6, 7, "-%d" % (i + 1)))
                   for i, (x, y, r, s, op) in enumerate(spots))
    return '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="140" viewBox="0 0 900 140">%s</svg>' % body


def site_band_svg(ink):
    # The sun scene is 300 units tall: scale it into the 260-unit strip so rays, glow and the
    # feather over the disc stay uncut, and keep every fall inside the canvas.
    sun = (sun_svg(ink, 60, -48)
           .replace('<svg xmlns', '<svg x="40" y="0" xmlns', 1)
           .replace('width="240" height="300"', 'width="208" height="260"', 1))
    spots = [(430, 80, -30, 0.6, 0.55), (620, 140, 24, 0.75, 0.8), (830, 60, -42, 0.6, 0.6),
             (1020, 138, 30, 0.8, 0.85), (1150, 70, -18, 0.55, 0.5)]
    body = "".join('<g transform="translate(%d,%d) rotate(%d) scale(%.2f)" opacity="%.2f">%s</g>'
                   % (x, y, r, s, op, feather(ink, 6, 7, "-%d" % (i + 1)))
                   for i, (x, y, r, s, op) in enumerate(spots))
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="260" viewBox="0 0 1200 260">'
        '<defs>%s</defs>%s%s%s%s</svg>'
    ) % (FILTERS, streaks(ink, [380, 560, 740, 920, 1100], 62, 106, 5), sun, body,
         particles(ink, [(500, 120, 1.4), (760, 200, 1.2), (980, 90, 1.5), (1160, 190, 1.1)], 56))


def figure_svg(ink, tag):
    with open(os.path.join(OUT, "icarus-%s.png" % tag), "rb") as f:
        b64 = base64.b64encode(f.read()).decode()
    behind = (placed(140, 300, -30, 0.6, feather(ink, 8, 9, "-1", 0.5, "bF"))
              + placed(760, 1000, 25, 0.55, feather(ink, 7, 9, "-2", 0.45, "bF")))
    over = (
        placed(300, 520, -25, 0.7, feather(ink, 6, 7, "-3", 0.85))
        + placed(640, 690, 22, 0.62, feather(ink, 7, 8, "-4", 0.7, "bN"))
        + placed(450, 960, 48, 0.9, feather(ink, 5, 6, "-5", 0.95))
        + placed(700, 380, -14, 0.5, feather(ink, 8, 9, "-6", 0.5, "bF"))
        + placed(150, 820, 60, 0.55, feather(ink, 6, 8, "-7", 0.5, "bN"))
    )
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1420" viewBox="0 0 900 1420">'
        '<defs>%s%s</defs>%s'
        '<g fill="none" stroke-linecap="round">%s</g>%s'
        '<image href="data:image/png;base64,%s" x="43" y="134" width="814" height="1286"/>'
        "%s%s</svg>"
    ) % (glow_defs("gf", ink, 0.10), FILTERS, glow_body("gf", 450, 800, 430, 620),
         streaks(ink, [210, 280, 350, 430, 500, 570, 640, 700], 62, 220, 8), behind, b64, over,
         particles(ink, [(300, 300, 1.6), (560, 520, 1.3), (420, 760, 1.5), (660, 980, 1.2), (240, 1100, 1.4)], 120))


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
                                    ("readme-icarus", lambda i: figure_svg(i, tag)), ("readme-badges", badges_svg))):
        random.seed(31 + i)
        with open(os.path.join(OUT, "%s-%s.svg" % (name, tag)), "w") as f:
            f.write(fn(ink))
print("done", sorted(n for n in os.listdir(OUT) if n.startswith("readme-")))

# Site art (C57): the same scene vocabulary served from public/images for the live pages.
SITE = os.path.join(REPO, "public", "images")
os.makedirs(SITE, exist_ok=True)
for ink, tag in ((LIGHT, "light"), (DARK, "dark")):
    random.seed(101)
    with open(os.path.join(SITE, "site-band-%s.svg" % tag), "w") as f:
        f.write(site_band_svg(ink))
    shutil.copyfile(os.path.join(OUT, "readme-icarus-%s.svg" % tag),
                    os.path.join(SITE, "site-icarus-%s.svg" % tag))
print("done site", sorted(n for n in os.listdir(SITE) if n.startswith("site-")))