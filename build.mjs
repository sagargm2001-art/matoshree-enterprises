// Static site generator for the Matoshree Enterprises website — zero dependencies (Node 18+).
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
  .replace(/(\shref=")\/services(?=["?#])/g, "$1/services/") // on GitHub Pages /services is also a folder
  .replace(/(\s(?:href|src|action)=")\/(?!\/)/g, `$1${BASE}/`)
  .replace(/(\s(?:srcset|imagesrcset)=")([^"]*)"/g, (m, a, v) => a + v.replace(/(^|,\s*)\/(?!\/)/g, `$1${BASE}/`) + '"');
const svcUrl = (s) => `/services/${s.slug}`;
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
const AREA = site.address.locality; // the neighbourhood named in titles and copy, e.g. "Parel"
const BRAND = site.shortName || site.name; // short name at the end of page titles
const nearby = (site.areasServed || []).filter((a) => a !== AREA && a !== site.address.city);
const waGeneral = wa(`Hello ${site.name}, I need help with a service.`);
const waChecklist = (s) => wa(`Hello ${site.name}, please send me the document checklist for ${s.name}.`);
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

const nice = (t) => { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "am" : "pm"}`; };
const hoursSummary = (() => {
  const open = site.hours.week.filter((d) => d.open);
  const same = open.every((d) => d.open === open[0].open && d.close === open[0].close);
  if (same && open.length === 6 && !site.hours.week[6].open) return `Mon–Sat, ${nice(open[0].open)} – ${nice(open[0].close)}`;
  return "See opening hours";
})();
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
const siteData = JSON.stringify({ name: site.name, area: AREA, phone: PHONES, whatsapp: site.whatsapp, hours: site.hours.week });

/* ---------------- structured data ---------------- */
const BIZ_ID = site.url + "/#business";
const business = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": BIZ_ID,
  name: site.name,
  alternateName: site.descriptor,
  url: site.url + "/",
  telephone: [site.phoneE164, site.phone2E164].filter(Boolean),
  ...(site.email ? { email: site.email } : {}),
  image: site.url + "/og.png",
  logo: site.url + "/icon-512.png",
  priceRange: "₹",
  ...(site.since ? { foundingDate: String(site.since) } : {}),
  address: { "@type": "PostalAddress", streetAddress: `${site.address.line1}, ${site.address.line2}`, addressLocality: `${site.address.locality}, ${site.address.city}`, addressRegion: site.address.region, postalCode: site.address.postalCode, addressCountry: site.address.country },
  ...(site.geo ? { geo: { "@type": "GeoCoordinates", latitude: site.geo.lat, longitude: site.geo.lng } } : {}),
  areaServed: (site.areasServed || [AREA, site.address.city]).map((n) => ({ "@type": "Place", name: n })),
  knowsLanguage: ["mr", "hi", "en"],
  openingHoursSpecification: site.hours.week.filter((d) => d.open).map((d) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: d.day, opens: d.open, closes: d.close })),
  hasOfferCatalog: { "@type": "OfferCatalog", name: "Services", itemListElement: services.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s.name, url: abs(svcUrl(s)) } })) },
};
const crumbs = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })) });
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

/* ---------------- shared fragments ---------------- */
const NAV = [["/services", "Services"], ["/#how", "How it works"], ["/about", "About"], ["/contact", "Contact"]];
const homeHeader = () => `
<a class="skip" href="#main">Skip to content</a>
<header class="sunhdr">
<a class="sh-brand" href="/" aria-label="${esc(site.name)}, home"><span class="sh-mono" aria-hidden="true">${esc((site.monogram || BRAND).slice(0, 1).toUpperCase())}</span><span class="sh-t"><b>${esc(BRAND)}</b><small>Enterprises</small></span></a>
<nav class="sh-nav" aria-label="Main">${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}</nav>
<a class="sh-call" href="${tel}">${ic("phone")}<span>Call us</span></a>
</header>`;
const header = (path) => path === "/" ? homeHeader() : `
<a class="skip" href="#main">Skip to content</a>
<div class="topbar"><div class="wrap"><div class="topbar-l"><a href="${tel}">${ic("phone")}${esc(site.phoneDisplay)}</a>${tel2 ? `<a class="tb-2" href="${tel2}">${ic("phone")}${esc(site.phone2Display)}</a>` : ""}<a href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp</a></div><div class="topbar-r">${esc(hoursSummary)} · ${esc(AREA)}${branches.length ? " & " + branches.map((b) => esc(b.locality)).join(", ") : ""}</div></div></div>
<header class="hdr"><div class="wrap">
<a class="brand" href="/" aria-label="${esc(site.name)}, home"><span class="logo-chip">${logoImg({ w: 86, sizes: "(min-width: 720px) 70px, 62px", alt: "" })}</span><span class="mono" aria-hidden="true">${esc((site.monogram || BRAND).slice(0, 1).toUpperCase())}</span><span class="brand-txt"><b>${esc(site.name)}</b><small>${esc(site.descriptor)}</small></span></a>
<nav class="nav" aria-label="Main">${NAV.map(([h, t]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
<div class="tools">
<button class="iconbtn" id="textsize" type="button" aria-pressed="false" title="Larger text"><span aria-hidden="true">A+</span><span class="sr">Larger text</span></button>
<a class="btn btn-primary btn-sm hdr-call" href="${tel}">${ic("phone")}${esc(site.phoneDisplay)}</a>
<details class="menu"><summary class="iconbtn" aria-label="Menu">${ic("menu")}</summary><div class="menu-pop">${NAV.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}<a href="${tel}">Call ${esc(site.phoneDisplay)}</a>${tel2 ? `<a href="${tel2}">Call ${esc(site.phone2Display)}</a>` : ""}</div></details>
</div>
</div></header>`;

const disclaimer = `<div class="notice">${ic("info")}<p><strong>${esc(site.name)} is a private facilitation centre, not a government office.</strong> We help you prepare and file applications. Government fees are charged as per the official rate, plus our service charge${site.centreId ? `. Centre ID: ${esc(site.centreId)}` : ""}.</p></div>`;

// Floating Call + WhatsApp buttons. `waHref` lets a service page prefill its own message.
const fab = (waHref) => `<nav class="fab" aria-label="Quick contact">
<a class="fab-btn fab-call" href="${tel}" aria-label="Call ${esc(site.phoneDisplay)}"><span class="fab-lbl" aria-hidden="true">Call ${esc(site.phoneDisplay)}</span><span class="fab-ico">${ic("phone")}</span></a>
<a class="fab-btn fab-wa" href="${waHref}" ${ext} aria-label="Chat on WhatsApp"><span class="fab-lbl" aria-hidden="true">Chat on WhatsApp</span><span class="fab-ico">${ic("whatsapp")}</span></a>
</nav>`;

const footer = (waHref = waGeneral) => `
<footer class="ftr"><div class="wrap">
<div class="ftr-grid">
<div><div class="ftr-brand"><div class="ftr-logo">${logoImg({ w: 124 })}</div><span class="mono" aria-hidden="true">${esc((site.monogram || BRAND).slice(0, 1).toUpperCase())}</span></div><h2>${esc(site.name)}</h2><address>${esc(site.address.line1)},<br>${esc(site.address.line2)},<br>${esc(site.address.locality)}, ${esc(site.address.city)} ${esc(site.address.postalCode)}</address>
<ul><li><a href="${tel}">Call ${esc(site.phoneDisplay)}</a></li>${tel2 ? `<li><a href="${tel2}">Call ${esc(site.phone2Display)}</a></li>` : ""}<li><a href="${waGeneral}" ${ext}>WhatsApp ${esc(site.phoneDisplay)}</a></li>${site.whatsapp2 ? `<li><a href="${waNum(site.whatsapp2)}" ${ext}>WhatsApp ${esc(site.phone2Display)}</a></li>` : ""}${site.email ? `<li><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>` : ""}<li>${esc(hoursSummary)}</li></ul>${branches.map((b) => `<p class="mt-s"><strong>${esc(b.name)}</strong><br>${esc(b.line1)}, ${esc(b.locality)}, ${esc(b.city)} ${esc(b.postalCode)}</p>`).join("")}</div>
<div><h2>Certificates</h2><ul>${services.filter((s) => s.category === "cert").slice(0, 6).map((s) => `<li><a href="${svcUrl(s)}">${esc(s.name)}</a></li>`).join("")}</ul></div>
<div><h2>Licences &amp; legal</h2><ul>${services.filter((s) => ["biz", "legal"].includes(s.category) && s.popular).concat(services.filter((s) => s.slug === "udyam-registration-msme")).slice(0, 6).map((s) => `<li><a href="${svcUrl(s)}">${esc(s.name)}</a></li>`).join("")}<li><a href="/services">All ${services.length} services</a></li></ul></div>
<div><h2>About</h2><ul><li><a href="/about">About us</a></li><li><a href="/contact">Contact &amp; directions</a></li><li><a href="/feedback">Feedback &amp; reviews</a></li><li><a href="/privacy-policy">Privacy policy</a></li></ul></div>
</div>
${site.tagline ? `<p class="ftr-tag" lang="mr"><strong>${esc(site.tagline)}</strong><br>${esc(site.taglineSub)}</p>` : ""}
<p class="note">© ${YEAR} ${esc(site.name)}. ${site.centreId ? `Aaple Sarkar Seva Kendra, Centre ID ${esc(site.centreId)}. A privately run centre in ${esc(AREA)}, ${esc(site.address.city)}, not a government office.` : `A private facilitation centre in ${esc(AREA)}, ${esc(site.address.city)}. Not a government office.`} Government fees as per official rates; service charges apply.</p>
</div></footer>
${fab(waHref)}`;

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

function page({ path, title, description, body, schema = [], ogType = "website", head = "", waHref }) {
  const url = abs(path);
  if (title.length > 65) warnings.push(`Long title (${title.length}) on ${path}`);
  if (description.length > 165 || description.length < 70) warnings.push(`Description length ${description.length} on ${path}`);
  const html = `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#fff4e4">${PAGES_URL ? '\n<meta name="robots" content="noindex">' : ""}
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${PAGES_URL ? PAGES_URL + (path === "/" ? "/" : path) : url}">
<meta property="og:image" content="${PAGES_URL || site.url}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(site.name)}, ${esc(site.descriptor)}. Call or WhatsApp ${esc(PHONES)}">
<meta property="og:locale" content="en_IN">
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

/* ---------------- components ---------------- */
const kw = (s) => [s.name, s.nameMr, s.keywords, site.categories[s.category].name].join(" ").toLowerCase();
// One compact row per service (replaces the old tall cards)
const row = (s) => `<li data-svc data-k="${esc(kw(s))}"><a class="svc-row" href="${svcUrl(s)}" data-c="${s.category}">
<span class="svc-ico">${ic(CAT_ICON[s.category])}</span>
<span class="svc-txt"><b>${esc(s.name)}</b><small lang="mr">${esc(s.nameMr)}</small></span>
<span class="svc-docs">${hasDocs(s) ? `${s.documents.length} docs` : "Checklist on WhatsApp"}</span>${ic("arrow")}</a></li>`;

// "Service desk": category tabs + a short list for the chosen tab. Without JS every list shows, stacked.
const desk = ({ search = false, level = 3 } = {}) => {
  const groups = [
    { key: "popular", name: "Popular", nameMr: "लोकप्रिय", icon: "star", items: services.filter((s) => s.popular) },
    ...Object.entries(site.categories).map(([k, c]) => ({ key: k, name: c.name, nameMr: c.nameMr, icon: CAT_ICON[k], items: services.filter((s) => s.category === k) })),
  ];
  const h = `h${level}`;
  return `
<div class="desk${search ? " desk-search" : ""}" data-desk>
${search ? `<div class="search desk-q"><label class="sr" for="desk-q">Search all services</label>${ic("search")}<input id="desk-q" data-q type="search" placeholder="Search, e.g. caste, income, rent…" autocomplete="off" enterkeyhint="search"></div>
<p class="count" data-count aria-live="polite">All ${services.length} services</p>` : ""}
<div class="desk-body">
<div class="desk-tabs" role="tablist" aria-label="Service categories" data-js hidden>${groups.map((g, i) => `<button class="desk-tab" type="button" role="tab" id="tab-${g.key}" aria-controls="panel-${g.key}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-c="${g.key}"><span class="desk-tab-ico">${ic(g.icon)}</span><span class="desk-tab-txt"><b>${esc(g.name)}</b><small lang="mr">${esc(g.nameMr)}</small></span><span class="desk-count">${g.items.length}</span></button>`).join("")}</div>
<div class="desk-panels">
${groups.map((g) => `<section class="desk-panel" id="panel-${g.key}" data-panel="${g.key}">
<${h} class="desk-h">${esc(g.name)} <span lang="mr">${esc(g.nameMr)}</span><span class="desk-h-n">${g.items.length} services</span></${h}>
<ul class="desk-list">${g.items.map(row).join("")}</ul></section>`).join("")}
<div class="empty" data-empty><p><strong>No service matched your search.</strong></p><p>We handle many more government services. Tell us what you need.</p><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}Ask on WhatsApp</a></div>
</div>
</div>
<p class="desk-foot">Can't find your service? <a href="${waGeneral}" ${ext}>Ask us on WhatsApp</a>${search ? "" : ` · <a href="/services">Browse all ${services.length} services</a>`}</p>
</div>`;
};

/* ---------------- feature assets: hashed JS/CSS files, loaded only on the pages that use them ---------------- */
const featureFiles = {};
const asset = (name, ext, content) => { const rel = `assets/${name}.${sha(content, "hex").slice(0, 10)}.${ext}`; featureFiles[rel] = content; return "/" + rel; };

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
<symbol id="dk-seal" viewBox="0 0 80 100"><path d="M27 56 15 96l8.5-6 7 8.5L39 61z" fill="#9c3208"/><path d="M53 56l12 40-8.5-6-7 8.5L41 61z" fill="#c2410c"/><polygon points="${star}" fill="url(#dk-wax)"/><circle cx="40" cy="40" r="24.5" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".8"/><circle cx="40" cy="40" r="14.2" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".6" stroke-dasharray="1 1.5"/><g font-family="Georgia,serif" font-size="5.4" font-weight="700" letter-spacing="1" fill="#fff"><text><textPath href="#dk-top" startOffset="50%" text-anchor="middle">CHECKED</textPath></text><text><textPath href="#dk-bot" startOffset="50%" text-anchor="middle">${esc(BRAND.toUpperCase())}</textPath></text></g><path d="M33.5 40.5l4.6 4.6 9-9.6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="dk-crest" viewBox="0 0 72 50"><g fill="currentColor">${leaves}</g><circle cx="36" cy="25" r="16.5" fill="#1d130c"/><circle cx="36" cy="25" r="13.8" fill="none" stroke="#ffb627" stroke-width=".9"/><circle cx="36" cy="25" r="18.6" fill="none" stroke="currentColor" stroke-width=".8" stroke-dasharray="1.2 1.6"/><text x="36" y="29.6" text-anchor="middle" font-family="Georgia,serif" font-size="13" font-weight="700" fill="#fff" letter-spacing=".6">${esc(site.monogram || BRAND.slice(0, 2).toUpperCase())}</text></symbol>
</defs></svg>`;
  const card = (s, i) => {
    const cat = site.categories[s.category], no = String(i + 1).padStart(2, "0"), id = `dk-${s.slug}`;
    // as many documents as fit on the back (about 38 characters a line, at most 2 lines each)
    const shown = [];
    for (let lines = 0, k = 0; k < s.documents.length && shown.length < 5; k++) {
      const l = Math.min(2, Math.ceil(s.documents[k].length / 38));
      if (lines + l > 7 || (lines + l) * 17.3 + (shown.length + 1) * 13 > 158) break;
      shown.push(s.documents[k]); lines += l;
    }
    const more = s.documents.length - shown.length;
    const size = s.name.length > 34 ? " dc-xl" : s.name.length > 24 ? " dc-l" : "";
    const fee = s.fee != null ? `₹${Number(s.fee).toLocaleString("en-IN")}+` : "Ask us";
    const msg = wa(`Hello ${site.name}, I need help with ${s.name}. Please tell me the documents and fee.`);
    return `<li class="dcard" data-c="${s.category}" data-pop="${s.popular ? 1 : 0}" data-name="${esc(s.name)}" data-docs="${s.documents.length}"><div class="dcard-in">
<a class="dcard-face dcard-front" href="${svcUrl(s)}" draggable="false"><div class="dc-frame">
<div class="dc-top"><span>${esc(cat.name)}</span><span class="dc-no">Nº ${no}</span></div>
<svg class="dc-crest" aria-hidden="true"><use href="#dk-crest"/></svg>
<h3 class="dc-name${size}">${esc(s.name)}</h3><p class="dc-mr" lang="mr">${esc(s.nameMr)}</p>
<div class="dc-rule" aria-hidden="true"></div>
<div class="dc-facts">${hasDocs(s) ? `<p><b>${s.documents.length}</b>documents</p>` : `<p><b>WhatsApp</b>checklist</p>`}<p><b>${fee}</b>fee</p>${s.processingTime ? `<p><b>${esc(s.processingTime)}</b>time</p>` : ""}</div>
<p class="dc-sum">${esc(s.summary)}</p>
<div class="dc-foot"><p class="dc-sign"><span aria-hidden="true">${esc(BRAND)}</span>${esc(site.name)} · ${esc(AREA)}</p><svg class="dc-seal" aria-hidden="true"><use href="#dk-seal"/></svg></div>
</div></a>
<div class="dcard-face dcard-back" id="${id}" hidden><div class="dc-frame">
<div class="dc-top"><span lang="mr">आवश्यक कागदपत्रे</span><span class="dc-no">Nº ${no}</span></div>
<h4 class="dc-bh">${hasDocs(s) ? "Documents you need" : "Document checklist"}</h4><p class="dc-bfor">for ${esc(s.name)}</p>
${hasDocs(s) ? `<ul class="dc-docs">${shown.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
${more > 0 ? `<p class="dc-more">+ ${more} more on the full checklist</p>` : ""}` : `<p class="dc-nodocs">The checklist for your case is sent on WhatsApp. Message us and we reply with the list.</p>`}
<div class="dc-acts"><a class="btn btn-wa btn-sm" href="${hasDocs(s) ? msg : waChecklist(s)}" ${ext}>${ic("whatsapp")}${hasDocs(s) ? "WhatsApp us" : "Get the checklist"}<span class="sr"> about ${esc(s.name)}</span></a><div><a class="btn btn-ghost btn-sm" href="${svcUrl(s)}">${hasDocs(s) ? "Full checklist" : "Service details"}<span class="sr"> for ${esc(s.name)}</span></a><button class="btn btn-ghost btn-sm" type="button" data-flip>Flip back</button></div></div>
</div></div>
</div></li>`;
  };
  const chips = [["all", "All", order.length], ["popular", "Popular", order.filter((s) => s.popular).length], ...Object.entries(site.categories).map(([k, c]) => [k, c.name, services.filter((s) => s.category === k).length])];
  return `${defs}
<div class="deck" data-deck>
<div class="deck-chips" role="group" aria-label="Show cards for" data-js hidden>${chips.map(([k, t, n], i) => `<button class="deck-chip" type="button" data-f="${k}" data-c="${k}" aria-pressed="${i === 0}">${esc(t)}<span>${n}</span></button>`).join("")}</div>
<ol class="deck-track" aria-label="Service cards">${order.map(card).join("")}</ol>
<p class="deck-hint" aria-hidden="true" data-js hidden>Swipe for more ${ic("arrow")}</p>
<div class="deck-bar" data-js hidden>
<button class="deck-nav deck-prev" type="button" aria-label="Previous card">${ic("arrow")}</button>
<div class="deck-meter"><p class="deck-count" aria-live="polite"><b data-n>1</b> / <span data-t>${order.length}</span><span class="sr" data-now></span></p><div class="deck-progress" aria-hidden="true"><i></i></div></div>
<button class="deck-nav deck-next" type="button" aria-label="Next card">${ic("arrow")}</button>
</div>
<div class="deck-tools" data-js hidden><button class="btn btn-ghost btn-sm" type="button" data-flipcur>Flip card</button><button class="btn btn-ghost btn-sm" type="button" data-shuffle>Shuffle</button></div>
<p class="deck-tip" data-js hidden><span class="tip-touch">Swipe for more. Tap a card to see the documents.</span><span class="tip-mouse">Drag, use the arrows or the ← → keys. Click a card to flip it.</span></p>
</div>
<p class="desk-foot deck-foot"><a href="/services">View all ${services.length} services as a list</a> · Can't find yours? <a href="${waGeneral}" ${ext}>Ask us on WhatsApp</a></p>`;
};

const hoursTable = () => `<table class="hours"><caption class="sr">Opening hours</caption><tbody>${site.hours.week.map((d) => `<tr data-day="${d.day}"><th scope="row">${d.day}</th><td>${d.open ? `${nice(d.open)} – ${nice(d.close)}` : "Closed"}</td></tr>`).join("")}</tbody></table>${site.hours.confirmed ? "" : '<p class="note">Hours are being confirmed. Please call before visiting.</p>'}`;

const branchHtml = () => branches.map((b) => `<p class="branch"><strong>${esc(b.name)}</strong>${esc(b.line1)}, ${esc(b.locality)}, ${esc(b.city)} ${esc(b.postalCode)}</p>`).join("");
const statusPill = () => `<p class="status" data-status><i aria-hidden="true"></i><span>${esc(hoursSummary)}</span></p>`;

const mapBox = () => `<div class="map"><div class="map-bg" aria-hidden="true"></div><div class="map-pin">${ic("pin")}<p><strong>${esc(site.address.locality)}, ${esc(site.address.city)} ${esc(site.address.postalCode)}</strong>${site.landmark ? `<br><span class="note">${esc(site.landmark)}</span>` : ""}</p><div class="btn-row"><a class="btn btn-primary btn-sm" href="${directions}" ${ext}>${ic("pin")}Get directions</a><button class="btn btn-ghost btn-sm" type="button" data-map="${esc(mapEmbed)}">Show map here</button></div></div></div>`;

const steps = [
  ["Tell us what you need", "Call, WhatsApp or walk in. We tell you which documents you need and what it will cost."],
  ["Bring your documents", "We check every document before filing. Most rejections come from a missing or wrong paper."],
  ["We file and follow up", "We submit the application, track it and update you on WhatsApp."],
  ["Collect your certificate", "We let you know when it is ready to collect or download."],
];
const stepsHtml = `<ol class="steps">${steps.map(([h, p]) => `<li class="reveal"><h3>${h}</h3><p>${p}</p></li>`).join("")}</ol>`;

const enquiryForm = (preset = "") => `
<form class="form" data-enquiry action="https://wa.me/${site.whatsapp}" method="get" target="_blank" novalidate>
<div class="two">
<div class="field"><label for="f-name">Your name</label><input id="f-name" name="name" autocomplete="name" required aria-describedby="e-name"><span class="err" id="e-name" aria-live="polite"></span></div>
<div class="field"><label for="f-phone">Mobile number</label><input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel-national" required aria-describedby="e-phone h-phone" placeholder="10-digit mobile"><small id="h-phone">We reply on this number.</small><span class="err" id="e-phone" aria-live="polite"></span></div>
</div>
<div class="field"><label for="f-service">Service</label><select id="f-service" name="service"><option value="">Choose a service</option>${services.map((s) => `<option${s.name === preset ? " selected" : ""}>${esc(s.name)}</option>`).join("")}<option>Something else</option></select></div>
<div class="field"><label for="f-text">Message <span class="note">(optional)</span></label><textarea id="f-text" name="text" placeholder="For example: I need it for college admission."></textarea></div>
<div class="btn-row"><button class="btn btn-wa" type="submit">${ic("chat")}Send on WhatsApp</button><a class="btn btn-ghost" href="${tel}">${ic("phone")}Or call ${esc(site.phoneDisplay)}</a></div>
<p class="note" data-form-msg aria-live="polite">Your details go straight to our WhatsApp. This website does not store them.</p>
</form>`;

const faqs = [
  ["Are you a government office?", `No. ${site.name} is a private facilitation centre in ${AREA}. We help you prepare documents and file applications on the official government portals. The certificate itself is issued by the government department.`],
  ["How much does it cost?", "You pay the official government fee plus our service charge. The total depends on the service, so ask us on WhatsApp or at the counter and we will tell you before we start."],
  ["How long does a certificate take?", "It depends on the certificate and on the government office. Some services, like a notary or a digital life certificate, are done the same day. Certificates such as caste or income usually take a few weeks. We tell you the expected time for your case."],
  ["Do I need to visit the centre?", "For most services, yes, at least once, because original documents need to be checked and some services need a fingerprint or photo. You can share the documents on WhatsApp first so we can check that nothing is missing."],
  ["Which languages do you speak?", "Marathi, Hindi and English."],
  ["Is my information safe?", "We use your documents only for your application. This website does not collect or store personal data. See our privacy policy for details."],
];
const faqHtml = `<div class="faq">${faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
const faqSchema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };

const carousel = (list) => list.length ? `
<section class="banners" aria-roledescription="carousel" aria-label="Highlights from ${esc(site.name)}"><div class="wrap"><div class="car" data-carousel>
<div class="car-track" role="group" aria-label="Banners" tabindex="0">${list.map((b, i) => `<figure class="car-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${list.length}">${zoomable(b, bannerImg(b, { eager: i === 0, sizes: posterSizes(b) }))}</figure>`).join("")}</div>
${list.length > 1 ? `<button class="car-btn car-prev" type="button" data-js hidden aria-label="Previous banner">${ic("arrow")}</button><button class="car-btn car-next" type="button" data-js hidden aria-label="Next banner">${ic("arrow")}</button>
<div class="car-bar" data-js hidden>${list.map((b, i) => `<button class="car-dot" type="button" aria-label="Show banner ${i + 1}"${i === 0 ? ' aria-current="true"' : ""}></button>`).join("")}<button class="car-pause" type="button">Pause</button></div>` : ""}
</div></div></section>` : "";
// About page banner. A portrait or square poster sits beside the text on wide screens instead of filling the column.
const aboutFigure = () => {
  const b = site.banners?.about;
  if (!b || !bannerMeta[b.name]) return "";
  const poster = aspect(b) < 1.2;
  const sizes = poster ? "(min-width: 720px) 300px, (min-width: 452px) 420px, calc(100vw - 32px)" : "(min-width: 960px) 700px, calc(100vw - 32px)";
  return `<figure class="figure${poster ? " figure-poster" : ""}">${zoomable(b, bannerImg(b, { sizes }))}${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>`;
};
const andList = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const preloadBanner = (b) => bannerMeta[b.name] ? `<link rel="preload" as="image" type="image/webp" imagesrcset="${srcset(b.name)}" imagesizes="${posterSizes(b)}" fetchpriority="high">` : "";

/* ---------------- pages ---------------- */
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const pages = [];
const emit = (path, file, opts) => { write(file, page({ path, ...opts })); if (path !== "/404") pages.push(path); };

// Trust numbers band (home + about). The final figure is in the HTML; app.js counts up to it once, on scroll.
const inr = new Intl.NumberFormat("en-IN");
const statsBand = () => {
  const items = site.stats?.items || [];
  if (!items.length) return "";
  return `
<section class="stats" aria-labelledby="stats-h"><div class="wrap">
<div class="stats-head"><h2 id="stats-h">Trusted by thousands of applicants in Mumbai</h2><p lang="mr">मुंबईतील हजारो अर्जदारांचा विश्वास</p></div>
<ul class="stats-grid">${items.map((it) => {
    const n = it.value === "years" ? years : Number(it.value), plus = it.value === "years" ? "" : "+";
    return `<li class="stat"><span class="stat-ico">${ic(it.icon)}</span><b class="stat-n" data-stat="${n}" data-suffix="${plus}">${inr.format(n)}${plus}</b><span class="stat-l">${esc(it.label)}</span><small lang="mr">${esc(it.labelMr)}</small></li>`;
  }).join("")}</ul>
${site.stats.asOf ? `<p class="stats-note">From our centre's records, ${esc(site.stats.asOf)}.</p>` : ""}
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
    const first = hasDocs(s) ? s.documents.slice(0, 3).join(" · ") : "";
    const waSvc = hasDocs(s) ? wa(`Hello ${site.name}, I need help with ${s.name}. Please tell me the documents and fee.`) : waChecklist(s);
    return `<li class="arc-item"><a class="arc-link" href="${svcUrl(s)}" draggable="false" data-slug="${s.slug}" data-name="${esc(s.name)}" data-cat="${s.category}" data-catname="${esc(cat.name)}" data-icon="${CAT_ICON[s.category]}" data-mr="${esc(s.nameMr)}" data-sum="${esc(s.summary)}" data-docs="${s.documents.length}" data-first="${esc(first)}" data-wa="${esc(waSvc)}"><span class="arc-no">${String(i + 1).padStart(2, "0")}</span><span class="arc-name">${esc(s.label || s.name)}</span><span class="arc-short">${esc(s.short || s.label || s.name)}</span></a></li>`;
  };
  const tpl = `<template data-card><div class="tk-wrap"><article class="tk">
<div class="tk-stub"><span class="tk-lbl">Token</span><b class="tk-no" data-f="no"></b><span class="tk-of">of <span data-f="total"></span></span><span class="tk-ico" data-f="icon"></span><span class="tk-bar" aria-hidden="true"></span></div>
<div class="tk-body"><p class="tk-cat" data-f="cat"></p><h2 class="tk-name" data-f="name"></h2><p class="tk-mr" lang="mr" data-f="mr"></p><p class="tk-sum" data-f="summary"></p>
<p class="tk-docs"><b data-f="docCount"></b> <span data-f="docsInline"></span></p>
<div class="tk-acts"><a class="btn btn-ink" href="${waGeneral}" data-f="wa" ${ext}><i>${ic("whatsapp")}</i>Get it done<span class="sr" data-f="sr"></span></a><a class="tk-link" href="/services" data-f="link">Checklist<span class="sr" data-f="sr"></span> <i>${ic("arrow")}</i></a></div>
</div></article></div></template>`;
  return `<section class="sun" data-arc-root data-interval="3400" aria-labelledby="sun-h">
<div class="sun-copy">
<p class="sun-eyebrow">Documents &amp; e-Seva centre</p>
<h1 id="sun-h">Paperwork, <span class="sun-mark">sorted.</span></h1>
<p class="sun-lede"><b>${n}</b> government and legal services at one counter. We check every document before it is filed.</p>
<div class="sun-ctas"><a class="btn btn-ink" href="${waGeneral}" ${ext}>${ic("whatsapp")}WhatsApp us</a><a class="btn btn-paper" href="${tel}">${ic("phone")}Call</a></div>
</div>
<div class="arc" data-arc>
<div class="ring r-glow" aria-hidden="true"></div><div class="ring r-rays spin" aria-hidden="true"></div><div class="ring r-halo" aria-hidden="true"></div><div class="ring r-sun" aria-hidden="true"></div><div class="ring r-core" aria-hidden="true"></div><div class="ring r-rim spin" aria-hidden="true"></div>
<ol class="arc-list" aria-label="Our ${n} services">${services.map(link).join("")}</ol>
<span class="apex" aria-hidden="true"><i></i></span>
</div>
<div class="sun-stage">
<div class="card-slot" data-card-slot id="svc-panel" tabindex="-1" role="group" aria-label="Selected service"></div>
<div class="sun-bar" data-js hidden>
<button class="nb" type="button" data-step="-1" aria-label="Previous service"><i class="v">${ic("up")}</i><i class="h">${ic("left")}</i></button>
<button class="nb" type="button" data-step="1" aria-label="Next service"><i class="v">${ic("down")}</i><i class="h">${ic("right")}</i></button>
<button class="nb play" type="button" data-play aria-label="Pause the wheel" aria-pressed="true"></button>
<p class="hint" aria-hidden="true"><span class="h-mouse">Spin the sun: scroll, drag or tap a ray</span><span class="h-touch">Swipe the sun or the token</span></p>
</div>
<ul class="stickers"><li><b>${n}</b><span>services</span></li><li><b>3</b><span>languages spoken here</span></li><li><b>${ic("check")}</b><span>checked before filing</span></li></ul>
</div>
<p class="sr" aria-live="polite" data-live></p>
${tpl}
</section>`;
};

// Home
const QUICK = [["Caste", "caste"], ["Income", "income"], ["Domicile", "domicile"], ["PAN card", "pan"], ["Rent agreement", "leave license"], ["Name change", "gazette"]];
emit("/", "index.html", {
  title: `Aaple Sarkar Seva Kendra in ${AREA} | ${site.name}`,
  description: `${services.length} government and legal services in ${AREA}, Mumbai: certificates, GST, loans, deeds. Documents checked and filed. Call ${PHONES}.`,
  schema: [business, faqSchema],
  head: sunHead() + deckHead(),
  body: `
${sunrise()}
<section class="hero"><div class="wrap hero-grid">
<div>
<h2 class="fh">Not sure which service you need?</h2>
<p class="lede">Search the list, or ask us on WhatsApp. We check your documents before filing, submit the application, and follow it up until it is issued.</p>
<ul class="trust"><li>${ic("check")}${site.since ? `Serving ${esc(AREA)} since ${site.since}` : `Walk-in centre in ${esc(AREA)}`}</li><li>${ic("check")}Documents checked before filing</li><li>${ic("check")}Help in Marathi, Hindi and English</li></ul>
<div class="mt-s">${statusPill()}</div>
</div>
<div class="finder">
<p class="finder-h">What do you need?</p>
<div class="search"><label class="sr" for="finder-q">Search all services</label>${ic("search")}<input id="finder-q" type="search" placeholder="Type a service, e.g. caste" autocomplete="off" enterkeyhint="go" aria-controls="finder-results"></div>
<div class="quick" aria-label="Popular searches">${QUICK.map(([t, q]) => `<a href="/services?q=${encodeURIComponent(q)}" data-fill="${esc(q)}">${t}</a>`).join("")}</div>
<ul class="results" id="finder-results" aria-label="Matching services">${services.map((s) => `<li data-k="${esc(kw(s))}" data-pop="${s.popular ? 1 : 0}"${s.popular ? "" : " hidden"}><a href="${svcUrl(s)}"><span>${esc(s.name)}</span><small>${hasDocs(s) ? `${s.documents.length} documents` : "Checklist on WhatsApp"}</small></a></li>`).join("")}</ul>
<p class="finder-foot" id="finder-none" hidden>No match. <a href="${waGeneral}" ${ext}>Ask us on WhatsApp</a>, we handle many more services.</p>
<p class="finder-foot"><a href="/services">See all ${services.length} services</a></p>
</div>
</div></section>
${statsBand()}
<section class="sec deck-sec" id="services" aria-labelledby="services-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Services</p><h2 id="services-h">Everything we help with</h2></div><p>Swipe through our ${services.length} service cards. Tap one to see the documents you need.</p></div>
${deck()}
</div></section>

<section class="sec sec-alt" id="how" aria-labelledby="how-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">How it works</p><h2 id="how-h">Four steps, one visit for most services</h2></div></div>
${stepsHtml}
</div></section>

<section class="sec" aria-labelledby="why-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Why people come to us</p><h2 id="why-h">Less running around, fewer rejections</h2></div></div>
<div class="feats">
<div class="feat reveal"><span class="card-ico">${ic("list")}</span><div><h3>Documents checked first</h3><p>We go through every paper before filing, so your application is not sent back for a missing document.</p></div></div>
<div class="feat reveal"><span class="card-ico">${ic("bell")}</span><div><h3>Updates on WhatsApp</h3><p>No need to keep calling or visiting. We message you when there is progress or when we need something.</p></div></div>
<div class="feat reveal"><span class="card-ico">${ic("lang")}</span><div><h3>Help in your language</h3><p>We explain forms and requirements in Marathi, Hindi or English, whichever you prefer.</p></div></div>
<div class="feat reveal"><span class="card-ico">${ic("shield")}</span><div><h3>Clear about cost</h3><p>You know the government fee and our service charge before we start. No surprises later.</p></div></div>
</div>
</div></section>

<section class="sec sec-alt" id="visit" aria-labelledby="visit-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Visit us</p><h2 id="visit-h">Walk in at ${esc(AREA)}</h2></div>${statusPill()}</div>
<div class="visit">
<div class="panel"><h3>${ic("pin")}Address</h3><address>${esc(site.address.line1)},<br>${esc(site.address.line2)},<br>${esc(site.address.locality)}, ${esc(site.address.city)} ${esc(site.address.postalCode)}</address>
${branchHtml()}
<h3>${ic("clock")}Opening hours</h3>${hoursTable()}
<div class="btn-row mt-s"><a class="btn btn-primary btn-sm" href="${tel}">${ic("phone")}Call</a><a class="btn btn-wa btn-sm" href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp</a></div></div>
${mapBox()}
</div>
</div></section>

<section class="sec" id="faq" aria-labelledby="faq-h"><div class="wrap">
<div class="sec-head"><div><p class="kicker">Questions</p><h2 id="faq-h">Before you visit</h2></div></div>
${faqHtml}
<div class="mt maxw">${disclaimer}</div>
</div></section>`,
});

// Services directory
emit("/services", "services.html", {
  title: `All Services: Certificates, Licences & Legal | ${BRAND}`,
  description: `All ${services.length} services at our ${AREA} centre: caste, income, domicile and EWS certificates, Gumasta, Udyam, PAN, passport, notary and rent agreements.`,
  schema: [crumbs([["Home", "/"], ["Services", "/services"]]), { "@context": "https://schema.org", "@type": "ItemList", itemListElement: services.map((s, i) => ({ "@type": "ListItem", position: i + 1, url: abs(svcUrl(s)), name: s.name })) }],
  body: `
<section class="phead"><div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">Services</li></ol></nav>
<h1>All services</h1>
<p class="lede">Search, or pick a category, then open a service to see its document checklist.</p>
</div></section>
<section class="sec pt-xs"><div class="wrap">${desk({ search: true, level: 2 })}</div></section>`,
});

// Service pages
for (const s of services) {
  const cat = site.categories[s.category];
  const related = services.filter((x) => x.category === s.category && x.slug !== s.slug).slice(0, 6);
  const waSvc = hasDocs(s) ? wa(`Hello ${site.name}, I need help with ${s.name}. Please tell me the documents and fee.`) : waChecklist(s);
  let title = `${s.name} in ${AREA}, Mumbai – Documents & Help | ${BRAND}`;
  if (title.length > 65) title = `${s.name.replace(/\s*\(.*\)/, "")} in Mumbai – Documents & Help | ${BRAND}`;
  if (title.length > 65) title = `${s.name.replace(/\s*\(.*\)/, "")} in Mumbai | ${BRAND}`;
  let description = `${s.summary} Document checklist and help at our ${AREA} centre. Call or WhatsApp ${site.phoneDisplay}.`;
  if (description.length > 160) description = `${s.summary} Checklist and help in ${AREA}. Call ${site.phoneDisplay}.`;
  const sections = s.sections.map((sec) => `<h2>${esc(sec.heading.replace(/^Eligibility Criteria$/, "Who can apply"))}</h2>${sec.items.length ? `<ul>${sec.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}${sec.paragraphs.filter((p) => !/^(visit us today|start your)/i.test(p)).map((p) => `<p>${esc(p)}</p>`).join("")}`).join("");
  emit(svcUrl(s), `services/${s.slug}.html`, {
    title, description, ogType: "article", waHref: waSvc,
    schema: [
      crumbs([["Home", "/"], ["Services", "/services"], [s.name, svcUrl(s)]]),
      { "@context": "https://schema.org", "@type": "Service", name: s.name, alternateName: s.nameMr, description: s.summary, serviceType: s.name, url: abs(svcUrl(s)), provider: { "@id": BIZ_ID }, areaServed: { "@type": "City", name: "Mumbai" }, category: cat.name },
    ],
    body: `
<section class="phead"><div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li><a href="/services">Services</a></li><li aria-current="page">${esc(s.name)}</li></ol></nav>
<h1>${esc(s.name)}</h1>
<span class="mr" lang="mr">${esc(s.nameMr)}</span>
<p class="lede">${esc(s.summary)}</p>
<div class="btn-row"><a class="btn btn-wa" href="${waSvc}" ${ext}>${ic("chat")}Ask about this on WhatsApp</a><a class="btn btn-ghost" href="${tel}">${ic("phone")}Call ${esc(site.phoneDisplay)}</a></div>
</div></section>
<div class="wrap detail">
<article class="prose">
<form class="checklist" data-checklist data-slug="${s.slug}" data-name="${esc(s.name)}" aria-labelledby="docs-h">
${hasDocs(s) ? `<div class="checklist-head"><h2 id="docs-h">Documents you need</h2><span class="note">${s.documents.length} items</span></div>` : `<div class="checklist-head"><h2 id="docs-h">Document checklist</h2></div>
<div class="checklist-wa"><p><strong>Get the document checklist on WhatsApp.</strong> The papers you need depend on your case. Message us and we reply with the exact list, so you collect everything once.</p><div class="btn-row"><a class="btn btn-wa" href="${waSvc}" ${ext}>${ic("chat")}Get the document checklist on WhatsApp</a></div></div>`}
${hasDocs(s) ? `<div class="progress" data-js hidden aria-hidden="true"><i></i></div>
<p class="progress-label" data-js hidden aria-live="polite"></p>
<ul class="docs">${s.documents.map((d, i) => `<li><label><input type="checkbox" name="d${i}"><span>${esc(d)}</span></label></li>`).join("")}</ul>
<div class="btn-row no-print" data-js hidden><button class="btn btn-wa btn-sm" type="button" data-share>${ic("share")}Share list on WhatsApp</button><button class="btn btn-ghost btn-sm" type="button" data-print>${ic("print")}Print</button><button class="btn btn-ghost btn-sm" type="button" data-reset>Clear ticks</button></div>` : ""}
<p class="note mt-s mb-0">${s.documentsNeedReview && hasDocs(s) ? "Requirements differ by category and purpose. " : ""}Rules change from time to time. We confirm the final list for your case before you start collecting papers.${hasDocs(s) ? " Your ticks are saved only on this device." : ""}</p>
</form>
<h2>About this service</h2>
${s.intro.map((p) => `<p>${esc(p)}</p>`).join("")}
${sections}
<h2>How it works</h2>
<ol>${steps.map(([h, p]) => `<li><strong>${h}.</strong> ${p}</li>`).join("")}</ol>
${disclaimer}
</article>
<aside class="aside" aria-label="Contact and related services">
<div class="cta-card"><h2>Need help with ${esc(s.name.replace(/\s*\(.*\)/, ""))}?</h2><p>Send us a message with what you have. We will tell you what is missing and what it costs.</p>
<div class="btn-row"><a class="btn btn-wa" href="${waSvc}" ${ext}>${ic("chat")}WhatsApp us</a><a class="btn btn-ghost" href="${tel}">${ic("phone")}Call ${esc(site.phoneDisplay)}</a></div></div>
<div class="facts">
<div class="fact"><span>Documents</span><b>${hasDocs(s) ? `${s.documents.length} items` : "Checklist on WhatsApp"}</b></div>
<div class="fact"><span>Fee</span><b>${s.fee != null ? `₹${Number(s.fee).toLocaleString("en-IN")}+` : "Ask us"}</b></div>
<div class="fact"><span>Time</span><b>${s.processingTime ? esc(s.processingTime) : "Varies"}</b></div>
<div class="fact"><span>Where</span><b>${esc(AREA)} centre</b></div>
</div>
<div class="panel"><h3>${ic("pin")}Visit us</h3><address>${esc(site.address.line1)}, ${esc(site.address.line2)}, ${esc(site.address.locality)} ${esc(site.address.postalCode)}</address>${statusPill()}<p><a href="${directions}" ${ext}>Get directions</a></p></div>
${related.length ? `<div class="panel"><h3>Related services</h3><ul class="related">${related.map((r) => `<li><a href="${svcUrl(r)}">${esc(r.name)}${ic("arrow")}</a></li>`).join("")}</ul></div>` : ""}
</aside>
</div>`,
  });
}

// About
emit("/about", "about.html", {
  title: `About Us: Seva Kendra in ${AREA}${site.since ? ` since ${site.since}` : ""} | ${BRAND}`,
  description: `${site.name} helps people in ${AREA} and nearby areas with government certificates, licences and legal documents${site.since ? `, since ${site.since}` : ""}. Learn how we work.`,
  schema: [crumbs([["Home", "/"], ["About", "/about"]]), business],
  body: `
<section class="phead"><div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">About</li></ol></nav>
<h1>About ${esc(site.name)}</h1>
<p class="lede">A neighbourhood document and government-services centre in ${esc(AREA)}, helping families, students, pensioners and small businesses${site.since ? ` since ${site.since}` : ""}.</p>
</div></section>
${statsBand()}
<section class="sec pt-s"><div class="wrap detail">
<article class="prose">
${aboutFigure()}
<h2>What we do</h2>
<p>Government paperwork takes time, and small mistakes send applications back. We help you get it right the first time: we tell you exactly which documents you need, check them before filing, submit the application on the official portal, and follow it up until your certificate or licence is issued.</p>
<p>${years ? `For ${years} years we have helped` : "We help"} people from ${esc(andList([AREA, ...nearby]))} with:</p>
<ul>${Object.entries(site.categories).map(([k, c]) => `<li><strong>${esc(c.name)}</strong>: ${services.filter((s) => s.category === k).slice(0, 4).map((s) => `<a href="${svcUrl(s)}">${esc(s.name)}</a>`).join(", ")}${services.filter((s) => s.category === k).length > 4 ? " and more" : ""}</li>`).join("")}</ul>
<h2>How we work</h2>
<ul><li><strong>Clear cost.</strong> You know the government fee and our service charge before we begin.</li><li><strong>Checked documents.</strong> Every paper is checked before filing.</li><li><strong>Your language.</strong> Marathi, Hindi or English.</li><li><strong>Your data stays private.</strong> Documents are used only for your application.</li></ul>
<h2>Who we are not</h2>
${disclaimer}
<h2>How it works</h2>
${stepsHtml}
</article>
<aside class="aside"><div class="cta-card"><h2>Talk to us</h2><p>Not sure what you need? Tell us your situation and we will guide you.</p><div class="btn-row"><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp us</a><a class="btn btn-ghost" href="${tel}">${ic("phone")}Call ${esc(site.phoneDisplay)}</a></div></div>
<div class="panel"><h3>${ic("clock")}Opening hours</h3>${hoursTable()}</div></aside>
</div></section>`,
});

// Contact
emit("/contact", "contact.html", {
  title: `Contact & Directions, ${AREA}, ${site.address.city} ${site.address.postalCode} | ${BRAND}`,
  description: `Call or WhatsApp ${PHONES}, or visit us at ${site.address.line1}, ${AREA}, ${site.address.city} ${site.address.postalCode}. Opening hours and directions.`,
  schema: [crumbs([["Home", "/"], ["Contact", "/contact"]]), business],
  body: `
<section class="phead"><div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">Contact</li></ol></nav>
<h1>Contact us</h1>
<p class="lede">The quickest way to reach us is WhatsApp or a phone call. You can also walk in during opening hours.</p>
${statusPill()}
</div></section>
<section class="sec pt-s"><div class="wrap">
<div class="visit">
<div class="panel"><h2 class="h-sm">Send an enquiry</h2><p class="note">Fill this in and it opens WhatsApp with your message ready to send.</p>${enquiryForm()}</div>
<div>
<div class="panel"><h2 class="h-sm">Reach us directly</h2>
<div class="btn-row mb"><a class="btn btn-primary" href="${tel}">${ic("phone")}Call ${esc(site.phoneDisplay)}</a>${tel2 ? `<a class="btn btn-primary" href="${tel2}">${ic("phone")}Call ${esc(site.phone2Display)}</a>` : ""}<a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp ${esc(site.phoneDisplay)}</a>${site.whatsapp2 ? `<a class="btn btn-wa" href="${waNum(site.whatsapp2)}" ${ext}>${ic("chat")}WhatsApp ${esc(site.phone2Display)}</a>` : ""}</div>
${site.email ? `<p>Email: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>` : ""}
<h3>${ic("pin")}Address</h3><address>${esc(site.name)}<br>${esc(site.address.line1)},<br>${esc(site.address.line2)},<br>${esc(site.address.locality)}, ${esc(site.address.city)} ${esc(site.address.postalCode)}</address>
${branchHtml()}
<h3>${ic("clock")}Opening hours</h3>${hoursTable()}</div>
<div class="mt">${mapBox()}</div>
</div>
</div>
</div></section>`,
});

// Feedback
emit("/feedback", "feedback.html", {
  title: `Feedback & Reviews | ${site.name}, ${AREA}`,
  description: `Tell us how we did. Leave a Google review for ${site.name} in ${AREA} or send your feedback and suggestions to us directly on WhatsApp.`,
  schema: [crumbs([["Home", "/"], ["Feedback", "/feedback"]])],
  body: `
<section class="phead"><div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">Feedback</li></ol></nav>
<h1>Share your feedback</h1>
<p class="lede">Your review helps neighbours find a centre they can trust, and your suggestions help us improve.</p>
</div></section>
<section class="sec pt-s"><div class="wrap visit">
<div class="panel"><h2 class="h-sm">${ic("star")} Review us on Google</h2><p>Had a good experience? A short Google review takes a minute and means a lot to a small business.</p><a class="btn btn-primary" href="${esc(reviewUrl)}" ${ext}>Write a Google review</a></div>
<div class="panel"><h2 class="h-sm">${ic("chat")} Tell us privately</h2><p>Something we could do better? Message the owner directly.</p><a class="btn btn-wa" href="${wa(`Feedback for ${site.name}: `)}" ${ext}>${ic("chat")}Send feedback on WhatsApp</a></div>
</div></section>`,
});

// Privacy
emit("/privacy-policy", "privacy-policy.html", {
  title: `Privacy Policy | ${site.name}`,
  description: `How ${site.name} handles your personal information and documents, in line with India's Digital Personal Data Protection Act, 2023.`,
  schema: [crumbs([["Home", "/"], ["Privacy policy", "/privacy-policy"]])],
  body: `
<section class="phead"><div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">Privacy policy</li></ol></nav>
<h1>Privacy policy</h1><p class="note">Last updated ${BUILD_DATE}</p>
</div></section>
<section class="sec pt-xs"><div class="wrap"><article class="prose maxw">
<h2>This website</h2>
<p>This website does not use cookies, advertising trackers or analytics that identify you. The enquiry form does not send anything to our server: it opens WhatsApp on your phone with your message filled in, and you choose whether to send it. Document checklist ticks are saved only in your own browser.</p>
<h2>Information you give us</h2>
<p>When you contact us or apply for a service, we collect only what the application needs, such as your name, mobile number, address and the documents the government department requires. We use this information only to prepare, file and follow up your application, and to contact you about it.</p>
<h2>Sharing</h2>
<p>We share your information only with the government department or official portal that handles your application, or where the law requires it. We do not sell or rent your data.</p>
<h2>Storage and retention</h2>
<p>We keep copies of your documents only for as long as your application needs them, and delete them afterwards unless the law requires us to keep them.</p>
<h2>Your rights</h2>
<p>Under the Digital Personal Data Protection Act, 2023, you can ask us what personal data we hold about you, ask us to correct it, or ask us to delete it once your application is complete. Contact us on ${esc(PHONES)} or visit the centre.</p>
<h2>Contact</h2>
<p>${esc(site.name)}, ${esc(addrLine)}. Phone and WhatsApp: <a href="${tel}">${esc(site.phoneDisplay)}</a>${tel2 ? ` / <a href="${tel2}">${esc(site.phone2Display)}</a>` : ""}${site.email ? `, email: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a>` : ""}.</p>
</article></div></section>`,
});

// 404
write("404.html", page({
  path: "/404", title: `Page not found | ${site.name}`,
  description: `This page does not exist. Search all government services at ${site.name}, ${AREA}, or call or WhatsApp us on ${PHONES} for help.`,
  body: `<section class="phead"><div class="wrap"><h1>We couldn't find that page</h1><p class="lede">It may have moved. Try the service list, or ask us directly.</p><div class="btn-row"><a class="btn btn-primary" href="/services">See all services</a><a class="btn btn-wa" href="${waGeneral}" ${ext}>${ic("chat")}WhatsApp us</a></div></div></section><div class="spacer"></div>`,
}).replace(`<link rel="canonical" href="${abs("/404")}">`, '<meta name="robots" content="noindex">'));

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
  write(".nojekyll", ""); // publish files exactly as built
}

write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${abs(p)}</loc><lastmod>${BUILD_DATE}</lastmod></url>`).join("\n")}\n</urlset>\n`);
write("llms.txt", `# ${site.name}\n\n> Private government-services facilitation centre (${site.descriptor}), ${addrLine}. Phone/WhatsApp ${PHONES}. Not a government office.\n\n## Services\n\n${services.map((s) => `- [${s.name}](${abs(svcUrl(s))}): ${s.summary}`).join("\n")}\n\n## Pages\n\n- [About](${abs("/about")})\n- [Contact and opening hours](${abs("/contact")})\n- [Privacy policy](${abs("/privacy-policy")})\n`);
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

console.log(`Built ${pages.length + 1} pages → dist/  (css ${(css.length / 1024).toFixed(1)} KB inline, js ${(js.length / 1024).toFixed(1)} KB)`);
if (warnings.length) console.log("\nTo confirm before launch:\n" + warnings.map((w) => "  • " + w).join("\n"));
