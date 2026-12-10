---
name: hero-build
description: Use when implementing a hero section (and header) from an art direction, and when extracting a design system from an approved hero.
---
# Hero build

The hero is the client's first impression and the seed of the whole design system. Build it as if the rest of the site will be derived from it, because it will be.

## Build
- Header + hero only. Real copy (from spec/copywriter), real or explicitly marked placeholder images.
- Put every value in `src/styles/tokens.css` first (colours by role, font families, type scale with `clamp()`, spacing scale, radii, durations/easings). Components reference tokens only.
- Type: display size via `clamp()`; tight leading for display (1.0–1.1), 1.5–1.7 for body; max line length ~65ch.
- The LCP element (headline or hero image) must render without JS. Hero image: `<Image>`/`<Picture>` with AVIF/WebP, width/height, `fetchpriority="high"`, no lazy.
- Fonts: preload the display face only; `font-display: swap`; subset.
- Primary CTA visible without scrolling at 360×640. On mobile, consider the sticky action bar (profile decides).
- Motion: one meaningful entrance at most; `@media (prefers-reduced-motion: reduce)` disables it.

## Extract (after approval)
Write `docs/design-system.md` with: palette roles + hex + contrast pairs, type families + scale steps, spacing scale, radii, shadows (if any), motion durations/easings + rules, component rules seen in the hero (buttons, links, header). `tokens.css` is the single source; delete any hard-coded value found in the hero.
