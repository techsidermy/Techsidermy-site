/* Runs automatically after every successful Netlify deploy.
   Tells IndexNow (Bing, Yandex, Seznam, Naver…; Bing feeds ChatGPT search and Copilot) that the
   site's pages changed, so new specimens and blog Files are recrawled within hours.
   Google doesn't use IndexNow; it reads sitemap.xml on its own schedule.
   The key is public by design: IndexNow checks it against /<key>.txt on this site. */
const KEY = '8b9bb12c6384f030a171db63cc68bd9a';
const SITE = 'https://techsidermy.store';

exports.handler = async (event) => {
  let deploy = {};
  try { deploy = JSON.parse(event.body || '{}').payload || {}; } catch (e) { /* not a deploy event */ }
  if (deploy.context && deploy.context !== 'production') return { statusCode: 200, body: 'skipped: ' + deploy.context };

  try {
    const xml = await fetch(`${SITE}/sitemap.xml?t=${Date.now()}`).then((r) => r.text());
    const urlList = [...xml.matchAll(/<loc>(https:\/\/techsidermy\.store[^<]*)<\/loc>/g)].map((m) => m[1]);
    urlList.push(`${SITE}/llms.txt`);
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: 'techsidermy.store', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList })
    });
    console.log('indexnow', r.status, urlList.length, 'urls');
    return { statusCode: 200, body: JSON.stringify({ indexnow: r.status, urls: urlList.length }) };
  } catch (e) {
    console.error('indexnow', e);
    return { statusCode: 200, body: 'indexnow failed: ' + (e.message || e) };   // never block anything
  }
};
