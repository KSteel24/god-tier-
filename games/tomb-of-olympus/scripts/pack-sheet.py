#!/usr/bin/env python3
"""Packt die freigestellten PNGs in assets/sheet.png. Aufruf: python3 scripts/pack-sheet.py <Ordner mit PNGs>

Ein Bildraster fuer alles: 32 Bildpunkte = eine Kachel, wie Mauern und Gegenstaende (world.js).
Zelle 128x128, Zellmitte = Trefferposition. Zeile 0 Helden, 1 Masken (40x40), 2 Monster, 3 Helden doppelt fein fuer den Titel.
Reihenfolge = SHEET.rows in sprites.js. Neuer Held: hinten an HEROES anhaengen, ebenso in sprites.js (ART) und core.js (HEROES).
"""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

CELL, COLS, TILE, FEET = 128, 9, 32, 15
INK = (22, 11, 14)  # gemeinsame Umrissfarbe
teal = lambda r, g, b: b > r + 8 and g > r + 4 and r < 150
moss = lambda r, g, b: g >= r - 6
# name: (Hoehe in Bildpunkten, Koerpermitte x als Anteil der Breite, Wischflaeche im Quellbild, Farbregel dafuer, Aufhellung).
# Die gemalten Wischflaechen fallen weg, Fahrtwind zeichnet das Spiel selbst
HEROES = {
    'ares': (40, .53, None, None, 1.2), 'poseidon': (43, .52, None, None, 1.08), 'athena': (41, .5, (0, 40, 50, 119), moss, 1.08),
    'hermes': (40, .5, (0, 15, 96, 113), teal, 1.08), 'medusa': (39, .56, None, None, 1.08), 'zeus': (42, .52, None, None, 1.08),
    'hades': (42, .6, None, None, 1.08), 'hercules': (40, .5, (0, 38, 40, 92), lambda r, g, b: True, 1.4),
}
# name: (groesste Breite, groesste Hoehe, Aufhellung)
FOES = {
    'harpy': (46, 40, 1.15), 'bat': (48, 32, 1.45), 'skull': (46, 36, 1.05), 'medusaStatue': (36, 38, 1.15), 'cerberus': (48, 36, 1.5),
    'chimera': (48, 36, 1.05), 'cyclops': (42, 40, 1.1), 'titan': (42, 40, 1.35), 'hydra': (44, 40, 1.1),
}


def drop_specks(im, least):
    """Lose Striche und Schnittreste entfernen."""
    w, h = im.size
    a = bytearray(255 if v > 127 else 0 for v in im.getchannel('A').tobytes())
    for start in range(w * h):
        if a[start] != 255:
            continue
        a[start], blob = 1, [start]
        for p in blob:
            x, y = p % w, p // w
            for q, ok in ((p - 1, x), (p + 1, x < w - 1), (p - w, y), (p + w, y < h - 1)):
                if ok and a[q] == 255:
                    a[q] = 1
                    blob.append(q)
        if len(blob) < least:
            for p in blob:
                a[p] = 0
    im.putalpha(Image.frombytes('L', (w, h), bytes(255 if v else 0 for v in a)))


def heal(im, reach):
    """Beim Freistellen mit weggefallene schwarze Innenlinien wieder fuellen."""
    pad = reach * 2
    big = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad))
    big.paste(im, (pad, pad))
    a = big.getchannel('A')
    closed = a.filter(ImageFilter.MaxFilter(reach * 2 + 1)).filter(ImageFilter.MinFilter(reach * 2 + 1))
    back = Image.new('RGBA', big.size, INK + (255,))
    back.putalpha(ImageChops.lighter(a, closed))
    return Image.alpha_composite(back, big)


def load(src, wipe=None, rule=None, least=60, reach=3):
    im = Image.open(src).convert('RGBA')
    if wipe:
        px = im.load()
        for y in range(wipe[1], min(wipe[3], im.height)):
            for x in range(wipe[0], min(wipe[2], im.width)):
                if px[x, y][3] and rule(*px[x, y][:3]):
                    px[x, y] = (0, 0, 0, 0)
    drop_specks(im, least)
    im = heal(im, reach)
    return im.crop(im.getchannel('A').getbbox())


def shrink(im, w, h, light=1.0):
    """Auf das Bildraster bringen: harte Kanten, kraeftige Farben."""
    im = im.convert('RGBa').resize((max(1, round(w)), max(1, round(h))), Image.BOX).convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v > 120 else 0)
    rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(1, 70, 0))
    rgb = ImageEnhance.Brightness(ImageEnhance.Color(rgb).enhance(1.18)).enhance(light)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.08)
    rgb.putalpha(a)
    return rgb


def place(im, ax, ay, rim=INK):
    """Punkt (ax, ay) der Figur auf die Zellmitte legen, ein Bildpunkt Umriss."""
    out = Image.new('RGBA', (CELL, CELL))
    x, y = round(CELL / 2 - ax), round(CELL / 2 - ay)
    assert x >= 1 and y >= 1 and x + im.width < CELL and y + im.height < CELL, 'ragt aus der Zelle'
    out.paste(im, (x, y))
    a = out.getchannel('A')
    ring = a
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ring = ImageChops.lighter(ring, ImageChops.offset(a, dx, dy))
    back = Image.new('RGBA', out.size, rim + (255,))
    back.putalpha(ring)
    return Image.alpha_composite(back, out)


def mask(src):
    """Maske ohne den ausgefransten Rahmen, dafuer ein sauberer in der Farbe des Gottes."""
    im = Image.open(src).convert('RGB')
    edge = im.crop((2, 40, 5, 120)).resize((1, 1), Image.BOX).getpixel((0, 0))
    rim = tuple(min(255, round(v * 230 / max(edge))) for v in edge)
    small = shrink(im.crop((9, 7, 161, 159)).convert('RGBA'), 38, 38, 1.08)
    out = Image.new('RGBA', (40, 40), rim + (255,))
    out.paste(small, (1, 1))
    d = ImageDraw.Draw(out)
    dark = tuple(v // 2 for v in rim) + (255,)
    d.line((1, 39, 39, 39), dark)
    d.line((39, 1, 39, 39), dark)
    for x in (0, 39):
        for y in (0, 39):
            out.putpixel((x, y), (0, 0, 0, 0))
    cell = Image.new('RGBA', (CELL, CELL))
    cell.paste(out, (44, 44))
    return cell


def main(folder):
    sheet = Image.new('RGBA', (CELL * COLS, CELL * 4))
    for i, (n, (h, cx, wipe, rule, light)) in enumerate(HEROES.items()):
        im = load(folder / f'{n}.png', wipe, rule, 60, 2)
        w = im.width * h / im.height
        for row, k in ((0, 1), (3, 2)):
            small = shrink(im, w * k, h * k, light)
            sheet.paste(place(small, small.width * (cx if k == 1 else .5), small.height - FEET * k), (i * CELL, row * CELL))
        sheet.paste(mask(folder / f'mask-{n}.png'), (i * CELL, CELL))
    for i, (n, (mw, mh, light)) in enumerate(FOES.items()):
        im = load(folder / f'{n}.png', None, None, 900, 5)
        k = min(mw / im.width, mh / im.height)
        small = shrink(im, im.width * k, im.height * k, light)
        ay = small.height - FEET if n in ('medusaStatue', 'cyclops', 'titan', 'cerberus', 'chimera', 'hydra') else small.height / 2
        sheet.paste(place(small, small.width / 2, ay), (i * CELL, 2 * CELL))
    # eine begrenzte Palette fuer alle Figuren
    alpha = sheet.getchannel('A')
    solid = [i for i, v in enumerate(alpha.tobytes()) if v]
    rgb = sheet.convert('RGB').tobytes()
    strip = Image.frombytes('RGB', (len(solid), 1), b''.join(rgb[i * 3:i * 3 + 3] for i in solid))
    strip = strip.quantize(COLORS, Image.MEDIANCUT, kmeans=3, dither=Image.Dither.NONE)
    index = bytearray([COLORS]) * (sheet.width * sheet.height)
    for i, v in zip(solid, strip.tobytes()):
        index[i] = v
    out = Image.frombytes('P', sheet.size, bytes(index))
    out.putpalette((strip.getpalette() + [0] * 768)[:COLORS * 3] + [0, 0, 0])
    target = Path(__file__).resolve().parent.parent / 'assets' / 'sheet.png'
    target.parent.mkdir(exist_ok=True)
    out.save(target, optimize=True, transparency=COLORS)
    print(target, out.size, target.stat().st_size, 'Bytes')


COLORS = 96
if __name__ == '__main__':
    main(Path(sys.argv[1]))
