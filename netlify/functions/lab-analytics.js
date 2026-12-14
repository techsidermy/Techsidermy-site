/* Website analytics for the command center (lab admins only).
   Reads Umami through the read-only share link created in Umami
   (Website → Settings → Share → "Command center"). That link is public by design and
   only exposes the views ticked there, so no Umami API key (paid plan) is needed.
   If the share link is deleted or recreated, update SHARE_ID below.
   GET ?days=7|30|90 → { stats, series, pages, sources, channels, devices, countries, events } */
const M = require('../lib/mail.js');

const SHARE_ID = 'KvKFZPIXRHysjBLS';
const GATEWAY = 'https://gateway-us.umami.is/api';
const TZ = 'America/Phoenix';
let cached = null;   // { token, websiteId, at }

async function share() {
  if (cached && Date.now() - cached.at < 30 * 60e3) return cached;
  const r = await fetch(`${GATEWAY}/share/${SHARE_ID}`);
  if (!r.ok) throw new Error(`share link ${r.status}`);
  const s = await r.json();
  cached = { token: s.token, websiteId: s.websiteId, at: Date.now() };
  return cached;
}

async function get(path, s) {
  const r = await fetch(`${GATEWAY}/websites/${s.websiteId}${path}`, {
    headers: { 'x-umami-share-token': s.token, 'x-umami-share-context': '1', Accept: 'application/json' }
  });
  if (r.status === 401) { cached = null; throw new Error('share token expired'); }
  if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status}`);
  return r.json();
}

exports.handler = async (event) => {
  const user = await M.whoIs(event);
  if (!user || !(await M.isLabAdmin(user.email))) return M.json(401, { error: 'lab admins only' });
  const days = [7, 30, 90].includes(Number(event.queryStringParameters && event.queryStringParameters.days)) ? Number(event.queryStringParameters.days) : 7;
  const endAt = Date.now(), startAt = endAt - days * 864e5;
  const q = `startAt=${startAt}&endAt=${endAt}`;
  // funnels can start later than the window (lab_settings.funnel_from, set by "Reset funnels")
  const from = Number(event.queryStringParameters && event.queryStringParameters.from) || 0;
  const fStart = from > startAt && from < endAt ? from : 0;
  const fq = `startAt=${fStart}&endAt=${endAt}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const s = await share();
      const metric = (type, limit = 10) => get(`/metrics?${q}&type=${type}&limit=${limit}`, s).catch(() => []);
      const [stats, series, pages, sources, channels, devices, countries, events] = await Promise.all([
        get(`/stats?${q}`, s),
        get(`/pageviews?${q}&unit=day&timezone=${encodeURIComponent(TZ)}`, s).catch(() => ({})),
        metric('path'), metric('referrer'), metric('channel'), metric('device'), metric('country'), metric('event', 20)
      ]);
      let funnel = null;
      if (from >= endAt) funnel = { startAt: endAt, stats: { visitors: 0 }, events: [], pages: [] };
      else if (fStart) {
        const fm = (type, limit) => get(`/metrics?${fq}&type=${type}&limit=${limit}`, s).catch(() => []);
        const [fs, fe, fp] = await Promise.all([get(`/stats?${fq}`, s), fm('event', 20), fm('path', 50)]);
        funnel = { startAt: fStart, stats: fs, events: fe, pages: fp };
      }
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, max-age=120' },
        body: JSON.stringify({ days, startAt, endAt, funnel, stats, series, pages, sources, channels, devices, countries, events })
      };
    } catch (e) {
      if (attempt === 1 || !/expired/.test(e.message)) return M.json(502, { error: String(e.message || e) });
    }
  }
};
