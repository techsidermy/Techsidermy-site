/* One-tap poll votes from Bench Access emails: /vote?c=<campaign id>&o=<option>&e=<email>&t=<signature>
   Signed per reader + option (lab-campaign.js pollHtml). One vote per reader per poll; tapping another option changes it.
   Shows a thank-you page with the running tally. */
const M = require('../lib/mail.js');
const UUID = /^[0-9a-f-]{36}$/;
const page = (title, body) => ({ statusCode: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }, body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Vote · Techsidermy</title>
<style>body{margin:0;background:#F3F5F6;font:400 15px/1.6 'IBM Plex Sans',Helvetica,Arial,sans-serif;color:#47505A;display:grid;place-items:center;min-height:100vh}main{width:min(460px,calc(100% - 32px));padding:32px;background:#fff;border:1px solid #DCE1E4;border-radius:10px;margin:16px;box-sizing:border-box}
.l{font:500 11px/1.4 'IBM Plex Mono',Menlo,monospace;letter-spacing:.2em;text-transform:uppercase;color:#7E8790}h1{font:700 24px/1.15 'IBM Plex Sans',Helvetica,Arial,sans-serif;text-transform:uppercase;color:#0F1215;margin:10px 0 14px}h1 i{color:#E4531B;font-style:normal}a{color:#0F1215}
.q{font-weight:600;color:#0F1215;margin:0 0 14px}.r{margin:0 0 12px}.r div{display:flex;justify-content:space-between;font:500 12px/1.4 'IBM Plex Mono',Menlo,monospace;color:#0F1215;margin-bottom:5px}.r b{display:block;height:6px;background:#E6EAED}.r b i{display:block;height:100%;background:#0F1215}.r.me b i{background:#E4531B}.r.me div span:first-child::after{content:"  · your vote";color:#E4531B}</style></head>
<body><main><div class="l">Techsidermy Lab · Bench Access</div><h1>${title}<i>.</i></h1>${body}<p style="margin-top:22px"><a href="${M.SITE}/bench-access#suggest">Suggest a specimen</a> · <a href="${M.SITE}">techsidermy.store</a></p></main></body></html>` });

exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  const id = String(q.c || ''), o = parseInt(q.o, 10), email = String(q.e || '').trim().toLowerCase();
  if (!UUID.test(id) || !(o >= 0 && o < 4) || !email || q.t !== M.sign(`vote|${id}|${o}|${email}`).slice(0, 24)) return page('Link expired', '<p>That vote link didn’t check out. Reply to the email with your pick and we’ll count it by hand.</p>');
  try {
    const [camp] = await M.svc(`campaigns?id=eq.${id}&select=poll,subject`);
    if (!camp || !camp.poll || !camp.poll.options[o]) return page('Poll closed', '<p>This poll isn’t open anymore.</p>');
    await M.svc('votes?on_conflict=campaign_id,email', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ campaign_id: id, email, option: o, voted_at: new Date().toISOString() }) });
    await M.svc(`subscribers?email=eq.${encodeURIComponent(email)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ last_active: new Date().toISOString() }) }).catch(() => {});
    const votes = await M.svc(`votes?campaign_id=eq.${id}&select=option`);
    const n = votes.length, t = camp.poll.options.map((x, i) => votes.filter((v) => v.option === i).length);
    const rows = camp.poll.options.map((x, i) => { const pct = n ? Math.round((t[i] / n) * 100) : 0;
      return `<div class="r${i === o ? ' me' : ''}"><div><span>${M.esc(x)}</span><span>${pct}%</span></div><b><i style="width:${pct}%"></i></b></div>`; }).join('');
    return page('Vote counted', `<p class="q">${M.esc(camp.poll.question)}</p>${rows}<p class="l" style="margin-top:14px">${n} vote${n === 1 ? '' : 's'} so far · tap another option in the email to change yours</p>`);
  } catch (e) {
    console.error('vote', e.message);
    return page('Try again', '<p>We couldn’t record that just now. Tap the button in the email again in a minute.</p>');
  }
};
