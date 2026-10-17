---
name: create-pr
description: Opens or updates a GitHub pull request for the current branch in this repo — branch, commits, local checks, English Conventional-Commit title, and an English description from the repo template with concrete "How to test" steps. Use when the user says "create a PR", "open a PR", "зроби PR", "відкрий пул реквест", "submit for review", or wants an existing PR's title/description refreshed.
---

# Create PR

End-to-end flow for putting the current work up for review. Everything that lands on GitHub — branch name, commits, PR title, PR body — is in **English**.

Related skills:
- `commit` — commit message rules, types and scopes (also used for the PR title).
- `write-pr-description` — how to write the body. Follow it for step 6.
- `code-review-and-quality` — run it first if the user asks for a self-review before opening.

## 1. Inspect state

```bash
git branch --show-current
git status --porcelain
gh pr view --json number,url,title,body,baseRefName 2>/dev/null
```

Base branch is `main` unless an existing PR says otherwise. If a PR already exists for this branch, skip to step 7 (update) after steps 2–5.

## 2. Branch

If on `main`, create a branch before committing anything:
`<type>/<short-kebab-description>` using the same types as `commit`, e.g. `feat/message-pinning`, `fix/voice-record-race`, `chore/docker-compose-full-stack`.

## 3. Commit

If there are uncommitted changes, show the user a short summary and confirm they belong in this PR, then commit them with the `commit` skill. Never sweep unrelated changes or `.env*` files into the PR.

## 4. Sync with main

```bash
git fetch origin
git merge origin/main   # no rebase: avoids force-pushing shared branches
```

On conflicts, stop and show them to the user; resolve only with their agreement.

## 5. Local checks

Run checks only for affected workspaces (the Husky `pre-push` hook runs the same command on `git push`, so a failing push means these checks failed):

```bash
npx turbo run lint check-types test --filter='...[origin/main]'
```

(After the move to Nx: `npx nx affected -t lint check-types test --base=origin/main`.)

- `lint` only reports. To auto-fix, run `npm run lint:fix --workspace api-nest` (or `eslint --fix` in the workspace) and commit the result as `style(<scope>): apply lint fixes`.
- If `apps/api/prisma/schema.prisma` changed, confirm a new folder exists in `apps/api/prisma/migrations/`. If not, tell the user — don't generate one silently.
- If checks fail: fix what is clearly caused by this branch; otherwise report the failure. Never claim checks passed if they did not run or failed. Opening the PR with failing checks needs the user's explicit OK, and the PR stays a draft.

## 5a. Reviews and docs

Do this on your own, before opening the PR (skip only for docs/config-only branches):

1. **Code review:** apply `code-review-and-quality` to `git diff origin/main...HEAD`. Fix Critical and Required findings in new commits; leave Nit/Optional for the user to decide.
2. **Security review:** if the diff touches auth, cookies/JWT, uploads, socket gateways/events, raw SQL, access/membership checks or crypto (`apps/api/src/auth`, `*-storage.service.ts`, `*.gateway.ts`, `$queryRaw`, `apps/web/src/lib/e2ee.ts`, `audioCrypto.ts`…), apply `project-security-review` to those files and fix HIGH-confidence findings.
3. **Docs:** check that the nearest `CLAUDE.md` files describe the code as it is after this branch (new routes, events, models, flows, env vars). Update them in a `docs(<scope>): ...` commit if the feature commits missed it.

Mention in the PR body (Notes for reviewers) which reviews ran and anything left open.

## 6. Title and body

- **Title:** `<type>(<scope>): <subject>` per the `commit` skill — describe the dominant change of the *whole branch* (`git log origin/main..HEAD`, `git diff origin/main...HEAD`), not the last commit.
- **Body:** fill `.github/pull_request_template.md` following `write-pr-description`. In short:
  - **Summary** — what and why in 1–3 sentences; `Closes #N` only for verified issues.
  - **Changes** — behavior changes and decisions, not a file list.
  - **How to test** — numbered, concrete steps with expected results (setup commands, URL or screen, actions, edge cases). This is the most important section for reviewers; never leave it generic like "test the feature".
  - **Screenshots** — reference only captures that actually exist; otherwise "No UI changes" or ask the user to attach them.
  - **Checklist** — tick only what is true (e.g. tick the checks box only if step 5 passed).
- Write the body to a temp file (not in the repo), e.g. `"$TMPDIR/pr-body.md"`.

## 7. Push and open / update

```bash
git push -u origin HEAD
gh pr create --draft --base main --title "<title>" --body-file "$TMPDIR/pr-body.md"
```

Update an existing PR instead of opening a new one:

```bash
gh pr edit <number> --title "<title>" --body-file "$TMPDIR/pr-body.md"
```

When updating, keep CodeRabbit's auto-generated block (`<!-- This is an auto-generated comment: release notes by coderabbit.ai -->` … `<!-- end of auto-generated comment ... -->`) exactly as it was in the current body, and describe the branch as it is now — no "updated after review" history.

Open as **draft** by default (CodeRabbit skips drafts). Mark ready with `gh pr ready` only when the user asks. Don't add reviewers or labels unless asked.

## 8. Report

Give the user the PR URL, the title, and one line on check results (passed / failed / not run, and why).
