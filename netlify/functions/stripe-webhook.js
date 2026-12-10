/* Stripe → command center. Stripe calls this after every payment and refund.
   Events to enable on the endpoint: checkout.session.completed, charge.refunded
     checkout.session.completed (kind commission) → stage "awaiting_device", paid, return address saved,
                                                    client gets "Paid · ship your device", lab gets an alert
     checkout.session.completed (kind balance)    → size-change difference recorded, client thanked
     charge.refunded                              → paid / refunded recomputed from Stripe (works for
                                                    refunds made in the Stripe dashboard too) */
const M = require('../lib/mail.js');
const S = require('../lib/stripe.js');

const fmtAddr = (sd) => {
  if (!sd || !sd.address) return null;
  const a = sd.address;
  return [sd.name, a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(' '), a.country !== 'US' ? a.country : null]
    .filter(Boolean).join('\n');
};

exports.handler = async (event) => {
  const raw = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '');
  const sig = event.headers['stripe-signature'] || event.headers['Stripe-Signature'];
  if (!S.verify(raw, sig, process.env.STRIPE_WEBHOOK_SECRET)) return M.json(400, { error: 'bad signature' });
  const ev = JSON.parse(raw);
  const o = ev.data && ev.data.object;

  try {
    // 'no_payment_required' = a 100%-off promo code
    if (ev.type === 'checkout.session.completed' && ['paid', 'no_payment_required'].includes(o.payment_status)) return M.json(200, await paid(o));
    if (ev.type === 'charge.refunded') return M.json(200, await refunded(o));
  } catch (e) {
    console.error(ev.type, e);
    return M.json(500, { error: String(e.message || e) });   // Stripe retries for up to 3 days
  }
  return M.json(200, { ignored: ev.type });
};

/* A Shop purchase through a Stripe Payment Link (js/data.js `checkout`): no specimen id on the session.
   Record it as a Website sale, mark the piece sold, and tell the lab. Never throws for unknown links
   (a throw makes Stripe retry for days); unmatched purchases are still logged as a sale to tag later. */
async function shopSale(o) {
  const dupe = await M.svc(`sales?order_ref=eq.${encodeURIComponent(o.payment_intent || o.id)}&select=id`);
  if (dupe && dupe.length) return { duplicate: true };
  let num = null, name = null;
  try {
    const shop = require('../lib/shop.json');
    const pl = o.payment_link ? await S.api(`payment_links/${o.payment_link}`) : null;
    const hit = pl && shop.find((s) => s.checkout && s.checkout.split('?')[0] === pl.url);
    if (hit) { num = hit.num; name = hit.name; }
  } catch (e) { /* no map or Stripe hiccup: still record the sale */ }
  const [x] = num ? await M.svc(`specimens?num=eq.${encodeURIComponent(num)}&select=*`) : [];
  const total = o.amount_total / 100, ship = ((o.total_details && o.total_details.amount_shipping) || 0) / 100;
  const fee = Math.round((total * 0.029 + 0.30) * 100) / 100;
  const buyer = (o.customer_details && (o.customer_details.name || o.customer_details.email)) || null;
  const sd = (o.collected_information && o.collected_information.shipping_details) || o.shipping_details;
  await M.svc('sales', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({
    specimen_id: x ? x.id : null, item: x ? null : (name ? `Nº ${num} · ${name}` : 'Shop purchase (tag the piece)'), channel: 'site',
    sold_on: new Date().toISOString().slice(0, 10), price: Math.round((total - ship) * 100) / 100, shipping_charged: ship, fees: fee,
    buyer, order_ref: o.payment_intent || o.id, note: fmtAddr(sd) || null, source: 'stripe' }) });
  if (x) await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ sale_status: 'sold', sold_price: Math.round((total - ship) * 100) / 100, sold_on: new Date().toISOString().slice(0, 10), ship_charged: ship, buyer }) });
  const lab = await M.send({ to: M.LAB_TO(), subject: `Sold: ${x ? x.device : name || 'a shop piece'} · ${M.money(total)}`,
    html: M.layout({ preheader: 'Shop sale on the website', eyebrow: 'Sold on the website', title: x ? x.device : (name || 'Shop purchase'),
      body: M.facts([['Specimen', num ? 'Nº ' + num : 'Not matched: tag it on Channels'], ['Buyer', buyer], ['Email', o.customer_details && o.customer_details.email], ['Paid', M.money(total)], ['Ship to', fmtAddr(sd)]]) }),
    text: M.plain(`Sold on the website: ${x ? x.device : name || 'shop piece'} for ${M.money(total)}.`, fmtAddr(sd) || '') }).catch((e) => ({ error: String(e.message || e) }));
  return { shop: true, num, lab };
}

async function paid(o) {
  const id = (o.metadata && o.metadata.specimen_id) || o.client_reference_id;
  if (!id) return shopSale(o);
  const kind = (o.metadata && o.metadata.kind) || 'commission';
  const [x] = await M.svc(`specimens?id=eq.${encodeURIComponent(id)}&select=*`);
  if (!x) throw new Error(`no specimen ${id}`);
  const pis = String(x.stripe_payment_intent || '').split(',').filter(Boolean);
  // Stripe can deliver an event twice
  if (o.payment_intent ? pis.includes(o.payment_intent) : (x.stripe_session === o.id && x.stage !== 'submitted')) return { duplicate: true };
  if (o.payment_intent) pis.push(o.payment_intent);
  const discount = ((o.total_details && o.total_details.amount_discount) || 0) / 100;

  const sd = (o.collected_information && o.collected_information.shipping_details) || o.shipping_details;
  const phone = o.customer_details && o.customer_details.phone;
  const patch = {
    stripe_payment_intent: pis.join(','),
    paid: Math.round((Number(x.paid || 0) + o.amount_total / 100) * 100) / 100,
    pay_url: null
  };
  if (kind === 'commission') {
    Object.assign(patch, { accepted_on: new Date().toISOString().slice(0, 10), stripe_session: o.id });
    if (discount > 0) {   // a promo code: the agreed price is what they paid, so nothing shows as owed
      patch.price = Math.round(Math.max(0, Number(x.price || 0) - discount) * 100) / 100;
      patch.internal = [x.internal, `Promo code: −${M.money(discount)} at checkout`].filter(Boolean).join('\n');
    }
    if (x.stage === 'submitted') patch.stage = 'awaiting_device';
    const addr = fmtAddr(sd);
    if (addr) patch.ship_to = addr + (phone ? `\n${phone}` : '');
    if (!x.customer_email && o.customer_details && o.customer_details.email) patch.customer_email = o.customer_details.email;
  }
  const [y] = await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify(patch) });

  const first = (y.customer_name || '').split(/\s+/)[0] || 'there';
  const t = S.tier(y.frame_size);
  const shipTo = (process.env.LAB_SHIP_TO || '').split(/\s*\|\s*/).filter(Boolean).join('\n');
  const status = { label: 'Open your status page', href: `${M.SITE}/status` };
  const out = {};

  if (kind === 'commission') {
    out.client = await M.send({
      to: y.customer_email,
      subject: `Paid: ship your ${y.device} to the lab`,
      html: M.layout({
        preheader: 'Payment received. Here’s how to send your device.',
        eyebrow: 'Payment received', title: 'Your spot is locked in',
        body: M.p(`Hi ${M.esc(first)}, thank you. Your ${M.esc(y.device)} has a place on the bench.`)
          + M.facts([['Device', y.device], ['Frame', t ? `${y.frame_size} · ${t.frame}` : y.frame_size],
                     ['Commission', t ? M.money(t.price) : ''], ['Insured return shipping', t ? M.money(t.ship) : ''],
                     ['Promo code', discount > 0 ? `−${M.money(discount)}` : ''], ['Paid', M.money(o.amount_total / 100)]])
          + M.p('<b style="color:#0F1215">Next: send us the device.</b>')
          + (shipTo ? M.p('Ship it to:') + M.quote(shipTo) : M.p('We’ll email the lab address within one business day.'))
          + M.p('Factory-reset it and remove any accounts or locks first. Wrap it in bubble wrap, box it snugly, and add a slip of paper with your name. Reply with the tracking number if you like; we’ll mark it received the day it lands.')
          + M.p('Follow every stage on your status page. Sign in with this email.'),
        cta: status
      }),
      text: M.plain(`Hi ${first}, payment received. Your ${y.device} has a place on the bench.`,
        shipTo ? `Ship it to:\n${shipTo}` : 'We’ll email the lab address within one business day.',
        'Factory-reset it first and pack it snugly with your name inside.', `Status page: ${M.SITE}/status`)
    }).catch((e) => ({ error: String(e.message || e) }));

    out.lab = await M.send({
      to: M.LAB_TO(),
      subject: `Paid: ${y.device} · ${y.customer_name || y.customer_email} · ${M.money(o.amount_total / 100)}`,
      html: M.layout({
        preheader: `${y.frame_size} · ${y.customer_email}`, eyebrow: 'New paid commission', title: y.device,
        body: M.facts([['Client', y.customer_name], ['Email', y.customer_email], ['Frame', y.frame_size], ['Promo code', discount > 0 ? `−${M.money(discount)}` : ''], ['Paid', M.money(o.amount_total / 100)], ['Type', y.device_type], ['Year', y.device_year]])
          + (y.ship_to ? M.p('<b style="color:#0F1215">Return address</b>') + M.quote(y.ship_to) : '')
          + (y.story ? M.p('<b style="color:#0F1215">Their story</b>') + M.quote(y.story) : '')
          + (y.note ? M.p('<b style="color:#0F1215">Note for the plate</b>') + M.quote(y.note) : '')
          + (y.internal ? M.p('<b style="color:#0F1215">Intake details</b>') + M.quote(y.internal) : '')
          + (y.photo_url ? M.p(`<a href="${M.esc(y.photo_url)}" style="color:#0F1215">View their photo</a>`) : '')
          + M.p(shipTo ? 'They have the lab address. It’s in Pipeline → Awaiting device.' : 'LAB_SHIP_TO isn’t set, so they don’t have the lab address yet. Email it to them.'),
        cta: { label: 'Open in the command center', href: `${M.SITE}/lab#pipeline` }
      }),
      text: M.plain(`Paid: ${y.device}`, `${y.customer_name} <${y.customer_email}>`, `${M.SITE}/lab#pipeline`)
    }).catch((e) => ({ error: String(e.message || e) }));
  } else {
    out.client = await M.send({
      to: y.customer_email,
      subject: `Size change paid · ${y.device}`,
      html: M.layout({ preheader: 'Thanks, the difference is paid.', eyebrow: 'Payment received', title: 'Size change confirmed',
        body: M.p(`Hi ${M.esc(first)}, thanks. Your ${M.esc(y.device)} is now going into a size ${M.esc(y.frame_size)}${t ? ` (${M.esc(t.frame)})` : ''} frame.`)
          + M.facts([['Paid today', M.money(o.amount_total / 100)], ['Total paid', M.money(y.paid)]]), cta: status }),
      text: M.plain(`Hi ${first}, thanks. Your ${y.device} is now going into a size ${y.frame_size} frame.`, `Paid today: ${M.money(o.amount_total / 100)}`)
    }).catch((e) => ({ error: String(e.message || e) }));
  }
  console.log('paid', kind, y.id, JSON.stringify(out));
  return { ok: true, kind, ...out };
}

async function refunded(charge) {
  const pi = charge.payment_intent;
  if (!pi) return { skipped: 'no payment intent' };
  const [x] = await M.svc(`specimens?stripe_payment_intent=like.*${encodeURIComponent(pi)}*&select=*`);
  if (!x) return { skipped: 'no specimen for ' + pi };
  const t = await S.totals(x);
  await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ paid: t.paid, refunded: t.refunded }) });
  return { ok: true, ...t, each: undefined };
}
