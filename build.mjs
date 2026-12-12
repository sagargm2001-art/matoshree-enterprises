// Static site generator for the Matoshree Enterprises website — zero dependencies (Node 18+).
// Every page is built twice: English at /… and Marathi at /mr/… (see "languages" below).
// Every business detail (name, address, phone, hours, area) comes from src/data/site.json.
// Usage: node build.mjs   → writes ./dist
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync, readdirSync, copyFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, "src");
const OUT = join(ROOT, "dist");
const site = JSON.parse(readFileSync(join(SRC, "data/site.json"), "utf8"));
const services = JSON.parse(readFileSync(join(SRC, "data/services.json"), "utf8"));
const servicesMr = existsSync(join(SRC, "data/services.mr.json")) ? JSON.parse(readFileSync(join(SRC, "data/services.mr.json"), "utf8")) : {};
const bannerMeta = existsSync(join(SRC, "data/banners.json")) ? JSON.parse(readFileSync(join(SRC, "data/banners.json"), "utf8")) : {};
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
const other = () => (isMr() ? "en" : "mr"); // the language of the small second line (a service's name in the other language)
const sName = (s) => T(s.name, s.nameMr || s.name);
const sAlt = (s) => T(s.nameMr || "", s.name);
const sText = (s, key) => (isMr() && servicesMr[s.slug]?.[key] != null ? servicesMr[s.slug][key] : s[key]);
const svcPath = (s) => `/services/${s.slug}`;
const svcUrl = (s) => P(svcPath(s));
const wa = (text) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;
const tel = `tel:${site.phoneE164}`;
// A second number (site.json phone2*) also takes calls and WhatsApp; the primary one stays on the main buttons.
const tel2 = site.phone2E164 ? `tel:${site.phone2E164}` : null;
const PHONES = [site.phoneDisplay, site.phone2Display].filter(Boolean).join(" / ");
const waNum = (num) => `https://wa.me/${num}`;
// Services without a document list yet (documents = []): the page offers the checklist on WhatsApp instead.
const hasDocs = (s) => s.documents.length > 0;
const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(site.mapsQuery)}`;
const mapEmbed = `https://www.google.com/maps?q=${encodeURIComponent(site.mapsQuery)}&output=embed`;
const reviewUrl = site.googleReviewUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.mapsQuery)}`;
const addrLine = `${site.address.line1}, ${site.address.line2}, ${site.address.locality}, ${site.address.city} ${site.address.postalCode}`;
const years = site.since ? YEAR - site.since + 1 : null; // calendar years served, counting this one; null hides every "since …"
const AREA = site.address.locality, AREA_MR = site.addressMr?.locality || AREA; // the neighbourhood named in titles and copy, e.g. "Parel"
const CITY = site.address.city, CITY_MR = site.addressMr?.city || CITY;
const BRAND = site.shortName || site.name, BRAND_MR = site.shortNameMr || site.nameMr || BRAND; // short name at the end of page titles
const SERVED = site.areasServed || [AREA, CITY], SERVED_MR = site.areasServedMr || SERVED;
const nearbyIdx = SERVED.map((a, i) => (a !== AREA && a !== CITY ? i : -1)).filter((i) => i >= 0);
const ext = 'target="_blank" rel="noopener"';
const warnings = [];
const branches = site.branches || [];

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
// Aaple Sarkar / Maha e-Seva Kendra logo (tools/make-logo.mjs). `w` = CSS width in px.
const logoMeta = existsSync(join(SRC, "data/logo.json")) ? JSON.parse(readFileSync(join(SRC, "data/logo.json"), "utf8")) : null;
const LOGO_ALT = "Maha e-Seva Kendra logo";
const logoImg = ({ w, sizes = `${w}px`, cls = "logo", alt = LOGO_ALT }) => {
  if (!logoMeta) { warnings.push("Logo missing: run node tools/make-logo.mjs"); return ""; }
  const h = Math.round((w * logoMeta.height) / logoMeta.width);
  const set = logoMeta.widths.filter((x) => x <= w * 3).map((x) => `${hashedImg("logo", `logo-${x}`)} ${x}w`).join(", ");
  const def = logoMeta.widths.find((x) => x >= w * 2) || logoMeta.widths[logoMeta.widths.length - 1];
  return `<img class="${cls}" src="${hashedImg("logo", `logo-${def}`)}" srcset="${set}" sizes="${sizes}" width="${w}" height="${h}" alt="${esc(alt)}" decoding="async">`;
};
const srcset = (name) => bannerMeta[name].widths.map((w) => `${bannerSrc(name, w)} ${w}w`).join(", ");
const bannerImg = (b, { eager = false, sizes } = {}) => {
  const m = bannerMeta[b.name];
  if (!m) { warnings.push(`Banner ${b.name} not found: run node tools/make-banners.mjs`); return ""; }
  const def = m.widths.find((w) => w >= 800) || m.widths[m.widths.length - 1];
  return `<img src="${bannerSrc(b.name, def)}" srcset="${srcset(b.name)}" sizes="${sizes}" width="${m.width}" height="${m.height}" alt="${esc(b.alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
};
// The banners are posters (square or portrait), so each one links to its full-size file; app.js opens that in a dialog.
const zoomable = (b, img) => img && `<a class="zoom-link" href="${bannerSrc(b.name, bannerMeta[b.name].width)}" data-zoom>${img}<span class="zoom-tag" aria-hidden="true">${ic("zoom")}</span><span class="sr">Open the full-size banner</span></a>`;
// Home banner row. Phones and tablets: one poster per view in a fixed-height stage (swipe). Wide screens (960px+):
// every poster in one row at the same height. Each slide grows in proportion to its aspect ratio (--a), which is
// written into the inline CSS below, because the CSP blocks style attributes.
const homeBanners = (site.banners?.home || []).filter((b) => bannerMeta[b.name] || !warnings.push(`Banner ${b.name} not found: run node tools/make-banners.mjs`));
const aspect = (b) => bannerMeta[b.name].width / bannerMeta[b.name].height;
const sumAspect = homeBanners.reduce((t, b) => t + aspect(b), 0);
const posterSizes = (b) => {
  const a = aspect(b);
  const row = Math.round(((1072 - 14 * (homeBanners.length - 1)) * a) / sumAspect); // wrap is 1120px wide less 2 × 24px padding
  return `(min-width: 960px) ${row}px, (min-width: 720px) ${Math.min(Math.round(540 * a), 911)}px, ${a < 0.83 ? `${Math.round(120 * a)}vw` : "calc(100vw - 32px)"}`;
};
const bannerCss = homeBanners.map((b, i) => `.car-slide:nth-child(${i + 1}){--a:${aspect(b).toFixed(4)}}`).join("");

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
  // Mixed hours: group consecutive days with the same times, e.g. "Tue–Sat 10 am – 9 pm · Sun–Mon 10 am – 7 pm".
  const SHORT = { Monday: ["Mon", "सोम"], Tuesday: ["Tue", "मंगळ"], Wednesday: ["Wed", "बुध"], Thursday: ["Thu", "गुरु"], Friday: ["Fri", "शुक्र"], Saturday: ["Sat", "शनि"], Sunday: ["Sun", "रवि"] };
  const wk = site.hours.week, key = (d) => (d.open ? `${d.open}-${d.close}` : "closed");
  // Start the cycle right after a change of times, so a run that wraps the week (Sun–Mon) stays together.
  let start = wk.findIndex((d, i) => key(d) !== key(wk[(i + 6) % 7]));
  if (start < 0) start = 0;
  const groups = [];
  for (let i = 0; i < 7; i++) {
    const d = wk[(start + i) % 7], g = groups[groups.length - 1];
    if (g && g.key === key(d)) g.days.push(d); else groups.push({ key: key(d), days: [d] });
  }
  const sh = (d) => T(SHORT[d.day][0], SHORT[d.day][1]);
  return groups.map((g) => {
    const range = g.days.length === 1 ? sh(g.days[0]) : `${sh(g.days[0])}–${sh(g.days[g.days.length - 1])}`;
    const d = g.days[0];
    return `${range} ${d.open ? `${nice(d.open)} – ${nice(d.close)}` : T("closed", "बंद")}`;
  }).join(" · ");
};
if (!site.hours.confirmed) warnings.push("Opening hours are sample values (site.json → hours.confirmed = false).");
if (!site.email) warnings.push("No email set (site.json → email). Pages show phone/WhatsApp only.");
if (!site.geo) warnings.push("No map coordinates (site.json → geo). LocalBusiness schema has no geo.");
if (!site.googleReviewUrl) warnings.push("No Google review link (site.json → googleReviewUrl). Falls back to a Maps search link.");
if (!site.urlConfirmed) warnings.push(`Domain ${site.url} is a placeholder (site.json → url): register it or change it, then set urlConfirmed = true.`);
if (!site.since) warnings.push("No opening year (site.json → since), so 'since …' and the years count are hidden.");
branches.length && warnings.push("Branch offices are listed (site.json → branches): confirm each address before launch.");
logoMeta && !site.centreId && warnings.push("Header/footer show the Maha e-Seva Kendra logo: confirm the centre is authorised and add its Centre ID (site.json → centreId).");
[...(site.banners?.home || []), site.banners?.about].filter((b) => b?.review).forEach((b) => warnings.push(`Banner ${b.name}: ${b.review}`));
site.stats?.items?.length && warnings.push(`Trust numbers (${site.stats.items.filter((i) => i.value !== "years").map((i) => i.value).join(", ")}): confirm they come from the centre's records and keep site.json → stats.asOf current.`);
services.filter((s) => s.documentsNeedReview && hasDocs(s)).forEach((s) => warnings.push(`Document list needs owner review: ${s.name}`));
services.filter((s) => s.fee == null).length && warnings.push(`${services.filter((s) => s.fee == null).length} services have no fee set (shown as "Ask us").`);

/* ---------------- icons (inline SVG sprite) ---------------- */
const ICONS = {
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.6A8.4 8.4 0 1 1 21 11.5z"/><path d="M8.5 10.5h7M8.5 13.5h4.5"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  store: '<path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6"/>',
  scale: '<path d="M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0zM8 21h8"/>',
  idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-1.5 1.7-2 3-2s2.5.5 3 2M14 10h4M14 13h3"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  lang: '<path d="M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c-1 4-4 7-6 8M13 21l4-10 4 10M14.5 17.5h5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a7 7 0 0 1 16 0v1"/>',
  "hand-coins": '<path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"/><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"/><path d="m2 16 6 6"/><circle cx="16" cy="9" r="2.9"/><circle cx="6" cy="5" r="3"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m8.6 13.9-1.6 7.6 5-2.6 5 2.6-1.6-7.6"/><path d="m9.7 9 1.6 1.6 3-3"/>',
  zoom: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/>',
  up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
  play: '<path fill="currentColor" stroke="none" d="M8 5v14l11-7z"/>', pause: '<path fill="currentColor" stroke="none" d="M8 5h3v14H8zM13 5h3v14h-3z"/>',
  // WhatsApp glyph (filled), used on the floating button
  whatsapp: '<path fill="currentColor" stroke="none" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/>',
};
const CAT_ICON = { cert: "doc", citizen: "user", biz: "store", loan: "hand-coins", legal: "scale", id: "idcard", other: "shield" };
const sprite = `<svg class="sprite" width="0" height="0" aria-hidden="true"><defs>${Object.entries(ICONS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join("")}</defs></svg>`;
const ic = (n, label) => `<svg class="ico" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}><use href="#i-${n}"/></svg>`;

/* ---------------- assets ---------------- */
const minCss = (c) => c.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{};,>])\s*/g, "$1").replace(/;}/g, "}").replace(/:\s+/g, ":").trim();
const css = minCss(readFileSync(join(SRC, "styles.css"), "utf8")) + bannerCss;
const js = readFileSync(join(SRC, "app.js"), "utf8");
const jsName = `assets/app.${sha(js, "hex").slice(0, 10)}.js`;

/* ---------------- structured data ---------------- */
const BIZ_ID = site.url + "/#business";
const makeBusiness = () => ({
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": BIZ_ID,
  name: T(site.name, site.nameMr || site.name),
  alternateName: T(site.descriptor, site.descriptorMr || site.descriptor),
  url: abs(P("/")),
  inLanguage: LANGS[LANG].html,
  telephone: [site.phoneE164, site.phone2E164].filter(Boolean),
  ...(site.email ? { email: site.email } : {}),
  image: site.url + "/og.png",
  logo: site.url + "/icon-512.png",
  priceRange: "₹",
  ...(site.since ? { foundingDate: String(site.since) } : {}),
  address: { "@type": "PostalAddress", streetAddress: `${site.address.line1}, ${site.address.line2}`, addressLocality: `${site.address.locality}, ${site.address.city}`, addressRegion: site.address.region, postalCode: site.address.postalCode, addressCountry: site.address.country },
  ...(site.geo ? { geo: { "@type": "GeoCoordinates", latitude: site.geo.lat, longitude: site.geo.lng } } : {}),
  areaServed: T(SERVED, SERVED_MR).map((n) => ({ "@type": "Place", name: n })),
  knowsLanguage: ["mr", "hi", "en"],
  openingHoursSpecification: site.hours.week.filter((d) => d.open).map((d) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: d.day, opens: d.open, closes: d.close })),
  hasOfferCatalog: { "@type": "OfferCatalog", name: "Services", itemListElement: services.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: sName(s), url: abs(svcUrl(s)) } })) },
});
const crumbs = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })) });
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

/* ---------------- one language: shared fragments, components and pages ---------------- */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  `style-src 'self' 'sha256-${sha(css)}'`,
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src https://www.google.com https://maps.google.com",
  "form-action 'self' https://wa.me",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "require-trusted-types-for 'script'",
  "upgrade-insecure-requests",
].join("; ");

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const pages = []; // English paths of the sitemap pages; each one also exists in Marathi under /mr

/* ---------------- feature assets: hashed JS/CSS files, loaded only on the pages that use them ---------------- */
const featureFiles = {};
const asset = (name, ext, content) => { const rel = `assets/${name}.${sha(content, "hex").slice(0, 10)}.${ext}`; featureFiles[rel] = content; return "/" + rel; };

// buildLang("en") writes the English pages (/…), buildLang("mr") the Marathi ones (/mr/…).
// The body below is not indented, so the long HTML templates stay readable.
function buildLang(lang) {
LANG = lang;
if (isMr()) services.filter((s) => !servicesMr[s.slug]).forEach((s) => warnings.push(`No Marathi text for ${s.name} (src/data/services.mr.json): its /mr page shows the English`));
const NAME = T(site.name, site.nameMr || site.name);
const DESC = T(site.descriptor, site.descriptorMr || site.descriptor);
const A = isMr() ? { ...site.address, ...site.addressMr } : site.address;
const branchesL = branches.map((b) => (isMr() ? { ...b, name: b.nameMr || b.name, line1: b.line1Mr || b.line1, locality: b.localityMr || b.locality, city: b.cityMr || b.city } : b));
const addrHtml = (sep = ",<br>") => `${esc(A.line1)}${sep}${esc(A.line2)}${sep}${esc(A.locality)}, ${esc(A.city)} ${esc(A.postalCode)}`;
const hoursSummary = hoursSummaryText();
const AREAL = T(AREA, AREA_MR), CITYL = T(CITY, CITY_MR), BRANDL = T(BRAND, BRAND_MR);
const business = makeBusiness();
const waGeneral = wa(T(`Hello ${site.name}, I need help with a service.`, `नमस्कार ${site.nameMr}, मला एका सेवेसाठी मदत हवी आहे.`));
const waChecklist = (s) => wa(T(`Hello ${site.name}, please send me the document checklist for ${s.name}.`, `नमस्कार ${site.nameMr}, कृपया ${s.nameMr || s.name} साठी कागदपत्रांची यादी पाठवा.`));
const waDocsFee = (s) => wa(T(`Hello ${site.name}, I need help with ${s.name}. Please tell me the documents and fee.`, `नमस्कार ${site.nameMr}, मला ${s.nameMr || s.name} साठी मदत हवी आहे. कृपया लागणारी कागदपत्रे आणि शुल्क सांगा.`));
const callTxt = `${T("Call", "कॉल करा")} ${esc(site.phoneDisplay)}`;
const siteData = JSON.stringify({ name: NAME, area: AREAL, phone: PHONES, whatsapp: site.whatsapp, hours: site.hours.week });
const HOME = T("Home", "मुख्यपृष्ठ");
const monoLetter = esc((site.monogram || BRAND).slice(0, 1).toUpperCase());
const crumbsNav = (items) => `<nav class="crumbs" aria-label="${T("Breadcrumb", "तुम्ही येथे आहात")}"><ol>${items.map(([t, h], i) => (i === items.length - 1 ? `<li aria-current="page">${esc(t)}</li>` : `<li><a href="${P(h)}">${esc(t)}</a></li>`)).join("")}</ol></nav>`;
const crumbsLd = (items) => crumbs(items.map(([n, p]) => [n, P(p)]));

/* ---------------- shared fragments ---------------- */
const NAV = [["/services", T("Services", "सेवा")], ["/#how", T("How it works", "प्रक्रिया")], ["/about", T("About", "आमच्याविषयी")], ["/contact", T("Contact", "संपर्क")]];
// EN | मराठी: a compact pill linking to the same page in the other language. The current language is a plain label.
// (404 is one shared page: it offers the home page of the other language.) src/app.js keeps ?query and #hash on the link.
const SHORT = { en: "EN", mr: "मराठी" };
const langSwitch = (path, cls) => `<nav class="${cls}" aria-label="${T("Language", "भाषा")}">${Object.entries(LANGS).map(([k, l]) => (k === LANG
  ? `<span lang="${k}" aria-current="true">${SHORT[k]}</span>`
  : `<a href="${inLang(path === "/404" ? "/" : path, k)}" lang="${k}" hreflang="${l.html}" data-lang${k === "en" ? ' title="English"' : ""}>${k === "en" ? `<span aria-hidden="true">EN</span><span class="sr">English</span>` : SHORT[k]}</a>`)).join("")}</nav>`;
const homeHeader = (path) => `
<a class="skip" href="#main">${T("Skip to content", "मुख्य मजकुराकडे जा")}</a>
<header class="sunhdr">
<a class="sh-brand" href="${P("/")}" aria-label="${esc(NAME)}, ${T("home", "मुख्यपृष्ठ")}"><span class="sh-mono" aria-hidden="true">${monoLetter}</span><span class="sh-t"><b>${esc(BRANDL)}</b><small>${T("Enterprises", "एंटरप्रायझेस")}</small></span></a>
<nav class="sh-nav" aria-label="${T("Main", "मुख्य")}">${NAV.map(([h, t]) => `<a href="${P(h)}">${t}</a>`).join("")}</nav>
${langSwitch(path, "sh-lang")}
<a class="sh-call" href="${tel}">${ic("phone")}<span>${T("Call us", "कॉल करा")}</span></a>
</header>`;
const header = (path) => path === "/" ? homeHeader(path) : `
<a class="skip" href="#main">${T("Skip to content", "मुख्य मजकुराकडे जा")}</a>
<div class="topbar"><div class="wrap"><div class="topbar-l"><a href="${tel}">${ic("phone")}${esc(site.phoneDisplay)}</a>${tel2 ? `<a class="tb-2" href="${tel2}">${ic("phone")}${esc(site.phone2Display)}</a>` : ""}<a href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp</a></div><div class="topbar-r">${esc(hoursSummary)} · ${esc(AREAL)}${branchesL.length ? T(" & ", " व ") + branchesL.map((b) => esc(b.locality)).join(", ") : ""}</div></div></div>
<header class="hdr"><div class="wrap">
<a class="brand" href="${P("/")}" aria-label="${esc(NAME)}, ${T("home", "मुख्यपृष्ठ")}"><span class="logo-chip">${logoImg({ w: 86, sizes: "(min-width: 720px) 70px, 62px", alt: "" })}</span><span class="mono" aria-hidden="true">${monoLetter}</span><span class="brand-txt"><b>${esc(NAME)}</b><small>${esc(DESC)}</small></span></a>
<nav class="nav" aria-label="${T("Main", "मुख्य")}">${NAV.map(([h, t]) => `<a href="${P(h)}"${h === path ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
<div class="tools">
${langSwitch(path, "lang")}
<button class="iconbtn" id="textsize" type="button" aria-pressed="false" title="${T("Larger text", "मोठा मजकूर")}"><span aria-hidden="true">A+</span><span class="sr">${T("Larger text", "मोठा मजकूर")}</span></button>
<a class="btn btn-primary btn-sm hdr-call" href="${tel}">${ic("phone")}<span class="hdr-call-num">${esc(site.phoneDisplay)}</span></a>
<details class="menu"><summary class="iconbtn" aria-label="${T("Menu", "मेनू")}">${ic("menu")}</summary><div class="menu-pop">${NAV.map(([h, t]) => `<a href="${P(h)}">${t}</a>`).join("")}<a href="${tel}">${callTxt}</a>${tel2 ? `<a href="${tel2}">${T("Call", "कॉल करा")} ${esc(site.phone2Display)}</a>` : ""}</div></details>
</div>
</div></header>`;

const disclaimer = `<div class="notice">${ic("info")}<p>${T(
  `<strong>${esc(site.name)} is a private facilitation centre, not a government office.</strong> We help you prepare and file applications. Government fees are charged as per the official rate, plus our service charge${site.centreId ? `. Centre ID: ${esc(site.centreId)}` : ""}.`,
  `<strong>${esc(site.nameMr)} हे खासगी सुविधा केंद्र आहे, सरकारी कार्यालय नाही.</strong> आम्ही तुम्हाला अर्ज तयार करण्यास व दाखल करण्यास मदत करतो. सरकारी शुल्क अधिकृत दराने आकारले जाते, त्याशिवाय आमचे सेवा शुल्क लागते${site.centreId ? `. केंद्र क्रमांक: ${esc(site.centreId)}` : ""}.`,
)}</p></div>`;

// Floating Call + WhatsApp buttons. `waHref` lets a service page prefill its own message.
const waLbl = T("Chat on WhatsApp", "WhatsApp वर बोला");
const fab = (waHref) => `<nav class="fab" aria-label="${T("Quick contact", "त्वरित संपर्क")}">
<a class="fab-btn fab-call" href="${tel}" aria-label="${callTxt}"><span class="fab-lbl" aria-hidden="true">${callTxt}</span><span class="fab-ico">${ic("phone")}</span></a>
<a class="fab-btn fab-wa" href="${waHref}" ${ext} aria-label="${waLbl}"><span class="fab-lbl" aria-hidden="true">${waLbl}</span><span class="fab-ico">${ic("whatsapp")}</span></a>
</nav>`;

const footerSvc = (cat) => services.filter((s) => s.category === cat).slice(0, 6);
const footer = (waHref = waGeneral) => `
<footer class="ftr"><div class="wrap">
<div class="ftr-grid">
<div><div class="ftr-brand"><div class="ftr-logo">${logoImg({ w: 124 })}</div><span class="mono" aria-hidden="true">${monoLetter}</span></div><h2>${esc(NAME)}</h2><address>${addrHtml()}</address>
<ul><li><a href="${tel}">${callTxt}</a></li>${tel2 ? `<li><a href="${tel2}">${T("Call", "कॉल करा")} ${esc(site.phone2Display)}</a></li>` : ""}<li><a href="${waGeneral}" ${ext}>WhatsApp ${esc(site.phoneDisplay)}</a></li>${site.whatsapp2 ? `<li><a href="${waNum(site.whatsapp2)}" ${ext}>WhatsApp ${esc(site.phone2Display)}</a></li>` : ""}${site.email ? `<li><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>` : ""}<li>${esc(hoursSummary)}</li></ul>${branchesL.map((b) => `<p class="mt-s"><strong>${esc(b.name)}</strong><br>${esc(b.line1)}, ${esc(b.locality)}, ${esc(b.city)} ${esc(b.postalCode)}</p>`).join("")}</div>
<div><h2>${T("Certificates", "प्रमाणपत्रे")}</h2><ul>${footerSvc("cert").map((s) => `<li><a href="${svcUrl(s)}">${esc(sName(s))}</a></li>`).join("")}</ul></div>
<div><h2>${T("Licences &amp; legal", "परवाने व कायदेशीर")}</h2><ul>${services.filter((s) => ["biz", "legal"].includes(s.category) && s.popular).concat(services.filter((s) => s.slug === "udyam-registration-msme")).slice(0, 6).map((s) => `<li><a href="${svcUrl(s)}">${esc(sName(s))}</a></li>`).join("")}<li><a href="${P("/services")}">${T(`All ${services.length} services`, `सर्व ${services.length} सेवा`)}</a></li></ul></div>
<div><h2>${T("About", "आमच्याविषयी")}</h2><ul><li><a href="${P("/about")}">${T("About us", "आमच्याविषयी")}</a></li><li><a href="${P("/contact")}">${T("Contact &amp; directions", "संपर्क व पत्ता")}</a></li><li><a href="${P("/feedback")}">${T("Feedback &amp; reviews", "अभिप्राय व रिव्ह्यू")}</a></li><li><a href="${P("/privacy-policy")}">${T("Privacy policy", "गोपनीयता धोरण")}</a></li></ul></div>
</div>
${site.tagline ? `<p class="ftr-tag" lang="mr"><strong>${esc(site.tagline)}</strong><br>${esc(site.taglineSub)}${isMr() && site.areaLineMr ? `<br>${esc(site.areaLineMr)}` : ""}</p>` : ""}
<p class="note">© ${YEAR} ${esc(NAME)}. ${site.centreId
  ? T(`Aaple Sarkar Seva Kendra, Centre ID ${esc(site.centreId)}. A privately run centre in ${esc(AREA)}, ${esc(CITY)}, not a government office.`, `आपले सरकार सेवा केंद्र, केंद्र क्रमांक ${esc(site.centreId)}. ${esc(AREA_MR)}, ${esc(CITY_MR)} येथील खासगीरीत्या चालवले जाणारे केंद्र, सरकारी कार्यालय नाही.`)
  : T(`A private facilitation centre in ${esc(AREA)}, ${esc(CITY)}. Not a government office.`, `${esc(AREA_MR)}, ${esc(CITY_MR)} येथील खासगी सुविधा केंद्र. सरकारी कार्यालय नाही.`)} ${T("Government fees as per official rates; service charges apply.", "सरकारी शुल्क अधिकृत दरानुसार; सेवा शुल्क लागू.")}</p>
</div></footer>
${fab(waHref)}`;

function page({ path, title, description, body, schema = [], ogType = "website", head = "", waHref }) {
  const here = P(path), url = abs(here);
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
<meta name="theme-color" content="#fff4e4">${PAGES_URL ? '\n<meta name="robots" content="noindex">' : ""}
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
${head}
<style>${css}</style>
<script src="/${jsName}" defer></script>
${schema.map(ld).join("\n")}
</head>
<body>
${sprite}
${header(path)}
<main id="main">
${body}
</main>
${footer(waHref)}
<script type="application/json" id="site-data">${siteData.replace(/</g, "\\u003c")}</script>
</body>
</html>`;
  return rebase(html.replace(/\n\s+/g, "\n"));
}
// English path → its file: /about → about.html (English) or mr/about.html (Marathi); the Marathi home is mr.html (served at /mr)
const emit = (path, file, opts) => {
  write(isMr() ? (file === "index.html" ? "mr.html" : `mr/${file}`) : file, page({ path, ...opts }));
  if (!isMr()) pages.push(path);
};

/* ---------------- components ---------------- */
const kw = (s) => [s.name, s.nameMr, s.keywords, site.categories[s.category].name, site.categories[s.category].nameMr].join(" ").toLowerCase();
const docsTxt = (s) => (hasDocs(s) ? T(`${s.documents.length} docs`, `${s.documents.length} कागदपत्रे`) : T("Checklist on WhatsApp", "यादी WhatsApp वर"));
// One compact row per service. The small line is the name in the other language.
const row = (s) => `<li data-svc data-k="${esc(kw(s))}"><a class="svc-row" href="${svcUrl(s)}" data-c="${s.category}">
<span class="svc-ico">${ic(CAT_ICON[s.category])}</span>
<span class="svc-txt"><b>${esc(sName(s))}</b><small lang="${other()}">${esc(sAlt(s))}</small></span>
<span class="svc-docs">${docsTxt(s)}</span>${ic("arrow")}</a></li>`;

// "Service desk": category tabs + a short list for the chosen tab. Without JS every list shows, stacked.
const desk = ({ search = false, level = 3 } = {}) => {
  const groups = [
    { key: "popular", name: "Popular", nameMr: "लोकप्रिय", icon: "star", items: services.filter((s) => s.popular) },
    ...Object.entries(site.categories).map(([k, c]) => ({ key: k, name: c.name, nameMr: c.nameMr, icon: CAT_ICON[k], items: services.filter((s) => s.category === k) })),
  ].map((g) => ({ ...g, t: T(g.name, g.nameMr), alt: T(g.nameMr, g.name) }));
  const h = `h${level}`;
  return `
<div class="desk${search ? " desk-search" : ""}" data-desk>
${search ? `<div class="search desk-q"><label class="sr" for="desk-q">${T("Search all services", "सर्व सेवा शोधा")}</label>${ic("search")}<input id="desk-q" data-q type="search" placeholder="${T("Search, e.g. caste, income, rent…", "शोधा, उदा. जात, उत्पन्न, भाडेकरार…")}" autocomplete="off" enterkeyhint="search"></div>
<p class="count" data-count aria-live="polite">${T(`All ${services.length} services`, `सर्व ${services.length} सेवा`)}</p>` : ""}
<div class="desk-body">
<div class="desk-tabs" role="tablist" aria-label="${T("Service categories", "सेवांचे प्रकार")}" data-js hidden>${groups.map((g, i) => `<button class="desk-tab" type="button" role="tab" id="tab-${g.key}" aria-controls="panel-${g.key}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-c="${g.key}"><span class="desk-tab-ico">${ic(g.icon)}</span><span class="desk-tab-txt"><b>${esc(g.t)}</b><small lang="${other()}">${esc(g.alt)}</small></span><span class="desk-count">${g.items.length}</span></button>`).join("")}</div>
<div class="desk-panels">
${groups.map((g) => `<section class="desk-panel" id="panel-${g.key}" data-panel="${g.key}">
<${h} class="desk-h">${esc(g.t)} <span lang="${other()}">${esc(g.alt)}</span><span class="desk-h-n">${T(`${g.items.length} services`, `${g.items.length} सेवा`)}</span></${h}>
<ul class="desk-list">${g.items.map(row).join("")}</ul></section>`).join("")}
<div class="empty" data-empty><p><strong>${T("No service matched your search.", "तुमच्या शोधाशी जुळणारी सेवा सापडली नाही.")}</strong></p><p>${T("We handle many more government services. Tell us what you need.", "आम्ही इतरही अनेक सरकारी सेवा देतो. तुम्हाला काय हवे ते सांगा.")}</p><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}${T("Ask on WhatsApp", "WhatsApp वर विचारा")}</a></div>
</div>
</div>
<p class="desk-foot">${T("Can't find your service?", "तुमची सेवा सापडली नाही?")} <a href="${waGeneral}" ${ext}>${T("Ask us on WhatsApp", "WhatsApp वर विचारा")}</a>${search ? "" : ` · <a href="${P("/services")}">${T(`Browse all ${services.length} services`, `सर्व ${services.length} सेवा पाहा`)}</a>`}</p>
</div>`;
};

/* ---------------- service card deck (home) ----------------
   Every service as a certificate-style card. src/deck.js turns the row into a swipeable stack (phones) or a
   coverflow (wide screens); tap a card to flip it for the document list and a WhatsApp button.
   Without JS it is a scroll-snap row of card links. The crest and seal are the centre's own marks, not government ones. */
const deckHead = () => `<link rel="stylesheet" href="${asset("deck", "css", minCss(readFileSync(join(SRC, "deck.css"), "utf8")))}">\n<script src="${asset("deck", "js", readFileSync(join(SRC, "deck.js"), "utf8"))}" defer></script>`;
const deck = () => {
  const order = [...services.filter((s) => s.popular), ...services.filter((s) => !s.popular)];
  const f1 = (n) => n.toFixed(1);
  // seal: a serrated wax rosette with the short name; crest: the centre's monogram (site.json → monogram) between two leaf sprigs
  const star = Array.from({ length: 48 }, (_, k) => { const a = (Math.PI * k) / 24 - Math.PI / 2, r = k % 2 ? 28.6 : 31.5; return `${f1(40 + r * Math.cos(a))},${f1(40 + r * Math.sin(a))}`; }).join(" ");
  const leaves = [-1, 1].flatMap((side) => [0, 1, 2, 3, 4].map((k) => {
    const t = ((28 + k * 26) * Math.PI) / 180, x = 36 + side * 21 * Math.sin(t), y = 25 + 21 * Math.cos(t);
    const ang = (Math.atan2(-Math.sin(t), side * Math.cos(t)) * 180) / Math.PI + side * 22;
    return `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="4.6" ry="1.9" transform="rotate(${f1(ang)} ${f1(x)} ${f1(y)})"/>`;
  })).join("");
  const defs = `<svg class="sprite" width="0" height="0" aria-hidden="true"><defs>
<radialGradient id="dk-wax" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#f7934a"/><stop offset=".5" stop-color="#d9541a"/><stop offset="1" stop-color="#9c3208"/></radialGradient>
<path id="dk-top" d="M23 40a17 17 0 0 1 34 0"/><path id="dk-bot" d="M19.5 40a20.5 20.5 0 0 0 41 0"/>
<symbol id="dk-seal" viewBox="0 0 80 100"><path d="M27 56 15 96l8.5-6 7 8.5L39 61z" fill="#9c3208"/><path d="M53 56l12 40-8.5-6-7 8.5L41 61z" fill="#c2410c"/><polygon points="${star}" fill="url(#dk-wax)"/><circle cx="40" cy="40" r="24.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".8"/><circle cx="40" cy="40" r="14.2" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".6" stroke-dasharray="1 1.5"/><g font-family="${isMr() ? "Nirmala UI,Noto Sans Devanagari,Mangal,sans-serif" : "Georgia,serif"}" font-size="${isMr() ? "4.6" : "5.4"}" font-weight="700" letter-spacing="${isMr() ? "0" : "1"}" fill="#fff"><text><textPath href="#dk-top" startOffset="50%" text-anchor="middle">${T("CHECKED", "तपासले")}</textPath></text><text><textPath href="#dk-bot" startOffset="50%" text-anchor="middle">${esc(T(BRAND.toUpperCase(), BRAND_MR))}</textPath></text></g><path d="M33.5 40.5l4.6 4.6 9-9.6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="dk-crest" viewBox="0 0 72 50"><g fill="currentColor">${leaves}</g><circle cx="36" cy="25" r="16.5" fill="#1d130c"/><circle cx="36" cy="25" r="13.8" fill="none" stroke="#ffb627" stroke-width=".9"/><circle cx="36" cy="25" r="18.6" fill="none" stroke="currentColor" stroke-width=".8" stroke-dasharray="1.2 1.6"/><text x="36" y="29.6" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="700" fill="#fff" letter-spacing=".6">${esc(site.monogram || BRAND.slice(0, 2).toUpperCase())}</text></symbol>
</defs></svg>`;
  const card = (s, i) => {
    const cat = site.categories[s.category], no = String(i + 1).padStart(2, "0"), id = `dk-${s.slug}`;
    const name = sName(s), docs = sText(s, "documents"), none = !hasDocs(s);
    // as many documents as fit on the back (about 38 characters a line, at most 2 lines each)
    const shown = [];
    for (let lines = 0, k = 0; k < docs.length && shown.length < 5; k++) {
      const l = Math.min(2, Math.ceil(docs[k].length / 38));
      if (lines + l > 7 || (lines + l) * 17.3 + (shown.length + 1) * 13 > 158) break;
      shown.push(docs[k]); lines += l;
    }
    const more = docs.length - shown.length;
    const size = name.length > 34 ? " dc-xl" : name.length > 24 ? " dc-l" : "";
    const fee = s.fee != null ? `₹${Number(s.fee).toLocaleString("en-IN")}+` : T("Ask us", "विचारा");
    const procTime = s.processingTime ? sText(s, "processingTime") : "";
    const label = none ? T(`${name}, checklist on WhatsApp. Show details`, `${name}, यादी WhatsApp वर. तपशील दाखवा`) : T(`${name}, ${docs.length} documents. Show the document list`, `${name}, ${docs.length} कागदपत्रे. कागदपत्रांची यादी दाखवा`);
    const srFor = T(` for ${esc(s.name)}`, `: ${esc(name)}`);
    return `<li class="dcard" data-c="${s.category}" data-pop="${s.popular ? 1 : 0}" data-name="${esc(name)}" data-docs="${docs.length}" data-label="${esc(label)}"><div class="dcard-in">
<a class="dcard-face dcard-front" href="${svcUrl(s)}" draggable="false"><div class="dc-frame">
<div class="dc-top"><span>${esc(T(cat.name, cat.nameMr))}</span><span class="dc-no">Nº ${no}</span></div>
<svg class="dc-crest" aria-hidden="true"><use href="#dk-crest"/></svg>
<h3 class="dc-name${size}">${esc(name)}</h3><p class="dc-mr" lang="${other()}">${esc(sAlt(s))}</p>
<div class="dc-rule" aria-hidden="true"></div>
<div class="dc-facts">${none ? `<p><b>WhatsApp</b>${T("checklist", "यादी")}</p>` : `<p><b>${s.documents.length}</b>${T("documents", "कागदपत्रे")}</p>`}<p><b>${fee}</b>${T("fee", "शुल्क")}</p>${procTime ? `<p><b>${esc(procTime)}</b>${T("time", "वेळ")}</p>` : ""}</div>
<p class="dc-sum">${esc(sText(s, "summary"))}</p>
<div class="dc-foot"><p class="dc-sign"><span aria-hidden="true">${esc(BRANDL)}</span>${esc(NAME)} · ${esc(AREAL)}</p><svg class="dc-seal" aria-hidden="true"><use href="#dk-seal"/></svg></div>
</div></a>
<div class="dcard-face dcard-back" id="${id}" hidden><div class="dc-frame">
<div class="dc-top"><span lang="mr">${isMr() ? "कागदपत्रांची यादी" : "आवश्यक कागदपत्रे"}</span><span class="dc-no">Nº ${no}</span></div>
<h4 class="dc-bh">${none ? T("Document checklist", "कागदपत्रांची यादी") : T("Documents you need", "आवश्यक कागदपत्रे")}</h4><p class="dc-bfor">${T("for ", "सेवा: ")}${esc(name)}</p>
${none ? `<p class="dc-nodocs">${T("The checklist for your case is sent on WhatsApp. Message us and we reply with the list.", "तुमच्या कामासाठीची कागदपत्रांची यादी WhatsApp वर पाठवली जाते. आम्हाला संदेश पाठवा, आम्ही यादी पाठवू.")}</p>` : `<ul class="dc-docs">${shown.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
${more > 0 ? `<p class="dc-more">${T(`+ ${more} more on the full checklist`, `+ आणखी ${more} कागदपत्रे संपूर्ण यादीत`)}</p>` : ""}`}
<div class="dc-acts"><a class="btn btn-wa btn-sm" href="${none ? waChecklist(s) : waDocsFee(s)}" ${ext}>${ic("whatsapp")}${none ? T("Get the checklist", "यादी मिळवा") : T("WhatsApp us", "WhatsApp करा")}<span class="sr">${srFor}</span></a><div><a class="btn btn-ghost btn-sm" href="${svcUrl(s)}">${none ? T("Service details", "सेवेची माहिती") : T("Full checklist", "संपूर्ण यादी")}<span class="sr">${srFor}</span></a><button class="btn btn-ghost btn-sm" type="button" data-flip>${T("Flip back", "मागे फिरवा")}</button></div></div>
</div></div>
</div></li>`;
  };
  const chips = [["all", T("All", "सर्व"), order.length], ["popular", T("Popular", "लोकप्रिय"), order.filter((s) => s.popular).length], ...Object.entries(site.categories).map(([k, c]) => [k, T(c.name, c.nameMr), services.filter((s) => s.category === k).length])];
  return `${defs}
<div class="deck" data-deck>
<div class="deck-chips" role="group" aria-label="${T("Show cards for", "कार्डे दाखवा")}" data-js hidden>${chips.map(([k, t, n], i) => `<button class="deck-chip" type="button" data-f="${k}" data-c="${k}" aria-pressed="${i === 0}">${esc(t)}<span>${n}</span></button>`).join("")}</div>
<ol class="deck-track" aria-label="${T("Service cards", "सेवा कार्डे")}">${order.map(card).join("")}</ol>
<p class="deck-hint" aria-hidden="true" data-js hidden>${T("Swipe for more", "पुढील कार्डासाठी सरकवा")} ${ic("arrow")}</p>
<div class="deck-bar" data-js hidden>
<button class="deck-nav deck-prev" type="button" aria-label="${T("Previous card", "मागील कार्ड")}">${ic("arrow")}</button>
<div class="deck-meter"><p class="deck-count" aria-live="polite"><b data-n>1</b> / <span data-t>${order.length}</span><span class="sr" data-now></span></p><div class="deck-progress" aria-hidden="true"><i></i></div></div>
<button class="deck-nav deck-next" type="button" aria-label="${T("Next card", "पुढील कार्ड")}">${ic("arrow")}</button>
</div>
<div class="deck-tools" data-js hidden><button class="btn btn-ghost btn-sm" type="button" data-flipcur>${T("Flip card", "कार्ड फिरवा")}</button><button class="btn btn-ghost btn-sm" type="button" data-shuffle>${T("Shuffle", "क्रम बदला")}</button></div>
<p class="deck-tip" data-js hidden><span class="tip-touch">${T("Swipe for more. Tap a card to see the documents.", "पुढील कार्डासाठी सरकवा. कागदपत्रे पाहण्यासाठी कार्डावर टॅप करा.")}</span><span class="tip-mouse">${T("Drag, use the arrows or the ← → keys. Click a card to flip it.", "ओढा, बाण वापरा किंवा ← → की दाबा. कार्ड फिरवण्यासाठी त्यावर क्लिक करा.")}</span></p>
</div>
<p class="desk-foot deck-foot"><a href="${P("/services")}">${T(`View all ${services.length} services as a list`, `सर्व ${services.length} सेवा यादीत पाहा`)}</a> · ${T("Can't find yours?", "तुमची सेवा सापडत नाही?")} <a href="${waGeneral}" ${ext}>${T("Ask us on WhatsApp", "WhatsApp वर विचारा")}</a></p>`;
};

const hoursTable = () => `<table class="hours"><caption class="sr">${T("Opening hours", "कामकाजाच्या वेळा")}</caption><tbody>${site.hours.week.map((d) => `<tr data-day="${d.day}"><th scope="row">${dayName(d.day)}</th><td>${d.open ? `${nice(d.open)} – ${nice(d.close)}` : T("Closed", "बंद")}</td></tr>`).join("")}</tbody></table>${site.hours.confirmed ? "" : `<p class="note">${T("Hours are being confirmed. Please call before visiting.", "वेळा अजून निश्चित होत आहेत. येण्यापूर्वी कृपया फोन करा.")}</p>`}`;

const branchHtml = () => branchesL.map((b) => `<p class="branch"><strong>${esc(b.name)}</strong>${esc(b.line1)}, ${esc(b.locality)}, ${esc(b.city)} ${esc(b.postalCode)}</p>`).join("");
const statusPill = () => `<p class="status" data-status><i aria-hidden="true"></i><span>${esc(hoursSummary)}</span></p>`;

const mapBox = () => `<div class="map"><div class="map-bg" aria-hidden="true"></div><div class="map-pin">${ic("pin")}<p><strong>${esc(A.locality)}, ${esc(A.city)} ${esc(A.postalCode)}</strong>${site.landmark ? `<br><span class="note">${esc(T(site.landmark, site.addressMr?.landmark || site.landmark))}</span>` : ""}</p><div class="btn-row"><a class="btn btn-primary btn-sm" href="${directions}" ${ext}>${ic("pin")}${T("Get directions", "मार्ग पाहा")}</a><button class="btn btn-ghost btn-sm" type="button" data-map="${esc(mapEmbed + T("", "&hl=mr"))}">${T("Show map here", "नकाशा इथे दाखवा")}</button></div></div></div>`;

const steps = [
  [T("Tell us what you need", "तुम्हाला काय हवे ते सांगा"), T("Call, WhatsApp or walk in. We tell you which documents you need and what it will cost.", "कॉल करा, WhatsApp करा किंवा थेट या. कोणती कागदपत्रे लागतील आणि खर्च किती येईल ते आम्ही सांगतो.")],
  [T("Bring your documents", "कागदपत्रे घेऊन या"), T("We check every document before filing. Most rejections come from a missing or wrong paper.", "दाखल करण्यापूर्वी आम्ही प्रत्येक कागद तपासतो. बहुतेक अर्ज एखादा कागद कमी किंवा चुकीचा असल्यामुळे नाकारले जातात.")],
  [T("We file and follow up", "आम्ही अर्ज दाखल करतो व पाठपुरावा करतो"), T("We submit the application, track it and update you on WhatsApp.", "आम्ही अर्ज सादर करतो, त्याची स्थिती पाहतो आणि WhatsApp वर तुम्हाला कळवतो.")],
  [T("Collect your certificate", "प्रमाणपत्र घ्या"), T("We let you know when it is ready to collect or download.", "ते घेण्यासाठी किंवा डाउनलोडसाठी तयार झाले की आम्ही कळवतो.")],
];
const stepsHtml = `<ol class="steps">${steps.map(([h, p]) => `<li class="reveal"><h3>${h}</h3><p>${p}</p></li>`).join("")}</ol>`;

const enquiryForm = (preset = null) => `
<form class="form" data-enquiry action="https://wa.me/${site.whatsapp}" method="get" target="_blank" novalidate>
<div class="two">
<div class="field"><label for="f-name">${T("Your name", "तुमचे नाव")}</label><input id="f-name" name="name" autocomplete="name" required aria-describedby="e-name"><span class="err" id="e-name" aria-live="polite"></span></div>
<div class="field"><label for="f-phone">${T("Mobile number", "मोबाइल क्रमांक")}</label><input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" required aria-describedby="e-phone h-phone" placeholder="${T("10-digit mobile", "10 अंकी मोबाइल क्रमांक")}"><small id="h-phone">${T("We reply on this number.", "आम्ही याच क्रमांकावर उत्तर देऊ.")}</small><span class="err" id="e-phone" aria-live="polite"></span></div>
</div>
<div class="field"><label for="f-service">${T("Service", "सेवा")}</label><select id="f-service" name="service"><option value="">${T("Choose a service", "सेवा निवडा")}</option>${services.map((s) => `<option${preset && s.slug === preset.slug ? " selected" : ""}>${esc(sName(s))}</option>`).join("")}<option>${T("Something else", "इतर सेवा")}</option></select></div>
<div class="field"><label for="f-text">${T("Message", "संदेश")} <span class="note">${T("(optional)", "(ऐच्छिक)")}</span></label><textarea id="f-text" name="text" placeholder="${T("For example: I need it for college admission.", "उदा. कॉलेज प्रवेशासाठी हवे आहे.")}"></textarea></div>
<div class="btn-row"><button class="btn btn-wa" type="submit">${ic("chat")}${T("Send on WhatsApp", "WhatsApp वर पाठवा")}</button><a class="btn btn-ghost" href="${tel}">${ic("phone")}${T("Or call", "किंवा कॉल करा")} ${esc(site.phoneDisplay)}</a></div>
<p class="note" data-form-msg aria-live="polite">${T("Your details go straight to our WhatsApp. This website does not store them.", "तुमची माहिती थेट आमच्या WhatsApp वर येते. ही वेबसाइट ती साठवत नाही.")}</p>
</form>`;

const faqs = [
  [T("Are you a government office?", "तुम्ही सरकारी कार्यालय आहात का?"), T(`No. ${site.name} is a private facilitation centre in ${AREA}. We help you prepare documents and file applications on the official government portals. The certificate itself is issued by the government department.`, `नाही. ${site.nameMr} हे ${AREA_MR} येथील खासगी सुविधा केंद्र आहे. आम्ही कागदपत्रे तयार करण्यास आणि अधिकृत सरकारी पोर्टलवर अर्ज दाखल करण्यास मदत करतो. प्रमाणपत्र मात्र संबंधित सरकारी विभागच देतो.`)],
  [T("How much does it cost?", "खर्च किती येतो?"), T("You pay the official government fee plus our service charge. The total depends on the service, so ask us on WhatsApp or at the counter and we will tell you before we start.", "तुम्ही अधिकृत सरकारी शुल्क आणि आमचे सेवा शुल्क भरता. एकूण खर्च सेवेनुसार बदलतो, म्हणून WhatsApp वर किंवा काउंटरवर विचारा; काम सुरू करण्यापूर्वी आम्ही तो सांगू.")],
  [T("How long does a certificate take?", "प्रमाणपत्र मिळायला किती वेळ लागतो?"), T("It depends on the certificate and on the government office. Some services, like a notary or a digital life certificate, are done the same day. Certificates such as caste or income usually take a few weeks. We tell you the expected time for your case.", "हे प्रमाणपत्रावर आणि सरकारी कार्यालयावर अवलंबून असते. नोटरी किंवा डिजिटल हयात प्रमाणपत्रासारख्या काही सेवा त्याच दिवशी होतात. जात किंवा उत्पन्न प्रमाणपत्रासारख्या प्रमाणपत्रांना साधारण काही आठवडे लागतात. तुमच्या कामाला किती वेळ लागेल हे आम्ही तुम्हाला सांगतो.")],
  [T("Do I need to visit the centre?", "मला केंद्रावर यावे लागेल का?"), T("For most services, yes, at least once, because original documents need to be checked and some services need a fingerprint or photo. You can share the documents on WhatsApp first so we can check that nothing is missing.", "बहुतेक सेवांसाठी हो, किमान एकदा, कारण मूळ कागदपत्रे तपासावी लागतात आणि काही सेवांसाठी बोटांचे ठसे किंवा फोटो लागतो. काही कमी तर नाही ना, हे तपासण्यासाठी तुम्ही आधी कागदपत्रे WhatsApp वर पाठवू शकता.")],
  [T("Which languages do you speak?", "तुम्ही कोणत्या भाषांमध्ये बोलता?"), T("Marathi, Hindi and English.", "मराठी, हिंदी आणि इंग्रजी.")],
  [T("Is my information safe?", "माझी माहिती सुरक्षित आहे का?"), T("We use your documents only for your application. This website does not collect or store personal data. See our privacy policy for details.", "तुमची कागदपत्रे आम्ही फक्त तुमच्या अर्जासाठीच वापरतो. ही वेबसाइट कोणतीही वैयक्तिक माहिती गोळा करत नाही किंवा साठवत नाही. अधिक माहितीसाठी आमचे गोपनीयता धोरण पाहा.")],
];
const faqHtml = `<div class="faq">${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
const faqSchema = { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: LANGS[LANG].html, mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };

const carousel = (list) => list.length ? `
<section class="banners" aria-roledescription="carousel" aria-label="${T(`Highlights from ${esc(site.name)}`, `${esc(site.nameMr)}: ठळक माहिती`)}"><div class="wrap"><div class="car" data-carousel>
<div class="car-track" role="group" aria-label="${T("Banners", "बॅनर")}" tabindex="0">${list.map((b, i) => `<figure class="car-slide" role="group" aria-roledescription="slide" aria-label="${T(`${i + 1} of ${list.length}`, `${list.length} पैकी ${i + 1}`)}">${zoomable(b, bannerImg(b, { eager: i === 0, sizes: posterSizes(b) }))}</figure>`).join("")}</div>
${list.length > 1 ? `<button class="car-btn car-prev" type="button" data-js hidden aria-label="${T("Previous banner", "मागील बॅनर")}">${ic("arrow")}</button><button class="car-btn car-next" type="button" data-js hidden aria-label="${T("Next banner", "पुढील बॅनर")}">${ic("arrow")}</button>
<div class="car-bar" data-js hidden>${list.map((b, i) => `<button class="car-dot" type="button" aria-label="${T(`Show banner ${i + 1}`, `बॅनर ${i + 1} दाखवा`)}"${i === 0 ? ' aria-current="true"' : ""}></button>`).join("")}<button class="car-pause" type="button">${T("Pause", "थांबवा")}</button></div>` : ""}
</div></div></section>` : "";
// About page banner. A portrait or square poster sits beside the text on wide screens instead of filling the column.
const aboutFigure = () => {
  const b = site.banners?.about;
  if (!b || !bannerMeta[b.name]) return "";
  const poster = aspect(b) < 1.2;
  const sizes = poster ? "(min-width: 720px) 300px, (min-width: 452px) 420px, calc(100vw - 32px)" : "(min-width: 960px) 700px, calc(100vw - 32px)";
  const cap = T(b.caption || "", b.captionMr || b.caption || "");
  return `<figure class="figure${poster ? " figure-poster" : ""}">${zoomable(b, bannerImg(b, { sizes }))}${cap ? `<figcaption>${esc(cap)}</figcaption>` : ""}</figure>`;
};
const andList = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${T("and", "आणि")} ${xs[xs.length - 1]}`);
const preloadBanner = (b) => bannerMeta[b.name] ? `<link rel="preload" as="image" type="image/webp" imagesrcset="${srcset(b.name)}" imagesizes="${posterSizes(b)}" fetchpriority="high">` : "";

/* ---------------- pages ---------------- */
// Trust numbers band (home + about). The final figure is in the HTML; app.js counts up to it once, on scroll.
const inr = new Intl.NumberFormat("en-IN");
const statsBand = () => {
  const items = site.stats?.items || [];
  if (!items.length) return "";
  return `
<section class="stats" aria-labelledby="stats-h"><div class="wrap">
<div class="stats-head"><h2 id="stats-h">${T("Trusted by thousands of applicants in Mumbai", "मुंबईतील हजारो अर्जदारांचा विश्वास")}</h2><p lang="${other()}">${T("मुंबईतील हजारो अर्जदारांचा विश्वास", "Trusted by thousands of applicants in Mumbai")}</p></div>
<ul class="stats-grid">${items.map((it) => {
    const n = it.value === "years" ? years : Number(it.value), plus = it.value === "years" ? "" : "+";
    return `<li class="stat"><span class="stat-ico">${ic(it.icon)}</span><b class="stat-n" data-stat="${n}" data-suffix="${plus}">${inr.format(n)}${plus}</b><span class="stat-l">${esc(T(it.label, it.labelMr))}</span><small lang="${other()}">${esc(T(it.labelMr, it.label))}</small></li>`;
  }).join("")}</ul>
${site.stats.asOf ? `<p class="stats-note">${T(`From our centre's records, ${esc(site.stats.asOf)}.`, `आमच्या केंद्राच्या नोंदींनुसार, ${esc(monthsMr(site.stats.asOf))}.`)}</p>` : ""}
</div></section>`;
};

/* ---------------- Sunrise Token hero (home) ----------------
   The services are real links in .arc-list (the no-JS fallback and the crawlable list). src/sunrise.js lays them on a wheel,
   reads each link's data-* for the token card, and spins it. Page-specific hashed CSS + JS, like the deck. */
const sunHead = () => `<link rel="stylesheet" href="${asset("sunrise", "css", minCss(readFileSync(join(SRC, "sunrise.css"), "utf8")))}">\n<script src="${asset("sunrise", "js", readFileSync(join(SRC, "sunrise.js"), "utf8"))}" defer></script>`;
const sunrise = () => {
  const n = services.length;
  const link = (s, i) => {
    const cat = site.categories[s.category];
    const first = hasDocs(s) ? sText(s, "documents").slice(0, 3).join(" · ") : "";
    const waSvc = hasDocs(s) ? waDocsFee(s) : waChecklist(s);
    // Wheel labels: the long label on the wide wheel, the short one on the phone dial (Marathi: labelMr / shortMr in services.json)
    const lbl = T(s.label || s.name, s.labelMr || s.nameMr || s.name), shrt = T(s.short || s.label || s.name, s.shortMr || s.labelMr || s.nameMr || s.name);
    return `<li class="arc-item"><a class="arc-link" href="${svcUrl(s)}" draggable="false" data-slug="${s.slug}" data-name="${esc(sName(s))}" data-cat="${s.category}" data-catname="${esc(T(cat.name, cat.nameMr))}" data-icon="${CAT_ICON[s.category]}" data-mr="${esc(sAlt(s))}" data-sum="${esc(sText(s, "summary"))}" data-docs="${s.documents.length}" data-first="${esc(first)}" data-wa="${esc(waSvc)}"><span class="arc-no">${String(i + 1).padStart(2, "0")}</span><span class="arc-name">${esc(lbl)}</span><span class="arc-short">${esc(shrt)}</span></a></li>`;
  };
  const tpl = `<template data-card><div class="tk-wrap"><article class="tk">
<div class="tk-stub"><span class="tk-lbl">${T("Token", "टोकन")}</span><b class="tk-no" data-f="no"></b><span class="tk-of">${T('of <span data-f="total"></span>', '<span data-f="total"></span> पैकी')}</span><span class="tk-ico" data-f="icon"></span><span class="tk-bar" aria-hidden="true"></span></div>
<div class="tk-body"><p class="tk-cat" data-f="cat"></p><h2 class="tk-name" data-f="name"></h2><p class="tk-mr" lang="${other()}" data-f="mr"></p><p class="tk-sum" data-f="summary"></p>
<p class="tk-docs"><b data-f="docCount"></b> <span data-f="docsInline"></span></p>
<div class="tk-acts"><a class="btn btn-wa" href="${waGeneral}" data-f="wa" ${ext}><i>${ic("whatsapp")}</i>${T("Get it done", "काम करून घ्या")}<span class="sr" data-f="sr"></span></a><a class="tk-link" href="${P("/services")}" data-f="link">${T("Checklist", "यादी")}<span class="sr" data-f="sr"></span> <i>${ic("arrow")}</i></a></div>
</div></article></div></template>`;
  return `<section class="sun" data-arc-root data-interval="3400" aria-labelledby="sun-h">
<div class="sun-copy">
<p class="sun-eyebrow">${T("Documents &amp; e-Seva centre", "कागदपत्रे व ई-सेवा केंद्र")}</p>
<h1 id="sun-h">${T('Paperwork, <span class="sun-mark">sorted.</span>', 'कागदपत्रांचे काम, <span class="sun-mark">फत्ते.</span>')}</h1>
<p class="sun-lede">${T(`<b>${n}</b> government and legal services at one counter. We check every document before it is filed.`, `<b>${n}</b> सरकारी व कायदेशीर सेवा एकाच काउंटरवर. अर्ज दाखल करण्यापूर्वी प्रत्येक कागद आम्ही तपासतो.`)}</p>
<div class="sun-ctas"><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("whatsapp")}${T("WhatsApp us", "WhatsApp करा")}</a><a class="btn btn-paper" href="${tel}">${ic("phone")}${T("Call", "कॉल करा")}</a></div>
</div>
<div class="arc" data-arc>
<div class="ring r-glow" aria-hidden="true"></div><div class="ring r-rays spin" aria-hidden="true"></div><div class="ring r-halo" aria-hidden="true"></div><div class="ring r-sun" aria-hidden="true"></div><div class="ring r-core" aria-hidden="true"></div><div class="ring r-rim spin" aria-hidden="true"></div>
<ol class="arc-list" aria-label="${T(`Our ${n} services`, `आमच्या ${n} सेवा`)}">${services.map(link).join("")}</ol>
<span class="apex" aria-hidden="true"><i></i></span>
</div>
<div class="sun-stage">
<div class="card-slot" data-card-slot id="svc-panel" tabindex="-1" role="group" aria-label="${T("Selected service", "निवडलेली सेवा")}"></div>
<div class="sun-bar" data-js hidden>
<button class="nb" type="button" data-step="-1" aria-label="${T("Previous service", "मागील सेवा")}"><i class="v">${ic("up")}</i><i class="h">${ic("left")}</i></button>
<button class="nb" type="button" data-step="1" aria-label="${T("Next service", "पुढील सेवा")}"><i class="v">${ic("down")}</i><i class="h">${ic("right")}</i></button>
<button class="nb play" type="button" data-play aria-label="${T("Pause the wheel", "चाक थांबवा")}" aria-pressed="true"></button>
<p class="hint" aria-hidden="true"><span class="h-mouse">${T("Spin the sun: scroll, drag or tap a ray", "सूर्य फिरवा: स्क्रोल करा, ओढा किंवा एखाद्या किरणावर टॅप करा")}</span><span class="h-touch">${T("Swipe the sun or the token", "सूर्य किंवा टोकन सरकवा")}</span></p>
</div>
<ul class="stickers"><li><b>${n}</b><span>${T("services", "सेवा")}</span></li><li><b>3</b><span>${T("languages spoken here", "भाषांमध्ये मदत")}</span></li><li><b>${ic("check")}</b><span>${T("checked before filing", "दाखल करण्यापूर्वी तपासणी")}</span></li></ul>
</div>
<p class="sr" aria-live="polite" data-live></p>
${tpl}
</section>`;
};

const QUICK = [[T("Caste", "जात"), T("caste", "जात")], [T("Income", "उत्पन्न"), T("income", "उत्पन्न")], [T("Domicile", "अधिवास"), T("domicile", "अधिवास")], [T("PAN card", "पॅन कार्ड"), T("pan", "पॅन")], [T("Rent agreement", "भाडेकरार"), T("leave license", "लिव्ह अँड लायसन्स")], [T("Name change", "नाव बदल"), T("gazette", "नाव बदल")]];
const homeTitle = T(`Aaple Sarkar Seva Kendra in ${AREA} | ${site.name}`, `${AREA_MR} येथील आपले सरकार सेवा केंद्र | ${site.nameMr}`);
emit("/", "index.html", {
  title: homeTitle,
  description: T(`${services.length} government and legal services in ${AREA}, Mumbai: certificates, GST, loans, deeds. Documents checked and filed. Call ${PHONES}.`, `${AREA_MR}, मुंबई येथे ${services.length} सरकारी व कायदेशीर सेवा: प्रमाणपत्रे, GST, कर्ज, दस्त. कागदपत्रे तपासून दाखल. कॉल: ${PHONES}.`),
  schema: [business, faqSchema],
  head: sunHead() + deckHead(),
  body: `
${sunrise()}
<section class="hero"><div class="wrap hero-grid">
<div>
<h2 class="fh">${T("Not sure which service you need?", "कोणती सेवा हवी ते नक्की माहीत नाही?")}</h2>
<p class="lede">${T("Search the list, or ask us on WhatsApp. We check your documents before filing, submit the application, and follow it up until it is issued.", "यादीत शोधा किंवा WhatsApp वर विचारा. दाखल करण्यापूर्वी आम्ही कागदपत्रे तपासतो, अर्ज सादर करतो आणि प्रमाणपत्र मिळेपर्यंत पाठपुरावा करतो.")}</p>
<ul class="trust"><li>${ic("check")}${site.since ? T(`Serving ${esc(AREA)} since ${site.since}`, `${esc(AREA_MR)} येथे ${site.since} पासून सेवेत`) : T(`Walk-in centre in ${esc(AREA)}`, `${esc(AREA_MR)} येथील थेट भेटीचे केंद्र`)}</li><li>${ic("check")}${T("Documents checked before filing", "दाखल करण्यापूर्वी कागदपत्रांची तपासणी")}</li><li>${ic("check")}${T("Help in Marathi, Hindi and English", "मराठी, हिंदी आणि इंग्रजीत मदत")}</li></ul>
<div class="mt-s">${statusPill()}</div>
</div>
<div class="finder">
<p class="finder-h">${T("What do you need?", "तुम्हाला काय हवे आहे?")}</p>
<div class="search"><label class="sr" for="finder-q">${T("Search all services", "सर्व सेवा शोधा")}</label>${ic("search")}<input id="finder-q" type="search" placeholder="${T("Type a service, e.g. caste", "सेवा लिहा, उदा. जात")}" autocomplete="off" enterkeyhint="go" aria-controls="finder-results"></div>
<div class="quick" aria-label="${T("Popular searches", "लोकप्रिय शोध")}">${QUICK.map(([t, q]) => `<a href="${P("/services")}?q=${encodeURIComponent(q)}" data-fill="${esc(q)}">${t}</a>`).join("")}</div>
<ul class="results" id="finder-results" aria-label="${T("Matching services", "जुळणाऱ्या सेवा")}">${services.map((s) => `<li data-k="${esc(kw(s))}" data-pop="${s.popular ? 1 : 0}"${s.popular ? "" : " hidden"}><a href="${svcUrl(s)}"><span>${esc(sName(s))}</span><small>${hasDocs(s) ? T(`${s.documents.length} documents`, `${s.documents.length} कागदपत्रे`) : T("Checklist on WhatsApp", "यादी WhatsApp वर")}</small></a></li>`).join("")}</ul>
<p class="finder-foot" id="finder-none" hidden>${T("No match.", "काही जुळले नाही.")} <a href="${waGeneral}" ${ext}>${T("Ask us on WhatsApp", "WhatsApp वर विचारा")}</a>${T(", we handle many more services.", ", आम्ही इतरही अनेक सेवा देतो.")}</p>
<p class="finder-foot"><a href="${P("/services")}">${T(`See all ${services.length} services`, `सर्व ${services.length} सेवा पाहा`)}</a></p>
</div>
</div></section>
${statsBand()}
<section class="sec deck-sec" id="services" aria-labelledby="services-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">${T("Services", "सेवा")}</p><h2 id="services-h">${T("Everything we help with", "आम्ही ज्यात मदत करतो ते सर्व")}</h2></div><p>${T(`Swipe through our ${services.length} service cards. Tap one to see the documents you need.`, `आमच्या ${services.length} सेवा-कार्डांमधून सरका. आवश्यक कागदपत्रे पाहण्यासाठी एखाद्या कार्डावर टॅप करा.`)}</p></div>
${deck()}
</div></section>

<section class="sec sec-alt" id="how" aria-labelledby="how-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">${T("How it works", "प्रक्रिया")}</p><h2 id="how-h">${T("Four steps, one visit for most services", "चार पायऱ्या; बहुतेक सेवांसाठी एकच फेरी")}</h2></div></div>
${stepsHtml}
</div></section>

<section class="sec" aria-labelledby="why-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">${T("Why people come to us", "लोक आमच्याकडे का येतात")}</p><h2 id="why-h">${T("Less running around, fewer rejections", "कमी धावपळ, कमी नकार")}</h2></div></div>
<div class="feats">
<div class="feat reveal"><span class="card-ico">${ic("list")}</span><div><h3>${T("Documents checked first", "आधी कागदपत्रांची तपासणी")}</h3><p>${T("We go through every paper before filing, so your application is not sent back for a missing document.", "दाखल करण्यापूर्वी आम्ही प्रत्येक कागद तपासतो, त्यामुळे एखादा कागद कमी असल्याने तुमचा अर्ज परत येत नाही.")}</p></div></div>
<div class="feat reveal"><span class="card-ico">${ic("bell")}</span><div><h3>${T("Updates on WhatsApp", "WhatsApp वर अपडेट")}</h3><p>${T("No need to keep calling or visiting. We message you when there is progress or when we need something.", "सारखे फोन करण्याची किंवा चकरा मारण्याची गरज नाही. काम पुढे सरकले किंवा आम्हाला काही हवे असेल तर आम्ही मेसेज करतो.")}</p></div></div>
<div class="feat reveal"><span class="card-ico">${ic("lang")}</span><div><h3>${T("Help in your language", "तुमच्या भाषेत मदत")}</h3><p>${T("We explain forms and requirements in Marathi, Hindi or English, whichever you prefer.", "अर्ज आणि आवश्यक गोष्टी आम्ही मराठी, हिंदी किंवा इंग्रजीत, तुम्हाला सोयीच्या भाषेत समजावून सांगतो.")}</p></div></div>
<div class="feat reveal"><span class="card-ico">${ic("shield")}</span><div><h3>${T("Clear about cost", "खर्चाबद्दल स्पष्टता")}</h3><p>${T("You know the government fee and our service charge before we start. No surprises later.", "काम सुरू करण्यापूर्वीच तुम्हाला सरकारी शुल्क आणि आमचे सेवा शुल्क कळते. नंतर कोणताही धक्का नाही.")}</p></div></div>
</div>
</div></section>

<section class="sec sec-alt" id="visit" aria-labelledby="visit-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">${T("Visit us", "भेट द्या")}</p><h2 id="visit-h">${T(`Walk in at ${esc(AREA)}`, `${esc(AREA_MR)} येथील केंद्रावर थेट या`)}</h2></div>${statusPill()}</div>
<div class="visit">
<div class="panel"><h3>${ic("pin")}${T("Address", "पत्ता")}</h3><address>${addrHtml()}</address>
${branchHtml()}
<h3>${ic("clock")}${T("Opening hours", "कामकाजाच्या वेळा")}</h3>${hoursTable()}
<div class="btn-row mt-s"><a class="btn btn-primary btn-sm" href="${tel}">${ic("phone")}${T("Call", "कॉल करा")}</a><a class="btn btn-wa btn-sm" href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp</a></div></div>
${mapBox()}
</div>
</div></section>

<section class="sec" id="faq" aria-labelledby="faq-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">${T("Questions", "प्रश्न")}</p><h2 id="faq-h">${T("Before you visit", "येण्यापूर्वी")}</h2></div></div>
${faqHtml}
<div class="mt maxw">${disclaimer}</div>
</div></section>`,
});

// Services directory
emit("/services", "services.html", {
  title: T(`All Services: Certificates, Licences & Legal | ${BRAND}`, `सर्व सेवा: प्रमाणपत्रे, परवाने व कायदेशीर | ${BRAND_MR}`),
  description: T(`All ${services.length} services at our ${AREA} centre: caste, income, domicile and EWS certificates, Gumasta, Udyam, PAN, passport, notary and rent agreements.`, `आमच्या ${AREA_MR} केंद्रातील सर्व ${services.length} सेवा: जात, उत्पन्न, अधिवास, EWS प्रमाणपत्रे, गुमास्ता, उद्यम, पॅन, पासपोर्ट, नोटरी आणि भाडेकरार.`),
  schema: [crumbsLd([[HOME, "/"], [T("Services", "सेवा"), "/services"]]), { "@context": "https://schema.org", "@type": "ItemList", itemListElement: services.map((s, i) => ({ "@type": "ListItem", position: i + 1, url: abs(svcUrl(s)), name: sName(s) })) }],
  body: `
<section class="phead"><div class="wrap">
${crumbsNav([[HOME, "/"], [T("Services", "सेवा")]])}
<h1>${T("All services", "सर्व सेवा")}</h1>
<p class="lede">${T("Search, or pick a category, then open a service to see its document checklist.", "शोधा किंवा प्रकार निवडा, मग सेवा उघडून तिच्या कागदपत्रांची यादी पाहा.")}</p>
</div></section>
<section class="sec pt-xs"><div class="wrap">${desk({ search: true, level: 2 })}</div></section>`,
});

// Service pages
for (const s of services) {
  const cat = site.categories[s.category];
  const name = sName(s), short = name.replace(/\s*\(.*\)/, ""), summary = sText(s, "summary"), documents = sText(s, "documents");
  const related = services.filter((x) => x.category === s.category && x.slug !== s.slug).slice(0, 6);
  const none = !hasDocs(s);
  const waSvc = none ? waChecklist(s) : waDocsFee(s);
  let title, description;
  if (isMr()) {
    title = `${name}: कागदपत्रे व मदत, ${AREA_MR} | ${BRAND_MR}`;
    if (title.length > 65) title = `${short}, ${AREA_MR}, ${CITY_MR} | ${BRAND_MR}`;
    if (title.length > 65) title = `${short} | ${BRAND_MR}`;
    description = `${summary} ${AREA_MR} केंद्रात कागदपत्रांची तपासणी व मदत. कॉल/WhatsApp: ${site.phoneDisplay}.`;
    if (description.length > 160) description = `${summary} कॉल/WhatsApp: ${site.phoneDisplay}.`;
  } else {
    title = `${s.name} in ${AREA}, Mumbai – Documents & Help | ${BRAND}`;
    if (title.length > 65) title = `${s.name.replace(/\s*\(.*\)/, "")} in Mumbai – Documents & Help | ${BRAND}`;
    if (title.length > 65) title = `${s.name.replace(/\s*\(.*\)/, "")} in Mumbai | ${BRAND}`;
    description = `${s.summary} Document checklist and help at our ${AREA} centre. Call or WhatsApp ${site.phoneDisplay}.`;
    if (description.length > 160) description = `${s.summary} Checklist and help in ${AREA}. Call ${site.phoneDisplay}.`;
  }
  // Sections: the Marathi lines up with the English entry for entry; the English decides which closing paragraphs to drop
  const secMr = (isMr() && servicesMr[s.slug]?.sections) || [];
  const sections = s.sections.map((sec, i) => {
    const m = secMr[i] || sec;
    const heading = secMr[i] ? m.heading : sec.heading.replace(/^Eligibility Criteria$/, "Who can apply");
    const paras = sec.paragraphs.map((p, j) => [p, m.paragraphs?.[j] ?? p]).filter(([p]) => !/^(visit us today|start your)/i.test(p)).map(([, q]) => `<p>${esc(q)}</p>`).join("");
    return `<h2>${esc(heading)}</h2>${m.items.length ? `<ul>${m.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${paras}`;
  }).join("");
  const feeTxt = s.fee != null ? `₹${Number(s.fee).toLocaleString("en-IN")}+` : T("Ask us", "विचारा");
  emit(svcPath(s), `services/${s.slug}.html`, {
    title, description, ogType: "article", waHref: waSvc,
    schema: [
      crumbsLd([[HOME, "/"], [T("Services", "सेवा"), "/services"], [name, svcPath(s)]]),
      { "@context": "https://schema.org", "@type": "Service", name, alternateName: sAlt(s), description: summary, serviceType: s.name, url: abs(svcUrl(s)), inLanguage: LANGS[LANG].html, provider: { "@id": BIZ_ID }, areaServed: { "@type": "City", name: "Mumbai" }, category: T(cat.name, cat.nameMr) },
    ],
    body: `
<section class="phead"><div class="wrap">
${crumbsNav([[HOME, "/"], [T("Services", "सेवा"), "/services"], [name]])}
<h1>${esc(name)}</h1>
<span class="mr" lang="${other()}">${esc(sAlt(s))}</span>
<p class="lede">${esc(summary)}</p>
<div class="btn-row"><a class="btn btn-wa" href="${waSvc}" ${ext}>${ic("chat")}${T("Ask about this on WhatsApp", "याबद्दल WhatsApp वर विचारा")}</a><a class="btn btn-ghost" href="${tel}">${ic("phone")}${callTxt}</a></div>
</div></section>
<div class="wrap detail">
<article class="prose">
<form class="checklist" data-checklist data-slug="${s.slug}" data-name="${esc(name)}" aria-labelledby="docs-h">
${none ? `<div class="checklist-head"><h2 id="docs-h">${T("Document checklist", "कागदपत्रांची यादी")}</h2></div>
<div class="checklist-wa"><p><strong>${T("Get the document checklist on WhatsApp.", "कागदपत्रांची यादी WhatsApp वर मिळवा.")}</strong> ${T("The papers you need depend on your case. Message us and we reply with the exact list, so you collect everything once.", "लागणारी कागदपत्रे तुमच्या कामावर अवलंबून असतात. आम्हाला संदेश पाठवा, आम्ही अचूक यादी पाठवतो, म्हणजे तुम्ही सगळे एकदाच जमवू शकता.")}</p><div class="btn-row"><a class="btn btn-wa" href="${waSvc}" ${ext}>${ic("chat")}${T("Get the document checklist on WhatsApp", "कागदपत्रांची यादी WhatsApp वर मिळवा")}</a></div></div>` : `<div class="checklist-head"><h2 id="docs-h">${T("Documents you need", "आवश्यक कागदपत्रे")}</h2><span class="note">${T(`${documents.length} items`, `${documents.length} कागदपत्रे`)}</span></div>
<div class="progress" data-js hidden aria-hidden="true"><i></i></div>
<p class="progress-label" data-js hidden aria-live="polite"></p>
<ul class="docs">${documents.map((d, i) => `<li><label><input type="checkbox" name="d${i}"><span>${esc(d)}</span></label></li>`).join("")}</ul>
<div class="btn-row no-print" data-js hidden><button class="btn btn-wa btn-sm" type="button" data-share>${ic("share")}${T("Share list on WhatsApp", "यादी WhatsApp वर पाठवा")}</button><button class="btn btn-ghost btn-sm" type="button" data-print>${ic("print")}${T("Print", "प्रिंट करा")}</button><button class="btn btn-ghost btn-sm" type="button" data-reset>${T("Clear ticks", "खुणा काढा")}</button></div>`}
<p class="note mt-s mb-0">${s.documentsNeedReview && !none ? T("Requirements differ by category and purpose. ", "प्रवर्ग आणि उद्देशानुसार लागणारी कागदपत्रे बदलतात. ") : ""}${T("Rules change from time to time. We confirm the final list for your case before you start collecting papers.", "नियम वेळोवेळी बदलतात. तुम्ही कागद जमवायला सुरुवात करण्यापूर्वी तुमच्या कामासाठीची अंतिम यादी आम्ही निश्चित करून देतो.")}${!none ? T(" Your ticks are saved only on this device.", " तुमच्या खुणा फक्त याच डिव्हाइसवर जतन होतात.") : ""}</p>
</form>
<h2>${T("About this service", "या सेवेविषयी")}</h2>
${sText(s, "intro").map((p) => `<p>${esc(p)}</p>`).join("")}
${sections}
<h2>${T("How it works", "प्रक्रिया")}</h2>
<ol>${steps.map(([h, p]) => `<li><strong>${h}.</strong> ${p}</li>`).join("")}</ol>
${disclaimer}
</article>
<aside class="aside" aria-label="${T("Contact and related services", "संपर्क व संबंधित सेवा")}">
<div class="cta-card"><h2>${T(`Need help with ${esc(s.name.replace(/\s*\(.*\)/, ""))}?`, `${esc(short)}: मदत हवी आहे?`)}</h2><p>${T("Send us a message with what you have. We will tell you what is missing and what it costs.", "तुमच्याकडे जे आहे ते आम्हाला पाठवा. काय कमी आहे आणि खर्च किती येईल ते आम्ही सांगू.")}</p>
<div class="btn-row"><a class="btn btn-wa" href="${waSvc}" ${ext}>${ic("chat")}${T("WhatsApp us", "WhatsApp करा")}</a><a class="btn btn-ghost" href="${tel}">${ic("phone")}${callTxt}</a></div></div>
<div class="facts">
<div class="fact"><span>${T("Documents", "कागदपत्रे")}</span><b>${none ? T("Checklist on WhatsApp", "यादी WhatsApp वर") : T(`${documents.length} items`, `${documents.length} कागदपत्रे`)}</b></div>
<div class="fact"><span>${T("Fee", "शुल्क")}</span><b>${feeTxt}</b></div>
<div class="fact"><span>${T("Time", "वेळ")}</span><b>${s.processingTime ? esc(sText(s, "processingTime")) : T("Varies", "बदलते")}</b></div>
<div class="fact"><span>${T("Where", "ठिकाण")}</span><b>${T(`${esc(AREA)} centre`, `${esc(AREA_MR)} केंद्र`)}</b></div>
</div>
<div class="panel"><h3>${ic("pin")}${T("Visit us", "भेट द्या")}</h3><address>${esc(A.line1)}, ${esc(A.line2)}, ${esc(A.locality)} ${esc(A.postalCode)}</address>${statusPill()}<p><a href="${directions}" ${ext}>${T("Get directions", "मार्ग पाहा")}</a></p></div>
${related.length ? `<div class="panel"><h3>${T("Related services", "संबंधित सेवा")}</h3><ul class="related">${related.map((r) => `<li><a href="${svcUrl(r)}">${esc(sName(r))}${ic("arrow")}</a></li>`).join("")}</ul></div>` : ""}
</aside>
</div>`,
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
<h1>${T(`About ${esc(site.name)}`, `${esc(site.nameMr)}विषयी`)}</h1>
<p class="lede">${T(`A neighbourhood document and government-services centre in ${esc(AREA)}, helping families, students, pensioners and small businesses${site.since ? ` since ${site.since}` : ""}.`, `${esc(AREA_MR)} येथील तुमच्या परिसरातील कागदपत्र व सरकारी सेवा केंद्र. ${site.since ? `${site.since} पासून ` : ""}आम्ही कुटुंबे, विद्यार्थी, निवृत्तिवेतनधारक आणि लहान व्यावसायिकांना मदत करत आहोत.`)}</p>
</div></section>
${statsBand()}
<section class="sec pt-s"><div class="wrap detail">
<article class="prose">
${aboutFigure()}
<h2>${T("What we do", "आम्ही काय करतो")}</h2>
<p>${T("Government paperwork takes time, and small mistakes send applications back. We help you get it right the first time: we tell you exactly which documents you need, check them before filing, submit the application on the official portal, and follow it up until your certificate or licence is issued.", "सरकारी कागदपत्रांच्या कामाला वेळ लागतो, आणि छोट्या चुकांमुळे अर्ज परत येतात. पहिल्याच प्रयत्नात काम बरोबर व्हावे यासाठी आम्ही मदत करतो: नेमकी कोणती कागदपत्रे लागतील ते सांगतो, दाखल करण्यापूर्वी ती तपासतो, अधिकृत पोर्टलवर अर्ज सादर करतो आणि तुमचे प्रमाणपत्र किंवा परवाना मिळेपर्यंत पाठपुरावा करतो.")}</p>
<p>${T(`${years ? `For ${years} years we have helped` : "We help"} people from ${esc(andList([AREA, ...nearbyIdx.map((i) => SERVED[i])]))} with:`, `${years ? `${years} वर्षे ` : ""}आम्ही ${esc(andList([AREA_MR, ...nearbyIdx.map((i) => SERVED_MR[i])]))} येथील लोकांना या कामांत मदत करत ${years ? "आलो आहोत" : "आहोत"}:`)}</p>
<ul>${Object.entries(site.categories).map(([k, c]) => `<li><strong>${esc(T(c.name, c.nameMr))}</strong>: ${services.filter((s) => s.category === k).slice(0, 4).map((s) => `<a href="${svcUrl(s)}">${esc(sName(s))}</a>`).join(", ")}${services.filter((s) => s.category === k).length > 4 ? T(" and more", " आणि इतर") : ""}</li>`).join("")}</ul>
<h2>${T("How we work", "आमची कार्यपद्धती")}</h2>
<ul>${T(
  "<li><strong>Clear cost.</strong> You know the government fee and our service charge before we begin.</li><li><strong>Checked documents.</strong> Every paper is checked before filing.</li><li><strong>Your language.</strong> Marathi, Hindi or English.</li><li><strong>Your data stays private.</strong> Documents are used only for your application.</li>",
  "<li><strong>खर्चाबद्दल स्पष्टता.</strong> आम्ही काम सुरू करण्यापूर्वीच तुम्हाला सरकारी शुल्क आणि आमचे सेवा शुल्क कळते.</li><li><strong>तपासलेली कागदपत्रे.</strong> दाखल करण्यापूर्वी प्रत्येक कागद तपासला जातो.</li><li><strong>तुमची भाषा.</strong> मराठी, हिंदी किंवा इंग्रजी.</li><li><strong>तुमची माहिती गोपनीय.</strong> कागदपत्रे फक्त तुमच्या अर्जासाठीच वापरली जातात.</li>",
)}</ul>
<h2>${T("Who we are not", "आम्ही कोण नाही")}</h2>
${disclaimer}
<h2>${T("How it works", "प्रक्रिया")}</h2>
${stepsHtml}
</article>
<aside class="aside"><div class="cta-card"><h2>${T("Talk to us", "आमच्याशी बोला")}</h2><p>${T("Not sure what you need? Tell us your situation and we will guide you.", "नेमके काय हवे हे माहीत नाही? तुमची परिस्थिती सांगा, आम्ही मार्गदर्शन करू.")}</p><div class="btn-row"><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}${T("WhatsApp us", "WhatsApp करा")}</a><a class="btn btn-ghost" href="${tel}">${ic("phone")}${callTxt}</a></div></div>
<div class="panel"><h3>${ic("clock")}${T("Opening hours", "कामकाजाच्या वेळा")}</h3>${hoursTable()}</div></aside>
</div></section>`,
});

// Contact
emit("/contact", "contact.html", {
  title: T(`Contact & Directions, ${AREA}, ${CITY} ${site.address.postalCode} | ${BRAND}`, `संपर्क व पत्ता, ${AREA_MR}, ${CITY_MR} ${site.address.postalCode} | ${BRAND_MR}`),
  description: T(`Call or WhatsApp ${PHONES}, or visit us at ${site.address.line1}, ${AREA}, ${CITY} ${site.address.postalCode}. Opening hours and directions.`, `${PHONES} वर कॉल किंवा WhatsApp करा, किंवा ${site.addressMr?.line1 || site.address.line1}, ${AREA_MR}, ${CITY_MR} ${site.address.postalCode} येथे भेट द्या.`),
  schema: [crumbsLd([[HOME, "/"], [T("Contact", "संपर्क"), "/contact"]]), business],
  body: `
<section class="phead"><div class="wrap">
${crumbsNav([[HOME, "/"], [T("Contact", "संपर्क")]])}
<h1>${T("Contact us", "संपर्क करा")}</h1>
<p class="lede">${T("The quickest way to reach us is WhatsApp or a phone call. You can also walk in during opening hours.", "आमच्याशी संपर्क साधण्याचा सर्वात जलद मार्ग म्हणजे WhatsApp किंवा फोन. कामकाजाच्या वेळेत तुम्ही थेट केंद्रावरही येऊ शकता.")}</p>
${statusPill()}
</div></section>
<section class="sec pt-s"><div class="wrap">
<div class="visit">
<div class="panel"><h2 class="h-sm">${T("Send an enquiry", "चौकशी पाठवा")}</h2><p class="note">${T("Fill this in and it opens WhatsApp with your message ready to send.", "हे भरा, मग तुमचा संदेश लिहिलेले WhatsApp उघडेल. फक्त Send दाबा.")}</p>${enquiryForm()}</div>
<div>
<div class="panel"><h2 class="h-sm">${T("Reach us directly", "थेट संपर्क")}</h2>
<div class="btn-row mb"><a class="btn btn-primary" href="${tel}">${ic("phone")}${callTxt}</a>${tel2 ? `<a class="btn btn-primary" href="${tel2}">${ic("phone")}${T("Call", "कॉल करा")} ${esc(site.phone2Display)}</a>` : ""}<a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp ${esc(site.phoneDisplay)}</a>${site.whatsapp2 ? `<a class="btn btn-wa" href="${waNum(site.whatsapp2)}" ${ext}>${ic("chat")}WhatsApp ${esc(site.phone2Display)}</a>` : ""}</div>
${site.email ? `<p>${T("Email", "ईमेल")}: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>` : ""}
<h3>${ic("pin")}${T("Address", "पत्ता")}</h3><address>${esc(NAME)}<br>${addrHtml()}</address>
${branchHtml()}
<h3>${ic("clock")}${T("Opening hours", "कामकाजाच्या वेळा")}</h3>${hoursTable()}</div>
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
<h1>${T("Share your feedback", "तुमचा अभिप्राय कळवा")}</h1>
<p class="lede">${T("Your review helps neighbours find a centre they can trust, and your suggestions help us improve.", "तुमच्या रिव्ह्यूमुळे शेजाऱ्यांना विश्वासार्ह केंद्र शोधायला मदत होते, आणि तुमच्या सूचनांमुळे आम्हाला सुधारणा करता येते.")}</p>
</div></section>
<section class="sec pt-s"><div class="wrap visit">
<div class="panel"><h2 class="h-sm">${ic("star")} ${T("Review us on Google", "Google वर रिव्ह्यू द्या")}</h2><p>${T("Had a good experience? A short Google review takes a minute and means a lot to a small business.", "चांगला अनुभव आला? छोटा Google रिव्ह्यू लिहायला एक मिनिट लागतो, आणि लहान व्यवसायासाठी त्याचे मोल खूप असते.")}</p><a class="btn btn-primary" href="${esc(reviewUrl)}" ${ext}>${T("Write a Google review", "Google रिव्ह्यू लिहा")}</a></div>
<div class="panel"><h2 class="h-sm">${ic("chat")} ${T("Tell us privately", "थेट आम्हाला सांगा")}</h2><p>${T("Something we could do better? Message the owner directly.", "आम्ही काही अधिक चांगले करू शकतो का? थेट मालकांना मेसेज करा.")}</p><a class="btn btn-wa" href="${wa(T(`Feedback for ${site.name}: `, `${site.nameMr}साठी अभिप्राय: `))}" ${ext}>${ic("chat")}${T("Send feedback on WhatsApp", "WhatsApp वर अभिप्राय पाठवा")}</a></div>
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
<h1>${T("Privacy policy", "गोपनीयता धोरण")}</h1><p class="note">${T(`Last updated ${BUILD_DATE}`, `शेवटचा बदल: ${BUILD_DATE}`)}</p>
</div></section>
<section class="sec pt-xs"><div class="wrap"><article class="prose maxw">
${isMr() ? `<p class="note">हा इंग्रजी धोरणाचा मराठी अनुवाद आहे. दोघांमध्ये फरक आढळल्यास <a href="/privacy-policy" lang="en" hreflang="en-IN">इंग्रजी आवृत्ती</a> ग्राह्य धरली जाईल.</p>` : ""}
<h2>${T("This website", "ही वेबसाइट")}</h2>
<p>${T("This website does not use cookies, advertising trackers or analytics that identify you. The enquiry form does not send anything to our server: it opens WhatsApp on your phone with your message filled in, and you choose whether to send it. Document checklist ticks are saved only in your own browser.", "ही वेबसाइट कुकीज, जाहिरातींचे ट्रॅकर किंवा तुमची ओळख पटवणारे ॲनालिटिक्स वापरत नाही. चौकशी फॉर्म आमच्या सर्व्हरला काहीही पाठवत नाही: तो तुमच्या फोनवर तुमचा संदेश भरलेले WhatsApp उघडतो, आणि तो पाठवायचा की नाही हे तुम्ही ठरवता. कागदपत्र यादीतील खुणा फक्त तुमच्या स्वतःच्या ब्राउझरमध्ये जतन होतात.")}</p>
<h2>${T("Information you give us", "तुम्ही दिलेली माहिती")}</h2>
<p>${T("When you contact us or apply for a service, we collect only what the application needs, such as your name, mobile number, address and the documents the government department requires. We use this information only to prepare, file and follow up your application, and to contact you about it.", "तुम्ही आमच्याशी संपर्क साधता किंवा एखाद्या सेवेसाठी अर्ज करता तेव्हा आम्ही फक्त अर्जासाठी आवश्यक तेवढीच माहिती घेतो, जसे तुमचे नाव, मोबाइल क्रमांक, पत्ता आणि सरकारी विभागाला लागणारी कागदपत्रे. ही माहिती आम्ही फक्त तुमचा अर्ज तयार करणे, दाखल करणे, त्याचा पाठपुरावा करणे आणि त्याबाबत तुमच्याशी संपर्क साधणे यासाठीच वापरतो.")}</p>
<h2>${T("Sharing", "माहिती कोणाला दिली जाते")}</h2>
<p>${T("We share your information only with the government department or official portal that handles your application, or where the law requires it. We do not sell or rent your data.", "तुमची माहिती आम्ही फक्त तुमचा अर्ज हाताळणाऱ्या सरकारी विभागाला किंवा अधिकृत पोर्टलला देतो, किंवा कायद्याने आवश्यक असेल तेव्हा. आम्ही तुमची माहिती विकत नाही किंवा भाड्याने देत नाही.")}</p>
<h2>${T("Storage and retention", "साठवण आणि कालावधी")}</h2>
<p>${T("We keep copies of your documents only for as long as your application needs them, and delete them afterwards unless the law requires us to keep them.", "तुमच्या कागदपत्रांच्या प्रती आम्ही फक्त तुमच्या अर्जासाठी आवश्यक असेपर्यंतच ठेवतो, आणि कायद्याने ठेवणे आवश्यक नसल्यास नंतर हटवतो.")}</p>
<h2>${T("Your rights", "तुमचे हक्क")}</h2>
<p>${T(`Under the Digital Personal Data Protection Act, 2023, you can ask us what personal data we hold about you, ask us to correct it, or ask us to delete it once your application is complete. Contact us on ${esc(PHONES)} or visit the centre.`, `डिजिटल वैयक्तिक डेटा संरक्षण कायदा, 2023 अंतर्गत, आमच्याकडे तुमची कोणती वैयक्तिक माहिती आहे हे तुम्ही विचारू शकता, ती दुरुस्त करायला सांगू शकता, किंवा तुमचा अर्ज पूर्ण झाल्यावर ती हटवायला सांगू शकता. त्यासाठी ${esc(PHONES)} वर संपर्क करा किंवा केंद्रावर या.`)}</p>
<h2>${T("Contact", "संपर्क")}</h2>
<p>${esc(NAME)}, ${addrHtml(", ")}. ${T("Phone and WhatsApp", "फोन व WhatsApp")}: <a href="${tel}">${esc(site.phoneDisplay)}</a>${tel2 ? ` / <a href="${tel2}">${esc(site.phone2Display)}</a>` : ""}${site.email ? `, ${T("email", "ईमेल")}: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ""}.</p>
</article></div></section>`,
});

// 404: one page for every unknown URL (/… and /mr/…), so it speaks both languages
if (!isMr()) write("404.html", page({
  path: "/404", title: `Page not found | ${site.name}`,
  description: `This page does not exist. Search all government services at ${site.name}, ${AREA}, or call or WhatsApp us on ${PHONES} for help.`,
  body: `<section class="phead"><div class="wrap"><h1>We couldn't find that page</h1><p class="lede">It may have moved. Try the service list, or ask us directly.</p><p class="lede" lang="mr">हे पान सापडले नाही. ते हलवले गेले असेल. सेवांची यादी पाहा किंवा आम्हाला थेट विचारा.</p><div class="btn-row"><a class="btn btn-primary" href="/services">See all services</a><a class="btn btn-ghost" href="/mr/services" lang="mr">सर्व सेवा पाहा</a><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp us</a></div></div></section><div class="spacer"></div>`,
}).replace(`<link rel="canonical" href="${abs("/404")}">`, '<meta name="robots" content="noindex">'));
}
for (const l of Object.keys(LANGS)) buildLang(l);
LANG = "en";

/* ---------------- assets & host config ---------------- */
write(jsName, js);
write("site.webmanifest", JSON.stringify({ name: site.name, short_name: BRAND, start_url: `${BASE}/`, display: "browser", background_color: "#fff4e4", theme_color: "#fff4e4", icons: [{ src: `${BASE}/icon-192.png`, sizes: "192x192", type: "image/png" }, { src: `${BASE}/icon-512.png`, sizes: "512x512", type: "image/png" }] }, null, 1));
// Pre-rendered images (og.png, icons, favicon.ico) come from tools/make-images.mjs → src/static (logo: tools/make-logo.mjs)
const STATIC = join(SRC, "static");
if (existsSync(STATIC)) {
  for (const f of readdirSync(STATIC)) if (statSync(join(STATIC, f)).isFile()) copyFileSync(join(STATIC, f), join(OUT, f));
} else {
  warnings.push("src/static missing: run `node tools/make-images.mjs` to create og.png and icons.");
}
for (const { rel, buf } of Object.values(bannerFiles)) write(rel, buf);
for (const [rel, content] of Object.entries(featureFiles)) write(rel, content);
if (PAGES_URL) {
  copyFileSync(join(OUT, "services.html"), join(OUT, "services", "index.html")); // serves /services/
  copyFileSync(join(OUT, "mr.html"), join(OUT, "mr", "index.html")); // serves /mr/
  copyFileSync(join(OUT, "mr", "services.html"), join(OUT, "mr", "services", "index.html")); // serves /mr/services/
  write(".nojekyll", ""); // publish files exactly as built
}

write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
const hrefl = (p) => Object.entries(LANGS).map(([k, l]) => `<xhtml:link rel="alternate" hreflang="${l.html}" href="${abs(inLang(p, k))}"/>`).join("") + `<xhtml:link rel="alternate" hreflang="x-default" href="${abs(p)}"/>`;
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages.flatMap((p) => Object.keys(LANGS).map((k) => `<url><loc>${abs(inLang(p, k))}</loc><lastmod>${BUILD_DATE}</lastmod>${hrefl(p)}</url>`)).join("\n")}\n</urlset>\n`);
write("llms.txt", `# ${site.name}\n\n> Private government-services facilitation centre (${site.descriptor}), ${addrLine}. Phone/WhatsApp ${PHONES}. Not a government office.\n\n## Services\n\n${services.map((s) => `- [${s.name}](${abs(svcUrl(s))}): ${s.summary}`).join("\n")}\n\n## Pages\n\n- [About](${abs("/about")})\n- [Contact and opening hours](${abs("/contact")})\n- [Privacy policy](${abs("/privacy-policy")})\n- [Marathi version (मराठी)](${abs("/mr")}): every page is also in Marathi under /mr/…\n`);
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
  "/index.php / 301",
  "/home / 301",
].join("\n") + "\n");

console.log(`Built ${pages.length * Object.keys(LANGS).length + 1} pages (English + Marathi) → dist/  (css ${(css.length / 1024).toFixed(1)} KB inline, js ${(js.length / 1024).toFixed(1)} KB)`);
if (warnings.length) console.log("\nTo confirm before launch:\n" + warnings.map((w) => "  • " + w).join("\n"));
