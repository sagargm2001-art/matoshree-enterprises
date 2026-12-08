// Local preview that behaves like Cloudflare Pages: clean URLs, _headers, _redirects, compression, 404.html.
// Usage: node serve.mjs [port]           → http://localhost:4321
//        node serve.mjs 4322 --frames    → also allows framing + /__frame?src=/path&w=390&h=2400 (phone-width screenshots)
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, normalize } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const DIST = join(fileURLToPath(new URL(".", import.meta.url)), "dist");
const PORT = Number(process.argv[2]) || 4321;
const FRAMES = process.argv.includes("--frames");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };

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
