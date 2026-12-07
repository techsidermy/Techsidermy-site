/* Runs automatically on every Netlify Forms submission.
   For the commission intake form it:
     1. logs the submission into the command center (specimens table, stage "submitted")
     2. emails the client a confirmation
     3. emails the lab the full submission */
const M = require('../lib/mail.js');

const SIZES = { S: 'S · 8 × 10 in', M: 'M · 11 × 14 in', L: 'L · 16 × 20 in', XL: 'XL · 22 × 28 in' };

exports.handler = async (event) => {
  let payload;
  try { payload = JSON.parse(event.body).payload; } catch (e) { return M.json(400, { error: 'bad payload' }); }
  if (!payload || payload.form_name !== 'intake') return M.json(200, { ignored: payload && payload.form_name });
  const d = payload.data || {};
  if (d['bot-field']) return M.json(200, { ignored: 'honeypot' });

  const email = String(d.email || payload.email || '').trim();
  const name = String(d.name || '').trim();
  const first = name.split(/\s+/)[0] || 'there';
  const device = [d.model, d.year ? `(${d.year})` : ''].filter(Boolean).join(' ') || d.device_type || 'Your device';
  const size = SIZES[d.frame_size] || d.frame_size || d.suggested_size || '';
  const photo = typeof d.photo === 'string' ? d.photo : (d.photo && d.photo.url) || null;
  const out = { logged: false, client: null, lab: null };

  // 1 · into the command center
  try {
    const internal = [
      d.description && `Condition: ${d.description}`,
      d.powers_on && `Powers on: ${d.powers_on}`,
      d.battery && `Battery: ${d.battery}`,
      d.ship_from && `Ships from: ${d.ship_from}`,
      d.needed_by && `Needed by: ${d.needed_by}`,
      d.plate_proof && `Plate proof: ${d.plate_proof}`,
      d.recipient && `Recipient: ${d.recipient}`,
      d.heard && `Heard about us: ${d.heard}`
    ].filter(Boolean).join('\n');
    await M.svc('specimens', { method: 'POST', body: JSON.stringify({
      device, kind: 'commission', stage: 'submitted', customer_name: name || null, customer_email: email || null,
      frame_size: d.frame_size || null, device_type: d.device_type || null, device_year: d.year || null,
      story: d.story || null, note: d.note || null, photo_url: photo, internal: internal || null,
      submitted_on: new Date().toISOString().slice(0, 10)
    }) });
    out.logged = true;
  } catch (e) { out.logError = String(e.message || e); }

  // 2 · confirmation to the client
  if (email) {
    try {
      out.client = await M.send({
        to: email,
        subject: `In the queue: ${device}`,
        html: M.layout({
          preheader: 'We received your specimen submission.',
          eyebrow: 'Submission received',
          title: "You're in the queue",
          body: M.p(`Hi ${M.esc(first)}, thanks for sending us your ${M.esc(device)}. Every submission is reviewed by hand at the bench.`)
            + M.facts([['Device', device], ['Frame', size], ['Plate proof', d.plate_proof], ['Submitted', new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })]])
            + (d.note ? M.p('Your note for the plate:') + M.quote(d.note) : '')
            + M.p(`<b style="color:#0F1215">What happens next.</b> We'll email you once it's reviewed. If it's accepted it gets a specimen number, and we'll send the price, payment link and where to ship your device. Nothing is charged until then.`)
            + M.p(`You can check on it any time on your status page. Sign in with this email address.`),
          cta: { label: 'Open your status page', href: `${M.SITE}/status` }
        }),
        text: M.plain(`Hi ${first}, thanks for sending us your ${device}. Every submission is reviewed by hand.`,
          `We'll email you once it's reviewed. If it's accepted it gets a specimen number, and we'll send the price, payment link and where to ship your device. Nothing is charged until then.`,
          `Status page: ${M.SITE}/status (sign in with this email).`)
      });
    } catch (e) { out.clientError = String(e.message || e); }
  }

  // 3 · alert to the lab
  try {
    out.lab = await M.send({
      to: M.LAB_TO(),
      subject: `New submission: ${device}${name ? ' · ' + name : ''}`,
      html: M.layout({
        preheader: `${name} · ${email}`,
        eyebrow: 'New submission',
        title: device,
        body: M.facts([['Client', name], ['Email', email], ['Type', d.device_type], ['Year', d.year], ['Frame', size], ['Powers on', d.powers_on], ['Battery', d.battery],
                       ['Ships from', d.ship_from], ['Needed by', d.needed_by], ['Plate proof', d.plate_proof], ['Recipient', d.recipient], ['Heard via', d.heard]])
          + (d.description ? M.p('<b style="color:#0F1215">Condition</b><br>' + M.esc(d.description)) : '')
          + (d.story ? M.p('<b style="color:#0F1215">Their story</b>') + M.quote(d.story) : '')
          + (d.note ? M.p('<b style="color:#0F1215">Note for the plate</b>') + M.quote(d.note) : '')
          + (photo ? M.p(`<a href="${M.esc(photo)}" style="color:#0F1215">View their photo</a>`) : '')
          + M.p(out.logged ? 'Logged in the command center under Pipeline → Submitted.' : 'Could not log it in the command center automatically. Add it by hand.'),
        cta: { label: 'Review in the command center', href: `${M.SITE}/lab#pipeline` }
      }),
      text: M.plain(`New submission: ${device}`, `${name} <${email}>`, d.story && `Story: ${d.story}`, `${M.SITE}/lab#pipeline`)
    });
  } catch (e) { out.labError = String(e.message || e); }

  console.log('intake', JSON.stringify(out));
  return M.json(200, out);
};
