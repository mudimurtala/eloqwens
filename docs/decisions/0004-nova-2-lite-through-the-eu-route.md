# 0004: Nova 2 Lite through the EU route, called from eu-west-1

Date: 2026-12-30
Status: accepted

## Context

We want feedback on body language from a recording. Our AWS account refuses every Bedrock call made in `eu-west-2`. The same calls work in `eu-west-1`. When we tried Nova in Yoruba, it got a simple greeting wrong.

## Decision

Use Amazon Nova 2 Lite, model id `eu.amazon.nova-2-lite-v1:0`, through the EU route. Call it from `eu-west-1`.

- Nova looks at body language only.
- Feedback text is in English.
- The app, storage, database and Transcribe stay in `eu-west-2`.

## What this means

- `AGENTS.md` has one exception to the London only rule: Bedrock runtime calls to this model. Nothing is ever created in `eu-west-1`.
- Recordings sent to Nova leave London to be processed, and the EU route may use other EU regions. Our privacy wording must say so.
- Feedback in Yoruba waits until a model gets it right.
- If Bedrock starts working for us in `eu-west-2`, look at this again.
- The feedback step is not built yet. This record guides it.
