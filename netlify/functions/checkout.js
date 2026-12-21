/* Starts payment right after the intake form.
   POST { intake_id, ...form fields }  → saves the submission (stage "submitted" = unpaid) and returns
                                         { clientSecret, publishableKey } for the in-page payment fields
                                         (ui: 'custom'), or { url } for Stripe's hosted page
   POST { resume: <specimen id> }      → a fresh Checkout link for an unpaid submission, or for a
                                         size-change balance (used by /status and the "unpaid" page)
   If Stripe isn't connected yet the submission is still saved and the client is told a payment
   link will follow; the lab sends it from the command center. Nothing is ever lost. */
const M = require('../lib/mail.js');
const S = require('../lib/stripe.js');
const { UUID, rowFromForm } = require('../lib/intake.js');

const go = (url) => ({ statusCode: 302, headers: { Location: url, 'Cache-Control': 'no-store' }, body: '' });

/* GET ?pay=<id>&t=<sig>: the "Approve and pay" link in a quote email. Opens a fresh Checkout every
   time, so the link works until the quote expires, however many times it's clicked. */
async function payQuote(q) {
  if (!UUID.test(q.pay || '') || !S.payCheck(q.pay, q.t)) return go(`${M.SITE}/commission?link=bad#done`);
  const [x] = await M.svc(`specimens?id=eq.${q.pay}&select=*`);
  if (!x) return go(`${M.SITE}/commission?link=bad#done`);
  if (x.stage !== 'quoted') return go(Number(x.paid) > 0 ? `${M.SITE}/commission?paid=1&id=${x.id}#done` : `${M.SITE}/commission?link=closed#done`);
  if (x.quote_expires && x.quote_expires < new Date().toISOString().slice(0, 10)) return go(`${M.SITE}/commission?link=expired#done`);
  if (!S.ready()) return go(`${M.SITE}/commission?link=offline#done`);
  const s = await S.checkout(x, 'request');
  await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ stripe_session: s.id, pay_url: s.url }) });
  return go(s.url);
}

exports.handler = async (event) => {
  if (event.httpMethod === 'GET' && (event.queryStringParameters || {}).pay) {
    try { return await payQuote(event.queryStringParameters); }
    catch (e) { console.error('pay link', e); return go(`${M.SITE}/commission?link=offline#done`); }
  }
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  let d; try { d = JSON.parse(event.body || '{}'); } catch (e) { return M.json(400, { error: 'bad json' }); }
  if (d['bot-field']) return M.json(200, { ok: true });

  /* ----- resume an unpaid checkout ----- */
  if (d.resume) {
    if (!UUID.test(d.resume)) return M.json(400, { error: 'bad id' });
    const [x] = await M.svc(`specimens?id=eq.${d.resume}&select=*`);
    if (!x) return M.json(404, { error: 'not found' });
    const owed = Math.round((Number(x.price || 0) - Number(x.paid || 0)) * 100) / 100;
    if (!['quoted', 'submitted', 'awaiting_device', 'received', 'dissection', 'plate_ordered', 'mounting', 'framed'].includes(x.stage) || owed <= 0)
      return M.json(200, { paid: true });
    if (x.stage === 'quoted' && x.quote_expires && x.quote_expires < new Date().toISOString().slice(0, 10)) return M.json(200, { expired: true });
    if (!S.ready()) return M.json(200, { offline: true });
    const kind = x.stage === 'quoted' ? 'request' : x.stage === 'submitted' && Number(x.paid || 0) === 0 ? 'commission' : 'balance';
    const s = await S.checkout(x, kind, owed);
    await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ stripe_session: s.id, pay_url: s.url }) });
    return M.json(200, { url: s.url });
  }

  /* ----- new submission ----- */
  if (!UUID.test(d.intake_id || '')) return M.json(400, { error: 'missing intake id' });
  if (!d.email || !/^\S+@\S+\.\S+$/.test(d.email)) return M.json(400, { error: 'email required' });
  const h = event.headers || {};
  const ip = h['x-nf-client-connection-ip'] || String(h['x-forwarded-for'] || '').split(',')[0].trim() || null;
  const row = { id: d.intake_id, ...rowFromForm(d, ip) };
  if (!row.frame_size) return M.json(400, { error: 'pick a frame size' });

  // Save first. If the form is resubmitted (double tap, back button) the same id just updates.
  let x;
  try {
    const [existing] = await M.svc(`specimens?id=eq.${row.id}&select=*`);
    if (existing && existing.stage !== 'submitted') return M.json(200, { paid: true, id: row.id });
    [x] = existing
      ? await M.svc(`specimens?id=eq.${row.id}`, { method: 'PATCH', body: JSON.stringify({ ...row, id: undefined, internal: existing.internal || row.internal }) })
      : await M.svc('specimens', { method: 'POST', body: JSON.stringify(row) });
  } catch (e) {
    console.error('checkout save', e);
    return M.json(500, { error: 'save failed' });   // the browser shows a retry; Netlify Forms still has a copy
  }

  if (!S.ready()) return M.json(200, { offline: true, id: x.id });
  try {
    // In-page payment fields when the page asks for them and the publishable key is set;
    // otherwise (or if the page falls back) Stripe's hosted page.
    const embedded = d.ui === 'custom' && S.publishable();
    const s = await S.checkout(x, 'commission', null, embedded ? 'custom' : null);
    await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ stripe_session: s.id, pay_url: s.url || null }) });
    if (embedded) return M.json(200, { clientSecret: s.client_secret, publishableKey: S.publishable(), id: x.id });
    return M.json(200, { url: s.url, id: x.id });
  } catch (e) {
    console.error('checkout stripe', e);
    return M.json(200, { offline: true, id: x.id, error: String(e.message || e) });
  }
};
