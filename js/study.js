/* ==========================================================================
   SPECIMEN STUDY (home page): an exploded, isometric dissection.
   Each device is built from real dimensions (mm) as stacked layers, drawn in
   the same isometric style as the anatomy figure. The device assembles, then
   comes apart. Hover or tap a layer to read it; swipe or use the arrows to
   change devices. Original line work only: no logos or brand marks.
   ========================================================================== */
(function () {
  const root = document.querySelector('[data-study]');
  if (!root) return;

  /* ---------- isometric kit ---------- */
  const C = Math.cos(Math.PI / 6);
  let S = 2.05;
  let GAP = 84;
  let OX = 330, OY = 0;
  const P = (x, y, z) => [OX + (x - y) * C * S, OY + (x + y) * 0.5 * S - z * S];
  const pts = (a) => a.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const shade = (h, f) => '#' + hex(h).map((v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0')).join('');
  const rect = (x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
  const circ = (cx, cy, r, n = 22) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);
  const rrect = (x, y, w, d, r, n = 5) => { const o = [];
    [[x + w - r, y + r, -90], [x + w - r, y + d - r, 0], [x + r, y + d - r, 90], [x + r, y + r, 180]].forEach(([cx, cy, a0]) => {
      for (let i = 0; i <= n; i++) { const a = (a0 + (90 * i) / n) * Math.PI / 180; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } });
    return o; };
  /* Game Boy outline: square, except the big rounded bottom-right corner */
  const gbOutline = (x, y, w, d, r) => { const o = [[x, y], [x + w, y]];
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; o.push([x + w - r + r * Math.cos(a), y + d - r + r * Math.sin(a)]); }
    o.push([x, y + d]); return o; };
  /* N64 controller: the three-prong outline (inset shrinks it toward the middle) */
  const trident = (k = 0) => [[10, 10], [30, 2], [80, 0], [130, 2], [150, 10], [158, 30], [156, 50], [150, 95], [144, 112], [134, 118], [124, 114], [118, 98], [116, 70], [108, 58], [100, 62], [98, 100], [92, 114], [80, 118], [68, 114], [62, 100], [60, 62], [52, 58], [44, 70], [42, 98], [36, 114], [26, 118], [16, 112], [10, 95], [4, 50], [2, 30]]
    .map(([x, y]) => [x + (80 - x) * k / 80, y + (60 - y) * k / 60]);
  const cross = (cx, cy, a, t) => [[cx - t, cy - a], [cx + t, cy - a], [cx + t, cy - t], [cx + a, cy - t], [cx + a, cy + t], [cx + t, cy + t], [cx + t, cy + a], [cx - t, cy + a], [cx - t, cy + t], [cx - a, cy + t], [cx - a, cy - t], [cx - t, cy - t]];

  /* extruded shape: visible sides (shaded by direction) then the top */
  function prism(poly, z, h, fill, o = {}) {
    const n = poly.length, cx = poly.reduce((a, p) => a + p[0], 0) / n, cy = poly.reduce((a, p) => a + p[1], 0) / n, sides = [];
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      let nx = b[1] - a[1], ny = -(b[0] - a[0]);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }
      if (nx + ny <= 0.0001) continue;
      const f = nx > ny ? 0.84 : 0.7, short = Math.hypot(b[0] - a[0], b[1] - a[1]) < 5, col = shade(fill, f);
      /* curved edges are many short faces: draw them seamless, outline only the top and bottom */
      const face = `<polygon points="${pts([P(a[0], a[1], z + h), P(b[0], b[1], z + h), P(b[0], b[1], z), P(a[0], a[1], z)])}" fill="${col}" stroke="${short ? col : (o.stroke || 'var(--ink)')}" stroke-width="${short ? 0.6 : (o.sw || 0.7)}" stroke-linejoin="round"/>`
        + (short ? `<polyline points="${pts([P(a[0], a[1], z), P(b[0], b[1], z)])}" stroke="${o.stroke || 'var(--ink)'}" stroke-width="${o.sw || 0.7}" fill="none"/>` : '');
      sides.push([mx + my, face]);
    }
    sides.sort((p, q) => p[0] - q[0]);
    return sides.map((s) => s[1]).join('') + top(poly, z + h, o.top || fill, o);
  }
  const top = (poly, z, fill, o = {}) => `<polygon points="${pts(poly.map(([x, y]) => P(x, y, z)))}" fill="${fill}" stroke="${o.stroke || 'var(--ink)'}" stroke-width="${o.sw || 0.7}" stroke-linejoin="round"${o.op ? ` fill-opacity="${o.op}"` : ''}/>`;
  const line = (a, z, stroke, w = 0.8) => `<polyline points="${pts(a.map(([x, y]) => P(x, y, z)))}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const box = (x, y, w, d, z, h, fill, o) => prism(rect(x, y, w, d), z, h, fill, o);
  const cyl = (cx, cy, r, z, h, fill, o) => prism(circ(cx, cy, r), z, h, fill, o);
  const anchor = (poly, z) => [...poly.map(([x, y]) => P(x, y, z)).reduce((m, p) => (p[0] > m[0] ? p : m)), z];

  /* ---------- devices: layers listed bottom to top ---------- */
  const PCB = '#3D6A50', CHIP = '#1D2023', GOLD = '#C9963A', METAL = '#B9BEC3', TRACE = '#7FA08B';
  const STUDY = [
    {
      key: 'dmg', tab: 'Game Boy', name: 'Game Boy', model: 'DMG-01', year: '1989', W: 90, H: 148, ztop: 68,
      outline: () => gbOutline(0, 0, 90, 148, 18),
      record: [['Released', 'April 1989, Japan'], ['Size', '90 × 148 × 32 mm'], ['Display', '160 × 144 · 4 shades'], ['Power', '4 × AA']],
      layers: [
        ['back', 'Back shell', 'Holds the battery bay and the cartridge slot. Six tri-wing screws keep it shut, a head shape picked to keep people out.', () => {
          const o = gbOutline(0, 0, 90, 148, 18);
          return { svg: prism(o, 0, 15, '#CFCEC8')
            + top(gbOutline(4, 4, 82, 140, 14), 15, '#B4B3AD')
            + top(rect(12, 0, 66, 9), 15, '#45484D')
            + top(rect(14, 82, 62, 58), 15, '#A5A49E')
            + [[8, 20], [82, 20], [8, 76], [82, 76], [30, 132], [60, 132]].map(([x, y]) => cyl(x, y, 2.6, 15, 1.2, '#8E9196', { sw: 0.5 })).join(''),
            a: anchor(o, 15) };
        }],
        ['batt', 'Batteries', 'Four AA cells. Roughly 10 to 30 hours of play, depending on the game and the batteries.', () => {
          let s = ''; [0, 1, 2, 3].forEach((i) => { const y = 84 + i * 14;
            s += box(18, y, 50, 13, 18, 12, '#D9DAD5') + box(18, y, 14, 13, 18, 12.2, '#2A2D31') + box(68, y + 4, 3, 5, 22, 4, METAL); });
          return { svg: s, a: anchor(rect(18, 84, 53, 56), 30) };
        }],
        ['main', 'Main board', 'A Sharp CPU at about 4.19 MHz, 8 KB of work RAM, 8 KB of video RAM and a four-channel sound chip. The 32-pin cartridge connector runs along the top edge.', () => {
          const b = rect(5, 6, 80, 136);
          return { svg: prism(b, 30, 1.6, PCB)
            + line([[34, 80], [20, 80], [20, 40], [70, 40], [70, 66]], 31.6, TRACE)
            + line([[44, 92], [44, 112], [72, 112], [72, 130]], 31.6, TRACE)
            + line([[78, 72], [84, 72]], 31.6, TRACE) + line([[12, 100], [30, 100], [30, 130]], 31.6, TRACE)
            + cyl(0.5, 52, 5, 29.4, 4, '#9EA3A8')
            + box(12, 4, 66, 10, 31.6, 7, '#26292C') + line([[14, 9], [76, 9]], 38.6, GOLD, 1.6)
            + box(30, 70, 22, 22, 31.6, 2.8, CHIP) + top(rect(36, 76, 10, 10), 34.4, '#2E3236', { sw: 0.4 })
            + box(58, 66, 20, 9, 31.6, 2.2, CHIP) + box(58, 82, 20, 9, 31.6, 2.2, CHIP)
            + box(14, 108, 10, 6, 31.6, 3, GOLD) + box(14, 118, 10, 6, 31.6, 3, GOLD)
            + box(76, 96, 12, 14, 31.6, 7, '#26292C') + cyl(89.5, 120, 5, 29.4, 4, '#9EA3A8') + box(46, 134, 12, 10, 31.6, 6, '#26292C'),
            a: anchor(b, 31.6) };
        }],
        ['disp', 'Display board', 'The 160 × 144 reflective LCD in four shades, and the contacts every button presses. No backlight: you played wherever the light was good.', () => {
          const b = rect(5, 6, 80, 136);
          return { svg: prism(b, 44, 1.6, PCB)
            + [[24, 100], [60, 101], [74, 94]].map(([x, y]) => top(rect(x - 5, y - 5, 10, 10), 45.6, GOLD, { sw: 0.5 })).join('')
            + top(rect(30, 122, 8, 5), 45.6, GOLD, { sw: 0.5 }) + top(rect(46, 122, 8, 5), 45.6, GOLD, { sw: 0.5 })
            + line([[24, 106], [24, 116], [60, 116], [60, 107]], 45.6, TRACE) + line([[74, 100], [80, 100], [80, 132]], 45.6, TRACE)
            + box(36, 65, 18, 7, 45.6, 1, GOLD)
            + box(14, 13, 62, 52, 45.6, 3.2, METAL) + top(rect(20, 18, 50, 42), 48.8, '#9BA693', { sw: 0.6 })
            + line([[24, 22], [66, 22]], 48.8, 'rgba(255,255,255,.55)', 1.4),
            a: anchor(b, 45.6) };
        }],
        ['front', 'Front shell', 'Gray ABS plastic and that one rounded corner. Holes for every control, speaker slots at the bottom right.', () => {
          const o = gbOutline(0, 0, 90, 148, 18);
          return { svg: prism(o, 44, 12, '#D3D2CC')
            + top(rect(10, 10, 70, 58), 56, '#4A4E55')
            + top(cross(24, 100, 12, 4.6), 56, '#7D7F7A', { sw: 0.5 })
            + top(circ(60, 101, 6.6, 16), 56, '#7D7F7A', { sw: 0.5 }) + top(circ(74, 94, 6.6, 16), 56, '#7D7F7A', { sw: 0.5 })
            + top(rrect(29, 121, 10, 6, 3), 56, '#7D7F7A', { sw: 0.5 }) + top(rrect(45, 121, 10, 6, 3), 56, '#7D7F7A', { sw: 0.5 })
            + [0, 1, 2, 3, 4, 5].map((i) => line([[60 + i * 4, 140], [68 + i * 4, 132]], 56, '#8C8B86', 1.6)).join(''),
            a: anchor(o, 56) };
        }],
        ['btns', 'Buttons', 'D-pad, A and B, Start and Select: hard caps over rubber domes. The cross-shaped pad came out of Gunpei Yokoi’s Game & Watch designs.', () => ({
          svg: prism(cross(24, 100, 11, 4), 58, 4, '#2A2C2F') + top(circ(24, 100, 2.2, 10), 62, '#3A3D41', { sw: 0.4 })
            + prism(rrect(30, 122, 8, 4, 2), 58, 2.4, '#8C8F94') + prism(rrect(46, 122, 8, 4, 2), 58, 2.4, '#8C8F94')
            + cyl(60, 101, 6, 58, 4, '#7D2F55') + cyl(74, 94, 6, 58, 4, '#7D2F55'),
          a: anchor(rect(13, 88, 67, 38), 62) })],
        ['lens', 'Screen lens', 'The printed lens and bezel over the display, with the red power LED to the left of the screen.', () => {
          const b = rect(8, 8, 74, 62);
          return { svg: prism(b, 66, 1.4, '#3F434A')
            + top(rect(20, 17, 50, 42), 67.4, '#A9B3A2', { op: 0.85 })
            + top(rect(11.5, 34, 3, 3), 67.4, 'var(--accent)', { sw: 0.4 })
            + line([[14, 13], [76, 13]], 67.4, '#6B6F76') + line([[14, 64], [76, 64]], 67.4, '#6B6F76'),
            a: anchor(b, 67.4) };
        }]
      ]
    },
    {
      key: 'n64', tab: 'N64', name: 'Nintendo 64 Controller', short: 'N64 Controller', model: 'NUS-005', year: '1996', W: 160, H: 120, ztop: 38, s: 1.62,
      outline: () => trident(),
      record: [['Released', 'June 1996, Japan'], ['Inputs', 'Analog stick · D-pad · 10 buttons'], ['Port', 'Accessory slot (Controller Pak, Rumble Pak)'], ['Console', 'Nintendo 64 · four controller ports']],
      layers: [
        ['rear', 'Rear shell', 'The back of the three-prong shell, with the accessory slot for a Controller Pak memory card or the Rumble Pak.', () => {
          const o = trident();
          return { svg: prism(o, 0, 11, '#9C9FA4') + top(trident(4), 11, '#86898E')
            + top(rect(64, 72, 32, 30), 11, '#2A2C2F') + line([[66, 76], [94, 76]], 11, '#55585C')
            + [[30, 40], [130, 40], [80, 16], [80, 96]].map(([x, y]) => cyl(x, y, 2.6, 11, 1.2, '#7A7D82', { sw: 0.5 })).join(''),
            a: anchor(o, 11) };
        }],
        ['z', 'Z trigger', 'The trigger under the middle grip. Hold the center prong and your index finger lands right on it.', () => {
          const b = rrect(72, 60, 16, 22, 4);
          return { svg: prism(b, 14, 7, '#6E7177'), a: anchor(b, 21) };
        }],
        ['main', 'Main board', 'A small controller chip reads every button and the stick, then sends it all down the cable to the console.', () => {
          const b = rrect(18, 8, 124, 46, 6);
          return { svg: prism(b, 24, 1.6, PCB)
            + line([[40, 30], [60, 30], [60, 44], [100, 44], [100, 30], [120, 30]], 25.6, TRACE) + line([[80, 12], [80, 24]], 25.6, TRACE)
            + [[28, 38], [106, 36], [118, 46], [138, 30]].map(([x, y]) => top(rect(x - 4, y - 4, 8, 8), 25.6, GOLD, { sw: 0.4 })).join('')
            + box(70, 14, 20, 12, 25.6, 2.4, CHIP) + box(76, 0, 8, 10, 25.6, 4, '#26292C') + top(rect(64, 28, 32, 20), 25.6, '#2F5A42', { sw: 0.4 }),
            a: anchor(b, 25.6) };
        }],
        ['stick', 'Analog stick', 'The stick turns two slotted wheels between light sensors. That plastic grinds down with use, which is why old sticks feel loose.', () => {
          const b = rect(66, 38, 28, 28);
          return { svg: prism(b, 30, 9, '#C9CCD0') + prism(circ(70, 52, 5, 16), 39, 1.4, '#E2E3DF') + prism(circ(80, 42, 5, 16), 39, 1.4, '#E2E3DF')
            + top(rect(68, 40, 4, 4), 39, '#C9963A', { sw: 0.4 }) + top(rect(88, 60, 4, 4), 39, '#C9963A', { sw: 0.4 })
            + cyl(80, 52, 3, 39, 6, '#3A3D41'),
            a: anchor(b, 39) };
        }],
        ['front', 'Front shell', 'Three prongs: hold the left and middle for the D-pad, or the middle and right for the stick.', () => {
          const o = trident();
          return { svg: prism(o, 26, 9, '#B8BBC0')
            + top(cross(28, 38, 11, 4.4), 35, '#7E8186', { sw: 0.5 })
            + top(circ(80, 52, 10, 20), 35, '#55585C', { sw: 0.5 })
            + [[118, 46], [106, 36], [80, 26], [138, 22], [146, 30], [138, 38], [130, 30]].map(([x, y], i) => top(circ(x, y, i < 2 ? 6.4 : i === 2 ? 4.4 : 4.2, 14), 35, '#7E8186', { sw: 0.5 })).join(''),
            a: anchor(o, 35) };
        }],
        ['btns', 'Buttons', 'A and B, four yellow C buttons for the camera, Start in the middle, the D-pad, and L and R along the top edge.', () => ({
          svg: prism(cross(28, 38, 10, 4), 37, 3, '#4A4D52')
            + prism(rrect(8, -4, 34, 7, 3), 34, 4, '#8E9196') + prism(rrect(118, -4, 34, 7, 3), 34, 4, '#8E9196')
            + cyl(80, 26, 4, 37, 2.6, '#B8343A')
            + cyl(106, 36, 5.8, 37, 3, '#3F7A4A') + cyl(118, 46, 5.8, 37, 3, '#2F5FA8')
            + [[138, 22], [146, 30], [138, 38], [130, 30]].map(([x, y]) => cyl(x, y, 3.8, 37, 2.6, '#D9B23A')).join(''),
          a: anchor(rect(8, -4, 144, 54), 40) })],
        ['cap', 'Stick cap', 'The cap of the 3D Stick: one of the first analog sticks on a mainstream console controller.', () => ({
          svg: cyl(80, 52, 2.6, 43, 5, '#3A3D41') + cyl(80, 52, 8, 48, 3, '#9C9FA4') + top(circ(80, 52, 6, 18), 51, '#8C8F94', { sw: 0.5 }),
          a: anchor(circ(80, 52, 8), 51) })]
      ]
    },
    {
      key: 'walkman', tab: 'Walkman', name: 'Walkman', model: 'TPS-L2', year: '1979', W: 89, H: 134, ztop: 88,
      outline: () => rrect(0, 0, 89, 134, 5),
      record: [['Released', 'July 1979, Japan'], ['Price', '¥33,000'], ['Format', 'Cassette · playback only'], ['Power', '2 × AA']],
      layers: [
        ['back', 'Back case', 'Metal case with two headphone jacks on top, so two people could listen to the same tape at once.', () => {
          const o = rrect(0, 0, 89, 134, 5);
          return { svg: prism(o, 0, 12, '#6E86A3') + top(rrect(4, 4, 81, 126, 3), 12, '#566D88')
            + cyl(20, 2, 4, 12, 4, '#26292C') + cyl(34, 2, 4, 12, 4, '#26292C') + top(circ(20, 2, 1.6, 10), 16, METAL, { sw: 0.4 }) + top(circ(34, 2, 1.6, 10), 16, METAL, { sw: 0.4 }),
            a: anchor(o, 12) };
        }],
        ['batt', 'Batteries', 'Two AA cells, loaded from the side.', () => ({
          svg: box(10, 96, 50, 14, 14, 13, '#D9DAD5') + box(10, 96, 14, 14, 14, 13.2, '#2A2D31') + box(10, 112, 50, 14, 14, 13, '#D9DAD5') + box(10, 112, 14, 14, 14, 13.2, '#2A2D31'),
          a: anchor(rect(10, 96, 50, 30), 27) })],
        ['pcb', 'Circuit board', 'Amplifies the playback head’s tiny signal, enough to drive two pairs of headphones.', () => {
          const b = rect(6, 6, 77, 40);
          return { svg: prism(b, 28, 1.6, PCB) + line([[24, 24], [24, 38], [60, 38]], 29.6, TRACE)
            + box(16, 14, 16, 10, 29.6, 2.4, CHIP) + box(40, 12, 12, 8, 29.6, 2.2, CHIP)
            + cyl(72, 20, 3, 29.6, 5, GOLD) + cyl(62, 30, 4, 29.6, 7, '#2F4A7A'),
            a: anchor(b, 29.6) };
        }],
        ['mech', 'Tape mechanism', 'Flywheel, motor, capstan, pinch roller and the playback head. The capstan pulls tape past the head at a steady 4.76 cm per second.', () => {
          const b = rrect(4, 50, 81, 80, 3);
          return { svg: prism(b, 40, 1.6, METAL)
            + box(30, 52, 20, 9, 41.6, 8, '#6B6F74') + top(rect(36, 52, 8, 3), 49.6, GOLD, { sw: 0.4 })
            + cyl(70, 60, 6, 41.6, 8, '#26292C') + cyl(82, 62, 2, 41.6, 10, METAL)
            + cyl(36, 96, 22, 41.6, 4, '#9DA3A9') + top(circ(36, 96, 4, 14), 45.6, '#5C6166', { sw: 0.5 })
            + cyl(70, 112, 9, 41.6, 11, '#5C6166'),
            a: anchor(b, 41.6) };
        }],
        ['tape', 'Cassette', 'A standard compact cassette. The TPS-L2 could only play: there was no record head.', () => {
          const b = rect(12, 26, 64, 100);
          return { svg: prism(b, 56, 12, '#2E3236') + top(rect(22, 46, 44, 60), 68, '#1D2023')
            + cyl(44, 60, 10, 68, 0.8, '#E2E2DE') + cyl(44, 92, 10, 68, 0.8, '#E2E2DE')
            + top(circ(44, 60, 3.4, 12), 68.8, '#2E3236', { sw: 0.4 }) + top(circ(44, 92, 3.4, 12), 68.8, '#2E3236', { sw: 0.4 })
            + top(rect(12, 110, 64, 14), 68, '#D9DAD5', { sw: 0.5 }),
            a: anchor(b, 68) };
        }],
        ['lid', 'Lid and window', 'Blue and silver metal with a window to watch the reels turn. Barely bigger than the cassette it plays.', () => {
          const o = rrect(0, 0, 89, 134, 5);
          return { svg: prism(o, 76, 4, '#C9CED3') + top(rect(0, 0, 89, 22), 80, '#5E7896') + top(rect(14, 34, 60, 84), 80, '#2A2E33', { op: 0.82 })
            + line([[18, 40], [70, 40]], 80, 'rgba(255,255,255,.35)', 1.4),
            a: anchor(o, 80) };
        }],
        ['ctrl', 'Controls', 'Play, stop, fast-forward and rewind along the top, plus the orange hotline button: press it and a built-in mic talks over the music.', () => ({
          svg: [10, 24, 38, 52].map((x) => box(x, 3, 11, 10, 84, 4, '#A9AEB3')).join('') + box(68, 3, 12, 10, 84, 4, '#E4531B'),
          a: anchor(rect(10, 3, 70, 10), 88) })]
      ]
    }
  ];

  /* ---------- markup ---------- */
  let dev = 0, sel = -1, auto = null, touched = false, forced = null, scrollE = 0, hoverT = null, hoverWant = -1, hoverLock = 0;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEP = 3000;
  const pad2 = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const buzz = () => { if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(6); };

  root.innerHTML = `
    <div class="study-devs" role="tablist" aria-label="Choose a device" style="--n:${STUDY.length}">${STUDY.map((d, i) => `<button type="button" role="tab" data-dev="${i}" aria-label="${esc(d.name)}, ${d.year}"><span class="sd-name"><span class="sd-pad"></span>${esc(d.tab || d.short || d.name)}</span><span class="sd-yr">${d.year}</span></button>`).join('')}</div>
    <div class="study-stage" data-stage>
      <div class="study-tilt" data-tilt><svg class="study-svg" role="img" aria-label=""></svg></div>
      <button type="button" class="sn-toggle" data-toggle aria-pressed="false">Assemble</button>
    </div>
    <div class="study-panel">
      <h3 class="h2 mt-1" data-title></h3>
      <ol class="study-parts" data-parts></ol>
      <div class="study-sheet" data-sheet>
        <div class="ss-seg" data-seg></div>
        <div class="ss-row">
          <button type="button" class="ss-btn" data-step="-1" aria-label="Previous layer">‹</button>
          <div class="ss-head"><span class="ss-n" data-sn></span><span class="ss-name" data-sname></span></div>
          <button type="button" class="ss-btn" data-step="1" aria-label="Next layer">›</button>
        </div>
        <p class="ss-note" data-snote aria-live="polite"></p>
      </div>
      <details class="study-rec record"><summary><span class="label">Specimen record</span><span class="label" data-year></span></summary><dl data-record></dl></details>
    </div>`;
  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const svg = $('.study-svg');
  svg.style.setProperty('--gap', GAP + 'px');
  if (window.innerWidth > 900 && window.innerHeight >= 880) $('.study-rec').open = true;

  /* the label column sits right of the drawing; the floor grid and shadow sit under it */
  /* the whole study (tabs, specimen, layer card) should fit one screen: the explode gap is sized to the screen height */
  let FIT_VH = window.innerHeight, FIT_W = window.innerWidth;
  function fitH() {
    if (window.innerWidth > 900) return Math.max(380, Math.min(620, FIT_VH - 250));
    return Math.max(250, Math.min(520, FIT_VH - 420));
  }
  function build(d) {
    const n = d.layers.length;
    S = d.s || 2.05;
    {
      const ox = d.H * C * S + 30, lx = ox + d.W * C * S + 40, w0 = window.innerWidth <= 620 ? lx - 20 : lx + 250;
      const h0 = 26 + d.ztop * S + (d.W + d.H) * 0.5 * S + 8 * S + 30;
      const wr = (svg.parentElement && svg.parentElement.clientWidth) || Math.min(window.innerWidth - 32, 600);
      const sc = wr / w0, hmax = fitH();
      GAP = Math.max(30, Math.min(84, (hmax / sc - h0) / (n - 1)));
      svg.style.maxHeight = ((h0 + (n - 1) * GAP) * sc > hmax + 2) ? hmax + 'px' : '';
    }
    svg.style.setProperty('--gap', GAP + 'px');
    OX = d.H * C * S + 30;
    OY = 26 + (n - 1) * GAP + d.ztop * S;
    const LX = OX + d.W * C * S + 40;
    const body = d.layers.map(([id, name], i) => {
      const g = d.layers[i][3](), [ax, ay, az] = g.a, ly = P(d.W, 0, az)[1], jx = LX - 44 + i * 4;
      /* 90° leader: out from the part, up or down to its row, across to the label */
      const lead = Math.abs(ay - ly) < 1 ? `M${(ax + 4).toFixed(1)} ${ay.toFixed(1)} H${LX - 12}` : `M${(ax + 4).toFixed(1)} ${ay.toFixed(1)} H${jx} V${ly.toFixed(1)} H${LX - 12}`;
      return `<g class="ly" data-p="${id}" style="--i:${i}">${g.svg}
        <g class="lab"><path d="${lead}" stroke="var(--trace)" stroke-width="1" fill="none"/>
          <rect class="lab-pad" x="${LX - 12}" y="${(ly - 5).toFixed(1)}" width="10" height="10"/>
          <text x="${LX + 6}" y="${(ly + 4.5).toFixed(1)}" class="t">${pad2(n - i)} · ${esc(name.toUpperCase())}</text></g></g>`;
    }).join('');
    let floor = '';
    for (let k = -20; k <= d.W + 20; k += 10) floor += line([[k, -20], [k, d.H + 20]], -8, 'rgba(15,18,21,.07)', 0.8);
    for (let k = -20; k <= d.H + 20; k += 10) floor += line([[-20, k], [d.W + 20, k]], -8, 'rgba(15,18,21,.07)', 0.8);
    const shadow = top(d.outline().map(([x, y]) => [x + 3, y + 4]), -8, 'rgba(15,18,21,.12)', { stroke: 'none' });
    /* phones drop the label column (the chip list names the layers) so the drawing can be bigger */
    const compact = window.innerWidth <= 620;
    const w = compact ? LX - 20 : LX + 250, h = OY + (d.W + d.H) * 0.5 * S + 8 * S + 30;
    return { vb: `0 0 ${w.toFixed(0)} ${h.toFixed(0)}`, html: `<g class="floor">${floor}${shadow}</g>${body}` };
  }

  /* ---------- explode amount: follows the scroll, unless someone takes over ---------- */
  const amount = () => (forced != null ? forced : scrollE);
  function apply() {
    const e = amount();
    svg.style.setProperty('--e', e.toFixed(3));
    svg.classList.toggle('open', e > 0.6);
    const t = $('[data-toggle]');
    t.textContent = e > 0.5 ? 'Assemble' : 'Explode';
    t.setAttribute('aria-pressed', String(e <= 0.5));
  }
  function onScroll() {
    const r = $('[data-stage]').getBoundingClientRect(), vh = window.innerHeight;
    scrollE = reduce ? 1 : Math.max(0, Math.min(1, (vh * 0.78 - r.top) / (vh * 0.5)));
    if (forced == null) apply();
    /* phones: the layer card pins to the bottom of the screen only once the specimen is in view */
    $('[data-sheet]').classList.toggle('is-pinned', r.top < vh * 0.55 && r.bottom > vh * 0.35);
  }
  let ticking = false;
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); } }, { passive: true });
  window.addEventListener('resize', () => {
    onScroll();
    /* rebuild only when the width really changes (rotation, window resize), not when a phone's address bar slides */
    if (Math.abs(window.innerWidth - FIT_W) > 40) { FIT_W = window.innerWidth; FIT_VH = window.innerHeight; clearTimeout(window.__studyFit); window.__studyFit = setTimeout(draw, 200); }
  });

  function draw() {
    const d = STUDY[dev];
    svg.classList.add('swap');
    setTimeout(() => {
      const b = build(d);
      svg.setAttribute('viewBox', b.vb); svg.innerHTML = b.html;
      svg.setAttribute('aria-label', `Exploded view of the ${d.name} ${d.model}: ${d.layers.map((l) => l[1]).reverse().join(', ')}.`);
      $$('.study-svg .ly').forEach((g) => {
        const i = d.layers.length - 1 - d.layers.findIndex((l) => l[0] === g.dataset.p);
        /* hover intent: the pointer has to settle on a layer briefly, and a fresh pick holds for a moment,
           so layers that sit close together don't flicker as the picked one lifts */
        g.addEventListener('mouseenter', () => {
          if (!matchMedia('(hover: hover)').matches) return;
          hoverWant = i; clearTimeout(hoverT);
          hoverT = setTimeout(() => { if (hoverWant === i && sel !== i && Date.now() > hoverLock) { pick(i, true); hoverLock = Date.now() + 420; } }, 150);
        });
        g.addEventListener('mouseleave', () => { if (hoverWant === i) hoverWant = -1; });
        g.addEventListener('click', () => { pick(i, true); buzz(); });
      });
      /* a new device arrives assembled, then comes apart */
      svg.classList.add('anim'); svg.style.setProperty('--e', '0'); svg.classList.remove('open');
      requestAnimationFrame(() => { svg.classList.remove('swap'); setTimeout(() => { apply(); setTimeout(() => svg.classList.remove('anim'), 1100); }, reduce ? 0 : 260); });
      paint();
    }, reduce ? 0 : 180);
    $('[data-title]').innerHTML = `${esc(d.short || d.name)} <span class="nw">${esc(d.model)}<span class="dot">.</span></span>`;
    $('[data-year]').textContent = d.year;
    $('[data-record]').innerHTML = d.record.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    const list = [...d.layers].reverse();
    $('[data-parts]').innerHTML = list.map(([, name], i) => `<li><button type="button" data-part="${i}"><span class="sp-n">${pad2(i + 1)}</span><span class="sp-name">${esc(name)}</span><span class="sp-go" aria-hidden="true">→</span></button></li>`).join('');
    $('[data-seg]').innerHTML = list.map(([, name], i) => `<button type="button" data-segi="${i}" aria-label="${pad2(i + 1)} ${esc(name)}"><i></i></button>`).join('');
    $$('[data-part]').forEach((b) => b.addEventListener('click', () => pick(+b.dataset.part, true)));
    $$('[data-segi]').forEach((b) => b.addEventListener('click', () => { pick(+b.dataset.segi, true); buzz(); }));
    $$('[data-dev]').forEach((b, i) => { b.setAttribute('aria-selected', String(i === dev));  });
  }

  function paint() {
    const layers = STUDY[dev].layers, list = [...layers].reverse(), p = sel >= 0 ? list[sel] : null;
    svg.classList.toggle('focus', !!p);
    const at = p ? layers.findIndex((l) => l[0] === p[0]) : -1;
    $$('.study-svg .ly').forEach((g, k) => { g.classList.toggle('on', !!p && g.dataset.p === p[0]); g.classList.toggle('above', !!p && k > at); });
    $$('[data-part]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.part === sel)));
    $$('[data-segi]').forEach((b) => { const i = +b.dataset.segi; b.classList.toggle('done', sel >= 0 && i < sel); b.classList.toggle('now', i === sel); b.classList.toggle('run', i === sel && !!auto); });
    $('[data-sn]').textContent = p ? `${pad2(sel + 1)} / ${pad2(list.length)}` : `${pad2(list.length)} layers`;
    $('[data-sname]').textContent = p ? p[1] : 'Tap a layer';
    $('[data-snote]').textContent = p ? p[2] : 'Tap any layer of the specimen, or step through them with the arrows.';
  }
  function pick(i, byUser) {
    if (byUser) { touched = true; stop(); if (amount() < 0.95) { forced = 1; svg.classList.add('anim'); apply(); setTimeout(() => svg.classList.remove('anim'), 1000); } }
    sel = i; paint();
  }
  function step(n) {
    const len = STUDY[dev].layers.length;
    pick(sel < 0 ? (n > 0 ? 0 : len - 1) : (sel + n + len) % len, true); buzz();
  }
  function setDev(i) { dev = (i + STUDY.length) % STUDY.length; sel = -1; draw(); }

  root.addEventListener('click', (e) => { const b = e.target.closest('[data-dev]'); if (b) { touched = true; stop(); setDev(+b.dataset.dev); } });
  $$('[data-step]').forEach((b) => b.addEventListener('click', () => step(+b.dataset.step)));
  $('[data-toggle]').addEventListener('click', () => {
    touched = true; stop();
    forced = amount() > 0.5 ? 0 : 1;
    if (forced === 0) { sel = -1; paint(); }
    svg.classList.add('anim'); apply(); setTimeout(() => svg.classList.remove('anim'), 1000);
  });

  /* swipes: across the specimen changes device, across the card changes layer */
  function swipe(el, fn) {
    let x0 = null, y0 = null;
    el.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
    el.addEventListener('pointerup', (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) { touched = true; stop(); fn(dx < 0 ? 1 : -1); }
    });
  }
  swipe($('[data-stage]'), (n) => setDev(dev + n));
  swipe($('[data-sheet]'), (n) => step(n));

  /* 3D: the specimen tilts toward the pointer (desktop) */
  const tilt = $('[data-tilt]'), stage = $('[data-stage]');
  if (!reduce && matchMedia('(hover: hover)').matches) {
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.transform = `rotateX(${(-py * 8).toFixed(2)}deg) rotateY(${(px * 11).toFixed(2)}deg)`;
    });
    stage.addEventListener('pointerleave', () => { tilt.style.transform = ''; });
  }

  /* until someone touches it, walk through the layers once it has come apart */
  function start() {
    if (reduce || touched || auto) return;
    auto = setInterval(() => { if (amount() < 0.95) return; sel = (sel + 1) % STUDY[dev].layers.length; paint(); }, STEP);
  }
  function stop() { clearInterval(auto); auto = null; $$('[data-segi]').forEach((b) => b.classList.remove('run')); }
  new IntersectionObserver((es) => es.forEach((en) => (en.isIntersecting ? start() : stop())), { threshold: 0.3 }).observe(root);
  root.style.setProperty('--step', STEP + 'ms');

  draw(); onScroll();
})();
