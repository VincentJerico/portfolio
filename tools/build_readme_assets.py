import os

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(REPO, "docs", "assets")
# README badges sit on GitHub's own light/dark canvases, in its ink colours.
GH_LIGHT, GH_DARK = "1f2328", "e6edf3"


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


for ink, tag in ((GH_LIGHT, "light"), (GH_DARK, "dark")):
    with open(os.path.join(OUT, "readme-badges-%s.svg" % tag), "w") as f:
        f.write(badges_svg(ink))
print("done", sorted(n for n in os.listdir(OUT) if n.startswith("readme-")))