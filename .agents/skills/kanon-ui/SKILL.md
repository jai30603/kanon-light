---
name: kanon-ui
description: >
  Use for any UI, layout, styling, component or page work in Kanon Light.
  Enforces the design tokens, dark-first look, shared components, and
  accessibility and responsive checks.
---

# Kanon Light UI rules

## Look

- Dark-first. Mint accent #2EF2A8 is for primary actions, focus and active
  states only. It is not a background wash or decoration.
- Use design tokens only. No raw hex, no arbitrary px colors, no new fonts.
  If a token is missing, propose it in the report instead of inventing it.
- Content is the hero: posters, titles, verdicts. Chrome stays quiet.
- Verdict tiers (Skip, Decent, Recommended, Masterpiece) keep one consistent
  color and label treatment everywhere. Never rely on color alone.

## Structure

- Reuse shared components. Anime/manga/manhwa/novel items use the shared
  poster card, which must have a no-image fallback (title initials on a token
  surface). Do not fork card markup per page.
- One page shell for spacing, max width and headings. No per-page padding hacks.
- A page needs: a clear title, one primary action, and designed empty, loading
  and error states.

## Honesty and constraints

- No cover art, logos or character art that we do not have rights to.
- No image or video uploads. No production AI features.
- Every new feature has an admin switch, default OFF.
- Never name another person on a Taste Card.

## Accessibility and responsive (checked, not assumed)

- Text contrast at least 4.5:1, large text 3:1. Visible focus ring on every
  interactive element. Tap targets at least 44px on mobile.
- Keyboard reachable, semantic elements (button, a, nav, main, h1-h3 in order),
  alt text or aria-label where there is no visible text.
- Check layouts at 375px, 768px and 1280px. No horizontal page scroll, no
  overlapping or truncated critical text.
- Respect prefers-reduced-motion. Keep animation subtle.
- Print views (certificates) hide navigation with print:hidden.

## Before reporting done

- State which breakpoints and states you actually looked at, and which you did
  not. Do not claim a visual check you did not make.
- List any raw color, new component or token you introduced, as a deviation.
