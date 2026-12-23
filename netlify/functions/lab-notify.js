/* Called by the command center (lab admins only).
   POST { type: 'stage', id }                 → emails the client about a key stage
   POST { type: 'reply', id, message_id }     → emails the client a lab reply
   The email is built here from the database row, so nothing the browser sends ends up in it
   except which specimen to email about. Internal notes and costs are never included. */
const M = require('../lib/mail.js');

const KEY_STAGES = ['received', 'shipped', 'declined'];   // payments and refunds email from stripe-webhook.js and lab-payments.js

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  const user = await M.whoIs(event);
  if (!user || !(await M.isLabAdmin(user.email))) return M.json(401, { error: 'lab admins only' });
  let req; try { req = JSON.parse(event.body || '{}'); } catch (e) { return M.json(400, { error: 'bad json' }); }

  const [x] = await M.svc(`specimens?id=eq.${encodeURIComponent(req.id)}&select=*`);
  if (!x) return M.json(404, { error: 'no such specimen' });
  if (!x.customer_email) return M.json(200, { skipped: 'no client email on this specimen' });
  const first = (x.customer_name || '').split(/\s+/)[0] || 'there';
  const numLine = x.num ? `Nº ${x.num}` : '';
  const status = { label: 'Open your status page', href: `${M.SITE}/status` };
  let mail;

  if (req.type === 'reply') {
    const [m] = await M.svc(`specimen_messages?id=eq.${encodeURIComponent(req.message_id)}&specimen_id=eq.${x.id}&author=eq.lab&select=body`);
    if (!m) return M.json(404, { error: 'no such message' });
    mail = {
      subject: `New message from the lab${numLine ? ' · ' + numLine : ''}`,
      html: M.layout({ preheader: m.body.slice(0, 90), eyebrow: `${numLine || (x.kind === 'request' ? 'Your commission' : 'Your submission')} · ${x.device}`, title: 'A note from the bench',
        body: M.p(`Hi ${M.esc(first)},`) + M.quote(m.body) + M.p('Reply on your status page so it stays with your specimen, or just reply to this email.'), cta: status }),
      text: M.plain(`Hi ${first},`, m.body, `Reply on your status page: ${M.SITE}/status`)
    };
  } else if (req.type === 'stage') {
    if (!KEY_STAGES.includes(x.stage)) return M.json(200, { skipped: `no email for stage ${x.stage}` });
    if (x.stage === 'accepted') {
      const shipTo = (process.env.LAB_SHIP_TO || '').split(/\s*\|\s*/).filter(Boolean).join('\n');
      const pay = x.checkout_url;
      mail = {
        subject: `Accepted: ${x.device} is ${numLine || 'in'}`,
        html: M.layout({ preheader: `Your ${x.device} has been accepted.`, eyebrow: 'Submission accepted', title: `It's specimen ${numLine || 'accepted'}`,
          body: M.p(`Hi ${M.esc(first)}, good news: your ${M.esc(x.device)} has been accepted into the lab${x.num ? ` as <b style="color:#0F1215">Nº ${M.esc(x.num)}</b>` : ''}.`)
            + M.facts([['Specimen', numLine], ['Device', x.device], ['Price', M.money(x.price)], ['Return shipping', x.ship_charged > 0 ? M.money(x.ship_charged) : ''], ['Due', x.due_on]])
            + (pay ? M.p(`Payment is due in full now. Once it's in, we'll start as soon as your device arrives.`) : M.p(`We'll send your payment link separately. Once it's in, we'll start as soon as your device arrives.`))
            + (shipTo ? M.p('<b style="color:#0F1215">Ship your device to</b>') + M.quote(shipTo) + M.p('Pack it snugly, include a note with your name and specimen number, and send us the tracking number by replying to this email.')
                      : M.p('We’ll reply with the shipping address for your device.')),
          cta: pay ? { label: 'Pay now', href: pay } : status }),
        text: M.plain(`Hi ${first}, your ${x.device} has been accepted${x.num ? ' as Nº ' + x.num : ''}.`, x.price != null && `Price: ${M.money(x.price)}`,
          pay ? `Pay here: ${pay}` : `We'll send your payment link separately.`, shipTo && `Ship your device to:\n${shipTo}`, `Status page: ${M.SITE}/status`)
      };
    } else if (x.stage === 'received' && x.kind === 'request') {
      mail = {
        subject: `We have your ${x.device}`,
        html: M.layout({ preheader: 'Your device reached the lab.', eyebrow: `${numLine} · Device in`, title: 'Your device is at the bench',
          body: M.p(`Hi ${M.esc(first)}, the ${M.esc(x.device)} we found for you arrived and is checked in${x.num ? ` as <b style="color:#0F1215">Nº ${M.esc(x.num)}</b>` : ''}.`)
            + M.p(`Next it gets taken apart by hand, its components catalogued and laid out on its plate at 1:1. You’ll hear from us again when it ships.`), cta: status }),
        text: M.plain(`Hi ${first}, the ${x.device} we found for you arrived and is checked in.`, `Status page: ${M.SITE}/status`)
      };
    } else if (x.stage === 'received') {
      mail = {
        subject: `Your ${x.device} arrived at the lab`,
        html: M.layout({ preheader: 'Your device is safely at the bench.', eyebrow: `${numLine} · Device received`, title: 'It made it to the bench',
          body: M.p(`Hi ${M.esc(first)}, your ${M.esc(x.device)} arrived safely. It's logged and in the dissection queue.`)
            + M.p(`Next it gets taken apart by hand, every component catalogued, and laid out on its plate at 1:1. You'll hear from us again when it ships.`), cta: status }),
        text: M.plain(`Hi ${first}, your ${x.device} arrived safely and is in the dissection queue.`, `Status page: ${M.SITE}/status`)
      };
    } else if (x.stage === 'shipped') {
      mail = {
        subject: `${numLine ? numLine + ' has' : 'Your specimen has'} shipped`,
        html: M.layout({ preheader: x.tracking ? `Tracking: ${x.tracking}` : 'Your specimen is on its way.', eyebrow: `${numLine} · Shipped`, title: 'Your specimen is on its way',
          body: M.p(`Hi ${M.esc(first)}, ${numLine ? `<b style="color:#0F1215">${M.esc(numLine)}</b>` : 'your specimen'} is framed, packed and on its way to you.`)
            + M.facts([['Specimen', numLine], ['Device', x.device], ['Tracking', x.tracking], ['Shipped', x.shipped_on]])
            + M.p('When it arrives, open the box flat and lift the frame out by its sides. Hang it out of direct sunlight.'), cta: status }),
        text: M.plain(`Hi ${first}, your specimen ${x.num ? 'Nº ' + x.num + ' ' : ''}has shipped.`, x.tracking && `Tracking: ${x.tracking}`, `Status page: ${M.SITE}/status`)
      };
    } else if (x.stage === 'declined') {
      mail = {
        subject: `About your ${x.device} submission`,
        html: M.layout({ preheader: 'An update on your submission.', eyebrow: 'Submission update', title: "We can't take this one",
          body: M.p(`Hi ${M.esc(first)}, thank you for sending us your ${M.esc(x.device)}. After looking it over, it isn't a fit for the lab right now, so we're passing on this one. Nothing has been charged.`)
            + M.p(`If you have another device in a drawer, we'd love to see it. And if you have questions about this decision, just reply to this email.`),
          cta: { label: 'Submit another device', href: `${M.SITE}/submit` } }),
        text: M.plain(`Hi ${first}, thank you for sending us your ${x.device}. It isn't a fit for the lab right now, so we're passing on this one. Nothing has been charged.`, `Questions? Just reply.`)
      };
    }
  } else return M.json(400, { error: 'unknown type' });

  try {
    const r = await M.send({ to: x.customer_email, ...mail });
    return M.json(200, { sent: !r.skipped, ...r });
  } catch (e) { return M.json(502, { error: String(e.message || e) }); }
};
