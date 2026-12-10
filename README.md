# Matoshree Enterprises: website

A static, multi-page website for Matoshree Enterprises, an Aaple Sarkar Seva Kendra and CSC centre in Parel, Mumbai (Shop No. 5, Building No. 5, Parijat CHS, Jerbai Wadia Road, Bhoiwada, opposite Indian Cancer Society, 400012). It has no framework and no dependencies, and it makes no third-party requests on page load.

```
npm run build     # node build.mjs        → dist/
npm run check     # node tools/check.mjs  → SEO / a11y / contrast checks on dist/
npm run preview   # node serve.mjs 4321   → http://localhost:4321 (behaves like Cloudflare Pages)
npm run logo      # node tools/make-logo.mjs → src/brand/logo-original.png → header/footer WebP, trimmed PNG, "e" mark (needs Chrome/Edge)
npm run images    # node tools/make-images.mjs → og.png, icons, favicon.ico from the logo (needs Chrome/Edge)
npm run banners   # node tools/make-banners.mjs → src/banners-src/* → responsive WebP (needs Chrome/Edge)
```

**One source of truth:** every business detail (name, address, landmark, phone, WhatsApp, hours, areas served, banners) lives in `src/data/site.json`. Titles, copy, structured data, the card deck's crest and seal, the WhatsApp preview image and the manifest are all built from it. To change the business, edit that file and rebuild.

**Look:** the same landing-page design as the Tuljabhavani Enterprises site (github.com/sagargm2001-art/aaplesarkarsevamumbai, branch `feature/landing-pages`), with Matoshree's own details: "white, ink and gold" (white and cool light-grey surfaces, deep ink, antique gold as the one accent, green only for WhatsApp), Poppins on a fixed type scale, a floating glass navigation bar, a moving services bar and certificate cards with the centre's own "ME" crest. Light theme only.

**Logo:** the Maha e-Seva Kendra logo (the Aaple Sarkar part was removed on request, 2026-12-10) in the header, footer, app icons and the WhatsApp/Facebook preview image. The favicon uses only the tricolour "e" symbol, because the full logo can't be read at 16–48 px. If the owner has a file of the Matoshree "M" logo, put it in `src/brand/logo-original.png` and run `npm run logo && npm run images && npm run build`.

## 1. What's in it

- **135 pages** (the count follows `services.json`: 60 services at the last edit), all plain HTML: home, `/services`, one page per service, about, contact, feedback, privacy policy and terms of service in English, the same pages in Marathi under `/mr`, and one 404 page in both languages. The navigation bar links to the same page in the other language.
  - The templates in `build.mjs` keep both texts side by side, `T("English", "मराठी")`. Every place name, brand name and number comes from `site.json`: `address.locality` / `addressMr.locality` (Parel / परळ), `shortName` / `shortNameMr` (end of page titles, the card signature and seal), `monogram` (the "ME" crest), `areasServed` / `areasServedMr`, `landmark` / `addressMr.landmark`.
  - Service text in Marathi is in `src/data/services.mr.json`, keyed by slug, with its arrays lined up entry for entry with `services.json`.
- **Landing pages.** The home page and the service pages are built to one goal: a **WhatsApp message** asking for a free document check. They make only two promises: a **free document check** and **pay only when we start your application**.
  - **Home, top to bottom:** hero (headline, the two promises, the WhatsApp button, "Walk-in centre in Parel, Mumbai", open now status and three certificate cards) → why a check first → the service card deck → what you get → how it works → visit us → FAQ → final call to action.
  - **Service pages:** hero with three certificate cards (its own in front) → facts strip → full document checklist → benefits → a "Prefer a call back?" request form → related services.
- **Certificate cards.** One card design for the hero and the home deck, drawn in HTML and SVG: white paper, a double rule (ink outside, gold inside), gold corners, the "ME" crest in a gold wreath, the service name in both languages, the number of documents and the fee, a "Matoshree" signature and a gold "Checked · Matoshree" seal. The crest and seal are the centre's own marks, not government ones. The deck shows every service; tap a card to flip it to its document list. It is a coverflow on every screen (on phones the side cards peek in at the edges) and moves on by itself, one card about every 3 seconds while it is on screen. It waits while a card is turned over, the mouse is on the front card, keyboard focus is in it or a finger is on it, carries on 7 seconds after a move by hand, and has a Pause / Play button (remembered on the device). With reduced motion it still moves, but the cards fade from one to the next instead of sliding.
- **Interactive parts.** Every page works without JavaScript; the script only adds these features.
  - A moving services bar fixed at the top of every page, with a pause button.
  - The services desk (on `/services`) has category tabs and instant search in English, Marathi and transliterated keywords such as *jaat*, *utpanna* and *bhade*.
  - Each service page has a **document checklist**. Visitors tick what they have, see a progress bar and can share the list on WhatsApp or print it. Ticks are saved on the device only.
  - An "Open now / closes 9 pm" status, worked out in India time, with today highlighted in the hours table.
  - Request and enquiry forms. Without a backend (`site.json → requestEndpoint` is null) they open WhatsApp with the request written out; with one (see `tools/request-backend/SETUP.md`) the request arrives by itself.
  - Floating Call (ink) and WhatsApp (green) buttons, a larger-text toggle (A+), and short motion that turns into fades with reduced motion.
- **Trust numbers and reviews (off).** `site.json → stats` can show figures such as certificates issued, and `testimonials` real reviews. Both are empty, so those sections stay hidden. Add figures only from the centre's own records, and only real reviews given with permission.
- **Posters.** The owner's three posters are kept in `src/banners-src/` and `src/static/banners/`. The new design shows one of them, on the About page (`site.json → banners.about`); the home page has no poster row.
- **Security and speed:** `_headers` sets a strict CSP (hash-pinned styles, `script-src 'self'`, Trusted Types), HSTS, XFO, COOP, nosniff and Permissions-Policy. Poppins is self-hosted (`src/fonts/`, SIL Open Font License), icons are inline SVG (Phosphor, MIT), CSS is inlined, and the Google map loads only when someone taps "Show map here".
- **SEO:** a unique title and description on each page in both languages, hreflang links, ProfessionalService, Service, BreadcrumbList, ItemList and FAQ JSON-LD, an OG image for WhatsApp previews, sitemap, robots.txt and llms.txt. A "private facilitation centre, not a government office" notice, a privacy policy and terms of service.

## 2. Before launch: confirm with the owner

`node build.mjs` prints this list every time it runs.

- [ ] **Domain.** `matoshreeenterprises.in` is a placeholder. Register the domain (or choose another), set `url` in `site.json` and set `urlConfirmed: true`.
- [ ] **Opening hours.** Google shows "closes 9 PM". The opening time (10 am) and the closed day (Sunday) are guesses. Confirm them and set `hours.confirmed: true`, which also removes the "please call before visiting" note.
- [x] **Phone and WhatsApp.** 75064 64355 for both calls and WhatsApp (confirmed 2026-12-05). A second number, **99873 15856**, also takes calls and WhatsApp for document checklists: confirmed by the client on 2026-12-10 (`phone2Display`, `phone2E164`, `whatsapp2` in `site.json`; shown in the footer, menu, contact page, 404, privacy/terms and the structured data; the main WhatsApp button stays on 75064 64355). The Aadhaar poster text in `banners.json` still says 99873 15956: check the poster. The FSSAI poster still prints 70451 32313, and Google may list that number too: update the Google Business Profile to match.
- [ ] **Opening year** (`since`). Unknown, so "since …" is hidden everywhere. Set it to show "Serving Parel since …" and the year in structured data.
- [ ] **Centre ID and authorisation.** The header shows the Maha e-Seva Kendra logo (the Aaple Sarkar part was removed on request, 2026-12-10) and the posters say "Aple Sarkar Kendra (CSC Center)". Confirm the owner holds that authorisation and set `centreId` (the footer then shows it). If not, remove the logo: delete `src/data/logo.json` and rebuild.
- [ ] **Aadhaar poster and the national emblem** (only if the poster is shown again; the new design does not show it). The sample Aadhaar card on that poster shows the State Emblem of India. The State Emblem of India (Prohibition of Improper Use) Act, 2005 does not allow a private business to use it. Ask the designer for a version without it, save it as `src/banners-src/aadhaar-services.webp` (or .png) and run `npm run banners && npm run build`.
- [ ] **Marathi text.** Have a native speaker or the owner read the `/mr` pages once (`services.mr.json`, the Marathi strings in `build.mjs`, `nameMr`, `addressMr`, `areasServedMr`).
- [ ] **Request backend** (optional): `tools/request-backend/SETUP.md`, then set `requestEndpoint`.
- [ ] **Terms of service** (`/terms`): the owner should read it.
- [ ] **Map coordinates** (`geo`) and the **Google review link** (`googleReviewUrl`) from the Google Business Profile.
- [ ] **Services (client list of 2026-12-10).** 31 services were added from the client's WhatsApp list (citizen cards and utilities, business licences, loan application help, legal and property documents), so the site now lists 60. They have **no document list yet** (`documents: []`, `documentsNeedReview: true`): each page shows "Get the document checklist on WhatsApp" instead of a checklist, and cards/lists say "Checklist on WhatsApp". Ask the client for the real lists, fees and times, then fill `documents` (the page switches to the tick-list by itself). Loan pages are paperwork and application help only: no rates, no approval promises, no lender names. Service counts are derived from the data everywhere (EN and MR).
- [ ] **New Marathi copy needs a native-speaker check.** The Marathi for the 31 new services (`services.mr.json`), the new category names (नागरिक सेवा, कर्ज सहाय्य) and the client's tagline lines in the footer and Marathi home page were written for this update and have not been read by a native speaker.
- [ ] **Fees and processing times** per service (`fee`, `processingTime` in `services.json`). They show "Ask us" and "Varies" until they are filled in.
- [ ] **Caste Validity document list** needs checking.
- [ ] **Copy on the home and about pages**: "documents checked before filing", "updates on WhatsApp" and "clear about cost". Make sure the owner agrees these are true.
- [ ] **Domain email** (for example on Zoho Mail's free plan) once the domain is registered. Then set `email`.
- [ ] Real photos of the shop front and counter (optional). Add them as WebP files under 100 KB each, with `width`/`height` set.

## 3. Deploy (Cloudflare Pages, free)

1. Register the domain in the owner's name.
2. Cloudflare Pages → Create project → upload `dist/` (or connect a Git repo with build command `node build.mjs` and output directory `dist`). `_headers` and `_redirects` are picked up automatically, and Netlify reads the same files.
3. Test on `*.pages.dev`: every Call and WhatsApp link on a real phone, the form, and the checklist share.
4. Add a custom domain: the apex, plus a redirect from `www` to the apex (Cloudflare redirect rule).
5. Search Console: verify through DNS, submit `https://<domain>/sitemap.xml`. Add the website link to the Google Business Profile.
6. Run PageSpeed Insights on the live URL (mobile and desktop).

**Shareable preview (GitHub Pages):** every push to `main` runs `.github/workflows/pages.yml`. It builds and checks the site, then builds a preview with `PAGES_URL=https://<owner>.github.io/<repo>` and publishes it to the `gh-pages` branch. In that build all links carry the `/<repo>/` prefix, WhatsApp previews point at the preview, and every page is `noindex`. GitHub Pages ignores `_headers` and `_redirects`, so the CSP and security headers only apply on Cloudflare Pages or Netlify.

**Note:** the CSP pins the exact hash of the inline CSS. Always deploy the `dist/` that a single `node build.mjs` run produced. If you hand-edit CSS inside `dist/`, the browser will refuse to load it.

## 4. Layout

```
src/data/site.json       business details, hours, areas, banners (edit this)
src/data/services.json   60 services: names, Marathi names, documents, sections (edit this)
src/data/services.mr.json Marathi service text, keyed by slug
src/styles.css           all styles and design tokens (inlined into each page)
src/icons.mjs            Phosphor icons used by the inline sprite
src/fonts/               Poppins 400/500/600, Latin and Devanagari
src/app.js               progressive enhancement (no innerHTML, so it is Trusted-Types safe)
src/deck.js, deck.css    home-page certificate card deck (separate hashed files, home page only)
src/static/              og.png, icons, favicon.ico (from tools/make-images.mjs)
src/brand/               logo-original.png; logo.png + logo-mark.png and src/static/logo/ + src/data/logo.json are generated by tools/make-logo.mjs
src/banners-src/         banner originals (PNG, JPEG or WebP); src/static/banners/ + src/data/banners.json are generated from them
build.mjs                generator → dist/
serve.mjs                local preview with the real headers, redirects and compression
tools/check.mjs          pre-launch checks (SEO, links, CSP, colour contrast)
tools/request-backend/   optional Google Apps Script backend for the request forms
```
