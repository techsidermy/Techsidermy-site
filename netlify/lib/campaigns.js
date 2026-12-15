/* The automated marketing emails, in one place so they read as a set.
   Every link is tracked (M.track: marks the reader active + UTM tags); every email carries unsubscribe + the mailing address. */
const M = require('./mail.js');
const W = `${M.SITE}/assets/wallpaper/0002-blueprint-phone.png`;
const LISTNAME = { releases: 'releases', files: 'files', notes: 'notes' };
const hdr = (unsub) => ({ 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
const a = (href, label) => `<a href="${M.esc(href)}" style="color:#0F1215;text-decoration:underline;text-underline-offset:3px">${label}</a>`;

/* 01 · day 0: who we are + the wallpaper (replaces the plain confirmation for a first sign-up) */
function welcome1(email, list, address) {
  const unsub = M.unsubUrl(email, list), c = 'welcome-1';
  const what = { releases: 'You’ll hear about every new piece before it’s posted anywhere else.', files: 'Each new Last Seen File lands here the day it’s published.', notes: 'Lab notes arrive once a month: what’s on the bench and what’s next.' }[list];
  const extra = list !== 'notes' ? M.p(`Want the monthly Lab notes too (what’s on the bench, what’s next, a vote on what we take apart)? ${a(M.track(M.joinUrl(email, 'notes'), email, c), 'Add me to Lab notes')}.`) : '';
  return { to: email, subject: 'Welcome to the lab', headers: hdr(unsub),
    html: M.layout({ preheader: 'A blueprint for your lock screen, and what happens next.', eyebrow: 'Welcome · 01 of 03', title: 'Welcome to the lab',
      body: M.p('Techsidermy takes apart the devices that defined a generation (phones, Game Boys, cameras, iPods) and preserves every part as a framed, numbered specimen at 1:1.')
        + M.p(what)
        + M.p(`A thank-you to start: the Nº 0002 blueprint, sized for your phone. ${a(M.track(W, email, c), 'Download the wallpaper')}.`)
        + extra,
      image: `${M.SITE}/assets/img/email/0002-blueprint.jpg`, cta: { label: 'See the specimens', href: M.track(`${M.SITE}/archive`, email, c) }, unsub, address }),
    text: M.plain('Welcome to the lab.', what, `Your wallpaper: ${W}`, `Shop: ${M.SITE}/archive`, address, 'Unsubscribe: ' + unsub) };
}
/* 02 · day 3: how a specimen is made */
function welcome2(email, list, address) {
  const unsub = M.unsubUrl(email, list), c = 'welcome-2';
  return { to: email, subject: 'How a device becomes a specimen', headers: hdr(unsub),
    html: M.layout({ preheader: 'Six layers, one device, every part kept.', eyebrow: 'Welcome · 02 of 03', title: 'How a specimen is made',
      body: M.p('Every piece starts the same way: a device nobody could throw away.')
        + M.facts([['01 · Intake', 'Measured, photographed, numbered'], ['02 · Dissection', 'Taken apart by hand, every screw kept'], ['03 · Blueprint', 'Each part drawn and labelled at 1:1'], ['04 · Mounting', 'Parts set on the printed plate'], ['05 · Frame', 'UV acrylic, white wood, signed and numbered']])
        + M.p('Nothing is replaced and nothing is thrown away. What you see on the wall is exactly what was inside.'),
      image: `${M.SITE}/assets/img/email/0002-plate.jpg`, cta: { label: 'Take one apart', href: M.track(`${M.SITE}/#study`, email, c) }, unsub, address }),
    text: M.plain('How a specimen is made: intake, dissection, blueprint, mounting, frame.', `${M.SITE}/#study`, address, 'Unsubscribe: ' + unsub) };
}
/* 03 · day 9: the ask */
function welcome3(email, list, address) {
  const unsub = M.unsubUrl(email, list), c = 'welcome-3';
  return { to: email, subject: 'What’s in your drawer?', headers: hdr(unsub),
    html: M.layout({ preheader: 'The device you never threw away.', eyebrow: 'Welcome · 03 of 03', title: 'What’s in your drawer?',
      body: M.p('Almost everyone has one: the first phone, the Game Boy from a birthday, the camera from a trip that mattered. It doesn’t work anymore, and it never left.')
        + M.p('Hit reply and tell us what yours is. We read every answer, and a few become the next Files.')
        + M.p('Or send it in. We’ll dissect it, mount every part at 1:1 and frame it with your note on the plate. Commissions start at $199.'),
      cta: { label: 'Commission your own', href: M.track(`${M.SITE}/submit`, email, c) }, unsub, address }),
    text: M.plain('What’s in your drawer? Reply and tell us. Or commission it: ' + M.SITE + '/submit', address, 'Unsubscribe: ' + unsub) };
}
/* after delivery · ~10 days after it ships */
function deliv1(x, address) {
  const email = x.customer_email, c = 'delivery-1', first = String(x.customer_name || '').split(/\s+/)[0] || 'there';
  return { to: email, subject: `How does it look, ${first}?`,
    html: M.layout({ preheader: 'Send us a photo of it on the wall.', eyebrow: `Specimen ${x.num ? 'Nº ' + x.num : ''}`.trim(), title: 'How does it look',
      body: M.p(`Hi ${M.esc(first)}, your ${M.esc(x.device || 'specimen')} should be home by now.`)
        + M.p('If it’s up on a wall, we’d love a photo: just reply with it. With your OK, it may be featured (first name only).')
        + M.p('And if you have a minute, a short review helps the next person decide to send in their own device.'),
      cta: { label: 'Leave a review', href: M.track(`mailto:techsidermy@gmail.com?subject=${encodeURIComponent('Review · ' + (x.device || 'my specimen'))}`, email, c) }, address }),
    text: M.plain(`Hi ${first}, how does it look? Reply with a photo of it on the wall, or a short review.`, address) };
}
/* after delivery · ~24 days: referral */
function deliv2(x, address) {
  const email = x.customer_email, c = 'delivery-2', first = String(x.customer_name || '').split(/\s+/)[0] || 'there';
  return { to: email, subject: 'Know someone with a drawer device?',
    html: M.layout({ preheader: 'Their return shipping is on us.', eyebrow: 'For specimen owners', title: 'Pass it on',
      body: M.p(`Hi ${M.esc(first)}, if someone you know has a device they could never throw away, send them our way.`)
        + M.p(`When they commission, they put <b style="color:#0F1215">your name</b> in “How did you find us?” and we cover their insured return shipping. You’ll hear from us when it happens.`),
      cta: { label: 'Share the commission page', href: M.track(`${M.SITE}/submit`, email, c) }, address }),
    text: M.plain(`Hi ${first}: friends who commission and put your name in “How did you find us?” get their return shipping on us.`, `${M.SITE}/submit`, address) };
}
/* abandoned checkout · one email, about an hour after the hold ran out */
function recover(email, pieces, address) {
  const p = pieces[0], c = 'recover', url = `${M.SITE}/specimen-${p.num}`;
  return { to: email, subject: `Nº ${p.num} is still here, for now`,
    html: M.layout({ preheader: 'One of one. Your hold ran out, but it hasn’t sold.', eyebrow: `Nº ${p.num} · one of one`, title: p.name || 'Still here',
      body: M.p('Your checkout timed out, so the piece went back on the shelf. It hasn’t sold yet.')
        + M.p('There’s only one, so whoever checks out first takes it. If something got in the way, just reply and we’ll help.'),
      image: p.image ? `${M.SITE}/${String(p.image).split('?')[0].replace(/^assets\/img\/(.+)\.webp$/, 'assets/img/email/$1.jpg')}` : null, cta: { label: 'Take another look', href: M.track(url, email, c) }, address }),
    text: M.plain(`Nº ${p.num} is still here, for now. ${url}`, address) };
}
/* re-engagement · once, after ~6 months with no clicks */
function reengage(email, list, address) {
  const unsub = M.unsubUrl(email, list), c = 'reengage';
  return { to: email, subject: 'Still want these?', headers: hdr(unsub),
    html: M.layout({ preheader: 'One click keeps you on the list.', eyebrow: 'Quick check', title: 'Still want these',
      body: M.p('We haven’t seen you in a while, and we only want to email people who want to hear from us.')
        + M.p('Tap below to stay on. If we don’t hear from you in 30 days, we’ll quietly take you off the list.'),
      cta: { label: 'Keep me on the list', href: M.track(`${M.SITE}/?stay=1`, email, c) }, unsub, address }),
    text: M.plain('Still want these? Click to stay on the list: ' + M.track(`${M.SITE}/?stay=1`, email, c), address, 'Unsubscribe: ' + unsub) };
}

/* send many, 100 per Resend batch call */
async function sendBatch(msgs) {
  const key = process.env.RESEND_API_KEY; if (!key) return { skipped: 'RESEND_API_KEY not set', sent: 0 };
  let sent = 0;
  for (let i = 0; i < msgs.length; i += 100) {
    const chunk = msgs.slice(i, i + 100).map((m) => ({ from: 'Techsidermy Lab <lab@techsidermy.store>', reply_to: 'techsidermy@gmail.com', to: [m.to], subject: m.subject, html: m.html, text: m.text, ...(m.headers ? { headers: m.headers } : {}) }));
    const r = await fetch('https://api.resend.com/emails/batch', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(chunk) });
    if (!r.ok) throw new Error('Resend batch ' + r.status + ' ' + (await r.text()).slice(0, 200));
    sent += chunk.length;
  }
  return { sent };
}
/* log once; returns false if it was already logged (so it's never sent twice) */
async function claim(email, kind, ref = '') {
  const rows = await M.svc('email_log?on_conflict=email,kind,ref', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ email: String(email).toLowerCase(), kind, ref }) });
  return !!(rows && rows.length);
}
module.exports = { welcome1, welcome2, welcome3, deliv1, deliv2, recover, reengage, sendBatch, claim, LISTNAME };
