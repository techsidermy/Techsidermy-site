// ==========================================================================
// TECHSIDERMY LAB: search build (Netlify runs this on every deploy)
// No dependencies. Reads js/data.js and writes:
//   specimen-<num>.html   one crawlable page per public specimen
//   archive.html          refreshes the catalogue index between its markers
//   sitemap.xml           every public page
// Run locally with:  node tools/build.mjs
// ==========================================================================
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://techsidermy.store';
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const write = (f, s) => fs.writeFileSync(path.join(root, f), s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// load the site's data the same way the browser does
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(read('js/data.js'), ctx);
const all = ctx.window.SPECIMENS || [];

// commission prices for the payment functions (Stripe charges exactly what the Submit page shows)
{
  const C = ctx.window.COMMISSION || {};
  const tiers = Object.fromEntries(Object.entries(C.tiers || {}).map(([k, t]) => [k, { frame: t.frame, price: t.price, ship: t.ship || 0 }]));
  write('netlify/lib/pricing.json', JSON.stringify({ tiers, deviceGraceDays: C.deviceGraceDays || 14, turnaround: C.turnaround || '' }, null, 2) + '\n');
}
// insured shipping for a shop piece: its own `ship`, else the commission rate for the same frame size, else the largest rate
function shipFor(s) {
  if (s.ship != null && s.ship !== '') return Number(s.ship);
  const tiers = Object.values((ctx.window.COMMISSION || {}).tiers || {});
  const dim = String(s.size || '').split('·')[0].replace(/\s+/g, '');
  const t = tiers.find((t) => String(t.frame).replace(/\s+/g, '') === dim);
  return t ? Number(t.ship) : Math.max(0, ...tiers.map((t) => Number(t.ship) || 0));
}
// Bench Access timing: `release` (public, Arizona time) opens to everyone; members get it 48 h earlier (or at `early`).
// `benchOnly` = Salvage Yard (members only, never public). Member price = benchPrice, else the size's pre-order price.
const azMs = (t) => (t ? Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(t) ? t : `${t}${String(t).length <= 10 ? 'T09:00' : ''}:00-07:00`) || null : null);
const tierOf = (s) => { const T = (ctx.window.COMMISSION || {}).tiers || {}; return Object.values(T).find((t) => String(s.size || '').startsWith(t.frame)) || null; };
const benchPriceOf = (s) => { if (s.benchPrice) return Number(s.benchPrice); const t = tierOf(s); return t && t.pre && t.pre < Number(s.price) ? t.pre : Number(s.price); };
const benchOf = (s) => ({ release: azMs(s.release), early: azMs(s.early), benchOnly: !!s.benchOnly, benchPrice: (s.release || s.early || s.benchOnly) ? benchPriceOf(s) : null });
// the shop catalogue for the server: what's for sale, at what price (netlify/functions/shop.js + stripe-webhook.js).
// Stripe only ever charges these numbers, never what a browser sends.
write('netlify/lib/shop.json', JSON.stringify(all.filter((s) => !s.hidden && /^\d+$/.test(s.num) && s.price).map((s) => ({
  num: s.num, name: s.name, device: s.device, status: s.status, preorder: !!s.preorder, price: Number(s.price), ship: shipFor(s), size: s.size || '',
  image: s.images && s.images[0] ? s.images[0].src : null, checkout: s.checkout || '', ...benchOf(s) })), null, 2) + '\n');
// what's live right now, for the release and Files emails (netlify/functions/deploy-succeeded.js announces anything new)
{
  const SITE = 'https://techsidermy.store', abs = (u) => (u ? SITE + '/' + String(u).replace(/^\//, '') : null);
  const todayA = new Date().toISOString().slice(0, 10);
  // email-safe image: a JPG copy in assets/img/email/ when there is one (Outlook doesn't show WebP)
  const emailImg = (src) => { const jpg = String(src).replace(/^assets\/img\/(.+)\.webp$/, 'assets/img/email/$1.jpg'); return abs(fs.existsSync(path.join(root, jpg)) ? jpg : src); };
  write('netlify/lib/announce.json', JSON.stringify({
    pieces: all.filter((s) => !s.hidden && /^\d+$/.test(s.num) && s.status === 'available' && s.price).map((s) => ({
      key: 'piece:' + s.num, num: s.num, name: s.name, device: s.device || '', size: s.size || '', price: Number(s.price),
      priceAfter: s.priceAfter ? Number(s.priceAfter) : null, preorder: !!s.preorder, summary: s.summary || '',
      url: `${SITE}/specimen-${s.num}`, image: emailImg((s.images && s.images[0] && s.images[0].src || '').split('?')[0]), ...benchOf(s) })),
    files: (ctx.window.POSTS || []).filter((p) => p.date && p.date <= todayA).map((p) => ({
      key: 'file:' + p.file, file: p.file, title: p.title, device: p.device || '', dek: p.dek || '', read: p.read || '',
      url: `${SITE}/${String(p.url).replace(/\.html$/, '')}`, image: abs(p.image) }))
  }, null, 2) + '\n');
}
const specimens = all.filter((s) => !s.hidden && /^\d+$/.test(s.num))
  .sort((a, b) => parseInt(a.num, 10) - parseInt(b.num, 10));
const forSale = (s) => !!s.price && (s.status === 'available' || s.status === 'reserve');
const today = new Date().toISOString().slice(0, 10);
const COMM = ctx.window.COMMISSION || {};
const RET = ctx.window.RETURNS || { shopDays: 7 };

// return policies (Google shows these with prices; the wording lives in the Archive / Submit FAQs)
const shopReturns = {
  '@type': 'MerchantReturnPolicy', applicableCountry: 'US',
  returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: RET.shopDays,
  returnMethod: 'https://schema.org/ReturnByMail', merchantReturnLink: BASE + '/archive#returns',
  ...(RET.buyerPaysReturnShipping ? { returnFees: 'https://schema.org/ReturnShippingFees' } : {})
};
const commissionReturns = {
  '@type': 'MerchantReturnPolicy', applicableCountry: 'US',
  returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted', merchantReturnLink: BASE + '/submit#returns'
};

// US shipping block for an Offer (Google uses it for "where to buy" and merchant listings)
const shipping = (amount, handling = [1, 5]) => ({
  '@type': 'OfferShippingDetails',
  shippingRate: { '@type': 'MonetaryAmount', value: String(amount), currency: 'USD' },
  shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US' },
  deliveryTime: { '@type': 'ShippingDeliveryTime',
    handlingTime: { '@type': 'QuantitativeValue', minValue: handling[0], maxValue: handling[1], unitCode: 'DAY' },
    transitTime: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 6, unitCode: 'DAY' } }
});

// last time a file really changed (git), so sitemap dates are honest; falls back to today
import { execSync } from 'node:child_process';
const lastmod = (...files) => {
  try {
    const d = execSync(`git log -1 --format=%cs -- ${files.map((f) => JSON.stringify(f)).join(' ')}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return d || today;
  } catch (e) { return today; }
};

// width × height of a JPEG / PNG / WebP, read from the file header (stops layout shift; no dependencies)
function imageSize(rel) {
  try {
    const b = fs.readFileSync(path.join(root, rel));
    if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
    if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      const f = b.toString('ascii', 12, 16);
      if (f === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
      if (f === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
      if (f === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1], len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
        i += 2 + len;
      }
    }
  } catch (e) { /* missing file */ }
  return null;
}
const dims = (rel) => { const d = imageSize(rel); return d ? ` width="${d[0]}" height="${d[1]}"` : ''; };

// replace the JSON-LD block of a hand-written page with an updated graph
function updateLd(file, fn) {
  const html = read(file);
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!m) return;
  const data = JSON.parse(m[1]);
  fn(data['@graph'] || (data['@graph'] = []));
  write(file, html.replace(m[0], `<script type="application/ld+json">${JSON.stringify(data)}</script>`));
}

// remove pages for specimens that were hidden or removed
for (const f of fs.readdirSync(root)) {
  if (/^specimen-\d+\.html$/.test(f) && !specimens.some((s) => f === `specimen-${s.num}.html`)) fs.unlinkSync(path.join(root, f));
}

/* ---------- one page per specimen ---------- */
for (const s of specimens) {
  const url = `${BASE}/specimen-${s.num}`;
  const title = `${s.name}, Dissected and Framed · Nº ${s.num} | Techsidermy`;
  const what = [s.device, s.issued].filter(Boolean).join(', ');
  /* under 155 characters: keep the closing line only if it fits, otherwise trim at a word */
  const base = `${s.summary} ${what ? what + '.' : ''}`.replace(/\s+/g, ' ').trim();
  const tail = forSale(s) ? 'Framed and ready to hang.' : 'Preserved at 1:1 in a shadowbox.';
  const desc = (base + ' ' + tail).length <= 155 ? base + ' ' + tail
    : base.length <= 155 ? base : base.slice(0, 152).replace(/\s+\S*$/, '') + '…';
  const img0 = s.images[0];
  const imgUrl = (im) => `${BASE}/${im.src}`;
  const record = [['Device', s.device], ['Issued', s.issued], ['Origin', s.origin], ['Donated by', s.donor], ['Received', s.received], ['Format', s.size], ['Edition', s.edition], ['Series', s.series]]
    .filter(([, v]) => v);

  const art = {
    '@type': 'VisualArtwork', '@id': url + '#work', name: `${s.name} · Specimen Nº ${s.num}`, url,
    description: s.summary, artform: 'Shadowbox assemblage', artMedium: 'Disassembled electronic device mounted on acrylic standoffs over a printed plate',
    creator: { '@id': BASE + '/#org' }, ...(s.issued ? { about: `${s.device} (${s.issued})` } : {}),
    ...(s.images.length ? { image: s.images.map(imgUrl) } : {})
  };
  const graph = [art, {
    '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Techsidermy Lab', item: BASE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: BASE + '/archive' },
      { '@type': 'ListItem', position: 3, name: `Nº ${s.num} ${s.name}`, item: url }]
  }];
  if (forSale(s)) {
    graph.push({
      '@type': 'Product', name: `${s.name} · Techsidermy Specimen Nº ${s.num}`, description: s.summary, url,
      ...(s.images.length ? { image: s.images.map(imgUrl) } : {}), brand: { '@type': 'Brand', name: 'Techsidermy Lab' },
      sku: `TSD-${s.num}`, category: 'Framed wall art', ...(s.size ? { size: s.size } : {}),
      offers: { '@type': 'Offer', price: String(s.price), priceCurrency: 'USD', url, seller: { '@id': BASE + '/#org' },
        availability: s.status === 'available' && !s.preorder ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
        itemCondition: 'https://schema.org/NewCondition',
        shippingDetails: shipping(shipFor(s)),
        hasMerchantReturnPolicy: s.kind === 'commission' ? commissionReturns : shopReturns }
    });
  }

  const price = (n) => '$' + Number(n).toLocaleString('en-US');
  const notify = (num, label) => `<form class="notify" name="release-notify" method="POST" data-netlify="true" netlify-honeypot="bot-field">
          <input type="hidden" name="form-name" value="release-notify"><input type="hidden" name="num" value="${esc(num)}">
          <p class="hp" hidden><label>Leave empty <input name="bot-field"></label></p>
          <label class="label" for="nt-${esc(num)}">${label}</label>
          <div class="notify-row"><input id="nt-${esc(num)}" type="email" name="email" required autocomplete="email" placeholder="you@email.com"><button class="btn btn--sm" type="submit">Notify me</button></div>
          <p class="notify-ok mono-sm" hidden>You’re on the list. You’ll hear about the next release first.</p></form>`;
  const CART_ICON = '<svg class="ic-cart" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 4h3v12h14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/><path d="M5 7h15v6H5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="miter"/><rect x="6" y="18.5" width="3" height="3" fill="currentColor"/><rect x="15" y="18.5" width="3" height="3" fill="currentColor"/></svg>';
  const lowComm = Math.min(...Object.values(COMM.tiers || { x: { price: 199 } }).map((t) => t.price));
  // "Commission one like it": the device (first name only) and the size, prefilled on commission.html
  const reqKey = Object.entries(COMM.tiers || {}).find(([, t]) => String(s.size || '').startsWith(t.frame));
  const reqDev = String(s.device || '').split('·')[0].trim();
  const reqHref = `commission.html?device=${encodeURIComponent(reqDev)}${reqKey ? '&size=' + reqKey[0] : ''}#commission-form`;
  const buy = s.status === 'available' && s.price
    ? `<div class="pp-buy" id="buy" data-num="${s.num}">
          <div class="pb-top">
            <span class="pb-tag"><i></i>${s.preorder ? 'Pre-order' : 'For sale'} · Nº ${s.num}</span>
            <div class="pp-price"><span class="price-lg">${price(s.price)}</span><span class="pp-ship">+ shipping</span></div>
            <span class="pp-one">${s.preorder ? `Pre-order price${s.priceAfter ? `, ${price(s.priceAfter)} once it’s finished` : ''}. One of one, still on the bench: claim it now and it ships the day it’s done.` : 'One of one. This is the only one that exists.'}</span>
          </div>
          <div class="pp-acts"><button class="btn pp-buy-btn" type="button" data-buy="${s.num}">${s.preorder ? 'Pre-order now' : 'Buy now'}</button><button class="pp-cart-btn" type="button" data-cart="${s.num}" aria-label="Add to cart" title="Add to cart">${CART_ICON}</button></div>
          <div class="pb-foot">
            <p class="pp-eta" data-eta>Ships within 5 days · insured and tracked</p>
            <p class="pp-trust">${RET.shopDays}-day returns · secure checkout · <button type="button" class="pp-share" data-share>Share this piece</button></p>
          </div>
          <p class="pp-live mono-sm" hidden></p>
        </div>`
    : forSale(s)
      ? `<div class="pp-buy" id="buy" data-num="${s.num}">
          <div class="pp-price"><span class="price-lg">${price(s.price)}</span><span class="pp-ship">Reservations open</span></div>
          <a class="btn" href="${esc(s.checkout || 'mailto:techsidermy@gmail.com?subject=' + encodeURIComponent('Reserve Specimen Nº ' + s.num))}"${s.checkout ? ' target="_blank" rel="noopener"' : ''}>Reserve Nº ${s.num}</a>
          <p class="pp-trust">One of one · ships framed, insured</p></div>`
      : s.kind !== 'commission'
      ? `<div class="pp-buy pp-buy--off pp-buy--soon" id="buy">
          <div class="pb-top">
            <span class="pb-tag"><i></i>Not for sale yet · Nº ${s.num}</span>
            <div class="pp-price"><span class="price-lg">${s.price ? price(s.price) : 'Price at release'}</span>${s.price ? '<span class="pp-ship">+ shipping</span>' : ''}</div>
            <span class="pp-one">One of one. It’s released into the shop when it leaves the bench.</span>
          </div>
          <div class="pp-acts" aria-hidden="true"><button class="btn pp-buy-btn" type="button" disabled tabindex="-1">Not for sale yet</button><button class="pp-cart-btn" type="button" disabled tabindex="-1">${CART_ICON}</button></div>
          <div class="pb-notify">${notify(s.num, 'Tell me when it’s released')}</div>
          <div class="pb-foot"><p class="pp-trust">Can’t wait? <a href="${reqHref}">Commission a ${esc(reqDev)} of your own →</a></p></div>
        </div>`
      : `<div class="pp-buy pp-buy--off" id="buy">
          <span class="status" data-s="${esc(s.status)}">${esc(s.statusLabel)}</span>
          <p class="mono-sm">${s.kind === 'commission' ? 'A private piece, made from a client’s own device. Not for sale, but yours can be next.' : 'Not for sale yet. It’s released into the shop when it leaves the bench.'}</p>
          <a class="btn" href="${reqHref}">Commission one like it</a>
          <p class="pp-trust">We find a ${esc(reqDev)}, take it apart and frame it for you, quoted per piece. Or <a href="submit.html#intake-start">submit your own</a> · from ${price(lowComm)}</p>
          ${notify(s.num, s.kind === 'commission' ? 'Hear about pieces for sale' : 'Tell me when it’s released')}
        </div>`;
  /* buyers read the device first, then the frame: two 2 × 2 grids, the note as a quote, the parts as a slider */
  const [dimTxt, ...frameBits] = String(s.size || '').split('·').map((t) => t.trim()).filter(Boolean);
  const cell = (k, v) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : '';
  const partsCell = s.parts.length ? `<div class="quad-btn"><dt>Components</dt><dd><button type="button" class="parts-open" aria-controls="cp" aria-expanded="false">${s.parts.length} parts, all mounted <span>See each part →</span></button></dd></div>` : '';
  const deviceQuad = [cell('Device', s.device), cell('Released', s.issued), cell('Origin', s.origin), partsCell].join('');
  const partsPanel = s.parts.length ? `<aside class="cp" id="cp" aria-hidden="true" aria-labelledby="cp-h">
    <div class="cp-head"><span class="label label--accent" id="cp-h">Components · ${s.parts.length} · Nº ${s.num}</span><button class="close" type="button" data-cp-close>Close</button></div>
    <ol class="cp-list">${s.parts.map((p, k) => `<li><b>${String(k + 1).padStart(2, '0')}</b><div><span class="cp-n">${esc(p)}</span>${(s.partNotes || [])[k] ? `<p>${esc(s.partNotes[k])}</p>` : ''}</div></li>`).join('')}</ol>
    <p class="cp-foot mono-sm">Each part is mounted at 1:1 on clear standoffs.</p>
  </aside><div class="scrim" id="cp-scrim"></div>` : '';
  const frameQuad = [cell('Size', dimTxt), cell('Frame', frameBits.length ? frameBits.map((b) => b[0].toUpperCase() + b.slice(1)).join(', ') + ' shadowbox' : 'Shadowbox'),
    cell('Mounted', 'At 1:1 on clear standoffs over a printed plate'), cell('Edition', s.edition ? `${s.edition} · Nº ${s.num}` : `Nº ${s.num}`)].join('');
  const facts = `<div class="pp-facts">
            <section aria-labelledby="f-dev"><h2 class="pp-h" id="f-dev">The device</h2><dl class="quad">${deviceQuad}</dl></section>
            <section aria-labelledby="f-frm"><h2 class="pp-h" id="f-frm">The frame</h2><dl class="quad">${frameQuad}</dl></section>
            ${s.note ? `<figure class="pp-quote"><blockquote class="note">“${esc(s.note)}”</blockquote><figcaption class="label">${s.donor ? 'Donated by ' + esc(s.donor) : s.kind === 'commission' ? 'Client note' : 'Lab note'}${s.received ? ' · received ' + esc(s.received) : ''}</figcaption></figure>` : ''}
            ${forSale(s) ? `<section class="pp-qa" aria-labelledby="f-qa"><h2 class="pp-h" id="f-qa">Good to know</h2>
              <details><summary>When will it arrive?</summary><p>${s.preorder ? 'It’s still being finished on the bench, so it ships the day it’s done,' : 'It ships within 5 days,'} packed by hand at the studio where it was made, double-boxed, insured and tracked. Most US orders arrive 2–6 days after that. You get tracking by email the day it ships.</p></details>
              <details><summary>Can I return it?</summary><p>Yes, within ${RET.shopDays} days of delivery. Email us with the specimen number; you cover return shipping.</p></details>
              <details><summary>Does it come framed?</summary><p>Yes. It arrives framed behind glass, numbered on the plate and ready to hang.</p></details>
            </section>` : ''}
          </div>`;
  const bar = s.status === 'available' && s.price
    ? `<div class="pp-bar" id="pp-bar" aria-hidden="true"><span><b>Nº ${s.num}</b> ${esc(s.name)}</span><span class="pp-bar-p">${price(s.price)}</span><button class="btn btn--sm" type="button" data-buy="${s.num}" tabindex="-1">${s.preorder ? 'Pre-order' : 'Buy'}</button></div>` : '';
  const gallery = s.images.length ? `<div class="pp-gallery">
          <figure class="pp-stage"><span class="br tl"></span><span class="br tr"></span><span class="br bl"></span><span class="br br_"></span>
            <img id="pp-main" src="${esc(s.images[0].src)}" alt="${esc(s.images[0].alt)}"${dims(s.images[0].src)} fetchpriority="high" class="${s.images[0].full ? 'full' : ''}">
            <figcaption class="mono-sm" id="pp-cap">${esc(s.images[0].alt)}</figcaption></figure>
          ${s.images.length > 1 ? `<div class="pp-thumbs">${s.images.map((im, k) => `<button type="button" data-src="${esc(im.src)}" data-alt="${esc(im.alt)}" data-full="${im.full ? 1 : ''}" aria-current="${k === 0}" aria-label="View: ${esc(im.alt)}"><img src="${esc(im.src)}" alt=""${dims(im.src)} loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}
        </div>` : `<div class="pp-gallery"><figure class="pp-stage pp-stage--empty"><span class="label">Awaiting photographs</span></figure></div>`;

  const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">${s.benchOnly ? '\n<meta name="robots" content="noindex">' : '\n<meta name="robots" content="max-image-preview:large">'}
<meta name="theme-color" content="#F7F7F5">
<meta property="og:site_name" content="Techsidermy Lab">
<meta property="og:type" content="${forSale(s) ? 'product' : 'article'}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(`${s.name} · Specimen Nº ${s.num}`)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${img0 ? imgUrl(img0) : BASE + '/assets/img/social-card.jpg'}">
${img0 ? `<meta property="og:image:alt" content="${esc(img0.alt)}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital@0;1&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Sans+Condensed:wght@500;600&display=swap">
<link rel="stylesheet" href="css/site.css?v=71">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/favicon-192.png" type="image/png" sizes="192x192">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<script src="js/steady.js?v=1" defer></script>
</head>
<body data-page="archive" class="is-product">
<header data-site-head></header>
<main>
  <section class="pp">
    <div class="wrap">
      <nav class="mono-sm crumbs" aria-label="Breadcrumb"><a href="archive.html"><u>Shop</u></a> · Nº ${s.num}</nav>
      <div class="pp-grid">
        ${gallery}
        <div class="pp-info">
          <span class="label label--accent">Specimen Nº ${s.num} · ${esc(s.series)}</span>
          <h1 class="pp-title">${esc(s.name)}<span class="dot">.</span></h1>
          <p class="pp-device">${esc(what)}</p>
          ${buy}
          <p class="pp-summary">${esc(s.summary)}</p>
          ${facts}
        </div>
      </div>
    </div>
  </section>
  ${(() => { const fl = (ctx.window.POSTS || []).filter((p) => p.date && p.date <= today && (p.topics || []).some((t) => (s.topics || []).includes(t)));
    return fl.length && !s.benchOnly ? `<section class="section rel" aria-labelledby="rel-h"><div class="wrap">
      <div class="sec-head"><span class="sec-num">§ REL</span><div><span class="label">From the Last Seen files</span><h2 class="h2 mt-1" id="rel-h">Read the history<span class="dot">.</span></h2></div></div>
      <div class="rel-grid">${fl.slice(0, 3).map((p) => `<a class="rel-card" href="${esc(p.url)}"><span class="rel-img"><img src="${esc(p.image)}" alt="" loading="lazy" width="640" height="400"></span><span class="label label--accent">Last Seen · File ${String(p.file).padStart(2, '0')}</span><span class="rel-t">${esc(p.title)}</span><span class="mono-sm">${esc(p.dek || '')}</span></a>`).join('')}</div>
      <p class="rel-topics label">More in ${(s.topics || []).filter((t) => (ctx.window.TOPICS || {})[t]).map((t) => `<a href="${t}.html">${esc(ctx.window.TOPICS[t].name)}</a>`).join(' · ')}</p>
    </div></section>` : ''; })()}
  <section class="pp-next">
    <div class="wrap">
      <div class="exhibit">
        <div><span class="label label--accent">Have a device worth keeping?</span>
          <h2 class="h2 mt-1">Make yours<br>a specimen<span class="dot">.</span></h2></div>
        <div style="display:grid; gap:20px; align-content:center">
          <p class="lede">Send in the phone, Game Boy, iPod or camera you can’t throw away. It comes back dissected, mounted at 1:1 and framed. From ${price(lowComm)}.</p>
          <div class="pp-next-acts"><a class="btn" href="submit.html#intake-start">Submit a device</a><a class="btn btn--ghost" href="archive.html">Back to shop</a></div>
        </div>
      </div>
    </div>
  </section>
  ${bar}
  ${partsPanel}
</main>
<footer data-site-foot></footer>
<script src="js/data.js?v=48"></script>
<script src="js/site.js?v=55"></script>
</body>
</html>
`;
  write(`specimen-${s.num}.html`, page);
}

/* ---------- the Shop page: for-sale pieces first, then the rest of the Archive (static HTML: crawlable, fast) ---------- */
{
  const archive = read('archive.html');
  const START = '<!-- shop:start -->', END = '<!-- shop:end -->';
  const price = (n) => '$' + Number(n).toLocaleString('en-US');
  const lowComm = Math.min(...Object.values(COMM.tiers || { x: { price: 175 } }).map((t) => t.price));
  const pub = specimens.filter((s) => !s.benchOnly);   // Salvage Yard pieces: their own page for members, nowhere public
  const sale = pub.filter(forSale).sort((a, b) => (a.status === 'available' ? 0 : 1) - (b.status === 'available' ? 0 : 1));
  const rank = { dissection: 0, transit: 1, forthcoming: 3 };
  const rest = pub.filter((s) => !forSale(s)).sort((a, b) => (a.kind === 'commission') - (b.kind === 'commission') || (rank[a.status] ?? 2) - (rank[b.status] ?? 2) || parseInt(a.num, 10) - parseInt(b.num, 10));
  const media = (s) => s.images[0]
    ? `<img src="${esc(s.images[0].src)}" alt="${esc(s.images[0].alt)}"${dims(s.images[0].src)} loading="lazy" decoding="async" class="${s.images[0].full ? 'full' : ''}">`
    : '<div class="schematic"><span class="label">Awaiting specimen</span></div>';
  const card = (s, on) => `
          <a class="card${on ? ' card--sale' : ''} rv" href="specimen-${s.num}.html" data-num="${s.num}">
            <div class="media">${media(s)}<span class="num">Nº ${s.num}</span><span class="ghost-num" aria-hidden="true">${s.num}</span>${on ? (s.preorder ? '<span class="one one--pre">Pre-order · on the bench</span>' : '<span class="one">1 of 1</span>') : ''}</div>
            <div class="body body--lean">
              <div class="row"><span class="name">${esc(s.name)}</span><span class="price">${on ? price(s.price) : ''}</span></div>
              <div class="row"><span class="meta">${esc([String(s.size || '').split('·')[0].trim(), s.issued].filter(Boolean).join(' · '))}</span><span class="card-cta">${on ? (s.status === 'reserve' ? 'Reserve →' : s.preorder ? 'Pre-order →' : 'View →') : 'View →'}</span></div>
            </div>
          </a>`;
  const nums = specimens.map((s) => parseInt(s.num, 10));
  const maxN = nums.length ? Math.max(...nums) : 0;
  const reserved = [];
  for (let k = 1; k < maxN; k++) if (!nums.includes(k)) { const n = String(k).padStart(4, '0'); reserved.push(`
          <div class="slot slot--reserved rv" aria-label="Drawer ${n}, reserved"><div class="media"><span class="num">Nº ${n}</span><span class="ghost-num" aria-hidden="true">${n}</span></div>
            <div class="body"><span class="status" data-s="transit">Reserved</span><span class="name">On the bench</span><span class="meta">Specimen assigned</span></div></div>`); }
  const slotsN = ctx.window.ARCHIVE_SLOTS || 0, slots = [];
  for (let k = 0; k < slotsN; k++) { const n = String(maxN + 1 + k).padStart(4, '0'), last = k === slotsN - 1; slots.push(`
          <a class="slot rv${last ? ' slot--cta' : ''}" href="submit.html#intake-start" aria-label="Submit a specimen for drawer ${n}">
            <div class="media"><span class="cta">Submit a specimen</span><span class="num">Nº ${n}</span><span class="ghost-num" aria-hidden="true">${n}</span></div>
            <div class="body"><span class="status">Unassigned</span><span class="name">${last ? 'Your device' : 'Awaiting specimen'}</span><span class="meta">Submit a specimen →</span></div></a>`); }
  const mini = (s) => `
            <a class="card card--mini" href="specimen-${s.num}.html" data-num="${s.num}">
              <div class="media">${media(s)}<span class="num">Nº ${s.num}</span></div>
              <div class="body"><span class="status" data-s="${esc(s.status)}">${esc(s.kind === 'commission' ? 'Client piece · private' : s.statusLabel)}</span>
                <span class="name">${esc(s.name)}</span><span class="meta">${esc([s.device, s.issued].filter(Boolean).join(' · '))}</span></div>
            </a>`;
  const firstOpen = String(maxN + 1).padStart(4, '0'), lastOpen = String(maxN + slotsN).padStart(4, '0');
  const two = (n) => String(n).padStart(2, '0');
  const html = `
      <section class="shop-sec" aria-labelledby="sale-h">
        <div class="shop-head"><div><h2 class="shop-h" id="sale-h">For sale now</h2><span class="shop-n">${two(sale.length)} for sale</span></div>
          <p class="mono-sm">One of one, numbered, framed and ready to hang.</p></div>
        ${sale.length ? `<div class="grid grid--sale" id="sale-grid">${sale.map((s) => card(s, true)).join('')}
        </div>` : `<div class="grid grid--sale" id="sale-grid" hidden></div>
        <p class="release-line" id="release-line"><b>Nothing on the wall right now.</b> The next specimen is on the bench. Tap <b>New releases</b> at the side to hear first, or <a href="commission.html"><u>commission one</u></a>.</p>`}
        <p class="trust-line">Ships framed and insured · Tracked delivery · ${RET.shopDays}-day returns · Cards, Apple Pay, Google Pay</p>
      </section>
      ${rest.length ? `<section class="shop-sec arc" aria-labelledby="arc-h">
        <div class="shop-head"><div><h2 class="shop-h" id="arc-h">From the archive</h2><span class="shop-n">${two(specimens.length)} catalogued · not for sale</span></div>
          <div class="arc-ctl"><button class="arc-arrow" type="button" data-arc="-1" aria-label="Previous">←</button><button class="arc-arrow" type="button" data-arc="1" aria-label="Next">→</button>
            <button class="arc-all" type="button" aria-expanded="false" aria-controls="arc-rail">Explore all ${two(rest.length)} →</button></div></div>
        <div class="arc-rail" id="arc-rail">${rest.map(mini).join('')}
        </div>
        ${slotsN ? `<a class="drawers-open" href="submit.html#intake-start"><span class="label">Drawers Nº ${firstOpen}–${lastOpen} are open</span><span>Send in your device and it takes the next one →</span></a>` : ''}
      </section>` : ''}
      `;
  if (archive.includes(START) && archive.includes(END)) {
    let out = archive.slice(0, archive.indexOf(START) + START.length) + html + archive.slice(archive.indexOf(END));
    write('archive.html', out);
  }
}

/* ---------- Archive: CollectionPage lists every specimen ---------- */
updateLd('archive.html', (g) => {
  const page = g.find((n) => n['@type'] === 'CollectionPage');
  if (!page) return;
  page.description = 'Shop one-of-one framed teardown art: obsolete devices dissected by hand, mounted at 1:1 in white shadowboxes and numbered.';
  const ordered = [...specimens.filter((s) => !s.benchOnly && forSale(s)), ...specimens.filter((s) => !s.benchOnly && !forSale(s))];
  page.mainEntity = { '@type': 'ItemList', numberOfItems: ordered.length, itemListElement: ordered.map((s, i) => ({
    '@type': 'ListItem', position: i + 1, url: `${BASE}/specimen-${s.num}`, name: `${s.name} · Specimen Nº ${s.num}` })) };
});

/* ---------- Home: the store's return policies ---------- */
updateLd('index.html', (g) => {
  const org = g.find((n) => n['@id'] === BASE + '/#org');
  if (org) org.hasMerchantReturnPolicy = [shopReturns, { ...commissionReturns, name: 'Submissions and commissions' }];
});

/* ---------- Submit: the commission as a buyable Product, prices from COMMISSION.tiers ---------- */
updateLd('submit.html', (g) => {
  const tiers = Object.entries(COMM.tiers || {});
  if (!tiers.length) return;
  const offers = tiers.map(([k, t]) => ({
    '@type': 'Offer', name: `Size ${k} · ${t.frame} frame`, price: String(t.price), priceCurrency: 'USD',
    url: BASE + '/submit#intake-start', availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
    seller: { '@id': BASE + '/#org' }, ...(t.ship != null ? { shippingDetails: shipping(t.ship, [21, 28]) } : {}),
    hasMerchantReturnPolicy: commissionReturns
  }));
  const service = g.find((n) => n['@type'] === 'Service');
  if (service) service.offers = offers.map(({ shippingDetails, hasMerchantReturnPolicy, ...o }) => o);
  const product = {
    '@type': 'Product', '@id': BASE + '/submit#commission',
    name: 'Custom Framed Teardown of Your Device (Submission)',
    description: 'Send in your old phone, Game Boy, iPod or camera. It is dissected by hand, its components mounted at true 1:1 scale above a custom printed plate, framed in a white wood shadowbox and numbered, with your note on the plate.',
    brand: { '@type': 'Brand', name: 'Techsidermy Lab' }, category: 'Framed wall art',
    image: [BASE + '/assets/img/0001-wall.jpg', BASE + '/assets/img/0001-plate.webp', BASE + '/assets/img/0001-blueprint.webp'],
    url: BASE + '/submit', offers
  };
  const i = g.findIndex((n) => n['@id'] === product['@id']);
  if (i >= 0) g[i] = product; else g.splice(1, 0, product);
});

/* ---------- llms.txt: a plain summary for AI assistants and answer engines ---------- */
{
  const low = Math.min(...Object.values(COMM.tiers || { x: { price: 175 } }).map((t) => t.price));
  const statusLine = (s) => forSale(s) ? `for sale, $${Number(s.price).toLocaleString('en-US')}` : s.kind === 'commission' ? 'private commission' : (s.statusLabel || 'lab specimen').toLowerCase();
  write('llms.txt', `# Techsidermy Lab

> Techsidermy Lab (techsidermy.store) is an independent, single-maker studio in Arizona that sells framed teardown art; every piece is made and shipped by hand from the studio, with no outsourcing or warehouse fulfillment. Obsolete devices such as phones, Game Boys, iPods and cameras are dissected by hand, their components mounted at true 1:1 scale on clear standoffs above a printed plate, framed in a white wood shadowbox and numbered. Clients can also submit their own device to be framed, or commission a piece built from a device the lab finds. Ships across the United States.

## Shop
- [Shop the Archive](${BASE}/archive): one-of-one framed specimens; pieces marked for sale can be bought on their page
- [Submit your own device](${BASE}/submit): send in your phone, Game Boy, iPod or camera; from $${low} plus flat-rate insured return shipping, paid at submission
- [Commission a specimen](${BASE}/commission): name any device you don't have; the lab finds one, dissects and frames it. Each commission is quoted individually (one all-in price plus shipping); free to ask, nothing charged until the client approves

## Specimens
${specimens.filter((s) => !s.benchOnly).map((s) => `- [Nº ${s.num} · ${s.name}](${BASE}/specimen-${s.num}): ${s.device}${s.issued ? ', ' + s.issued : ''}; ${statusLine(s)}`).join('\n')}

## Policies
- Shop pieces can be returned within ${RET.shopDays} days of delivery, buyer pays return shipping ([details](${BASE}/archive#returns)). Submissions (the client's own device) and commissions are custom-made and are final ([details](${BASE}/submit#returns)).

## About
- [About Techsidermy](${BASE}/practice): natural history for machines; the studio, the process and the exhibition
- [Last Seen](${BASE}/last-seen): weekly file on rare and forgotten technology
- [Nokia N-Gage: why it was called the taco phone](${BASE}/last-seen-nokia-n-gage): Last Seen File 03
- [Sony Mavica: the camera that saved photos to floppy disks](${BASE}/last-seen-sony-mavica): Last Seen File 02
- [How the Virtual Boy worked](${BASE}/last-seen-virtual-boy): Last Seen File 01

## Contact
- Email: techsidermy@gmail.com
- Instagram: https://instagram.com/techsidermy.lab
`);
}

/* ---------- sitemap ---------- */
/* ---------- cross-linking: Related blocks on Files, Files on specimen pages, topic hub pages ----------
   POSTS and SPECIMENS join topics (window.TOPICS) through their `topics` list. Files get a Related block between
   <!-- related:start/end -->, specimen pages get "From the Last Seen files", and each topic gets its own hub page. */
const TOPICS = ctx.window.TOPICS || {};
const POSTS = (ctx.window.POSTS || []).filter((p) => p.date && p.date <= today);
const UPCOMING = ctx.window.UPCOMING || [];
const slugOf = (p) => String(p.url).replace(/\.html$/, '');
const share = (a, b) => (a.topics || []).some((t) => (b.topics || []).includes(t));
const pubSpecs = specimens.filter((s) => !s.benchOnly);
const topicLinks = (ts) => (ts || []).filter((t) => TOPICS[t]).map((t) => `<a href="${t}.html">${esc(TOPICS[t].name)}</a>`).join('<span aria-hidden="true"> · </span>');
const fileCard = (p) => `<a class="rel-card" href="${esc(p.url)}"><span class="rel-img"><img src="${esc(p.image)}" alt="" loading="lazy" width="640" height="400"></span><span class="label label--accent">Last Seen · File ${String(p.file).padStart(2, '0')}</span><span class="rel-t">${esc(p.title)}</span><span class="mono-sm">${esc(p.dek || '')}</span></a>`;
const specCard = (s) => { const im = s.images && s.images[0]; return `<a class="rel-card rel-card--spec" href="specimen-${s.num}.html"><span class="rel-img">${im ? `<img src="${esc(im.src)}" alt="" loading="lazy">` : ''}</span><span class="label label--accent">Specimen Nº ${s.num}${forSale(s) ? ' · For sale' : ''}</span><span class="rel-t">${esc(s.name)}</span><span class="mono-sm">${esc(s.device || '')}</span></a>`; };

// 1 · Related on each File page (+ BreadcrumbList and robots meta, idempotent)
for (const p of ctx.window.POSTS || []) {
  const file = String(p.url);
  if (!fs.existsSync(path.join(root, file))) continue;
  let html = fs.readFileSync(path.join(root, file), 'utf8');
  const others = POSTS.filter((q) => q.file !== p.file);
  const files = [...others.filter((q) => share(p, q)), ...others.filter((q) => !share(p, q))].slice(0, 3);
  const specs = pubSpecs.filter((s) => share(p, s)).slice(0, 2);
  const rel = `  <!-- related:start -->
  <section class="section rel" aria-labelledby="rel-h">
    <div class="wrap">
      <div class="sec-head"><span class="sec-num">§ REL</span><div><span class="label">Keep reading</span><h2 class="h2 mt-1" id="rel-h">Related<span class="dot">.</span></h2></div></div>
      <div class="rel-grid">${[...files.map(fileCard), ...specs.map(specCard)].join('')}</div>
      ${(p.topics || []).length ? `<p class="rel-topics label">More in ${topicLinks(p.topics)} · <a href="last-seen.html">All Files</a></p>` : ''}
    </div>
  </section>
  <!-- related:end -->`;
  html = html.replace(/  <!-- related:start -->[\s\S]*?<!-- related:end -->/, rel);
  html = html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/, (m, j) => {
    let d; try { d = JSON.parse(j); } catch (e) { return m; }
    const g = d['@graph'] || (d['@graph'] = []);
    const bc = { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: BASE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Last Seen', item: BASE + '/last-seen' },
      { '@type': 'ListItem', position: 3, name: `File ${String(p.file).padStart(2, '0')}: ${p.device.split(' · ')[0]}`, item: `${BASE}/${slugOf(p)}` }] };
    const i = g.findIndex((n) => n['@type'] === 'BreadcrumbList'); if (i >= 0) g[i] = bc; else g.push(bc);
    return `<script type="application/ld+json">${JSON.stringify(d, null, 0)}</script>`;
  });
  if (!/max-image-preview/.test(html)) html = html.replace(/(<link rel="canonical"[^>]*>)/, '$1\n<meta name="robots" content="max-image-preview:large">');
  write(file, html);
}

// 2 · topic hub pages
const topicUrls = [];
for (const [key, t] of Object.entries(TOPICS)) {
  const files = POSTS.filter((p) => (p.topics || []).includes(key));
  const specs = pubSpecs.filter((s) => (s.topics || []).includes(key));
  const next = UPCOMING.filter((u) => (u.topics || []).includes(key));
  const url = `${BASE}/${key}`;
  const graph = [
    { '@type': 'CollectionPage', '@id': url + '#page', name: t.title, url, description: t.desc, isPartOf: { '@id': BASE + '/#site' }, publisher: { '@id': BASE + '/#org' },
      mainEntity: { '@type': 'ItemList', itemListElement: [...files.map((p) => `${BASE}/${slugOf(p)}`), ...specs.map((s) => `${BASE}/specimen-${s.num}`)].map((u, i) => ({ '@type': 'ListItem', position: i + 1, url: u })) } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: BASE + '/' }, { '@type': 'ListItem', position: 2, name: t.name, item: url }] }];
  const others = Object.entries(TOPICS).filter(([k]) => k !== key).map(([k, o]) => `<a href="${k}.html">${esc(o.name)}</a>`).join('<span aria-hidden="true"> · </span>');
  write(`${key}.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>${esc(t.title)} | Techsidermy</title>
<meta name="description" content="${esc(t.desc)}">
<!-- seo -->
<link rel="canonical" href="${url}">
<meta name="robots" content="max-image-preview:large">
<meta name="theme-color" content="#F7F7F5">
<meta property="og:site_name" content="Techsidermy Lab">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(t.title)} · Techsidermy Lab">
<meta property="og:description" content="${esc(t.desc)}">
<meta property="og:image" content="${files[0] ? BASE + '/' + String(files[0].image).replace('cover.jpg', 'cover-og.jpg') : BASE + '/assets/img/social-card.jpg'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
<!-- /seo -->
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital@0;1&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Sans+Condensed:wght@500;600&display=swap">
<link rel="stylesheet" href="css/site.css?v=71">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/favicon-192.png" type="image/png" sizes="192x192">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<script src="js/steady.js?v=1" defer></script>
</head>
<body data-page="topic">
<header data-site-head></header>
<main>
  <section class="hero" style="padding-bottom:28px">
    <div class="wrap">
      <nav class="mono-sm crumbs" aria-label="Breadcrumb"><a href="index.html"><u>Home</u></a> · Topic</nav>
      <span class="label label--accent mt-2">Topic</span>
      <h1 class="display">${esc(t.name)}<span class="dot">.</span></h1>
      <p class="lede mt-2" style="max-width:60ch">${esc(t.intro)}</p>
    </div>
  </section>
  ${files.length ? `<section class="section" style="border-top:0;padding-top:12px"><div class="wrap">
    <div class="sec-head"><span class="sec-num">§ 01</span><div><span class="label">Last Seen</span><h2 class="h2 mt-1">The Files<span class="dot">.</span></h2></div></div>
    <div class="rel-grid">${files.map(fileCard).join('')}</div></div></section>` : ''}
  ${specs.length ? `<section class="section"><div class="wrap">
    <div class="sec-head"><span class="sec-num">§ 0${files.length ? 2 : 1}</span><div><span class="label">The Archive</span><h2 class="h2 mt-1">Specimens<span class="dot">.</span></h2></div></div>
    <div class="rel-grid">${specs.map(specCard).join('')}</div></div></section>` : ''}
  <section class="section"><div class="wrap">
    <div class="sec-head"><span class="sec-num">§ END</span><div><span class="label">Continue</span><h2 class="h2 mt-1">On the bench<span class="dot">.</span></h2></div></div>
    ${next.length ? `<ul class="topic-next">${next.map((u) => `<li><span class="label">Coming ${esc(u.date.slice(5).replace('-', '.'))}</span>${esc(u.device)}</li>`).join('')}</ul>` : ''}
    <p class="rel-topics label">Other topics: ${others} · <a href="last-seen.html">All Files</a> · <a href="archive.html">Shop</a></p>
  </div></section>
</main>
<footer data-site-foot></footer>
<script src="js/data.js?v=48"></script>
<script src="js/site.js?v=55"></script>
</body>
</html>
`);
  topicUrls.push([`/${key}`, '0.6', lastmod('js/data.js'), []]);
}

const urls = [
  ['/', '1.0', lastmod('index.html'), ['assets/img/social-card.jpg']],
  ['/archive', '0.9', lastmod('archive.html', 'js/data.js'), []],
  ['/submit', '0.9', lastmod('submit.html'), ['assets/img/0001-wall.jpg']],
  ['/commission', '0.8', lastmod('commission.html'), []],
  ['/practice', '0.6', lastmod('practice.html'), []],
  ['/bench-access', '0.6', lastmod('bench-access.html'), []],
  ['/terms', '0.3', lastmod('terms.html'), []],
  ['/privacy', '0.3', lastmod('privacy.html'), []],
  ['/last-seen', '0.8', lastmod('last-seen.html'), []],
  ...topicUrls,
  ['/last-seen-virtual-boy', '0.7', lastmod('last-seen-virtual-boy.html'), ['assets/last-seen/01/cover-og.jpg']],
  ['/last-seen-nokia-n-gage', '0.7', lastmod('last-seen-nokia-n-gage.html'), ['assets/last-seen/03/cover-og.jpg']],
  ['/last-seen-sony-mavica', '0.7', lastmod('last-seen-sony-mavica.html'), ['assets/last-seen/02/cover-og.jpg', 'assets/last-seen/02/mavica-fd5.jpg']],
  ...specimens.filter((s) => !s.benchOnly).map((s) => [`/specimen-${s.num}`, forSale(s) ? '0.8' : '0.6', lastmod('js/data.js', ...s.images.map((im) => im.src)), s.images.map((im) => im.src)])];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(([u, p, d, imgs]) => `  <url><loc>${BASE}${u}</loc><lastmod>${d}</lastmod><priority>${p}</priority>${imgs.filter((im) => fs.existsSync(path.join(root, im))).map((im) => `<image:image><image:loc>${BASE}/${im}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`);
console.log(`search build: ${specimens.length} specimen page(s), sitemap with ${urls.length} URLs`);
