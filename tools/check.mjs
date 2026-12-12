// Pre-launch checks on dist/: SEO tags, headings, accessible names, JSON-LD, inline styles, weight, contrast.
// Usage: node tools/check.mjs   (run after node build.mjs). Exits 1 on errors.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const DIST = join(ROOT, "dist");
const SITE_URL = JSON.parse(readFileSync(join(ROOT, "src/data/site.json"), "utf8")).url;
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".html") && files.push(p); } })(DIST);

const errors = [], notes = [];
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
  if (rel !== "404.html" && !h.includes(`<link rel="canonical" href="${SITE_URL}`)) err("missing canonical");
  const h1 = (h.match(/<h1[\s>]/g) || []).length; if (h1 !== 1) err(`${h1} <h1> elements`);
  if (/ style="/.test(h.replace(/<svg class="sprite"[^>]*>/, ""))) err("inline style attribute (blocked by CSP)");
  // Language: every page is built in English (/…) and Marathi (/mr/…): the right <html lang>, hreflang alternates, a switch link
  const isMr = rel === "mr.html" || rel.startsWith("mr/");
  if (!h.includes(`<html lang="${isMr ? "mr-IN" : "en-IN"}">`)) err(`missing lang (expected ${isMr ? "mr-IN" : "en-IN"})`);
  if (rel !== "404.html") {
    const alt = (code) => (h.match(new RegExp(`<link rel="alternate" hreflang="${code}" href="([^"]+)"`)) || [])[1];
    for (const code of ["en-IN", "mr-IN", "x-default"]) if (!alt(code)) err(`missing hreflang ${code}`);
    if (alt("x-default") && alt("x-default") !== alt("en-IN")) err("x-default is not the English URL");
    if (alt("mr-IN") && !alt("mr-IN").startsWith(SITE_URL + "/mr")) err("hreflang mr-IN does not point to /mr");
    if (!new RegExp(`og:locale" content="${isMr ? "mr_IN" : "en_IN"}"`).test(h)) err("wrong og:locale");
    const own = h.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    if (own && own !== alt(isMr ? "mr-IN" : "en-IN")) err("canonical differs from this page's own hreflang URL");
  }
  if (!/<nav class="(lang|sh-lang)" aria-label="[^"]+">[\s\S]*?<a href="[^"]+" lang="(en|mr)" hreflang="(en|mr)-IN"/.test(h)) err("missing language switch link");
  if (isMr && !/[\u0900-\u097F]/.test(strip((h.match(/<h1[\s>][\s\S]*?<\/h1>/) || [""])[0]))) err("Marathi page with a non-Devanagari <h1>");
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
  maxGz = Math.max(maxGz, gzipSync(h).length);
}

// WCAG contrast for the colour pairs the CSS actually uses
const lum = (hex) => { const c = hex.match(/\w\w/g).map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const pairs = {
  // Sunrise Token palette. cream #fff4e4, cream-2 #ffe9cc, paper #fff8ec, marigold-soft #ffecc2, ink #1d130c, muted #6b4f3a
  page: [["ink on cream", "#1d130c", "#fff4e4"], ["ink on cream-2", "#1d130c", "#ffe9cc"], ["brown on cream", "#4a3628", "#fff4e4"], ["brown on paper", "#4a3628", "#fff8ec"], ["muted on cream", "#6b4f3a", "#fff4e4"], ["muted on cream-2", "#6b4f3a", "#ffe9cc"], ["muted on paper", "#6b4f3a", "#fff8ec"], ["muted on white", "#6b4f3a", "#ffffff"], ["muted on checked doc", "#6b4f3a", "#ffecc2"], ["saffron text on cream", "#a83a05", "#fff4e4"], ["saffron text on cream-2", "#a83a05", "#ffe9cc"], ["saffron text on paper", "#a83a05", "#fff8ec"], ["ink on marigold-soft", "#1d130c", "#ffecc2"], ["ink on marigold sticker", "#1d130c", "#ffb627"], ["error text", "#b42318", "#fff4e4"], ["error text on white", "#b42318", "#ffffff"], ["cream on ink (tabs, nav)", "#fff4e4", "#1d130c"], ["marigold on ink (M tile)", "#ffb627", "#1d130c"], ["pale on ink (tab small)", "#ecd9c0", "#1d130c"], ["white on WhatsApp green (all WhatsApp buttons)", "#ffffff", "#15803d"]],
  // service-token stubs and category text: white on the stub, category text on paper / white
  category: [["white on cert stub", "#ffffff", "#b8430a"], ["white on biz stub", "#ffffff", "#0a6b4f"], ["white on legal stub", "#ffffff", "#5b3bd1"], ["white on id stub", "#ffffff", "#155aa8"], ["white on other stub", "#ffffff", "#b5204f"], ["white on citizen stub", "#ffffff", "#8a5a00"], ["white on loan stub", "#ffffff", "#566610"], ["citizen text on paper", "#8a5a00", "#fff8ec"], ["loan text on paper", "#566610", "#fff8ec"], ["cert text on paper", "#b8430a", "#fff8ec"], ["biz text on paper", "#0a6b4f", "#fff8ec"], ["legal text on paper", "#5b3bd1", "#fff8ec"], ["id text on paper", "#155aa8", "#fff8ec"], ["other text on paper", "#b5204f", "#fff8ec"]],
  buttons: [["cream on ink", "#fff4e4", "#1d130c"], ["ink on saffron (WhatsApp / CTA)", "#1d130c", "#f25c12"], ["ink on marigold", "#1d130c", "#ffb627"], ["ink on paper (ghost)", "#1d130c", "#fff8ec"], ["ink on pink", "#1d130c", "#ff5c8a"], ["ink on WhatsApp green (fab)", "#1d130c", "#25d366"], ["marigold on ink (call fab)", "#ffb627", "#1d130c"]],
  topbar: [["cream on ink", "#fff4e4", "#1d130c"], ["marigold on ink", "#ffb627", "#1d130c"]],
  footer: [["footer text", "#ecdcc6", "#1d130c"], ["footer headings", "#ffb627", "#1d130c"], ["footer note", "#dcc9b0", "#1d130c"], ["footer links", "#fff4e4", "#1d130c"]],
  // service card deck (home): text on the paper card, worst case = the marigold-soft fact chips
  deck: [["card name ink on paper", "#1d130c", "#fff8ec"], ["card summary on paper", "#4a3628", "#fff8ec"], ["card muted on paper", "#6b4f3a", "#fff8ec"], ["fact label on chip", "#6b4f3a", "#ffecc2"], ["Marathi name (cert)", "#b8430a", "#fff8ec"], ["Marathi name (biz)", "#0a6b4f", "#fff8ec"], ["Marathi name (legal)", "#5b3bd1", "#fff8ec"], ["Marathi name (id)", "#155aa8", "#fff8ec"], ["Marathi name (other)", "#b5204f", "#fff8ec"], ["swipe hint", "#fff4e4", "#1d130c"], ["chip count on pressed chip", "#1d130c", "#f25c12"], ["chip count on cream-2", "#1d130c", "#ffe9cc"]],
  // stat cards: paper on a saffron band. The band's text is ink; rays lighten it, so saffron is the worst case.
  stats: [["stats heading on saffron", "#1d130c", "#f25c12"], ["stat label on paper", "#1d130c", "#fff8ec"], ["stat Marathi label on paper", "#6b4f3a", "#fff8ec"]],
};
for (const [mode, list] of Object.entries(pairs)) for (const [name, fg, bg] of list) {
  const r = ratio(fg, bg);
  if (r < 4.5) errors.push(`contrast ${mode} ${name}: ${r.toFixed(2)}:1 (< 4.5)`);
  else notes.push(`contrast ${mode.padEnd(7)} ${name.padEnd(30)} ${r.toFixed(2)}:1`);
}

// Sitemap: every page in both languages, each with hreflang alternates
const sm = readFileSync(join(DIST, "sitemap.xml"), "utf8");
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const enLocs = locs.filter((u) => !u.startsWith(SITE_URL + "/mr")), mrLocs = locs.filter((u) => u.startsWith(SITE_URL + "/mr"));
if (enLocs.length !== mrLocs.length) errors.push(`sitemap: ${enLocs.length} English URLs but ${mrLocs.length} Marathi ones`);
if (!sm.includes('hreflang="x-default"')) errors.push("sitemap: no x-default alternates");
const have = new Set(files.map((f) => relative(DIST, f).replace(/\\/g, "/")));
for (const u of mrLocs) { const p = u.slice(SITE_URL.length) || "/"; const f = p === "/mr" ? "mr.html" : p.slice(1) + ".html"; if (!have.has(f)) errors.push(`sitemap: ${u} has no file ${f}`); }

console.log(`Checked ${files.length} pages. Largest page ${(maxGz / 1024).toFixed(1)} KB gzipped (HTML incl. inline CSS).`);
console.log(notes.join("\n"));
if (errors.length) { console.log(`\n${errors.length} problem(s):\n` + errors.map((e) => "  ✗ " + e).join("\n")); process.exit(1); }
console.log("\nAll checks passed.");
