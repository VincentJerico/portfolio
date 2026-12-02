import math


def _smooth(p):
    d = "M%.1f,%.1f " % p[0]
    for i in range(1, len(p) - 1):
        mx, my = (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2
        d += "Q%.1f,%.1f %.1f,%.1f " % (p[i][0], p[i][1], mx, my)
    return d + "Z"


def vane_feather(ink):
    """Anatomically-correct flight feather: asymmetric vane, swept dense barbs,
    tapered rachis, bare calamus, downy base, natural splits."""
    L, w = 120.0, 26.0

    def sx(t):
        return 3.0 * math.sin(math.pi * t / L)

    def prof(t):
        u = max(0.0, min(t / L, 1.0))
        return math.sin(math.pi * u ** 0.9) * (1 - 0.10 * u)

    def hl(t):
        return w * 0.58 * prof(t)

    def hr(t):
        return w * 1.00 * prof(t)

    n = 46
    ts = [6 + i * (L - 14) / (n - 1) for i in range(n)]
    splits = {14, 30}
    left, right, barbs = [], [], []
    for i, t in enumerate(ts):
        delta = 18 + 8 * (t / L)
        e = max(2.0, t - delta)
        le = (sx(e) - hl(e), e)
        re = (sx(e) + hr(e), e)
        if i in splits:
            re = (sx(e) + hr(e) * 0.5, e)
        left.append(le)
        right.append(re)
        if i in splits or i - 1 in splits:
            continue
        for end in (le, re):
            mx = (sx(t) + end[0]) / 2 + 1.5
            my = (t + end[1]) / 2 - 2.0
            barbs.append('<path d="M%.1f,%.1f Q%.1f,%.1f %.1f,%.1f"/>' % (sx(t), t, mx, my, end[0], end[1]))
    outline = [(0.0, 0.0)] + left + [(sx(L), L)] + right[::-1] + [(0.0, 0.0)]
    rachis = [(sx(t) - (0.5 + 1.3 * t / L), t) for t in ts] + \
             [(sx(t) + (0.5 + 1.3 * t / L), t) for t in ts[::-1]]
    down = []
    for k in range(5):
        t = L - 4 + k * 1.5
        sgn = -1 if k % 2 else 1
        down.append('<path d="M%.1f,%.1f q%.1f,%.1f %.1f,%.1f"/>' % (
            sx(t), t, sgn * 6, 4, sgn * 9, 9))
    return (
        '<g fill="none" stroke="#%s" stroke-linecap="round">'
        '<path d="%s" stroke-width="0.8" opacity="0.85"/>'
        '<g stroke-width="0.5" opacity="0.8">%s</g>'
        '<path d="%s" fill="#%s" stroke="none" opacity="0.9"/>'
        '<path d="M%.1f,%.1f L%.1f,%.1f" stroke-width="1.6"/>'
        '<path d="M%.1f,%.1f L%.1f,%.1f" stroke-width="0.5" opacity="0.5"/>'
        '<g stroke-width="0.6" opacity="0.6">%s</g>'
        "</g>"
    ) % (ink, _smooth(outline), "".join(barbs), _smooth(rachis), ink,
         sx(L), L, sx(L) + 2, L + 16, sx(L) + 0.6, L + 2, sx(L) + 2.4, L + 14, "".join(down))


def feather(ink, ds, dd, phase, op=1.0, blur=None):
    filt = ' filter="url(#%s)"' % blur if blur else ""
    return (
        '<g opacity="%.2f"%s><animateTransform attributeName="transform" type="translate" values="0 0;0 6;0 0" dur="%ss" begin="%ss" repeatCount="indefinite"/>'
        '<g><animateTransform attributeName="transform" type="rotate" values="-4;4;-4" dur="%ss" begin="%ss" repeatCount="indefinite"/>'
        "%s</g></g>"
    ) % (op, filt, dd, phase, ds, phase, vane_feather(ink))