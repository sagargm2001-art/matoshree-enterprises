# Matoshree Enterprises: website

A static, multi-page website for Matoshree Enterprises, an Aaple Sarkar Seva Kendra and CSC centre in Parel, Mumbai (Shop No. 5, Building No. 5, Parijat CHS, Jerbai Wadia Road, Bhoiwada, opposite Indian Cancer Society, 400012). It has no framework and no dependencies, and it makes no third-party requests on page load.

```
npm run build     # node build.mjs        → dist/
npm run check     # node tools/check.mjs  → SEO / a11y / contrast checks on dist/
npm run preview   # node serve.mjs 4321   → http://localhost:4321 (behaves like Cloudflare, visit counter included)
npm run logo      # node tools/make-logo.mjs → src/brand/logo-original.png → header/footer WebP, trimmed PNG, "e" mark (needs Chrome/Edge)
npm run images    # node tools/make-images.mjs → og.png, icons, favicon.ico from the logo (needs Chrome/Edge)
npm run banners   # node tools/make-banners.mjs → src/banners-src/* → responsive WebP (needs Chrome/Edge)
```

**One source of truth:** every business detail (name, address, landmark, phone, WhatsApp, hours, areas served, banners) lives in `src/data/site.json`. Titles, copy, structured data, the card deck's crest and seal, the WhatsApp preview image and the manifest are all built from it. To change the business, edit that file and rebuild.

**Look:** a government-portal theme (saffron, navy and green, a tricolour strip and a navy footer). Light theme only.

**Logo:** the Aaple Sarkar + Maha e-Seva Kendra logo in the header, footer, app icons and the WhatsApp/Facebook preview image. The favicon uses only the tricolour "e" symbol, because the full logo can't be read at 16–48 px. If the owner has a file of the Matoshree "M" logo, put it in `src/brand/logo-original.png` and run `npm run logo && npm run images && npm run build`.

## 1. What's in it

- **36 pages**, all plain HTML: home, `/services`, 29 service pages, about, contact, feedback, privacy policy, and 404.
- **Banners:** the owner's three posters (Matoshree student certificates, Aadhaar services, FSSAI food licence) from `src/banners-src/`, as WebP at 480 px up to their full size (43–174 KB). The home carousel is chosen in `site.json → banners.home`, and the About page poster in `banners.about`. A banner with a `review` note adds a pre-launch warning to the build.
- **Interactive parts.** Every page works without JavaScript; the script only adds these features.
  - **Banner posters.** The posters are square or portrait, so on wide screens (960 px and up) they sit in one row at the same height, with no carousel controls. On phones and tablets they form a carousel: one poster per view in a fixed-height stage, so swiping never changes the page height. Swiping works without JavaScript. The script adds arrows (tablets), dots, auto-advance every 6 seconds and a Pause button. It pauses on hover, on keyboard focus, when the banner is off screen, and when the visitor has asked for reduced motion. Tap or click a poster to see it full size in a dialog (Esc, the Close button or a tap closes it); without JavaScript the link opens the image itself.
  - The home page has a "What do you need?" finder with instant search. It matches English, Marathi and transliterated keywords such as *jaat*, *utpanna* and *bhade*.
  - **Service card deck** (home, "Everything we help with"). Every service is a certificate-style card: cream paper, a guilloche border in its category colour, the centre's own "ME" crest and a "Checked" wax seal. These are not government emblems. On phones the cards form a stack you swipe left or right (vertical swipes still scroll the page). On wide screens they form a coverflow you can drag, click or move with ← →. Tap or press Enter/Space to flip the top card. The back lists the first documents, with a pre-filled **WhatsApp** button and a link to the full checklist. Category chips filter the deck, Shuffle re-deals it, and a counter shows "7 / 29". Without JavaScript, the cards are a sideways-scrolling row of links. With reduced motion, nothing animates. Code: `src/deck.js` and `src/deck.css`, loaded only on the home page as hashed files under `assets/`.
  - The service directory has category filters and search.
  - Each service page has a **document checklist**. Visitors tick what they have and see a progress bar. They can share the list on WhatsApp or print it. Ticks are saved on the device only.
  - An "Open now / closes 9 pm" status, worked out in India time, with today highlighted in the hours table.
  - An enquiry form that opens WhatsApp with the message already written.
  - Floating Call and WhatsApp buttons, bottom right. On service pages the WhatsApp message names the service. On phones they slide away while someone is typing in a form.
  - A **hidden visit counter**: tap the © line at the bottom of any page twice quickly (see section 3).
  - A larger-text toggle. Cards slide in gently on scroll; they only move and never fade, so text contrast always stays full.
  - **Trust numbers band (off).** `site.json → stats` can show figures such as certificates issued, counting up on scroll (home and About). It is empty until the owner gives figures from the centre's own records; overstated figures are a consumer-protection risk.
- **Security and speed:** `_headers` sets a strict CSP (hash-pinned styles, `script-src 'self'`, Trusted Types), HSTS, XFO, COOP, nosniff and Permissions-Policy. System fonts and inline SVG icons, one small deferred script, CSS inlined, images cached for a year under hashed names. The Google map loads only when someone taps "Show map here".
- **SEO:** a unique title and description on each page, ProfessionalService, Service, BreadcrumbList, ItemList and FAQ JSON-LD, an OG image for WhatsApp previews, sitemap, robots.txt and llms.txt. A "private facilitation centre, not a government office" notice and a DPDP-style privacy policy.

## 2. Before launch: confirm with the owner

`node build.mjs` prints this list every time it runs.

- [ ] **Domain.** `matoshreeenterprises.in` is a placeholder. Register the domain (or choose another), set `url` in `site.json` and set `urlConfirmed: true`.
- [ ] **Opening hours.** Google shows "closes 9 PM". The opening time (10 am) and the closed day (Sunday) are guesses. Confirm them and set `hours.confirmed: true`, which also removes the "please call before visiting" note.
- [x] **Phone and WhatsApp.** 75064 64355 for both calls and WhatsApp (confirmed 2026-12-05). The FSSAI poster still prints 70451 32313, and Google may list that number too: update the Google Business Profile to match.
- [ ] **Opening year** (`since`). Unknown, so "since …" is hidden everywhere. Set it to show "Serving Parel since …" and the year in structured data.
- [ ] **Centre ID and authorisation.** The header shows the Aaple Sarkar + Maha e-Seva Kendra logo and the posters say "Aple Sarkar Kendra (CSC Center)". Confirm the owner holds that authorisation and set `centreId` (the footer then shows it). If not, remove the logo: delete `src/data/logo.json` and rebuild.
- [ ] **Aadhaar poster and the national emblem.** The sample Aadhaar card on that poster shows the State Emblem of India. The State Emblem of India (Prohibition of Improper Use) Act, 2005 does not allow a private business to use it. Ask the designer for a version without it, save it as `src/banners-src/aadhaar-services.webp` (or .png) and run `npm run banners && npm run build`.
- [ ] **Map coordinates** (`geo`) and the **Google review link** (`googleReviewUrl`) from the Google Business Profile.
- [ ] **Services.** The 29 services are the same set as before. The posters also advertise Aadhaar enrolment and updates, FSSAI food licences, the gap certificate and MahaDBT scholarship help, which have no service pages yet. Add them to `src/data/services.json` if the owner wants them listed.
- [ ] **Fees and processing times** per service (`fee`, `processingTime` in `services.json`). They show "Ask us" and "Varies" until they are filled in.
- [ ] **Caste Validity document list** needs checking.
- [ ] **Copy on the home and about pages**: "documents checked before filing", "updates on WhatsApp" and "clear about cost". Make sure the owner agrees these are true.
- [ ] **Domain email** (for example on Zoho Mail's free plan) once the domain is registered. Then set `email`.
- [ ] Real photos of the shop front and counter (optional). Add them as WebP files under 100 KB each, with `width`/`height` set.

## 3. Deploy (Cloudflare Workers, free)

The site runs as a Cloudflare **Worker** with static assets, named `matoshree-enterprises`. Its only code is the hidden visit counter (`worker/index.js`, see below); every page and file is served straight from `dist/`. `wrangler.jsonc` tells Cloudflare to serve `dist/`, to give unknown URLs `404.html`, and to serve `/about` from `about.html`. `_headers` (CSP, HSTS) and `_redirects` in `dist/` apply as they are. (Cloudflare Pages and Netlify can still serve `dist/`, but without the counter: it needs the Worker's Durable Object.)

1. Register the domain in the owner's name.
2. Cloudflare → Workers & Pages → Create → Import a repository → this repo. Build settings: build command `node build.mjs && node tools/check.mjs`; deploy command `npx wrangler deploy`; root directory `/`; build variable `NODE_VERSION` = `22`. If the checks fail, the deploy stops and the live site stays as it was.
3. Test on `matoshree-enterprises.<account>.workers.dev`: every Call and WhatsApp link on a real phone, the form, and the checklist share.
4. Add a custom domain: the apex, plus a redirect from `www` to the apex (Cloudflare redirect rule).
5. Search Console: verify through DNS, submit `https://<domain>/sitemap.xml`. Add the website link to the Google Business Profile.
6. Run PageSpeed Insights on the live URL (mobile and desktop).

### Hidden visit counter

Every page counts the visitor once per device per India day (midnight to midnight IST). Crawlers and link-preview bots are not counted. Nobody sees the numbers until they **tap or click the © line at the very bottom of any page twice quickly**: a line then appears under it, for example *Visitors: 1,234 in all · 23 today · 31 yesterday · counting since 11 Dec 2026*. It stays on that phone or computer (and that device stops counting itself); tap the © line twice again to hide it. Opening any page with `#visits` at the end of the address shows it too.

- How it works: `src/app.js` sends one `POST /api/hit` a day; `worker/index.js` keeps the totals in a Durable Object (SQLite storage, Workers Free plan: 100,000 requests a day, far more than this site needs). `GET /api/visits` returns the numbers as JSON.
- Privacy: no cookies and no personal data. Each day the server tells visitors apart by a hash of IP + browser + a random number the browser keeps, mixed with a random key that is deleted, together with all that day's hashes, when the next day starts. One IP address can add at most 40 new visitors a day, so nobody can inflate the count much. The privacy policy says this in plain words.
- Locally, `node serve.mjs` runs the same Worker code with the numbers in memory (they reset when the server stops).
- The GitHub Pages preview has no Worker, so there the © line does nothing and nothing is counted.
- Never edit or remove the `migrations` entry in `wrangler.jsonc`: it creates the counter's storage on the first deploy.

**Shareable preview (GitHub Pages):** every push to `main` runs `.github/workflows/pages.yml`. It builds and checks the site, then builds a preview with `PAGES_URL=https://<owner>.github.io/<repo>` and publishes it to the `gh-pages` branch. In that build all links carry the `/<repo>/` prefix, WhatsApp previews point at the preview, and every page is `noindex`. GitHub Pages ignores `_headers` and `_redirects`, so the CSP and security headers only apply on Cloudflare.

**Note:** the CSP pins the exact hash of the inline CSS. Always deploy the `dist/` that a single `node build.mjs` run produced. If you hand-edit CSS inside `dist/`, the browser will refuse to load it.

## 4. Layout

```
src/data/site.json       business details, hours, areas, banners (edit this)
src/data/services.json   29 services: names, Marathi names, documents, sections (edit this)
src/styles.css           all styles (inlined into each page; build.mjs adds each home banner's aspect ratio)
src/app.js               progressive enhancement (no innerHTML, so it is Trusted-Types safe)
src/deck.js, deck.css    home-page service card deck (separate hashed files, home page only)
src/static/              og.png, icons, favicon.ico (from tools/make-images.mjs)
src/brand/               logo-original.png; logo.png + logo-mark.png and src/static/logo/ + src/data/logo.json are generated by tools/make-logo.mjs
src/banners-src/         banner originals (PNG, JPEG or WebP); src/static/banners/ + src/data/banners.json are generated from them
build.mjs                generator → dist/
serve.mjs                local preview with the real headers, redirects and compression (and /api/… through worker/index.js)
worker/index.js          the hidden visit counter: Cloudflare Worker + Durable Object (the only server code)
wrangler.jsonc           Cloudflare config: dist/ as static assets, the Worker, the counter storage
tools/check.mjs          pre-launch checks
```
