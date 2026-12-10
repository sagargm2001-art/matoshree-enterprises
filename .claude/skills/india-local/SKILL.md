---
name: india-local
description: Use for sites whose audience is in Maharashtra/India: Marathi/Hindi/English i18n, Devanagari typography, local trust cues and conventions.
---
# India local

- **i18n**: Astro i18n routing (`/mr/`, `/hi/`, `/en/`), default language per spec. Header language switch with native labels (मराठी · हिंदी · English). `lang` + `hreflang` set.
- **Devanagari type**: pick a family that has both Latin and Devanagari, or pair deliberately (e.g. Mukta, Noto Sans/Serif Devanagari, Tiro Devanagari Marathi, Baloo 2 for friendly). Devanagari needs ~10–15% larger size and more line-height (1.6–1.8) for the same visual weight. Check matras aren't clipped (line-height, overflow).
- **Copy**: native phrasing, not literal translation. Keep official scheme/service names exactly. Numbers: Indian grouping (1,00,000) and ₹ symbol.
- **Trust cues**: physical address with landmark, phone/WhatsApp prominent, "authorised centre" type facts only if verifiable.
- **Connectivity**: many visitors are on mid-range Android over mobile data, so budgets matter more, not less.
- **Colour**: avoid cliché tricolour unless the brand is literally civic; saffron/indigo/green can be used as considered accents.
