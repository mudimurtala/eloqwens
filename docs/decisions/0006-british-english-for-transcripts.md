# 0006: British English for transcripts, and a small role for preview

Date: 2026-12-30
Status: accepted

## Context

Amazon Transcribe in `eu-west-2` has no Nigerian English. It offers nine kinds: US, British, Irish, Scottish, Welsh, Indian, Australian, New Zealand and South African.

We ran four real phone recordings through British, South African and US English. The words, timings and average confidence were the same in all three. The one difference was a spelling: "travelled" or "traveled". All three misheard the speaker's name and some places.

Amplify's default "scoped" mode does not allow Transcribe. The only way to allow it is "full" mode, where the app can use everything its role allows.

## Decision

- Use British English, `en-GB`. It was as accurate as the others, and its spelling is the one taught in Nigerian schools.
- Use Transcribe's own storage for the result. Delete the job as soon as the result has been read. Each new job also clears our own finished jobs that are over an hour old.
- Work out all numbers in plain code, in `src/lib/measure.ts`. No AI is used for them.
- Run preview in full mode with its own small role, `eloqwens-preview-app`. Its policies are in `infra/app-role/`. To apply them again, run `infra/app-role/apply.sh eloqwens-media-a646005b`.

## What this means

- Transcribe keeps "um" and "uh", with their own timing, so we can count them. We have not yet seen "em", "ehm" or "er" in a transcript, so we do not know if they are kept.
- We do not count "like". Word timings cannot tell "I like rice" from "it was, like, big", and a wrong count would feel unfair.
- "You know" is counted, except after words such as "do" or "let". This is a simple rule, so it will sometimes be wrong.
- The results card says that names and places may be misheard. Custom words could help later.
- The role may also call Nova 2 Lite through the EU route, for the next step. See record 0004.
- In full mode, connecting an integration no longer gives the app any permission. Each new service must be added to `infra/app-role/permissions.json`.
- Production still uses its old role in scoped mode. It needs its own small role before this goes live there.
- If Transcribe adds Nigerian English, compare again.
