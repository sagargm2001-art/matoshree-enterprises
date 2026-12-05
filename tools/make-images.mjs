// Renders og.png (WhatsApp/Facebook link preview), app icons and favicon.ico with headless Chrome.
// Uses the Aaple Sarkar / Maha e-Seva Kendra logo from src/brand (run tools/make-logo.mjs first).
// Usage: node tools/make-images.mjs   → writes src/static/*  (re-run only when branding changes)
import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, "src", "static");
const site = JSON.parse(readFileSync(join(ROOT, "src/data/site.json"), "utf8"));
const count = JSON.parse(readFileSync(join(ROOT, "src/data/services.json"), "utf8")).length;
mkdirSync(OUT, { recursive: true });

const CHROME = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
  .find((p) => p && existsSync(p));
if (!CHROME) throw new Error("Chrome/Edge not found. Set CHROME_PATH.");

const tmp = join(tmpdir(), "tje-images");
mkdirSync(tmp, { recursive: true });
const font = `'Segoe UI',system-ui,'Nirmala UI','Noto Sans Devanagari',sans-serif`;
const dataUri = (f) => {
  const p = join(ROOT, "src", "brand", f);
  if (!existsSync(p)) throw new Error(`${p} missing: run node tools/make-logo.mjs first`);
  return "data:image/png;base64," + readFileSync(p).toString("base64");
};
const LOGO = dataUri("logo.png");       // full logo, 543×352
const MARK = dataUri("logo-mark.png");  // the tricolour "e" only

function shot(name, w, h, body, transparent = false) {
  const html = join(tmp, name + ".html");
  writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}body{font-family:${font}}</style>${body}`);
  const png = join(OUT, name + ".png");
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
    ...(transparent ? ["--default-background-color=00000000"] : []),
    `--window-size=${w},${h}`, `--screenshot=${png}`, pathToFileURL(html).href], { stdio: "ignore" });
  return png;
}

// App icons: the full logo on white. Favicon: just the "e" symbol on a white tile (the full logo is unreadable at 16–48px).
const appIcon = (size) => `<div style="width:${size}px;height:${size}px;background:#fff;display:grid;place-items:center"><img src="${LOGO}" style="width:${Math.round(size * 0.84)}px;height:auto;display:block"></div>`;
const favTile = (size) => `<div style="width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.22)}px;background:#fff;display:grid;place-items:center"><img src="${MARK}" style="height:${Math.round(size * 0.86)}px;width:auto;display:block"></div>`;

shot("og", 1200, 630, `
<div style="position:relative;width:1200px;height:630px;background:#12306b;color:#fff;overflow:hidden;box-sizing:border-box;padding:72px 80px"><div style="position:absolute;left:0;right:0;top:0;height:10px;background:linear-gradient(90deg,#ff9933 0 33.4%,#fff 33.4% 66.6%,#138808 66.6%)"></div>
  <div style="position:absolute;right:-160px;top:-160px;width:620px;height:620px;border-radius:50%;background:radial-gradient(circle,#f26f2166,transparent 70%)"></div>
  <div style="position:absolute;inset:0;background-image:radial-gradient(#ffffff22 1.5px,transparent 1.5px);background-size:28px 28px;opacity:.6"></div>
  <div style="position:relative;display:flex;align-items:center;gap:22px">
    <div style="background:#fff;border-radius:20px;padding:12px 18px;box-shadow:0 8px 24px #0004"><img src="${LOGO}" style="height:104px;width:auto;display:block"></div>
    <div><div style="font:750 40px/1.1 ${font}">${site.name}</div><div style="font:500 24px/1.4 ${font};opacity:.8">${site.descriptor}, Mumbai</div></div>
  </div>
  <div style="position:relative;margin-top:52px;font:780 60px/1.08 ${font};letter-spacing:-.02em;max-width:900px">Government certificates and documents, handled properly.</div>
  <div style="position:relative;margin-top:22px;font:500 28px/1.4 ${font};opacity:.85">सरकारी प्रमाणपत्रे · परवाने · कायदेशीर कागदपत्रे</div>
  <div style="position:absolute;left:80px;bottom:64px;display:flex;gap:16px">
    <div style="background:#fff;color:#12306b;border-radius:16px;padding:16px 26px;font:700 28px/1 ${font}">Call / WhatsApp ${site.phoneDisplay}</div>
    <div style="border:2px solid #ffffff66;border-radius:16px;padding:14px 24px;font:600 26px/1 ${font}">${count} services${site.since ? ` · since ${site.since}` : ` · ${site.address.locality}, ${site.address.city}`}</div>
  </div>
</div>`);

shot("icon-512", 512, 512, appIcon(512));
shot("icon-192", 192, 192, appIcon(192));
shot("apple-touch-icon", 180, 180, appIcon(180));

// favicon.ico = ICO container holding 16, 32 and 48 px PNGs of the "e" symbol
const favs = [16, 32, 48].map((n) => { const f = shot(`favicon-${n}`, n, n, favTile(n), true); const b = readFileSync(f); rmSync(f); return [n, b]; });
const dir = Buffer.alloc(6 + 16 * favs.length);
dir.writeUInt16LE(0, 0); dir.writeUInt16LE(1, 2); dir.writeUInt16LE(favs.length, 4);
let offset = dir.length;
favs.forEach(([n, b], i) => {
  const e = 6 + 16 * i;
  dir.writeUInt8(n, e); dir.writeUInt8(n, e + 1); dir.writeUInt8(0, e + 2); dir.writeUInt8(0, e + 3);
  dir.writeUInt16LE(1, e + 4); dir.writeUInt16LE(32, e + 6); dir.writeUInt32LE(b.length, e + 8); dir.writeUInt32LE(offset, e + 12);
  offset += b.length;
});
writeFileSync(join(OUT, "favicon.ico"), Buffer.concat([dir, ...favs.map(([, b]) => b)]));
rmSync(tmp, { recursive: true, force: true });
console.log("Images written to src/static/");
