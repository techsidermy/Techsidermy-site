/* Shop checkout for one-of-one pieces (js/data.js: status 'available' + price).
   GET  ?nums=0004,0005            → { status: { '0004': 'available' | 'held' | 'sold' } }   live, for the shop + product pages
   POST { release: <session id> }  → frees a hold when the buyer closes checkout without paying
   POST { num, ui: 'custom', hold } → { clientSecret, publishableKey, total, ship } for the in-page checkout drawer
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
  // the buyer closed checkout without paying: free the piece right away (only the session's owner knows its id)
  if (d.release && /^cs_[A-Za-z0-9_]+$/.test(d.release)) {
    const rows = await M.svc(`shop_orders?session_id=eq.${encodeURIComponent(d.release)}&status=eq.pending&select=session_id`).catch(() => []);
    if (rows && rows.length) {
      await S.api(`checkout/sessions/${d.release}/expire`, {}).catch(() => null);
      await M.svc(`shop_orders?session_id=eq.${encodeURIComponent(d.release)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'expired' }) }).catch(() => null);
    }
    return M.json(200, { released: true });
  }
  const piece = SHOP.find((p) => p.num === d.num);
  if (!piece || piece.status !== 'available') return M.json(404, { error: 'not for sale' });
  if (!S.ready()) return M.json(200, { offline: true });

  const rows = await orders([piece.num]);
  // the same browser reopening checkout releases its own earlier hold instead of blocking itself
  const own = (rows || []).find((r) => r.status === 'pending' && d.hold && r.session_id === d.hold);
  if (own) {
    await S.api(`checkout/sessions/${own.session_id}/expire`, {}).catch(() => null);
    await M.svc(`shop_orders?session_id=eq.${encodeURIComponent(own.session_id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'expired' }) }).catch(() => null);
  }
  const st = statusOf(piece.num, (rows || []).filter((r) => r !== own), piece);
  if (st === 'sold') return M.json(200, { sold: true });
  if (st === 'held') return M.json(200, { held: true });

  const embedded = d.ui === 'custom' && S.publishable();
  const meta = { kind: 'shop', num: piece.num };
  const expires = Math.floor(Date.now() / 1000) + HOLD_MIN * 60 + 30;
  const back = `${M.SITE}/specimen-${piece.num}`;
  let s;
  try {
    s = await S.api('checkout/sessions', {
      mode: 'payment',
      line_items: [
        { quantity: 1, price_data: { currency: 'usd', unit_amount: S.cents(piece.price),
          product_data: { name: `${piece.name} · Specimen Nº ${piece.num}`, description: `One of one. ${piece.device || ''}, dissected and framed${piece.size ? ' · ' + piece.size : ''}.`.trim(),
            ...(piece.image ? { images: [`${M.SITE}/${piece.image}`] } : {}) } } },
        ...(piece.ship ? [{ quantity: 1, price_data: { currency: 'usd', unit_amount: S.cents(piece.ship),
          product_data: { name: 'Insured shipping', description: 'Double-boxed, corner-protected, signature on delivery.' } } }] : [])
      ],
      metadata: meta,
      payment_intent_data: { metadata: meta, description: `Techsidermy · Specimen Nº ${piece.num} · ${piece.name}` },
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
  if (rows) await M.svc('shop_orders', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({
    num: piece.num, session_id: s.id, status: 'pending', amount: piece.price + (piece.ship || 0), expires_at: new Date(expires * 1000).toISOString() }) }).catch((e) => console.error('hold', e));
  if (embedded) return M.json(200, { clientSecret: s.client_secret, publishableKey: S.publishable(), session: s.id, price: piece.price, ship: piece.ship || 0 });
  return M.json(200, { url: s.url, session: s.id });
};
