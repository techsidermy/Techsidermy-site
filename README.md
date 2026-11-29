# Techsidermy Lab: website

Plain HTML, CSS and JavaScript. No build step and nothing to install.

```
index.html      Home: premise, featured specimens, the object, commission CTA
archive.html    The Archive (store): filterable specimen grid + detail panels
submit.html     Submissions: pricing, 6-step process, 4-step intake form, protocols
practice.html   The story, method, exhibition (Arizona) and series
lab.html        Private command center (/lab), backed by Supabase
css/site.css    The whole design system (colors, type, circuit components)
js/data.js      ← EDIT THIS to add specimens, prices, Stripe links
js/site.js      Shared header/footer, popups, connector traces, form logic
assets/img/     Images
```

## Preview on your Mac

```bash
cd ~/Documents/techsidermy-site
python3 -m http.server 8000
```
Then open http://localhost:8000. Press Ctrl+C in the terminal to stop.

## Put it online (Netlify, free)

**Easiest:** go to https://app.netlify.com/drop and drag the `techsidermy-site` folder onto the page.

**From the terminal:**
```bash
cd ~/Documents/techsidermy-site
npx netlify-cli deploy --prod
```
Then connect your domain (e.g. techsidermy.com) under Site settings → Domain management.

## The intake form

The form is set up for **Netlify Forms**. Once deployed on Netlify, submissions (including the photo
upload) appear under *Forms* in your Netlify dashboard. Turn on email notifications there so each new
submission lands in your inbox. Previewing locally shows the confirmation screen, but nothing is sent.

## Selling from the Archive (Stripe)

1. In Stripe, create a **Payment Link** for the piece (or for a deposit).
2. Paste it into that specimen's `checkout: ''` field in `js/data.js`.
3. Set `status: 'available'` (or `'reserve'`) and a `price`.

Until a link is added, the button opens an email to techsidermy@gmail.com.

## Adding a specimen

Copy any block in `js/data.js`, change the number, name, status and images, and drop the images
into `assets/img/`. The Archive, the home page and the detail panels update automatically, and on
the next deploy Netlify builds its own search-friendly page at `/specimen-<number>` and adds it to
the sitemap. To preview those pages locally, run `node tools/build.mjs` first.

- `hidden: true` keeps a specimen out of the Archive until it's ready (0002, 0003, the NES set and
  the forthcoming series are already in the file, hidden). Flip it to `false` to publish one.
- `window.ARCHIVE_SLOTS` sets how many empty numbered drawers follow the real specimens. The last
  one always links to the intake queue. Lower it as the Archive fills.

## Before launch: placeholders to replace

- Contact email is techsidermy@gmail.com (search the files to change it)
- Stripe Payment Links in `js/data.js`
- Specimen Nº 0004 (Home Console) uses concept images; swap in real photos once it's built
- Pricing lives in `window.COMMISSION` at the bottom of `js/data.js`

## The command center (/lab) and customer status (/status)

1. In Supabase, open **SQL Editor**, paste `supabase/migrations/20261020000000_lab.sql` and run it
   (skip if the GitHub integration already applied it).
2. **Authentication → Users → Add user → Create new user**: `techsidermy@gmail.com` with your own
   password, and tick *Auto confirm*. Sign in at /lab with username `chase` and that password.
3. **Authentication → Sign In / Providers**: leave **Allow new users to sign up** ON and **Email**
   enabled. Clients sign in at /status with an emailed one-time link; the database only shows each
   of them the specimens filed under their own email, and only you (the `lab_admins` list) reach /lab data.
4. **Authentication → URL Configuration**: Site URL `https://techsidermy.store`; add redirect URLs
   `https://techsidermy.store/lab` and `https://techsidermy.store/status`.
5. Paste the project URL and anon key into `js/lab-config.js`, commit, push.

For a client to see their piece, the specimen's **Client email** in the command center must match the
email they sign in with. Their messages show up in *Needs you today* and on the specimen's editor.
