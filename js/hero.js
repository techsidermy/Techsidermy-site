/* ==========================================================================
   HERO SHOWCASE (home): framed specimens on a slow 3D carousel.
   For now it shows the plates and blueprints we have, plus an empty frame for
   a commission. When finished pieces exist, list their photos in SHOW and it
   becomes the product wall. Swipe or tap the sides to turn it.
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
    { num: '0001', img: 'assets/img/0001-plate-real.webp', view: 'Mounted plate', w: 1540, h: 1960 },
    { num: '0002', img: 'assets/img/0002-blueprint.webp', view: 'Blueprint' },
    { num: '0001', img: 'assets/img/0001-blueprint.webp', view: 'Blueprint' },
    { commission: true }
  ].map((x) => {
    if (x.commission) return { ...x, title: 'Your device', meta: 'Commission · from $175', status: 'Queue open', href: 'submit.html', cta: 'Start a commission' };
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

  function place() {
    items.forEach((el, i) => {
      let k = i - cur; if (k > n / 2) k -= n; if (k < -n / 2) k += n;
      el.dataset.k = Math.max(-2, Math.min(2, k));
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
  const go = (d) => { cur = (cur + d + n) % n; place(); };
  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => { if (!reduce && !timer) timer = setInterval(() => go(1), 4200); };

  /* tapping a side frame turns the carousel instead of following the link */
  items.forEach((el) => el.addEventListener('click', (e) => {
    const k = +el.dataset.k;
    if (k !== 0) { e.preventDefault(); stop(); go(k); }
  }));
  root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { stop(); go(+b.dataset.go); }));
  const stage = root.querySelector('[data-stage]');
  let x0 = null, y0 = null, moved = false;
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; moved = false; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { moved = true; stop(); go(dx < 0 ? 1 : -1); }
  });
  stage.addEventListener('click', (e) => { if (moved) { e.preventDefault(); moved = false; } }, true);
  root.addEventListener('mouseenter', stop);
  root.addEventListener('mouseleave', start);
  new IntersectionObserver((es) => es.forEach((en) => (en.isIntersecting ? start() : stop())), { threshold: 0.3 }).observe(root);

  /* desktop: the whole wall tilts a little toward the pointer */
  if (!reduce && matchMedia('(hover: hover)').matches) {
    root.addEventListener('pointermove', (e) => {
      const r = root.getBoundingClientRect();
      stage.style.setProperty('--ry', (((e.clientX - r.left) / r.width - 0.5) * 8).toFixed(2) + 'deg');
      stage.style.setProperty('--rx', (((e.clientY - r.top) / r.height - 0.5) * -5).toFixed(2) + 'deg');
    });
    root.addEventListener('pointerleave', () => { stage.style.setProperty('--ry', '0deg'); stage.style.setProperty('--rx', '0deg'); });
  }
  place();
})();
