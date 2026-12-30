# Log

Newest first. Add a line for every finished step.

## 2026-12-30: Private storage and the upload link

- Created the private bucket `eloqwens-media-a646005b` in London and connected it to preview through Amplify's S3 integration. Its settings are in `infra/media-bucket/`.
- The app may only put, get and delete objects in it. Listing and everything else is refused.
- Added `POST /api/uploads`, which gives a one-time upload link that lasts 5 minutes. Uploads go to `guests/` for now.
- Tested on preview with a tiny file: it reached the bucket unchanged. A wrong type, a wrong size, a second upload and public reading were all refused.
- Wrote decision records 0004 (Nova 2 Lite) and 0005 (storage), and added the one `eu-west-1` exception to `AGENTS.md`.
- Confirmed that the app is on the free Basic plan.
- Typecheck, lint, tests and build pass. Deployed to preview only.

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
- Add a rate limit on `/api/uploads` before launch.
- Connect the media bucket to production before uploads go live there.
- Decide whether GitHub pushes should deploy by themselves. Today every deploy is run by hand.
- Add a social preview image. Links show text only for now.
- Make the font files smaller for slow connections. They are about 230 KB and 190 KB before compression.
- Pick a fallback font for ₦ before showing prices, because Onest does not have it.
- Move to ESLint 10 and TypeScript 7 when Next's lint rules support them.
