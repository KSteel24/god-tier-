"""Posenboegen fuer pack-sheet.py: die Standfigur eines Bogens als Titelheld, statt der Figur aus <name>.png.

Format: ein Bild, schwarzer Hintergrund, Figuren nebeneinander mit Luft dazwischen, ganz links der Stand, Blick nach rechts.
Der gemalte Bildpunkt darf beliebig gross sein; sein Raster wird gemessen und jeder Punkt aus seiner Mitte gelesen,
so bleiben JPEG-Saeume draussen.
"""
import cmath
import math
from PIL import Image, ImageChops

# Held: Datei im Quellordner. Neuer Bogen: Bild dorthin legen, hier eintragen, neu packen
SHEETS = {
    'zeus': 'poses-zeus.jpg',
}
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


def stand(src, ink, shrink):
    """Die Figur ganz links, bis zur ersten breiten Luecke."""
    im = cutout(native(Image.open(src).convert('RGB')), ink)
    a = im.getchannel('A')
    used = [x for x in range(im.width) if a.crop((x, 0, x + 1, im.height)).getbbox()]
    end = next((b for b, c in zip(used, used[1:]) if c - b > 4), used[-1])
    im = im.crop((used[0], 0, end + 1, im.height))
    im = im.crop(im.getchannel('A').getbbox())
    return im if TALL[0] <= im.height <= TALL[1] else shrink(im, im.width * GOAL / im.height, GOAL)
