# Log

Newest first. Add a line for every finished step.

## 2026-12-30: The recording screen

- Built the guest flow at `/try`: consent, record, review, send and saved. Video is the default, and voice only is offered from the first screen.
- Recording stops by itself at 60 seconds and needs at least 5. The camera closes as soon as recording ends or the page is left.
- A failed upload keeps the recording, so "Try again" does not record again.
- Added help for a blocked, missing or busy camera or microphone, for browsers that cannot record, and for links opened inside WhatsApp.
- Added Playwright browser tests with a fake camera and microphone: `npm run test:e2e`. Set `E2E_URL` to the preview address to send real files and check them in the bucket.
- Video and voice recordings from the browser test reached the bucket on preview with the right size and type. Every screen fits 360px with no sideways scrolling.
- Typecheck, lint, tests and build pass. Deployed to preview only.
- Phone test passed on Android Chrome: consent, video and voice only, the 60 second stop, play back, "Record again", "Send" with progress, and "Try again" after airplane mode. The camera light was off after sending, and the link opened from WhatsApp worked.
- On that phone, a 60 second video was 4.8 MB and a voice only recording was 475 KB.
- Play back stays as it is, not mirrored. Only the live view is mirrored.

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

- Test on an iPhone with Safari before launch.
- Add a rate limit on `/api/uploads` before launch.
- Connect the media bucket to production before uploads go live there.
- Decide whether GitHub pushes should deploy by themselves. Today every deploy is run by hand.
- Add a social preview image. Links show text only for now.
- Make the font files smaller for slow connections. They are about 230 KB and 190 KB before compression.
- Pick a fallback font for ₦ before showing prices, because Onest does not have it.
- Move to ESLint 10 and TypeScript 7 when Next's lint rules support them.
