/* ==========================================================================
   TECHSIDERMY LAB: customer status portal (/status)
   Clients sign in with an emailed one-time link and see only their own
   specimens, through my_specimens() (safe columns only), plus a message
   thread per specimen. Nothing private from the lab ever reaches this page.
   ========================================================================== */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (v) => '$' + Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const fmtDate = (d) => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const fmtTime = (d) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  /* The six public steps match the process on the Submit page. */
  const STEPS = [
    ['Submit', ['requested']],
    ['Pay', ['submitted', 'quoted']],
    ['Ship', ['accepted', 'awaiting_device']],
    ['Intake', ['received']],
    ['Dissect', ['dissection', 'plate_ordered', 'mounting', 'framed']],
    ['Return', ['shipped', 'complete']]
  ];
  const stepOf = (stage) => STEPS.findIndex(([, s]) => s.includes(stage));
  const DETAIL = {
    requested:       ['Commission under review', 'We’re looking for a good one. Expect a quote, with every line shown, within two business days. Nothing has been charged.'],
    quoted:          ['Your quote is ready', 'Approve it and pay to start: one price for the finished piece, device included, plus insured shipping. Nothing has been charged yet.'],
    sourcing:        ['Paid · finding your device', 'We’re buying your device now. You don’t need to send anything. We’ll email you when it reaches the lab.'],
    submitted:       ['Waiting on payment', 'Your submission is saved. Pay once, in full, to lock your spot; insured return shipping is included. Nothing has been charged yet.'],
    accepted:        ['Ready for your device', 'Ship it to the lab using the address and packing instructions in your email. Factory-reset it first.'],
    awaiting_device: ['Paid · ready for your device', 'Ship it to the lab using the address and packing instructions in your email. Factory-reset it first.'],
    received:        ['Arrived at the lab', 'Measured, photographed and numbered. It’s queued for the bench.'],
    dissection:      ['On the bench', 'Being taken apart by hand, one component at a time.'],
    plate_ordered:   ['Plate in print', 'Your 1:1 plate is being printed and mounted to its backing.'],
    mounting:        ['Mounting', 'Each component is going onto its clear standoff above the plate.'],
    framed:          ['Framed', 'Sealed behind glass and getting ready to ship home.'],
    shipped:         ['On its way home', 'Shipped insured, double-boxed and corner-protected.'],
    complete:        ['Home', 'Delivered and preserved. Thank you for trusting us with it.'],
    cancelled:       ['Cancelled', 'This was cancelled. Any refund goes back to the card you paid with, usually within 5–10 business days. Questions? Ask below.']
  };

  const cfg = window.LAB_CONFIG || {};
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || !window.supabase) { $('#st-setup').hidden = false; return; }
  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const state = { specimens: [], messages: [], email: '' };

  /* ---------- sign in with an emailed link ---------- */
  $('#st-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#st-email').value.trim();
    const msg = $('#st-msg');
    if (!/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = 'Enter the email you submitted with.'; return; }
    msg.textContent = 'Sending…';
    const { error } = await db.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + '/status' } });
    msg.textContent = error ? 'Couldn’t send the link. Try again in a minute.' : `Check ${email} for your sign-in link. It works once.`;
  });
  $('#st-out').addEventListener('click', async () => { await db.auth.signOut(); location.reload(); });
  db.auth.onAuthStateChange((_e, session) => show(session));
  db.auth.getSession().then(({ data }) => show(data.session));

  let booted = false;
  function show(session) {
    $('#st-gate').hidden = !!session; $('#st-app').hidden = !session;
    if (session && !booted) { booted = true; state.email = session.user?.email || ''; load(); }
  }

  async function load() {
    const { data, error } = await db.rpc('my_specimens');
    if (error) return fail();
    state.specimens = data || [];
    if (state.specimens.length) {
      const m = await db.from('specimen_messages').select('*').in('specimen_id', state.specimens.map((x) => x.id)).order('created_at');
      if (m.error) return fail();
      state.messages = m.data || [];
    }
    render();
  }
  function fail() {
    const el = $('#st-err'); el.hidden = false;
    el.textContent = 'We couldn’t load your specimens right now. Refresh in a moment, or email techsidermy@gmail.com.';
  }

  function render() {
    $('#st-who').textContent = 'Signed in as ' + state.email;
    const S = state.specimens;
    if (!S.length) {
      $('#st-list').innerHTML = `<div class="st-empty">
        <h2 class="h3">Nothing under this email yet<span class="dot">.</span></h2>
        <p class="mono-sm">Specimens appear here once we’ve logged your submission. Signed in with a different email than the one on your form? Sign out and use that one.</p>
        <a class="btn btn--ghost" href="submit.html#intake-start">Submit a specimen</a></div>`;
      return;
    }
    $('#st-list').innerHTML = S.map(card).join('');

    $$('.st-thread form').forEach((f) => f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const ta = $('textarea', f), body = ta.value.trim(), btn = $('button', f), note = $('.st-sent', f);
      if (!body) { ta.focus(); return; }
      btn.disabled = true; note.textContent = 'Sending…';
      const { data, error } = await db.from('specimen_messages').insert({ specimen_id: f.dataset.sid, author: 'client', body }).select().single();
      btn.disabled = false;
      if (error) { note.textContent = 'Didn’t send. Try again, or email techsidermy@gmail.com.'; return; }
      state.messages.push(data);
      db.auth.getSession().then(({ data: s }) => fetch('/.netlify/functions/client-message', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session && s.session.access_token}` }, body: JSON.stringify({ message_id: data.id }) })).catch(() => {});
      const open = f.closest('.st-card').dataset.sid;
      render();
      const again = $(`.st-card[data-sid="${open}"] .st-sent`); if (again) again.textContent = 'Sent. We reply from the bench, usually within a day.';
    }));

    /* finish an unpaid checkout, or pay a size-change balance */
    $$('[data-pay]').forEach((b) => b.addEventListener('click', async () => {
      const msg = b.parentElement.querySelector('[data-pay-msg]');
      b.disabled = true; msg.textContent = 'Opening secure checkout…';
      try {
        const r = await fetch('/.netlify/functions/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resume: b.dataset.pay }) }).then((x) => x.json());
        if (r.url) { location.href = r.url; return; }
        msg.textContent = r.expired ? 'This quote has expired. Reply to your quote email for a fresh one.' : r.paid ? 'Already paid. Refresh in a moment.' : 'Checkout is offline. We’ll email you a payment link.';
      } catch (e) { msg.textContent = 'Couldn’t open checkout. Try again in a moment.'; }
      b.disabled = false;
    }));
  }

  function card(x) {
    const step = stepOf(x.stage);
    const [title, text] = DETAIL[x.kind === 'request' && x.stage === 'awaiting_device' ? 'sourcing' : x.stage] || ['', ''];
    const owed = Math.max(0, Number(x.price || 0) - Number(x.paid || 0));
    const paidFull = x.price != null && Number(x.price) > 0 && owed === 0;
    const msgs = state.messages.filter((m) => m.specimen_id === x.id);
    const dates = [
      [x.kind === 'request' ? 'Requested' : 'Submitted', x.submitted_on], ['Quote good until', x.stage === 'quoted' ? x.quote_expires : null], ['Paid', x.accepted_on], ['Arrived', x.received_on], ['Shipped', x.shipped_on]
    ].filter(([, d]) => d);

    return `<article class="st-card" data-sid="${x.id}">
      <header class="st-head">
        <div><span class="label">${x.num ? 'Specimen Nº ' + esc(x.num) : x.kind === 'request' ? 'Commission' : 'Submission'}${x.frame_size ? ' · Size ' + esc(x.frame_size) : ''}</span>
          <h2 class="h2 mt-1">${esc(x.device)}<span class="dot">.</span></h2></div>
        <div class="st-pay">${x.stage === 'cancelled' ? (Number(x.refunded) > 0 ? `<span class="label">Refunded · ${money(x.refunded)}</span>` : '<span class="label">Cancelled</span>')
          : paidFull ? `<span class="tag-ok">Paid in full</span>${Number(x.refunded) > 0 ? `<span class="mono-sm">${money(x.refunded)} refunded</span>` : ''}`
          : owed > 0 ? `<span class="label label--accent">${x.stage === 'quoted' ? 'Quote' : x.stage === 'submitted' ? 'Due' : 'Balance due'} · ${money(owed)}</span><button class="btn btn--sm" type="button" data-pay="${x.id}">${x.stage === 'quoted' ? 'Approve and pay' : x.stage === 'submitted' ? 'Pay now' : 'Pay balance'}</button><span class="mono-sm" data-pay-msg></span>` : ''}</div>
      </header>

      <ol class="st-steps" aria-label="Progress: step ${step + 1} of ${STEPS.length}">
        ${STEPS.map(([name], i) => `<li class="${i < step ? 'past' : i === step ? 'now' : ''}"><span class="node">${String(i + 1).padStart(2, '0')}</span><span class="t">${name}</span></li>`).join('')}
      </ol>

      <div class="st-now">
        <span class="label label--accent">Now</span>
        <h3 class="h3">${title}</h3>
        <p>${text}</p>
        ${x.stage === 'shipped' && x.tracking ? `<p class="st-track"><span class="label">Tracking</span> <span class="mono">${esc(x.tracking)}</span></p>` : ''}
        ${x.due_on && !['shipped', 'complete'].includes(x.stage) ? `<p class="mono-sm">Expected to ship by ${fmtDate(x.due_on)}.</p>` : ''}
        ${dates.length ? `<dl class="st-dates">${dates.map(([l, d]) => `<div><dt class="label">${l}</dt><dd>${fmtDate(d)}</dd></div>`).join('')}</dl>` : ''}
      </div>

      <section class="st-thread" aria-label="Messages with the lab">
        <span class="label">Ask the bench</span>
        ${msgs.length ? `<ol class="st-msgs">${msgs.map((m) => `<li class="${m.author}">
            <span class="who">${m.author === 'lab' ? 'Techsidermy Lab' : 'You'} · ${fmtTime(m.created_at)}</span>
            <p>${esc(m.body)}</p></li>`).join('')}</ol>`
          : '<p class="mono-sm">No messages yet. Ask anything about your specimen and we’ll reply here.</p>'}
        <form data-sid="${x.id}">
          <label class="sr" for="msg-${x.id}">Your message</label>
          <textarea id="msg-${x.id}" rows="3" maxlength="4000" placeholder="Ask about your specimen…"></textarea>
          <div class="st-send"><span class="st-sent mono-sm" role="status"></span><button class="btn btn--sm" type="submit">Send</button></div>
        </form>
      </section>
    </article>`;
  }
})();
