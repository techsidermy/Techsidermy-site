/* Runs automatically after every successful Netlify deploy.
   1. Tells IndexNow (Bing, Yandex, Seznam, Naver…; Bing feeds ChatGPT search and Copilot) that the
      site's pages changed, so new specimens and blog Files are recrawled within hours.
      Google doesn't use IndexNow; it reads sitemap.xml on its own schedule.
      The key is public by design: IndexNow checks it against /<key>.txt on this site.
   2. Announces anything newly live to the email lists (migration 20261214):
      a piece that just went on sale → the "releases" list; a newly published Last Seen File → the "files" list.
      netlify/lib/announce.json (written by the build) says what's live; the `announcements` table says what's
      been sent. Each item goes out once, ever. */
const KEY = '8b9bb12c6384f030a171db63cc68bd9a';
const SITE = 'https://techsidermy.store';
const M = require('../lib/mail.js');
let LIVE = { pieces: [], files: [] };
try { LIVE = require('../lib/announce.json'); } catch (e) { /* first build */ }

async function indexNow() {
  const xml = await fetch(`${SITE}/sitemap.xml?t=${Date.now()}`).then((r) => r.text());
  const urlList = [...xml.matchAll(/<loc>(https:\/\/techsidermy\.store[^<]*)<\/loc>/g)].map((m) => m[1]);
  urlList.push(`${SITE}/llms.txt`);
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: 'techsidermy.store', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList })
  });
  return { status: r.status, urls: urlList.length };
}

function pieceMail(x, email, address) {
  const unsub = M.unsubUrl(email, 'releases'), c = 'drop-' + x.num;
  const price = M.money(x.price);
  const body = M.p(M.esc(x.summary || `${x.name} is now available in the Archive.`))
    + M.facts([['Specimen', `Nº ${x.num}`], ['Device', x.device], ['Frame', x.size], ['Price', price + ' + shipping'],
      ...(x.preorder && x.priceAfter ? [['After pre-order', M.money(x.priceAfter)]] : [])])
    + M.p(x.preorder ? 'Pre-orders are one of one too: the first order takes it, and it ships the day it’s finished.' : 'It’s one of one. The first order takes it.')
    + M.p('<span style="color:#7E8790">You’re seeing this first: the list hears about every piece before it’s posted anywhere else.</span>');
  return { to: email, subject: `${x.preorder ? 'Pre-order open' : 'Now available'}: Nº ${x.num} · ${x.name}`,
    headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    html: M.layout({ preheader: `Nº ${x.num} · ${x.name} · ${M.money(x.price)}`, eyebrow: x.preorder ? `Pre-order · Nº ${x.num}` : `Now available · Nº ${x.num}`,
      title: x.name, image: x.image, body, cta: { label: x.preorder ? 'Pre-order it' : 'See the piece', href: M.track(x.url, email, c) }, unsub, address }),
    text: M.plain(`Nº ${x.num} · ${x.name} is ${x.preorder ? 'open for pre-order' : 'now available'}.`, `${price} + shipping`, x.url, 'Unsubscribe: ' + unsub) };
}
function fileMail(x, email, address) {
  const unsub = M.unsubUrl(email, 'files'), c = 'file-' + x.file;
  return { to: email, subject: `Last Seen · File ${String(x.file).padStart(2, '0')}: ${x.title}`,
    headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    html: M.layout({ preheader: x.dek, eyebrow: `Last Seen · File ${String(x.file).padStart(2, '0')}${x.read ? ' · ' + x.read + ' read' : ''}`, title: x.title, image: x.image,
      body: M.p(M.esc(x.dek)) + (x.device ? M.facts([['Device', x.device]]) : ''), cta: { label: 'Read the File', href: M.track(x.url, email, c) }, unsub, address,
      note: `Have one of these in a drawer? <a href="${M.track(M.SITE + '/submit', email, c)}" style="color:#0F1215">We’ll frame it for you</a>.` }),
    text: M.plain(`Last Seen · File ${x.file}: ${x.title}`, x.dek, x.url, 'Unsubscribe: ' + unsub) };
}

async function sendBatch(msgs) {
  const key = process.env.RESEND_API_KEY; if (!key) return { skipped: 'RESEND_API_KEY not set' };
  let sent = 0;
  for (let i = 0; i < msgs.length; i += 100) {
    const chunk = msgs.slice(i, i + 100).map((m) => ({ from: 'Techsidermy Lab <lab@techsidermy.store>', reply_to: 'techsidermy@gmail.com', to: [m.to], subject: m.subject, html: m.html, text: m.text, headers: m.headers }));
    const r = await fetch('https://api.resend.com/emails/batch', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(chunk) });
    if (!r.ok) throw new Error('Resend batch ' + r.status + ' ' + (await r.text()).slice(0, 200));
    sent += chunk.length;
  }
  return { sent };
}

async function announce() {
  const items = [...(LIVE.pieces || []).map((x) => ({ x, list: 'releases', make: pieceMail })), ...(LIVE.files || []).map((x) => ({ x, list: 'files', make: fileMail }))];
  if (!items.length) return [];
  const done = new Set((await M.svc('announcements?select=key')).map((r) => r.key));
  const out = [];
  for (const { x, list, make } of items.filter((i) => !done.has(i.x.key)).slice(0, 4)) {
    // claim it first, so two deploys close together can't both send it
    const claimed = await M.svc('announcements?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ key: x.key }) });
    if (!claimed || !claimed.length) continue;
    const subs = await M.svc(`subscribers?list=eq.${list}&unsubscribed_at=is.null&select=email`);
    const address = await M.mailAddress();
    const res = subs.length ? await sendBatch(subs.map((s) => make(x, s.email, address))).catch((e) => ({ error: String(e.message || e) })) : { sent: 0 };
    await M.svc(`announcements?key=eq.${encodeURIComponent(x.key)}`, { method: 'PATCH', body: JSON.stringify({ recipients: res.sent || 0 }) }).catch(() => {});
    await M.svc('lab_inbox?on_conflict=ref', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify({ kind: 'form', sender: 'lab@techsidermy.store', subject: `Announced: ${list === 'files' ? 'File ' + x.file : 'Nº ' + x.num}`,
        preview: res.error ? 'Send failed: ' + res.error : `Emailed ${res.sent || 0} ${list === 'files' ? 'readers' : 'subscribers'}`, ref: 'announce:' + x.key }) }).catch(() => {});
    out.push({ key: x.key, ...res });
  }
  return out;
}

exports.handler = async (event) => {
  let deploy = {};
  try { deploy = JSON.parse(event.body || '{}').payload || {}; } catch (e) { /* not a deploy event */ }
  if (deploy.context && deploy.context !== 'production') return { statusCode: 200, body: 'skipped: ' + deploy.context };
  const out = {};
  try { out.indexnow = await indexNow(); } catch (e) { out.indexnow = 'failed: ' + (e.message || e); }   // never block anything
  try { out.announced = await announce(); } catch (e) { out.announced = 'failed: ' + (e.message || e); }
  console.log('deploy-succeeded', JSON.stringify(out));
  return { statusCode: 200, body: JSON.stringify(out) };
};
