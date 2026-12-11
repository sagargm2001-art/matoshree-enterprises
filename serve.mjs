// Local preview that behaves like Cloudflare: clean URLs, _headers, _redirects, compression, 404.html, and the
// visit counter Worker on /api/… (worker/index.js, numbers kept in memory).
// Usage: node serve.mjs [port]           → http://localhost:4321
//        node serve.mjs 4322 --frames    → also allows framing + /__frame?src=/path&w=390&h=2400 (phone-width screenshots)
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, normalize } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import worker, { VisitCounter } from "./worker/index.js";

const DIST = join(fileURLToPath(new URL(".", import.meta.url)), "dist");
const PORT = Number(process.argv[2]) || 4321;
const FRAMES = process.argv.includes("--frames");

// /api/… runs the real Worker (worker/index.js). Its Durable Object gets an in-memory copy of the async storage API
// (get/put/delete/list), so the visit counter works locally; the numbers reset when this server stops.
const memoryStorage = () => {
  const m = new Map();
  return {
    async get(k) { return Array.isArray(k) ? new Map(k.filter((x) => m.has(x)).map((x) => [x, m.get(x)])) : m.get(k); },
    async put(k, v) { typeof k === "string" ? m.set(k, v) : Object.entries(k).forEach(([a, b]) => m.set(a, b)); },
    async delete(k) { (Array.isArray(k) ? k : [k]).forEach((x) => m.delete(x)); },
    async list({ prefix = "", limit = Infinity } = {}) { return new Map([...m].filter(([x]) => x.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1)).slice(0, limit)); },
  };
};
let lock = Promise.resolve(); // blockConcurrencyWhile: one read-and-write at a time, as in Cloudflare
const blockConcurrencyWhile = (fn) => { const run = lock.then(fn); lock = run.catch(() => {}); return run; };
const counterObject = new VisitCounter({ storage: memoryStorage(), blockConcurrencyWhile });
const workerEnv = {
  VISITS: { idFromName: (n) => n, get: () => ({ fetch: (u, init) => counterObject.fetch(new Request(u, init)) }) },
  ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
};
async function runWorker(req, res) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = new Headers(Object.entries(req.headers).filter(([, v]) => typeof v === "string"));
  headers.set("CF-Connecting-IP", req.socket.remoteAddress || "");
  const body = ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks);
  const out = await worker.fetch(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body }), workerEnv);
  res.writeHead(out.status, Object.fromEntries(out.headers));
  res.end(req.method === "HEAD" ? undefined : Buffer.from(await out.arrayBuffer()));
}
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };

// Re-read on every request so a rebuild never leaves a stale CSP style hash.
function loadConfig() {
  const rules = [];
  let cur = null;
  for (const line of readFileSync(join(DIST, "_headers"), "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (!/^\s/.test(line)) {
      const pattern = line.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
      cur = { re: new RegExp("^" + pattern + "$"), h: [] };
      rules.push(cur);
    } else {
      const i = line.indexOf(":");
      cur.h.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    }
  }
  const redirects = Object.fromEntries(readFileSync(join(DIST, "_redirects"), "utf8").split(/\r?\n/).filter(Boolean).map((l) => l.split(/\s+/)));
  return { rules, redirects };
}

const resolve = (p) => {
  const clean = normalize(decodeURIComponent(p)).replace(/^(\.\.[\\/])+/, "");
  for (const t of [clean, clean + ".html", join(clean, "index.html")]) {
    const f = join(DIST, t);
    if (f.startsWith(DIST) && existsSync(f) && statSync(f).isFile()) return f;
  }
  return null;
};

createServer((req, res) => {
  const { rules, redirects } = loadConfig();
  const url = new URL(req.url, "http://x");
  const p = url.pathname;
  if (FRAMES && p === "/__frame") {
    const w = Number(url.searchParams.get("w")) || 390, h = Number(url.searchParams.get("h")) || 2400, y = Number(url.searchParams.get("y")) || 0;
    const end = url.searchParams.get("y") === "end"; // y=end → show the bottom h px of the page (footer)
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(`<!doctype html><style>body{margin:0;overflow:hidden}iframe{border:0;width:${w}px;height:${h + y}px;display:block;margin-top:-${y}px}</style><iframe src="${encodeURI(url.searchParams.get("src") || "/")}"></iframe>${end ? `<script>const f=document.querySelector("iframe");f.onload=()=>{const H=f.contentDocument.documentElement.scrollHeight;f.style.height=H+"px";f.style.marginTop=-(H-${h})+"px"}</script>` : ""}`);
  }
  // Cloudflare sends a fetch() to a URL with no file to the Worker; page navigations get the 404 page instead
  if (p.startsWith("/api/") && req.headers["sec-fetch-mode"] !== "navigate") {
    return runWorker(req, res).catch((e) => { console.error(e); res.writeHead(500); res.end("Worker error"); });
  }
  if (redirects[p]) { res.writeHead(301, { Location: redirects[p] }); return res.end(); }
  if (p.endsWith(".html")) { res.writeHead(308, { Location: p.replace(/(index)?\.html$/, "") || "/" }); return res.end(); }
  if (p.length > 1 && p.endsWith("/")) { res.writeHead(308, { Location: p.slice(0, -1) }); return res.end(); }
  let file = resolve(p === "/" ? "/index.html" : p);
  let status = 200;
  if (!file) { file = join(DIST, "404.html"); status = 404; }
  let body = readFileSync(file);
  const headers = { "Content-Type": TYPES[extname(file)] || "application/octet-stream", Vary: "Accept-Encoding" };
  for (const r of rules) if (r.re.test(p)) for (const [k, v] of r.h) headers[k] = v;
  if (FRAMES) { delete headers["X-Frame-Options"]; headers["Content-Security-Policy"] = (headers["Content-Security-Policy"] || "").replace("frame-ancestors 'none'", "frame-ancestors *"); }
  if (!headers["Cache-Control"]) headers["Cache-Control"] = "public, max-age=0, must-revalidate";
  const ae = req.headers["accept-encoding"] || "";
  if (/text|javascript|xml|svg|json|manifest/.test(headers["Content-Type"])) {
    if (ae.includes("br")) { body = brotliCompressSync(body); headers["Content-Encoding"] = "br"; }
    else if (ae.includes("gzip")) { body = gzipSync(body); headers["Content-Encoding"] = "gzip"; }
  }
  res.writeHead(status, headers);
  res.end(req.method === "HEAD" ? undefined : body);
}).listen(PORT, () => console.log(`Preview: http://localhost:${PORT}${FRAMES ? "  (framing allowed, screenshots only)" : ""}`));
