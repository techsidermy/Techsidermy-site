/* Payment fail-safes, called from the command center (lab admins only).
   POST { action: 'link',   id }                          → fresh Checkout link for whatever is owed, emailed to the client
   POST { action: 'refund', id, amount, reason, cancel }  → refund (full or partial); cancel: true also cancels the piece
   POST { action: 'resize', id, size }                    → change frame size; emails a link for the difference,
                                                            or refunds it if the new size costs less
   POST { action: 'cancel', id, reason }                  → cancel an unpaid submission (no charge to undo)
   POST { action: 'remind', id }                          → "ship your device" reminder now
   POST { action: 'quote', id, amount, size, note, days } → a commission: one price for the piece (+ shipping by size), email the pay link
   POST { action: 'decline', id, reason }                 → a request we can't take (nothing was charged)
   Every client email is built here from the database row. Internal notes and costs never go out. */
const M = require('../lib/mail.js');
const S = require('../lib/stripe.js');
const { reminder } = require('../lib/reminder.js');

const round = (n) => Math.round(Number(n || 0) * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  const user = await M.whoIs(event);
  if (!user || !(await M.isLabAdmin(user.email))) return M.json(401, { error: 'lab admins only' });
  let q; try { q = JSON.parse(event.body || '{}'); } catch (e) { return M.json(400, { error: 'bad json' }); }
  const [x] = await M.svc(`specimens?id=eq.${encodeURIComponent(q.id)}&select=*`);
  if (!x) return M.json(404, { error: 'no such specimen' });
  const first = (x.customer_name || '').split(/\s+/)[0] || 'there';
  const status = { label: 'Open your status page', href: `${M.SITE}/status` };
  const patch = (p) => M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify(p) }).then((r) => r[0]);
  const mail = (m) => (x.customer_email ? M.send({ to: x.customer_email, ...m }).catch((e) => ({ error: String(e.message || e) })) : Promise.resolve({ skipped: 'no email' }));

  try {
    if (q.action === 'quote') {
      if (x.kind !== 'request' || !['requested', 'quoted'].includes(x.stage)) return M.json(400, { error: 'Only open commissions can be quoted.' });
      const size = S.tier(q.size) ? q.size : x.frame_size;
      const t = S.tier(size);
      if (!t) return M.json(400, { error: 'Pick a frame size.' });
      const amt = round(q.amount);
      if (!(amt > 0) || amt > 50000) return M.json(400, { error: 'Enter the price for the finished piece.' });
      const days = Math.min(30, Math.max(2, Number(q.days) || 7));
      const expires = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
      const price = round(amt + t.ship);
      if (x.stripe_session && S.ready()) await S.api(`checkout/sessions/${x.stripe_session}/expire`, {}).catch(() => {});
      const row = await patch({ stage: 'quoted', frame_size: size, device_price: null, price, ship_charged: t.ship, quoted_on: today(),
        quote_expires: expires, quote_note: q.note ? String(q.note).slice(0, 1000) : null, quote_reminded_on: null, pay_url: null, stripe_session: null });
      const link = S.payLink(x.id);
      const until = new Date(expires + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      const sent = await mail({
        subject: `Your quote · ${x.device}`,
        html: M.layout({ preheader: `${M.money(price)} all in, good until ${until}.`, eyebrow: 'Commission quote', title: `We can make your ${M.esc(x.device)}`,
          body: M.p(`Hi ${M.esc(first)}, good news: we’ve found a ${M.esc(x.device)} for your piece. Here’s your quote.`)
            + (q.note ? M.quote(q.note) : '')
            + M.facts([['Your piece · size ' + size, `${M.money(amt)} · ${t.frame}`], ['Insured shipping', M.money(t.ship)], ['Total', M.money(price)]])
            + M.p(`That’s everything: the device, the work and the frame. The quote is good until <b style="color:#0F1215">${until}</b>. Once you pay, we buy the device, check it in, and it goes onto the bench: about ${M.esc((S.PRICING.turnaround || '3–4 weeks').replace(' from intake', ''))} once it arrives.`)
            + M.p('Not quite right? Reply to this email: a different size, a different color, whatever you need.'),
          cta: { label: `Approve and pay ${M.money(price)}`, href: link } }),
        text: M.plain(`Hi ${first}, we can make your ${x.device}.`, `Your piece (size ${size}): ${M.money(amt)}`, `Insured shipping: ${M.money(t.ship)}`, `Total: ${M.money(price)}`, `Good until ${until}.`, `Approve and pay: ${link}`)
      });
      return M.json(200, { ok: true, url: link, sent, row });
    }

    if (q.action === 'decline') {
      if (x.kind !== 'request' || !['requested', 'quoted'].includes(x.stage)) return M.json(400, { error: 'Only open commissions can be declined here.' });
      if (Number(x.paid || 0) > 0) return M.json(400, { error: 'This request is paid. Use Refund and cancel.' });
      if (x.stripe_session && S.ready()) await S.api(`checkout/sessions/${x.stripe_session}/expire`, {}).catch(() => {});
      const row = await patch({ stage: 'declined', cancel_reason: q.reason || null, cancelled_on: today(), pay_url: null });
      const sent = await mail({
        subject: `About your ${x.device} commission`,
        html: M.layout({ preheader: 'An honest answer on your request.', eyebrow: 'Commission update', title: 'We can’t take this one on',
          body: M.p(`Hi ${M.esc(first)}, thank you for your commission request for a ${M.esc(x.device)}. We looked, and we can’t do this one right now. Nothing was charged.`)
            + (q.reason ? M.quote(q.reason) : '')
            + M.p('If there’s another device you’d like framed, we’d love to try again. Just reply to this email.'),
          cta: { label: 'Commission another device', href: `${M.SITE}/commission` } }),
        text: M.plain(`Hi ${first}, we looked, and we can’t make your ${x.device} right now. Nothing was charged.`, q.reason, 'Another device in mind? Just reply.')
      });
      return M.json(200, { ok: true, sent, row });
    }

    if (q.action === 'link' && x.stage === 'quoted') {   // resend the quote's pay link
      const link = S.payLink(x.id);
      const sent = await mail({
        subject: `Your quote · ${x.device}`,
        html: M.layout({ preheader: `${M.money(x.price)} all in.`, eyebrow: 'Your quote', title: `Your ${M.esc(x.device)} is waiting`,
          body: M.p(`Hi ${M.esc(first)}, here’s the link to approve your quote for your ${M.esc(x.device)}: ${M.money(x.price)}, shipping included.`), cta: { label: `Approve and pay ${M.money(x.price)}`, href: link } }),
        text: M.plain(`Hi ${first}, approve your quote for your ${x.device}: ${M.money(x.price)}.`, link)
      });
      return M.json(200, { ok: true, url: link, sent, row: x });
    }

    if (q.action === 'link') {
      if (!S.ready()) return M.json(400, { error: 'Stripe isn’t connected yet (STRIPE_SECRET_KEY).' });
      const owed = round(Number(x.price || 0) - Number(x.paid || 0));
      if (owed <= 0) return M.json(400, { error: 'Nothing is owed on this piece.' });
      const kind = x.stage === 'submitted' && !Number(x.paid) ? 'commission' : 'balance';
      const s = await S.checkout(x, kind, owed);
      const row = await patch({ stripe_session: s.id, pay_url: s.url });
      const sent = await mail({
        subject: `Payment link · ${x.device}`,
        html: M.layout({ preheader: `${M.money(owed)} to finish your submission.`, eyebrow: 'Payment link', title: kind === 'commission' ? 'Finish your submission' : 'One more step',
          body: M.p(`Hi ${M.esc(first)}, here’s your payment link for your ${M.esc(x.device)}: ${M.money(owed)}${kind === 'commission' ? ', including insured return shipping' : ''}. It works for 24 hours; after that you can get a fresh one from your status page.`),
          cta: { label: `Pay ${M.money(owed)}`, href: s.url } }),
        text: M.plain(`Hi ${first}, here’s your payment link for your ${x.device}: ${M.money(owed)}.`, s.url)
      });
      return M.json(200, { ok: true, url: s.url, sent, row });
    }

    if (q.action === 'refund') {
      if (!S.ready()) return M.json(400, { error: 'Stripe isn’t connected yet (STRIPE_SECRET_KEY).' });
      const before = await S.totals(x);
      const amount = round(q.amount == null || q.amount === '' ? before.paid : q.amount);
      if (amount <= 0) return M.json(400, { error: 'Enter an amount above $0.' });
      if (amount > before.paid + 0.001) return M.json(400, { error: `Only ${M.money(before.paid)} is left to refund.` });
      await S.refund(x, amount, q.reason);
      const after = await S.totals(x);
      const p = { paid: after.paid, refunded: after.refunded };
      if (q.cancel) Object.assign(p, { stage: 'cancelled', cancelled_on: today(), cancel_reason: q.reason || null, pay_url: null });
      const row = await patch(p);
      const sent = await mail({
        subject: q.cancel ? `Cancelled and refunded · ${x.device}` : `Refund issued · ${x.device}`,
        html: M.layout({ preheader: `${M.money(amount)} is on its way back to you.`, eyebrow: q.cancel ? (x.kind === 'request' ? 'Commission cancelled' : 'Submission cancelled') : 'Refund issued',
          title: q.cancel ? `Your ${x.kind === 'request' ? 'commission' : 'submission'} is cancelled` : 'A refund is on its way',
          body: M.p(`Hi ${M.esc(first)}, we’ve refunded <b style="color:#0F1215">${M.money(amount)}</b> for your ${M.esc(x.device)}. It goes back to the card you paid with and usually appears in 5–10 business days.`)
            + (q.reason ? M.p('A note from the lab:') + M.quote(q.reason) : '')
            + (q.cancel && x.received_on ? M.p('We still have your device. Reply to this email and we’ll arrange getting it back to you.') : '')
            + M.p('Questions? Just reply to this email.'), cta: status }),
        text: M.plain(`Hi ${first}, we’ve refunded ${M.money(amount)} for your ${x.device}. It usually appears in 5–10 business days.`, q.reason, 'Questions? Just reply.')
      });
      return M.json(200, { ok: true, refunded: amount, sent, row });
    }

    if (q.action === 'resize') {
      const t = S.tier(q.size);
      if (!t) return M.json(400, { error: 'Unknown size.' });
      if (q.size === x.frame_size) return M.json(400, { error: `It’s already size ${q.size}.` });
      const was = x.frame_size;
      // new price = current price ± the difference between the two sizes, so any promo discount is kept
      const oldT = S.tier(was);
      const newTotal = oldT && x.price != null ? round(Number(x.price) + S.total(t) - S.total(oldT)) : S.total(t);
      const diff = round(newTotal - Number(x.paid || 0));
      let row = await patch({ frame_size: q.size, price: newTotal, ship_charged: t.ship });
      if (diff > 0 && Number(x.paid || 0) > 0) {
        if (!S.ready()) return M.json(200, { ok: true, owed: diff, note: 'Size changed. Stripe isn’t connected, so collect the difference by hand.', row });
        const s = await S.checkout(row, 'balance', diff);
        row = await patch({ stripe_session: s.id, pay_url: s.url });
        const sent = await mail({
          subject: `Size change for your ${x.device}`,
          html: M.layout({ preheader: `${M.money(diff)} difference for size ${q.size}.`, eyebrow: 'Size change', title: `A bigger frame for your ${M.esc(x.device)}`,
            body: M.p(`Hi ${M.esc(first)}, once we laid out your ${M.esc(x.device)}, it truly needs more room than a size ${M.esc(was)} frame gives it. We’d move it to <b style="color:#0F1215">size ${M.esc(q.size)} (${M.esc(t.frame)})</b>.`)
              + M.facts([['Size ' + q.size + ' with shipping', M.money(newTotal)], ['Already paid', M.money(x.paid)], ['Difference', M.money(diff)]])
              + M.p('Rather keep the smaller frame? Reply to this email and we’ll curate the parts to fit instead.'),
            cta: { label: `Pay ${M.money(diff)}`, href: s.url } }),
          text: M.plain(`Hi ${first}, your ${x.device} needs a size ${q.size} frame (${t.frame}). Difference: ${M.money(diff)}.`, s.url, 'Rather keep the smaller frame? Reply and we’ll curate the parts to fit.')
        });
        return M.json(200, { ok: true, owed: diff, url: s.url, sent, row });
      }
      if (diff < 0 && Number(x.paid || 0) > 0) {
        if (!S.ready()) return M.json(200, { ok: true, refund_due: -diff, note: 'Size changed. Stripe isn’t connected, so refund the difference by hand.', row });
        await S.refund(row, -diff, `Size change ${was} → ${q.size}`);
        const after = await S.totals(row);
        row = await patch({ paid: after.paid, refunded: after.refunded, pay_url: null });
        const sent = await mail({
          subject: `Size change and refund · ${x.device}`,
          html: M.layout({ preheader: `${M.money(-diff)} back to you.`, eyebrow: 'Size change', title: `Fits in a size ${q.size}`,
            body: M.p(`Hi ${M.esc(first)}, good news: your ${M.esc(x.device)} fits beautifully in a <b style="color:#0F1215">size ${M.esc(q.size)} (${M.esc(t.frame)})</b> frame, so we’ve refunded the difference of ${M.money(-diff)}. It usually appears in 5–10 business days.`), cta: status }),
          text: M.plain(`Hi ${first}, your ${x.device} fits in a size ${q.size} frame, so we’ve refunded ${M.money(-diff)}.`)
        });
        return M.json(200, { ok: true, refunded: -diff, sent, row });
      }
      // unpaid: the next checkout link simply uses the new price
      if (x.stripe_session && x.stage === 'submitted' && S.ready()) await S.api(`checkout/sessions/${x.stripe_session}/expire`, {}).catch(() => {});
      if (x.stage === 'submitted') row = await patch({ pay_url: null });
      return M.json(200, { ok: true, row });
    }

    if (q.action === 'cancel') {
      if (Number(x.paid || 0) > 0) return M.json(400, { error: 'This piece has payments. Use Refund and cancel.' });
      if (x.stripe_session && S.ready()) await S.api(`checkout/sessions/${x.stripe_session}/expire`, {}).catch(() => {});
      const row = await patch({ stage: 'cancelled', cancelled_on: today(), cancel_reason: q.reason || null, pay_url: null });
      return M.json(200, { ok: true, row });
    }

    if (q.action === 'remind') {
      const sent = await reminder(x);
      const row = await patch({ reminder_sent_on: today() });
      return M.json(200, { ok: true, sent, row });
    }
  } catch (e) {
    console.error(q.action, e);
    return M.json(502, { error: String(e.message || e) });
  }
  return M.json(400, { error: 'unknown action' });
};
