/* The "ship your device" reminder: sent automatically by device-reminders.js, or on demand from the lab. */
const M = require('./mail.js');

async function reminder(x) {
  if (!x.customer_email) return { skipped: 'no email' };
  const first = (x.customer_name || '').split(/\s+/)[0] || 'there';
  const shipTo = (process.env.LAB_SHIP_TO || '').split(/\s*\|\s*/).filter(Boolean).join('\n');
  return M.send({
    to: x.customer_email,
    subject: `Reminder: your spot is waiting for your ${x.device}`,
    html: M.layout({ preheader: 'Your spot on the bench is paid and waiting.', eyebrow: 'Awaiting your device', title: 'Ready when you are',
      body: M.p(`Hi ${M.esc(first)}, your spot is paid and waiting, but your ${M.esc(x.device)} hasn’t reached the lab yet.`)
        + (shipTo ? M.p('Ship it to:') + M.quote(shipTo) : '')
        + M.p('Already sent it? Reply with the tracking number and we’ll keep an eye out. Changed your mind? Reply and we’ll sort out a refund.'),
      cta: { label: 'Open your status page', href: `${M.SITE}/status` } }),
    text: M.plain(`Hi ${first}, your spot is paid and waiting, but your ${x.device} hasn’t reached the lab yet.`, shipTo && `Ship it to:\n${shipTo}`, 'Already sent it? Reply with tracking. Changed your mind? Reply and we’ll sort out a refund.')
  }).catch((e) => ({ error: String(e.message || e) }));
}

module.exports = { reminder };
