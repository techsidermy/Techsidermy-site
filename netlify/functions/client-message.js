/* Called by the status page after a client posts a message.
   POST { message_id } with the client's Supabase session token.
   Checks the message is theirs, then emails the lab. */
const M = require('../lib/mail.js');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  const user = await M.whoIs(event);
  if (!user) return M.json(401, { error: 'sign in first' });
  let req; try { req = JSON.parse(event.body || '{}'); } catch (e) { return M.json(400, { error: 'bad json' }); }
  const [m] = await M.svc(`specimen_messages?id=eq.${encodeURIComponent(req.message_id)}&author=eq.client&select=body,specimen_id,created_at`);
  if (!m) return M.json(404, { error: 'no such message' });
  const [x] = await M.svc(`specimens?id=eq.${m.specimen_id}&select=num,device,customer_name,customer_email`);
  if (!x || String(x.customer_email || '').toLowerCase() !== user.email) return M.json(403, { error: 'not your specimen' });
  try {
    const r = await M.send({
      to: M.LAB_TO(),
      subject: `Client message${x.num ? ' · Nº ' + x.num : ''}: ${x.device}`,
      html: M.layout({ preheader: m.body.slice(0, 90), eyebrow: `${x.num ? 'Nº ' + x.num + ' · ' : ''}${x.customer_name || x.customer_email}`, title: x.device,
        body: M.quote(m.body) + M.p('Reply from the command center so it shows on their status page.'),
        cta: { label: 'Reply in the command center', href: `${M.SITE}/lab#pipeline` } }),
      text: M.plain(`${x.customer_name || x.customer_email} wrote about ${x.device}:`, m.body, `${M.SITE}/lab#pipeline`)
    });
    return M.json(200, { sent: !r.skipped });
  } catch (e) { return M.json(502, { error: String(e.message || e) }); }
};
