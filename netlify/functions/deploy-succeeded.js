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
const CP = require('../lib/campaigns.js');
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

async function announce() {
  // timed pieces (an early window / public release time) and Salvage Yard pieces go out from email-cron.js on schedule
  const items = [...(LIVE.pieces || []).filter((x) => !x.benchOnly && !x.release && !x.early).map((x) => ({ x, list: 'releases', make: CP.dropMail })),
    ...(LIVE.files || []).map((x) => ({ x, list: 'files', make: CP.fileMail }))];
  if (!items.length) return [];
  const done = new Set((await M.svc('announcements?select=key')).map((r) => r.key));
  const out = [];
  for (const { x, list, make } of items.filter((i) => !done.has(i.x.key)).slice(0, 4)) {
    // claim it first, so two deploys close together can't both send it
    const claimed = await M.svc('announcements?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ key: x.key }) });
    if (!claimed || !claimed.length) continue;
    const subs = await M.svc(`subscribers?list=eq.${list}&unsubscribed_at=is.null&select=email`);
    const address = await M.mailAddress();
    const res = subs.length ? await CP.sendBatch(subs.map((s) => make(x, s.email, address))).catch((e) => ({ error: String(e.message || e) })) : { sent: 0 };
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
