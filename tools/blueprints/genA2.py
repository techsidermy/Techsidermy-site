#!/usr/bin/env python3
"""0002 blueprint v A2: refined layout, lighter weights. 16 x 20 in, 1:1 (100 units = 1 in). Writes bp.html."""
import math, re
from parts_lib import *

K = 0.72                        # line-weight factor for part drawings
def lighten(s):
    return re.sub(r'stroke-width="([\d.]+)"', lambda m: f'stroke-width="{max(float(m.group(1)) * K, .8) if float(m.group(1)) > 0 else 0:.2f}"', s)
TW, NODE_R = 1.15, 4.2          # trace width, via radius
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

X0, XR = 392, 1508
# row 1
part('front', 'FRONT BODY', p_front, sz(440), sz(255), X0, 168)
part('rear', 'REAR COVER', p_rear, sz(436), sz(268), 888, 168)
# right column
part('caps', 'FLASH CAPS', p_caps, sz(60), sz(185), 1418, 168)
part('dial', 'MODE DIAL', p_dial, sz(66), sz(66), 1415, 396)
part('portb', 'PORT BOARD', p_portboard, sz(63), sz(62), 1416, 504)
part("bdoor", "BATT DOOR", p_battdoor, sz(145), sz(110), 1390, 606, rot=1)
# row 2
part('face', 'FACEPLATE', p_faceplate, sz(430), sz(265), X0, 504)
part('chassis', 'CHASSIS', p_chassis, sz(430), sz(245), 888, 504)
# row 3
Y3 = 850
part('top', 'TOP DECK', p_topdeck, sz(425), sz(135), X0, Y3)
xs = X0 + sz(425) + 22
part('sensor', 'SENSOR · IS', p_sensor, sz(232), sz(255), xs, Y3)
xl = xs + sz(232) + 22
part('lcd', 'LCD · 2.7 IN', p_lcd, sz(172), sz(235), xl, Y3)
part('main', 'MAIN BOARD', p_main, sz(150), sz(203), XR - sz(150), Y3)
part('pdoor', 'PORT DOOR', p_portdoor, sz(120), sz(60), X0, 1012)
part('buttons', 'SHUTTER · REC', p_buttons, sz(140), sz(46), X0 + sz(120) + 36, 1020, ax=.18)

def row(keys, y_top=None, y_mid=None):
    ws = [P_[k][2] for k in keys]
    gap = (XR - 92 - sum(ws)) / (len(keys) - 1)
    x = 92
    for k in keys:
        lbl, fn, w, h, *rest = P_[k]
        y = y_top if y_top is not None else y_mid - h / 2
        part(k, lbl, fn, w, h, x, y, ax=rest[0] if rest else None); x += w + gap
    return gap
P_ = {
  'shutter': ('SHUTTER UNIT', p_shutter, sz(235), sz(330)), 'power': ('SUB BOARD', p_power, sz(130), sz(210)),
  'batt': ('BATTERY', p_battery, sz(145), sz(230)), 'cap': ('LENS CAP', p_cap, sz(150), sz(150)),
  'core': ('OPTICS CORE', p_core, sz(255), sz(255)), 'barrel': ('OUTER BARREL', p_barrel, sz(240), sz(240)),
  'zoom': ('ZOOM RING', p_zoom, sz(227), sz(227)), 'mount': ('LENS MOUNT', p_mount, sz(197), sz(197)),
  'plate': ('MOUNT PLATE', p_plate, sz(187), sz(187)), 'rear_g': ('REAR GROUP', p_reargroup, sz(205), sz(205)),
  'lensb': ('LENS BOARD', p_lensboard, sz(195), sz(195)), 'pad': ('CONTROLS', p_pad, sz(150), sz(120), .41),
}
P_['cap'] = ('LENS CAP', p_cap, sz(150), sz(150))
# caps tabs stick out 8 each side: give it room
BUS1, BUS2 = 1512, 1818
ROW4 = ['shutter', 'power', 'batt', 'cap', 'core', 'barrel']
ROW5 = ['zoom', 'mount', 'plate', 'rear_g', 'lensb', 'pad']
g4 = row(ROW4, y_top=1140)
for k in ['cap', 'core', 'barrel']:   # centre the lens discs on one line
    P[k]['y'] = 1140 + sz(255) / 2 - P[k]['bh'] / 2
g5 = row(ROW5, y_mid=1680)
P['pad']['y'] = 1680 - 40
print('row gaps', round(g4, 1), round(g5, 1))

SPINE = ['caps', 'dial', 'rear', 'front', 'portb', 'bdoor', 'chassis', 'face', 'main', 'lcd', 'sensor', 'top', 'pdoor', 'buttons']
for i, k in enumerate(SPINE + ROW4 + ROW5): P[k]['num'] = i + 1

# ---------------- page ----------------
add(f'<rect width="{W}" height="{H}" fill="{BG}"/>')
add(''.join(f'<circle cx="{x}" cy="{y}" r="1" fill="#D2D1CC"/>' for x in range(50, W, 32) for y in range(50, H, 32)))
add(line([(40, 40), (W - 40, 40), (W - 40, H - 40), (40, H - 40), (40, 40)], sw=1, stroke='#AEADA8'))
for (x, y) in [(40, 40), (W - 40, 40), (40, H - 40), (W - 40, H - 40)]:
    add(line([(x - 18, y), (x + 18, y)], sw=1.2)); add(line([(x, y - 18), (x, y + 18)], sw=1.2))
add(text(92, 112, 'TECHSIDERMY', 34, INK, weight=600, ls=9, fam='Sans'))
add(text(92 + 336, 113, 'LAB', 9, INK, weight=600, ls=2, fam='Sans'))
add(text(XR, 110, 'SPECIMEN Nº 0002 · 16 × 20 · 1:1', 13, SOFT, 'end', ls=3))

def draw(k):
    p = P[k]; g = lighten(''.join(p['fn'](p['w'], p['h'])))
    if p['rot']: return f'<g transform="translate({p["x"] + p["bw"]:.1f} {p["y"]:.1f}) rotate(90)">{g}</g>'
    return f'<g transform="translate({p["x"]:.1f} {p["y"]:.1f})">{g}</g>'
for k in P: add(draw(k))

# ---------------- traces ----------------
def pad(x, y): return circ(x, y, 7, fill=BG, sw=1.3, stroke=ACC) + circ(x, y, 2.4, fill=INK, sw=0)
def node(x, y, col=INK): return circ(x, y, NODE_R, fill=BG, sw=1.15, stroke=col)
def attach(x, y): return f'<rect x="{x-4:.1f}" y="{y-4:.1f}" width="8" height="8" fill="{INK}"/>'
def trace(pts, col=INK, via=True, f=.5, minlen=110):
    s = line(pts, sw=TW, stroke=col)
    if via:
        segs = list(zip(pts, pts[1:])); a, b = max(segs, key=lambda q: abs(q[0][0] - q[1][0]) + abs(q[0][1] - q[1][1]))
        if abs(a[0] - b[0]) + abs(a[1] - b[1]) > minlen: s += node(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, col)
    return s + attach(*pts[-1])

SX = 296
VF = {'caps': .78, 'dial': .56, 'rear': .34, 'portb': .78, 'bdoor': .58, 'chassis': .4, 'main': .7, 'lcd': .52, 'sensor': .36, 'buttons': .5}
ys = {}
y = 188
for k in SPINE:
    ys[k] = y; y += 46 + (30 if k in ('chassis',) else 0)
rx = {'caps': 328, 'dial': 340, 'rear': 352,           # up-going: higher pad = inner riser, upper lane
      'portb': 376, 'bdoor': 364, 'chassis': 352,       # down-going: higher pad = outer riser, upper lane
      'main': 376, 'lcd': 364, 'sensor': 352, 'top': 340, 'pdoor': 328, 'buttons': 316}
LANE_TOP = {'caps': 132, 'dial': 143, 'rear': 154}
LANE_12 = {'portb': 466, 'bdoor': 478, 'chassis': 490}
LANE_23 = {'main': 806, 'lcd': 818, 'sensor': 830}
R_ = {}
R_['caps'] = [(rx['caps'], LANE_TOP['caps']), (CX('caps', .25), LANE_TOP['caps']), (CX('caps', .25), T('caps'))]
R_['dial'] = [(rx['dial'], LANE_TOP['dial']), (1394, LANE_TOP['dial']), (1394, CY('dial')), (L('dial'), CY('dial'))]
R_['rear'] = [(rx['rear'], LANE_TOP['rear']), (CX('rear', .3), LANE_TOP['rear']), (CX('rear', .3), T('rear'))]
R_['front'] = [(L('front'), ys['front'])]
R_['portb'] = [(rx['portb'], LANE_12['portb']), (1380, LANE_12['portb']), (1380, CY('portb')), (L('portb'), CY('portb'))]
R_['bdoor'] = [(rx['bdoor'], LANE_12['bdoor']), (1366, LANE_12['bdoor']), (1366, CY('bdoor')), (L('bdoor'), CY('bdoor'))]
R_['chassis'] = [(rx['chassis'], LANE_12['chassis']), (CX('chassis', .2), LANE_12['chassis']), (CX('chassis', .2), T('chassis'))]
R_['face'] = [(L('face'), ys['face'])]
R_['main'] = [(rx['main'], LANE_23['main']), (CX('main'), LANE_23['main']), (CX('main'), T('main'))]
R_['lcd'] = [(rx['lcd'], LANE_23['lcd']), (CX('lcd'), LANE_23['lcd']), (CX('lcd'), T('lcd'))]
R_['sensor'] = [(rx['sensor'], LANE_23['sensor']), (CX('sensor', .3), LANE_23['sensor']), (CX('sensor', .3), T('sensor') - 14)]
R_['top'] = [(rx['top'], CY('top')), (L('top'), CY('top'))]
R_['pdoor'] = [(rx['pdoor'], T('pdoor') + 22), (L('pdoor'), T('pdoor') + 22)]
R_['buttons'] = [(rx['buttons'], 1104), (CX('buttons', .18), 1104), (CX('buttons', .18), B('buttons'))]
for k in R_:
    if k in rx: R_[k] = [(rx[k], ys[k])] + R_[k]

add(rect(SX - 11, ys['caps'] - 24, 22, ys['buttons'] - ys['caps'] + 48, 7, fill='none', sw=1.2))
for k in SPINE:
    add(trace([(SX, ys[k])] + R_[k], f=VF.get(k, .5)))
    add(pad(SX, ys[k]))
    n = f'{P[k]["num"]:02d}'
    lw = len(P[k]['label']) * 10.4
    add(text(SX - 24, ys[k] + 4.6, P[k]['label'], 13, INK, 'end', ls=2.6) + text(SX - 24 - lw - 10, ys[k] + 4.6, n, 13, ACC, 'end', weight=500, ls=2.6))

# record card
cx0, cy0, cw0, ch0 = 92, ys['buttons'] + 52, 196, 214
add(f'<path d="M{cx0} {cy0} H{cx0+cw0/2-9} A9 9 0 0 0 {cx0+cw0/2+9} {cy0} H{cx0+cw0} V{cy0+ch0} H{cx0} Z" fill="{BG}" stroke="{INK}" stroke-width="1.2"/>')
add(text(cx0 + 13, cy0 + 30, 'SPECIMEN RECORD', 8.5, SOFT, ls=1.6))
add(text(cx0 + cw0 - 13, cy0 + 31, 'Nº 0002', 12.5, ACC, 'end', ls=1.4))
add(line([(cx0 + 13, cy0 + 43), (cx0 + cw0 - 13, cy0 + 43)], sw=1))
rows = [('DEVICE', 'PEN E-PL1'), ('LENS', 'M.Zuiko 14–42'), ('ISSUED', '2010'), ('ORIGIN', 'Arizona, USA'), ('RECEIVED', '10.15.2026'), ('FRAME', '16 × 20 in'), ('PARTS', '26')]
for i, (k_, v) in enumerate(rows):
    yy = cy0 + 68 + i * 21
    add(text(cx0 + 13, yy, k_, 8.5, SOFT, ls=1.6)); add(text(cx0 + 84, yy, v, 11.5, INK, ls=.3))
print('card bottom', cy0 + ch0, 'row4 top', min(T(k) for k in ROW4))

# bottom buses
def bus(y, keys, y_lab, orange=None):
    xs_ = [CX(k, P[k]['bx']) for k in keys]
    add(rect(min(xs_) - 20, y - 12, max(xs_) - min(xs_) + 40, 24, 7, fill='none', sw=1.2))
    for k, ax in zip(keys, xs_):
        col = ACC if k == orange else INK
        add(trace([(ax, B(k)), (ax, y)], col=col, via=(y - B(k)) > 50, minlen=50))
        add(attach(ax, B(k))); add(pad(ax, y))
        n = f'{P[k]["num"]:02d}'; lbl = P[k]['label']
        tw_ = (len(n) + 1 + len(lbl)) * 11.6 - 2.4
        lx = min(max(ax - tw_ / 2, 92), XR - tw_)
        add(text(lx, y_lab, n, 13, ACC, weight=500, ls=2.4) + text(lx + 31, y_lab, lbl, 13, INK, ls=2.4))
bus(BUS1, ROW4, BUS1 + 30, orange='batt')
bus(BUS2, ROW5, BUS2 + 30)

# footer
FY = 1872
add(line([(92, FY), (XR, FY)], sw=1.1))
add(text(92, FY + 66, 'Nº 0002', 52, ACC, weight=300, ls=4))
add(text(W / 2 + 10, FY + 50, '“When you’re rich you don’t take photos, you just see it again.”', 14.5, '#555', 'middle', ls=.6, italic=True))
for i in range(5): add(rect(XR - 300 + i * 60, FY + 26, 60, 10, 0, fill=INK if i % 2 == 0 else BG, sw=1.1))
add(text(XR, FY + 64, 'OLYMPUS PEN E-PL1 · 2010 · 1:1', 12, SOFT, 'end', ls=2.6))

# overlap check (bounding boxes, 14-unit clearance)
ks = list(P)
for i in range(len(ks)):
    for j in range(i + 1, len(ks)):
        a, b = P[ks[i]], P[ks[j]]
        if a['x'] < b['x'] + b['bw'] + 14 and b['x'] < a['x'] + a['bw'] + 14 and a['y'] < b['y'] + b['bh'] + 14 and b['y'] < a['y'] + a['bh'] + 14:
            print('TIGHT', ks[i], ks[j])
for k in ks:
    if L(k) < 90 or R(k) > XR + 1 or B(k) > 1860: print('EDGE', k, L(k), R(k), B(k))

svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">' + ''.join(out) + '</svg>'
html = open('bp.html').read()
i0, i1 = html.index('<svg'), html.index('</svg>') + 6
open('bpA2.html', 'w').write(html[:i0] + svg + html[i1:])
open('bpA2.svg', 'w').write(svg)
print('ok', len(P), [ (k, P[k]['num']) for k in SPINE ][:3])
