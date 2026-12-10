# Hero directions: Matoshree Enterprises (branch `heroes`)

Brief (Sagar, 2026-12-10): a new hero template that is modern, government-like and interactive, and that wins leads from each kind of visitor.
Three directions. Each one is built around a **different interactive lead mechanism**, and each differs in type pairing, palette family and hero composition.
Proposals only: no code, nothing committed. `docs/decisions.md` wins over anything here.

---

## 0. Ground rules shared by all three

**Not impersonation (State Emblem Act 2005, decisions.md).** No State Emblem, no Ashoka lions, no "Government of India / Maharashtra" header, no tricolour band, and no gov.in look (white header with a seal on the left and a ministry name). Every hero carries this line, visible without scrolling at 360px:
> Private facilitation centre, not a government office. / खासगी सुविधा केंद्र, सरकारी कार्यालय नाही.

"Government-like" here means the **craft of public paperwork** (wayfinding lines, forms, checklists), not the **marks of the state**.

**Facts come only from data.** Phones, hours, address, landmark and languages come from `src/data/site.json`. Services, documents and Marathi names come from `src/data/services.json`. No stats, reviews, fees or processing times appear anywhere in these heroes. Today, 32 services have `documentsNeedReview: true`. For those, every direction says "we'll send the list on WhatsApp" and never makes up a list.

**Trust block (all directions; the styling changes, the content doesn't).**
- **Hours / open-now:** computed in `Asia/Kolkata` from `site.hours.week`. "Open now · closes 9 pm" / "Closed · opens Mon 10 am" appears **only when `hours.confirmed === true`**. Until then, the hero shows the existing line: "Hours are being confirmed. Please call before visiting." / "वेळा अजून निश्चित होत आहेत. येण्यापूर्वी कृपया फोन करा."
- **Both numbers:** 75064 64355 (WhatsApp + call, primary) and 99873 15856 (WhatsApp + call, "line busy? try this one"). Never the 15956 poster number. Neither number is presented as belonging to a department, because we don't know that.
- **Address landmark:** "Opposite Indian Cancer Society, Jerbai Wadia Road, Bhoiwada, Parel" / "इंडियन कॅन्सर सोसायटीसमोर…". This is a Maps link (a plain link, no embed on load).
- **Languages:** "We speak मराठी · हिंदी · English" (from `site.languages`).
- **Promise:** "Free document check on WhatsApp. You pay only when we file." / "WhatsApp वर कागदपत्रांची मोफत तपासणी. अर्ज भरल्यावरच पैसे." The first half comes from AGENTS.md. **{{TODO: confirm "pay only when filing" with the owner}}** before launch, because the site currently says "official fee plus our service charge" and that wording stays.
- **Loans:** this line is always next to loan content: "We help with loan paperwork only. We are not a bank or lender and do not approve loans." / "आम्ही फक्त कर्जाच्या कागदपत्रांसाठी मदत करतो; आम्ही बँक/कर्जदाता नाही."
- **Aadhaar:** label it "Aadhaar update help" until the UIDAI authorisation is confirmed (open item in status.json).

**WhatsApp mechanics (all directions).**
- Links use `https://wa.me/917506464355?text=<encodeURIComponent(msg)>` (built with the existing `wa()` / `waNum()` helpers), and the CSP already allows `https://wa.me`.
- The second number is always one tap away and carries the same message.
- `{name-optional}` renders as a separate last line, `Name: {name}` / `नाव: {name}`, **only if the visitor typed a name**. Otherwise the line is dropped, with no "Name: " left behind.
- The message language follows the page language (`/` → EN, `/mr/` → MR). Marathi strings need the native-speaker review that is already an open item.
- A message never includes any phone number the visitor typed. WhatsApp already shows the sender.
- `requestEndpoint` is `null`, so every "call me back" is sent as a WhatsApp message. Once the endpoint exists, the same card can POST instead.

**Deep links for WhatsApp traffic.** Most visitors arrive from WhatsApp links on phones. Each direction therefore supports a URL preset (`?for=student`, `?need=caste-certificate-document`, `?list=…`). Sagar can then share a link in a college or society group that opens the hero already set up for that reader.

**Type payload.** Fonts are self-hosted woff2 only, subset to Latin + Devanagari, with `font-display: swap`, `size-adjust` fallbacks and no CDN. Hero font budget is ≤ 120 KB per direction. Devanagari runs 10–15% larger with line-height 1.6+, and we check that matras aren't clipped on chips and buttons.

**Who uses the site (from services.json, 60 services in 7 categories).** This is the audience map all three directions share. Store it as config in `src/data/audiences.json`. It is a grouping, not a business fact.

| key | EN label | MR label | services (slugs) |
|---|---|---|---|
| `student` | Student or parent | विद्यार्थी / पालक | caste-certificate-document, caste-validity-certificate, non-creamy-layer-certificate, ews-certificate-document, income-certificate-document-education, domicile-certificate-document |
| `senior` | Senior citizen or family | ज्येष्ठ नागरिक / कुटुंब | senior-citizen-certificate, digital-life-certificate, ayushman-card, abha-card, ration-card, income-certificate-document-medical, heirship-certificate, government-scheme-services |
| `business` | Shop or business | दुकान / व्यवसाय | gumasta-license, udyam-registration-msme, gst-registration, fssai-food-licence, mcgm-license-renewal, trade-licence, bmc-health-licence, bmc-stall-board-licence, mcgm-vendor-number, trademark-registration, patent-registration, digital-signature-certificate, partnership-deed |
| `property` | Property or legal papers | मालमत्ता / कायदेशीर | leave-and-license-agreement, agreement-registration, agreement-drafting, sale-deed-gift-deed, registration-of-deeds, stamp-duty-calculation, inspector-general-of-registration-igr, affidavit-indemnity-bond, notary, undertaking-declaration, property-card, deemed-conveyance, succession-documentation, mortgage-deed, property-document-verification, collector-land-noc-service, gazette-name-change, marriage-registration |
| `loan` | Loan paperwork | कर्ज कागदपत्रे | home-loan-assistance, personal-loan-assistance, mortgage-loan-assistance, business-loan-assistance |
| `id` | Aadhaar, PAN, ID & bills | आधार, पॅन, ओळखपत्र व बिले | aadhaar-update-correction, pan-card, passport-application, rto-services, e-shram-card, police-noc, electricity-bill-name-change, gas-bill-name-change, mcgm-property-tax-name-change, insurance-service |
| `other` | Something else | इतर | opens the existing finder |

---

## 1. What we found, and what we avoid

**The trade's world (what is actually distinctive).**
- **Paperwork craft:** printed bilingual forms with numbered fields, the clerk's violet rubber stamp, photocopies, the red-pen tick when a clerk checks your file, and the "what to bring" list people photograph and forward.
- **Wayfinding:** counter numbers and coloured lines that tell you where to go.
- **Locality:** Parel is Mumbai's hospital district. The centre sits on **Jerbai Wadia Road**, opposite the Indian Cancer Society, among the big Parel hospitals. Families of patients from outside Mumbai are a visible part of daily life there; some sleep on footpaths outside Tata Memorial or in old chawl lodges ([Open Magazine](https://openthemagazine.com/features/india/life-around-a-cancer-hospital), [TMC how to reach](https://tmc.gov.in/TMH/index.php/how-to-reach-us-new)). The services list already includes *Income Certificate (Medical)*, *Ayushman* and *ABHA*. **Hypothesis only:** some walk-ins come from hospital families. Ask the owner before we build copy around it. Visually, the coloured-line hospital wayfinding of the neighbourhood is fair to borrow (Direction A).
- **Aaple Sarkar:** the state's network of service centres, now expanding under CSC 2.0 ([ThePrint](https://theprint.in/india/maharashtra-govt-to-expand-aple-sarkar-seva-kendras-under-centres-csc-2-0-initiative/2514705)). These centres are numerous, so the hero has to say *why this counter*: a free check on WhatsApp, two numbers, a landmark, three languages.

**Competitors and what they all look like (to avoid).**
1. *Saurav Computers "Aaple Seva Kendra"* ([site](https://saurav-computers.vercel.app/aaple-seva)): a stock photo of a person using digital services, a breadcrumb, then grouped bullet lists. Its "how to access" section is four steps, each with a Pexels image. CTAs are "Contact Us / Call Us", plus a chat widget with a notification sound.
2. *Maha e-Seva Kendra Navi Mumbai* on Google Sites ([site](https://sites.google.com/view/maha-e-seva-kendra-navi-mumbai/home)): logo plus a nav of branch pages, an all-caps price banner ("AADHAR SMART CARD ONLY 50 RS"), and big images above each section. Below each image is a bulleted list, some of them repeated.
3. *Directory listings* (IndiaMART "maha e seva" pages, [publicservicesmap CSC 400012](https://www.publicservicesmap.in/csc-centers/centre/415335770014), Justdial): a name, a pin, a phone number and a wall of service names.

**The shared look is** a stock photo or poster hero, then CAPS bullet lists, WhatsApp only as a footer icon, prices as bait, and nothing that tells *me* what to bring. The fake-official variant adds the emblem and tricolour. **What we avoid:** stock imagery, walls of service names, price shouting and fake-official marks. All three directions below answer "what do *I* need, and what do I bring?" in the hero itself.

---

## Direction A: Follow your line / आपली रेषा
**Mechanism: audience switcher.** "I am a…" reshapes the hero, the service order below it and every pre-filled WhatsApp message.

**Idea:** hospital-corridor wayfinding × neighbourhood counter. Pick your coloured line and it leads you, literally, to your papers and to the WhatsApp button.
**Serves best:** mixed traffic. This includes visitors who don't know a service's name and only know who they are: a parent, a senior, a shopkeeper. It is also the best fit for deep links shared in community groups (`?for=senior`).
**Mood:** directional, calm, colour-coded, local.

**Type**
- Display: **Anek Devanagari** (Ek Type, OFL, variable `wght` 100–800, `wdth` 75–125; covers Latin + Devanagari). The headline is set wide (`wdth` 112, 700). Line labels and counts are set condensed (`wdth` 80, 600), the way a signboard fits long words.
- Body: **Mukta** 400/600 (Ek Type, Latin + Devanagari), the same foundry, so both scripts sit at matched weights.
- Fallback: `"Noto Sans Devanagari", "Nirmala UI", system-ui, sans-serif`.
- Payload: subset the variable Anek to the two instances we use if the variable file exceeds 80 KB.

**Palette: warm-grey + six wayfinding lines** (AA-checked, WCAG 2.x ratios)

| role | hex | check |
|---|---|---|
| ground (terrazzo grey) | `#F2F0EB` | ink on it 13.9:1 |
| surface | `#FFFFFF` | ink on it 15.9:1 |
| ink | `#1C2422` | white on ink 15.9:1 (default CTA) |
| muted ink | `#4A5552` | on ground 6.8:1 |
| line: student (cobalt) | `#2056A8` | white on 7.1 · on ground 6.2 |
| line: senior (plum) | `#A12C5E` | white on 6.9 · on ground 6.1 |
| line: business (bottle green) | `#1F6B4A` | white on 6.4 · on ground 5.7 |
| line: property (ochre-brown) | `#8A4B12` | white on 6.8 · on ground 6.0 |
| line: loan (indigo) | `#4B3F9E` | white on 8.4 · on ground 7.4 |
| line: ID (vermilion) | `#B3361F` | white on 6.1 · on ground 5.3 |

Colour never carries meaning alone: each line also has its label and a short code (S, 60+, B, P, L, ID) in the chip. Blue and green appear only as two of six coded lines on grey, never as the brand pair (unlike polish).

**Layout at 360 (mobile first)**
1. Slim bar: ME monogram + name, EN/मराठी, A+. Below it, the private-centre notice in muted ink.
2. H1 (Anek wide, 32–36px): "Who is this for? / हे कोणासाठी?" Sub: "Pick your line. We'll show what to bring and check it free on WhatsApp."
3. **Line selector:** a 2-column grid of seven tall chips (6 lines + "Something else"). Each chip has a 6px coloured bar on the left, the EN label, the MR label under it, and the service count from data ("6 services").
4. **Panel** (appears under the grid once a line is picked): a coloured line runs from the chosen chip down the left edge of the panel. It contains:
   - A heading for that line, e.g. "For students and parents: the certificates colleges and MahaDBT ask for".
   - The top 4 services as a numbered list (not cards), each with its Marathi name and a link to its page, plus "See all 6 →".
   - An optional name field and the primary CTA, filled in the line colour: "Get a free document check on WhatsApp".
   - A secondary "Call 75064 64355" link and a small "Line busy? 99873 15856" link.
5. Trust strip (hours/open-now rule, landmark, languages, promise) as a ruled list, not cards.
6. The sticky FAB and its WhatsApp message switch to the chosen line.

**Layout at 1440:** a 12-column grid.
- Columns 1–5: H1 plus the seven chips stacked vertically, like a hospital directory board with coloured bars and arrows.
- Columns 7–12: the panel.
- The chosen line is drawn as one SVG path: out of the chip, across the gutter, along the top of the panel and down to its CTA. "Follow your line" is literal.
- The trust strip sits as a single ruled row under both columns.
- Default state (nothing picked): the panel shows all seven lines as a compact directory with real service counts and the general WhatsApp CTA, so the page is never empty.

**Interaction spec**
- **Pattern:** WAI-ARIA tabs, manual activation. The chips form `role="tablist"` with roving `tabindex`. ←/→ (and ↑/↓ at 1440, where the chips are vertical) move focus; Home/End jump; Enter/Space selects. The panel is `role="tabpanel"` with `aria-labelledby`.
- **States:**
  - `idle`: directory panel.
  - `selected:<key>`: the chip gets a filled bar and `aria-selected="true"`, and the panel, CTA and FAB update.
  - `other`: focus moves to the existing finder search.
- **Reshaping below the fold:** the services section moves the chosen category group to the top and labels it "Your line". The finder's default filter is set to it.
- **Persistence and sharing:** the choice is written to the URL (`?for=student`, via `history.replaceState`) so the link can be shared, and to `sessionStorage` so it survives page-to-page navigation. Nothing is sent anywhere.
- **No-JS fallback:** the chips are plain `<a href="#for-student">` links. Each panel is a real `<section id="for-student">` rendered at build time, with its own pre-built WhatsApp href. `:target` CSS shows that panel and hides the directory. Every panel is a working page section even if CSS fails.
- **Motion:** the line path draws with `stroke-dashoffset` (≈350ms, ease-out) on selection. This is motion with a job: it shows *where to go next*. Nothing else animates.
- **Reduced motion:** the path appears fully drawn, the panel swaps instantly and the focus ring is unchanged.

**Lead flows (pre-filled WhatsApp → 917506464355; same text available to 919987315856)**
- Line chosen, service tapped in panel:
  - EN: `Hello Matoshree Enterprises, I'm a {audience}. I need help with {service}. Please check my documents for free.` + `{name-optional}`
  - MR: `नमस्कार मातोश्री एंटरप्रायझेस, मी {audienceMr} आहे. मला {serviceMr} साठी मदत हवी आहे. कृपया माझी कागदपत्रे मोफत तपासा.` + `{name-optional}`
- Line chosen, panel CTA (no single service yet):
  - EN: `Hello Matoshree Enterprises, I'm a {audience}. Which documents do I need for {service}? Please check them for free.`
  - Here `{service}` = the line's lead service (student → Caste Certificate), with "or other papers" appended.
- Loan line (the template carries the disclaimer):
  - EN: `Hello Matoshree Enterprises, I need help with the paperwork for {service}. I understand you help with documents only, not loan approval.` + `{name-optional}`
- Call: `tel:+917506464355`, with the second number beside it.
- Analytics hook (privacy-friendly, existing setup only): event `lead_wa` with props `{line, service, lang}`.

**Trust elements in this hero:** the notice under the bar, and the open-now/hours line rendered as a "board" row in the directory. Landmark: "Opposite Indian Cancer Society, Jerbai Wadia Road". The trust strip also carries the languages, both numbers and the promise line.

**Imagery:** no photos in the hero. The coloured lines are the image.
- A small, honest photo slot below the hero ("{{TODO: photo of the shop front and board}}") for the real counter.
- No stock people.

**Why it is unmistakably not AI slop:** colour has a job (one colour per kind of visitor, borrowed from the hospital wayfinding of the street the centre is on), not a gradient. The hero has no centred stack and no cards; the composition is a directory board plus one line you follow. The audience labels are in the visitor's words ("Shop or business", "Loan paperwork") and both scripts are on every chip. With the text blurred, it still reads "you choose a line and it takes you somewhere": a civic service desk.

**Fingerprint:** `{"font_pair":["Anek Devanagari","Mukta"],"palette_family":"warm-grey+six-line-wayfinding","hero_layout":"hero-audience-lines","section_order":["hero-audience-lines","services-by-audience","how-it-works-steps","visit-hours-map","faq","notice-private"]}`. Result: **unique**. Similarity: 0.05 to Sunrise, 0.05 to polish, 0.03 to B and C.

---

## Direction B: The three-question form / तीन प्रश्नांचा अर्ज
**Mechanism: a 3-question wizard.** It ends in a recommended service, its real checklist and a WhatsApp check or call-back.

**Idea:** the most dreaded government object, the form, made kind. Three questions on a clean bilingual form sheet, then the centre's own rubber stamp lands on your answer: "Free check / मोफत तपासणी".
**Serves best:** people who know their *situation* but not the official service name. "The college wants a certificate", "my father's pension office wants proof he is alive" and "I'm opening a food stall" are the typical cases. Mostly students, parents and seniors' families.
**Mood:** orderly, reassuring, printed, quietly official.

**Type**
- Display: **Tiro Devanagari Marathi** (Tiro Typeworks, OFL; Devanagari designed for Marathi, with a Latin companion included). It is used for the questions and the H1, regular plus italic for the stamp's inline notes. It is a serif with the feel of a well-printed government gazette, but owned by no department.
- Body and UI: **Poppins** 400/500/600. It is already self-hosted in `src/fonts` (Latin + Devanagari), so the hero adds only about 2 Tiro files. Poppins is used for body text only, never for display (anti-slop rule).
- Fallback: `"Noto Serif Devanagari", "Kokila", Georgia, serif` / `"Nirmala UI", system-ui, sans-serif`.

**Palette: paper-white + stamp-violet** (AA-checked)

| role | hex | check |
|---|---|---|
| form paper (ground) | `#FBFAF6` | ink on it 15.4:1 |
| ink (blue-black, like a fountain-pen form) | `#1B1F3B` | white on ink 16.1:1 |
| muted ink (hints, field numbers) | `#4B4F66` | on paper 7.7:1 |
| stamp violet (CTA fill, stamp, selected state) | `#5B3B8C` | white on it 8.6:1 · on paper 8.2:1 |
| carbon tint (selected option background) | `#ECE7F5` | ink on it 13.3 · violet on it 7.1 |
| field rule (input borders) | `#767B92` | on paper 4.0:1 (≥ 3:1 non-text) |

Why violet: it is the colour of the stamp-pad ink on every Indian office counter. It is used flat, like a stamp, with no gradient anywhere.

**Layout at 360**
1. Slim bar, then the private-centre notice printed like a form's header note in small italic Tiro.
2. A form sheet (full-bleed paper, with a hairline rule at the left margin like ruled forms). Its title block:
   - "Form 1 · Tell us what you need / अर्ज १ · तुम्हाला काय हवे?"
   - In muted ink: "3 questions · about 30 seconds · free".
3. **Question 1 of 3**, as a numbered field: "1. What is it for? / कशासाठी?" The answers are 7 large radio rows (≥ 48px), bilingual, in the visitor's words:
   - College admission or scholarship
   - Pension, health card or ration
   - Opening or running a shop
   - Rent, buy, sell or inherit a property
   - Paperwork for a loan
   - Aadhaar, PAN, passport, driving or a bill in my name
   - Something else
4. **Q2** "2. Which one did they ask for?" shows only that group's services (from the audience map), plus "Not sure, the list says something else".
5. **Q3** "3. When do you need it?": This week / This month / Just finding out. This tells the owner how urgent the lead is, and invents nothing.
6. **Result sheet:**
   - The service name in Tiro at 28px with its Marathi name.
   - The checklist: real `documents[]` from services.json, as a numbered list. If `documentsNeedReview`, it says "We'll send you the exact list on WhatsApp."
   - The violet stamp rotates in at −6° over the corner.
   - Optional name field.
   - Primary CTA: "Send for a free check on WhatsApp".
   - Secondary: "Please call me back".
   - Tertiary: "Call 75064 64355 · 99873 15856".
7. Trust block as a form's footer ("For office use" style box): hours rule, landmark, languages and promise.

**Layout at 1440**
- Two-thirds and one-third.
- Left (columns 1–7): the form sheet at a comfortable 640px measure, one question at a time, with a numbered margin (1 · 2 · 3) that fills as you go.
- Right (columns 9–12): a live "Your answers" stub, like a counterfoil with a perforated top edge. It shows the choices so far and, after Q2, the document count, plus the address, landmark, hours and both numbers. The counterfoil is what gets stamped at the end.
- No hero image.

**Interaction spec**
- **Structure:** one `<form>` with three `<fieldset>`s, each with a `<legend>` as the question. The answers are native radios, so arrow keys work inside a group by default.
- **Navigation:**
  - "Next" is disabled until a choice is made; choosing a radio also advances after 250ms on pointer input only, never on keyboard.
  - "Back" is always available.
  - Each step calls `history.pushState({step})`, so the Android back button goes back a question instead of leaving the site. This matters for visitors arriving from WhatsApp.
- **Focus:** on each step change, focus moves to the new legend (`tabindex="-1"`). A polite live region announces "Question 2 of 3".
- **States:** `q1`, `q2:<group>`, `q2:unsure` (skips to the result with the generic "help me find the right service" CTA), `q3`, `result:<slug>`, and `callback-sent` (a confirmation line once the WhatsApp link opens; we can't know it was sent, so it says "WhatsApp opened. Press send to reach us.").
- **Presets:** `?need=<slug>` jumps straight to the result, and `?for=<group>` starts at Q2.
- **No-JS fallback:**
  - Q1 renders as 7 anchor links to `#q2-<group>`; `:target` shows that group's Q2.
  - Each Q2 option is a direct `wa.me` link with the pre-built message, plus a link to the service page, which already has the checklist.
  - Q3 and the stamp are JS-only extras. The lead never depends on them.
- **Motion:** step changes slide 12px and fade (200ms). The stamp "presses" (scale 1.08 → 1, 180ms) on the result: one moment of delight, at the one moment that matters.
- **Reduced motion:** steps swap instantly and the stamp is shown already in place.

**Lead flows**
- Result → WhatsApp:
  - EN: `Hello Matoshree Enterprises, I need {service} for {purpose}. I need it {when}. Please check my documents for free.` + `{name-optional}`
  - MR: `नमस्कार मातोश्री एंटरप्रायझेस, मला {purposeMr} साठी {serviceMr} हवे आहे. {whenMr} लागेल. कृपया माझी कागदपत्रे मोफत तपासा.` + `{name-optional}`
  - `{purpose}` is the Q1 label in lower case, e.g. "college admission or scholarship". `{when}` is "this week" / "this month" / "— just finding out", and the clause is dropped for the last option.
- Result → call-back (WhatsApp until `requestEndpoint` exists):
  - EN: `Hello Matoshree Enterprises, please call me back about {service}. Best time: {slot}.` + `{name-optional}`
  - `{slot}` is a 3-option chip: Morning / Afternoon / Evening, within open hours only. It is hidden on Sundays only if `hours.confirmed`.
- Unsure path:
  - EN: `Hello Matoshree Enterprises, I need papers for {purpose} but I'm not sure which certificate. Can you help?` + `{name-optional}`
- Analytics: `lead_wa {step:'result', service, purpose, when, lang}` and `lead_callback {service}`.

**Trust elements in this hero:** the "For office use" footer box carries the hours rule, landmark, both numbers, languages and the promise. The counterfoil (1440) repeats the address. The stamp itself reads "MATOSHREE ENTERPRISES · PAREL · FREE CHECK / मोफत तपासणी". It is clearly the centre's own business stamp, carrying its name, with no emblem, lions, wheel or "Govt."

**Imagery:** the custom stamp mark (SVG, drawn for this client) and the paper itself. Nothing else.

**Why it is unmistakably not AI slop:** it takes the trade's most recognisable artifact, the bilingual form, and makes it the interface instead of decoration. The violet comes from the stamp pad, not a gradient trend. The serif is a Marathi-first typeface, not Inter. There is no image or card grid, and the "steps" are actual steps you take, not a "How it works" illustration row. The copy asks what a counter clerk asks: "What is it for? Which one did they ask for? When do you need it?"

**Fingerprint:** `{"font_pair":["Tiro Devanagari Marathi","Poppins"],"palette_family":"paper-white+stamp-violet","hero_layout":"hero-form-wizard","section_order":["hero-form-wizard","services-index-table","what-to-bring","visit-hours-map","faq","notice-private"]}`. Result: **unique**. Similarity: 0.23 to Sunrise and polish (shared Poppins body only, under the 0.7 threshold), 0.03 to A and C.

---

## Direction C: Red-pen checklist / लाल पेनाची यादी
**Mechanism: a document-checklist builder.** Pick 1–3 services, tick what you already have, then send the list to yourself or family ("forward to the person who has the papers") or to the centre for a free check.

**Idea:** a photocopy × the clerk's red pen. The hero is the list everyone ends up photographing and forwarding anyway, made live. The red tick is the "free document check" made visible.
**Serves best:** people who already know the service and are collecting papers across a family: students and parents (caste + NCL + domicile share many documents), property and legal deeds, and business licences. It has the strongest spread loop, because lists are forwarded into family groups with the centre's name and number on them.
**Mood:** practical, tactile, checked, no-nonsense.

**Type**
- Display: **Khand** 600/700 (Indian Type Foundry, OFL, Latin + Devanagari). It is condensed and square-shouldered, like a stamped label or a photocopy-shop signboard. Used for the H1, service titles and counts.
- Body: **Hind** 400/500 (ITF, Latin + Devanagari), with tabular figures for counts.
- Annotation: **Kalam** 400 (ITF, Latin + Devanagari, handwriting), for red-pen notes only, at most one per view: "bring originals", "self-attested copy".
- Fallback: `"Noto Sans Devanagari", "Nirmala UI", "Arial Narrow", system-ui, sans-serif`.
- Payload: Khand 700 + Hind 400 + Kalam 400, subset, ≈ 100 KB.

**Palette: photocopy-grey + red-pen + highlighter** (AA-checked)

| role | hex | check |
|---|---|---|
| photocopy ground | `#E8E9E4` | toner on it 14.6:1 |
| sheet | `#FAFAF7` | toner on it 17.1:1 |
| toner ink (text, primary CTA fill) | `#161816` | white on it 17.9:1 |
| muted toner | `#4D514C` | on sheet 7.7 · on ground 6.6 |
| red pen (ticks, notes, "missing" marker) | `#B4231B` | on sheet 6.3 · white on it 6.6 |
| highlighter (background behind ink text only) | `#E6F25A` | toner on it 14.6:1 (never text colour on light) |

The primary CTA is toner black with a highlighter underline stroke. Red is reserved for the checking act (ticks, "still needed"), so it never reads as an error button.

**Layout at 360**
1. Slim bar, then the private-centre notice.
2. H1 (Khand 40px, tight): "What to bring. Checked free. / काय आणायचे? मोफत तपासून."
3. Picker:
   - A filter input, "Type a service: caste, gumasta, rent agreement, PAN…". It matches EN, MR and `keywords` from services.json, which already contain spellings like "jaat jati" and "jyeshtha nagrik".
   - Under it, six audience chips as quick filters (the same map as A, styled as paper tabs).
   - Results form a plain list. Tap to add up to 3 services, shown as removable tags.
4. **The sheet** (a full-width paper card, the one deliberate "card" because it is a discrete object, tilted 0.6°):
   - Header "My document list · {date}".
   - **Merged** document rows with duplicates removed. "Aadhaar card" needed by 3 services appears once, with small tags (Caste · NCL · Domicile).
   - Each row is a 48px checkbox: "I have this". Ticked rows get a red-pen tick and a highlighter sweep. Unticked rows stay plain ink under a "Still needed" count.
   - Services with `documentsNeedReview` show a Kalam note in red: "List coming from the centre on WhatsApp."
5. Actions under the sheet:
   - **Primary:** "Send to Matoshree for a free check".
   - **Secondary:** "Send this list to myself / family" (`https://wa.me/?text=…`, which opens WhatsApp's own contact picker).
   - **Tertiary:** "Print" (print stylesheet: a clean A4 list with the address and both numbers at the foot), and "Call 75064 64355 · 99873 15856".
6. Trust strip under the actions: hours rule, landmark, languages, promise.

**Layout at 1440**
- Left (columns 1–5): H1, promise line, the picker with its filter and the chips, and the trust strip as a ruled list.
- Right (columns 6–12): the sheet, large like an A4 on a desk, with a sticky action bar along its bottom edge.
- Empty state: a sample sheet for "Caste Certificate" (the most-asked student service; we flag it as an assumption, and it is the first student service). Its rows are greyed and the label reads "Example: pick yours on the left", so the page never opens on an empty form.

**Interaction spec**
- **Filter:**
  - `<input type="search">` with `aria-controls` pointing to the results list. The list updates live with a polite count ("5 services").
  - ↓ moves into the results. Each result is a `<button aria-pressed>`.
  - We deliberately use a filter + button list instead of an ARIA combobox, because it is more robust on Android TalkBack.
- **Checklist rows:** native `<input type="checkbox">` with `<label>`. A polite live region announces "4 of 7 documents ready". Shift-free, with no custom key handling needed.
- **States:**
  - `empty` (example sheet)
  - `building` (1–3 services, n of m ticked)
  - `complete` ("All set. Send it for a free check before you visit.")
  - `needs-list` (any service without a document list)
  - `sent` ("WhatsApp opened. Press send.")
- **Persistence and sharing:** the choice is held in `?list=slug1,slug2&have=3,5` via `replaceState`, so a forwarded page link opens the same sheet. Ticks are also kept in `sessionStorage`. No server.
- **No-JS fallback:**
  - The filter becomes a grouped list of all services, linking to each service page's existing documents section (`/services/<slug>/#documents`), which already has "Get the checklist on WhatsApp".
  - Checkboxes still tick (native), and `:checked` CSS draws the tick and the highlighter.
  - The send buttons fall back to the per-service `wa.me` link with the generic checklist message.
- **Motion:** the tick draws as an SVG stroke (220ms) and the highlighter sweeps left to right behind the row (260ms). It is feedback for the act of checking, and nothing on the page moves on its own.
- **Reduced motion:** ticks and highlights appear instantly and the tilt stays (it is static).

**Lead flows**
- Send to centre (lead): EN
  ```
  Hello Matoshree Enterprises, please check my documents for free.
  Service: {service}            (one line per chosen service)
  I have: {doc}, {doc}, …
  Still need: {doc}, {doc}, …
  {name-optional}
  ```
  MR:
  ```
  नमस्कार मातोश्री एंटरप्रायझेस, कृपया माझी कागदपत्रे मोफत तपासा.
  सेवा: {serviceMr}
  माझ्याकडे आहे: …
  अजून हवे: …
  {name-optional}
  ```
  If a service has no list yet, its block reads: `Service: {service}. Please send me the document list.`
- Send to myself / family (spread loop, to no number):
  - EN: `Document list for {service} (from Matoshree Enterprises, Parel).` + the have/need lines + `Free check on WhatsApp: 75064 64355 · 99873 15856 · Opposite Indian Cancer Society, Jerbai Wadia Road. {pageUrl}`
  - `{pageUrl}` is the shareable `?list=` link. While `urlConfirmed: false`, use the preview URL.
- Analytics: `lead_wa {services, have, need, lang}`, `list_share {services}` and `list_print`.
- Long-message guard: if the encoded text exceeds ~1,800 characters, the document names are cut to their first clause and "(+n more)" is added.

**Trust elements in this hero:**
- The sheet's printed footer carries the centre name, address and landmark, both numbers, languages and the hours rule. It travels with every forward and print.
- The promise sits next to the primary CTA.
- The not-a-government-office line is under the H1 and on the printed footer.

**Imagery:** the sheet, the red-pen tick and the highlighter (custom SVG strokes). There are no photos in the hero, and a {{TODO}} slot sits lower for a real photo of the counter.

**Why it is unmistakably not AI slop:**
- The palette is the actual material of the trade: photocopy grey, toner, a clerk's red pen, a student's highlighter.
- The single "card" is a real object, a sheet of paper. The interaction produces something the visitor *keeps and forwards*, not a vanity animation.
- Merging documents across services is a concrete benefit only this data can give.
- With the text blurred, it reads as "a checked list of papers", which is exactly this trade.

**Fingerprint:** `{"font_pair":["Khand","Hind"],"palette_family":"photocopy-grey+red-pen+highlighter","hero_layout":"hero-checklist-builder","section_order":["hero-checklist-builder","checklist-categories","free-check-steps","visit-hours-map","faq","notice-private"]}`. Result: **unique**. Similarity: 0.03 to Sunrise, polish, A and B.

---

## How the three differ (quick view)

| | A · Follow your line | B · Three-question form | C · Red-pen checklist |
|---|---|---|---|
| Lead mechanism | audience switcher | 3-step wizard → result + call-back | checklist builder → send to centre / self |
| Visitor knows… | who they are | their situation | the service name |
| Type | Anek Devanagari + Mukta | Tiro Devanagari Marathi + Poppins | Khand + Hind (+ Kalam notes) |
| Palette family | warm grey + 6 coded lines | paper white + stamp violet | photocopy grey + red pen + highlighter |
| Hero composition | directory board + drawn line to panel | single form sheet + counterfoil | picker left, A4 sheet right |
| Spread loop | `?for=` group links | `?need=` links | forwarded list with centre footer |
| Extra font weight | ~80 KB | ~2 files (Poppins already loaded) | ~100 KB |
| Differs from Sunrise (sun wheel, token, cream/saffron poster) and polish (blue/saffron/green portal, search, certificate fan) | no sun, token, portal or fan | no saffron, poster or token | no search-portal hero or fan; grey, not cream |

The three can share one engine: `audiences.json`, the WhatsApp builder and the hours/open-now helper. Whichever one wins, the other two mechanisms can live on inner pages: C's checklist builder on service pages, and B's wizard on `/help/`.

## Open questions for Sagar / owner (block copy, not design)
- Can we say "Pay only when we file"?
- Should either number go first for a particular audience?
- Confirm the hours (gates open-now).
- Confirm the UIDAI authorisation (Aadhaar wording).
- Do hospital families from the Parel hospitals walk in? (It would justify a "Medical income certificate / Ayushman" shortcut in the senior line.)
- Real document lists for the 32 services flagged `documentsNeedReview`.
- Native Marathi review of all WhatsApp templates.
