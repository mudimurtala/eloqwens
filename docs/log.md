# Log

Newest first. Add a line for every finished step.

## 2026-12-30: Transcripts and measurements

- After a recording is saved, `/try` shows "Listening to you..." and then a results card with the words, speaking time, pace, long pauses and filler words.
- Added `POST /api/transcripts`, which starts an Amazon Transcribe job in London, and `GET /api/transcripts/[id]`, which the page asks every 3 seconds. The job is deleted as soon as its result is read. Finished jobs that nobody read are cleared after an hour, when the next job starts.
- If it fails, "Try again" uses the saved file. It does not record or upload again.
- The numbers come from plain code in `src/lib/measure.ts`. "like" is not counted, because a wrong count would feel unfair.
- Chose British English after comparing three settings on four real recordings. See decision record 0006.
- Gave preview its own small role, `eloqwens-preview-app`, in `infra/app-role/`. Production is unchanged.
- Added a line about turning words into text to the consent screen.
- Time for a 60 second clip: Transcribe took either about 2 or about 11 seconds, whatever the length. In 8 browser test runs on preview, the results came about 4 seconds after sending. Two 16 second clips took about 14 seconds, so expect 4 to 14 seconds.
- The preview browser test now speaks with a computer voice, `e2e/speech.wav`, and goes through to the results card. It also checks that the job is gone from Transcribe.
- Typecheck, lint, tests and build pass. Deployed to preview only.
- Phone test passed on Android Chrome: video and voice only, with results in about 10 seconds. Pace, pauses and fillers ("um", "uh", "you know") were counted correctly, and "Try again" worked after airplane mode.
- On that phone, a 56 second voice only recording was 445 KB.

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

## Next step

Step 12: Nova body language and kind written feedback, plus a redesign: one single waiting screen (Sending, Listening, Writing your feedback) instead of two waits, and a more beautiful, engaging results page (headline with what went well, 2x2 number tiles with plain meanings, a pause timeline across the clip, transcript with fillers gently highlighted, replay of the recording, one thing to try next card). Also count mm and hmm as fillers.

## Open items

- Test on an iPhone with Safari before launch.
- Add a rate limit on `/api/uploads` and `/api/transcripts` before launch. Each transcript costs money.
- Connect the media bucket to production before uploads go live there.
- Opt out of AWS AI services using our content (AI opt-out policy) before launch.
- Give production its own small role before it goes live.
- When the database is added, give `eloqwens-preview-app` database permission.
- Idea: let users add their own name and places as Transcribe custom words, so names are heard correctly.
- Decide whether GitHub pushes should deploy by themselves. Today every deploy is run by hand.
- Add a social preview image. Links show text only for now.
- Make the font files smaller for slow connections. They are about 230 KB and 190 KB before compression.
- Pick a fallback font for ₦ before showing prices, because Onest does not have it.
- Move to ESLint 10 and TypeScript 7 when Next's lint rules support them.
