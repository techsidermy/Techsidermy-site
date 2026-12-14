import cv2, numpy as np, json, sys
P = json.load(open('../bp02/parts.json'))
ROT = {'front': 1, 'rear': 1, 'chassis': 1, 'bdoor': 3}
base = cv2.imread(sys.argv[1] if len(sys.argv) > 1 else '../bp02/np.png').astype(np.float32)
H, W = base.shape[:2]
U = W / 1600                       # px per plate unit
SC = U * 100 / 94                  # px per photo px (1:1)
shadow = np.zeros((H, W), np.float32); layers = []
for k, p in P.items():
    c = cv2.imread(f'cut_{k}.png', cv2.IMREAD_UNCHANGED)
    c = np.rot90(c, ROT.get(k, 0)).copy()
    c = cv2.resize(c, None, fx=SC, fy=SC, interpolation=cv2.INTER_AREA)
    a = c[:, :, 3].astype(np.float32) / 255
    a = cv2.erode(a, np.ones((2, 2), np.uint8))          # trim the mat fringe
    cx, cy = (p['x'] + p['bw'] / 2) * U, (p['y'] + p['bh'] / 2) * U
    x0, y0 = int(round(cx - c.shape[1] / 2)), int(round(cy - c.shape[0] / 2))
    layers.append((x0, y0, c[:, :, :3].astype(np.float32), a))
    sx, sy = x0 + int(3 * U), y0 + int(5 * U)
    shadow[sy:sy + a.shape[0], sx:sx + a.shape[1]] = np.maximum(shadow[sy:sy + a.shape[0], sx:sx + a.shape[1]], a)
shadow = cv2.GaussianBlur(shadow, (0, 0), 6 * U) * .38
out = base * (1 - shadow[:, :, None])
for x0, y0, rgb, a in layers:
    # gentle lift so the photo sits on the light paper: a touch brighter, less contrast in the blacks
    rgb = np.clip(rgb * 1.04 + 6, 0, 255)
    reg = out[y0:y0 + a.shape[0], x0:x0 + a.shape[1]]
    reg[:] = rgb * a[:, :, None] + reg * (1 - a[:, :, None])
cv2.imwrite(sys.argv[2] if len(sys.argv) > 2 else 'plate.png', np.clip(out, 0, 255).astype(np.uint8))
