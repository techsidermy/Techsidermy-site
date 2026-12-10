/* ==========================================================================
   THE ARCHIVE: every specimen lives here.
   To add a specimen, copy one block and edit it. The Archive page builds
   itself from this list.

   status:   available | reserve | dissection | transit | private | forthcoming
   TO SELL A PIECE: set status 'available' and a price. That's it: the Shop lists it
             first and its page gets a Buy button with the built-in checkout.
   ship:     insured shipping for a shop piece (optional; blank = the commission
             rate for the same frame size, e.g. 11 × 14 in → $28).
   checkout: only for 'reserve' pieces: a Stripe Payment Link for the deposit.
             Leave '' otherwise.
   images:   first image is the card cover. Add `full: true` for photos that
             should fill the frame (wall shots, plates) instead of cut-outs.
   ========================================================================== */

window.SPECIMENS = [
  {
    num: '0002',
    name: 'PEN E-PL1',
    series: 'Lab specimen',
    device: 'Olympus PEN E-PL1 · M.Zuiko 14–42mm',
    issued: '2010',
    origin: 'Arizona, USA',
    received: '10.15.2026',
    status: 'dissection',
    statusLabel: 'In dissection',
    kind: 'edition',
    price: null,            // ← set a price + status 'available' + checkout link when it's finished
    size: '11 × 14 in · white wood',
    edition: '1 of 1',
    checkout: '',
    note: 'When you’re rich you don’t take photos, you just see it again.',
    summary: 'Acquired in Arizona. A mirrorless camera and its kit zoom, fourteen components, mounted at 1:1.',
    parts: ['Front cover', 'Rear cover', 'Main board', 'LCD', 'Sensor · IS', 'M.Zuiko 14–42', 'Lens mount', 'Body mount', 'Lens cap', 'Top deck', 'Shutter unit', 'Battery', 'Flash', 'Screws'],
    images: [
      { src: 'assets/img/0002-blueprint.webp', alt: 'Specimen 0002 blueprint: every component outlined at 1:1' },
      { src: 'assets/img/0002-device.webp', alt: 'The PEN E-PL1 body as received' },
      { src: 'assets/img/0002-lens.webp', alt: 'The M.Zuiko 14–42mm lens as received' }
    ]
  },
  {
    num: '0004',
    hidden: true,            // ← set to false to show in the Archive
    name: 'Home Console',
    series: 'Series 01',
    device: 'Control Deck NES-001 · Controller NES-004 · Cartridge',
    issued: '1985',
    origin: 'Arizona, USA',
    status: 'reserve',
    statusLabel: 'Reservations open',
    kind: 'edition',
    price: 850,
    size: '24 × 36 in · white wood · 3 in deep',
    edition: '1 of 1',
    checkout: '',            // ← Stripe Payment Link for the reservation deposit
    note: 'Blow on it. Try again.',
    summary: 'A complete home console system (deck, controller and game) dissected to the last screw and preserved at 1:1 on a single plate. The first specimen in Series 01.',
    parts: ['Top shell', 'Base shell', 'Main board · RP2A03 / RP2C02', '72-pin tray', 'Power · RF', 'Cartridge door', 'Controller ports', 'Cartridge shell', 'Game board · PRG / CHR', 'Controller', 'Controller board · 4021', 'Screws · 24'],
    images: [
      { src: 'assets/img/0004-wall.jpg', alt: 'Series 01 Home Console specimen hanging above a sofa', full: true },
      { src: 'assets/img/0004-plate.webp', alt: 'Series 01 plate layout with all console parts', full: true }
    ]
  },
  {
    num: '0001',
    name: 'iPhone SE',
    series: 'Commission',
    device: 'iPhone SE · 2nd generation',
    issued: '2020',
    origin: 'Kansas, USA',
    received: '10.15.2026',
    status: 'dissection',
    statusLabel: 'In dissection',
    kind: 'commission',
    price: null,
    size: '11 × 14 in · white wood',
    edition: 'Private client',
    checkout: '',
    note: 'Some things are better off left behind.',
    summary: 'Received from a private client in Kansas. Twelve components, mounted at 1:1.',
    parts: ['Display', 'Housing', 'Logic board', 'Battery', 'Taptic engine', 'Loudspeaker', 'Rear camera', 'Front camera', 'Touch ID', 'Lightning flex', 'SIM tray', 'Screws'],
    images: [
      { src: 'assets/img/0001-blueprint.webp', alt: 'Specimen 0001 blueprint: every component outlined at 1:1' },
      { src: 'assets/img/0001-plate.webp', alt: 'Specimen 0001 plate with mounted iPhone components' },
      { src: 'assets/img/0001-device.webp', alt: 'The iPhone SE as received' }
    ]
  },
  {
    num: '0003',
    hidden: true,            // ← set to false to show in the Archive
    name: 'Game Boy',
    series: 'Commission',
    device: 'Game Boy DMG-01',
    issued: '1989',
    origin: 'Michigan, USA',
    status: 'transit',
    statusLabel: 'Awaiting intake',
    kind: 'commission',
    price: null,
    size: '11 × 14 in · white wood',
    edition: 'Private client',
    checkout: '',
    note: '',
    summary: 'The original handheld. Awaiting arrival from Michigan.',
    parts: ['Power switch', 'Power LED', 'Dot matrix display', 'D-pad', 'A / B buttons', 'Select / Start', 'Speaker grille'],
    images: [ { src: 'assets/img/0003-device.webp', alt: 'Original Game Boy DMG-01' } ]
  },
  {
    num: '00XX',
    hidden: true,
    name: 'Handheld',
    series: 'Series 02',
    device: 'Forthcoming',
    issued: '',
    origin: '',
    status: 'forthcoming',
    statusLabel: 'Forthcoming',
    kind: 'edition',
    price: null,
    size: '11 × 14 in',
    edition: 'Small run',
    checkout: '',
    note: '',
    summary: 'A run of special-edition handhelds, catalogued as a set.',
    parts: [],
    images: []
  },
  {
    num: '00XX',
    hidden: true,
    name: 'Sport',
    series: 'Series 03',
    device: 'Forthcoming',
    issued: '',
    origin: '',
    status: 'forthcoming',
    statusLabel: 'Forthcoming',
    kind: 'edition',
    price: null,
    size: '11 × 14 in',
    edition: 'Small run',
    checkout: '',
    note: '',
    summary: 'Waterproof, shockproof, yellow. Portable audio built for the outdoors, preserved.',
    parts: [],
    images: []
  }
];

/* Empty, numbered drawers shown after the real specimens: the Archive's
   "still being filled" state. Lower this as real specimens are added. */
window.ARCHIVE_SLOTS = 4;

/* Commission pricing, shown on the Submit page */
// Returns. Shop (Archive) pieces: returnable within returnDays of delivery. Commissions: final.
// The build writes this into Google's return-policy data; keep the FAQ wording on archive.html / submit.html in step.
// Analytics: Umami Cloud (free, cookieless, no banner). Paste the Website ID from umami.is
// (Settings → Websites → your site). Empty = no tracking. Only counts on techsidermy.store.
window.ANALYTICS = { umami: '5acbda98-cd4c-4ffa-ae64-d62fcbb3cd37' };

window.RETURNS = { shopDays: 7, buyerPaysReturnShipping: true };

window.COMMISSION = {
  price: 175,             // "from" price shown in the strip (smallest founding rate)
  regular: 225,
  // Frame sizes. price = founding rate for the commission, regular = standard rate.
  // ship = insured return shipping, charged on top of price as its own line at checkout.
  // These numbers are also what Stripe charges: the build copies them to netlify/lib/pricing.json.
  tiers: {
    S:  { frame: '8 × 10 in',  price: 175, regular: 225, ship: 20 },
    M:  { frame: '11 × 14 in', price: 250, regular: 295, ship: 28 },
    L:  { frame: '16 × 20 in', price: 350, regular: 395, ship: 38 },
    XL: { frame: '22 × 28 in', price: 500, regular: 595, ship: 55 }
  },
  // Suggested size per device type (keys match the form's device_type values). null = sized at intake.
  types: {
    'Virtual pet or pager': { tier: 'S',  hint: 'Tamagotchis, pagers, key fobs, iPod nano and shuffle.' },
    'Phone':                { tier: 'M',  hint: 'Most phones, including flip phones.' },
    'Handheld console':     { tier: 'M',  hint: 'Game Boy, Game Gear, PSP. Bigger handhelds may move up to L.' },
    'Controller':           { tier: 'M',  hint: 'Most controllers fit an 11 × 14.' },
    'Portable audio':       { tier: 'M',  hint: 'Walkman and iPod classic. A nano fits S; a Discman needs L.' },
    'Compact camera':       { tier: 'M',  hint: 'Point-and-shoots and small mirrorless bodies.' },
    'Film or instant camera': { tier: 'L', hint: 'SLRs, Polaroids and anything with a big lens.' },
    'Keyboard':             { tier: 'XL', hint: 'Full keyboards need the room for both shells and every key.' },
    'Home console':         { tier: 'XL', hint: 'NES, SNES, N64 and their kin.' },
    'Other':                { tier: null, hint: 'Pick your best guess. We confirm the size at intake.' }
  },
  founding: 'Founding rates · first 10 specimens',
  returnShipping: 'Insured return shipping, flat rate by size, added at checkout',
  turnaround: '3–4 weeks from intake',
  queue: 'Intake open · pay at submission, ship when ready',
  deviceGraceDays: 14   // days after payment before the client gets an automatic "ship your device" reminder
};

/* ==========================================================================
   LAST SEEN: published Files, newest first. The home page shows the latest
   three (once the blog is live) and the Last Seen index lists them all.
   Add each new File to the top. Mark one featured: true to showcase it at the
   top of the Last Seen page (otherwise the newest is shown). category: Gaming · Audio · Cameras · Phones · Computing · Oddities
   ========================================================================== */
window.POSTS = [
  {
    file: 1,
    category: 'Gaming',
    featured: true,          // the File shown large at the top of the Last Seen page
    title: 'How the Virtual Boy worked (and why it failed)',
    device: 'Nintendo Virtual Boy · 1995',
    dek: 'A 3D console with no screen: one strip of red LEDs, a mirror swinging 50 times a second, and five months on sale in Japan.',
    url: 'last-seen-virtual-boy.html',
    date: '2026-11-29',
    read: '7 min',
    image: 'assets/last-seen/01/cover.jpg'
  }
];

/* ==========================================================================
   COMING UP: the next Files and their release dates. Shown as a short line on
   the home page and the Last Seen page (never as posts). Keep three here.
   ========================================================================== */
window.UPCOMING = [
  { device: 'Sony Mavica', date: '2026-12-13' },
  { device: 'Nokia N-Gage', date: '2026-12-20' },
  { device: 'Nintendo 64DD', date: '2026-12-27' }
];
