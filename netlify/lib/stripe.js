/* Stripe helpers for the payment functions. No SDK: plain HTTPS calls.
   Env vars (Netlify → Site configuration → Environment variables):
     STRIPE_SECRET_KEY       sk_live_… (or sk_test_… while testing)
     STRIPE_PUBLISHABLE_KEY  pk_live_… (or pk_test_…): lets the Submit page show the payment fields in-page
     STRIPE_WEBHOOK_SECRET   whsec_… from the webhook endpoint for /.netlify/functions/stripe-webhook
   The API version is pinned so a Stripe update can never change behaviour underneath us.
   The Submit page loads the matching Stripe.js build (js.stripe.com/clover/stripe.js). */
const crypto = require('crypto');
const PRICING = require('./pricing.json');
const M = require('./mail.js');

const VERSION = '2025-09-30.clover';
const ready = () => !!process.env.STRIPE_SECRET_KEY;
const publishable = () => process.env.STRIPE_PUBLISHABLE_KEY || '';
const cents = (n) => Math.round(Number(n || 0) * 100);
const tier = (size) => PRICING.tiers[size] || null;
const total = (t) => (t ? t.price + (t.ship || 0) : null);   // commission + return shipping
const quoteTotal = (t, device) => (t ? Math.round((t.price + (t.ship || 0) + Number(device || 0)) * 100) / 100 : null);   // a request's quote
/* a quote's pay link: never expires on its own (it opens a fresh Checkout each time), can't be guessed */
const payLink = (id) => `${M.SITE}/.netlify/functions/checkout?pay=${id}&t=${M.sign('pay|' + id).slice(0, 24)}`;
const payCheck = (id, t) => !!id && !!t && M.sign('pay|' + id).slice(0, 24) === t;

/* Stripe wants nested form fields: a[b][0][c]=… */
function form(obj, prefix, out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
  }
  return out.join('&');
}

async function api(path, params, method) {
  if (!ready()) throw new Error('STRIPE_SECRET_KEY not set');
  const m = method || (params ? 'POST' : 'GET');
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: m,
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': VERSION },
    body: m === 'POST' && params ? form(params) : undefined
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Stripe: ${(j.error && j.error.message) || r.status}`);
  return j;
}

/* Verify the Stripe-Signature header (t=…,v1=…) against the raw body. */
function verify(rawBody, header, secret, toleranceSec = 600) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=')).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v]));
  const sigs = header.split(',').filter((kv) => kv.trim().startsWith('v1=')).map((kv) => kv.trim().slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const want = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`, 'utf8').digest('hex');
  return sigs.some((s) => s.length === want.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want)));
}

/* A Checkout Session for one specimen.
   kind 'commission': the commission plus insured return shipping, as two lines.
   kind 'balance':    a size upgrade's difference.
   ui 'custom': payment fields embedded in the Submit page (returns client_secret);
   otherwise Stripe's hosted page (returns url), used for emailed links and as the fallback. */
async function checkout(x, kind, amount, ui) {
  const embedded = ui === 'custom';
  const t = tier(x.frame_size);
  const base = { specimen_id: x.id, kind };
  let items;
  if (kind === 'commission') {
    if (!t) throw new Error(`no price for frame size ${x.frame_size}`);
    items = [
      { quantity: 1, price_data: { currency: 'usd', unit_amount: cents(t.price),
        product_data: { name: `Specimen commission · Size ${x.frame_size} (${t.frame})`,
          description: `${x.device}: dissected by hand, mounted 1:1 on a custom plate, framed and numbered.` } } },
      { quantity: 1, price_data: { currency: 'usd', unit_amount: cents(t.ship),
        product_data: { name: `Insured return shipping · size ${x.frame_size}`, description: 'Double-boxed, corner-protected, insured.' } } }
    ];
  } else if (kind === 'request') {
    // a request the lab has quoted: commission + the device we source + return shipping
    if (!t) throw new Error(`no price for frame size ${x.frame_size}`);
    items = [
      { quantity: 1, price_data: { currency: 'usd', unit_amount: cents(t.price),
        product_data: { name: `Specimen commission · Size ${x.frame_size} (${t.frame})`,
          description: `${x.device}: dissected by hand, mounted 1:1 on a custom plate, framed and numbered.` } } },
      ...(Number(x.device_price) > 0 ? [{ quantity: 1, price_data: { currency: 'usd', unit_amount: cents(x.device_price),
        product_data: { name: `The device · ${x.device}`, description: 'Found, bought and checked by the lab for your piece.' } } }] : []),
      { quantity: 1, price_data: { currency: 'usd', unit_amount: cents(t.ship),
        product_data: { name: `Insured shipping · size ${x.frame_size}`, description: 'Double-boxed, corner-protected, insured.' } } }
    ];
  } else {
    items = [{ quantity: 1, price_data: { currency: 'usd', unit_amount: cents(amount),
      product_data: { name: `Size change to ${x.frame_size}${t ? ` (${t.frame})` : ''}`, description: `Difference for ${x.device}.` } } }];
  }
  const s = await api('checkout/sessions', {
    mode: 'payment',
    customer_email: x.customer_email || undefined,
    client_reference_id: x.id,
    line_items: items,
    metadata: base,
    payment_intent_data: { metadata: base, description: `Techsidermy · ${x.device}` },
    shipping_address_collection: kind !== 'balance' ? { allowed_countries: ['US'] } : undefined,
    allow_promotion_codes: kind !== 'balance' ? 'true' : undefined,   // codes are created in the Stripe dashboard
    ...(embedded
      ? { ui_mode: 'custom', return_url: `${M.SITE}/submit?paid=${kind}&id=${x.id}#done` }
      : kind === 'request'
      ? { phone_number_collection: { enabled: 'true' },
          success_url: `${M.SITE}/request?paid=1&id=${x.id}#done`,
          cancel_url: `${M.SITE}/request?unpaid=${x.id}#done` }
      : { phone_number_collection: kind === 'commission' ? { enabled: 'true' } : undefined,
          success_url: `${M.SITE}/submit?paid=${kind}&id=${x.id}#done`,
          cancel_url: `${M.SITE}/submit?unpaid=${x.id}#done` })
  });
  return s;
}

/* Recompute paid / refunded for a specimen from Stripe itself, so a refund made in the
   Stripe dashboard and one made from the command center can never be counted twice. */
async function totals(x) {
  const ids = String(x.stripe_payment_intent || '').split(',').map((s) => s.trim()).filter(Boolean);
  let received = 0, refunded = 0;
  const each = [];
  for (const id of ids) {
    const pi = await api(`payment_intents/${id}?expand[]=latest_charge`);
    const got = (pi.amount_received || 0) / 100;
    const back = ((pi.latest_charge && pi.latest_charge.amount_refunded) || 0) / 100;
    received += got; refunded += back;
    each.push({ id, left: got - back });
  }
  return { paid: Math.round((received - refunded) * 100) / 100, refunded: Math.round(refunded * 100) / 100, each };
}

/* Refund `amount` dollars, newest payment first. */
async function refund(x, amount, reason) {
  const { each } = await totals(x);
  let left = cents(amount);
  const done = [];
  for (const p of each.reverse()) {
    if (left <= 0) break;
    const take = Math.min(left, cents(p.left));
    if (take <= 0) continue;
    const r = await api('refunds', { payment_intent: p.id, amount: take, metadata: { specimen_id: x.id, reason: reason || '' } });
    done.push(r.id); left -= take;
  }
  if (left > 0 && !done.length) throw new Error('nothing left to refund on this specimen');
  return done;
}

module.exports = { ready, publishable, VERSION, api, verify, checkout, totals, refund, tier, total, quoteTotal, payLink, payCheck, cents, PRICING };
