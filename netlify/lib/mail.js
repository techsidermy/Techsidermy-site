/* Shared email + Supabase helpers for the site's Netlify Functions.
   Environment (Netlify → Site configuration → Environment variables):
     RESEND_API_KEY             Resend API key (sending from lab@techsidermy.store)
     SUPABASE_SERVICE_ROLE_KEY  Supabase service role key (server only, never in the browser)
     LAB_NOTIFY_TO              where lab alerts go (default techsidermy@gmail.com)
     LAB_SHIP_TO                optional: where clients mail their device (shown in the Accepted email)
     NTFY_TOPIC                 optional: phone push via ntfy. Every lab alert email and every lab_inbox line also pings
                                this topic (keep the name long and random: ntfy.sh topics are public to anyone who guesses them)
     NTFY_SERVER / NTFY_TOKEN   optional: self-hosted server (default https://ntfy.sh) / access token for a protected topic
   Without RESEND_API_KEY nothing is sent and the functions report "skipped". */

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://hmjdrurqvqegdcocvdhn.supabase.co';
const ANON = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhtamRydXJxdnFlZ2Rjb2N2ZGhuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1MTI1NTIsImV4cCI6MjEwODA4ODU1Mn0.1_JLkObnjWxykdqkUdl60hs3Le6rwRcgQmafy-UiEM0';
const SITE = 'https://techsidermy.store';
const FROM = 'Techsidermy Lab <lab@techsidermy.store>';
const REPLY_TO = 'techsidermy@gmail.com';
const LAB_TO = () => process.env.LAB_NOTIFY_TO || 'techsidermy@gmail.com';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => (n == null || n === '' ? '' : '$' + Number(n).toFixed(Number(n) % 1 ? 2 : 0));

/* --- phone push (ntfy). Never throws, never holds a function up for more than ~4 s. --- */
const labNo = (s) => String(s || '').replace(/\s+/g, ' ').trim();
async function ping({ title, message, priority = 3, tags = [], click = `${SITE}/lab` }) {
  const topic = process.env.NTFY_TOPIC;
  if (!topic) return { skipped: 'NTFY_TOPIC not set' };
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 4000);
    const r = await fetch(process.env.NTFY_SERVER || 'https://ntfy.sh', {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', ...(process.env.NTFY_TOKEN ? { Authorization: `Bearer ${process.env.NTFY_TOKEN}` } : {}) },
      body: JSON.stringify({ topic, title: labNo(title).slice(0, 120), message: labNo(message).slice(0, 400) || ' ', priority, tags, click })
    });
    clearTimeout(t);
    return { sent: r.ok };
  } catch (e) { return { error: String(e.message || e) }; }
}
// Money first: paid orders, sales and sign-offs ring loud; everything else is a normal buzz.
const URGENT = /\b(paid|sold|sale|order|refund|dispute|failed|declined|expired)\b/i;
const tagsFor = (s) => /paid|sold|sale|order/i.test(s) ? ['moneybag'] : /commission/i.test(s) ? ['package'] : /message|reply|note/i.test(s) ? ['speech_balloon'] : /email/i.test(s) ? ['email'] : ['bell'];
const textOf = (html, text) => text || String(html || '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');

async function send({ to, subject, html, text, headers }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { skipped: 'RESEND_API_KEY not set' };
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, reply_to: REPLY_TO, to: Array.isArray(to) ? to : [to], subject, html, text, ...(headers ? { headers } : {}) })
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Resend ${r.status}: ${body.message || JSON.stringify(body)}`);
  if ([].concat(to).includes(LAB_TO())) await ping({ title: subject, message: textOf(html, text).replace(/^\s*(hi|hello)[^,]*,/i, ''), priority: URGENT.test(subject) ? 4 : 3, tags: tagsFor(subject) });
  return body;
}

/* --- Supabase (service role: bypasses row level security, server only) --- */
function svc(path, opts = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY not set');
  // lab_inbox inserts come back with the rows actually written (duplicates ignored by ref return nothing), so each new line pings once.
  const inbox = /^lab_inbox\b/.test(path) && opts.method === 'POST';
  if (inbox) opts = { ...opts, headers: { ...(opts.headers || {}), Prefer: String((opts.headers || {}).Prefer || '').replace(/return=minimal/, '').replace(/^,|,$/g, '').concat(',return=representation').replace(/^,/, '') } };
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...opts,
    // New sb_secret_ keys go in apikey only (not JWTs); legacy service_role JWTs also need Bearer.
    headers: { apikey: key, ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }), 'Content-Type': 'application/json', Prefer: 'return=representation', ...(opts.headers || {}) }
  }).then(async (r) => {
    const j = await r.json().catch(() => null); if (!r.ok) throw new Error(`Supabase ${r.status}: ${JSON.stringify(j)}`);
    // A new lab_inbox line (emails, forms, sign-ups, suggestions) also buzzes the phone. Lines tied to a specimen
    // skip this: those flows already send the lab an alert email, which pings once.
    if (inbox && Array.isArray(j)) {
      for (const x of j.filter((x) => x && !x.specimen_id)) {
        const signup = /^sub:|bench access|sign-?up|new reader/i.test(`${x.ref} ${x.subject}`);
        await ping({ title: x.subject || (x.kind === 'email' ? 'New email' : 'Lab inbox'), message: [x.sender, x.preview].filter(Boolean).join(' · '),
          priority: signup ? 2 : 3, tags: [x.kind === 'email' ? 'email' : signup ? 'wave' : 'inbox_tray'] });
      }
    }
    return j;
  });
}
/* who is calling, from their Supabase session token */
async function whoIs(event) {
  const h = event.headers.authorization || event.headers.Authorization || '';
  const token = h.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.email ? { id: u.id, email: String(u.email).toLowerCase() } : null;
}
async function isLabAdmin(email) {
  const rows = await svc(`lab_admins?select=email`);
  return rows.some((r) => String(r.email).toLowerCase() === email);
}

/* --- the look: white, quiet, mono labels, one orange mark --- */
function layout({ preheader = '', eyebrow, title, body, cta, image, unsub, address, note }) {
  const row = cta ? `<tr><td style="padding:8px 0 4px"><a href="${esc(cta.href)}" style="display:inline-block;background:#0F1215;color:#ffffff;text-decoration:none;font:600 12px/1 'IBM Plex Mono',Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;padding:14px 18px"><span style="display:inline-block;width:7px;height:7px;background:#E4531B;margin-right:10px;vertical-align:1px"></span>${esc(cta.label)} &rarr;</a></td></tr>` : '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#F3F5F6">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F5F6"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
  <tr><td style="padding:0 0 20px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td valign="middle" style="padding:0 18px 0 0"><img src="${SITE}/assets/img/email/tlab-mark.png" width="28" height="31" alt="" style="display:block;width:28px;height:31px"></td>
    <td valign="middle" style="font:600 15px/1 'IBM Plex Sans Condensed','Arial Narrow',Arial,sans-serif;letter-spacing:.32em;color:#0F1215">TECHSIDERMY<span style="font-size:9px;letter-spacing:.2em;margin-left:4px">LAB</span></td>
  </tr></table></td></tr>
  <tr><td style="background:#ffffff;border:1px solid #DCE1E4;padding:32px 30px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${image ? `<tr><td style="padding:0 0 22px"><a href="${esc((cta && cta.href) || SITE)}"><img src="${esc(image)}" width="498" alt="" style="display:block;width:100%;max-width:498px;height:auto;border:1px solid #DCE1E4;background:#F3F5F6"></a></td></tr>` : ''}
      <tr><td style="font:500 11px/1.4 'IBM Plex Mono',Menlo,Consolas,monospace;letter-spacing:.2em;text-transform:uppercase;color:#7E8790;padding-bottom:12px">${esc(eyebrow)}</td></tr>
      <tr><td style="font:700 26px/1.15 'IBM Plex Sans',Helvetica,Arial,sans-serif;text-transform:uppercase;letter-spacing:-.01em;color:#0F1215;padding-bottom:18px">${esc(title)}<span style="color:#E4531B">.</span></td></tr>
      <tr><td style="font:400 15px/1.6 'IBM Plex Sans',Helvetica,Arial,sans-serif;color:#47505A">${body}</td></tr>
      ${row}
      ${note ? `<tr><td style="padding:22px 0 0;font:400 13px/1.6 'IBM Plex Mono',Menlo,Consolas,monospace;color:#7E8790">${note}</td></tr>` : ''}
    </table>
  </td></tr>
  <tr><td style="padding:18px 2px 0;font:400 11px/1.6 'IBM Plex Mono',Menlo,Consolas,monospace;letter-spacing:.08em;color:#7E8790">Specimens of obsolete technology · Arizona<br>Reply to this email to reach the lab. <a href="${SITE}" style="color:#7E8790">techsidermy.store</a>${address ? `<br>${esc(address)}` : ''}${unsub ? `<br><a href="${esc(unsub)}" style="color:#7E8790">Unsubscribe</a>` : ''}</td></tr>
</table></td></tr></table></body></html>`;
}
const p = (t) => `<p style="margin:0 0 14px">${t}</p>`;
function facts(rows) {
  const r = rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => `<tr><td style="padding:9px 14px 9px 0;border-top:1px solid #EBEEF0;font:500 11px/1.4 'IBM Plex Mono',Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:#7E8790;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:9px 0;border-top:1px solid #EBEEF0;font:400 14px/1.5 'IBM Plex Mono',Menlo,monospace;color:#0F1215">${esc(v)}</td></tr>`).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;border-bottom:1px solid #EBEEF0">${r}</table>`;
}
const quote = (t) => `<div style="margin:4px 0 18px;padding:14px 16px;background:#F3F5F6;border-left:2px solid #0F1215;font:italic 15px/1.55 'Courier Prime','Courier New',monospace;color:#0F1215;white-space:pre-wrap">${esc(t)}</div>`;
const plain = (...lines) => lines.filter(Boolean).join('\n\n') + '\n\n— Techsidermy Lab\ntechsidermy.store';

const json = (code, obj) => ({ statusCode: code, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });

/* signed unsubscribe links (no login needed, can't be guessed) */
const crypto = require('crypto');
const sign = (s) => crypto.createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY || 'tsd').update(s).digest('hex').slice(0, 32);
const unsubToken = (email, list) => sign(String(email).toLowerCase() + '|' + list);
const unsubUrl = (email, list) => `${SITE}/.netlify/functions/unsubscribe?e=${encodeURIComponent(String(email).toLowerCase())}&l=${list}&t=${unsubToken(email, list)}`;
const joinUrl = (email, list) => `${SITE}/.netlify/functions/unsubscribe?a=join&e=${encodeURIComponent(String(email).toLowerCase())}&l=${list}&t=${unsubToken(email, list)}`;
/* every link in a marketing email goes through /go: it marks the reader active (re-engagement) and adds UTM tags for Umami */
const track = (url, email, campaign) => {
  const u = String(url || SITE), e = String(email || '').toLowerCase(), c = String(campaign || 'email');
  return `${SITE}/.netlify/functions/go?u=${encodeURIComponent(u)}&e=${encodeURIComponent(e)}&c=${encodeURIComponent(c)}&t=${sign(u + '|' + e + '|' + c)}`;
};
/* Bench Access member key: "<member_no>.<signature>". Rides on site links as ?ba=…; the site keeps it, shop.js verifies it */
const benchKey = (no) => `${no}.${sign('ba|' + no).slice(0, 16)}`;
const benchCheck = (key) => { const m = /^(\d{1,7})\.([a-f0-9]{16})$/.exec(String(key || '')); return m && sign('ba|' + m[1]).slice(0, 16) === m[2] ? Number(m[1]) : null; };
const withKey = (url, no) => { try { const u = new URL(url); if (no) u.searchParams.set('ba', benchKey(no)); return u.toString(); } catch (e) { return url; } };
/* the mailing address marketing emails carry (CAN-SPAM); set it on the lab's Email page */
async function mailAddress() {
  try { const [r] = await svc('lab_settings?id=eq.1&select=mail_address'); return (r && r.mail_address) || process.env.MAIL_ADDRESS || ''; } catch (e) { return process.env.MAIL_ADDRESS || ''; }
}
module.exports = { ping, benchKey, benchCheck, withKey, sign, track, joinUrl, mailAddress, unsubToken, unsubUrl, SITE, LAB_TO, esc, money, send, svc, whoIs, isLabAdmin, layout, p, facts, quote, plain, json };
