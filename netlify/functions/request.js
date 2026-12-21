/* "Request a specimen" (request.html): the client names a device they don't have; the lab finds one.
   POST { name, email, model, device_type, specifics, frame_size, budget, ack_terms, website (honeypot) }
   → specimens row (kind 'request', stage 'requested', nothing charged), a lab inbox line,
     a confirmation to the client and a heads-up to the lab.
   The lab answers from the command center (lab-payments.js: quote or decline). */
const M = require('../lib/mail.js');
const S = require('../lib/stripe.js');
const OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clip = (v, n) => (v == null ? null : String(v).trim().replace(/\s+/g, ' ').slice(0, n) || null);
const BUDGETS = ['Up to $50', 'Up to $100', 'Up to $250', 'Up to $500', 'Find the best one'];

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  let d = {}; try { d = JSON.parse(event.body || '{}'); } catch (e) { return M.json(400, { error: 'bad body' }); }
  if (d.website) return M.json(200, { ok: true });   // honeypot
  const email = String(d.email || '').trim().toLowerCase();
  const model = clip(d.model, 160), name = clip(d.name, 120);
  if (!model || model.length < 2) return M.json(400, { error: 'Name the device you want framed.' });
  if (!OK.test(email) || email.length > 200) return M.json(400, { error: 'Enter a valid email.' });
  if (!name) return M.json(400, { error: 'Add your name.' });
  const t = S.tier(d.frame_size);
  if (!t) return M.json(400, { error: 'Pick a frame size.' });
  if (!(d.ack_terms === true || d.ack_terms === 'on')) return M.json(400, { error: 'Please confirm the terms.' });
  const budget = BUDGETS.includes(d.budget) ? d.budget : null;
  const h = event.headers || {};
  const ip = h['x-nf-client-connection-ip'] || String(h['x-forwarded-for'] || '').split(',')[0].trim() || null;

  const row = {
    kind: 'request', stage: 'requested', device: model, device_type: clip(d.device_type, 60),
    customer_name: name, customer_email: email, frame_size: d.frame_size,
    story: clip(d.specifics, 600), note: clip(d.note, 80), budget,
    submitted_on: new Date().toISOString().slice(0, 10),
    internal: [d.heard && `Heard about us: ${clip(d.heard, 200)}`,
      `Confirmed at request: 18+, terms 2026-12-17 · ${new Date().toISOString()}${ip ? ' · ' + ip : ''}`].filter(Boolean).join('\n')
  };
  let x;
  try { [x] = await M.svc('specimens', { method: 'POST', body: JSON.stringify(row) }); }
  catch (e) { console.error('request save', e.message); return M.json(500, { error: 'Couldn’t save your request just now. Try again in a moment, or email techsidermy@gmail.com.' }); }

  const est = `${M.money(t.price)} commission + the device + ${M.money(t.ship)} shipping`;
  const first = name.split(/\s+/)[0];
  await M.svc('lab_inbox', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ kind: 'form', sender: email, specimen_id: x.id,
    subject: `Request: ${model} · size ${d.frame_size}`, preview: [budget, row.story && row.story.slice(0, 140)].filter(Boolean).join(' · ') || 'No specifics', ref: `request:${x.id}` }) }).catch((e) => console.error('request inbox', e.message));

  const out = {};
  out.client = await M.send({
    to: email,
    subject: `Request received · ${model}`,
    html: M.layout({ preheader: 'Nothing is charged until you approve a quote.', eyebrow: 'Request received', title: `We’re on the hunt`,
      body: M.p(`Hi ${M.esc(first)}, thanks for your request. We’ll look for a good ${M.esc(model)} and reply within two business days with a quote, or an honest no if we can’t find the right one.`)
        + M.facts([['Device', model], ['Specifics', row.story || ''], ['Frame', `${d.frame_size} · ${t.frame}`], ['Device budget', budget || ''], ['Estimate', est]])
        + M.p('<b style="color:#0F1215">Nothing has been charged.</b> When the quote comes, it shows every line: the commission, the exact device price and shipping. You pay only if you say yes.'),
      cta: { label: 'Track it on your status page', href: `${M.SITE}/status` } }),
    text: M.plain(`Hi ${first}, thanks for your request. We’ll look for a good ${model} and reply within two business days with a quote.`, `Estimate: ${est}`, 'Nothing has been charged.')
  }).catch((e) => ({ error: String(e.message || e) }));
  out.lab = await M.send({
    to: M.LAB_TO(),
    subject: `New request: ${model} · ${name}`,
    html: M.layout({ preheader: `${d.frame_size} · ${budget || 'no budget given'}`, eyebrow: 'New request', title: model,
      body: M.facts([['Client', name], ['Email', email], ['Frame', d.frame_size], ['Type', row.device_type], ['Device budget', budget], ['Plate note', row.note]])
        + (row.story ? M.p('<b style="color:#0F1215">Specifics</b>') + M.quote(row.story) : '')
        + M.p('Find one, then send the quote from Pipeline → Requests. The client gets a pay link; nothing is charged until they pay.'),
      cta: { label: 'Open in the command center', href: `${M.SITE}/lab#pipeline` } }),
    text: M.plain(`New request: ${model}`, `${name} <${email}>`, `${M.SITE}/lab#pipeline`)
  }).catch((e) => ({ error: String(e.message || e) }));
  console.log('request', x.id, JSON.stringify(out));
  return M.json(200, { ok: true, id: x.id });
};
