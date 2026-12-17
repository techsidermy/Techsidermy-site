# Techsidermy Lab: notes for Claude Code

Techsidermy dissects obsolete devices and preserves them as framed, numbered specimens (11 × 14 in white
wood shadowboxes; larger series pieces at 24 × 36). Tagline: "Specimens of obsolete technology."
Tone: clinical, museum-meets-gallery, quiet confidence. Based in Arizona.

## Stack
Static HTML/CSS/JS. No framework. The only build step is `node tools/build.mjs` (no dependencies), run by
Netlify on deploy: it writes `specimen-<num>.html` pages, the Archive catalogue index and `sitemap.xml`
from `js/data.js`. Those files are generated; edit `js/data.js` or the template in `tools/build.mjs`.
Shared header and footer are injected by `js/site.js` (`data-site-head`, `data-site-foot`).
Every page loads `js/steady.js` and uses a no-zoom viewport (maximum-scale=1, user-scalable=no): pinch, double-tap and ctrl/cmd zoom are blocked; sliding rows (.home-rail, .fs-rail, .arc-rail, …) use touch-action: pan-x so dragging them never moves the page, and can be mouse-dragged on desktop. New horizontal scrollers should join that list (site.css STEADY block + RAILS in steady.js).
All specimen/store content comes from `js/data.js`.

## Design rules (keep consistent)
- White, low contrast. Tokens in `:root` of `css/site.css`. Accent `--accent: #E4531B` is a signal
  color: use it for one small mark per area (pads, the trailing period, active states), never large fills.
- Geometry is a circuit board: 90° traces only (no curves, no diagonals except short 45° jogs),
  square pads (never circles), 1–1.5 px hairlines, corner brackets for "inspection" framing.
- Type: IBM Plex Sans 600 uppercase, tight tracking, for headings; IBM Plex Sans for reading text
  (paragraphs, ledes, articles); IBM Plex Mono for UI, labels, numbers and data; IBM Plex Sans Condensed
  only for the wordmark; Courier Prime italic only for client notes.
- Background: cool white (`--paper #F3F5F6`) with a faint graph-paper grid that fades down the page.
- Headlines end with an orange period: `<span class="dot">.</span>`.
- Labels are small mono caps with wide tracking (`.label`).
- Popups slide in from the right and are linked to their trigger by an animated connector trace (`wire()`).
- Never use third-party brand logos or character art (Nintendo, Pokémon, Apple) in site graphics.

## Pages
index (home) · archive (store) · submit (commission intake) · practice (story/exhibition)
lab (private command center at /lab: week calendar, blog pipeline, specimens pipeline, inventory, parts list,
progress report). Blog Files and weekly tasks live in `blog_posts` / `lab_tasks`; workflow steps are derived
from each File's publish date. Preview hosts (not techsidermy.store) can open /lab?demo with sample data.
Bench mode (/lab?tv, `js/lab-tv.js` + `css/lab-tv.css`): always-on wall-TV view rendered by `LabTV.render(ctx)` from lab.js; live traffic polled straight from the Umami share link (no function calls); auto night mode 9pm–6am; `LabTV.previewOrder()` previews the new-order screen.
Inbox (`lab_inbox`, migration 20261208): emails (Gmail forwards a copy → Resend inbound → `netlify/functions/inbound-email.js`, env RESEND_INBOUND_SECRET) and form submissions (submission-created.js); client chat stays in specimen_messages. Today shows them under Needs you; Bench mode pulses the T and lists them in its box. Store sender/subject/short preview only.
Selling channels (Money → Channels, migration 20261209): `sales` (any channel; paid commissions stay on specimens and count as Website sales), `listings` (where each piece is live; a sale flags other live listings to take down), `channel_stats` (Etsy/eBay/Marketplace views, logged weekly or synced) added to website visitors as Reach. Quick sale: New → Sale or the S key. Listing kit builds per-channel copy from js/data.js; Etsy and eBay listings get no outside links. Channel fee defaults live in `CH` in lab.js, overrides in lab_settings.channel_fees.
lab data lives in Supabase (schema in `supabase/migrations/`); keys in `js/lab-config.js`. Row level
security limits every table to emails in `lab_admins`. Never expose the specimens table to customers;
customers use status (/status): emailed sign-in link, data only through `my_specimens()` (safe columns)
and `specimen_messages` RLS. Never add internal notes, costs or margin to what customers can read.

## Search
The build also refreshes JSON-LD on archive.html (ItemList) and submit.html (commission Product with
per-size Offers and shipping from `COMMISSION.tiers`), writes `llms.txt`, and dates sitemap entries from git. After each production deploy `netlify/functions/deploy-succeeded.js` pings IndexNow (key file at the site root). Return policy: `window.RETURNS` in `js/data.js` (shop 7 days, commissions final).
Don't reword titles/H1s of pages that already rank without a reason. Every public page has a unique title, a description under 155 characters, a canonical URL on
https://techsidermy.store, Open Graph tags and JSON-LD inside its `<!-- seo -->` block. Keep them in
sync when page content changes. /lab and /status stay out of search (noindex, robots.txt).

## Payments
Clients pay at submission (no approval step). Submit step 05 shows Stripe's Payment + Shipping Address
Elements in-page (Checkout Sessions `ui_mode: custom`, styled via the Appearance API in `js/site.js`);
if Stripe.js can't load it falls back to Stripe's hosted page. API version pinned in `netlify/lib/stripe.js`
(`2025-09-30.clover`) to match `js.stripe.com/clover/stripe.js`; change both together. Prices come from
`COMMISSION.tiers` in `js/data.js` (`price` = commission price, no founding/regular rate; `ship` = flat return shipping charged on top of `price`; `shop`/`pre` = reference retail and pre-order prices for Archive pieces of that size; specimens.price stores the total), copied to
`netlify/lib/pricing.json` by the build. Stage flow: submitted (unpaid) → awaiting_device (paid) → received
(Nº assigned) → … → shipped · cancelled. Fail-safes live in `netlify/functions/lab-payments.js`.
Analytics: Umami Cloud, website ID in `window.ANALYTICS` (js/data.js); events documented at the top of js/site.js (shop funnel: shop-view → piece-view → buy-click, once per visit; Analytics shows a Shop funnel above the Commission funnel). Shop: pieces with status 'available' + price sell through the built-in checkout. The build writes the Shop grid (for sale first, between `<!-- shop:start/end -->` in archive.html), one product page per piece (gallery + buy box + sticky buy bar; no modal), and `netlify/lib/shop.json` (prices the server trusts). `netlify/functions/shop.js`: GET live status (available/held/sold), POST a Checkout Session (ui_mode custom, 30-min hold in `shop_orders`, migration 20261210). Cart: localStorage `tsd-cart`, header cart icon (shown only when not empty, glowing orange, no count); product page cart button is the same icon and glows once the piece is in the cart, cart drawer; several pieces check out in one Checkout Session (metadata.nums comma list, one shop_orders row per piece, unique (session_id, num), migration 20261211); webhook writes one sales row per piece (order_ref `<pi>:<num>`). Corner brackets are rounded to match the box they frame (offset brackets: radius + offset). Pre-order: `preorder: true` on an available piece sells it now and ships when finished (Pre-order tag, button, ETA copy, webhook emails, schema PreOrder). Pieces not yet for sale (status other than available/reserve, not a commission) show the same buy card greyed, with a disabled Buy now, the expected price if set, and the release-notify form. Shop prices show "+ shipping" only; the exact shipping amount appears first in the checkout drawer (cart shows a subtotal). Home "Shop the Archive" row ends with a "+ Submit your own" card. Product page: Buy now + Add to cart, delivery estimate, share, Good to know Q&A; the Components square opens the parts panel (`#cp`) with one line of intel per part from `partNotes` in js/data.js. The checkout drawer lives in js/site.js (no wire connector); stripe-webhook.js (metadata.kind 'shop') records a Website sale, marks it sold, emails buyer + lab. Email lists (migration 20261214): `subscribers` (list 'releases' | 'files') and `announcements`. Sign-ups (product/shop notify forms, Last Seen "Notify me") POST to `netlify/functions/subscribe.js` (saves, confirmation email, lab inbox ping; Netlify forms `release-notify`/`files-notify` are the fallback, saved by submission-created.js). After each production deploy, deploy-succeeded.js announces anything newly live from `netlify/lib/announce.json` (build: pieces with status available + price, Files dated today or earlier) to the matching list, once per item (keys like piece:0003, file:3). Every email carries a signed one-click unsubscribe (`unsubscribe.js`; `?a=join` opts in, e.g. Lab notes from the welcome email). Marketing (migration 20261215): lists releases · files · notes (= Bench Access, the free membership; footer sign-up on every page) · owners (opt-out rows only; audience = paid commission clients + shop buyers). `netlify/lib/campaigns.js` holds the automated emails; `email-cron.js` (hourly) sends welcome 02/03 (01 goes at sign-up with the 0002 phone wallpaper, assets/wallpaper/), after-delivery (10 d / 24 d after shipped_on), abandoned checkout (checkout drawer saves the email on the hold; one note ~1 h after it lapses, piece still unsold), re-engagement (6 months no clicks → ask; 30 days silent → removed); every send is logged once in `email_log`. Links go through `go.js` (signed; marks last_active, adds utm_source=email + utm_campaign). Lab → Email: list sizes, automations, mailing address (lab_settings.mail_address, required before sending campaigns, shown in every marketing footer), composer (audience, subject, body with **bold** and [links](url), image, button) with preview / test / send, logged in `campaigns`. Email images use JPG copies in assets/img/email/ (Outlook can't show WebP). Frame size is the client's choice (the type-based size is only a suggestion; smaller = a tighter, curated layout). The lab only changes size when a device truly can't fit, and asks first (lab-payments resize). Not every part has to be mounted: copy says "its components", never "every component mounted" (catalogued is fine). Unmounted parts stay at the lab unless the client ticks `return_parts` at intake (lands in specimens.internal). Shipping amounts appear only on the final payment step (submit step 05, checkout summary above Pay); earlier steps say shipping is added at payment. The lab's Analytics page reads Umami through the read-only share link (SHARE_ID in netlify/functions/lab-analytics.js).
Env: STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY, RESEND_INBOUND_SECRET,
SUPABASE_SERVICE_ROLE_KEY, LAB_SHIP_TO (optional, ` | ` between lines).


## Bench Access (membership, list 'notes', migration 20261216)
Free, opt-in. Perks: new pieces 48 h before the public at the member price (benchPrice, else the size tier's `pre`), one-tap
votes in campaign emails, specimen suggestions (bench-access.html → suggest.js → lab_inbox), member numbers (subscribers.member_no,
trigger), Salvage Yard (`benchOnly` pieces: members only, noindex, out of Archive/sitemap/llms). Member key = `<no>.<sig>` (mail.js
benchKey/benchCheck/withKey); email links carry ?ba=, site.js keeps it in localStorage 'tsd-ba' (window.TSD_BENCH) and sends it to
shop.js, which enforces the window and price (403 {bench:true} otherwise). Timing comes from data.js `release`/`early` (Arizona time),
copied to shop.json/announce.json as ms; email-cron.js sends bench:<num> at the window and piece:<num> at release (deploy-succeeded
skips timed pieces). Polls: composer poll → campaigns.poll, links to vote.js (signed c|o|e), tallies in Lab → Email. Never call it
"Lab notes" in public copy.
