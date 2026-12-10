---
name: fluid-layout
description: Use when building responsive layouts and type: fluid type/space scales with clamp(), container queries, intrinsic grids. Mobile-first from 360px.
---
# Fluid layout

- **Fluid type scale**: define steps as `clamp(min, preferred-vw-based, max)` tokens (`--step--1 … --step-5`), min tuned for 360px, max for 1440px. Never set font sizes per breakpoint.
- **Fluid space scale**: `--space-3xs … --space-3xl` the same way; section padding uses the big steps.
- **Intrinsic grids** before breakpoints: `grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr))`.
- **Container queries** for components that live in different widths (`@container`), media queries only for page-level layout.
- Content width: `min(100% - 2*var(--gutter), 72rem)`; prose `max-width: 65ch`.
- Use logical properties (`margin-inline`, `padding-block`).
- Test at 360, 390, 768, 1024, 1440. No horizontal scroll ever.
