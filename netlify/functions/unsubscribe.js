/* One-click unsubscribe from the release list or the Files list (signed link in every email). */
const M = require('../lib/mail.js');
const page = (title, body) => ({ statusCode: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} · Techsidermy</title>
<style>body{margin:0;background:#F3F5F6;font:400 15px/1.6 'IBM Plex Sans',Helvetica,Arial,sans-serif;color:#47505A;display:grid;place-items:center;min-height:100vh}main{max-width:440px;padding:32px;background:#fff;border:1px solid #DCE1E4;border-radius:10px;margin:16px}
.l{font:500 11px/1.4 'IBM Plex Mono',Menlo,monospace;letter-spacing:.2em;text-transform:uppercase;color:#7E8790}h1{font:700 24px/1.15 'IBM Plex Sans',Helvetica,Arial,sans-serif;text-transform:uppercase;color:#0F1215;margin:10px 0 14px}h1 i{color:#E4531B;font-style:normal}a{color:#0F1215}</style></head>
<body><main><div class="l">Techsidermy Lab</div><h1>${title}<i>.</i></h1><p>${body}</p><p><a href="${M.SITE}">techsidermy.store</a></p></main></body></html>` });

exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  const email = String(q.e || '').toLowerCase(), list = q.l === 'files' ? 'files' : 'releases';
  if (!email || q.t !== M.unsubToken(email, list)) return page('Link expired', 'That unsubscribe link didn’t check out. Reply to any of our emails and we’ll take you off the list by hand.');
  try {
    await M.svc(`subscribers?email=eq.${encodeURIComponent(email)}&list=eq.${list}`, { method: 'PATCH', body: JSON.stringify({ unsubscribed_at: new Date().toISOString() }) });
  } catch (e) { console.error('unsub', e.message); }
  return page('You’re unsubscribed', list === 'files' ? 'You won’t get emails about new Last Seen Files anymore.' : 'You won’t get release emails anymore.');
};
