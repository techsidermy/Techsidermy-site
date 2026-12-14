/* ==========================================================================
   HERO SHOWCASE (home): framed specimens on a slow 3D carousel.
   For now it shows the plates and blueprints we have, plus an empty frame for
   a commission. When finished pieces exist, list their photos in SHOW and it
   becomes the product wall. Swipe, drag, tap the sides or use ← → to turn it.
   ========================================================================== */
(function () {
  const root = document.querySelector('[data-hero-show]');
  if (!root) return;
  const S = window.SPECIMENS || [];
  const spec = (n) => S.find((s) => s.num === n) || {};
  const LABEL = { available: 'Available', reserve: 'Reserve', dissection: 'On the bench', transit: 'In transit', private: 'Private collection', forthcoming: 'Forthcoming' };
  const money = (v) => '$' + Number(v).toLocaleString('en-US');

  /* what the carousel shows, in order */
  const SHOW = [
    { num: '0001', img: 'assets/img/0001-plate-clips.webp', view: 'Mounted plate' },
    { num: '0002', img: 'assets/img/0002-blueprint.webp?v=3', view: 'Blueprint' },
    { num: '0001', img: 'assets/img/0001-blueprint.webp', view: 'Blueprint' },
    { commission: true }
  ].map((x) => {
    if (x.commission) return { ...x, title: 'Your device', meta: 'Commission · from $199', status: 'Queue open', href: 'submit.html', cta: 'Start a commission' };
    const s = spec(x.num);
    return { ...x, title: `Nº ${x.num} · ${s.name || ''}`, meta: [s.series, x.view].filter(Boolean).join(' · '),
      status: s.status === 'available' && s.price ? `Available · ${money(s.price)}` : (LABEL[s.status] || ''),
      href: `specimen-${x.num}.html`, cta: 'View specimen' };
  });

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur = 0, timer = null;
  root.innerHTML = `
    <div class="hs-stage" data-stage>
      ${SHOW.map((x, i) => `<a class="hs-item" href="${x.href}" data-i="${i}" tabindex="-1" aria-hidden="true">
        <span class="hs-frame">${x.commission
          ? `<span class="hs-empty"><span class="hs-empty-in"><span class="label">Your device here</span><b>Preserved at 1:1</b><span class="hs-empty-cta">Join the queue →</span></span></span>`
          : `<img src="${x.img}" alt="" loading="${i ? 'lazy' : 'eager'}" decoding="async" width="${x.w || 1400}" height="${x.h || 1782}">`}<span class="hs-glass" aria-hidden="true"></span></span></a>`).join('')}
    </div>
    <div class="hs-cap">
      <div class="hs-cap-l"><span class="hs-status" data-status></span><b class="hs-title" data-title></b><span class="hs-meta" data-meta></span></div>
      <div class="hs-cap-r">
        <button type="button" class="hs-btn" data-go="-1" aria-label="Previous">‹</button>
        <span class="hs-count" data-count></span>
        <button type="button" class="hs-btn" data-go="1" aria-label="Next">›</button>
      </div>
    </div>`;
  const items = [...root.querySelectorAll('.hs-item')];
  const n = SHOW.length;

  /* Frames are positioned in JS so they can follow a finger or the mouse
     continuously. p is a frame's slot: 0 front, ±1 sides, ±2 hidden behind. */
  const small = matchMedia('(max-width: 620px)');
  const lerp3 = (a, t) => (t <= 1 ? a[0] + (a[1] - a[0]) * t : a[1] + (a[2] - a[1]) * Math.min(t - 1, 1));
  function pose(el, p) {
    const t = Math.abs(p), sg = Math.sign(p);
    const X = small.matches ? [0, 52, 90] : [0, 58, 90];
    const Z = small.matches ? [0, -260, -480] : [0, -240, -480];
    const R = small.matches ? [0, 32, 48] : [0, 34, 48];
    const x = sg * lerp3(X, t), z = lerp3(Z, t), ry = -sg * lerp3(R, t);
    el.style.transform = `translateX(${x.toFixed(3)}%) translateZ(${z.toFixed(2)}px) rotateY(calc(${ry.toFixed(3)}deg + var(--ry))) rotateX(var(--rx))`;
    el.style.opacity = t <= 1 ? (1 - 0.08 * t).toFixed(3) : (0.92 * Math.max(0, 2 - t)).toFixed(3);
    el.style.zIndex = String(10 - Math.round(t * 3));
  }
  const slot = (i, bias) => { let k = i - cur; if (k > n / 2) k -= n; if (k < -n / 2) k += n; if (Math.abs(k) === n / 2 && bias) k = bias > 0 ? -n / 2 : n / 2; return k; };

  function place() {
    items.forEach((el, i) => {
      const k = slot(i);
      el.dataset.k = Math.max(-2, Math.min(2, k));
      pose(el, Math.max(-2, Math.min(2, k)));
      const front = k === 0;
      el.setAttribute('aria-hidden', String(!front)); el.tabIndex = front ? 0 : -1;
    });
    const x = SHOW[cur];
    root.querySelector('[data-status]').textContent = x.status;
    root.querySelector('[data-title]').textContent = x.title;
    root.querySelector('[data-meta]').innerHTML = `${x.meta} · <a href="${x.href}">${x.cta} →</a>`;
    root.querySelector('[data-count]').textContent = `${String(cur + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
    root.classList.toggle('is-commission', !!x.commission);
  }
  small.addEventListener?.('change', place);
  const go = (d) => { cur = ((cur + d) % n + n) % n; place(); };
  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => { if (!reduce && !timer && !dragging) timer = setInterval(() => go(1), 4200); };

  /* tapping a side frame turns the carousel instead of following the link */
  items.forEach((el) => {
    el.setAttribute('draggable', 'false');
    el.addEventListener('click', (e) => {
      const k = +el.dataset.k;
      if (k !== 0) { e.preventDefault(); stop(); go(k); }
    });
  });
  root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { stop(); go(+b.dataset.go); }));

  /* ---- drag: touch and mouse share one path ---- */
  const stage = root.querySelector('[data-stage]');
  let dragging = false, x0 = 0, dx = 0, lastX = 0, lastT = 0, vel = 0, suppress = false;
  const unit = () => stage.getBoundingClientRect().width * 0.5; // px of drag that turns one frame
  function dragStart(x) { dragging = true; x0 = lastX = x; dx = 0; vel = 0; lastT = performance.now(); stop(); }
  function dragMove(x) {
    const now = performance.now();
    vel = 0.7 * vel + 0.3 * ((x - lastX) / Math.max(1, now - lastT)); lastX = x; lastT = now;
    dx = x - x0;
    if (!stage.classList.contains('is-drag')) stage.classList.add('is-drag');
    const f = dx / unit();
    items.forEach((el, i) => pose(el, Math.max(-2.2, Math.min(2.2, slot(i, f) + f))));
  }
  function dragEnd() {
    if (!dragging) return;
    dragging = false; stage.classList.remove('is-drag');
    const f = dx / unit();
    let steps = -Math.round(f);
    if (!steps && Math.abs(dx) > 18 && Math.abs(vel) > 0.35) steps = vel < 0 ? 1 : -1; // a quick flick
    if (!steps && Math.abs(dx) > unit() * 0.22) steps = dx < 0 ? 1 : -1;
    steps = Math.max(-2, Math.min(2, steps));
    if (Math.abs(dx) > 5) suppress = true;
    if (steps) { go(steps); if (navigator.vibrate) try { navigator.vibrate(6); } catch (_) {} } else place();
  }

  /* touch: decide direction on the first few pixels. Sideways (even a loose
     diagonal) turns the carousel and holds the page still; mostly vertical
     scrolls the page as normal. */
  let tx = 0, ty = 0, lock = null;
  stage.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { lock = 'y'; return; }
    tx = e.touches[0].clientX; ty = e.touches[0].clientY; lock = null;
  }, { passive: true });
  stage.addEventListener('touchmove', (e) => {
    if (lock === 'y') return;
    const t = e.touches[0], mx = t.clientX - tx, my = t.clientY - ty;
    if (lock === null) {
      if (Math.abs(mx) < 6 && Math.abs(my) < 6) { if (Math.abs(mx) >= Math.abs(my) && e.cancelable) e.preventDefault(); return; }
      lock = Math.abs(mx) > Math.abs(my) * 0.75 ? 'x' : 'y';
      if (lock === 'y') return;
      dragStart(tx);
    }
    if (e.cancelable) e.preventDefault();
    dragMove(t.clientX);
  }, { passive: false });
  const touchEnd = () => { if (lock === 'x') dragEnd(); lock = null; };
  stage.addEventListener('touchend', touchEnd);
  stage.addEventListener('touchcancel', touchEnd);

  /* mouse: click and drag */
  let mdown = false;
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    mdown = true; tx = e.clientX; e.preventDefault();
    stage.setPointerCapture?.(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (!mdown) return;
    if (!dragging) { if (Math.abs(e.clientX - tx) < 4) return; dragStart(tx); }
    dragMove(e.clientX);
  });
  const mouseUp = () => { if (!mdown) return; mdown = false; dragEnd(); };
  stage.addEventListener('pointerup', mouseUp);
  stage.addEventListener('pointercancel', mouseUp);
  stage.addEventListener('lostpointercapture', mouseUp);
  stage.addEventListener('click', (e) => { if (suppress) { e.preventDefault(); e.stopPropagation(); suppress = false; } }, true);

  /* keyboard: ← → turn the carousel while it's on screen */
  let visible = false;
  document.addEventListener('keydown', (e) => {
    if (!visible || e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable], .dialog.on')) return;
    if (document.querySelector('.dialog.on')) return;
    e.preventDefault(); stop(); go(e.key === 'ArrowRight' ? 1 : -1);
  });

  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', () => { if (!mdown) start(); });
  new IntersectionObserver((es) => es.forEach((en) => { visible = en.isIntersecting; visible ? start() : stop(); }), { threshold: 0.3 }).observe(root);

  /* desktop: the whole wall tilts a little toward the pointer */
  if (!reduce && matchMedia('(hover: hover)').matches) {
    root.addEventListener('pointermove', (e) => {
      if (dragging) return;
      const r = root.getBoundingClientRect();
      stage.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 8).toFixed(2) + 'deg');
      stage.style.setProperty('--rx', (((e.clientY - r.top) / r.height - 0.5) * -5).toFixed(2) + 'deg');
    });
    root.addEventListener('pointerleave', () => { stage.style.setProperty('--ry', '0deg'); stage.style.setProperty('--rx', '0deg'); });
  }
  place();
})();
