import html, json, re
SITE='https://techsidermy.store'
EFF='December 17, 2026'
ADDR='2400 N Izabel St, Flagstaff, AZ 86004'
MAIL='techsidermy@gmail.com'
M=f'<a href="mailto:{MAIL}">{MAIL}</a>'

def head(slug, title, desc, ogt, label):
    ld={"@context":"https://schema.org","@graph":[{"@type":"WebPage","name":ogt,"url":f"{SITE}/{slug}","description":desc,"isPartOf":{"@id":f"{SITE}/#site"},"publisher":{"@id":f"{SITE}/#org"},"dateModified":"2026-12-17"}]}
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>{title}</title>
<meta name="description" content="{desc}">
<!-- seo -->
<link rel="canonical" href="{SITE}/{slug}">
<meta name="theme-color" content="#F7F7F5">
<meta property="og:site_name" content="Techsidermy Lab">
<meta property="og:type" content="website">
<meta property="og:url" content="{SITE}/{slug}">
<meta property="og:title" content="{ogt} · Techsidermy Lab">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{SITE}/assets/img/social-card.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A framed Techsidermy specimen: a phone dissected and mounted at 1:1 in a white shadowbox">
<meta name="twitter:card" content="summary_large_image">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<script type="application/ld+json">{json.dumps(ld)}</script>
<!-- /seo -->
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Courier+Prime:ital@0;1&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Sans+Condensed:wght@500;600&display=swap">
<link rel="stylesheet" href="css/site.css?v=60">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/assets/favicon-192.png" type="image/png" sizes="192x192">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<script src="js/steady.js?v=1" defer></script>
</head>
<body data-page="legal">
<header data-site-head></header>
'''

def page(slug, title, desc, ogt, label, h1, lede, summary, secs, other):
    toc=''.join(f'<a href="#{i}"><span>{n:02d}</span>{html.escape(t)}</a>' for n,(i,t,_) in enumerate(secs,1))
    body=''.join(f'<section class="lg-sec" id="{i}"><h2 class="h3"><span class="lg-n">{n:02d}</span>{html.escape(t)}</h2>{c}</section>' for n,(i,t,c) in enumerate(secs,1))
    summ=''.join(f'<li>{s}</li>' for s in summary)
    return head(slug,title,desc,ogt,label)+f'''
<main>
  <section class="hero" style="padding-bottom:32px">
    <div class="wrap">
      <span class="label label--accent">{label}</span>
      <h1 class="display">{h1}<span class="dot">.</span></h1>
      <p class="lede mt-2" style="max-width:62ch">{lede}</p>
      <p class="label mt-2">Effective {EFF} · <a href="{other[0]}">{other[1]}</a></p>
    </div>
  </section>
  <section class="section" style="border-top:0; padding-top:8px">
    <div class="wrap lg-grid">
      <nav class="lg-toc" aria-label="Sections"><span class="label">Contents</span>{toc}</nav>
      <article class="lg-doc">
        <div class="lg-short"><span class="label">The short version</span><ul>{summ}</ul><p class="mono-sm">The full text below is what applies.</p></div>
        {body}
        <p class="lg-end mono-sm">Techsidermy Lab · {ADDR} · {M}</p>
      </article>
    </div>
  </section>
</main>

<footer data-site-foot></footer>
<script src="js/data.js?v=45"></script>
<script src="js/site.js?v=47"></script>
</body>
</html>
'''
P=lambda *x: ''.join(f'<p>{s}</p>' for s in x)
UL=lambda *x: '<ul>'+''.join(f'<li>{s}</li>' for s in x)+'</ul>'

terms=[
('who','Who we are and these terms', P(
 f'Techsidermy Lab (“Techsidermy”, “we”, “us”) dissects obsolete electronic devices and preserves them as framed specimens. We’re based in Flagstaff, Arizona. Our mailing address is {ADDR} and you can reach us at {M}.',
 'These terms apply when you use techsidermy.store, buy a piece from the Archive, commission a specimen from your own device, donate or sell a device to us, or join one of our email lists. By doing any of those things you agree to them. If you don’t agree, please don’t use the site or our services.',
 'You must be at least 18 years old to buy from us, commission a specimen or send us a device.')),
('shop','Buying from the Archive', P(
 'Every piece in the Archive is one of one. A piece is yours once your payment is confirmed; adding it to your cart doesn’t reserve it, and an open checkout holds it for 30 minutes.',
 'Prices are in US dollars. Insured shipping is added as its own line at checkout, before you pay. Sales tax is charged where the law requires it. If a price is clearly wrong because of an error, we may cancel the order and refund you in full.',
 '<b>Pre-orders.</b> A pre-order piece is paid for now and ships when it’s finished. Delivery dates are estimates. If we can’t finish it, you’re refunded in full.',
 '<b>Bench Access pricing.</b> During an early window, members may buy at a member price. Member links are personal; we may cancel orders placed through a shared or misused link and refund them.')),
('shipping','Shipping, delivery and damage', P(
 'Finished pieces ship from Arizona, double-boxed, corner-protected and insured, with tracking. We ship within the United States. Risk of loss passes to you when the carrier delivers the package to the address you gave us.',
 f'If a piece arrives damaged, email {M} within 48 hours of delivery with photos of the piece and the packaging, and keep everything until the claim is settled. We’ll repair, replace or refund it, depending on what’s possible for a one-of-one piece.',
 'If a package is returned to us as undeliverable, we’ll contact you to arrange reshipping at your cost. If we can’t reach you within 90 days, we may treat the piece as abandoned.')),
('returns','Returns and cancellations', P(
 f'<b>Shop pieces</b> can be returned within 7 days of delivery, in the condition they arrived. Email {M} with your specimen number to start a return. You pay return shipping, and the piece must be packed as it was shipped. We refund the purchase price once it arrives back undamaged; original shipping isn’t refunded.',
 '<b>Commissions are final.</b> Each one is built by hand from your own device, so it can’t be returned, exchanged or cancelled once dissection has started. Before your device arrives, you can cancel and we’ll refund what you paid, less any payment-processing fees we can’t recover.')),
('commissions','Commissions', P(
 'When you commission a specimen, you pay in full at submission and send us your device. We dissect it by hand, mount its components on a plate made for it and frame it in the size you chose.')+UL(
 '<b>Frame size is your choice.</b> If a device truly can’t fit the size you picked, we’ll ask you before changing anything, and you decide whether to move up or keep the smaller frame with a tighter layout.',
 '<b>Composition.</b> Not every part has to be mounted. We lay each specimen out for how it reads on the wall, and every part is catalogued either way. If you want to approve the layout, request a plate proof.',
 '<b>Unmounted parts</b> stay with us and become our property, unless you ticked the box at intake asking for them back. If you did, we pack them with your finished piece.',
 '<b>Timelines</b> are estimates. Work is scheduled in the order devices arrive. If you need it by a date, tell us at intake and we’ll tell you honestly whether we can make it.',
 '<b>Your note</b> is printed on the plate as you wrote it, up to 80 characters. We may decline a note that is unlawful, hateful or infringes someone else’s rights, and we’ll ask you for another.',
 '<b>We may decline</b> any device before work starts, for any reason, including safety, condition or doubts about ownership. If we do, you’re refunded in full and we return the device at our cost.')),
('ownership','Ownership of the device you send', P(
 'This section protects you, us and the device’s rightful owner. When you send us a device, for a commission, a donation or a sale, you confirm that:')+UL(
 'you own it outright, or you have the owner’s permission to have it dissected and you can show it;',
 'it isn’t lost, stolen or reported as either, and hasn’t been obtained by fraud;',
 'it isn’t subject to an unpaid carrier contract, financing agreement, lease, lien or insurance claim;',
 'it isn’t evidence in any investigation or legal matter, and isn’t subject to any legal hold; and',
 'you understand that dissection permanently destroys it as a working device. It can’t be restored or reassembled.')+P(
 '<b>Checks.</b> We may check a device’s serial number or IMEI against lost-and-stolen databases before work starts, and we may ask you for proof of ownership.',
 '<b>If a device is reported lost or stolen</b>, appears in a lost-and-stolen database, or someone with a better claim to it contacts us, we will stop work, keep the device secure, and may release it to law enforcement or its rightful owner. We cooperate with lawful requests from law enforcement and may share the information you gave us with them. In that case your commission is cancelled. Any refund is at our discretion and may be reduced by the costs we’ve incurred, or withheld where we reasonably believe the device was obtained unlawfully.',
 '<b>Responsibility.</b> If what you confirmed above turns out not to be true, you are responsible for any claim, loss or cost that follows, and you agree to cover them for us (see “Your responsibility to us”). Reporting a device stolen after asking us to dissect it doesn’t make us responsible for its loss.')),
('data','Your data on the device', P(
 'Before you ship, please back up anything you want to keep, sign out of every account, turn off Find My, activation and other locks, and factory-reset the device. Remove SIM and memory cards.',
 'We never power on, unlock, access, copy or recover data from submitted devices. Storage chips are mounted as components and are never read. Because the device is permanently dismantled, any data left on it can’t be returned to you, and we aren’t responsible for its loss. If a device arrives locked or with accounts still signed in, we may pause until you remove them remotely.')),
('safety','Batteries, hazards and breakage', P(
 'Every battery is fully discharged and its terminals sealed before mounting. Swollen, leaking or damaged batteries can’t be shipped or mounted; if one arrives, we recycle it responsibly and note it on the plate as removed for safety. Please don’t ship a device with a damaged battery; follow your carrier’s rules for shipping lithium batteries.',
 'Old plastic, glass and ribbon cables can be brittle. We work slowly and carefully, but parts can break during dissection. A broken part is preserved and mounted as-is, as part of the specimen’s record, and doesn’t entitle you to a refund.',
 'Specimens are framed art, not toys and not working electronics. They contain small parts and should be kept out of reach of young children and pets. Hang them securely on hardware rated for their weight, away from direct sun, heat and moisture.')),
('donations','Donating or selling a device to us', P(
 'If you donate a device, you give us full ownership of it. If it becomes a specimen and you’d like, we print your quote on its plate and credit you as its donor, by the name you give us, when it’s listed. We aren’t obliged to make every donated device into a specimen.',
 'If you’d like to sell us a device, we’ll make you an offer based on fair market value. You’re free to decline it; we’re free not to make one. Ownership passes to us when we pay you.',
 'Everything in “Ownership of the device you send” applies to donated and sold devices too.')),
('ip','Our work, your piece and other brands', P(
 'The site, our photographs, plate designs, blueprints, diagrams, writing and the Techsidermy name are ours. Please don’t copy or reuse them without permission.',
 'You own the physical piece you buy or commission. You’re welcome to photograph it and share it. Buying it doesn’t give you rights to reproduce our designs commercially.',
 'We may photograph commissioned pieces and share them in the Archive, on social media and in our emails, along with your note and first name. If you’d rather we didn’t, tell us at intake or by email and we’ll keep it private.',
 'Device names and brands, such as Nintendo, Apple, Sony and Olympus, belong to their owners. We use them only to say what a specimen is. Techsidermy isn’t affiliated with or endorsed by any manufacturer.')),
('lists','Email lists and Bench Access', P(
 'Joining a list or Bench Access is free and optional. You can leave any time with the link at the bottom of every email. Bench Access perks, including early windows, member prices, Salvage Yard pieces and votes, may change or end at any time.',
 'Votes and suggestions help us decide what to dissect next, but they aren’t binding. If you send us a suggestion, idea or feedback, we may use it freely, without owing you anything, and we may credit you by first name or member number.')),
('liability','Disclaimers and limits of liability', P(
 'Our pieces are handmade from used devices. Natural variation, wear from the device’s life and small imperfections are part of each specimen and aren’t defects. Photos and diagrams on the site are representative.',
 'Apart from what we promise in these terms, our site and services are provided “as is”. To the fullest extent the law allows, we disclaim all other warranties, including merchantability and fitness for a particular purpose.',
 'To the fullest extent the law allows, we aren’t liable for indirect, incidental, special or consequential losses, including loss of data, sentimental value or profits. Our total liability for any claim relating to a purchase, commission or device is limited to the amount you paid us for it. Nothing in these terms limits any liability that can’t be limited by law.')),
('indemnity','Your responsibility to us', P(
 'You agree to cover any claim, loss, damage or cost, including reasonable legal fees, that we face because you broke these terms, because something you confirmed about a device you sent us wasn’t true, or because the note, photo or material you gave us infringes someone else’s rights.')),
('law','Disputes and governing law', P(
 f'If something goes wrong, please email {M} first. Most problems can be fixed quickly that way, and we’ll try in good faith for 30 days before either of us takes it further.',
 'These terms are governed by the laws of the State of Arizona, without regard to its conflict-of-law rules. Any dispute that isn’t resolved informally will be heard in the state or federal courts located in Coconino County, Arizona, and you and we both agree to that venue. Either of us may bring a qualifying claim in small claims court instead.')),
('changes','Changes and everything else', P(
 'We may update these terms. The version in effect when you place an order or submit a device is the one that applies to it. We’ll note the effective date at the top.',
 'If any part of these terms can’t be enforced, the rest still applies. Not enforcing a part right away doesn’t waive it. These terms, our Privacy Policy and anything you confirmed at checkout or intake are the whole agreement between us.')),
]
privacy=[
('scope','What this covers', P(
 f'This policy explains what Techsidermy Lab (“we”) collects when you use techsidermy.store, buy from us, commission a specimen, send us a device or join an email list, and what we do with it. Questions go to {M} or {ADDR}.')),
('collect','What we collect', UL(
 '<b>Contact details:</b> your name and email address.',
 '<b>Order details:</b> what you bought or commissioned, prices, and your shipping address and phone number if you give one at checkout.',
 '<b>Payments:</b> handled by Stripe. We see the amount, the last four digits and the card brand. We never see or store your full card number.',
 '<b>Commission details:</b> your device and its condition, optional serial number or IMEI, photos you upload, your story, the note for your plate, who it’s for and messages you send us from your status page.',
 '<b>Records of what you confirmed:</b> when you submit a device, we record that you accepted these terms and confirmed ownership, with the date and time and the network address your submission came from.',
 '<b>Email activity:</b> which lists you’re on, when you joined, and when you click a link in one of our emails, so we can stop emailing people who aren’t interested.',
 '<b>Site visits:</b> we use Umami, a privacy-friendly analytics service that doesn’t use cookies or track you across sites. It counts visits, pages and anonymous events like “added to cart”.',
 '<b>On your browser:</b> your cart, an email draft and, for Bench Access members, a member key are kept in your browser’s local storage. They stay on your device and you can clear them any time.')+P(
 'We don’t collect anything from the devices you send us. We never power them on or read their storage.')),
('use','How we use it', UL(
 'to take payment, build and ship your order or commission and keep you updated;',
 'to answer your messages and handle returns, refunds and claims;',
 'to send the emails you signed up for, and service emails about your order;',
 'to check that a device isn’t lost or stolen and to protect against fraud;',
 'to understand, in aggregate, how the site is used, so we can improve it;',
 'to meet legal, tax and accounting obligations.')+P('We don’t sell your personal information, and we don’t share it for cross-context advertising.')),
('share','Who we share it with', P('Only the services we need to run the lab, each of which handles your information on our behalf:')+UL(
 '<b>Stripe</b>: payments and checkout;',
 '<b>Netlify</b>: hosting the site and its forms;',
 '<b>Supabase</b>: our order and customer database;',
 '<b>Resend</b>: sending our emails;',
 '<b>Umami</b>: anonymous site analytics;',
 '<b>shipping carriers</b>: your name, address and phone number, to deliver your piece.')+P(
 'We may also share information when the law requires it, to respond to a lawful request from law enforcement, including about a device reported lost or stolen, or to protect our rights, our customers or the rightful owner of a device. If the business is ever sold or transferred, your information goes with it under this policy.')),
('emails','Emails and your choices', P(
 'We only send marketing emails to people who signed up, or who bought from us and can opt out. Every marketing email has a one-click unsubscribe link and our mailing address. Order and service emails about something you bought are sent even if you’ve unsubscribed from marketing.',
 f'You can ask us to see, correct or delete the personal information we hold about you by emailing {M}. We’ll answer within 30 days. We may keep what we need for legal, tax or fraud-prevention reasons, such as order records and the ownership confirmation for a device you sent us. Depending on where you live, you may have further rights under your state’s privacy law; we’ll honor them.')),
('keep','How long we keep it', UL(
 'order, payment and commission records: 7 years, for tax and legal reasons;',
 'ownership confirmations for devices you sent us: 7 years;',
 'uploaded photos and messages: for as long as your commission is active and up to 2 years after it ships;',
 'email list records: until you unsubscribe, then a short record so we don’t email you again;',
 'analytics: anonymous and aggregate, kept by Umami.')),
('security','Security', P(
 'Your information is stored with the providers above, over encrypted connections. Access to our order database is limited to the lab. No system is perfectly secure, but we take reasonable steps to protect what you give us, and we’ll tell you if a breach affects your information as the law requires.')),
('children','Children', P(
 'Our services are for adults. You must be 18 or older to buy, commission or send us a device. We don’t knowingly collect information from children under 13; if you believe we have, contact us and we’ll delete it.')),
('changes','Changes to this policy', P(
 'If we change this policy, we’ll update the effective date at the top. If a change is significant, we’ll tell you by email or on the site before it takes effect.')),
]
open('terms.html','w').write(page('terms','Terms of Service and Sale | Techsidermy','The terms for buying from the Archive, commissioning a specimen, sending us a device and joining our email lists.','Terms','Legal','Terms',
 'The rules for buying a piece, commissioning a specimen and sending us a device, written to be read.',
 ['Shop pieces can be returned within 7 days; commissions are final once dissection starts.',
  'You must own any device you send us, or have the owner’s permission. It can’t be lost, stolen or under an unpaid contract.',
  'If a device is reported stolen, we stop work, hold it and cooperate with law enforcement.',
  'Reset and remove your data first. We never read your device, and dissection is permanent.',
  'Frame size is your choice. Unmounted parts stay with us unless you ask for them back.',
  'Our liability is limited to what you paid us. Arizona law applies.'],
 terms, ('privacy.html','Privacy Policy')))
open('privacy.html','w').write(page('privacy','Privacy Policy | Techsidermy','What Techsidermy collects when you shop, commission a specimen or join a list, how it is used and shared, and the choices you have.','Privacy Policy','Legal','Privacy',
 'What we collect, why, who we share it with, and how to change your mind.',
 ['We collect what we need to sell, build and ship your piece, and to email you if you asked.',
  'Payments go through Stripe; we never see your full card number.',
  'Analytics are cookieless and anonymous.',
  'We never read the devices you send us.',
  'We don’t sell your information. Email us to see or delete it.'],
 privacy, ('terms.html','Terms')))
print('ok')
