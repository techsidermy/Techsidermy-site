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
   BENCH ACCESS (optional, for a new piece):
   release:  '2027-01-20 09:00' (Arizona time) = when it opens to everyone. Bench
             Access members get it 48 hours earlier, at the member price, and
             get an email with their own link when that window opens; the
             release list gets the drop email at release. Deploy any time before.
   early:    override the members' start, same format (default release − 48 h).
   benchPrice: member price (default: the pre-order price for the frame size).
   benchOnly: true = Salvage Yard: members only, never listed publicly or in search.
   donor:    name of the person who donated the device (optional). Their quote goes
             in `note`; the page credits them as donor in the record and under the quote.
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
    status: 'available',
    statusLabel: 'Pre-order',
    preorder: true,         // still on the bench: sells now, ships when finished. Remove this line (and set statusLabel 'For sale') once it's done
    kind: 'edition',
    topics: ['cameras'],
    price: 249,             // pre-order price; shipping $25 from the frame size (16 × 20 in)
    priceAfter: 299,        // retail once finished: when it's done set price: 299 and remove preorder + priceAfter
    size: '16 × 20 in · white wood',
    edition: '1 of 1',
    checkout: '',
    note: 'When you’re rich you don’t take photos, you just see it again.',
    summary: 'Acquired in Arizona. A mirrorless camera and its kit zoom, twenty-six components, mounted at 1:1.',
    parts: ['Rear cover', 'Front body', 'Chassis', 'Faceplate', 'Flash capacitors', 'LCD', 'Sensor · IS', 'Top deck', 'Shutter · REC buttons', 'Port door', 'Outer barrel', 'Optics core', 'Lens cap',
      'Shutter unit', 'Main board', 'Sub board', 'Battery', 'Controls', 'Mode dial', 'Battery door', 'Port board', 'Zoom ring', 'Lens mount', 'Mount plate', 'Rear group', 'Lens board'],
    // one line of technical intel per part, same order as parts and as the numbers on the blueprint
    partNotes: ['Back shell with the 2.7-inch screen window and a cutout for every button.', 'Front shell with the grip and the opening for the lens mount.',
      'Inner metal frame that the boards, shutter and shells all bolt to.', 'Brushed-metal front skin; its round cutout frames the lens mount.',
      'They store a charge and dump it into the flash tube in a split second.', '2.7-inch fixed screen, 230,000 dots.',
      '12.3-megapixel Live MOS sensor on a sensor-shift stage that moves to cancel hand shake.', 'Top plate with the hot shoe, the power switch and the seat for the mode dial.',
      'The shutter release and the red movie-record button.', 'Cover for the USB/AV and HDMI ports.',
      'Slides out when the lens is unlocked for shooting.', 'The glass: the 14–42’s lens groups, aperture and focus motor.',
      'Front cap for the 14–42.', 'Focal-plane shutter, top speed 1/2000 s.',
      'Carries the TruePic V processor that turns sensor data into JPEG and RAW files, plus the SD slot.', 'Secondary board carrying the small backup cell that keeps the date and time.',
      '7.4 V, 1,800 mAh lithium-ion pack (BLS-1 type).', 'Rear buttons and the four-way pad: Menu, Info, Fn and playback.',
      'iAuto, P, A, S, M, Art filters, Scene and movie.', 'Battery and SD card door.',
      'Small daughterboard on its own flex cable, wired to the main board.', 'A twist unlocks the collapsible lens and sets 14–42mm.',
      'The lens’s chrome bayonet; the red dot lines it up with the body.', 'Spring plate behind the bayonet that keeps the lens snug on the body.',
      'Rear lens group and the 11 gold contacts that talk to the body.', 'Circuit board inside the lens that runs focus and aperture.'],
    images: [
      { src: 'assets/img/0002-blueprint.webp?v=5', alt: 'Specimen 0002 blueprint: every component outlined at 1:1' },
      { src: 'assets/img/0002-plate.webp?v=7', alt: 'Specimen 0002 plate with all twenty-six PEN E-PL1 components mounted at 1:1' },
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
    topics: ['gaming'],
    price: 850,
    size: '24 × 36 in · white wood · 3 in deep',
    edition: '1 of 1',
    checkout: '',            // ← Stripe Payment Link for the reservation deposit
    note: 'Blow on it. Try again.',
    summary: 'A complete home console system (deck, controller and game) dissected to the last screw and preserved at 1:1 on a single plate. The first specimen in Series 01.',
    parts: ['Top shell', 'Base shell', 'Main board · RP2A03 / RP2C02', '72-pin tray', 'Power · RF', 'Cartridge door', 'Controller ports', 'Cartridge shell', 'Game board · PRG / CHR', 'Controller', 'Controller board · 4021', 'Screws · 24'],
    partNotes: ['Upper half of the gray case, with the ridged vents.', 'Lower half of the case: the floor everything is screwed to.',
      'RP2A03 CPU (a 6502 core with built-in sound) and RP2C02 picture processor.', 'The front-loading cartridge connector. Worn pins are why everyone blew on the games.',
      'Power regulator and RF modulator that put the picture on channel 3 or 4.', 'Spring-loaded flap over the cartridge slot.', 'Two 7-pin ports for the controllers.',
      'The game cartridge’s plastic shell.', 'Program ROM (the game code) and character ROM (the graphics).', 'NES-004 pad: D-pad, A, B, Select and Start.',
      'A 4021 shift register reads all eight buttons and sends them down one wire.', 'All 24 screws from the teardown.'],
    images: [
      { src: 'assets/img/0004-wall.jpg', alt: 'Series 01 Home Console specimen hanging above a sofa', full: true },
      { src: 'assets/img/0004-plate.webp', alt: 'Series 01 plate layout with all console parts', full: true }
    ]
  },
  {
    num: '0001',
    name: 'iPhone SE',
    series: 'Archive',
    device: 'iPhone SE · 2nd generation',
    issued: '2020',
    origin: 'Kansas, USA',
    received: '10.15.2026',
    status: 'available',
    statusLabel: 'Pre-order',
    preorder: true,         // still on the bench: sells now, ships when finished
    kind: 'edition',
    topics: ['phones'],
    price: 179,             // pre-order price; shipping $16 from the frame size (11 × 14 in)
    priceAfter: 199,        // retail once finished: set price: 199 and remove preorder + priceAfter
    size: '11 × 14 in · white wood',
    edition: '1 of 1',
    checkout: '',
    note: 'Some things are better off left behind.',
    summary: 'A second-generation iPhone SE, dissected into twelve components and mounted at 1:1.',
    parts: ['Display', 'Housing', 'Logic board', 'Battery', 'Taptic engine', 'Loudspeaker', 'Rear camera', 'Front camera', 'Touch ID', 'Lightning flex', 'SIM tray', 'Screws'],
    partNotes: ['4.7-inch Retina HD LCD, 1334 × 750.', 'Glass back over an aluminum frame, rated IP67.', 'A13 Bionic chip, the same processor as the iPhone 11.',
      '1,821 mAh lithium-ion cell.', 'Linear vibration motor; it also makes the solid-state Home button feel like a click.', 'Bottom speaker; plays in stereo with the earpiece.',
      '12-megapixel wide camera, f/1.8, with optical image stabilization.', '7-megapixel FaceTime HD camera, f/2.2.', 'Fingerprint sensor under the sapphire-covered Home button.',
      'Lightning port and the bottom microphones on one flex cable.', 'Nano-SIM tray (the phone also supports eSIM).', 'Pentalobe screws at the base and the small internal screws.'],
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
    topics: ['gaming'],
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
  price: 199,             // "from" price shown in the strip (smallest commission)
  // Frame sizes. price = the commission price.
  // shop / pre = default price for a finished Archive piece of that size, and its pre-order price
  //   (reference levels for pricing shop pieces; a piece's own price in SPECIMENS is what's charged).
  // ship = insured return shipping, charged on top of price as its own line at checkout.
  // These numbers are also what Stripe charges: the build copies them to netlify/lib/pricing.json.
  tiers: {
    S:  { frame: '8 × 10 in',  price: 199, shop: 149, pre: 139, ship: 12 },
    M:  { frame: '11 × 14 in', price: 249, shop: 199, pre: 179, ship: 16 },
    L:  { frame: '16 × 20 in', price: 349, shop: 299, pre: 249, ship: 25 },
    XL: { frame: '22 × 28 in', price: 549, shop: 459, pre: 429, ship: 39 }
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
/* TOPICS: hub pages (gaming.html, phones.html, cameras.html) written by tools/build.mjs. Files (POSTS) and
   specimens join a topic through their `topics` list; pages cross-link through them. */
window.TOPICS = {
  gaming: { name: 'Gaming', title: 'Retro Game Consoles and Handhelds, Dissected',
    desc: 'Histories of failed and forgotten game hardware, from the Virtual Boy to the N-Gage, plus retro consoles framed as 1:1 specimens.',
    intro: 'Game hardware ages faster than the games. Consoles and handhelds that once cost a week’s pay end up in drawers, and some of the most interesting ones barely sold at all. These are the Files we’ve written on gaming hardware, and the pieces we’ve taken apart and framed.' },
  phones: { name: 'Phones', title: 'Old Cell Phones: History and Framed Teardowns',
    desc: 'The stories behind strange and forgotten phones like the Nokia N-Gage, plus phones dissected and framed as 1:1 specimens of obsolete technology.',
    intro: 'Phones are the devices people keep longest after they stop using them. These are the Files on the odd and forgotten ones, and the phones we’ve dissected and framed.' },
  cameras: { name: 'Cameras', title: 'Vintage Digital Cameras: History and Framed Teardowns',
    desc: 'How early digital cameras like the Sony Mavica worked and why they disappeared, plus cameras dissected and framed as 1:1 specimens.',
    intro: 'Digital cameras went from floppy disks to the back of a drawer in about fifteen years, replaced by the phone in every pocket. These Files cover how the early ones worked, alongside the cameras we’ve taken apart and framed.' }
};

window.POSTS = [
  {
    file: 3,
    category: 'Phones',
    topics: ['phones', 'gaming'],   // topic pages (window.TOPICS) and Related links
    featured: true,          // the File shown large at the top of the Last Seen page
    title: 'Nokia N-Gage: the taco phone',
    device: 'Nokia N-Gage · 2003',
    dek: 'A phone that wanted to be a Game Boy: $299, games swapped behind the battery, and calls you made holding it sideways to your head.',
    url: 'last-seen-nokia-n-gage.html',
    date: '2026-12-20',
    read: '7 min',
    image: 'assets/last-seen/03/cover.jpg'
  },
  {
    file: 2,
    category: 'Cameras',
    topics: ['cameras'],
    title: 'Sony Mavica: the camera that saved photos to floppy disks',
    device: 'Sony Mavica · 1997',
    dek: 'A 0.3-megapixel brick that wrote every photo to a 3.5-inch floppy, and for a few years outsold every other digital camera in America.',
    url: 'last-seen-sony-mavica.html',
    date: '2026-12-13',
    read: '7 min',
    image: 'assets/last-seen/02/cover.jpg'
  },
  {
    file: 1,
    category: 'Gaming',
    topics: ['gaming'],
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
  { device: 'Nintendo 64DD', date: '2026-12-27', topics: ['gaming'] },
  { device: 'Apple Newton', date: '2027-01-03' },
  { device: 'HP TouchPad', date: '2027-01-10' }
];
