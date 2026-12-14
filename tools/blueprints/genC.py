#!/usr/bin/env python3
"""0002 blueprint v C: lens row runs down the right side on its own vertical bus. 16 x 20 in, 1:1 (100 units = 1 in)."""
import math, re, os, json
from parts_lib import *

K = 0.72
def lighten(s):
    return re.sub(r'stroke-width="([\d.]+)"', lambda m: f'stroke-width="{max(float(m.group(1)) * K, .8) if float(m.group(1)) > 0 else 0:.2f}"', s)
TW, NODE_R = 1.15, 4.2
S = 100 / 94
def sz(px): return px * S

P = {}
def part(key, label, fn, w, h, x, y, rot=0, ax=None):
    bw, bh = (h, w) if rot else (w, h)
    P[key] = dict(label=label, fn=fn, w=w, h=h, x=x, y=y, rot=rot, bw=bw, bh=bh, bx=ax or .5)
def L(k): return P[k]['x']
def T(k): return P[k]['y']
def R(k): return P[k]['x'] + P[k]['bw']
def B(k): return P[k]['y'] + P[k]['bh']
def CX(k, f=.5): return P[k]['x'] + P[k]['bw'] * f
def CY(k, f=.5): return P[k]['y'] + P[k]['bh'] * f

X0, XM, XR = 196, 1208, 1508
# --- main block, tied to the spine ---
YA, YB, YC, YD = 160, 474, 824, 1140
part('front', 'FRONT BODY', p_front, sz(440), sz(255), X0, YA)
part('rear', 'REAR COVER', p_rear, sz(436), sz(268), X0 + sz(440) + 30, YA)
part('face', 'FACEPLATE', p_faceplate, sz(430), sz(265), X0, YB)
part('chassis', 'CHASSIS', p_chassis, sz(430), sz(245), X0 + sz(440) + 30, YB)
part('top', 'TOP DECK', p_topdeck, sz(425), sz(135), X0, YC)
part('sensor', 'SENSOR · IS', p_sensor, sz(232), sz(255), X0 + sz(425) + 22, YC)
part('lcd', 'LCD · 2.7 IN', p_lcd, sz(172), sz(235), R('sensor') + 22, YC)
part('caps', 'FLASH CAPS', p_caps, sz(60), sz(185), XM - sz(60), YC)
part('buttons', 'SHUTTER · REC', p_buttons, sz(140), sz(46), X0, B('top') + 24)
part('pdoor', 'PORT DOOR', p_portdoor, sz(120), sz(60), X0 + sz(140) + 34, B('top') + 20)
# row D: shutter on the spine line, lens discs centred on the core
part('shutter', 'SHUTTER UNIT', p_shutter, sz(235), sz(330), X0, YD)
rest = [('cap', 'LENS CAP', p_cap, sz(150)), ('core', 'OPTICS CORE', p_core, sz(255)), ('barrel', 'OUTER BARREL', p_barrel, sz(240))]
gap = (XM - R('shutter') - sum(d for *_, d in rest)) / 3
x = R('shutter') + gap; cyD = YD + sz(255) / 2
for k, lbl, fn, d in rest:
    part(k, lbl, fn, d, d, x, cyD - d / 2); x += d + gap
# --- bottom bus row ---
BUS1 = 1772
ROW = [('main', 'MAIN BOARD', p_main, sz(150), sz(203), 0), ('power', 'SUB BOARD', p_power, sz(130), sz(210), 0),
       ('batt', 'BATTERY', p_battery, sz(145), sz(230), 0), ('pad', 'CONTROLS', p_pad, sz(150), sz(120), 0, .41),
       ('dial', 'MODE DIAL', p_dial, sz(66), sz(66), 0), ('bdoor', 'BATT DOOR', p_battdoor, sz(145), sz(110), 1),
       ('portb', 'PORT BOARD', p_portboard, sz(63), sz(62), 0)]
ws = [(h if r else w) for _, _, _, w, h, r, *_ in ROW]
KEYW = 150
XS = 92 + KEYW + 34
XE = 1350 + ws[-1] / 2            # port board centred under the lens board
g1 = (XE - XS - sum(ws)) / (len(ROW) - 1); x = XS
YE = 1508
for (k, lbl, fn, w, h, r, *ax), bw in zip(ROW, ws):
    bh = w if r else h
    part(k, lbl, fn, w, h, x, YE + (0 if bh > 150 else (230 - bh) / 2 * .0) , rot=r, ax=ax[0] if ax else None); x += bw + g1
BASE = BUS1 - 30                     # every bottom-row part sits on one baseline: identical short drops to the bus
for k in [r[0] for r in ROW]: P[k]['y'] = BASE - P[k]['bh']
# --- right column: the lens, top to bottom, on its own vertical bus ---
CXR, BXR = 1350, 1494
y = 166
LENS = [('zoom', 'ZOOM RING', p_zoom, sz(227)), ('mount', 'LENS MOUNT', p_mount, sz(197)), ('plate', 'MOUNT PLATE', p_plate, sz(187)),
        ('rear_g', 'REAR GROUP', p_reargroup, sz(205)), ('lensb', 'LENS BOARD', p_lensboard, sz(195))]
for k, lbl, fn, d in LENS:
    part(k, lbl, fn, d, d, CXR - d / 2, y); y += d + (20 if k == 'plate' else 10) + 34
LENS_END = y

SPINE = ['rear', 'front', 'chassis', 'face', 'caps', 'lcd', 'sensor', 'top', 'buttons', 'pdoor', 'barrel', 'core', 'cap', 'shutter']
BUSROW = [r[0] for r in ROW]
for i, k in enumerate(SPINE + BUSROW + [l[0] for l in LENS]): P[k]['num'] = i + 1

# ---------------- page ----------------
add(f'<rect width="{W}" height="{H}" fill="{BG}"/>')
add(''.join(f'<circle cx="{x}" cy="{y}" r="1" fill="#D2D1CC"/>' for x in range(50, W, 32) for y in range(50, H, 32)))
add(line([(40, 40), (W - 40, 40), (W - 40, H - 40), (40, H - 40), (40, 40)], sw=1, stroke='#AEADA8'))
for (x, y) in [(40, 40), (W - 40, 40), (40, H - 40), (W - 40, H - 40)]:
    add(line([(x - 18, y), (x + 18, y)], sw=1.2)); add(line([(x, y - 18), (x, y + 18)], sw=1.2))
add(text(92, 112, 'TECHSIDERMY', 34, INK, weight=600, ls=9, fam='Sans'))
add(text(92 + 336, 113, 'LAB', 9, INK, weight=600, ls=2, fam='Sans'))
add(text(XR, 110, '“When you’re rich you don’t take photos, you just see it again.”', 14, '#555', 'end', ls=.5, italic=True))

def draw(k):
    p = P[k]; g = lighten(''.join(p['fn'](p['w'], p['h'])))
    if p['rot']: return f'<g transform="translate({p["x"] + p["bw"]:.1f} {p["y"]:.1f}) rotate(90)">{g}</g>'
    if k == 'face': return f'<g transform="translate({p["x"] + p["bw"]:.1f} {p["y"] + p["bh"]:.1f}) rotate(180)">{g}</g>'   # branding edge up
    return f'<g transform="translate({p["x"]:.1f} {p["y"]:.1f})">{g}</g>'
if not os.environ.get('NOPARTS'):
    for k in P: add(draw(k))
json.dump({k: {q: P[k][q] for q in ('x', 'y', 'bw', 'bh', 'w', 'h', 'rot', 'num', 'label')} for k in P}, open('partsC.json', 'w'))

def pad(x, y): return circ(x, y, 7, fill=BG, sw=1.3, stroke=ACC) + circ(x, y, 2.4, fill=INK, sw=0)
def node(x, y, col=INK): return circ(x, y, NODE_R, fill=BG, sw=1.15, stroke=col)
def attach(x, y): return f'<rect x="{x-4:.1f}" y="{y-4:.1f}" width="8" height="8" fill="{INK}"/>'
def trace(pts, col=INK, via=True, f=.5, minlen=110):
    s = line(pts, sw=TW, stroke=col)
    if via:
        segs = list(zip(pts, pts[1:])); a, b = max(segs, key=lambda q: abs(q[0][0] - q[1][0]) + abs(q[0][1] - q[1][1]))
        if abs(a[0] - b[0]) + abs(a[1] - b[1]) > minlen: s += node(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, col)
    return s + attach(*pts[-1])

# ---------------- spine (numbers only; names in the key) ----------------
SX = 122
ys = {'rear': 200, 'front': 290, 'chassis': 380, 'face': 600, 'caps': 680, 'lcd': 720, 'sensor': 760, 'top': CY('top'),
      'buttons': CY('buttons'), 'pdoor': B('pdoor') + 14, 'barrel': 1190, 'core': 1236, 'cap': 1282, 'shutter': 1350}
LA, LB = 146, B('rear') + 13
LBC = {'caps': 770, 'lcd': 782, 'sensor': 794}
LCD_ = {'barrel': 1104, 'core': 1116, 'cap': 1128}
RX = {'rear': 152, 'chassis': 172, 'caps': 182, 'lcd': 170, 'sensor': 158, 'barrel': 150, 'core': 162, 'cap': 174}
R_ = {
 'rear': [(RX['rear'], LA), (CX('rear', .3), LA), (CX('rear', .3), T('rear'))],
 'front': [(L('front'), ys['front'])],
 'chassis': [(RX['chassis'], LB), (CX('chassis', .2), LB), (CX('chassis', .2), T('chassis'))],
 'face': [(L('face'), ys['face'])],
 'caps': [(RX['caps'], LBC['caps']), (CX('caps', .25), LBC['caps']), (CX('caps', .25), T('caps'))],
 'lcd': [(RX['lcd'], LBC['lcd']), (CX('lcd'), LBC['lcd']), (CX('lcd'), T('lcd'))],
 'sensor': [(RX['sensor'], LBC['sensor']), (CX('sensor', .3), LBC['sensor']), (CX('sensor', .3), T('sensor') - 14)],
 'top': [(L('top'), ys['top'])],
 'buttons': [(L('buttons'), ys['buttons'])],
 'pdoor': [(CX('pdoor', .3), ys['pdoor']), (CX('pdoor', .3), B('pdoor'))],
 'barrel': [(RX['barrel'], LCD_['barrel']), (CX('barrel'), LCD_['barrel']), (CX('barrel'), T('barrel'))],
 'core': [(RX['core'], LCD_['core']), (CX('core'), LCD_['core']), (CX('core'), T('core'))],
 'cap': [(RX['cap'], LCD_['cap']), (CX('cap'), LCD_['cap']), (CX('cap'), T('cap'))],
 'shutter': [(L('shutter'), ys['shutter'])],
}
VF = {'rear': .7, 'chassis': .6, 'caps': .78, 'lcd': .58, 'sensor': .38, 'barrel': .8, 'core': .6, 'cap': .4}
for k in RX: R_[k] = [(RX[k], ys[k])] + R_[k]
add(rect(SX - 11, ys['rear'] - 24, 22, ys['shutter'] - ys['rear'] + 48, 7, fill='none', sw=1.2))
for k in SPINE:
    add(trace([(SX, ys[k])] + R_[k], f=VF.get(k, .5)))
    add(pad(SX, ys[k]))
    add(text(SX - 20, ys[k] + 4.6, f'{P[k]["num"]:02d}', 12.5, ACC, 'end', weight=500, ls=1.6))

# ---------------- bottom bus ----------------
xs_ = [CX(k, P[k]['bx']) for k in BUSROW]
add(rect(min(xs_) - 20, BUS1 - 12, max(xs_) - min(xs_) + 40, 24, 7, fill='none', sw=1.2))
labs = []
for k, ax in zip(BUSROW, xs_):
    col = ACC if k == 'batt' else INK
    add(trace([(ax, B(k)), (ax, BUS1)], col=col, via=(BUS1 - B(k)) > 50, minlen=50))
    add(attach(ax, B(k))); add(pad(ax, BUS1))
    n = f'{P[k]["num"]:02d}'; lbl = P[k]['label']
    tw_ = (len(n) + 1 + len(lbl)) * 10.0 - 2
    labs.append([ax - tw_ / 2, tw_, n, lbl])
GAPL = 22
labs[0][0] = max(labs[0][0], XS - 10)
for i in range(1, len(labs)): labs[i][0] = max(labs[i][0], labs[i - 1][0] + labs[i - 1][1] + GAPL)
labs[-1][0] = min(labs[-1][0], XR - labs[-1][1])
for i in range(len(labs) - 2, -1, -1): labs[i][0] = min(labs[i][0], labs[i + 1][0] - labs[i][1] - GAPL)
for lx, tw_, n, lbl in labs:
    add(text(lx, BUS1 + 30, n, 12, ACC, weight=500, ls=1.8) + text(lx + 27, BUS1 + 30, lbl, 12, INK, ls=1.8))

# ---------------- right column bus (vertical) ----------------
LK = [l[0] for l in LENS]
add(rect(BXR - 12, CY(LK[0]) - 24, 24, CY(LK[-1]) - CY(LK[0]) + 48, 7, fill='none', sw=1.2))
for k in LK:
    yy = CY(k)
    add(trace([(R(k), yy), (BXR, yy)], via=False)); add(attach(R(k), yy)); add(pad(BXR, yy))
    n = f'{P[k]["num"]:02d}'; lbl = P[k]['label']
    tw_ = (len(n) + 1 + len(lbl)) * 10.0
    by = B(k) + (32 if k == 'plate' else 24)
    add(text(CXR - tw_ / 2, by, n, 12, ACC, weight=500, ls=1.8) + text(CXR - tw_ / 2 + 27, by, lbl, 12, INK, ls=1.8))

# ---------------- key (names for the spine), bottom-left ----------------
ky = B('shutter') + 26
add(text(92, ky + 8, 'KEY · 01–14', 9, SOFT, ls=2.2))
add(line([(92, ky + 18), (92 + KEYW, ky + 18)], sw=1))
for i, k in enumerate(SPINE):
    yy = ky + 40 + i * 16.2
    add(text(92, yy, f'{P[k]["num"]:02d}', 11, ACC, weight=500, ls=1.4) + text(119, yy, P[k]['label'], 11, INK, ls=1.4))
print('key bottom', ky + 40 + 13 * 16.2, 'shutter bottom', B('shutter'))

# ---------------- footer: number, record strip, scale ----------------
FY = 1830
add(line([(92, FY), (XR, FY)], sw=1.1))
add(text(92, FY + 76, 'Nº 0002', 50, ACC, weight=300, ls=4))
rec = [('DEVICE', 'PEN E-PL1'), ('LENS', 'M.Zuiko 14–42'), ('ISSUED', '2010'), ('ORIGIN', 'Arizona, USA'),
       ('RECEIVED', '10.15.2026'), ('FRAME', '16 × 20 in'), ('PARTS', '26'), ('SCALE', '1:1')]
for i, (a, b) in enumerate(rec):
    c, r = i % 4, i // 4
    xx, yy = 440 + c * 196, FY + 38 + r * 30
    add(text(xx, yy, a, 8.5, SOFT, ls=1.8) + text(xx + 66, yy, b, 11.5, INK, ls=.3))
add(line([(420, FY + 20), (420, FY + 92)], sw=1, stroke='#BDBCB7'))
for i in range(4): add(rect(XR - 240 + i * 60, FY + 32, 60, 10, 0, fill=INK if i % 2 == 0 else BG, sw=1.1))
add(text(XR, FY + 72, 'OLYMPUS PEN E-PL1 · 2010', 11.5, SOFT, 'end', ls=2.4))

# checks
ks = list(P)
for i in range(len(ks)):
    for j in range(i + 1, len(ks)):
        a, b = P[ks[i]], P[ks[j]]
        if a['x'] < b['x'] + b['bw'] + 12 and b['x'] < a['x'] + a['bw'] + 12 and a['y'] < b['y'] + b['bh'] + 12 and b['y'] < a['y'] + a['bh'] + 12:
            print('TIGHT', ks[i], ks[j])
for k in ks:
    if L(k) < 90 or R(k) > XR or B(k) > BUS1 - 10 or (k in BUSROW and L(k) < XS - 1): print('EDGE', k, round(L(k)), round(R(k)), round(B(k)))
print('rowE gap', round(g1, 1), 'rowD gap', round(gap, 1), 'lens end', round(LENS_END))

svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">' + ''.join(out) + '</svg>'
html = open('bp.html').read()
i0, i1 = html.index('<svg'), html.index('</svg>') + 6
OUT = os.environ.get('OUT', 'bpC')
open(OUT + '.html', 'w').write(html[:i0] + svg + html[i1:]); open(OUT + '.svg', 'w').write(svg)
print('ok')
