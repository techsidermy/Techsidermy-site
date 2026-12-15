/* Tracked link for marketing emails: /go?u=<url>&e=<email>&c=<campaign>&t=<signature>
   Marks the reader active (re-engagement uses this), then redirects with UTM tags so Umami sees the campaign.
   Signed, so it can't be used as an open redirect. */
const M = require('../lib/mail.js');
exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  const u = String(q.u || ''), e = String(q.e || '').toLowerCase(), c = String(q.c || 'email');
  if (!u || q.t !== M.sign(u + '|' + e + '|' + c)) return { statusCode: 302, headers: { Location: M.SITE } };
  if (e) await M.svc(`subscribers?email=eq.${encodeURIComponent(e)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_active: new Date().toISOString() }) }).catch(() => {});
  let dest = u;
  try {
    const x = new URL(u);
    if (x.hostname === 'techsidermy.store') {
      if (!x.searchParams.has('utm_source')) { x.searchParams.set('utm_source', 'email'); x.searchParams.set('utm_medium', 'email'); x.searchParams.set('utm_campaign', c); }
      dest = x.toString();
    }
  } catch (err) { dest = M.SITE; }
  return { statusCode: 302, headers: { Location: dest, 'Cache-Control': 'no-store' } };
};
