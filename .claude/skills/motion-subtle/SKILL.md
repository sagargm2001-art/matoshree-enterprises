---
name: motion-subtle
description: Use for tasteful, purposeful motion on non-3D sites: view transitions, CSS scroll-driven animation, micro-interactions.
---
# Motion (subtle)

- Every animation has a job: orient (page transitions), focus (one entrance), feedback (hover/press/state). If it has no job, cut it.
- Prefer CSS: Astro View Transitions (`<ClientRouter />`) for page changes, `animation-timeline: view()` for scroll reveals (with a no-animation fallback), transitions for hover.
- Durations 150–400ms; one or two easings as tokens (`--ease-out`, `--ease-in-out`).
- Animate `transform` and `opacity` only. No layout-triggering properties.
- Max one scroll-reveal style per page; most content simply present.
- `@media (prefers-reduced-motion: reduce)`: disable non-essential motion.
- GSAP only when CSS can't express it (complex timelines); load it as an island.
