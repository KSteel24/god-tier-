#!/usr/bin/env python3
"""Zerlegt assets/sprites/boss_sheet.png: Magenta weg, je Boss ein Streifen mit festem Fusspunkt (unten Mitte)
und eine animierte Vorschau. Aufruf im Ordner games/neongruft: python3 tools/boss_pipeline.py [AUSGABEORDNER]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets' / 'sprites'

def keyed(path):
    a = np.array(Image.open(path).convert('RGBA')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    bg = (np.minimum(r, b) - g > 90) & (b > 150) & (r > 170)          # Magenta samt JPEG-Rauschen
    near = bg.copy()
    for dy in (-2, -1, 0, 1, 2):
        for dx in (-2, -1, 0, 1, 2):
            near |= np.roll(np.roll(bg, dy, 0), dx, 1)
    fringe = near & ~bg & (np.minimum(r, b) - g > 45) & (r > 110) & (b > 110)  # rosa Saum am Rand
    a[..., 3] = np.where(bg | fringe, 0, 255)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')

def frames_of(sheet, row, cols, rows):
    w, h = sheet.width // cols, sheet.height // rows
    cells = [sheet.crop((c * w, row * h, (c + 1) * w, (row + 1) * h)) for c in range(cols)]
    cut = [c.crop(c.getchannel('A').point(lambda v: 255 if v > 127 else 0).getbbox()) for c in cells]
    fw, fh = max(c.width for c in cut) + 4, max(c.height for c in cut) + 4
    out = []
    for c in cut:                                                       # alle stehen unten Mitte
        f = Image.new('RGBA', (fw, fh)); f.paste(c, ((fw - c.width) // 2, fh - 2 - c.height)); out.append(f)
    return out

def check(frames):
    left = sum(int((((a := np.array(f).astype(int))[..., 3] > 0) & (np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 90) & (a[..., 2] > 150) & (a[..., 0] > 170)).sum()) for f in frames)
    feet = {f.getchannel('A').getbbox()[3] for f in frames}
    diff = min(int((np.array(x) != np.array(y)).any(-1).sum()) for i, x in enumerate(frames) for y in frames[:i])
    return left, feet, diff

def main(out):
    meta = json.loads((SRC / 'bosses.json').read_text(encoding='utf-8'))
    out.mkdir(parents=True, exist_ok=True)
    sheet = keyed(SRC / meta['sheet'])
    atlas = {}
    for b in meta['bosses']:
        fr = frames_of(sheet, b['row'], meta['grid']['columns'], meta['grid']['rows'])
        w, h = fr[0].size
        strip = Image.new('RGBA', (w * len(fr), h))
        for i, f in enumerate(fr):
            strip.paste(f, (i * w, 0))
        strip.save(out / f"{b['id']}_sheet.png", optimize=True)
        atlas[b['id']] = {'frameWidth': w, 'frameHeight': h, 'frames': [[i * w, 0] for i in range(len(fr))]}
        left, feet, diff = check(fr)
        print(f"{b['id']}: {w}x{h}, Magenta-Reste {left}, Fusszeilen {sorted(feet)}, kleinster Bildunterschied {diff} Pixel")
    (out / 'frames.json').write_text(json.dumps(atlas, indent=1), encoding='utf-8')

if __name__ == '__main__':
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else SRC / 'out')
