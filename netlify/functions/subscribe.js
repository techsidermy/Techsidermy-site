/* Email sign-ups: "releases" (tell me when a piece is for sale) and "files" (tell me when the next Last Seen File is out).
   POST { email, list, ref } → saved in Supabase `subscribers` (migration 20261214), a short confirmation email,
   and a ping in the lab inbox. Announcements themselves go out from deploy-succeeded.js. */
const M = require('../lib/mail.js');
const OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const COPY = {
  releases: { subject: 'You’re on the list', eyebrow: 'Release list', title: 'You’re on the list',
    body: 'When a new specimen goes up for sale in the Archive, you’ll get one email the moment it’s live, before it’s shared anywhere else. Pieces are one of one, so first look matters.',
    cta: { label: 'See what’s for sale', href: `${M.SITE}/archive` } },
  files: { subject: 'You’ll get the next File', eyebrow: 'Last Seen', title: 'You’ll get the next File',
    body: 'Each Last Seen File traces one device from launch to last sighting. When the next one is published, it lands in your inbox. One email per File, nothing else.',
    cta: { label: 'Read the Files', href: `${M.SITE}/last-seen` } }
};

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  let b = {};
  try { b = JSON.parse(event.body || '{}'); } catch (e) { return M.json(400, { error: 'bad body' }); }
  if (b.website) return M.json(200, { ok: true });                    // honeypot
  const email = String(b.email || '').trim().toLowerCase();
  const list = b.list === 'files' ? 'files' : 'releases';
  const ref = String(b.ref || '').slice(0, 40) || null;
  if (!OK.test(email) || email.length > 200) return M.json(400, { error: 'Enter a valid email.' });

  let fresh = true;
  try {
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
    const c = COPY[list], unsub = M.unsubUrl(email, list);
    out.mail = await M.send({ to: email, subject: c.subject,
      headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      html: M.layout({ preheader: c.body.slice(0, 90), eyebrow: c.eyebrow, title: c.title, body: M.p(c.body), cta: c.cta, unsub }),
      text: M.plain(c.title + '.', c.body, c.cta.href, 'Unsubscribe: ' + unsub) }).catch((e) => ({ error: String(e.message || e) }));
    await M.svc('lab_inbox?on_conflict=ref', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ kind: 'form', sender: email, subject: list === 'files' ? 'New reader for the next File' : 'New release sign-up',
        preview: ref ? `From ${ref}` : null, ref: `sub:${list}:${email}` }) }).catch(() => {});
  }
  return M.json(200, out);
};
