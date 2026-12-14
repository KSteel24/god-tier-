#!/usr/bin/env python3
"""Erzeugt die iOS-Startbilder (Orange mit N-Zeichen) und gibt die <link>-Zeilen aus. Aufruf: python3 tools/make-splash.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "splash"
SIG, INK = (255, 74, 28), (17, 17, 17)
# (Breite pt, Höhe pt, Pixelverhältnis): iPhones im Hochformat
DEVICES = [
    (440, 956, 3), (402, 874, 3), (430, 932, 3), (393, 852, 3), (428, 926, 3),
    (390, 844, 3), (375, 812, 3), (414, 896, 3), (414, 896, 2), (360, 780, 3), (375, 667, 2),
]


def render(w, h):
    img = Image.new("RGB", (w, h), SIG)
    d = ImageDraw.Draw(img)
    u = min(w, h) * 0.30 / 560  # N ist 560 Einheiten breit, 470 hoch
    ox, oy = w / 2 - 280 * u, h / 2 - 235 * u
    p = lambda x, y: (ox + (x - 232) * u, oy + (y - 170) * u)
    d.rectangle([*p(232, 170), *p(372, 640)], fill=INK)
    d.rectangle([*p(652, 170), *p(792, 640)], fill=INK)
    d.polygon([p(232, 170), p(372, 170), p(792, 640), p(652, 640)], fill=INK)
    return img


OUT.mkdir(exist_ok=True)
for w, h, r in DEVICES:
    name = f"{w * r}x{h * r}.png"
    render(w * r, h * r).save(OUT / name, optimize=True)
    media = f"(device-width: {w}px) and (device-height: {h}px) and (-webkit-device-pixel-ratio: {r}) and (orientation: portrait)"
    print(f'<link rel="apple-touch-startup-image" media="{media}" href="splash/{name}">')
