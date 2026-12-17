/* Resend inbound → lab inbox.
   Gmail (techsidermy@gmail.com) forwards a copy of incoming mail to the Resend receiving address;
   Resend posts an `email.received` webhook here and we save a small row (sender, subject, preview)
   to lab_inbox so the command center and Bench mode can ping. Gmail keeps the original: reply there.
   Env: RESEND_INBOUND_SECRET (the webhook's signing secret, whsec_…), RESEND_API_KEY (for the preview).
   Gmail's own forwarding-confirmation mail is skipped so it never shows as a message, and so is bulk mail
   (newsletters, promotions: anything with List-Unsubscribe, List-Id or Precedence: bulk). */
const crypto = require('crypto');
const M = require('../lib/mail.js');

function verify(event) {
  const secret = process.env.RESEND_INBOUND_SECRET;
  if (!secret) return false;
  const h = Object.fromEntries(Object.entries(event.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  const id = h['svix-id'], ts = h['svix-timestamp'], sigs = h['svix-signature'];
  if (!id || !ts || !sigs) return false;
  if (Math.abs(Date.now() / 1e3 - Number(ts)) > 600) return false;
  const body = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const want = crypto.createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest('base64');
  return sigs.split(' ').some((s) => { const v = s.split(',')[1] || ''; return v.length === want.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(want)); });
}

const nameAndAddr = (s) => { const m = String(s || '').match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/); return m ? { name: m[1].trim() || null, addr: m[2].trim() } : { name: null, addr: String(s || '').trim() || null }; };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  if (!verify(event)) return M.json(401, { error: 'bad signature' });
  let ev; try { ev = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body); } catch (e) { return M.json(400, { error: 'bad json' }); }
  if (ev.type !== 'email.received') return M.json(200, { ignored: ev.type });
  const d = ev.data || {};

  // the original sender: Gmail forwards keep From intact; full headers (display name) come from the API
  let from = nameAndAddr(d.from), subject = d.subject || '', preview = '', bulk = false;
  if (process.env.RESEND_API_KEY && d.email_id) {
    try {
      const r = await fetch(`https://api.resend.com/emails/receiving/${d.email_id}`, { headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` } });
      if (r.ok) {
        const e = await r.json();
        const hf = e.headers && (e.headers.from || e.headers.From);
        if (hf) from = nameAndAddr(hf);
        const H = Object.fromEntries(Object.entries(e.headers || {}).map(([k, v]) => [k.toLowerCase(), String(v)]));
        bulk = !!H['list-unsubscribe'] || /bulk|list/i.test(H.precedence || '') || !!H['list-id'];
        subject = e.subject || subject;
        preview = clip(e.text || String(e.html || '').replace(/<[^>]+>/g, ' '), 160);
      }
    } catch (e) { /* metadata is enough */ }
  }
  if (/forwarding-noreply@google\.com/i.test(from.addr || '') || /Gmail Forwarding Confirmation/i.test(subject)) return M.json(200, { ignored: 'gmail confirmation' });
  if (/techsidermy\.store$/i.test(from.addr || '')) return M.json(200, { ignored: 'our own mail' });
  // newsletters and promotions (List-Unsubscribe / Precedence: bulk) stay in Gmail; the lab inbox is for people
  if (bulk) return M.json(200, { ignored: 'bulk' });

  try {
    await M.svc('lab_inbox?on_conflict=ref', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ kind: 'email', sender: from.addr, sender_name: from.name, subject: clip(subject, 200) || '(no subject)', preview, ref: 'resend:' + (d.email_id || ev.created_at) }) });
  } catch (e) { return M.json(500, { error: String(e.message || e) }); }
  return M.json(200, { ok: true });
};
