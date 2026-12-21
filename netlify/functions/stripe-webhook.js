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

/* A Shop purchase: the built-in checkout (metadata.kind 'shop' + num, netlify/functions/shop.js) or a
   Stripe Payment Link (matched through netlify/lib/shop.json). Records a Website sale, marks the piece sold
   (on the site right away via shop_orders, and on the lab's record if it has one), emails buyer and lab.
   Never throws for an unknown link: a throw makes Stripe retry for days. */
async function shopSale(o) {
  const ref = o.payment_intent || o.id;
  const dupe = await M.svc(`sales?order_ref=like.${encodeURIComponent(ref)}*&select=id`).catch(() => []);
  if (dupe && dupe.length) return { duplicate: true };
  let shop = []; try { shop = require('../lib/shop.json'); } catch (e) { /* no catalogue */ }
  const m = o.metadata || {};
  let nums = String(m.nums || m.num || '').split(',').map((n) => n.trim()).filter(Boolean);
  if (!nums.length && o.payment_link) {
    try { const pl = await S.api(`payment_links/${o.payment_link}`); const hit = shop.find((p) => p.checkout && p.checkout.split('?')[0] === pl.url); if (hit) nums = [hit.num]; } catch (e) { /* still record it */ }
  }
  const total = o.amount_total / 100;
  const cd = o.customer_details || {};
  const buyer = cd.name || cd.email || null;
  const sd = (o.collected_information && o.collected_information.shipping_details) || o.shipping_details;
  const today = new Date().toISOString().slice(0, 10);
  const paid = String(m.prices || '').split(',').map(Number);   // Bench Access member prices, in nums order
  const pieces = nums.map((n, i) => { const p = shop.find((x) => x.num === n) || { num: n }; return paid[i] > 0 ? { ...p, price: paid[i] } : p; });
  const known = pieces.reduce((a, p) => a + Number(p.price || 0) + Number(p.ship || 0), 0);
  const scale = known > 0 ? total / known : 1;   // a promo code lowers every line in proportion
  const lines = [];
  if (!pieces.length) pieces.push({ num: null });
  for (const piece of pieces) {
    const [x] = piece.num ? await M.svc(`specimens?num=eq.${encodeURIComponent(piece.num)}&select=*`).catch(() => []) : [];
    const ship = pieces.length === 1 && piece.ship == null ? ((o.total_details && o.total_details.amount_shipping) || 0) / 100 : Math.round(Number(piece.ship || 0) * scale * 100) / 100;
    const itemPrice = pieces.length === 1 ? Math.round((total - ship) * 100) / 100 : Math.round(Number(piece.price || 0) * scale * 100) / 100;
    const fee = Math.round(((itemPrice + ship) * 0.029 + 0.30 / pieces.length) * 100) / 100;
    const label = piece.name ? `Nº ${piece.num} · ${piece.name}` : (x ? x.device : 'a shop piece');
    lines.push({ label, num: piece.num, itemPrice, ship });
    await M.svc('sales', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({
      specimen_id: x ? x.id : null, item: x ? null : (piece.num ? label : 'Shop purchase (tag the piece)'), channel: 'site',
      sold_on: today, price: itemPrice, shipping_charged: ship, fees: fee, buyer, order_ref: `${ref}:${piece.num || 'x'}`,
      note: [cd.email, fmtAddr(sd), cd.phone].filter(Boolean).join(' · ') || null, source: 'stripe' }) }).catch((e) => console.error('sale row', e));
    // buyer details on the piece too, so the after-delivery emails (email-cron.js) find them once it's marked shipped
    if (x) await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ sale_status: 'sold', sold_price: itemPrice, sold_on: today, ship_charged: ship, buyer,
      ...(x.customer_email || !cd.email ? {} : { customer_email: cd.email, customer_name: cd.name || null }) }) }).catch(() => null);
  }
  await M.svc(`shop_orders?session_id=eq.${encodeURIComponent(o.id)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status: 'paid', paid_at: new Date().toISOString(), email: cd.email || null }) }).catch(() => null);
  const first = (cd.name || '').split(/\s+/)[0] || 'there';
  const many = lines.length > 1;
  const title = many ? `${lines.length} specimens` : (pieces[0].name || 'Your specimen');
  const shipSum = lines.reduce((a, l) => a + l.ship, 0);
  const pre = pieces.filter((p) => p.preorder).map((p) => p.num);
  const shipLine = pre.length ? `Nº ${pre.join(', ')} ${pre.length > 1 ? 'are' : 'is'} still being finished on the bench, so ${lines.length > 1 ? 'your order ships' : 'it ships'} the day ${pre.length > 1 ? 'they’re' : 'it’s'} done. We pack it double-boxed and corner-protected, insured, and you’ll get the tracking number by email the day it ships.` : 'We pack it double-boxed and corner-protected, insured,, with tracking. It ships within 5 days, and you’ll get the tracking number by email the day it does.';
  const out = {};
  if (cd.email) out.buyer = await M.send({ to: cd.email, subject: `${many ? 'They’re' : 'It’s'} yours: ${lines.map((l) => l.label).join(', ')}`,
    html: M.layout({ preheader: 'Order confirmed. Here’s what happens next.', eyebrow: 'Order confirmed', title,
      body: M.p(`Hi ${M.esc(first)}, thank you. ${many ? 'These specimens are yours, and each is the only one there is.' : `Specimen Nº ${M.esc(lines[0].num || '')} is yours, and it’s the only one there is.`}`)
        + M.facts([...lines.map((l) => [l.label, M.money(l.itemPrice)]), ['Insured shipping', shipSum ? M.money(shipSum) : ''], ['Paid', M.money(total)], ['Ships to', fmtAddr(sd)]])
        + M.p('<b style="color:#0F1215">What happens next</b>')
        + M.p(shipLine)
        + M.p('Returns are accepted within 7 days of delivery (you cover return shipping). Questions? Just reply to this email.'),
      cta: lines[0].num ? { label: many ? 'Visit the shop' : 'View your specimen', href: many ? `${M.SITE}/archive` : `${M.SITE}/specimen-${lines[0].num}` } : null }),
    text: M.plain(`Hi ${first}, thank you. ${lines.map((l) => l.label).join(', ')}: yours.`, `Paid: ${M.money(total)}`, shipLine + ' Returns within 7 days of delivery.') }).catch((e) => ({ error: String(e.message || e) }));
  out.lab = await M.send({ to: M.LAB_TO(), subject: `Sold: ${lines.map((l) => l.label).join(', ')} · ${M.money(total)}`,
    html: M.layout({ preheader: 'Shop sale on the website', eyebrow: 'Sold on the website', title,
      body: M.facts([...lines.map((l) => [l.label, M.money(l.itemPrice)]), ['Buyer', cd.name], ['Email', cd.email], ['Phone', cd.phone], ['Paid', M.money(total)], ['Ship to', fmtAddr(sd)]])
        + (pre.length ? M.p(`<b style="color:#0F1215">Pre-order:</b> Nº ${pre.join(', ')} still needs finishing before it ships.`) : '') + M.p('It shows as Sold on the site already. Set its status to sold in js/data.js when you next update the shop.') }),
    text: M.plain(`Sold on the website: ${lines.map((l) => l.label).join(', ')} for ${M.money(total)}.`, fmtAddr(sd) || '') }).catch((e) => ({ error: String(e.message || e) }));
  return { shop: true, nums, ...out };
}

async function paid(o) {
  const id = (o.metadata && o.metadata.specimen_id) || o.client_reference_id;
  if ((o.metadata && o.metadata.kind === 'shop') || !id) return shopSale(o);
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
  const isReq = kind === 'request';
  if (kind === 'commission' || isReq) {
    Object.assign(patch, { accepted_on: new Date().toISOString().slice(0, 10), stripe_session: o.id });
    if (discount > 0) {   // a promo code: the agreed price is what they paid, so nothing shows as owed
      patch.price = Math.round(Math.max(0, Number(x.price || 0) - discount) * 100) / 100;
      patch.internal = [x.internal, `Promo code: −${M.money(discount)} at checkout`].filter(Boolean).join('\n');
    }
    if (x.stage === 'submitted' || x.stage === 'quoted') patch.stage = 'awaiting_device';   // for a request: sourcing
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

  if (isReq) {
    out.client = await M.send({
      to: y.customer_email,
      subject: `Paid: we’re getting your ${y.device}`,
      html: M.layout({
        preheader: 'Payment received. We’re buying your device now.',
        eyebrow: 'Payment received', title: 'Your piece is underway',
        body: M.p(`Hi ${M.esc(first)}, thank you. We’re buying your ${M.esc(y.device)} now. You don’t need to send us anything.`)
          + M.facts([['Device', y.device], ['Frame', t ? `${y.frame_size} · ${t.frame}` : y.frame_size],
                     ['Commission', t ? M.money(t.price) : ''], ['The device', Number(y.device_price) ? M.money(y.device_price) : ''], ['Insured shipping', t ? M.money(t.ship) : ''],
                     ['Promo code', discount > 0 ? `−${M.money(discount)}` : ''], ['Paid', M.money(o.amount_total / 100)]])
          + M.p('When it reaches the lab we check it in, number it and put it on the bench. We’ll email you when it arrives, and again when your piece ships.')
          + M.p('Follow every stage on your status page. Sign in with this email.'),
        cta: status
      }),
      text: M.plain(`Hi ${first}, payment received. We’re buying your ${y.device} now; you don’t need to send anything.`, `Status page: ${M.SITE}/status`)
    }).catch((e) => ({ error: String(e.message || e) }));
    out.lab = await M.send({
      to: M.LAB_TO(),
      subject: `Paid request: buy the ${y.device} · ${y.customer_name || y.customer_email} · ${M.money(o.amount_total / 100)}`,
      html: M.layout({
        preheader: `${y.frame_size} · device budget on the quote ${Number(y.device_price) ? M.money(y.device_price) : '$0'}`, eyebrow: 'New paid request', title: y.device,
        body: M.facts([['Client', y.customer_name], ['Email', y.customer_email], ['Frame', y.frame_size], ['Device on the quote', Number(y.device_price) ? M.money(y.device_price) : ''], ['Paid', M.money(o.amount_total / 100)]])
          + (y.story ? M.p('<b style="color:#0F1215">Specifics</b>') + M.quote(y.story) : '')
          + (y.ship_to ? M.p('<b style="color:#0F1215">Ship the finished piece to</b>') + M.quote(y.ship_to) : '')
          + M.p('Buy the device now, then log what it cost you (Device cost) in its details. Mark it Received when it lands.'),
        cta: { label: 'Open in the command center', href: `${M.SITE}/lab#pipeline` }
      }),
      text: M.plain(`Paid request: buy the ${y.device}`, `${y.customer_name} <${y.customer_email}>`, `${M.SITE}/lab#pipeline`)
    }).catch((e) => ({ error: String(e.message || e) }));
  } else if (kind === 'commission') {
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
  if (!x) {
    // a shop sale: a full refund puts the piece back on sale on the site; the lab keeps the sale row to adjust
    const meta = (charge.metadata && charge.metadata.kind) ? charge.metadata : ((await S.api(`payment_intents/${pi}`).catch(() => null)) || {}).metadata || {};
    if (charge.refunded && meta.kind === 'shop' && (meta.nums || meta.num)) {
      for (const n of String(meta.nums || meta.num).split(',').filter(Boolean)) await M.svc(`shop_orders?num=eq.${encodeURIComponent(n)}&status=eq.paid`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'refunded' }) }).catch(() => null);
      return { shop: 'refunded', nums: meta.nums || meta.num };
    }
    return { skipped: 'no specimen for ' + pi };
  }
  const t = await S.totals(x);
  await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ paid: t.paid, refunded: t.refunded }) });
  return { ok: true, ...t, each: undefined };
}
