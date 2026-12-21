/* ==========================================================================
   TECHSIDERMY LAB: Commission a specimen (commission.html)
   One short form → netlify/functions/request.js. Nothing is charged here:
   the lab quotes one all-in price, the client approves from the emailed link (checkout.js ?pay=).
   Prefill: commission.html?device=Game%20Boy&size=M (product pages link here).
   Return states from Stripe / the pay link: ?paid=1 · ?unpaid=<id> · ?link=expired|closed|bad|offline
   ========================================================================== */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const f = $('#rq'); if (!f) return;
  const T = (window.COMMISSION && window.COMMISSION.tiers) || {};
  const track = (n, d) => { try { window.tsdTrack && window.tsdTrack(n, d); } catch (e) { /* never break the page */ } };
  const q = new URLSearchParams(location.search);

  /* prefill from "Request one like it" */
  if (q.get('device')) f.elements.model.value = q.get('device').slice(0, 160);
  if (T[q.get('size')]) { const r = $(`input[name=frame_size][value="${q.get('size')}"]`, f); if (r) r.checked = true; }

  /* sizes without prices: every commission is quoted */
  $$('[data-zf]').forEach((el) => { const t = T[el.dataset.zf]; if (t) el.textContent = t.frame; });
  const sz = $('#sizes');
  if (sz) sz.innerHTML = Object.entries(T).map(([z, t]) => `<div class="tier"><span class="tz">${z}</span><span class="tf">${t.frame}</span><span class="tp">Quoted</span></div>`).join('');
  let started = false;
  f.addEventListener('input', () => { if (!started) { started = true; track('request-start'); } }, { once: false });

  /* states */
  const done = $('#done');
  function show(k) {
    f.hidden = true; done.classList.add('on');
    $$('[data-done]', done).forEach((d) => { d.hidden = d.dataset.done !== k; });
    $('#commission-form').scrollIntoView({ block: 'start' });
  }
  const link = q.get('link');
  if (q.get('paid')) show('paid');
  else if (q.get('unpaid')) show('unpaid');
  else if (['expired', 'closed', 'offline'].includes(link)) show(link);
  else if (link === 'bad') show('closed');

  const resume = $('#rq-resume');
  if (resume) resume.addEventListener('click', async () => {
    const msg = $('#rq-resume-err'); resume.disabled = true; msg.textContent = '';
    try {
      const r = await fetch('/.netlify/functions/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resume: q.get('unpaid') }) }).then((x) => x.json());
      if (r.url) { location.href = r.url; return; }
      msg.textContent = r.paid ? 'Already paid. Check your inbox.' : r.expired ? 'This quote has expired. Reply to your quote email for a fresh one.' : 'Checkout is offline. Use the link in your email in a few minutes.';
    } catch (e) { msg.textContent = 'Couldn’t open checkout. Try again in a moment.'; }
    resume.disabled = false;
  });

  /* send */
  const err = $('#rq-err'), go = $('#rq-go');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); err.textContent = '';
    const d = Object.fromEntries(new FormData(f).entries());
    d.ack_terms = f.elements.ack_terms.checked;
    if ((d.model || '').trim().length < 2) { err.textContent = 'Name the device you want framed.'; f.elements.model.focus(); return; }
    if (!d.name || !d.name.trim()) { err.textContent = 'Add your name.'; f.elements.name.focus(); return; }
    if (!/^\S+@\S+\.\S+$/.test(d.email || '')) { err.textContent = 'Enter a valid email.'; f.elements.email.focus(); return; }
    if (!d.ack_terms) { err.textContent = 'Please confirm the terms.'; return; }
    go.disabled = true; go.textContent = 'Sending…';
    try {
      const r = await fetch('/.netlify/functions/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(j.error || 'Couldn’t send that just now.');
      track('request-sent', { size: d.frame_size, budget: d.budget || 'none' });
      $$('.done-name').forEach((n) => { n.textContent = d.name.trim().split(/\s+/)[0]; });
      show('sent');
    } catch (e2) { err.textContent = e2.message || 'Couldn’t send that just now. Try again in a moment.'; }
    go.disabled = false; go.textContent = 'Send request';
  });
  const again = $('#rq-again');
  if (again) again.addEventListener('click', () => { f.reset(); f.hidden = false; done.classList.remove('on'); history.replaceState(null, '', 'commission.html#commission-form'); f.elements.model.focus(); });
})();
