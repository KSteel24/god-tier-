#!/usr/bin/env python3
"""Zerlegt assets/sprites/boss_sheet.png: Magenta weg, je Boss ein Streifen mit festem Fusspunkt (unten Mitte)
und eine animierte Vorschau. Aufruf im Ordner games/neongruft: python3 tools/boss_pipeline.py [AUSGABEORDNER, sonst assets/sprites/boss]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'sprites'

def keyed(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (r > 205) & (b > 205) & (g < 40)                              # Magenta samt JPEG-Rauschen; Rosa hat viel weniger Blau
    near = bg.copy()
    for dy in (-2, -1, 0, 1, 2):
        for dx in (-2, -1, 0, 1, 2):
            near |= np.roll(np.roll(bg, dy, 0), dx, 1)
    fringe = near & ~bg & (np.minimum(r, b) - g > 45) & (r > 110) & (b > 110) & (b > 0.8 * r)  # Saum am Rand
    a[..., 3] = np.where(bg | fringe, 0, 255)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')

def recolor(img, hue):
    """Faerbt alles Rote auf den Farbton hue (0 bis 255) um, Weiss und Schatten bleiben."""
    c = np.array(img.convert('RGB').convert('HSV')).astype(int)
    red = (c[..., 1] > 110) & ((c[..., 0] < 14) | (c[..., 0] > 235))
    c[..., 0] = np.where(red, hue, c[..., 0]); c[..., 2] = np.where(red, np.minimum(255, c[..., 2] * 115 // 100), c[..., 2])
    out = Image.fromarray(c.astype(np.uint8), 'HSV').convert('RGB'); out.putalpha(img.getchannel('A'))
    return out

def frames_of(sheet, row, cols, rows, first=0, count=None):
    w, h = sheet.width // cols, sheet.height // rows
    cells = [sheet.crop((c * w, row * h, (c + 1) * w, (row + 1) * h)) for c in range(first, first + (count or cols))]
    cut = [c.crop(c.getchannel('A').point(lambda v: 255 if v > 127 else 0).getbbox()) for c in cells]
    fw, fh = max(c.width for c in cut) + 4, max(c.height for c in cut) + 4
    out = []
    for c in cut:                                                       # alle stehen unten Mitte
        f = Image.new('RGBA', (fw, fh)); f.paste(c, ((fw - c.width) // 2, fh - 2 - c.height)); out.append(f)
    return out

def check(frames):
    left = sum(int((((a := np.array(f).astype(int))[..., 3] > 0) & (a[..., 0] > 205) & (a[..., 2] > 205) & (a[..., 1] < 40)).sum()) for f in frames)
    feet = {f.getchannel('A').getbbox()[3] for f in frames}
    diff = min(int((np.array(x) != np.array(y)).any(-1).sum()) for i, x in enumerate(frames) for y in frames[:i])
    return left, feet, diff

def main(out):
    meta = json.loads((SRC / 'bosses.json').read_text(encoding='utf-8'))
    out.mkdir(parents=True, exist_ok=True)
    sheets = {}
    atlas = {}
    for b in meta['bosses']:
        name = b.get('sheet', meta['sheet'])
        sheet = sheets[name] = sheets.get(name) or keyed(SRC / name)
        fr = frames_of(sheet, b['row'], meta['grid']['columns'], meta['grid']['rows'])
        w, h = fr[0].size
        strip = Image.new('RGBA', (w * len(fr), h))
        for i, f in enumerate(fr):
            strip.paste(f, (i * w, 0))
        strip.quantize(128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(out / f"{b['id']}.png", optimize=True)
        atlas[b['id']] = {'frameWidth': w, 'frameHeight': h, 'frames': [[i * w, 0] for i in range(len(fr))]}
        left, feet, diff = check(fr)
        print(f"{b['id']}: {w}x{h}, Magenta-Reste {left}, Fusszeilen {sorted(feet)}, kleinster Bildunterschied {diff} Pixel")
    heroes = out.parent / 'hero' if out.name == 'boss' else out / 'hero'
    heroes.mkdir(parents=True, exist_ok=True)
    for h in meta.get('heroes', []):                                     # je Figur 4 Bilder: stehen, blinzeln, fliegen, landen
        sheet = sheets[h['sheet']] = sheets.get(h['sheet']) or keyed(SRC / h['sheet'])
        fr = frames_of(sheet, h['row'], meta['grid']['columns'], meta['grid']['rows'], h['col'], 4)
        w, hh = fr[0].size
        strip = Image.new('RGBA', (w * 4, hh))
        for i, f in enumerate(fr):
            strip.paste(f, (i * w, 0))
        if 'hue' in h:
            strip = recolor(strip, h['hue'])
        strip.quantize(128, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(heroes / f"{h['id']}.png", optimize=True)
        left, feet, diff = check(fr)
        print(f"{h['id']}: {w}x{hh}, Magenta-Reste {left}, Fusszeilen {sorted(feet)}")
    (out / 'frames.json').write_text(json.dumps(atlas, indent=1), encoding='utf-8')

if __name__ == '__main__':
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else SRC / 'boss')
