import cv2, numpy as np
im = cv2.imread('../bp02/photo1659.jpg')
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
mask = np.zeros(g.shape, np.uint8)
TEXT = [(1100, 196, 1132, 306),   # lens cap wordmark
        (480, 1393, 606, 1418),   # faceplate wordmark
        (384, 1195, 419, 1231),   # faceplate format logo
        (378, 1574, 484, 1599),   # top deck model wordmark
        (1133, 1895, 1173, 1926)] # SD logo on the battery door
for x0, y0, x1, y1 in TEXT:
    r = g[y0:y1, x0:x1]; med = np.median(r)
    m = (np.abs(r.astype(int) - med) > 22).astype(np.uint8) * 255
    mask[y0:y1, x0:x1] = cv2.dilate(m, np.ones((3, 3), np.uint8), iterations=2)
out = cv2.inpaint(im, mask, 5, cv2.INPAINT_TELEA)
# battery: blank label (brand + print removed), keep the label's edge
x0, y0, x1, y1 = 384, 1690, 494, 1860
r = out[y0:y1, x0:x1]; lab = np.median(r.reshape(-1, 3)[cv2.cvtColor(r, cv2.COLOR_BGR2GRAY).reshape(-1) > 200], 0)
gr = cv2.cvtColor(r, cv2.COLOR_BGR2GRAY)
m = cv2.dilate((gr < 205).astype(np.uint8), np.ones((3, 3), np.uint8))
r[m > 0] = lab; out[y0:y1, x0:x1] = cv2.GaussianBlur(r, (3, 3), 0)
cv2.imwrite('photo_clean.png', out)
for k, (a, b, c, d) in {'cap': (1025, 170, 1195, 335), 'face': (360, 1145, 810, 1425), 'top': (365, 1465, 810, 1615), 'batt': (365, 1625, 525, 1880), 'bdoor': (1035, 1855, 1195, 1980)}.items():
    cv2.imwrite(f'cl_{k}.jpg', out[b:d, a:c])
