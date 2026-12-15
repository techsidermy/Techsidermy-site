/* Shop checkout for one-of-one pieces (js/data.js: status 'available' + price).
   GET  ?nums=0004,0005            → { status: { '0004': 'available' | 'held' | 'sold' } }   live, for the shop + product pages
   POST { release: <session id> }  → frees a hold when the buyer closes checkout without paying
   POST { nums: [...], ui: 'custom', hold } (or num) → { clientSecret, publishableKey, total, ship } for the in-page checkout drawer
                                      { url } for Stripe's hosted page (ui: 'hosted', or no publishable key)
                                      { held: true } someone else is mid-checkout · { sold: true } · { offline: true }
   Prices come from netlify/lib/shop.json (written by the build from js/data.js), never from the browser.
   A checkout holds the piece for 30 minutes (Stripe's shortest session) via shop_orders. */
const M = require('../lib/mail.js');
const S = require('../lib/stripe.js');
const SHOP = require('../lib/shop.json');
const NUM = /^\d{1,6}$/;
const HOLD_MIN = 30;

async function orders(nums) {
  try { return await M.svc(`shop_orders?num=in.(${nums.map((n) => `"${n}"`).join(',')})&status=in.(pending,paid)&select=num,status,session_id,expires_at`) || []; }
  catch (e) { return null; }   // table not created yet: no holds, nothing marked sold
}
function statusOf(num, rows, piece) {
  if (!piece || piece.status !== 'available') return 'unavailable';
  const mine = (rows || []).filter((r) => r.num === num);
  if (mine.some((r) => r.status === 'paid')) return 'sold';
  if (mine.some((r) => r.status === 'pending' && Date.parse(r.expires_at) > Date.now())) return 'held';
  return 'available';
}

exports.handler = async (event) => {
  if (event.httpMethod === 'GET') {
    const nums = String((event.queryStringParameters || {}).nums || '').split(',').filter((n) => NUM.test(n)).slice(0, 40);
    if (!nums.length) return M.json(400, { error: 'nums' });
    const rows = await orders(nums);
    const status = Object.fromEntries(nums.map((n) => [n, statusOf(n, rows, SHOP.find((p) => p.num === n))]));
    return { statusCode: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=20' }, body: JSON.stringify({ status }) };
  }
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'GET or POST' });
  let d; try { d = JSON.parse((event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body) || '{}'); } catch (e) { return M.json(400, { error: 'bad json' }); }
  // the buyer typed their email in checkout: keep it on the hold, so an unfinished checkout can get one follow-up (email-cron.js)
  if (d.email && /^cs_[A-Za-z0-9_]+$/.test(d.session || '') && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(d.email).trim())) {
    await M.svc(`shop_orders?session_id=eq.${encodeURIComponent(d.session)}&status=eq.pending`, { method: 'PATCH', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ email: String(d.email).trim().toLowerCase() }) }).catch(() => null);
    return M.json(200, { ok: true });
  }
  // the buyer closed checkout without paying: free the piece right away (only the session's owner knows its id)
  if (d.release && /^cs_[A-Za-z0-9_]+$/.test(d.release)) {
    const rows = await M.svc(`shop_orders?session_id=eq.${encodeURIComponent(d.release)}&status=eq.pending&select=session_id`).catch(() => []);
    if (rows && rows.length) {
      await S.api(`checkout/sessions/${d.release}/expire`, {}).catch(() => null);
      await M.svc(`shop_orders?session_id=eq.${encodeURIComponent(d.release)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'expired' }) }).catch(() => null);
    }
    return M.json(200, { released: true });
  }
  // one piece (num) or a cart (nums): every piece must be for sale and free
  const nums = [...new Set([].concat(d.nums || d.num || []).map(String).filter((n) => NUM.test(n)))].slice(0, 10);
  let pieces = nums.map((n) => SHOP.find((p) => p.num === n)).filter((p) => p && p.status === 'available');
  if (!nums.length || pieces.length !== nums.length) return M.json(404, { error: 'not for sale', nums });
  // Bench Access: before a piece's public release (and always for Salvage Yard pieces) only members can check out, at the member price
  const now = Date.now();
  const gated = (p) => p.benchOnly || (p.release && now < p.release);
  let member = null;
  if (pieces.some(gated)) {
    const no = M.benchCheck(d.ba);
    if (no) { const [m] = await M.svc(`subscribers?list=eq.notes&member_no=eq.${no}&unsubscribed_at=is.null&select=email,member_no`).catch(() => []); member = m || null; }
    const early = (p) => p.early || (p.release ? p.release - 2 * 864e5 : 0);
    const closed = pieces.filter((p) => gated(p) && (!member || now < early(p)));
    if (closed.length) return M.json(403, { bench: true, member: !!member, nums: closed.map((p) => p.num), release: closed[0].release || null });
    pieces = pieces.map((p) => (gated(p) ? { ...p, price: p.benchPrice || p.price, bench: true } : p));
  }
  if (!S.ready()) return M.json(200, { offline: true });

  const rows = await orders(nums);
  // the same browser reopening checkout releases its own earlier hold instead of blocking itself
  const own = d.hold ? (rows || []).filter((r) => r.status === 'pending' && r.session_id === d.hold) : [];
  if (own.length) {
    await S.api(`checkout/sessions/${d.hold}/expire`, {}).catch(() => null);
    await M.svc(`shop_orders?session_id=eq.${encodeURIComponent(d.hold)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'expired' }) }).catch(() => null);
  }
  const others = (rows || []).filter((r) => !own.includes(r));
  const sold = nums.filter((n) => statusOf(n, others, SHOP.find((p) => p.num === n)) === 'sold');
  const held = nums.filter((n) => statusOf(n, others, SHOP.find((p) => p.num === n)) === 'held');
  if (sold.length) return M.json(200, { sold });
  if (held.length) return M.json(200, { held });

  const embedded = d.ui === 'custom' && S.publishable();
  const label = pieces.length > 1 ? `${pieces.length} specimens` : `Specimen Nº ${pieces[0].num}`;
  const meta = { kind: 'shop', num: pieces[0].num, nums: nums.join(','), ...(member ? { bench: String(member.member_no), prices: pieces.map((p) => p.price).join(',') } : {}) };
  const expires = Math.floor(Date.now() / 1000) + HOLD_MIN * 60 + 30;
  const back = `${M.SITE}/specimen-${pieces[0].num}`;
  const shipTotal = pieces.reduce((a, p) => a + Number(p.ship || 0), 0);
  let s;
  try {
    s = await S.api('checkout/sessions', {
      mode: 'payment',
      line_items: [
        ...pieces.map((piece) => ({ quantity: 1, price_data: { currency: 'usd', unit_amount: S.cents(piece.price),
          product_data: { name: `${piece.name} · Specimen Nº ${piece.num}${piece.preorder ? ' (pre-order)' : ''}${piece.bench ? ' · Bench Access price' : ''}`, description: `${piece.preorder ? 'Pre-order: ships the day it’s finished. ' : ''}One of one. ${piece.device || ''}, dissected and framed${piece.size ? ' · ' + piece.size : ''}.`.trim(),
            ...(piece.image ? { images: [`${M.SITE}/${piece.image}`] } : {}) } } })),
        ...(shipTotal ? [{ quantity: 1, price_data: { currency: 'usd', unit_amount: S.cents(shipTotal),
          product_data: { name: 'Insured shipping', description: `Double-boxed, corner-protected, tracked${pieces.length > 1 ? ` · ${pieces.length} pieces` : ''}.` } } }] : [])
      ],
      metadata: meta,
      payment_intent_data: { metadata: meta, description: `Techsidermy · ${label}` },
      shipping_address_collection: { allowed_countries: ['US'] },
      allow_promotion_codes: 'true',
      expires_at: expires,
      ...(embedded
        ? { ui_mode: 'custom', return_url: `${back}?paid=1#buy` }
        : { phone_number_collection: { enabled: 'true' }, success_url: `${back}?paid=1#buy`, cancel_url: `${back}#buy` })
    });
  } catch (e) {
    console.error('shop checkout', e);
    return M.json(502, { error: 'checkout unavailable' });
  }
  if (rows) await M.svc('shop_orders', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(pieces.map((piece) => ({
    num: piece.num, session_id: s.id, status: 'pending', amount: piece.price + (piece.ship || 0), expires_at: new Date(expires * 1000).toISOString() }))) }).catch((e) => console.error('hold', e));
  if (embedded) return M.json(200, { clientSecret: s.client_secret, publishableKey: S.publishable(), session: s.id, price: pieces.reduce((a, p) => a + p.price, 0), ship: shipTotal });
  return M.json(200, { url: s.url, session: s.id });
};
