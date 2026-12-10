// Pre-launch checks on dist/: SEO tags, headings, accessible names, JSON-LD, inline styles, weight, contrast.
// Usage: node tools/check.mjs   (run after node build.mjs). Exits 1 on errors.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST = join(ROOT, "dist");
const SITE_URL = JSON.parse(readFileSync(join(ROOT, "src/data/site.json"), "utf8")).url.replace(/\/$/, ""); // the canonical domain
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (p === join(DIST, "concepts")) continue; statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") && files.push(p); } })(DIST);

const errors = [], notes = [];
const SITE = JSON.parse(readFileSync(join(ROOT, "src/data/site.json"), "utf8"));
const SERVICES = JSON.parse(readFileSync(join(ROOT, "src/data/services.json"), "utf8"));
const noDocs = new Set(SERVICES.filter((s) => !(s.documents || []).length).map((s) => s.slug));
const strip = (s) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
let maxGz = 0;
for (const f of files) {
  const rel = relative(DIST, f).replace(/\\/g, "/");
  const h = readFileSync(f, "utf8");
  const err = (m) => errors.push(`${rel}: ${m}`);
  const unesc = (t) => t.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  const title = unesc((h.match(/<title>([^<]*)<\/title>/) || [])[1] || "");
  const desc = unesc((h.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "");
  if (!title) err("missing <title>"); else if (title.length > 65) err(`title ${title.length} chars`);
  if (!desc) err("missing meta description"); else if (desc.length < 70 || desc.length > 165) err(`description ${desc.length} chars`);
  if (rel !== "404.html" && !h.includes(`<link rel="canonical" href="${SITE_URL}`)) err(`missing canonical on ${SITE_URL}`);
  if (rel === "404.html" && !h.includes('<meta name="robots" content="noindex">')) err("404 page is not noindex");
  const h1 = (h.match(/<h1[\s>]/g) || []).length; if (h1 !== 1) err(`${h1} <h1> elements`);
  if (/ style="/.test(h.replace(/<svg class="sprite"[^>]*>/, ""))) err("inline style attribute (blocked by CSP)");
  // Marathi pages live at mr.html and mr/…; each page except 404 names both language versions, and they exist
  const mr = rel === "mr.html" || rel.startsWith("mr/");
  if (!h.includes(`<html lang="${mr ? "mr-IN" : "en-IN"}">`)) err(`missing lang (${mr ? "mr-IN" : "en-IN"})`);
  if (rel !== "404.html") for (const hl of ["en-IN", "mr-IN", "x-default"]) {
    const href = (h.match(new RegExp(`<link rel="alternate" hreflang="${hl}" href="([^"]+)">`)) || [])[1];
    if (!href) { err(`missing hreflang ${hl}`); continue; }
    const p = href.replace(SITE_URL, "").replace(/^\/$/, "/index").replace(/^\//, "");
    if (!files.some((f) => relative(DIST, f).replace(/\\/g, "/") === p + ".html")) err(`hreflang ${hl} points to a missing page: ${href}`);
  }
  if (!h.includes('class="lang"')) err("no English / मराठी switch");
  if (!/<main id="main">/.test(h)) err("missing <main>");
  if (/maximum-scale|user-scalable=no/.test(h)) err("zoom disabled");
  for (const m of h.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) if (!strip(m[2]) && !/aria-label="/.test(m[1])) err(`link without text: ${m[1].slice(0, 60)}`);
  for (const m of h.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) if (!strip(m[2]) && !/aria-label="/.test(m[1])) err(`button without text`);
  for (const m of h.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) if (/^(click here|read more|here)$/i.test(strip(m[1]))) err(`vague link text "${strip(m[1])}"`);
  for (const m of h.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
    if (/type="(hidden|checkbox)"/.test(m[2])) continue;
    const id = (m[2].match(/id="([^"]+)"/) || [])[1];
    if (!id || !h.includes(`for="${id}"`)) err(`form field without label: ${m[0].slice(0, 60)}`);
  }
  const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = ids.filter((x, i) => ids.indexOf(x) !== i); if (dup.length) err(`duplicate ids: ${[...new Set(dup)].join(", ")}`);
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { try { JSON.parse(m[1]); } catch { err("invalid JSON-LD"); } }
  for (const m of h.matchAll(/<img\b([^>]*)>/g)) if (!/alt="/.test(m[1])) err("img without alt");
  // empty document lists: no "0 documents" text; the service page offers the checklist on WhatsApp instead
  if (/(?<!आणखी )(?<!\+ )\b0 (documents|कागदपत्रे)/.test(strip(h))) err('says "0 documents"');
  const sv = rel.match(/^(?:mr\/)?services\/(.+)\.html$/);
  if (sv && noDocs.has(sv[1]) && !h.includes("data-checklist-wa")) err("no checklist-on-WhatsApp block (document list is empty)");
  if (sv && noDocs.has(sv[1]) && h.includes("data-checklist ")) err("empty document list still renders a checklist form");
  if (/^(mr\/)?contact\.html$/.test(rel) && SITE.phone2E164 && !(h.includes(`tel:${SITE.phone2E164}`) && h.includes(`wa.me/${SITE.whatsapp2}`))) err("second number missing from the contact page");
  if (/\b(29|24)\b (more )?(services|सेवा)/.test(strip(h))) err("hard-coded service count");
  maxGz = Math.max(maxGz, gzipSync(h).length);
}

// WCAG contrast for the colour pairs the CSS actually uses
const lum = (hex) => { const c = hex.match(/\w\w/g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = {
  // white, ink and gold (src/styles.css): white page, light-grey sections #f6f7f9, light tiles #eef1f6
  page: [["text on white", "#111522", "#ffffff"], ["text on grey section", "#111522", "#f6f7f9"], ["muted on white", "#5b6170", "#ffffff"], ["muted on grey section", "#5b6170", "#f6f7f9"], ["muted on light tile", "#5b6170", "#eef1f6"], ["muted on checked doc", "#5b6170", "#ecf3ee"], ["text on notice", "#111522", "#f4f5f8"], ["heading ink on white", "#141d30", "#ffffff"], ["heading ink on grey section", "#141d30", "#f6f7f9"], ["hero heading gradient end", "#5d6578", "#ffffff"], ["link on white", "#1d2a47", "#ffffff"], ["link on grey section", "#1d2a47", "#f6f7f9"], ["ink icon on light tile", "#1d2a47", "#eef1f6"], ["gold eyebrow on white", "#7a5715", "#ffffff"], ["gold eyebrow on grey section", "#7a5715", "#f6f7f9"], ["gold on gold tint", "#7a5715", "#f4f5f8"], ["link hover gold", "#7a5715", "#ffffff"], ["green on green tint", "#1f5c40", "#ecf3ee"], ["error text", "#b42318", "#ffffff"], ["review stars", "#7a5715", "#ffffff"]],
  // civic portal theme (branch polish): blue-50 bands #eef4fc, saffron-50 #fff3e2, green-50 #e6f4ea, deep blue #0a2a5e
  civic: [["text on blue-50", "#0f1b33", "#eef4fc"], ["muted on blue-50", "#475672", "#eef4fc"], ["muted on white", "#475672", "#ffffff"], ["muted on saffron band", "#475672", "#fff3e2"], ["muted on green band", "#475672", "#e6f4ea"], ["ink heading on blue-50", "#0a2a5e", "#eef4fc"], ["ink heading on saffron-50", "#0a2a5e", "#fff3e2"], ["ink heading on green-50", "#0a2a5e", "#e6f4ea"], ["link blue on white", "#0f4590", "#ffffff"], ["link blue on blue-50", "#0f4590", "#eef4fc"], ["eyebrow on blue-100 pill", "#0a2a5e", "#d8e5f7"], ["saffron text on white", "#8f4300", "#ffffff"], ["saffron text on saffron-50", "#8f4300", "#fff3e2"], ["green on white", "#0f6b2f", "#ffffff"], ["green on green-50", "#0f6b2f", "#e6f4ea"], ["purple on purple-50", "#5a3a9e", "#efe9fb"], ["purple on white", "#5a3a9e", "#ffffff"], ["teal on teal-50", "#0a6577", "#e2f3f6"], ["blue on navy-soft tile", "#0f4590", "#e3edfa"], ["white on civic blue button", "#ffffff", "#0f4590"], ["white on deep blue", "#ffffff", "#0a2a5e"], ["white on deep blue hover", "#ffffff", "#1b4b94"], ["ink on saffron search button", "#0a2a5e", "#f28a1a"], ["ink on saffron hover", "#0a2a5e", "#ffa13a"], ["ink on utility-bar pill", "#0a2a5e", "#ffb45c"], ["white on India green CTA", "#ffffff", "#138808"], ["white on India green hover", "#ffffff", "#0f6e06"], ["muted on deep blue", "#c6d6f0", "#0a2a5e"], ["muted on step card (over blue)", "#c6d6f0", "#14397a"], ["ink on accent step pill", "#0a2a5e", "#ffb45c"], ["accent on deep blue", "#ffb45c", "#0a2a5e"], ["white on gradient end", "#ffffff", "#0f4590"], ["muted on gradient end", "#c6d6f0", "#0f4590"], ["footer link on deep blue", "#c6d6f0", "#0a2a5e"], ["hero heading gradient end", "#0f4590", "#e2edfb"], ["white on selected tab/chip", "#ffffff", "#0a2a5e"], ["ink on white chip", "#0a2a5e", "#ffffff"]],
  // new categories (citizen = rose, loan = olive) on their soft tiles and on white
  categories: [["rose on white", "#a3203f", "#ffffff"], ["rose on rose tint", "#a3203f", "#fdeaee"], ["olive on white", "#5b6a10", "#ffffff"], ["olive on olive tint", "#5b6a10", "#f1f5dc"], ["muted on olive tint", "#475672", "#f1f5dc"], ["muted on rose tint", "#475672", "#fdeaee"]],
  buttons: [["white on WhatsApp green", "#ffffff", "#1f5c40"], ["white on green hover", "#ffffff", "#17482f"], ["white on ink button", "#ffffff", "#141d30"], ["white on ink hover", "#ffffff", "#2b3956"], ["white on ink Call", "#ffffff", "#141d30"], ["chip selected", "#ffffff", "#141d30"]],
  // moving services bar fixed at the top: white glass (90% white, also over the ink call to action card), ink tag
  ticker: [["service name on bar", "#111522", "#ffffff"], ["second line on bar", "#5b6170", "#ffffff"], ["second line on bar over ink card", "#5b6170", "#e8e8ea"], ["tag text on ink pill", "#ffffff", "#141d30"], ["tag hover", "#ffffff", "#2b3956"]],
  // certificate cards: white paper, ink for the label, frame and signature; the cards behind show at 90%
  certs: [["text on paper", "#111522", "#ffffff"], ["muted on paper", "#5b6170", "#ffffff"], ["ink label on paper", "#1d2a47", "#ffffff"], ["ink label on light tile pill", "#1d2a47", "#eef1f6"], ["muted, card behind", "#6b717e", "#ffffff"], ["ink, card behind", "#343f59", "#ffffff"]],
  // ink cards: final call to action and the side card on About (#141d30), its promise rows (#1e2a42)
  dark: [["heading on ink", "#ffffff", "#141d30"], ["muted on ink", "#b9bfcb", "#141d30"], ["muted on ink row", "#b9bfcb", "#1e2a42"], ["gold tick on ink row", "#d8b765", "#1e2a42"]],
};
for (const [mode, list] of Object.entries(pairs)) for (const [name, fg, bg] of list) {
  const r = ratio(fg, bg);
  if (r < 4.5) errors.push(`contrast ${mode} ${name}: ${r.toFixed(2)}:1 (< 4.5)`);
  else notes.push(`contrast ${mode.padEnd(7)} ${name.padEnd(30)} ${r.toFixed(2)}:1`);
}

console.log(`Checked ${files.length} pages. Largest page ${(maxGz / 1024).toFixed(1)} KB gzipped (HTML incl. inline CSS).`);
console.log(notes.join("\n"));
if (errors.length) { console.log(`\n${errors.length} problem(s):\n` + errors.map((e) => "  ✗ " + e).join("\n")); process.exit(1); }
console.log("\nAll checks passed.");
