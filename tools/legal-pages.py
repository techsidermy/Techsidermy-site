import html, json, re
SITE='https://techsidermy.store'
EFF='December 21, 2026'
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
<meta name="robots" content="max-image-preview:large">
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
<link rel="stylesheet" href="css/site.css?v=69">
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
        {body}
        <p class="lg-end mono-sm">Techsidermy Lab · {ADDR} · {M}</p>
      </article>
    </div>
  </section>
</main>

<footer data-site-foot></footer>
<script src="js/data.js?v=48"></script>
<script src="js/site.js?v=54"></script>
</body>
</html>
'''
P=lambda *x: ''.join(f'<p>{s}</p>' for s in x)
UL=lambda *x: '<ul>'+''.join(f'<li>{s}</li>' for s in x)+'</ul>'

terms=[
('agreement','Agreement', P(
 f'These Terms of Service and Sale (“Terms”) govern your use of techsidermy.store (the “Site”) and every purchase, submission, commission, donation, sale and email subscription with Techsidermy Lab (“Techsidermy,” “we,” “us”), {ADDR}. By using the Site or our services you accept these Terms. If you do not accept them, do not use the Site or our services.',
 'You must be at least 18 years old to make a purchase, request a commission or submit a device.')),
('shop','Archive purchases', P(
 'Each piece in the Archive is unique. A sale is complete when payment is confirmed. Items in a cart are not reserved; an open checkout holds a piece for 30 minutes.',
 'Prices are in US dollars. Shipping is charged separately at checkout, and sales tax where required by law. We may cancel any order placed at an erroneous price and refund it in full.',
 'Pre-order pieces are paid for at purchase and ship on completion. Delivery dates are estimates. If we cannot complete a pre-order piece, the purchase price is refunded in full.',
 'Bench Access member pricing is personal to the member. Orders placed through a shared or misused member link may be cancelled and refunded.')),
('shipping','Shipping and risk of loss', P(
 'We ship insured, with tracking, within the United States. Risk of loss passes to you on delivery by the carrier to the address you provided.',
 f'Damage in transit must be reported to {M} within 48 hours of delivery, with photographs of the piece and packaging, which must be retained until the claim is resolved. We will, at our option, repair, replace or refund the piece.',
 'Packages returned as undeliverable will be reshipped at your expense. A piece unclaimed 90 days after we attempt to contact you is deemed abandoned.')),
('returns','Returns and cancellations', P(
 f'Archive pieces may be returned within 7 days of delivery in their original condition and packaging. Contact {M} with the specimen number before returning. Return shipping is at your expense. The purchase price is refunded on receipt of the undamaged piece; shipping charges are not refunded.',
 'Submissions and commissions are final and may not be returned, exchanged or cancelled once dissection has begun. A submission cancelled before we receive the device is refunded less non-recoverable payment-processing fees. A commission cancelled before we purchase the device is refunded in full; after purchase, the refund is reduced by any device cost we cannot recover.')),
('submissions','Submissions (your own device)', UL(
 '<b>Frame size</b> is selected by you. If a device cannot physically fit the selected size, we will contact you before making any change or charge.',
 '<b>Composition</b> is at our discretion. Not every component is necessarily mounted. A plate proof may be requested at intake.',
 '<b>Unmounted components</b> become our property unless you request their return at intake, in which case they are shipped with the finished piece.',
 '<b>Timelines</b> are estimates only.',
 '<b>Plate notes</b> are printed as submitted, up to 80 characters. We may refuse a note that is unlawful, offensive or infringes the rights of others.',
 '<b>Refusal.</b> We may decline any device before work begins. A declined submission is refunded in full and the device returned at our expense.')),
('commissions','Commissions (we source the device)', UL(
 '<b>Requests</b> are free and non-binding. We may decline any request.',
 '<b>Quotes</b> state one price for the finished piece, including the device, plus shipping. A quote is valid until the date it states; after that, prices may change.',
 '<b>Payment</b> is due in full when you accept a quote. We then purchase the device for your piece.',
 '<b>The device</b> is chosen by us to match your request as closely as reasonably possible. Color, edition and condition preferences are honored where available; minor variation is not grounds for a refund. Devices are bought used from third parties and need not be functional.',
 '<b>If we cannot obtain the device</b> after payment, we will offer a close alternative or a full refund, at your choice.',
 'Frame size, composition, unmounted components, plate notes and timelines are as described under Submissions.')),
('ownership','Ownership of devices', P('By sending us a device for a submission, donation or sale, you represent and warrant that:')+UL(
 'you are its lawful owner, or are authorized in writing by its owner to have it dissected;',
 'it is not lost or stolen, has not been reported as such, and was not obtained by fraud;',
 'it is not subject to any unpaid carrier contract, financing agreement, lease, lien or insurance claim;',
 'it is not subject to any investigation, legal proceeding or legal hold; and',
 'you understand that dissection is permanent and the device cannot be restored.')+P(
 'We may verify serial numbers or IMEIs against lost-and-stolen databases and may require proof of ownership.',
 'If a device is reported lost or stolen, is listed in such a database, or is claimed by a third party with a superior right, we may suspend work, retain the device, and release it to law enforcement or its rightful owner. We cooperate with lawful requests from law enforcement and may disclose information you provided. The submission is then cancelled; any refund is at our sole discretion and may be reduced by costs incurred or withheld where we reasonably believe the device was obtained unlawfully.',
 'You are solely responsible for the accuracy of these representations. A report of loss or theft made after a device is delivered to us does not make us liable for its dissection.')),
('data','Data on devices', P(
 'You are responsible for backing up, removing and erasing all data, accounts, locks and removable media before shipping. We do not power on, access, copy or recover data from devices, and storage components are not read. We are not liable for any data remaining on a device. Work on a device that arrives locked or signed in may be suspended until it is released.')),
('safety','Batteries, breakage and use', P(
 'Batteries are discharged and their terminals sealed before mounting. Swollen, leaking or damaged batteries are removed and recycled and are not mounted. You must comply with carrier regulations for shipping lithium batteries.',
 'Components may break during dissection because of age or condition. Broken components are mounted as-is; breakage is not grounds for a refund.',
 'Pieces are decorative art. They are not toys, are not functional electronics, and contain small parts. Keep them away from young children and pets and mount them on hardware rated for their weight.')),
('donations','Donations and sales to us', P(
 'A donated device becomes our property on receipt. If it is made into a specimen, the donor may be credited by name and quoted on the plate, at the donor’s option. We are not obligated to use any donated device.',
 'For a device offered for sale, we may make an offer based on fair market value. Neither party is obligated to complete the sale. Title passes to us on payment.',
 'The “Ownership of devices” section applies to all donations and sales.')),
('ip','Intellectual property', P(
 'The Site and its content, including photographs, plate designs, blueprints, diagrams, text and the Techsidermy name, are owned by us and may not be reproduced without permission.',
 'Purchase of a piece conveys ownership of the physical piece only, not any right to reproduce our designs. You may photograph and share your piece for non-commercial purposes.',
 'We may photograph submitted and commissioned pieces and publish them, with the plate note and the client’s first name, unless the client asks us not to at intake or in writing.',
 'Product names and brands belong to their respective owners and are used only to identify the devices. We are not affiliated with or endorsed by any manufacturer.')),
('lists','Email lists and Bench Access', P(
 'Subscriptions, including Bench Access, are free and may be cancelled at any time through the link in each email. Membership benefits may be changed or discontinued at any time. Votes are advisory only. Suggestions and feedback you submit may be used by us without restriction or compensation.')),
('liability','Disclaimers and limitation of liability', P(
 'Pieces are handmade from used devices; wear, variation and minor imperfections are not defects. Images on the Site are representative.',
 'Except as expressly stated in these Terms, the Site and our services are provided “as is,” and we disclaim all other warranties, express or implied, including merchantability and fitness for a particular purpose, to the extent permitted by law.',
 'To the extent permitted by law, we are not liable for any indirect, incidental, special or consequential damages, including loss of data, profits or sentimental value. Our total liability for any claim arising from a purchase, submission, commission or device shall not exceed the amount you paid us for it.')),
('indemnity','Indemnification', P(
 'You agree to indemnify and hold us harmless from any claim, loss, damage or expense, including reasonable attorneys’ fees, arising from your breach of these Terms, any inaccuracy in your representations regarding a device, or any material you provide that infringes the rights of others.')),
('law','Governing law and disputes', P(
 f'These Terms are governed by the laws of the State of Arizona, without regard to conflict-of-law principles. Before filing any claim, you agree to notify us at {M} and allow 30 days for informal resolution. Any unresolved dispute shall be brought exclusively in the state or federal courts located in Coconino County, Arizona, except that either party may bring an eligible claim in small claims court.')),
('general','General', P(
 'We may amend these Terms at any time by posting the revised version with a new effective date. The version in effect when you place an order or submit a device applies to that transaction.',
 'If any provision is held unenforceable, the remaining provisions remain in effect. Failure to enforce any provision is not a waiver. These Terms, the Privacy Policy and any confirmations you make at checkout or intake constitute the entire agreement between you and us.')),
]
privacy=[
('scope','Scope', P(
 f'This Privacy Policy describes how Techsidermy Lab (“we,” “us”) collects, uses and shares personal information through techsidermy.store and our services. Contact: {M}, {ADDR}.')),
('collect','Information we collect', UL(
 '<b>Contact information:</b> name and email address.',
 '<b>Order information:</b> items purchased, submitted or commissioned, prices, and shipping address and phone number provided at checkout.',
 '<b>Payment information:</b> processed by Stripe. We receive the amount, card brand and last four digits only.',
 '<b>Submission and commission information:</b> device details and condition, device requests, uploaded photos, plate notes and messages sent through the status page.',
 '<b>Intake confirmations:</b> the representations you accept when submitting a device, with date, time and IP address.',
 '<b>Email activity:</b> list membership, sign-up date and link clicks.',
 '<b>Site analytics:</b> anonymous, cookieless usage data collected by Umami.',
 '<b>Local storage:</b> your cart and, for Bench Access members, a member key, stored in your browser only.')+P(
 'We do not access or collect data stored on devices sent to us.')),
('use','How we use information', P(
 'We use personal information to process payments and orders, build and ship submissions and commissions, communicate with you, send emails you have subscribed to, verify device ownership and prevent fraud, analyze Site usage in aggregate, and comply with legal, tax and accounting obligations. We do not sell personal information or share it for cross-context behavioral advertising.')),
('share','Disclosure', P(
 'We share personal information only with service providers acting on our behalf: Stripe (payments), Netlify (hosting and forms), Supabase (database), Resend (email), Umami (analytics) and shipping carriers (delivery). We may also disclose information when required by law, in response to lawful requests from law enforcement, including regarding devices reported lost or stolen, to protect our rights or the rights of others, or in connection with a sale or transfer of the business.')),
('emails','Email and your rights', P(
 'Marketing emails are sent only to subscribers and customers and include a one-click unsubscribe link. Transactional emails regarding orders are sent regardless of marketing preferences.',
 f'You may request access to, correction of or deletion of your personal information by emailing {M}. We respond within 30 days. We may retain information required for legal, tax or fraud-prevention purposes, including order records and intake confirmations. Residents of certain states may have additional rights under applicable law, which we honor.')),
('keep','Retention', P(
 'Order, payment, submission, commission and intake records are retained for seven years. Uploaded photos and messages are retained for up to two years after a piece ships. Email list records are retained until you unsubscribe, after which a suppression record is kept. Analytics data is anonymous.')),
('security','Security', P(
 'Information is stored with the providers listed above and transmitted over encrypted connections. Database access is restricted. No system is completely secure; we will notify affected individuals of a breach as required by law.')),
('children','Children', P(
 'Our services are intended for adults. We do not knowingly collect personal information from children under 13 and will delete any such information brought to our attention.')),
('changes','Changes', P(
 'We may update this Privacy Policy by posting a revised version with a new effective date. Material changes will be communicated by email or on the Site.')),
]
open('terms.html','w').write(page('terms','Terms of Service and Sale | Techsidermy','Terms governing Archive purchases, submissions, commissions, device ownership, returns and email subscriptions with Techsidermy Lab.','Terms','Legal','Terms',
 'Terms of Service and Sale for techsidermy.store, Archive purchases, submissions, commissions and devices sent to Techsidermy Lab.',
 [], terms, ('privacy.html','Privacy Policy')))
open('privacy.html','w').write(page('privacy','Privacy Policy | Techsidermy','How Techsidermy Lab collects, uses, shares and retains personal information, and the rights you have over it.','Privacy Policy','Legal','Privacy',
 'How Techsidermy Lab collects, uses, shares and retains personal information.',
 [], privacy, ('terms.html','Terms')))
print('ok')
