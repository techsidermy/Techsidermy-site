/* Techsidermy Lab · Bench mode (/lab?tv)
   An always-on view for the wall TV (and any desktop window): live circuit-board background
   where each visitor sends a packet down a trace, a rotating 3D "T", live visitors, a 24h
   traffic heartbeat, the pipeline, what's on the bench, and an auto night mode.
   lab.js handles sign-in and data, then calls LabTV.render(ctx) on every load/refresh.
   Live traffic comes straight from Umami's read-only share link (public by design, CORS-open),
   so the TV polling costs no Netlify function calls. */
(function () {
  'use strict';
  const SHARE_ID = 'KvKFZPIXRHysjBLS';
  const G = 'https://gateway-us.umami.is/api';
  const TZ = 'America/Phoenix';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem('tv.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
                  set(k, v) { try { localStorage.setItem('tv.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };

  let ctx = null, root = null, mounted = false;
  const live = { active: 0, today: null, month: null, events: {}, hours: [], feed: [], seen: new Set(), primed: false, error: '' };
  let mode = store.get('mode', 'auto');      // auto | day | night
  let sound = store.get('sound', false);
  let night = false;
  let paidSeen = null;

  /* ---------- labels ---------- */
  const EVENT = {
    'intake-start': 'Started a commission', 'intake-step': 'Filling out the form', 'intake-pay-view': 'Reached payment',
    'intake-paid': 'Paid for a commission', 'intake-hosted': 'Went to hosted checkout', 'promo-applied': 'Applied a promo code',
    'cta-commission': 'Tapped Commission', 'cta-shop': 'Tapped Shop', 'buy-click': 'Tapped Buy', outbound: 'Followed an outside link'
  };
  function page(p) {
    p = (p || '/').replace(/\.html$/, '').replace(/\/$/, '') || '/';
    if (p === '/' || p === '/index') return 'Home';
    if (p === '/archive') return 'Shop';
    if (p === '/submit') return 'Commission form';
    if (p === '/practice') return 'The practice';
    if (p === '/status') return 'Order status';
    const m = p.match(/specimen-(\d+)/); if (m) return 'Specimen Nº ' + m[1];
    return p;
  }
  const ago = (iso) => { const s = Math.max(0, (Date.now() - new Date(iso)) / 1e3); return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + 'm' : Math.floor(s / 3600) + 'h'; };
  const n = (v) => v == null ? '—' : Number(v).toLocaleString('en-US');

  /* ---------- markup ---------- */
  function shell() {
    const el = document.createElement('div');
    el.id = 'tv'; el.className = 'tv';
    el.innerHTML = `
      <canvas class="tv-bg" aria-hidden="true"></canvas>
      <div class="tv-frame">
        <header class="tv-top">
          <div class="tv-mark"><span class="tv-word">TECHSIDERMY</span><span class="tv-lab">LAB</span><span class="tv-sub">Bench 01 · live</span></div>
          <div class="tv-inbox" data-k="inbox-chip" hidden><span class="tv-ib-pad"></span><b data-k="inbox-n">0</b><span data-k="inbox-l">to answer</span></div>
          <div class="tv-live"><span class="tv-dot"></span><b data-k="active">0</b><span data-k="active-l">on the site now</span></div>
          <div class="tv-clock"><b data-k="time"></b><span data-k="date"></span></div>
        </header>

        <section class="tv-logo tv-panel" aria-label="Techsidermy mark">
          <span class="br tl"></span><span class="br tr"></span><span class="br bl"></span><span class="br br_"></span>
          <div class="t3d-scene"><i class="t3d-ring" aria-hidden="true"></i><div class="t3d" data-k="t3d"></div></div>
          <div class="tv-ib" data-k="ib" hidden><h2 class="tv-h tv-ib-h">To answer <span data-k="ib-n"></span></h2><ol data-k="ib-list"></ol></div>
          <div class="tv-logo-foot"><span class="tv-l" data-k="logo-l">Specimen T</span><span data-k="arch"></span></div>
        </section>

        <section class="tv-stats" aria-label="Today">
          <div class="tv-panel tv-stat"><span class="tv-l">Visitors today</span><b data-k="vis">—</b><span class="tv-s" data-k="vis-s"></span></div>
          <div class="tv-panel tv-stat"><span class="tv-l">Page views today</span><b data-k="pv">—</b><span class="tv-s" data-k="pv-s"></span></div>
          <div class="tv-panel tv-stat"><span class="tv-l">Reach · 30 days</span><b data-k="v30">—</b><span class="tv-src" data-k="v30-src"></span><span class="tv-s" data-k="v30-s"></span></div>
          <div class="tv-panel tv-stat"><span class="tv-l">Sales · 30 days</span><b data-k="paid">—</b><span class="tv-s" data-k="paid-s"></span></div>
        </section>

        <section class="tv-panel tv-pipe" aria-label="Pipeline"><h2 class="tv-h">Pipeline</h2><ol data-k="pipe"></ol></section>
        <section class="tv-panel tv-bench" aria-label="On the bench"><h2 class="tv-h">On the bench</h2><ol data-k="bench"></ol></section>

        <section class="tv-panel tv-beat" aria-label="Traffic, last 24 hours">
          <div class="tv-beat-h"><h2 class="tv-h">Heartbeat · 24 h</h2><span class="tv-s" data-k="beat-s"></span></div>
          <div class="tv-beat-plot"><svg data-k="beat" viewBox="0 0 240 60" preserveAspectRatio="none" aria-hidden="true"></svg><i class="tv-scan"></i></div>
          <div class="tv-beat-axis" data-k="axis"></div>
        </section>

        <section class="tv-panel tv-feed" aria-label="Inbox and live activity">
          <h2 class="tv-h">Live</h2><ol data-k="feed"></ol></section>
      </div>

      <div class="tv-night" aria-hidden="true">
        <div class="t3d-scene t3d-night"><i class="t3d-ring" aria-hidden="true"></i><div class="t3d" data-k="t3d-n"></div></div>
        <b class="tv-n-time" data-k="time-n"></b>
        <span class="tv-n-date" data-k="date-n"></span>
        <span class="tv-n-live"><span class="tv-dot"></span><span data-k="night-l"></span></span>
        <span class="tv-n-inbox" data-k="night-ib" hidden></span>
        <dl class="tv-n-stats" data-k="night-stats"></dl>
        <div class="tv-n-beat"><svg data-k="beat-n" viewBox="0 0 240 60" preserveAspectRatio="none"></svg></div>
      </div>

      <div class="tv-order" data-k="order" hidden></div>

      <nav class="tv-ctl" aria-label="Bench mode controls">
        <button type="button" data-c="mode"></button>
        <button type="button" data-c="sound"></button>
        <button type="button" data-c="full">Full screen</button>
        <button type="button" data-c="exit">Exit bench mode</button>
      </nav>`;
    return el;
  }
  const k = (name) => root.querySelector(`[data-k="${name}"]`);

  /* ---------- 3D T: two boxes, six faces each ---------- */
  function buildT(host) {
    const boxes = [
      { w: 9, h: 2.4, d: 2.4, x: 0, y: -3.5, front: 'bar' },
      { w: 2.4, h: 7, d: 2.4, x: 0, y: 1.2, front: 'stem' }
    ];
    host.innerHTML = boxes.map((b) => {
      const f = (cls, w, h, tf) => `<i class="t3d-f ${cls}" style="width:${w}em;height:${h}em;margin:${-h / 2}em 0 0 ${-w / 2}em;transform:translate3d(${b.x}em,${b.y}em,0) ${tf}"></i>`;
      return f('fr ' + b.front, b.w, b.h, `translateZ(${b.d / 2}em)`) +
        f('bk', b.w, b.h, `rotateY(180deg) translateZ(${b.d / 2}em)`) +
        f('sd', b.d, b.h, `rotateY(90deg) translateZ(${b.w / 2}em)`) +
        f('sd', b.d, b.h, `rotateY(-90deg) translateZ(${b.w / 2}em)`) +
        f('tp', b.w, b.d, `rotateX(90deg) translateZ(${b.h / 2}em)`) +
        f('tp', b.w, b.d, `rotateX(-90deg) translateZ(${b.h / 2}em)`);
    }).join('');
  }

  /* ---------- circuit board background ---------- */
  const board = { cv: null, g: null, base: null, W: 0, H: 0, dpr: 1, cell: 24, traces: [], packets: [], flash: 0, last: 0, nextAmbient: 0 };
  function palette() {
    return night
      ? { trace: 'rgba(120,134,146,.14)', pad: 'rgba(120,134,146,.24)', amb: 'rgba(170,182,192,.55)', hot: '#E4531B', bg: '#0C0F12' }
      : { trace: 'rgba(96,108,118,.30)', pad: 'rgba(96,108,118,.44)', amb: 'rgba(60,68,76,.6)', hot: '#E4531B', bg: '#E3E8EB' };
  }
  function buildBoard() {
    const cv = board.cv; const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    Object.assign(board, { W, H, dpr, cell: Math.max(18, Math.round(Math.min(W, H) / 34)) });
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const cols = Math.ceil(W / board.cell) + 1, rows = Math.ceil(H / board.cell) + 1;
    const used = new Uint8Array(cols * rows);
    const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const traces = [];
    const target = Math.round((cols * rows) / 26);
    for (let t = 0; t < target * 3 && traces.length < target; t++) {
      let cx = Math.floor(Math.random() * cols), cy = Math.floor(Math.random() * rows);
      if (used[cy * cols + cx]) continue;
      let dir = Math.floor(Math.random() * 4);
      const pts = [[cx, cy]]; used[cy * cols + cx] = 1;
      const len = 5 + Math.floor(Math.random() * 26); let steps = 0;
      for (let s = 0; s < len; s++) {
        if (s > 1 && Math.random() < 0.2) { dir = (dir + (Math.random() < 0.5 ? 1 : 3)) % 4; pts.push([cx, cy]); }
        const nx = cx + D[dir][0], ny = cy + D[dir][1];
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || used[ny * cols + nx]) break;
        cx = nx; cy = ny; used[cy * cols + cx] = 1; steps++;
      }
      if (steps < 4) continue;
      pts.push([cx, cy]);
      const P = pts.map(([x, y]) => [x * board.cell + 0.5, y * board.cell + 0.5]).filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]);
      let L = 0; const seg = [0];
      for (let i = 1; i < P.length; i++) { L += Math.abs(P[i][0] - P[i - 1][0]) + Math.abs(P[i][1] - P[i - 1][1]); seg.push(L); }
      traces.push({ P, seg, L });
    }
    board.traces = traces;
    drawBase();
  }
  function drawBase() {
    const c = palette(); const { W, H, dpr } = board;
    const off = board.base || (board.base = document.createElement('canvas'));
    off.width = W * dpr; off.height = H * dpr;
    const g = off.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.lineWidth = 1; g.strokeStyle = c.trace; g.fillStyle = c.pad;
    const pad = Math.max(4, Math.round(board.cell * 0.22));
    for (const t of board.traces) {
      g.beginPath(); g.moveTo(t.P[0][0], t.P[0][1]); for (let i = 1; i < t.P.length; i++) g.lineTo(t.P[i][0], t.P[i][1]); g.stroke();
      for (const e of [t.P[0], t.P[t.P.length - 1]]) g.fillRect(e[0] - pad / 2, e[1] - pad / 2, pad, pad);
    }
  }
  function at(t, d) {
    d = Math.max(0, Math.min(t.L, d));
    let i = 1; while (i < t.seg.length - 1 && t.seg[i] < d) i++;
    const a = t.P[i - 1], b = t.P[i], f = (d - t.seg[i - 1]) / Math.max(1, t.seg[i] - t.seg[i - 1]);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, i];
  }
  function spawn(kind) {
    if (!board.traces.length) return;
    const t = board.traces[Math.floor(Math.random() * board.traces.length)];
    const hot = kind !== 'ambient';
    board.packets.push({ t, d: 0, v: (hot ? 0.16 : 0.06) * board.cell / 24, hot, big: kind === 'big', tail: board.cell * (hot ? 4 : 2.5) });
  }
  function burst(count, kind) { for (let i = 0; i < count; i++) setTimeout(() => spawn(kind), i * 140); }
  function frame(now) {
    if (!mounted) return;
    requestAnimationFrame(frame);
    const dt = Math.min(64, now - (board.last || now)); board.last = now;
    const { g, W, H, dpr } = board; const c = palette();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.drawImage(board.base, 0, 0, W, H);
    if (board.flash > 0.01) {
      g.globalAlpha = board.flash * 0.55; g.strokeStyle = c.hot; g.lineWidth = 1.5;
      for (const t of board.traces) { g.beginPath(); g.moveTo(t.P[0][0], t.P[0][1]); for (let i = 1; i < t.P.length; i++) g.lineTo(t.P[i][0], t.P[i][1]); g.stroke(); }
      g.globalAlpha = 1; board.flash *= Math.pow(0.9988, dt);
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && now > board.nextAmbient) { spawn('ambient'); board.nextAmbient = now + (night ? 4200 : 2200) + Math.random() * 1800; }
    board.packets = board.packets.filter((p) => p.d - p.tail < p.t.L);
    for (const p of board.packets) {
      p.d += p.v * dt;
      const head = at(p.t, p.d), from = Math.max(0, p.d - p.tail);
      const pts = [at(p.t, from)]; for (let i = pts[0][2]; i < head[2]; i++) pts.push(p.t.P[i]); pts.push(head);
      const grad = g.createLinearGradient(pts[0][0], pts[0][1], head[0], head[1]);
      const col = p.hot ? c.hot : c.amb;
      grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, col);
      g.strokeStyle = grad; g.lineWidth = p.big ? 2.5 : p.hot ? 2 : 1.25;
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
      if (p.d <= p.t.L) { const s = p.big ? 7 : p.hot ? 5 : 3; g.fillStyle = col; g.fillRect(head[0] - s / 2, head[1] - s / 2, s, s); }
    }
  }

  /* ---------- live traffic (Umami share link) ---------- */
  let share = null;
  async function token() {
    if (share && Date.now() - share.at < 25 * 60e3) return share;
    const r = await fetch(`${G}/share/${SHARE_ID}`); if (!r.ok) throw new Error('share ' + r.status);
    const s = await r.json(); share = { token: s.token, id: s.websiteId, at: Date.now() }; return share;
  }
  async function um(path, site = true) {
    const s = await token();
    const r = await fetch(site ? `${G}/websites/${s.id}${path}` : `${G}${path.replace('{id}', s.id)}`, { headers: { 'x-umami-share-token': s.token, 'x-umami-share-context': '1' } });
    if (r.status === 401) { share = null; throw new Error('token'); }
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  }
  const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  async function pollLive() {
    if (ctx.DEMO) return demoLive();
    try {
      const [a, rt] = await Promise.all([um('/active'), um('/realtime/{id}', false)]);
      live.active = Number(a.visitors ?? a.x ?? 0) || 0;
      const evs = (rt.events || []).slice().sort((x, y) => x.createdAt.localeCompare(y.createdAt));
      for (const e of evs) {
        const key = [e.__type, e.sessionId, e.createdAt, e.eventName, e.urlPath].join('|');
        if (live.seen.has(key)) continue; live.seen.add(key);
        ingest(e, live.primed);
      }
      live.primed = true; live.error = '';
    } catch (e) { live.error = 'Live traffic unavailable'; }
    paintLive();
  }
  async function pollDaily() {
    if (ctx.DEMO) return;
    try {
      const end = Date.now(), m = midnight();
      const [st, ev, pv, s30] = await Promise.all([
        um(`/stats?startAt=${m}&endAt=${end}`),
        um(`/metrics?startAt=${m}&endAt=${end}&type=event&limit=20`).catch(() => []),
        um(`/pageviews?startAt=${end - 24 * 36e5}&endAt=${end}&unit=hour&timezone=${encodeURIComponent(TZ)}`).catch(() => ({})),
        um(`/stats?startAt=${end - 30 * 864e5}&endAt=${end}`).catch(() => null)
      ]);
      const val = (v) => (v && typeof v === 'object' ? v.value : v);
      live.today = { visitors: val(st.visitors), pageviews: val(st.pageviews) };
      if (s30) { const c = s30.comparison || {}; live.month = { visitors: val(s30.visitors), prev: c.visitors != null ? val(c.visitors) : (s30.visitors && s30.visitors.prev) }; }
      live.events = Object.fromEntries((ev || []).map((x) => [x.x, x.y]));
      const map = Object.fromEntries((pv.pageviews || []).map((p) => [new Date(p.x).getTime(), p.y]));
      const h0 = new Date(); h0.setMinutes(0, 0, 0);
      live.hours = Array.from({ length: 24 }, (_, i) => { const t = h0.getTime() - (23 - i) * 36e5; return { t, y: map[t] || 0 }; });
    } catch (e) { /* keep last numbers */ }
    paintLive();
  }
  function ingest(e, fresh) {
    const type = e.__type, name = e.eventName;
    if (type === 'session') { if (fresh) spawn('visit'); return; }
    const text = type === 'event' ? (EVENT[name] || name) : 'Viewing ' + page(e.urlPath);
    const where = [e.city, e.country].filter(Boolean).join(', ');
    live.feed.unshift({ at: e.createdAt, text, where, hot: type === 'event' && /pay|paid|buy/.test(name || '') });
    live.feed = live.feed.slice(0, 7);
    if (!fresh) return;
    if (type === 'pageview') {
      spawn('visit');
      const cur = live.hours[live.hours.length - 1]; if (cur) cur.y++;
      if (live.today) live.today.pageviews = (live.today.pageviews || 0) + 1;
    }
    if (name === 'intake-pay-view') { burst(3, 'visit'); live.events[name] = (live.events[name] || 0) + 1; }
    if (name === 'buy-click') burst(5, 'big');
    if (name === 'intake-paid') { board.flash = 1; burst(8, 'big'); chime(); setTimeout(() => ctx.refresh(true), 4000); }
  }
  function demoLive() {
    if (!live.hours.length) {
      const h0 = new Date(); h0.setMinutes(0, 0, 0);
      live.hours = Array.from({ length: 24 }, (_, i) => { const hr = new Date(h0.getTime() - (23 - i) * 36e5).getHours(); const base = hr >= 8 && hr <= 22 ? 6 + Math.sin(hr / 3) * 4 : 1; return { t: h0.getTime() - (23 - i) * 36e5, y: Math.max(0, Math.round(base + Math.random() * 5)) }; });
      live.today = { visitors: 38, pageviews: 112 }; live.month = { visitors: 1284, prev: 1046 }; live.events = { 'intake-pay-view': 3, 'intake-start': 7 };
    }
    live.active = Math.max(0, Math.min(6, live.active + Math.round(Math.random() * 2 - 0.9)));
    const paths = ['/', '/archive', '/submit', '/specimen-0001', '/practice', '/specimen-0002'];
    const cities = [['Phoenix', 'US'], ['Portland', 'US'], ['Austin', 'US'], ['Toronto', 'CA'], ['Leeds', 'GB']];
    const r = Math.random();
    const c = cities[Math.floor(Math.random() * cities.length)];
    const e = r < 0.08 ? { __type: 'event', eventName: 'intake-pay-view' } : r < 0.18 ? { __type: 'event', eventName: 'intake-start' } : { __type: 'pageview', urlPath: paths[Math.floor(Math.random() * paths.length)] };
    ingest({ ...e, createdAt: new Date().toISOString(), city: c[0], country: c[1] }, live.primed);
    live.primed = true; paintLive();
  }

  /* ---------- painting ---------- */
  function stepPath(hours) {
    if (!hours.length) return { d: '', max: 0, last: [240, 60] };
    const max = Math.max(4, ...hours.map((h) => h.y));
    const w = 240 / hours.length; const y = (v) => 56 - (v / max) * 50;
    let d = `M0 ${y(hours[0].y)}`;
    hours.forEach((h, i) => { d += ` V${y(h.y).toFixed(1)} H${((i + 1) * w).toFixed(1)}`; });
    return { d, max, last: [240, y(hours[hours.length - 1].y)] };
  }
  function paintBeat(svg, small) {
    const { d, last } = stepPath(live.hours);
    svg.innerHTML = d ? `<path d="${d} V60 H0 Z" class="tv-beat-fill"/><path d="${d}" class="tv-beat-line" vector-effect="non-scaling-stroke"/>` +
      (small ? '' : `<rect x="${last[0] - 2.4}" y="${last[1] - 2.4}" width="4.8" height="4.8" class="tv-beat-pad"/>`) : '';
  }
  function paintLive() {
    if (!root) return;
    k('active').textContent = live.active;
    k('active-l').textContent = live.active === 1 ? 'person on the site now' : 'on the site now';
    root.classList.toggle('has-live', live.active > 0);
    const t = live.today;
    k('vis').textContent = t ? n(t.visitors) : '—';
    k('pv').textContent = t ? n(t.pageviews) : '—';
    const mo = live.month;
    const cv = ctx && ctx.channelViews ? ctx.channelViews(30) : {}, chans = (ctx && ctx.VIEW_CH || []).filter((c) => cv[c]);
    const reach = mo ? mo.visitors + chans.reduce((a, c) => a + cv[c], 0) : null;
    k('v30').textContent = reach == null ? '—' : n(reach);
    const parts = mo ? [['Site', mo.visitors], ...chans.map((c) => [ctx.CH_SHORT[c], cv[c]])] : [];
    k('v30-src').innerHTML = parts.length > 1 ? `<span class="tv-bar">${parts.map(([l, v], i) => `<i class="s${i}" style="flex:${v}"></i>`).join('')}</span>` +
      `<span class="tv-leg">${parts.map(([l, v], i) => `<span><i class="s${i}"></i>${esc(l)} ${n(v)}</span>`).join('')}</span>` : '';
    k('v30-s').textContent = mo && mo.prev ? (() => { const p = Math.round(((mo.visitors - mo.prev) / mo.prev) * 100); return `${p >= 0 ? '+' : ''}${p}% vs the 30 days before`; })() : (mo ? 'last 30 days' : '');
    k('vis-s').textContent = live.error || 'since midnight';
    k('pv-s').textContent = t && t.visitors ? `${(t.pageviews / t.visitors).toFixed(1)} per visitor` : '';
    paintBeat(k('beat')); paintBeat(k('beat-n'), true);
    const total = live.hours.reduce((a, h) => a + h.y, 0), peak = live.hours.reduce((a, h) => (h.y > a.y ? h : a), { y: 0, t: 0 });
    k('beat-s').textContent = live.hours.length ? `${n(total)} views · peak ${peak.y} at ${new Date(peak.t).toLocaleTimeString('en-US', { hour: 'numeric' })}` : '';
    if (live.hours.length) {
      const ticks = [0, 6, 12, 18, 23].map((i) => live.hours[i]).filter(Boolean);
      k('axis').innerHTML = ticks.map((h, i) => `<span>${i === ticks.length - 1 ? 'now' : new Date(h.t).toLocaleTimeString('en-US', { hour: 'numeric' })}</span>`).join('');
    }
    k('feed').innerHTML = live.feed.length
      ? live.feed.map((f) => `<li class="${f.hot ? 'hot' : ''}"><span class="tv-f-t">${esc(f.text)}</span><span class="tv-f-w">${esc(f.where)}</span><time>${ago(f.at)}</time></li>`).join('')
      : `<li class="tv-quiet">${live.error ? esc(live.error) : 'Quiet for now. Visits show up here as they happen.'}</li>`;
    if (ctx && ctx.state) { const ns = k('night-stats'); if (ns && live.today && ns.firstChild) { ns.querySelector('div:nth-child(1) dd').textContent = n(live.today.visitors); ns.querySelector('div:nth-child(2) dd').textContent = k('v30').textContent; } }
    k('night-l').textContent = `${live.active} on the site now${t ? ' · ' + n(t.visitors) + ' visitors today' : ''}`;
  }
  function paintData() {
    const { state, LABEL, FLOW, flowIdx, onBench, dated, daysFrom, isArchive, money } = ctx;
    const S = state.specimens;
    const sum = (a) => a.reduce((t, x) => t + x.gross, 0);
    const p30 = ctx.salesSince(ctx.isoDaysAgo(30));
    const ytd = ctx.salesSince(new Date().getFullYear() + '-01-01');
    const byCh = [...new Set(p30.map((x) => x.channel))].map((c) => `${ctx.CH_SHORT[c] || c} ${p30.filter((x) => x.channel === c).length}`).join(' · ');
    k('paid').textContent = p30.length;
    k('paid-s').innerHTML = `${money(sum(p30))}${byCh && p30.some((x) => x.channel !== 'site') ? ' · ' + esc(byCh) : ' collected'}<br><span class="tv-ytd">Year to date · ${ytd.length} sale${ytd.length === 1 ? '' : 's'} · ${money(sum(ytd))}</span>`;
    const nums = S.filter((x) => x.num).length;
    k('arch').textContent = nums ? `${nums} numbered specimen${nums === 1 ? '' : 's'}` : '';

    const active = S.filter((x) => flowIdx(x.stage) >= 0);
    const counts = FLOW.map(([st]) => active.filter((x) => FLOW[flowIdx(x.stage)][0] === st).length);
    k('pipe').innerHTML = FLOW.map(([st, label], i) => `<li class="${counts[i] ? 'has' : ''}"><span class="tv-p-l">${esc(label)}</span><span class="tv-p-pads">${'<i></i>'.repeat(Math.min(10, counts[i]))}</span><b>${counts[i]}</b></li>`).join('');

    const list = (dated().length ? dated() : onBench()).filter((x) => !['submitted', 'shipped'].includes(x.stage)).slice(0, 3);
    k('bench').innerHTML = list.length ? list.map((x) => {
      const idx = flowIdx(x.stage);
      const due = x.due_on ? daysFrom(x.due_on) : null;
      const when = due == null ? 'no due date' : due < 0 ? `${-due} day${due === -1 ? '' : 's'} late` : due === 0 ? 'due today' : `due in ${due} day${due === 1 ? '' : 's'}`;
      return `<li><div class="tv-b-top"><span class="tv-b-n">${x.num ? 'Nº ' + esc(x.num) : esc(LABEL[x.stage] || '')}</span><span class="tv-b-due ${due != null && due < 0 ? 'late' : ''}">${when}</span></div>
        <b class="tv-b-name">${esc(x.device || 'Untitled piece')}</b>
        <span class="tv-b-track">${FLOW.map((_, i) => `<i class="${i < idx ? 'past' : i === idx ? 'now' : ''}"></i>`).join('')}</span>
        <span class="tv-b-stage">${esc(LABEL[x.stage] || x.stage)}</span></li>`;
    }).join('') : '<li class="tv-quiet">Bench is clear.</li>';

    /* night: the few numbers worth a glance from the bench */
    const next = dated().filter((x) => !['shipped'].includes(x.stage))[0];
    const nd = next ? daysFrom(next.due_on) : null;
    k('night-stats').innerHTML = [
      ['Visitors today', live.today ? n(live.today.visitors) : '—'],
      ['Reach · 30 days', k('v30').textContent],
      ['Sales · 30 days', `${p30.length} · ${money(sum(p30))}`],
      [next ? `Next due · ${nd < 0 ? -nd + ' days late' : nd === 0 ? 'today' : nd === 1 ? 'tomorrow' : 'in ' + nd + ' days'}` : 'Next due', next ? esc(next.device) : 'Nothing due']
    ].map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('');
    paintInbox();

    /* a sale logged on any channel since the TV started → takeover */
    const saleIds = (ctx.state.sales || []).map((x) => x.id);
    if (salesSeen) { const fresh = (ctx.state.sales || []).find((x) => !salesSeen.has(x.id)); if (fresh) soldTakeover(fresh); }
    salesSeen = new Set(saleIds);

    /* new paid order since the TV started → takeover */
    const paidNow = S.filter((x) => !isArchive(x) && Number(x.paid) > 0 && x.stage !== 'submitted');
    if (paidSeen) { const fresh = paidNow.filter((x) => !paidSeen.has(x.id)); if (fresh.length) takeover(fresh[0]); }
    paidSeen = new Set(paidNow.map((x) => x.id));
  }
  /* ---------- inbox: emails, form submissions, client chat ---------- */
  let inboxSeen = null;
  const KIND = { email: 'Email', form: 'Form', chat: 'Chat' };
  function inboxItems() {
    const { state, unreadFor, unreadSpecimens } = ctx;
    const out = (state.inbox || []).map((m) => ({ key: 'i:' + m.id, id: m.id, kind: m.kind, at: m.created_at,
      who: m.sender_name || m.sender || (m.kind === 'form' ? 'New submission' : 'Someone'),
      what: m.kind === 'form' ? 'Submitted: ' + (m.subject || 'a commission') : (m.subject || '(no subject)'), sender: m.sender, specimen: m.specimen_id }));
    unreadSpecimens().forEach((x) => unreadFor(x.id).forEach((m) => out.push({ key: 'm:' + m.id, kind: 'chat', at: m.created_at,
      who: x.customer_name || 'Client', what: m.body, specimen: x.id, device: x.device })));
    return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }
  function paintInbox() {
    const items = inboxItems();
    const chip = k('inbox-chip'); chip.hidden = !items.length;
    k('inbox-n').textContent = items.length; k('inbox-l').textContent = 'to answer';
    root.classList.toggle('has-inbox', items.length > 0);
    const ib = k('ib'); ib.hidden = !items.length;
    k('ib-n').textContent = items.length;
    k('logo-l').textContent = items.length ? `${items.length} new ${items.length === 1 ? 'message' : 'messages'}` : 'Specimen T';
    k('ib-list').innerHTML = items.slice(0, 4).map((m) => `<li data-ib="${esc(m.key)}"><span class="tv-ib-k">${KIND[m.kind]}</span>
      <span class="tv-ib-w">${esc(m.who)}</span><time>${ago(m.at)}</time><span class="tv-ib-s">${esc(m.what)}</span>
      ${m.kind !== 'chat' ? `<button type="button" class="tv-ib-done" data-done="${esc(m.id)}" title="Mark handled">Done</button>` : ''}</li>`).join('')
      + (items.length > 4 ? `<li class="tv-ib-more">+ ${items.length - 4} more in the command center</li>` : '');
    const ni = k('night-ib'); ni.hidden = !items.length;
    ni.textContent = items.length ? `${items.length} to answer · ${KIND[items[0].kind]} from ${items[0].who}` : '';
    /* ping anything new since the TV started */
    if (inboxSeen) items.filter((m) => !inboxSeen.has(m.key)).slice(0, 3).reverse().forEach((m, i) => setTimeout(() => arrive(m), i * 900));
    inboxSeen = new Set(items.map((m) => m.key));
  }
  function arrive(m) {
    // a new message: the T kicks harder for a minute, the row flashes, the board pulses
    root.classList.remove('ib-new'); void root.offsetWidth; root.classList.add('ib-new');
    clearTimeout(arrive.t); arrive.t = setTimeout(() => root.classList.remove('ib-new'), 60e3);
    const row = root.querySelector(`[data-ib="${CSS.escape(m.key || '')}"]`); if (row) row.classList.add('fresh');
    burst(6, 'visit'); board.flash = Math.max(board.flash, 0.5); chime();
  }
  function openItem(key) {
    const m = inboxItems().find((x) => x.key === key); if (!m) return;
    if (m.kind === 'email') window.open('https://mail.google.com/mail/#search/' + encodeURIComponent('from:' + (m.sender || '')), '_blank', 'noopener');
    else window.open('/lab#pipeline', '_blank', 'noopener');
  }

  let salesSeen = null;
  function soldTakeover(sale) {
    const x = sale.specimen_id ? ctx.state.specimens.find((s) => s.id === sale.specimen_id) : null;
    takeover({ device: x ? x.device : sale.item, customer_name: 'Sold on ' + (ctx.CH_SHORT[sale.channel] || sale.channel), paid: Number(sale.price || 0) + Number(sale.shipping_charged || 0) }, 'Sold');
  }
  function takeover(x, label) {
    const el = k('order');
    el.innerHTML = `<div class="tv-o-in"><span class="br tl"></span><span class="br tr"></span><span class="br bl"></span><span class="br br_"></span>
      <span class="tv-l">${label || 'New commission · paid'}</span><b>${esc(x.device || 'New specimen')}<span class="dot">.</span></b>
      <span class="tv-o-m">${esc([x.customer_name, x.size ? 'Size ' + x.size : '', ctx.money(x.paid || x.price)].filter(Boolean).join(' · '))}</span></div>`;
    el.hidden = false; board.flash = 1; burst(12, 'big'); chime();
    clearTimeout(takeover.t); takeover.t = setTimeout(() => { el.hidden = true; }, 45e3);
    el.onclick = () => { el.hidden = true; };
  }
  function chime() {
    if (!sound) return;
    try {
      const A = window.AudioContext || window.webkitAudioContext; const a = chime.a || (chime.a = new A());
      [[880, 0], [1320, 0.16]].forEach(([f, t0]) => {
        const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, a.currentTime + t0); g.gain.exponentialRampToValueAtTime(0.12, a.currentTime + t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + t0 + 0.9);
        o.connect(g).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + 1);
      });
    } catch (e) { /* no audio */ }
  }

  /* ---------- clock, night mode, controls ---------- */
  function isNight() {
    if (mode === 'day') return false; if (mode === 'night') return true;
    const h = new Date().getHours(); return h >= 21 || h < 6;
  }
  function tick() {
    const d = new Date();
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/, '');
    const date = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    k('time').textContent = time; k('time-n').textContent = time;
    k('date').textContent = date; k('date-n').textContent = date;
    const nn = isNight();
    if (nn !== night) { night = nn; root.classList.toggle('is-night', night); document.documentElement.classList.toggle('tv-dark', night); drawBase(); }
  }
  function labels() {
    root.querySelector('[data-c="mode"]').textContent = { auto: 'Night mode: auto', day: 'Night mode: off', night: 'Night mode: on' }[mode];
    root.querySelector('[data-c="sound"]').textContent = sound ? 'Sound: on' : 'Sound: off';
  }
  let wake = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && document.visibilityState === 'visible' && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { /* not allowed yet */ }
  }
  function bindControls() {
    let idle;
    const poke = () => { root.classList.add('poked'); clearTimeout(idle); idle = setTimeout(() => root.classList.remove('poked'), 3000); keepAwake(); };
    ['mousemove', 'pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, poke, { passive: true }));
    root.querySelector('.tv-ctl').addEventListener('click', (e) => {
      const c = e.target.closest('[data-c]'); if (!c) return;
      if (c.dataset.c === 'mode') { mode = { auto: 'night', night: 'day', day: 'auto' }[mode]; store.set('mode', mode); tick(); }
      if (c.dataset.c === 'sound') { sound = !sound; store.set('sound', sound); if (sound) chime(); }
      if (c.dataset.c === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); }
      if (c.dataset.c === 'exit') ctx.exit();
      labels();
    });
    root.addEventListener('click', (e) => {
      const d = e.target.closest('[data-done]');
      if (d) { e.stopPropagation(); ctx.markInbox(d.dataset.done); return; }
      const it = e.target.closest('[data-ib]'); if (it) openItem(it.dataset.ib);
    });
    window.addEventListener('keydown', (e) => {
      if (e.target.closest('input,textarea')) return;
      if (e.key === 'f') root.querySelector('[data-c="full"]').click();
      if (e.key === 'n') root.querySelector('[data-c="mode"]').click();
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { keepAwake(); pollLive(); } });
  }

  function mount() {
    mounted = true;
    root = shell(); document.body.appendChild(root); document.body.classList.add('tv-on');
    board.cv = root.querySelector('.tv-bg'); board.g = board.cv.getContext('2d');
    buildT(k('t3d')); buildT(k('t3d-n'));
    root.querySelectorAll('.t3d').forEach((t) => { t.style.animationDelay = (-Math.random() * 28).toFixed(1) + 's'; });
    night = isNight(); root.classList.toggle('is-night', night); document.documentElement.classList.toggle('tv-dark', night);
    buildBoard(); requestAnimationFrame(frame);
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(buildBoard, 200); });
    labels(); bindControls(); tick(); keepAwake();
    setInterval(tick, 1000);
    pollLive(); pollDaily();
    const loop = () => setTimeout(() => { if (document.visibilityState === 'visible') pollLive(); loop(); }, ctx.DEMO ? 2500 + Math.random() * 3500 : night ? 45e3 : 15e3);
    loop();
    setInterval(() => { if (document.visibilityState === 'visible') pollDaily(); }, 5 * 60e3);
    setInterval(() => { if (document.visibilityState === 'visible') ctx.refresh(false); }, 30e3);   // messages ping within ~30s
    setInterval(() => paintLive(), 30e3);   // keep "2m ago" honest
    /* burn-in guard: drift the whole layout a few pixels every couple of minutes */
    setInterval(() => { root.style.setProperty('--dx', (Math.random() * 8 - 4).toFixed(1) + 'px'); root.style.setProperty('--dy', (Math.random() * 8 - 4).toFixed(1) + 'px'); }, 120e3);
  }

  window.LabTV = {
    render(c) {
      ctx = c;
      if (!mounted) mount();
      paintData(); paintLive();
    },
    /* preview the new-order screen: LabTV.previewOrder() in the console */
    previewMessage() { ctx.state.inbox.unshift({ id: 'preview-' + Date.now(), kind: 'email', sender: 'jules@example.com', sender_name: 'Jules P.', subject: 'Could you frame a Palm Pilot?', created_at: new Date().toISOString() }); paintInbox(); },
    previewOrder() { if (ctx) takeover(ctx.state.specimens.find((x) => Number(x.paid) > 0) || ctx.state.specimens[0] || {}); }
  };
})();
