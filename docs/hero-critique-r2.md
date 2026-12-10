# Hero critique, round 2: D (service board) vs E (seva directory)

Critic, 2026-12-11. Worktree `/home/claude/me-heroes` (branch `heroes`). Spec: `docs/hero-directions.md` (§0, R2.0, D, E).
Method: Python Playwright with `/usr/bin/google-chrome`. Screens at 360×800, 768×1024 and 1440×900, plus full 360 pages. States covered: default, search (`pan`, `jaat`, `gst`), `?s=pan-card`, `?s=gst-registration`, `?s=home-loan-assistance`, `?s=aadhaar-update-correction`, Marathi, JS off, reduced motion and keyboard. I looked at every PNG myself. Screenshots are in `/tmp/crit/shots/` and raw results in `/tmp/crit/r1.json` and `r2.json`.

## Verdict

| | D · Service board | E · Seva directory |
|---|---|---|
| Anti-slop score (PASS < 30) | **5 · PASS** | **20 · PASS** |
| Show what we have | **Strong.** All 60 rows are on the page; one tap opens a service with WhatsApp in view | **Medium.** First screen shows 7 category tiles and no service names; WhatsApp lands below the fold every time |
| Trust at 360, first screen | **Strong** (8 signals) | **Weak** (4 signals, no number or address in digits) |
| Modern / civic feel | Civic, confident, distinctive. Reads as "a counter board" | Calm and orderly, but softer and more template-like (cards inside cards) |
| Budgets | Fonts 118.4 KB ✓ · 0 console errors ✓ · overflow at 320/360 ✓ | Fonts 112.2 KB ✓ · 0 console errors ✓ · overflow at 320/360 ✓ |
| Result | **FIX (small)**: no budget failures, but the board starts at y≈505 on a 360 screen | **FIX**: the detail's primary CTA is below the fold and the dock WhatsApp drops the service |

**Recommendation: build on D and merge in five things from E** (details at the end).

---

## Shared checks (both concepts)

| Check | D | E |
|---|---|---|
| Overflow 320 / 360 (`overflow.py`) | ok / ok | ok / ok |
| Console errors (all states) | 0 | 0 |
| Fonts requested (EN landing; MR adds nothing) | khand-Medium-latin 14,452 + mukta-Regular-latin 18,856 + khand-Medium-deva 85,092 = **118,400 B** | hind-Medium-latin 16,540 + tiro-mr-Regular-deva 95,644 = **112,184 B** |
| WhatsApp targets | Every service link goes to `917506464355` and names the service. "Line busy" goes to `919987315856` with the same text. The loan suffix (`d.js:270`) and the "Aadhaar update help" wording are correct | Same (`e.js:82`, `e.js:157`) |
| Both numbers visible | Yes (ticket at 360; window at 1440) | Only in the rail (y≈1440 at 360) and the no-JS footer |
| 9892920688 / 15956 / 7045132313 shown as contact | None in text or links. The FSSAI poster image prints 70451 32313, and the caption "Call or WhatsApp only the numbers above" is present ✓ | Same ✓ |
| "Not a government office" visible at 360 | y 147–164 ✓ (small: 13px muted) | y 81–144 ✓ (bigger, teal rule) |
| Owner slots (shop photo, centre ID, since, reviews) | Render nothing ✓ | Render nothing ✓ |
| Hours rule | Shows "Hours are being confirmed…" and makes no open-now claim ✓ | ✓ (short form in the dock) |
| No-JS: 60 service links + WhatsApp + both numbers | 60 service links, 62 WA links to 75064 64355 and 2 to 99873 15856, both `tel:` links ✓. **But** the service links are root-absolute (`/services/…`), the Aadhaar label is wrong and the loan line is missing (see D fix 4) | 60 service links, 61 WA links (all to 75064 64355), both `tel:` links ✓. **But** there is no directions link and no WhatsApp on 99873 15856 (E fix 5) |
| Reduced motion | No animations or transitions fired; `scroll-behavior: auto` ✓ (with motion on: the count flip only) | No WAAPI calls ✓ (with motion on: 7 FLIP/detail animations) |
| Search ranking | `pan` → PAN Card first ✓; `jaat` → Caste, Caste Validity ✓; `gst` → GST ✓ (2 results). `pan` also returns both Income Certificates, which is noise | Same results |
| Keyboard (1440) | Tab ×5 to search (skip, EN, मराठी, A+, search) → type → ↓ → Enter (focus lands on the detail h3) → Tab ×2 to WhatsApp. **16 keys.** `/` focuses search ✓. Esc returns focus to the row ✓. Focus ring is 3px solid | Tab ×5 to search → type → ↓ → Enter (h3) → Tab to WhatsApp (the "Ask the fee" link comes first). **15 keys.** `/` ✓. **Esc drops focus to `<body>`** ✗ (E fix 3) |
| Tap targets < 44px | EN/मराठी buttons are 40–42px wide (height 44) | "Get directions" is 107×42 |

### Time to target: 6 personas at 360 (taps + keystrokes from landing to a pre-filled WhatsApp tap)

Search path = tap the field + the fewest characters that rank the target first + tap the row + tap WhatsApp. "Scroll" means the WhatsApp button is not on screen after the row opens.

| Persona → service | Fewest chars (query) | D: actions | E: actions | D browse, no typing | E browse, no typing |
|---|---|---|---|---|---|
| Student → Caste Certificate | 1 (`c`aste), 2 (`ja`at / `ja`ti) | **4** (WA at y 313) | 4 **+ scroll** (WA at y 1409) | scroll ~830px → row → WA = 2 taps | tile → row → scroll → WA = 3 taps |
| Senior → Digital Life Certificate | 3 (`lif`), 2 (`ha`yat), 3 (`jee`van) | **6** | 6 + scroll (y 1013) | scroll ~1400px, 2 taps · with Senior filter: 3 taps | 3 taps + scroll |
| Shopkeeper → Gumasta | 1 (`g`umasta), 3 (`sho`p act) | **4** | 4 + scroll (y 1169) | scroll ~2180px, 2 taps · with Shop filter: 3 taps | 3 taps + scroll |
| Tenant → Leave & Licence | 4 (`rent`), 1 (`l`eave) | **7** | 7 + scroll (y 1189) | scroll ~3565px, 2 taps · with Property filter: 3 taps + short scroll | 3 taps + scroll |
| Loan seeker → Home Loan | 2 (`lo`an, `ho`me loan) | **5** | 5 + scroll (y 1076) | scroll ~3065px, 2 taps · with Loan filter: 3 taps | 3 taps + scroll |
| Aadhaar update | 3 (`aad`, `aad`har), 2 (`ad`har) | **5–6** | 5–6 + scroll (y 934) | scroll ~1510px, 2 taps · with ID filter: 3 taps | 3 taps + scroll |

D wins every persona by one scroll, because its detail puts the CTA first. E's detail runs docs → fee → CTA, and on mobile its fixed dock covers the last ~120px. E's dock WhatsApp also sends the **generic** message, which loses the service.

---

## D · Service board

**Anti-slop: 5 / 100 (PASS).**
- +5 for template section order in the counter window: "How it works / What it costs / Your privacy" with numbered circles is a standard trust stack. Otherwise clean.
- The display face is Khand, condensed and signboard-like, chosen for this direction.
- There is no gradient and no card soup.
- The amber has one job (pickable service, primary CTA).
- Icons are only the functional WhatsApp and phone glyphs.

**Fit: yes.** It literally shows the whole catalogue as one readable board, which is what Sagar asked for. The dark board is the only dark hero in the set and reads as a Parel street object, not a portal. It looks civic without borrowing any mark of the state.

**Show what we have.** All 60 rows are grouped and each shows a paper count ("14 papers" / "list on WhatsApp"), which is itself a trust cue. Any row opens in one tap. At 360, though, only **one** row is on the first screen: the board starts at y≈505, under the ticket. At 1440, 11 of 60 rows are in view; the spec asked for 3 columns of ~32px rows with all 60 in view.

**Trust signals on the 360 first screen** (from screenshots and DOM):
1. Not-a-government-office line, y 147 (small, muted).
2. Landmark "Opposite Indian Cancer Society", y≈205.
3. Full address, y 225–275.
4. Get directions, y 292.
5. Hours rule line, y 324.
6. WhatsApp 75064 64355 (amber, with the number in the label), y 400.
7. Call button.
8. "Line busy? 99873 15856" with WhatsApp and Call, y 455.

The H1 adds the "free check on WhatsApp" promise. **Missing above the fold:** the logo (the header uses `mark-144`, the swirl without "महा"), languages (`.ticket__b` is hidden below 48rem), and the process, fee rule, privacy and posters, which are at y≈5400–6200 after all 60 rows.

**Fixes (smallest first):**
1. **Marathi counts render in Latin digits.** The DOM holds "६०" but Khand draws "60" for the board count and the tab counts. `d/d.css:75` sets `font-variant-numeric: tabular-nums` on `.count`, and Khand's Devanagari digit path falls back. Fix: `html[data-lang=mr] .count, html[data-lang=mr] .tab small { font-family: var(--f-body); font-variant-numeric: normal }`. Rows already show "७ कागदपत्रे" correctly.
2. **Get the board onto the 360 first screen.**
   - In `d/d.css:48–52` (<48rem), hide the full-address `<span lang="en">` line in `.ticket__a` (`d.html:33`) and keep the landmark, Get directions and hours. Show the full address in the window.
   - In `d/d.css:64–65`, put `.busy` on one line.
   - Move the search above the ticket: render `.bh` before `.ticket` at <64rem, so the order is search → compact ticket → board.
   - Target: search at y≈170, with at least 3 rows visible above 800.
3. **Trust that is buried at 360.** Under `.notice` (`d.html:28`), add one static line at <64rem: "Free check on WhatsApp → visit once → we follow up · Fee: govt fee + our charge, told before we start". Swap the header mark for the full logo (`d.html:17`, `logo-240.webp`, as E does), so the Maha e-Seva logo is on the first screen.
4. **No-JS fallback** (`d.html:45–51`):
   - The service links are root-absolute (`/services/…`) and will 404 under the GitHub Pages `/<repo>/<branch>/` preview. Use relative `../../services/…` like E, or prefix with `base`.
   - The Aadhaar row says "Aadhaar Card Update & Correction", which breaks §0. Use "Aadhaar update help".
   - The Loans group (`d.html:48`) has no "not a bank or lender" line.
   - Hide the EN/मराठी and A+ buttons until `.js` (`d.html:19–23`), because they do nothing without JS.
5. **1440 board density and detail clipping.**
   - `d/d.css:179` uses `.rows{grid-template-columns:1fr 1fr}`. At ≥64rem, use 3 columns with ~40px rows and the Marathi line inline, so all of Certificates plus Citizen fit, closer to the spec's "all 60 in view".
   - With a detail open, the window's detail scroll box (`d/d.css:196–199`) hides the fee text and the "Ask the fee" button behind the trust footer with no scroll cue (see `d-s-pan-card-1440.png`: "told before we start" is cut). Give `.window.has-detail .trust` a `max-height` and let the page scroll, or drop the fee chip into the CTA row.

---

## E · Seva directory

**Anti-slop: 20 / 100 (PASS).**
- +10 card-wrapped everything. Tiles are cards. The rail is a card holding number cards. Result rows sit in a bordered box. In the detail, the "Bring these" box is a card inside a tinted tile card (`e-s-pan-card-1440.png`).
- +5 generic icon as decoration: the Material "chat" bubble stands in for WhatsApp and sits alone on the "Not listed?" tile (`e.js:18–20`, `e.js:192`).
- +5 half-hit on the display face: Hind Medium as the H1 face reads as a neutral UI sans. Tiro Devanagari Marathi does carry the identity, so this is not the full +15.
- What is good: the Devanagari initials are a real typographic idea, the Maha red comes from the logo, and the "Not listed? Ask us" tile is honest.

**Fit: partly.** It shows the categories, not the services: no service name is visible on the first screen at any width until you search or tap a tile, so it is one step further from "SHOWING what we have". At 1440 the tiles are almost equal in width (`e/e.css:211`, where `flex: calc(var(--n)+7)` flattens 19 vs 2), so the "width follows count" idea does not read. The thumb index duplicates the tiles beside them when no tile is open.

**Show what we have.** Search sits at y≈220 on the 360 first screen, which is better than D. Category counts and audience counts ("Student or parent 7") are useful. But every detail on mobile needs a scroll to reach the primary CTA (see the persona table).

**Trust signals on the 360 first screen:**
1. Not-a-government-office line, y 81 (prominent).
2. Full logo with "महा", y≈40.
3. Marathi business name, y≈62.
4. Dock: "Hours being confirmed · call first", Directions, Call and WhatsApp, fixed at the bottom.

**Missing:** both numbers in digits, address and landmark, languages, the free-check promise, process, fee and posters. All of these are in the rail at y≈970–2200.

**Fixes:**
1. **CTA-first detail.** In `e.js:139–159`, move the `.d-act` block (primary WhatsApp, Call, line busy) to directly after `.d-sum`, before `.d-docs` and the fee. This takes the WhatsApp button from y 934–1409 to roughly y 550 on 360.
2. **Service-aware dock.** `e.js:318–325` always uses `msg("generic")`. When `S.s` is set, re-render the dock with `msg("primary", SV[S.s])` and the label "WhatsApp 75064 64355" (call `renderDock()` from `openDetail`/`closeDetail`). The digits then become visible on the first screen.
3. **Esc loses focus.** In `e.js:357`, `closeDetail` calls `history.back()`. The popstate handler (`e.js:430`) re-renders without restoring focus, so focus falls to `<body>`. In popstate, after `render`, focus `.row[data-slug=lastTrigger]`.
4. **Address on the first screen.** Under `.notice` (`e.html:27`), add one line: "Opp. Indian Cancer Society, Parel · Get directions ↗". On mobile, drop the rail's duplicate logo, name and notice (`e.js:273–277`), because the header already has them.
5. **No-JS rail** (`e.html:118–124`): add the directions link, `wa.me` on 99873 15856, and "We speak मराठी · हिंदी · English". R2.0 says the static trust block includes directions. Also hide the language buttons until `.js` (`e.html:22–25`).

---

## Recommendation: D, with five pieces taken from E

Keep D's metaphor, palette (indicator black + signal amber), type (Khand + Mukta), board of rows with paper counts, CTA-first detail, the counter window at ≥1024 that collapses to a 3-line trust footer, and the ticket with both numbers.

Take from E:
1. **Search first at 360.** Put E's order (notice → H1 → search) above D's ticket, then a compacted ticket (D fix 2).
2. **The full Maha e-Seva logo and the Marathi business name in the header** (E `e.html:19–20`), in place of D's swirl-only mark.
3. **A sticky bottom dock below 1024px,** but service-aware. When a row is open it carries that service's message and shows "WhatsApp 75064 64355 · Call". This keeps the numbers on screen after the ticket scrolls away on D's long board.
4. **A permanent "Not in our list? Ask us on WhatsApp" row** at the end of the board and under each search result list. In D it only appears when there are zero results; E gives it a permanent tile.
5. **E's no-JS details:** relative service URLs, the "Aadhaar update help" label, the loan line in the Loans group, and audience chips with counts ("Student or parent 7").

Leave out E's tiles (an extra tap, and no services visible), the rail-inside-card nesting, and the thumb index.

With those changes the merged hero keeps D's 4–7 action path with no scrolls for every persona, and it puts the numbers, landmark, logo and the not-a-government line on the 360 first screen.
