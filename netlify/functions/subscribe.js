/* Email sign-ups: "releases" (tell me when a piece is for sale), "files" (the next Last Seen File) and "notes" (Bench Access:
   early windows, member price, votes; each member gets a number from the bench_member_seq trigger, migration 20261216).
   POST { email, list, ref } → saved in Supabase `subscribers` (migration 20261214), a short confirmation email,
   and a ping in the lab inbox. Announcements themselves go out from deploy-succeeded.js. */
const M = require('../lib/mail.js');
const CP = require('../lib/campaigns.js');
const OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const COPY = {
  releases: { subject: 'You’re on the list', eyebrow: 'Release list', title: 'You’re on the list',
    body: 'When a new specimen goes up for sale in the Archive, you’ll get one email the moment it’s live, before it’s shared anywhere else. Pieces are one of one, so first look matters.',
    cta: { label: 'See what’s for sale', href: `${M.SITE}/archive` } },
  files: { subject: 'You’ll get the next File', eyebrow: 'Last Seen', title: 'You’ll get the next File',
    body: 'Each Last Seen File traces one device from launch to last sighting. When the next one is published, it lands in your inbox. One email per File, nothing else.',
    cta: { label: 'Read the Files', href: `${M.SITE}/last-seen` } },
  notes: { subject: 'You have Bench Access', eyebrow: 'Bench Access', title: 'You’re on the bench',
    body: 'New pieces 48 hours early at the member price, a vote on what we take apart next, and one note a month from the bench.',
    cta: { label: 'Suggest a specimen', href: `${M.SITE}/bench-access#suggest` } }
};

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  let b = {};
  try { b = JSON.parse(event.body || '{}'); } catch (e) { return M.json(400, { error: 'bad body' }); }
  if (b.website) return M.json(200, { ok: true });                    // honeypot
  const email = String(b.email || '').trim().toLowerCase();
  const list = ['files', 'notes'].includes(b.list) ? b.list : 'releases';
  const ref = String(b.ref || '').slice(0, 40) || null;
  if (!OK.test(email) || email.length > 200) return M.json(400, { error: 'Enter a valid email.' });

  let fresh = true, firstEver = false;
  try {
    const any = await M.svc(`subscribers?email=eq.${encodeURIComponent(email)}&select=id`);
    firstEver = !any.length;
    const [row] = await M.svc(`subscribers?email=eq.${encodeURIComponent(email)}&list=eq.${list}&select=id,unsubscribed_at`);
    if (row && !row.unsubscribed_at) fresh = false;
    if (row) await M.svc(`subscribers?id=eq.${row.id}`, { method: 'PATCH', body: JSON.stringify({ unsubscribed_at: null, ref: ref || undefined }) });
    else await M.svc('subscribers', { method: 'POST', body: JSON.stringify({ email, list, ref }) });
  } catch (e) {
    console.error('subscribe save', e.message);
    return M.json(500, { error: 'Couldn’t save that just now. Try again in a moment.' });
  }

  const out = { ok: true, fresh };
  if (fresh) {
    const c = COPY[list], unsub = M.unsubUrl(email, list), address = await M.mailAddress();
    let memberNo = null;
    if (list === 'notes') { const [r] = await M.svc(`subscribers?email=eq.${encodeURIComponent(email)}&list=eq.notes&select=member_no`).catch(() => []); memberNo = r && r.member_no; out.member = memberNo; }
    // a first-ever sign-up gets welcome email 01 (with the wallpaper); 02 and 03 follow from email-cron.js
    if (firstEver && await CP.claim(email, 'welcome1').catch(() => true)) out.mail = await M.send(CP.welcome1(email, list, address, memberNo)).catch((e) => ({ error: String(e.message || e) }));
    else if (list === 'notes') out.mail = await M.send(CP.benchJoined(email, memberNo, address)).catch((e) => ({ error: String(e.message || e) }));
    else out.mail = await M.send({ to: email, subject: c.subject,
      headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      html: M.layout({ preheader: c.body.slice(0, 90), eyebrow: c.eyebrow, title: c.title, body: M.p(c.body), cta: { label: c.cta.label, href: M.track(c.cta.href, email, 'confirm-' + list) }, unsub, address }),
      text: M.plain(c.title + '.', c.body, c.cta.href, 'Unsubscribe: ' + unsub) }).catch((e) => ({ error: String(e.message || e) }));
    await M.svc('lab_inbox?on_conflict=ref', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ kind: 'form', sender: email, subject: list === 'files' ? 'New reader for the next File' : list === 'notes' ? 'New Bench Access member' : 'New release sign-up',
        preview: [memberNo ? `Nº ${String(memberNo).padStart(4, '0')}` : '', ref ? `From ${ref}` : ''].filter(Boolean).join(' · ') || null, ref: `sub:${list}:${email}` }) }).catch(() => {});
  }
  return M.json(200, out);
};
