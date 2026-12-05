// Converts the banner originals in src/banners-src/*.{png,jpg,webp} into responsive WebP files using headless Chrome
// (no image libraries needed). Output: src/static/banners/<name>-<width>.webp + src/data/banners.json
// Usage: node tools/make-banners.mjs    (re-run whenever a banner in src/banners-src changes)
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
const PROFILE = join(tmpdir(), "tje-banners-chrome");

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SRC = join(ROOT, "src", "banners-src");
const OUT = join(ROOT, "src", "static", "banners");
const WIDTHS = [480, 800, 1200, 1600];
const QUALITY = 0.8;
const CHROME = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
  .find((p) => p && existsSync(p));
if (!CHROME) throw new Error("Chrome/Edge not found. Set CHROME_PATH.");

const TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
const files = readdirSync(SRC).filter((f) => TYPES[f.split(".").pop().toLowerCase()]);
if (!files.length) throw new Error(`No PNG, JPEG or WebP files in ${SRC}`); // never wipe the output for nothing
const page = `<!doctype html><meta charset="utf-8"><body><script>
(async () => {
  const files = ${JSON.stringify(files)}, widths = ${JSON.stringify(WIDTHS)}, out = {};
  for (const f of files) {
    const img = new Image(); img.src = "/src/" + encodeURIComponent(f); await img.decode();
    const W = img.naturalWidth, H = img.naturalHeight, variants = {};
    for (const w of widths.filter((x) => x < W).concat([W])) {
      // halve repeatedly first, then one final resize: sharper text than a single big downscale
      let cur = img, cw = W, ch = H;
      while (cw / 2 >= w) {
        const c = document.createElement("canvas"); c.width = Math.round(cw / 2); c.height = Math.round(ch / 2);
        const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(cur, 0, 0, c.width, c.height);
        cur = c; cw = c.width; ch = c.height;
      }
      const c = document.createElement("canvas"); c.width = w; c.height = Math.round(H * w / W);
      const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(cur, 0, 0, c.width, c.height);
      variants[w] = c.toDataURL("image/webp", ${QUALITY});
    }
    out[f] = { width: W, height: H, variants };
  }
  await fetch("/result", { method: "POST", body: JSON.stringify(out) });
  document.title = "done";
})().catch((e) => fetch("/result", { method: "POST", body: JSON.stringify({ error: String(e) }) }));
</script>`;

let resolveResult;
const result = new Promise((r) => { resolveResult = r; });
const server = createServer((req, res) => {
  if (req.method === "POST" && req.url === "/result") {
    const chunks = []; req.on("data", (c) => chunks.push(c));
    req.on("end", () => { res.end("ok"); resolveResult(JSON.parse(Buffer.concat(chunks).toString("utf8"))); });
    return;
  }
  if (req.url.startsWith("/src/")) {
    const f = join(SRC, decodeURIComponent(req.url.slice(5)));
    if (!f.startsWith(SRC) || !existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[f.split(".").pop().toLowerCase()] });
    return res.end(readFileSync(f));
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); res.end(page);
});
server.listen(0, "127.0.0.1", async () => {
  const { port } = server.address();
  const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--user-data-dir=${PROFILE}`, `http://127.0.0.1:${port}/`], { stdio: "ignore" });
  const timer = setTimeout(() => { console.error("Timed out"); chrome.kill(); process.exit(1); }, 180000);
  const data = await result;
  clearTimeout(timer); chrome.kill(); server.close();
  try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* Chrome may still hold it; harmless */ }
  if (data.error) throw new Error(data.error);
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
  const meta = {};
  for (const [file, d] of Object.entries(data)) {
    const name = file.replace(/\.\w+$/, "");
    meta[name] = { width: d.width, height: d.height, widths: [] };
    for (const [w, url] of Object.entries(d.variants)) {
      const buf = Buffer.from(url.split(",")[1], "base64");
      writeFileSync(join(OUT, `${name}-${w}.webp`), buf);
      meta[name].widths.push(Number(w));
      console.log(`${name}-${w}.webp  ${(buf.length / 1024).toFixed(0)} KB`);
    }
    meta[name].widths.sort((a, b) => a - b);
  }
  writeFileSync(join(ROOT, "src", "data", "banners.json"), JSON.stringify(meta, null, 2));
  console.log("Wrote src/data/banners.json");
});
