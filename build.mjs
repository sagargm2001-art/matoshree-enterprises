// Static site generator for the Matoshree Enterprises website: zero dependencies (Node 18+).
// Every business detail (name, address, phone, hours, area, monogram) comes from src/data/site.json.
// Usage: node build.mjs   → writes ./dist
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync, copyFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import PHOSPHOR from "./src/icons.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, "src");
const OUT = join(ROOT, "dist");
const site = JSON.parse(readFileSync(join(SRC, "data/site.json"), "utf8"));
const services = JSON.parse(readFileSync(join(SRC, "data/services.json"), "utf8"));
const bannerMeta = existsSync(join(SRC, "data/banners.json")) ? JSON.parse(readFileSync(join(SRC, "data/banners.json"), "utf8")) : {};
// Marathi text of each service (summary, intro, documents, sections), keyed by slug. Arrays line up with services.json.
const servicesMr = existsSync(join(SRC, "data/services.mr.json")) ? JSON.parse(readFileSync(join(SRC, "data/services.mr.json"), "utf8")) : {};
const BUILD_DATE = new Date().toISOString().slice(0, 10);
const YEAR = new Date().getFullYear();

/* ---------------- helpers ---------------- */
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const sha = (s, enc = "base64") => createHash("sha256").update(s).digest(enc);
const abs = (p) => site.url + (p === "/" ? "/" : p);
const write = (rel, content) => { const f = join(OUT, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, content); };
// Preview build for a GitHub Pages project site, which lives under a sub-path:
//   PAGES_URL=https://<user>.github.io/<repo> node build.mjs
// Root-relative links get the /<repo> prefix, link previews (og:url / og:image) point at the preview,
// and every page is noindex so the copy never competes with the real domain in Google.
const PAGES_URL = (process.env.PAGES_URL || "").replace(/\/$/, "");
const BASE = PAGES_URL ? new URL(PAGES_URL).pathname.replace(/\/$/, "") : "";
const rebase = (html) => !PAGES_URL ? html : html
  .replace(/(\shref=")\/(mr\/services|services|mr)(?=["?#])/g, "$1/$2/") // on GitHub Pages these are also folders
  .replace(/(\s(?:href|src|action)=")\/(?!\/)/g, `$1${BASE}/`)
  .replace(/(\s(?:srcset|imagesrcset)=")([^"]*)"/g, (m, a, v) => a + v.replace(/(^|,\s*)\/(?!\/)/g, `$1${BASE}/`) + '"');

/* ---------------- languages ---------------- */
// Every page is built twice: English at /… and Marathi at /mr/… (buildLang below). Templates keep both texts side by
// side, T("English", "मराठी"), and localised links go through P(). Paths given to emit()/page() are the English ones.
const LANGS = { en: { html: "en-IN", og: "en_IN", name: "English" }, mr: { html: "mr-IN", og: "mr_IN", name: "मराठी" } };
let LANG = "en";
const isMr = () => LANG === "mr";
const T = (en, mr) => (LANG === "mr" ? mr : en);
// The same page in a language: "/" → "/mr", "/about" → "/mr/about", "/#how" → "/mr#how", "/services?q=x" → "/mr/services?q=x"
const inLang = (p, lang) => (lang === "en" ? p : p === "/" ? "/mr" : /^\/[#?]/.test(p) ? "/mr" + p.slice(1) : "/mr" + p);
const P = (p) => inLang(p, LANG);
const other = () => (isMr() ? "en" : "mr"); // the language of the small second line (e.g. a service's name in the other language)
// Per-service text in the current language (falls back to English where the Marathi is missing)
const sName = (s) => T(s.name, s.nameMr || s.name);
const sAlt = (s) => T(s.nameMr || "", s.name);
const sText = (s, key) => (isMr() && servicesMr[s.slug]?.[key] != null ? servicesMr[s.slug][key] : s[key]);
const svcPath = (s) => `/services/${s.slug}`;
const svcUrl = (s) => P(svcPath(s));
const wa = (text) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
const tel = `tel:${site.phoneE164}`;
// A second number (site.json → phone2*) also takes calls and WhatsApp; the primary one stays on the main buttons.
const tel2 = site.phone2E164 ? `tel:${site.phone2E164}` : null;
const PHONES = [site.phoneDisplay, site.phone2Display].filter(Boolean).join(" / "); // "75064 64355 / 99873 15856"
const waNum = (num, text = "") => `https://wa.me/${num}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
// Services without a document list yet (documents = []): the page offers the checklist on WhatsApp instead.
const hasDocs = (s) => s.documents.length > 0;
const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(site.mapsQuery)}`;
const mapEmbed = `https://www.google.com/maps?q=${encodeURIComponent(site.mapsQuery)}&output=embed`;
const reviewUrl = site.googleReviewUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapsQuery)}`;
const addrLine = `${site.address.line1}, ${site.address.line2}, ${site.address.locality}, ${site.address.city} ${site.address.postalCode}`;
const years = site.since ? YEAR - site.since + 1 : null; // calendar years served, counting this one; null hides every "since …"
const ext = 'target="_blank" rel="noopener"';
const warnings = [];
const branches = site.branches || [];
const AREA = site.address.locality, AREA_MR = site.addressMr?.locality || AREA; // the neighbourhood named in titles and copy
const CITY = site.address.city, CITY_MR = site.addressMr?.city || CITY;
const BRAND = site.shortName || site.name, BRAND_MR = site.shortNameMr || site.nameMr || BRAND; // short name at the end of page titles
const MONO = site.monogram || BRAND.slice(0, 2).toUpperCase(); // the letters in the crest on the certificate cards
const SERVED = site.areasServed || [AREA, CITY], SERVED_MR = site.areasServedMr || SERVED;
const nearbyIdx = SERVED.map((a, i) => (a !== AREA && a !== CITY ? i : -1)).filter((i) => i >= 0);
const andList = (xs, and) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs[xs.length - 1]}`);
// Service request backend (tools/request-backend: a Google Apps Script web app). When it is set, the forms send the
// request straight to the owner's WhatsApp and the visitor stays on the site. Until then they open WhatsApp on the
// visitor's phone. REQUEST_ENDPOINT overrides site.json for a test build.
const endpoint = process.env.REQUEST_ENDPOINT || site.requestEndpoint || "";
const endpointOrigins = !endpoint ? [] : [new URL(endpoint).origin, ...(new URL(endpoint).hostname === "script.google.com" ? ["https://script.googleusercontent.com"] : [])];
!endpoint && warnings.push("Service request form: no backend set (site.json → requestEndpoint), so it opens WhatsApp on the visitor's phone. To have requests arrive on WhatsApp by themselves, follow tools/request-backend/SETUP.md.");

/* banners + logo: copied with a content hash in the name so they can be cached for a year */
const bannerFiles = {};
const hashedImg = (dir, key) => {
  if (!bannerFiles[key]) {
    const buf = readFileSync(join(SRC, "static", dir, `${key}.webp`));
    bannerFiles[key] = { rel: `assets/b/${key}.${sha(buf, "hex").slice(0, 8)}.webp`, buf };
  }
  return "/" + bannerFiles[key].rel;
};
const bannerSrc = (name, w) => hashedImg("banners", `${name}-${w}`);
// Maha e-Seva Kendra logo (Aaple Sarkar part removed on request, 2026-12-10) (tools/make-logo.mjs). `w` = CSS width in px.
const logoMeta = existsSync(join(SRC, "data/logo.json")) ? JSON.parse(readFileSync(join(SRC, "data/logo.json"), "utf8")) : null;
const LOGO_ALT = () => T("Maha e-Seva Kendra logo", "महा ई-सेवा केंद्राचा लोगो");
const logoImg = ({ w, sizes = `${w}px`, cls = "logo", alt = LOGO_ALT() }) => {
  if (!logoMeta) { warnings.push("Logo missing: run node tools/make-logo.mjs"); return ""; }
  const h = Math.round((w * logoMeta.height) / logoMeta.width);
  const set = logoMeta.widths.filter((x) => x <= w * 3).map((x) => `${hashedImg("logo", `logo-${x}`)} ${x}w`).join(", ");
  const def = logoMeta.widths.find((x) => x >= w * 2) || logoMeta.widths[logoMeta.widths.length - 1];
  return `<img class="${cls}" src="${hashedImg("logo", `logo-${def}`)}" srcset="${set}" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}" decoding="async">`;
};
const srcset = (name) => bannerMeta[name].widths.map((w) => `${bannerSrc(name, w)} ${w}w`).join(", ");
const BANNER_SIZES = "(min-width: 1120px) 1072px, (min-width: 720px) calc(100vw - 48px), calc(100vw - 32px)";
const bannerImg = (b, { eager = false, sizes = BANNER_SIZES } = {}) => {
  const m = bannerMeta[b.name];
  if (!m) { warnings.push(`Banner ${b.name} not found: run node tools/make-banners.mjs`); return ""; }
  const def = m.widths.find((w) => w >= 800) || m.widths[m.widths.length - 1];
  return `<img src="${bannerSrc(b.name, def)}" srcset="${srcset(b.name)}" sizes="${sizes}" width="${m.width}" height="${m.height}" alt="${esc(T(b.alt, b.altMr || b.alt))}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
};

// "10 am" / "सकाळी 10" (Marathi says the part of the day first). Keep in step with nice() in src/app.js.
const nice = (t) => {
  const [h, m] = t.split(":").map(Number), n = `${((h + 11) % 12) + 1}${m ? ":" + String(m).padStart(2, "0") : ""}`;
  return T(`${n} ${h < 12 ? "am" : "pm"}`, `${h < 12 ? "सकाळी" : h < 16 ? "दुपारी" : h < 20 ? "सायंकाळी" : "रात्री"} ${n}`);
};
const DAY_MR = { Monday: "सोमवार", Tuesday: "मंगळवार", Wednesday: "बुधवार", Thursday: "गुरुवार", Friday: "शुक्रवार", Saturday: "शनिवार", Sunday: "रविवार" };
const dayName = (d) => T(d, DAY_MR[d] || d);
const MONTH_MR = { January: "जानेवारी", February: "फेब्रुवारी", March: "मार्च", April: "एप्रिल", May: "मे", June: "जून", July: "जुलै", August: "ऑगस्ट", September: "सप्टेंबर", October: "ऑक्टोबर", November: "नोव्हेंबर", December: "डिसेंबर" };
const monthsMr = (s) => String(s).replace(/[A-Z][a-z]+/g, (w) => MONTH_MR[w] || w); // "December 2026" → "डिसेंबर 2026"
const hoursSummaryText = () => {
  const open = site.hours.week.filter((d) => d.open);
  const same = open.every((d) => d.open === open[0].open && d.close === open[0].close);
  if (same && open.length === 6 && !site.hours.week[6].open) return `${T("Mon–Sat", "सोम–शनि")}, ${nice(open[0].open)} – ${nice(open[0].close)}`;
  return T("See opening hours", "कामकाजाच्या वेळा पाहा");
};
if (!site.hours.confirmed) warnings.push("Opening hours are sample values (site.json → hours.confirmed = false).");
if (!site.email) warnings.push("No email set (site.json → email). Pages show phone/WhatsApp only.");
if (!site.geo) warnings.push("No map coordinates (site.json → geo). LocalBusiness schema has no geo.");
if (!site.googleReviewUrl) warnings.push("No Google review link (site.json → googleReviewUrl). Falls back to a Maps search link.");
if (!site.urlConfirmed) warnings.push(`Domain ${site.url} is a placeholder (site.json → url): register it or change it, then set urlConfirmed = true.`);
if (!site.since) warnings.push("No opening year (site.json → since), so 'since …' and the years count are hidden.");
branches.length && warnings.push("Branch offices are listed (site.json → branches): confirm each address before launch.");
warnings.push("Terms of service page (/terms) is new: the owner should read it before launch.");
logoMeta && !site.centreId && warnings.push("Header/footer show the Maha e-Seva Kendra logo: confirm the centre is authorised and add its Centre ID (site.json → centreId).");
[site.banners?.about].filter((x) => x?.review).forEach((x) => warnings.push(`Banner ${x.name}: ${x.review}`));
site.stats?.items?.length && warnings.push(`Trust numbers (${site.stats.items.filter((i) => i.value !== "years").map((i) => i.value).join(", ")}): keep them in line with the centre's records and site.json → stats.asOf current.`);
services.filter((s) => s.documentsNeedReview && hasDocs(s)).forEach((s) => warnings.push(`Document list needs owner review: ${s.name}`));
services.filter((s) => !hasDocs(s)).length && warnings.push(`${services.filter((s) => !hasDocs(s)).length} services have no document list yet: their pages offer the checklist on WhatsApp. Ask the owner for the real lists (e.g. ${services.filter((s) => !hasDocs(s)).slice(0, 3).map((s) => s.name).join(", ")}).`);
site.phone2E164 && warnings.push(`Second number ${site.phone2Display} shown beside ${site.phoneDisplay} (confirmed by the client 2026-12-10).`);
services.filter((s) => s.fee == null).length && warnings.push(`${services.filter((s) => s.fee == null).length} services have no fee set (shown as "Ask us").`);

/* ---------------- icons (inline SVG sprite) ---------------- */
// Phosphor icons (src/icons.mjs, MIT). Short names used across the templates map to Phosphor names; any Phosphor name
// works too. Each page's sprite holds only the icons that page uses (see page()).
const ALIAS = { phone: "phone", chat: "whatsapp-logo", pin: "map-pin", clock: "clock", search: "magnifying-glass", arrow: "arrow-right", check: "check-circle", doc: "file-text", store: "storefront", scale: "scales", idcard: "identification-card", shield: "shield-check", share: "share-network", print: "printer", home: "house", mobile: "device-mobile-fill", info: "info", lang: "translate", list: "list-checks", star: "star-fill", bell: "bell-ringing", users: "users", award: "seal-check", whatsapp: "whatsapp-logo-fill", plus: "plus", x: "x" };
const iconName = (n) => ALIAS[n] || n;
for (const n of Object.values(ALIAS)) if (!PHOSPHOR[n]) throw new Error(`Icon ${n} missing from src/icons.mjs`);
const CAT_ICON = { cert: "doc", citizen: "user", biz: "store", loan: "hand-coins", legal: "scale", id: "idcard", other: "shield" };
const STAT_ICON = { doc: "certificate", users: "users", award: "seal-check", check: "check-circle" };
const spriteFor = (html) => {
  const used = [...new Set([...html.matchAll(/href="#i-([a-z-]+)"/g)].map((m) => m[1]))];
  return `<svg class="sprite" width="0" height="0" aria-hidden="true"><defs>${used.map((k) => { if (!PHOSPHOR[k]) throw new Error(`Unknown icon ${k}`); return `<symbol id="i-${k}" viewBox="0 0 256 256">${PHOSPHOR[k]}</symbol>`; }).join("")}</defs></svg>`;
};
const ic = (n, label) => `<svg class="ico" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}><use href="#i-${iconName(n)}"/></svg>`;

/* ---------------- fonts: Poppins, self hosted (src/fonts, from Google Fonts, SIL Open Font Licence) ---------------- */
// Latin and Devanagari files per weight; unicode-range makes the browser fetch Devanagari only where Marathi text shows.
const FONT_RANGE = {
  latin: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
  deva: "U+0900-097F, U+1CD0-1CF4, U+1CF7-1CF9, U+200C-200D, U+20A8, U+20B9, U+20F0, U+25CC, U+A830-A839, U+A8E0-A8FF",
};
const fontFiles = {};
const fontCss = readdirSync(join(SRC, "fonts")).filter((f) => /^poppins-\d+-(latin|deva)\.woff2$/.test(f)).sort().map((f) => {
  const [, w, sub] = f.match(/^poppins-(\d+)-(\w+)\.woff2$/);
  const buf = readFileSync(join(SRC, "fonts", f));
  const rel = `assets/f/${f.replace(".woff2", "")}.${sha(buf, "hex").slice(0, 8)}.woff2`;
  fontFiles[`${w}-${sub}`] = { rel, buf };
  return `@font-face{font-family:"Poppins";font-style:normal;font-weight:${w};font-display:swap;src:url(${BASE}/${rel}) format("woff2");unicode-range:${FONT_RANGE[sub]}}`;
}).join("\n");
const fontPreload = (lang) => (lang === "mr" ? ["400-deva", "500-deva"] : ["400-latin", "600-latin"]).filter((k) => fontFiles[k]).map((k) => `<link rel="preload" href="/${fontFiles[k].rel}" as="font" type="font/woff2" crossorigin>`).join("\n");

/* ---------------- assets ---------------- */
const minCss = (c) => c.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{};,>])\s*/g, "$1").replace(/;}/g, "}").replace(/:\s+/g, ":").trim();
const css = minCss(fontCss + "\n" + readFileSync(join(SRC, "styles.css"), "utf8"));
const js = readFileSync(join(SRC, "app.js"), "utf8");
const jsName = `assets/app.${sha(js, "hex").slice(0, 10)}.js`;
/* ---------------- service card deck (home page) ----------------
   Every service as a card. src/deck.js turns the row into a swipeable stack (phones) or a coverflow (wide screens),
   deals the cards in from a pile when the section comes into view, and flips a card over to its document list with a
   free document check button. Without JS it is a row of card links you scroll sideways.
   Its CSS and JS are separate hashed files, loaded on the home page only (style-src and script-src allow 'self'). */
const deckCss = minCss(readFileSync(join(SRC, "deck.css"), "utf8"));
const deckJs = readFileSync(join(SRC, "deck.js"), "utf8");
const deckFiles = { css: `assets/deck.${sha(deckCss, "hex").slice(0, 10)}.css`, js: `assets/deck.${sha(deckJs, "hex").slice(0, 10)}.js` };
const deckHead = () => `<link rel="stylesheet" href="/${deckFiles.css}">\n<script src="/${deckFiles.js}" defer></script>`;

/* ---------------- structured data ---------------- */
const BIZ_ID = site.url + "/#business";
const business = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": BIZ_ID,
  name: site.name,
  alternateName: [site.descriptor, site.nameMr, site.descriptorMr].filter(Boolean),
  url: site.url + "/",
  telephone: [site.phoneE164, site.phone2E164].filter(Boolean),
  ...(site.email ? { email: site.email } : {}),
  image: site.url + "/og.png",
  logo: site.url + "/icon-512.png",
  priceRange: "₹",
  ...(site.since ? { foundingDate: String(site.since) } : {}),
  address: { "@type": "PostalAddress", streetAddress: `${site.address.line1}, ${site.address.line2}`, addressLocality: `${site.address.locality}, ${site.address.city}`, addressRegion: site.address.region, postalCode: site.address.postalCode, addressCountry: site.address.country },
  ...(site.geo ? { geo: { "@type": "GeoCoordinates", latitude: site.geo.lat, longitude: site.geo.lng } } : {}),
  areaServed: SERVED.map((n) => ({ "@type": "Place", name: n })),
  knowsLanguage: ["mr", "hi", "en"],
  openingHoursSpecification: site.hours.week.filter((d) => d.open).map((d) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: d.day, opens: d.open, closes: d.close })),
  hasOfferCatalog: { "@type": "OfferCatalog", name: "Services", itemListElement: services.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s.name, url: abs(svcUrl(s)) } })) },
};
const crumbs = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })) });
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

/* ---------------- page shell ---------------- */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  `style-src 'self' 'sha256-${sha(css)}'`,
  "img-src 'self' data:",
  "font-src 'self'",
  ["connect-src 'self'", ...endpointOrigins].join(" "),
  "frame-src https://www.google.com https://maps.google.com",
  ["form-action 'self' https://wa.me", ...endpointOrigins].join(" "),
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "require-trusted-types-for 'script'",
  "upgrade-insecure-requests",
].join("; ");

/* ---------------- output ---------------- */
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const pages = []; // English paths of the sitemap pages; each one also exists in Marathi under /mr
const inr = new Intl.NumberFormat("en-IN"); // Western digits in both languages, as on most Marathi sites

// Feature assets (src/<name>.js|css): hashed files under assets/, linked only from the pages that use them.
const featureFiles = {};
const feature = (name, ext) => featureFiles[`${name}.${ext}`] ||= (() => {
  const raw = readFileSync(join(SRC, `${name}.${ext}`), "utf8");
  const body = ext === "css" ? minCss(raw) : raw;
  const rel = `assets/${name}.${sha(body, "hex").slice(0, 10)}.${ext}`;
  write(rel, body);
  return "/" + rel;
})();

const kw = (s) => [s.name, s.nameMr, s.keywords, site.categories[s.category].name, site.categories[s.category].nameMr].join(" ").toLowerCase();

/* ---------------- one language: shared fragments, components and pages ---------------- */
// buildLang("en") writes the English pages (/…), buildLang("mr") the Marathi ones (/mr/…).
// The body below is not indented, so the long HTML templates stay readable.
function buildLang(lang) {
LANG = lang;
if (isMr()) services.filter((s) => !servicesMr[s.slug]).forEach((s) => warnings.push(`No Marathi text for ${s.name} (src/data/services.mr.json): its /mr page shows the English`));
const NAME = T(site.name, site.nameMr);
const DESC = T(site.descriptor, site.descriptorMr);
const A = isMr() ? { ...site.address, ...site.addressMr } : site.address;
const branchesL = branches.map((b) => (isMr() ? { ...b, name: b.nameMr || b.name, line1: b.line1Mr || b.line1, locality: b.localityMr || b.locality, city: b.cityMr || b.city } : b));
const addrHtml = (sep = ",<br>") => `${esc(A.line1)}${sep}${esc(A.line2)}${sep}${esc(A.locality)}, ${esc(A.city)} ${esc(A.postalCode)}`;
const hoursSummary = hoursSummaryText();
const waGeneral = wa(T(`Hello ${site.name}, I need help with a service.`, `नमस्कार ${site.nameMr}, मला एका सेवेसाठी मदत हवी आहे.`));
const callTxt = `${T("Call", "कॉल करा")} ${esc(site.phoneDisplay)}`;
const siteData = JSON.stringify({ name: NAME, area: T(AREA, AREA_MR), phone: PHONES, tel: site.phoneE164, whatsapp: site.whatsapp, hours: site.hours.week });
const HOME = T("Home", "मुख्यपृष्ठ");
// Breadcrumbs: [[text, English path], …]; the last one is the current page
const crumbsNav = (items) => `<nav class="crumbs caption-2" aria-label="${T("Breadcrumb", "तुम्ही येथे आहात")}"><ol>${items.map(([t, h], i) => (i === items.length - 1 ? `<li aria-current="page">${esc(t)}</li>` : `<li><a href="${P(h)}">${esc(t)}</a></li>`)).join("")}</ol></nav>`;
const crumbsLd = (items) => crumbs(items.map(([n, p]) => [n, P(p)]));

/* ---- shared fragments ---- */
// Primary action on every page: a free document check on WhatsApp (the visitor sends photos, the centre checks them free).
const CHECK = T("Get a free document check", "कागदपत्रे मोफत तपासून घ्या");
const waCheck = wa(T(`Hello ${site.name}, I would like a free document check. The service I need is: `, `नमस्कार ${site.nameMr}, मला कागदपत्रांची मोफत तपासणी हवी आहे. मला हवी असलेली सेवा: `));
const waCheckFor = (s) => wa(T(`Hello ${site.name}, I would like a free document check for ${s.name}. I am sending photos of my documents here.`, `नमस्कार ${site.nameMr}, मला कागदपत्रांची मोफत तपासणी हवी आहे. सेवा: ${s.nameMr}. माझ्या कागदपत्रांचे फोटो इथे पाठवत आहे.`));
const waChecklistFor = (s) => wa(T(`Hello ${site.name}, please send me the document checklist for ${s.name}.`, `नमस्कार ${site.nameMr}, कृपया ${s.nameMr || s.name} साठी कागदपत्रांची यादी पाठवा.`));
const NAV = [["/services", T("Services", "सेवा")], ["/#how", T("How it works", "प्रक्रिया")], ["/about", T("About", "आमच्याविषयी")], ["/contact", T("Contact", "संपर्क")]];
const navLink = ([h, t], path) => `<a class="title-4" href="${P(h)}"${h === path ? ' aria-current="page"' : ""}>${t}</a>`;
// English | मराठी: the same page in the other language. (404 is one shared page: it offers the Marathi home.)
// In the floating bar only the other language shows; the mobile menu shows both.
const langSwitch = (path, label = T("Language", "भाषा")) => `<nav class="lang" aria-label="${label}">${Object.entries(LANGS).map(([k, l]) => (k === LANG
  ? `<span class="title-4" lang="${k}" aria-current="true">${l.name}</span>`
  : `<a class="title-4" href="${inLang(path === "/404" ? "/" : path, k)}" lang="${k}" hreflang="${l.html}">${ic("lang")}${l.name}</a>`)).join("")}</nav>`;
const [nameFirst, ...nameRest] = NAME.split(" ");
// Floating navigation (skill B7): a compact glass bar, centred, as wide as its content. Below 1024 px the links move
// into a full height menu panel (a <details>, so it also opens without JS).
// Moving services bar, like the notice tickers on government sites: every service flows right to left without end.
// It is fixed at the top of every page, above the floating navigation, so it is always on screen. src/app.js moves
// it, with a copy of the list for a seamless loop. It stops on hover, can be dragged or swiped by hand, and has a
// Pause button the device remembers. Without JS it is a strip you can
// scroll sideways. The moving links are hidden from screen readers and the Tab key (dozens of tab stops at the top of every
// page would be too many); "All services" in the bar and the menu reach the same pages.
const ticker = () => `<div class="tkr" data-tkr>
<a class="tkr-tag button-sm" href="${P("/services")}"><i aria-hidden="true"></i>${T("All services", "सर्व सेवा")}</a>
<div class="tkr-view" aria-hidden="true"><ul class="tkr-list">${services.map((s) => `<li><a href="${svcUrl(s)}" tabindex="-1" draggable="false" data-c="${s.category}"><span class="tkr-ico">${ic(CAT_ICON[s.category])}</span><b class="caption-1">${esc(sName(s))}</b>${sAlt(s) ? `<small class="caption-5" lang="${other()}">${esc(sAlt(s))}</small>` : ""}</a></li>`).join("")}</ul></div>
<button class="tkr-play" type="button" data-tkr-play hidden aria-label="${T("Pause the moving services bar", "सरकणारी सेवा-पट्टी थांबवा")}"><span data-i="pause">${ic("pause-fill")}</span><span data-i="play">${ic("play-fill")}</span></button>
</div>`;
const header = (path, waHref) => `
<a class="skip button-sm" href="#main">${T("Skip to content", "मुख्य मजकुराकडे जा")}</a>
${ticker()}
<div class="nav-wrap">
<header class="nav">
<a class="brand" href="${P("/")}" aria-label="${esc(NAME)}, ${T("home", "मुख्यपृष्ठ")}"${path === "/" ? ' aria-current="page"' : ""}>${logoImg({ w: 62, sizes: "62px", alt: "" })}<span class="brand-txt body-4">${esc(nameFirst)}<span class="brand-x"> ${esc(nameRest.join(" "))}</span></span></a>
<nav class="nav-links" aria-label="${T("Main", "मुख्य मेनू")}">${NAV.map((n) => navLink(n, path)).join("")}</nav>
<div class="nav-tools">
${langSwitch(path)}
<button class="iconbtn button-sm" id="textsize" type="button" aria-pressed="false" title="${T("Larger text", "मोठा मजकूर")}"><span aria-hidden="true">A+</span><span class="sr">${T("Larger text", "मोठा मजकूर")}</span></button>
<a class="btn btn-wa btn-sm nav-cta" href="${waHref}" ${ext}>${ic("chat")}${T("Free document check", "मोफत तपासणी")}</a>
<details class="menu"><summary aria-label="${T("Menu", "मेनू")}"><span class="bars" aria-hidden="true"><i></i><i></i></span></summary>
<div class="menu-panel">
<nav class="menu-links" aria-label="${T("Menu", "मेनू")}">${[["/", HOME], ...NAV].map(([h, t]) => `<a class="heading-5" href="${P(h)}"${h === path ? ' aria-current="page"' : ""}>${t}${ic("arrow")}</a>`).join("")}</nav>
<div class="menu-foot">
<a class="btn btn-wa btn-lg" href="${waHref}" ${ext}>${ic("chat")}${CHECK}</a>
<a class="btn btn-ghost" href="${tel}">${ic("phone")}${callTxt}</a>
${tel2 ? `<a class="btn btn-ghost" href="${tel2}">${ic("phone")}${T("Call", "कॉल करा")} ${esc(site.phone2Display)}</a>` : ""}
${langSwitch(path)}
</div>
</div>
</details>
</div>
</header>
</div>`;

const disclaimer = `<div class="notice">${ic("info")}<p class="body-6">${T(
  `<strong>${esc(site.name)} is a private facilitation centre, not a government office.</strong> We help you prepare and file applications. Government fees are charged as per the official rate, plus our service charge${site.centreId ? `. Centre ID: ${esc(site.centreId)}` : ""}.`,
  `<strong>${esc(site.nameMr)} हे खासगी सुविधा केंद्र आहे, सरकारी कार्यालय नाही.</strong> आम्ही तुम्हाला अर्ज तयार करण्यास व दाखल करण्यास मदत करतो. सरकारी शुल्क अधिकृत दराने आकारले जाते, त्याशिवाय आमचे सेवा शुल्क लागते${site.centreId ? `. केंद्र क्रमांक: ${esc(site.centreId)}` : ""}.`,
)}</p></div>`;

// Floating Call + WhatsApp buttons. `waHref` lets a service page prefill its own message. On pages with a hero they wait
// (fab-away) until the hero's WhatsApp button has scrolled off, so the first screen has a single action (src/app.js).
const waLbl = T("Chat on WhatsApp", "WhatsApp वर बोला");
const fab = (waHref, away) => `<nav class="fab${away ? " fab-away" : ""}" aria-label="${T("Quick contact", "त्वरित संपर्क")}"${away ? " data-fab" : ""}>
<a class="fab-btn fab-call" href="${tel}" aria-label="${callTxt}"><span class="fab-ico">${ic("mobile")}</span><span class="fab-lbl caption-1" aria-hidden="true">${callTxt}</span></a>
<a class="fab-btn fab-wa" href="${waHref}" ${ext} aria-label="${waLbl}"><span class="fab-ico">${ic("whatsapp")}</span><span class="fab-lbl caption-1" aria-hidden="true">${waLbl}</span></a>
</nav>`;

const footer = (waHref = waGeneral, away = false) => `
<footer class="ftr"><div class="wrap">
<div class="ftr-grid">
<div class="ftr-brand"><div class="ftr-logo">${logoImg({ w: 99 })}</div><h2 class="body-1">${esc(NAME)}</h2><address class="body-6">${addrHtml(", ")}</address>
<ul class="body-6 mt-s"><li><a href="${tel}">${callTxt}</a></li>${tel2 ? `<li><a href="${tel2}">${T("Call", "कॉल करा")} ${esc(site.phone2Display)}</a></li>` : ""}<li><a href="${waGeneral}" ${ext}>WhatsApp ${esc(site.phoneDisplay)}</a></li>${site.phone2Display ? `<li><a href="${waNum(site.whatsapp2)}" ${ext}>WhatsApp ${esc(site.phone2Display)}</a></li>` : ""}${site.email ? `<li><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>` : ""}<li>${esc(hoursSummary)}</li></ul>${branchesL.map((b) => `<p class="body-6 mt-s"><strong>${esc(b.name)}</strong><br>${esc(b.line1)}, ${esc(b.locality)}, ${esc(b.city)} ${esc(b.postalCode)}</p>`).join("")}</div>
<div><h2 class="body-1">${T("Certificates", "प्रमाणपत्रे")}</h2><ul class="body-6">${services.filter((s) => s.category === "cert").slice(0, 6).map((s) => `<li><a href="${svcUrl(s)}">${esc(sName(s))}</a></li>`).join("")}</ul></div>
<div><h2 class="body-1">${T("Licences &amp; legal", "परवाने व कायदेशीर")}</h2><ul class="body-6">${services.filter((s) => ["biz", "legal"].includes(s.category) && s.popular).concat(services.filter((s) => s.slug === "udyam-registration-msme")).slice(0, 6).map((s) => `<li><a href="${svcUrl(s)}">${esc(sName(s))}</a></li>`).join("")}<li><a href="${P("/services")}">${T(`All ${services.length} services`, `सर्व ${services.length} सेवा`)}</a></li></ul></div>
<div><h2 class="body-1">${T("About", "आमच्याविषयी")}</h2><ul class="body-6"><li><a href="${P("/about")}">${T("About us", "आमच्याविषयी")}</a></li><li><a href="${P("/contact")}">${T("Contact &amp; directions", "संपर्क व पत्ता")}</a></li><li><a href="${P("/feedback")}">${T("Feedback &amp; reviews", "अभिप्राय व रिव्ह्यू")}</a></li><li><a href="${P("/privacy-policy")}">${T("Privacy policy", "गोपनीयता धोरण")}</a></li><li><a href="${P("/terms")}">${T("Terms of service", "सेवेच्या अटी")}</a></li></ul></div>
</div>
<div class="ftr-base">
${site.tagline ? `<p class="ftr-tag body-6"><span lang="mr"><strong>${esc(site.tagline)}</strong><br>${esc(site.taglineSub)}</span><br><span class="caption-2">${isMr() ? esc(site.areaLineMr) : esc(site.areaLine)}</span></p>` : ""}
<p class="caption-5">© ${YEAR} ${esc(NAME)}. ${site.centreId
  ? T(`Aaple Sarkar Seva Kendra, Centre ID ${esc(site.centreId)}. A privately run centre in ${esc(AREA)}, ${esc(CITY)}, not a government office.`, `आपले सरकार सेवा केंद्र, केंद्र क्रमांक ${esc(site.centreId)}. ${esc(AREA_MR)}, ${esc(CITY_MR)} येथील खासगीरीत्या चालवले जाणारे केंद्र, सरकारी कार्यालय नाही.`)
  : T(`A private facilitation centre in ${esc(AREA)}, ${esc(CITY)}. Not a government office.`, `${esc(AREA_MR)}, ${esc(CITY_MR)} येथील खासगी सुविधा केंद्र. सरकारी कार्यालय नाही.`)} ${T("Government fees as per official rates; service charges apply.", "सरकारी शुल्क अधिकृत दरानुसार; सेवा शुल्क लागू.")}</p>
<nav class="ftr-legal caption-4" aria-label="${T("Legal", "कायदेशीर")}"><a href="${P("/privacy-policy")}">${T("Privacy policy", "गोपनीयता धोरण")}</a><a href="${P("/terms")}">${T("Terms of service", "सेवेच्या अटी")}</a></nav>
</div>
</div></footer>
${fab(waHref, away)}`;

function page({ path, title, description, body, schema = [], ogType = "website", head = "", waHref, hero = false }) {
  const here = P(path), url = abs(here), waTop = waHref || waCheck;
  if (title.length > 65) warnings.push(`Long title (${title.length}) on ${here}`);
  if (description.length > 165 || description.length < 70) warnings.push(`Description length ${description.length} on ${here}`);
  // Each page names its other-language twin, so Google shows Marathi searchers the /mr page
  const alternates = path === "/404" ? "" : "\n" + Object.entries(LANGS).map(([k, l]) => `<link rel="alternate" hreflang="${l.html}" href="${abs(inLang(path, k))}">`).join("\n") + `\n<link rel="alternate" hreflang="x-default" href="${abs(path)}">`;
  const html = `<!doctype html>
<html lang="${LANGS[LANG].html}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">${alternates}
<meta name="theme-color" content="#ffffff">${PAGES_URL ? '\n<meta name="robots" content="noindex">' : ""}
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${esc(NAME)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${PAGES_URL ? PAGES_URL + (here === "/" ? "/" : here) : url}">
<meta property="og:image" content="${PAGES_URL || site.url}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(NAME)}, ${esc(DESC)}. ${T("Call or WhatsApp", "कॉल किंवा WhatsApp:")} ${esc(PHONES)}">
<meta property="og:locale" content="${LANGS[LANG].og}">
<meta property="og:locale:alternate" content="${LANGS[other()].og}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
${fontPreload(LANG)}
${head}
<style>${css}</style>
<script src="/${jsName}" defer></script>
${schema.map(ld).join("\n")}
</head>
<body>
<!--sprite-->
${header(path, waTop)}
<main id="main">
${body}
</main>
${footer(waTop, hero)}
<script type="application/json" id="site-data">${siteData.replace(/</g, "\\u003c")}</script>
</body>
</html>`;
  const marks = html.includes('href="#tc-') ? certMarks(T("CHECKED", "तपासले"), T(BRAND.toUpperCase(), BRAND_MR), T(BRAND.length > 10 ? "1" : "1.6", ".2")) : "";
  return rebase(html.replace("<!--sprite-->", spriteFor(html) + marks).replace(/\n\s+/g, "\n"));
}
// English path → its file: /about → about.html (English) or mr/about.html (Marathi); the Marathi home is mr.html (served at /mr)
const emit = (path, file, opts) => {
  write(isMr() ? (file === "index.html" ? "mr.html" : `mr/${file}`) : file, page({ path, ...opts }));
  if (!isMr()) pages.push(path);
};

/* ---- components ---- */
// One compact row per service. The small line is the name in the other language.
const row = (s) => `<li data-svc data-k="${esc(kw(s))}"><a class="svc-row" href="${svcUrl(s)}" data-c="${s.category}">
<span class="svc-ico">${ic(CAT_ICON[s.category])}</span>
<span class="svc-txt"><b class="title-3">${esc(sName(s))}</b><small class="caption-5" lang="${other()}">${esc(sAlt(s))}</small></span>
<span class="svc-docs caption-4">${hasDocs(s) ? `${ic("files")}${s.documents.length} ${T("documents needed", "कागदपत्रे लागतात")}` : `${ic("chat")}${T("Checklist on WhatsApp", "यादी WhatsApp वर")}`}</span>${ic("arrow")}</a></li>`;

// "Service desk": category tabs + the list for the chosen tab, with an optional search. Without JS every list shows, stacked.
const desk = ({ search = false, level = 3 } = {}) => {
  const groups = [
    { key: "popular", name: "Popular", nameMr: "लोकप्रिय", icon: "star", items: services.filter((s) => s.popular) },
    ...Object.entries(site.categories).map(([k, c]) => ({ key: k, name: c.name, nameMr: c.nameMr, icon: CAT_ICON[k], items: services.filter((s) => s.category === k) })),
  ].map((g) => ({ ...g, t: T(g.name, g.nameMr), alt: T(g.nameMr, g.name) }));
  const h = `h${level}`;
  return `
<div class="desk${search ? " desk-search" : ""}" data-desk>
${search ? `<div class="search desk-q"><label class="sr" for="desk-q">${T("Search all services", "सर्व सेवा शोधा")}</label>${ic("search")}<input id="desk-q" data-q type="search" placeholder="${T("Search, for example caste, income, rent", "शोधा, उदा. जात, उत्पन्न, भाडेकरार")}" autocomplete="off" enterkeyhint="search"></div>
<p class="count caption-2" data-count aria-live="polite">${T(`All ${services.length} services`, `सर्व ${services.length} सेवा`)}</p>` : ""}
<div class="desk-body">
<div class="desk-tabs" role="tablist" aria-label="${T("Service categories", "सेवांचे प्रकार")}" data-js hidden>${groups.map((g, i) => `<button class="desk-tab" type="button" role="tab" id="tab-${g.key}" aria-controls="panel-${g.key}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-c="${g.key}"><span class="desk-tab-ico">${ic(g.icon)}</span><span class="desk-tab-txt"><b class="title-4">${esc(g.t)}</b><small class="caption-5" lang="${other()}">${esc(g.alt)}</small></span><span class="desk-count caption-3">${g.items.length}</span></button>`).join("")}</div>
<div class="desk-panels">
${groups.map((g) => `<section class="desk-panel" id="panel-${g.key}" data-panel="${g.key}">
<${h} class="desk-h heading-6">${esc(g.t)} <span class="caption-1" lang="${other()}">${esc(g.alt)}</span><span class="desk-h-n caption-2">${T(`${g.items.length} services`, `${g.items.length} सेवा`)}</span></${h}>
<ul class="desk-list">${g.items.map(row).join("")}</ul></section>`).join("")}
<div class="empty" data-empty><span class="empty-ico">${ic("search")}</span><p class="heading-6">${T("No service matched your search", "तुमच्या शोधाशी जुळणारी सेवा सापडली नाही")}</p><p class="body-3 muted">${T("We handle many more government services. Tell us what you need and we will tell you how to apply.", "आम्ही इतरही अनेक सरकारी सेवा देतो. तुम्हाला काय हवे ते सांगा, अर्ज कसा करायचा ते आम्ही सांगू.")}</p><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}${T("Ask on WhatsApp", "WhatsApp वर विचारा")}</a></div>
</div>
</div>
<p class="desk-foot caption-2">${T("Can't find your service?", "तुमची सेवा सापडली नाही?")} <a href="${waGeneral}" ${ext}>${T("Ask us on WhatsApp", "WhatsApp वर विचारा")}</a>${search ? "" : ` · <a href="${P("/services")}">${T(`Browse all ${services.length} services`, `सर्व ${services.length} सेवा पाहा`)}</a>`}</p>
</div>`;
};

const deck = () => {
  const order = [...services.filter((s) => s.popular), ...services.filter((s) => !s.popular)];
  const card = (s) => {
    // up to five documents for the back; deck.js keeps as many as fit and counts the rest
    const cat = site.categories[s.category], docs = sText(s, "documents"), shown = docs.slice(0, 5), more = docs.length - shown.length, none = !hasDocs(s);
    const name = sName(s), id = `dk-${s.slug}`;
    return `<li class="dcard" data-c="${s.category}" data-pop="${s.popular ? 1 : 0}" data-name="${esc(name)}" data-label="${esc(none ? T(`${name}, checklist on WhatsApp. Show details`, `${name}, यादी WhatsApp वर. तपशील दाखवा`) : T(`${name}, ${docs.length} documents. Show the document list`, `${name}, ${docs.length} कागदपत्रे. कागदपत्रांची यादी दाखवा`))}"><div class="dcard-tilt"><div class="dcard-in">
<a class="dcard-face dcard-front paper" href="${svcUrl(s)}" draggable="false">
${certFace(s, `${T("Tap to see the documents", "कागदपत्रे पाहण्यासाठी टॅप करा")}${ic("arrows-clockwise")}`)}
</a>
<div class="dcard-face dcard-back paper" id="${id}" hidden><div class="cert-frame">${certOrn}
<span class="cert-cat caption-3">${none ? T("Document checklist", "कागदपत्रांची यादी") : T("Documents you need", "आवश्यक कागदपत्रे")}</span>
<b class="dc-bh title-3">${esc(name)}</b>
<span class="cert-rule" aria-hidden="true"></span>
${none ? `<p class="dc-nodocs body-6">${T("The document checklist for your case is sent on WhatsApp. Message us and we reply with the list.", "तुमच्या कामासाठीची कागदपत्रांची यादी WhatsApp वर पाठवली जाते. आम्हाला संदेश पाठवा, आम्ही यादी पाठवू.")}</p>` : `<ul class="dc-docs" data-total="${docs.length}">${shown.map((d) => `<li class="body-6"><span class="dc-tick" aria-hidden="true"></span><span>${esc(d)}</span></li>`).join("")}</ul>
<p class="dc-more caption-4" data-tpl="${T("+ {n} more on the full checklist", "+ आणखी {n} कागदपत्रे संपूर्ण यादीत")}"${more > 0 ? "" : " hidden"}>${T(`+ ${more} more on the full checklist`, `+ आणखी ${more} कागदपत्रे संपूर्ण यादीत`)}</p>`}
<div class="dc-acts"><a class="btn btn-wa btn-sm" href="${none ? waChecklistFor(s) : waCheckFor(s)}" ${ext}>${ic("chat")}${none ? T("Get the checklist", "यादी मिळवा") : T("Free document check", "मोफत तपासणी")}<span class="sr">${T(` for ${esc(s.name)}`, `: ${esc(name)}`)}</span></a><div><a class="btn btn-ghost btn-sm" href="${svcUrl(s)}">${none ? T("Service details", "सेवेची माहिती") : T("Full checklist", "संपूर्ण यादी")}<span class="sr">${T(` for ${esc(s.name)}`, `: ${esc(name)}`)}</span></a><button class="btn btn-ghost btn-sm" type="button" data-flip>${T("Flip back", "मागे फिरवा")}</button></div></div>
</div></div>
</div></div></li>`;
  };
  const chips = [["all", T("All", "सर्व"), order.length], ["popular", T("Popular", "लोकप्रिय"), order.filter((s) => s.popular).length], ...Object.entries(site.categories).map(([k, c]) => [k, T(c.name, c.nameMr), services.filter((s) => s.category === k).length])];
  return `<div class="deck" data-deck>
<div class="deck-chips" role="group" aria-label="${T("Show cards for", "कार्डे दाखवा")}" data-js hidden>${chips.map(([k, t, n], i) => `<button class="deck-chip button-sm" type="button" data-f="${k}" data-c="${k}" aria-pressed="${i === 0}">${esc(t)}<span class="caption-3">${n}</span></button>`).join("")}</div>
<ol class="deck-track" aria-label="${T("Service cards", "सेवा कार्डे")}">${order.map(card).join("")}</ol>
<p class="deck-hint caption-3" aria-hidden="true" data-js hidden>${ic("hand-swipe-left")}${T("Swipe for more", "पुढील कार्डासाठी सरकवा")}</p>
<div class="deck-bar" data-js hidden>
<button class="deck-nav deck-prev" type="button" aria-label="${T("Previous card", "मागील कार्ड")}">${ic("caret-left")}</button>
<div class="deck-meter"><p class="deck-count title-3" aria-live="polite"><b data-n>1</b> / <span data-t>${order.length}</span><span class="sr" data-now></span></p><div class="deck-progress" aria-hidden="true"><i></i></div></div>
<button class="deck-nav deck-next" type="button" aria-label="${T("Next card", "पुढील कार्ड")}">${ic("caret-right")}</button>
</div>
<div class="deck-tools" data-js hidden><button class="btn btn-ghost btn-sm" type="button" data-flipcur>${ic("arrows-clockwise")}${T("Flip card", "कार्ड फिरवा")}</button><button class="btn btn-ghost btn-sm" type="button" data-shuffle>${ic("shuffle")}${T("Shuffle", "क्रम बदला")}</button><button class="btn btn-ghost btn-sm deck-auto" type="button" data-auto hidden><span data-i="pause">${ic("pause-fill")}${T("Pause", "थांबवा")}</span><span data-i="play">${ic("play-fill")}${T("Play", "सुरू करा")}</span></button></div>
<p class="deck-tip caption-2" data-js hidden><span class="tip-touch">${T("Swipe for more. Tap a card to see its documents.", "पुढील कार्डासाठी सरकवा. कागदपत्रे पाहण्यासाठी कार्डावर टॅप करा.")}</span><span class="tip-mouse">${T("Drag, use the arrows or the ← → keys. Click a card to flip it.", "ओढा, बाण वापरा किंवा ← → की दाबा. कार्ड फिरवण्यासाठी त्यावर क्लिक करा.")}</span></p>
</div>
<p class="deck-foot body-6"><a class="link-arrow" href="${P("/services")}">${T(`Search all ${services.length} services`, `सर्व ${services.length} सेवांमध्ये शोधा`)}${ic("arrow")}</a><span>${T("Can't find yours?", "तुमची सेवा सापडत नाही?")} <a href="${waGeneral}" ${ext}>${T("Ask us on WhatsApp", "WhatsApp वर विचारा")}</a></span></p>`;
};

const hoursTable = () => `<table class="hours"><caption class="sr">${T("Opening hours", "कामकाजाच्या वेळा")}</caption><tbody>${site.hours.week.map((d) => `<tr data-day="${d.day}"><th scope="row">${dayName(d.day)}</th><td>${d.open ? `${nice(d.open)} – ${nice(d.close)}` : T("Closed", "बंद")}</td></tr>`).join("")}</tbody></table>${site.hours.confirmed ? "" : `<p class="caption-2 muted mt-s">${T("Hours are being confirmed. Please call before visiting.", "वेळा अजून निश्चित होत आहेत. येण्यापूर्वी कृपया फोन करा.")}</p>`}`;

const branchHtml = () => branchesL.map((b) => `<p class="branch body-6"><strong class="body-4">${esc(b.name)}</strong>${esc(b.line1)}, ${esc(b.locality)}, ${esc(b.city)} ${esc(b.postalCode)}</p>`).join("");
const statusPill = () => `<p class="status caption-1" data-status><i aria-hidden="true"></i><span>${esc(hoursSummary)}</span></p>`;

const mapBox = () => `<div class="map"><div class="map-pin">${ic("pin")}<p class="body-3"><strong>${esc(A.locality)}, ${esc(A.city)} ${esc(A.postalCode)}</strong>${site.landmark ? `<br><span class="caption-2 muted">${esc(T(site.landmark, site.addressMr?.landmark || site.landmark))}</span>` : ""}</p><div class="btn-row"><a class="btn btn-sm" href="${directions}" ${ext}>${ic("navigation-arrow")}${T("Get directions", "मार्ग पाहा")}</a><button class="btn btn-ghost btn-sm" type="button" data-map="${esc(mapEmbed + T("", "&hl=mr"))}">${T("Show map here", "नकाशा इथे दाखवा")}</button></div></div></div>`;

// How it works: three steps (skill A2). Paying comes at step 2, when filing starts.
const steps = [
  ["camera", T("Send photos on WhatsApp", "WhatsApp वर फोटो पाठवा"), T("Tell us the service and send photos of the papers you have. We check them free and reply with anything that is missing.", "कोणती सेवा हवी ते सांगा आणि तुमच्याकडील कागदपत्रांचे फोटो पाठवा. आम्ही ते मोफत तपासून काय कमी आहे ते कळवतो.")],
  ["map-pin", T("Visit once with the originals", "मूळ कागदपत्रे घेऊन एकदा या"), T("We verify the originals, take a photo or fingerprints where the service needs them, and file your application. This is when you pay.", "आम्ही मूळ कागदपत्रे पडताळतो, सेवेसाठी लागल्यास फोटो किंवा बोटांचे ठसे घेतो आणि तुमचा अर्ज दाखल करतो. पैसे याच टप्प्यावर द्यायचे.")],
  ["seal-check", T("We follow up until it is issued", "प्रमाणपत्र मिळेपर्यंत पाठपुरावा"), T("We track the application, update you on WhatsApp and tell you when it is ready to collect or download.", "आम्ही अर्जाची स्थिती पाहत राहतो, WhatsApp वर कळवतो आणि प्रमाणपत्र घेण्यासाठी किंवा डाउनलोडसाठी तयार झाले की सांगतो.")],
];
const stepsHtml = `<ol class="steps">${steps.map(([icon, h, p], i) => `<li class="step reveal"><div class="step-top"><span class="step-ico">${ic(icon)}</span><span class="step-n caption-3">${T(`Step ${i + 1}`, `पायरी ${i + 1}`)}</span></div><h3 class="heading-6">${h}</h3><p class="body-6">${p}</p></li>`).join("")}</ol>`;

// Benefits: outcome first, then the detail (skill A5). The two promises are the owner's: free check, pay after filing starts.
const BENEFITS = {
  check: ["camera", T("Free document check", "मोफत कागदपत्र तपासणी"), T("Send photos on WhatsApp. We tell you what is missing before you make the trip.", "WhatsApp वर फोटो पाठवा. येण्यापूर्वीच काय कमी आहे ते आम्ही सांगतो.")],
  pay: ["hand-coins", T("Pay only when filing starts", "अर्जाचे काम सुरू झाल्यावरच पैसे"), T("Advice and the document check cost nothing. You pay when we start your application.", "सल्ला आणि कागदपत्र तपासणी मोफत. तुमच्या अर्जाचे काम सुरू करताना तुम्ही पैसे देता.")],
  updates: ["bell", T("Updates on WhatsApp", "WhatsApp वर अपडेट"), T("We message you at each step, so you do not have to keep calling or visiting.", "प्रत्येक टप्प्यावर आम्ही मेसेज करतो, त्यामुळे सारखे फोन करण्याची किंवा चकरा मारण्याची गरज नाही.")],
  lang: ["lang", T("Help in Marathi, Hindi and English", "मराठी, हिंदी आणि इंग्रजीत मदत"), T("Forms and rules explained in the language you are comfortable with.", "अर्ज आणि नियम तुम्हाला सोयीच्या भाषेत समजावून सांगतो.")],
};
const benefitsHtml = (keys) => `<ul class="benefits ${keys.length === 4 ? "four" : "three"}">${keys.map((k) => { const [icon, h, p] = BENEFITS[k]; return `<li class="benefit reveal"><span class="benefit-ico">${ic(icon)}</span><h3 class="heading-6">${h}</h3><p class="body-6">${p}</p></li>`; }).join("")}</ul>`;

// Tagline reveal (skill B11): src/app.js lights the words one by one as they cross a line on the screen.
const tagline = () => `<section class="tagline" aria-label="${T("Our promise", "आमचे वचन")}"><div class="wrap"><p class="tagline-text heading-4 md:heading-2" data-tagline>${T("Send your papers once.<br>We check them, file them<br>and follow up<br>until it is issued.", "कागदपत्रे एकदाच पाठवा.<br>तपासणी, अर्ज आणि पाठपुरावा<br>प्रमाणपत्र मिळेपर्यंत आम्ही करतो.")}</p>${isMr() && site.tagline ? `<p class="tagline-sub body-3" lang="mr"><strong>${esc(site.tagline)}</strong><br>${esc(site.taglineSub)}<br><span class="caption-2">${esc(site.areaLineMr)}</span></p>` : ""}</div></section>`;

// Certificate cards: one design for the hero's three (certFan) and the home page deck (deck()). The crest and the seal
// are the centre's own marks, not government ones. Their SVG symbols go into every page that uses them (page()).
const certMarks = (() => {
  const f1 = (n) => n.toFixed(1);
  // seal: a serrated rosette with two ribbon tails; crest: the centre's monogram (site.json → monogram) in a gold wreath; corner: a gold flourish
  const star = Array.from({ length: 48 }, (_, k) => { const a = (Math.PI * k) / 24 - Math.PI / 2, r = k % 2 ? 28.6 : 31.5; return `${f1(40 + r * Math.cos(a))},${f1(40 + r * Math.sin(a))}`; }).join(" ");
  const leaves = [-1, 1].flatMap((side) => [0, 1, 2, 3, 4].map((k) => {
    const t = ((28 + k * 26) * Math.PI) / 180, x = 36 + side * 21 * Math.sin(t), y = 25 + 21 * Math.cos(t);
    const ang = (Math.atan2(-Math.sin(t), side * Math.cos(t)) * 180) / Math.PI + side * 22;
    return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="4.8" ry="2" transform="rotate(${f1(ang)} ${f1(x)} ${f1(y)})"/>`;
  })).join("");
  return (top, bottom, ls) => `<svg class="sprite" width="0" height="0" aria-hidden="true"><defs>
<path id="tc-top" d="M23 40a17 17 0 0 1 34 0"/><path id="tc-bot" d="M19.5 40a20.5 20.5 0 0 0 41 0"/>
<symbol id="tc-seal" viewBox="0 0 80 100"><path d="M27 56 15 96l8.5-6 7 8.5L39 61z" fill="#141d30"/><path d="M53 56l12 40-8.5-6-7 8.5L41 61z" fill="#2b3956"/><polygon points="${star}" fill="#b8913f"/><circle cx="40" cy="40" r="27" fill="none" stroke="#8a6a2a" stroke-opacity=".5" stroke-width=".6"/><circle cx="40" cy="40" r="24.5" fill="none" stroke="#f6e7bf" stroke-opacity=".9" stroke-width=".9"/><circle cx="40" cy="40" r="14.2" fill="none" stroke="#141d30" stroke-opacity=".35" stroke-width=".6" stroke-dasharray="1 1.5"/><g font-family="Poppins,sans-serif" font-size="5.4" font-weight="600" letter-spacing="${ls}" fill="#141d30"><text><textPath href="#tc-top" startOffset="50%" text-anchor="middle">${top}</textPath></text><text><textPath href="#tc-bot" startOffset="50%" text-anchor="middle">${bottom}</textPath></text></g><path d="M33.5 40.5l4.6 4.6 9-9.6" fill="none" stroke="#141d30" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="tc-crest" viewBox="0 0 72 50"><g fill="#b08a3e">${leaves}</g><circle cx="36" cy="25" r="18.6" fill="none" stroke="#b08a3e" stroke-width=".8" stroke-dasharray="1.2 1.6"/><circle cx="36" cy="25" r="16.5" fill="currentColor"/><circle cx="36" cy="25" r="13.8" fill="none" stroke="#efd9a0" stroke-width="1"/><text x="36" y="29.4" text-anchor="middle" font-family="Poppins,sans-serif" font-size="12" font-weight="600" fill="#fff" letter-spacing=".4">${esc(MONO)}</text></symbol>
<symbol id="tc-corner" viewBox="0 0 20 20" overflow="visible"><path d="M0 13A13 13 0 0 0 13 0" fill="none" stroke="#b08a3e" stroke-width="1"/><path d="M0 7.5A7.5 7.5 0 0 0 7.5 0" fill="none" stroke="#b08a3e" stroke-opacity=".55" stroke-width=".8"/><path d="M6.6 3.4l3.2 3.2-3.2 3.2-3.2-3.2z" fill="#b08a3e"/></symbol>
</defs></svg>`;
})();
// the gold corners and a faint crest behind the text, drawn over the frame (the frame's own lines are box-shadows)
const certOrn = `<svg class="cert-orn" aria-hidden="true"><svg x="50%" y="56%" overflow="visible"><use class="cert-wm" href="#tc-crest" x="-80" y="-56" width="160" height="112"/></svg><use href="#tc-corner" width="20" height="20"/><svg x="100%" overflow="visible"><use href="#tc-corner" width="20" height="20" transform="scale(-1 1)"/></svg><svg y="100%" overflow="visible"><use href="#tc-corner" width="20" height="20" transform="scale(1 -1)"/></svg><svg x="100%" y="100%" overflow="visible"><use href="#tc-corner" width="20" height="20" transform="scale(-1 -1)"/></svg></svg>`;
const feeText = (s) => (s.fee != null ? `₹${Number(s.fee).toLocaleString("en-IN")}+` : T("Ask us", "विचारा"));
// The front of a certificate. `go` is the last line: "See the documents" (hero, a link) or "Tap to see…" (deck, a flip).
const certFace = (s, go) => {
  const cat = site.categories[s.category], name = sName(s);
  return `<span class="cert-frame">${certOrn}
<span class="cert-cat caption-3">${esc(T(cat.name, cat.nameMr))}</span>
<svg class="cert-crest" aria-hidden="true"><use href="#tc-crest"/></svg>
<span class="cert-name title-3 md:heading-6">${esc(name)}</span>
${sAlt(s) ? `<span class="cert-alt caption-2" lang="${other()}">${esc(sAlt(s))}</span>` : ""}
<span class="cert-rule" aria-hidden="true"></span>
<span class="cert-row caption-2">${ic("files")}<span>${hasDocs(s) ? T("documents", "कागदपत्रे") : T("checklist", "यादी")}</span><b class="title-3">${hasDocs(s) ? s.documents.length : "WhatsApp"}</b></span>
<span class="cert-row caption-2">${ic("currency-inr")}<span>${T("fee", "शुल्क")}</span><b class="title-3">${feeText(s)}</b></span>
<span class="cert-go caption-3">${go}</span>
<span class="cert-foot"><span class="cert-sign"><b class="title-3">${esc(T(site.name, site.nameMr).split(" ")[0])}</b><span class="caption-5">${esc(NAME)}</span></span><svg class="cert-seal" aria-hidden="true"><use href="#tc-seal"/></svg></span>
</span>`;
};
// Hero picture: three certificates fanned out, the first in front (src/styles.css → .certs, src/app.js). Each is a link.
const certFan = (list, mode = "") => `<div class="certs" role="group" aria-label="${T("Certificates we help with", "आम्ही मदत करतो ती प्रमाणपत्रे")}" data-certs="${mode}">
${list.map((s, i) => `<a class="cert paper" href="${svcUrl(s)}" data-pos="${i}" data-c="${s.category}" draggable="false" aria-label="${esc(hasDocs(s) ? T(`${sName(s)}, ${s.documents.length} documents`, `${sName(s)}, ${s.documents.length} कागदपत्रे`) : T(`${sName(s)}, checklist on WhatsApp`, `${sName(s)}, यादी WhatsApp वर`))}">${certFace(s, `${T("See the documents", "कागदपत्रे पाहा")}${ic("arrow")}`)}</a>`).join("\n")}
</div>`;
// The service page's own certificate in front, two from the same category behind (or popular ones)
const certTrio = (s) => {
  const near = services.filter((x) => x !== s && x.category === s.category);
  const pick = [...near.filter((x) => x.popular), ...near.filter((x) => !x.popular), ...services.filter((x) => x.popular && x !== s && x.category !== s.category)];
  return [s, ...pick.slice(0, 2)];
};

// Proof next to the claim: the centre's own figures (site.json → stats)
const statOf = (icon) => (site.stats?.items || []).find((i) => i.icon === icon);
const proofLine = (kind) => {
  const it = statOf(kind === "cert" ? "doc" : "check");
  const since = site.since ? T(`serving ${AREA} since ${site.since}`, `${site.since} पासून ${AREA_MR} येथे सेवा`) : "";
  if (!it) return site.since ? T(`Serving ${AREA} since ${site.since}`, `${site.since} पासून ${AREA_MR} येथे सेवा`) : T(`Walk-in centre in ${AREA}, ${CITY}`, `${AREA_MR}, ${CITY_MR} येथे थेट भेट द्या`);
  const n = inr.format(Number(it.value)), tail = since ? `, ${since}` : "";
  return kind === "cert" ? T(`<b>${n}+</b> certificates issued${tail}`, `<b>${n}+</b> प्रमाणपत्रे दिली${tail}`) : T(`<b>${n}+</b> government services processed${tail}`, `<b>${n}+</b> सरकारी सेवा पूर्ण${tail}`);
};

// Hero (skill A2 + B5): headline, subheadline, ONE action, one proof signal, picture. Heading and text capped at 680 px.
const searchBox = (id, cls = "") => `<form class="hsearch${cls}" role="search" action="${P("/services")}" method="get"><label class="hsearch-l body-5" for="${id}">${T("What do you need?", "तुम्हाला काय हवे आहे?")}</label><div class="hsearch-row"><span class="hsearch-f">${ic("search")}<input id="${id}" name="q" type="search" placeholder="${T("e.g. caste, income, rent", "उदा. जात, उत्पन्न, भाडेकरार")}" autocomplete="off" enterkeyhint="search"></span><button class="btn btn-lg" type="submit">${T("Search", "शोधा")}</button></div></form>`;
const popularChips = (n = 6) => `<ul class="chips" aria-label="${T("Popular services", "लोकप्रिय सेवा")}">${services.filter((s) => s.popular).slice(0, n).map((s) => `<li><a class="chip caption-1" data-c="${s.category}" href="${svcUrl(s)}"><span class="chip-i">${ic(CAT_ICON[s.category])}</span>${esc(sName(s))}</a></li>`).join("")}</ul>`;
const trustRow = (status) => `<ul class="trust body-5"><li>${ic("check-circle-fill")}${T("Free document check", "मोफत कागदपत्र तपासणी")}</li><li>${ic("hand-coins")}${T("Pay only when filing starts", "अर्ज सुरू झाल्यावरच पैसे")}</li><li>${ic("translate")}${T("Marathi, Hindi, English", "मराठी, हिंदी, English")}</li>${status ? `<li class="trust-s">${status}</li>` : ""}</ul>`;
const heroHtml = ({ crumbs = "", eyebrow, h1, sub, waHref, proof, extra = "", artHtml, after = "", portal = false }) => `
<section class="hero${portal ? " hero-portal" : ""}"><div class="wrap hero-grid">
<div class="hero-copy">
${crumbs}
<p class="eyebrow caption-1">${eyebrow}</p>
<h1 class="hero-h heading-3 md:heading-2 lg:heading-1">${h1}</h1>
<p class="hero-sub body-7">${sub}</p>
${portal ? searchBox("hq") + popularChips() : ""}
<div class="hero-cta"><a class="btn btn-wa btn-lg" href="${waHref}" ${ext} data-hero-cta>${ic("chat")}${CHECK}</a><p class="note caption-2">${ic("check")}${T("Free. You pay only when we start your application.", "मोफत. अर्जाचे काम सुरू झाल्यावरच पैसे द्या.")}</p></div>
${portal ? trustRow(extra) : `<div class="hero-proof"><p class="proof body-5">${ic("award")}<span>${proof}</span></p>${extra}</div>`}
</div>
${artHtml}
</div>${after}</section>`;

const problemHtml = () => `
<section class="sec" aria-labelledby="ps-h"><div class="wrap">
<div class="sec-head"><p class="eyebrow caption-1">${T("Why a check first", "आधी तपासणी का")}</p><h2 id="ps-h" class="heading-4 md:heading-3">${T("One missing paper can send your application back", "एक कागद कमी असला तरी अर्ज परत येऊ शकतो")}</h2><p class="body-7">${T("Most rejections come from a missing or wrong document. A free check before filing saves you the second trip.", "बहुतेक अर्ज एखादा कागद कमी किंवा चुकीचा असल्यामुळेच नाकारले जातात. दाखल करण्यापूर्वीची मोफत तपासणी तुमची दुसरी फेरी वाचवते.")}</p></div>
<div class="ps">
<div class="ps-card ps-bad reveal"><h3 class="heading-6">${T("Filing on your own", "स्वतः अर्ज करताना")}</h3><ul class="ps-list">${[
  T("You find out a paper is missing only after you apply", "अर्ज केल्यानंतरच कळते की एखादा कागद कमी आहे"),
  T("Another trip, another queue, another day off work", "पुन्हा फेरी, पुन्हा रांग, पुन्हा कामाला सुट्टी"),
  T("Rules and formats change from time to time", "नियम आणि नमुने वेळोवेळी बदलतात"),
].map((t) => `<li class="body-3">${ic("x")}<span>${t}</span></li>`).join("")}</ul></div>
<div class="ps-card ps-good reveal"><h3 class="heading-6">${ic("check")}${T("With a free check first", "आधी मोफत तपासणी करून")}</h3><ul class="ps-list">${[
  T("We check every paper on WhatsApp before you visit", "येण्यापूर्वीच WhatsApp वर आम्ही प्रत्येक कागद तपासतो"),
  T("For most services you come in once, with the originals", "बहुतेक सेवांसाठी मूळ कागदपत्रे घेऊन एकदाच यावे लागते"),
  T("We file, follow up and message you at each step", "आम्ही अर्ज दाखल करतो, पाठपुरावा करतो आणि प्रत्येक टप्प्यावर मेसेज करतो"),
].map((t) => `<li class="body-3">${ic("check")}<span>${t}</span></li>`).join("")}</ul></div>
</div>
</div></section>`;

// Reviews: built, but only shown once real ones are added (site.json → testimonials). Never made up.
const reviewsHtml = () => {
  const list = (site.testimonials || []).filter((r) => r && r.quote && r.name);
  if (!list.length) return "";
  return `
<section class="sec sec-alt" aria-labelledby="rev-h"><div class="wrap">
<div class="sec-head"><p class="eyebrow caption-1">${T("Reviews", "अभिप्राय")}</p><h2 id="rev-h" class="heading-4 md:heading-3">${T("What our customers say", "आमचे ग्राहक काय म्हणतात")}</h2></div>
<ul class="reviews">${list.map((r) => `<li class="review reveal">${r.rating ? `<span class="review-stars" role="img" aria-label="${T(`${r.rating} out of 5`, `5 पैकी ${r.rating}`)}">${ic("star").repeat(Math.max(1, Math.min(5, Math.round(r.rating))))}</span>` : ""}<blockquote class="body-3">${esc(T(r.quote, r.quoteMr || r.quote))}</blockquote><footer class="caption-2"><b class="body-4">${esc(r.name)}</b>${esc([T(r.area || "", r.areaMr || r.area || ""), T(r.service || "", r.serviceMr || r.service || "")].filter(Boolean).join(" · "))}</footer></li>`).join("")}</ul>
</div></section>`;
};

const visitHtml = () => `
<section class="sec" id="visit" aria-labelledby="visit-h"><div class="wrap">
<div class="sec-head"><p class="eyebrow caption-1">${T("Visit us", "भेट द्या")}</p><h2 id="visit-h" class="heading-4 md:heading-3">${T(`Walk in at ${esc(AREA)}`, `${esc(AREA_MR)} येथील केंद्रावर थेट या`)}</h2><div class="mt-s">${statusPill()}</div></div>
<div class="visit">
<div class="panel"><h3 class="heading-6">${ic("pin")}${T("Address", "पत्ता")}</h3><address class="body-3">${addrHtml()}</address>
${branchHtml()}
<h3 class="heading-6">${ic("clock")}${T("Opening hours", "कामकाजाच्या वेळा")}</h3>${hoursTable()}
<div class="btn-row"><a class="btn btn-ghost btn-sm" href="${tel}">${ic("phone")}${callTxt}</a></div></div>
${mapBox()}
</div>
</div></section>`;

// Final call to action (skill A2: risk reversal + the same action as the top)
const finalCta = (waHref, alt) => `
<section class="final" aria-labelledby="final-h"><div class="wrap">
<div class="final-card reveal">
<div>
<h2 id="final-h" class="heading-4 md:heading-3">${T("Send your papers today.<br>We check them free.", "आजच कागदपत्रे पाठवा.<br>आम्ही ती मोफत तपासतो.")}</h2>
<p class="lede body-7">${T("Tell us the service you need and send photos of what you have. We reply with anything that is missing.", "तुम्हाला कोणती सेवा हवी ते सांगा आणि तुमच्याकडील कागदपत्रांचे फोटो पाठवा. काय कमी आहे ते आम्ही कळवतो.")}</p>
<div class="final-cta"><a class="btn btn-wa btn-lg" href="${waHref}" ${ext}>${ic("chat")}${CHECK}</a></div>
<p class="final-alt caption-2">${alt}</p>
</div>
<ul class="final-list">
<li>${ic("check-circle-fill")}<div><b class="body-1">${T("Free document check", "मोफत कागदपत्र तपासणी")}</b><span class="body-6">${T("Send photos of your documents on WhatsApp and we check them free before you visit.", "तुमच्या कागदपत्रांचे फोटो WhatsApp वर पाठवा, येण्यापूर्वीच आम्ही ते मोफत तपासतो.")}</span></div></li>
<li>${ic("check-circle-fill")}<div><b class="body-1">${T("Pay after filing starts", "अर्जाचे काम सुरू झाल्यावरच पैसे")}</b><span class="body-6">${T("You pay only when we start your application, not for advice.", "तुम्ही फक्त अर्जाचे काम सुरू झाल्यावर पैसे देता, सल्ल्यासाठी नाही.")}</span></div></li>
</ul>
</div>
</div></section>`;

// Enquiry / service request form (Contact page and every service page). src/app.js checks the required fields
// (name, contact number, service). With a backend (`endpoint`) it posts the request there: it is saved to the
// owner's Google Sheet and sent to his WhatsApp, and the visitor stays on the page and needs no WhatsApp.
// Without one, it opens WhatsApp (or the SMS app on phones) with the request written; the visitor taps Send.
// The contact number is in the request either way, so the centre can call back on the right number.
// Each service option's value is its English name in both languages, so the owner's sheet stays consistent.
const req = '<span class="req" aria-hidden="true">*</span>';
const formIntro = endpoint
  ? T("Send us your name, contact number and the service you need. Press Submit and your request comes straight to us. You do not need WhatsApp. We will call you back.", "तुमचे नाव, संपर्क क्रमांक आणि हवी असलेली सेवा आम्हाला पाठवा. ‘विनंती पाठवा’ दाबताच तुमची विनंती थेट आमच्याकडे येते. त्यासाठी WhatsApp ची गरज नाही. आम्ही तुम्हाला परत फोन करू.")
  : T("Send us your name, contact number and the service you need. It opens WhatsApp, or SMS if you prefer, with your request already written. Tap Send and we will call you back.", "तुमचे नाव, संपर्क क्रमांक आणि हवी असलेली सेवा आम्हाला पाठवा. WhatsApp किंवा हवे असल्यास SMS उघडेल आणि त्यात तुमची विनंती आधीच लिहिलेली असेल. Send दाबा, आम्ही तुम्हाला परत फोन करू.");
const formButtons = endpoint
  ? `<button class="btn" type="submit" data-submit>${ic("arrow")}<span data-submit-t>${T("Submit request", "विनंती पाठवा")}</span></button>`
  : `<button class="btn btn-wa" type="submit">${ic("chat")}${T("Send on WhatsApp", "WhatsApp वर पाठवा")}</button><button class="btn btn-ghost btn-sms" type="button" data-sms data-js hidden>${ic("chat-circle-text")}${T("No WhatsApp? Send as SMS", "WhatsApp नाही? SMS ने पाठवा")}</button>`;
const formNote = endpoint
  ? T(`Your request is sent to our team only. Prefer to talk? Call <a href="${tel}">${esc(site.phoneDisplay)}</a>.`, `तुमची विनंती फक्त आमच्या टीमकडे जाते. बोलायचे आहे? <a href="${tel}">${esc(site.phoneDisplay)}</a> वर फोन करा.`)
  : T(`Your details go straight to our WhatsApp. This website does not store them. Or call <a href="${tel}">${esc(site.phoneDisplay)}</a>.`, `तुमची माहिती थेट आमच्या WhatsApp वर येते. ही वेबसाइट ती साठवत नाही. किंवा <a href="${tel}">${esc(site.phoneDisplay)}</a> वर फोन करा.`);
// Shown by app.js after a successful send, and when sending fails (with WhatsApp and Call as a way out).
const formAfter = !endpoint ? "" : `
<div class="sent" data-sent hidden tabindex="-1"><h3 class="heading-6">${ic("check")}${T("Request sent", "विनंती पाठवली")}</h3><p class="body-3" data-sent-t></p><div><button class="btn btn-ghost btn-sm" type="button" data-again>${T("Send another request", "आणखी एक विनंती पाठवा")}</button></div></div>`;
const enquiryForm = (preset = "") => `
<form class="form" data-enquiry ${endpoint ? `data-endpoint action="${esc(endpoint)}" method="post"` : `action="https://wa.me/${site.whatsapp}" method="get" target="_blank"`} novalidate>
<p class="caption-2 muted">${T(`Fields marked ${req.replace(' aria-hidden="true"', "")} are required.`, `${req.replace(' aria-hidden="true"', "")} खूण असलेली माहिती भरणे आवश्यक आहे.`)}</p>
<div class="two">
<div class="field"><label for="f-name">${T("Your name", "तुमचे नाव")} ${req}</label><input id="f-name" name="name" autocomplete="name" required aria-describedby="e-name"><span class="err" id="e-name" aria-live="polite"></span></div>
<div class="field"><label for="f-phone">${T("Contact number", "संपर्क क्रमांक")} ${req}</label><input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" required aria-describedby="e-phone h-phone" placeholder="${T("10 digit mobile number", "10 अंकी मोबाइल क्रमांक")}"><small id="h-phone">${T("We call you back on this number. It does not have to be your WhatsApp number.", "आम्ही या क्रमांकावर तुम्हाला परत फोन करू. हा तुमचा WhatsApp क्रमांकच असायला हवा असे नाही.")}</small><span class="err" id="e-phone" aria-live="polite"></span></div>
</div>
<div class="field"><label for="f-service">${T("Service needed", "हवी असलेली सेवा")} ${req}</label><select id="f-service" name="service" required aria-describedby="e-service"><option value="">${T("Choose a service", "सेवा निवडा")}</option>${services.map((s) => `<option value="${esc(s.name)}"${s.name === preset ? " selected" : ""}>${esc(sName(s))}</option>`).join("")}<option value="Something else">${T("Something else", "इतर सेवा")}</option></select><span class="err" id="e-service" aria-live="polite"></span></div>
<div class="field"><label for="f-text">${T("Message", "संदेश")} <span class="muted">${T("(optional)", "(ऐच्छिक)")}</span></label><textarea id="f-text" name="text" placeholder="${T("For example: I need it for college admission.", "उदा. कॉलेज प्रवेशासाठी हवे आहे.")}"></textarea></div>
${endpoint ? `<div class="hp" aria-hidden="true"><label for="f-web">${T("Leave this empty", "हे रिकामे ठेवा")}</label><input id="f-web" name="website" tabindex="-1" autocomplete="off"></div>` : ""}
<div class="btn-row">${formButtons}</div>
<p class="caption-2 muted" data-form-msg aria-live="polite">${formNote}</p>
${endpoint ? `<div class="btn-row" data-fallback hidden><a class="btn btn-wa btn-sm" data-fallback-wa href="${waGeneral}" ${ext}>${ic("chat")}${T("Send on WhatsApp instead", "त्याऐवजी WhatsApp वर पाठवा")}</a><a class="btn btn-ghost btn-sm" href="${tel}">${ic("phone")}${callTxt}</a></div>` : ""}
</form>${formAfter}`;

// Questions (skill A2: six to twelve, plain question and answer, FAQ schema for answer engines)
const FQ = {
  free: [T("Is the document check really free?", "कागदपत्र तपासणी खरंच मोफत आहे का?"), T("Yes. Send photos of your documents on WhatsApp and we check them before you visit. There is no charge for the check or for advice.", "हो. तुमच्या कागदपत्रांचे फोटो WhatsApp वर पाठवा, येण्यापूर्वीच आम्ही ते तपासतो. तपासणीसाठी किंवा सल्ल्यासाठी कोणतेही शुल्क नाही.")],
  pay: [T("When do I pay?", "पैसे कधी द्यायचे?"), T("Only when we start your application. Advice and the document check are free. When we begin filing, you pay the official government fee plus our service charge.", "फक्त आम्ही तुमच्या अर्जाचे काम सुरू करतो तेव्हा. सल्ला आणि कागदपत्र तपासणी मोफत आहे. अर्ज दाखल करायला सुरुवात करताना तुम्ही अधिकृत सरकारी शुल्क आणि आमचे सेवा शुल्क भरता.")],
  cost: [T("How much does it cost?", "खर्च किती येतो?"), T("You pay the official government fee plus our service charge. The total depends on the service and on your case, so ask us on WhatsApp or at the counter.", "तुम्ही अधिकृत सरकारी शुल्क आणि आमचे सेवा शुल्क भरता. एकूण खर्च सेवेनुसार आणि तुमच्या कामानुसार बदलतो, म्हणून WhatsApp वर किंवा काउंटरवर विचारा.")],
  gov: [T("Are you a government office?", "तुम्ही सरकारी कार्यालय आहात का?"), T(`No. ${site.name} is a private facilitation centre in ${AREA}. We help you prepare documents and file applications on the official government portals. The certificate itself is issued by the government department.`, `नाही. ${site.nameMr} हे ${AREA_MR} येथील खासगी सुविधा केंद्र आहे. आम्ही कागदपत्रे तयार करण्यास आणि अधिकृत सरकारी पोर्टलवर अर्ज दाखल करण्यास मदत करतो. प्रमाणपत्र मात्र संबंधित सरकारी विभागच देतो.`)],
  time: [T("How long does a certificate take?", "प्रमाणपत्र मिळायला किती वेळ लागतो?"), T("It depends on the certificate and on the government office. Some services, like a notary or a digital life certificate, are done the same day. Certificates such as caste or income usually take a few weeks. We tell you the expected time for your case.", "हे प्रमाणपत्रावर आणि सरकारी कार्यालयावर अवलंबून असते. नोटरी किंवा डिजिटल हयात प्रमाणपत्रासारख्या काही सेवा त्याच दिवशी होतात. जात किंवा उत्पन्न प्रमाणपत्रासारख्या प्रमाणपत्रांना साधारण काही आठवडे लागतात. तुमच्या कामाला किती वेळ लागेल हे आम्ही तुम्हाला सांगतो.")],
  visit: [T("Do I need to visit the centre?", "मला केंद्रावर यावे लागेल का?"), T("For most services, yes, once, because the original documents need to be checked and some services need a fingerprint or photo. Send photos on WhatsApp first, so you come with everything.", "बहुतेक सेवांसाठी हो, एकदा. कारण मूळ कागदपत्रे तपासावी लागतात आणि काही सेवांसाठी बोटांचे ठसे किंवा फोटो लागतो. आधी फोटो WhatsApp वर पाठवा, म्हणजे तुम्ही सगळे घेऊनच याल.")],
  nowa: [T("I do not use WhatsApp. Can I still get help?", "माझ्याकडे WhatsApp नाही. तरीही मदत मिळेल का?"), T(`Yes. Call us on ${PHONES}, send the request form as an SMS, or walk in during opening hours.`, `हो. ${PHONES} वर फोन करा, विनंती फॉर्म SMS ने पाठवा, किंवा कामकाजाच्या वेळेत थेट केंद्रावर या.`)],
  docs: [T("Which documents will I need?", "कोणती कागदपत्रे लागतील?"), T("Every service page has its own checklist, or tells you how to get it on WhatsApp. Rules change from time to time, so we confirm the final list for your case after the free check.", "प्रत्येक सेवेच्या पानावर तिची कागदपत्रांची यादी आहे, किंवा ती WhatsApp वर कशी मिळवायची ते सांगितले आहे. नियम वेळोवेळी बदलतात, म्हणून मोफत तपासणीनंतर तुमच्या कामासाठीची अंतिम यादी आम्ही निश्चित करतो.")],
  lang: [T("Which languages do you speak?", "तुम्ही कोणत्या भाषांमध्ये बोलता?"), T("Marathi, Hindi and English.", "मराठी, हिंदी आणि इंग्रजी.")],
  safe: [T("Is my information safe?", "माझी माहिती सुरक्षित आहे का?"), T(`We use your documents only for your application. ${endpoint ? "Details you send through our request form go only to our team, to call you back." : "This website does not collect or store personal data."} See our privacy policy for details.`, `तुमची कागदपत्रे आम्ही फक्त तुमच्या अर्जासाठीच वापरतो. ${endpoint ? "विनंती फॉर्ममधून पाठवलेली माहिती फक्त तुम्हाला परत फोन करण्यासाठी आमच्या टीमकडे जाते." : "ही वेबसाइट कोणतीही वैयक्तिक माहिती गोळा करत नाही किंवा साठवत नाही."} अधिक माहितीसाठी आमचे गोपनीयता धोरण पाहा.`)],
};
const faqs = ["free", "pay", "cost", "gov", "time", "visit", "nowa", "docs", "lang", "safe"].map((k) => FQ[k]);
const faqBlock = (list) => `<div class="faq">${list.map(([q, a]) => `<details><summary class="title-3">${esc(q)}${ic("plus")}</summary><p class="body-3">${esc(a)}</p></details>`).join("")}</div>`;
const faqLd = (list) => ({ "@context": "https://schema.org", "@type": "FAQPage", inLanguage: LANGS[LANG].html, mainEntity: list.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) });
const faqSection = ({ list, heading, side = "", alt = false }) => `
<section class="sec${alt ? " sec-alt" : ""}" id="faq" aria-labelledby="faq-h"><div class="wrap faq-grid">
<div class="faq-side"><div class="sec-head"><p class="eyebrow caption-1">${T("Questions", "प्रश्न")}</p><h2 id="faq-h" class="heading-4 md:heading-3">${heading}</h2><p class="body-3">${T(`Still unsure? <a href="${waGeneral}" ${ext}>Ask us on WhatsApp</a> or call <a href="${tel}">${esc(site.phoneDisplay)}</a>.`, `अजून शंका आहे? <a href="${waGeneral}" ${ext}>WhatsApp वर विचारा</a> किंवा <a href="${tel}">${esc(site.phoneDisplay)}</a> वर फोन करा.`)}</p></div>${side}</div>
${faqBlock(list)}
</div></section>`;

// Trust numbers band (home + about). The final figure is in the HTML (search engines, no JS, reduced motion);
// app.js rolls the digits up like an odometer when the band scrolls into view.
const statsBand = () => {
  const items = site.stats?.items || [];
  if (!items.length) return "";
  return `
<section class="stats sec-alt" aria-labelledby="stats-h"><div class="wrap">
<div class="stats-head"><h2 id="stats-h" class="heading-6">${T("Trusted by thousands of applicants in Mumbai", "मुंबईतील हजारो अर्जदारांचा विश्वास")}</h2>${site.stats.asOf ? `<p class="caption-2 muted">${T(`From our centre's records, ${esc(site.stats.asOf)}.`, `आमच्या केंद्राच्या नोंदींनुसार, ${esc(monthsMr(site.stats.asOf))}.`)}</p>` : ""}</div>
<ul class="stats-grid">${items.map((it) => {
    const n = it.value === "years" ? years : Number(it.value), plus = it.value === "years" ? "" : "+";
    return `<li class="stat"><span class="stat-ico">${ic(STAT_ICON[it.icon] || it.icon)}</span><b class="stat-n heading-4 md:heading-3" data-stat="${n}">${inr.format(n)}${plus}</b><span class="stat-l body-5">${esc(T(it.label, it.labelMr))}</span><small class="caption-5" lang="${other()}">${esc(T(it.labelMr, it.label))}</small></li>`;
  }).join("")}</ul>
</div></section>`;
};
const sh = (eyebrow, id, h, p = "", cls = "heading-4 md:heading-3") => `<div class="sec-head"><p class="eyebrow caption-1">${eyebrow}</p><h2 id="${id}" class="${cls}">${h}</h2>${p ? `<p class="body-7">${p}</p>` : ""}</div>`;

/* ---- pages ---- */
// Home: the main landing page (layout A, classic hero plus sections)
const homeSvc = services.find((s) => s.slug === "income-certificate-document-education") || services[0];
emit("/", "index.html", {
  title: T(`Aaple Sarkar Seva Kendra in ${AREA} | ${site.name}`, `${AREA_MR} येथील आपले सरकार सेवा केंद्र | ${site.nameMr}`),
  description: T(`Caste, income, domicile, PAN, Aadhaar, Gumasta and ${services.length - 6} more services in ${AREA}, ${CITY}. Free document check on WhatsApp. Call ${site.phoneDisplay}.`, `${AREA_MR}, ${CITY_MR} येथे जात, उत्पन्न, अधिवास, पॅन, आधार, गुमास्ता यांसह आणखी ${services.length - 6} सेवा. WhatsApp वर कागदपत्रांची मोफत तपासणी. कॉल: ${site.phoneDisplay}.`),
  schema: [business, faqLd(faqs)],
  hero: true,
  head: deckHead(),
  body: `
${heroHtml({
  eyebrow: `${esc(DESC.split(",")[0])} · ${esc(A.locality)}, ${esc(A.city)}`,
  h1: T("Your certificates,<br>done right<br>the first time.", "सरकारी दाखले,<br>पहिल्याच प्रयत्नात<br>अगदी अचूक."),
  sub: T(`Caste, income, domicile, PAN, Gumasta and ${services.length - 5} more services. Send photos of your documents on WhatsApp. We check them free, then file and follow up until it is issued.`, `जात, उत्पन्न, अधिवास, पॅन, गुमास्ता आणि आणखी ${services.length - 5} सेवा. तुमच्या कागदपत्रांचे फोटो WhatsApp वर पाठवा. आम्ही ते मोफत तपासतो, मग अर्ज दाखल करून प्रमाणपत्र मिळेपर्यंत पाठपुरावा करतो.`),
  waHref: waCheck,
  portal: true,
  proof: proofLine("cert"),
  extra: statusPill(),
  artHtml: certFan([homeSvc, ...["domicile-certificate-document", "caste-certificate-document"].map((k) => services.find((x) => x.slug === k)).filter(Boolean)], "turns"),
})}
${statsBand()}
${problemHtml()}
<section class="sec sec-alt deck-sec" id="services" aria-labelledby="services-h"><div class="wrap">
${sh(T("Services", "सेवा"), "services-h", T(`All ${services.length} services at one counter`, `सर्व ${services.length} सेवा एकाच काउंटरवर`), T("Flip through the cards. Tap one to see the documents you need, then send them to us for a free check.", "कार्डे पाहा. आवश्यक कागदपत्रे पाहण्यासाठी कार्डावर टॅप करा, मग मोफत तपासणीसाठी ती आम्हाला पाठवा."), "heading-4 md:heading-3")}
${deck()}
</div></section>
<section class="sec" aria-labelledby="why-h"><div class="wrap">
${sh(T("What you get", "तुम्हाला काय मिळते"), "why-h", T("Less running around, fewer rejections", "कमी धावपळ, कमी नकार"))}
${benefitsHtml(["check", "pay", "updates", "lang"])}
</div></section>
${reviewsHtml()}
${tagline()}
<section class="sec sec-alt" id="how" aria-labelledby="how-h"><div class="wrap">
${sh(T("How it works", "प्रक्रिया"), "how-h", T("Three steps, one visit for most services", "तीन पायऱ्या; बहुतेक सेवांसाठी एकच फेरी"))}
${stepsHtml}
</div></section>
${visitHtml()}
${faqSection({ list: faqs, heading: T("Before you send your papers", "कागदपत्रे पाठवण्यापूर्वी"), side: disclaimer, alt: true })}
${finalCta(waCheck, T(`Prefer to talk? Call <a href="${tel}">${esc(site.phoneDisplay)}</a> or <a href="${P("/contact")}#enquiry">send us a request</a>.`, `बोलायचे आहे? <a href="${tel}">${esc(site.phoneDisplay)}</a> वर फोन करा किंवा <a href="${P("/contact")}#enquiry">विनंती पाठवा</a>.`))}`,
});

// Services directory
emit("/services", "services.html", {
  title: T(`All Services: Certificates, Licences & Legal | ${BRAND}`, `सर्व सेवा: प्रमाणपत्रे, परवाने व कायदेशीर | ${BRAND_MR}`),
  description: T(`All ${services.length} services at our ${AREA} centre: caste, income, domicile and EWS certificates, Gumasta, Udyam, PAN, passport, notary and rent agreements.`, `आमच्या ${AREA_MR} केंद्रातील सर्व ${services.length} सेवा: जात, उत्पन्न, अधिवास, EWS प्रमाणपत्रे, गुमास्ता, उद्यम, पॅन, पासपोर्ट, नोटरी आणि भाडेकरार.`),
  schema: [crumbsLd([[HOME, "/"], [T("Services", "सेवा"), "/services"]]), { "@context": "https://schema.org", "@type": "ItemList", itemListElement: services.map((s, i) => ({ "@type": "ListItem", position: i + 1, url: abs(svcUrl(s)), name: sName(s) })) }],
  body: `
<section class="phead"><div class="wrap">
${crumbsNav([[HOME, "/"], [T("Services", "सेवा")]])}
<h1 class="heading-3 md:heading-2 mt-s">${T("All services", "सर्व सेवा")}</h1>
<p class="lede body-7">${T("Search, or pick a category, then open a service to see its document checklist. Every service starts with a free document check on WhatsApp.", "शोधा किंवा प्रकार निवडा, मग सेवा उघडून तिच्या कागदपत्रांची यादी पाहा. प्रत्येक सेवेची सुरुवात WhatsApp वरील मोफत कागदपत्र तपासणीने होते.")}</p>
</div></section>
<section class="sec pt-0"><div class="wrap">${desk({ search: true, level: 2 })}</div></section>
${finalCta(waCheck, T(`Prefer to talk? Call <a href="${tel}">${esc(site.phoneDisplay)}</a> or <a href="${P("/contact")}#enquiry">send us a request</a>.`, `बोलायचे आहे? <a href="${tel}">${esc(site.phoneDisplay)}</a> वर फोन करा किंवा <a href="${P("/contact")}#enquiry">विनंती पाठवा</a>.`))}`,
});

// Service pages: each one is its own landing page for one service
for (const s of services) {
  const cat = site.categories[s.category];
  const name = sName(s), short = name.replace(/\s*\(.*\)/, ""), summary = sText(s, "summary"), documents = sText(s, "documents");
  const waSvc = waCheckFor(s);
  let title, description;
  if (isMr()) {
    title = `${name}: कागदपत्रे व मदत, ${AREA_MR} | ${BRAND_MR}`;
    if (title.length > 65) title = `${short}, ${AREA_MR}, ${CITY_MR} | ${BRAND_MR}`;
    if (title.length > 65) title = `${short} | ${BRAND_MR}`;
    description = `${summary} ${AREA_MR} केंद्रात कागदपत्रांची मोफत तपासणी व मदत. कॉल/WhatsApp: ${site.phoneDisplay}.`;
    if (description.length > 160) description = `${summary} कॉल/WhatsApp: ${site.phoneDisplay}.`;
  } else {
    title = `${s.name} in ${AREA}, ${CITY} – Documents & Help | ${BRAND}`;
    if (title.length > 65) title = `${short} in ${CITY} – Documents & Help | ${BRAND}`;
    if (title.length > 65) title = `${short} in ${CITY} | ${BRAND}`;
    description = `${s.summary} Free document check and help at our ${AREA} centre. Call or WhatsApp ${site.phoneDisplay}.`;
    if (description.length > 160) description = `${s.summary} Free document check in ${AREA}. Call ${site.phoneDisplay}.`;
  }
  // Sections: the Marathi lines up with the English entry for entry; the English decides which closing paragraphs to drop
  const secMr = (isMr() && servicesMr[s.slug]?.sections) || [];
  const sections = s.sections.map((sec, i) => {
    const m = secMr[i] || sec;
    const heading = secMr[i] ? m.heading : sec.heading.replace(/^Eligibility Criteria$/, "Who can apply");
    const paras = sec.paragraphs.map((p, j) => [p, m.paragraphs?.[j] ?? p]).filter(([p]) => !/^(visit us today|start your)/i.test(p)).map(([, q]) => `<p class="body-3">${esc(q)}</p>`).join("");
    return `<h3>${esc(heading)}</h3>${m.items.length ? `<ul>${m.items.map((x) => `<li class="body-3">${esc(x)}</li>`).join("")}</ul>` : ""}${paras}`;
  }).join("");
  const n = s.documents.length, none = !hasDocs(s);
  const nDocs = none ? T("Checklist on WhatsApp", "यादी WhatsApp वर") : T(`${n} documents`, `एकूण ${n} कागदपत्रे`);
  const eligIx = s.sections.findIndex((x) => /^Eligibility/i.test(x.heading));
  const eligItems = eligIx < 0 ? [] : (secMr[eligIx]?.items || s.sections[eligIx].items);
  const svcFaqs = [
    ...(eligItems.length ? [[T(`${short}: who can apply?`, `${short}: कोण अर्ज करू शकतो?`), eligItems.join(" ")]] : []),
    [T(`${short}: which documents do I need?`, `${short}: कोणती कागदपत्रे लागतात?`), none ? T("The documents depend on your case. Message us on WhatsApp and we send you the document checklist, then check your papers free before you visit.", "लागणारी कागदपत्रे तुमच्या कामावर अवलंबून असतात. आम्हाला WhatsApp वर संदेश पाठवा; आम्ही कागदपत्रांची यादी पाठवतो आणि तुम्ही येण्यापूर्वी तुमची कागदपत्रे मोफत तपासतो.") : T(`Usually these ${n}: ${documents.join("; ")}. We confirm the final list for your case after the free check.`, `साधारणपणे ही ${n} कागदपत्रे: ${documents.join("; ")}. मोफत तपासणीनंतर तुमच्या कामासाठीची अंतिम यादी आम्ही निश्चित करतो.`)],
    [T(`${short}: how long does it take?`, `${short}: किती वेळ लागतो?`), s.processingTime ? T(`Usually ${s.processingTime}, depending on the government office. We tell you the expected time for your case.`, `साधारण ${sText(s, "processingTime")}, सरकारी कार्यालयानुसार. तुमच्या कामाला किती वेळ लागेल ते आम्ही सांगतो.`) : T("It depends on the government office and on your case. Some services are done the same day, others take a few weeks. We tell you the expected time after the free check.", "हे सरकारी कार्यालयावर आणि तुमच्या कामावर अवलंबून असते. काही सेवा त्याच दिवशी होतात, तर काहींना काही आठवडे लागतात. मोफत तपासणीनंतर अपेक्षित वेळ आम्ही सांगतो.")],
    [T(`${short}: how much does it cost?`, `${short}: खर्च किती येतो?`), T("You pay the official government fee plus our service charge, and only once we start your application. The document check and advice are free. Ask us on WhatsApp for the total in your case.", "तुम्ही अधिकृत सरकारी शुल्क आणि आमचे सेवा शुल्क भरता, तेही फक्त अर्जाचे काम सुरू झाल्यावर. कागदपत्र तपासणी आणि सल्ला मोफत आहे. तुमच्या कामासाठी एकूण खर्च WhatsApp वर विचारा.")],
    FQ.free, FQ.visit, FQ.gov, FQ.nowa,
  ];
  const related = [...services.filter((r) => r.category === s.category && r.slug !== s.slug), ...services.filter((r) => r.popular && r.category !== s.category)].slice(0, 6);
  const shown = documents.slice(0, 5);
  emit(svcPath(s), `services/${s.slug}.html`, {
    title, description, ogType: "article", waHref: waSvc, hero: true,
    schema: [
      crumbsLd([[HOME, "/"], [T("Services", "सेवा"), "/services"], [name, svcPath(s)]]),
      { "@context": "https://schema.org", "@type": "Service", name, alternateName: sAlt(s), description: summary, serviceType: s.name, url: abs(svcUrl(s)), inLanguage: LANGS[LANG].html, provider: { "@id": BIZ_ID }, areaServed: { "@type": "City", name: "Mumbai" }, category: T(cat.name, cat.nameMr) },
      faqLd(svcFaqs),
    ],
    body: `
${heroHtml({
  crumbs: crumbsNav([[HOME, "/"], [T("Services", "सेवा"), "/services"], [name]]),
  eyebrow: `${esc(T(cat.name, cat.nameMr))} · ${T(`${esc(AREA)}, ${esc(CITY)}`, `${esc(AREA_MR)}, ${esc(CITY_MR)}`)}`,
  h1: `${esc(name)},<br>${T("done right the first time.", "पहिल्याच प्रयत्नात अचूक.")}`,
  sub: `${esc(summary)} ${T("Send photos of your documents on WhatsApp and we check them free before you visit.", "तुमच्या कागदपत्रांचे फोटो WhatsApp वर पाठवा, येण्यापूर्वीच आम्ही ते मोफत तपासतो.")}`,
  waHref: waSvc,
  proof: proofLine(s.category === "cert" ? "cert" : "svc"),
  extra: `<a class="link-arrow body-5" href="#docs">${none ? T("Get the document checklist", "कागदपत्रांची यादी मिळवा") : T(`See all ${n} documents`, `सर्व ${n} कागदपत्रे पाहा`)}${ic("arrow")}</a>`,
  artHtml: certFan(certTrio(s)),
  after: `<div class="wrap"><ul class="facts hero-facts">
<li class="fact">${ic("files")}<div><span class="caption-4">${none ? T("Checklist", "यादी") : T("Documents", "कागदपत्रे")}</span><b class="title-3">${nDocs}</b></div></li>
<li class="fact">${ic("currency-inr")}<div><span class="caption-4">${T("Fee", "शुल्क")}</span><b class="title-3">${s.fee != null ? `₹${Number(s.fee).toLocaleString("en-IN")}+` : T("Ask us on WhatsApp", "WhatsApp वर विचारा")}</b></div></li>
<li class="fact">${ic("clock")}<div><span class="caption-4">${T("Time", "वेळ")}</span><b class="title-3">${s.processingTime ? esc(sText(s, "processingTime")) : T("Depends on the office", "कार्यालयानुसार बदलते")}</b></div></li>
<li class="fact">${ic("lang")}<div><span class="caption-4">${T("Help in", "मदत")}</span><b class="title-3">${T("Marathi, Hindi, English", "मराठी, हिंदी, इंग्रजी")}</b></div></li>
</ul></div>`,
})}
<section class="sec sec-alt" id="docs" aria-labelledby="docs-h"><div class="wrap split">
${none ? `${sh(T("Checklist", "यादी"), "docs-h", T(`Get the document checklist for ${esc(short)}`, `${esc(short)}: कागदपत्रांची यादी मिळवा`), T("The documents depend on your case, so we send the list on WhatsApp.", "लागणारी कागदपत्रे तुमच्या कामावर अवलंबून असतात, म्हणून यादी WhatsApp वर पाठवली जाते."))}
<div class="checklist checklist-wa" data-checklist-wa aria-labelledby="docs-h">
<p class="title-3">${T("Get the document checklist on WhatsApp", "कागदपत्रांची यादी WhatsApp वर मिळवा")}</p>
<p class="body-3">${T(`Message us and we reply with the document checklist for ${esc(short)}. Then send photos of your papers and we check them free before you visit.`, `आम्हाला संदेश पाठवा; आम्ही ${esc(short)} साठी कागदपत्रांची यादी पाठवू. मग तुमच्या कागदपत्रांचे फोटो पाठवा; येण्यापूर्वी आम्ही ते मोफत तपासतो.`)}</p>
<div class="btn-row"><a class="btn btn-wa" href="${waChecklistFor(s)}" ${ext}>${ic("chat")}${T("Get the checklist on WhatsApp", "यादी WhatsApp वर मिळवा")}</a>${site.whatsapp2 ? `<a class="btn btn-ghost" href="${waNum(site.whatsapp2, T(`Hello ${site.name}, please send me the document checklist for ${s.name}.`, `नमस्कार ${site.nameMr}, कृपया ${s.nameMr || s.name} साठी कागदपत्रांची यादी पाठवा.`))}" ${ext}>${ic("chat")}WhatsApp ${esc(site.phone2Display)}</a>` : ""}</div>
<p class="note caption-2">${T("Rules change from time to time. We confirm the final list for your case before you start collecting papers.", "नियम वेळोवेळी बदलतात. तुम्ही कागद जमवायला सुरुवात करण्यापूर्वी तुमच्या कामासाठीची अंतिम यादी आम्ही निश्चित करून देतो.")}</p>
</div>` : `${sh(T("Checklist", "यादी"), "docs-h", T(`Documents for ${esc(short)}`, `${esc(short)}: लागणारी कागदपत्रे`), T("Tick what you already have, then share the list on WhatsApp. We check the papers free before you visit.", "तुमच्याकडे असलेल्या कागदपत्रांवर खूण करा आणि यादी WhatsApp वर पाठवा. येण्यापूर्वीच आम्ही ती मोफत तपासतो."))}
<form class="checklist" data-checklist data-slug="${s.slug}" data-name="${esc(name)}" aria-labelledby="docs-h">
<div class="checklist-head"><p class="title-3">${nDocs}</p><p class="progress-label caption-1" data-js hidden aria-live="polite"></p></div>
<div class="progress" data-js hidden aria-hidden="true"><i></i></div>
<ul class="docs">${documents.map((d, i) => `<li><label><input type="checkbox" name="d${i}"><span>${esc(d)}</span></label></li>`).join("")}</ul>
<div class="btn-row no-print" data-js hidden><button class="btn btn-wa btn-sm" type="button" data-share>${ic("share")}${T("Share list on WhatsApp", "यादी WhatsApp वर पाठवा")}</button><button class="btn btn-ghost btn-sm" type="button" data-print>${ic("print")}${T("Print", "प्रिंट करा")}</button><button class="btn btn-ghost btn-sm" type="button" data-reset>${T("Clear ticks", "खुणा काढा")}</button></div>
<p class="note caption-2">${s.documentsNeedReview ? T("Requirements differ by category and purpose. ", "प्रवर्ग आणि उद्देशानुसार लागणारी कागदपत्रे बदलतात. ") : ""}${T("Rules change from time to time. We confirm the final list for your case before you start collecting papers. Your ticks are saved only on this device.", "नियम वेळोवेळी बदलतात. तुम्ही कागद जमवायला सुरुवात करण्यापूर्वी तुमच्या कामासाठीची अंतिम यादी आम्ही निश्चित करून देतो. तुमच्या खुणा फक्त याच डिव्हाइसवर जतन होतात.")}</p>
</form>`}
</div></section>
<section class="sec" aria-labelledby="why-h"><div class="wrap">
${sh(T("What you get", "तुम्हाला काय मिळते"), "why-h", T("Less running around, fewer rejections", "कमी धावपळ, कमी नकार"))}
${benefitsHtml(["check", "pay", "updates"])}
</div></section>
<section class="sec sec-alt" id="how" aria-labelledby="how-h"><div class="wrap">
${sh(T("How it works", "प्रक्रिया"), "how-h", T("Three steps, one visit for most services", "तीन पायऱ्या; बहुतेक सेवांसाठी एकच फेरी"))}
${stepsHtml}
</div></section>
${tagline()}
<section class="sec sec-alt" aria-labelledby="about-h"><div class="wrap split">
${sh(T("About this service", "या सेवेविषयी"), "about-h", T(`About ${esc(short)}`, `${esc(short)}: माहिती`))}
<article class="prose">
${sText(s, "intro").map((p) => `<p class="body-3">${esc(p)}</p>`).join("")}
${sections}
${disclaimer}
</article>
</div></section>
${faqSection({ list: svcFaqs, heading: T("Common questions", "नेहमीचे प्रश्न") })}
<section class="sec sec-alt" id="request" aria-labelledby="request-h"><div class="wrap request-grid">
${sh(T("Prefer a call back?", "फोन हवा आहे?"), "request-h", T("Request this service and we call you back", "या सेवेसाठी विनंती पाठवा, आम्ही फोन करू"), formIntro)}
<div class="panel no-print">${enquiryForm(s.name)}</div>
</div></section>
<section class="sec" aria-labelledby="rel-h"><div class="wrap">
${sh(T("Related services", "संबंधित सेवा"), "rel-h", T("Other services you may need", "तुम्हाला लागू शकणाऱ्या इतर सेवा"), "", "heading-5 md:heading-4")}
<ul class="related">${related.map(row).join("")}</ul>
<p class="desk-foot caption-2"><a href="${P("/services")}">${T(`See all ${services.length} services`, `सर्व ${services.length} सेवा पाहा`)}</a></p>
</div></section>
${finalCta(waSvc, T(`Prefer to talk? Call <a href="${tel}">${esc(site.phoneDisplay)}</a> or <a href="#request">send a request</a>.`, `बोलायचे आहे? <a href="${tel}">${esc(site.phoneDisplay)}</a> वर फोन करा किंवा <a href="#request">विनंती पाठवा</a>.`))}`,
  });
}

// About
emit("/about", "about.html", {
  title: T(`About Us: Seva Kendra in ${AREA}${site.since ? ` since ${site.since}` : ""} | ${BRAND}`, `आमच्याविषयी: ${site.since ? `${site.since} पासून ` : ""}${AREA_MR} येथील सेवा केंद्र | ${BRAND_MR}`),
  description: T(`${site.name} helps people in ${AREA} and nearby areas with government certificates, licences and legal documents${site.since ? `, since ${site.since}` : ""}. Learn how we work.`, `${site.nameMr} ${site.since ? `${site.since} पासून ` : ""}${AREA_MR} व परिसरातील लोकांना सरकारी प्रमाणपत्रे, परवाने आणि कायदेशीर कागदपत्रांसाठी मदत करते.`),
  schema: [crumbsLd([[HOME, "/"], [T("About", "आमच्याविषयी"), "/about"]]), business],
  body: `
<section class="phead"><div class="wrap">
${crumbsNav([[HOME, "/"], [T("About", "आमच्याविषयी")]])}
<h1 class="heading-3 md:heading-2 mt-s">${T(`About ${esc(site.name)}`, `${esc(site.nameMr)}विषयी`)}</h1>
<p class="lede body-7">${T(`A neighbourhood centre for documents and government services in ${esc(AREA)}, helping families, students, pensioners and small businesses${site.since ? ` since ${site.since}` : ""}.`, `${esc(AREA_MR)} येथील तुमच्या परिसरातील कागदपत्र व सरकारी सेवा केंद्र. ${site.since ? `${site.since} पासून ` : ""}आम्ही कुटुंबे, विद्यार्थी, निवृत्तिवेतनधारक आणि लहान व्यावसायिकांना मदत करत आहोत.`)}</p>
</div></section>
${statsBand()}
<section class="sec"><div class="wrap detail">
<article class="prose">
${site.banners?.about && bannerMeta[site.banners.about.name] ? `<figure class="figure">${bannerImg(site.banners.about, { sizes: "(min-width: 960px) 700px, calc(100vw - 32px)" })}<figcaption>${esc(T(site.banners.about.caption || "", site.banners.about.captionMr || site.banners.about.caption || ""))}</figcaption></figure>` : ""}
<h2>${T("What we do", "आम्ही काय करतो")}</h2>
<p>${T("Government paperwork takes time, and small mistakes send applications back. We help you get it right the first time: we tell you exactly which documents you need, check them before filing, submit the application on the official portal, and follow it up until your certificate or licence is issued.", "सरकारी कागदपत्रांच्या कामाला वेळ लागतो, आणि छोट्या चुकांमुळे अर्ज परत येतात. पहिल्याच प्रयत्नात काम बरोबर व्हावे यासाठी आम्ही मदत करतो: नेमकी कोणती कागदपत्रे लागतील ते सांगतो, दाखल करण्यापूर्वी ती तपासतो, अधिकृत पोर्टलवर अर्ज सादर करतो आणि तुमचे प्रमाणपत्र किंवा परवाना मिळेपर्यंत पाठपुरावा करतो.")}</p>
<p>${T(`${site.since ? `Since ${site.since} we have helped` : "We help"} people from ${esc(andList([AREA, ...nearbyIdx.map((i) => SERVED[i])], "and"))} with:`, `${site.since ? `${site.since} पासून ` : ""}आम्ही ${esc(andList([AREA_MR, ...nearbyIdx.map((i) => SERVED_MR[i])], "आणि"))} येथील लोकांना या कामांत मदत करत आहोत:`)}</p>
<ul>${Object.entries(site.categories).map(([k, c]) => `<li><strong>${esc(T(c.name, c.nameMr))}</strong>: ${services.filter((s) => s.category === k).slice(0, 4).map((s) => `<a href="${svcUrl(s)}">${esc(sName(s))}</a>`).join(", ")}${services.filter((s) => s.category === k).length > 4 ? T(" and more", " आणि इतर") : ""}</li>`).join("")}</ul>
<h2>${T("How we work", "आमची कार्यपद्धती")}</h2>
<ul>${T(
  "<li><strong>Free document check.</strong> Send photos on WhatsApp and we check them before you visit.</li><li><strong>Pay when filing starts.</strong> You pay the official government fee plus our service charge only when we start your application.</li><li><strong>Checked documents.</strong> Every paper is checked before filing.</li><li><strong>Your language.</strong> Marathi, Hindi or English.</li><li><strong>Your data stays private.</strong> Documents are used only for your application.</li>",
  "<li><strong>मोफत कागदपत्र तपासणी.</strong> WhatsApp वर फोटो पाठवा, येण्यापूर्वीच आम्ही ते तपासतो.</li><li><strong>अर्जाचे काम सुरू झाल्यावरच पैसे.</strong> अधिकृत सरकारी शुल्क आणि आमचे सेवा शुल्क तुम्ही फक्त अर्जाचे काम सुरू झाल्यावर भरता.</li><li><strong>तपासलेली कागदपत्रे.</strong> दाखल करण्यापूर्वी प्रत्येक कागद तपासला जातो.</li><li><strong>तुमची भाषा.</strong> मराठी, हिंदी किंवा इंग्रजी.</li><li><strong>तुमची माहिती गोपनीय.</strong> कागदपत्रे फक्त तुमच्या अर्जासाठीच वापरली जातात.</li>",
)}</ul>
<h2>${T("Who we are not", "आम्ही कोण नाही")}</h2>
${disclaimer}
<h2>${T("How it works", "प्रक्रिया")}</h2>
${stepsHtml}
</article>
<aside class="aside"><div class="cta-card"><h2 class="heading-6">${T("Talk to us", "आमच्याशी बोला")}</h2><p>${T("Not sure what you need? Tell us your situation and we will guide you.", "नेमके काय हवे हे माहीत नाही? तुमची परिस्थिती सांगा, आम्ही मार्गदर्शन करू.")}</p><div class="btn-row"><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}${T("WhatsApp us", "WhatsApp करा")}</a><a class="btn btn-ghost" href="${tel}">${ic("phone")}${callTxt}</a></div></div>
<div class="panel"><h3 class="heading-6">${ic("clock")}${T("Opening hours", "कामकाजाच्या वेळा")}</h3>${hoursTable()}</div></aside>
</div></section>
${finalCta(waCheck, T(`Prefer to talk? Call <a href="${tel}">${esc(site.phoneDisplay)}</a> or <a href="${P("/contact")}#enquiry">send us a request</a>.`, `बोलायचे आहे? <a href="${tel}">${esc(site.phoneDisplay)}</a> वर फोन करा किंवा <a href="${P("/contact")}#enquiry">विनंती पाठवा</a>.`))}`,
});

// Contact
emit("/contact", "contact.html", {
  title: T(`Contact & Directions, ${AREA}, ${CITY} ${site.address.postalCode} | ${BRAND}`, `संपर्क व पत्ता, ${AREA_MR}, ${CITY_MR} ${site.address.postalCode} | ${BRAND_MR}`),
  description: T(`Call or WhatsApp ${PHONES}, or visit us at ${site.address.line1}, ${AREA}, ${CITY} ${site.address.postalCode}. Opening hours and directions.`, `${PHONES} वर कॉल किंवा WhatsApp करा, किंवा ${site.addressMr?.line1 || site.address.line1}, ${AREA_MR}, ${CITY_MR} ${site.address.postalCode} येथे भेट द्या.`),
  schema: [crumbsLd([[HOME, "/"], [T("Contact", "संपर्क"), "/contact"]]), business],
  body: `
<section class="phead"><div class="wrap">
${crumbsNav([[HOME, "/"], [T("Contact", "संपर्क")]])}
<h1 class="heading-3 md:heading-2 mt-s">${T("Contact us", "संपर्क करा")}</h1>
<p class="lede body-7">${T("The quickest way to reach us is WhatsApp or a phone call. You can also walk in during opening hours.", "आमच्याशी संपर्क साधण्याचा सर्वात जलद मार्ग म्हणजे WhatsApp किंवा फोन. कामकाजाच्या वेळेत तुम्ही थेट केंद्रावरही येऊ शकता.")}</p>
${statusPill()}
</div></section>
<section class="sec pt-s"><div class="wrap">
<div class="visit">
<div class="panel" id="enquiry"><h2 class="heading-6">${T("Send an enquiry", "चौकशी पाठवा")}</h2><p class="note">${endpoint
  ? T("Fill this in and press Submit. It comes straight to us, and you do not need WhatsApp.", "हे भरा आणि ‘विनंती पाठवा’ दाबा. ती थेट आमच्याकडे येते, WhatsApp ची गरज नाही.")
  : T("Fill this in and it opens WhatsApp with your message ready to send.", "हे भरा, मग तुमचा संदेश लिहिलेले WhatsApp उघडेल. फक्त Send दाबा.")}</p>${enquiryForm()}</div>
<div>
<div class="panel"><h2 class="heading-6">${T("Reach us directly", "थेट संपर्क")}</h2>
<div class="btn-row mb"><a class="btn" href="${tel}">${ic("phone")}${callTxt}</a><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp ${esc(site.phoneDisplay)}</a>${tel2 ? `<a class="btn" href="${tel2}">${ic("phone")}${T("Call", "कॉल करा")} ${esc(site.phone2Display)}</a><a class="btn btn-wa" href="${waNum(site.whatsapp2, T(`Hello ${site.name}, I need help with a service.`, `नमस्कार ${site.nameMr}, मला एका सेवेसाठी मदत हवी आहे.`))}" ${ext}>${ic("chat")}WhatsApp ${esc(site.phone2Display)}</a>` : ""}</div>
${tel2 ? `<p class="note caption-2 mb">${T("Both numbers take calls and WhatsApp. Send photos of your documents to either to get the document checklist.", "दोन्ही क्रमांकांवर कॉल व WhatsApp करता येते. कागदपत्रांची यादी मिळवण्यासाठी कोणत्याही एका क्रमांकावर WhatsApp करा.")}</p>` : ""}
${site.email ? `<p>${T("Email", "ईमेल")}: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>` : ""}
<h3 class="heading-6">${ic("pin")}${T("Address", "पत्ता")}</h3><address>${esc(NAME)}<br>${addrHtml()}</address>
${branchHtml()}
<h3 class="heading-6">${ic("clock")}${T("Opening hours", "कामकाजाच्या वेळा")}</h3>${hoursTable()}</div>
<div class="mt">${mapBox()}</div>
</div>
</div>
</div></section>`,
});

// Feedback
emit("/feedback", "feedback.html", {
  title: T(`Feedback & Reviews | ${site.name}, ${AREA}`, `अभिप्राय व रिव्ह्यू | ${site.nameMr}, ${AREA_MR}`),
  description: T(`Tell us how we did. Leave a Google review for ${site.name} in ${AREA} or send your feedback and suggestions to us directly on WhatsApp.`, `आमचे काम कसे वाटले ते सांगा. ${site.nameMr}साठी Google रिव्ह्यू लिहा किंवा तुमचा अभिप्राय व सूचना थेट WhatsApp वर पाठवा.`),
  schema: [crumbsLd([[HOME, "/"], [T("Feedback", "अभिप्राय"), "/feedback"]])],
  body: `
<section class="phead"><div class="wrap">
${crumbsNav([[HOME, "/"], [T("Feedback", "अभिप्राय")]])}
<h1 class="heading-3 md:heading-2 mt-s">${T("Share your feedback", "तुमचा अभिप्राय कळवा")}</h1>
<p class="lede body-7">${T("Your review helps neighbours find a centre they can trust, and your suggestions help us improve.", "तुमच्या रिव्ह्यूमुळे शेजाऱ्यांना विश्वासार्ह केंद्र शोधायला मदत होते, आणि तुमच्या सूचनांमुळे आम्हाला सुधारणा करता येते.")}</p>
</div></section>
<section class="sec pt-s"><div class="wrap visit">
<div class="panel"><h2 class="heading-6">${ic("star")} ${T("Review us on Google", "Google वर रिव्ह्यू द्या")}</h2><p>${T("Had a good experience? A short Google review takes a minute and means a lot to a small business.", "चांगला अनुभव आला? छोटा Google रिव्ह्यू लिहायला एक मिनिट लागतो, आणि लहान व्यवसायासाठी त्याचे मोल खूप असते.")}</p><a class="btn" href="${esc(reviewUrl)}" ${ext}>${T("Write a Google review", "Google रिव्ह्यू लिहा")}</a></div>
<div class="panel"><h2 class="heading-6">${ic("chat")} ${T("Tell us privately", "थेट आम्हाला सांगा")}</h2><p>${T("Something we could do better? Message the owner directly.", "आम्ही काही अधिक चांगले करू शकतो का? थेट मालकांना मेसेज करा.")}</p><a class="btn btn-wa" href="${wa(T(`Feedback for ${site.name}: `, `${site.nameMr}साठी अभिप्राय: `))}" ${ext}>${ic("chat")}${T("Send feedback on WhatsApp", "WhatsApp वर अभिप्राय पाठवा")}</a></div>
</div></section>`,
});

// Privacy
emit("/privacy-policy", "privacy-policy.html", {
  title: T(`Privacy Policy | ${site.name}`, `गोपनीयता धोरण | ${site.nameMr}`),
  description: T(`How ${site.name} handles your personal information and documents, in line with India's Digital Personal Data Protection Act, 2023.`, `${site.nameMr} तुमची वैयक्तिक माहिती आणि कागदपत्रे कशी हाताळते, डिजिटल वैयक्तिक डेटा संरक्षण कायदा, 2023 नुसार.`),
  schema: [crumbsLd([[HOME, "/"], [T("Privacy policy", "गोपनीयता धोरण"), "/privacy-policy"]])],
  body: `
<section class="phead"><div class="wrap">
${crumbsNav([[HOME, "/"], [T("Privacy policy", "गोपनीयता धोरण")]])}
<h1 class="heading-3 md:heading-2 mt-s">${T("Privacy policy", "गोपनीयता धोरण")}</h1><p class="note">${T(`Last updated ${BUILD_DATE}`, `शेवटचा बदल: ${BUILD_DATE}`)}</p>
</div></section>
<section class="sec pt-xs"><div class="wrap"><article class="prose maxw">
${isMr() ? `<p class="note">हा इंग्रजी धोरणाचा मराठी अनुवाद आहे. दोघांमध्ये फरक आढळल्यास <a href="/privacy-policy" lang="en" hreflang="en-IN">इंग्रजी आवृत्ती</a> ग्राह्य धरली जाईल.</p>` : ""}
<h2>${T("This website", "ही वेबसाइट")}</h2>
<p>${T(
  `This website does not use cookies, advertising trackers or analytics that identify you. ${endpoint ? "When you submit the enquiry or service request form, your name, contact number, chosen service and message are sent to us: they are saved in our own Google Sheet (Google) and delivered to the owner's WhatsApp through a WhatsApp messaging service. We use them only to contact you about your request." : "The enquiry and service request forms do not send anything to our server: they open WhatsApp (or, if you choose, your SMS app) on your phone with your message filled in, and you choose whether to send it."} Document checklist ticks are saved only in your own browser.`,
  `ही वेबसाइट कुकीज, जाहिरातींचे ट्रॅकर किंवा तुमची ओळख पटवणारे ॲनालिटिक्स वापरत नाही. ${endpoint ? "चौकशी किंवा सेवा विनंती फॉर्म पाठवल्यावर तुमचे नाव, संपर्क क्रमांक, निवडलेली सेवा आणि संदेश आमच्याकडे पाठवले जातात: ते आमच्या स्वतःच्या Google Sheet (Google) मध्ये जतन होतात आणि WhatsApp मेसेजिंग सेवेमार्फत मालकांच्या WhatsApp वर पोहोचवले जातात. आम्ही ते फक्त तुमच्या विनंतीबाबत तुमच्याशी संपर्क साधण्यासाठी वापरतो." : "चौकशी आणि सेवा विनंती फॉर्म आमच्या सर्व्हरला काहीही पाठवत नाहीत: ते तुमच्या फोनवर तुमचा संदेश भरलेले WhatsApp (किंवा तुम्ही निवडल्यास SMS ॲप) उघडतात, आणि तो पाठवायचा की नाही हे तुम्ही ठरवता."} कागदपत्र यादीतील खुणा फक्त तुमच्याच ब्राउझरमध्ये जतन होतात.`,
)}</p>
<h2>${T("Information you give us", "तुम्ही दिलेली माहिती")}</h2>
<p>${T("When you contact us or apply for a service, we collect only what the application needs, such as your name, mobile number, address and the documents the government department requires. We use this information only to prepare, file and follow up your application, and to contact you about it.", "तुम्ही आमच्याशी संपर्क साधता किंवा एखाद्या सेवेसाठी अर्ज करता तेव्हा आम्ही फक्त अर्जासाठी आवश्यक तेवढीच माहिती घेतो, जसे तुमचे नाव, मोबाइल क्रमांक, पत्ता आणि सरकारी विभागाला लागणारी कागदपत्रे. ही माहिती आम्ही फक्त तुमचा अर्ज तयार करणे, दाखल करणे, त्याचा पाठपुरावा करणे आणि त्याबाबत तुमच्याशी संपर्क साधणे यासाठीच वापरतो.")}</p>
<h2>${T("Sharing", "माहिती कोणाला दिली जाते")}</h2>
<p>${T("We share your information only with the government department or official portal that handles your application, or where the law requires it. We do not sell or rent your data.", "तुमची माहिती आम्ही फक्त तुमचा अर्ज हाताळणाऱ्या सरकारी विभागाला किंवा अधिकृत पोर्टलला देतो, किंवा कायद्याने आवश्यक असेल तेव्हा. आम्ही तुमची माहिती विकत नाही किंवा भाड्याने देत नाही.")}</p>
<h2>${T("Storage and retention", "साठवण आणि कालावधी")}</h2>
<p>${T("We keep copies of your documents only for as long as your application needs them, and delete them afterwards unless the law requires us to keep them.", "तुमच्या कागदपत्रांच्या प्रती आम्ही फक्त तुमच्या अर्जासाठी आवश्यक असेपर्यंतच ठेवतो, आणि कायद्याने ठेवणे आवश्यक नसल्यास नंतर हटवतो.")}</p>
<h2>${T("Your rights", "तुमचे हक्क")}</h2>
<p>${T(`Under the Digital Personal Data Protection Act, 2023, you can ask us what personal data we hold about you, ask us to correct it, or ask us to delete it once your application is complete. Contact us on ${esc(site.phoneDisplay)} or visit the centre.`, `डिजिटल वैयक्तिक डेटा संरक्षण कायदा, 2023 अंतर्गत, आमच्याकडे तुमची कोणती वैयक्तिक माहिती आहे हे तुम्ही विचारू शकता, ती दुरुस्त करायला सांगू शकता, किंवा तुमचा अर्ज पूर्ण झाल्यावर ती हटवायला सांगू शकता. त्यासाठी ${esc(site.phoneDisplay)} वर संपर्क करा किंवा केंद्रावर या.`)}</p>
<h2>${T("Contact", "संपर्क")}</h2>
<p>${esc(NAME)}, ${addrHtml(", ")}. ${T("Phone and WhatsApp", "फोन व WhatsApp")}: <a href="${tel}">${esc(site.phoneDisplay)}</a>${tel2 ? ` / <a href="${tel2}">${esc(site.phone2Display)}</a>` : ""}${site.email ? `, ${T("email", "ईमेल")}: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ""}.</p>
</article></div></section>`,
});

// Terms of service (skill B10: privacy AND terms in the footer). Plain terms written from what the site already says;
// the owner should read them before launch (see the warning at the end of the build).
emit("/terms", "terms.html", {
  title: T(`Terms of Service | ${site.name}`, `सेवेच्या अटी | ${site.nameMr}`),
  description: T(`The terms for using ${site.name}, a private facilitation centre in ${AREA}: the free document check, fees, your documents and timelines.`, `${site.nameMr} या ${AREA_MR} येथील खासगी सुविधा केंद्राच्या सेवेच्या अटी: मोफत कागदपत्र तपासणी, शुल्क, तुमची कागदपत्रे आणि वेळ.`),
  schema: [crumbsLd([[HOME, "/"], [T("Terms of service", "सेवेच्या अटी"), "/terms"]])],
  body: `
<section class="phead"><div class="wrap">
${crumbsNav([[HOME, "/"], [T("Terms of service", "सेवेच्या अटी")]])}
<h1 class="heading-3 md:heading-2 mt-s">${T("Terms of service", "सेवेच्या अटी")}</h1><p class="caption-2 muted mt-s">${T(`Last updated ${BUILD_DATE}`, `शेवटचा बदल: ${BUILD_DATE}`)}</p>
</div></section>
<section class="sec pt-0"><div class="wrap"><article class="prose">
${isMr() ? `<p class="caption-2">हा इंग्रजी अटींचा मराठी अनुवाद आहे. दोघांमध्ये फरक आढळल्यास <a href="/terms" lang="en" hreflang="en-IN">इंग्रजी आवृत्ती</a> ग्राह्य धरली जाईल.</p>` : ""}
<h2>${T("Who we are", "आम्ही कोण आहोत")}</h2>
<p>${T(`${esc(site.name)} is a privately run facilitation centre at ${addrHtml(", ")}. We are not a government office and we are not part of any government department.`, `${esc(site.nameMr)} हे ${addrHtml(", ")} येथील खासगीरीत्या चालवले जाणारे सुविधा केंद्र आहे. आम्ही सरकारी कार्यालय नाही आणि कोणत्याही सरकारी विभागाचा भाग नाही.`)}</p>
<h2>${T("What we do", "आम्ही काय करतो")}</h2>
<p>${T("We help you prepare your documents, file applications on the official government portals and follow them up. The decision on an application, and the certificate or licence itself, comes from the government department.", "आम्ही तुम्हाला कागदपत्रे तयार करण्यास, अधिकृत सरकारी पोर्टलवर अर्ज दाखल करण्यास आणि त्यांचा पाठपुरावा करण्यास मदत करतो. अर्जाचा निर्णय आणि प्रमाणपत्र किंवा परवाना संबंधित सरकारी विभागच देतो.")}</p>
<h2>${T("Free document check and advice", "मोफत कागदपत्र तपासणी आणि सल्ला")}</h2>
<p>${T("Checking photos of your documents on WhatsApp, and our advice, are free. The check covers what we can see in the photos; the government department may still ask for more.", "WhatsApp वर पाठवलेल्या कागदपत्रांच्या फोटोंची तपासणी आणि आमचा सल्ला मोफत आहे. फोटोंमध्ये जे दिसते त्याचीच ही तपासणी असते; सरकारी विभाग तरीही आणखी कागदपत्रे मागू शकतो.")}</p>
<h2>${T("Fees", "शुल्क")}</h2>
<p>${T("You pay only when we start your application: the official government fee, plus our service charge. Ask us for the total for your case.", "तुम्ही फक्त आम्ही तुमच्या अर्जाचे काम सुरू करतो तेव्हा पैसे देता: अधिकृत सरकारी शुल्क आणि त्याशिवाय आमचे सेवा शुल्क. तुमच्या कामासाठी एकूण खर्च आम्हाला विचारा.")}</p>
<h2>${T("Your documents and information", "तुमची कागदपत्रे आणि माहिती")}</h2>
<p>${T("Please give us true information and genuine documents. We may decline to file an application when a document looks false or incomplete. How we handle your information is explained in our privacy policy.", "कृपया आम्हाला खरी माहिती आणि खरी कागदपत्रे द्या. एखादे कागदपत्र खोटे किंवा अपूर्ण वाटल्यास आम्ही अर्ज दाखल करण्यास नकार देऊ शकतो. तुमची माहिती आम्ही कशी हाताळतो हे आमच्या गोपनीयता धोरणात दिले आहे.")} <a href="${P("/privacy-policy")}">${T("Read the privacy policy", "गोपनीयता धोरण वाचा")}</a></p>
<h2>${T("Timelines", "लागणारा वेळ")}</h2>
<p>${T("Processing times are set by the government office. We cannot promise approval or a date, but we follow up your application and keep you informed.", "अर्जावर प्रक्रिया होण्याचा वेळ सरकारी कार्यालय ठरवते. मंजुरीची किंवा तारखेची हमी आम्ही देऊ शकत नाही, पण आम्ही तुमच्या अर्जाचा पाठपुरावा करतो आणि तुम्हाला कळवत राहतो.")}</p>
<h2>${T("Changes to these terms", "या अटींमधील बदल")}</h2>
<p>${T("We may update these terms. The date at the top of this page shows when they last changed.", "आम्ही या अटींमध्ये बदल करू शकतो. शेवटचा बदल कधी झाला ते या पानाच्या वर दिलेल्या तारखेवरून कळते.")}</p>
<h2>${T("Contact", "संपर्क")}</h2>
<p>${esc(NAME)}, ${addrHtml(", ")}. ${T("Phone and WhatsApp", "फोन व WhatsApp")}: <a href="${tel}">${esc(site.phoneDisplay)}</a>${tel2 ? ` / <a href="${tel2}">${esc(site.phone2Display)}</a>` : ""}${site.email ? `, ${T("email", "ईमेल")}: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ""}.</p>
</article></div></section>`,
});

// 404: one page for every unknown URL (/… and /mr/…), so it speaks both languages
if (!isMr()) write("404.html", page({
  path: "/404", title: `Page not found | ${site.name}`,
  description: `This page does not exist. Search all government services at ${site.name}, ${AREA}, or call or WhatsApp us on ${PHONES} for help.`,
  body: `<section class="nf"><div class="wrap nf-grid"><div class="nf-copy"><p class="eyebrow caption-1">Error 404</p><h1 class="heading-3 md:heading-2 hero-h">We couldn't find that page</h1><p class="lede body-7">It may have moved. Search for the service you need, or ask us directly.</p><p class="lede body-7" lang="mr">हे पान सापडले नाही. ते हलवले गेले असेल. तुम्हाला हवी ती सेवा शोधा किंवा आम्हाला थेट विचारा.</p>${searchBox("nq")}<div class="btn-row"><a class="btn" href="/services">See all services</a><a class="btn btn-ghost" href="/">${ic("house")}Home page</a><a class="btn btn-ghost" href="/mr/services" lang="mr">सर्व सेवा पाहा</a><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp us</a></div><p class="body-6 mt-s">Call or WhatsApp: <a href="${tel}">${esc(site.phoneDisplay)}</a>${tel2 ? ` / <a href="${tel2}">${esc(site.phone2Display)}</a>` : ""}</p></div><div class="nf-art" aria-hidden="true"><span class="nf-n">4</span><span class="nf-o">${ic("search")}</span><span class="nf-n">4</span></div></div></section><section class="sec sec-alt"><div class="wrap"><div class="sec-head"><p class="eyebrow caption-1">Popular services</p><h2 class="heading-5 md:heading-4">Looking for one of these?</h2></div>${popularChips(8)}</div></section>`,
}).replace(`<link rel="canonical" href="${abs("/404")}">`, '<meta name="robots" content="noindex">'));
}
for (const l of Object.keys(LANGS)) buildLang(l);
LANG = "en";

/* ---------------- assets & host config ---------------- */
write(jsName, js);
write(deckFiles.css, deckCss);
write(deckFiles.js, deckJs);
write("site.webmanifest", JSON.stringify({ name: site.name, short_name: BRAND, start_url: `${BASE}/`, display: "browser", background_color: "#ffffff", theme_color: "#141d30", icons: [{ src: `${BASE}/icon-192.png`, sizes: "192x192", type: "image/png" }, { src: `${BASE}/icon-512.png`, sizes: "512x512", type: "image/png" }] }, null, 1));
// Pre-rendered images (og.png, icons, favicon.ico) come from tools/make-images.mjs → src/static (logo: tools/make-logo.mjs)
const STATIC = join(SRC, "static");
if (existsSync(STATIC)) {
  for (const f of readdirSync(STATIC)) if (statSync(join(STATIC, f)).isFile()) copyFileSync(join(STATIC, f), join(OUT, f));
} else {
  warnings.push("src/static missing: run `node tools/make-images.mjs` to create og.png and icons.");
}
for (const { rel, buf } of Object.values(bannerFiles)) write(rel, buf);
for (const { rel, buf } of Object.values(fontFiles)) write(rel, buf);
if (PAGES_URL) {
  copyFileSync(join(OUT, "services.html"), join(OUT, "services", "index.html")); // serves /services/
  copyFileSync(join(OUT, "mr.html"), join(OUT, "mr", "index.html")); // serves /mr/
  copyFileSync(join(OUT, "mr", "services.html"), join(OUT, "mr", "services", "index.html")); // serves /mr/services/
  write(".nojekyll", ""); // publish files exactly as built
}

write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
// Both languages; each URL names its twin (hreflang), as Google recommends for translated pages
const hrefl = (p) => Object.entries(LANGS).map(([k, l]) => `<xhtml:link rel="alternate" hreflang="${l.html}" href="${abs(inLang(p, k))}"/>`).join("");
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages.flatMap((p) => Object.keys(LANGS).map((k) => `<url><loc>${abs(inLang(p, k))}</loc><lastmod>${BUILD_DATE}</lastmod>${hrefl(p)}</url>`)).join("\n")}\n</urlset>\n`);
write("llms.txt", `# ${site.name}\n\n> Private government-services facilitation centre (${site.descriptor}), ${addrLine}. Phone/WhatsApp ${PHONES}. Not a government office.\n\n## Services\n\n${services.map((s) => `- [${s.name}](${abs(svcUrl(s))}): ${s.summary}`).join("\n")}\n\n## Pages\n\n- [About](${abs("/about")})\n- [Contact and opening hours](${abs("/contact")})\n- [Privacy policy](${abs("/privacy-policy")})\n- [Terms of service](${abs("/terms")})\n- [Marathi version (मराठी)](${abs("/mr")}): every page is also in Marathi under /mr/…\n`);
// Cloudflare Pages / Netlify config
write("_headers", `/*
  Content-Security-Policy: ${CSP}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/*.png
  Cache-Control: public, max-age=2592000

/favicon.*
  Cache-Control: public, max-age=2592000
`);
write("_redirects", [
  ...services.filter((s) => s.oldSlug).map((s) => `/services/${s.oldSlug} /services/${s.slug} 301`),
  "/index.php / 301",
  "/home / 301",
].join("\n") + "\n");

console.log(`Built ${pages.length * Object.keys(LANGS).length + 1} pages (English + Marathi) → dist/  (css ${(css.length / 1024).toFixed(1)} KB inline, js ${(js.length / 1024).toFixed(1)} KB)`);
if (warnings.length) console.log("\nTo confirm before launch:\n" + warnings.map((w) => "  • " + w).join("\n"));

// Design concepts (review drafts) → dist/concepts/
await import("./tools/build-concepts.mjs");
