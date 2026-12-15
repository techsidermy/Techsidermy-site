/* "Suggest a specimen" (bench-access.html): POST { email, device, why, join } → the lab inbox (lab_inbox, kind 'form').
   Members' suggestions are marked with their Bench Access number; join: true also signs them up (list 'notes'). */
const M = require('../lib/mail.js');
const OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return M.json(405, { error: 'POST only' });
  let b = {}; try { b = JSON.parse(event.body || '{}'); } catch (e) { return M.json(400, { error: 'bad body' }); }
  if (b.website) return M.json(200, { ok: true });   // honeypot
  const email = String(b.email || '').trim().toLowerCase(), device = String(b.device || '').trim().slice(0, 120), why = String(b.why || '').trim().replace(/\s+/g, ' ');
  if (!OK.test(email) || email.length > 200) return M.json(400, { error: 'Enter a valid email.' });
  if (device.length < 2) return M.json(400, { error: 'Name the device.' });
  let member = null;
  try {
    const [m] = await M.svc(`subscribers?email=eq.${encodeURIComponent(email)}&list=eq.notes&unsubscribed_at=is.null&select=member_no`);
    member = m ? m.member_no : null;
  } catch (e) { /* still take the suggestion */ }
  try {
    await M.svc('lab_inbox', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ kind: 'form', sender: email,
      subject: `Specimen suggestion: ${device}`, preview: [member ? `Bench Access Nº ${String(member).padStart(4, '0')}` : 'Not a member', why.slice(0, 160)].filter(Boolean).join(' · '),
      ref: `suggest:${email}:${Date.now()}` }) });
  } catch (e) {
    console.error('suggest', e.message);
    return M.json(500, { error: 'Couldn’t save that just now. Try again in a moment.' });
  }
  let joined = false;
  if (b.join && !member) {
    const r = await fetch(`${M.SITE}/.netlify/functions/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, list: 'notes', ref: 'suggest' }) }).catch(() => null);
    joined = !!(r && r.ok);
  }
  return M.json(200, { ok: true, member: !!member, joined });
};
