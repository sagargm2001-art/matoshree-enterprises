---
name: motion-heavy
description: Use when motion is central to the experience (immersive/3D profiles): choreographed timelines, scroll-driven storytelling with GSAP.
---
# Motion (heavy)

- Choreograph, don't sprinkle: write the motion storyboard first (per section: trigger, what moves, duration, easing, end state).
- GSAP + ScrollTrigger for scroll-scrubbed timelines; `gsap.matchMedia()` to give mobile and reduced-motion their own (simpler) timelines.
- Keep text readable: never animate body text in a way that delays reading; headline reveals ≤ 800ms.
- Use `transform`/`opacity`, `will-change` only during animation; avoid animating filters/box-shadows at scale.
- Every pinned section must be escapable with normal scroll speed; no momentum hijacking.
- Budget: frame time < 16ms on desktop, test on a throttled mobile profile.
