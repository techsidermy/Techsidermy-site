/* Runs automatically on every Netlify Forms submission (the intake form posts here as a backup
   copy, and it carries the device photo).
   checkout.js normally saves the submission a moment earlier, from the browser. This function:
     1. attaches the photo to that row, or
     2. if the row never got saved (checkout couldn't be reached), saves it here, so nothing is lost
     3. if payment couldn't start at all, tells the lab (send a payment link from the command center)
        and tells the client a link is on its way.
   The "paid" emails come from stripe-webhook.js. */
const M = require('../lib/mail.js');
const { UUID, rowFromForm } = require('../lib/intake.js');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

exports.handler = async (event) => {
  let payload;
  try { payload = JSON.parse(event.body).payload; } catch (e) { return M.json(400, { error: 'bad payload' }); }
  if (!payload) return M.json(400, { error: 'no payload' });
  // any other Netlify form (contact, signup…): just ping the lab inbox
  if (payload.form_name !== 'intake') {
    const f = payload.data || {};
    if (f['bot-field']) return M.json(200, { ignored: 'honeypot' });
    // list sign-ups that fell back to Netlify Forms: keep the address on the list too
    if ((payload.form_name === 'release-notify' || payload.form_name === 'files-notify') && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(f.email || '').trim())) {
      await M.svc('subscribers?on_conflict=email,list', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify({ email: String(f.email).trim().toLowerCase(), list: payload.form_name === 'files-notify' ? 'files' : 'releases', ref: f.num || f.ref || null }) }).catch(() => {});
    }
    const body = f.message || f.note || f.body || '';
    await M.svc('lab_inbox?on_conflict=ref', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ kind: 'form', sender: f.email || null, sender_name: f.name || null,
        subject: f.subject || `${payload.form_name} form`, preview: String(body).slice(0, 160) || null, ref: 'form:' + (payload.id || Date.now()) }) }).catch(() => {});
    return M.json(200, { inbox: payload.form_name });
  }
  const d = payload.data || {};
  if (d['bot-field']) return M.json(200, { ignored: 'honeypot' });
  const photo = typeof d.photo === 'string' ? d.photo : (d.photo && d.photo.url) || null;
  const id = UUID.test(d.intake_id || '') ? d.intake_id : null;
  const out = { id, photo: !!photo };

  // 1 · find the row checkout.js saved (it usually lands first; give it a few seconds)
  let x = null;
  for (let i = 0; id && i < 5 && !x; i++) {
    [x] = await M.svc(`specimens?id=eq.${id}&select=*`).catch(() => []);
    if (!x) await wait(1200);
  }

  // 2 · save it here if it never arrived
  if (!x) {
    try {
      [x] = await M.svc('specimens', { method: 'POST', body: JSON.stringify({ ...(id ? { id } : {}), ...rowFromForm(d, d.ip || null), photo_url: photo }) });
      out.savedHere = true;
    } catch (e) { out.saveError = String(e.message || e); }
  } else if (photo && !x.photo_url) {
    await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ photo_url: photo }) }).catch(() => {});
  }

  // 3 · payment never started (Stripe offline, or the browser closed before checkout)?
  // Give the browser a moment more, then check once.
  await wait(2000);
  if (x) [x] = await M.svc(`specimens?id=eq.${x.id}&select=*`).catch(() => [x]);
  const stuck = !x || (x.stage === 'submitted' && !x.stripe_session && !Number(x.paid || 0));
  if (stuck) {
    const device = (x && x.device) || rowFromForm(d).device;
    const first = String(d.name || '').trim().split(/\s+/)[0] || 'there';
    out.lab = await M.send({
      to: M.LAB_TO(),
      subject: `Needs a payment link: ${device}${d.name ? ' · ' + d.name : ''}`,
      html: M.layout({ preheader: `${d.name || ''} · ${d.email || ''}`, eyebrow: 'Submission saved · not paid', title: device,
        body: M.p('This submission came in but payment didn’t start. Open it in the command center and tap <b>Send payment link</b>.')
          + M.facts([['Client', d.name], ['Email', d.email], ['Frame', d.frame_size], ['Type', d.device_type], ['Year', d.year]])
          + M.p(x ? 'It’s in Pipeline → Unpaid.' : 'It could not be saved automatically either. Add it by hand from this email.'),
        cta: { label: 'Open the command center', href: `${M.SITE}/lab#pipeline` } }),
      text: M.plain(`Needs a payment link: ${device}`, `${d.name} <${d.email}>`, `${M.SITE}/lab#pipeline`)
    }).catch((e) => ({ error: String(e.message || e) }));
    if (d.email) {
      out.client = await M.send({
        to: d.email,
        subject: `We have your submission: ${device}`,
        html: M.layout({ preheader: 'Your payment link is on its way.', eyebrow: 'Submission received', title: 'Saved, payment link coming',
          body: M.p(`Hi ${M.esc(first)}, your ${M.esc(device)} submission is saved, but the payment page didn’t open. No charge was made. We’ll email you a payment link within one business day, or you can finish now from your status page.`),
          cta: { label: 'Open your status page', href: `${M.SITE}/status` } }),
        text: M.plain(`Hi ${first}, your ${device} submission is saved but payment didn’t start. No charge was made. We’ll email a payment link within one business day.`, `${M.SITE}/status`)
      }).catch((e) => ({ error: String(e.message || e) }));
    }
  }
  // 4 · ping the lab inbox (command center + Bench mode). Skipped quietly if the inbox table isn't there yet.
  await M.svc('lab_inbox?on_conflict=ref', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ kind: 'form', sender: d.email || null, sender_name: d.name || null,
      subject: (x && x.device) || rowFromForm(d).device || 'New submission', preview: String(d.story || d.note || '').slice(0, 160) || null,
      specimen_id: (x && x.id) || null, ref: 'form:' + (payload.id || (x && x.id) || Date.now()) }) }).catch((e) => { out.inbox = String(e.message || e); });
  console.log('intake', JSON.stringify(out));
  return M.json(200, out);
};
