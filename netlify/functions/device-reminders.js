/* Runs once a day (schedule in netlify.toml).
   Paid pieces whose device hasn't arrived after COMMISSION.deviceGraceDays get one automatic
   reminder. The command center flags anything still missing a week after that, with
   Refund and cancel one tap away.
   Also: a quoted request that hasn't been paid gets one nudge two days before its quote expires. */
const M = require('../lib/mail.js');
const { PRICING, payLink } = require('../lib/stripe.js');
const { reminder } = require('../lib/reminder.js');

exports.handler = async () => {
  const days = PRICING.deviceGraceDays || 14;
  const cutoff = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const rows = await M.svc(`specimens?stage=eq.awaiting_device&kind=eq.commission&reminder_sent_on=is.null&accepted_on=lte.${cutoff}&select=*`);
  const out = [];
  for (const x of rows) {
    const sent = await reminder(x);
    await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ reminder_sent_on: new Date().toISOString().slice(0, 10) }) });
    out.push({ id: x.id, sent: !sent.error && !sent.skipped });
  }
  const today = new Date().toISOString().slice(0, 10), soon = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
  const quotes = await M.svc(`specimens?stage=eq.quoted&quote_reminded_on=is.null&quote_expires=gte.${today}&quote_expires=lte.${soon}&select=*`);
  for (const x of quotes) {
    const first = (x.customer_name || '').split(/\s+/)[0] || 'there', link = payLink(x.id);
    const day = new Date(x.quote_expires + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const r = x.customer_email ? await M.send({ to: x.customer_email, subject: `Your ${x.device} quote ends ${day.split(',')[0]}`,
      html: M.layout({ preheader: `${M.money(x.price)} all in, good until ${day}.`, eyebrow: 'Your quote', title: 'Still want it?',
        body: M.p(`Hi ${M.esc(first)}, a quick note: your quote for a framed ${M.esc(x.device)} (${M.money(x.price)}, shipping included) is good until <b style="color:#0F1215">${day}</b>. After that, device prices can move and we’d need to look again.`)
          + M.p('Questions, or want a different size? Just reply.'),
        cta: { label: `Approve and pay ${M.money(x.price)}`, href: link } }),
      text: M.plain(`Hi ${first}, your quote for a framed ${x.device} (${M.money(x.price)}) is good until ${day}.`, link) }).catch((e) => ({ error: String(e.message || e) })) : { skipped: true };
    await M.svc(`specimens?id=eq.${x.id}`, { method: 'PATCH', body: JSON.stringify({ quote_reminded_on: today }) });
    out.push({ id: x.id, quote: true, sent: !r.error && !r.skipped });
  }
  console.log('device reminders', JSON.stringify(out));
  return { statusCode: 200, body: JSON.stringify({ reminded: out.length }) };
};
