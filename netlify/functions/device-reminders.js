/* Runs once a day (schedule in netlify.toml).
   Paid pieces whose device hasn't arrived after COMMISSION.deviceGraceDays get one automatic
   reminder. The command center flags anything still missing a week after that, with
   Refund and cancel one tap away. */
const M = require('../lib/mail.js');
const { PRICING } = require('../lib/stripe.js');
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
  console.log('device reminders', JSON.stringify(out));
  return { statusCode: 200, body: JSON.stringify({ reminded: out.length }) };
};
