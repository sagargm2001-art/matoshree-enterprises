// Visit counter: the only server code of the Matoshree Enterprises site.
// Cloudflare serves every file in dist/ straight from its asset store; a request that matches no file and is not a page
// navigation reaches this Worker instead (page navigations get dist/404.html directly, see wrangler.jsonc):
//   POST /api/hit     src/app.js sends one per device per India day → counts that device once for the day
//   GET  /api/visits  the hidden footer counter (double-tap the © line) reads the totals
//   anything else     the normal 404 page from the asset store
// The numbers live in one Durable Object (SQLite storage, available on the Workers Free plan). No personal data is
// kept: a visitor is told apart for the day by a hash of IP + browser + a random device number, mixed with a random
// salt that is replaced, together with all of that day's hashes, when the next India day starts.

const DAY_MS = 864e5;
const IST_MS = 5.5 * 36e5;
const MAX_PER_IP = 40; // new visitors one IP address can add in a day (shared mobile IPs carry many real people)
// Crawlers, link previews and scripts, which should not count as visitors
const BOT = /bot|crawl|spider|slurp|scrape|headless|lighthouse|pagespeed|gtmetrix|facebookexternalhit|curl|wget|python|java\/|okhttp|go-http|axios|node-fetch|httpclient|postman/i;

/** India date ("2026-12-09") for a time in ms */
export const istDay = (ms = Date.now()) => new Date(ms + IST_MS).toISOString().slice(0, 10);

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" },
});

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const hash = async (...parts) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(parts.join("\u0000")))).slice(0, 32);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const counter = () => env.VISITS.get(env.VISITS.idFromName("site"));

    if (url.pathname === "/api/hit") {
      if (request.method !== "POST") return json({ error: "Use POST" }, 405);
      // Only the site's own pages may count (a browser always sends Origin with a POST)
      const origin = request.headers.get("Origin");
      if (!origin || new URL(origin).host !== url.host) return json({ error: "Forbidden" }, 403);
      const ua = request.headers.get("User-Agent") || "";
      if (!ua || BOT.test(ua)) return json({ counted: false });
      let device = "";
      try { device = String((await request.json()).id || "").slice(0, 64); } catch { /* no body: IP + browser only */ }
      const ip = request.headers.get("CF-Connecting-IP") || "";
      return counter().fetch("https://counter/hit", { method: "POST", body: JSON.stringify({ ip, who: `${ip}|${ua}|${device}` }) });
    }

    if (url.pathname === "/api/visits") {
      if (request.method !== "GET" && request.method !== "HEAD") return json({ error: "Use GET" }, 405);
      return counter().fetch("https://counter/visits");
    }

    return env.ASSETS.fetch(request);
  },
};

// Storage keys: total, since (first day), d:<day> (visitors that day), day + salt (the current India day and its salt),
// seen:<hash> (a visitor already counted today), ip:<hash> (new visitors from one IP today).
// blockConcurrencyWhile holds every other request back until one has finished reading and writing, so two visitors
// arriving together can never both read the same total and lose an increment (hashing is async, and would otherwise
// let a second request in between the read and the write).
export class VisitCounter {
  constructor(ctx) {
    this.ctx = ctx;
    this.storage = ctx.storage;
  }

  async fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/hit") {
      const input = await request.json();
      return this.ctx.blockConcurrencyWhile(() => this.hit(input));
    }
    if (pathname === "/visits") return this.ctx.blockConcurrencyWhile(() => this.visits());
    return json({ error: "Not found" }, 404);
  }

  async hit({ ip, who }) {
    const today = istDay();
    const salt = await this.startDay(today);
    const seenKey = "seen:" + await hash(salt, who);
    const ipKey = "ip:" + await hash(salt, ip);
    const got = await this.storage.get([seenKey, ipKey, "total", "d:" + today, "since"]);
    const fromIp = got.get(ipKey) || 0;
    if (got.has(seenKey) || fromIp >= MAX_PER_IP) return json({ counted: false });
    await this.storage.put({
      [seenKey]: 1,
      [ipKey]: fromIp + 1,
      total: (got.get("total") || 0) + 1,
      ["d:" + today]: (got.get("d:" + today) || 0) + 1,
      ...(got.has("since") ? {} : { since: today }),
    });
    return json({ counted: true });
  }

  async visits() {
    const today = istDay();
    await this.startDay(today);
    const yesterday = istDay(Date.now() - DAY_MS);
    const got = await this.storage.get(["total", "since", "d:" + today, "d:" + yesterday]);
    return json({
      total: got.get("total") || 0,
      today: got.get("d:" + today) || 0,
      yesterday: got.get("d:" + yesterday) || 0,
      since: got.get("since") || null,
    });
  }

  // On the first request of a new India day: forget yesterday's visitor hashes and salt, so nothing links days together.
  async startDay(today) {
    const cur = await this.storage.get(["day", "salt"]);
    if (cur.get("day") === today && cur.get("salt")) return cur.get("salt");
    for (const prefix of ["seen:", "ip:"]) {
      for (;;) {
        const keys = [...(await this.storage.list({ prefix, limit: 128 })).keys()];
        if (!keys.length) break;
        await this.storage.delete(keys);
      }
    }
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    await this.storage.put({ day: today, salt });
    return salt;
  }
}
