/* ==========================================================================
   STEADY: the page never zooms by accident, and sliding rows lock the page
   while you drag them. Loaded on every page (site and lab).
   - pinch, double-tap, ctrl/cmd + wheel and ctrl/cmd + (+ - 0) zoom are off
   - horizontal rows: a touch that starts on one only moves the row (CSS
     touch-action: pan-x), and on desktop the row can be dragged with the mouse
   ========================================================================== */
(function () {
  const stop = (e) => e.preventDefault();
  /* iOS Safari pinch */
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((t) => document.addEventListener(t, stop, { passive: false }));
  /* any two-finger touch move (pinch on Android / others) */
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  /* double-tap zoom on browsers that ignore touch-action */
  let last = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - last < 300 && e.changedTouches.length === 1 && !e.target.closest('input, textarea, select, [contenteditable]')) e.preventDefault();
    last = now;
  }, { passive: false });
  /* trackpad pinch / ctrl + wheel on desktop */
  addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
  /* keyboard zoom */
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '_', '0'].includes(e.key)) e.preventDefault(); });

  /* desktop: drag a sliding row with the mouse; the page itself stays put */
  const RAILS = '.home-rail, .circuit, .fs-rail, .arc-rail, .parts-rail, .study-parts, .study-devs, .lsi-cats';
  let drag = null;
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const r = e.target.closest(RAILS);
    if (!r || r.scrollWidth <= r.clientWidth + 2 || getComputedStyle(r).overflowX === 'visible') return;
    drag = { r, x: e.clientX, left: r.scrollLeft, moved: false };
  });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) { drag.moved = true; drag.r.classList.add('is-dragging'); }
    drag.r.scrollLeft = drag.left - dx;
    e.preventDefault();
  });
  const end = () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moved) {
      d.r.classList.remove('is-dragging');
      /* swallow the click that ends a drag so a card doesn't open */
      const swallow = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      d.r.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => d.r.removeEventListener('click', swallow, { capture: true }), 50);
    }
  };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
})();
