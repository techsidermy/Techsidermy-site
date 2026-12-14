import cv2, numpy as np, sys
from boxes import B
im = cv2.imread('../bp02/photo1659.jpg')
DIST = {'zoom': 38, 'mount': 30, 'plate': 30, 'cap': 30, 'lensb': 28, 'dial': 30, 'buttons': 30, 'pad': 30, 'portb': 28}
KEEPF = {'plate': .01, 'buttons': .03, 'pad': .02, 'caps': .2, 'zoom': .02}
HOLE_T = 24   # mat-like pixels (within this distance of the mat colour) inside a part get removed if they form a big region
only = sys.argv[1:]
FILL = {'rear', 'cap', 'rear_g', 'core', 'sensor', 'shutter', 'front', 'face', 'barrel', 'mount'}
# openings cut by hand (photo px): ellipses (cx, cy, ax, ay) and rects (x0, y0, x1, y1)
HOLES = {'front': [('e', 1096, 934, 104, 104)], 'rear': [('r', 699, 707, 857, 923)], 'face': [('e', 541, 1286, 120, 113), ('r', 380, 1262, 470, 1296)],
         'barrel': [('e', 923, 449, 103, 101)], 'mount': [('e', 684, 275, 81, 64)]}
SOLID = {'cap': ('e', 1115, 258, 76, 78), 'barrel': ('e', 921, 467, 119, 135)}
def mat_of(crop):
    b = np.concatenate([crop[:6].reshape(-1, 3), crop[-6:].reshape(-1, 3), crop[:, :6].reshape(-1, 3), crop[:, -6:].reshape(-1, 3)])
    return np.median(b, 0)
for k, (x0, y0, x1, y1) in B.items():
    if only and k not in only: continue
    pad = 14
    X0, Y0, X1, Y1 = max(0, x0 - pad), max(0, y0 - pad), min(im.shape[1], x1 + pad), min(im.shape[0], y1 + pad)
    crop = im[Y0:Y1, X0:X1].copy(); mat = mat_of(crop)
    d = np.sqrt(((crop.astype(np.float32) - mat) ** 2).sum(2))
    inrect = np.zeros(crop.shape[:2], bool); inrect[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0] = True
    if k in DIST:
        fg = ((d > DIST[k]) & inrect).astype(np.uint8) * 255
        fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
        fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        # fill only small holes (specks), keep real openings
        inv = 255 - fg; n, lab, st, _ = cv2.connectedComponentsWithStats(inv)
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] < 220: fg[lab == i] = 255
    else:
        mask = np.zeros(crop.shape[:2], np.uint8)
        cv2.grabCut(crop, mask, (x0 - X0, y0 - Y0, x1 - x0, y1 - y0), np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_RECT)
        fg = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
        fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        matlike = ((d < HOLE_T) & (fg > 0)).astype(np.uint8)
        matlike = cv2.morphologyEx(matlike, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        n, lab, st, _ = cv2.connectedComponentsWithStats(matlike)
        for i in range(1, n):
            if st[i, cv2.CC_STAT_AREA] > 500: fg[cv2.dilate((lab == i).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0] = 0
    if k == 'plate':   # bright stamped steel on a mid-grey mat: brightness separates it cleanly
        out_e = np.zeros_like(fg); cv2.ellipse(out_e, (901 - X0, 263 - Y0), (99, 88), 0, 0, 360, 255, -1)
        fg = ((cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY) > 135) & (out_e > 0)).astype(np.uint8) * 255
        fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); fg = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
        inv = 255 - fg; n_, lab_, st_, _ = cv2.connectedComponentsWithStats(inv)
        for i_ in range(1, n_):
            if st_[i_, cv2.CC_STAT_AREA] < 40: fg[lab_ == i_] = 255
    if k in SOLID:
        _, cx, cy, ax, ay = SOLID[k]; fg = np.zeros_like(fg); cv2.ellipse(fg, (cx - X0, cy - Y0), (ax, ay), 0, 0, 360, 255, -1)
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
    if n > 1:
        areas = st[1:, cv2.CC_STAT_AREA]; big = areas.max()
        keep = [i + 1 for i, a in enumerate(areas) if a >= big * KEEPF.get(k, .15)]
        fg = np.isin(lab, keep).astype(np.uint8) * 255
    CLIP = {'mount': (687, 277, 103, 87), 'lensb': (460, 503, 101, 101), 'rear_g': (680, 497, 104, 100)}
    if k == 'zoom':   # ring = annulus from the photo's geometry, plus the metal tabs inside it
        ring = np.zeros_like(fg); cv2.ellipse(ring, (453 - X0, 277 - Y0), (117, 102), 0, 0, 360, 255, -1)
        inner = np.zeros_like(fg); cv2.ellipse(inner, (454 - X0, 270 - Y0), (100, 81), 0, 0, 360, 255, -1)
        tabs = cv2.bitwise_and(fg, inner)
        n_, lab_, st_, _ = cv2.connectedComponentsWithStats(tabs)
        tabs = np.isin(lab_, [i for i in range(1, n_) if st_[i, cv2.CC_STAT_AREA] > 120]).astype(np.uint8) * 255
        fg = cv2.bitwise_or(cv2.subtract(ring, inner), tabs)
    if k in CLIP:
        cx, cy, ax, ay = CLIP[k]; em = np.zeros_like(fg); cv2.ellipse(em, (cx - X0, cy - Y0), (ax, ay), 0, 0, 360, 255, -1); fg = cv2.bitwise_and(fg, em)
    if k in ('front', 'rear', 'lcd', 'batt', 'main', 'core'):   # solid outlines: use the hull so dark trim (grip) isn't lost
        cs, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        hull = cv2.convexHull(np.vstack(cs)); hm = np.zeros_like(fg); cv2.drawContours(hm, [hull], -1, 255, -1)
        if k == 'rear': fg = np.where(fg > 0, 255, 0).astype(np.uint8)   # rear keeps its open screen window
        else: fg = hm
    if k == 'face':   # the rim above the opening is only a few px thick in the photo: rebuild it from the hull
        cs, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        hm = np.zeros_like(fg); cv2.drawContours(hm, [cv2.convexHull(np.vstack(cs))], -1, 255, -1)
        hm[1178 - Y0:] = 0; added = (hm > 0) & (fg == 0); fg = cv2.bitwise_or(fg, hm)
    if k in FILL:
        cs, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); fg = np.zeros_like(fg); cv2.drawContours(fg, cs, -1, 255, -1)
    for h in HOLES.get(k, []):
        if h[0] == 'e': cv2.ellipse(fg, (h[1] - X0, h[2] - Y0), (h[3], h[4]), 0, 0, 360, 0, -1)
        else: cv2.rectangle(fg, (h[1] - X0, h[2] - Y0), (h[3] - X0, h[4] - Y0), 0, -1)
    fg = cv2.GaussianBlur(fg, (3, 3), 0)
    rgba = cv2.cvtColor(crop, cv2.COLOR_BGR2BGRA); rgba[:, :, 3] = fg
    if k == 'face':   # anything dark around the opening is mat/shadow, not metal
        big = np.zeros_like(fg); cv2.ellipse(big, (541 - X0, 1284 - Y0), (140, 132), 0, 0, 360, 255, -1)
        dark = (big > 0) & (cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY) < 120) & ~added
        dark[1335 - Y0:] = False
        dark = cv2.dilate(dark.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        rgba[dark & ~added, 3] = 0
        band = crop[1160 - Y0:1200 - Y0][(fg[1160 - Y0:1200 - Y0] > 0) & ~added[1160 - Y0:1200 - Y0] & (cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)[1160 - Y0:1200 - Y0] > 150)]
        rgba[added, :3] = np.median(band, 0).astype(np.uint8)
    ys, xs = np.where(fg > 20)
    rgba = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    cv2.imwrite(f'cut_{k}.png', rgba)
    print(k, rgba.shape[1], rgba.shape[0])
