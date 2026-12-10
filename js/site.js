/* ==========================================================================
   TECHSIDERMY LAB: site behaviour
   ========================================================================== */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const page = document.body.dataset.page;

  /* ---------- analytics: Umami (cookieless; loads after the page, ~2 KB) ----------
     Events (Umami → Events / Funnels):
       intake-start       moved past step 1 (once per visit)    intake-step   a form step was reached (step: 2–5)
       intake-pay-view    the payment fields loaded            intake-paid   payment confirmed (revenue)
       intake-hosted      fell back to Stripe's hosted page    promo-applied a promo code worked
       cta-commission     clicked through to Submit            cta-shop      clicked through to the Shop (once per visit)
       buy-click          Buy / Reserve (once per visit)       outbound      Instagram / email link
     Shop funnel (once per visit each, so counts ≈ people):
       shop-view          reached the Shop: /archive, a specimen page, or a specimen opened anywhere
       piece-view         looked at a specimen (num)          → buy-click → a sale (recorded by the Stripe webhook / the lab) */
  const UMAMI_ID = (window.ANALYTICS || {}).umami;
  const queued = [];   // events fired before the script finishes loading
  const track = (name, data) => {
    try { if (window.umami) window.umami.track(name, data); else if (UMAMI_ID && queued.length < 30) queued.push([name, data]); } catch (e) { /* never break the page */ }
  };
  window.tsdTrack = track;
  // once per visit (tab session), so funnel steps count people rather than repeat clicks
  const once = (k) => { try { if (sessionStorage.getItem('tsd-once-' + k)) return false; sessionStorage.setItem('tsd-once-' + k, '1'); } catch (e) { /* private mode: count it */ } return true; };
  const shopSeen = (num) => { if (once('shop')) track('shop-view', { page: location.pathname }); if (num && once('piece')) track('piece-view', { num }); };
  window.tsdShopSeen = shopSeen;
  if (UMAMI_ID && location.hostname === 'techsidermy.store') {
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
  const NAV = [
    ['index.html', 'Index', 'home'],
    ['archive.html', 'Shop', 'archive'],
    ['last-seen.html', 'Blog', 'lastseen'],
    ['submit.html', 'Submit', 'submit'],
    ['practice.html', 'Practice', 'practice'],
    ['status.html', 'Status', 'status']
  ];
  const head = $('[data-site-head]');
  if (head) {
    head.className = 'site-head';
    head.innerHTML = `
      <div class="wrap">
        <a href="index.html" class="wordmark" aria-label="Techsidermy Lab, home"><b>TECHSIDERMY</b><i>LAB</i></a>
        <button class="menu-btn" aria-expanded="false" aria-controls="bus">Menu</button>
        <nav class="bus" id="bus" aria-label="Primary">
          ${NAV.filter(([, , key]) => key !== 'lastseen' || BLOG_LIVE || page === 'lastseen').map(([href, label, key]) => `<a class="pin" href="${href}" ${key === page ? 'aria-current="page"' : ''}>${label}</a>`).join('')}
        </nav>
      </div>
      <div class="head-rule"></div>`;
    const btn = $('.menu-btn', head), bus = $('.bus', head);
    btn.addEventListener('click', () => {
      const open = bus.classList.toggle('open');
      btn.setAttribute('aria-expanded', open);
    });
  }
  const foot = $('[data-site-foot]');
  if (foot) {
    foot.className = 'site-foot';
    foot.innerHTML = `
      <div class="wrap">
        <div class="foot-grid">
          <div>
            <a href="index.html" class="wordmark"><b>TECHSIDERMY</b><i>LAB</i></a>
            <p class="mt-2">Specimens of obsolete technology.<br>Dissected, catalogued and preserved by hand in Arizona.</p>
          </div>
          <div><h4>Collection</h4><a href="archive.html">Shop the Archive</a><a href="submit.html#intake-start">Submit a specimen</a><a href="practice.html#exhibition">Exhibition</a></div>
          <div><h4>Submissions</h4><a href="submit.html">Submit a specimen</a><a href="submit.html#process">The process</a><a href="status.html">Track your specimen</a><a href="submit.html#protocols">Protocols</a></div>
          <div><h4>Contact</h4><a href="https://instagram.com/techsidermy.lab" target="_blank" rel="noopener">@techsidermy.lab</a><a href="mailto:techsidermy@gmail.com">techsidermy@gmail.com</a><p>Arizona</p></div>
        </div>
        <div class="foot-base"><span class="label">© ${new Date().getFullYear()} Techsidermy Lab</span><span class="label">Specimens of obsolete technology</span></div>
      </div>`;
  }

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

  /* ---------- ARCHIVE ---------- */
  const money = (n) => '$' + n.toLocaleString('en-US');
  function cardHTML(s, i) {
    const img = s.images[0];
    const media = img
      ? `<img src="${img.src}" alt="${img.alt}" loading="lazy" class="${img.full ? 'full' : ''}">`
      : `<div class="schematic"><span class="label">Awaiting specimen</span></div>`;
    const price = s.price ? money(s.price) : (s.kind === 'commission' ? 'Private' : '');
    return `
      <button class="card rv" data-i="${i}" aria-haspopup="dialog">
        <div class="media">${media}<span class="num">Nº ${s.num}</span><span class="ghost-num" aria-hidden="true">${s.num}</span></div>
        <div class="body">
          <div class="row"><span class="status" data-s="${s.status}">${s.statusLabel}</span><span class="meta">${s.series}</span></div>
          <div class="row"><span class="name">${s.name}</span><span class="price">${price}</span></div>
          <div class="meta">${s.device}${s.issued ? ' · ' + s.issued : ''}</div>
        </div>
      </button>`;
  }

  const visible = () => (window.SPECIMENS || []).map((sp, i) => [sp, i]).filter(([sp]) => !sp.hidden);
  function slotsHTML(count) {
    const nums = visible().map(([sp]) => parseInt(sp.num, 10)).filter((n) => !isNaN(n));
    let n = (nums.length ? Math.max(...nums) : 0) + 1;
    let out = '';
    for (let k = 0; k < count; k++, n++) {
      const num = String(n).padStart(4, '0');
      const last = k === count - 1;
      out += `<a class="slot rv${last ? ' slot--cta' : ''}" href="submit.html#intake-start" aria-label="Submit a specimen for drawer ${num}">
          <div class="media"><span class="cta">Submit a specimen</span><span class="num">Nº ${num}</span><span class="ghost-num" aria-hidden="true">${num}</span></div>
          <div class="body"><span class="status">Unassigned</span><span class="name">${last ? 'Your device' : 'Awaiting specimen'}</span><span class="meta">Submit a specimen →</span></div></a>`;
    }
    return out;
  }

  const reservedHTML = (num) => `<div class="slot slot--reserved rv" aria-label="Drawer ${num}, reserved">
      <div class="media"><span class="num">Nº ${num}</span><span class="ghost-num" aria-hidden="true">${num}</span></div>
      <div class="body"><span class="status" data-s="transit">Reserved</span><span class="name">On the bench</span><span class="meta">Specimen assigned</span></div></div>`;

  const grid = $('#archive-grid');
  if (grid && window.SPECIMENS) {
    const forSale = (sp) => !!sp.price && (sp.status === 'available' || sp.status === 'reserve');
    const toggle = $('#avail-toggle');
    const note = $('#avail-note');
    const render = () => {
      const first = toggle && toggle.getAttribute('aria-pressed') === 'true';
      let list = visible().sort((a, b) => parseInt(a[0].num, 10) - parseInt(b[0].num, 10));
      if (first) list = list.filter(([sp]) => forSale(sp)).concat(list.filter(([sp]) => !forSale(sp)));
      const slots = window.ARCHIVE_SLOTS || 0;
      // numbers already assigned to specimens still in the queue show as reserved drawers
      const have = new Set(list.map(([sp]) => parseInt(sp.num, 10)));
      const maxN = Math.max(0, ...have);
      const cells = list.map(([sp, i]) => [parseInt(sp.num, 10), cardHTML(sp, i)]);
      for (let k = 1; k < maxN; k++) if (!have.has(k)) cells.push([k, reservedHTML(String(k).padStart(4, '0'))]);
      if (!first) cells.sort((a, b) => a[0] - b[0]);
      grid.innerHTML = cells.map((c) => c[1]).join('') + slotsHTML(slots);
      const n = list.filter(([sp]) => forSale(sp)).length;
      if (note) note.hidden = !(first && n === 0);
      const cnt = $('#archive-count');
      if (cnt) cnt.textContent = `${String(list.length).padStart(2, '0')} catalogued · ${String(n).padStart(2, '0')} for sale`;
      observeReveals();
    };
    if (toggle) toggle.addEventListener('click', () => {
      toggle.setAttribute('aria-pressed', toggle.getAttribute('aria-pressed') !== 'true');
      render();
    });
    if (toggle && location.hash === '#available') toggle.setAttribute('aria-pressed', 'true');
    render();
    grid.addEventListener('click', (e) => {
      const card = e.target.closest('.card');
      if (card) openSpecimen(+card.dataset.i, card);
    });
  }

  // home: pieces for sale (the section stays hidden until something is available)
  const feat = $('#featured-grid');
  if (feat && window.SPECIMENS) {
    const list = visible().filter(([sp]) => sp.status === 'available' && sp.images.length).slice(0, 3);
    if (list.length) {
      feat.innerHTML = list.map(([sp, i]) => cardHTML(sp, i)).join('');
      $('#home-shop').hidden = false;
      observeReveals();
      feat.addEventListener('click', (e) => { const card = e.target.closest('.card'); if (card) openSpecimen(+card.dataset.i, card); });
    }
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
    const [lead, ...rest] = window.POSTS;
    const next = Math.max(...window.POSTS.map((x) => x.file)) + 1;
    const side = rest.slice(0, 3).map((x) => `
        <li><a href="${x.url}"><span class="fs-no">${no(x.file)}</span><span class="fs-t">${x.title}</span><span class="fs-d">${fmt(x.date)}</span></a></li>`).join('');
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
      <aside class="files-side rv" aria-label="More Files">
        ${rest.length ? `<span class="label">Earlier Files</span><ul>${side}</ul>` : ''}
        ${comingUp()}
      </aside>`;
    $('#home-files').hidden = false;
    observeReveals();
  }

  // home: number the sections that are showing, in order
  if ($('#study')) $$('main .sec-num').filter((el) => !el.closest('[hidden]')).forEach((el, i) => { el.textContent = '§ ' + String(i + 1).padStart(2, '0'); });

  /* ---------- specimen dialog ---------- */
  let lastFocus = null;
  function ensureDialog() {
    if ($('#spec-dialog')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="scrim" id="scrim"></div>
      <aside class="dialog" id="spec-dialog" role="dialog" aria-modal="true" aria-labelledby="d-title">
        <div class="d-head"><span class="label label--accent" id="d-num"></span><button class="close" id="d-close">Close</button></div>
        <div class="d-body">
          <div class="d-media"><div class="stage" id="d-stage"></div><span class="label" id="d-groups"></span><div class="thumbs" id="d-thumbs"></div></div>
          <div class="d-info" id="d-info"></div>
        </div>
      </aside>`);
    $('#d-close').addEventListener('click', closeSpecimen);
    $('#scrim').addEventListener('click', closeSpecimen);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSpecimen(); });
  }
  function setStage(img, cap) {
    $('#d-stage').innerHTML = (img
      ? `<img src="${img.src}" alt="${img.alt || ''}" class="${img.full ? 'full' : ''}">`
      : `<div class="schematic"><span class="label">Awaiting specimen</span></div>`)
      + (cap ? `<div class="stage-cap"><span class="label label--accent">${cap.n} · ${cap.name}</span><span class="mono-sm">${cap.spec} · ${cap.note}</span></div>` : '');
  }
  function openSpecimen(i, fromEl) {
    ensureDialog();
    const s = window.SPECIMENS[i];
    lastFocus = fromEl;
    shopSeen(s.num);
    $('#d-num').textContent = `Specimen Nº ${s.num} · ${s.series}`;
    setStage(s.images[0]);
    $('#d-thumbs').innerHTML = s.images.length > 1 ? s.images.map((im, k) =>
      `<button aria-current="${k === 0}" data-k="${k}" title="${im.alt || ''}"><img src="${im.src}" alt=""></button>`).join('') : '';
    const groups = [...new Set(s.images.map((im) => im.group).filter(Boolean))];
    $('#d-groups').textContent = groups.length ? groups.join(' · ') : '';
    $$('#d-thumbs button').forEach((b) => b.addEventListener('click', () => {
      $$('#d-thumbs button, .comp').forEach((x) => x.setAttribute('aria-current', x === b));
      setStage(s.images[+b.dataset.k]);
    }));
    const rows = [['Device', s.device], ['Issued', s.issued], ['Origin', s.origin], ['Received', s.received], ['Format', s.size], ['Edition', s.edition]]
      .filter(([, v]) => v);
    let buy = '';
    if (s.price && (s.status === 'available' || s.status === 'reserve')) {
      const href = s.checkout || 'mailto:techsidermy@gmail.com?subject=' + encodeURIComponent('Specimen Nº ' + s.num);
      buy = `<div class="buy"><span class="label">${s.status === 'reserve' ? 'Reserve this specimen' : 'For sale · ships framed'}</span>
        <span class="price-lg">${money(s.price)}</span>
        <a class="btn" href="${href}" ${s.checkout ? 'target="_blank" rel="noopener"' : ''}>${s.status === 'reserve' ? 'Reserve' : 'Buy'} Nº ${s.num}</a>
        <span class="mono-sm">Ships framed and ready to hang. Insured, signature required.</span></div>`;
    } else if (s.kind === 'commission') {
      buy = `<div class="buy"><span class="label">Private commission · not for sale</span>
        <a class="btn btn--ghost" href="submit.html">Submit your own specimen</a></div>`;
    } else {
      buy = `<div class="buy"><span class="label">Forthcoming</span><span class="mono-sm">Follow <a href="https://instagram.com/techsidermy.lab" target="_blank" rel="noopener"><u>@techsidermy.lab</u></a> for the release.</span></div>`;
    }
    $('#d-info').innerHTML = `
      <div><span class="status" data-s="${s.status}">${s.statusLabel}</span>
        <h2 class="h2 mt-1" id="d-title">${s.name}</h2>
        <p class="mono-sm mt-1">${s.summary}</p></div>
      <div class="record"><header><span class="label">Specimen record</span><span class="label label--accent">Nº ${s.num}</span></header>
        <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>
      ${s.note ? `<div><span class="label">${s.kind === 'commission' ? 'Client note' : 'Lab note'}</span><p class="note mt-1">“${s.note}”</p></div>` : ''}
      ${s.components ? `<div><div class="row-between"><span class="label">Components · ${s.components.length}</span><span class="label">Tap to inspect</span></div>
        <div class="comp-grid mt-1">${s.components.map((c, k) => `<button class="comp" data-c="${k}" aria-current="false">
          <img src="${c.img}" alt="${c.name}" loading="lazy"><span class="cn">${c.n}</span><span class="ct">${c.name}</span><span class="cs">${c.spec}</span></button>`).join('')}</div></div>`
      : (s.parts.length ? `<div><span class="label">Components · ${s.parts.length}</span>
        <ul class="parts mt-1">${s.parts.map((p, k) => `<li><b>${String(k + 1).padStart(2, '0')}</b>${p}</li>`).join('')}</ul></div>` : '')}
      ${buy}
      ${/^\d+$/.test(s.num) ? `<a class="mono-sm permalink" href="specimen-${s.num}.html"><u>Open the full specimen page</u> →</a>` : ''}`;
    $$('.comp', $('#d-info')).forEach((b) => b.addEventListener('click', () => {
      const c = s.components[+b.dataset.c];
      $$('#d-thumbs button, .comp').forEach((x) => x.setAttribute('aria-current', x === b));
      setStage({ src: c.img, alt: c.name, full: true }, c);
      if (window.innerWidth <= 860) $('#d-stage').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
    $('#scrim').classList.add('on');
    const dlg = $('#spec-dialog');
    dlg.classList.add('on');
    document.body.style.overflow = 'hidden';
    dlg.scrollTop = 0;
    setTimeout(() => {
      const left = dlg.getBoundingClientRect().left;
      if (fromEl && window.innerWidth > 860) wire(fromEl, left, 34);
      $('#d-close').focus();
    }, 460);
  }
  function closeSpecimen() {
    const dlg = $('#spec-dialog');
    if (!dlg || !dlg.classList.contains('on')) return;
    dlg.classList.remove('on');
    $('#scrim').classList.remove('on');
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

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
      el.textContent = (k === 'price' || k === 'regular') ? money(v) : v;
    });
    const T = window.COMMISSION.tiers || {};
    const tiersEl = $('#tiers');
    if (tiersEl) tiersEl.innerHTML = Object.entries(T).map(([z, t]) => `
      <div class="tier"><span class="tz">${z}</span><span class="tf">${t.frame}</span>
        <span class="tp">${money(t.price)}<s>${money(t.regular)}</s></span></div>`).join('');
    $$('[data-z]').forEach((el) => { const t = T[el.dataset.z]; if (t) el.textContent = `${t.frame} · ${money(t.price)}${t.ship ? ` + ${money(t.ship)} ship` : ''}`; });
  }

  /* ---------- SUBMIT: multi-step intake form ---------- */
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
      if (!s || c === s) { note.textContent = 'Final size is confirmed at intake, once we see every part.'; return; }
      if (ORDER.indexOf(c) < ORDER.indexOf(s)) {
        note.classList.add('warn');
        note.textContent = 'Going smaller means curating. If not every part fits, we choose the ones that tell its story best. Want to sign off on the selection? Request a plate proof in the next step.';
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
      return `${c} · ${TIERS[c].frame}${s && s !== c ? ` (suggested ${s})` : ''}`;
    };
    function buildPrice() {
      const box = $('#price-break'), t = TIERS[v('frame_size')];
      if (!box) return;
      if (!t) { box.innerHTML = '<p class="pb-note">Pick a frame size in step 1 to see your price.</p>'; return; }
      const ship = t.ship || 0;
      box.innerHTML = `
        <div class="pb-row"><span>Commission · size ${v('frame_size')} (${t.frame})</span><span>${money(t.price)}</span></div>
        <div class="pb-row"><span>Insured return shipping · flat rate</span><span>${money(ship)}</span></div>
        <div class="pb-row pb-total"><span>Total, paid once today</span><span>${money(t.price + ship)}</span></div>
        <p class="pb-note">You'll pay on the next step, secured by Stripe. No deposit, nothing due later. If we can't take your device, you're refunded in full; if it needs a different frame size, we ask before charging the difference.</p>`;
    }

    function buildPreview() {
      const rows = [
        ['Device', [v('device_type'), v('model')].filter(Boolean).join(' · ')],
        ['Frame', sizeLine()],
        ['Issued', v('year')],
        ['Condition', [v('powers_on'), v('battery')].filter(Boolean).join(' · ')],
        ['Origin', v('ship_from')],
        ['From', v('name')],
        ['For', v('recipient')],
        ['Proof', form.elements.plate_proof && form.elements.plate_proof.checked ? 'Plate proof requested' : '']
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
    const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const STRIPE_JS = 'https://js.stripe.com/clover/stripe.js';   // pinned to match the server's API version
    let stripeLoad = null, mounted = [];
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
        colorBackground: '#FFFFFF', colorDanger: ACCENT, borderRadius: '0px', spacingUnit: '4px', gridRowSpacing: '20px', gridColumnSpacing: '22px'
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
        '.CheckboxInput': { borderRadius: '0px', border: `1.5px solid ${INK3}`, boxShadow: 'none' },
        '.CheckboxInput--checked': { backgroundColor: ACCENT, borderColor: INK },
        '.CheckboxLabel': { fontSize: '13px', color: INK2 }
      }
    };
    const FONTS = [{ cssSrc: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap' }];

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
      const checkout = stripe.initCheckout({ clientSecret: r.clientSecret, elementsOptions: { appearance: APPEARANCE, fonts: FONTS, loader: 'auto' } });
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
