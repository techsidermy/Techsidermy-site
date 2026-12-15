/* Signed one-click list links in every email:
   leave (default): /unsubscribe?e=&l=&t=          join: /unsubscribe?a=join&e=&l=&t=   (Bench Access opt-in from emails) */
const M = require('../lib/mail.js');
const CP = require('../lib/campaigns.js');
const NAMES = { releases: 'release emails', files: 'emails about new Last Seen Files', notes: 'Bench Access emails', owners: 'specimen owner emails' };
const page = (title, body) => ({ statusCode: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · Techsidermy</title>
<style>body{margin:0;background:#F3F5F6;font:400 15px/1.6 'IBM Plex Sans',Helvetica,Arial,sans-serif;color:#47505A;display:grid;place-items:center;min-height:100vh}main{max-width:440px;padding:32px;background:#fff;border:1px solid #DCE1E4;border-radius:10px;margin:16px}
.l{font:500 11px/1.4 'IBM Plex Mono',Menlo,monospace;letter-spacing:.2em;text-transform:uppercase;color:#7E8790}h1{font:700 24px/1.15 'IBM Plex Sans',Helvetica,Arial,sans-serif;text-transform:uppercase;color:#0F1215;margin:10px 0 14px}h1 i{color:#E4531B;font-style:normal}a{color:#0F1215}</style></head>
<body><main><div class="l">Techsidermy Lab</div><h1>${title}<i>.</i></h1><p>${body}</p><p><a href="${M.SITE}">techsidermy.store</a></p></main></body></html>` });

exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  const email = String(q.e || '').toLowerCase(), list = ['files', 'notes', 'owners'].includes(q.l) ? q.l : 'releases';
  if (!email || q.t !== M.unsubToken(email, list)) return page('Link expired', 'That link didn’t check out. Reply to any of our emails and we’ll sort it by hand.');
  const now = new Date().toISOString();
  try {
    if (q.a === 'join') {
      await M.svc('subscribers?on_conflict=email,list', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ email, list, ref: 'email', unsubscribed_at: null, last_active: now }) });
      if (list === 'notes') {
        const [r] = await M.svc(`subscribers?email=eq.${encodeURIComponent(email)}&list=eq.notes&select=member_no`).catch(() => []);
        const no = r && r.member_no;
        if (await CP.claim(email, 'bench-joined').catch(() => false)) await M.send(CP.benchJoined(email, no, await M.mailAddress())).catch(() => {});
        return page(no ? `Bench Access Nº ${String(no).padStart(4, '0')}` : 'You’re in', 'You’re on the bench: new pieces 48 hours early at the member price, and a vote on what we take apart next. <a href="' + M.SITE + '/bench-access#suggest">Suggest a specimen</a>.');
      }
      return page('You’re in', `You’ll get ${NAMES[list]}.`);
    }
    if (list === 'owners') await M.svc('subscribers?on_conflict=email,list', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ email, list, ref: 'opt-out', unsubscribed_at: now }) });
    else await M.svc(`subscribers?email=eq.${encodeURIComponent(email)}&list=eq.${list}`, { method: 'PATCH', body: JSON.stringify({ unsubscribed_at: now }) });
  } catch (e) { console.error('list link', e.message); }
  return page('You’re unsubscribed', `You won’t get ${NAMES[list]} anymore.`);
};
