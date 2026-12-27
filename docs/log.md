# Log

Newest first. Add a line for every finished step.

## 2026-12-27: Foundations

- Moved the app from Vite to Next.js (App Router, TypeScript, Tailwind CSS) and pointed `amplify.jsonc` at Amplify's Next.js adapter.
- Added Eleko and Onest as self-hosted fonts with their licence files. Checked that Ẹ ẹ Ọ ọ Ṣ ṣ ɓ ɗ ƙ ƴ and tone marks render in both.
- Made `src/styles/tokens.css` the one design tokens file, with a test that guards it.
- Built the landing page and a "Coming very soon" page at `/try`.
- Wrote `AGENTS.md`, `CLAUDE.md` and decision records 0001 to 0003.
- Typecheck, lint, tests and build pass. The landing text is in the raw HTML, and both pages fit 360px with no sideways scrolling.
- Deployed to preview, then to production at https://eloqwens.amplify.app, and repeated the HTML and 360px checks on both.

## Open items

- Build the 60 second recording at `/try`, with a camera-off option.
- Confirm in the Amplify console that the app is on the free Basic plan.
- Decide whether GitHub pushes should deploy by themselves. Today every deploy is run by hand.
- Add a social preview image. Links show text only for now.
- Make the font files smaller for slow connections. They are about 230 KB and 190 KB before compression.
- Pick a fallback font for ₦ before showing prices, because Onest does not have it.
- Move to ESLint 10 and TypeScript 7 when Next's lint rules support them.
