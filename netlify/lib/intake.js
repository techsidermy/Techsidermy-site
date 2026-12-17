/* Turns intake form fields into a specimens row. Shared by checkout.js (runs first, from the
   browser) and submission-created.js (Netlify Forms' copy, which also carries the photo). */
const { tier, total } = require('./stripe.js');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const clip = (v, n = 4000) => (v == null ? null : String(v).trim().slice(0, n) || null);

function deviceName(d) {
  return [clip(d.model, 200), d.year ? `(${clip(d.year, 20)})` : ''].filter(Boolean).join(' ') || clip(d.device_type, 100) || 'Device';
}

/* the legal record: what the client confirmed at intake, when and from where (Terms › Ownership) */
const TERMS_VERSION = '2026-12-17';
function ackLine(d, ip) {
  const yes = (v) => v === true || v === 'on' || v === 'true' || v === 'Yes';
  const got = [yes(d.ack_owner) && 'owner + not stolen + 18+', yes(d.ack_data) && 'data removed', yes(d.ack_risk) && 'breakage', yes(d.ack_terms) && `terms ${TERMS_VERSION}`].filter(Boolean);
  return got.length ? `Confirmed at intake: ${got.join(', ')} · ${new Date().toISOString()}${ip ? ' · ' + ip : ''}` : null;
}
function rowFromForm(d, ip) {
  const size = tier(d.frame_size) ? d.frame_size : null;
  const t = size ? tier(size) : null;
  const internal = [
    d.powers_on && `Powers on: ${d.powers_on}`,
    d.battery && `Battery: ${d.battery}`,
    d.ship_from && `Ships from: ${d.ship_from}`,
    d.needed_by && `Needed by: ${d.needed_by}`,
    d.serial && `Serial/IMEI: ${d.serial}`,
    d.plate_proof && `Plate proof: ${d.plate_proof}`,
    d.return_parts && 'Return spare parts: YES, pack unmounted parts with the piece',
    d.recipient && `Recipient: ${d.recipient}`,
    d.suggested_size && d.suggested_size !== size && `Suggested size was ${d.suggested_size}`,
    d.heard && `Heard about us: ${d.heard}`,
    ackLine(d, ip)
  ].filter(Boolean).map((s) => clip(s, 400)).join('\n');
  return {
    device: deviceName(d), kind: 'commission', stage: 'submitted',
    customer_name: clip(d.name, 120), customer_email: clip(d.email, 200),
    frame_size: size, device_type: clip(d.device_type, 60), device_year: clip(d.year, 20),
    story: clip(d.story), note: clip(d.note, 80), internal: internal || null,
    price: total(t), ship_charged: t ? t.ship : 0,   // price = everything the client pays
    submitted_on: new Date().toISOString().slice(0, 10)
  };
}

module.exports = { UUID, rowFromForm, deviceName, clip };
