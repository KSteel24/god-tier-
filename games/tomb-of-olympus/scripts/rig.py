"""Heldenkoerper fuer pack-sheet.py: Kopf und Waffe aus dem gemalten Quellbild, der Koerper aus Gelenkpunkten.

Alle Masse in Bildpunkten des Spiels (32 = eine Kachel), Ursprung = Huefte, x nach vorn (rechts), y nach unten.
Gemalt wird achtfach vergroessert, pack-sheet.py verkleinert auf das Raster und zieht den Umriss.
"""
import math
from PIL import Image, ImageDraw

SIZE, Z = 96, 8
LINE = (34, 16, 14)
# Farbrampen: Schatten, Mitte, Licht
SKIN = ((134, 76, 44), (206, 138, 84), (246, 196, 138))
GOLD = ((120, 70, 22), (204, 142, 48), (250, 212, 112))
WHITE = ((146, 132, 120), (222, 212, 192), (255, 252, 238))
RED = ((92, 16, 32), (176, 34, 56), (228, 78, 88))
TEAL = ((20, 58, 78), (42, 118, 142), (112, 206, 220))
GREEN = ((28, 78, 38), (74, 150, 62), (164, 222, 96))
DUSK = ((46, 34, 60), (92, 74, 112), (156, 132, 176))
FLAME = ((62, 14, 126), (146, 50, 220), (226, 130, 255))
FUR = ((88, 46, 16), (156, 92, 36), (214, 150, 74))
WOOD = ((84, 44, 22), (142, 86, 44), (196, 134, 78))

# head: Umriss im Quellbild, Halspunkt, Massstab, dunkle Flaeche hinter offenen Visieren
HEROES = {
    'ares': dict(head=[(44, 0), (112, 0), (110, 40), (104, 76), (97, 79), (95, 60), (88, 60), (87, 77), (76, 78), (62, 67), (53, 58), (54, 48), (44, 46)], neck=(79, 72), k=.29,
                 visor=[(72, 44), (105, 44), (102, 74), (84, 75)], torso=GOLD, skirt=RED, legs=SKIN, boots=GOLD, arms=SKIN, cape=RED, weapon='spear'),
    'poseidon': dict(head=[(70, 0), (122, 0), (119, 60), (113, 80), (101, 93), (88, 93), (76, 84), (62, 72), (56, 62), (45, 56), (45, 44), (54, 40), (54, 20)], neck=(92, 82), k=.265,
                     torso=SKIN, skirt=TEAL, legs=TEAL, boots=GOLD, arms=SKIN, cape=TEAL, weapon='trident'),
    'athena': dict(head=[(14, 42), (19, 10), (40, 0), (76, 0), (66, 20), (80, 40), (79, 60), (76, 77), (66, 77), (62, 74), (52, 78), (40, 73), (30, 64), (24, 52), (24, 43)], neck=(53, 71), k=.29,
                   visor=[(38, 43), (76, 43), (73, 75), (50, 76)], torso=GOLD, skirt=WHITE, legs=SKIN, boots=GOLD, arms=SKIN, cape=None, weapon='shield'),
    'hermes': dict(head=[(7, 0), (42, 10), (54, 0), (64, 0), (88, 18), (84, 62), (76, 71), (56, 71), (46, 67), (31, 60), (28, 40), (7, 22)], neck=(60, 65), k=.32,
                   torso=WHITE, skirt=WHITE, legs=SKIN, boots=GOLD, arms=SKIN, cape=None, weapon=None),
    'medusa': dict(head=[(34, 28), (50, 5), (110, 0), (156, 20), (156, 70), (128, 67), (124, 73), (110, 79), (98, 73), (87, 64), (84, 58), (50, 68), (47, 60), (62, 56), (40, 56), (40, 46), (60, 46), (34, 40)], neck=(106, 73), k=.28,
                   torso=GREEN, skirt=GOLD, legs=None, boots=None, arms=SKIN, cape=None, weapon=None),
    'zeus': dict(head=[(28, 20), (40, 5), (72, 0), (97, 8), (95, 32), (91, 60), (84, 73), (72, 78), (60, 74), (46, 67), (36, 60), (28, 45)], neck=(64, 69), k=.3,
                 torso=WHITE, skirt=WHITE, legs=SKIN, boots=WOOD, arms=SKIN, cape=TEAL, weapon='bolt'),
    'hades': dict(head=[(80, 0), (152, 0), (152, 38), (142, 42), (142, 62), (132, 68), (131, 78), (110, 78), (108, 67), (98, 63), (88, 54), (87, 42), (80, 30)], neck=(116, 69), k=.29,
                  torso=DUSK, skirt=DUSK, legs=DUSK, boots=FLAME, arms=DUSK, cape=FLAME, weapon=None),
    'hercules': dict(head=[(7, 30), (20, 5), (50, 0), (84, 8), (89, 40), (82, 70), (72, 79), (56, 79), (44, 68), (30, 62), (12, 68), (7, 50)], neck=(59, 71), k=.29,
                     torso=SKIN, skirt=FUR, legs=SKIN, boots=WOOD, arms=SKIN, cape=FUR, weapon='club'),
}
# Pose: Buendigkeit (x, y) in der Zelle, siehe pack-sheet.py
POSES = {'stand': (None, 1), 'squat': (None, 1), 'cling': (1, 1), 'brace': (1, 1), 'hang': (None, -1), 'tuck': (None, -1), 'dash': (0, 0), 'up': (None, 0), 'down': (None, 0)}
# lean: Rumpf in Grad nach vorn; tilt: Kopf; Arme ab Schulter, Beine ab Huefte (Knie, Fuss), Fussrichtung in Grad;
# grip: Hand und Winkel der Waffe; cape, tail (Medusa): Punkte ab Nacken bzw. Huefte
JOINTS = {
    'stand': dict(lean=0, tilt=0, back=((-3, 4.5), (-2.5, 9)), front=((4, 3), (7.5, 6)), legs=(((-1, 5), (-1.5, 10.5), 0), ((1, 5), (1.5, 10.5), 0)),
                  grip=('F', 90), cape=((-4, 8), (-5, 17)), tail=((1, 5), (4, 9), (-1, 11.5), (-8, 11), (-12, 7))),
    'squat': dict(lean=14, tilt=6, back=((-5, 1), (-9, -2)), front=((4, 5), (6, 10)), legs=(((-5.5, 1.5), (-5, 6), 0), ((5.5, 1), (4.5, 6), 0)),
                  grip=('B', 150), cape=((-8, 3), (-14, 9)), tail=((4, 3), (3, 6), (-5, 7), (-12, 6), (-15, 2))),
    'cling': dict(lean=6, tilt=-4, back=((-4, 4), (-5, 9)), front=((4, -2), (8.5, -5)), legs=(((3, 5), (6.5, 10), -60), ((6, 0), (8, 5), -70)),
                  grip=('B', 100), cape=((-4, 8), (-6, 17)), tail=((5, 4), (7, 9), (3, 13), (-3, 13), (-6, 9))),
    'brace': dict(lean=20, tilt=8, back=((-6, 0), (-10, 3)), front=((3, -3), (5.5, -6)), legs=(((5, 1), (6, 7), -70), ((6, -3), (7, 2), -70)),
                  grip=('B', 130), cape=((-9, 2), (-17, 3)), tail=((6, 2), (6, 7), (0, 9), (-7, 8), (-10, 4))),
    'hang': dict(lean=0, tilt=-6, back=((-7, -7), (-7.5, -20)), front=((7, -7), (7.5, -20)), legs=(((-1, 5), (-2.5, 10), 40), ((2, 5), (0, 9.5), 40)),
                 grip=('B', 60), cape=((-4, 8), (-4, 17)), tail=((1, 6), (-3, 11), (1, 15), (-3, 18))),
    'tuck': dict(lean=0, tilt=4, back=((-8, -5), (-7.5, -18)), front=((8, -5), (7.5, -18)), legs=(((-4, 2), (-5, 7), 30), ((4.5, 1.5), (2, 6), 30)),
                 grip=('B', 60), cape=((-6, 5), (-9, 10)), tail=((4, 3), (0, 6), (-6, 5), (-9, 1))),
    'dash': dict(lean=58, tilt=12, back=((-5, 2), (-10, 0)), front=((5, 4), (11, 3)), legs=(((-6, 2), (-12.5, 3), 80), ((-1, 5.5), (-7, 7.5), 70)),
                 grip=('F', 4), cape=((-10, -3), (-21, -2)), tail=((-7, 3), (-13, 0), (-20, 4), (-27, 1))),
    'up': dict(lean=6, tilt=-14, back=((-4, 4), (-7, 8)), front=((6, -4), (9, -12)), legs=(((-1, 6), (-4.5, 11.5), 60), ((2, 6), (1, 12.5), 70)),
               grip=('F', 80), cape=((-3, 9), (-4, 21)), tail=((-1, 7), (3, 13), (-1, 18), (2, 23))),
    'down': dict(lean=-6, tilt=10, back=((-6, -4), (-9, -10)), front=((6, -3), (10, -8)), legs=(((-1, 6), (-1.5, 12.5), 20), ((5, 2.5), (4, 8.5), 20)),
                 grip=('F', 70), cape=((-6, -8), (-8, -18)), tail=((2, 6), (-3, 10), (-9, 6), (-13, -1))),
}


def draw(src, name, pose):
    h, j = HEROES[name], JOINTS[pose]
    im = Image.new('RGBA', (SIZE * Z, SIZE * Z))
    d = ImageDraw.Draw(im)
    a = math.radians(j['lean'])

    def body(x, y):  # Punkt am Rumpf, mitgeneigt
        return x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)

    def spot(p):
        return (p[0] + SIZE / 2) * Z, (p[1] + SIZE / 2) * Z

    def dots(points, widths, color, ox=0, oy=0, f=1.0, grow=0.0):
        for n in range(len(points) - 1):
            (x0, y0), (x1, y1) = points[n], points[n + 1]
            steps = max(2, int(math.hypot(x1 - x0, y1 - y0) * 5))
            for t in range(steps + 1):
                q = t / steps
                w = widths[n] + (widths[n + 1] - widths[n]) * q
                x, y = spot((x0 + (x1 - x0) * q + ox * w, y0 + (y1 - y0) * q + oy * w))
                w = (w * f + grow) * Z
                d.ellipse((x - w, y - w, x + w, y + w), fill=color)

    def limb(points, widths, ramp):  # Trennlinie, Schatten, Mitte, Licht von oben links
        dots(points, widths, LINE, grow=.65)
        dots(points, widths, ramp[0])
        dots(points, widths, ramp[1], -.16, -.18, .8)
        dots(points, widths, ramp[2], -.36, -.38, .34)

    def add(p, q):
        return p[0] + q[0], p[1] + q[1]

    def stick(part, pivot, k, turn, at):  # Ausschnitt des Quellbilds an einen Punkt setzen
        cut = Image.new('RGBA', src.size)
        shape = Image.new('L', src.size)
        ImageDraw.Draw(shape).polygon(part, fill=255)
        cut.paste(src, (0, 0), shape)
        c, s = math.cos(math.radians(turn)) / (k * Z), math.sin(math.radians(turn)) / (k * Z)
        x, y = spot(at)
        m = (c, -s, pivot[0] - c * x + s * y, s, c, pivot[1] - s * x - c * y)
        im.alpha_composite(cut.convert('RGBa').transform(im.size, Image.AFFINE, m, Image.BICUBIC).convert('RGBA'))

    neck, hip = body(.5, -9.5), (0, 0)
    shoulder = {'B': body(-3.6, -7.6), 'F': body(3.6, -7.6)}
    arm = {'B': [shoulder['B']] + [add(shoulder['B'], p) for p in j['back']], 'F': [shoulder['F']] + [add(shoulder['F'], p) for p in j['front']]}
    high = pose in ('hang', 'tuck')  # beide Haende an der Decke, Waffe auf dem Ruecken
    hand, turn = body(-3, -3) if high else arm[j['grip'][0]][2], j['grip'][1]

    def weapon():
        kind, t = h['weapon'], math.radians(turn)
        along = lambda v: (hand[0] + math.cos(t) * v, hand[1] - math.sin(t) * v)
        if kind in ('spear', 'trident'):
            limb([along(-13), along(12)], [.75, .75], WOOD if kind == 'spear' else TEAL)
            if kind == 'spear':
                limb([along(12), along(14), along(19)], [.9, 2, .2], WHITE)
            else:
                side = lambda v, o: (along(v)[0] + math.sin(t) * o, along(v)[1] + math.cos(t) * o)
                limb([side(18, -4), side(13, -3.6), side(12, 0), side(13, 3.6), side(18, 4)], [.5, .9, 1, .9, .5], TEAL)
                limb([along(12), along(20)], [.9, .5], TEAL)
        elif kind == 'shield':
            stick([(74, 60), (84, 52), (102, 52), (110, 70), (110, 100), (100, 111), (84, 111), (74, 95)], (92, 82), .27, 0, add(hand, (1, -1)))
        elif kind == 'bolt':
            stick([(88, 92), (89, 64), (98, 58), (98, 24), (124, 6), (124, 36), (112, 50), (114, 66)], (104, 52), .25, 90 - turn, hand)
        elif kind == 'club':
            limb([along(-2), along(5), along(11), along(15)], [1.1, 1.5, 3, 2.6], WOOD)

    def draw_arm(side):
        limb(arm[side], [2.1, 1.8, 1.7], h['arms'])
        if name in ('ares', 'athena'):
            limb([shoulder[side], add(shoulder[side], (0, .6))], [2.5, 2.3], GOLD)
        if name in ('hermes', 'zeus', 'hercules', 'poseidon'):  # Armreif
            e, f = arm[side][1], arm[side][2]
            limb([(e[0] + (f[0] - e[0]) * .55, e[1] + (f[1] - e[1]) * .55), (e[0] + (f[0] - e[0]) * .7, e[1] + (f[1] - e[1]) * .7)], [1.9, 1.9], GOLD)

    def draw_leg(n):
        knee, foot, toe = j['legs'][n]
        top = body(-2.3 if n == 0 else 2.3, 1.5)
        knee, foot = add(top, knee), add(top, foot)
        limb([top, knee, foot], [2.6, 2.1, 1.7], h['legs'])
        t = math.radians(toe)
        shin = ((knee[0] + foot[0]) / 2, (knee[1] + foot[1]) / 2)
        if name == 'hermes':  # Fluegelschuhe
            limb([foot, add(foot, (-3, -2.5)), add(foot, (-4.5, -5.5))], [1.1, 1.2, .3], WHITE)
        limb([shin, foot, (foot[0] + math.cos(t) * 2.8, foot[1] + math.sin(t) * 2.8)], [1.9, 2, 1.5], h['boots'])

    if h['cape']:
        c = [add(neck, (-1, 2))] + [add(neck, p) for p in j['cape']]
        limb(c, [3.4, 5, 5.4 if name != 'hades' else 3], h['cape'])
        for o in (-2.2, 1.6):  # Falten
            dots([add(c[1], (o, 0)), add(c[2], (o * 1.3, 1))], [.45, .6], h['cape'][0])
        if name == 'hades':  # lodernder Saum
            vx, vy = c[2][0] - c[1][0], c[2][1] - c[1][1]
            for o, l in ((-.45, .55), (.45, .75), (0, .95)):
                tip = (c[2][0] + vx * l * .6 - vy * o, c[2][1] + vy * l * .6 + vx * o)
                limb([c[1], c[2], tip], [2.6, 2.2, .3], FLAME)
    if j['grip'][0] == 'B' and h['weapon']:
        weapon()
    draw_arm('B')
    if high:
        draw_arm('F')
    if h['legs']:
        draw_leg(0)
        draw_leg(1)
    else:
        limb([hip] + list(j['tail']), [4, 3.7, 3.2, 2.7, 1.9, .5][:len(j['tail'])] + [.5], GREEN)
    # Rumpf, Schurz, Guertel
    limb([body(0, -6.5), body(0, -3), body(0, .5)], [4.9, 4.3, 3.7], h['torso'])
    if name in ('ares', 'athena'):
        dots([body(-3, -4.4), body(0, -3.4), body(3, -4.4)], [.4, .4, .4], GOLD[0])
    if name in ('poseidon', 'hercules'):
        dots([body(0, -6), body(0, -1)], [.35, .3], SKIN[0])
        dots([body(-3, -4), body(0, -3.6), body(3, -4)], [.35, .35, .35], SKIN[0])
    if name in ('hercules', 'zeus'):  # Schulterriemen
        limb([body(-3.6, -8), body(3, -1)], [1, 1], FUR if name == 'hercules' else GOLD)
    if name == 'hades':
        limb([body(0, -7), body(0, -3)], [1.1, .5], FLAME)
    if h['legs']:
        hem = [body(-4, 0), body(4, 0), body(6, 5.2), body(2, 6.2), body(-2, 6.2), body(-6, 5.2)]
        cx, cy = body(0, 3)
        d.polygon([spot((cx + (x - cx) * 1.13, cy + (y - cy) * 1.13)) for x, y in hem], fill=LINE)
        d.polygon([spot(p) for p in hem], fill=h['skirt'][1])
        d.polygon([spot(p) for p in (body(-4, 0), body(-1.4, 0), body(-2.6, 5.9), body(-5.6, 5))], fill=h['skirt'][2])
        d.polygon([spot(p) for p in (body(2.2, 0), body(4, 0), body(6, 5.2), body(3.4, 5.8))], fill=h['skirt'][0])
        dots([body(.4, 1), body(.4, 5.8)], [.35, .45], h['skirt'][0])
    limb([body(-3.6, .2), body(3.6, .2)], [1, 1], GOLD if h['torso'] is not GOLD else RED if name == 'ares' else WOOD)
    # Kopf
    if h.get('visor'):
        c, s, k = math.cos(math.radians(-j['tilt'])), math.sin(math.radians(-j['tilt'])), h['k']
        d.polygon([spot((neck[0] + (c * (x - h['neck'][0]) + s * (y - h['neck'][1])) * k, neck[1] + (-s * (x - h['neck'][0]) + c * (y - h['neck'][1])) * k)) for x, y in h['visor']], fill=LINE)
    shield = h['weapon'] == 'shield'
    if not high:  # Arm und Waffe hinter dem Kinn, damit das Gesicht frei bleibt
        if j['grip'][0] == 'F' and h['weapon'] and not shield:
            weapon()
        draw_arm('F')
    stick(h['head'], h['neck'], h['k'], -j['tilt'], neck)
    if j['grip'][0] == 'F' and shield:
        weapon()
    return im
