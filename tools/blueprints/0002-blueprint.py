#!/usr/bin/env python3
"""Specimen 0002 blueprint, 16 x 20 in at 1:1 (100 units = 1 inch). Writes bp.html (SVG)."""
import math
W, H = 1600, 2000
INK, ACC, BG, FILL, FILL2, SOFT = '#232323', '#C4532A', '#E9E8E4', '#E3E2DD', '#D7D6D1', '#7A7A76'
F = '../fonts'
out = []
def add(s): out.append(s)

def rect(x, y, w, h, r=0, fill=FILL, sw=2, dash=None, stroke=INK):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>'
def circ(cx, cy, r, fill=FILL, sw=2, dash=None, stroke=INK):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>'
def line(pts, sw=1.7, stroke=INK, fill='none'):
    d = 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts)
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="miter"/>'
def text(x, y, s, size=15, fill=INK, anchor='start', weight=400, ls=2.6, fam='Mono', italic=False):
    st = ' font-style="italic"' if italic else ''
    return f'<text x="{x:.1f}" y="{y:.1f}" font-family="{fam}" font-size="{size}" font-weight="{weight}" letter-spacing="{ls}" fill="{fill}" text-anchor="{anchor}"{st}>{s}</text>'
def screw(x, y, r=5): return circ(x, y, r, fill=BG, sw=1.5)

# ---------------- part drawings (local coords, w x h) ----------------
def p_faceplate(w, h):
    g = [rect(0, 0, w, h, 14)]
    cx, cy, r = w * .385, h * .51, h * .465
    g.append(f'<path d="M14 {cy-14:.1f} H{cx-r+6:.1f} V{cy+14:.1f} H14 Z" fill="{BG}" stroke="{INK}" stroke-width="2"/>')
    g.append(circ(cx, cy, r, fill=BG))
    g.append(rect(w * .8, h * .86, w * .2 - 14, h * .14 - 2, 0, fill=BG, sw=0))
    g.append(line([(w * .8, h), (w * .8, h * .86), (w, h * .86)], sw=2))
    g.append(rect(18, 18, 26, 30, 2, fill=FILL2, sw=1.4))
    g.append(screw(w * .935, h * .74))
    return g
def p_front(w, h):  # landscape: grip on the left
    g = [rect(0, 0, w, h, 16)]
    g.append(rect(6, 8, w * .29, h - 16, 14, fill=FILL2))
    for i in range(7): g.append(line([(18 + i * 15, 22), (18 + i * 15, h - 22)], sw=1, stroke=SOFT))
    cx, cy = w * .58, h * .5
    g += [circ(cx, cy, h * .41, fill=BG), circ(cx, cy, h * .41 - 11, fill='none', sw=1.4, dash='5 5')]
    g.append(rect(w * .9, h * .44, 26, 32, 4, fill=FILL2, sw=1.6))
    for (x, y) in [(w * .4, 18), (w * .95, 18), (w * .4, h - 18), (w * .95, h - 18)]: g.append(screw(x, y))
    return g
def p_rear(w, h):
    g = [rect(0, 0, w, h, 16)]
    g.append(rect(w * .06, h * .12, w * .56, h * .76, 4, fill=BG))
    g.append(rect(w * .72, 0, w * .2, h * .12, 6, fill=FILL2, sw=1.6))
    for i in range(4): g.append(rect(w * .68 + i * 26, h * .18, 16, 22, 2, fill=BG, sw=1.5))
    cx, cy = w * .79, h * .55
    g += [circ(cx, cy, 42, fill=BG), circ(cx, cy, 16, fill=FILL)]
    for a in range(0, 360, 90): g.append(line([(cx + 20 * math.cos(math.radians(a + 45)), cy + 20 * math.sin(math.radians(a + 45))), (cx + 40 * math.cos(math.radians(a + 45)), cy + 40 * math.sin(math.radians(a + 45)))], sw=1.3))
    for i in range(8): g.append(circ(w * .79 + 12 * math.cos(i * math.pi / 4), h * .86 + 12 * math.sin(i * math.pi / 4), 2.2, fill=INK, sw=0))
    g.append(circ(w * .93, h * .84, 15, fill=BG))
    g.append(rect(w * .955, h * .38, 9, 30, 2, fill=BG, sw=1.4)); g.append(rect(w * .955, h * .52, 9, 30, 2, fill=BG, sw=1.4))
    return g
def p_chassis(w, h):
    g = [rect(0, 0, w, h, 6)]
    g.append(rect(w * .3, h * .11, w * .66, h * .79, 4, fill=BG))
    g.append(rect(6, 6, w * .27, h - 12, 3, fill=FILL2, sw=1.6))
    for i in range(9): g.append(line([(14, 22 + i * (h - 44) / 8), (w * .27 - 2, 22 + i * (h - 44) / 8)], sw=1, stroke=SOFT))
    g.append(circ(w * .63, h * .5, h * .33, fill='none', dash='6 6', sw=1.4))
    for (x, y) in [(w * .31, h * .06), (w * .62, h * .06), (w * .97, h * .5), (w * .62, h * .95)]: g.append(screw(x, y))
    return g
def p_topdeck(w, h):
    g = [rect(0, 0, w, h, 12)]
    g.append(rect(8, 12, w * .23, h - 24, 6, fill=FILL2, sw=1.6))
    g.append(rect(w * .31, h * .3, w * .21, h * .5, 2, fill=BG, sw=1.6))
    for i in range(4): g.append(line([(w * .33, h * .38 + i * 12), (w * .5, h * .38 + i * 12)], sw=1, stroke=SOFT))
    g += [circ(w * .66, h * .55, 36, fill=BG), circ(w * .66, h * .55, 20, fill=FILL)]
    g += [circ(w * .83, h * .32, 22, fill=BG), circ(w * .93, h * .55, 17, fill=BG)]
    return g
def p_sensor(w, h):
    g = [rect(0, 0, w, h, 4)]
    g.append(rect(w * .25, -14, w * .5, 22, 2, fill=FILL2, sw=1.6))
    g.append(rect(w * .2, h * .25, w * .6, h * .55, 4, fill=FILL2))
    g.append(rect(w * .3, h * .34, w * .4, h * .37, 2, fill='#BFC3C6', sw=1.6))
    for (x, y) in [(16, 16), (w - 16, 16), (16, h - 16), (w - 16, h - 16)]: g.append(rect(x - 9, y - 9, 18, 18, 2, fill=FILL2, sw=1.4)); g.append(screw(x, y, 3.5))
    return g
def p_lcd(w, h):
    return [rect(0, 0, w, h, 3), rect(10, 10, w - 20, h - 40, 2, fill='#D2D4D5'),
            line([(10, 10), (w - 10, h - 30)], sw=1, stroke=SOFT), line([(w - 10, 10), (10, h - 30)], sw=1, stroke=SOFT),
            rect(w * .3, h - 22, w * .4, 22, 2, fill=FILL2, sw=1.5)]
def p_main(w, h):
    g = [rect(0, 0, w, h, 4)]
    g.append(rect(12, 10, w * .7, h * .3, 3, fill=BG, sw=1.6)); g.append(text(18, 10 + h * .17, 'SD', 11, SOFT, ls=2))
    g.append(rect(16, h * .48, 44, 44, 2, fill=FILL2, sw=1.5)); g.append(rect(70, h * .48, 30, 30, 2, fill=FILL2, sw=1.5))
    g.append(rect(w - 14, h * .45, 14, 34, 2, fill=FILL2, sw=1.5))
    for i in range(5): g.append(rect(16 + i * 24, h - 26, 16, 12, 1, fill=BG, sw=1.2))
    return g
def p_power(w, h):
    g = [f'<path d="M0 22 H{w*.35:.1f} V0 H{w:.1f} V{h:.1f} H0 Z" fill="{FILL}" stroke="{INK}" stroke-width="2"/>']
    g += [circ(w * .5, h * .4, 26, fill=FILL2), circ(w * .5, h * .4, 18, fill='none', sw=1.2)]
    g.append(rect(w * .2, h * .74, w * .6, 14, 2, fill=BG, sw=1.4)); g.append(screw(w * .82, 18)); g.append(screw(16, h - 16))
    return g
def p_portboard(w, h): return [rect(0, 0, w, h, 3), rect(w * .2, 6, w * .6, 22, 2, fill=BG, sw=1.5), rect(w * .3, h - 18, w * .4, 12, 1, fill=FILL2, sw=1.2)]
def p_dial(w, h):
    r = w / 2; g = [circ(r, r, r)]
    for i in range(36): a = i * math.pi / 18; g.append(line([(r + (r - 7) * math.cos(a), r + (r - 7) * math.sin(a)), (r + r * math.cos(a), r + r * math.sin(a))], sw=1, stroke=SOFT))
    g.append(circ(r, r, r * .5, fill=FILL2, sw=1.5)); return g
def p_pad(w, h):
    g = []
    for i in range(4): g.append(rect(i * 30, 0, 24, 22, 4, fill=FILL))
    g += [circ(62, 78, 48), circ(62, 78, 17, fill=FILL2)]
    for a in (45, 135, 225, 315): g.append(line([(62 + 20 * math.cos(math.radians(a)), 78 + 20 * math.sin(math.radians(a))), (62 + 46 * math.cos(math.radians(a)), 78 + 46 * math.sin(math.radians(a)))], sw=1.3))
    g += [rect(w - 30, 40, 26, 22, 4), rect(w - 30, 70, 26, 22, 4)]
    return g
def p_buttons(w, h):
    return [circ(25, h / 2, 22), circ(25, h / 2, 12, fill=FILL2, sw=1.4), circ(80, h / 2, 18), circ(80, h / 2, 7, fill=ACC, sw=0),
            f'<path d="M{w-46} {h/2-14} H{w-6} V{h/2+14} H{w-30} L{w-46} {h/2} Z" fill="{FILL}" stroke="{INK}" stroke-width="2"/>']
def p_portdoor(w, h): return [rect(0, 0, w, h * .72, 6), rect(w * .15, h * .72, 18, h * .28, 0), rect(w * .7, h * .72, 18, h * .28, 0), rect(10, 10, w - 20, 14, 2, fill=FILL2, sw=1.2)]
def p_battdoor(w, h): return [rect(0, 0, w, h * .78, 8), rect(w * .2, h * .78, w * .6, h * .22, 3, fill=FILL2), rect(w * .4, -8, w * .2, 16, 3, fill=FILL2, sw=1.6), rect(w * .66, h * .2, w * .24, h * .3, 2, fill=BG, sw=1.4)]
def p_battery(w, h):
    g = [rect(0, 0, w, h, 10)]
    for i in range(3): g.append(rect(w * .2 + i * w * .22, -6, w * .14, 12, 1, fill=FILL2, sw=1.4))
    g.append(rect(16, 40, w - 32, h - 64, 4, fill=BG, sw=1.4))
    for i in range(6): g.append(line([(28, 64 + i * 22), (w - 28 - (i % 3) * 18, 64 + i * 22)], sw=1, stroke=SOFT))
    g.append(text(w / 2, h - 32, '7.4 V', 11, SOFT, 'middle', ls=2)); return g
def p_caps(w, h):
    g = []
    for i in range(2):
        x = i * (w / 2 + 2)
        g.append(rect(x, 0, w / 2 - 2, h, 10)); g.append(line([(x + 6, 16), (x + w / 2 - 8, 16)], sw=1.2, stroke=SOFT)); g.append(line([(x + 6, h - 16), (x + w / 2 - 8, h - 16)], sw=1.2, stroke=SOFT))
    return g
def p_shutter(w, h):
    g = [f'<path d="M14 0 H{w-14} V{h*.18:.1f} H{w} V{h*.84:.1f} H{w-20} V{h} H20 V{h*.84:.1f} H0 V{h*.18:.1f} H14 Z" fill="{FILL}" stroke="{INK}" stroke-width="2"/>']
    cx, cy = w / 2, h * .56
    g += [circ(cx, cy, w * .4, fill=BG), circ(cx, cy, w * .4 - 12, fill='none', sw=1.3, dash='6 5')]
    g.append(rect(cx - 52, cy - 42, 104, 84, 2, fill='#9FA3A6', sw=1.8))
    for i in range(1, 4): g.append(line([(cx - 52, cy - 42 + i * 21), (cx + 52, cy - 42 + i * 21)], sw=1, stroke='#6E7275'))
    g.append(rect(w * .55, 10, 40, 30, 2, fill=FILL2, sw=1.5)); g.append(screw(26, h * .3)); g.append(screw(w - 26, h * .3))
    return g
def ring(w, inner, extra=()):
    r = w / 2; return [circ(r, r, r), circ(r, r, inner, fill=BG)] + list(extra)
def p_zoom(w, h):
    r = w / 2; g = ring(w, r - 16)
    for i in range(60): a = i * math.pi / 30; g.append(line([(r + (r - 15) * math.cos(a), r + (r - 15) * math.sin(a)), (r + (r - 4) * math.cos(a), r + (r - 4) * math.sin(a))], sw=1, stroke=SOFT))
    g += [rect(r - 14, r - (r - 16) - 4, 28, 20, 2, fill=FILL2, sw=1.5), rect(r + 46, r + 70, 22, 20, 2, fill=FILL2, sw=1.5)]
    return g
def p_mount(w, h):
    r = w / 2; g = ring(w, r - 30)
    for a in (30, 150, 270):
        aa = math.radians(a); g.append(circ(r + (r - 15) * math.cos(aa + .5), r + (r - 15) * math.sin(aa + .5), 5, fill=BG, sw=1.5))
    g.append(circ(r, r, r - 38, fill='none', sw=1.2, dash='5 5')); g.append(circ(r - (r - 14), r, 5, fill=ACC, sw=0))
    return g
def p_plate(w, h):
    r = w / 2; g = [circ(r, r, r, fill='none', sw=2), circ(r, r, r - 14, fill='none', sw=1.6)]
    for a in (60, 180, 300):
        aa = math.radians(a); x, y = r + (r - 7) * math.cos(aa), r + (r - 7) * math.sin(aa)
        g.append(f'<rect x="{x-18:.1f}" y="{y-10:.1f}" width="36" height="20" rx="2" fill="{FILL2}" stroke="{INK}" stroke-width="1.6" transform="rotate({a+90} {x:.1f} {y:.1f})"/>')
    g.append(rect(r - 18, w - 6, 36, 18, 2, fill=FILL2, sw=1.6))
    return g
def p_cap(w, h):
    r = w / 2; return [rect(-8, r - 14, 16, 28, 3, fill=FILL2, sw=1.5), rect(w - 8, r - 14, 16, 28, 3, fill=FILL2, sw=1.5), circ(r, r, r), circ(r, r, r - 12, fill='none', sw=1.4), circ(r, r, r - 30, fill=FILL2, sw=1.2, dash='4 5')]
def p_lensboard(w, h):
    r = w / 2; g = [circ(r, r, r, fill='#DCE0DA')]
    g.append(circ(r - 8, r + 4, r * .42, fill=BG)); g.append(circ(r + r * .3, r - r * .18, r * .22, fill=BG))
    for a in range(20, 340, 40): aa = math.radians(a); g.append(rect(r + (r - 22) * math.cos(aa) - 6, r + (r - 22) * math.sin(aa) - 5, 12, 10, 1, fill=FILL2, sw=1.1))
    g.append(screw(r, 14)); g.append(screw(14, r)); g.append(screw(w - 14, r))
    return g
def p_reargroup(w, h):
    r = w / 2; g = [circ(r, r, r), circ(r, r, r - 22, fill=FILL2, sw=1.6), circ(r, r, r * .46, fill='#C9CDCF', sw=1.8), circ(r, r, r * .3, fill='none', sw=1, stroke=SOFT)]
    for i in range(11):
        a = math.radians(-150 + i * 12); g.append(rect(r + (r - 34) * math.cos(a) - 4, r + (r - 34) * math.sin(a) - 6, 8, 12, 1, fill='#C9A24E', sw=1, stroke=INK))
    for a in (40, 160, 280): aa = math.radians(a); g.append(screw(r + (r - 11) * math.cos(aa), r + (r - 11) * math.sin(aa)))
    return g
def p_barrel(w, h):
    r = w / 2; g = ring(w, r - 14)
    g.append(circ(r, r, r - 26, fill='none', sw=1.2, dash='6 5'))
    for i in range(12): a = i * math.pi / 6; g.append(line([(r + (r - 14) * math.cos(a), r + (r - 14) * math.sin(a)), (r + (r - 6) * math.cos(a), r + (r - 6) * math.sin(a))], sw=1.2, stroke=SOFT))
    return g
def p_core(w, h):
    r = w / 2; g = [circ(r, r, r), circ(r, r, r - 18, fill=FILL2, sw=1.5)]
    g.append(circ(r + 30, r - 28, 52, fill='#C9CDCF', sw=1.8)); g.append(circ(r + 30, r - 28, 34, fill='none', sw=1, stroke=SOFT))
    g.append(rect(r - 90, r + 10, 60, 46, 3, fill='#D9B98B', sw=1.5)); g.append(rect(r - 20, r + 48, 50, 34, 3, fill=FILL, sw=1.5))
    g.append(rect(r - 70, r - 80, 40, 30, 3, fill=FILL, sw=1.5))
    return g

S = 100 / 94  # photo px -> plate units
def sz(px): return px * S

# name, label, drawer, w, h (units), x, y, attach side
parts = {}
def part(key, num, label, fn, w, h, x, y):
    parts[key] = dict(num=num, label=label, fn=fn, w=w, h=h, x=x, y=y)

# --- sizes from the mat photo (px at 94 px/in), shells turned to landscape ---
fw, fh = sz(440), sz(255)      # front body (grip) 4.68 x 2.71
rw, rh = sz(436), sz(268)      # rear cover
cw, ch = sz(430), sz(245)      # chassis
pw, ph = sz(430), sz(265)      # faceplate
tw, th = sz(425), sz(135)      # top deck

X0 = 410
part('front', 1, 'FRONT BODY', p_front, fw, fh, X0, 165)
part('rear', 2, 'REAR COVER', p_rear, rw, rh, X0 + fw + 44, 165)
part('face', 3, 'FACEPLATE', p_faceplate, pw, ph, X0, 482)
part('chassis', 4, 'CHASSIS', p_chassis, cw, ch, X0 + fw + 44, 490)
part('caps', 12, 'FLASH CAPS', p_caps, sz(60), sz(185), 1446, 170)
part('dial', 14, 'MODE DIAL', p_dial, sz(66), sz(66), 1452, 500)
part('portb', 11, 'PORT BOARD', p_portboard, sz(63), sz(62), 1452, 618)
part('top', 5, 'TOP DECK', p_topdeck, tw, th, X0, 812)
part('sensor', 7, 'SENSOR · IS', p_sensor, sz(232), sz(255), X0 + tw + 34, 810)
part('lcd', 8, 'LCD · 2.7 IN', p_lcd, sz(172), sz(235), X0 + tw + 34 + sz(232) + 30, 804)
part('main', 9, 'MAIN BOARD', p_main, sz(150), sz(203), 1350, 806)
part('pdoor', 17, 'PORT DOOR', p_portdoor, sz(120), sz(60), X0, 990)
part('buttons', 16, 'SHUTTER · REC', p_buttons, sz(140), sz(46), X0 + 170, 996)

# bottom block (full width)
Y4 = 1124
part('shutter', 6, 'SHUTTER UNIT', p_shutter, sz(235), sz(330), 92, Y4)
part('power', 10, 'SUB BOARD', p_power, sz(130), sz(210), 92 + sz(235) + 26, Y4 + 6)
part('batt', 13, 'BATTERY', p_battery, sz(145), sz(230), 92 + sz(235) + 26 + sz(130) + 24, Y4 + 6)
xc = 92 + sz(235) + 26 + sz(130) + 24 + sz(145) + 26
part('core', 22, 'OPTICS CORE', p_core, sz(255), sz(255), xc, Y4)
part('barrel', 21, 'OUTER BARREL', p_barrel, sz(240), sz(240), xc + sz(255) + 22, Y4 + 8)
part('zoom', 20, 'ZOOM RING', p_zoom, sz(227), sz(227), xc + sz(255) + 22 + sz(240) + 22, Y4 + 14)

Y5 = 1556
part('mount', 25, 'LENS MOUNT', p_mount, sz(197), sz(197), 92, Y5)
part('plate', 26, 'MOUNT PLATE', p_plate, sz(187), sz(187), 92 + sz(197) + 24, Y5 + 4)
part('rear_g', 23, 'REAR GROUP', p_reargroup, sz(205), sz(205), 92 + sz(197) + 24 + sz(187) + 24, Y5)
part('lensb', 24, 'LENS BOARD', p_lensboard, sz(195), sz(195), 92 + sz(197) + 24 + sz(187) + 24 + sz(205) + 24, Y5 + 4)
xl = 92 + sz(197) + 24 + sz(187) + 24 + sz(205) + 24 + sz(195) + 24
part('cap', 19, 'LENS CAP', p_cap, sz(150), sz(150), xl + 8, Y5 + 18)
part('pad', 15, 'CONTROLS', p_pad, sz(150), sz(120), xl + sz(150) + 40, Y5)
part('bdoor', 18, 'BATT DOOR', p_battdoor, sz(145), sz(110), xl + sz(150) + 40 + sz(150) + 28, Y5 + 6)

parts['pad']['bx'] = .41
for i, k in enumerate(['caps', 'rear', 'front', 'dial', 'portb', 'chassis', 'face', 'main', 'lcd', 'sensor', 'top', 'pdoor', 'buttons', 'shutter', 'power', 'batt', 'core', 'barrel', 'zoom', 'mount', 'plate', 'rear_g', 'lensb', 'cap', 'pad', 'bdoor']): parts[k]['num'] = i + 1
# ---------------- page ----------------
add(f'<rect width="{W}" height="{H}" fill="{BG}"/>')
dots = ''.join(f'<circle cx="{x}" cy="{y}" r="1.1" fill="#CFCEC9"/>' for x in range(50, W, 32) for y in range(50, H, 32))
add(dots)
add(line([(40, 40), (W - 40, 40), (W - 40, H - 40), (40, H - 40), (40, 40)], sw=1.2, stroke='#A9A8A3'))
for (x, y) in [(40, 40), (W - 40, 40), (40, H - 40), (W - 40, H - 40)]:
    add(line([(x - 18, y), (x + 18, y)], sw=1.4)); add(line([(x, y - 18), (x, y + 18)], sw=1.4))
add(text(90, 118, 'TECHSIDERMY', 34, INK, weight=600, ls=9, fam='Sans'))
add(text(90 + 336, 119, 'LAB', 9, INK, weight=600, ls=2, fam='Sans'))
add(text(W - 90, 116, 'SPECIMEN Nº 0002 · 16 × 20 · 1:1', 13, SOFT, 'end', ls=3))

for k, p in parts.items():
    g = p['fn'](p['w'], p['h'])
    add(f'<g transform="translate({p["x"]:.1f} {p["y"]:.1f})">' + ''.join(g) + '</g>')

# ---------------- spine (left) ----------------
SPINE_X = 318
def pad(x, y): return circ(x, y, 8, fill=BG, sw=1.7, stroke=ACC) + circ(x, y, 2.8, fill=INK, sw=0)
def node(x, y): return circ(x, y, 5, fill=BG, sw=1.6)
def attach(x, y): return f'<rect x="{x-5:.1f}" y="{y-5:.1f}" width="10" height="10" fill="{INK}"/>'
def lab(x, y, k, anchor='end'):
    p = parts[k]
    n = f'{p["num"]:02d}'
    return text(x, y, p['label'], 14.5, INK, 'end', ls=2.6) + text(x - len(p['label']) * 11.4 - 12, y, n, 14.5, ACC, 'end', weight=500, ls=2.6)
P = parts
def L(k): return P[k]['x']
def T(k): return P[k]['y']
def R(k): return P[k]['x'] + P[k]['w']
def B(k): return P[k]['y'] + P[k]['h']
def cx_(k, f=.5): return P[k]['x'] + P[k]['w'] * f
ys = dict(caps=190, rear=240, front=290, dial=340, portb=390, chassis=440, face=520, main=570, lcd=620, sensor=670, top=720, pdoor=770, buttons=820)
spine = list(ys)
routes = {
  'caps':   [(384, ys['caps']), (384, 140), (cx_('caps', .25), 140), (cx_('caps', .25), T('caps'))],
  'rear':   [(372, ys['rear']), (372, 151), (cx_('rear', .3), 151), (cx_('rear', .3), T('rear'))],
  'front':  [(L('front'), ys['front'])],
  'dial':   [(396, ys['dial']), (396, 459), (L('dial') - 16, 459), (L('dial') - 16, T('dial') + P['dial']['h'] / 2), (L('dial'), T('dial') + P['dial']['h'] / 2)],
  'portb':  [(384, ys['portb']), (384, 468), (L('portb') - 28, 468), (L('portb') - 28, T('portb') + P['portb']['h'] / 2), (L('portb'), T('portb') + P['portb']['h'] / 2)],
  'chassis':[(372, ys['chassis']), (372, 477), (cx_('chassis', .2), 477), (cx_('chassis', .2), T('chassis'))],
  'face':   [(L('face'), ys['face'])],
  'main':   [(396, ys['main']), (396, 778), (cx_('main'), 778), (cx_('main'), T('main'))],
  'lcd':    [(384, ys['lcd']), (384, 788), (cx_('lcd'), 788), (cx_('lcd'), T('lcd'))],
  'sensor': [(372, ys['sensor']), (372, 797), (cx_('sensor', .3), 797), (cx_('sensor', .3), T('sensor') - 14)],
  'top':    [(360, ys['top']), (360, T('top') + 72), (L('top'), T('top') + 72)],
  'pdoor':  [(350, ys['pdoor']), (350, T('pdoor') + 22), (L('pdoor'), T('pdoor') + 22)],
  'buttons':[(340, ys['buttons']), (340, 1088), (cx_('buttons', .18), 1088), (cx_('buttons', .18), B('buttons'))],
}
add(rect(SPINE_X - 12, 164, 24, ys['buttons'] - 164 + 26, 8, fill='none', sw=1.6))
for k in spine:
    y = ys[k]
    pts = [(SPINE_X, y)] + routes[k]
    col = INK
    add(line(pts, stroke=col))
    # node on the longest segment
    segs = list(zip(pts, pts[1:])); a, b = max(segs, key=lambda s: abs(s[0][0] - s[1][0]) + abs(s[0][1] - s[1][1]))
    add(circ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 5, fill=BG, sw=1.6, stroke=col))
    add(attach(*pts[-1]))
    add(pad(SPINE_X, y))
    add(lab(SPINE_X - 26, y + 5, k))

# ---------------- record card ----------------
cx0, cy0, cw0, ch0 = 90, 866, 222, 236
add(f'<path d="M{cx0} {cy0} H{cx0+cw0/2-10} A10 10 0 0 0 {cx0+cw0/2+10} {cy0} H{cx0+cw0} V{cy0+ch0} H{cx0} Z" fill="{BG}" stroke="{INK}" stroke-width="1.6"/>')
add(text(cx0 + 14, cy0 + 32, 'SPECIMEN RECORD', 9.5, SOFT, ls=1.8))
add(text(cx0 + cw0 - 14, cy0 + 33, 'Nº 0002', 14, ACC, 'end', ls=1.6))
add(line([(cx0 + 16, cy0 + 46), (cx0 + cw0 - 14, cy0 + 46)], sw=1.4))
rows = [('DEVICE', 'PEN E-PL1'), ('LENS', 'M.Zuiko 14–42'), ('ISSUED', '2010'), ('ORIGIN', 'Arizona, USA'), ('RECEIVED', '10.15.2026'), ('FRAME', '16 × 20 in'), ('PARTS', '26')]
for i, (k, v) in enumerate(rows):
    y = cy0 + 74 + i * 23
    add(text(cx0 + 14, y, k, 9, SOFT, ls=1.8)); add(text(cx0 + 92, y, v, 12, INK, ls=.3))
for i in range(5):
    y = cy0 + 60 + i * 38
    add(line([(cx0 - 8, y), (cx0, y)], sw=1.4)); add(line([(cx0 + cw0, y), (cx0 + cw0 + 8, y)], sw=1.4))

# ---------------- bottom buses ----------------
def bus(y, keys, y_lab, tiers=1, orange=None):
    xs = []
    for k in keys:
        p = P[k]; ax = p['x'] + p['w'] * p.get('bx', .5); xs.append(ax)
    x0, x1 = min(xs) - 22, max(xs) + 22
    add(rect(x0, y - 14, x1 - x0, 28, 8, fill='none', sw=1.6))
    for i, k in enumerate(keys):
        p = P[k]; ax = p['x'] + p['w'] * p.get('bx', .5); by = p['y'] + p['h']
        col = ACC if k == orange else INK
        add(line([(ax, by), (ax, y)], stroke=col)); add(circ(ax, (by + y) / 2, 5, fill=BG, sw=1.6, stroke=col)); add(attach(ax, by)); add(pad(ax, y))
        ly = y_lab + (22 if tiers == 2 and i % 2 else 0)
        n = f'{p["num"]:02d}'
        tw_ = (len(n) + 1 + len(p['label'])) * 12.4
        lx = min(max(ax - tw_ / 2, 92), W - 92 - tw_)
        add(text(lx, ly, n, 13.5, ACC, weight=500, ls=2.4) + text(lx + 33, ly, p['label'], 13.5, INK, ls=2.4))

bus(1500, ['shutter', 'power', 'batt', 'core', 'barrel', 'zoom'], 1530, orange='batt')
bus(1794, ['mount', 'plate', 'rear_g', 'lensb', 'cap', 'pad', 'bdoor'], 1822, tiers=1)

# ---------------- footer ----------------
add(line([(90, 1852), (W - 90, 1852)], sw=1.4))
add(text(90, 1922, 'Nº 0002', 56, ACC, weight=300, ls=4))
add(text(W / 2 + 20, 1906, '“When you’re rich you don’t take photos, you just see it again.”', 15, '#555', 'middle', ls=.6, italic=True))
for i in range(5):
    add(rect(W - 90 - 300 + i * 60, 1884, 60, 11, 0, fill=INK if i % 2 == 0 else BG, sw=1.4))
add(text(W - 90, 1922, 'OLYMPUS PEN E-PL1 · 2010 · 1:1', 12.5, SOFT, 'end', ls=2.6))

svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">' + ''.join(out) + '</svg>'
html = f'''<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:Mono;font-weight:300;src:url({F}/fontsource-ibm-plex-mono-5.3.2/files/ibm-plex-mono-latin-300-normal.woff2)}}
@font-face{{font-family:Mono;font-weight:400;src:url({F}/fontsource-ibm-plex-mono-5.3.2/files/ibm-plex-mono-latin-400-normal.woff2)}}
@font-face{{font-family:Mono;font-weight:500;src:url({F}/fontsource-ibm-plex-mono-5.3.2/files/ibm-plex-mono-latin-500-normal.woff2)}}
@font-face{{font-family:Mono;font-weight:400;font-style:italic;src:url({F}/fontsource-ibm-plex-mono-5.3.2/files/ibm-plex-mono-latin-400-italic.woff2)}}
@font-face{{font-family:Sans;font-weight:600;src:url({F}/fontsource-ibm-plex-sans-5.3.1/files/ibm-plex-sans-latin-600-normal.woff2)}}
html,body{{margin:0;background:{BG}}} svg{{display:block;width:100vw;height:auto}} @page{{size:16in 20in;margin:0}} @media print{{svg{{width:16in;height:20in}}}}
</style></head><body>{svg}</body></html>'''
open('bp.html', 'w').write(html)
open('bp.svg', 'w').write(svg)
print('ok', len(parts))
