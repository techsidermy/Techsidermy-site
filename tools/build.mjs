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
  write('netlify/lib/pricing.json', JSON.stringify({ tiers, deviceGraceDays: C.deviceGraceDays || 14 }, null, 2) + '\n');
}
// Shop Payment Links → specimen, so the Stripe webhook can record a shop sale (netlify/functions/stripe-webhook.js)
write('netlify/lib/shop.json', JSON.stringify(all.filter((s) => s.checkout && s.num).map((s) => ({ num: s.num, name: s.name, price: s.price || null, ship: s.ship ?? null, checkout: s.checkout })), null, 2) + '\n');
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
  const record = [['Device', s.device], ['Issued', s.issued], ['Origin', s.origin], ['Received', s.received], ['Format', s.size], ['Edition', s.edition], ['Series', s.series]]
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
        availability: s.status === 'available' ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
        itemCondition: 'https://schema.org/NewCondition',
        ...(s.ship != null ? { shippingDetails: shipping(s.ship) } : {}),
        hasMerchantReturnPolicy: s.kind === 'commission' ? commissionReturns : shopReturns }
    });
  }

  const buy = forSale(s)
    ? `<div class="buy"><span class="label">${s.status === 'reserve' ? 'Reserve this specimen' : 'For sale · ships framed'}</span>
        <span class="price-lg">$${Number(s.price).toLocaleString('en-US')}</span>
        <a class="btn" href="${esc(s.checkout || 'mailto:techsidermy@gmail.com?subject=' + encodeURIComponent('Specimen Nº ' + s.num))}"${s.checkout ? ' target="_blank" rel="noopener"' : ''}>${s.status === 'reserve' ? 'Reserve' : 'Buy'} Nº ${s.num}</a>
        <span class="mono-sm">Ships framed and ready to hang. Insured, signature required.</span></div>`
    : `<div class="buy"><span class="label">${s.kind === 'commission' ? 'Private commission · not for sale' : 'Not currently available'}</span>
        <a class="btn btn--ghost" href="submit.html">Commission your own specimen</a></div>`;

  const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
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
<link rel="stylesheet" href="css/site.css?v=39">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/favicon-192.png" type="image/png" sizes="192x192">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
</head>
<body data-page="archive">
<header data-site-head></header>
<main>
  <section class="hero" style="padding-bottom:32px">
    <div class="wrap">
      <nav class="mono-sm crumbs" aria-label="Breadcrumb"><a href="archive.html"><u>Shop</u></a> · Nº ${s.num}</nav>
      <span class="label label--accent mt-2">Specimen Nº ${s.num} · ${esc(s.series)}</span>
      <div class="row-between">
        <h1 class="display">${esc(s.name)}<span class="dot">.</span></h1>
        <p class="lede" style="max-width:44ch">${esc(s.summary)}</p>
      </div>
    </div>
  </section>
  <section style="padding-bottom:120px">
    <div class="wrap spec-page">
      <div class="spec-figs">
        ${s.images.map((im, k) => `<figure><img src="${esc(im.src)}" alt="${esc(im.alt)}"${dims(im.src)}${k ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'} class="${im.full ? 'full' : ''}"><figcaption class="mono-sm">${esc(im.alt)}</figcaption></figure>`).join('\n        ')}
      </div>
      <div class="spec-info">
        <div><span class="status" data-s="${esc(s.status)}">${esc(s.statusLabel)}</span></div>
        <div class="record"><header><span class="label">Specimen record</span><span class="label label--accent">Nº ${s.num}</span></header>
          <dl>${record.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
        ${s.note ? `<div><span class="label">${s.kind === 'commission' ? 'Client note' : 'Lab note'}</span><p class="note mt-1">“${esc(s.note)}”</p></div>` : ''}
        ${s.parts.length ? `<div><span class="label">Components · ${s.parts.length}</span>
          <ul class="parts mt-1">${s.parts.map((p, k) => `<li><b>${String(k + 1).padStart(2, '0')}</b>${esc(p)}</li>`).join('')}</ul></div>` : ''}
        ${buy}
      </div>
    </div>
  </section>
</main>
<footer data-site-foot></footer>
<script src="js/data.js?v=25"></script>
<script src="js/site.js?v=25"></script>
</body>
</html>
`;
  write(`specimen-${s.num}.html`, page);
}

/* ---------- catalogue index on the Archive (plain links crawlers can follow) ---------- */
const archive = read('archive.html');
const START = '<!-- catalogue:start -->', END = '<!-- catalogue:end -->';
if (archive.includes(START) && archive.includes(END)) {
  const list = specimens.length ? `
      <section class="catalogue mt-4" aria-labelledby="cat-h">
        <h2 class="label" id="cat-h">Catalogue index</h2>
        <ol>${specimens.map((s) => `
          <li><a href="specimen-${s.num}.html"><span class="c-num">Nº ${s.num}</span><span class="c-name">${esc(s.name)}</span><span class="c-meta">${esc([s.device, s.issued].filter(Boolean).join(' · '))}</span><span class="c-stat">${esc(s.statusLabel)}</span></a></li>`).join('')}
        </ol>
      </section>
      ` : '';
  write('archive.html', archive.slice(0, archive.indexOf(START) + START.length) + list + archive.slice(archive.indexOf(END)));
}

/* ---------- Archive: CollectionPage lists every specimen ---------- */
updateLd('archive.html', (g) => {
  const page = g.find((n) => n['@type'] === 'CollectionPage');
  if (!page) return;
  page.description = 'Shop one-of-one framed teardown art: obsolete devices dissected by hand, mounted at 1:1 in white shadowboxes and numbered.';
  page.mainEntity = { '@type': 'ItemList', numberOfItems: specimens.length, itemListElement: specimens.map((s, i) => ({
    '@type': 'ListItem', position: i + 1, url: `${BASE}/specimen-${s.num}`, name: `${s.name} · Specimen Nº ${s.num}` })) };
});

/* ---------- Home: the store's return policies ---------- */
updateLd('index.html', (g) => {
  const org = g.find((n) => n['@id'] === BASE + '/#org');
  if (org) org.hasMerchantReturnPolicy = [shopReturns, { ...commissionReturns, name: 'Custom commissions' }];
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
    name: 'Custom Framed Teardown of Your Device (Commission)',
    description: 'Send in your old phone, Game Boy, iPod or camera. It is dissected by hand, every component mounted at true 1:1 scale above a custom printed plate, framed in a white wood shadowbox and numbered, with your note on the plate.',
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

> Techsidermy Lab (techsidermy.store) is an online store and studio in Arizona that sells framed teardown art. Obsolete devices such as phones, Game Boys, iPods and cameras are dissected by hand, every component mounted at true 1:1 scale on clear standoffs above a printed plate, framed in a white wood shadowbox and numbered. Clients can also commission a framed specimen of their own device. Ships across the United States.

## Shop
- [Shop the Archive](${BASE}/archive): one-of-one framed specimens; pieces marked for sale can be bought on their page
- [Commission your own device](${BASE}/submit): send in your phone, Game Boy, iPod or camera; from $${low} plus flat-rate insured return shipping, paid at submission

## Specimens
${specimens.map((s) => `- [Nº ${s.num} · ${s.name}](${BASE}/specimen-${s.num}): ${s.device}${s.issued ? ', ' + s.issued : ''}; ${statusLine(s)}`).join('\n')}

## Policies
- Shop pieces can be returned within ${RET.shopDays} days of delivery, buyer pays return shipping ([details](${BASE}/archive#returns)). Commissions are custom-made from the client's own device and are final ([details](${BASE}/submit#returns)).

## About
- [About Techsidermy](${BASE}/practice): natural history for machines; the studio, the process and the exhibition
- [Last Seen](${BASE}/last-seen): weekly file on rare and forgotten technology

## Contact
- Email: techsidermy@gmail.com
- Instagram: https://instagram.com/techsidermy.lab
`);
}

/* ---------- sitemap ---------- */
const urls = [
  ['/', '1.0', lastmod('index.html'), ['assets/img/social-card.jpg']],
  ['/archive', '0.9', lastmod('archive.html', 'js/data.js'), []],
  ['/submit', '0.9', lastmod('submit.html'), ['assets/img/0001-wall.jpg']],
  ['/practice', '0.6', lastmod('practice.html'), []],
  ['/last-seen', '0.8', lastmod('last-seen.html'), []],
  ['/last-seen-virtual-boy', '0.7', lastmod('last-seen-virtual-boy.html'), ['assets/last-seen/01/cover-og.jpg']],
  ...specimens.map((s) => [`/specimen-${s.num}`, forSale(s) ? '0.8' : '0.6', lastmod('js/data.js', ...s.images.map((im) => im.src)), s.images.map((im) => im.src)])];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(([u, p, d, imgs]) => `  <url><loc>${BASE}${u}</loc><lastmod>${d}</lastmod><priority>${p}</priority>${imgs.filter((im) => fs.existsSync(path.join(root, im))).map((im) => `<image:image><image:loc>${BASE}/${im}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`);
console.log(`search build: ${specimens.length} specimen page(s), sitemap with ${urls.length} URLs`);
