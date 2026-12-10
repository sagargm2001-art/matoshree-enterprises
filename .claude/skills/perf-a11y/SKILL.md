---
name: perf-a11y
description: Always-on performance, accessibility and SEO rules and the QA checklist. Use when building any page and before marking a stage done.
---
# Performance, accessibility, SEO

Budgets: see `.agents/workingrules.md` (profile may override).

## Performance
- Static by default (Astro). JS only as islands with `client:visible`/`client:idle`; never `client:load` without reason.
- Images via Astro assets: AVIF/WebP, responsive `widths`, explicit dimensions, lazy below the fold.
- ≤2 font families, self-hosted, subset, preload only the LCP font.
- No layout shift: reserve space for images, embeds, fonts (size-adjust fallbacks).
- Third-party embeds (maps, video) behind a click-to-load facade.
- CSS: Tailwind 4 purges automatically; no unused UI kits.

## Accessibility
- Landmarks: one `<h1>`, ordered headings, `<header> <nav> <main> <footer>`.
- Contrast AA (4.5:1 text, 3:1 large/UI). Visible focus styles. Tap targets ≥ 44px.
- All images have purposeful `alt` (empty for decorative). Forms: labels, error text, `autocomplete`.
- Keyboard: everything reachable and operable; skip link.
- `prefers-reduced-motion` respected; no flashing.
- `lang` attribute per page/language.

## SEO
- Unique `<title>` (≤60) and meta description (≤155) per page; canonical; Open Graph + Twitter image.
- JSON-LD: `LocalBusiness`/`LegalService`/`Organization` as fits; breadcrumbs on deep pages.
- `sitemap.xml` (@astrojs/sitemap), `robots.txt`, `hreflang` for multilingual.

## QA checklist (run before "done")
1. `npm run build`: zero errors/warnings worth noting
2. `npm run qa`: Lighthouse mobile budgets + axe: no serious/critical issues
3. `npm run shots`: 360 / 768 / 1440 screenshots, check overflow, overlap, cut text
4. Links: no 404s; tel:/wa.me links correct
5. Forms submit (or clearly stubbed with TODO)
