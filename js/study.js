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
  const C = Math.cos(Math.PI / 6), S = 2.05;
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
      key: 'dmg', name: 'Game Boy', model: 'DMG-01', year: '1989', W: 90, H: 148, ztop: 68,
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
      key: 'walkman', name: 'Walkman', model: 'TPS-L2', year: '1979', W: 89, H: 134, ztop: 88,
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
  let dev = 0, sel = -1, auto = null, touched = false;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad2 = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  root.innerHTML = `
    <div class="study-stage brackets" data-stage><span class="br tl"></span><span class="br tr"></span><span class="br bl"></span><span class="br bnr"></span>
      <div class="study-tilt" data-tilt><svg class="study-svg" role="img" aria-label=""></svg></div>
      <div class="study-nav">
        <button type="button" class="study-arrow" data-go="-1" aria-label="Previous device">←</button>
        <div class="study-dots" role="tablist" aria-label="Devices">${STUDY.map((d, i) => `<button type="button" role="tab" data-dev="${i}" aria-label="${esc(d.name)} ${esc(d.model)}"></button>`).join('')}</div>
        <button type="button" class="study-toggle" data-toggle>Assemble</button>
        <button type="button" class="study-arrow" data-go="1" aria-label="Next device">→</button>
      </div>
    </div>
    <div class="study-panel">
      <span class="label label--accent" data-count></span>
      <h3 class="h2 mt-1" data-title></h3>
      <div class="record mt-2"><header><span class="label">Specimen record</span><span class="label" data-year></span></header><dl data-record></dl></div>
      <ol class="study-parts" data-parts></ol>
      <div class="study-detail" data-detail aria-live="polite"></div>
    </div>`;
  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const svg = $('.study-svg');
  svg.style.setProperty('--gap', GAP + 'px');

  /* the label column sits right of the drawing; the floor grid and shadow sit under it */
  function build(d) {
    const n = d.layers.length;
    GAP = window.innerWidth <= 620 ? 64 : 84; svg.style.setProperty('--gap', GAP + 'px');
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

  function draw() {
    const d = STUDY[dev];
    svg.classList.add('swap'); svg.classList.remove('open');
    setTimeout(() => {
      const b = build(d);
      svg.setAttribute('viewBox', b.vb); svg.innerHTML = b.html;
      svg.setAttribute('aria-label', `Exploded view of the ${d.name} ${d.model}: ${d.layers.map((l) => l[1]).reverse().join(', ')}.`);
      svg.classList.remove('swap');
      $$('.study-svg .ly').forEach((g) => {
        const i = d.layers.length - 1 - d.layers.findIndex((l) => l[0] === g.dataset.p);
        g.addEventListener('mouseenter', () => { if (matchMedia('(hover: hover)').matches) pick(i, true); });
        g.addEventListener('click', () => pick(i, true));
      });
      setTimeout(() => { svg.classList.add('open'); $('[data-toggle]').textContent = 'Assemble'; }, reduce ? 0 : 500);
      paint();
    }, reduce ? 0 : 200);
    $('[data-count]').textContent = `Specimen study · ${pad2(dev + 1)} of ${pad2(STUDY.length)}`;
    $('[data-title]').innerHTML = `${esc(d.name)} <span class="nw">${esc(d.model)}<span class="dot">.</span></span>`;
    $('[data-year]').textContent = d.year;
    $('[data-record]').innerHTML = d.record.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    $('[data-parts]').innerHTML = [...d.layers].reverse().map(([, name], i) => `<li><button type="button" data-part="${i}"><span class="sp-n">${pad2(i + 1)}</span><span class="sp-name">${esc(name)}</span></button></li>`).join('');
    $$('[data-part]').forEach((b) => b.addEventListener('click', () => pick(+b.dataset.part, true)));
    $$('[data-dev]').forEach((b, i) => b.setAttribute('aria-selected', String(i === dev)));
  }
  function paint() {
    const list = [...STUDY[dev].layers].reverse(), p = sel >= 0 ? list[sel] : null;
    svg.classList.toggle('focus', !!p);
    const at = p ? STUDY[dev].layers.findIndex((l) => l[0] === p[0]) : -1;
    $$('.study-svg .ly').forEach((g, k) => { g.classList.toggle('on', !!p && g.dataset.p === p[0]); g.classList.toggle('above', !!p && k > at); });
    $$('[data-part]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.part === sel)));
    $('[data-detail]').innerHTML = p
      ? `<span class="label">${pad2(sel + 1)} · ${esc(p[1])}</span><p>${esc(p[2])}</p>`
      : `<span class="label">Select a layer</span><p>Hover or tap any layer of the specimen to see what it does.</p>`;
    const on = root.querySelector(`[data-part="${sel}"]`);
    if (on && touched && window.innerWidth <= 900) on.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }
  function pick(i, byUser) {
    if (byUser) { touched = true; stop(); }
    if (!svg.classList.contains('open')) { svg.classList.add('open'); $('[data-toggle]').textContent = 'Assemble'; }
    sel = i; paint();
  }
  function go(n) { dev = (dev + n + STUDY.length) % STUDY.length; sel = -1; draw(); }

  $$('[data-go]').forEach((b) => b.addEventListener('click', () => { touched = true; stop(); go(+b.dataset.go); }));
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-dev]'); if (b) { touched = true; stop(); dev = +b.dataset.dev; sel = -1; draw(); } });
  $('[data-toggle]').addEventListener('click', () => {
    touched = true; stop();
    const open = svg.classList.toggle('open');
    if (!open) { sel = -1; paint(); }
    $('[data-toggle]').textContent = open ? 'Assemble' : 'Explode';
  });

  /* swipe the stage to change devices */
  let x0 = null, y0 = null;
  const stage = $('[data-stage]');
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) { touched = true; stop(); go(dx < 0 ? 1 : -1); }
  });

  /* 3D: the specimen tilts toward the pointer */
  const tilt = $('[data-tilt]');
  if (!reduce && matchMedia('(hover: hover)').matches) {
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.transform = `rotateX(${(-py * 8).toFixed(2)}deg) rotateY(${(px * 11).toFixed(2)}deg)`;
    });
    stage.addEventListener('pointerleave', () => { tilt.style.transform = ''; });
  }

  /* until someone touches it, walk through the layers while it's on screen */
  function start() { if (reduce || touched || auto) return; auto = setInterval(() => { if (!svg.classList.contains('open')) return; sel = (sel + 1) % STUDY[dev].layers.length; paint(); }, 2800); }
  function stop() { clearInterval(auto); auto = null; }
  new IntersectionObserver((es) => es.forEach((en) => (en.isIntersecting ? start() : stop())), { threshold: 0.35 }).observe(root);

  draw();
})();
