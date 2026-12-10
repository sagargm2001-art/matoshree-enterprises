# Hero critique: Matoshree Enterprises, hero-2026 concepts A / B / C

Reviewed 2026-12-10 · worktree `heroes` · served from `dist/concepts/hero-2026/` (it matches `src/` apart from a stale `dist/concepts/hero-2026/a/index.html`).
Brief: Sagar wants a hero that is "modern, gov-like, interactive, so that leads come from the different end users". Each concept is also judged against its own direction in `docs/hero-directions.md`.
Method: Python Playwright (Chrome) at 360×800, 768×1024 and 1440×900. Each concept was captured in its default state and one key interaction state. I also checked keyboard-only use, reduced motion, JS disabled and the Marathi toggle, decoded every WhatsApp link, scanned for forbidden numbers, checked overflow at 320 and 360, and read the console. Screenshots are in `/tmp/critic/shots/`.

## Shared results (all three)

| check | A | B | C |
|---|---|---|---|
| Console errors (all states) | none | none | none |
| Overflow at 320 / 360 | ok / ok | ok / ok | ok / ok |
| Not-a-government-office line in the first screen at 360 | yes (y 90–137) | yes (y 122–136) | yes (y 135–181) |
| No emblem, gov header or tricolour | yes | yes | yes |
| `9892920688` / `15956` anywhere | none | none | none |
| Both numbers visible | yes | yes with JS; **no without JS** | yes |
| Every `wa.me` link goes to 917506464355 or 919987315856 (C's send-to-self uses `wa.me/?text`) | yes | yes | yes |
| Message includes the chosen service | yes (panel and per service) | yes (service + purpose + urgency) | yes (one line per service + have/need) |
| Name line only when a name is typed | yes | yes | yes |
| Pre-filled WhatsApp link in the first screen at 360 | sticky FAB (generic until a line is picked, then line-specific) | **none** | **none** (the empty-state button is dead, see C) |
| Reduced motion | trail drawn without animation | slide and stamp animations off (b.css:158-160) | tick and highlight instant |
| Without JS | usable: static lists plus one generic WhatsApp link | **dead end** | partial: generic WhatsApp link, but a dead form appears |
| Marathi toggle | full, chips flip their script order | full | full (document names stay English; the data has no Marathi for them) |

**Budget failure (all three): fonts.** The direction budget is ≤120 KB of hero fonts per concept, as woff2 subsets. Measured on load at 360:

| concept | fonts loaded | total |
|---|---|---|
| A | anek-var.woff 347 KB + 3 × Mukta | **866 KB** |
| B | Tiro 169 KB + 3 × Mukta | **688 KB** |
| C | 3 × Khand + 3 × Hind | **747 KB** |

All files are full `.woff` (`src/concepts/hero-2026/fonts/`), not subset woff2. Subsetting to Latin + Devanagari as woff2 and cutting the weights (A: one Mukta weight + Anek, with the `wdth`/`wght` instances it actually uses; B: Tiro + Mukta 400/600; C: Khand 700 + Hind 400/600) should bring each concept to roughly 100–150 KB. Until then, every concept's verdict is FIX, whatever its slop score.

Shared copy note: all three hard-code "महा ई-सेवा केंद्र / Maha e-Seva Kendra" as the brand subline, in the HTML and in `c/c.js:240`. `site.json` `_toConfirm` still lists centre authorisation as open. Take the descriptor from data, and keep the "Aaple Sarkar / Maha e-Seva" wording out of the hero until the owner confirms it.

---

## A · Follow your line (audience switcher)

**Anti-slop score: 15 / 100: PASS (< 30)**
- +10 for card-wrapped everything. At 1440 the hero is seven white rounded chip cards, one white rounded panel card, and a dark "board" pill inside it. In the default state the panel repeats the six lines as a directory list, so the same six items appear twice side by side (`a.js:94-99`).
- +5 for a quasi-generic H1. Anek's `wdth` axis is never used (no `font-variation-settings` anywhere in `a.css`). "Who is this for?" therefore renders as ordinary heavy grotesque, not the wide signboard face the direction specifies, and at 1440 it breaks into two lines ("Who is / this for?") with a large void under it.
- Not hits: the palette has a job (six coded lines), there is no gradient, the copy is in the visitor's words, the motion has a job, and there are no stock images.

**Lead-generation strength: best of the three for "leads from different end users".**
- **Cold visitor:** the FAB is a one-tap generic WhatsApp link.
- **Picks a line:** after one tap the FAB and panel carry a line-specific message, so two taps reach WhatsApp. A specific service is two taps plus a scroll.
- **Deep link (`?for=senior`):** works. It opens with the line selected, the FAB is tinted plum, and the FAB is one tap to a senior-specific message.
- **Keyboard:** the roving tablist works (one tab stop, arrows, Enter). After selecting, the first service-specific WhatsApp link is two Tabs away.
- **Loan line:** carries the disclaimer in both the UI and the message.

Weak points:
- At 360 the panel sits below the six chips. Selecting a chip only recolours a border and the FAB, and the services, documents and CTA are about 600px further down. Visitors get little sign that anything happened.
- The English message is ungrammatical for four of six lines, because it is built from the chip label. Verified output:
  - "I'm a property or legal papers."
  - "I'm a aadhaar, pan, id & bills."
  - "I'm a shop or business."
  - "I'm a senior citizen or family."

**Modern / civic feel: partly.**
- At 360 and 768 the colour-coded chips with codes (S, 60+, B…) read as civic wayfinding and look good.
- At 1440 it looks plain: grey ground, white boxes and a big black headline. The signature "line" is a short black horizontal bar plus a black vertical rule laid over the panel's plum left border. It is not the line colour and does not run to the CTA, so "follow your line" doesn't read.
- The **top notice strip is misaligned** at 768 and 1440. Its text starts at x=40 while the logo, hero and panel start at x=136.
- The "Something else" chip falls below the fold at 1440×900 and is under the FAB at 360.

**Fixes (most important first)**
1. **Write per-audience message phrases** (`a.js:42`, `a.js:44`). Add a `who` map instead of `a.en.toLowerCase()`, for example:
   - student: "a student / parent"
   - senior: "calling for a senior citizen"
   - business: "I run a shop or business"
   - property: "I need help with property / legal papers"
   - id: "I need help with Aadhaar, PAN, ID or a bill"

   Mirror it in Marathi (`a.mr` gives "मी मालमत्ता / कायदेशीर आहे"). The Marathi also needs the "प्रमाणपत्रासाठी" joins (currently "जात प्रमाणपत्र साठी"). Native review is already an open item.
2. **Give feedback on mobile after a pick** (`a.js:174-181`, `pick()`). Below 64rem, call `panel.scrollIntoView({block:'start', behavior: reduced ? 'auto' : 'smooth'})` and focus the panel heading. Also add `.chip` `scroll-margin`, and reserve FAB space under the last chip (`a.css:116`; the body already has `padding-bottom:5rem`, but the FAB overlaps the 7th chip in the first screen).
3. **Make the line real at 1440** (`a.js:161-171`, `a.css:132`):
   - Set `svg.dataset.line = st.key` so `--c` resolves to the line colour.
   - Draw the path chip → gutter → along the panel top → down to the `.btn` CTA, instead of over the existing `border-left`.
   - Then drop the panel's `border-left` (`a.css:58`) on desktop, so the drawn line is the border.
4. **Fix the notice strip alignment** (`a.css:36-37`). `.notice p{margin:0}` cancels `.notice>*{margin-inline:auto}`. Change it to `margin-block:0`, so the notice and phone numbers align with the 78rem column.
5. **Fix desktop plainness** (`a.css:42`; the font is declared at `a.css:2`):
   - Use the direction's type: `font-variation-settings:"wdth" 112` on the H1 and `"wdth" 80` on chip labels and counts. Size the H1 with `clamp(2.25rem, 5vw, 4rem)`, so it sits on one line in the 5fr column.
   - In the idle state, replace the duplicate directory (`a.js:94-99`) with the "pick a line" prompt, the hours board and the CTA only.
   - No-JS: the per-line `:target` panels with their own `wa.me` hrefs from the direction are not built (`a.html:38` has one generic CTA). Add them when you port to the real build.

---

## B · Three-question form (wizard)

**Anti-slop score: 5 / 100: PASS**
- +5 for the counterfoil and "Your answers" box: a plain bordered card that at 360 is mostly empty until you answer.
- Otherwise clean. The bilingual form is the interface, the violet comes from the stamp pad, Tiro is the serif display face, and the custom stamp appears at the one moment that matters.
- It deviates from the direction by using Mukta, not Poppins, for body text. That is the better choice; the only cost is fonts.

**Lead-generation strength: highest lead quality, slowest path.**
- **Cold visitor:** three answers (three taps, auto-advance on pointer), then a scroll of about one screen at 360 to reach "Send for a free check on WhatsApp", which sits at about y 950. That is 4 taps + 1 scroll. The message has the service, purpose and urgency ("I need Caste Validity Certificate for college admission or scholarship. I need it this week."), which is the most useful lead for the owner.
- **Deep links:** `?need=` jumps to the result (1 tap + scroll). `?for=senior` opens directly on Q2 with the senior list. Both were verified.
- **Before the end:** there is **no pre-filled WhatsApp link** in the first screen at any width. The only WhatsApp links are the generic number links in the counterfoil, which sit below the fold at 360.
- **Keyboard:** native radios work well:
  - Arrows choose an option and Enter advances.
  - Focus moves to each legend, then to the result H2.
  - The CTA is three Tabs from the result.
  - Back and history work.
- **Unsure / other path:** produces "I need papers for something else but I'm not sure which certificate", which reads awkwardly.

**Modern / civic feel: yes, the most "gov-like" of the three without impersonation.**
- The numbered form, progress dots and "For office use" box read as civic paperwork. Calm and trustworthy.
- At 1440 it is restrained but reads like a well-set form.
- At 768 the options grid runs about 20px past the right edge of the header column (`b.css:148`).

**Fixes**
1. **Build a no-JS fallback** (`b.html:64-66`). Right now there is a "This form needs JavaScript" dead end, an empty counterfoil, no phone numbers (they are rendered by JS, `b.js:213`) and no WhatsApp link. Server-render the following, as the direction specifies:
   - Q1 as 7 links to `#q2-<group>`.
   - Each Q2 option as a pre-built `wa.me` link.
   - Static `tel:`/`wa.me` links for both numbers in `.top__phones`.
2. **Put a WhatsApp action in the first screen.** Add a persistent "Skip the form: free check on WhatsApp" link under `.sheet__meta` (`b.html:34`), pre-filled with the generic message. On the result, move the primary CTA directly under the service name, or make `.stack` sticky at the bottom below 48rem (`b.js:134`, `b.css:95`), so the lead is not one screen below the stamp.
3. **Improve the unsure / other wording** (`b.js:102-104`). When `q1 === 'other'`, use "I need help with some papers and I'm not sure which service. Can you help?". Q1 option 7 also offers no free-text field. Add an optional "What did they ask for?" input that goes into the message.
4. **Guard storage** (`b.js:46`, `b.js:261`). `localStorage.getItem` and `setItem` are unguarded; wrap them in try/catch like A and C do. A storage-blocked in-app browser would otherwise throw before render and leave a blank form.
5. **Fix the tablet overhang** (`b.css:148`). Add `margin-right:var(--s6)` to `.sheet`, or cap `.opts` width, so the options align with the header column at 768.

---

## C · Red-pen checklist (builder)

**Anti-slop score: 10 / 100: PASS**
- +5 for box-everything below the fold. "Whose papers are you collecting?" is six bordered cards, each with a generic "→" arrow, and the chips and results are also heavy bordered boxes.
- +5 for generic arrow icons as decoration on those cards.
- The hero itself is the strongest art direction of the three:
  - Khand display type, Devanagari included.
  - Photocopy grey, toner, red-pen ticks and highlighter, each with a job.
  - The tilted A4 sheet with a printed footer.
  - Merged documents with source tags ("Caste Certificate · Non-Creamy Layer Certificate").

**Lead-generation strength: best lead content and spread loop, highest friction.**
- **Path:** type a service or scroll the inner results list, Add 1–3, scroll about 1.5 screens at 360 to the sheet, optionally tick, then send. That is at least 2 taps + 2 scrolls before any pre-filled message exists.
- **What the lead contains:** every service, plus "I have" and "Still need". Send-to-self (`wa.me/?text`) carries the numbers, landmark and a `?list=` link back. Both were verified. Loan and needs-list cases work.
- **Who it suits:** students and parents, property and business. It is the weakest of the three for seniors and visitors who only know their situation, because it opens on a search box and a 60-item list.
- **Bugs found:**
  - **The empty-state CTA is dead.** `.actions{display:grid}` (`c.css:121`) overrides the `hidden` attribute. The name field and "Send to Matoshree for a free check" therefore show on the example sheet with `href="#"`, at every width and also without JS.
  - **Search relevance:** typing "pan" puts *Income Certificate (Education)* first. The substring match (`c.js:263-271`) keeps data order. PAN Card is further down.
  - **1440 overlap:** the sticky action bar (`c.css:172`) covers the last document row's tags.
  - **Inner scroll at 360:** the results list scrolls inside the page scroll (`c.css:76`, `max-height:17rem`). It is easy to get trapped in that list on a phone.
  - **No-JS link breaks on preview:** "All services" is `href="/services"` (`c.html:61`), and `data-base` is only applied by JS. Under the GitHub Pages preview subpath it 404s.
- **Keyboard:** search, then ↓ into results, Enter adds, focus stays on the result; tags, checkboxes, name and send are all reachable (verified).

**Modern / civic feel: modern yes, civic partly.**
- It feels like a smart tool, the most "modern" of the three.
- At 1440 it runs edge to edge (`.hero` max 90rem with 24px padding, `c.css:54`). The left column is very full (H1, promise, search, six chips and a list), while the sheet floats right.
- The copy "Example only. Pick your service **above**" (`c.js:20`) is wrong at 1440, where the picker is on the left.

**Fixes**
1. **Fix the dead CTA** (`c.css:121`). Add `.actions[hidden]{display:none}`, or `[hidden]{display:none!important}` globally. In the empty state, show one live generic button instead: "Not sure? Ask us on WhatsApp" → `wa.me/917506464355?text=…please send me the document list`.
2. **Rank search results** (`c.js:263-271`). Score name-prefix matches, then word-boundary matches in `name`/`nameMr`, then `keywords`, and sort by score. Typing "pan" must surface PAN Card first.
3. **Shorten the path to the sheet on mobile.** After each Add below 64rem, show a sticky "Go to my list (n) ↓" bar, or scroll to the sheet after the first Add. Also replace the inner-scrolling results (`c.css:76`) with the first 6 results plus "Show all".
4. **Fix the desktop sticky action bar** (`c.css:172`). Give the bar a top shadow or rule and add `padding-bottom` to `.sheet__body`, so it never covers the last row. Cap `.hero` at about 80rem and centre it (`c.css:54`).
5. **No-JS and copy.** Fix the following:
   - Prefix `href="/services"` (`c.html:61`) at build time, not with JS.
   - Make `exNote` direction-aware ("Pick your service on the left" / "above").
   - Replace the "→" cards in `.who` with a plain ruled list.

---

## Ranking and recommendation

1. **A · Follow your line.** This is the only concept where each end user (student, senior, shopkeeper, property, loan, ID) finds themselves in the first screen and reaches a pre-filled WhatsApp in 1–2 taps. `?for=` deep links fit how leads arrive (WhatsApp groups). Its problems are fixable in small diffs: message grammar, mobile feedback after a pick, the desktop line and type, and the notice alignment. Desktop polish is its weak spot.
2. **B · Three-question form.** It best fits "gov-like": calm, trustworthy, the clearest civic language. It also produces the best-qualified leads (service + purpose + urgency). But every cold visitor needs 4 taps + a scroll, and without JS it is a dead end.
3. **C · Red-pen checklist.** It has the strongest look, the best lead content and a real spread loop. It is also the slowest for people who don't know the service name, and today its first CTA is dead.

**Recommendation:** take **A** as the home hero after its five fixes, and borrow B's typographic calm on desktop (a Tiro-style serif for the panel headings would lift A's plain 1440 view). As the directions propose, reuse **C's builder on service pages** (`?list=`, where the visitor already knows the service) and **B's wizard on `/help/`**. All three need the font subset/woff2 pass before any of them can pass the performance budget.

**Verdict:** A FIX · B FIX · C FIX. All three pass anti-slop (15 / 5 / 10) but fail the ≤120 KB font budget.
