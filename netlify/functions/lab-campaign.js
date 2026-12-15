/* Command center → Email. Lab admins only (Supabase session token).
   POST { action }:
     stats                       list sizes, sign-ups, automation counts, past campaigns, mailing address
     address { address }         save the mailing address every marketing email carries (CAN-SPAM)
     preview { c }               the email as it will look
     test { c }                  send it to yourself
     send { c }                  send to the audience (needs a mailing address), logged in `campaigns`
     poll { id }                 vote tally for a sent campaign's poll
   c = { audience: releases|files|notes|owners|everyone, subject, preheader, title, body, image, cta_label, cta_url,
         poll: { question, options: [..2–4] } }   (a poll adds one-tap vote buttons; votes land in `votes` via vote.js)
   Body: blank line = new paragraph, **bold**, [text](https://link). Every link is tracked (M.track). */
const M = require('../lib/mail.js');
const CP = require('../lib/campaigns.js');
const AUD = ['releases', 'files', 'notes', 'owners', 'everyone'];
const enc = encodeURIComponent;

async function owners() {
  const sp = await M.svc(`specimens?customer_email=not.is.null&stage=not.in.(submitted,cancelled,declined)&select=customer_email`).catch(() => []);
  const so = await M.svc(`shop_orders?status=eq.paid&email=not.is.null&select=email`).catch(() => []);
  const out = await M.svc(`subscribers?list=eq.owners&unsubscribed_at=not.is.null&select=email`).catch(() => []);
  const no = new Set(out.map((r) => r.email.toLowerCase()));
  return [...new Set([...sp.map((r) => r.customer_email), ...so.map((r) => r.email)].map((e) => String(e).trim().toLowerCase()))].filter((e) => e && !no.has(e));
}
async function audience(a) {
  if (a === 'owners') return (await owners()).map((email) => ({ email, list: 'owners' }));
  const rows = await M.svc(`subscribers?unsubscribed_at=is.null&list=neq.owners${a === 'everyone' ? '' : `&list=eq.${a}`}&select=email,list&order=created_at.asc`);
  const seen = new Map(); rows.forEach((r) => { if (!seen.has(r.email)) seen.set(r.email, r); });
  return [...seen.values()];
}
function bodyHtml(text, email, camp) {
  return String(text || '').trim().split(/\n\s*\n/).map((para) => {
    let h = M.esc(para).replace(/\n/g, '<br>');
    h = h.replace(/\*\*(.+?)\*\*/g, '<b style="color:#0F1215">$1</b>');
    h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, t, u) => `<a href="${M.esc(M.track(u.replace(/&amp;/g, '&'), email, camp))}" style="color:#0F1215;text-decoration:underline;text-underline-offset:3px">${t}</a>`);
    return M.p(h);
  }).join('');
}
const pollOf = (c) => { const p = c.poll || {}; const options = (p.options || []).map((o) => String(o || '').trim()).filter(Boolean).slice(0, 4);
  return String(p.question || '').trim() && options.length >= 2 ? { question: String(p.question).trim().slice(0, 140), options: options.map((o) => o.slice(0, 60)) } : null; };
/* one-tap vote buttons; each link is signed for this reader, this campaign and this option */
function pollHtml(poll, email, id) {
  const btn = (o, i) => `<tr><td style="padding:0 0 8px"><a href="${M.esc(`${M.SITE}/.netlify/functions/vote?c=${id}&o=${i}&e=${enc(email)}&t=${M.sign(`vote|${id}|${i}|${email.toLowerCase()}`).slice(0, 24)}`)}" style="display:block;border:1px solid #D5DADF;background:#FFFFFF;padding:13px 16px;font:500 14px/1.3 'IBM Plex Mono',Menlo,monospace;color:#0F1215;text-decoration:none"><span style="color:#E4531B">&#9632;</span>&nbsp;&nbsp;${M.esc(o)}</a></td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;background:#F3F5F6;border:1px solid #E1E5E8"><tr><td style="padding:18px 18px 10px">
    <p style="margin:0 0 4px;font:500 11px/1.4 'IBM Plex Mono',Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:#7E8790">Vote · one tap</p>
    <p style="margin:0 0 14px;font:600 17px/1.35 'IBM Plex Sans',Helvetica,Arial,sans-serif;color:#0F1215">${M.esc(poll.question)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${poll.options.map(btn).join('')}</table></td></tr></table>`;
}
function build(c, email, list, address, camp, id) {
  const poll = pollOf(c);
  const unsub = M.unsubUrl(email, list === 'owners' ? 'owners' : list);
  const href = c.cta_url ? (/^https?:\/\//.test(c.cta_url) ? c.cta_url : `${M.SITE}/${String(c.cta_url).replace(/^\//, '')}`) : null;
  const image = c.image ? (/^https?:\/\//.test(c.image) ? c.image : `${M.SITE}/${String(c.image).replace(/^\//, '')}`) : null;
  return { to: email, subject: c.subject, headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    html: M.layout({ preheader: c.preheader || '', eyebrow: c.eyebrow || ({ notes: 'Bench Access', owners: 'For specimen owners' }[c.audience] || 'Techsidermy Lab'),
      title: c.title || c.subject, image, body: bodyHtml(c.body, email, camp) + (poll ? pollHtml(poll, email, id || 'preview') : ''), cta: href && c.cta_label ? { label: c.cta_label, href: M.track(href, email, camp) } : null, unsub, address }),
    text: M.plain(c.title || c.subject, String(c.body || '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)'), (poll ? `Vote: ${poll.question}\n` + poll.options.map((o, i) => `${o}: ${M.SITE}/.netlify/functions/vote?c=${id || 'preview'}&o=${i}&e=${enc(email)}&t=${M.sign(`vote|${id || 'preview'}|${i}|${email.toLowerCase()}`).slice(0, 24)}`).join('\n') : ''), href || '', address, 'Unsubscribe: ' + unsub) };
}
const slug = (s) => String(s || 'campaign').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'campaign';

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  const me = await M.whoIs(event);
  if (!me || !(await M.isLabAdmin(me.email))) return M.json(401, { error: 'Lab admins only' });
  let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) { return M.json(400, { error: 'bad body' }); }
  const c = b.c || {};

  if (b.action === 'stats') {
    const subs = await M.svc('subscribers?select=email,list,ref,created_at,unsubscribed_at,last_active&order=created_at.desc&limit=5000');
    const active = subs.filter((s) => !s.unsubscribed_at && s.list !== 'owners');
    const count = (l) => active.filter((s) => s.list === l).length;
    const since = Date.now() - 30 * 864e5;
    const logs = await M.svc('email_log?select=kind&limit=10000').catch(() => []);
    const kinds = {}; logs.forEach((l) => { kinds[l.kind] = (kinds[l.kind] || 0) + 1; });
    const camps = await M.svc('campaigns?select=id,audience,subject,sent_at,recipients,created_at,poll&order=created_at.desc&limit=12').catch(() => []);
    const pollIds = camps.filter((x) => x.poll).map((x) => x.id);
    const votes = pollIds.length ? await M.svc(`votes?campaign_id=in.(${pollIds.join(',')})&select=campaign_id,option`).catch(() => []) : [];
    camps.forEach((x) => { if (x.poll) x.tally = x.poll.options.map((o, i) => votes.filter((v) => v.campaign_id === x.id && v.option === i).length); });
    const ann = await M.svc('announcements?select=key,sent_at,recipients&order=sent_at.desc&limit=8').catch(() => []);
    const own = await owners().catch(() => []);
    return M.json(200, { lists: { releases: count('releases'), files: count('files'), notes: count('notes'), owners: own.length, everyone: new Set(active.map((s) => s.email)).size },
      new30: active.filter((s) => Date.parse(s.created_at) > since).length, unsub30: subs.filter((s) => s.unsubscribed_at && Date.parse(s.unsubscribed_at) > since).length,
      active6m: new Set(active.filter((s) => s.last_active && Date.parse(s.last_active) > Date.now() - 180 * 864e5).map((s) => s.email)).size,
      recent: active.slice(0, 10).map((s) => ({ email: s.email, list: s.list, ref: s.ref, at: s.created_at })),
      automations: kinds, campaigns: camps, announcements: ann, address: await M.mailAddress() });
  }
  if (b.action === 'address') {
    const address = String(b.address || '').trim().slice(0, 200);
    await M.svc('lab_settings?id=eq.1', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ mail_address: address || null }) });
    return M.json(200, { ok: true, address });
  }
  if (!AUD.includes(c.audience)) return M.json(400, { error: 'Pick an audience.' });
  if (!String(c.subject || '').trim()) return M.json(400, { error: 'Add a subject line.' });
  const address = await M.mailAddress();
  if (b.action === 'preview') return M.json(200, { html: build(c, me.email, c.audience === 'everyone' ? 'notes' : c.audience, address || '[Your mailing address goes here]', 'preview').html, count: (await audience(c.audience)).length });
  if (b.action === 'test') {
    const r = await M.send({ ...build(c, me.email, c.audience === 'everyone' ? 'notes' : c.audience, address || '[Your mailing address goes here]', 'test'), subject: '[Test] ' + c.subject }).catch((e) => ({ error: String(e.message || e) }));
    return M.json(r.error ? 502 : 200, r.error ? { error: r.error } : { ok: true, to: me.email });
  }
  if (b.action === 'send') {
    if (!address) return M.json(400, { error: 'Add your mailing address first (marketing emails must carry one).' });
    const people = await audience(c.audience);
    if (!people.length) return M.json(400, { error: 'Nobody on that list yet.' });
    const [row] = await M.svc('campaigns', { method: 'POST', body: JSON.stringify({ audience: c.audience, subject: c.subject, preheader: c.preheader || null, title: c.title || null, body: c.body || null, image: c.image || null, cta_label: c.cta_label || null, cta_url: c.cta_url || null, ...(pollOf(c) ? { poll: pollOf(c) } : {}) }) });
    const camp = slug(c.subject);
    const res = await CP.sendBatch(people.map((p) => build(c, p.email, p.list, address, camp, row.id))).catch((e) => ({ error: String(e.message || e) }));
    await M.svc(`campaigns?id=eq.${row.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ sent_at: new Date().toISOString(), recipients: res.sent || 0 }) });
    return M.json(res.error ? 502 : 200, { ...res, id: row.id });
  }
  return M.json(400, { error: 'unknown action' });
};
