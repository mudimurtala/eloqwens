# 0003: Eleko and Onest, with one design tokens file

Date: 2026-12-27
Status: accepted

## Context

The name itself needs Ẹ and ẹ, and Nigerian names and words need letters such as ọ, ṣ, ɓ, ɗ, ƙ and ƴ, with tone marks. The look should also stay the same across every screen.

## Decision

- Eleko is for the logo and headings of 48px and up. Onest is for all other text.
- Both fonts are served from our own site, with their Open Font License files beside them in `src/fonts/`.
- `src/styles/tokens.css` is the only place that defines colours, fonts, spacing, radius and type sizes.

## What this means

- Tailwind's own colours, fonts, text sizes and radii are switched off, so only our tokens work.
- A test fails if a colour or font is hardcoded elsewhere. The site icon is the one exception, because an SVG icon cannot read the tokens.
- Onest has no ₦ sign, so prices will need a fallback font.
