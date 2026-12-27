# 0001: Next.js on Amplify Gen 3

Date: 2026-12-27
Status: accepted

## Context

The first hello page was a Vite app that drew its text with JavaScript. We want pages whose text is in the HTML, so they show early on slow phones and can be read by search engines and link previews.

## Decision

Use Next.js with the App Router, TypeScript and Tailwind CSS, hosted on the existing Amplify Gen 3 app `eloqwens` in `eu-west-2`. Amplify's Next.js adapter builds it.

## What this means

- Pages are rendered on the server by default.
- Server code can live in the same project when we need it.
- TypeScript stays on 6.0 until Next's lint rules support version 7.
