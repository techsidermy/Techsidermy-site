import cv2, numpy as np, json, sys
P = json.load(open('../bp02/parts.json'))
ROT = {'front': 1, 'rear': 1, 'chassis': 1, 'bdoor': 3}
DARK = {'zoom', 'barrel', 'core', 'cap', 'rear_g', 'shutter', 'caps', 'batt', 'pad', 'dial'}
SILVER = {'front', 'rear', 'face', 'top', 'chassis', 'mount', 'plate', 'pdoor', 'bdoor', 'sensor', 'lcd'}
FLATTEN = {'front', 'rear', 'face', 'top', 'chassis'}
base = cv2.imread(sys.argv[1] if len(sys.argv) > 1 else '../bp02/np.png').astype(np.float32)
H, W = base.shape[:2]
U = W / 1600; SC = U * 100 / 94

def enhance(k, bgr, a):
    m = a > .5
    bgr = cv2.fastNlMeansDenoisingColored(bgr.astype(np.uint8), None, 6 if k in ('lcd', 'face', 'cap', 'batt') else 4, 4, 5, 15)
    if k == 'lcd':   # the screen is glass: rebuild it clean inside the real frame
        g = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY); scr = (g < 95).astype(np.uint8) * 255
        scr = cv2.morphologyEx(scr, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
        n_, lab_, st_, _ = cv2.connectedComponentsWithStats(scr); big = 1 + np.argmax(st_[1:, cv2.CC_STAT_AREA])
        x, y, w_, h_ = st_[big, :4]
        hh, ww = bgr.shape[:2]; yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
        t = (yy - y) / max(h_, 1); glass = np.dstack([30 - 14 * t, 27 - 12 * t, 25 - 11 * t])
        sheen = ((xx - x) + (yy - y) * .55 < w_ * .55).astype(np.float32) * 9
        glass = glass + sheen[:, :, None]
        inner = cv2.erode((a > .5).astype(np.uint8), np.ones((13, 13), np.uint8)).astype(np.float32)
        box = np.zeros((hh, ww), np.float32); box[y:y + h_, x:x + w_] = 1
        sm = cv2.GaussianBlur(inner * box, (0, 0), .8)
        bgr = (glass * sm[:, :, None] + bgr * (1 - sm[:, :, None])).astype(np.uint8)
        return bgr.astype(np.float32)
    if k == 'batt':   # blank label: clean matte white with a soft falloff
        g = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY); lab_m = (g > 150).astype(np.uint8) * 255
        lab_m = cv2.morphologyEx(lab_m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
        n_, ll, st_, _ = cv2.connectedComponentsWithStats(lab_m); big = 1 + np.argmax(st_[1:, cv2.CC_STAT_AREA])
        x, y, w_, h_ = st_[big, :4]; hh, ww = bgr.shape[:2]; yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
        box = np.zeros((hh, ww), np.float32); box[y + 2:y + h_ - 2, x + 2:x + w_ - 2] = 1; box = cv2.GaussianBlur(box, (0, 0), .8)
        Lw = 238 - 14 * ((xx - x) / max(w_, 1) * .5 + (yy - y) / max(h_, 1) * .5)
        paper = np.dstack([Lw - 1, Lw, Lw + 1])
        bgr = (paper * box[:, :, None] + bgr * (1 - box[:, :, None])).astype(np.uint8)
    if k == 'face':   # plain stamped plate: clean brushed aluminium inside the photo's outline, keep the screw hole
        hh, ww = bgr.shape[:2]; yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
        L0 = 206 - 30 * (xx / ww * .6 + yy / hh * .4)
        rng = np.random.default_rng(3); n = rng.normal(0, 1, (hh, 1)).astype(np.float32)
        n = cv2.GaussianBlur(np.repeat(n, ww, 1), (0, 0), sigmaX=60, sigmaY=.8) * 2.2 + cv2.GaussianBlur(rng.normal(0, 1, (hh, ww)).astype(np.float32), (0, 0), sigmaX=8, sigmaY=.5) * 1.6
        Lf = np.clip(L0 + n, 0, 255)
        g = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        inner = cv2.erode((a > .5).astype(np.uint8), np.ones((17, 17), np.uint8)) > 0
        keep = (g < 90) & inner
        sil = np.dstack([Lf * .985 + 3, Lf * .99 + 1, Lf * .975]).astype(np.float32)
        return np.where(keep[:, :, None], bgr.astype(np.float32) * .8, sil)
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)
    Lc, A, B = lab[:, :, 0], lab[:, :, 1] - 128, lab[:, :, 2] - 128
    # 1. neutralise the colour cast: shift so near-grey pixels average to true grey
    chroma = np.hypot(A, B); grey = m & (chroma < 14)
    if grey.sum() > 50:
        A -= np.median(A[grey]); B -= np.median(B[grey])
    # 2. even out the room light across big shells (divide out the slow gradient, half strength)
    if k in FLATTEN:
        Lm = Lc.copy(); Lm[~m] = np.median(Lc[m])
        slow = cv2.GaussianBlur(Lm, (0, 0), 45)
        f = .9 if k == 'face' else .5
        Lc = Lc * ((1 - f) + f * np.median(Lc[m]) / np.maximum(slow, 1))
    # 3. levels: true blacks on dark parts, clean whites on silver
    lo, hi = np.percentile(Lc[m], 1.5), np.percentile(Lc[m], 99.6)
    tlo = 4 if k in DARK else 14 if k not in SILVER else 30
    thi = 225 if k in DARK else 252
    Lc = np.clip((Lc - lo) / max(hi - lo, 1) * (thi - tlo) + tlo, 0, 255)
    # 4. local contrast
    L8 = Lc.astype(np.uint8)
    L8 = cv2.createCLAHE(clipLimit=1.5 if k in DARK else 1.0 if k in ('face', 'lcd', 'cap') else 1.15, tileGridSize=(4, 4)).apply(L8)
    Lc = L8.astype(np.float32)
    # silver: slightly cool and clean; dark: very slight cool too
    if k in SILVER: B -= 2.5; A -= .5
    out = np.dstack([Lc, np.clip(A * (1.12 if k in ('power', 'portb', 'lensb', 'main') else 1.0) + 128, 0, 255), np.clip(B + 128, 0, 255)]).astype(np.uint8)
    return cv2.cvtColor(out, cv2.COLOR_LAB2BGR).astype(np.float32)

shadow = np.zeros((H, W), np.float32); layers = []
for k, p in P.items():
    c = cv2.imread(f'cut_{k}.png', cv2.IMREAD_UNCHANGED)
    c = np.rot90(c, ROT.get(k, 0)).copy()
    bgr = c[:, :, :3]; a = c[:, :, 3].astype(np.float32) / 255
    if k == 'face':
        m8 = (a > .5).astype(np.uint8) * 255
        cs, hier = cv2.findContours(m8, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        outer = max([c_ for c_, h_ in zip(cs, hier[0]) if h_[3] < 0], key=cv2.contourArea)
        holes = [c_ for c_, h_ in zip(cs, hier[0]) if h_[3] >= 0]
        hc = max(holes, key=cv2.contourArea).reshape(-1, 2)
        xmin = hc[:, 0].min(); pts = hc[hc[:, 0] > xmin + 70]
        (ex, ey), (ea, eb), ang = cv2.fitEllipse(pts.astype(np.float32))
        sl = hc[hc[:, 0] < ex - min(ea, eb) / 2 + 2]
        m8 = np.zeros_like(m8); cv2.drawContours(m8, [outer], -1, 255, -1)
        top = outer.reshape(-1, 2)[:, 1].min(); r = min(ea, eb) / 2 - 1
        ey = max(ey, top + 8 + r)
        cv2.circle(m8, (int(round(ex)), int(round(ey))), int(round(r)), 0, -1)
        if len(sl): cv2.rectangle(m8, (int(sl[:, 0].min()), int(ey) - 15), (int(ex), int(ey) + 15), 0, -1)
        a = cv2.GaussianBlur(m8.astype(np.float32) / 255, (0, 0), .7)
    # edge decontamination: colours within 3 px of the edge are pulled from the interior (no mat fringe)
    core_m = (cv2.erode((a > .9).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0)
    known = np.where(core_m, 0, 255).astype(np.uint8)
    bgr = cv2.inpaint(bgr, known & (cv2.dilate((a > .02).astype(np.uint8), np.ones((3, 3), np.uint8)) * 255), 3, cv2.INPAINT_TELEA)
    bgr = enhance(k, bgr, a)
    # scale to 1:1, sharpen after scaling
    bgr = cv2.resize(bgr, None, fx=SC, fy=SC, interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, None, fx=SC, fy=SC, interpolation=cv2.INTER_AREA)
    bl = cv2.GaussianBlur(bgr, (0, 0), 1.1); bgr = np.clip(bgr * 1.55 - bl * .55, 0, 255)
    # crisp alpha: tighten then a 0.6 px feather
    a = np.clip((a - .35) / .45, 0, 1); a = cv2.GaussianBlur(a, (0, 0), .6)
    # unified edge light: top-left rim highlight, bottom-right rim shade (same light as the plate)
    ab = cv2.GaussianBlur(a, (0, 0), 1.6)
    gx = cv2.Sobel(ab, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(ab, cv2.CV_32F, 0, 1, ksize=3)
    facing = (gx * .62 + gy * .78)            # >0: edge faces up-left (alpha rises toward down-right)
    rim = np.clip(facing * 1.6, 0, 1) * a; shade = np.clip(-facing * 1.6, 0, 1) * a
    bgr = bgr + rim[:, :, None] * (26 if k in DARK else 40) - shade[:, :, None] * (35 if k not in DARK else 10)
    bgr = np.clip(bgr, 0, 255)
    cx, cy = (p['x'] + p['bw'] / 2) * U, (p['y'] + p['bh'] / 2) * U
    x0, y0 = int(round(cx - a.shape[1] / 2)), int(round(cy - a.shape[0] / 2))
    layers.append((x0, y0, bgr, a))
    for dx, dy in [(3, 6)]:
        sx, sy = x0 + int(dx * U), y0 + int(dy * U)
        reg = shadow[sy:sy + a.shape[0], sx:sx + a.shape[1]]; reg[:] = np.maximum(reg, a[:reg.shape[0], :reg.shape[1]])
soft = cv2.GaussianBlur(shadow, (0, 0), 6.5 * U) * .30
contact = np.zeros_like(shadow)
for x0, y0, _, a in layers:
    reg = contact[y0 + 1:y0 + 1 + a.shape[0], x0:x0 + a.shape[1]]; reg[:] = np.maximum(reg, a[:reg.shape[0], :reg.shape[1]])
contact = cv2.GaussianBlur(contact, (0, 0), 1.2) * .22
out = base * (1 - np.clip(soft + contact, 0, .6)[:, :, None])
for x0, y0, rgb, a in layers:
    reg = out[y0:y0 + a.shape[0], x0:x0 + a.shape[1]]
    reg[:] = rgb * a[:, :, None] + reg * (1 - a[:, :, None])
cv2.imwrite(sys.argv[2] if len(sys.argv) > 2 else 'plate2.png', np.clip(out, 0, 255).astype(np.uint8))
print('ok')
