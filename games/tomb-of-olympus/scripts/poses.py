"""Posenboegen fuer pack-sheet.py: fertig gemalte Haltungen statt des Gelenkkoerpers aus rig.py.

Format: ein Bild, schwarzer Hintergrund, fuenf Figuren nebeneinander mit Luft dazwischen, Blick nach rechts:
Stand, Flug seitwaerts, Flug hoch, Fall, Landung geduckt. Der gemalte Bildpunkt darf beliebig gross sein;
sein Raster wird gemessen und jeder Punkt aus seiner Mitte gelesen, so bleiben JPEG-Saeume draussen.
"""
import cmath
import math
from PIL import Image, ImageChops

# Held: Datei im Quellordner. Neuer Bogen: Bild dorthin legen, hier eintragen, neu packen
SHEETS = {
    'zeus': 'poses-zeus.jpg',
}
ORDER = ('stand', 'dash', 'up', 'down', 'squat')
# Haltungen ohne eigenes Bild: an der Seitenwand stemmen Hand und Fuss, an der Decke greift der Arm nach oben
USE = {'cling': 'down', 'brace': 'down', 'hang': 'up', 'tuck': 'up'}
DARK = 26           # heller = Figur
TALL = (42, 51)     # Standhoehe in Bildpunkten, die unveraendert uebernommen wird, sonst Verkleinerung auf GOAL
GOAL = 46
HOLE = 6            # schwarze Einschluesse bis zu dieser Groesse sind gemalte Linien, groessere Luft


def pitch(edges):
    """Rastermass aus den Kantenabstaenden: (Punktgroesse, Anfang). Ohne klares Raster (1, 0)."""
    total, best = sum(edges) or 1, (0, 1, 0)
    marks = [(i + 1, v) for i, v in enumerate(edges) if v]
    for n in range(500, 4000):
        p = n / 200
        z = sum(v * cmath.exp(2j * math.pi * i / p) for i, v in marks) / total
        if abs(z) > best[0] + .02:
            best = (abs(z), p, cmath.phase(z) / 2 / math.pi * p % p)
    return best[1:] if best[0] > .35 else (1, 0)


def native(im):
    """Bild auf sein gemaltes Raster zurueckfuehren."""
    w, h = im.size
    grey = im.convert('L')
    across = ImageChops.difference(grey.crop((1, 0, w, h)), grey.crop((0, 0, w - 1, h))).tobytes()
    along = ImageChops.difference(grey.crop((0, 1, w, h)), grey.crop((0, 0, w, h - 1))).tobytes()
    (px, ox), (py, oy) = pitch([sum(across[x::w - 1]) for x in range(w - 1)]), pitch([sum(along[y * w:y * w + w]) for y in range(h - 1)])
    if px == 1 or py == 1:
        return im
    ox, oy = ox - px if ox > .5 else ox, oy - py if oy > .5 else oy
    out = Image.new('RGB', (int((w - ox) / px + .01), int((h - oy) / py + .01)))
    r = max(1, round(min(px, py) * .5))  # nur die Mitte des Punkts
    for y in range(out.height):
        for x in range(out.width):
            a, b = round(ox + (x + .5) * px - r / 2), round(oy + (y + .5) * py - r / 2)
            spot = [im.getpixel((min(w - 1, max(0, a + i)), min(h - 1, max(0, b + j)))) for i in range(r) for j in range(r)]
            out.putpixel((x, y), tuple(sorted(c)[len(c) // 2] for c in zip(*spot)))
    return out


def cutout(im, ink):
    """Schwarzen Grund entfernen; kleine schwarze Einschluesse sind Zeichnung und bleiben."""
    w, h = im.size
    data = [max(p) > DARK for p in (im.getpixel((x, y)) for y in range(h) for x in range(w))]
    out = im.convert('RGBA')
    seen = bytearray(w * h)
    for start in range(w * h):
        if seen[start]:
            continue
        seen[start], blob, kind = 1, [start], data[start]
        for p in blob:
            x, y = p % w, p // w
            for q, ok in ((p - 1, x), (p + 1, x < w - 1), (p - w, y), (p + w, y < h - 1)):
                if ok and not seen[q] and data[q] == kind:
                    seen[q] = 1
                    blob.append(q)
        lone = len(blob) < 3
        if kind and not lone:
            continue
        fill = ink + (255,) if not kind and len(blob) <= HOLE else (0, 0, 0, 0)
        for p in blob:
            out.putpixel((p % w, p // w), fill)
    return out


def load(src, ink, shrink):
    """Die fuenf Haltungen eines Bogens als {Name: Bild}, alle im selben Massstab."""
    im = cutout(native(Image.open(src).convert('RGB')), ink)
    a = im.getchannel('A')
    used = [x for x in range(im.width) if a.crop((x, 0, x + 1, im.height)).getbbox()]
    gaps = sorted(sorted(((b - c, b) for c, b in zip(used, used[1:])), reverse=True)[:len(ORDER) - 1], key=lambda g: g[1])
    assert len(gaps) == len(ORDER) - 1 and min(g[0] for g in gaps) > 1, f'{src}: fuenf getrennte Figuren erwartet'
    cuts = [used[0]] + [b for _, b in gaps] + [im.width]
    parts = [im.crop((l, 0, r, im.height)) for l, r in zip(cuts, cuts[1:])]
    parts = [p.crop(p.getchannel('A').getbbox()) for p in parts]
    if not TALL[0] <= parts[0].height <= TALL[1]:
        k = GOAL / parts[0].height
        parts = [shrink(p, p.width * k, p.height * k) for p in parts]
    out = dict(zip(ORDER, parts))
    out.update({pose: out[own] for pose, own in USE.items()})
    return out


def middle(im):
    """Koerpermitte: halbe Flaeche links, halbe rechts. Abstehende Waffen verschieben sie kaum."""
    a = im.getchannel('A')
    mass = [sum(a.crop((x, 0, x + 1, im.height)).tobytes()) for x in range(im.width)]
    run = 0
    for x, v in enumerate(mass):
        run += v
        if run * 2 >= sum(mass):
            return x + .5
