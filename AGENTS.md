# Rules for working on Ẹloqwẹns

Ẹloqwẹns (plain spelling: eloqwens) helps people practise speaking without fear.
These rules apply to every person and agent who changes this repo.

## AWS

- Use the aws-amplify skill for anything Amplify.
- Use region `eu-west-2` and profile `hackathon` only. Never touch other regions, apps or services.
- One exception: the only allowed use of `eu-west-1` is Bedrock runtime calls to `eu.amazon.nova-2-lite-v1:0`. Nothing is ever created there. See `docs/decisions/0004-nova-2-lite-through-the-eu-route.md`.
- Ask before deleting anything.
- Deploy to preview first, then production. Ask before every production deploy.

## Design

- Mobile first. Check every screen at 360px, with no sideways scrolling.
- Use only the design tokens file, `src/styles/tokens.css`, for colours, fonts, spacing, radius and type sizes.
- Use Eleko only for the logo and headings of 48px and up. Use Onest for all other text, at 16px or larger for reading.

## Feedback to speakers

- Feedback is always kind and structured.
- Never mention accent or looks.
- Never mock or compare.

## Code

- Plan before code. Make one change at a time.
- No secrets in code or in the repo.
- Before any deploy, all of these must pass: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

## Writing

- Copy is plain, warm and short, with no long dashes.
- Log every finished step in `docs/log.md`.
- Record big choices in `docs/decisions/`.
