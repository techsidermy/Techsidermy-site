/* The automated marketing emails, in one place so they read as a set.
   Every link is tracked (M.track: marks the reader active + UTM tags); every email carries unsubscribe + the mailing address. */
const M = require('./mail.js');
const W = `${M.SITE}/assets/wallpaper/0002-blueprint-phone.png`;
const LISTNAME = { releases: 'releases', files: 'files', notes: 'notes' };
const hdr = (unsub) => ({ 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
const a = (href, label) => `<a href="${M.esc(href)}" style="color:#0F1215;text-decoration:underline;text-underline-offset:3px">${label}</a>`;

/* 01 · day 0: who we are + the wallpaper (replaces the plain confirmation for a first sign-up) */
function welcome1(email, list, address, memberNo) {
  const unsub = M.unsubUrl(email, list), c = 'welcome-1', no = memberNo ? String(memberNo).padStart(4, '0') : '';
  const what = { releases: 'You’ll hear about every new piece before it’s posted anywhere else.', files: 'Each new Last Seen File lands here the day it’s published.', notes: 'You have Bench Access: new pieces 48 hours early at the member price, a vote on what we take apart next, and a monthly note from the bench.' }[list];
  const extra = list !== 'notes' ? M.p(`One more thing: <b style="color:#0F1215">Bench Access</b> is free. Members see new pieces 48 hours before anyone else at the member price, vote on what we take apart next and suggest specimens. ${a(M.track(M.joinUrl(email, 'notes'), email, c), 'Get Bench Access')}.`) : '';
  return { to: email, subject: 'Welcome to the lab', headers: hdr(unsub),
    html: M.layout({ preheader: 'A blueprint for your lock screen, and what happens next.', eyebrow: no ? `Welcome · Member Nº ${no}` : 'Welcome · 01 of 03', title: 'Welcome to the lab',
      body: M.p('Techsidermy takes apart the devices that defined a generation (phones, Game Boys, cameras, iPods) and preserves them as framed, numbered specimens at 1:1.')
        + M.p(what)
        + (list === 'notes' ? M.facts([...(no ? [['Member', `Bench Access Nº ${no}`]] : []), ['Early window', '48 hours before the public'], ['Member price', 'The pre-order price, during the window'], ['Vote + suggest', 'What we take apart next']]) : '')
        + M.p(`A thank-you to start: the Nº 0002 blueprint, sized for your phone. ${a(M.track(W, email, c), 'Download the wallpaper')}.`)
        + extra,
      image: `${M.SITE}/assets/img/email/0002-blueprint.jpg`, cta: { label: 'See the specimens', href: M.track(`${M.SITE}/archive`, email, c) }, unsub, address }),
    text: M.plain('Welcome to the lab.', what, `Your wallpaper: ${W}`, `Shop: ${M.SITE}/archive`, address, 'Unsubscribe: ' + unsub) };
}
/* 02 · day 3: how it's made. Lead image: the frame in six layers (animated GIF of the home page anatomy; Outlook shows the first,
   exploded frame). Second image: the Game Boy from the home study, still, to show what "components" means. */
function welcome2(email, list, address) {
  const unsub = M.unsubUrl(email, list), c = 'welcome-2';
  const fig = (src, alt, cap) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px"><tr><td>
    <img src="${src}" width="498" alt="${M.esc(alt)}" style="display:block;width:100%;max-width:498px;height:auto;border:1px solid #DCE1E4;background:#F3F5F6"></td></tr>
    <tr><td style="padding:8px 0 0;font:500 11px/1.5 'IBM Plex Mono',Menlo,monospace;letter-spacing:.08em;color:#7E8790">${cap}</td></tr></table>`;
  return { to: email, subject: 'How a device becomes a specimen', headers: hdr(unsub),
    html: M.layout({ preheader: 'Six layers, one device, mounted at 1:1.', eyebrow: 'Welcome · 02 of 03', title: 'How a specimen is made',
      body: M.p('Every specimen is built in six layers, from an acid-free backboard to a white wood frame. The device lives in the middle: taken apart by hand, arranged on a plate drawn for it, and mounted at true 1:1.')
        + M.facts([['01 · Dissect', 'Opened by hand, layer by layer'], ['02 · Arrange', 'Its components laid out on a plate drawn for that device'], ['03 · Mount', 'Set at true 1:1 on clear acrylic standoffs'], ['04 · Seal', 'UV-filtering acrylic in a white wood shadowbox'], ['05 · Number', 'Signed, numbered and entered into the Archive']])
        + fig(`${M.SITE}/assets/img/email/gameboy-components.jpg`, 'A Game Boy exploded into its layers', 'INSIDE A GAME BOY · SCREEN LENS TO BACK SHELL')
        + M.p('Every device comes apart differently. On the site you can take three of them apart yourself.'),
      image: `${M.SITE}/assets/img/email/frame-layers.gif`, cta: { label: 'Take one apart', href: M.track(`${M.SITE}/#study`, email, c) }, unsub, address }),
    text: M.plain('How a specimen is made: six layers, one device. Dissect, arrange, mount at 1:1, seal, number.', `${M.SITE}/#study`, address, 'Unsubscribe: ' + unsub) };
}
/* 03 · day 9: what's in your drawer: submit it, donate it, or sell it to us */
function welcome3(email, list, address) {
  const unsub = M.unsubUrl(email, list), c = 'welcome-3';
  const mail = (subj, label) => a(`mailto:techsidermy@gmail.com?subject=${encodeURIComponent(subj)}`, label);
  return { to: email, subject: 'What’s in your drawer?', headers: hdr(unsub),
    html: M.layout({ preheader: 'Frame it, donate it, or sell it to us.', eyebrow: 'Welcome · 03 of 03', title: 'What’s in your drawer?',
      body: M.p('Almost everyone has one: the first phone, the Game Boy from a birthday, the camera from a trip that mattered. It doesn’t work anymore, and it never left.')
        + M.p('There are three ways it can leave the drawer:')
        + M.facts([['Keep it', 'Submit it: dissected, mounted at 1:1, framed with your note on the plate. From $199.'],
          ['Donate it', 'If it becomes a specimen, your quote goes on the plate and you’re credited as its donor when it’s listed.'],
          ['Sell it', 'Tell us what it is and we’ll make you a fair market offer.']])
        + M.p(`To donate or sell, ${mail('Donating a device', 'reply with what you have')} and a photo, and we’ll tell you how to send it. Not sure which? Just tell us what it is.`),
      cta: { label: 'Submit your device', href: M.track(`${M.SITE}/submit`, email, c) }, unsub, address }),
    text: M.plain('What’s in your drawer?', 'Keep it: submit it from $199 at ' + M.SITE + '/submit', 'Donate it: your quote on the plate and credit as donor when it’s listed.', 'Sell it: reply with what it is and a photo for a fair market offer.', address, 'Unsubscribe: ' + unsub) };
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
        + M.p(`When they submit a device or commission a piece, they put <b style="color:#0F1215">your name</b> in “How did you find us?” and we cover their insured return shipping. You’ll hear from us when it happens.`),
      cta: { label: 'Share the page', href: M.track(`${M.SITE}/submit#paths`, email, c) }, address }),
    text: M.plain(`Hi ${first}: friends who submit or commission and put your name in “How did you find us?” get their return shipping on us.`, `${M.SITE}/submit`, address) };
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
const when = (ms) => new Date(ms).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Phoenix' }) + ' AZ';

/* Bench Access: confirmation for a member who joins after another list (first-timers get welcome 01) */
function benchJoined(email, memberNo, address) {
  const unsub = M.unsubUrl(email, 'notes'), c = 'bench-joined', no = String(memberNo || '').padStart(4, '0');
  return { to: email, subject: memberNo ? `Bench Access · Nº ${no}` : 'You have Bench Access', headers: hdr(unsub),
    html: M.layout({ preheader: 'Early windows, member pricing, and a vote on what we take apart.', eyebrow: memberNo ? `Bench Access · Nº ${no}` : 'Bench Access', title: 'You’re on the bench',
      body: M.p('Here’s what membership gets you:')
        + M.facts([['Early window', 'New pieces 48 hours before the public'], ['Member price', 'The pre-order price during the window'], ['Vote', 'Pick what we take apart next'], ['Suggest', 'Send us the device you want to see framed'], ['Salvage Yard', 'Member-only B-stock pieces']])
        + M.p('Keep an eye out for the Bench Access email. Its links unlock early checkout on any device you open them on.'),
      cta: { label: 'Suggest a specimen', href: M.track(`${M.SITE}/bench-access#suggest`, email, c) }, unsub, address }),
    text: M.plain('You’re on the bench' + (memberNo ? ` · Bench Access Nº ${no}` : '') + '.', 'Early windows, member price, votes, suggestions, Salvage Yard.', address, 'Unsubscribe: ' + unsub) };
}
/* Bench Access: the 48-hour early window (or a member-only Salvage Yard piece) */
function benchDrop(x, sub, address) {
  const email = sub.email, unsub = M.unsubUrl(email, 'notes'), c = 'bench-' + x.num;
  const url = M.withKey(x.url, sub.member_no), salvage = !!x.benchOnly;
  const rows = [['Specimen', `Nº ${x.num}`], ['Device', x.device], ['Frame', x.size], ['Member price', M.money(x.benchPrice || x.price) + ' + shipping']];
  if (!salvage && x.benchPrice && x.benchPrice < x.price) rows.push(['Public price', M.money(x.price)]);
  if (!salvage && x.release) rows.push(['Public on', when(x.release)]);
  return { to: email, subject: salvage ? `Salvage Yard · Nº ${x.num} ${x.name}` : `Bench Access · Nº ${x.num} ${x.name}, 48 hours early`, headers: hdr(unsub),
    html: M.layout({ preheader: salvage ? 'A member-only piece. Not listed anywhere else.' : `Yours to claim before anyone else, at ${M.money(x.benchPrice || x.price)}.`,
      eyebrow: `${salvage ? 'Salvage Yard' : 'Bench Access · early window'}${sub.member_no ? ' · Member Nº ' + String(sub.member_no).padStart(4, '0') : ''}`, title: x.name, image: x.image,
      body: M.p(M.esc(x.summary || '')) + M.facts(rows)
        + M.p(salvage ? 'Salvage Yard pieces have a cosmetic flaw that keeps them out of the Archive. They’re only offered to Bench Access, and only once.' : 'It’s one of one. Until the public window opens, only Bench Access can check out, and the first member to do it takes it.'),
      cta: { label: salvage ? 'Claim it' : 'Claim it early', href: M.track(url, email, c) }, unsub, address }),
    text: M.plain(`Bench Access: Nº ${x.num} ${x.name}, ${M.money(x.benchPrice || x.price)} + shipping.`, url, address, 'Unsubscribe: ' + unsub) };
}
/* release list: a piece is for sale (or open for pre-order) */
function dropMail(x, email, address) {
  const unsub = M.unsubUrl(email, 'releases'), c = 'drop-' + x.num;
  const body = M.p(M.esc(x.summary || `${x.name} is now available in the Archive.`))
    + M.facts([['Specimen', `Nº ${x.num}`], ['Device', x.device], ['Frame', x.size], ['Price', M.money(x.price) + ' + shipping'],
      ...(x.preorder && x.priceAfter ? [['After pre-order', M.money(x.priceAfter)]] : [])])
    + M.p(x.preorder ? 'Pre-orders are one of one too: the first order takes it, and it ships the day it’s finished.' : 'It’s one of one. The first order takes it.')
    + M.p(`<span style="color:#7E8790">Want the next one 48 hours early, at the member price? ${a(M.track(M.joinUrl(email, 'notes'), email, c), 'Get Bench Access')}, free.</span>`);
  return { to: email, subject: `${x.preorder ? 'Pre-order open' : 'Now available'}: Nº ${x.num} · ${x.name}`, headers: hdr(unsub),
    html: M.layout({ preheader: `Nº ${x.num} · ${x.name} · ${M.money(x.price)}`, eyebrow: x.preorder ? `Pre-order · Nº ${x.num}` : `Now available · Nº ${x.num}`,
      title: x.name, image: x.image, body, cta: { label: x.preorder ? 'Pre-order it' : 'See the piece', href: M.track(x.url, email, c) }, unsub, address }),
    text: M.plain(`Nº ${x.num} · ${x.name} is ${x.preorder ? 'open for pre-order' : 'now available'}.`, `${M.money(x.price)} + shipping`, x.url, address, 'Unsubscribe: ' + unsub) };
}
/* Files list: a new Last Seen File */
function fileMail(x, email, address) {
  const unsub = M.unsubUrl(email, 'files'), c = 'file-' + x.file, n = String(x.file).padStart(2, '0');
  return { to: email, subject: `Last Seen · File ${n}: ${x.title}`, headers: hdr(unsub),
    html: M.layout({ preheader: x.dek, eyebrow: `Last Seen · File ${n}${x.read ? ' · ' + x.read + ' read' : ''}`, title: x.title, image: x.image,
      body: M.p(M.esc(x.dek)) + (x.device ? M.facts([['Device', x.device]]) : ''), cta: { label: 'Read the File', href: M.track(x.url, email, c) }, unsub, address,
      note: `Have one of these in a drawer? ${a(M.track(M.SITE + '/submit', email, c), 'We’ll frame it for you')}.` }),
    text: M.plain(`Last Seen · File ${x.file}: ${x.title}`, x.dek, x.url, address, 'Unsubscribe: ' + unsub) };
}
module.exports = { benchJoined, benchDrop, dropMail, fileMail, when, welcome1, welcome2, welcome3, deliv1, deliv2, recover, reengage, sendBatch, claim, LISTNAME };
