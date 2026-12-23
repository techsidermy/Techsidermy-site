/* ==========================================================================
   TECHSIDERMY LAB: command center (/lab)
   Sections (sidebar): Today · Calendar (week/month) · Content (board/schedule) ·
   Pipeline (board/due) · Supplies (inventory/parts) · Money (books/archive).
   Old links (#bench, #blog, #week…) still land in the right section.
   Preview builds (not techsidermy.store) can open /lab?demo with sample data.
   Data lives in Supabase. Row level security only lets lab admins in,
   so this page holds no secrets of its own.
   ========================================================================== */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (v, cents = false) => (v < 0 ? '−' : '') + '$' + Math.abs(Number(v || 0)).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: 2 });
  const fmtDate = (d) => d ? new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  const today = () => new Date().toISOString().slice(0, 10);
  const daysFrom = (d) => Math.round((new Date(d.slice(0, 10) + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5);
  const ago = (d) => { const n = -daysFrom(d); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago'; };
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

  /* Pay at submission: submitted = saved but unpaid; paying moves it to awaiting_device.
     'accepted' and 'declined' only appear on older rows. */
  const STAGES = [
    ['requested', 'Commission · to quote'], ['quoted', 'Quoted · awaiting payment'],
    ['submitted', 'Unpaid'], ['accepted', 'Accepted'], ['awaiting_device', 'Paid · awaiting device'],
    ['received', 'Received'], ['dissection', 'Dissection'], ['plate_ordered', 'Plate ordered'],
    ['mounting', 'Mounting'], ['framed', 'Framed'], ['shipped', 'Shipped'], ['complete', 'Delivered'],
    ['cancelled', 'Cancelled'], ['declined', 'Declined']
  ];
  const LABEL = Object.fromEntries(STAGES);
  const BENCH = ['accepted', 'awaiting_device', 'received', 'dissection', 'plate_ordered', 'mounting', 'framed', 'shipped'];
  const NEXT = { accepted: 'awaiting_device', awaiting_device: 'received', received: 'dissection', dissection: 'plate_ordered',
                 plate_ordered: 'mounting', mounting: 'framed', framed: 'shipped', shipped: 'complete' };

  const cfg = window.LAB_CONFIG || {};
  const PROD = /techsidermy\.(store|shop)$/.test(location.hostname);
  const DEMO = !PROD && (new URLSearchParams(location.search).has('demo') || !cfg.supabaseUrl);
  const TV = new URLSearchParams(location.search).has('tv');   // Bench mode: the wall-TV view (js/lab-tv.js)
  if (!DEMO && (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase)) { $('#setup').hidden = false; return; }
  const db = DEMO ? demoDb() : window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);

  const state = { specimens: [], inventory: [], parts: [], notes: [], messages: [], posts: [], tasks: [], inbox: [], sales: [], listings: [], channelStats: [], channelsMissing: false, contentMissing: false, settings: { overhead_monthly: 0, pieces_per_month: 4, labor_rate: 0, fee_pct: 2.9, fee_fixed: 0.3 }, loaded: false };

  /* ---------- auth: username + password ---------- */
  if (DEMO) { document.body.classList.add('demo'); }
  $('#login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = $('#login-user').value.trim().toLowerCase();
    const password = $('#login-pass').value;
    const msg = $('#login-msg');
    if (!user || !password) { msg.textContent = 'Enter your username and password.'; return; }
    const email = (cfg.users || {})[user] || (user.includes('@') ? user : null);
    if (!email) { msg.textContent = 'Wrong username or password.'; return; }
    msg.textContent = 'Signing in…';
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) { msg.textContent = 'Wrong username or password.'; $('#login-pass').select(); return; }
    msg.textContent = '';
    show(data.session);
  });
  $('#signout').addEventListener('click', async () => { if (DEMO) { location.href = location.pathname; return; } await db.auth.signOut(); location.hash = ''; location.reload(); });
  if (DEMO) setTimeout(() => show({ demo: true }), 0);
  else {
    // Supabase holds its auth lock while this callback runs: calling the database from inside it
    // deadlocks (blank page when a saved login needs refreshing). Hand off to the next tick instead.
    db.auth.onAuthStateChange((_e, session) => { setTimeout(() => show(session), 0); });
    db.auth.getSession().then(({ data }) => show(data.session)).catch(() => show(null));
    // never leave the page empty: if nothing has answered in 8s, show the sign-in form
    setTimeout(() => { if (!state.session && $('#gate').hidden && $('#app').hidden) show(null); }, 8000);
  }

  let booted = false;
  async function show(session) {
    // The lab and /status share one sign-in per browser. If a client account
    // (e.g. after testing /status) is signed in here, sign it out and ask for the lab login.
    if (session && !DEMO && !booted) {
      const { data: ok, error } = await Promise.race([
        db.rpc('is_lab_admin'),
        new Promise((r) => setTimeout(() => r({ data: null, error: { message: 'timeout' } }), 6000))
      ]);
      if (!error && ok === false) {
        const who = session.user && session.user.email;
        await db.auth.signOut();
        $('#login-msg').textContent = `${who || 'That account'} isn’t a lab account. Sign in with your lab username.`;
        session = null;
      }
    }
    $('#gate').hidden = !!session; $('#app').hidden = !session; $('#signout').hidden = !session; $('#refresh').hidden = !session;
    document.body.classList.toggle('authed', !!session);
    if (!session) setTimeout(() => $('#login-user').focus(), 30);
    state.session = session;
    // a signed-in lab browser stops counting in Umami on the public site (same origin), so the funnels stay clean
    if (session && !DEMO) { try { localStorage.setItem('umami.disabled', '1'); } catch (e) { /* private mode */ } }
    if (session && !booted) {
      booted = true;
      $('#view').innerHTML = '<p class="empty lab-loading">Loading the lab…</p>';
      loadAll().catch((e) => { console.error(e); fail({ message: (e && e.message) || String(e) }); });
    }
  }
  function fail(error) {
    const el = $('#err');
    if (!error) { el.hidden = true; return false; }
    el.hidden = false;
    el.textContent = error.raw ? error.message : /row-level|permission|PGRST116|0 rows/i.test((error.code || '') + ' ' + error.message)
      ? 'This sign-in isn’t a lab account (often a client test login from /status). Tap Sign out, then sign in with your lab username.'
      : 'Couldn’t reach the database: ' + error.message;
    return true;
  }
  async function loadAll() {
    const [s, i, p, n, st, m, bp, lt] = await Promise.all([
      db.from('specimens').select('*').order('created_at', { ascending: false }),
      db.from('inventory').select('*').order('category').order('item'),
      db.from('parts').select('*').order('sort'),
      db.from('lab_notes').select('*').order('created_at', { ascending: false }),
      db.from('lab_settings').select('*').eq('id', 1).single(),
      db.from('specimen_messages').select('*').order('created_at'),
      db.from('blog_posts').select('*').order('publish_on'),
      db.from('lab_tasks').select('*').order('due_on')
    ]);
    // inbox (emails + form submissions) arrives with its own migration; the lab works without it
    const ib = await db.from('lab_inbox').select('*').eq('seen', false).order('created_at', { ascending: false }).limit(50);
    state.inbox = ib.error ? [] : (ib.data || []);
    // selling channels (migration 20261209): optional until it's run
    const [sl, ls, cs] = await Promise.all([
      db.from('sales').select('*').order('sold_on', { ascending: false }),
      db.from('listings').select('*'),
      db.from('channel_stats').select('*').order('period_end', { ascending: false })
    ]);
    state.channelsMissing = !!(sl.error || ls.error || cs.error);
    state.sales = sl.data || []; state.listings = ls.data || []; state.channelStats = cs.data || [];
    /* the content tables arrive with their own migration; until it's run, Week and Blog say so */
    const missing = (r) => r.error && /does not exist|schema cache|relation/i.test(r.error.message);
    state.contentMissing = missing(bp) || missing(lt);
    if (!state.contentMissing && fail(bp.error || lt.error)) return;
    state.posts = bp.data || []; state.tasks = lt.data || [];
    if (fail(s.error || i.error || p.error || n.error)) return;
    if (st.data) state.settings = st.data;
    if (m.data) state.messages = m.data;
    state.specimens = s.data; state.inventory = i.data; state.parts = p.data; state.notes = n.data; state.loaded = true;
    state.loadedAt = Date.now();
    // keep the scroll position when a refresh re-draws the page
    const y = window.scrollY; render(); if (y) window.scrollTo(0, y);
  }

  /* ---------- refresh: button in the header, plus automatic pulls so new orders show up
     without signing out: when the app comes back to the front, and every 2 minutes while open.
     Never while a details drawer is open, so nothing you're typing gets wiped. ---------- */
  let refreshing = false;
  async function refresh(manual) {
    if (refreshing || !state.session || DEMO && !manual) return;
    if (!manual && dr.classList.contains('open')) return;
    refreshing = true;
    const btn = $('#refresh'); btn.classList.add('spin'); btn.disabled = true; $$('[data-act="refresh"]').forEach((b) => b.classList.add('spin'));
    try {
      if (typeof AN !== 'undefined') { AN.data = {}; AN.error = ''; }
      await loadAll();
      const t = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      $$('.rf-label').forEach((el) => { el.textContent = `Updated ${t}`; });
      if (manual) toast('Up to date.');
    } finally { refreshing = false; btn.classList.remove('spin'); btn.disabled = false; $$('[data-act="refresh"]').forEach((b) => b.classList.remove('spin')); }
  }
  $('#refresh').addEventListener('click', () => refresh(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - (state.loadedAt || 0) > 30e3) refresh(false); });
  setInterval(() => { if (document.visibilityState === 'visible') refresh(false); }, 120e3);

  /* inbox: mark an email / form ping handled (it stays in Gmail / the pipeline) */
  async function markInbox(id) {
    state.inbox = state.inbox.filter((m) => m.id !== id); render();
    if (!DEMO) { const { error } = await db.from('lab_inbox').update({ seen: true }).eq('id', id); if (error) toast('Couldn’t save that. Try again.'); }
  }

  /* ---------- derived numbers (shared by nav and pages) ---------- */
  const byId = (id) => state.specimens.find((s) => s.id === id);
  const submissions = () => state.specimens.filter((x) => x.stage === 'submitted')
    .sort((a, b) => (a.submitted_on || a.created_at).localeCompare(b.submitted_on || b.created_at));
  const onBench = () => state.specimens.filter((x) => BENCH.includes(x.stage));
  const lowStock = () => state.inventory.filter((x) => x.reorder_at != null && Number(x.qty) <= Number(x.reorder_at));
  const dated = () => onBench().filter((x) => x.due_on).sort((a, b) => a.due_on.localeCompare(b.due_on));
  const dueWeek = () => dated().filter((x) => daysFrom(x.due_on) <= 7);
  const live = () => state.specimens.filter((x) => !['requested', 'quoted', 'submitted', 'declined', 'cancelled'].includes(x.stage));
  /* commissions (kind 'request'): the client named a device, the lab finds it. Quote within 2 business days.
     Submissions (kind 'commission') are the client's own device. */
  const isReq = (x) => x.kind === 'request';
  const openRequests = () => state.specimens.filter((x) => x.stage === 'requested');
  const quoteExpired = (x) => x.stage === 'quoted' && x.quote_expires && x.quote_expires < today();
  /* paid, but the device hasn't arrived: auto reminder after GRACE days, flagged a week after that */
  const GRACE = (window.COMMISSION && window.COMMISSION.deviceGraceDays) || 14;
  const waitingDevice = () => state.specimens.filter((x) => x.stage === 'awaiting_device' && !isReq(x) && x.accepted_on && daysFrom(x.accepted_on) <= -GRACE);
  const deviceMissing = (x) => -daysFrom(x.accepted_on) >= GRACE + 7;
  const deviceSub = (x) => `${esc(x.device)} · paid ${ago(x.accepted_on)} · ${x.reminder_sent_on ? 'reminder sent ' + fmtDate(x.reminder_sent_on) : 'auto reminder goes out today'}`;
  const deviceTitle = (x) => deviceMissing(x) ? `No device yet from ${esc(x.customer_name || 'client')}` : `Waiting on ${esc(x.customer_name || 'client')}’s device`;
  const unpaidLabel = (Q) => `${plural(Q.length, 'unpaid submission')}`;
  /* client messages from the status portal */
  const unreadFor = (id) => state.messages.filter((m) => m.specimen_id === id && m.author === 'client' && !m.seen);
  const unreadSpecimens = () => state.specimens.filter((x) => unreadFor(x.id).length);

  /* payment model: one payment, in full, when a submission is accepted */
  const owedOn = (x) => Math.max(0, Number(x.price || 0) - Number(x.paid || 0));
  const isPaid = (x) => x.price != null && Number(x.price) > 0 && owedOn(x) === 0;
  const unpaid = () => state.specimens.filter((x) => !isArchive(x) && BENCH.includes(x.stage) && owedOn(x) > 0);
  const isArchive = (x) => x.kind === 'archive' || x.kind === 'series';
  function books() {
    const L = live();
    const C = L.filter((x) => !isArchive(x)), A = state.specimens.filter(isArchive);
    const sales = A.filter((x) => x.sale_status === 'sold').reduce((a, x) => a + Number(x.sold_price || 0) + Number(x.ship_charged || 0), 0);
    const booked = C.reduce((a, x) => a + Number(x.price || 0), 0) + sales;
    // cancelled commissions count only for what was kept after refunds
    const kept = state.specimens.filter((x) => x.stage === 'cancelled' && !isArchive(x)).reduce((a, x) => a + Number(x.paid || 0), 0);
    const received = C.reduce((a, x) => a + Number(x.paid || 0), 0) + sales + kept;
    const pieceCosts = L.reduce((a, x) => a + Number(x.costs || 0), 0)
      + A.reduce((a, x) => a + Number(x.device_cost || 0) + Number(x.ship_cost || 0), 0);
    const supplies = state.parts.filter((x) => x.bought).reduce((a, x) => a + Number(x.price || 0), 0);
    const spent = supplies + pieceCosts;
    return { booked, received, outstanding: booked - received, pieceCosts, supplies, spent, net: received - spent };
  }
  /* per-item economics for archive pieces */
  const perPieceOverhead = () => { const st = state.settings; return Number(st.pieces_per_month) > 0 ? Number(st.overhead_monthly || 0) / Number(st.pieces_per_month) : 0; };
  function econ(x) {
    const st = state.settings;
    const price = x.sale_status === 'sold' && x.sold_price != null ? Number(x.sold_price) : Number(x.list_price || 0);
    const shipIn = Number(x.ship_charged || 0);
    const fees = price ? (price + shipIn) * Number(st.fee_pct || 0) / 100 + Number(st.fee_fixed || 0) : 0;
    const device = Number(x.device_cost || 0), materials = Number(x.costs || 0), shipOut = Number(x.ship_cost || 0);
    const labor = Number(x.labor_hours || 0) * Number(st.labor_rate || 0);
    const overhead = x.overhead_override != null && x.overhead_override !== '' ? Number(x.overhead_override) : perPieceOverhead();
    const cost = device + materials + labor + overhead + shipOut + fees;
    const revenue = price + shipIn;
    const profit = revenue - cost;
    return { price, revenue, fees, device, materials, labor, overhead, shipOut, cost, profit, pct: revenue ? profit / revenue * 100 : null,
             breakeven: (device + materials + labor + overhead + shipOut - shipIn + Number(st.fee_fixed || 0)) / (1 - Number(st.fee_pct || 0) / 100) };
  }
  const SALE = [['not_listed', 'Not listed'], ['available', 'Available'], ['reserved', 'Reserved'], ['sold', 'Sold'], ['not_for_sale', 'Not for sale']];
  const SALE_LABEL = Object.fromEntries(SALE);
  const archive = () => state.specimens.filter(isArchive);

  function nextNum() {
    const nums = state.specimens.map((x) => parseInt(x.num, 10)).filter((n) => !isNaN(n));
    return String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0');
  }

  /* ---------- sections + sidebar ---------- */
  const SECTIONS = [
    ['today',    'Today',    () => todayItems().length,  () => todayItems().some((x) => x.hot)],
    ['calendar', 'Calendar', () => weekOpen().length,    () => overdueSteps().length > 0],
    ['content',  'Content',  () => state.posts.filter((x) => x.status !== 'published' && x.status !== 'idea').length, () => false],
    ['pipeline', 'Pipeline', () => submissions().length + onBench().length, () => waitingDevice().some(deviceMissing) || dated().some((x) => daysFrom(x.due_on) < 0)],
    ['supplies', 'Supplies', () => lowStock().length || '', () => lowStock().length > 0],
    ['money',    'Money',    () => owedTotal() ? money(owedTotal()) : '', () => false],
    ['traffic',  'Analytics', () => '', () => false],
    ['email',    'Email',    () => (EM.data && EM.data.lists ? EM.data.lists.everyone : ''), () => false]
  ];
  const SUBS = {
    calendar: [['month', 'Month'], ['week', 'Week']],
    content:  [['board', 'Board'], ['schedule', '13 weeks']],
    pipeline: [['flow', 'Flow'], ['board', 'Board'], ['due', 'Due dates']],
    supplies: [['inventory', 'Inventory'], ['parts', 'Parts list']],
    money:    [['books', 'Books'], ['channels', 'Channels'], ['archive', 'Archive pricing']]
  };
  const ALIAS = { overview: 'today', week: 'calendar/week', blog: 'content/schedule', submissions: 'pipeline', bench: 'pipeline', due: 'pipeline/due',
                  inventory: 'supplies/inventory', parts: 'supplies/parts', books: 'money/books', archive: 'money/archive', channels: 'money/channels', sales: 'money/channels' };
  const owedTotal = () => unpaid().reduce((a, x) => a + owedOn(x), 0);
  const route = () => {
    let h = location.hash.replace('#', ''); h = ALIAS[h] || h;
    const [sec, sub] = h.split('/');
    if (!SECTIONS.some((x) => x[0] === sec)) return { sec: 'today', sub: '' };
    return { sec, sub: SUBS[sec] && SUBS[sec].some((x) => x[0] === sub) ? sub : (SUBS[sec] ? SUBS[sec][0][0] : '') };
  };
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

  /* ---------- left rail: full height, every section and its pages, with a sliding marker ---------- */
  const ICON = {   // 90° circuit glyphs, 16px
    today: '<path d="M2 3h12v10H2z M2 6h12 M5 1v3 M11 1v3"/>',
    calendar: '<path d="M2 3h12v10H2z M2 7h12 M6 7v6 M10 7v6"/>',
    content: '<path d="M3 2h7l3 3v9H3z M10 2v3h3 M5 8h6 M5 11h4"/>',
    pipeline: '<path d="M1 4h4v8H1z M6 4h4v8H6z M11 4h4v8h-4z"/>',
    traffic: '<path d="M2 14V9h3v5 M7 14V5h3v9 M12 14V2h3v12"/>',
    supplies: '<path d="M2 5h12v9H2z M2 5l2-3h8l2 3 M6 8h4"/>',
    money: '<path d="M1 4h14v8H1z M8 6v4 M4 8h0 M12 8h0"/>',
    email: '<path d="M1 3h14v10H1z M1 3l7 6 7-6"/>'
  };
  const icon = (k) => `<svg class="side-ico" viewBox="0 0 16 16" aria-hidden="true">${ICON[k] || ''}</svg>`;
  const openGroups = new Set();
  function nav() {
    const { sec, sub } = route();
    openGroups.add(sec);
    const order = ['today', 'pipeline', 'calendar', 'content', 'traffic', 'email', 'money', 'supplies'];
    const list = order.map((k) => SECTIONS.find((x) => x[0] === k)).filter(Boolean);
    $('#lab-nav').innerHTML = `
      <div class="rail-top"><a href="index.html" class="wordmark" aria-label="Techsidermy Lab, public site"><b>TECHSIDERMY</b><i>LAB</i></a><span class="rail-sub">Command center</span></div>
      <div class="side-list">
        <span class="side-ind" aria-hidden="true"></span>
        ${list.map(([key, label, num, hot]) => { const n = num(), subs = SUBS[key], open = subs && openGroups.has(key);
          return `<div class="side-group${open ? ' open' : ''}${key === sec ? ' cur' : ''}">
            <a href="#${key}" class="side-btn${hot() ? ' hot' : ''}" ${key === sec ? 'aria-current="page"' : ''}>${icon(key)}<span class="side-label">${label}</span>${n !== '' && n !== 0 ? `<span class="side-num">${n}</span>` : '<span></span>'}${subs ? `<button type="button" class="side-tog" data-tog="${key}" aria-label="Show ${label} pages" aria-expanded="${open}"><i></i></button>` : '<span></span>'}</a>
            ${subs ? `<div class="side-sub"><div>${subs.map(([sk, sl]) => `<a href="#${key}/${sk}" ${key === sec && sk === sub ? 'aria-current="true"' : ''}>${sl}</a>`).join('')}</div></div>` : ''}
          </div>`; }).join('')}
      </div>
      <div class="rail-foot">
        <div class="side-new"><button type="button" class="btn btn--sm side-new-btn" id="new-btn" aria-expanded="false">New</button>
          <div class="new-menu" id="new-menu" hidden>${NEW.map(([k, l]) => `<button type="button" data-new="${k}">${l}</button>`).join('')}</div></div>
        <div class="rail-actions">
          <button type="button" class="rail-act" data-act="refresh"><span class="rf-ico" aria-hidden="true"></span><span class="rf-label">${state.loadedAt ? 'Updated ' + new Date(state.loadedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : 'Refresh'}</span></button>
          <a class="rail-act" href="${DEMO ? '?demo&tv' : '?tv'}">Bench mode</a>
          <a class="rail-act" href="index.html" target="_blank" rel="noopener">View site ↗</a>
          <button type="button" class="rail-act" data-act="signout">Sign out</button>
        </div>
      </div>`;
    const btn = $('#new-btn'), menu = $('#new-menu');
    btn.addEventListener('click', (e) => { e.stopPropagation(); menu.hidden = !menu.hidden; btn.setAttribute('aria-expanded', String(!menu.hidden)); });
    $$('[data-new]', menu).forEach((b) => b.addEventListener('click', () => { menu.hidden = true; NEW.find((x) => x[0] === b.dataset.new)[2](); }));
    $$('[data-tog]').forEach((t) => t.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const g = t.closest('.side-group'), k = t.dataset.tog, on = !g.classList.contains('open');
      g.classList.toggle('open', on); t.setAttribute('aria-expanded', String(on));
      on ? openGroups.add(k) : openGroups.delete(k);
      setTimeout(placeInd, 320);
    }));
    $$('[data-act="refresh"]').forEach((b) => b.addEventListener('click', () => refresh(true)));
    $$('[data-act="signout"]').forEach((b) => b.addEventListener('click', () => $('#signout').click()));
    placeInd();
  }
  /* the marker glides to the current page (sub-page if its group is open) */
  function placeInd() {
    const ind = $('.side-ind'), list = $('.side-list'); if (!ind || !list) return;
    const cur = $('.side-sub a[aria-current]', list);
    const target = (cur && cur.closest('.side-group.open')) ? cur : $('.side-btn[aria-current]', list);
    if (!target) { ind.style.opacity = 0; return; }
    const a = target.getBoundingClientRect(), b = list.getBoundingClientRect();
    ind.style.opacity = 1; ind.style.transform = `translateY(${a.top - b.top}px)`; ind.style.height = `${a.height}px`;
  }
  window.addEventListener('resize', () => placeInd());
  document.addEventListener('click', () => { const m = $('#new-menu'); if (m && !m.hidden) { m.hidden = true; $('#new-btn').setAttribute('aria-expanded', 'false'); } });
  const NEW = [
    ['sale', 'Sale (any channel)', () => openSale()],
    ['task', 'Task', () => editTask(null)],
    ['file', 'Blog File', () => editPost(null, { publish_on: nextOpenWeek() })],
    ['sub', 'Commission (by hand)', () => edit(null, { stage: 'submitted', submitted_on: today() })],
    ['piece', 'Archive piece', () => edit(null, { kind: 'archive', stage: 'received', sale_status: 'not_listed', edition: '1 of 1', num: nextNum() })],
    ['supply', 'Supply item', () => editInv(null)],
    ['note', 'Note or to-buy', () => drawer('Add a note', NOTE_FIELDS, { kind: 'note' }, 'lab_notes', null)]
  ];
  const NOTE_FIELDS = [['kind', 'Type', 'select', { options: [['note', 'Note to self'], ['buy', 'To buy']] }], ['body', 'Note', 'textarea']];

  function subnav() {
    const { sec, sub } = route(), opts = SUBS[sec];
    $('#subnav').innerHTML = opts ? `<div class="seg" role="tablist">${opts.map(([k, l]) => `<a href="#${sec}/${k}" role="tab" ${k === sub ? 'aria-selected="true"' : 'aria-selected="false"'}>${l}</a>`).join('')}</div>` : '';
    $('#subnav').hidden = !opts;
  }

  function render() {
    if (!state.loaded) return;
    if (TV && window.LabTV) {
      try {
        window.LabTV.render({ state, DEMO, LABEL, FLOW, flowIdx, onBench, dated, daysFrom, isArchive, money, refresh, markInbox, unreadFor, unreadSpecimens, allSales, salesSince, isoDaysAgo, channelViews, CH_SHORT, VIEW_CH,
          exit: () => { const q = new URLSearchParams(location.search); q.delete('tv'); location.href = location.pathname + (q.toString() ? '?' + q.toString().replace(/=(&|$)/g, '$1') : '') + '#today'; } });
        return;
      } catch (e) { console.error(e); }
    }
    try {
    nav(); subnav();
    const { sec, sub } = route();
    document.body.dataset.sec = sec;
    ({
      today: () => { pageToday(); bindJot(); },
      calendar: () => sub === 'month' ? pageMonth() : pageWeek(),
      content: () => sub === 'schedule' ? pageBlog() : pageBoard(),
      pipeline: () => sub === 'due' ? pageDue() : sub === 'board' ? pagePipeline() : pageFlow(),
      supplies: () => sub === 'parts' ? pageParts() : pageInventory(),
      money: () => sub === 'archive' ? pageArchive() : sub === 'channels' ? pageChannels() : pageBooks(),
      traffic: () => pageAnalytics(),
      email: () => pageEmail()
    })[sec]();
    bindCommon();
    } catch (e) {
      // never leave a blank screen: say what broke so it can be fixed
      console.error(e);
      document.body.classList.remove('authed');
      fail({ raw: true, message: 'This page hit an error (' + ((e && e.message) || e) + '). Try Refresh, or another section.' });
    }
  }
  function toast(msg) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3800);
  }
  /* drag a card onto a column; phones use the buttons on each card instead */
  /* phones: open a board at its first column that has cards */
  function boardStart() {
    if (window.innerWidth > 620) return;
    const kb = $('#view .kb'), first = kb && [...kb.children].find((c) => c.querySelector('.kb-card'));
    if (first) kb.scrollLeft = first.offsetLeft - kb.offsetLeft;
  }
  function dnd(onDrop) {
    boardStart();
    $$('#view [draggable="true"]').forEach((c) => {
      c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', c.dataset.id); e.dataTransfer.effectAllowed = 'move'; c.classList.add('dragging'); });
      c.addEventListener('dragend', () => c.classList.remove('dragging'));
    });
    $$('#view [data-col]').forEach((col) => {
      col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
      col.addEventListener('drop', (e) => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'); if (id) onDrop(id, col.dataset.col); });
    });
  }
  const head = (eyebrow, title, right = '') => `<div class="block-head">
    <div><span class="label">${eyebrow}</span><h1 class="h2 mt-1">${title}<span class="dot">.</span></h1></div>${right}</div>`;

  /* ---------- PIPELINE snapshot for Today: every stage, and the pieces in motion ---------- */
  function pipePanel() {
    const stages = [
      ['Commissions', ['requested', 'quoted'], '#pipeline'],
      ['Unpaid', ['submitted'], '#pipeline'],
      ['Awaiting device', ['accepted', 'awaiting_device'], '#pipeline'],
      ['On the bench', ['received', 'dissection', 'plate_ordered', 'mounting'], '#pipeline'],
      ['Framed', ['framed'], '#pipeline'],
      ['Shipped', ['shipped'], '#pipeline']
    ].map(([l, st, h]) => [l, state.specimens.filter((x) => st.includes(x.stage) && !isArchive(x)), h]);
    const rank = { received: 1, dissection: 2, plate_ordered: 3, mounting: 4, framed: 5, shipped: 6, awaiting_device: 7, accepted: 7, submitted: 8, quoted: 9, requested: 9 };
    const moving = state.specimens.filter((x) => !isArchive(x) && rank[x.stage])
      .sort((a, c) => (a.due_on || '9999').localeCompare(c.due_on || '9999') || rank[a.stage] - rank[c.stage]).slice(0, 6);
    const when = (x) => x.due_on ? (daysFrom(x.due_on) < 0 ? `<span class="pp-late">${-daysFrom(x.due_on)}d late</span>` : `due ${fmtDate(x.due_on)}`)
      : x.stage === 'awaiting_device' && x.accepted_on ? `paid ${ago(x.accepted_on)}` : x.stage === 'submitted' ? `saved ${ago(x.submitted_on || x.created_at)}` : '';
    return `<section class="td-panel pp" aria-labelledby="pp-h">
      <div class="ov-panel-head"><h2 class="label" id="pp-h">Pipeline</h2><a class="lab-link" href="#pipeline">Board →</a></div>
      <ol class="pp-stages">${stages.map(([l, rows, h], i) => `<li><a href="${h}" data-focus="${['requested', 'submitted', 'awaiting_device', '', 'framed', 'shipped'][i]}"><span class="pp-n">${rows.length}</span><span class="pp-l">${l}</span>${i < stages.length - 1 ? '<i class="pp-trace" aria-hidden="true"></i>' : ''}</a></li>`).join('')}</ol>
      ${moving.length ? `<ul class="pp-list">${moving.map((x) => `<li><button type="button" data-edit="${x.id}">
          <span class="pp-main"><b>${x.num ? 'Nº ' + esc(x.num) + ' · ' : ''}${esc(x.device)}</b><span class="sub">${esc(x.customer_name || '')}</span></span>
          <span class="tag">${LABEL[x.stage]}</span><span class="pp-when">${when(x)}</span></button></li>`).join('')}</ul>`
        : '<p class="empty">No commissions in motion. New paid orders land in Awaiting device.</p>'}
    </section>`;
  }

  /* ---------- PULSE: the business at a glance, top of Today (last 7 days + money) ---------- */
  function pulseStrip(b) {
    const d = AN.data[7];
    if (!d && !AN.loading && !AN.error) setTimeout(() => loadAnalytics(7), 0);
    const since = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    const paid7 = state.specimens.filter((x) => !isArchive(x) && x.accepted_on && x.accepted_on >= since && Number(x.paid) > 0);
    const rev7 = paid7.reduce((a, x) => a + Number(x.paid || 0), 0);
    const s = (d && d.stats) || null, c = (s && s.comparison) || {};
    const chg = (a, z) => (!s ? '' : !z ? (a ? '<span class="pl-d up">new</span>' : '') : (() => { const p = Math.round(((a - z) / z) * 100); return `<span class="pl-d ${p > 0 ? 'up' : ''}">${p > 0 ? '+' : ''}${p}%</span>`; })());
    const ev = d ? Object.fromEntries((d.events || []).map((e) => [e.x, e.y])) : {};
    const conv = s && s.visitors ? `${Math.round((paid7.length / s.visitors) * 1000) / 10}%` : '—';
    const cv = channelViews(7), cvT = VIEW_CH.reduce((a, k) => a + (cv[k] || 0), 0);
    const S7 = salesSince(isoDaysAgo(7)), S7rev = S7.reduce((a, x) => a + x.gross, 0);
    const tiles = [
      ['#traffic', 'Reach · 7d', s ? (s.visitors + cvT).toLocaleString() : (AN.error ? '—' : '…'), s ? (cvT ? `<span class="pl-d">site ${s.visitors.toLocaleString()} · channels ${cvT.toLocaleString()}</span>` : chg(s.visitors, c.visitors)) : ''],
      ['#traffic', 'Shop visits · 7d', d ? String(shopFunnel(d).reached) : (AN.error ? '—' : '…'), d ? `<span class="pl-d">${ev['cta-shop'] || 0} clicked in · ${ev['buy-click'] || 0} tapped Buy</span>` : ''],
      ['#traffic', 'Visit → paid', s ? conv : (AN.error ? '—' : '…'), ''],
      ['#money/channels', 'Sales · 7d', String(S7.length), `<span class="pl-d">${money(S7rev)}${S7.some((x) => x.channel !== 'site') ? ' · ' + [...new Set(S7.map((x) => CH_SHORT[x.channel]))].join(', ') : ''}</span>`],
      ['#money', 'Awaiting payment', money(b.outstanding), ''],
      ['#money', 'Received · all time', money(b.received), `<span class="pl-d">net ${money(b.net)}</span>`]
    ];
    return `<nav class="pulse" aria-label="Business at a glance">${tiles.map(([h, l, v, x]) => `<a href="${h}" class="pl"><span class="label">${l}</span><b>${v}</b>${x}</a>`).join('')}</nav>`;
  }

  /* ---------- TODAY: one list of everything that needs you, the week at a glance ---------- */
  function todayItems() {
    const T = today(), out = [];
    overdueSteps().forEach((t) => out.push({ type: 'content', hot: true, title: t.label, sub: `File ${fileNo(t.post)} · ${esc(t.post.device || t.post.title)} · ${plural(-daysFrom(t.date), 'day')} behind`, step: t }));
    stepsOn(T).filter((t) => !t.done).forEach((t) => out.push({ type: t.step === 'publish' ? 'publish' : 'content', hot: t.step === 'publish', title: t.label, sub: `File ${fileNo(t.post)} · ${esc(t.post.device || t.post.title)}`, step: t }));
    state.tasks.filter((x) => !x.done && x.due_on <= T).forEach((x) => out.push({ type: 'task', hot: x.due_on < T, title: esc(x.title), sub: x.due_on < T ? `${plural(-daysFrom(x.due_on), 'day')} late` : TASK_KIND[x.kind] || 'Task', task: x }));
    state.inbox.forEach((m) => out.push({ type: 'intake', hot: true, inbox: m,
      title: m.kind === 'email' ? `Email from ${esc(m.sender_name || m.sender || 'someone')}` : `New submission · ${esc(m.subject || '')}`,
      sub: m.kind === 'email' ? `${esc(m.subject || '(no subject)')} · ${ago(m.created_at)}` : `${esc(m.sender_name || m.sender || '')} · ${ago(m.created_at)}` }));
    delistTodo().forEach(({ l, x }) => out.push({ type: 'task', hot: true, delist: l, title: `Take down the ${CH_SHORT[l.channel]} listing`, sub: `${esc(pieceName(x))} sold${x.sold_on ? ' ' + ago(x.sold_on) : ''}: so it can’t sell twice` }));
    unreadSpecimens().forEach((x) => out.push({ type: 'intake', hot: true, title: `Reply to ${esc(x.customer_name || 'client')}`, sub: `${esc(x.device)} · ${plural(unreadFor(x.id).length, 'new message')}`, edit: x.id }));
    const Q = submissions();
    if (Q.length) out.push({ type: 'intake', title: unpaidLabel(Q), sub: `checkout not finished · oldest ${ago(Q[0].submitted_on || Q[0].created_at)}`, href: '#pipeline' });
    dated().forEach((x) => { const d = daysFrom(x.due_on), name = (x.num ? 'Nº ' + esc(x.num) + ' ' : '') + esc(x.device);
      if (d < 0) out.push({ type: 'bench', hot: true, title: `${name} is late`, sub: `${plural(-d, 'day')} · ${LABEL[x.stage]}`, edit: x.id });
      else if (d <= 3) out.push({ type: 'bench', hot: d <= 1, title: `${name} due ${d === 0 ? 'today' : d === 1 ? 'tomorrow' : 'in ' + d + ' days'}`, sub: LABEL[x.stage], edit: x.id }); });
    openRequests().forEach((x) => { const age = -daysFrom(x.submitted_on || x.created_at); if (age >= 1) out.push({ type: 'intake', hot: age >= 2, title: `Quote the ${esc(x.device)} commission`, sub: `${esc(x.customer_name || '')} · asked ${ago(x.submitted_on || x.created_at)}${x.budget ? ' · ' + esc(x.budget) : ''}`, edit: x.id }); });
    state.specimens.filter(quoteExpired).forEach((x) => out.push({ type: 'intake', title: `Quote ran out: ${esc(x.device)}`, sub: `${esc(x.customer_name || '')} · re-quote or decline`, edit: x.id }));
    unpaid().forEach((x) => out.push({ type: 'intake', hot: true, title: 'Collect payment', sub: `${esc(x.device)} · ${money(owedOn(x))}`, edit: x.id }));
    state.specimens.filter((x) => isReq(x) && x.stage === 'awaiting_device').forEach((x) => out.push({ type: 'intake', hot: x.accepted_on && -daysFrom(x.accepted_on) >= 3 && !Number(x.device_cost), title: `Get the device: ${esc(x.device)}`, sub: `${esc(x.customer_name || '')} · paid ${x.accepted_on ? ago(x.accepted_on) : ''}${Number(x.device_cost) ? ' · bought for ' + money(x.device_cost) : ' · log its cost when bought'}`, edit: x.id }));
    waitingDevice().forEach((x) => out.push({ type: 'intake', hot: deviceMissing(x), title: deviceTitle(x), sub: deviceSub(x), edit: x.id }));
    lowStock().forEach((x) => out.push({ type: 'supply', title: `Reorder ${esc(x.item)}`, sub: `${Number(x.qty)} ${esc(x.unit)} left`, href: '#supplies' }));
    return out;
  }
  function itemRow(it) {
    const box = it.step ? `<input type="checkbox" ${it.done ? 'checked' : ''} data-step="${it.step.post.id}:${it.step.step}" aria-label="Mark ${esc(it.title)} done">`
      : it.task ? `<input type="checkbox" ${it.done ? 'checked' : ''} data-task="${it.task.id}" aria-label="Mark ${esc(it.title)} done">`
      : it.inbox ? `<input type="checkbox" data-inbox="${it.inbox.id}" aria-label="Mark ${esc(it.title)} handled">`
      : it.delist ? `<input type="checkbox" data-delist="${it.delist.id}" aria-label="Mark ${esc(it.title)} done">`
      : '<span class="wk-pad"></span>';
    const open = it.delist ? (it.delist.url ? `data-url="${esc(it.delist.url)}"` : `data-edit="${it.delist.specimen_id}"`) : it.inbox ? (it.inbox.kind === 'email' ? `data-mail="${esc(it.inbox.sender || '')}"` : it.inbox.specimen_id ? `data-edit="${it.inbox.specimen_id}"` : 'data-href="#pipeline"') : it.step ? `data-post="${it.step.post.id}"` : it.task ? `data-task-edit="${it.task.id}"` : it.edit ? `data-edit="${it.edit}"` : it.href ? `data-href="${it.href}"` : '';
    const pub = it.step && it.step.step === 'publish' && !it.done ? `<button type="button" class="pub-btn" data-publish="${it.step.post.id}">Publish</button>` : '';
    return `<li class="wk-item t-${it.type}${it.done ? ' done' : ''}${it.hot ? ' hot' : ''}${it.step && it.step.current ? ' now' : ''}">${box}
      <button type="button" class="wk-open" ${open}><span class="wk-t">${it.title}</span><span class="wk-s">${it.sub}</span></button>${pub}</li>`;
  }
  function bindItems() {
    bindContent();
    $$('#view [data-task-edit]').forEach((b) => b.addEventListener('click', () => editTask(b.dataset.taskEdit)));
    $$('#view [data-task]').forEach((c) => c.addEventListener('change', () => save('lab_tasks', c.dataset.task, { done: c.checked })));
    $$('#view [data-inbox]').forEach((c) => c.addEventListener('change', () => markInbox(c.dataset.inbox)));
    $$('#view [data-delist]').forEach((c) => c.addEventListener('change', () => { const l = state.listings.find((q) => q.id === c.dataset.delist); if (l) setListing(l, { status: 'removed' }); }));
    $$('#view [data-url]').forEach((b) => b.addEventListener('click', () => window.open(b.dataset.url, '_blank', 'noopener')));
    $$('#view [data-mail]').forEach((b) => b.addEventListener('click', () => window.open('https://mail.google.com/mail/u/?authuser=techsidermy@gmail.com#search/' + encodeURIComponent('from:' + b.dataset.mail), '_blank', 'noopener')));
    $$('#view [data-href]').forEach((b) => b.addEventListener('click', () => { location.hash = b.dataset.href; }));
    $$('#view [data-publish]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); publishPost(b.dataset.publish); }));
  }
  function pageToday() {
    const items = todayItems(), b = books();
    const sun = mondayOf(today()), days = Array.from({ length: 7 }, (_, i) => addDays(sun, i));
    const next = state.posts.filter((x) => x.publish_on && x.status !== 'published' && x.publish_on >= today()).sort((a, c) => a.publish_on.localeCompare(c.publish_on)).slice(0, 4);
    $('#view').innerHTML = `
      ${head(new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }), 'Today')}
      ${pulseStrip(b)}
      <ol class="wkstrip" aria-label="This week">${days.map((d) => { const its = state.contentMissing ? [] : dayItems(d), open = its.filter((x) => !x.done).length, pub = its.some((x) => x.type === 'publish');
        return `<li><a href="#calendar/week" class="wkstrip-day${d === today() ? ' today' : ''}${d < today() ? ' past' : ''}${pub ? ' pub' : ''}" data-day="${d}">
          <span class="wkstrip-dow">${dow(d)}</span><span class="wkstrip-date">${dow(d, { day: 'numeric' })}</span>
          <span class="wkstrip-n">${pub ? 'Goes live' : open ? plural(open, 'item') : 'Clear'}</span></a></li>`; }).join('')}</ol>
      <div class="td-grid">
        <section class="td-panel" aria-labelledby="td-h">
          <div class="ov-panel-head"><h2 class="label" id="td-h">Needs you</h2><span class="label">${items.length || ''}</span></div>
          ${items.length ? `<ul class="wk-list td-list">${items.map(itemRow).join('')}</ul>` : '<p class="empty">All clear. Nothing is due or waiting on you.</p>'}
          <button type="button" class="lab-link" id="td-add">+ Add a task for today</button>
        </section>
        <div class="td-side">
          <section class="td-panel" aria-labelledby="td-next-h">
            <div class="ov-panel-head"><h2 class="label" id="td-next-h">Next Files</h2><a class="lab-link" href="#content">Board →</a></div>
            ${next.length ? `<ul class="td-files">${next.map((x) => { const cur = ORDER.indexOf(x.status);
              return `<li><button type="button" data-post="${x.id}"><span class="td-file-date">${dow(x.publish_on, { month: 'short', day: 'numeric' })}</span>
                <span class="td-file-main"><b>${esc(x.title)}</b><span class="sub">File ${fileNo(x)} · ${STATUS_LABEL[x.status]}</span></span>
                <span class="bl-track">${STEPS.map((_, i) => `<i class="${cur > i + 1 ? 'past' : cur === i + 1 ? 'now' : ''}"></i>`).join('')}</span></button></li>`; }).join('')}</ul>`
              : '<p class="empty">No Files scheduled. Plan one from New.</p>'}
          </section>
        </div>
      </div>
      ${pipePanel()}
      <section class="ov-panel ov-jot" aria-labelledby="ov-buy-h">
        <div class="jot-cols">
          <div class="jot-col">
            <div class="ov-panel-head"><h2 class="label" id="ov-buy-h">Need to purchase</h2><span class="label">${buyList().length || ''}</span></div>
            ${buyList().length ? `<ul class="jot">${buyList().map((b) => `<li class="${b.hot ? 'hot' : ''}">
                <input type="checkbox" id="buy-${b.key}" data-buy="${b.key}" aria-label="Mark ${esc(b.text)} handled">
                <label for="buy-${b.key}"><span class="jot-t">${esc(b.text)}</span><span class="jot-s">${b.sub}</span></label>
                ${b.price != null ? `<span class="jot-p">${money(b.price, true)}</span>` : '<span class="jot-p"></span>'}
              </li>`).join('')}</ul>` : '<p class="empty">Nothing to buy. Stock is above every reorder point.</p>'}
            ${buyTotal() ? `<p class="sub">About ${money(buyTotal(), true)} for the priced items.</p>` : ''}
          </div>
          <div class="jot-col">
            <div class="ov-panel-head"><h2 class="label" id="ov-notes-h">Notes</h2><span class="label">${notes().length || ''}</span></div>
            ${notes().length ? `<ul class="jot notes">${notes().map((x) => `<li>
                <span class="jot-date">${fmtDate(x.created_at)}</span>
                <span class="jot-t note-body">${esc(x.body)}</span>
                <button type="button" class="lab-link" data-note-done="${x.id}" aria-label="Clear note">Clear</button>
              </li>`).join('')}</ul>` : '<p class="empty">No notes. Jot one below.</p>'}
          </div>
        </div>
        <form class="jot-add" id="jot-add" autocomplete="off">
          <div class="jot-kind" role="radiogroup" aria-label="Add as">
            <label><input type="radio" name="jot-kind" id="jot-kind-buy" value="buy" checked><span>To buy</span></label>
            <label><input type="radio" name="jot-kind" id="jot-kind-note" value="note"><span>Note</span></label>
          </div>
          <input id="jot-text" type="text" placeholder="Add something to buy or a note to self" aria-label="New item">
          <button class="btn btn--sm" type="submit">Add</button>
        </form>
      </section>`;
    $('#td-add').addEventListener('click', () => editTask(null));
    $$('.wkstrip-day').forEach((a) => a.addEventListener('click', () => { weekStart = mondayOf(a.dataset.day); }));
    bindItems();
  }

  /* need to purchase: low stock + unbought parts + anything added by hand */
  const notes = () => state.notes.filter((x) => x.kind === 'note' && !x.done);
  function buyList() {
    const out = [];
    lowStock().forEach((x) => out.push({ key: 'inv-' + x.id, text: x.item, sub: `${Number(x.qty)} ${esc(x.unit)} left · reorder at ${Number(x.reorder_at)}`, hot: true, price: null }));
    state.notes.filter((x) => x.kind === 'buy' && !x.done)
      .forEach((x) => out.push({ key: 'note-' + x.id, text: x.body, sub: 'added ' + ago(x.created_at), price: null }));
    state.parts.filter((x) => !x.bought)
      .forEach((x) => out.push({ key: 'part-' + x.id, text: x.item, sub: 'parts list' + (x.per_piece ? ' · per piece' : ''), price: x.price }));
    return out;
  }
  const buyTotal = () => state.parts.filter((x) => !x.bought).reduce((a, x) => a + Number(x.price || 0), 0);
  function bindJot() {
    const form = $('#jot-add');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const body = $('#jot-text').value.trim();
      if (!body) { $('#jot-text').focus(); return; }
      const kind = $('#jot-kind-note').checked ? 'note' : 'buy';
      if (await save('lab_notes', null, { kind, body })) {
        (kind === 'note' ? $('#jot-kind-note') : $('#jot-kind-buy')).checked = true;
        $('#jot-text').focus();
      }
    });
    $$('[data-buy]').forEach((c) => c.addEventListener('change', () => {
      const [type, ...rest] = c.dataset.buy.split('-'), id = rest.join('-');
      if (type === 'note') save('lab_notes', id, { done: true });
      else if (type === 'part') save('parts', id, { bought: true });
      else if (type === 'inv') { c.checked = false; editInv(id); }   // restocking means updating the count
    }));
    $$('[data-note-done]').forEach((b) => b.addEventListener('click', () => save('lab_notes', b.dataset.noteDone, { done: true })));
  }
  const ratio = (x) => x.reorder_at ? Number(x.qty) / Math.max(1, Number(x.reorder_at)) : 99;

  function todayList() {
    const out = [];
    unreadSpecimens().forEach((x) => { const n = unreadFor(x.id).length;
      out.push({ text: `Reply to ${esc(x.customer_name || 'client')} about ${esc(x.device)}`, sub: `${plural(n, 'new message')}`, href: '#bench', edit: x.id, hot: true }); });
    const Q = submissions();
    if (Q.length) out.push({ text: unpaidLabel(Q), sub: `checkout not finished · oldest ${ago(Q[0].submitted_on || Q[0].created_at)}`, href: '#pipeline' });
    dated().forEach((x) => {
      const d = daysFrom(x.due_on), name = (x.num ? 'Nº ' + x.num + ' ' : '') + esc(x.device);
      if (d < 0) out.push({ text: `${name} is ${plural(-d, 'day')} late`, sub: LABEL[x.stage], href: '#bench', edit: x.id, hot: true });
      else if (d <= 3) out.push({ text: `${name} due ${d === 0 ? 'today' : d === 1 ? 'tomorrow' : 'in ' + d + ' days'}`, sub: LABEL[x.stage], href: '#bench', edit: x.id, hot: d <= 1 });
    });
    unpaid().forEach((x) => out.push({ text: `Collect payment for ${esc(x.device)}`, sub: `${money(owedOn(x))} · paid in full`, href: '#bench', edit: x.id, hot: true }));
    waitingDevice().forEach((x) => out.push({ text: deviceTitle(x), sub: deviceSub(x), href: '#pipeline', edit: x.id, hot: deviceMissing(x) }));
    lowStock().forEach((x) => out.push({ text: `Reorder ${esc(x.item)}`, sub: `${Number(x.qty)} ${esc(x.unit)} left`, href: '#inventory' }));
    overdueSteps().forEach((t) => out.push({ text: `${t.label}: ${esc(t.post.title)}`, sub: `File ${fileNo(t.post)} · ${plural(-daysFrom(t.date), 'day')} behind`, href: '#week', hot: true }));
    stepsOn(today()).filter((t) => !t.done).forEach((t) => out.push({ text: `${t.label}: ${esc(t.post.title)}`, sub: `File ${fileNo(t.post)} · ${t.step === 'publish' ? 'goes live today' : 'due today'}`, href: '#week', hot: t.step === 'publish' }));
    state.tasks.filter((x) => !x.done && x.due_on <= today()).forEach((x) => out.push({ text: esc(x.title), sub: x.due_on < today() ? `${plural(-daysFrom(x.due_on), 'day')} late` : 'today', href: '#week' }));
    return out;
  }


  /* ==========================================================================
     CONTENT CALENDAR: Week + Blog
     Every File has one publish date. The workflow steps hang off it, so the
     calendar fills itself: research −14 · script −10 · record −7 · edit −5 ·
     build −3 · publish on the day. A post's status is the step it's on.
     ========================================================================== */
  const STEPS = [
    ['research', 'Research',            -14, 'Deep research: sources, facts, angle'],
    ['script',   'Write post + VO',     -10, 'Draft the article and the voiceover script'],
    ['record',   'Record voiceover',     -7, 'Record and clean the VO'],
    ['edit',     'Edit reel',            -5, 'Animate and cut the reel to the VO'],
    ['build',    'Build post page',      -3, 'Page, figures, SEO block, schedule'],
    ['publish',  'Publish post + reel',   0, 'Post goes live; reel to Instagram']
  ];
  const STATUS = [['idea', 'Idea'], ...STEPS.map(([k, l]) => [k, l]), ['published', 'Published']];
  STATUS[STATUS.findIndex((x) => x[0] === 'publish')] = ['publish', 'Scheduled'];
  STATUS[0] = ['idea', 'Ideas'];
  const STATUS_LABEL = Object.fromEntries(STATUS);
  const ORDER = STATUS.map(([k]) => k);
  const PUBLISH_DOW = 2;   /* Tuesday: the default day new Files are scheduled on */
  const addDays = (iso, n) => { const d = new Date(iso.slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const mondayOf = (iso) => { const d = new Date(iso.slice(0, 10) + 'T12:00:00'); return addDays(iso, -d.getDay()); };   /* weeks run Sunday to Saturday */
  const dow = (iso, o = { weekday: 'short' }) => new Date(iso + 'T12:00:00').toLocaleDateString('en-US', o);
  const fileNo = (x) => x.file_no != null ? String(x.file_no).padStart(2, '0') : '—';
  const stepDone = (x, key) => x.status !== 'idea' && ORDER.indexOf(x.status) > ORDER.indexOf(key);

  /* every workflow step of every scheduled File, with its date */
  function allSteps() {
    const out = [];
    state.posts.filter((x) => x.publish_on && x.status !== 'idea').forEach((post) => STEPS.forEach(([step, label, off, hint]) =>
      out.push({ post, step, label, hint, date: addDays(post.publish_on, off), done: stepDone(post, step), current: post.status === step })));
    return out;
  }
  const stepsOn = (iso) => allSteps().filter((t) => t.date === iso);
  const overdueSteps = () => allSteps().filter((t) => !t.done && t.date < today());

  /* everything that lands on one day: content steps, bench dates, intake, your own tasks */
  function dayItems(iso) {
    const items = [];
    stepsOn(iso).forEach((t) => items.push({ type: t.step === 'publish' ? 'publish' : 'content', done: t.done, title: t.label, sub: `File ${fileNo(t.post)} · ${esc(t.post.device || t.post.title)}`, step: t }));
    state.specimens.filter((x) => BENCH.includes(x.stage) && x.due_on === iso)
      .forEach((x) => items.push({ type: 'bench', title: `Due: ${x.num ? 'Nº ' + esc(x.num) + ' ' : ''}${esc(x.device)}`, sub: LABEL[x.stage], edit: x.id }));
    state.specimens.filter((x) => x.shipped_on === iso).forEach((x) => items.push({ type: 'bench', done: true, title: `Shipped ${esc(x.device)}`, sub: x.tracking ? esc(x.tracking) : 'shipped', edit: x.id }));
    if (iso === today()) {
      const Q = submissions();
      if (Q.length) items.push({ type: 'intake', title: unpaidLabel(Q), sub: `oldest ${ago(Q[0].submitted_on || Q[0].created_at)}`, href: '#pipeline' });
      waitingDevice().forEach((x) => items.push({ type: 'intake', title: deviceTitle(x), sub: esc(x.device), edit: x.id }));
      unpaid().forEach((x) => items.push({ type: 'intake', title: `Collect payment`, sub: `${esc(x.device)} · ${money(owedOn(x))}`, edit: x.id }));
    }
    state.tasks.filter((x) => x.due_on === iso).forEach((x) => items.push({ type: 'task', done: x.done, title: esc(x.title), sub: TASK_KIND[x.kind] || 'Task', task: x }));
    const rank = { publish: 0, content: 1, bench: 2, intake: 3, task: 4 };
    return items.sort((a, b) => (a.done - b.done) || rank[a.type] - rank[b.type]);
  }
  function weekOpen() {
    const mon = mondayOf(today());
    const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
    return days.flatMap(dayItems).filter((x) => !x.done && x.type !== 'bench' || x.type === 'bench' && !x.done && x.title.startsWith('Due'));
  }
  const TASK_KIND = { task: 'Task', content: 'Content', bench: 'Bench', admin: 'Admin', social: 'Social' };

  /* ---------- WEEK ---------- */
  let weekStart = null;
  function pageWeek() {
    if (state.contentMissing) return missingContent('Week');
    weekStart = weekStart || mondayOf(today());
    const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
    const late = overdueSteps();
    const lateTasks = state.tasks.filter((x) => !x.done && x.due_on < weekStart);
    const thisWeek = weekStart === mondayOf(today());
    const range = `${dow(days[0], { month: 'short', day: 'numeric' })} – ${dow(days[6], { month: 'short', day: 'numeric' })}`;
    const live = state.posts.filter((x) => x.publish_on && x.publish_on >= days[0] && x.publish_on <= days[6]);
    const item = itemRow;
    $('#view').innerHTML = `
      ${head(thisWeek ? 'This week' : 'Week of ' + dow(days[0], { month: 'long', day: 'numeric' }), 'Calendar', `<div class="wk-nav">
        <button class="lab-link" type="button" data-wk="-7">← Prev</button>
        ${thisWeek ? '' : '<button class="lab-link" type="button" data-wk="0">Today</button>'}
        <span class="label">${range}</span>
        <button class="lab-link" type="button" data-wk="7">Next →</button></div>`)}
      ${live.length ? `<div class="wk-live">${live.map((x) => `<button type="button" data-post="${x.id}"><span class="wk-live-pad"></span><span class="label">Goes live ${dow(x.publish_on, { weekday: 'long' })}</span><b>File ${fileNo(x)} · ${esc(x.title)}</b><span class="tag${x.status === 'published' ? ' ok' : ''}">${STATUS_LABEL[x.status]}</span></button>`).join('')}</div>` : ''}
      ${thisWeek && (late.length || lateTasks.length) ? `<section class="wk-late"><h2 class="label">Behind · ${late.length + lateTasks.length}</h2><ul class="wk-list">
        ${late.map((t) => item({ type: 'content', title: `${t.label}`, sub: `File ${fileNo(t.post)} · ${esc(t.post.device || t.post.title)} · was due ${fmtDate(t.date)}`, step: t })).join('')}
        ${lateTasks.map((x) => item({ type: 'task', title: esc(x.title), sub: `was due ${fmtDate(x.due_on)}`, task: x })).join('')}</ul></section>` : ''}
      <ol class="wk-grid">${days.map((d) => { const its = dayItems(d);
        return `<li class="wk-day${d === today() ? ' today' : ''}${d < today() ? ' past' : ''}">
          <div class="wk-head"><span class="wk-dow">${dow(d)}</span><span class="wk-date">${dow(d, { day: 'numeric' })}</span>${its.filter((x) => !x.done).length ? `<span class="wk-n">${its.filter((x) => !x.done).length}</span>` : ''}</div>
          ${its.length ? `<ul class="wk-list">${its.map(item).join('')}</ul>` : '<p class="wk-empty">Clear</p>'}
          <button type="button" class="wk-add" data-add="${d}" aria-label="Add a task on ${dow(d, { weekday: 'long' })}">+</button>
        </li>`; }).join('')}</ol>
      <div class="sub wk-key"><span><i class="k k-publish"></i>Publish</span><span><i class="k k-content"></i>Content step</span><span><i class="k k-bench"></i>Bench</span><span><i class="k k-intake"></i>Intake</span><span><i class="k k-task"></i>Your tasks</span><span class="wk-key-note">Steps come from each File's publish date. Tick one to move the File along.</span></div>`;
    $$('[data-wk]').forEach((b) => b.addEventListener('click', () => { const n = Number(b.dataset.wk); weekStart = n ? addDays(weekStart, n) : mondayOf(today()); render(); }));
    bindItems();
    $$('[data-add]').forEach((b) => b.addEventListener('click', () => editTask(null, { due_on: b.dataset.add })));
  }

  /* ticking a step moves the File to the step after it; unticking moves it back */
  function bindContent() {
    $$('[data-step]').forEach((c) => c.addEventListener('change', () => {
      const [id, step] = c.dataset.step.split(':');
      const i = ORDER.indexOf(step);
      if (c.checked && step === 'publish') return publishPost(id);
      save('blog_posts', id, { status: c.checked ? ORDER[i + 1] : step });
    }));
    $$('#view [data-post]').forEach((b) => b.addEventListener('click', () => editPost(b.dataset.post)));
  }

  /* ---------- BLOG: the next 3 months, one File a week ---------- */
  function pageBlog() {
    if (state.contentMissing) return missingContent('Blog');
    const start = mondayOf(today());
    const weeks = Array.from({ length: 13 }, (_, i) => addDays(start, i * 7));
    const end = addDays(start, 13 * 7 - 1);
    const inRange = state.posts.filter((x) => x.publish_on && x.publish_on >= start && x.publish_on <= end);
    const past = state.posts.filter((x) => x.publish_on && x.publish_on < start).sort((a, b) => b.publish_on.localeCompare(a.publish_on));
    const later = state.posts.filter((x) => x.publish_on && x.publish_on > end).sort((a, b) => a.publish_on.localeCompare(b.publish_on));
    const ideas = state.posts.filter((x) => !x.publish_on || x.status === 'idea' && !x.publish_on);
    const planned = weeks.filter((w) => inRange.some((x) => mondayOf(x.publish_on) === w)).length;
    const row = (x) => {
      const cur = ORDER.indexOf(x.status);
      return `<button type="button" class="bl-row${x.status === 'published' ? ' is-live' : ''}" data-post="${x.id}">
        <span class="bl-date">${x.publish_on ? dow(x.publish_on, { month: 'short', day: 'numeric' }) : '—'}</span>
        <span class="bl-file">File ${fileNo(x)}</span>
        <span class="bl-main"><b>${esc(x.title)}</b><span class="sub">${[x.device, x.keywords && 'targets: ' + x.keywords.split(',')[0]].filter(Boolean).map(esc).join(' · ')}</span></span>
        <span class="bl-track" aria-label="${STATUS_LABEL[x.status]}">${STEPS.map(([k, l], i) => `<i class="${x.status === 'published' || cur > i + 1 ? 'past' : cur === i + 1 ? 'now' : ''}" title="${l}"></i>`).join('')}</span>
        <span class="bl-status">${STATUS_LABEL[x.status]}</span>
        <span class="bl-arch">${x.archive_num ? 'Nº ' + esc(x.archive_num) : ''}</span>
      </button>`;
    };
    $('#view').innerHTML = `
      ${head('Last Seen · one File a week', 'Content', '<button class="lab-link" type="button" id="new-post">+ Plan a File</button>')}
      <section class="bl-sum"><div><span class="label">Next 13 weeks</span><b>${planned}<small>/13</small></b><span class="sub">weeks with a File</span></div>
        <div><span class="label">In production</span><b>${state.posts.filter((x) => x.publish_on && x.status !== 'published' && x.status !== 'idea' && addDays(x.publish_on, -14) <= today()).length}</b><span class="sub">research has started</span></div>
        <div><span class="label">Published</span><b>${state.posts.filter((x) => x.status === 'published').length}</b><span class="sub">Files live</span></div>
        <div><span class="label">Behind</span><b class="${overdueSteps().length ? 'hot' : ''}">${overdueSteps().length}</b><span class="sub">steps past due</span></div></section>
      <section><h2 class="label bl-h">The next 3 months</h2>
        <div class="bl-table">${weeks.map((w) => {
          const here = inRange.filter((x) => mondayOf(x.publish_on) === w);
          return here.length ? here.map(row).join('') : `<button type="button" class="bl-row bl-open" data-plan="${addDays(w, PUBLISH_DOW)}"><span class="bl-date">${dow(addDays(w, PUBLISH_DOW), { month: 'short', day: 'numeric' })}</span><span class="bl-file">Open</span><span class="bl-main"><b>No File this week</b><span class="sub">Tap to plan one</span></span></button>`;
        }).join('')}</div></section>
      ${later.length ? `<section><h2 class="label bl-h">Further out · ${later.length}</h2><div class="bl-table">${later.map(row).join('')}</div></section>` : ''}
      ${ideas.length ? `<section><h2 class="label bl-h">Ideas, not scheduled · ${ideas.length}</h2><div class="bl-table">${ideas.map(row).join('')}</div></section>` : ''}
      ${past.length ? `<details class="drawer-sec"><summary><span class="label">Earlier Files · ${past.length}</span></summary><div class="bl-table">${past.map(row).join('')}</div></details>` : ''}`;
    $('#new-post').addEventListener('click', () => editPost(null, { publish_on: nextOpenWeek() }));
    $$('[data-plan]').forEach((b) => b.addEventListener('click', () => editPost(null, { publish_on: b.dataset.plan, status: 'research' })));
    bindItems();
  }
  function nextOpenWeek() {
    let w = mondayOf(today());
    for (let i = 0; i < 52; i++, w = addDays(w, 7)) if (!state.posts.some((x) => x.publish_on && mondayOf(x.publish_on) === w)) return addDays(w, PUBLISH_DOW);
    return '';
  }
  function missingContent(name) {
    $('#view').innerHTML = `${head('Content calendar', name)}<p class="empty">The content tables aren't in the database yet. Run <code>supabase/migrations/20261129000000_content.sql</code> in the Supabase SQL editor, then reload.</p>`;
  }

  const POST_FIELDS = [
    ['title', 'Working headline', 'text', { required: true, ph: 'How the Sony Mavica saved photos to floppy disks' }],
    ['file_no', 'File Nº', 'number'], ['device', 'Device', 'text', { ph: 'Sony Mavica MVC-FD5' }],
    ['publish_on', 'Publish on', 'date'], ['status', 'Step', 'select', { options: STATUS }],
    ['keywords', 'Target searches', 'text', { ph: 'sony mavica floppy, how did the mavica work' }], ['slug', 'Page slug', 'text', { ph: 'last-seen-sony-mavica' }],
    ['archive_num', 'Archive tie-in Nº', 'text', { ph: 'Optional' }],
    ['angle', 'Angle / hook', 'textarea'], ['research', 'Research + sources', 'textarea'],
    ['reel_url', 'Reel link', 'url'], ['post_url', 'Post link', 'url'], ['internal', 'Notes (private)', 'textarea']
  ];
  function editPost(id, defaults = {}) {
    const x = state.posts.find((p) => p.id === id) || { status: 'research', file_no: Math.max(0, ...state.posts.map((p) => Number(p.file_no) || 0)) + 1, ...defaults };
    drawer(id ? `File ${fileNo(x)} · ${x.title}` : 'Plan a File', POST_FIELDS, x, 'blog_posts', id);
    if (x.publish_on) {
      const box = document.createElement('div'); box.className = 'breakdown full';
      box.innerHTML = `<span class="label">Workflow for ${fmtDate(x.publish_on)}</span>${STEPS.map(([k, l, off]) => `<div class="bd-row${stepDone(x, k) ? ' done' : ''}"><span>${stepDone(x, k) ? '✓ ' : ''}${l}</span><span>${dow(addDays(x.publish_on, off), { weekday: 'short', month: 'short', day: 'numeric' })}</span></div>`).join('')}<span class="sub">Dates follow the publish date. Change it and the whole plan moves.</span>`;
      $('#drawer-fields').prepend(box);
    }
  }
  const TASK_FIELDS = [
    ['title', 'Task', 'text', { required: true, ph: 'Order 11×14 frames' }], ['due_on', 'Day', 'date', { required: true }],
    ['kind', 'Kind', 'select', { options: Object.entries(TASK_KIND) }], ['done', 'Done', 'checkbox']
  ];
  function editTask(id, defaults = {}) {
    const x = state.tasks.find((t) => t.id === id) || { kind: 'task', due_on: today(), ...defaults };
    drawer(id ? x.title : 'Add to ' + dow(x.due_on, { weekday: 'long', month: 'short', day: 'numeric' }), TASK_FIELDS, x, 'lab_tasks', id);
  }


  /* ---------- CONTENT BOARD: every File as a card, dragged through the steps ---------- */
  function pageBoard() {
    if (state.contentMissing) return missingContent('Content');
    const live = state.posts.filter((x) => x.status === 'published').sort((a, c) => (c.publish_on || '').localeCompare(a.publish_on || ''));
    const cols = STATUS.map(([k, l]) => [k, l, k === 'published' ? live.slice(0, 4) : state.posts.filter((x) => x.status === k).sort((a, c) => (a.publish_on || '9').localeCompare(c.publish_on || '9'))]);
    const stepFor = (x) => STEPS.find(([k]) => k === x.status);
    const cardHtml = (x) => {
      const st = stepFor(x), due = st && x.publish_on ? addDays(x.publish_on, st[2]) : null, d = due ? daysFrom(due) : null;
      const chip = x.status === 'published' ? `<span class="tag ok">Live ${x.publish_on ? fmtDate(x.publish_on) : ''}</span>`
        : x.status === 'publish' ? `<span class="tag">Goes live ${fmtDate(x.publish_on)}</span>`
        : d == null ? '' : d < 0 ? `<span class="due soon">${plural(-d, 'day')} behind</span>` : `<span class="due${d <= 1 ? ' soon' : ''}">Due ${fmtDate(due)}</span>`;
      return `<article class="kb-card" draggable="true" data-id="${x.id}">
        <button type="button" class="kb-open" data-post="${x.id}"><span class="spec-top"><span class="label">File ${fileNo(x)}</span>${x.publish_on ? `<span class="label">${dow(x.publish_on, { month: 'short', day: 'numeric' })}</span>` : ''}</span>
          <span class="kb-title">${esc(x.title)}</span>${x.device ? `<span class="spec-meta">${esc(x.device)}</span>` : ''}</button>
        <div class="kb-foot">${chip}${x.status === 'publish' ? `<button type="button" class="pub-btn" data-publish="${x.id}">Publish</button>` : x.status !== 'published' ? `<button type="button" class="kb-next" data-adv="${x.id}" aria-label="Move to next step">→</button>` : ''}</div>
      </article>`;
    };
    $('#view').innerHTML = `
      ${head('Last Seen Files', 'Content', '<button class="lab-link" type="button" id="new-post">+ Plan a File</button>')}
      <div class="kb" style="--cols:${cols.length}">${cols.map(([k, l, list]) => `<section class="kb-col${k === 'publish' ? ' kb-sched' : ''}${k === 'published' ? ' kb-live' : ''}" data-col="${k}">
        <header class="kb-head"><span class="side-pad"></span><span class="label">${l}</span><span class="kb-n">${k === 'published' ? live.length : list.length}</span></header>
        <div class="kb-cards">${(k === 'research' && list.length > 4 ? list.slice(0, 4) : list).map(cardHtml).join('') || '<p class="kb-empty">Drop here</p>'}
          ${k === 'research' && list.length > 4 ? `<a class="kb-more" href="#content/schedule">+ ${list.length - 4} queued further out</a>` : ''}
          ${k === 'published' && live.length > 4 ? `<a class="kb-more" href="#content/schedule">+ ${live.length - 4} earlier</a>` : ''}</div>
      </section>`).join('')}</div>
      <p class="sub">Drag a card to move it, or tap → for the next step. Dates for each step come from the publish date.</p>`;
    $('#new-post').addEventListener('click', () => editPost(null, { publish_on: nextOpenWeek() }));
    $$('[data-adv]').forEach((b) => b.addEventListener('click', () => { const x = state.posts.find((p) => p.id === b.dataset.adv); const n = ORDER[ORDER.indexOf(x.status) + 1]; n === 'published' ? publishPost(x.id) : save('blog_posts', x.id, { status: n }); }));
    bindItems();
    dnd((id, col) => { const x = state.posts.find((p) => p.id === id); if (!x || x.status === col) return; col === 'published' ? publishPost(id) : save('blog_posts', id, { status: col }); });
  }

  /* Publish: marks the File live, then asks the site to rebuild (once publishing is connected) */
  async function publishPost(id) {
    const x = state.posts.find((p) => p.id === id); if (!x) return;
    const patch = { status: 'published' };
    if (!x.post_url && x.slug) patch.post_url = 'https://techsidermy.store/' + x.slug;
    if (!(await save('blog_posts', id, patch))) return;
    if (cfg.publishUrl && state.session && state.session.access_token) {
      try {
        const r = await fetch(cfg.publishUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + state.session.access_token }, body: JSON.stringify({ id }) });
        toast(r.ok ? `File ${fileNo(x)} published. The site is rebuilding and will be live in about a minute.` : 'Marked live, but the rebuild didn’t start. Try Publish again.');
      } catch (e) { toast('Marked live, but the site couldn’t be reached. Try again in a minute.'); }
    } else toast(DEMO ? `File ${fileNo(x)} published (demo). On the live lab this rebuilds the site.` : `File ${fileNo(x)} marked live. Connect publishing to rebuild the site automatically.`);
  }

  /* ---------- PIPELINE: commissions and Archive pieces, submission to shipped ---------- */
  const PIPE = [
    ['requests', 'Commissions', ['requested', 'quoted']],
    ['submitted', 'Unpaid', ['submitted']],
    ['accepted', 'Awaiting device', ['accepted', 'awaiting_device']],
    ['bench', 'On the bench', ['received', 'dissection', 'plate_ordered', 'mounting']],
    ['framed', 'Framed', ['framed']],
    ['shipped', 'Shipped', ['shipped']]
  ];
  let pipeFilter = 'all';
  function pagePipeline() {
    const pool = state.specimens.filter((x) => pipeFilter === 'all' || (pipeFilter === 'archive' ? isArchive(x) : !isArchive(x)));
    const done = pool.filter((x) => ['complete', 'declined', 'cancelled'].includes(x.stage));
    const subCard = (x) => `<article class="kb-card" draggable="true" data-id="${x.id}">
        <button type="button" class="kb-open" data-edit="${x.id}"><span class="spec-top"><span class="label">Unpaid · ${ago(x.submitted_on || x.created_at)}</span>${x.frame_size ? `<span class="tag">${esc(x.frame_size)}</span>` : ''}</span>
          <span class="kb-title">${esc(x.device)}</span><span class="spec-meta">${esc(x.customer_name || '')}${x.price ? ' · ' + money(x.price) : ''}</span>
          ${x.story ? `<span class="kb-note">“${esc(x.story)}”</span>` : ''}</button>
        <div class="kb-foot"><button type="button" class="pub-btn" data-paylink="${x.id}">Send payment link</button><button type="button" class="lab-link danger" data-cancel="${x.id}">Cancel</button></div>
      </article>`;
    const reqCard = (x) => `<article class="kb-card" data-id="${x.id}">
        <button type="button" class="kb-open" data-edit="${x.id}"><span class="spec-top"><span class="label">${x.stage === 'quoted' ? (quoteExpired(x) ? 'Quote expired' : 'Quoted · ' + money(x.price)) : 'To quote · ' + ago(x.submitted_on || x.created_at)}</span>${x.frame_size ? `<span class="tag">${esc(x.frame_size)}</span>` : ''}</span>
          <span class="kb-title">${esc(x.device)}</span><span class="spec-meta">${esc(x.customer_name || '')}${x.budget ? ' · ' + esc(x.budget) : ''}${x.stage === 'quoted' && x.quote_expires && !quoteExpired(x) ? ' · until ' + fmtDate(x.quote_expires) : ''}</span>
          ${x.story ? `<span class="kb-note">“${esc(x.story)}”</span>` : ''}</button>
        <div class="kb-foot"><button type="button" class="pub-btn" data-edit="${x.id}">${x.stage === 'quoted' ? 'Re-quote' : 'Send quote'}</button>${x.stage === 'quoted' ? `<button type="button" class="lab-link" data-paylink="${x.id}">Resend</button>` : ''}</div>
      </article>`;
    $('#view').innerHTML = `
      ${head('Submission to shipped', 'Pipeline', `<div class="chips-row">${[['all', 'All'], ['commission', 'Clients'], ['archive', 'Archive']].map(([k, l]) => `<button type="button" class="chip" data-pf="${k}" aria-pressed="${pipeFilter === k}">${l}</button>`).join('')}</div>`)}
      <div class="kb kb-pipe" style="--cols:${PIPE.length}">${PIPE.map(([k, l, stages]) => { const list = pool.filter((x) => stages.includes(x.stage)).sort((a, c) => (a.due_on || '9').localeCompare(c.due_on || '9'));
        return `<section class="kb-col" data-col="${k}"><header class="kb-head"><span class="side-pad"></span><span class="label">${l}</span><span class="kb-n">${list.length}</span></header>
          <div class="kb-cards">${list.map((x) => k === 'requests' ? reqCard(x) : k === 'submitted' ? subCard(x) : card(x).replace('<article class="spec-card">', `<article class="spec-card kb-card" draggable="true" data-id="${x.id}">`)).join('') || '<p class="kb-empty">Drop here</p>'}</div></section>`; }).join('')}</div>
      <p class="sub"><b>Commissions</b> are devices clients want us to find: open one, price the finished piece, and send the quote; paying moves it to <b>Awaiting device</b> (you buy it). <b>Submissions</b> (the client's own device) are paid up front, so they land in <b>Awaiting device</b> on their own. <b>Unpaid</b> means checkout wasn’t finished: send a payment link or cancel. Marking a piece Received gives it its Archive number. Refunds, size changes and reminders are in each piece’s details.</p>
      ${done.length ? `<details class="drawer-sec"><summary><span class="label">Delivered and cancelled · ${done.length}</span></summary>
        <ul class="mini">${done.map((x) => `<li><button type="button" data-edit="${x.id}"><span>${x.num ? 'Nº ' + esc(x.num) + ' · ' : ''}${esc(x.device)}</span><span class="tag${x.stage === 'complete' ? ' ok' : ''}">${LABEL[x.stage]}</span></button></li>`).join('')}</ul></details>` : ''}`;
    $$('[data-pf]').forEach((b) => b.addEventListener('click', () => { pipeFilter = b.dataset.pf; render(); }));
    payButtons();
    $$('[data-paid]').forEach((b) => b.addEventListener('click', () => { const x = byId(b.dataset.paid); save('specimens', x.id, { paid: Number(x.price) }); }));
    $$('[data-next]').forEach((b) => b.addEventListener('click', () => advance(byId(b.dataset.next), NEXT[byId(b.dataset.next).stage])));
    dnd((id, col) => {
      const x = byId(id), target = PIPE.find((p) => p[0] === col);
      if (!x || !target || target[2].includes(x.stage)) return;
      if (x.stage === 'submitted') { toast('Unpaid. Send a payment link, or open it and use Mark paid if they paid another way.'); return; }
      if (x.stage === 'requested' || x.stage === 'quoted') { toast('A commission moves on when the client pays the quote. Open it to send or change the quote.'); return; }
      if (target[0] === 'requests') return;
      advance(x, target[2].includes('awaiting_device') ? 'awaiting_device' : target[2][0]);
    });
  }
  /* ---------- PIPELINE · FLOW: one list, top to bottom in the order work happens ----------
     A stage rail up top (tap to focus a stage), a "needs a move" queue, then every piece in its
     stage group with a progress track and its one next action. The Board is still one tab over. */
  const FLOW = [
    ['requested', 'To quote'], ['quoted', 'Quoted'],
    ['submitted', 'Unpaid'], ['awaiting_device', 'Awaiting device'], ['received', 'Received'], ['dissection', 'Dissection'],
    ['plate_ordered', 'Plate ordered'], ['mounting', 'Mounting'], ['framed', 'Framed'], ['shipped', 'Shipped']
  ];
  const flowIdx = (st) => FLOW.findIndex((f) => f[0] === (st === 'accepted' ? 'awaiting_device' : st));
  let flowFocus = '';
  function pageFlow() {
    const pool = state.specimens.filter((x) => pipeFilter === 'all' || (pipeFilter === 'archive' ? isArchive(x) : !isArchive(x)));
    const active = pool.filter((x) => flowIdx(x.stage) >= 0);
    const done = pool.filter((x) => ['complete', 'declined', 'cancelled'].includes(x.stage));
    const inStage = (st) => active.filter((x) => FLOW[flowIdx(x.stage)][0] === st);
    // what needs a move, most urgent first
    const queue = [];
    active.forEach((x) => {
      if (x.due_on && daysFrom(x.due_on) < 0 && x.stage !== 'shipped') queue.push([0, x, `${-daysFrom(x.due_on)}d past due`]);
      else if (x.stage === 'awaiting_device' && x.accepted_on && deviceMissing(x)) queue.push([1, x, `no device after ${-daysFrom(x.accepted_on)} days`]);
      else if (x.stage === 'framed') queue.push([2, x, 'ready to ship']);
      else if (x.stage === 'submitted') queue.push([3, x, `checkout not finished · ${ago(x.submitted_on || x.created_at)}`]);
      else if (x.stage === 'requested') queue.push([-daysFrom(x.submitted_on || x.created_at) >= 2 ? 0 : 1, x, `commission to quote · ${ago(x.submitted_on || x.created_at)}`]);
      else if (quoteExpired(x)) queue.push([3, x, 'quote expired']);
      else if (x.due_on && daysFrom(x.due_on) <= 3 && x.stage !== 'shipped') queue.push([1, x, `due ${fmtDate(x.due_on)}`]);
    });
    queue.sort((a, c) => a[0] - c[0]);
    const track = (x) => { const i = flowIdx(x.stage); return `<span class="fl-track" aria-label="${LABEL[x.stage]}, step ${i + 1} of ${FLOW.length}">${FLOW.map((_, k) => `<i class="${k < i ? 'past' : k === i ? 'now' : ''}"></i>`).join('')}</span>`; };
    const action = (x) => x.stage === 'requested' || x.stage === 'quoted'
      ? `<button type="button" class="fl-act" data-edit="${x.id}">${x.stage === 'quoted' ? 'Re-quote' : 'Send quote'} →</button>`
      : x.stage === 'submitted'
      ? `<button type="button" class="fl-act" data-paylink="${x.id}">Send payment link</button>`
      : NEXT[x.stage] ? `<button type="button" class="fl-act" data-next="${x.id}">${x.stage === 'framed' ? 'Mark shipped' : x.stage === 'shipped' ? 'Mark delivered' : 'Move to ' + LABEL[NEXT[x.stage]]} →</button>` : '';
    const when = (x) => x.due_on ? `<span class="${daysFrom(x.due_on) < 0 ? 'fl-late' : ''}">due ${fmtDate(x.due_on)}</span>`
      : x.stage === 'awaiting_device' && x.accepted_on ? `paid ${ago(x.accepted_on)}` : x.stage === 'submitted' ? ago(x.submitted_on || x.created_at)
      : x.stage === 'shipped' && x.shipped_on ? `shipped ${fmtDate(x.shipped_on)}` : '';
    const row = (x, note) => `<li class="fl-row">
        <button type="button" class="fl-open" data-edit="${x.id}">
          <span class="fl-main"><b>${x.num ? 'Nº ' + esc(x.num) + ' · ' : ''}${esc(x.device)}</b><span class="sub">${esc(x.customer_name || (isArchive(x) ? 'Archive piece' : ''))}${owedOn(x) > 0 && !['submitted', 'quoted'].includes(x.stage) ? ` · <span class="fl-late">${money(owedOn(x))} owed</span>` : ''}${note ? ' · ' + note : ''}</span></span>
          ${track(x)}<span class="fl-when">${when(x)}</span></button>
        ${action(x)}</li>`;
    const groups = FLOW.filter(([st]) => !flowFocus || st === flowFocus).map(([st, label]) => { const list = inStage(st).sort((a, c) => (a.due_on || '9').localeCompare(c.due_on || '9'));
      return list.length || flowFocus ? `<section class="fl-group" id="fl-${st}"><h2 class="fl-h">${label}<span class="fl-n">${list.length}</span></h2>
        ${list.length ? `<ul class="fl-list">${list.map((x) => row(x)).join('')}</ul>` : '<p class="empty">Nothing in this stage.</p>'}</section>` : ''; }).join('');
    $('#view').innerHTML = `
      ${head('Submission to shipped', 'Pipeline', `<div class="chips-row">${[['all', 'All'], ['commission', 'Commissions'], ['archive', 'Archive']].map(([k, l]) => `<button type="button" class="chip" data-pf="${k}" aria-pressed="${pipeFilter === k}">${l}</button>`).join('')}</div>`)}
      <ol class="fl-rail">${FLOW.map(([st, label], i) => { const n = inStage(st).length;
        return `<li><button type="button" data-ff="${st}" class="${flowFocus === st ? 'on' : ''}${n ? ' has' : ''}"><span class="fl-rn">${n}</span><span class="fl-rl">${label}</span></button>${i < FLOW.length - 1 ? '<i aria-hidden="true"></i>' : ''}</li>`; }).join('')}</ol>
      ${flowFocus ? `<p class="sub">Showing ${LABEL[flowFocus]} only. <button type="button" class="lab-link" data-ff="">Show every stage</button></p>` : ''}
      ${!flowFocus && queue.length ? `<section class="fl-group fl-queue"><h2 class="fl-h">Needs a move<span class="fl-n">${queue.length}</span></h2>
        <ul class="fl-list">${queue.slice(0, 6).map(([, x, note]) => row(x, `<b class="fl-why">${note}</b>`)).join('')}</ul></section>` : ''}
      ${groups || '<p class="empty">Nothing in the pipeline yet. Paid commissions land in Awaiting device on their own.</p>'}
      ${done.length ? `<details class="drawer-sec"><summary><span class="label">Delivered and cancelled · ${done.length}</span></summary>
        <ul class="mini">${done.map((x) => `<li><button type="button" data-edit="${x.id}"><span>${x.num ? 'Nº ' + esc(x.num) + ' · ' : ''}${esc(x.device)}</span><span class="tag${x.stage === 'complete' ? ' ok' : ''}">${LABEL[x.stage]}</span></button></li>`).join('')}</ul></details>` : ''}`;
    $$('[data-pf]').forEach((b) => b.addEventListener('click', () => { pipeFilter = b.dataset.pf; render(); }));
    $$('[data-ff]').forEach((b) => b.addEventListener('click', () => { flowFocus = flowFocus === b.dataset.ff ? '' : b.dataset.ff; render(); }));
    payButtons();
    $$('[data-next]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const x = byId(b.dataset.next); advance(x, NEXT[x.stage]); }));
  }
  function advance(x, stage) {
    const patch = { stage };
    if (stage === 'received' && !x.received_on) patch.received_on = today();
    if (stage === 'received' && !x.num && !isArchive(x)) patch.num = nextNum();
    if (stage === 'shipped' && !x.shipped_on) patch.shipped_on = today();
    save('specimens', x.id, patch);
  }

  /* ---------- CALENDAR: month ---------- */
  let monthStart = null;
  function pageMonth() {
    if (state.contentMissing) return missingContent('Calendar');
    monthStart = monthStart || today().slice(0, 8) + '01';
    const first = mondayOf(monthStart), m = monthStart.slice(0, 7);
    const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i));
    const label = new Date(monthStart + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const shift = (n) => { const d = new Date(monthStart + 'T12:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 8) + '01'; };
    $('#view').innerHTML = `
      ${head('Month', 'Calendar', `<div class="wk-nav"><button class="lab-link" type="button" data-mo="-1">← Prev</button>
        ${m === today().slice(0, 7) ? '' : '<button class="lab-link" type="button" data-mo="0">Today</button>'}<span class="label">${label}</span>
        <button class="lab-link" type="button" data-mo="1">Next →</button></div>`)}
      <div class="mo"><div class="mo-dows">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<span>${d}</span>`).join('')}</div>
        <ol class="mo-grid">${cells.map((d) => { const its = dayItems(d).filter((x) => x.type !== 'intake'), pub = its.filter((x) => x.type === 'publish');
          return `<li class="mo-day${d.slice(0, 7) !== m ? ' out' : ''}${d === today() ? ' today' : ''}"><button type="button" data-goweek="${d}">
            <span class="mo-date">${Number(d.slice(8))}</span>
            ${pub.map((x) => `<span class="mo-ev pub">${x.sub.replace(/^File (\d+) · (.*)$/, 'File $1 live · $2')}</span>`).join('')}
            ${its.filter((x) => x.type !== 'publish').slice(0, 3).map((x) => `<span class="mo-ev${x.done ? ' done' : ''} t-${x.type}">${x.title}</span>`).join('')}
            ${its.filter((x) => x.type !== 'publish').length > 3 ? `<span class="mo-more">+${its.filter((x) => x.type !== 'publish').length - 3}</span>` : ''}
          </button></li>`; }).join('')}</ol></div>
      <p class="sub">Tap a day to open its week.</p>`;
    $$('[data-mo]').forEach((b) => b.addEventListener('click', () => { const n = Number(b.dataset.mo); monthStart = n ? shift(n) : today().slice(0, 8) + '01'; render(); }));
    $$('[data-goweek]').forEach((b) => b.addEventListener('click', () => { weekStart = mondayOf(b.dataset.goweek); location.hash = '#calendar/week'; }));
  }

  /* ---------- UNPAID (old link #submissions lands on the pipeline) ---------- */
  function pageSubmissions() {
    const Q = submissions();
    $('#view').innerHTML = `
      ${head('Checkout not finished', 'Unpaid', '<button class="lab-link" type="button" id="new-sub">+ Log a commission by hand</button>')}
      <p class="sub mode-note">Clients pay when they submit. These saved a submission but didn’t finish paying. Send a payment link, mark it paid if they paid another way, or cancel it.</p>
      ${Q.length ? `<div class="subs">${Q.map((x) => `
        <article class="sub-card">
          <header><span class="label">Saved ${ago(x.submitted_on || x.created_at)}</span><span class="tags">${x.frame_size ? `<span class="tag">${esc(x.frame_size)}</span>` : ''}</span></header>
          <h3 class="h3">${esc(x.device)}</h3>
          <p class="sub-meta">${[x.device_type, x.device_year].filter(Boolean).map(esc).join(' · ')}${x.customer_name ? `<br>${esc(x.customer_name)}${x.customer_email ? ' · ' + esc(x.customer_email) : ''}` : ''}</p>
          ${x.story ? `<p class="client-note">“${esc(x.story)}”</p>` : ''}
          <p class="sub-meta pay-line">${x.price ? `${money(x.price)} due` : 'No size or price yet'}</p>
          <footer>
            <button class="btn btn--sm" type="button" data-paylink="${x.id}">Send payment link</button>
            <button class="lab-link" type="button" data-edit="${x.id}">Details</button>
            <button class="lab-link danger" type="button" data-cancel="${x.id}">Cancel</button>
          </footer>
        </article>`).join('')}</div>`
      : '<p class="empty">Nothing unpaid. Every submission has gone through checkout.</p>'}`;
    $('#new-sub').addEventListener('click', () => edit(null, { stage: 'submitted', submitted_on: today() }));
    payButtons();
  }

  /* ---------- PAYMENTS: Stripe fail-safes (netlify/functions/lab-payments.js) ---------- */
  async function labPay(body) {
    if (DEMO) { toast('Demo: on the live lab this talks to Stripe.'); return null; }
    const { data } = await db.auth.getSession();
    try {
      const r = await fetch('/.netlify/functions/lab-payments', { method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session && data.session.access_token}` }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok || j.error) { toast(j.error || 'That didn’t go through. Try again.'); return null; }
      if (j.row) { const i = state.specimens.findIndex((x) => x.id === j.row.id); if (i >= 0) state.specimens[i] = j.row; render(); }
      return j;
    } catch (e) { toast('Couldn’t reach the payment service. Try again in a minute.'); return null; }
  }
  const mailed = (j) => (j && j.sent && !j.sent.error && !j.sent.skipped ? ' Client emailed.' : '');
  function payButtons(root = document) {
    $$('[data-paylink]', root).forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true; const j = await labPay({ action: 'link', id: b.dataset.paylink }); b.disabled = false;
      if (j) toast(`Payment link created.${mailed(j)}`);
    }));
    $$('[data-cancel]', root).forEach((b) => twoTap(b, 'Tap again to cancel', async () => {
      const j = await labPay({ action: 'cancel', id: b.dataset.cancel });
      if (j) toast('Cancelled. Nothing was charged.');
    }));
  }
  /* the Payment section inside a commission's details drawer */
  /* a commission's quote: size, one price for the finished piece (shipping added by size), a note → lab-payments 'quote' */
  function quotePanel(x) {
    const T = (window.COMMISSION && window.COMMISSION.tiers) || {};
    const exp = quoteExpired(x);
    return `<section class="pay-panel" id="pay-panel" data-quote="${x.id}">
      <span class="label">Commission${x.stage === 'quoted' ? (exp ? ' · quote expired' : ` · quoted ${fmtDate(x.quoted_on)}, good until ${fmtDate(x.quote_expires)}`) : ' · to quote'}</span>
      <dl class="pay-facts">
        <div><dt>Wants</dt><dd>${esc(x.device)}</dd></div>
        ${x.story ? `<div><dt>Specifics</dt><dd>${esc(x.story)}</dd></div>` : ''}
        <div><dt>Device budget</dt><dd>${esc(x.budget || 'Not given')}</dd></div>
        ${x.note ? `<div><dt>Plate note</dt><dd>“${esc(x.note)}”</dd></div>` : ''}
        ${x.stage === 'quoted' ? `<div><dt>Quoted</dt><dd>${money(x.price)} <span class="sub">incl. ${money(x.ship_charged)} shipping</span></dd></div>` : ''}
      </dl>
      <div class="q-grid">
        <label class="q-f"><span class="label">Frame size</span><select id="q-size">${Object.entries(T).map(([k, t]) => `<option value="${k}" ${k === x.frame_size ? 'selected' : ''}>${k} · ${t.frame}</option>`).join('')}</select></label>
        <label class="q-f"><span class="label">Price for the piece</span><input id="q-dev" type="number" step="1" min="1" inputmode="decimal" placeholder="e.g. 340" value="${x.price != null ? Number(x.price) - Number(x.ship_charged || 0) : ''}"></label>
        <label class="q-f"><span class="label">Good for</span><select id="q-days">${[5, 7, 10, 14].map((d) => `<option value="${d}" ${d === 7 ? 'selected' : ''}>${d} days</option>`).join('')}</select></label>
      </div>
      <textarea id="q-note" rows="2" placeholder="Note to the client (optional): e.g. Found a clean Atomic Purple one, light scuffs on the back.">${esc(x.quote_note || '')}</textarea>
      <p class="q-total" id="q-total"></p>
      <div class="pay-actions">
        <button type="button" class="btn btn--sm" id="q-send">${x.stage === 'quoted' ? 'Send new quote' : 'Send quote'}</button>
        ${x.stage === 'quoted' && !exp ? `<button type="button" class="lab-link" data-paylink="${x.id}">Resend pay link</button>` : ''}
      </div>
      <details class="pay-sub"><summary>Can’t do this one</summary>
        <textarea id="q-why" rows="2" placeholder="Reason, shown to the client (optional): e.g. couldn’t find one in good enough shape"></textarea>
        <button type="button" class="lab-link danger" id="q-decline">Decline commission</button></details>
    </section>`;
  }
  function wireQuote(x) {
    const box = $('#pay-panel[data-quote]'); if (!box) return;
    payButtons(box);
    const T = (window.COMMISSION && window.COMMISSION.tiers) || {};
    const sum = () => { const t = T[$('#q-size').value], d = Number($('#q-dev').value || 0);
      $('#q-total').innerHTML = t ? (d > 0 ? `Client pays <b>${money(d + t.ship)}</b> · ${money(d)} piece + ${money(t.ship)} shipping. ` : '') + `<span class="sub">Includes the device. For reference, a submission at size ${$('#q-size').value} is ${money(t.price)}. Log what the device actually costs you in Device cost.</span>` : ''; };
    ['#q-size', '#q-dev'].forEach((k) => $(k).addEventListener('input', sum)); sum();
    $('#q-send').addEventListener('click', async (e) => {
      const v = $('#q-dev').value;
      if (!(Number(v) > 0)) { toast('Enter the price for the finished piece (device included).'); $('#q-dev').focus(); return; }
      e.target.disabled = true;
      const j = await labPay({ action: 'quote', id: x.id, size: $('#q-size').value, amount: Number(v), days: Number($('#q-days').value), note: $('#q-note').value.trim() });
      e.target.disabled = false;
      if (j) { toast(`Quote sent: ${money(j.row.price, true)}.${mailed(j)}`); close(); }
    });
    twoTap($('#q-decline'), 'Tap again to decline', async () => {
      const j = await labPay({ action: 'decline', id: x.id, reason: $('#q-why').value.trim() });
      if (j) { toast(`Declined.${mailed(j)}`); close(); }
    });
  }
  function payPanel(x) {
    if (!x || isArchive(x)) return '';
    if (isReq(x) && ['requested', 'quoted'].includes(x.stage)) return quotePanel(x);
    const T = (window.COMMISSION && window.COMMISSION.tiers) || {};
    const owed = owedOn(x), paidAmt = Number(x.paid || 0), cancelled = x.stage === 'cancelled';
    return `<section class="pay-panel" id="pay-panel">
      <span class="label">Payment</span>
      <dl class="pay-facts">
        <div><dt>Price</dt><dd>${x.price != null ? money(x.price, true) : '—'}${Number(x.ship_charged) ? ` <span class="sub">incl. ${money(x.ship_charged)} return shipping</span>` : ''}</dd></div>
        <div><dt>Paid</dt><dd>${money(paidAmt, true)}${x.accepted_on && paidAmt ? ` <span class="sub">${fmtDate(x.accepted_on)}</span>` : ''}</dd></div>
        ${Number(x.refunded) ? `<div><dt>Refunded</dt><dd>${money(x.refunded, true)}</dd></div>` : ''}
        ${owed > 0 && !cancelled ? `<div><dt>Owed</dt><dd class="owed">${money(owed, true)}</dd></div>` : ''}
      </dl>
      ${x.ship_to ? `<div class="pay-addr"><span class="label">Return address</span><pre>${esc(x.ship_to)}</pre></div>` : ''}
      ${cancelled ? `<p class="sub">Cancelled ${x.cancelled_on ? fmtDate(x.cancelled_on) : ''}${x.cancel_reason ? ': ' + esc(x.cancel_reason) : ''}.</p>` : `
      <div class="pay-actions">
        ${owed > 0 ? `<button type="button" class="btn btn--sm" data-paylink="${x.id}">${x.pay_url ? 'Resend payment link' : 'Send payment link'}</button>
          <button type="button" class="lab-link" data-markpaid="${x.id}">Mark paid by hand</button>` : ''}
        ${x.stage === 'awaiting_device' ? `<button type="button" class="lab-link" data-remind="${x.id}">Send “ship your device” reminder${x.reminder_sent_on ? ` (last ${fmtDate(x.reminder_sent_on)})` : ''}</button>` : ''}
      </div>
      <details class="pay-sub"><summary>Change frame size</summary>
        <div class="pay-row"><select id="pay-size">${Object.entries(T).map(([k, t]) => `<option value="${k}" ${k === x.frame_size ? 'selected' : ''}>${k} · ${t.frame} · ${money(t.price + (t.ship || 0))} with shipping</option>`).join('')}</select>
          <button type="button" class="btn btn--sm" id="pay-resize">Apply</button></div>
        <p class="sub" id="pay-size-note"></p></details>
      ${paidAmt > 0 ? `<details class="pay-sub"><summary>Refund${x.stage === 'shipped' || x.stage === 'complete' ? '' : ' or cancel'}</summary>
        <div class="pay-row"><label class="sr" for="pay-amt">Amount</label><input id="pay-amt" type="number" step="0.01" min="0" max="${paidAmt}" inputmode="decimal" value="${paidAmt}">
          <label class="check"><input type="checkbox" id="pay-cancel" checked><span>Also cancel this commission</span></label></div>
        <textarea id="pay-reason" rows="2" placeholder="Reason, shown to the client (optional): e.g. swollen battery, can't be shipped safely"></textarea>
        <button type="button" class="lab-link danger" id="pay-refund">Refund ${money(paidAmt)}</button></details>` : `
        <button type="button" class="lab-link danger" data-cancel="${x.id}">Cancel (nothing to refund)</button>`}`}
    </section>`;
  }
  function wirePayPanel(x) {
    if ($('#pay-panel[data-quote]')) { wireQuote(x); return; }
    const box = $('#pay-panel'); if (!box) return;
    payButtons(box);
    const T = (window.COMMISSION && window.COMMISSION.tiers) || {};
    $$('[data-markpaid]', box).forEach((b) => twoTap(b, `Tap again: ${money(owedOn(x))} received`, async () => {
      const patch = { paid: Number(x.price) };
      if (x.stage === 'submitted') Object.assign(patch, { stage: 'awaiting_device', accepted_on: today(), pay_url: null });
      if (await save('specimens', x.id, patch)) { close(); toast('Marked paid.'); }
    }));
    $$('[data-remind]', box).forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true; const j = await labPay({ action: 'remind', id: x.id }); b.disabled = false;
      if (j) { toast(`Reminder sent.${mailed(j)}`); close(); }
    }));
    const sel = $('#pay-size'), note = $('#pay-size-note');
    if (sel) {
      const explain = () => {
        const t = T[sel.value]; if (!t || sel.value === x.frame_size) { note.textContent = ''; return; }
        const tot = (z) => z.price + (z.ship || 0), was = T[x.frame_size];
        const all = was && x.price != null ? Number(x.price) + tot(t) - tot(was) : tot(t), d = all - Number(x.paid || 0);
        note.textContent = !Number(x.paid) ? `New total ${money(all)} with shipping. Their next payment link uses it.`
          : d > 0 ? `They’ll be emailed a link for the ${money(d)} difference.` : d < 0 ? `${money(-d)} is refunded to their card automatically.` : 'Same price. Nothing to charge or refund.';
      };
      sel.addEventListener('change', explain);
      twoTap($('#pay-resize'), 'Tap again to apply', async () => {
        const j = await labPay({ action: 'resize', id: x.id, size: sel.value });
        if (j) { toast(j.note || (j.owed ? `Size ${sel.value}. Link for ${money(j.owed)} sent.` : j.refunded ? `Size ${sel.value}. ${money(j.refunded)} refunded.` : `Size ${sel.value}.`) + mailed(j)); close(); }
      });
    }
    const rf = $('#pay-refund');
    if (rf) {
      const amt = $('#pay-amt'), cancel = $('#pay-cancel');
      const label = () => { rf.textContent = `Refund ${money(Number(amt.value || 0), true)}${cancel.checked ? ' and cancel' : ''}`; };
      amt.addEventListener('input', label); cancel.addEventListener('change', label); label();
      twoTap(rf, 'Tap again to refund', async () => {
        const j = await labPay({ action: 'refund', id: x.id, amount: Number(amt.value), cancel: cancel.checked, reason: $('#pay-reason').value.trim() });
        if (j) { toast(`Refunded ${money(j.refunded, true)}.${mailed(j)}`); close(); }
      });
    }
  }

  /* ---------- BENCH ---------- */
  function pageBench() {
    const B = onBench();
    const done = state.specimens.filter((x) => ['complete', 'declined', 'cancelled'].includes(x.stage));
    $('#view').innerHTML = `
      ${head('Production', 'The bench', `<span class="label">${B.length} in progress</span>`)}
      <ol class="flow">
        ${BENCH.map((stage) => {
          const here = B.filter((x) => x.stage === stage).sort((a, b) => (a.due_on || '9').localeCompare(b.due_on || '9'));
          return `<li class="flow-step${here.length ? ' has' : ''}">
            <div class="flow-node"><span class="pad"></span><span class="flow-name">${LABEL[stage]}</span>${here.length ? `<span class="flow-n">${here.length}</span>` : ''}</div>
            ${here.length ? `<div class="flow-cards">${here.map(card).join('')}</div>` : ''}
          </li>`; }).join('')}
      </ol>
      ${done.length ? `<details class="drawer-sec"><summary><span class="label">Delivered & cancelled · ${done.length}</span></summary>
        <ul class="mini">${done.map((x) => `<li><button type="button" data-edit="${x.id}"><span>${x.num ? 'Nº ' + esc(x.num) + ' · ' : ''}${esc(x.device)}</span><span class="tag${x.stage === 'complete' ? ' ok' : ''}">${LABEL[x.stage]}</span></button></li>`).join('')}</ul></details>` : ''}`;
    $$('[data-paid]').forEach((b) => b.addEventListener('click', () => { const x = byId(b.dataset.paid); save('specimens', x.id, { paid: Number(x.price) }); }));
    $$('[data-next]').forEach((b) => b.addEventListener('click', () => {
      const x = byId(b.dataset.next), stage = NEXT[x.stage], patch = { stage };
      if (stage === 'received' && !x.received_on) patch.received_on = today();
      if (stage === 'received' && !x.num && !isArchive(x)) patch.num = nextNum();
      if (stage === 'shipped' && !x.shipped_on) patch.shipped_on = today();
      save('specimens', x.id, patch);
    }));
  }
  function card(x) {
    const step = BENCH.indexOf(x.stage);
    const due = x.due_on ? daysFrom(x.due_on) : null;
    const dueTxt = due == null ? '' : due < 0 ? `${-due}d late` : due === 0 ? 'Due today' : `Due ${fmtDate(x.due_on)}`;
    return `<article class="spec-card">
      <button type="button" class="spec-open" data-edit="${x.id}">
        <span class="spec-top"><span class="label">${x.num ? 'Nº ' + esc(x.num) : 'No number'}</span>${dueTxt ? `<span class="due${due <= 3 ? ' soon' : ''}">${dueTxt}</span>` : ''}</span>
        <span class="spec-name">${esc(x.device)}</span>
        <span class="spec-meta">${esc(x.customer_name || (x.kind === 'archive' ? 'Archive piece' : x.kind === 'series' ? 'Series piece' : ''))}${unreadFor(x.id).length ? ` <span class="msg-badge">${plural(unreadFor(x.id).length, 'new message')}</span>` : ''}</span>
        <span class="track" aria-label="Step ${step + 1} of ${BENCH.length}">${BENCH.map((_, i) => `<i class="${i < step ? 'past' : i === step ? 'now' : ''}"></i>`).join('')}</span>
      </button>
      <div class="card-actions">
        ${!isArchive(x) && owedOn(x) > 0 ? `<button type="button" class="pay" data-paid="${x.id}"><span class="pay-pad"></span>Mark paid · ${money(owedOn(x))}</button>` : ''}
        ${NEXT[x.stage] ? `<button type="button" class="next" data-next="${x.id}">Move to ${LABEL[NEXT[x.stage]]} →</button>` : ''}
      </div>
    </article>`;
  }

  /* ---------- DUE ---------- */
  function pageDue() {
    const D = dated(), none = onBench().filter((x) => !x.due_on);
    const groups = [
      ['Late', D.filter((x) => daysFrom(x.due_on) < 0)],
      ['This week', D.filter((x) => { const d = daysFrom(x.due_on); return d >= 0 && d <= 7; })],
      ['Later', D.filter((x) => daysFrom(x.due_on) > 7)],
      ['No due date', none]
    ].filter((g) => g[1].length);
    $('#view').innerHTML = `
      ${head('Schedule', 'Due')}
      ${groups.length ? groups.map(([name, list]) => `<section class="due-group"><h2 class="label">${name} · ${list.length}</h2>
        <ul class="rows">${list.map((x) => { const d = x.due_on ? daysFrom(x.due_on) : null;
          return `<li><button type="button" data-edit="${x.id}">
            <span class="row-date ${d != null && d <= 3 ? 'soon' : ''}">${x.due_on ? fmtDate(x.due_on) : '—'}</span>
            <span class="row-main"><b>${x.num ? 'Nº ' + esc(x.num) + ' · ' : ''}${esc(x.device)}</b><span class="sub">${esc(x.customer_name || x.kind)}</span></span>
            <span class="tag">${LABEL[x.stage]}</span>
            <span class="row-rel">${d == null ? '' : d < 0 ? -d + 'd late' : d === 0 ? 'today' : 'in ' + d + 'd'}</span>
          </button></li>`; }).join('')}</ul></section>`).join('')
        : '<p class="empty">Nothing on the bench yet.</p>'}`;
  }

  /* ---------- ARCHIVE: your own pieces, for sale ---------- */
  let saleFilter = 'all';
  function pageArchive() {
    const A = archive(), st = state.settings;
    const pick = (k) => A.filter((x) => x.sale_status === k);
    const avail = pick('available'), sold = pick('sold'), reserved = pick('reserved');
    const listValue = avail.concat(reserved).reduce((a, x) => a + Number(x.list_price || 0), 0);
    const soldRev = sold.reduce((a, x) => a + econ(x).revenue, 0), soldProfit = sold.reduce((a, x) => a + econ(x).profit, 0);
    const priced = A.filter((x) => econ(x).revenue > 0);
    const avgPct = priced.length ? priced.reduce((a, x) => a + econ(x).pct, 0) / priced.length : null;
    const rows = A.filter((x) => saleFilter === 'all' || x.sale_status === saleFilter)
      .sort((a, b) => (a.num || '9999').localeCompare(b.num || '9999'));
    const chips = [['all', 'All'], ...SALE];

    $('#view').innerHTML = `
      ${head('Your pieces', 'Archive', '<button class="lab-link" type="button" id="new-arch">+ Add a piece</button>')}

      <section class="ov-money arch-money" aria-label="Archive totals">
        <div><span class="label">For sale</span><b>${avail.length}</b><span class="sub">${money(listValue)} listed${reserved.length ? ` · ${reserved.length} reserved` : ''}</span></div>
        <div><span class="label">Sold</span><b>${sold.length}</b><span class="sub">${money(soldRev)} revenue</span></div>
        <div><span class="label">Profit on sold</span><b class="${soldProfit < 0 ? 'neg' : ''}">${money(soldProfit)}</b><span class="sub">after costs, fees, overhead</span></div>
        <div><span class="label">Avg margin</span><b>${avgPct == null ? '—' : Math.round(avgPct) + '%'}</b><span class="sub">across priced pieces</span></div>
      </section>

      <div class="chips">${chips.map(([k, l]) => `<button type="button" data-sale-filter="${k}" aria-pressed="${k === saleFilter}">${l} ${k === 'all' ? A.length : pick(k).length}</button>`).join('')}</div>

      ${rows.length ? `<div class="table-wrap"><table class="ledger arch">
        <thead><tr><th>Piece</th><th>Status</th><th>Made</th><th class="r">Price</th><th class="r">All-in cost</th><th class="r">Profit</th><th class="r">Margin</th></tr></thead>
        <tbody>${rows.map((x) => { const e = econ(x);
          return `<tr data-edit="${x.id}">
            <td><b>${x.num ? 'Nº ' + esc(x.num) + ' · ' : ''}${esc(x.device)}</b><span class="sub">${[x.kind === 'series' ? 'Series' : 'Archive', x.edition, x.location].filter(Boolean).map(esc).join(' · ')}</span></td>
            <td><span class="tag sale-${x.sale_status}">${SALE_LABEL[x.sale_status] || '—'}</span>${x.sale_status === 'sold' && x.sold_on ? `<span class="sub">${fmtDate(x.sold_on)}</span>` : ''}</td>
            <td><span class="sub" style="margin:0">${LABEL[x.stage]}</span></td>
            <td class="r">${e.price ? money(e.price, true) : '<span class="sub" style="margin:0">set price</span>'}${e.price && x.sale_status !== 'sold' ? '' : ''}</td>
            <td class="r">${money(e.cost, true)}</td>
            <td class="r ${e.price ? (e.profit < 0 ? 'owed' : '') : ''}">${e.price ? money(e.profit, true) : '—'}</td>
            <td class="r">${e.pct == null ? '—' : `<span class="pct ${e.pct < 0 ? 'neg' : e.pct < 30 ? 'thin' : ''}">${Math.round(e.pct)}%</span>`}</td>
          </tr>`; }).join('')}</tbody></table></div>`
        : `<p class="empty">${A.length ? 'Nothing with this status.' : 'No archive pieces yet. Add your own projects here to track pricing and margin.'}</p>`}

      <details class="drawer-sec cost-settings"${openCost ? ' open' : ''}>
        <summary><span class="label">Cost settings</span><span class="sec-note">${money(perPieceOverhead(), true)} overhead per piece · ${money(st.labor_rate)}/hr labor · ${Number(st.fee_pct)}% + ${money(st.fee_fixed, true)} fees</span></summary>
        <form class="sec-body settings-form" id="settings-form">
          <div class="fields">
            <label class="field"><span class="label">Monthly overhead</span><input id="st-overhead" type="number" step="0.01" inputmode="decimal" value="${esc(st.overhead_monthly)}"><span class="sub">Rent, software, insurance, tools wear: anything you pay to keep the lab running.</span></label>
            <label class="field"><span class="label">Pieces per month</span><input id="st-pieces" type="number" step="0.5" inputmode="decimal" value="${esc(st.pieces_per_month)}"><span class="sub">Spreads overhead across what you make. Overhead per piece: <b id="st-per">${money(perPieceOverhead(), true)}</b></span></label>
            <label class="field"><span class="label">Your hourly rate</span><input id="st-rate" type="number" step="0.01" inputmode="decimal" value="${esc(st.labor_rate)}"><span class="sub">Set to 0 to leave your time out of the margin.</span></label>
            <label class="field"><span class="label">Payment fee %</span><input id="st-fee" type="number" step="0.01" inputmode="decimal" value="${esc(st.fee_pct)}"><span class="sub">Stripe’s standard US card rate is 2.9% + 30¢.</span></label>
            <label class="field"><span class="label">Payment fee per sale</span><input id="st-fixed" type="number" step="0.01" inputmode="decimal" value="${esc(st.fee_fixed)}"></label>
          </div>
          <button class="btn btn--sm" type="submit">Save settings</button>
        </form>
      </details>`;

    $('#new-arch').addEventListener('click', () => edit(null, { kind: 'archive', stage: 'received', sale_status: 'not_listed', edition: '1 of 1', num: nextNum() }));
    $$('[data-sale-filter]').forEach((b) => b.addEventListener('click', () => { saleFilter = b.dataset.saleFilter; pageArchive(); bindCommon(); }));
    $$('.arch [data-edit]').forEach((tr) => tr.addEventListener('click', () => edit(tr.dataset.edit)));
    const det = $('.cost-settings');
    det.addEventListener('toggle', () => { openCost = det.open; });
    const per = () => { const o = Number($('#st-overhead').value || 0), n = Number($('#st-pieces').value || 0); $('#st-per').textContent = money(n > 0 ? o / n : 0, true); };
    $('#st-overhead').addEventListener('input', per); $('#st-pieces').addEventListener('input', per);
    $('#settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const patch = { id: 1, overhead_monthly: Number($('#st-overhead').value || 0), pieces_per_month: Number($('#st-pieces').value || 0),
        labor_rate: Number($('#st-rate').value || 0), fee_pct: Number($('#st-fee').value || 0), fee_fixed: Number($('#st-fixed').value || 0) };
      const { data, error } = await db.from('lab_settings').upsert(patch).select().single();
      if (fail(error)) return;
      state.settings = data; render();
    });
  }
  let openCost = false;

  /* ---------- INVENTORY ---------- */
  function pageInventory() {
    const I = state.inventory, cats = [...new Set(I.map((x) => x.category))];
    $('#view').innerHTML = `
      ${head('Supplies on hand', 'Inventory', '<button class="lab-link" type="button" id="new-inv">+ Add item</button>')}
      ${I.length ? cats.map((c) => `<section class="due-group"><h2 class="label">${esc(c)}</h2><ul class="inv">${I.filter((x) => x.category === c).map((x) => {
          const isLow = x.reorder_at != null && Number(x.qty) <= Number(x.reorder_at);
          return `<li class="${isLow ? 'low' : ''}">
            <button type="button" class="inv-name" data-inv="${x.id}"><b>${esc(x.item)}</b><span class="sub">${x.location ? esc(x.location) + ' · ' : ''}${x.reorder_at != null ? 'reorder at ' + Number(x.reorder_at) : 'no reorder point'}${isLow ? ' · <em>low</em>' : ''}</span></button>
            <span class="qty"><button type="button" class="qty-btn" data-qty="${x.id}" data-d="-1" aria-label="Use one ${esc(x.item)}">−</button><span class="qty-n">${Number(x.qty)} <small>${esc(x.unit)}</small></span><button type="button" class="qty-btn" data-qty="${x.id}" data-d="1" aria-label="Add one ${esc(x.item)}">+</button></span>
          </li>`; }).join('')}</ul></section>`).join('')
        : '<p class="empty">Nothing tracked yet. Add what’s on the shelf: rods, plates, frames, boxes, epoxy.</p>'}`;
    $('#new-inv').addEventListener('click', () => editInv(null));
    $$('[data-inv]').forEach((b) => b.addEventListener('click', () => editInv(b.dataset.inv)));
    $$('[data-qty]').forEach((b) => b.addEventListener('click', () => {
      const x = state.inventory.find((i) => i.id === b.dataset.qty);
      save('inventory', x.id, { qty: Math.max(0, Number(x.qty) + Number(b.dataset.d)) });
    }));
  }

  /* ---------- BOOKS ---------- */
  function pageBooks() {
    const b = books();
    const L = live().filter((x) => x.price || Number(x.paid) || Number(x.costs));
    $('#view').innerHTML = `
      ${head('Money', 'Books')}
      <dl class="books">
        <div><dt class="label">Booked</dt><dd>${money(b.booked, true)}</dd></div>
        <div><dt class="label">Received</dt><dd>${money(b.received, true)}</dd></div>
        <div><dt class="label">Awaiting payment</dt><dd>${money(b.outstanding, true)}</dd></div>
        <div><dt class="label">Spent</dt><dd>${money(b.spent, true)}</dd><span class="sub">${money(b.supplies, true)} supplies · ${money(b.pieceCosts, true)} on pieces</span></div>
      </dl>
      <section class="due-group"><h2 class="label">By piece</h2>
      ${L.length ? `<div class="table-wrap"><table class="ledger">
        <thead><tr><th>Piece</th><th>Stage</th><th class="r">Price</th><th class="r">Paid</th><th class="r">Unpaid</th><th class="r">Costs</th><th class="r">Margin</th></tr></thead>
        <tbody>${L.map((x) => { const owed = Number(x.price || 0) - Number(x.paid || 0), margin = Number(x.price || 0) - Number(x.costs || 0);
          return `<tr data-edit="${x.id}"><td><b>${x.num ? 'Nº ' + esc(x.num) + ' · ' : ''}${esc(x.device)}</b><span class="sub">${esc(x.customer_name || x.kind)}</span></td>
            <td><span class="tag">${LABEL[x.stage]}</span></td>
            <td class="r">${x.price != null ? money(x.price, true) : '—'}</td><td class="r">${money(x.paid, true)}</td>
            <td class="r ${owed > 0 ? 'owed' : ''}">${owed > 0 ? money(owed, true) : '—'}</td><td class="r">${money(x.costs, true)}</td>
            <td class="r">${x.price != null ? money(margin, true) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`
        : '<p class="empty">No prices or payments logged yet. Add them on each specimen.</p>'}</section>
      <p class="sub">Supplies come from parts you’ve checked off as bought. Per-piece costs come from each specimen’s “Costs on this piece”.</p>`;
    $$('.ledger [data-edit]').forEach((tr) => tr.addEventListener('click', () => edit(tr.dataset.edit)));
  }

  /* ---------- ANALYTICS: website traffic from Umami (netlify/functions/lab-analytics.js) + sales from the specimens table ---------- */
  const AN = { days: 7, data: {}, loading: false, error: '' };
  const UMAMI_BOARD = 'https://cloud.umami.is/analytics/us/boards/f5c7183a-0aca-4e49-968b-fe13a803c59a';
  const EVENT_LABEL = {
    'intake-start': 'Started the form', 'intake-step': 'Form steps completed', 'intake-pay-view': 'Reached payment', 'intake-paid': 'Paid',
    'intake-hosted': 'Used Stripe’s backup page', 'promo-applied': 'Promo code applied',
    'cta-commission': 'Clicked to commission', 'cta-shop': 'Clicked to the shop', 'buy-click': 'Clicked Buy', 'outbound': 'Instagram / email clicks',
    'shop-view': 'Reached the shop', 'piece-view': 'Looked at a piece'
  };
  /* Shop funnel: website visitors → reached the shop → looked at a piece → tapped Buy → bought.
     shop-view / piece-view / buy-click / cta-shop fire once per visit (js/site.js), so they count people.
     Before those events existed, page views of the Shop and specimen pages stand in. */
  // funnel numbers: from the reset point when it falls inside the window, else the whole window
  const fun = (d) => {
    const f = d.funnel; if (!f) return d;
    return { ...d, startAt: f.startAt, stats: f.stats || {}, events: f.events || [], pages: f.pages || [], reset: true };
  };
  const funnelFrom = () => { const t = state.settings && state.settings.funnel_from; return t ? new Date(t).getTime() : 0; };
  function shopFunnel(d) {
    d = fun(d);
    const ev = Object.fromEntries((d.events || []).map((e) => [e.x, e.y]));
    const pages = d.pages || [];
    const pv = (re) => pages.filter((p) => re.test(p.x || '')).reduce((a, p) => a + p.y, 0);
    const reached = ev['shop-view'] || (pv(/^\/archive(\.html)?$/) + pv(/specimen-\d+/));
    const pieces = ev['piece-view'] || pv(/specimen-\d+/);
    const clicked = ev['cta-shop'] || 0;
    const since = new Date(d.startAt).toISOString().slice(0, 10);
    const bought = salesSince(since).filter((x) => !d.reset || !x.at || new Date(x.at).getTime() >= d.startAt).filter((x) => x.specimen && isArchive(x.specimen) && ['site', 'untagged'].includes(x.channel));
    return { visitors: (d.stats || {}).visitors || 0, reached, pieces, clicked, straight: Math.max(0, reached - clicked), buy: ev['buy-click'] || 0, bought,
      estimated: !ev['shop-view'] };
  }
  const fmtDur = (sec) => { sec = Math.round(sec || 0); return sec >= 60 ? `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s` : `${sec}s`; };
  const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
  async function loadAnalytics(days) {
    AN.loading = true; AN.error = '';
    try {
      if (DEMO) {
        const day = (i) => new Date(Date.now() - (days - 1 - i) * 864e5).toISOString().slice(0, 10) + 'T00:00:00Z';
        const pv = Array.from({ length: days }, (_, i) => ({ x: day(i), y: 20 + ((i * 37) % 45) }));
        AN.data[days] = { days, endAt: Date.now(), startAt: Date.now() - days * 864e5, stats: { pageviews: 1240, visitors: 410, visits: 520, bounces: 230, totaltime: 520 * 95, comparison: { pageviews: 980, visitors: 350, visits: 440, bounces: 210, totaltime: 440 * 88 } },
          series: { pageviews: pv, sessions: pv.map((p) => ({ x: p.x, y: Math.round(p.y * 0.4) })) },
          pages: [{ x: '/', y: 520 }, { x: '/submit', y: 260 }, { x: '/archive', y: 190 }, { x: '/last-seen-virtual-boy', y: 140 }],
          sources: [{ x: 'google.com', y: 180 }, { x: 'instagram.com', y: 90 }, { x: 'chatgpt.com', y: 22 }, { x: 'bing.com', y: 14 }],
          channels: [{ x: 'organicSearch', y: 200 }, { x: 'direct', y: 120 }, { x: 'organicSocial', y: 90 }],
          devices: [{ x: 'mobile', y: 260 }, { x: 'laptop', y: 120 }, { x: 'desktop', y: 30 }], countries: [{ x: 'US', y: 380 }, { x: 'CA', y: 14 }],
          events: [{ x: 'intake-start', y: 48 }, { x: 'intake-step', y: 140 }, { x: 'intake-pay-view', y: 22 }, { x: 'intake-paid', y: 9 }, { x: 'cta-commission', y: 120 }, { x: 'cta-shop', y: 75 }, { x: 'shop-view', y: 164 }, { x: 'piece-view', y: 97 }, { x: 'buy-click', y: 14 }] };
      } else {
        const { data } = await db.auth.getSession();
        const ff = funnelFrom(); const r = await fetch(`/.netlify/functions/lab-analytics?days=${days}${ff ? `&from=${ff}` : ''}`, { headers: { Authorization: `Bearer ${data.session && data.session.access_token}` } });
        const j = await r.json();
        if (!r.ok || j.error) throw new Error(j.error || r.status);
        AN.data[days] = j;
      }
    } catch (e) { AN.error = String(e.message || e); }
    AN.loading = false;
    if (route().sec === 'traffic') pageAnalytics();
    else if (route().sec === 'today' && days === 7) render();
    else if (route().sec === 'money' && route().sub === 'channels') render();
  }
  /* ---------- EMAIL: lists, automations, mailing address, and a composer for Bench Access / owners / one-offs ---------- */
  const EM = { data: null, loading: false, error: '', preview: '', busy: '' };
  const EM_DRAFT_KEY = 'tsd-email-draft';
  const emDraft = () => { try { return JSON.parse(localStorage.getItem(EM_DRAFT_KEY) || '{}'); } catch (e) { return {}; } };
  async function emCall(body) {
    if (DEMO) {
      if (body.action === 'stats') return { lists: { releases: 14, files: 31, notes: 9, owners: 3, everyone: 42 }, new30: 18, unsub30: 1, active6m: 27,
        recent: [{ email: 'reader@example.com', list: 'files', ref: 'file-02', at: new Date().toISOString() }, { email: 'collector@example.com', list: 'releases', ref: '0002', at: new Date(Date.now() - 864e5).toISOString() }],
        automations: { welcome1: 40, welcome2: 33, welcome3: 25, recover: 2, deliv1: 1 }, campaigns: [{ id: 'x', audience: 'notes', subject: 'Bench Access · November', sent_at: new Date().toISOString(), recipients: 9, poll: { question: 'What goes on the bench next?', options: ['Motorola RAZR V3', 'iPod classic', 'Nintendo DS Lite'] }, tally: [4, 2, 1] }], announcements: [{ key: 'file:2', sent_at: new Date().toISOString(), recipients: 31 }], address: '' };
      if (body.action === 'preview') return { html: '<p style="font:14px sans-serif;padding:20px">Preview renders on the live site.</p>', count: 9 };
      return { ok: true, demo: true };
    }
    const { data } = await db.auth.getSession();
    const r = await fetch('/.netlify/functions/lab-campaign', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session && data.session.access_token}` }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    return j;
  }
  async function loadEmail() {
    EM.loading = true; EM.error = '';
    try { EM.data = await emCall({ action: 'stats' }); } catch (e) { EM.error = e.message; }
    EM.loading = false; if (route().sec === 'email') render();
  }
  /* poll results under a sent campaign: one bar per option, the leader marked */
  function emTally(c) {
    const t = c.tally || [], n = t.reduce((a, x) => a + x, 0), top = Math.max(...t, 0);
    return `<li class="em-tally"><span class="label">${esc(c.poll.question)} · ${n} vote${n === 1 ? '' : 's'}</span>${c.poll.options.map((o, i) => { const p = n ? Math.round(((t[i] || 0) / n) * 100) : 0;
      return `<div class="em-tr${n && t[i] === top ? ' lead' : ''}"><span>${esc(o)}</span><b><i style="width:${p}%"></i></b><span class="em-n">${t[i] || 0} · ${p}%</span></div>`; }).join('')}</li>`;
  }
  function pageEmail() {
    const d = EM.data;
    const right = `<div class="an-head"><button class="lab-link" type="button" id="em-reload">Refresh</button></div>`;
    if (!d) {
      $('#view').innerHTML = `${head('Marketing', 'Email', right)}<p class="empty">${EM.error ? `Couldn’t load email stats: ${esc(EM.error)}. <button class="lab-link" type="button" id="em-retry">Try again</button>` : 'Loading lists…'}</p>`;
      const r = $('#em-retry'); if (r) r.addEventListener('click', () => { EM.error = ''; render(); });
      if (!EM.loading && !EM.error) loadEmail();
      return;
    }
    const L = d.lists || {}, A = d.automations || {}, dr = emDraft();
    const AUD = [['notes', 'Bench Access', L.notes], ['owners', 'Specimen owners', L.owners], ['releases', 'Release list', L.releases], ['files', 'Files readers', L.files], ['everyone', 'Everyone (all lists)', L.everyone]];
    const when = (t) => t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';
    const auto = [
      ['Welcome 01 · wallpaper', 'At sign-up', A.welcome1], ['Welcome 02 · how it’s made', '3 days later', A.welcome2], ['Welcome 03 · what’s in your drawer', '6 days after that', A.welcome3],
      ['Abandoned checkout', '~1 h after a hold runs out', A.recover], ['After delivery · how does it look', '10 days after shipping', A.deliv1], ['After delivery · referral', '24 days after shipping', A.deliv2],
      ['Re-engagement', 'after 6 months with no clicks', A.reengage]];
    $('#view').innerHTML = `
      ${head('Marketing', 'Email', right)}
      <dl class="books an-kpis">
        <div><dt class="label">On a list</dt><dd>${(L.everyone || 0).toLocaleString()}</dd><span class="an-d">${d.new30 || 0} new in 30 days</span></div>
        <div><dt class="label">Bench Access</dt><dd>${L.notes || 0}</dd><span class="an-d">members</span></div>
        <div><dt class="label">Release list</dt><dd>${L.releases || 0}</dd><span class="an-d">${L.files || 0} Files readers</span></div>
        <div><dt class="label">Owners</dt><dd>${L.owners || 0}</dd><span class="an-d">${d.active6m || 0} clicked in 6 months</span></div>
      </dl>
      ${d.address ? '' : `<p class="sub an-note em-warn">Add a mailing address below before sending Bench Access or owner emails. US law (CAN-SPAM) requires one in marketing emails; a PO box works. Automated emails start showing it as soon as it’s saved.</p>`}
      <div class="an-grid">
        <section class="an-card em-compose">
          <h2 class="label">Write an email</h2>
          <label class="em-f"><span>Audience</span><select id="em-aud">${AUD.map(([k, l, n]) => `<option value="${k}" ${dr.audience === k ? 'selected' : ''}>${l} · ${n || 0}</option>`).join('')}</select></label>
          <label class="em-f"><span>Subject</span><input id="em-subject" maxlength="120" value="${esc(dr.subject || '')}" placeholder="Bench Access · December: a camera on the bench"></label>
          <label class="em-f"><span>Preview text</span><input id="em-pre" maxlength="140" value="${esc(dr.preheader || '')}" placeholder="One line shown after the subject in the inbox"></label>
          <label class="em-f"><span>Headline</span><input id="em-title" maxlength="80" value="${esc(dr.title || '')}" placeholder="On the bench"></label>
          <label class="em-f"><span>Body</span><textarea id="em-body" rows="9" placeholder="Blank line = new paragraph. **bold** and [link text](https://techsidermy.store/archive) work.">${esc(dr.body || '')}</textarea></label>
          <label class="em-f"><span>Image (optional)</span><input id="em-image" value="${esc(dr.image || '')}" placeholder="assets/img/0002-plate.webp or a full URL"></label>
          <div class="em-two"><label class="em-f"><span>Button label</span><input id="em-cta-l" value="${esc(dr.cta_label || '')}" placeholder="See the piece"></label>
            <label class="em-f"><span>Button link</span><input id="em-cta-u" value="${esc(dr.cta_url || '')}" placeholder="archive or https://…"></label></div>
          <details class="em-poll" ${dr.poll && dr.poll.question ? 'open' : ''}><summary class="label">Add a vote (optional)</summary>
            <label class="em-f"><span>Question</span><input id="em-pq" maxlength="140" value="${esc((dr.poll || {}).question || '')}" placeholder="What goes on the bench next?"></label>
            <div class="em-two">${[0, 1, 2, 3].map((i) => `<label class="em-f"><span>Option ${i + 1}${i > 1 ? ' · optional' : ''}</span><input class="em-po" maxlength="60" value="${esc(((dr.poll || {}).options || [])[i] || '')}" placeholder="${['Motorola RAZR V3', 'iPod classic', 'Nintendo DS Lite', 'PalmPilot'][i]}"></label>`).join('')}</div>
            <p class="sub" style="margin:0">Each reader gets one-tap buttons; tapping again changes their vote. Results show under Sent campaigns.</p></details>
          <div class="em-acts"><button class="btn btn--ghost btn--sm" type="button" id="em-prev">Preview</button><button class="btn btn--ghost btn--sm" type="button" id="em-test">Send me a test</button>
            <button class="btn btn--sm" type="button" id="em-send">Send…</button></div>
          <div class="em-confirm" id="em-confirm" hidden></div>
          <p class="em-msg mono-sm" id="em-msg" aria-live="polite"></p>
          <p class="sub" style="margin:0">Links are tracked automatically (clicks keep people active and show up in Analytics as utm_campaign). Unsubscribe and your address are added to the footer.</p>
        </section>
        <section class="an-card em-side">
          <h2 class="label">Preview</h2>
          <div class="em-preview">${EM.preview ? `<iframe title="Email preview" id="em-frame"></iframe>` : '<p class="empty" style="margin:0">Write something, then Preview.</p>'}</div>
        </section>
      </div>
      <div class="an-grid">
        <section class="an-card">
          <h2 class="label">Automations · running hourly</h2>
          <ul class="em-list">${auto.map(([n, w, c]) => `<li><span><b>${n}</b><i>${w}</i></span><span class="em-n">${c || 0} sent</span></li>`).join('')}</ul>
          <p class="sub" style="margin:0">Timed pieces (a <code>release</code> date in js/data.js) email Bench Access when the 48-hour window opens and the release list when it goes public. Other drops and new Files go out by themselves after each deploy (${(d.announcements || []).length ? 'last: ' + esc(d.announcements[0].key) + ' · ' + (d.announcements[0].recipients || 0) + ' people' : 'nothing new yet'}).</p>
        </section>
        <section class="an-card">
          <h2 class="label">Mailing address</h2>
          <div class="em-two em-addr"><input id="em-address" value="${esc(d.address || '')}" placeholder="PO Box 0000, Flagstaff, AZ 86001"><button class="btn btn--sm" type="button" id="em-addr-save">Save</button></div>
          <h2 class="label" style="margin-top:6px">Latest sign-ups</h2>
          <ul class="em-list">${(d.recent || []).map((r) => `<li><span><b>${esc(r.email)}</b><i>${esc(r.list)}${r.ref ? ' · ' + esc(r.ref) : ''}</i></span><span class="em-n">${when(r.at)}</span></li>`).join('') || '<li><span><i>No sign-ups yet</i></span></li>'}</ul>
          <h2 class="label" style="margin-top:6px">Sent campaigns</h2>
          <ul class="em-list">${(d.campaigns || []).map((c) => `<li><span><b>${esc(c.subject)}</b><i>${esc(c.audience === 'notes' ? 'Bench Access' : c.audience)}</i></span><span class="em-n">${c.sent_at ? when(c.sent_at) + ' · ' + c.recipients : 'not sent'}</span></li>${c.poll ? emTally(c) : ''}`).join('') || '<li><span><i>None yet</i></span></li>'}</ul>
        </section>
      </div>`;
    const val = () => ({ audience: $('#em-aud').value, subject: $('#em-subject').value.trim(), preheader: $('#em-pre').value.trim(), title: $('#em-title').value.trim(),
      body: $('#em-body').value, image: $('#em-image').value.trim(), cta_label: $('#em-cta-l').value.trim(), cta_url: $('#em-cta-u').value.trim(),
      poll: { question: $('#em-pq').value.trim(), options: $$('.em-po').map((i) => i.value.trim()) } });
    const keep = () => { try { localStorage.setItem(EM_DRAFT_KEY, JSON.stringify(val())); } catch (e) { /* */ } };
    $$('.em-compose input, .em-compose textarea, .em-compose select').forEach((el) => el.addEventListener('input', keep));
    const msg = (t) => { $('#em-msg').textContent = t; };
    if (EM.preview) { const fr = $('#em-frame'); fr.srcdoc = EM.preview; }
    $('#em-reload').addEventListener('click', () => { EM.data = null; render(); });
    $('#em-prev').addEventListener('click', async () => { msg('Building preview…'); try { const r = await emCall({ action: 'preview', c: val() }); EM.preview = r.html; keep(); render(); setTimeout(() => { const m = $('#em-msg'); if (m) m.textContent = `Goes to ${r.count} ${r.count === 1 ? 'person' : 'people'}.`; }, 0); } catch (e) { msg(e.message); } });
    $('#em-test').addEventListener('click', async () => { msg('Sending a test…'); try { const r = await emCall({ action: 'test', c: val() }); msg(r.demo ? 'Demo: nothing sent.' : `Test sent to ${r.to}.`); } catch (e) { msg(e.message); } });
    $('#em-send').addEventListener('click', () => {
      const v = val(), aud = AUD.find((a) => a[0] === v.audience), box = $('#em-confirm');
      if (!v.subject) { msg('Add a subject line.'); return; }
      box.hidden = false;
      box.innerHTML = `<p>Send “${esc(v.subject)}” to <b>${aud[1]}</b> (${aud[2] || 0} ${aud[2] === 1 ? 'person' : 'people'})? This can’t be undone.</p><div class="em-acts"><button class="btn btn--sm" type="button" id="em-go">Send now</button><button class="btn btn--ghost btn--sm" type="button" id="em-no">Cancel</button></div>`;
      $('#em-no').addEventListener('click', () => { box.hidden = true; });
      $('#em-go').addEventListener('click', async () => {
        box.hidden = true; msg('Sending…');
        try { const r = await emCall({ action: 'send', c: v }); msg(r.demo ? 'Demo: nothing sent.' : `Sent to ${r.sent} ${r.sent === 1 ? 'person' : 'people'}.`); if (!r.demo) { try { localStorage.removeItem(EM_DRAFT_KEY); } catch (e) { /* */ } EM.preview = ''; EM.data = null; setTimeout(render, 1600); } }
        catch (e) { msg(e.message); }
      });
    });
    $('#em-addr-save').addEventListener('click', async () => {
      const a = $('#em-address').value.trim();
      try { await emCall({ action: 'address', address: a }); d.address = a; toast(a ? 'Mailing address saved.' : 'Mailing address cleared.'); render(); } catch (e) { toast(e.message); }
    });
  }

  function pageAnalytics() {
    const d = AN.data[AN.days];
    const segs = [7, 30, 90].map((n) => `<a href="#traffic" data-days="${n}" role="tab" aria-selected="${n === AN.days}">${n} days</a>`).join('');
    const right = `<div class="an-head"><div class="seg" role="tablist">${segs}</div><a class="lab-link" href="${UMAMI_BOARD}" target="_blank" rel="noopener">Open in Umami ↗</a></div>`;
    if (!d) {
      $('#view').innerHTML = `${head('Website', 'Analytics', right)}<p class="empty">${AN.error ? `Couldn’t load analytics: ${esc(AN.error)}. <button class="lab-link" type="button" id="an-retry">Try again</button>` : 'Loading traffic…'}</p>`;
      bindAn();
      if (!AN.loading && !AN.error) loadAnalytics(AN.days);
      return;
    }
    const s = d.stats || {}, c = s.comparison || {};
    const delta = (a, b, invert) => { if (!b) return a ? '<span class="an-d up">new</span>' : ''; const p = Math.round(((a - b) / b) * 100); const good = invert ? p < 0 : p > 0; return `<span class="an-d ${p === 0 ? '' : good ? 'up' : 'down'}">${p > 0 ? '+' : ''}${p}%</span>`; };
    const bounce = s.visits ? Math.round((s.bounces / s.visits) * 100) : 0, bounceC = c.visits ? Math.round((c.bounces / c.visits) * 100) : 0;
    const avg = s.visits ? s.totaltime / s.visits : 0, avgC = c.visits ? c.totaltime / c.visits : 0;
    // daily series, zero-filled
    const byDay = (arr) => Object.fromEntries((arr || []).map((p) => [String(p.x).slice(0, 10), p.y]));
    const pv = byDay(d.series && d.series.pageviews), vs = byDay(d.series && d.series.sessions);
    const daysArr = Array.from({ length: d.days }, (_, i) => new Date(d.endAt - (d.days - 1 - i) * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Phoenix' }));
    const max = Math.max(1, ...daysArr.map((k) => pv[k] || 0));
    const bars = daysArr.map((k) => `<div class="an-bar" title="${k}: ${pv[k] || 0} views · ${vs[k] || 0} visitors"><span class="v" style="height:${((pv[k] || 0) / max) * 100}%"></span><span class="u" style="height:${((vs[k] || 0) / max) * 100}%"></span></div>`).join('');
    const tick = (k) => new Date(k + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const list = (title, rows, fmt = (x) => esc(x), empty = 'Nothing yet') => {
      const tot = rows.reduce((a, r) => a + r.y, 0);
      return `<section class="an-card"><h2 class="label">${title}</h2>${rows.length ? `<ol class="an-list">${rows.slice(0, 8).map((r) => `<li><span class="k">${fmt(r.x)}</span><span class="n">${r.y.toLocaleString()}</span><span class="bar" style="width:${pct(r.y, tot)}%"></span></li>`).join('')}</ol>` : `<p class="sub">${empty}</p>`}</section>`;
    };
    const chan = { organicSearch: 'Search (Google, Bing…)', direct: 'Direct / typed', organicSocial: 'Social', referral: 'Other websites', email: 'Email', paidSearch: 'Paid search', paidSocial: 'Paid social', aiAssistant: 'AI assistants', sms: 'Text message' };
    const fd = fun(d), ev = Object.fromEntries((fd.events || []).map((e) => [e.x, e.y]));
    const submitViews = ((fd.pages || []).find((p) => p.x === '/submit') || {}).y || 0;
    const ffT = funnelFrom(), ffNote = ffT && ffT > d.startAt ? `Counting since ${new Date(ffT).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Phoenix' })}` : '';
    const resetCtl = `<span class="an-reset">${ffNote ? `<span class="sub" style="margin:0">${ffNote}</span>` : ''}<button class="lab-link" type="button" id="an-reset">Reset funnels</button><span class="an-reset-ask" hidden>Start both funnels at zero from now? <button class="lab-link" type="button" id="an-reset-yes">Reset</button> <button class="lab-link" type="button" id="an-reset-no">Cancel</button></span></span>`;
    const steps = [['Opened Submit', submitViews], ['Started the form', ev['intake-start'] || 0], ['Reached payment', ev['intake-pay-view'] || 0], ['Paid', ev['intake-paid'] || 0]];
    // sales in the same window, from the specimens table (real money, not tracking)
    const since = new Date(d.startAt).toISOString().slice(0, 10);
    const paidRows = salesSince(since);
    const revenue = paidRows.reduce((a, x) => a + x.gross, 0);
    const cvw = channelViews(d.days), reachRows = [{ x: 'Website visitors', y: s.visitors || 0 }, ...VIEW_CH.filter((k) => cvw[k]).map((k) => ({ x: CH_SHORT[k] + ' views', y: cvw[k] }))];
    const reachTot = reachRows.reduce((a, r) => a + r.y, 0);
    const unpaidNew = state.specimens.filter((x) => x.stage === 'submitted' && (x.submitted_on || '') >= since).length;
    $('#view').innerHTML = `
      ${head('Website', 'Analytics', right)}
      <dl class="books an-kpis">
        <div><dt class="label">Visitors</dt><dd>${(s.visitors || 0).toLocaleString()}</dd>${delta(s.visitors, c.visitors)}</div>
        <div><dt class="label">Page views</dt><dd>${(s.pageviews || 0).toLocaleString()}</dd>${delta(s.pageviews, c.pageviews)}</div>
        <div><dt class="label">Bounce rate</dt><dd>${bounce}%</dd>${delta(bounce, bounceC, true)}</div>
        <div><dt class="label">Avg. visit</dt><dd>${fmtDur(avg)}</dd>${delta(avg, avgC)}</div>
      </dl>
      <p class="sub an-note">Compared with the ${d.days} days before. Counts every visit to techsidermy.store; your command center isn’t tracked.</p>
      <section class="an-card an-chart"><div class="an-chart-head"><h2 class="label">Traffic, last ${d.days} days</h2><span class="an-key"><i class="v"></i>Views <i class="u"></i>Visitors</span></div>
        <div class="an-bars" style="--n:${d.days}">${bars}</div>
        <div class="an-ticks"><span>${tick(daysArr[0])}</span><span>${tick(daysArr[Math.floor(daysArr.length / 2)])}</span><span>${tick(daysArr[daysArr.length - 1])}</span></div></section>
      ${(() => { const f = shopFunnel(d); const st = [['Visited the site', f.visitors], ['Reached the shop', f.reached], ['Looked at a piece', f.pieces], ['Tapped Buy', f.buy], ['Bought', f.bought.length]];
        const rev = f.bought.reduce((a, x) => a + x.gross, 0);
        return `<section class="an-card an-shop"><div class="an-chart-head"><h2 class="label">Shop funnel</h2>${resetCtl}</div>
          <div class="an-shop-in"><ol class="an-funnel">${st.map(([l, n], i) => `<li><span class="k">${l}</span><span class="n">${n.toLocaleString()}</span>${i ? `<span class="p">${pct(n, st[i - 1][1])}%</span>` : '<span class="p"></span>'}<span class="bar" style="width:${pct(n, st[0][1] || 1)}%"></span></li>`).join('')}</ol>
          <dl class="an-sales"><div><dt>Clicked to the shop</dt><dd>${f.clicked.toLocaleString()}</dd></div><div><dt>Came straight in</dt><dd>${f.straight.toLocaleString()}</dd></div>
            <div><dt>Shop → bought</dt><dd>${f.reached ? (Math.round((f.bought.length / f.reached) * 1000) / 10) + '%' : '—'}</dd></div><div><dt>Shop revenue</dt><dd>${money(rev, true)}</dd></div></dl></div>
          <p class="sub">“Came straight in” = landed on the shop or a specimen page from search, a link or a bookmark. Each % is the share who made it from the step above. Bought counts website shop sales.</p></section>`; })()}
      <div class="an-grid">
        <section class="an-card"><h2 class="label">Submission funnel</h2>${ffNote ? `<p class="sub" style="margin:0 0 8px">${ffNote}</p>` : ''}
          <ol class="an-funnel">${steps.map(([l, n], i) => `<li><span class="k">${l}</span><span class="n">${n.toLocaleString()}</span>${i ? `<span class="p">${pct(n, steps[i - 1][1])}%</span>` : '<span class="p"></span>'}<span class="bar" style="width:${pct(n, steps[0][1] || 1)}%"></span></li>`).join('')}</ol>
          <p class="sub">Each % is the share who made it from the step above.</p></section>
        <section class="an-card"><h2 class="label">Sales · same ${d.days} days</h2>
          <dl class="an-sales"><div><dt>Sales, all channels</dt><dd>${paidRows.length}</dd></div><div><dt>Revenue</dt><dd>${money(revenue, true)}</dd></div>
            <div><dt>Avg. order</dt><dd>${paidRows.length ? money(revenue / paidRows.length, true) : '—'}</dd></div><div><dt>Started, not paid</dt><dd>${unpaidNew}</dd></div></dl>
          <p class="sub">Commissions from Stripe plus sales logged on Channels. Reach to sale: ${reachTot ? (Math.round((paidRows.length / reachTot) * 1000) / 10) : 0}%.</p></section>
        <section class="an-card"><h2 class="label">Reach · every source</h2><p class="an-reach"><b>${reachTot.toLocaleString()}</b> <span class="sub" style="display:inline">people reached in ${d.days} days</span></p>
          <ol class="an-list">${reachRows.map((r) => `<li><span class="k">${esc(r.x)}</span><span class="n">${r.y.toLocaleString()}</span><span class="bar" style="width:${pct(r.y, reachTot)}%"></span></li>`).join('')}</ol>
          <p class="sub">${reachRows.length > 1 ? 'Channel views come from Channels (logged weekly or synced).' : 'Log Etsy, eBay and Marketplace views on <a href="#money/channels">Channels</a> and they add in here.'}</p></section>
        ${list('Top pages', d.pages || [])}
        ${list('Where visitors come from', d.sources || [], (x) => esc(x || 'Direct'), 'No referring sites yet: visits so far are direct.')}
        ${list('Channels', d.channels || [], (x) => esc(chan[x] || x))}
        ${list('Clicks & actions', (d.events || []).filter((e) => EVENT_LABEL[e.x]), (x) => esc(EVENT_LABEL[x] || x))}
        ${list('Devices', d.devices || [], (x) => esc(String(x).replace(/^\w/, (m) => m.toUpperCase())))}
        ${list('Countries', d.countries || [], (x) => esc(x))}
      </div>
      <p class="sub">Live from Umami${AN.error ? ` · last refresh failed: ${esc(AN.error)}` : ''}. <button class="lab-link" type="button" id="an-retry">Refresh</button></p>`;
    bindAn();
  }
  function bindAn() {
    $$('[data-days]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); AN.days = Number(a.dataset.days); pageAnalytics(); }));
    const r = $('#an-retry'); if (r) r.addEventListener('click', () => { delete AN.data[AN.days]; AN.error = ''; pageAnalytics(); });
    const rs = $('#an-reset'), ask = $('.an-reset-ask');
    if (rs) {
      rs.addEventListener('click', () => { rs.hidden = true; ask.hidden = false; });
      $('#an-reset-no').addEventListener('click', () => { rs.hidden = false; ask.hidden = true; });
      $('#an-reset-yes').addEventListener('click', async () => {
        const now = new Date().toISOString();
        if (!DEMO) {
          const { data, error } = await db.from('lab_settings').update({ funnel_from: now }).eq('id', 1).select().single();
          if (error) { toast('Couldn’t reset: ' + error.message); return; }
          state.settings = data;
        } else state.settings.funnel_from = now;
        AN.data = {}; pageAnalytics(); toast('Funnels reset. Counting from now.');
      });
    }
  }

  /* ==========================================================================
     SELLING CHANNELS (Money → Channels): sales from everywhere, where each piece
     is listed, listing kits, and channel views so traffic totals show every source.
     Tables: sales, listings, channel_stats (migration 20261209). Paid commissions stay
     on specimens and count as Website sales; they're never copied into `sales`.
     ========================================================================== */
  const CH = [
    // key, label, short, default fees: % of (price + shipping), fixed per order, minimum
    ['site', 'Website', 'Website', { pct: 2.9, fixed: 0.30 }],
    ['etsy', 'Etsy', 'Etsy', { pct: 9.5, fixed: 0.45 }],
    ['ebay', 'eBay', 'eBay', { pct: 13.6, fixed: 0.40 }],
    ['fb', 'Facebook Marketplace', 'Marketplace', { pct: 10, fixed: 0, min: 0.80 }],
    ['in_person', 'In person', 'In person', { pct: 0, fixed: 0 }],
    ['other', 'Other', 'Other', { pct: 0, fixed: 0 }]
  ];
  const CH_LABEL = { ...Object.fromEntries(CH.map((c) => [c[0], c[1]])), untagged: 'Not tagged' };
  const CH_SHORT = { ...Object.fromEntries(CH.map((c) => [c[0], c[2]])), untagged: 'Not tagged' };
  const FEE_NOTE = { site: 'Stripe card fee', etsy: '6.5% transaction + 3% + 25¢ processing + 20¢ listing', ebay: '13.6% final value + 40¢ per order (most categories)',
                     fb: 'Shipped orders only; local pickup is free', in_person: 'Cash, Venmo: nothing taken', other: '' };
  const LISTABLE = ['site', 'etsy', 'ebay', 'fb'];
  const VIEW_CH = ['etsy', 'ebay', 'fb'];
  const chan = { days: 30 };
  function feeRule(ch) { const d = (CH.find((c) => c[0] === ch) || CH[5])[3]; const o = (state.settings.channel_fees || {})[ch] || {}; return { ...d, ...o }; }
  function feeFor(ch, price, ship, local) {
    if (local || !Number(price)) return 0;
    const r = feeRule(ch); let f = (Number(price) + Number(ship || 0)) * Number(r.pct || 0) / 100 + Number(r.fixed || 0);
    if (r.min && f < r.min) f = Number(r.min);
    return Math.round(f * 100) / 100;
  }
  /* list price on a channel that keeps the same take-home as the website price */
  function priceFor(ch, target, ship = 0) { const r = feeRule(ch); const p = (target + Number(r.fixed || 0) + ship * Number(r.pct || 0) / 100) / (1 - Number(r.pct || 0) / 100); return Math.ceil(p / 5) * 5; }
  const pieceName = (x) => (x.num ? 'Nº ' + x.num + ' · ' : '') + x.device;
  /* every sale in one shape: the sales table + paid commissions + archive pieces marked sold before channels existed */
  function allSales() {
    const out = state.sales.map((s) => { const x = s.specimen_id ? byId(s.specimen_id) : null;
      return { id: s.id, row: s, channel: s.channel, date: s.sold_on, name: x ? pieceName(x) : (s.item || 'Sale'), specimen: x, kind: 'sale',
        gross: Number(s.price || 0) + Number(s.shipping_charged || 0), fees: Number(s.fees || 0), shipCost: Number(s.ship_cost || 0) }; });
    const linked = new Set(state.sales.map((s) => s.specimen_id).filter(Boolean));
    state.specimens.forEach((x) => {
      if (!isArchive(x) && Number(x.paid) > 0 && x.accepted_on) out.push({ id: 'c-' + x.id, channel: 'site', date: x.accepted_on, name: pieceName(x), note: isReq(x) ? 'Commission' : 'Submission', specimen: x, kind: 'commission',
        gross: Number(x.paid), fees: feeFor('site', Number(x.paid), 0), shipCost: Number(x.ship_cost || 0) });
      if (isArchive(x) && x.sale_status === 'sold' && !linked.has(x.id) && x.sold_price != null) out.push({ id: 'a-' + x.id, channel: 'untagged', date: x.sold_on || '', name: pieceName(x), specimen: x, kind: 'piece',
        gross: Number(x.sold_price) + Number(x.ship_charged || 0), fees: econ(x).fees, shipCost: Number(x.ship_cost || 0) });
    });
    out.forEach((s) => { s.net = s.gross - s.fees - s.shipCost; });
    return out.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }
  const isoDaysAgo = (n) => { const d = new Date(today() + 'T12:00:00'); d.setDate(d.getDate() - n + 1); return d.toISOString().slice(0, 10); };
  const salesSince = (from) => allSales().filter((s) => s.date && s.date >= from);
  /* views logged for each channel, prorated into the last `days` days */
  function channelViews(days) {
    const end = Date.parse(today() + 'T23:59:59'), start = end - days * 864e5, by = {};
    state.channelStats.forEach((r) => {
      const a = Date.parse(r.period_start + 'T00:00:00'), b = Date.parse(r.period_end + 'T23:59:59');
      const ov = Math.max(0, Math.min(b, end) - Math.max(a, start)); if (!ov) return;
      by[r.channel] = (by[r.channel] || 0) + Math.round(Number(r.views || 0) * ov / Math.max(1, b - a));
    });
    return by;
  }
  const listingsFor = (id) => state.listings.filter((l) => l.specimen_id === id);
  /* a piece sold on one channel but still live on another: take it down so it can't sell twice */
  const delistTodo = () => state.listings.filter((l) => l.status === 'active' && l.channel !== 'site' && (byId(l.specimen_id) || {}).sale_status === 'sold')
    .map((l) => ({ l, x: byId(l.specimen_id) }));
  async function setListing(l, patch) {
    const { data, error } = await db.from('listings').update(patch).eq('id', l.id).select().single();
    if (fail(error)) return;
    Object.assign(l, data || patch); render();
  }

  /* ---------- quick sale: two taps and a price ---------- */
  let lastChannel = (() => { try { return localStorage.getItem('lab.channel') || 'etsy'; } catch (e) { return 'etsy'; } })();
  function openSale(pre = {}) {
    const s = pre.row || {}, editing = !!s.id;
    let ch = s.channel || pre.channel || lastChannel, feeTouched = editing;
    const pieces = archive().filter((x) => x.sale_status !== 'sold' || x.id === s.specimen_id || x.id === pre.specimen_id)
      .sort((a, b) => (a.sale_status === 'available' ? 0 : 1) - (b.sale_status === 'available' ? 0 : 1) || String(a.num || '').localeCompare(String(b.num || '')));
    const sel = s.specimen_id || pre.specimen_id || (s.id && !s.specimen_id ? '__other' : (pieces.find((x) => x.sale_status === 'available') || pieces[0] || {}).id || '__other');
    const v = (n) => (n == null ? '' : n);
    $('#drawer-title').textContent = editing ? 'Edit sale' : 'Log a sale';
    saveLabel(editing ? 'Save' : 'Log sale');
    $('#drawer-delete').hidden = !editing;
    $('#drawer-fields').innerHTML = `
      <div class="field full"><span class="label">Sold on</span><div class="ch-pick" role="radiogroup" aria-label="Channel">${CH.map(([k, , sh]) => `<button type="button" role="radio" data-ch="${k}" aria-checked="${k === ch}">${sh}</button>`).join('')}</div></div>
      <label class="field full"><span class="label">Piece</span><select id="sl-piece">${pieces.map((x) => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc(pieceName(x))}${x.sale_status === 'available' ? '' : ' · ' + esc(SALE_LABEL[x.sale_status] || '')}</option>`).join('')}<option value="__other" ${sel === '__other' ? 'selected' : ''}>Something else…</option></select></label>
      <label class="field full" id="sl-item-wrap" ${sel === '__other' ? '' : 'hidden'}><span class="label">What sold</span><input id="sl-item" value="${esc(s.item || '')}" placeholder="Spare parts lot, print, sticker…"></label>
      <label class="field"><span class="label">Sold for</span><input id="sl-price" type="number" step="0.01" inputmode="decimal" required value="${v(s.price ?? pre.price)}"></label>
      <label class="field"><span class="label">Shipping they paid</span><input id="sl-ship" type="number" step="0.01" inputmode="decimal" value="${v(s.shipping_charged) || ''}" placeholder="0"></label>
      <label class="field"><span class="label">Fees <span class="sl-auto" id="sl-auto-note">auto</span></span><input id="sl-fees" type="number" step="0.01" inputmode="decimal" value="${v(s.fees)}"></label>
      <label class="field"><span class="label">Your shipping cost</span><input id="sl-shipcost" type="number" step="0.01" inputmode="decimal" value="${v(s.ship_cost) || ''}" placeholder="0"></label>
      <label class="field check full" id="sl-local-wrap"><input type="checkbox" id="sl-local"><span>Picked up in person (no fee)</span></label>
      <label class="field"><span class="label">Date</span><input id="sl-date" type="date" value="${s.sold_on || today()}"></label>
      <label class="field"><span class="label">Order Nº <span class="sub" style="display:inline;margin:0">optional</span></span><input id="sl-ref" value="${esc(s.order_ref || '')}"></label>
      <label class="field full"><span class="label">Buyer <span class="sub" style="display:inline;margin:0">optional</span></span><input id="sl-buyer" value="${esc(s.buyer || '')}"></label>
      <div class="sl-sum full" id="sl-sum" aria-live="polite"></div>`;
    const num = (id) => Number($(id).value || 0);
    const draw = () => {
      $$('[data-ch]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.ch === ch)));
      $('#sl-local-wrap').hidden = ch !== 'fb';
      const pid = $('#sl-piece').value; $('#sl-item-wrap').hidden = pid !== '__other';
      const local = ch === 'fb' && $('#sl-local').checked;
      if (!feeTouched) $('#sl-fees').value = feeFor(ch, num('#sl-price'), num('#sl-ship'), local) || '';
      $('#sl-auto-note').textContent = feeTouched ? 'edited · tap for auto' : 'auto';
      const gross = num('#sl-price') + num('#sl-ship'), net = gross - num('#sl-fees') - num('#sl-shipcost');
      const x = pid !== '__other' ? byId(pid) : null; let profit = '';
      if (x && num('#sl-price')) { const e = econ(x); const made = e.device + e.materials + e.labor + e.overhead; profit = `<span>Profit after the piece’s costs <b class="${net - made < 0 ? 'neg' : ''}">${money(net - made, true)}</b></span>`; }
      const others = x ? listingsFor(x.id).filter((l) => l.status === 'active' && l.channel !== ch && l.channel !== 'site') : [];
      const rule = feeRule(ch), ruleTxt = local ? 'picked up: no fee' : rule.pct || rule.fixed ? `${CH_SHORT[ch]}: ${rule.pct}%${rule.fixed ? ' + ' + money(rule.fixed, true) : ''}` : 'no fee';
      $('#sl-sum').innerHTML = `<span class="sl-keep">You keep <b>${money(net, true)}</b></span><span>Fees ${money(num('#sl-fees'), true)} · ${esc(ruleTxt)}</span>${profit}${others.length ? `<span class="sl-warn">Still listed on ${others.map((l) => CH_SHORT[l.channel]).join(', ')}: you’ll get a reminder to take ${others.length > 1 ? 'them' : 'it'} down.</span>` : ''}`;
    };
    $('#sl-piece').addEventListener('change', () => { const x = byId($('#sl-piece').value); if (x && !$('#sl-price').value) { const l = listingsFor(x.id).find((q) => q.channel === ch && q.price); $('#sl-price').value = l ? l.price : (x.list_price || ''); } draw(); });
    $$('[data-ch]').forEach((b) => b.addEventListener('click', () => { ch = b.dataset.ch; draw(); }));
    ['#sl-price', '#sl-ship', '#sl-shipcost'].forEach((id) => $(id).addEventListener('input', draw));
    $('#sl-local').addEventListener('change', draw);
    $('#sl-fees').addEventListener('input', () => { feeTouched = true; draw(); });
    $('#sl-auto-note').addEventListener('click', () => { feeTouched = false; draw(); });
    if (!s.id && !$('#sl-price').value) { const x = byId(sel); if (x) $('#sl-price').value = x.list_price || ''; }
    draw();
    current = {
      onSubmit: async () => {
        const pid = $('#sl-piece').value, specimen_id = pid === '__other' ? null : pid;
        const row = { channel: ch, specimen_id, item: specimen_id ? null : ($('#sl-item').value.trim() || 'Sale'), sold_on: $('#sl-date').value || today(),
          price: num('#sl-price'), shipping_charged: num('#sl-ship'), fees: num('#sl-fees'), ship_cost: num('#sl-shipcost'),
          buyer: $('#sl-buyer').value.trim() || null, order_ref: $('#sl-ref').value.trim() || null };
        const { data, error } = await (editing ? db.from('sales').update(row).eq('id', s.id).select().single() : db.from('sales').insert(row).select().single());
        if (fail(error)) return false;
        const i = state.sales.findIndex((r) => r.id === data.id); if (i >= 0) state.sales[i] = data; else state.sales.unshift(data);
        lastChannel = ch; try { localStorage.setItem('lab.channel', ch); } catch (e) { /* private mode */ }
        let others = [];
        if (specimen_id) {
          const x = byId(specimen_id);
          const patch = { sale_status: 'sold', sold_price: row.price, sold_on: row.sold_on, ship_charged: row.shipping_charged, ship_cost: row.ship_cost, buyer: row.buyer || x.buyer || null };
          const r = await db.from('specimens').update(patch).eq('id', specimen_id).select().single();
          if (!r.error && r.data) Object.assign(x, r.data);
          const here = listingsFor(specimen_id).find((l) => l.channel === ch && l.status === 'active');
          if (here) { await db.from('listings').update({ status: 'sold' }).eq('id', here.id); here.status = 'sold'; }
          others = listingsFor(specimen_id).filter((l) => l.status === 'active' && l.channel !== 'site');
          const siteL = listingsFor(specimen_id).find((l) => l.channel === 'site' && l.status === 'active');
          if (siteL) { await db.from('listings').update({ status: 'sold' }).eq('id', siteL.id); siteL.status = 'sold'; }
        }
        const net = row.price + row.shipping_charged - row.fees - row.ship_cost;
        toast(`${editing ? 'Sale updated' : 'Sale logged'} · you keep ${money(net, true)}${others.length ? ` · take it down on ${others.map((l) => CH_SHORT[l.channel]).join(', ')}` : ''}`);
        return true;
      },
      onDelete: editing ? async () => {
        const { error } = await db.from('sales').delete().eq('id', s.id);
        if (fail(error)) return false;
        state.sales = state.sales.filter((r) => r.id !== s.id);
        if (s.specimen_id && !state.sales.some((r) => r.specimen_id === s.specimen_id)) {
          const x = byId(s.specimen_id);
          if (x && x.sale_status === 'sold') { const r = await db.from('specimens').update({ sale_status: 'available', sold_price: null, sold_on: null }).eq('id', x.id).select().single(); if (!r.error && r.data) Object.assign(x, r.data); }
          for (const l of listingsFor(s.specimen_id).filter((q) => q.status === 'sold')) { await db.from('listings').update({ status: 'active' }).eq('id', l.id); l.status = 'active'; }
        }
        toast('Sale removed.'); return true;
      } : null
    };
    dr.classList.add('open'); dr.setAttribute('aria-hidden', 'false');
    setTimeout(() => $('#sl-price').focus(), 60);
  }

  /* ---------- listing kit: copy-ready titles, descriptions, tags and pricing per channel ---------- */
  const clip = (t, n) => { t = String(t).replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; const c = t.slice(0, n + 1); const sp = c.lastIndexOf(' '); return (sp > n * 0.6 ? c.slice(0, sp) : t.slice(0, n)).replace(/[\s·,–-]+$/, ''); };
  const LIMIT = { etsy: 140, ebay: 80, fb: 100, site: 120 };
  function kitFor(x, ch) {
    const words = (t) => new Set(String(t || '').toLowerCase().match(/[a-z0-9]{3,}/g) || []);
    const mine = words(x.device);
    const cand = (window.SPECIMENS || []).find((p) => p.num && p.num === x.num);
    const pub = cand && [...words(cand.name + ' ' + cand.device)].some((w) => mine.has(w)) ? cand : {};   // only when it's really the same piece
    const name = pub.name || x.device, device = pub.device || x.device, year = pub.issued || x.device_year || '';
    const size = pub.size || '11 × 14 in · white wood', ed = pub.edition || x.edition || '1 of 1', parts = pub.parts || [];
    const sz = (size.split('·')[0] || '').replace(/\s*in\b/, '').replace(/\s*×\s*/, 'x').trim() + ' in';
    const n = x.num ? `Specimen Nº ${x.num}` : 'Techsidermy specimen';
    const [dims, mat] = size.split('·').map((t) => t.trim());
    const box = `${mat || 'white wood'} shadowbox (${dims})`;
    const same = device.toLowerCase().replace(/[^a-z0-9]/g, '') === String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
    const devTxt = same ? '' : device;
    const link = `https://techsidermy.store/${x.num ? 'specimen-' + x.num : 'archive'}?utm_source=${ch === 'fb' ? 'facebook' : ch}&utm_medium=listing&utm_campaign=${x.num || 'archive'}`;
    const title = {
      etsy: `${name} Framed Teardown Art · ${devTxt ? devTxt + ' ' : ''}Deconstructed in a ${sz} Shadowbox · ${n} · ${ed}`,
      ebay: `Framed ${name} Teardown Shadowbox Art ${sz.replace(' in', '')}${devTxt ? ' Deconstructed ' + devTxt : ' Deconstructed'} ${year}`,
      fb: `${name}: framed teardown art (${sz} shadowbox)`,
      site: `${name} · ${n}`
    }[ch];
    const body = [
      `${name}. ${n}, ${ed}.`, '',
      pub.summary || `A ${device} taken apart by hand and mounted component by component in a ${box}.`, '',
      'What you get',
      `· The complete ${device}${year ? ` (${year})` : ''}, dissected and mounted at 1:1`,
      `· ${parts.length ? parts.length + ' components' : 'Every major component'}, set over a printed blueprint plate`,
      `· ${box[0].toUpperCase() + box.slice(1)}, ready to hang`,
      `· Numbered and signed: ${n}, ${ed}`,
      ...(parts.length ? ['', 'Components: ' + parts.join(', ') + '.'] : []),
      '', 'Returns accepted within 7 days of delivery; buyer pays return shipping.',
      ...(ch === 'fb' ? ['', 'More photos and the full story: ' + link] : []),
      '', 'Made in Arizona by Techsidermy · Specimens of obsolete technology.'
    ].join('\n');
    const raw = [name, 'teardown art', 'framed electronics', 'shadowbox art', 'tech wall art', 'deconstructed art', 'exploded view art', 'retro tech gift', 'geek decor',
      'vintage electronics', 'circuit board art', 'office wall art', 'engineer gift', 'gamer gift', 'nostalgia gift'];
    const tags = [...new Set(raw.map((t) => String(t).toLowerCase().replace(/[^a-z0-9 ]/g, '').trim()).filter((t) => t && t.length <= 20))].slice(0, 13);
    return { title: clip(title, LIMIT[ch] || 120), body, tags, link, images: (pub.images || []).map((i) => i.src) };
  }
  function openListing(x, ch) {
    const l = listingsFor(x.id).find((q) => q.channel === ch);
    const k = kitFor(x, ch);
    const sitePrice = Number(x.list_price || 0), keep = sitePrice ? sitePrice - feeFor('site', sitePrice, 0) : 0;
    const suggest = ch === 'site' ? sitePrice : (keep ? priceFor(ch, keep) : '');
    $('#drawer-title').textContent = `${l && l.status === 'active' ? 'Listed on' : 'List on'} ${CH_LABEL[ch]} · ${x.num ? 'Nº ' + x.num : x.device}`;
    $('#drawer-delete').hidden = true;
    const copy = (id, label, val, extra = '') => `<div class="kit-row full"><div class="kit-h"><span class="label">${label}</span>${extra}<button type="button" class="lab-link kit-copy" data-copy="${id}">Copy</button></div>
      <textarea id="${id}" rows="${val.split('\n').length > 2 ? 9 : 2}" readonly>${esc(val)}</textarea></div>`;
    $('#drawer-fields').innerHTML = `
      ${ch !== 'site' ? `<div class="kit-price full"><span class="label">Price</span>
        ${keep ? `<p>Your site price ${money(sitePrice, true)} keeps you <b>${money(keep, true)}</b>. To keep the same on ${CH_SHORT[ch]}, list at <b>${money(suggest, true)}</b> <span class="sub" style="display:inline;margin:0">(fees about ${money(feeFor(ch, suggest, 0), true)})</span>.</p>` : '<p class="sub">Set a list price on the piece first and this suggests a matching price for each channel.</p>'}</div>` : ''}
      ${copy('kit-title', 'Title', k.title, `<span class="kit-n">${k.title.length}/${LIMIT[ch] || 120}</span>`)}
      ${copy('kit-body', 'Description', k.body)}
      ${ch === 'etsy' ? copy('kit-tags', 'Tags (13)', k.tags.join(', ')) : ''}
      ${ch === 'fb' ? copy('kit-link', 'Tracked link (shows as Facebook in Analytics)', k.link) : ''}
      ${['etsy', 'ebay'].includes(ch) ? `<p class="sub full">${CH_SHORT[ch]} doesn’t allow links that send buyers off its site, so this one is tracked by its own views. Log them on Channels, or they’ll sync once the shop is connected.</p>` : ''}
      ${k.images.length ? `<div class="kit-row full"><span class="label">Photos</span><div class="kit-imgs">${k.images.map((s) => `<a href="${esc(s)}" target="_blank" rel="noopener" download><img src="${esc(s)}" alt=""></a>`).join('')}</div><span class="sub">Tap a photo to open it full size and save it.</span></div>` : ''}
      <label class="field"><span class="label">Listed at</span><input id="ls-price" type="number" step="0.01" inputmode="decimal" value="${esc(l ? l.price ?? '' : suggest)}"></label>
      <label class="field"><span class="label">Listing link</span><input id="ls-url" type="url" placeholder="Paste once it’s live" value="${esc(l ? l.url || '' : '')}"></label>
      ${l && l.status === 'active' ? `<div class="kit-acts full"><button type="button" class="btn btn--sm btn--ghost" id="ls-sold">Sold here →</button><button type="button" class="lab-link" id="ls-down">Taken down</button></div>` : ''}`;
    saveLabel(l && l.status === 'active' ? 'Save' : 'Mark as listed');
    $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
      const t = $('#' + b.dataset.copy); try { await navigator.clipboard.writeText(t.value); } catch (e) { t.select(); document.execCommand('copy'); }
      b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1400);
    }));
    current = {
      onSubmit: async () => {
        const row = { specimen_id: x.id, channel: ch, price: $('#ls-price').value === '' ? null : Number($('#ls-price').value), url: $('#ls-url').value.trim() || null, status: 'active' };
        const { data, error } = l ? await db.from('listings').update(row).eq('id', l.id).select().single()
                                  : await db.from('listings').upsert({ ...row, listed_on: today() }, { onConflict: 'specimen_id,channel' }).select().single();
        if (fail(error)) return false;
        const i = state.listings.findIndex((q) => q.id === data.id); if (i >= 0) state.listings[i] = data; else state.listings.push(data);
        if (x.sale_status === 'not_listed') { const r = await db.from('specimens').update({ sale_status: 'available', listed_on: x.listed_on || today() }).eq('id', x.id).select().single(); if (!r.error && r.data) Object.assign(x, r.data); }
        toast(l ? 'Listing saved.' : `Marked as listed on ${CH_SHORT[ch]}.`); return true;
      }
    };
    const sold = $('#ls-sold'); if (sold) sold.addEventListener('click', () => openSale({ specimen_id: x.id, channel: ch, price: l.price }));
    const down = $('#ls-down'); if (down) down.addEventListener('click', async () => { await setListing(l, { status: 'removed' }); close(); });
    dr.classList.add('open'); dr.setAttribute('aria-hidden', 'false');
  }

  /* ---------- the page ---------- */
  function pageChannels() {
    const days = chan.days, from = days === 365 ? new Date().getFullYear() + '-01-01' : isoDaysAgo(days);
    const S = salesSince(from), V = channelViews(days === 365 ? Math.ceil((Date.now() - Date.parse(from)) / 864e5) : days);
    const site = AN.data[days] && AN.data[days].stats; if (!site && [7, 30, 90].includes(days) && !AN.loading && !AN.error) setTimeout(() => loadAnalytics(days), 0);
    const sum = (arr, k) => arr.reduce((a, s) => a + s[k], 0);
    const gross = sum(S, 'gross'), fees = sum(S, 'fees'), net = sum(S, 'net');
    const keys = [...CH.map((c) => c[0]), ...(S.some((s) => s.channel === 'untagged') ? ['untagged'] : [])];
    const views = (k) => (k === 'site' ? (site ? site.visitors : null) : (V[k] ?? null));
    const totalViews = (site ? site.visitors : 0) + VIEW_CH.reduce((a, k) => a + (V[k] || 0), 0);
    const cards = keys.map((k) => {
      const s = S.filter((x) => x.channel === k), vw = views(k), act = state.listings.filter((l) => l.channel === k && l.status === 'active').length;
      if (!s.length && !act && !vw && !LISTABLE.includes(k)) return '';
      return `<section class="ch-card"><div class="ch-card-h"><h2>${esc(CH_LABEL[k])}</h2>${act ? `<span class="tag">${act} listed</span>` : ''}</div>
        <dl><div><dt>Sales</dt><dd>${s.length}</dd></div><div><dt>Revenue</dt><dd>${money(sum(s, 'gross'))}</dd></div>
        <div><dt>Fees</dt><dd>${money(sum(s, 'fees'))}</dd></div><div><dt>You kept</dt><dd>${money(sum(s, 'net'))}</dd></div>
        <div><dt>${k === 'site' ? 'Visitors' : 'Views'}</dt><dd>${vw == null ? '—' : vw.toLocaleString()}</dd></div><div><dt>Views → sale</dt><dd>${vw ? (Math.round((s.length / vw) * 1000) / 10) + '%' : '—'}</dd></div></dl></section>`;
    }).join('');
    const avail = archive().filter((x) => ['available', 'reserved', 'not_listed'].includes(x.sale_status));
    const lastLog = (k) => state.channelStats.filter((r) => r.channel === k).sort((a, b) => b.period_end.localeCompare(a.period_end))[0];
    const segs = [[30, '30 days'], [90, '90 days'], [365, 'This year']].map(([n, l]) => `<a href="#money/channels" data-cdays="${n}" role="tab" aria-selected="${n === days}">${l}</a>`).join('');
    $('#view').innerHTML = `
      ${head('Selling', 'Channels', `<div class="an-head"><div class="seg" role="tablist">${segs}</div><button class="btn btn--sm" type="button" id="ch-sale">+ Log a sale</button></div>`)}
      ${state.channelsMissing ? '<p class="lab-error" style="display:block">Run the channels migration in Supabase (supabase/migrations/20261209000000_channels.sql) to start logging sales and listings.</p>' : ''}
      <dl class="books an-kpis">
        <div><dt class="label">Sales</dt><dd>${S.length}</dd></div>
        <div><dt class="label">Revenue</dt><dd>${money(gross, true)}</dd></div>
        <div><dt class="label">Fees</dt><dd>${money(fees, true)}</dd></div>
        <div><dt class="label">You kept</dt><dd>${money(net, true)}</dd></div>
      </dl>
      <p class="sub an-note">Every channel together: commissions and shop sales on the website, plus anything logged from Etsy, eBay, Marketplace or in person. Reach this period: <b>${totalViews.toLocaleString()}</b> (website visitors + channel views).</p>
      <div class="ch-grid">${cards}</div>

      <section class="an-card ch-views"><div class="an-chart-head"><h2 class="label">Log channel views</h2><span class="sub" style="margin:0">Weekly is plenty. Etsy and eBay fill this in by themselves once connected.</span></div>
        <form id="views-form" class="views-form">${VIEW_CH.map((k) => { const ll = lastLog(k); return `<div class="vf-row"><b>${CH_SHORT[k]}</b>
          <label><span class="sub">Views, last 7 days</span><input type="number" min="0" inputmode="numeric" class="vf-in" data-views="${k}" placeholder="0"></label>
          <label><span class="sub">${k === 'ebay' ? 'Watchers' : k === 'fb' ? 'Saves' : 'Favorites'}</span><input type="number" min="0" inputmode="numeric" class="vf-in" data-favs="${k}" placeholder="0"></label>
          <span class="sub vf-last">${ll ? `Last: ${fmtDate(ll.period_end)} · ${Number(ll.views).toLocaleString()} views` : 'Nothing logged yet'}</span></div>`; }).join('')}
          <button class="btn btn--sm" type="submit">Save views</button></form></section>

      <section class="due-group"><h2 class="label">Where pieces are listed</h2>
        ${avail.length ? `<div class="table-wrap"><table class="ledger ch-list"><thead><tr><th>Piece</th><th class="r">Site price</th>${LISTABLE.map((k) => `<th>${CH_SHORT[k]}</th>`).join('')}</tr></thead>
          <tbody>${avail.map((x) => `<tr><td><b>${esc(pieceName(x))}</b><span class="sub">${esc(SALE_LABEL[x.sale_status])}</span></td><td class="r">${x.list_price ? money(x.list_price, true) : '—'}</td>
            ${LISTABLE.map((k) => { const l = listingsFor(x.id).find((q) => q.channel === k); const on = l && l.status === 'active';
              return `<td><button type="button" class="ch-chip ${on ? 'on' : ''}" data-list="${x.id}" data-lch="${k}">${on ? (l.price ? money(l.price) : 'Listed') : l && l.status === 'removed' ? 'Relist' : 'List it'}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`
          : '<p class="empty">No pieces for sale yet. Add archive pieces under Money → Archive pricing.</p>'}
        <p class="sub">“List it” opens a listing kit: a title, description and tags written for that channel, a price that keeps the same take-home after its fees, and the photos.</p></section>

      <section class="due-group"><h2 class="label">Sales</h2>
        ${S.length ? `<div class="table-wrap"><table class="ledger ch-sales"><thead><tr><th>Date</th><th>What</th><th>Channel</th><th class="r">Sold for</th><th class="r">Fees</th><th class="r">You kept</th></tr></thead>
          <tbody>${S.map((s) => `<tr data-sale="${s.id}"><td>${s.date ? fmtDate(s.date) : '—'}</td><td><b>${esc(s.name)}</b>${s.note ? `<span class="sub">${esc(s.note)}</span>` : ''}</td>
            <td><span class="tag ch-${s.channel}">${esc(CH_SHORT[s.channel])}</span></td><td class="r">${money(s.gross, true)}</td><td class="r">${money(s.fees, true)}</td><td class="r">${money(s.net, true)}</td></tr>`).join('')}</tbody></table></div>`
          : '<p class="empty">No sales in this period yet. Tap “+ Log a sale” the moment something sells anywhere.</p>'}</section>

      <details class="drawer-sec cost-settings"><summary><span class="label">Channel fees</span><span class="sec-note">Used to fill in fees automatically and to suggest prices. Check them against each site now and then.</span></summary>
        <form class="sec-body settings-form" id="fees-form"><div class="fields">${CH.filter((c) => c[0] !== 'other').map(([k, l]) => { const r = feeRule(k); return `<div class="field"><span class="label">${l}</span>
          <div class="fee-pair"><input type="number" step="0.01" inputmode="decimal" data-fpct="${k}" value="${r.pct}" aria-label="${l} percent"><span>% +</span><input type="number" step="0.01" inputmode="decimal" data-ffix="${k}" value="${r.fixed}" aria-label="${l} per order"><span>per order</span></div>
          <span class="sub">${esc(FEE_NOTE[k] || '')}</span></div>`; }).join('')}</div><button class="btn btn--sm" type="submit">Save fees</button></form></details>`;

    $('#ch-sale').addEventListener('click', () => openSale());
    $$('[data-cdays]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); chan.days = Number(a.dataset.cdays); pageChannels(); bindCommon(); }));
    $$('[data-list]').forEach((b) => b.addEventListener('click', () => openListing(byId(b.dataset.list), b.dataset.lch)));
    $$('[data-sale]').forEach((tr) => tr.addEventListener('click', () => {
      const s = allSales().find((q) => q.id === tr.dataset.sale); if (!s) return;
      if (s.kind === 'sale') openSale({ row: s.row });
      else if (s.kind === 'commission') edit(s.specimen.id);
      else openSale({ specimen_id: s.specimen.id, price: s.specimen.sold_price });   // tag an old sale with its channel
    }));
    $('#views-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const rows = VIEW_CH.map((k) => ({ channel: k, views: Number($(`[data-views="${k}"]`).value || 0), favorites: Number($(`[data-favs="${k}"]`).value || 0) }))
        .filter((r) => r.views || r.favorites).map((r) => ({ ...r, period_start: isoDaysAgo(7), period_end: today() }));
      if (!rows.length) return toast('Enter at least one number.');
      const { data, error } = await db.from('channel_stats').insert(rows).select();
      if (fail(error)) return;
      state.channelStats.push(...(Array.isArray(data) ? data : [data])); toast('Views saved.'); render();
    });
    $('#fees-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const cf = {}; CH.forEach(([k]) => { const p = $(`[data-fpct="${k}"]`), f = $(`[data-ffix="${k}"]`); if (p) cf[k] = { ...feeRule(k), pct: Number(p.value || 0), fixed: Number(f.value || 0) }; });
      const { data, error } = await db.from('lab_settings').update({ channel_fees: cf }).eq('id', 1).select().single();
      if (fail(error)) return;
      state.settings = data || { ...state.settings, channel_fees: cf }; toast('Fees saved.'); render();
    });
  }

  /* ---------- PARTS ---------- */
  /* ---------- essentials supplies list (Dec 2026) ----------
     Applying it updates matching rows by name (keeps "bought" ticks), adds what's missing,
     and clears anything not on the list that isn't ticked bought. */
  const REFINED_PARTS = [
    { section: 'Teardown', item: 'Precision driver + bits', pick: 'iFixit Mako, 64 bits incl. Tri-wing and 3.8 / 4.5mm Gamebit. Lid doubles as the parts tray.', price: 40.00, url: null, sort: 10 },
    { section: 'Teardown', item: 'iOpener toolkit', from: 'Spudgers + pry tools', pick: 'Heat pad for glued phones, plus opening picks, spudger, suction handle and tweezers.', price: 24.95, url: 'https://www.ifixit.com/products/iopener', sort: 20 },
    { section: 'Teardown', item: 'Measuring mat (photo grid)', from: 'Magnetic project mat', pick: 'Fiskars 18×24 self-healing mat, gray, 1" grid both sides. Lay parts flat and shoot straight overhead: the grid gives true scale for building blueprints from the photo.', price: 18.37, url: 'https://www.walmart.com/ip/Fiskars-18-x-24-Self-Healing-Double-Sided-Cutting-Mat-Gray/5176689430', sort: 30 },
    { section: 'Teardown', item: 'Isopropyl alcohol 99%', pick: 'ForPro 99% IPA, 32 oz', price: 9.99, url: 'https://www.walmart.com/c/kp/ipa-for-cleaning', sort: 40 },
    { section: 'Teardown', item: 'Kapton tape', pick: 'Cover battery terminals before a battery goes on a plate', price: null, url: null, sort: 45 },
    { section: 'Plate', item: '1:1 fit-test print', pick: 'Staples 18×24 B&W, same day. Dry-fit the layout before ordering the plate.', per_piece: true, price: 2.50, url: null, sort: 50 },
    { section: 'Plate', item: 'Plate print on 2mm styrene', pick: 'Bay Photo 11×14 Lustre + 2mm white styrene mount', per_piece: true, price: 15.55, url: 'https://bayphoto.com/prints/photographic-prints', sort: 52 },
    { section: 'Plate', item: 'Tempered hardboard', pick: '1/8" × 2×4 ft panel, cuts 6 plates', price: 14.57, url: 'https://homedepot.com/p/1-8-in-x-2-ft-x-4-ft-Hardboard-Tempered-7005015/203444173', sort: 60 },
    { section: 'Plate', item: 'Sheet adhesive', pick: 'Plate print → hardboard. Pressure-sensitive mounting sheets, 25/box', per_piece: true, price: null, url: 'https://www.mybinding.com/products/pressure-sensitive-mounting-adhesive-sheets', sort: 70 },
    { section: 'Plate', item: 'Clear VHB mounting tape', pick: 'Mounted plate → the box’s hanging backboard. 3M VHB 4910 clear, 1 in × 15 ft', price: 15.99, url: 'https://www.walmart.com/ip/159010638', sort: 75 },
    { section: 'Mounting', item: 'Acrylic rod, 3mm', pick: 'Uxcell clear round rod, 25 × 300mm', price: 9.99, url: 'https://www.walmart.com/ip/17500005781', sort: 80 },
    { section: 'Mounting', item: 'Acrylic rod, 6mm', pick: 'Clear ROUND rod, 6mm × 300mm. The old link was square rod, so find a round one.', price: null, url: null, sort: 90 },
    { section: 'Mounting', item: 'Precision drill bit set (brad-point)', pick: 'Brad-point bits cut clean holes in hardboard. Need 1/8" (3mm rod) and 1/4" (6mm rod) at minimum.', price: null, url: null, sort: 92 },
    { section: 'Mounting', item: 'Cordless drill', pick: 'Only if you don’t have one. Any compact 12V drill works with the bits and jig.', price: null, url: null, sort: 93 },
    { section: 'Mounting', item: 'Drill guide jig', pick: 'Milescraft DrillBlock: 90° holes every time. Bushings 1/8", 3/16", 1/4", 5/16", 3/8", 1/2" match the rod sizes.', price: 9.99, url: 'https://www.woodcraft.com/products/milescraft-drillblock-hand-held-drill-bit-drilling-guide', sort: 94 },
    { section: 'Mounting', item: 'Clear 2-part epoxy', pick: 'Adhesive 1 · rod → hardboard, set in the drilled hole. Structural and dries clear. Gorilla Epoxy 0.85 oz', per_piece: true, price: 5.13, url: 'https://www.bluedogink.com/gorilla-epoxy-0-85-oz-dries-clear-4200101.html', sort: 96 },
    { section: 'Mounting', item: 'UV-cure clear adhesive', pick: 'Adhesive 2 · rod → part. Bondic stays liquid until the UV light hits it, so each part can be positioned exactly, then cured in seconds.', price: 13.45, url: 'https://zoro.com/bondic-bondic-starter-kit-4gm-sk001/i/G900537436', sort: 98 },
    { section: 'Mounting', item: 'Rod cutter or fine-tooth saw + sandpaper', pick: 'Razor saw or flush cutter, 400–600 grit', price: null, url: null, sort: 100 },
    { section: 'Mounting', item: 'Mixing cups, toothpicks, nitrile gloves', pick: 'For the epoxy. Any hardware or craft store.', price: null, url: null, sort: 120 },
    { section: 'Mounting', item: 'Steel ruler + fine pencil', pick: 'For marking rod positions', price: null, url: null, sort: 130 },
    { section: 'Frame', item: '11×14 white shadowbox, 2" usable depth', from: '11×14 shadowbox, 2.5" usable depth', pick: 'White, acrylic front, hanging hardware included. Still to settle: wood box vs clear-sided acrylic box.', per_piece: true, price: null, url: null, sort: 140 },
    { section: 'Finishing', item: 'Acrylic cleaner + microfiber', pick: 'NOVUS #1 Clean & Shine, 8 oz', price: 8.81, url: 'https://marketingholders.com/products/novus-1-clean-shine-8-oz-bottle-of-plastic-polish', sort: 150 }
  ];
  const norm = (t) => String(t || '').trim().toLowerCase();
  const onList = (p) => REFINED_PARTS.some((r) => norm(p.item) === norm(r.item));
  const refinedPending = () => REFINED_PARTS.some((r) => !state.parts.some((p) => norm(p.item) === norm(r.item)))
    || state.parts.some((p) => !onList(p) && !p.bought);
  async function applyRefined(btn) {
    btn.disabled = true; btn.textContent = 'Applying…';
    const used = new Set();
    for (const r of REFINED_PARTS) {
      const hit = state.parts.find((p) => !used.has(p.id) && (norm(p.item) === norm(r.item) || (r.from && norm(p.item) === norm(r.from))));
      const row = { section: r.section, item: r.item, pick: r.pick, price: r.price, url: r.url, sort: r.sort, per_piece: !!r.per_piece };
      const q = hit ? db.from('parts').update(row).eq('id', hit.id).select().single() : db.from('parts').insert(row).select().single();
      const { data, error } = await q;
      if (fail(error)) { btn.disabled = false; btn.textContent = 'Apply essentials list'; return; }
      if (hit) { Object.assign(hit, data); used.add(hit.id); } else { state.parts.push(data); used.add(data.id); }
    }
    // clear what isn't essential (anything already ticked bought stays)
    for (const p of state.parts.filter((p) => !used.has(p.id) && !p.bought)) {
      const { error } = await db.from('parts').delete().eq('id', p.id);
      if (fail(error)) break;
      state.parts.splice(state.parts.indexOf(p), 1);
    }
    state.parts.sort((a, b) => (a.sort || 0) - (b.sort || 0));
    render(); toast('Supplies trimmed to the essentials. Your “bought” ticks were kept.');
  }

  function pageParts() {
    const P = state.parts, sections = [...new Set(P.map((x) => x.section))];
    const left = P.filter((x) => !x.bought).reduce((a, x) => a + Number(x.price || 0), 0);
    $('#view').innerHTML = `
      ${head(`${P.filter((x) => x.bought).length} of ${P.length} bought · ${money(left, true)} to go`, 'Parts list', (refinedPending() ? '<button class="lab-link" type="button" id="apply-refined">Apply essentials list</button> ' : '') + '<button class="lab-link" type="button" id="new-part">+ Add part</button>')}
      ${sections.map((sec) => `<section class="due-group"><h2 class="label">${esc(sec)}</h2><ul class="parts">
        ${P.filter((x) => x.section === sec).map((x) => `<li class="${x.bought ? 'done' : ''}">
          <input type="checkbox" id="pt-${x.id}" data-bought="${x.id}" ${x.bought ? 'checked' : ''}>
          <div><label for="pt-${x.id}" class="pt-name">${esc(x.item)}${x.per_piece ? ' <span class="tag">per piece</span>' : ''}</label>
            <span class="sub">${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.pick || 'Link')}</a>` : esc(x.pick || '')}</span></div>
          <span class="mono r">${x.price != null ? money(x.price, true) : 'check'}</span>
          <button type="button" class="lab-link" data-part="${x.id}">Edit</button>
        </li>`).join('')}</ul></section>`).join('') || '<p class="empty">No parts yet.</p>'}`;
    $('#new-part').addEventListener('click', () => editPart(null));
    const ar = $('#apply-refined'); if (ar) ar.addEventListener('click', () => applyRefined(ar));
    $$('[data-bought]').forEach((c) => c.addEventListener('change', () => save('parts', c.dataset.bought, { bought: c.checked })));
    $$('[data-part]').forEach((b) => b.addEventListener('click', () => editPart(b.dataset.part)));
  }

  function bindCommon() {
    // phones: tables become cards, so every cell carries its column name
    $$('#view table.ledger').forEach((t) => { const hs = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim());
      t.querySelectorAll('tbody tr, tfoot tr').forEach((tr) => [...tr.children].forEach((td, i) => { if (hs[i] && !td.dataset.label) td.dataset.label = hs[i]; })); });
    $$('#view .kb-col').forEach((c) => c.classList.toggle('is-empty', !c.querySelector('.kb-card')));
    $$('#view [data-focus]').forEach((el) => el.addEventListener('click', () => { flowFocus = el.dataset.focus; }));
    $$('#view button[data-edit], #view a[data-edit]').forEach((el) => el.addEventListener('click', (e) => {
      if (el.tagName === 'A') e.preventDefault();
      edit(el.dataset.edit);
    }));
  }

  /* ---------- editors ---------- */
  const SPEC_FIELDS = [
    ['device', 'Device', 'text', { required: true, ph: 'Game Boy DMG-01' }],
    ['num', 'Archive Nº', 'text', { ph: 'Assigned when the device arrives' }],
    ['stage', 'Stage', 'select', { options: STAGES }],
    ['kind', 'Kind', 'select', { options: [['commission', 'Submission (their device)'], ['request', 'Commission (we find it)'], ['archive', 'Archive piece'], ['series', 'Series']] }],
    ['customer_name', 'Client name', 'text'], ['customer_email', 'Client email', 'email'],
    ['device_type', 'Device type', 'text'], ['device_year', 'Year', 'text'],
    ['frame_size', 'Frame size', 'select', { options: [['', '—'], ['S', 'S · 8 × 10'], ['M', 'M · 11 × 14'], ['L', 'L · 16 × 20'], ['XL', 'XL · 22 × 28']] }],
    ['price', 'Total price (with shipping)', 'number'], ['paid', 'Amount paid (net of refunds)', 'number'], ['costs', 'Costs on this piece', 'number'],
    ['due_on', 'Due', 'date'], ['received_on', 'Device received', 'date'],
    ['shipped_on', 'Shipped', 'date'], ['tracking', 'Tracking Nº', 'text'],
    ['story', 'Their story', 'textarea'], ['note', 'Note for the plate', 'textarea'],
    ['photo_url', 'Photo link', 'url'], ['internal', 'Lab notes (private)', 'textarea']
  ];
  const ARCH_FIELDS = [
    ['device', 'Piece / device', 'text', { required: true, ph: 'Olympus PEN E-PL1' }],
    ['num', 'Archive Nº', 'text'],
    ['kind', 'Kind', 'select', { options: [['archive', 'Archive piece'], ['series', 'Series'], ['commission', 'Submission (their device)'], ['request', 'Commission (we find it)']] }],
    ['stage', 'Production stage', 'select', { options: STAGES }],
    ['sale_status', 'Sale status', 'select', { options: SALE }],
    ['edition', 'Edition', 'text', { ph: '1 of 1' }],
    ['list_price', 'List price', 'number'], ['sold_price', 'Sold for', 'number'],
    ['device_cost', 'Device cost', 'number'], ['costs', 'Materials', 'number'],
    ['labor_hours', 'Hours of work', 'number'], ['overhead_override', 'Overhead (blank = lab rate)', 'number'],
    ['ship_charged', 'Shipping charged', 'number'], ['ship_cost', 'Shipping cost', 'number'],
    ['listed_on', 'Listed', 'date'], ['sold_on', 'Sold', 'date'],
    ['buyer', 'Buyer', 'text'], ['location', 'Where it is', 'text', { ph: 'Studio, gallery, on loan' }],
    ['checkout_url', 'Stripe Payment Link', 'url'], ['tracking', 'Tracking Nº', 'text'],
    ['internal', 'Lab notes (private)', 'textarea']
  ];
  function edit(id, defaults) {
    const x = byId(id) || { kind: 'commission', paid: 0, costs: 0, ...defaults };
    const title = id ? (x.num ? 'Nº ' + x.num + ' · ' : '') + x.device : (isArchive(x) ? 'Add a piece' : 'Log a submission');
    drawer(title, isArchive(x) ? ARCH_FIELDS : SPEC_FIELDS, x, 'specimens', id);
    if (isArchive(x)) { mountBreakdown(x); if (id) mountListings(x); }
    else if (id && x.customer_email) mountThread(x);
    if (id && !isArchive(x)) {
      const wrap = document.createElement('div'); wrap.className = 'full';
      wrap.innerHTML = payPanel(x);
      $('#drawer-fields').prepend(wrap);
      wirePayPanel(x);
    }
  }
  function mountThread(x) {
    const box = document.createElement('section');
    box.className = 'thread full';
    $('#drawer-fields').prepend(box);
    const draw = () => {
      const msgs = state.messages.filter((m) => m.specimen_id === x.id);
      box.innerHTML = `<div class="thread-head"><span class="label">Messages with ${esc(x.customer_name || x.customer_email)}</span><span class="sub" style="margin:0">They see the stage, dates, payment and tracking</span></div>
        ${msgs.length ? `<ol class="thread-msgs">${msgs.map((m) => `<li class="${m.author}"><span class="who">${m.author === 'lab' ? 'You' : esc(x.customer_name || 'Client')} · ${new Date(m.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span><p>${esc(m.body)}</p></li>`).join('')}</ol>`
          : '<p class="sub" style="margin:0">No messages yet.</p>'}
        <div class="thread-reply"><textarea id="reply-body" rows="2" placeholder="Reply from the bench…" aria-label="Reply"></textarea><button type="button" class="btn btn--sm" id="reply-send">Reply</button></div>`;
      $('#reply-send', box).addEventListener('click', async () => {
        const body = $('#reply-body', box).value.trim();
        if (!body) return;
        const { data, error } = await db.from('specimen_messages').insert({ specimen_id: x.id, author: 'lab', body }).select().single();
        if (fail(error)) return;
        state.messages.push(data); draw(); nav();
        if (x.customer_email) notify({ type: 'reply', id: x.id, message_id: data.id }).then((r) => { if (r && r.sent) toast('Reply sent and emailed to the client.'); else if (r && r.error) toast(`Reply saved; email didn’t send (${r.error}).`); });
      });
    };
    draw();
    const unseen = unreadFor(x.id).map((m) => m.id);
    if (unseen.length) {
      db.from('specimen_messages').update({ seen: true }).in('id', unseen).then(({ error }) => {
        if (error) return;
        state.messages.forEach((m) => { if (unseen.includes(m.id)) m.seen = true; });
        nav();
      });
    }
  }
  function mountListings(x) {
    const box = document.createElement('div'); box.className = 'full drw-list';
    box.innerHTML = `<div class="drw-list-h"><span class="label">Where it’s listed</span><button type="button" class="lab-link" data-dsale>Log a sale</button></div>
      <div class="drw-chips">${LISTABLE.map((k) => { const l = listingsFor(x.id).find((q) => q.channel === k); const on = l && l.status === 'active';
        return `<button type="button" class="ch-chip ${on ? 'on' : ''}" data-dlist="${k}">${CH_SHORT[k]}${on ? ' ✓' : l && l.status === 'sold' ? ' · sold' : ''}</button>`; }).join('')}</div>`;
    $('#drawer-fields').prepend(box);
    $$('[data-dlist]', box).forEach((b) => b.addEventListener('click', () => openListing(x, b.dataset.dlist)));
    $('[data-dsale]', box).addEventListener('click', () => openSale({ specimen_id: x.id }));
  }
  function mountBreakdown(rec) {
    const box = document.createElement('div');
    box.className = 'breakdown full';
    $('#drawer-fields').prepend(box);
    const num = (k) => { const el = $('#f-' + k); return el ? (el.value === '' ? null : Number(el.value)) : rec[k]; };
    const draw = () => {
      const x = { ...rec, sale_status: $('#f-sale_status').value, list_price: num('list_price'), sold_price: num('sold_price'), device_cost: num('device_cost'),
        costs: num('costs'), labor_hours: num('labor_hours'), overhead_override: num('overhead_override'), ship_charged: num('ship_charged'), ship_cost: num('ship_cost') };
      const e = econ(x);
      const line = (l, v, cls = '') => `<div class="bd-row ${cls}"><span>${l}</span><span>${v}</span></div>`;
      box.innerHTML = `<span class="label">${x.sale_status === 'sold' ? 'Sold' : 'If sold at list'}</span>
        ${line('Price' + (e.revenue !== e.price ? ' + shipping' : ''), money(e.revenue, true))}
        ${line('Device', '− ' + money(e.device, true))}${line('Materials', '− ' + money(e.materials, true))}
        ${e.labor ? line('Labor', '− ' + money(e.labor, true)) : ''}${line('Overhead', '− ' + money(e.overhead, true))}
        ${e.shipOut ? line('Shipping', '− ' + money(e.shipOut, true)) : ''}${line('Payment fees', '− ' + money(e.fees, true))}
        ${line('Profit', e.revenue ? money(e.profit, true) + (e.pct != null ? ` · ${Math.round(e.pct)}%` : '') : '—', 'total' + (e.profit < 0 && e.revenue ? ' neg' : ''))}
        <span class="sub">Break-even price: ${money(Math.max(0, e.breakeven), true)}</span>`;
    };
    $$('#drawer-fields input, #drawer-fields select').forEach((el) => el.addEventListener('input', draw));
    draw();
  }
  const INV_FIELDS = [
    ['item', 'Item', 'text', { required: true, ph: '3mm acrylic rod' }],
    ['category', 'Category', 'select', { options: [['Supplies', 'Supplies'], ['Plates', 'Plates'], ['Frames', 'Frames'], ['Packaging', 'Packaging'], ['Tools', 'Tools'], ['Devices', 'Devices']] }],
    ['qty', 'On hand', 'number'], ['unit', 'Unit', 'text', { ph: 'ea, pcs, sheets' }],
    ['reorder_at', 'Flag low at', 'number'], ['location', 'Where it lives', 'text'], ['notes', 'Notes', 'textarea']
  ];
  function editInv(id) {
    const x = state.inventory.find((i) => i.id === id) || { category: 'Supplies', qty: 0, unit: 'ea' };
    drawer(id ? x.item : 'Add item', INV_FIELDS, x, 'inventory', id);
  }
  const PART_FIELDS = [
    ['section', 'Section', 'select', { options: [['Teardown', 'Teardown'], ['Plate', 'Plate'], ['Mounting', 'Mounting'], ['Frame', 'Frame'], ['Finishing', 'Finishing'], ['Packaging', 'Packaging'], ['Lab', 'Lab setup']] }],
    ['item', 'Item', 'text', { required: true }], ['pick', 'Pick / notes', 'textarea'],
    ['price', 'Price', 'number'], ['url', 'Link', 'url'],
    ['per_piece', 'Repeats with every piece', 'checkbox'], ['bought', 'Bought', 'checkbox'], ['sort', 'Sort order', 'number']
  ];
  function editPart(id) {
    const x = state.parts.find((p) => p.id === id) || { section: 'Teardown', sort: (state.parts.length + 1) * 10 };
    drawer(id ? x.item : 'Add part', PART_FIELDS, x, 'parts', id);
  }

  /* ---------- shared: save, drawer, two-tap ---------- */
  const KEY = { lab_notes: 'notes', specimen_messages: 'messages', blog_posts: 'posts', lab_tasks: 'tasks' };
  const ZERO = ['paid', 'costs', 'qty', 'device_cost', 'labor_hours', 'ship_charged', 'ship_cost'];
  /* client emails (Netlify function → Resend). Key stages send automatically. */
  const EMAIL_STAGES = ['received', 'shipped'];   // payment, refund and size-change emails come from Stripe events
  async function notify(body) {
    if (DEMO) return { demo: true };
    try {
      const { data } = await db.auth.getSession();
      const r = await fetch('/.netlify/functions/lab-notify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session && data.session.access_token}` }, body: JSON.stringify(body) });
      return await r.json();
    } catch (e) { return { error: String(e) }; }
  }
  async function save(table, id, patch) {
    const before = id && table === 'specimens' ? (state.specimens.find((r) => r.id === id) || {}).stage : null;
    const q = id ? db.from(table).update(patch).eq('id', id).select().single()
                 : db.from(table).insert(patch).select().single();
    const { data, error } = await q;
    if (fail(error)) return false;
    const list = state[KEY[table] || table], i = list.findIndex((r) => r.id === data.id);
    if (i >= 0) list[i] = data; else list.unshift(data);
    render();
    if (table === 'specimens' && patch.stage && patch.stage !== before && EMAIL_STAGES.includes(patch.stage) && data.customer_email) {
      notify({ type: 'stage', id: data.id }).then((r) => {
        if (r && r.sent) toast(`Client emailed: ${patch.stage}.`);
        else if (r && r.error) toast(`Saved, but the client email didn’t send (${r.error}).`);
      });
    }
    return true;
  }
  function twoTap(btn, armedText, action) {
    btn.addEventListener('click', () => {
      if (!btn.dataset.armed) {
        const label = btn.textContent;
        btn.dataset.armed = '1'; btn.textContent = armedText;
        setTimeout(() => { delete btn.dataset.armed; btn.textContent = label; }, 3000);
        return;
      }
      action();
    });
  }

  const dr = $('#drawer');
  let current = null;
  const saveLabel = (t) => { const b = $('#drawer-form .drawer-actions button[type="submit"]'); if (b) b.textContent = t; };
  function drawer(title, fields, rec, table, id) {
    current = { table, id, fields };
    saveLabel('Save');
    $('#drawer-title').textContent = title;
    $('#drawer-delete').hidden = !id;
    $('#drawer-fields').innerHTML = fields.map(([k, label, type, o = {}]) => {
      const v = rec[k] ?? '', fid = 'f-' + k;
      if (type === 'select') return `<label class="field"><span class="label">${label}</span><select id="${fid}" name="${k}">${o.options.map(([ov, ol]) => `<option value="${esc(ov)}" ${String(v) === String(ov) ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select></label>`;
      if (type === 'textarea') return `<label class="field full"><span class="label">${label}</span><textarea id="${fid}" name="${k}" rows="3">${esc(v)}</textarea></label>`;
      if (type === 'checkbox') return `<label class="field check full"><input type="checkbox" id="${fid}" name="${k}" ${v ? 'checked' : ''}><span>${label}</span></label>`;
      return `<label class="field"><span class="label">${label}</span><input id="${fid}" name="${k}" type="${type}" ${type === 'number' ? 'step="0.01" inputmode="decimal"' : ''} value="${esc(v)}" ${o.required ? 'required' : ''} placeholder="${esc(o.ph || '')}"></label>`;
    }).join('');
    dr.classList.add('open'); dr.setAttribute('aria-hidden', 'false');
    setTimeout(() => $('#drawer-fields input, #drawer-fields select')?.focus(), 50);
  }
  function close() { dr.classList.remove('open'); dr.setAttribute('aria-hidden', 'true'); current = null; render(); }
  $('[data-close]', dr).addEventListener('click', close);
  dr.addEventListener('click', (e) => { if (e.target === dr) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) close(); });
  // "S" anywhere in the lab (not while typing) opens Log a sale
  document.addEventListener('keydown', (e) => {
    if (e.key !== 's' || e.metaKey || e.ctrlKey || e.altKey || current || TV || !state.loaded) return;
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault(); openSale();
  });

  $('#drawer-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!e.target.reportValidity()) return;
    if (current && current.onSubmit) { if (await current.onSubmit()) close(); return; }
    const patch = {};
    current.fields.forEach(([k, , type]) => {
      const el = $('#f-' + k);
      if (type === 'checkbox') patch[k] = el.checked;
      else if (type === 'number') patch[k] = el.value === '' ? (ZERO.includes(k) ? 0 : null) : Number(el.value);
      else patch[k] = el.value.trim() === '' ? null : el.value.trim();
    });
    if (patch.sale_status === 'sold' && !patch.sold_on) patch.sold_on = today();
    if (patch.sale_status === 'available' && !patch.listed_on) patch.listed_on = today();
    if (await save(current.table, current.id, patch)) close();
  });
  twoTap($('#drawer-delete'), 'Tap again to delete', async () => {
    if (current && current.onDelete) { if (await current.onDelete()) close(); return; }
    const { table, id } = current;
    const { error } = await db.from(table).delete().eq('id', id);
    if (fail(error)) return;
    state[KEY[table] || table] = state[KEY[table] || table].filter((r) => r.id !== id);
    close(); render();
  });

  /* ==========================================================================
     DEMO: sample data in memory, so preview builds can be clicked through
     without a login. Never runs on techsidermy.store. Nothing is saved.
     ========================================================================== */
  function demoDb() {
    const T = new Date().toISOString().slice(0, 10);
    const add = (n) => { const d = new Date(T + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
    const tue = (() => { const d = new Date(T + 'T12:00:00'); const k = (2 - d.getDay() + 7) % 7; return add(k); })();
    const wk = (i) => { const d = new Date(tue + 'T12:00:00'); d.setDate(d.getDate() + i * 7); return d.toISOString().slice(0, 10); };
    let n = 0; const id = () => 'demo-' + (++n);
    const lineup = [
      ['How the Virtual Boy worked (and why it failed)', 'Nintendo Virtual Boy', 'publish', 'virtual boy, how did the virtual boy work'],
      ['The camera that saved photos to floppy disks', 'Sony Mavica MVC-FD5', 'record', 'sony mavica floppy disk camera'],
      ['Nokia N-Gage: the taco phone', 'Nokia N-Gage', 'script', 'nokia n-gage, taco phone'],
      ['The 64DD: Nintendo’s Japan-only disk drive', 'Nintendo 64DD', 'research', 'nintendo 64dd'],
      ['Apple Newton: the PDA that was too early', 'Apple MessagePad', 'research', 'apple newton messagepad'],
      ['HP TouchPad: dead in 49 days', 'HP TouchPad', 'research', 'hp touchpad fire sale'],
      ['Sega Nomad: a Genesis in your hands', 'Sega Nomad', 'research', 'sega nomad'],
      ['The Power Glove, honestly', 'Nintendo Power Glove', 'research', 'power glove nes'],
      ['Microsoft Kin: the 48-day phone', 'Microsoft Kin', 'research', 'microsoft kin phone'],
      ['RCA CED: video on a needle', 'RCA SelectaVision CED', 'research', 'rca ced videodisc'],
      ['Sony Aibo: the robot dog that got funerals', 'Sony Aibo ERS-110', 'research', 'sony aibo'],
      ['Tiger Game.com: the handheld with internet', 'Tiger Game.com', 'research', 'tiger game.com'],
      ['Apple QuickTake: Apple’s first digital camera', 'Apple QuickTake 100', 'research', 'apple quicktake']
    ];
    const tables = {
      specimens: [
        { id: id(), num: '0003', device: 'Game Boy Color (Atomic Purple)', kind: 'commission', customer_name: 'Dana R.', customer_email: 'dana@example.com', frame_size: 'M', stage: 'dissection', price: 225, paid: 225, costs: 38, due_on: add(4), submitted_on: add(-20), accepted_on: add(-18), created_at: add(-20) },
        { id: id(), num: null, device: 'iPod Classic 5th gen', kind: 'commission', customer_name: 'Marcus T.', customer_email: 'marcus@example.com', frame_size: 'M', device_type: 'Music player', device_year: '2005', story: 'Got me through college. Every song I loved is still on it.', stage: 'submitted', price: 225, paid: 0, costs: 0, submitted_on: add(-2), created_at: add(-2) },
        { id: id(), device: 'Nokia N-Gage (original)', kind: 'request', stage: 'requested', customer_name: 'Sam K.', customer_email: 'sam@example.com', frame_size: 'M', budget: 'Up to $100', story: 'The original taco one, not the QD. Any condition.', note: 'Sidetalkin since 2003.', submitted_on: add(-2), created_at: add(-2) },
        { id: id(), device: 'iPod Classic 5th gen', kind: 'request', stage: 'quoted', customer_name: 'Ari P.', customer_email: 'ari@example.com', frame_size: 'M', budget: 'Up to $250', price: 356, ship_charged: 16, quoted_on: add(-1), quote_expires: add(6), submitted_on: add(-3), created_at: add(-3) },
        { id: id(), num: '0004', device: 'Nokia 3310', kind: 'archive', stage: 'mounting', sale_status: 'not_listed', list_price: 260, device_cost: 22, costs: 31, paid: 0, due_on: add(9), created_at: add(-10) }
      ],
      inventory: [
        { id: id(), item: '3mm acrylic rod', category: 'Supplies', qty: 6, unit: 'rods', reorder_at: 8 },
        { id: id(), item: '11×14 shadowbox', category: 'Frames', qty: 3, unit: 'ea', reorder_at: 2 }
      ],
      parts: [['Teardown','Precision driver + bits',10,true],['Teardown','Spudgers + pry tools',20,false],['Teardown','Anti-static mat + wrist strap',30,false],['Plate','Plate print on 2mm styrene',50,false],['Mounting','Acrylic rod, 3mm',80,true],['Frame','11×14 shadowbox, 2.5" usable depth',140,false]].map(([section,item,sort,bought]) => ({ id: id(), section, item, sort, bought, per_piece: false })), lab_notes: [{ id: id(), kind: 'note', body: 'Ask a gallery about a spring wall.', done: false, created_at: add(-1) }],
      lab_settings: [{ id: 1, overhead_monthly: 120, pieces_per_month: 4, labor_rate: 0, fee_pct: 2.9, fee_fixed: 0.3 }],
      specimen_messages: [{ id: 'demo-m1', specimen_id: 'demo-1', author: 'client', body: 'Any chance the plate can say “Atomic Purple, 1999”?', seen: false, created_at: new Date(Date.now() - 12 * 60e3).toISOString() }],
      sales: [{ id: 'demo-s1', specimen_id: null, item: 'Spare Game Boy shell (parts)', channel: 'ebay', sold_on: add(-6), price: 18, shipping_charged: 6, fees: 3.66, ship_cost: 5.2, created_at: add(-6) }],
      listings: [{ id: 'demo-l1', specimen_id: 'demo-3', channel: 'etsy', price: 295, status: 'active', listed_on: add(-5), url: 'https://www.etsy.com/' }],
      channel_stats: [{ id: 'demo-cs1', channel: 'etsy', period_start: add(-9), period_end: add(-3), views: 214, favorites: 9 }, { id: 'demo-cs2', channel: 'ebay', period_start: add(-9), period_end: add(-3), views: 96, favorites: 4 }, { id: 'demo-cs3', channel: 'fb', period_start: add(-9), period_end: add(-3), views: 61, favorites: 3 }],
      lab_inbox: [{ id: id(), kind: 'email', sender: 'jules@example.com', sender_name: 'Jules P.', subject: 'Could you frame a Palm Pilot?', preview: 'Hi! I have my dad’s old Palm V and wondered if…', seen: false, created_at: new Date(Date.now() - 40 * 60e3).toISOString() }],
      blog_posts: lineup.map(([title, device, status, keywords], i) => ({ id: id(), file_no: i + 1, title, device, status, keywords, publish_on: wk(i), slug: 'last-seen-' + device.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''), archive_num: i === 2 ? '0005' : null })),
      lab_tasks: [
        { id: id(), title: 'Order 11×14 frames', due_on: add(1), kind: 'bench', done: false },
        { id: id(), title: 'Story: teaser for File 02', due_on: add(3), kind: 'social', done: false },
        { id: id(), title: 'Back up reel project files', due_on: add(-2), kind: 'admin', done: false }
      ]
    };
    const ok = (data) => Promise.resolve({ data, error: null });
    return { auth: {}, from(t) {
      const rows = tables[t] || [];
      const q = { _rows: rows, _filters: [], _single: false, _op: 'select', _patch: null,
        select() { return q; }, order() { return q; }, limit() { return q; }, in(k, v) { q._filters.push((r) => v.includes(r[k])); return q; },
        eq(k, v) { q._filters.push((r) => r[k] === v); return q; }, single() { q._single = true; return q; },
        insert(p) { q._op = 'insert'; q._patch = p; return q; }, upsert(p) { q._op = 'upsert'; q._patch = p; return q; }, limit() { return q; }, update(p) { q._op = 'update'; q._patch = p; return q; }, delete() { q._op = 'delete'; return q; },
        then(res, rej) {
          let out;
          if (q._op === 'insert' && Array.isArray(q._patch)) { out = q._patch.map((p) => { const r = { id: id(), created_at: new Date().toISOString(), ...p }; rows.unshift(r); return r; }); }
          else if (q._op === 'insert') { const r = { id: id(), created_at: new Date().toISOString(), ...q._patch }; rows.unshift(r); out = r; }
          else if (q._op === 'upsert') { const hit = rows.find((r) => (q._patch.id != null && r.id === q._patch.id) || (q._patch.specimen_id && r.specimen_id === q._patch.specimen_id && r.channel === q._patch.channel));
            if (hit) { Object.assign(hit, q._patch); out = { ...hit }; } else { const r = { id: id(), created_at: new Date().toISOString(), ...q._patch }; rows.unshift(r); out = r; } }
          else {
            const hit = rows.filter((r) => q._filters.every((f) => f(r)));
            if (q._op === 'update') hit.forEach((r) => Object.assign(r, q._patch));
            if (q._op === 'delete') hit.forEach((r) => rows.splice(rows.indexOf(r), 1));
            out = q._single ? { ...hit[0] } : hit.map((r) => ({ ...r }));
          }
          return ok(out).then(res, rej);
        } };
      return q;
    } };
  }
})();
