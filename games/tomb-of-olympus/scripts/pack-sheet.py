#!/usr/bin/env python3
"""Packt die freigestellten PNGs in assets/sheet.png. Aufruf: python3 scripts/pack-sheet.py <Ordner mit PNGs>

Ein Bildraster fuer alles: 32 Bildpunkte = eine Kachel, wie Mauern und Gegenstaende (world.js).
Zelle 128x128, Zellmitte = Trefferposition. Zeile 0 Helden im Stand, 1 Masken der Auswahl (40x40), 2 Monster, 3 Helden fuer den Titel,
4 bis 11 Heldenposen (POSES), 12 bis 14 weitere Monsterbilder. Kopf und Waffe der Helden stammen aus dem Quellbild,
der Koerper wird je Pose aus Gelenkpunkten gemalt (rig.py); gibt es einen Posenbogen, gilt der (poses.py). Das Spiel verformt nichts.
Reihenfolge = SHEET.rows in sprites.js. Neuer Held: hinten an HEROES anhaengen, ebenso in sprites.js (ART) und core.js (HEROES).
"""
import math
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

import poses
import rig

CELL, COLS, TILE, FEET = 128, 9, 32, 15
INK = (22, 11, 14)  # gemeinsame Umrissfarbe
teal = lambda r, g, b: b > r + 8 and g > r + 4 and r < 150
moss = lambda r, g, b: g >= r - 6
# Ganzkoerper fuer den Titel. name: (halbe Hoehe in Bildpunkten, Wischflaeche im Quellbild, Farbregel dafuer, Aufhellung).
# Die gemalten Wischflaechen fallen weg, Fahrtwind zeichnet das Spiel selbst
HEROES = {
    'ares': (40, None, None, 1.2), 'poseidon': (43, None, None, 1.08), 'athena': (41, (0, 40, 50, 119), moss, 1.08),
    'hermes': (40, (0, 15, 96, 113), teal, 1.08), 'medusa': (39, None, None, 1.08), 'zeus': (42, None, None, 1.08),
    'hades': (42, None, None, 1.08), 'hercules': (40, (0, 38, 40, 92), lambda r, g, b: True, 1.4),
}
# name: (groesste Breite, groesste Hoehe, Aufhellung)
FOES = {
    'harpy': (46, 40, 1.15), 'bat': (48, 32, 1.45), 'skull': (46, 36, 1.05), 'medusaStatue': (36, 38, 1.15), 'cerberus': (48, 36, 1.5),
    'chimera': (48, 36, 1.05), 'cyclops': (42, 40, 1.1), 'titan': (42, 40, 1.35), 'hydra': (44, 40, 1.1),
}

# Koerperteile im gesaeuberten Quellbild: (Umriss, Gelenk, liegt vor dem Koerper).
# Beine: letzter Wert = Schwung in Grad. Fluegel: (Umriss, Schulter)
LEGS = {
    'cyclops': [([(15, 234), (60, 226), (88, 240), (86, 278), (15, 278)], (76, 236), False, 42),
                ([(84, 250), (92, 228), (140, 222), (152, 240), (175, 250), (175, 295), (108, 295), (100, 262)], (112, 234), True, -40)],
    'titan': [([(38, 243), (85, 238), (108, 234), (108, 258), (72, 264), (68, 300), (38, 300)], (96, 240), False, 42),
              ([(98, 260), (98, 232), (150, 222), (170, 235), (172, 262), (208, 270), (208, 314), (145, 314), (135, 264)], (116, 238), True, -40)],
    'cerberus': [([(2, 230), (4, 208), (25, 165), (46, 146), (66, 168), (42, 192), (40, 230)], (52, 158), True, 44),
                 ([(208, 182), (240, 176), (264, 196), (264, 217), (232, 217), (224, 200)], (220, 180), False, -38),
                 ([(134, 176), (170, 176), (207, 198), (209, 234), (174, 234), (163, 210), (138, 198)], (150, 180), True, -44)],
    'chimera': [([(118, 200), (155, 198), (154, 225), (180, 240), (180, 266), (140, 266), (120, 235)], (138, 200), False, 26),
                ([(46, 268), (48, 235), (72, 205), (82, 172), (112, 198), (102, 225), (100, 268)], (92, 184), True, 38),
                ([(260, 222), (290, 200), (324, 225), (326, 258), (295, 258), (284, 234)], (274, 212), False, -36),
                ([(162, 206), (195, 188), (230, 205), (272, 243), (272, 272), (224, 272), (204, 250), (178, 218)], (190, 200), True, -38)],
}
WINGS = {
    'harpy': [([(0, 0), (45, 0), (105, 52), (122, 80), (126, 108), (150, 150), (140, 174), (100, 180), (55, 166), (0, 90)], (140, 156)),
              ([(262, 78), (270, 40), (292, 0), (314, 0), (314, 72), (288, 122), (266, 142), (260, 112)], (264, 124))],
    'bat': [([(0, 0), (124, 18), (128, 62), (146, 92), (162, 116), (148, 128), (120, 126), (80, 142), (0, 102)], (156, 116)),
            ([(284, 60), (284, 40), (310, 18), (354, 0), (354, 44), (302, 112), (272, 128), (268, 112), (284, 92)], (274, 112))],
}
PAD = 90
ORDER = 4  # Bewegungsbilder je Monster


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
    box = im.getchannel('A').getbbox()
    x, y = round(CELL / 2 - ax) + box[0], round(CELL / 2 - ay) + box[1]
    im = im.crop(box)
    assert x >= 1 and y >= 1 and x + im.width < CELL and y + im.height < CELL, 'ragt aus der Zelle'
    out.paste(im, (x, y))
    a = out.getchannel('A')
    ring = a
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ring = ImageChops.lighter(ring, ImageChops.offset(a, dx, dy))
    back = Image.new('RGBA', out.size, rim + (255,))
    back.putalpha(ring)
    return Image.alpha_composite(back, out)


def frame(im, name, t):
    """Bewegungsbild t (0 bis 3) in voller Aufloesung, ringsum PAD Rand. Bild 0 ist das Original."""
    base = Image.new('RGBA', (im.width + 2 * PAD, im.height + 2 * PAD))
    base.paste(im, (PAD, PAD))
    if t == 0 and name not in ('hydra', 'skull'):
        return base
    if name in ('hydra', 'skull'):  # Haelse wiegen, Flammen lodern; Fuss und Schaedel stehen still
        out, side = Image.new('RGBA', base.size), name == 'skull'
        w, h = base.size
        for i in range(w if side else h):
            far = max(0, min(1, 1 - (i - PAD) / ((im.width if side else im.height) * (.45 if side else .8))))
            d = round(9 * far * math.sin(t * math.pi / 2 + (i - PAD) * .035))
            box = (i, 0, i + 1, h) if side else (0, i, w, i + 1)
            out.paste(base.crop(box), (i, d) if side else (d, i))
        return out
    swing = (0, .5, 1, .5)[t]
    behind, front, body = [], [], base.copy()
    for part in LEGS.get(name, []) + WINGS.get(name, []):
        shape = Image.new('L', base.size)
        ImageDraw.Draw(shape).polygon([(x + PAD, y + PAD) for x, y in part[0]], fill=255)
        limb = Image.new('RGBA', base.size)
        limb.paste(base, (0, 0), shape)
        px, py = part[1][0] + PAD, part[1][1] + PAD
        if name in LEGS:
            ImageDraw.Draw(shape).ellipse((px - 14, py - 14, px + 14, py + 14), fill=0)  # Gelenk bleibt am Koerper
            limb = limb.convert('RGBa').rotate(part[3] * swing, Image.BICUBIC, center=(px, py)).convert('RGBA')
            (front if part[2] else behind).append(limb)
        else:  # Schlag: hoch, halb, unten
            k = (1, .32, -.62)[round(swing * 2)]
            behind.append(limb.convert('RGBa').transform(base.size, Image.AFFINE, (1, 0, 0, 0, 1 / k, py - py / k), Image.BICUBIC).convert('RGBA'))
        body.paste((0, 0, 0, 0), (0, 0), shape)
    out = Image.new('RGBA', base.size)
    for layer in [*behind, body, *front]:
        out = Image.alpha_composite(out, layer)
    return out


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


def anchor(im, ax, ay, hip):
    """Buendigkeit aus rig.POSES: -1/1 an der Kante, 0 mittig, None Huefte mittig."""
    x0, y0, x1, y1 = im.getchannel('A').getbbox()
    return place(im, {None: hip, 0: (x0 + x1) / 2, 1: x1 - FEET}[ax], {0: (y0 + y1) / 2, 1: y1 - FEET, -1: y0 + FEET}[ay])


def reduce(sheet, colors):
    """Begrenzte Palette: (Index je Bildpunkt, Farben); durchsichtig = colors."""
    solid = [i for i, v in enumerate(sheet.getchannel('A').tobytes()) if v]
    rgb = sheet.convert('RGB').tobytes()
    strip = Image.frombytes('RGB', (len(solid), 1), b''.join(rgb[i * 3:i * 3 + 3] for i in solid))
    strip = strip.quantize(colors, Image.MEDIANCUT, kmeans=3, dither=Image.Dither.NONE)
    index = bytearray([colors]) * (sheet.width * sheet.height)
    for i, v in zip(solid, strip.tobytes()):
        index[i] = v
    return index, (strip.getpalette() + [0] * 768)[:colors * 3]


def main(folder):
    size = (CELL * COLS, CELL * (2 + len(rig.POSES) + ORDER))
    sheet = Image.new('RGBA', size)
    for i, (n, (h, wipe, rule, light)) in enumerate(HEROES.items()):
        im = load(folder / f'{n}.png', wipe, rule, 60, 2)
        w = im.width * h / im.height
        big = shrink(im, w * 2, h * 2, light)
        sheet.paste(place(big, big.width / 2, big.height - FEET * 2), (i * CELL, 3 * CELL))
        for row, (pose, (ax, ay)) in zip((0, *range(4, 4 + len(rig.POSES))), rig.POSES.items()):
            small = shrink(rig.draw(im, n, pose), rig.SIZE, rig.SIZE, 1.1)
            sheet.paste(anchor(small, ax, ay, rig.SIZE / 2), (i * CELL, row * CELL))
        sheet.paste(mask(folder / f'mask-{n}.png'), (i * CELL, CELL))
    for i, (n, (mw, mh, light)) in enumerate(FOES.items()):
        im = load(folder / f'{n}.png', None, None, 900, 5)
        k = min(mw / im.width, mh / im.height)
        floor = n in ('medusaStatue', 'cyclops', 'titan', 'cerberus', 'chimera', 'hydra')
        for t in range(ORDER):
            big = frame(im, n, t)
            small = shrink(big, big.width * k, big.height * k, light)
            ay = small.getchannel('A').getbbox()[3] - FEET if floor else small.height / 2 + (1 if t == 2 else 0)
            sheet.paste(place(small, small.width / 2, ay), (i * CELL, (2 + len(rig.POSES) + t if t else 2) * CELL))
    # Grundbestand und Posenboegen haben je eine eigene Palette: ein neuer Bogen faerbt die anderen Figuren nicht um
    index, colors = reduce(sheet, COLORS)
    out = Image.frombytes('P', size, bytes(index))
    colors += [0, 0, 0]
    names = [n for n in HEROES if n in poses.SHEETS]
    for k, n in enumerate(names):
        own, i = poses.load(folder / poses.SHEETS[n], INK, shrink), list(HEROES).index(n)
        column = Image.new('RGBA', (CELL, size[1]))
        for row, (pose, (ax, ay)) in zip((0, *range(4, 4 + len(rig.POSES))), rig.POSES.items()):
            column.paste(anchor(own[pose], ax, ay, poses.middle(own[pose])), (0, row * CELL))
        big = own['stand'].resize((own['stand'].width * 2, own['stand'].height * 2), Image.NEAREST)  # Titel: jeder Punkt doppelt
        column.paste(place(big, big.width / 2, big.height - FEET * 2), (0, 3 * CELL))
        few = min(48, (255 - COLORS) // len(names))
        cells, more = reduce(column, few)
        base = len(colors) // 3
        cells = Image.frombytes('P', column.size, bytes(COLORS if v == few else base + v for v in cells))
        for row in (0, 3, *range(4, 3 + len(rig.POSES))):
            out.paste(cells.crop((0, row * CELL, CELL, (row + 1) * CELL)), (i * CELL, row * CELL))
        colors += more
    out.putpalette(colors)
    target = Path(__file__).resolve().parent.parent / 'assets' / 'sheet.png'
    target.parent.mkdir(exist_ok=True)
    out.save(target, optimize=True, transparency=COLORS)
    print(target, out.size, target.stat().st_size, 'Bytes')


COLORS = 96
if __name__ == '__main__':
    main(Path(sys.argv[1]))
