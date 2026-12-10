---
name: three-scene
description: Use when a site includes three.js / WebGL: scene setup, loading, performance, fallbacks and accessibility.
---
# three.js scene

- **Loading**: the canvas is an island loaded `client:visible` (or after LCP). A static poster image renders first and is the LCP element. Dynamic `import('three')`.
- **Assets**: glTF/GLB only. Compress geometry (Draco or Meshopt) and textures (KTX2/Basis); total 3D payload ≤ 3 MB (profile may set lower). Use `gltf-transform` to optimise.
- **Renderer**: `setPixelRatio(Math.min(devicePixelRatio, 2))`; antialias only if needed; tone mapping + sRGB output set explicitly.
- **Loop**: render on demand when static; pause when off-screen (IntersectionObserver) or tab hidden (`visibilitychange`). Dispose geometries/materials/textures on teardown.
- **Mobile**: lower poly LOD + smaller textures under a width/`deviceMemory` check; target ≥ 45 fps on a mid-range Android; reduce effects (no heavy post-processing) on mobile.
- **Fallbacks**: no WebGL → poster; `prefers-reduced-motion` → static frame, no auto-rotation or scroll-driven camera.
- **A11y**: canvas is decorative (`aria-hidden="true"`) unless interactive; all meaning also in HTML text. Never put essential text only inside the canvas.
- **Scroll stories**: GSAP ScrollTrigger scrubbing the camera/timeline; always allow normal scrolling (no hijack); provide section anchors.
- R3F (`@react-three/fiber` + `drei`) is fine when the team prefers React; otherwise vanilla three in an Astro island keeps bundles smaller.
