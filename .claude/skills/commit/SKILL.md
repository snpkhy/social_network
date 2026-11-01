---
name: commit
description: Writes and creates git commits for this repo following Conventional Commits in English (feat, fix, refactor, chore, ...). Use whenever committing changes, when the user says "commit", "закоміть", "зроби коміт", asks for a commit message, or wants to split work into several commits. Also the reference for commit and PR title conventions used by create-pr.
---

# Commit

Every commit message in this repo follows [Conventional Commits 1.0](https://www.conventionalcommits.org/en/v1.0.0/) and is written in **English**, even when the conversation or code comments are in Ukrainian.

```
<type>(<scope>): <subject>

<body>

<footer>
```

## Type

Pick the type by the **effect on the product**, not by which files changed.

| Type | Use when | Example |
|------|----------|---------|
| `feat` | New user-visible capability | `feat(chat): add message pinning` |
| `fix` | Bug fix, including security fixes | `fix(auth): reject expired refresh tokens` |
| `refactor` | Code change with no behavior change | `refactor(api): extract chat membership check into service` |
| `perf` | Faster or lighter, same behavior | `perf(messages): paginate chat history query` |
| `test` | Adding or fixing tests only | `test(chat): cover pin limit edge cases` |
| `docs` | Docs, README, comments only | `docs: describe local setup with docker compose` |
| `style` | Formatting only (Prettier, whitespace) — not CSS/UI changes | `style(web): apply prettier` |
| `build` | Build system, bundler, package scripts, monorepo tooling (Turbo/Nx), dependencies added for a feature belong to that feature's commit | `build: migrate from turborepo to nx` |
| `ci` | GitHub Actions, CI config | `ci: cache prisma client in workflow` |
| `chore` | Maintenance that fits nothing above: dependency bumps, config, gitignore, tooling | `chore(deps): bump next to 16.4.2` |
| `revert` | Reverting a previous commit | `revert: feat(chat): add message pinning` |

Edge cases:
- UI/CSS changes that users see are `feat` (new) or `fix` (broken), never `style`.
- A security hardening is `fix`, with the risk explained in the body.
- Adding tests together with the code they test goes in the `feat`/`fix` commit, not a separate `test` commit.

## Scope

Optional but preferred. One lowercase word or kebab-case. Choose the **narrowest** scope that covers the whole commit:

- **Feature/domain** (preferred when the change is about one feature): `auth`, `chat`, `messages`, `calls`, `users`, `media`, `voice-messages`, `video-messages`, `realtime`, `pinning`, ...
- **App/package** (when the change is app-wide or not feature-specific): `api`, `web`, `mobile`, `types`, `ui`, `e2e`
- **Infra:** `deps`, `deps-dev`, `ci`, `docker`, `prisma`

If a commit truly spans several unrelated scopes, it is probably two commits — or omit the scope.

## Subject

- Imperative mood: "add", "fix", "remove" — not "added", "adds", "adding".
- Lowercase first letter, no trailing period.
- Header (`type(scope): subject`) at most **72 characters**. Say *what changed*, not *how* — details go in the body.
- No vague subjects: `fix`, `update`, `changes`, `minor change`, `add fixes`, `wip`.

## Body

Add a body when the *why* is not obvious from the subject. Wrap at ~72 columns, blank line after the header. Explain motivation and behavior changes, not a list of edited files.

## Footer

- Breaking change (API response shape, socket event payload, DB contract, env var rename): add `!` after the scope **and** a footer:
  `feat(api)!: return paginated chats` + `BREAKING CHANGE: GET /chats now returns { items, nextCursor }.`
- Issues: `Closes #123` (closes on merge) or `Refs #123` (links only). Only reference issues you have verified exist.
- Keep any `Co-Authored-By:` trailers the environment requires as the last lines.

## Process

1. `git status` and `git diff` (plus `git diff --staged`) — read the actual changes before writing anything.
2. Group changes into logical commits. One commit = one reason to change. Unrelated changes (e.g. a bug fix noticed while building a feature) go in separate commits; stage with `git add <paths>` or `git add -p`.
3. Never commit `.env*` files (except `.env.example`), secrets, `node_modules` or build output. If you see one staged, stop and tell the user. The generated Prisma client (`apps/api/src/generated/prisma`) **is** committed: regenerate it with `pnpm exec prisma generate` in the same commit as the schema change, never edit it by hand.
4. **Update docs in the same commit.** If the change adds/removes/renames a module, route, socket event, slice, hook or Prisma model/field, changes a flow, or adds an env var or convention, update the nearest `CLAUDE.md` (and the root one for cross-cutting changes) per "Keeping CLAUDE.md files up to date" in the root `CLAUDE.md`. Stage it with the code. If you created a new `CLAUDE.md` or a new skill in `.claude/skills/`, run `scripts/sync-agent-context.sh` and stage the symlinks it creates. If the change touches auth, uploads, socket handlers, raw SQL, access checks or crypto, run `project-security-review` on those files before committing.
5. Write the message using a heredoc so the formatting survives:
   ```bash
   git commit -m "$(cat <<'EOF'
   fix(chat): hide pinned bar after last pin is removed

   The bar stayed visible with an empty segment because the store kept
   the stale pin id after the socket "unpin" event.
   EOF
   )"
   ```
6. Husky hooks run on every commit: `pre-commit` (lint-staged: ESLint `--fix` + Prettier on staged files, gitleaks secret scan) and `commit-msg` (commitlint with these exact rules). If a hook rejects the commit, fix the cause and commit again — never `--no-verify`, and don't `--amend` commits that are already pushed. Hook auto-fixes are restaged automatically.
7. Show the user the resulting `git log --oneline -n <count>`.

## Good vs bad (from this repo's history)

| ❌ Bad | ✅ Good |
|--------|---------|
| `resize chats` | `feat(web): make chat sidebar resizable` |
| `add Make emoji button functional` | `feat(chat): open emoji picker from the message input` |
| `fix` | `fix(web): cache getSnapshot result in context menu store` |
| `add fixes` | split into one `fix(<scope>): ...` per fix |
| `security(chat): harden ...` | `fix(chat): enforce membership check when listing pinned messages` |
