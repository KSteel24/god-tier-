#!/usr/bin/env python3
"""Erzeugt die PNG-Icons und icon.svg im Register-Look (Orange, Ink, Papier). Aufruf: python3 tools/make-icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent
SIG, INK, PAPER = (255, 74, 28), (17, 17, 17), (247, 247, 244)
S = 1024


def draw(scale=1.0, rounded=True):
    """Zeichnet die Komposition auf 1024 px; scale < 1 für die Sicherheitszone (maskable)."""
    base = Image.new("RGBA", (S, S), SIG + (255,))
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    # N aus zwei Balken und einer Diagonale
    d.rectangle([232, 170, 372, 640], fill=INK)
    d.rectangle([652, 170, 792, 640], fill=INK)
    d.polygon([(232, 170), (372, 170), (792, 640), (652, 640)], fill=INK)
    # Fach-Stapel: Papier-Karte mit Kontur, davor Ink-Karte
    d.rounded_rectangle([112, 690, 912, 1100], radius=56, fill=INK)
    d.rounded_rectangle([126, 704, 898, 1100], radius=44, fill=PAPER)
    d.rounded_rectangle([112, 820, 912, 1100], radius=56, fill=INK)
    if scale != 1.0:
        n = int(S * scale)
        layer = layer.resize((n, n), Image.LANCZOS)
        full = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        full.paste(layer, ((S - n) // 2, (S - n) // 2))
        layer = full
    base.alpha_composite(layer)
    if rounded:
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=224, fill=255)
        base.putalpha(mask)
    return base


def save(img, name, size):
    img.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)
    print("ok", name, size)


save(draw(rounded=True), "icon-192.png", 192)
save(draw(rounded=True), "icon-512.png", 512)
save(draw(rounded=False).convert("RGB"), "apple-touch-icon.png", 180)
save(draw(scale=0.78, rounded=False).convert("RGB"), "maskable-512.png", 512)

svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<rect width="1024" height="1024" rx="224" fill="#FF4A1C"/>
<clipPath id="c"><rect width="1024" height="1024" rx="224"/></clipPath>
<g clip-path="url(#c)">
<path d="M232 170h140l420 470H652z" fill="#111111"/>
<rect x="232" y="170" width="140" height="470" fill="#111111"/>
<rect x="652" y="170" width="140" height="470" fill="#111111"/>
<rect x="112" y="690" width="800" height="420" rx="56" fill="#111111"/>
<rect x="126" y="704" width="772" height="420" rx="44" fill="#F7F7F4"/>
<rect x="112" y="820" width="800" height="300" rx="56" fill="#111111"/>
</g>
</svg>
"""
(OUT / "icon.svg").write_text(svg)
print("ok icon.svg")
