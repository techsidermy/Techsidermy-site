#!/usr/bin/env python3
"""Nº 0002 mounted-plate render: illustrated parts (0001 style) on the blueprint plate. Writes plateR.html."""
import math, json, random

P = json.load(open('parts.json'))
EDGE = 'rgba(40,44,48,.42)'
HI = 'rgba(255,255,255,.75)'

DEFS = '''<defs>
<linearGradient id="satin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EDECE8"/><stop offset=".5" stop-color="#D9D8D3"/><stop offset="1" stop-color="#BCBCB6"/></linearGradient>
<linearGradient id="satinD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F2F1ED"/><stop offset=".5" stop-color="#D5D4CF"/><stop offset="1" stop-color="#B3B3AD"/></linearGradient>
<linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E3E6E7"/><stop offset=".5" stop-color="#C6CACC"/><stop offset="1" stop-color="#A9AEB1"/></linearGradient>
<linearGradient id="chrome" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".14" stop-color="#C4C8CB"/><stop offset=".28" stop-color="#F7F8F8"/><stop offset=".46" stop-color="#7E8489"/><stop offset=".6" stop-color="#DADDDF"/><stop offset=".8" stop-color="#9AA0A4"/><stop offset="1" stop-color="#F1F2F3"/></linearGradient>
<linearGradient id="black" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3C3F43"/><stop offset="1" stop-color="#1A1C1F"/></linearGradient>
<linearGradient id="blackD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#45484D"/><stop offset=".5" stop-color="#24262A"/><stop offset="1" stop-color="#121315"/></linearGradient>
<radialGradient id="blackR" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#4A4D52"/><stop offset=".6" stop-color="#222427"/><stop offset="1" stop-color="#111214"/></radialGradient>
<linearGradient id="rubber" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2E3033"/><stop offset=".5" stop-color="#1E2022"/><stop offset="1" stop-color="#141516"/></linearGradient>
<linearGradient id="cyl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#18191B"/><stop offset=".35" stop-color="#4A4D52"/><stop offset=".6" stop-color="#26282B"/><stop offset="1" stop-color="#111213"/></linearGradient>
<linearGradient id="pcb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2B9C66"/><stop offset="1" stop-color="#176842"/></linearGradient>
<linearGradient id="pcbD" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3D4B42"/><stop offset="1" stop-color="#26302A"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2C873"/><stop offset="1" stop-color="#B98730"/></linearGradient>
<linearGradient id="flex" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E9A649"/><stop offset="1" stop-color="#C47B22"/></linearGradient>
<radialGradient id="glass" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#9CB1D6"/><stop offset=".3" stop-color="#34466C"/><stop offset=".75" stop-color="#0D1220"/><stop offset="1" stop-color="#05070C"/></radialGradient>
<linearGradient id="lcd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2C313C"/><stop offset=".6" stop-color="#13161C"/><stop offset="1" stop-color="#0B0C10"/></linearGradient>
<radialGradient id="sensor" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#6E9A82"/><stop offset=".45" stop-color="#2B4A3D"/><stop offset=".8" stop-color="#2D2440"/><stop offset="1" stop-color="#191622"/></radialGradient>
<radialGradient id="coin" cx=".38" cy=".32" r=".7"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#C9CDD0"/><stop offset="1" stop-color="#8F9599"/></radialGradient>
<radialGradient id="screw" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FAFAFA"/><stop offset=".6" stop-color="#B9BDC0"/><stop offset="1" stop-color="#7F8488"/></radialGradient>
<filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="2.5" dy="6" stdDeviation="6" flood-color="#1B1F22" flood-opacity=".26"/><feDropShadow dx="0" dy="1.2" stdDeviation="1.2" flood-color="#000" flood-opacity=".22"/></filter>

<filter id="fx-metal" x="-15%" y="-15%" width="130%" height="140%" color-interpolation-filters="sRGB">
 <feGaussianBlur in="SourceAlpha" stdDeviation="1.4" result="b"/>
 <feSpecularLighting in="b" surfaceScale="2.4" specularConstant=".75" specularExponent="44" lighting-color="#ffffff" result="sp"><feDistantLight azimuth="235" elevation="46"/></feSpecularLighting>
 <feComposite in="sp" in2="SourceAlpha" operator="in" result="spi"/>
 <feTurbulence type="fractalNoise" baseFrequency="0.006 1.4" numOctaves="2" seed="4" result="n"/>
 <feColorMatrix in="n" type="matrix" values=".34 0 0 0 .33  .34 0 0 0 .33  .34 0 0 0 .33  0 0 0 0 1" result="ng"/>
 <feBlend in="ng" in2="SourceGraphic" mode="overlay" result="bl"/>
 <feComposite in="bl" in2="SourceAlpha" operator="in" result="lit1"/>
 <feMerge result="lit"><feMergeNode in="lit1"/><feMergeNode in="spi"/></feMerge>
 <feDropShadow in="lit" dx="2.5" dy="6" stdDeviation="6" flood-color="#1B1F22" flood-opacity=".26" result="s1"/>
 <feDropShadow in="s1" dx="0" dy="1.2" stdDeviation="1.1" flood-color="#000" flood-opacity=".2"/>
</filter>
<filter id="fx-plastic" x="-15%" y="-15%" width="130%" height="140%" color-interpolation-filters="sRGB">
 <feGaussianBlur in="SourceAlpha" stdDeviation="1.8" result="b"/>
 <feSpecularLighting in="b" surfaceScale="3" specularConstant=".6" specularExponent="30" lighting-color="#ffffff" result="sp"><feDistantLight azimuth="235" elevation="44"/></feSpecularLighting>
 <feComposite in="sp" in2="SourceAlpha" operator="in" result="spi"/>
 <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="9" result="n"/>
 <feColorMatrix in="n" type="matrix" values=".5 0 0 0 .25  .5 0 0 0 .25  .5 0 0 0 .25  0 0 0 0 1" result="ng"/>
 <feBlend in="ng" in2="SourceGraphic" mode="soft-light" result="bl"/>
 <feComposite in="bl" in2="SourceAlpha" operator="in" result="lit1"/>
 <feMerge result="lit"><feMergeNode in="lit1"/><feMergeNode in="spi"/></feMerge>
 <feDropShadow in="lit" dx="2.5" dy="6.5" stdDeviation="6.5" flood-color="#15181B" flood-opacity=".3" result="s1"/>
 <feDropShadow in="s1" dx="0" dy="1.2" stdDeviation="1.1" flood-color="#000" flood-opacity=".22"/>
</filter>
<filter id="fx-pcb" x="-15%" y="-15%" width="130%" height="140%" color-interpolation-filters="sRGB">
 <feGaussianBlur in="SourceAlpha" stdDeviation="1" result="b"/>
 <feSpecularLighting in="b" surfaceScale="1.6" specularConstant=".7" specularExponent="34" lighting-color="#ffffff" result="sp"><feDistantLight azimuth="235" elevation="46"/></feSpecularLighting>
 <feComposite in="sp" in2="SourceAlpha" operator="in" result="spi"/>
 <feMerge result="lit"><feMergeNode in="SourceGraphic"/><feMergeNode in="spi"/></feMerge>
 <feDropShadow in="lit" dx="2" dy="5" stdDeviation="5" flood-color="#15181B" flood-opacity=".26" result="s1"/>
 <feDropShadow in="s1" dx="0" dy="1" stdDeviation="1" flood-color="#000" flood-opacity=".2"/>
</filter>
<linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".35" stop-color="#fff" stop-opacity=".04"/><stop offset=".36" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>'''

# ---------- primitives ----------
def rr(x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    return f'M{x+r:.2f} {y:.2f}H{x+w-r:.2f}Q{x+w:.2f} {y:.2f} {x+w:.2f} {y+r:.2f}V{y+h-r:.2f}Q{x+w:.2f} {y+h:.2f} {x+w-r:.2f} {y+h:.2f}H{x+r:.2f}Q{x:.2f} {y+h:.2f} {x:.2f} {y+h-r:.2f}V{y+r:.2f}Q{x:.2f} {y:.2f} {x+r:.2f} {y:.2f}Z'
def cp(cx, cy, r): return f'M{cx-r:.2f} {cy:.2f}a{r:.2f} {r:.2f} 0 1 0 {2*r:.2f} 0a{r:.2f} {r:.2f} 0 1 0 {-2*r:.2f} 0Z'
def path(d, fill, stroke=EDGE, sw=.9, op=None):
    o = f' opacity="{op}"' if op is not None else ''
    return f'<path d="{d}" fill-rule="evenodd" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{o}/>'
def R(x, y, w, h, r, fill, stroke=EDGE, sw=.8): return path(rr(x, y, w, h, r), fill, stroke, sw)
def C(cx, cy, r, fill, stroke=EDGE, sw=.8): return f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r:.2f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'
def L(pts, stroke, sw=1, op=1):
    return f'<path d="M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in pts) + f'" fill="none" stroke="{stroke}" stroke-width="{sw}" opacity="{op}" stroke-linecap="round"/>'
def ringS(cx, cy, r, t, stroke, extra=''): return f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r:.2f}" fill="none" stroke="{stroke}" stroke-width="{t}" {extra}/>'
def T(x, y, s, size, fill, anchor='start', ls=1, weight=400):
    return f'<text x="{x:.1f}" y="{y:.1f}" font-family="IBM Plex Mono" font-size="{size}" font-weight="{weight}" letter-spacing="{ls}" fill="{fill}" text-anchor="{anchor}">{s}</text>'
def screw(x, y, r=4.5):
    return C(x, y, r, 'url(#screw)', 'rgba(0,0,0,.35)', .6) + L([(x - r * .55, y), (x + r * .55, y)], '#6B7074', .9) + L([(x, y - r * .55), (x, y + r * .55)], '#6B7074', .9)
def hole(x, y, r=3.2): return C(x, y, r, '#5E6266', 'rgba(0,0,0,.3)', .5)
def hiline(pts, op=.7, sw=1.1): return L(pts, '#FFFFFF', sw, op)
def smd(rng, x, y, w, h, n, cols=('#1E2022', '#3A3C3F', '#C9B27A', '#D9D9D6', '#5A4630')):
    out = []
    for _ in range(n):
        cw, ch = rng.choice([(4, 2.5), (5, 3), (3, 2), (7, 4), (9, 6)])
        if rng.random() < .5: cw, ch = ch, cw
        px, py = x + rng.random() * (w - cw), y + rng.random() * (h - ch)
        out.append(f'<rect x="{px:.1f}" y="{py:.1f}" width="{cw}" height="{ch}" rx=".6" fill="{rng.choice(cols)}"/>')
    return ''.join(out)
def traces(rng, x, y, w, h, n, col='#5FD39A', op=.28):
    out = []
    for _ in range(n):
        px, py = x + rng.random() * w, y + rng.random() * h
        pts = [(px, py)]
        for _ in range(rng.randint(2, 4)):
            if rng.random() < .5: px = min(x + w, max(x, px + rng.uniform(-w * .35, w * .35)))
            else: py = min(y + h, max(y, py + rng.uniform(-h * .3, h * .3)))
            pts.append((px, py))
        out.append(L(pts, col, .7, op))
        out.append(C(pts[-1][0], pts[-1][1], 1.3, '#D9C27E', 'none', 0))
    return ''.join(out)
def chip(x, y, w, h, label=''):
    s = R(x, y, w, h, 1.5, '#1F2124', 'rgba(0,0,0,.5)', .6) + f'<rect x="{x+1.5:.1f}" y="{y+1.5:.1f}" width="{w-3:.1f}" height="{h*.35:.1f}" fill="#FFFFFF" opacity=".05"/>'
    if label: s += T(x + w / 2, y + h / 2 + 2, label, 5.5, '#8B8F92', 'middle', .6)
    return s
def pins(x, y, n, step, w, h, fill='url(#gold)'):
    return ''.join(f'<rect x="{x+i*step:.1f}" y="{y:.1f}" width="{w}" height="{h}" fill="{fill}"/>' for i in range(n))

# ---------- parts (local coords, final orientation) ----------
def front(w, h):
    cx, cy, r = w * .58, h * .5, h * .41
    g = [path(rr(0, 0, w, h, 16) + cp(cx, cy, r - 12), 'url(#satin)')]
    g.append(hiline([(20, 2.2), (w - 20, 2.2)]))
    g.append(R(6, 8, w * .29, h - 16, 14, 'url(#rubber)', 'rgba(0,0,0,.5)', .8))
    for i in range(16): g.append(L([(16 + i * 7.6, 22), (16 + i * 7.6, h - 22)], '#000', .8, .25))
    g.append(hiline([(20, 12), (w * .29 - 8, 12)], .25))
    g.append(ringS(cx, cy, r - 6, 12, 'url(#chrome)'))
    g.append(ringS(cx, cy, r - 12.5, 1, 'rgba(0,0,0,.35)'))
    g.append(R(w * .9, h * .44, 26, 32, 5, 'url(#black)'))
    for x, y in [(w * .4, 18), (w * .95, 18), (w * .4, h - 18), (w * .95, h - 18)]: g.append(screw(x, y))
    for x, y in [(w * .34, h * .3), (w * .82, h * .2), (w * .84, h * .8), (w * .34, h * .74)]: g.append(hole(x, y, 3))
    for x, y, a, b in [(w * .33, h * .45, 18, 10), (w * .82, h * .36, 16, 10), (w * .81, h * .62, 16, 10)]: g.append(R(x, y, a, b, 3, 'none', 'rgba(0,0,0,.14)', .9))
    return g
def rear(w, h):
    wx, wy, ww, wh = w * .06, h * .12, w * .56, h * .76
    cx, cy = w * .79, h * .55
    g = [path(rr(0, 0, w, h, 16) + rr(wx, wy, ww, wh, 4), 'url(#satin)')]
    g.append(R(wx - 4, wy - 4, ww + 8, wh + 8, 6, 'none', 'rgba(0,0,0,.18)', 1.6))
    g.append(R(w * .72, -3, w * .2, h * .12 + 3, 6, 'url(#satinD)'))
    g.append(R(w * .755, h * .02, w * .09, 9, 4, '#2A2C2F', 'none', 0))
    for i in range(3): g.append(R(w * .675, h * .2 + i * 30, 24, 18, 3, '#26282B', 'none', 0))
    g.append(C(cx, cy, 44, '#232528'))
    g.append(ringS(cx, cy, 32, 13, 'url(#steel)', 'stroke-dasharray="40 10.3" transform="rotate(20 %.1f %.1f)"' % (cx, cy)))
    g.append(C(cx, cy, 14, 'url(#satinD)'))
    for i in range(8): g.append(C(w * .79 + 12 * math.cos(i * math.pi / 4), h * .87 + 12 * math.sin(i * math.pi / 4), 2, '#4A4D51', 'none', 0))
    g.append(C(w * .93, h * .84, 15, '#1E2022')); g.append(C(w * .93, h * .84, 8, '#3A3D41', 'none', 0))
    g.append(R(w * .955, h * .36, 10, 30, 3, '#2A2C2F', 'none', 0)); g.append(R(w * .955, h * .5, 10, 30, 3, '#2A2C2F', 'none', 0))
    g.append(hiline([(20, 2.2), (w * .7, 2.2)]))
    return g
def chassis(w, h):
    g = [path(rr(0, 0, w, h, 6) + rr(w * .3, h * .11, w * .66, h * .79, 4), 'url(#steel)')]
    cx, cy, r = w * .63, h * .5, h * .33
    g.append(R(w * .9, h * .1, w * .07, h * .3, 2, 'url(#steel)')); g.append(R(w * .29, h * .62, w * .1, h * .29, 2, 'url(#steel)'))
    g.append(hole(w * .935, h * .3, 2.6)); g.append(hole(w * .34, h * .8, 2.6))
    g.append(R(6, 6, w * .27, h - 12, 4, 'url(#blackD)', 'rgba(0,0,0,.5)', .8))
    for i in range(9): g.append(L([(16, 22 + i * (h - 44) / 8), (w * .27 - 4, 22 + i * (h - 44) / 8)], '#55595E', 1.6, .8))
    g.append(R(w * .2, h * .3, 18, h * .4, 3, '#2C2E31', 'none', 0))
    for x, y in [(w * .31, h * .055), (w * .62, h * .055), (w * .975, h * .5), (w * .62, h * .945), (w * .975, h * .08)]: g.append(screw(x, y, 4))
    for i in range(6): g.append(hole(w * .34 + i * 44, h * .055, 2.4))
    return g
def face(w, h):
    cx, cy, r = w * .385, h * .51, h * .465
    outer = f'M14 0H{w-14:.1f}Q{w:.1f} 0 {w:.1f} 14V{h*.86:.1f}H{w*.8:.1f}V{h:.1f}H14Q0 {h:.1f} 0 {h-14:.1f}V14Q0 0 14 0Z'
    sx = cx - math.sqrt(r * r - 14 * 14)
    slot = f'M14 {cy-14:.1f}H{sx:.1f}V{cy+14:.1f}H14Z'
    d = outer + cp(cx, cy, r) + slot
    g = [path(d, 'url(#satinD)'), f'<clipPath id="fcl"><path d="{d}" clip-rule="evenodd"/></clipPath><g clip-path="url(#fcl)">']
    for i in range(28): g.append(L([(0, 6 + i * 10), (w, 6 + i * 10)], '#FFFFFF' if i % 2 else '#9A9A95', .6, .25))
    g.append('</g>')
    g.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r+1.2:.1f}" fill="none" stroke="rgba(0,0,0,.2)" stroke-width="2.4"/>')
    g.append(hiline([(18, 2), (w - 18, 2)]))
    g.append(screw(w * .935, h * .74, 4))
    return g
def top(w, h):
    g = [R(0, 0, w, h, 12, 'url(#satin)')]
    g.append(R(8, 10, w * .23, h - 20, 8, 'url(#satinD)')); g.append(hiline([(16, 12), (w * .23, 12)], .8))
    g.append(R(w * .31, h * .28, w * .21, h * .52, 2, 'url(#steel)'))
    for i in range(4): g.append(L([(w * .33, h * .38 + i * 12), (w * .5, h * .38 + i * 12)], '#7D8286', 1, .7))
    g.append(R(w * .38, h * .4, 16, 22, 2, '#2A2C2F', 'none', 0))
    g.append(C(w * .66, h * .55, 36, '#26282B')); g.append(ringS(w * .66, h * .55, 26, 8, 'url(#chrome)')); g.append(C(w * .66, h * .55, 14, 'url(#black)'))
    g.append(C(w * .83, h * .32, 22, '#1E2022')); g.append(ringS(w * .83, h * .32, 22, 3, 'url(#steel)'))
    g.append(C(w * .93, h * .55, 17, '#1E2022')); g.append(ringS(w * .93, h * .55, 17, 2.5, 'url(#steel)'))
    g.append(T(w * .74, h * .86, 'ON/OFF', 8, '#55595D', 'middle', 1.2))
    g.append(hiline([(16, 2), (w - 16, 2)]))
    return g
def sensor(w, h):
    g = [R(w * .25, -14, w * .5, 26, 2, 'url(#flex)', 'rgba(0,0,0,.25)', .6)]
    g.append(R(0, 0, w, h, 5, 'url(#steel)'))
    g.append(R(-8, h * .35, 18, h * .3, 2, 'url(#flex)', 'rgba(0,0,0,.25)', .6))
    g.append(R(w * .17, h * .22, w * .66, h * .6, 6, 'url(#gold)', 'rgba(0,0,0,.3)', .8))
    g.append(R(w * .22, h * .28, w * .56, h * .48, 3, '#1B1D20'))
    g.append(R(w * .29, h * .34, w * .42, h * .36, 2, 'url(#sensor)', 'rgba(0,0,0,.6)', .8))
    g.append(f'<path d="M{w*.29:.1f} {h*.34:.1f}H{w*.5:.1f}L{w*.36:.1f} {h*.7:.1f}H{w*.29:.1f}Z" fill="#FFFFFF" opacity=".08"/>')
    for x, y in [(16, 16), (w - 16, 16), (16, h - 16), (w - 16, h - 16)]: g.append(R(x - 10, y - 10, 20, 20, 3, 'url(#satinD)')); g.append(screw(x, y, 3.6))
    return g
def lcd(w, h):
    return [R(w * .3, h - 24, w * .4, 24, 2, 'url(#flex)', 'rgba(0,0,0,.25)', .6), R(0, 0, w, h - 12, 3, 'url(#satin)'),
            R(8, 8, w - 16, h - 36, 2, 'url(#lcd)', 'rgba(0,0,0,.6)', .8),
            R(8, 8, w - 16, h - 36, 2, 'url(#sheen)', 'none', 0), R(10, 10, w - 20, h - 40, 1.5, 'none', 'rgba(255,255,255,.08)', 1)]
def main(w, h):
    rng = random.Random(9)
    g = [R(0, 0, w, h, 4, 'url(#pcbD)', 'rgba(0,0,0,.4)', .8)]
    g.append(R(12, 10, w * .72, h * .3, 3, 'url(#steel)'))
    for i in range(10): g.append(C(20 + (i % 5) * 20, 20 + (i // 5) * 26, 1.2, '#8A8F93', 'none', 0))
    g.append(traces(rng, 6, h * .42, w - 12, h * .52, 30, '#8FB59D', .22))
    g.append(smd(rng, 8, h * .44, w - 16, h * .5, 55))
    g.append(chip(16, h * .48, 44, 44)); g.append(chip(70, h * .48, 30, 30))
    g.append(R(w - 15, h * .45, 15, 34, 2, 'url(#steel)'))
    for i in range(5): g.append(R(16 + i * 24, h - 26, 16, 12, 1.5, '#E9E6DC', 'rgba(0,0,0,.3)', .5)); g.append(pins(17 + i * 24, h - 20, 6, 2.4, 1.2, 4))
    for x, y in [(6, 6), (w - 6, 6), (6, h - 6), (w - 6, h - 6)]: g.append(C(x, y, 3.2, 'url(#gold)', 'none', 0))
    return g
def power(w, h):
    rng = random.Random(4)
    g = [path(f'M0 22H{w*.35:.1f}V0H{w-4:.1f}Q{w:.1f} 0 {w:.1f} 4V{h-4:.1f}Q{w:.1f} {h:.1f} {w-4:.1f} {h:.1f}H4Q0 {h:.1f} 0 {h-4:.1f}Z', 'url(#pcb)', 'rgba(0,0,0,.35)', .8)]
    g.append(traces(rng, 6, 28, w - 12, h - 36, 26))
    g.append(smd(rng, 8, 30, w - 16, h - 40, 45, ('#1E2022', '#3A3C3F', '#C9B27A', '#E5E2D8')))
    for i in range(40): g.append(C(10 + rng.random() * (w - 20), 30 + rng.random() * (h - 40), .9, '#E9E4C8', 'none', 0))
    g.append(C(w * .5, h * .4, 26, 'url(#coin)', 'rgba(0,0,0,.35)', .8)); g.append(ringS(w * .5, h * .4, 18, 1, 'rgba(0,0,0,.25)'))
    g.append(L([(w * .5 - 26, h * .4), (w * .2, h * .28), (w * .22, h * .2)], '#B23A2A', 1.6)); g.append(L([(w * .5 + 26, h * .4), (w * .75, h * .3)], '#E8E8E8', 1.6))
    g.append(R(w * .2, h * .74, w * .6, 14, 2, '#ECE7DA', 'rgba(0,0,0,.3)', .6)); g.append(R(w * .24, h * .74 + 4, w * .52, 4, 1, '#3A3C3F', 'none', 0))
    g.append(C(w * .82, 18, 4, 'url(#gold)', 'none', 0)); g.append(C(16, h - 16, 4, 'url(#gold)', 'none', 0))
    return g
def portb(w, h):
    return [R(0, 0, w, h, 3, 'url(#pcb)', 'rgba(0,0,0,.35)', .8), R(w * .2, 6, w * .6, 22, 2, 'url(#steel)'), R(w * .28, 13, w * .44, 7, 1, '#2A2C2F', 'none', 0),
            R(w * .3, h - 18, w * .4, 14, 1, 'url(#flex)', 'none', 0), smd(random.Random(2), 6, 32, w - 12, 14, 8)]
def dial(w, h):
    r = w / 2; g = [C(r, r, r, 'url(#blackR)')]
    for i in range(48): a = i * math.pi / 24; g.append(L([(r + (r - 6) * math.cos(a), r + (r - 6) * math.sin(a)), (r + (r - .8) * math.cos(a), r + (r - .8) * math.sin(a))], '#5A5E62', 1.1))
    g.append(C(r, r, r * .74, 'url(#satinD)'))
    for i, s in enumerate(['P', 'A', 'S', 'M', '•', '◦', '•', '▪']):
        a = math.radians(-90 + i * 45); g.append(T(r + r * .5 * math.cos(a), r + r * .5 * math.sin(a) + 2.6, s, 7.5, '#3A3D41', 'middle', 0, 500))
    g.append(C(r, r, 5, 'url(#steel)'))
    return g
def key(x, y, w, h, r=4): return R(x, y, w, h, r, 'url(#satinD)', 'rgba(0,0,0,.35)', .7) + hiline([(x + 3, y + 1.6), (x + w - 3, y + 1.6)], .8, .9)
def pad(w, h):
    g = [R(-5, -5, w + 3, h + 2, 14, 'url(#black)', 'rgba(0,0,0,.5)', .8)]
    for i in range(4): g.append(key(i * 30, 0, 24, 22))
    for i, c in enumerate(['#C0392B', '#3A3D41', '#3A3D41', '#2F6FB5']): g.append(C(12 + i * 30, 11, 2.6, c, 'none', 0))
    g.append(C(62, 78, 48, 'url(#satinD)', 'rgba(0,0,0,.35)', .8))
    for a in (45, 135, 225, 315): g.append(L([(62 + 18 * math.cos(math.radians(a)), 78 + 18 * math.sin(math.radians(a))), (62 + 48 * math.cos(math.radians(a)), 78 + 48 * math.sin(math.radians(a)))], '#26282B', 3))
    g.append(C(62, 78, 17, 'url(#satin)', 'rgba(0,0,0,.4)', .8)); g.append(T(62, 81, 'OK', 7, '#4A4D51', 'middle', .5, 500))
    for a in (0, 90, 180, 270): g.append(C(62 + 33 * math.cos(math.radians(a)), 78 + 33 * math.sin(math.radians(a)), 2.4, '#4A4D51', 'none', 0))
    g += [key(w - 30, 40, 26, 22), key(w - 30, 70, 26, 22)]
    g.append(T(w - 17, 55, '▢', 7, '#4A4D51', 'middle', 0)); g.append(T(w - 17, 85, '⌕', 8, '#4A4D51', 'middle', 0))
    return g
def buttons(w, h):
    return [C(25, h / 2, 22, 'url(#steel)', 'rgba(0,0,0,.35)', .8), C(25, h / 2, 13, 'url(#coin)', 'rgba(0,0,0,.3)', .6),
            C(80, h / 2, 18, 'url(#satinD)', 'rgba(0,0,0,.35)', .8), C(80, h / 2, 7.5, '#D2452C', 'rgba(0,0,0,.25)', .5),
            path(f'M{w-46} {h/2-14}H{w-6}V{h/2+14}H{w-30}L{w-46} {h/2}Z', 'url(#black)', 'rgba(0,0,0,.5)', .8)]
def batt(w, h):
    g = [R(0, 0, w, h, 10, 'url(#blackD)', 'rgba(0,0,0,.5)', .8)]
    for i in range(3): g.append(R(w * .2 + i * w * .22, -5, w * .14, 11, 1.5, 'url(#gold)', 'rgba(0,0,0,.3)', .5))
    g.append(R(16, 40, w - 32, h - 64, 4, '#F2F2EF', 'rgba(0,0,0,.2)', .6))
    for i in range(6): g.append(L([(28, 64 + i * 22), (w - 28 - (i % 3) * 18, 64 + i * 22)], '#9A9EA2', 2, .7))
    g.append(T(w / 2, h - 34, '7.4 V · 1150 mAh', 8, '#6B6F73', 'middle', 1))
    g.append(hiline([(14, 2.5), (w - 14, 2.5)], .25))
    return g
def caps(w, h):
    g = []
    for i in range(2):
        x = i * (w / 2 + 2); cw = w / 2 - 2
        g.append(R(x, 0, cw, h, 10, 'url(#cyl)', 'rgba(0,0,0,.6)', .7))
        g.append(R(x + 3, 4, cw - 6, 8, 3, 'url(#steel)', 'none', 0)); g.append(R(x + 3, h - 12, cw - 6, 8, 3, 'url(#steel)', 'none', 0))
        for j in range(5): g.append(L([(x + cw * .55, 30 + j * 30), (x + cw * .55, 42 + j * 30)], '#8A8E92', 2, .7))
    return g
def shutter(w, h):
    cx, cy = w / 2, h * .56
    g = [path(f'M14 0H{w-14:.1f}V{h*.18:.1f}H{w:.1f}V{h*.84:.1f}H{w-20:.1f}V{h:.1f}H20V{h*.84:.1f}H0V{h*.18:.1f}H14Z', 'url(#blackD)', 'rgba(0,0,0,.5)', .8)]
    for i in range(6): g.append(R(22 + i * 34, 14, 22, 28, 3, 'none', 'rgba(255,255,255,.08)', 1.2))
    g.append(C(cx, cy, w * .4, '#17181A', 'rgba(255,255,255,.12)', 1.4)); g.append(ringS(cx, cy, w * .4 - 7, 2, 'rgba(255,255,255,.07)'))
    g.append(R(cx - 54, cy - 44, 108, 88, 2, 'url(#steel)', 'rgba(0,0,0,.5)', .8))
    for i in range(1, 4): g.append(L([(cx - 54, cy - 44 + i * 22), (cx + 54, cy - 44 + i * 22)], '#6E7377', 1.2))
    g.append(f'<path d="M{cx-54:.1f} {cy-44:.1f}H{cx:.1f}L{cx-40:.1f} {cy+44:.1f}H{cx-54:.1f}Z" fill="#FFFFFF" opacity=".12"/>')
    g.append(R(w * .55, 8, 40, 32, 2, 'url(#flex)', 'rgba(0,0,0,.25)', .6))
    g.append(screw(26, h * .3)); g.append(screw(w - 26, h * .3)); g.append(screw(32, h * .9)); g.append(screw(w - 32, h * .9))
    return g
def cap(w, h):
    r = w / 2
    return [R(-8, r - 14, 16, 28, 3, 'url(#black)'), R(w - 8, r - 14, 16, 28, 3, 'url(#black)'), C(r, r, r, 'url(#blackR)', 'rgba(0,0,0,.6)', .8),
            ringS(r, r, r - 7, 6, 'rgba(255,255,255,.07)'), C(r, r, r - 14, 'url(#black)', 'rgba(0,0,0,.5)', .8), ringS(r, r, r - 24, 1.4, 'rgba(255,255,255,.16)'),
            f'<path d="M{r-r*.62:.1f} {r-r*.38:.1f}A{r*.72:.1f} {r*.72:.1f} 0 0 1 {r+r*.2:.1f} {r-r*.7:.1f}" fill="none" stroke="#FFFFFF" stroke-width="3" opacity=".14" stroke-linecap="round"/>']
def core(w, h):
    r = w / 2
    g = [C(r, r, r, 'url(#blackR)', 'rgba(0,0,0,.6)', .8), ringS(r, r, r - 8, 1.2, 'rgba(255,255,255,.12)'), C(r, r, r - 18, '#1F2124', 'rgba(255,255,255,.08)', 1)]
    for a in range(0, 360, 30): aa = math.radians(a); g.append(R(r + (r - 30) * math.cos(aa) - 7, r + (r - 30) * math.sin(aa) - 5, 14, 10, 2, '#34373B', 'none', 0))
    g.append(R(r - 90, r + 10, 60, 46, 3, 'url(#flex)', 'rgba(0,0,0,.3)', .6)); g.append(pins(r - 84, r + 44, 8, 6.5, 3, 6, '#7A4E14'))
    g.append(R(r - 20, r + 48, 50, 34, 3, '#2E3034', 'rgba(255,255,255,.1)', .8))
    g.append(R(r - 70, r - 80, 40, 30, 3, '#2E3034', 'rgba(255,255,255,.1)', .8))
    g.append(C(r + 30, r - 28, 54, 'url(#chrome)', 'rgba(0,0,0,.4)', .8)); g.append(C(r + 30, r - 28, 46, 'url(#glass)', 'rgba(0,0,0,.6)', .8))
    g.append(f'<path d="M{r+30-30:.1f} {r-28-26:.1f}A40 40 0 0 1 {r+30+18:.1f} {r-28-36:.1f}" fill="none" stroke="#FFFFFF" stroke-width="4" opacity=".55" stroke-linecap="round"/>')
    g.append(C(r + 30 + 14, r - 28 + 16, 5, '#FFFFFF', 'none', 0).replace('/>', ' opacity=".25"/>'))
    g.append(f'<ellipse cx="{r+30+20:.1f}" cy="{r-28+22:.1f}" rx="16" ry="7" transform="rotate(-35 {r+50:.1f} {r-6:.1f})" fill="#A9C4FF" opacity=".18"/>')
    return g
def barrel(w, h):
    r = w / 2
    g = [path(cp(r, r, r) + cp(r, r, r - 30), 'url(#blackD)', 'rgba(0,0,0,.6)', .8)]
    for i in range(72): a = i * math.pi / 36; g.append(L([(r + (r - 16) * math.cos(a), r + (r - 16) * math.sin(a)), (r + (r - 3) * math.cos(a), r + (r - 3) * math.sin(a))], '#4C5055', 1.1))
    g.append(ringS(r, r, r - 23, 1.2, 'rgba(255,255,255,.14)')); g.append(ringS(r, r, r - 29, 1, 'rgba(255,255,255,.2)'))
    return g
def zoom(w, h):
    r = w / 2
    g = [path(cp(r, r, r) + cp(r, r, r - 17), 'url(#blackD)', 'rgba(0,0,0,.6)', .8)]
    for i in range(96): a = i * math.pi / 48; g.append(L([(r + (r - 13) * math.cos(a), r + (r - 13) * math.sin(a)), (r + (r - 2.5) * math.cos(a), r + (r - 2.5) * math.sin(a))], '#55595E', 1))
    g.append(R(r - 14, 13, 28, 20, 2, 'url(#steel)')); g.append(screw(r, 23, 3.4))
    g.append(R(r + 46, r + 70, 22, 20, 2, 'url(#steel)')); g.append(R(r - 82, r + 60, 22, 20, 2, 'url(#steel)'))
    return g
def mount(w, h):
    r = w / 2
    g = [path(cp(r, r, r) + cp(r, r, r - 30), 'url(#chrome)', 'rgba(0,0,0,.35)', .9)]
    g.append(ringS(r, r, r - 15, 1, 'rgba(0,0,0,.18)'))
    for a in (0, 120, 240): aa = math.radians(a + 30); g.append(screw(r + (r - 15) * math.cos(aa), r + (r - 15) * math.sin(aa), 4.6))
    g.append(C(r - (r - 15), r, 3.6, '#D2452C', 'none', 0))
    return g
def plate(w, h):
    r = w / 2
    g = [path(cp(r, r, r - 2) + cp(r, r, r - 15), 'url(#steel)', 'rgba(0,0,0,.3)', .8)]
    for a in (60, 180, 300):
        aa = math.radians(a); x, y = r + (r - 7) * math.cos(aa), r + (r - 7) * math.sin(aa)
        g.append(f'<g transform="rotate({a+90} {x:.1f} {y:.1f})">' + R(x - 18, y - 10, 36, 20, 2, 'url(#satinD)', 'rgba(0,0,0,.35)', .8) + '</g>')
    g.append(R(r - 18, w - 8, 36, 18, 2, 'url(#satinD)', 'rgba(0,0,0,.35)', .8)); g.append(hole(r, w + 1, 2.6))
    return g
def rear_g(w, h):
    r = w / 2
    g = [C(r, r, r, 'url(#blackR)', 'rgba(0,0,0,.6)', .8), C(r, r, r - 22, '#26282B', 'rgba(255,255,255,.1)', 1)]
    for i in range(11):
        a = math.radians(-150 + i * 12); g.append(R(r + (r - 34) * math.cos(a) - 4, r + (r - 34) * math.sin(a) - 6, 8, 12, 1.2, 'url(#gold)', 'rgba(0,0,0,.35)', .5))
    g.append(C(r, r, r * .5, 'url(#steel)', 'rgba(0,0,0,.4)', .8)); g.append(C(r, r, r * .44, 'url(#glass)', 'rgba(0,0,0,.6)', .8))
    g.append(f'<path d="M{r-r*.3:.1f} {r-r*.22:.1f}A{r*.36:.1f} {r*.36:.1f} 0 0 1 {r+r*.1:.1f} {r-r*.36:.1f}" fill="none" stroke="#FFFFFF" stroke-width="3" opacity=".5" stroke-linecap="round"/>')
    for a in (40, 160, 280): aa = math.radians(a); g.append(screw(r + (r - 11) * math.cos(aa), r + (r - 11) * math.sin(aa)))
    return g
def lensb(w, h):
    r = w / 2; rng = random.Random(7)
    h1, h2 = (r - 8, r + 4, r * .42), (r + r * .3, r - r * .18, r * .22)
    g0 = traces(random.Random(11), 0, 0, w, h, 34)
    g = [f'<mask id="lbm">' + C(r, r, r, '#fff', 'none', 0) + C(*h1, '#000', 'none', 0) + C(*h2, '#000', 'none', 0) + '</mask>',
         f'<g mask="url(#lbm)">' + C(r, r, r, 'url(#pcb)', 'rgba(0,0,0,.35)', .8)]
    g.append('</g>')
    g.append(f'<g mask="url(#lbm)">' + g0)
    for _ in range(60):
        a = rng.random() * 2 * math.pi; d = r * .48 + rng.random() * r * .45
        x, y = r + d * math.cos(a), r + d * math.sin(a)
        if math.hypot(x - h2[0], y - h2[1]) > h2[2] + 6: g.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{rng.choice([3,4,6])}" height="{rng.choice([2,3])}" rx=".5" fill="{rng.choice(["#1E2022","#C9B27A","#E5E2D8","#3A3C3F"])}"/>')
    for a in range(20, 340, 40): aa = math.radians(a); g.append(R(r + (r - 22) * math.cos(aa) - 6, r + (r - 22) * math.sin(aa) - 5, 12, 10, 1, '#ECE7DA', 'rgba(0,0,0,.3)', .5))
    for x, y in [(r, 14), (14, r), (w - 14, r)]: g.append(C(x, y, 5, 'url(#gold)', 'none', 0)); g.append(hole(x, y, 2.2))
    g.append('</g>')
    return g
def pdoor(w, h):
    return [R(w * .15, h * .6, 18, h * .4, 1, 'url(#steel)'), R(w * .7, h * .6, 18, h * .4, 1, 'url(#steel)'),
            R(0, 0, w, h * .72, 6, 'url(#satin)'), R(10, 10, w - 20, 14, 2, 'url(#satinD)', 'rgba(0,0,0,.2)', .6),
            T(w / 2, 20.5, 'USB · A/V · HDMI', 6.5, '#7A7E82', 'middle', .8), hiline([(8, 2), (w - 8, 2)])]
def bdoor_h(w, h):   # drawn landscape (145 x 110 photo px scale), rotated into place
    return [R(w * .2, h * .7, w * .6, h * .3, 3, 'url(#black)'), R(w * .4, -8, w * .2, 16, 3, 'url(#black)'),
            R(0, 0, w, h * .78, 8, 'url(#satin)'), R(w * .66, h * .2, w * .24, h * .3, 2, 'url(#satinD)', 'rgba(0,0,0,.25)', .7),
            path(f'M{w*.42:.1f} {h*.48:.1f}H{w*.54:.1f}L{w*.48:.1f} {h*.56:.1f}Z', '#55595D', 'none', 0), T(w * .48, h * .68, 'OPEN', 8, '#55595D', 'middle', 1.2),
            hiline([(10, 2), (w - 10, 2)])]

DRAW = dict(front=front, rear=rear, chassis=chassis, face=face, top=top, sensor=sensor, lcd=lcd, main=main, power=power, portb=portb,
            dial=dial, pad=pad, buttons=buttons, batt=batt, caps=caps, shutter=shutter, cap=cap, core=core, barrel=barrel, zoom=zoom,
            mount=mount, plate=plate, rear_g=rear_g, lensb=lensb, pdoor=pdoor)
parts = []
for k, p in P.items():
    x, y, bw, bh = p['x'], p['y'], p['bw'], p['bh']
    if k == 'bdoor':
        g = ''.join(bdoor_h(p['w'], p['h'])); tr = f'translate({x+bw:.1f} {y:.1f}) rotate(90)'
    else:
        g = ''.join(DRAW[k](bw, bh)); tr = f'translate({x:.1f} {y:.1f})'
    fx = 'pcb' if k in ('main', 'power', 'portb', 'lensb') else 'plastic' if k in ('shutter', 'cap', 'core', 'barrel', 'zoom', 'rear_g', 'batt', 'caps', 'dial', 'pad') else 'metal'
    parts.append(f'<g transform="{tr}"><g filter="url(#fx-{fx})">{g}</g></g>')

svg = open('bpNP.svg').read()
i = svg.index('>') + 1
# parts go under the traces/pads? No: traces end at part edges; draw parts after the page so they sit on top of the grid but before labels is fine
svg = svg[:i] + DEFS + svg[i:].replace('</svg>', ''.join(parts) + '</svg>')
html = open('bp.html').read()
i0, i1 = html.index('<svg'), html.index('</svg>') + 6
open('plateR.html', 'w').write(html[:i0] + svg + html[i1:])
print('ok')
