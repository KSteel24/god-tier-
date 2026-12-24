#!/usr/bin/env python3
"""Packt die freigestellten PNGs in assets/sheet.png. Aufruf: python3 scripts/pack-sheet.py <Ordner mit PNGs>

Zelle 224x224, Zellmitte = Trefferposition im Spiel, 96 Bildpunkte = eine Kachel (iPhone 3x: 1:1).
Zeile 0 Helden, Zeile 1 Masken (mask-<name>.png), Zeile 2 Monster. Reihenfolge = SHEET.rows in sprites.js.
Neuer Held: hinten an HEROES anhaengen, ebenso in sprites.js (SHEET.rows, Zeile 0) und core.js (HEROES).
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter

CELL, COLS = 224, 9
# name: (Mitte x, Mitte y im Quellbild, Massstab, Umriss). Bei Helden liegen die Fuesse 58 unter der Mitte
HEROES = {
    'ares': (75, 55, 1, '#ffd9c8'), 'poseidon': (84, 68, 1, '#d8fbff'), 'athena': (74, 60, 1, '#fff3cf'),
    'hermes': (106, 53, 1, '#fff3cf'), 'medusa': (92, 52, 1, '#d2ffdb'), 'zeus': (75, 58, 1, '#fffbd0'),
    'hades': (92, 60, 1, '#ead1ff'), 'hercules': (78, 54, 1, '#ffe4bd'),
}
# Magenta = toedlich, wie im uebrigen Spiel
FOES = {
    'harpy': (195, 145, .56), 'bat': (190, 108, .52), 'skull': (240, 142, .46), 'medusaStatue': (200, 150, .5),
    'cerberus': (205, 118, .56), 'chimera': (215, 150, .5), 'cyclops': (185, 148, .52), 'titan': (190, 155, .5), 'hydra': (190, 150, .54),
}


def drop_specks(im, least):
    """Lose Tempo-Striche entfernen, das Spiel zeichnet eigene."""
    w, h = im.size
    alpha = im.getchannel('A')
    a = bytearray(255 if v > 127 else 0 for v in alpha.tobytes())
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


def cell(src, cx, cy, scale, rim=None, least=0):
    im = Image.open(src).convert('RGBA')
    if least:
        drop_specks(im, least)
    if scale != 1:
        im = im.convert('RGBa').resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS).convert('RGBA')
    out = Image.new('RGBA', (CELL, CELL))
    x, y = round(CELL / 2 - cx * scale), round(CELL / 2 - cy * scale)
    box = im.getchannel('A').getbbox()
    assert x + box[0] >= 2 and y + box[1] >= 2 and x + box[2] <= CELL - 2 and y + box[3] <= CELL - 2, f'{src.name} ragt aus der Zelle'
    out.paste(im, (x, y))
    a = out.getchannel('A').point(lambda v: 255 if v > 110 else 0)
    out.putalpha(a)
    if rim:
        back = Image.new('RGBA', out.size, rim)
        back.putalpha(a.filter(ImageFilter.MaxFilter(5)))
        out = Image.alpha_composite(back, out)
    return out


def main(folder):
    sheet = Image.new('RGBA', (CELL * COLS, CELL * 3))
    for i, (n, (cx, cy, s, rim)) in enumerate(HEROES.items()):
        sheet.paste(cell(folder / f'{n}.png', cx, cy, s, rim, 40), (i * CELL, 0))
        mask = Image.open(folder / f'mask-{n}.png')
        sheet.paste(cell(folder / f'mask-{n}.png', mask.width / 2, mask.height / 2, 1), (i * CELL, CELL))
    for i, (n, (cx, cy, s)) in enumerate(FOES.items()):
        sheet.paste(cell(folder / f'{n}.png', cx, cy, s, '#ff2f92', 450), (i * CELL, 2 * CELL))
    # 255 Farben plus Transparenz: rund ein Drittel der Dateigroesse
    alpha = sheet.getchannel('A')
    solid = [i for i, v in enumerate(alpha.tobytes()) if v]
    rgb = sheet.convert('RGB').tobytes()
    strip = Image.frombytes('RGB', (len(solid), 1), b''.join(rgb[i * 3:i * 3 + 3] for i in solid))
    strip = strip.quantize(255, Image.MEDIANCUT, kmeans=2, dither=Image.Dither.NONE)
    index = bytearray([255]) * (sheet.width * sheet.height)
    for i, v in zip(solid, strip.tobytes()):
        index[i] = v
    out = Image.frombytes('P', sheet.size, bytes(index))
    out.putpalette((strip.getpalette() + [0] * 768)[:765] + [0, 0, 0])
    target = Path(__file__).resolve().parent.parent / 'assets' / 'sheet.png'
    target.parent.mkdir(exist_ok=True)
    out.save(target, optimize=True, transparency=255)
    print(target, out.size, target.stat().st_size, 'Bytes')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
