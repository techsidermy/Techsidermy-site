/* Hourly (schedule in netlify.toml). The automated marketing emails, each sent once per person:
   · welcome series: 01 at sign-up (subscribe.js; caught up here if missed), 02 three days later, 03 six days after that
   · after delivery: "How does it look?" ~10 days after a piece ships, a referral note ~24 days after
   · abandoned checkout: one note about an hour after a shop hold runs out unpaid (piece still unsold)
   · re-engagement: "Still want these?" after 6 months with no clicks; 30 days of silence after that → removed
   · timed pieces: Bench Access early window (48 h before `release`), then the public drop; Salvage Yard pieces to members only
   Log in `email_log` (migration 20261215) makes every step idempotent. */
const M = require('../lib/mail.js');
const CP = require('../lib/campaigns.js');
const DAY = 864e5, iso = (ms) => new Date(ms).toISOString(), now = Date.now();
const enc = encodeURIComponent;

async function welcome(address, out) {
  const subs = await M.svc(`subscribers?unsubscribed_at=is.null&created_at=gte.${iso(now - 30 * DAY)}&select=email,list,created_at&order=created_at.asc`);
  const first = new Map(); subs.forEach((s) => { if (!first.has(s.email)) first.set(s.email, s); });
  if (!first.size) return;
  const logs = await M.svc(`email_log?kind=in.(welcome1,welcome2,welcome3)&email=in.(${[...first.keys()].map((e) => `"${e}"`).join(',')})&select=email,kind,sent_at`);
  const at = (e, k) => { const r = logs.find((l) => l.email === e && l.kind === k); return r ? Date.parse(r.sent_at) : null; };
  for (const [email, s] of first) {
    const w1 = at(email, 'welcome1'), w2 = at(email, 'welcome2'), w3 = at(email, 'welcome3');
    let kind = null;
    if (!w1) kind = 'welcome1';
    else if (!w2 && now - w1 >= 3 * DAY) kind = 'welcome2';
    else if (w2 && !w3 && now - w2 >= 6 * DAY) kind = 'welcome3';
    if (!kind || !(await CP.claim(email, kind))) continue;
    const r = await M.send(CP[kind](email, s.list, address)).catch((e) => ({ error: String(e.message || e) }));
    out.push({ kind, email, ok: !r.error });
  }
}

async function delivery(address, out) {
  const rows = await M.svc(`specimens?shipped_on=not.is.null&customer_email=not.is.null&shipped_on=gte.${iso(now - 60 * DAY).slice(0, 10)}&select=id,num,device,customer_email,customer_name,shipped_on`);
  for (const x of rows) {
    const age = (now - Date.parse(x.shipped_on + 'T12:00:00Z')) / DAY;
    const kind = age >= 24 ? 'deliv2' : age >= 10 ? 'deliv1' : null;
    if (!kind) continue;
    if (kind === 'deliv2') {   // only after 01 went out
      const done = await M.svc(`email_log?email=eq.${enc(x.customer_email.toLowerCase())}&kind=eq.deliv1&ref=eq.${x.id}&select=id`);
      if (!done.length) { if (await CP.claim(x.customer_email, 'deliv1', x.id)) { const r = await M.send(CP.deliv1(x, address)).catch((e) => ({ error: String(e.message || e) })); out.push({ kind: 'deliv1', id: x.id, ok: !r.error }); } continue; }
    }
    if (!(await CP.claim(x.customer_email, kind, x.id))) continue;
    const r = await M.send(CP[kind](x, address)).catch((e) => ({ error: String(e.message || e) }));
    out.push({ kind, id: x.id, ok: !r.error });
  }
}

async function abandoned(address, out) {
  let shop = []; try { shop = require('../lib/shop.json'); } catch (e) { /* none */ }
  const rows = await M.svc(`shop_orders?status=in.(pending,expired)&email=not.is.null&recovered_at=is.null&expires_at=lt.${iso(now - 30 * 60e3)}&expires_at=gt.${iso(now - 2 * DAY)}&select=session_id,num,email`);
  const bySession = new Map(); rows.forEach((r) => { const a = bySession.get(r.session_id) || { email: r.email, nums: [] }; a.nums.push(r.num); bySession.set(r.session_id, a); });
  for (const [session, o] of bySession) {
    await M.svc(`shop_orders?session_id=eq.${enc(session)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ recovered_at: new Date().toISOString() }) });
    // still for sale? (not paid in another checkout, not held right now, still listed)
    const live = await M.svc(`shop_orders?num=in.(${o.nums.map((n) => `"${n}"`).join(',')})&or=(status.eq.paid,and(status.eq.pending,expires_at.gt.${iso(now)}))&select=num`);
    const pieces = o.nums.filter((n) => !live.some((l) => l.num === n)).map((n) => shop.find((p) => p.num === n)).filter((p) => p && p.status === 'available');
    if (!pieces.length) continue;
    // already bought something since? skip
    const paid = await M.svc(`shop_orders?email=eq.${enc(o.email)}&status=eq.paid&paid_at=gt.${iso(now - 2 * DAY)}&select=num`);
    if (paid.length || !(await CP.claim(o.email, 'recover', session))) continue;
    const r = await M.send(CP.recover(o.email, pieces, address)).catch((e) => ({ error: String(e.message || e) }));
    out.push({ kind: 'recover', nums: pieces.map((p) => p.num), ok: !r.error });
  }
}

/* timed pieces: Bench Access gets the early window (release − 48 h unless `early` is set), the release list gets the public drop.
   Salvage Yard (benchOnly) pieces only ever go to Bench Access. Keys in `announcements`: bench:<num>, piece:<num>. */
async function timed(address, out) {
  let LIVE = { pieces: [] }; try { LIVE = require('../lib/announce.json'); } catch (e) { /* none */ }
  for (const x of (LIVE.pieces || []).filter((p) => p.release || p.early || p.benchOnly)) {
    const early = x.early || (x.release ? x.release - 2 * DAY : 0);
    const claimKey = async (key) => { const r = await M.svc('announcements?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ key }) }); return r && r.length; };
    if (now >= early && (!x.release || now < x.release || x.benchOnly) && await claimKey('bench:' + x.num)) {
      const subs = await M.svc('subscribers?list=eq.notes&unsubscribed_at=is.null&select=email,member_no');
      const r = subs.length ? await CP.sendBatch(subs.map((sb) => CP.benchDrop(x, sb, address))).catch((e) => ({ error: String(e.message || e) })) : { sent: 0 };
      await M.svc(`announcements?key=eq.bench:${x.num}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ recipients: r.sent || 0 }) }).catch(() => {});
      await inboxNote(`Bench Access window open: Nº ${x.num}`, r.error ? 'Send failed: ' + r.error : `Emailed ${r.sent || 0} members`, 'announce:bench:' + x.num);
      out.push({ kind: 'bench-drop', num: x.num, ...r });
    }
    if (x.release && !x.benchOnly && now >= x.release && await claimKey('piece:' + x.num)) {
      const subs = await M.svc('subscribers?list=eq.releases&unsubscribed_at=is.null&select=email');
      const r = subs.length ? await CP.sendBatch(subs.map((sb) => CP.dropMail(x, sb.email, address))).catch((e) => ({ error: String(e.message || e) })) : { sent: 0 };
      await M.svc(`announcements?key=eq.piece:${x.num}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ recipients: r.sent || 0 }) }).catch(() => {});
      await inboxNote(`Public release: Nº ${x.num}`, r.error ? 'Send failed: ' + r.error : `Emailed ${r.sent || 0} subscribers`, 'announce:piece:' + x.num);
      out.push({ kind: 'public-drop', num: x.num, ...r });
    }
  }
}
const inboxNote = (subject, preview, ref) => M.svc('lab_inbox?on_conflict=ref', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
  body: JSON.stringify({ kind: 'form', sender: 'lab@techsidermy.store', subject, preview, ref }) }).catch(() => {});

async function reengage(address, out) {
  const old = await M.svc(`subscribers?unsubscribed_at=is.null&created_at=lt.${iso(now - 180 * DAY)}&or=(last_active.is.null,last_active.lt.${iso(now - 180 * DAY)})&select=email,list,last_active`);
  const people = new Map(); old.forEach((s) => { if (!people.has(s.email)) people.set(s.email, s); });
  for (const [email, s] of people) {
    const [asked] = await M.svc(`email_log?email=eq.${enc(email)}&kind=eq.reengage&select=sent_at&order=sent_at.desc&limit=1`);
    if (!asked) {
      if (!(await CP.claim(email, 'reengage', iso(now).slice(0, 7)))) continue;
      const r = await M.send(CP.reengage(email, s.list, address)).catch((e) => ({ error: String(e.message || e) }));
      out.push({ kind: 'reengage', email, ok: !r.error });
    } else if (now - Date.parse(asked.sent_at) > 30 * DAY && (!s.last_active || Date.parse(s.last_active) < Date.parse(asked.sent_at))) {
      await M.svc(`subscribers?email=eq.${enc(email)}&unsubscribed_at=is.null`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ unsubscribed_at: new Date().toISOString() }) });
      out.push({ kind: 'removed-inactive', email });
    }
  }
}

exports.handler = async () => {
  const out = [], address = await M.mailAddress();
  for (const [name, fn] of [['timed', timed], ['welcome', welcome], ['delivery', delivery], ['abandoned', abandoned], ['reengage', reengage]]) {
    try { await fn(address, out); } catch (e) { out.push({ step: name, error: String(e.message || e) }); }
  }
  console.log('email-cron', JSON.stringify(out));
  return { statusCode: 200, body: JSON.stringify(out) };
};
