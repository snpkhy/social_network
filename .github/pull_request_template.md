## Summary

<!-- What this PR does and why, in 1–3 sentences. Link the issue if there is one: "Closes #123". -->

## Changes

<!-- Key behavior changes and decisions (with the alternative you rejected). Not a file-by-file list. -->

## How to test

<!-- Numbered steps a reviewer can follow on a fresh checkout, with the expected result for each. -->

1.

## Screenshots / recordings

<!-- Before/after for UI changes (web and/or mobile). Write "No UI changes" otherwise. -->

## Notes for reviewers

<!-- Optional: where to start reading, what you are unsure about, risky areas. Delete if not needed. -->

## Checklist

- [ ] `npm run lint`, `npm run check-types` and `npm run test` pass locally
- [ ] Prisma migration added for schema changes
- [ ] Shared contracts (`packages/types`, API responses, socket events) stay compatible with web and mobile
- [ ] No secrets, tokens or `.env` values committed
- [ ] Relevant `CLAUDE.md` files updated (new modules, routes, socket events, models, flows)
