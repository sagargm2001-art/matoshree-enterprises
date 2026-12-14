# AGENTS.md — Matoshree Enterprises website

For AI agents. Maintained by Sagar's agency factory (`sagargm2001-art/agency-factory`, client slug `matoshree-enterprises`). Humans: see `README.md`.

## About
Aaple Sarkar Seva Kendra / CSC facilitation centre in Parel, Mumbai: 60 government and legal document services (count comes from `src/data/services.json`). Goal: free document check on WhatsApp, then one visit. Languages: English, Marathi (Hindi spoken at the counter).

- Profile: `local-leadgen` · Modifiers: `multilingual-in` · Extra skill: `motion-subtle`
- Primary CTA: WhatsApp (pre-filled per service) · Secondary: Call

## Required reading before any change
1. `docs/decisions.md`: client-approved decisions. These win over everything, including the factory profile.
2. `README.md` §1: what the site does today (features must not regress).
3. `docs/concept-sunrise/`: the approved Sunrise Token concept (reference only; its data is stale, never copy facts from it).
4. Skills in `.claude/skills/`. Use them.

## Stack (keep it)
No framework, no dependencies. `node build.mjs` → `dist/` (36 pages); `node tools/check.mjs` must pass.
- Business facts live ONLY in `src/data/site.json` and `src/data/services.json`. Never hard-code a phone, address or hours.
- Global CSS: `src/styles.css` (inlined, hash-pinned by CSP). Page-specific CSS/JS: hashed assets via `asset()` in `build.mjs` (see the deck).
- Strict CSP: no inline scripts, no third-party requests on load, `script-src 'self'`.
- Every page works without JavaScript. Respect `prefers-reduced-motion`. AA contrast, 44px tap targets, works at 360px.

## Deploy (since 2026-12-12)
- **Production: Cloudflare Workers, project `matoshree-enterprises`, production branch `sunrise`.** Every push to `sunrise` goes LIVE (build `npm run build` = build + checks, deploy `npx wrangler deploy`, config `wrangler.jsonc`, static assets from `dist/`). Domain: matoshreeenterprises.in (being connected).
- So: never push to `sunrise` without the owner's go-ahead; work on a feature branch and merge when approved.
- Preview copy: `.github/workflows/preview-branch.yml` also publishes `sunrise` to `https://sagargm2001-art.github.io/matoshree-enterprises/sunrise/` (noindex).
- `main` holds the older design; it is NOT what Cloudflare deploys for this project. The hidden visit counter (`worker/index.js` + Durable Object in `wrangler.jsonc`) was brought to `sunrise` on 2026-12-14; never edit or remove its `migrations` entry.

## Screenshots (local)
`node build.mjs && node serve.mjs 4321 &` then use Python Playwright with `/usr/bin/google-chrome` to capture 360×800, 768×1024 and 1440×900.
