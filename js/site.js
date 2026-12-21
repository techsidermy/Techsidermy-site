/* ==========================================================================
   TECHSIDERMY LAB: site behaviour
   ========================================================================== */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const page = document.body.dataset.page;
  const CART_ICON = '<svg class="ic-cart" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 4h3v12h14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/><path d="M5 7h15v6H5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="miter"/><rect x="6" y="18.5" width="3" height="3" fill="currentColor"/><rect x="15" y="18.5" width="3" height="3" fill="currentColor"/></svg>';
  const money = (n) => '$' + Number(n).toLocaleString('en-US');

  /* ---------- analytics: Umami (cookieless; loads after the page, ~2 KB) ----------
     Events (Umami → Events / Funnels):
       intake-start       moved past step 1 (once per visit)    intake-step   a form step was reached (step: 2–5)
       intake-pay-view    the payment fields loaded            intake-paid   payment confirmed (revenue)
       intake-hosted      fell back to Stripe's hosted page    promo-applied a promo code worked
       cta-commission     clicked through to Submit            cta-shop      clicked through to the Shop (once per visit)
       cta-request        clicked through to Commission           request-start / request-sent   the request form (commission.html)
       buy-click          Buy / Reserve (once per visit)       outbound      Instagram / email link
     Shop funnel (once per visit each, so counts ≈ people):
       shop-view          reached the Shop: /archive, a specimen page, or a specimen opened anywhere
       piece-view         looked at a specimen (num)          → buy-click → a sale (recorded by the Stripe webhook / the lab) */
  const UMAMI_ID = (window.ANALYTICS || {}).umami;
  // ?preview on the shop or a product page: shows every piece as if for sale, checkout included, nothing charged or tracked
  const PREVIEW = new URLSearchParams(location.search).has('preview');
  // the lab owner's own browsers: signing in to /lab sets umami.disabled, so their visits never count
  const ME = (() => { try { return !!localStorage.getItem('umami.disabled'); } catch (e) { return false; } })();
  const queued = [];   // events fired before the script finishes loading
  const track = (name, data) => {
    if (PREVIEW || ME) return;
    try { if (window.umami) window.umami.track(name, data); else if (UMAMI_ID && queued.length < 30) queued.push([name, data]); } catch (e) { /* never break the page */ }
  };
  window.tsdTrack = track;
  // once per visit (tab session), so funnel steps count people rather than repeat clicks
  const once = (k) => { try { if (sessionStorage.getItem('tsd-once-' + k)) return false; sessionStorage.setItem('tsd-once-' + k, '1'); } catch (e) { /* private mode: count it */ } return true; };
  const shopSeen = (num) => { if (once('shop')) track('shop-view', { page: location.pathname }); if (num && once('piece')) track('piece-view', { num }); };
  window.tsdShopSeen = shopSeen;
  if (UMAMI_ID && !ME && location.hostname === 'techsidermy.store') {
    const sc = document.createElement('script');
    sc.defer = true; sc.src = 'https://cloud.umami.is/script.js';
    sc.dataset.websiteId = UMAMI_ID; sc.dataset.domains = 'techsidermy.store';
    sc.onload = () => { const flush = () => { if (!window.umami) return setTimeout(flush, 300); queued.splice(0).forEach(([n, d]) => track(n, d)); }; flush(); };
    document.head.appendChild(sc);
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a, button');
    if (!a) return;
    const href = a.getAttribute('href') || '', label = (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (a.closest('.buy') && a.classList.contains('btn') && !/submit/.test(href)) { if (once('buy')) track('buy-click', { label, page: location.pathname }); }
    else if (/(^|\/)submit(\.html)?(#|$)/.test(href)) track('cta-commission', { label, from: location.pathname });
    else if (/(^|\/)commission(\.html)?([?#]|$)/.test(href) && !/(^|\/)commission(\.html)?$/.test(location.pathname)) track('cta-request', { label, from: location.pathname });
    else if (/(^|\/)archive(\.html)?(#|$)/.test(href)) { if (once('shop-click')) track('cta-shop', { label, from: location.pathname }); }
    else if (/^mailto:|instagram\.com/.test(href)) track('outbound', { to: href.startsWith('mailto:') ? 'email' : 'instagram', from: location.pathname });
  }, { capture: true });
  { // landing on the Shop or on a specimen's own page counts as reaching the shop
    const m = location.pathname.match(/specimen-(\d+)/);
    if (m) shopSeen(m[1]); else if (/^\/archive(\.html)?$/.test(location.pathname)) shopSeen();
  }

  /* ---------- shared header + footer ---------- */
  /* Blog stays out of the live menu until it launches; it still shows on blog pages themselves */
  const BLOG_LIVE = true;
  /* the T-Lab mark (same as the Instagram avatar): header, footer sign-off */
  const TLAB = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" viewBox="-6 -6 312 346"><path d="M0,56V0H56 M244,0H300V56 M300,244V300H244 M56,300H0V244" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="square"/><path d="M150.26 100.53V236.0H121.50999999999999V100.53H81.25999999999999V75.45999999999998H190.74V100.53Z" fill="currentColor"/><rect x="0" y="326" width="96" height="12" fill="#E4531B"/></svg>`;
  const TLAB_FULL = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" viewBox="-3.5 -3.5 307 341"><path d="M0,56V0H56 M244,0H300V56 M300,244V300H244 M56,300H0V244" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="square"/><path d="M150.26 100.53V236.0H121.50999999999999V100.53H81.25999999999999V75.45999999999998H190.74V100.53Z" fill="currentColor"/><path d="M197.24 234.0V213.06H200.6V231.18H210.14V234.0ZM232.45999999999998 234.0 230.87 228.42H224.20999999999998L222.62 234.0H219.2L225.32 213.06H229.91L236.03 234.0ZM227.66 216.45H227.42L224.84 225.63H230.23999999999998ZM245.69 213.06H252.92Q255.76999999999998 213.06 257.34499999999997 214.53Q258.91999999999996 216.0 258.91999999999996 218.55Q258.91999999999996 220.38 258.02 221.45999999999998Q257.12 222.54 255.58999999999997 222.99V223.14Q257.41999999999996 223.56 258.53 224.745Q259.64 225.93 259.64 228.09Q259.64 229.38 259.22 230.45999999999998Q258.8 231.54 258.02 232.33499999999998Q257.24 233.13 256.145 233.565Q255.04999999999998 234.0 253.73 234.0H245.69ZM252.70999999999998 231.42Q254.39 231.42 255.29 230.73Q256.19 230.04 256.19 228.51V227.43Q256.19 225.9 255.29 225.21Q254.39 224.52 252.70999999999998 224.52H248.98999999999998V231.42ZM252.23 222.06Q253.82 222.06 254.64499999999998 221.445Q255.47 220.83 255.47 219.39V218.31Q255.47 216.87 254.64499999999998 216.255Q253.82 215.64 252.23 215.64H248.98999999999998V222.06Z" fill="currentColor"/><rect x="0" y="326" width="96" height="8" fill="#E4531B"/></svg>`;
  const NAV = [
    ['index.html', 'Index', 'home'],
    ['archive.html', 'Shop', 'archive'],
    ['last-seen.html', 'Blog', 'lastseen'],
    ['commission.html', 'Commission', 'commission'],
    ['submit.html', 'Submit', 'submit'],
    ['practice.html', 'Practice', 'practice'],
    ['status.html', 'Status', 'status']
  ];
  const head = $('[data-site-head]');
  if (head) {
    const hesc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    /* Header: full on the home page at the top (mark + TECHSIDERMY on the left, links on the right);
       compact everywhere else and once you scroll (the mark slides to the centre, the links fold into the Menu drawer). */
    const SUB = { home: 'Home', archive: 'Framed pieces for sale', lastseen: 'The Last Seen files', commission: 'We find the device',
                  submit: 'Send in your own', practice: 'Story · exhibition', status: 'Track your specimen' };
    const links = NAV.filter(([, , key]) => key !== 'lastseen' || BLOG_LIVE || page === 'lastseen');
    const here = (NAV.find((n) => n[2] === page) || [, ''])[1] || (page === 'lastseen' ? 'Blog' : '');
    head.className = 'site-head' + (page === 'home' ? '' : ' is-compact');
    head.innerHTML = `
      <div class="wrap hd">
        <div class="hd-l">
          <a href="index.html" class="hd-word" tabindex="-1" aria-hidden="true"><b>TECHSIDERMY</b><i>LAB</i></a>
          <span class="hd-here">${here ? `<i></i>${hesc(here)}` : ''}</span>
        </div>
        <a href="index.html" class="hd-mark" aria-label="Techsidermy Lab, home">${TLAB}</a>
        <div class="hd-r">
          <nav class="bus" id="bus" aria-label="Primary">
            ${links.map(([href, label, key]) => `<a class="pin" href="${href}" ${key === page ? 'aria-current="page"' : ''}>${label}</a>`).join('')}
          </nav>
          <button class="menu-btn" type="button" aria-expanded="false" aria-controls="mnav"><span class="mb-pad" aria-hidden="true"></span><span>Menu</span></button>
        </div>
      </div>
      <div class="head-rule"></div>`;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="mnav-scrim" id="mnav-scrim"></div>
      <aside class="mnav" id="mnav" aria-label="Menu" aria-hidden="true">
        <div class="mnav-head"><span class="mnav-lab"><i></i>Index of the lab</span><button class="mnav-close" type="button">Close</button></div>
        <ol class="mnav-list">
          ${links.map(([href, label, key], k) => `<li style="--i:${k}"><a href="${href}" ${key === page ? 'aria-current="page"' : ''}>
            <span class="mn-tr" aria-hidden="true"></span><span class="mn-pad" aria-hidden="true"></span>
            <span class="mn-n">${String(k + 1).padStart(2, '0')}</span><span class="mn-t">${label}</span>
            <span class="mn-sub">${key === page ? 'You are here' : hesc(SUB[key] || '')}</span></a></li>`).join('')}
        </ol>
        <div class="mnav-foot">
          <span class="mnav-mark">${TLAB_FULL}</span>
          <div><p>Specimens of obsolete technology.</p>
            <p class="mnav-open"><i></i>Commissions open</p>
            <p><a href="https://instagram.com/techsidermy.lab" target="_blank" rel="noopener">@techsidermy.lab</a> · <a href="mailto:techsidermy@gmail.com">Email</a></p></div>
        </div>
      </aside>`);
    const btn = $('.menu-btn', head), mnav = $('#mnav'), scrim = $('#mnav-scrim');
    const setMenu = (open) => {
      mnav.classList.toggle('open', open); scrim.classList.toggle('open', open);
      mnav.setAttribute('aria-hidden', String(!open)); btn.setAttribute('aria-expanded', String(open));
      document.documentElement.classList.toggle('mnav-lock', open);
      if (open) setTimeout(() => { const a = $('.mnav-list a', mnav); if (a) a.focus({ preventScroll: true }); }, 350); else btn.focus({ preventScroll: true });
    };
    btn.addEventListener('click', () => setMenu(!mnav.classList.contains('open')));
    scrim.addEventListener('click', () => setMenu(false));
    $('.mnav-close', mnav).addEventListener('click', () => setMenu(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mnav.classList.contains('open')) setMenu(false); });
    if (page === 'home') {
      let tick = false;
      const mode = () => { tick = false; head.classList.toggle('is-compact', window.scrollY > 40); };
      window.addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(mode); } }, { passive: true });
      mode();
    }
  }
  const foot = $('[data-site-foot]');
  if (foot) {
    foot.className = 'site-foot';
    foot.innerHTML = `
      <div class="wrap">
        <form class="foot-notes" id="foot-notes" name="notes-signup" novalidate>
          <div class="fn-copy"><span class="label label--accent">Bench Access</span><p>New pieces 48 hours early at the member price, and a vote on what we take apart next. Free. <a href="bench-access.html">What you get</a></p></div>
          <p class="hp" hidden><label>Leave empty <input name="bot-field"></label></p><input type="hidden" name="ref" value="footer">
          <div class="fn-row"><label class="sr" for="fn-email">Email</label><input id="fn-email" name="email" type="email" autocomplete="email" placeholder="you@email.com" required><button class="btn btn--sm" type="submit">Join</button></div>
          <p class="fn-msg mono-sm" aria-live="polite"></p>
        </form>
        <div class="foot-grid">
          <div>
            <a href="index.html" class="foot-mark" aria-label="Techsidermy Lab, home">${TLAB_FULL}</a>
            <a href="index.html" class="wordmark"><b>TECHSIDERMY</b><i>LAB</i></a>
            <p class="mt-2">Specimens of obsolete technology.<br>Dissected, mounted and framed by hand, start to finish, in an independent Arizona studio.</p>
          </div>
          <div><h4>Collection</h4><a href="archive.html">Shop the Archive</a><a href="last-seen.html">Last Seen files</a><a href="practice.html#exhibition">Exhibition</a></div>
          <div><h4>Commission or submit</h4><a href="commission.html">Commission a piece</a><a href="submit.html">Submit your device</a><a href="submit.html#process">The process</a><a href="status.html">Track your specimen</a><a href="submit.html#protocols">Protocols</a></div>
          <div><h4>Contact</h4><a href="https://instagram.com/techsidermy.lab" target="_blank" rel="noopener">@techsidermy.lab</a><a href="mailto:techsidermy@gmail.com">techsidermy@gmail.com</a><p>Independent studio · Arizona</p></div>
        </div>
        <div class="foot-base"><span class="label">© ${new Date().getFullYear()} Techsidermy Lab</span><nav class="foot-legal" aria-label="Legal"><a href="terms.html">Terms</a><a href="privacy.html">Privacy</a><a href="archive.html#returns">Returns</a></nav></div>
      </div>`;
  }

  /* legal pages: highlight the section being read in the contents */
  (function () {
    const links = $$('.lg-toc a'); if (!links.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-30% 0px -60% 0px' });
    $$('.lg-sec').forEach((x) => io.observe(x));
  })();

  /* footer: Bench Access sign-up (list "notes"; TSD_SUBSCRIBE is defined further down, used at submit time) */
  const fn = $('#foot-notes');
  if (fn) fn.addEventListener('submit', async (e) => {
    e.preventDefault();
    const em = $('#fn-email', fn), msg = $('.fn-msg', fn), b = $('button', fn);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())) { msg.textContent = 'Enter a valid email.'; em.focus(); return; }
    b.disabled = true; msg.textContent = 'Saving…';
    try { await window.TSD_SUBSCRIBE(fn, 'notes'); msg.textContent = 'You’re on the bench. Your member number is on its way.'; em.disabled = true; b.hidden = true; track('notes-signup'); }
    catch (x) { b.disabled = false; msg.textContent = x.user ? x.message : 'Couldn’t save that. Try again.'; }
  });

  /* ---------- route trace: a line draws across the top before navigating ---------- */
  const trace = document.createElement('div');
  trace.className = 'route-trace';
  document.body.appendChild(trace);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || /^https?:/.test(href)) return;
    if (href.split('#')[0] === location.pathname.split('/').pop()) return;
    e.preventDefault();
    trace.classList.add('go');
    setTimeout(() => { location.href = href; }, 380);
  });
  window.addEventListener('pageshow', () => trace.classList.remove('go'));

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver((es) => es.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { threshold: 0.12 });
  const observeReveals = () => $$('.rv:not(.in)').forEach((el) => io.observe(el));
  observeReveals();

  /* ---------- connector wire (90° trace from trigger to panel) ---------- */
  function wire(fromEl, toX, toY) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const r = fromEl.getBoundingClientRect();
    const x1 = Math.min(r.right, window.innerWidth - 8), y1 = r.top + Math.min(r.height / 2, 120);
    const midX = x1 + (toX - x1) * 0.5;
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'wire');
    svg.setAttribute('width', window.innerWidth); svg.setAttribute('height', window.innerHeight);
    const p = document.createElementNS(svgNS, 'path');
    p.setAttribute('d', `M${x1} ${y1} H${midX} V${toY} H${toX}`);
    const pad1 = document.createElementNS(svgNS, 'rect');
    const pad2 = document.createElementNS(svgNS, 'rect');
    [[pad1, x1, y1], [pad2, toX, toY]].forEach(([el, x, y]) => {
      el.setAttribute('x', x - 5); el.setAttribute('y', y - 5); el.setAttribute('width', 10); el.setAttribute('height', 10);
    });
    svg.append(p, pad1, pad2);
    document.body.appendChild(svg);
    const len = p.getTotalLength();
    p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
    p.getBoundingClientRect();
    p.style.transition = 'stroke-dashoffset .5s cubic-bezier(.2,.7,.1,1)';
    p.style.strokeDashoffset = 0;
    setTimeout(() => { svg.style.transition = 'opacity .45s'; svg.style.opacity = 0; }, 900);
    setTimeout(() => svg.remove(), 1400);
  }

  // the next Files and their dates, written as a sentence (data in js/data.js)
  function comingUp() {
    const U = (window.UPCOMING || []).slice(0, 3);
    if (!U.length) return '';
    const md = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const start = Math.max(0, ...(window.POSTS || []).map((x) => x.file)) + 1;
    return `<div class="coming-up"><span class="label">Coming up</span>
      <ol class="cu-list">${U.map((x, i) => `<li class="cu-box"><span class="cu-top"><span>File ${String(start + i).padStart(2, '0')}</span><span>${md(x.date)}</span></span><b>${x.device}</b><span class="cu-st"><i></i>${i === 0 ? 'In progress' : 'Queued'}</span></li>`).join('')}</ol></div>`;
  }
  window.TSL_COMING_UP = comingUp;

  // home: newest Last Seen Files (hidden until the blog launches)
  const files = $('#files-grid');
  if (files && BLOG_LIVE && window.POSTS && window.POSTS.length) {
    const fmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const no = (n) => 'File ' + String(n).padStart(2, '0');
    const escF = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const [lead, ...rest] = window.POSTS;
    const md = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const next = Math.max(...window.POSTS.map((x) => x.file)) + 1;
    const past = rest.map((x) => `<a class="fs-card rv" href="${x.url}">
        <span class="fs-card-top"><span>${no(x.file)}</span><span>${md(x.date)}</span></span>
        ${x.image ? `<span class="fs-card-img"><img src="${x.image}" alt="" loading="lazy"></span>` : ''}
        <b class="fs-card-t">${escF((x.device || '').split(' · ')[0] || x.title)}</b>
        <span class="fs-card-go">Read →</span></a>`).join('');
    const soon = (window.UPCOMING || []).slice(0, 3).map((x, i) => `<div class="fs-card fs-card--soon rv">
        <span class="fs-card-top"><span>${no(next + i)}</span><span>${md(x.date)}</span></span>
        <span class="fs-card-blank" aria-hidden="true"><i></i></span>
        <b class="fs-card-t">${escF(x.device)}</b>
        <span class="fs-card-go fs-card-soon"><i></i>Coming up</span></div>`).join('');
    files.innerHTML = `
      <a class="file-lead rv" href="${lead.url}">
        <div class="file-media"><img src="${lead.image}" alt="" loading="lazy"></div>
        <div class="file-body">
          <span class="label label--accent">${no(lead.file)} · Latest</span>
          <h3 class="file-title">${lead.title}</h3>
          <p class="file-dek">${lead.dek}</p>
          <span class="file-meta"><span>${fmt(lead.date)}</span><span>${lead.read} read</span><span class="file-go">Read the File →</span></span>
        </div>
      </a>
      ${past || soon ? `<div class="fs-row-head"><span class="label">Earlier Files · Coming up</span><span class="fs-row-ctl"><button type="button" class="arc-arrow" data-dir="-1" data-fr aria-label="Previous Files">←</button><button type="button" class="arc-arrow" data-dir="1" data-fr aria-label="More Files">→</button></span></div>
      <div class="fs-rail" id="fs-rail">${past}${soon}</div>` : ''}`;
    const fr = $('#fs-rail'); if (fr) railArrows(fr, $$('[data-fr]'));
    $('#home-files').hidden = false;
    observeReveals();
  }

  // home: number the sections that are showing, in order
  const renumber = () => { if ($('#study')) $$('main .sec-num').filter((el) => !el.closest('[hidden]')).forEach((el, i) => { el.textContent = '§ ' + String(i + 1).padStart(2, '0'); }); };
  renumber();

  /* ---------- SUBMIT: process board (each step opens downward) ---------- */
  const steps = $$('.step');
  if (steps.length) {
    const fill = $('.process .fill');
    const show = (k) => {
      steps.forEach((st, j) => {
        const open = j === k && !st.classList.contains('open');
        st.classList.toggle('open', open);
        $('.step-btn', st).setAttribute('aria-expanded', open);
      });
      const cur = steps.findIndex((st) => st.classList.contains('open'));
      if (fill) fill.style.width = cur < 0 ? '0' : `${(cur / (steps.length - 1)) * 100}%`;
    };
    steps.forEach((st, k) => $('.step-btn', st).addEventListener('click', () => show(k)));
  }

  /* ---------- SUBMIT: commission price from data.js ---------- */
  if (window.COMMISSION) {
    $$('[data-c]').forEach((el) => {
      const k = el.dataset.c, v = window.COMMISSION[k];
      if (v == null) return;
      el.textContent = (k === 'price') ? money(v) : v;
    });
    const T = window.COMMISSION.tiers || {};
    const tiersEl = $('#tiers');
    if (tiersEl) tiersEl.innerHTML = Object.entries(T).map(([z, t]) => `
      <div class="tier"><span class="tz">${z}</span><span class="tf">${t.frame}</span>
        <span class="tp">${money(t.price)}</span></div>`).join('');
    $$('[data-z]').forEach((el) => { const t = T[el.dataset.z]; if (t) el.textContent = `${t.frame} · ${money(t.price)}`; });
  }

  /* ---------- SUBMIT: multi-step intake form ---------- */
  /* ---------- Stripe: shared by the commission form and the shop checkout ---------- */
  const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const STRIPE_JS = 'https://js.stripe.com/clover/stripe.js';   // pinned to match the server's API version
  let stripeLoad = null;
  function loadStripe() {
    if (window.Stripe) return Promise.resolve(window.Stripe);
    return stripeLoad || (stripeLoad = new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = STRIPE_JS; sc.async = true;
      sc.onload = () => (window.Stripe ? res(window.Stripe) : rej(new Error('Stripe.js missing')));
      sc.onerror = () => { stripeLoad = null; rej(new Error('Stripe.js blocked')); };
      document.head.appendChild(sc);
    }));
  }
  const within = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  const INK = '#0F1215', INK2 = '#47505A', INK3 = '#7E8790', TRACE = '#C2C9CE', PAPER = '#F3F5F6', ACCENT = '#E4531B';
  const APPEARANCE = {
    theme: 'flat',
    variables: {
      fontFamily: '"IBM Plex Mono", Menlo, Consolas, monospace', fontSizeBase: '15px', fontWeightNormal: '400',
      colorPrimary: INK, colorText: INK, colorTextSecondary: INK2, colorTextPlaceholder: INK3, colorIcon: INK2,
      colorBackground: '#FFFFFF', colorDanger: ACCENT, borderRadius: '4px', spacingUnit: '4px', gridRowSpacing: '20px', gridColumnSpacing: '22px'
    },
    rules: {
      '.Label': { fontSize: '10.5px', fontWeight: '400', letterSpacing: '0.2em', textTransform: 'uppercase', color: INK3, marginBottom: '8px' },
      '.Input': { backgroundColor: PAPER, border: '0', borderBottom: `1px solid ${TRACE}`, boxShadow: 'none', padding: '12px 2px', transition: 'border-color .2s, background-color .2s' },
      '.Input:focus': { backgroundColor: '#FFFFFF', borderBottom: `1px solid ${INK}`, boxShadow: `inset 0 -1px 0 ${INK}`, outline: 'none' },
      '.Input--invalid': { borderBottom: `1px solid ${ACCENT}`, boxShadow: `inset 0 -1px 0 ${ACCENT}`, color: INK },
      '.Error': { fontSize: '11.5px', color: INK, marginTop: '6px' },
      '.Tab': { backgroundColor: PAPER, border: `1px solid ${TRACE}`, boxShadow: 'none' },
      '.Tab:hover': { borderColor: INK2 },
      '.Tab--selected, .Tab--selected:hover, .Tab--selected:focus': { backgroundColor: '#FFFFFF', border: `1px solid ${INK}`, boxShadow: `inset 0 -2px 0 ${ACCENT}`, color: INK },
      '.TabIcon--selected': { fill: INK }, '.TabLabel': { fontSize: '11px', letterSpacing: '0.14em', textTransform: 'uppercase' },
      '.CheckboxInput': { borderRadius: '3px', border: `1.5px solid ${INK3}`, boxShadow: 'none' },
      '.CheckboxInput--checked': { backgroundColor: ACCENT, borderColor: INK },
      '.CheckboxLabel': { fontSize: '13px', color: INK2 }
    }
  };
  const FONTS = [{ cssSrc: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap' }];
  // the shop checkout: soft grey panel, white step cards; Stripe's fields as light boxed inputs with a little rounding
  const APPEARANCE_SHOP = {
    theme: 'flat',
    variables: {
      fontFamily: '"IBM Plex Mono", Menlo, Consolas, monospace', fontSizeBase: '15px', fontWeightNormal: '400',
      colorPrimary: INK, colorText: INK, colorTextSecondary: INK2, colorTextPlaceholder: INK3, colorIcon: INK2,
      colorBackground: '#FFFFFF', colorDanger: ACCENT, borderRadius: '6px', spacingUnit: '4px', gridRowSpacing: '14px', gridColumnSpacing: '12px'
    },
    rules: {
      '.Label': { fontSize: '10.5px', fontWeight: '400', letterSpacing: '0.18em', textTransform: 'uppercase', color: INK3, marginBottom: '6px' },
      '.Input': { backgroundColor: '#F6F8F9', border: '1px solid #DCE1E4', boxShadow: 'none', padding: '11px 12px' },
      '.Input:focus': { backgroundColor: '#FFFFFF', border: `1px solid ${INK}`, boxShadow: '0 0 0 3px rgba(15,18,21,.06)', outline: 'none' },
      '.Input--invalid': { border: `1px solid ${ACCENT}`, boxShadow: 'none', color: INK },
      '.Error': { fontSize: '11.5px', color: ACCENT, marginTop: '6px' },
      '.Tab': { backgroundColor: '#F6F8F9', border: '1px solid #DCE1E4', boxShadow: 'none' },
      '.Tab:hover': { borderColor: INK3 },
      '.Tab--selected, .Tab--selected:hover, .Tab--selected:focus': { backgroundColor: '#FFFFFF', border: `1px solid ${INK}`, boxShadow: `inset 0 -2px 0 ${ACCENT}`, color: INK },
      '.TabLabel': { fontSize: '11px', letterSpacing: '0.12em', textTransform: 'uppercase' },
      '.CheckboxInput': { borderRadius: '3px', border: `1.5px solid ${INK3}`, boxShadow: 'none' },
      '.CheckboxInput--checked': { backgroundColor: ACCENT, borderColor: ACCENT },
      '.CheckboxLabel': { fontSize: '13px', color: INK2 }
    }
  };
  // the shop checkout drawer is dark: Stripe's fields styled to sit on it
  const D_BG = '#14181C', D_TX = '#E8ECEF', D_T2 = '#AAB3BA', D_T3 = '#6E7881', D_LN = '#343B42';
  const APPEARANCE_DARK = {
    theme: 'night',
    variables: {
      fontFamily: '"IBM Plex Mono", Menlo, Consolas, monospace', fontSizeBase: '15px', fontWeightNormal: '400',
      colorPrimary: ACCENT, colorText: D_TX, colorTextSecondary: D_T2, colorTextPlaceholder: D_T3, colorIcon: D_T2,
      colorBackground: D_BG, colorDanger: '#FF7A4D', borderRadius: '0px', spacingUnit: '4px', gridRowSpacing: '18px', gridColumnSpacing: '18px'
    },
    rules: {
      '.Label': { fontSize: '10.5px', fontWeight: '400', letterSpacing: '0.2em', textTransform: 'uppercase', color: D_T3, marginBottom: '8px' },
      '.Input': { backgroundColor: D_BG, border: '0', borderBottom: `1px solid ${D_LN}`, boxShadow: 'none', padding: '12px 2px', color: D_TX },
      '.Input:focus': { borderBottom: `1px solid ${D_TX}`, boxShadow: `inset 0 -1px 0 ${D_TX}`, outline: 'none' },
      '.Input--invalid': { borderBottom: '1px solid #FF7A4D', boxShadow: 'inset 0 -1px 0 #FF7A4D' },
      '.Tab': { backgroundColor: D_BG, border: `1px solid ${D_LN}`, boxShadow: 'none', color: D_T2 },
      '.Tab:hover': { borderColor: D_T2 },
      '.Tab--selected, .Tab--selected:hover, .Tab--selected:focus': { backgroundColor: '#1B2025', border: `1px solid ${D_TX}`, boxShadow: `inset 0 -2px 0 ${ACCENT}`, color: D_TX },
      '.TabLabel': { fontSize: '11px', letterSpacing: '0.14em', textTransform: 'uppercase' },
      '.CheckboxInput': { borderRadius: '0px', border: `1.5px solid ${D_T3}`, boxShadow: 'none', backgroundColor: D_BG },
      '.CheckboxInput--checked': { backgroundColor: ACCENT, borderColor: ACCENT },
      '.CheckboxLabel': { fontSize: '13px', color: D_T2 }
    }
  };


  /* ==========================================================================
     SHOP: the Shop page, product pages (specimen-<num>.html) and the checkout drawer.
     Pages are built by tools/build.mjs; this adds live availability, the gallery,
     release sign-ups and the in-page Stripe checkout (netlify/functions/shop.js).
     ========================================================================== */
  const SHOP_FN = '/.netlify/functions/shop';
  const pieceOf = (num) => (window.SPECIMENS || []).find((p) => p.num === num);
  const shipOf = (p) => {
    if (p.ship != null && p.ship !== '') return Number(p.ship);
    const tiers = Object.values((window.COMMISSION || {}).tiers || {});
    const dim = String(p.size || '').split('·')[0].replace(/\s+/g, '');
    const t = tiers.find((x) => String(x.frame).replace(/\s+/g, '') === dim);
    return t ? Number(t.ship) : Math.max(0, ...tiers.map((x) => Number(x.ship) || 0));
  };

  /* ---------- preview mode (?preview): the for-sale design on pieces that aren't for sale yet ---------- */
  const previewPrice = (p) => {
    if (p.price) return Number(p.price);
    const tiers = Object.values((window.COMMISSION || {}).tiers || {});
    const dim = String(p.size || '').split('·')[0].replace(/\s+/g, '');
    const t = tiers.find((x) => String(x.frame).replace(/\s+/g, '') === dim);
    return t ? Number(t.shop || t.price) : 199;
  };
  if (PREVIEW) {
    const ret = (window.RETURNS || {}).shopDays || 7;
    const off = $('.pp-buy--off');
    const num = (location.pathname.match(/specimen-(\d+)/) || [])[1];
    const sp = num && (window.SPECIMENS || []).find((x) => x.num === num);
    if (off && sp) {
      const pr = previewPrice(sp);
      off.outerHTML = `<div class="pp-buy" id="buy" data-num="${sp.num}">
          <div class="pb-top">
            <span class="pv-badge">Preview · nothing is charged</span>
            <span class="pb-tag"><i></i>${sp.preorder ? 'Pre-order' : 'For sale'} · Nº ${sp.num}</span>
            <div class="pp-price"><span class="price-lg">${money(pr)}</span><span class="pp-ship">+ shipping</span></div>
            <span class="pp-one">${sp.preorder ? `Pre-order price${sp.priceAfter ? `, ${money(sp.priceAfter)} once it’s finished` : ''}. One of one, still on the bench: claim it now and it ships the day it’s done.` : 'One of one. This is the only one that exists.'}</span>
          </div>
          <div class="pp-acts"><button class="btn pp-buy-btn" type="button" data-buy="${sp.num}">${sp.preorder ? 'Pre-order now' : 'Buy now'}</button><button class="pp-cart-btn" type="button" data-cart="${sp.num}" aria-label="Add to cart" title="Add to cart">${CART_ICON}</button></div>
          <div class="pb-foot"><p class="pp-eta" data-eta></p>
          <p class="pp-trust">${ret}-day returns · secure checkout · <button type="button" class="pp-share" data-share>Share this piece</button></p></div>
          <p class="pp-live mono-sm" hidden></p></div>`;
      document.body.insertAdjacentHTML('beforeend', `<div class="pp-bar" id="pp-bar" aria-hidden="true"><span><b>Nº ${sp.num}</b> ${esc(sp.name)}</span><span class="pp-bar-p">${money(pr)}</span><button class="btn btn--sm" type="button" data-buy="${sp.num}" tabindex="-1">Buy</button></div>`);
    }
    const sg = $('#sale-grid');
    if (sg && sg.hidden) {
      const list = (window.SPECIMENS || []).filter((x) => !x.hidden && /^\d+$/.test(x.num) && x.images.length);
      sg.innerHTML = list.map((x) => `<a class="card card--sale rv" href="specimen-${x.num}.html?preview" data-num="${x.num}">
        <div class="media"><img src="${x.images[0].src}" alt="${esc(x.images[0].alt)}" class="${x.images[0].full ? 'full' : ''}"><span class="num">Nº ${x.num}</span><span class="ghost-num" aria-hidden="true">${x.num}</span><span class="one">1 of 1</span></div>
        <div class="body body--lean"><div class="row"><span class="name">${esc(x.name)}</span><span class="price">${money(previewPrice(x))}</span></div>
          <div class="row"><span class="meta">${esc([String(x.size || '').split('·')[0].trim(), x.issued].filter(Boolean).join(' · '))}</span><span class="card-cta">View →</span></div></div></a>`).join('');
      sg.hidden = false; const rl = $('#release-line'); if (rl) rl.hidden = true; observeReveals();
      const n = $('#sale-h .shop-n'); if (n) n.textContent = String(list.length).padStart(2, '0');
    }
    $$('a[href="archive.html"], a[href^="specimen-"]').forEach((a) => { if (!/preview/.test(a.getAttribute('href'))) a.setAttribute('href', a.getAttribute('href').replace(/(#.*)?$/, '?preview$1')); });
  }

  /* shop: the not-for-sale archive slides sideways; "Explore all" opens it into a grid */
  const rail = $('#arc-rail');
  if (rail) {
    const all = $('.arc-all');
    const step = () => { const c = $('.card', rail); return c ? c.getBoundingClientRect().width + 16 : 280; };
    $$('[data-arc]').forEach((b) => b.addEventListener('click', () => rail.scrollBy({ left: step() * Number(b.dataset.arc), behavior: 'smooth' })));
    const arrows = () => { const g = rail.classList.contains('is-grid'); if (all) all.hidden = !g && rail.scrollWidth <= rail.clientWidth + 4; $$('[data-arc]').forEach((b) => { b.hidden = g || rail.scrollWidth <= rail.clientWidth + 4; b.disabled = Number(b.dataset.arc) < 0 ? rail.scrollLeft < 4 : rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4; }); };
    rail.addEventListener('scroll', arrows, { passive: true }); addEventListener('resize', arrows); arrows();
    if (all) {
      const label = all.textContent;
      all.addEventListener('click', () => { const on = rail.classList.toggle('is-grid'); all.setAttribute('aria-expanded', String(on)); all.textContent = on ? 'Show less ←' : label; arrows(); if (!on) rail.scrollLeft = 0; });
    }
  }

  // sliding rows with arrow buttons (home shop + home Files)
  function railArrows(rail, btns) {
    const step = () => { const c = rail.firstElementChild; return c ? c.getBoundingClientRect().width + 16 : 280; };
    const paint = () => btns.forEach((b) => { const over = rail.scrollWidth > rail.clientWidth + 4; b.hidden = !over; b.disabled = Number(b.dataset.dir) < 0 ? rail.scrollLeft < 4 : rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4; });
    btns.forEach((b) => b.addEventListener('click', () => rail.scrollBy({ left: step() * Number(b.dataset.dir), behavior: 'smooth' })));
    rail.addEventListener('scroll', paint, { passive: true }); addEventListener('resize', paint); paint(); setTimeout(paint, 400);
  }

  // home: pieces for sale, as a sliding row (the section stays hidden until something is available)
  const feat = $('#featured-grid');
  if (feat && window.SPECIMENS) {
    const list = window.SPECIMENS.filter((sp) => !sp.hidden && !sp.benchOnly && sp.status === 'available' && sp.price && sp.images.length);
    if (list.length) {
      feat.innerHTML = list.map((sp) => `<a class="card card--sale rv" href="specimen-${sp.num}.html" data-num="${sp.num}">
        <div class="media"><img src="${sp.images[0].src}" alt="${esc(sp.images[0].alt)}" loading="lazy" class="${sp.images[0].full ? 'full' : ''}"><span class="num">Nº ${sp.num}</span><span class="ghost-num" aria-hidden="true">${sp.num}</span>${sp.preorder ? '<span class="one one--pre">Pre-order</span>' : '<span class="one">1 of 1</span>'}</div>
        <div class="body body--lean"><div class="row"><span class="name">${esc(sp.name)}</span><span class="price">${money(sp.price)}</span></div>
          <div class="row"><span class="meta">${esc([String(sp.size || '').split('·')[0].trim(), sp.issued].filter(Boolean).join(' · '))}</span><span class="card-cta">${sp.preorder ? 'Pre-order →' : 'View →'}</span></div></div></a>`).join('') + `<a class="card card--add rv" href="submit.html#paths">
        <div class="add-media"><span class="add-plus" aria-hidden="true"></span><span class="label">Any device, framed</span></div>
        <div class="body body--lean"><div class="row"><span class="name">Commission a piece</span><span class="price">Quoted</span></div>
          <div class="row"><span class="meta">We find it · or submit yours</span><span class="card-cta">Start →</span></div></div></a>`;
      const cnt = $('#home-shop-count'); if (cnt) cnt.textContent = `For sale now · ${String(list.length).padStart(2, '0')}`;
      $$('[data-hr]').forEach((b) => { b.dataset.dir = b.dataset.hr; });
      railArrows(feat, $$('[data-hr]'));
      $('#home-shop').hidden = false;
      renumber();
      observeReveals();
    }
  }

  /* ---------- Bench Access ----------
     Links in Bench Access emails carry ?ba=<member key>; it's kept on this device (localStorage 'tsd-ba') and sent with checkout,
     where shop.js checks it. Timed pieces (release / early in js/data.js) open to members 48 h before the public, at the member
     price; benchOnly pieces (Salvage Yard) are members-only. Everything here is display: the server decides. */
  const BA = (() => {
    try {
      const u = new URL(location.href), k = u.searchParams.get('ba');
      if (k && /^\d{1,7}\.[a-f0-9]{16}$/.test(k)) { localStorage.setItem('tsd-ba', k); u.searchParams.delete('ba'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
      return localStorage.getItem('tsd-ba') || '';
    } catch (e) { return ''; }
  })();
  const azT = (t) => (t ? Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(t) ? t : `${String(t).replace(' ', 'T')}${String(t).length <= 10 ? 'T09:00' : ''}:00-07:00`) || 0 : 0);
  const azWhen = (ms) => new Date(ms).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Phoenix' }) + ' AZ';
  function benchOf(x) {
    if (!x || x.kind === 'commission' || !(x.release || x.early || x.benchOnly)) return null;
    const release = azT(x.release), early = azT(x.early) || (release ? release - 2 * 864e5 : 0), now = Date.now();
    if (!x.benchOnly && release && now >= release) return null;   // public now
    const tier = Object.values((window.COMMISSION || {}).tiers || {}).find((t) => String(x.size || '').startsWith(t.frame));
    const price = Number(x.benchPrice) || (tier && tier.pre && tier.pre < Number(x.price) ? tier.pre : Number(x.price));
    return { member: !!BA, open: now >= early, salvage: !!x.benchOnly, release, early, price, can: !!BA && now >= early };
  }
  window.TSD_BENCH = { key: () => BA, of: benchOf };
  const benchJoin = (msg) => `<span class="ba-msg">${msg}</span>
    <form class="ba-join" novalidate><div class="notify-row"><input type="email" name="email" required autocomplete="email" placeholder="you@email.com" aria-label="Email for Bench Access"><button class="btn btn--sm" type="submit">Get Bench Access</button></div>
    <p class="notify-ok mono-sm" hidden>You’re in. Your welcome email has your member number; the next early window arrives the same way.</p></form>
    <span class="ba-fine">Free. Already a member? Open this piece from your Bench Access email to unlock it on this device.</span>`;
  function benchWire(root) {
    $$('.ba-join', root).forEach((f) => f.addEventListener('submit', async (e) => {
      e.preventDefault(); const i = $('input', f); if (!/^\S+@\S+\.\S+$/.test(i.value.trim())) { i.focus(); return; }
      const b = $('button', f); b.disabled = true;
      try { await window.TSD_SUBSCRIBE(f, 'notes'); $('.notify-row', f).hidden = true; $('.notify-ok', f).hidden = false; track('bench-join', { page: location.pathname }); }
      catch (err) { b.disabled = false; i.focus(); }
    }));
  }

  /* live availability: a piece sold or mid-checkout shows it everywhere at once, before js/data.js is updated */
  const saleCards = $$('.card--sale[data-num]');
  const buyBox = $('.pp-buy[data-num]');
  const liveNums = [...new Set([...saleCards.map((c) => c.dataset.num), ...(buyBox && $('[data-buy]', buyBox) ? [buyBox.dataset.num] : [])])];
  const live = {};
  function applyLive() {
    saleCards.forEach((c) => {
      const st = live[c.dataset.num]; if (!st || st === 'available') return;
      c.classList.add(st === 'sold' ? 'is-sold' : 'is-held');
      const tag = $('.status', c); if (tag) { tag.dataset.s = st === 'sold' ? 'dissection' : 'reserve'; tag.textContent = st === 'sold' ? 'Sold' : 'In someone’s cart'; }
      const cta = $('.card-cta', c); if (cta) cta.textContent = st === 'sold' ? 'Sold' : 'In a cart';
    });
    if (buyBox && live[buyBox.dataset.num] && live[buyBox.dataset.num] !== 'available' && !buyBox.classList.contains('is-mine')) markBox(live[buyBox.dataset.num]);
  }
  function markBox(st) {
    const btns = $$('[data-buy]');
    const msg = $('.pp-live', buyBox);
    if (st === 'sold') {
      buyBox.classList.add('is-sold');
      btns.forEach((b) => { b.disabled = true; b.textContent = 'Sold'; });
      msg.innerHTML = `This specimen has found its home. <a href="archive.html"><u>See what’s for sale</u></a> or <a href="commission.html?device=${encodeURIComponent((($('h1') || {}).textContent || '').replace(/\.$/, ''))}#commission-form"><u>commission one like it</u></a>.`;
    } else if (st === 'held') {
      buyBox.classList.add('is-held');
      msg.textContent = 'Someone is checking out this piece right now. If they don’t finish, it’s back within 30 minutes.';
      btns.forEach((b) => { b.disabled = true; b.textContent = 'In someone’s cart'; });
      setTimeout(() => checkLive(true), 5 * 60e3);
    }
    msg.hidden = false; $('#pp-bar') && $('#pp-bar').classList.add('off');
    $$('[data-cart]').forEach((b) => { b.hidden = true; });
  }
  function checkLive(again) {
    if (PREVIEW || !liveNums.length || !/techsidermy\.store$|netlify\.app$/.test(location.hostname)) return;
    fetch(`${SHOP_FN}?nums=${liveNums.join(',')}`).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j || !j.status) return;
      Object.assign(live, j.status);
      if (again && buyBox && live[buyBox.dataset.num] === 'available') { buyBox.classList.remove('is-held'); $$('[data-buy]').forEach((b) => { b.disabled = false; b.textContent = b.closest('.pp-bar') ? 'Buy' : 'Buy now'; }); $('.pp-live', buyBox).hidden = true; }
      applyLive();
    }).catch(() => { /* no live data: the page still sells; the server checks again at checkout */ });
  }
  checkLive();

  /* Bench Access display: product page buy box, sticky bar and sale cards */
  (function benchDisplay() {
    saleCards.forEach((c) => {
      const b = benchOf(pieceOf(c.dataset.num)); if (!b) return;
      c.classList.add('is-bench');
      const one = $('.one', c); if (one) { one.className = 'one one--ba'; one.textContent = b.salvage ? 'Salvage Yard' : b.can ? 'Bench Access · open' : 'Bench Access first'; }
      const pr = $('.price', c); if (pr && b.can) pr.textContent = money(b.price);
      const cta = $('.card-cta', c); if (cta) cta.textContent = b.can ? 'Claim early →' : b.release ? 'Public ' + azWhen(b.release).replace(/,.*$/, '') + ' →' : 'View →';
    });
    if (!buyBox) return;
    const b = benchOf(pieceOf(buyBox.dataset.num)); if (!b) return;
    buyBox.classList.add('is-bench');
    const tag = $('.pb-tag', buyBox); if (tag) tag.innerHTML = `<i></i>${b.salvage ? 'Salvage Yard' : 'Bench Access'} · Nº ${buyBox.dataset.num}`;
    const msg = $('.pp-live', buyBox), one = $('.pp-one', buyBox), bar = $('#pp-bar');
    if (b.can) {
      const p = $('.price-lg', buyBox), was = p.textContent;
      p.textContent = money(b.price);
      if (!b.salvage && money(b.price) !== was) p.insertAdjacentHTML('afterend', `<s class="pp-was">${was}</s>`);
      if (one) one.textContent = b.salvage ? 'Members only, offered once. One of one.' : `Member price during the early window. Opens to everyone ${azWhen(b.release)} at ${was}.`;
      $$('[data-buy]').forEach((x) => { x.textContent = x.closest('.pp-bar') ? 'Claim' : 'Claim it early'; });
      if (bar) { const bp = $('.pp-bar-p', bar); if (bp) bp.textContent = money(b.price); }
      return;
    }
    $$('[data-buy]').forEach((x) => { x.disabled = true; x.textContent = b.salvage ? 'Members only' : b.open ? `Public ${azWhen(b.release).replace(/,.*$/, '')}` : 'Coming soon'; });
    $$('[data-cart]').forEach((x) => { x.hidden = true; x.style.display = 'none'; });
    if (bar) bar.classList.add('off');
    if (one) one.textContent = b.salvage ? 'A Salvage Yard piece: offered to Bench Access members only.'
      : b.open ? `Bench Access members can claim it now, at ${money(b.price)}. Everyone else: ${azWhen(b.release)}.`
      : `Bench Access opens ${azWhen(b.early)} at ${money(b.price)}. Public release ${azWhen(b.release)}.`;
    msg.innerHTML = benchJoin(b.salvage ? 'Bench Access is free.' : 'See every new piece 48 hours early, at the member price.'); msg.hidden = false; benchWire(msg);
  })();

  /* product page gallery: thumbs swap the main image */
  const stage = $('#pp-main');
  $$('.pp-thumbs button').forEach((b) => b.addEventListener('click', () => {
    $$('.pp-thumbs button').forEach((x) => x.setAttribute('aria-current', String(x === b)));
    stage.src = b.dataset.src; stage.alt = b.dataset.alt; stage.classList.toggle('full', !!b.dataset.full);
    stage.removeAttribute('width'); stage.removeAttribute('height');
    const cap = $('#pp-cap'); if (cap) cap.textContent = b.dataset.alt;
  }));

  /* product page: a compact buy bar slides up once the buy box scrolls out of view */
  const bar = $('#pp-bar');
  if (bar && buyBox && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { const show = !e.isIntersecting && e.boundingClientRect.top < 0; bar.classList.toggle('on', show); bar.setAttribute('aria-hidden', String(!show)); $('button', bar).tabIndex = show ? 0 : -1; })
      .observe(buyBox);
  }

  /* email lists: "releases" (pieces for sale) and "files" (new Last Seen Files) → netlify/functions/subscribe.js
     (saves the address, sends a confirmation, pings the lab inbox). The Netlify form is only a fallback. */
  window.TSD_SUBSCRIBE = async (f, list) => {
    const fd = new FormData(f), email = String(fd.get('email') || '').trim();
    if (fd.get('bot-field')) return true;
    try {
      const r = await fetch('/.netlify/functions/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, list, ref: String(fd.get('num') || fd.get('ref') || '') }) });
      if (r.ok) return true;
      if (r.status === 400) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.error || 'bad'), { user: true }); }
    } catch (x) { if (x.user) throw x; }
    const r2 = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fd).toString() });
    if (!r2.ok) throw new Error(r2.status);
    return true;
  };
  $$('form.notify').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (f.classList.contains('notify--panel')) return;
    const b = $('button', f); b.disabled = true; b.textContent = 'Saving…';
    try {
      await window.TSD_SUBSCRIBE(f, 'releases');
      $('.notify-row', f).hidden = true; $('.notify-ok', f).hidden = false;
      track('notify-signup', { num: f.elements.num ? f.elements.num.value : '' });
    } catch (x) { b.disabled = false; b.textContent = 'Try again'; }
  }));

  /* ---------- New releases: a tab on the edge of the shop and product pages; the form slides in from the right ---------- */
  if (page === 'archive') {
    let signed = false; try { signed = localStorage.getItem('tsd-notify') === '1'; } catch (e) { /* */ }
    if (!signed) {
      document.body.insertAdjacentHTML('beforeend', `
        <button class="nr-tab" type="button" id="nr-tab" aria-expanded="false" aria-controls="nr-panel"><i></i>New releases</button>
        <aside class="nr-panel" id="nr-panel" aria-hidden="true" aria-labelledby="nr-h">
          <button class="close" type="button" id="nr-close">Close</button>
          <span class="label label--accent">New releases, first</span>
          <h3 class="h3" id="nr-h">One piece at a time<span class="dot">.</span></h3>
          <p class="mono-sm">Every specimen is one of one, and the list hears about it before anyone else. No spam: an email when something new goes up.</p>
          <form class="notify notify--panel" novalidate>
            <input type="hidden" name="form-name" value="release-notify"><input type="hidden" name="num" value="${(location.pathname.match(/specimen-(\d+)/) || [, 'shop'])[1]}">
            <p class="hp" hidden><label>Leave empty <input name="bot-field"></label></p>
            <label class="sr" for="nr-email">Email</label>
            <div class="notify-row"><input id="nr-email" type="email" name="email" required autocomplete="email" placeholder="Your email"><button class="btn btn--sm" type="submit">Notify me</button></div>
            <p class="notify-ok mono-sm" hidden>You’re on the list. You’ll hear about the next release first.</p></form>
        </aside>`);
      const tab = $('#nr-tab'), pan = $('#nr-panel');
      const set = (on) => { pan.classList.toggle('on', on); pan.setAttribute('aria-hidden', String(!on)); tab.setAttribute('aria-expanded', String(on)); tab.classList.toggle('off', on);
        if (on) { setTimeout(() => $('#nr-email').focus({ preventScroll: true }), 420); track('notify-open'); } };
      tab.addEventListener('click', () => set(!pan.classList.contains('on')));
      $('#nr-close').addEventListener('click', () => set(false));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
      $('form', pan).addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.currentTarget, b = $('button', f), em = $('#nr-email');
        if (!/^\S+@\S+\.\S+$/.test(em.value.trim())) { em.focus(); return; }
        b.disabled = true; b.textContent = 'Saving…';
        try {
          await window.TSD_SUBSCRIBE(f, 'releases');
          $('.notify-row', f).hidden = true; $('.notify-ok', f).hidden = false; track('notify-signup', { num: f.elements.num.value });
          try { localStorage.setItem('tsd-notify', '1'); } catch (x) { /* */ }
          setTimeout(() => { set(false); tab.remove(); }, 2600);
        } catch (x) { b.disabled = false; b.textContent = 'Try again'; }
      });
    }
  }

  /* ---------- the checkout drawer: slides in from the right, wired to the Buy button ---------- */
  let co = null;
  function coShell() {
    if ($('#co')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="scrim" id="co-scrim"></div>
      <aside class="co" id="co" role="dialog" aria-modal="true" aria-labelledby="co-title" aria-hidden="true">
        <div class="co-head"><span class="mk-row"><span class="mk" style="--mk:22px">${TLAB_FULL}</span><span class="label label--accent" id="co-title">Checkout</span></span><button class="close" type="button" id="co-close">Close</button></div>
        <div class="co-body" id="co-body"></div>
      </aside>`);
    $('#co-close').addEventListener('click', coClose);
    $('#co-scrim').addEventListener('click', coClose);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#co').classList.contains('on')) coClose(); });
  }
  function coClose() {
    const el = $('#co'); if (!el || !el.classList.contains('on')) return;
    if (co && co.busy) return;
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); $('#co-scrim').classList.remove('on'); document.body.style.overflow = '';
    coRelease();
    if (co && co.from) co.from.focus({ preventScroll: true });
  }
  function coOpen(which, from) {
    const nums = (Array.isArray(which) ? which : [which]).filter((n, i, a) => pieceOf(n) && a.indexOf(n) === i);
    if (!nums.length) return;
    const items = nums.map((n) => { const x = pieceOf(n); const b = benchOf(x); return PREVIEW || !x.price ? { ...x, price: previewPrice(x) } : b && b.can ? { ...x, price: b.price } : x; });
    const ship = items.reduce((a, x) => a + shipOf(x), 0);
    const p = { num: nums.join('+'), nums, items, price: items.reduce((a, x) => a + Number(x.price), 0), name: items.length > 1 ? `${items.length} pieces` : items[0].name, images: items[0].images, size: items[0].size };
    const num = p.num;
    coShell();
    const img = p.images[0];
    co = { num, nums, from, busy: false };
    $('#co-title').textContent = items.length > 1 ? `Checkout · ${items.length} pieces` : `Checkout · Nº ${num}`;
    const itemRows = items.map((x) => `<div class="pb-row"><span>Nº ${x.num} · ${esc(x.name)}</span><span>${money(x.price)}</span></div>`).join('');
    co.rows = itemRows;
    $('#co-body').innerHTML = `
      <div class="co-hero">
        <div class="co-thumb">${items.slice(0, 3).map((x, i) => x.images[0] ? `<img src="${x.images[0].src}" alt="" style="--i:${i}">` : '').join('')}<span class="br tl"></span><span class="br br_"></span></div>
        <div class="co-what"><span class="co-num">${items.length > 1 ? items.map((x) => 'Nº ' + x.num).join(' · ') : `Nº ${num} · one of one`}</span><b>${esc(p.name)}</b>
          <span class="co-size">${items.length > 1 ? 'Each one of one, framed' : esc(String(p.size || '').split('·')[0].trim()) + ', framed'}</span>
          <span class="co-big" id="co-big">${money(p.price)}</span></div></div>
      <div class="co-load" id="co-load"><span class="co-l">Opening secure checkout</span><i></i></div>
      <form class="co-form" id="co-form" hidden novalidate>
        <ol class="co-steps" id="co-steps"><i class="co-trace" aria-hidden="true"><i id="co-trace-fill"></i></i>
          <li data-step="1"><span class="co-pad"></span><span class="co-sn">01</span><span class="co-st">Contact</span>
            <div class="co-sb"><input class="co-in" id="co-email" type="email" autocomplete="email" required placeholder="Email for your receipt and tracking"></div></li>
          <li data-step="2"><span class="co-pad"></span><span class="co-sn">02</span><span class="co-st">Ship to</span>
            <div class="co-sb" id="co-ship"></div></li>
          <li data-step="3"><span class="co-pad"></span><span class="co-sn">03</span><span class="co-st">Pay</span>
            <div class="co-sb"><div id="co-pay"></div>
              <button type="button" class="promo-open" id="co-promo-open" aria-expanded="false">Promo code</button>
              <div class="promo-row" id="co-promo-row" hidden><input id="co-promo" class="co-in" placeholder="Code" autocomplete="off"><button type="button" class="co-apply" id="co-promo-apply">Apply</button></div>
              <p class="co-msg" id="co-promo-msg"></p></div></li>
        </ol>
        <div class="co-sum" id="co-sum">
          ${itemRows}
          <div class="pb-row"><span>Insured shipping</span><span>${money(ship)}</span></div>
          <div class="pb-row pb-total"><span>Total</span><span id="co-total">${money(p.price + ship)}</span></div></div>
        <p class="co-eta" data-eta></p>
        <button type="submit" class="co-pay" id="co-go" disabled><i></i><span>Pay ${money(p.price + ship)}</span></button>
        <p class="co-err" id="co-err" role="alert"></p>
        <p class="co-trust">Secured by Stripe · ships framed and insured · ${(window.RETURNS || {}).shopDays || 7}-day returns</p>
        <p class="co-legal">By paying you agree to our <a href="terms.html#shop" target="_blank" rel="noopener">Terms</a> and <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>
      </form>`;
    paintEta();
    $('#co-scrim').classList.add('on');
    const el = $('#co'); el.classList.add('on'); el.setAttribute('aria-hidden', 'false'); el.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('#co-close').focus(), 460);
    track('shop-checkout-open', { num });
    if (PREVIEW) return coPreview(p, ship);
    coStart(p, ship).catch((e) => coFail(e));
  }
  /* the steps light up as each part is complete; the trace fills between them */
  const stepDone = {};
  function coStep(n, done) {
    stepDone[n] = !!done;
    const li = $(`#co-steps li[data-step="${n}"]`); if (li) li.classList.toggle('done', !!done);
    const k = [1, 2, 3].filter((i) => stepDone[i]).length, fill = $('#co-trace-fill');
    if (fill) fill.style.height = `${(Math.min(k, 2) / 2) * 100}%`;
  }
  function coWatchEmail() {
    const e = $('#co-email'); if (!e) return;
    const f = () => coStep(1, /^\S+@\S+\.\S+$/.test(e.value.trim()));
    e.addEventListener('input', f); f();
    /* keep the email on the hold, so an unfinished checkout can get one gentle follow-up */
    let sentFor = '';
    e.addEventListener('change', () => {
      const v = e.value.trim().toLowerCase();
      if (!co || !co.session || PREVIEW || v === sentFor || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return;
      sentFor = v;
      fetch('/.netlify/functions/shop', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session: co.session, email: v }), keepalive: true }).catch(() => {});
    });
  }
  const setPay = (t) => { const sp = $('#co-go span'); if (sp) sp.textContent = t; };
  /* preview: the same drawer with stand-in fields (Stripe's real ones only load for a real piece); Pay shows the confirmation */
  function coPreview(p, ship) {
    $('#co-load').hidden = true;
    $('#co-ship').innerHTML = `<div class="co-fake"><input class="co-in" placeholder="Full name"><input class="co-in" placeholder="Address"><div class="co-fake-row"><input class="co-in" placeholder="City"><input class="co-in" placeholder="State · ZIP"></div></div>`;
    $('#co-pay').innerHTML = `<div class="co-fake"><input class="co-in" placeholder="Card number   1234 1234 1234 1234"><div class="co-fake-row"><input class="co-in" placeholder="MM / YY"><input class="co-in" placeholder="CVC"></div><span class="mono-sm" style="font-size:12px;margin:0">Stripe’s secure card, Apple Pay and Google Pay fields appear here on a real piece.</span></div>`;
    const f = $('#co-form'); f.hidden = false; f.insertAdjacentHTML('afterbegin', '<span class="pv-badge">Preview · nothing is charged</span>');
    const go = $('#co-go'); go.disabled = false; Object.keys(stepDone).forEach((k) => delete stepDone[k]); coWatchEmail();
    const grp = (sel, n) => $$(sel + ' input').forEach((i) => i.addEventListener('input', () => coStep(n, $$(sel + ' input').every((x) => x.value.trim()))));
    grp('#co-ship', 2); grp('#co-pay', 3);
    $('#co-promo-open').onclick = () => { const r = $('#co-promo-row'); r.hidden = !r.hidden; };
    f.onsubmit = (e) => {
      e.preventDefault(); co.busy = true; go.disabled = true; setPay('Processing…');
      setTimeout(() => { co.busy = false; coDone(p, money(p.price + ship), $('#co-email').value.trim()); }, 1100);
    };
  }
  const holdKey = (num) => 'tsd-hold-' + num;
  /* closing checkout without paying frees the piece for everyone else at once */
  function coRelease() {
    if (!co || !co.session || co.paid || PREVIEW) return;
    const body = JSON.stringify({ release: co.session });
    try { localStorage.removeItem(holdKey(co.num)); } catch (e) { /* */ }
    co.session = '';
    try { if (navigator.sendBeacon && navigator.sendBeacon(SHOP_FN, new Blob([body], { type: 'application/json' }))) return; } catch (e) { /* */ }
    fetch(SHOP_FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
  }
  addEventListener('pagehide', () => { if ($('#co') && $('#co').classList.contains('on')) coRelease(); });
  async function coStart(p, ship) {
    let hold = ''; try { hold = localStorage.getItem(holdKey(p.num)) || ''; } catch (e) { /* */ }
    const call = (ui) => fetch(SHOP_FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nums: p.nums, ui, hold, ba: BA }) }).then((r) => r.json());
    let r = await call('custom');
    if (r.bench) {   // a Bench Access piece this device can't buy yet
      coClose();
      cartSet(cartGet().filter((n) => !(r.nums || []).includes(n)));
      cartToast(r.member ? 'Bench Access for this piece hasn’t opened yet.' : 'That piece is in its Bench Access window. Open it from your Bench Access email to claim it, or wait for the public release.');
      return;
    }
    if (r.sold || r.held) {
      coClose();
      const gone = [].concat(r.sold || [], r.held || []).filter((n) => typeof n === 'string');
      (gone.length ? gone : p.nums).forEach((n) => { live[n] = (r.sold && [].concat(r.sold).includes(n)) || r.sold === true ? 'sold' : 'held'; });
      if (buyBox && live[buyBox.dataset.num] && live[buyBox.dataset.num] !== 'available') markBox(live[buyBox.dataset.num]);
      if (p.nums.length > 1) { cartToast(`${gone.map((n) => 'Nº ' + n).join(', ') || 'A piece'} just sold or is in someone’s checkout. It’s been taken out of your cart.`); cartSet(cartGet().filter((n) => !gone.includes(n))); }
      applyLive(); return;
    }
    if (r.offline || r.error) throw new Error(r.error || 'offline');
    try { localStorage.setItem(holdKey(p.num), r.session || ''); } catch (e) { /* */ }
    co.session = r.session || '';
    if (r.url) { co.session = ''; location.href = r.url; return; }
    try { await coMount(p, ship, r); }
    catch (e) {
      console.warn('in-page checkout unavailable, using Stripe’s page', e);
      hold = r.session || hold; r = await call('hosted');
      if (r.url) { co.session = ''; location.href = r.url; return; }
      throw e;
    }
  }
  async function coMount(p, ship, r) {
    const Stripe = await within(loadStripe(), 8000);
    const checkout = Stripe(r.publishableKey).initCheckout({ clientSecret: r.clientSecret, elementsOptions: { appearance: APPEARANCE_SHOP, fonts: FONTS, loader: 'auto' } });
    const shipEl = checkout.createShippingAddressElement();
    const payEl = checkout.createPaymentElement({ layout: 'tabs' });
    shipEl.mount('#co-ship'); payEl.mount('#co-pay');
    Object.keys(stepDone).forEach((k) => delete stepDone[k]); coWatchEmail();
    if (typeof shipEl.on === 'function') shipEl.on('change', (ev) => coStep(2, ev && ev.complete));
    if (typeof payEl.on === 'function') payEl.on('change', (ev) => coStep(3, ev && ev.complete));
    const res = await within(checkout.loadActions(), 15000);
    if (!res || res.type !== 'success') throw new Error((res && res.error && res.error.message) || 'Checkout did not load');
    const actions = res.actions, go = $('#co-go'), err = $('#co-err');
    let total = money(p.price + ship);
    const render = (sess) => {
      if (!sess || !sess.total) return;
      total = (sess.total.total && sess.total.total.amount) || total;
      const disc = sess.total.discount && Number(sess.total.discount.minorUnitsAmount) > 0 ? sess.total.discount.amount : '';
      $('#co-sum').innerHTML = `${co.rows}
        <div class="pb-row"><span>Insured shipping</span><span>${money(ship)}</span></div>
        ${disc ? `<div class="pb-row pb-disc"><span>Promo code</span><span>−${esc(String(disc).replace(/^-/, ''))}</span></div>` : ''}
        <div class="pb-row pb-total"><span>Total</span><span>${esc(total)}</span></div>`;
      if (!co.busy) setPay(`Pay ${total}`);
      /* the hero keeps the piece price; shipping and the total sit in the summary right above Pay */
    };
    render(actions.getSession());
    if (typeof checkout.on === 'function') checkout.on('change', render);
    $('#co-load').hidden = true; $('#co-form').hidden = false; go.disabled = false;
    track('shop-pay-view', { num: p.num });
    const pOpen = $('#co-promo-open'), pRow = $('#co-promo-row'), pIn = $('#co-promo'), pMsg = $('#co-promo-msg');
    pOpen.onclick = () => { pRow.hidden = !pRow.hidden; pOpen.setAttribute('aria-expanded', String(!pRow.hidden)); if (!pRow.hidden) pIn.focus(); };
    $('#co-promo-apply').onclick = async () => {
      const code = pIn.value.trim(); if (!code) return pIn.focus();
      pMsg.textContent = 'Checking…';
      let x; try { x = await actions.applyPromotionCode(code); } catch (e2) { x = { type: 'error', error: e2 }; }
      if (x && (x.type === 'error' || x.error)) { pMsg.textContent = (x.error && x.error.message) || 'That code isn’t valid.'; return; }
      pMsg.textContent = 'Code applied.'; pRow.hidden = true; track('promo-applied', { where: 'shop' }); render((x && x.session) || actions.getSession());
    };
    $('#co-form').onsubmit = async (e) => {
      e.preventDefault();
      const email = $('#co-email').value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'Enter an email for your receipt and tracking.'; $('#co-email').focus(); return; }
      co.busy = true; go.disabled = true; setPay('Processing…'); err.textContent = '';
      let out;
      try {
        if (typeof actions.updateEmail === 'function') { const u = await actions.updateEmail(email); if (u && u.type === 'error') throw u.error; }
        out = await actions.confirm({ redirect: 'if_required', ...(typeof actions.updateEmail === 'function' ? {} : { email }) });
      } catch (x) { out = { type: 'error', error: x }; }
      co.busy = false;
      if (out && (out.type === 'error' || out.error)) {
        err.textContent = (out.error && out.error.message) || 'Payment didn’t go through. Check the details and try again.';
        go.disabled = false; setPay(`Pay ${total}`); return;
      }
      coDone(p, total, email);
    };
  }
  function coDone(p, total, email) {
    try { localStorage.removeItem(holdKey(p.num)); } catch (e) { /* */ }
    if (co) co.paid = true;
    track('shop-paid', { num: p.num, revenue: Number(String(total).replace(/[^0-9.]/g, '')) || undefined, currency: 'USD' });
    $('#co-title').textContent = 'Order confirmed';
    cartSet(cartGet().filter((n) => !p.nums.includes(n)));
    $('#co-body').innerHTML = `<div class="co-done"><span class="label label--accent">${p.nums.map((n) => 'Nº ' + n).join(' · ')} · paid</span>
      <h3 class="h2">${p.nums.length > 1 ? 'They’re yours' : 'It’s yours'}<span class="dot">.</span></h3>
      <p class="mono-sm">Thank you. ${email ? `A receipt is on its way to ${esc(email)}.` : 'A receipt is on its way.'} It’s packed at the bench where it was made, double-boxed and insured, and you’ll get tracking the day it ships.</p>
      <button class="btn" type="button" id="co-ok">Done</button></div>`;
    $('#co-ok').onclick = coClose;
    if (buyBox && p.nums.includes(buyBox.dataset.num)) { buyBox.classList.add('is-mine'); markBox('sold'); $('.pp-live', buyBox).textContent = 'It’s yours. Thank you. Tracking arrives by email the day it ships.'; }
  }
  function coFail(e) {
    console.warn(e);
    const l = $('#co-load'); if (!l) return;
    l.innerHTML = `<span class="label">Checkout couldn’t open</span><p class="mono-sm">Nothing was charged. Try again in a moment, or email <a href="mailto:techsidermy@gmail.com?subject=${encodeURIComponent('Buying Specimen Nº ' + (co && co.num))}"><u>techsidermy@gmail.com</u></a> and we’ll send a secure link.</p>
      <button class="btn btn--sm" type="button" id="co-retry">Try again</button>`;
    $('#co-retry').onclick = () => coOpen(co.nums, co.from);
  }
  $$('[data-buy]').forEach((b) => b.addEventListener('click', () => { if (once('buy')) track('buy-click', { label: 'Buy', page: location.pathname }); coOpen(b.dataset.buy, b); }));

  /* ---------- cart: one-of-one pieces, kept in this browser; checked out together in one payment ---------- */
  const CART_KEY = 'tsd-cart';
  function cartGet() { try { return (JSON.parse(localStorage.getItem(CART_KEY) || '[]') || []).filter((n) => { const x = pieceOf(n); return x && (x.status === 'available' || PREVIEW); }); } catch (e) { return []; } }
  function cartSet(list) { try { localStorage.setItem(CART_KEY, JSON.stringify([...new Set(list)])); } catch (e) { /* */ } cartPaint(); }
  function cartToast(msg) {
    let t = $('#cart-toast'); if (!t) { document.body.insertAdjacentHTML('beforeend', '<div class="cart-toast" id="cart-toast" role="status"></div>'); t = $('#cart-toast'); }
    t.innerHTML = msg; t.classList.add('on'); clearTimeout(cartToast.t); cartToast.t = setTimeout(() => t.classList.remove('on'), 4200);
  }
  function cartPaint() {
    const list = cartGet(), btn = $('#cart-btn');
    if (btn) { btn.hidden = !list.length; btn.setAttribute('aria-label', `Open your cart (${list.length} ${list.length === 1 ? 'piece' : 'pieces'})`); }
    $$('[data-cart]').forEach((b) => { const inC = list.includes(b.dataset.cart); b.classList.toggle('in', inC); b.setAttribute('aria-label', inC ? 'In your cart. View cart' : 'Add to cart'); b.title = inC ? 'In your cart · view' : 'Add to cart'; });
    const pan = $('#cart'); if (pan && pan.classList.contains('on')) cartRender();
  }
  function cartShell() {
    if ($('#cart')) return;
    document.body.insertAdjacentHTML('beforeend', `<div class="scrim" id="cart-scrim"></div>
      <aside class="cart" id="cart" role="dialog" aria-modal="true" aria-labelledby="cart-h" aria-hidden="true">
        <div class="co-head"><span class="label label--accent" id="cart-h">Your cart</span><button class="close" type="button" id="cart-close">Close</button></div>
        <div class="cart-body" id="cart-body"></div></aside>`);
    $('#cart-close').addEventListener('click', cartClose); $('#cart-scrim').addEventListener('click', cartClose);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#cart').classList.contains('on')) cartClose(); });
  }
  function cartOpen() { const tt = $('#cart-toast'); if (tt) tt.classList.remove('on'); cartShell(); cartRender(); $('#cart').classList.add('on'); $('#cart').setAttribute('aria-hidden', 'false'); $('#cart-scrim').classList.add('on'); document.body.style.overflow = 'hidden'; track('cart-open'); }
  function cartClose() { const c = $('#cart'); if (!c) return; c.classList.remove('on'); c.setAttribute('aria-hidden', 'true'); $('#cart-scrim').classList.remove('on'); document.body.style.overflow = ''; }
  function cartRender() {
    const list = cartGet(), items = list.map((n) => { const x = pieceOf(n); return PREVIEW || !x.price ? { ...x, price: previewPrice(x) } : x; });
    const sub = items.reduce((a, x) => a + Number(x.price), 0), ship = items.reduce((a, x) => a + shipOf(x), 0);
    const more = (window.SPECIMENS || []).filter((x) => !x.hidden && x.status === 'available' && x.price && !list.includes(x.num)).slice(0, 2);
    $('#cart-body').innerHTML = items.length ? `
      <ol class="cart-list">${items.map((x) => `<li>
        <a class="cart-thumb" href="specimen-${x.num}.html${PREVIEW ? '?preview' : ''}">${x.images[0] ? `<img src="${x.images[0].src}" alt="">` : ''}</a>
        <div class="cart-what"><span class="co-num">Nº ${x.num} · one of one</span><a href="specimen-${x.num}.html${PREVIEW ? '?preview' : ''}"><b>${esc(x.name)}</b></a><span class="co-size">${esc(String(x.size || '').split('·')[0].trim())}, framed</span>
          ${live[x.num] && live[x.num] !== 'available' ? `<span class="cart-warn">${live[x.num] === 'sold' ? 'Just sold' : 'In someone’s checkout'}</span>` : ''}</div>
        <div class="cart-right"><span class="cart-price">${money(x.price)}</span><button type="button" class="cart-rm" data-rm="${x.num}">Remove</button></div></li>`).join('')}</ol>
      <div class="co-sum"><div class="pb-row"><span>Pieces</span><span>${money(sub)}</span></div><div class="pb-row"><span>Insured shipping</span><span>At checkout</span></div>
        <div class="pb-row pb-total"><span>Subtotal</span><span>${money(sub)}</span></div></div>
      <p class="co-eta" data-eta></p>
      <button class="co-pay" type="button" id="cart-go"><i></i><span>Check out · ${money(sub)} + shipping</span></button>
      <p class="co-trust">Every piece is one of one. They’re held for you once checkout opens, not while they sit in the cart.</p>
      ${more.length ? `<div class="cart-more"><span class="co-l">Also for sale</span>${more.map((x) => `<a href="specimen-${x.num}.html${PREVIEW ? '?preview' : ''}" class="cart-more-i">${x.images[0] ? `<img src="${x.images[0].src}" alt="">` : ''}<span><b>${esc(x.name)}</b>${money(x.price)}</span></a>`).join('')}</div>` : ''}`
      : `<div class="cart-empty"><span class="co-l">Nothing here yet</span><p class="mono-sm">Every piece in the shop is one of one. Add one and it waits here while you look around.</p><a class="btn" href="archive.html${PREVIEW ? '?preview' : ''}">Browse the shop</a></div>`;
    paintEta();
    $$('[data-rm]', $('#cart-body')).forEach((b) => b.addEventListener('click', () => { cartSet(cartGet().filter((n) => n !== b.dataset.rm)); track('cart-remove'); }));
    const go = $('#cart-go'); if (go) go.addEventListener('click', () => { const l = cartGet(); cartClose(); track('cart-checkout', { n: l.length }); coOpen(l, go); });
  }
  // header cart button (shows once something is in the cart)
  { const h = $('.site-head .menu-btn'); if (h && !$('#cart-btn')) { h.insertAdjacentHTML('beforebegin', `<button class="cart-btn" type="button" id="cart-btn" hidden aria-label="Open your cart" title="Your cart">${CART_ICON}</button>`); $('#cart-btn').addEventListener('click', cartOpen); } }
  $$('[data-cart]').forEach((b) => b.addEventListener('click', () => {
    const n = b.dataset.cart, list = cartGet();
    if (list.includes(n)) return cartOpen();
    cartSet([...list, n]); track('cart-add', { num: n });
    cartToast(`Added Nº ${n} to your cart. <button type="button" class="lab-link" id="toast-cart">View cart →</button>`);
    const tc = $('#toast-cart'); if (tc) tc.onclick = () => { $('#cart-toast').classList.remove('on'); cartOpen(); };
  }));
  cartPaint();

  /* delivery estimate: ships within 5 days, 2–6 days in transit (matches the shipping info Google reads) */
  function paintEta() {
    const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
    const isPre = (n) => !!((window.SPECIMENS || []).find((x) => x.num === n) || {}).preorder;
    $$('[data-eta]').forEach((el) => {
      const ns = el.closest('#co') ? ((co && co.nums) || []) : el.closest('#cart') ? cartGet() : [(el.closest('[data-num]') || {}).dataset?.num].filter(Boolean);
      const pre = ns.filter(isPre);
      el.innerHTML = !pre.length ? `<i></i>Order today, arrives about <b>${d(5)}–${d(11)}</b> · insured and tracked`
        : pre.length === ns.length ? '<i></i>Pre-order · <b>ships the day it’s finished</b> on the bench · insured and tracked'
        : `<i></i>Ships together once Nº ${pre.join(', ')} is finished on the bench · insured and tracked`;
    });
  }
  paintEta();

  /* share a piece */
  $$('[data-share]').forEach((b) => b.addEventListener('click', async () => {
    const url = location.origin + location.pathname, title = document.title;
    try { if (navigator.share) { await navigator.share({ title, url }); track('share', { how: 'native' }); return; } } catch (e) { return; }
    try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; track('share', { how: 'copy' }); setTimeout(() => { b.textContent = 'Share this piece'; }, 1800); } catch (e) { /* */ }
  }));

  /* the Components square opens every part with a line of intel; slides in from the right */
  const cp = $('#cp');
  if (cp) {
    const open = (on) => { cp.classList.toggle('on', on); cp.setAttribute('aria-hidden', String(!on)); $('#cp-scrim').classList.toggle('on', on); document.body.style.overflow = on ? 'hidden' : ''; $$('.parts-open').forEach((b) => b.setAttribute('aria-expanded', String(on))); if (on) { cp.scrollTop = 0; track('parts-open'); } };
    $$('.parts-open').forEach((b) => b.addEventListener('click', () => open(true)));
    $$('[data-cp-close]').forEach((b) => b.addEventListener('click', () => open(false)));
    $('#cp-scrim').addEventListener('click', () => open(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cp.classList.contains('on')) open(false); });
  }
  // back from Stripe's hosted page
  if (buyBox && new URLSearchParams(location.search).get('paid')) {
    const p = pieceOf(buyBox.dataset.num);
    if (p) { buyBox.classList.add('is-mine'); markBox('sold'); $('.pp-live', buyBox).textContent = 'It’s yours. Thank you. A receipt is on its way, and tracking arrives the day it ships.'; track('shop-paid', { num: p.num, via: 'hosted' }); }
  }

  const form = $('#intake');
  if (form) {
    const panes = $$('.panel-step', form);
    const rail = $$('.form-rail li');
    const back = $('#f-back'), next = $('#f-next'), err = $('#f-err');
    let at = 0;
    const go = (k) => {
      at = k;
      panes.forEach((p, j) => p.classList.toggle('on', j === k));
      rail.forEach((li, j) => { li.classList.toggle('on', j === k); li.classList.toggle('done', j < k); });
      back.disabled = k === 0;
      next.textContent = k === panes.length - 1 ? 'Continue to payment' : 'Continue';
      err.textContent = '';
      if (k === panes.length - 1) { buildPreview(); buildPrice(); loadStripe().catch(() => {}); }
      if (k > 0) track('intake-step', { step: k + 1 });
      if (k === 1 && !go.started) { go.started = true; track('intake-start'); }
      const top = form.getBoundingClientRect().top + scrollY - 100;
      if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
    };
    const valid = () => {
      const req = $$('[required]', panes[at]);
      for (const el of req) {
        if (el.type === 'radio') {
          if (!$(`[name="${el.name}"]:checked`, form)) { err.textContent = 'Select one option to continue.'; return false; }
        } else if (el.type === 'checkbox') {
          if (!el.checked) { err.textContent = 'Please confirm each protocol to continue.'; el.focus(); return false; }
        } else if (!el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value))) {
          err.textContent = `Please complete: ${el.closest('.field').querySelector('label').textContent.toLowerCase()}.`;
          el.focus(); return false;
        }
      }
      return true;
    };
    const v = (n) => { const el = form.elements[n]; if (!el) return ''; if (el instanceof RadioNodeList) return el.value; return el.value.trim(); };

    /* frame size: suggested from device type, customer can override */
    const C = window.COMMISSION || {}, TIERS = C.tiers || {}, TYPES = C.types || {};
    const ORDER = Object.keys(TIERS);
    const pick = $('#size-pick'), sug = $('#size-sug'), note = $('#size-note'), sugIn = $('#suggested_size');
    let touched = false;
    const sizeNote = () => {
      const s = sugIn.value, c = v('frame_size');
      $$('.choices--size label', form).forEach((l) => l.classList.toggle('sug', !!s && l.previousElementSibling.value === s));
      note.classList.remove('warn');
      if (!c) { note.textContent = ''; return; }
      if (!s || c === s) { note.textContent = 'Your pick. We lay the specimen out to suit this frame.'; return; }
      if (ORDER.indexOf(c) < ORDER.indexOf(s)) {
        note.textContent = 'A tighter composition: we choose the parts that read best at this size. Want to see the layout first? Request a plate proof in the next step.';
      } else {
        note.textContent = 'Going bigger gives the parts more room to breathe: a gallery-style float with open space around the specimen.';
      }
    };
    if (pick) {
      $$('[name="device_type"]', form).forEach((r) => r.addEventListener('change', () => {
        const t = TYPES[r.value] || { tier: null, hint: '' };
        pick.hidden = false;
        sugIn.value = t.tier || '';
        sug.innerHTML = t.tier
          ? `Suggested: <b>${t.tier} · ${TIERS[t.tier].frame}</b> ${t.hint ? `<br><span class="hint">${t.hint}</span>` : ''}`
          : t.hint;
        if (!touched) $$('[name="frame_size"]', form).forEach((z) => { z.checked = !!t.tier && z.value === t.tier; });
        sizeNote();
      }));
      $$('[name="frame_size"]', form).forEach((z) => z.addEventListener('change', () => { touched = true; sizeNote(); }));
    }
    const sizeLine = () => {
      const c = v('frame_size'); if (!c || !TIERS[c]) return '';
      const s = sugIn ? sugIn.value : '';
      return `${c} · ${TIERS[c].frame}`;
    };
    function buildPrice() {
      const box = $('#price-break'), t = TIERS[v('frame_size')];
      if (!box) return;
      if (!t) { box.innerHTML = '<p class="pb-note">Pick a frame size in step 1 to see your price.</p>'; return; }
      const ship = t.ship || 0;
      box.innerHTML = `
        <div class="pb-row"><span>Submission · size ${v('frame_size')} (${t.frame})</span><span>${money(t.price)}</span></div>
        <div class="pb-row"><span>Insured return shipping</span><span>Next step</span></div>
        <p class="pb-note">Your return address and the shipping to it come on the payment step, with the final total before you pay. One payment, secured by Stripe; nothing due later. If we can't take your device, you're refunded in full; if it truly needs a bigger frame, we ask before charging anything more.</p>`;
    }

    function buildPreview() {
      const rows = [
        ['Device', [v('device_type'), v('model')].filter(Boolean).join(' · ')],
        ['Frame', sizeLine()],
        ['Issued', v('year')],
        ['Condition', v('powers_on')],
        ['Origin', v('ship_from')],
        ['From', v('name')],
        ['Proof', form.elements.plate_proof && form.elements.plate_proof.checked ? 'Plate proof requested' : ''],
        ['Spare parts', form.elements.return_parts && form.elements.return_parts.checked ? 'Send back with the piece' : '']
      ].filter(([, x]) => x);
      $('#preview').innerHTML = `
        <header><span class="label">Intake record · draft</span><span class="label label--accent">Nº pending</span></header>
        <dl>${rows.map(([k, x]) => `<dt>${k}</dt><dd>${x.replace(/</g, '&lt;')}</dd>`).join('')}</dl>
        ${v('note') ? `<div class="pnote"><span class="label">Client note</span><p class="note mt-1">“${v('note').replace(/</g, '&lt;')}”</p></div>` : ''}`;
    }
    back.addEventListener('click', () => go(Math.max(0, at - 1)));
    /* ---------- submit → save → Stripe Checkout ---------- */
    const done = $('#done'), payStep = $('#pay-step');
    const showDone = (which) => {
      $('.form-nav', form).style.display = 'none';
      panes.forEach((p) => p.classList.remove('on'));
      rail.forEach((li) => { li.classList.remove('on'); li.classList.add('done'); });
      form.style.display = 'none';
      if (payStep) payStep.hidden = true;
      $$('[data-done]', done).forEach((el) => { el.hidden = el.dataset.done !== which; });
      $$('.done-name', done).forEach((el) => { el.textContent = v('name').split(' ')[0] || 'there'; });
      done.classList.add('on');
      const top = done.getBoundingClientRect().top + scrollY - 120;
      scrollTo({ top, behavior: 'smooth' });
    };
    const fields = () => {
      const o = {};
      new FormData(form).forEach((val, key) => { if (typeof val === 'string') o[key] = val; });
      return o;
    };
    const startCheckout = (body) => fetch('/.netlify/functions/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then((r) => r.json().then((j) => ({ ok: r.ok, ...j })));

    /* ---------- step 05: Stripe's secure fields, styled to match the site ----------
       Stripe.js is loaded only on the review step. If it can't load (blocked, offline,
       no publishable key) the client goes to Stripe's hosted page instead. */
    let mounted = [];

    function showPayStep() {
      form.style.display = 'none'; payStep.hidden = false;
      rail.forEach((li, j) => { li.classList.toggle('on', j === rail.length - 1); li.classList.toggle('done', j < rail.length - 1); });
      const top = payStep.getBoundingClientRect().top + scrollY - 120;
      if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
    }
    function backToReview() {
      mounted.forEach((el) => { try { el.destroy(); } catch (e) { /* already gone */ } }); mounted = [];
      payStep.hidden = true; form.style.display = 'flex';
      next.disabled = false; go(panes.length - 1);
    }
    $('#pay-back').addEventListener('click', backToReview);

    async function mountPayment(r) {
      const Stripe = await within(loadStripe(), 8000);
      const stripe = Stripe(r.publishableKey);
      const checkout = stripe.initCheckout({ clientSecret: r.clientSecret, elementsOptions: { appearance: APPEARANCE_SHOP, fonts: FONTS, loader: 'auto' } });
      const go2 = $('#pay-go'), perr = $('#pay-err');
      go2.disabled = true; go2.textContent = 'Loading…'; perr.textContent = '';
      $('#ship-el').innerHTML = ''; $('#pay-el').innerHTML = '';
      const ship = checkout.createShippingAddressElement();
      const card = checkout.createPaymentElement({ layout: 'tabs' });
      ship.mount('#ship-el'); card.mount('#pay-el'); mounted = [ship, card];
      const res = await within(checkout.loadActions(), 15000);
      if (!res || res.type !== 'success') throw new Error((res && res.error && res.error.message) || 'Checkout did not load');
      const actions = res.actions;
      const t = TIERS[v('frame_size')] || {};
      let total = '';
      const render = (sess) => {
        if (!sess) return;
        total = (sess.total && sess.total.total && sess.total.total.amount) || '';   // Stripe's own formatted total
        const discs = (sess.discountAmounts || []).filter((d) => d && d.amount);
        const discRows = discs.length ? discs.map((d) => `<div class="pb-row pb-disc"><span>Promo code${d.promotionCode ? ' · ' + esc(d.promotionCode) : d.displayName ? ' · ' + esc(d.displayName) : ''}</span><span>−${esc(String(d.amount).replace(/^-/, ''))}</span></div>`).join('')
          : (sess.total && sess.total.discount && Number(sess.total.discount.minorUnitsAmount) > 0 ? `<div class="pb-row pb-disc"><span>Promo code</span><span>−${esc(sess.total.discount.amount)}</span></div>` : '');
        $('#pay-summary').innerHTML = `
          <div class="pb-row"><span>${esc(v('model') || 'Your device')} · size ${v('frame_size')}${t.frame ? ` (${t.frame})` : ''}</span><span>${t.price != null ? money(t.price) : ''}</span></div>
          <div class="pb-row"><span>Insured return shipping · flat rate</span><span>${t.ship != null ? money(t.ship) : ''}</span></div>
          ${discRows}
          <div class="pb-row pb-total"><span>Total</span><span>${total || (t.price != null ? money(t.price + (t.ship || 0)) : '')}</span></div>`;
        if (!go2.dataset.busy) go2.textContent = `Pay ${total}`.trim();
        const pm = $('#promo-msg');
        if (discs.length || (sess.total && sess.total.discount && Number(sess.total.discount.minorUnitsAmount) > 0)) {
          pm.innerHTML = `Code applied.<button type="button" id="promo-remove">Remove</button>`;
          $('#promo-remove').onclick = async () => { await actions.removePromotionCode(); render(actions.getSession()); pm.textContent = ''; };
        }
      };
      render(actions.getSession());
      if (typeof checkout.on === 'function') checkout.on('change', render);
      /* promo codes are created in the Stripe dashboard; Stripe checks and applies them */
      const pOpen = $('#promo-open'), pRow = $('#promo-row'), pIn = $('#promo-in'), pMsg = $('#promo-msg');
      pOpen.onclick = () => { pRow.hidden = !pRow.hidden; pOpen.setAttribute('aria-expanded', String(!pRow.hidden)); if (!pRow.hidden) pIn.focus(); };
      const applyCode = async () => {
        const code = pIn.value.trim(); if (!code) { pIn.focus(); return; }
        const b = $('#promo-apply'); b.disabled = true; pMsg.textContent = 'Checking…';
        let r; try { r = await actions.applyPromotionCode(code); } catch (e) { r = { type: 'error', error: e }; }
        b.disabled = false;
        if (r && (r.type === 'error' || r.error)) { pMsg.textContent = (r.error && r.error.message) || 'That code isn’t valid.'; return; }
        pIn.value = ''; pRow.hidden = true; pOpen.setAttribute('aria-expanded', 'false'); track('promo-applied');
        render((r && r.session) || actions.getSession());
      };
      $('#promo-apply').onclick = applyCode;
      pIn.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); applyCode(); } };
      showPayStep();
      track('intake-step', { step: 5 }); track('intake-pay-view', { size: v('frame_size') });
      go2.disabled = false;
      go2.onclick = async () => {
        go2.disabled = true; go2.dataset.busy = '1'; go2.textContent = 'Processing…'; perr.textContent = '';
        let out;
        try { out = await actions.confirm({ redirect: 'if_required' }); } catch (e) { out = { type: 'error', error: e }; }
        if (out && (out.type === 'error' || out.error)) {
          perr.textContent = (out.error && out.error.message) || 'Payment didn’t go through. Check the details and try again.';
          delete go2.dataset.busy; go2.disabled = false; go2.textContent = `Pay ${total || ''}`.trim(); return;
        }
        try { sessionStorage.removeItem('tsd-intake'); } catch (e) { /* */ }
        const paidAmt = Number(String(total).replace(/[^0-9.]/g, '')) || undefined;
        track('intake-paid', { size: v('frame_size'), revenue: paidAmt, currency: 'USD' });
        showDone('paid');
      };
      return true;
    }

    next.addEventListener('click', async () => {
      if (!valid()) return;
      if (at < panes.length - 1) return go(at + 1);
      next.disabled = true; next.textContent = 'Saving…';
      const idIn = $('#intake_id');
      if (!idIn.value) idIn.value = (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
      try { sessionStorage.setItem('tsd-intake', idIn.value); } catch (e) { /* private mode */ }
      // Netlify Forms keeps a backup copy (with the photo); checkout saves the submission and opens payment.
      const [, co] = await Promise.allSettled([
        fetch('/', { method: 'POST', body: new FormData(form) }),
        startCheckout({ ...fields(), ui: 'custom' })
      ]);
      let r = co.status === 'fulfilled' ? co.value : null;
      if (r && r.clientSecret) {
        try { if (await mountPayment(r)) { next.disabled = false; next.textContent = 'Continue to payment'; return; } }
        catch (e) { console.warn('in-page payment unavailable, using hosted checkout', e); mounted.forEach((el) => { try { el.destroy(); } catch (x) { /* */ } }); mounted = []; payStep.hidden = true; form.style.display = 'flex'; }
        r = await startCheckout(fields()).catch(() => null);   // same intake id: updates the row, new hosted session
      }
      if (r && r.url) { track('intake-hosted'); next.textContent = 'Opening secure checkout…'; location.href = r.url; return; }
      if (r && (r.offline || r.paid)) return showDone(r.paid ? 'paid' : 'offline');
      next.disabled = false; next.textContent = 'Try again';
      err.textContent = (r && r.error === 'pick a frame size') ? 'Pick a frame size in step 1.' : 'Couldn’t reach checkout. Your answers are still here. Tap Try again.';
    });

    go(0);
    /* back from Stripe: ?paid=commission&id=… or ?unpaid=<id> */
    const qs = new URLSearchParams(location.search);
    const resumeId = qs.get('unpaid');
    if (qs.get('paid')) { showDone('paid'); track('intake-paid', { via: 'hosted' }); try { sessionStorage.removeItem('tsd-intake'); } catch (e) { /* */ } }
    else if (resumeId) {
      showDone('unpaid');
      $('#resume-pay').addEventListener('click', async (e) => {
        const b = e.currentTarget; b.disabled = true; b.textContent = 'Opening checkout…';
        const r = await startCheckout({ resume: resumeId }).catch(() => null);
        if (r && r.url) { location.href = r.url; return; }
        if (r && r.paid) return showDone('paid');
        b.disabled = false; b.textContent = 'Finish payment';
        $('#resume-err').textContent = r && r.offline ? 'Checkout is offline right now. We’ll email you a payment link.' : 'Couldn’t open checkout. Try again in a moment.';
      });
    }
  }
})();
