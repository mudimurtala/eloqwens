# 0005: Private storage for recordings

Date: 2026-12-30
Status: accepted

## Context

Recordings are personal, and can be bigger than the 6 MB a request to our server may carry. Amplify Gen 3 has no storage of its own. It can connect an S3 bucket that already exists.

## Decision

Keep recordings in one private S3 bucket in `eu-west-2`, `eloqwens-media-a646005b`, connected through Amplify's S3 integration `eloqwens_media`. Phones upload straight to it with a link from `POST /api/uploads`.

- **Private:** all public access is blocked, files are encrypted, and plain HTTP is refused.
- **Folders:** `guests/` files expire after 1 day. `attempts/` files are kept.
- **Permissions:** the app may put, get and delete objects. Delete is there so that "Delete my recordings" really deletes them. Amplify's integration also allows listing, so the bucket policy refuses the app's roles everything except those three.
- **Links:** each lasts 5 minutes. The server picks a random file name. The file type and exact size are signed into the link, and it cannot replace a file that exists, so it works once.
- **Limits:** WebM and MP4, video or audio, up to 25 MB.

The settings are in `infra/media-bucket/`. To apply them again, run `infra/media-bucket/apply.sh eloqwens-media-a646005b`. The script never deletes anything.

## What this means

- S3 clears expired files in a daily sweep, so a guest recording can last up to about 2 days. Do not promise exactly 24 hours.
- The bucket keeps no old versions, so a deleted recording is gone for good.
- If Amplify ever gives an environment a new role, update `policy.json` and run the script again.
- Preview is connected. Production must be connected and deployed before uploads work there.
- Anyone can ask for a link until sign-in exists. Add a rate limit before launch.
