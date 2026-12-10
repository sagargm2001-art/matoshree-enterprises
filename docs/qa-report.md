# QA report: Sunrise rebuild

Branch `sunrise` @ `31c3687` · reviewed 2026-12-10 by the critic agent (I did not build this).
Screenshots: `/home/claude/shots/qa2/` (360 / 768 / 1440, plus a 360 full-page shot for each page, the no-JS home and the concept for comparison).
Scope: `/`, `/services`, `/services/income-certificate-document-education`, `/contact`, `/about`, `/feedback`, `/404`.

## Verdict: FIX FIRST

All the functional features work: no JS, keyboard, reduced motion, WhatsApp number and service name, no stale number. Two small defects break the "works at 360px" and "44px tap target" rules, and one breaks WCAG 2.2.2 on phones. Each fix is a one-line CSS change. Then it is ready for review.

## Checks

| # | Check | Result | Notes |
|---|---|---|---|
| 1 | `node build.mjs` | PASS | 36 pages, CSS 37.1 KB inline, JS 16.6 KB. Prints only the known pre-launch list (README §2). |
| 2 | `node tools/check.mjs` | PASS | "All checks passed". Every contrast pair is ≥ 5.17:1. |
| 3 | No `9892920688` / `98929 20688` in `dist/` | PASS | grep found 0 matches. |
| 4 | No console errors from our code | PASS | 0 errors across 7 pages × 3 widths. (accounts.google.com requests were blocked by the proxy and produced no console errors.) |
| 5 | Home with JS off | PASS (with one defect) | The 29 services become a plain list of links (2 columns on desktop). "WhatsApp us" and "Call" show under the H1, and the FABs are visible. Defect D3: the list links are 39 px tall. |
| 6 | Reduced motion | PASS | The token stays on 01 for 8 s, no Web Animations run, the ring transforms are identity and the Play button is hidden. |
| 7 | Autoplay with normal motion | PASS (desktop) / FAIL (phone) | It advances every 3.4 s (01 → 03 in 8 s). Desktop has a Pause button, but at ≤ 859 px that button is hidden (D2). |
| 8 | Keyboard | PASS | Tab order: skip link → brand → 4 nav links → Call us → WhatsApp us → Call → wheel (10th stop). ←/→/↑/↓ change the token (01→02→03→04→03→02) and focus follows the active ray. |
| 9 | Token WhatsApp link | PASS | `https://wa.me/917506464355?text=Hello Matoshree Enterprises, I need help with Caste Certificate. Please tell me the documents and fee.` The link updates with every token. |
| 10 | 360 px overflow (`scrollWidth > 360`) | FAIL on 2 pages | `/` = 363 and `/contact` = 363 (D1). `/services`, the service page, `/about`, `/feedback` and `/404` = 360. All pages are fine at 768 and 1440. |
| 11 | One `<h1>`, `<main id="main">`, skip link | PASS | Checked on every page I tested. |
| 12 | README §1 features | PASS (spot-checked) | Spot-checked: finder with instant search, card deck (chips, arrows, flip, shuffle, counter), open/closed status with today highlighted, enquiry form → WhatsApp, Call/WhatsApp FABs (hidden while the sun hero is on screen, shown after it), A+ toggle, map facade, private-centre notice, FAQ. |
| 13 | Lighthouse / axe | NOT RUN | This repo has no `npm run qa`. Run PageSpeed Insights on the preview URL (README §3.6). |

## Defects (ranked)

**D1. Horizontal overflow at 360 px on `/` and `/contact` (major: breaks the "works at 360px" rule; the page can be dragged sideways on a phone).**
`src/styles.css:284`: `.map{aspect-ratio:4/3; min-height:260px; …}`. Below about 375 px the box's height sets its width through the aspect ratio, so it renders 346.7 px wide in a 328 px column (right edge at 363). It also happens at 320 px and with JS off. `min-width:0` does not fix it. I checked this fix in the browser (scrollWidth comes back to 360 and 320):
```css
@media (max-width:400px){.map{aspect-ratio:auto}}
```
Or drop `aspect-ratio` and keep `min-height:260px`.

**D2. On phones and tablets the auto-advancing token has no pause control (WCAG 2.2.2; also a conversion risk).**
`src/sunrise.css:168`: `.sun .stickers,.sun-bar .nb{display: none;}` hides the Play/Pause button along with the arrows at ≤ 859 px. On touch, the hover pause (`src/sunrise.js:312-314`) never fires, so the token changes every 3.4 s while someone reads it, and it can change just before they tap "Get it done". Fix: hide only the arrows, `.sun-bar .nb:not(.play){display:none}`. Or also stop autoplay on the first touch anywhere in the hero: `root.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") stopAuto(); }, { once: true })` near `src/sunrise.js:316`.

**D3. Tap targets under 44 px.**
- The token's "Checklist" link is 81 × 21 px (`src/sunrise.css:99`, `.sun .tk-link`). Fix: add `min-height:44px` there. The underline is a border-bottom and stays at the bottom of the box.
- With JS off, the service links on home are about 39 px tall (`src/sunrise.css:242`, in the `@media (scripting:none)` block). Fix: add `min-height:44px;align-items:center;padding:8px 14px` to `.sun .arc-link`.
- The top-bar phone and WhatsApp links on inner pages are 40 px tall (minor). Fix: add `min-height:44px` to the top-bar links in `src/styles.css`.

**D4. Below 860 px the token's main CTA loses its WhatsApp icon (minor: a regression against the concept).**
`src/sunrise.css:252`: `.sun .tk-acts .btn i{display:none}`. The concept keeps the icon. At 360 and 768 the first screen then has no visible sign of WhatsApp, though WhatsApp is the primary CTA. Fix: delete that rule, and if space is tight use `padding:0 14px; gap:6px` instead.

**D5. Inner-page breadcrumbs are misaligned (cosmetic, every inner page).**
`src/styles.css:320-322`: the link has `padding:10px 0`, but the current crumb has no padding, so "Services" sits about 10 px higher than "Home ›" (visible in `services-d.png`, `contact-d.png` and `feedback-t.png`). Fix: `.crumbs ol{align-items:center}`.

**Not defects (concept-faithful, per `docs/decisions.md`):**
- At ≤ 859 px the home header has no nav links or menu, only the call button, and the hero hides "WhatsApp us / Call". The concept does the same (`docs/concept-sunrise/sunrise.css:183,189`). The token's "Get it done" button carries the WhatsApp action. Note for Sagar: on a phone, home → About/Contact is reachable only from the footer.
- At 1440 the "Government Scheme Services" ray label runs behind "PAPERWORK," as the wheel turns. This is part of the fan design.

## Anti-slop score (excluding the home first screen)

**15 / 100: PASS.**
- +10 card-wrapped everything: "Why people come to us" (4 icon + title + text cards), "How it works" (4 step cards), FAQ, visit panels. The ink outlines and offset shadows are the Sunrise look, and the numbered steps vary the rhythm, so this is a mild hit.
- +5 generic line icons as decoration on the reason cards and panel headings.
- No gradient blob, no buzzwords, no uniform fade-up, and the section order follows visitor questions (need → services → how → why → visit → FAQ).

**Fit: yes.** Every page has the primary CTA (WhatsApp, pre-filled per service) and Call one tap away. The Sunrise palette and type carry across all the pages I checked.

## What Sagar should check on a real phone (Android Chrome, mid-range, mobile data)

1. **Home, first screen:** swipe the sun and the token. The page should not scroll sideways or jump. After D2 is fixed, check that Pause is visible and that touching the wheel stops autoplay.
2. Tap "Get it done" on two different tokens. Each WhatsApp chat should open with **75064 64355** and the right service name.
3. Display type: the condensed stack (Bahnschrift / DIN Condensed / Roboto Condensed / Arial Narrow) may not exist on Android and will fall back to plain Roboto. Check that "PAPERWORK, SORTED." still wraps well and the "sorted." stamp isn't clipped.
4. Devanagari: check the Marathi names on the token, the deck cards and the service pages for clipped matras.
5. Every `tel:` and WhatsApp link on `/contact`, plus the enquiry form → WhatsApp. The FABs should slide away while you type.
6. The FABs should appear only after you scroll past the sun hero, and should not cover the form inputs or the footer address.
7. "Show map here" should load the Google map only after the tap.
8. Turn on Android "Remove animations": the wheel should not spin and the token should not auto-advance.

## Fixed (follow-up)

- D1: `.map` gets `aspect-ratio:auto` at ≤400px and `max-width:100%`. scrollWidth is 360 on `/`, `/contact`, `/services`, `/about` at 360px.
- D2: only the arrows are hidden on phones; the Pause/Play button stays visible (46px).
- D3: `.tk-link` and the no-JS `.arc-link` are ≥44px; top-bar links are 44px.
- D4: the WhatsApp icon on "Get it done" is back at ≤859px; the button stays on one line at 360px.
- D5: `.crumbs ol{align-items:center}`.
- D4 revised: WhatsApp icon on 'Get it done' stays hidden ≤859px (as in the concept); with it, 'Checklist' overflowed the token at 360px.
