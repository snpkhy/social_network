# Social Network

Telegram-style messenger MVP: phone-number auth, direct chats with end-to-end encryption, text / photo / file / voice / round-video messages, reactions, replies, pinning, presence, and WebRTC audio/video calls.

This is the root context file for every AI agent working in this repo (Claude Code, Codex, Antigravity, Cursor, …). Each app and module has its own `CLAUDE.md` with details, and an `AGENTS.md` symlink next to it with the same content, so every agent reads the same rules — see [Agent setup](#agent-setup). Keep them current (see [Keeping CLAUDE.md files up to date](#keeping-claudemd-files-up-to-date)).

## Monorepo map

pnpm workspaces + [Nx](https://nx.dev) (`nx.json`). Nx runs each workspace's `package.json` scripts as targets (no Nx plugins yet), caches lint / check-types / test / build locally in `.nx/cache`, and `nx affected` runs only projects changed vs a base commit plus their dependents. Cache keys come from `nx.json`: `build` hashes the project's and its dependencies' `production` files (sources without tests, lint configs and docs) — web's build also hashes `NEXT_PUBLIC_API_URL` (`apps/web/package.json` → `nx`); `lint` hashes all project files plus its dependencies (e.g. the shared ESLint config); `check-types` and `test` hash the project plus its dependencies' `production` files. When a task starts reading a new file or env var, add it to these inputs or the cache can serve stale results.

| Path | What | Context |
|------|------|---------|
| `apps/api` | NestJS 11 REST + Socket.IO API, Prisma 7 + PostgreSQL 16 | [`apps/api/CLAUDE.md`](apps/api/CLAUDE.md) |
| `apps/web` | Next.js 16 (App Router, React 19, React Compiler), Redux Toolkit, socket.io-client | [`apps/web/CLAUDE.md`](apps/web/CLAUDE.md) |
| `apps/client` | Expo 58 / React Native 0.88 app for iOS, Android and web (app shell: expo-router, NativeWind, auth guard) | [`apps/client/CLAUDE.md`](apps/client/CLAUDE.md) |
| `packages/types` | Shared DTO classes (`class-validator`) used by api and web | [`packages/CLAUDE.md`](packages/CLAUDE.md) |
| `packages/client-core` | Platform-free client logic shared by web and the Expo app (filled by plan tasks S2–S7) | [`packages/CLAUDE.md`](packages/CLAUDE.md) |
| `packages/ui`, `packages/eslint-config`, `packages/typescript-config` | Shared UI stubs and tooling config | [`packages/CLAUDE.md`](packages/CLAUDE.md) |
| `tests/` | Playwright e2e tests (run against web on :3000) | — |
| `design-system/socialnetwork/` | Design rules: `MASTER.md` + per-page overrides in `pages/` | — |
| `docs/plans/` | Plans for work that spans several PRs | [Plans](#plans-for-multi-pr-work) |
| `docker/`, `docker-compose*.yml` | Dev (hot reload) and prod-like stacks | — |
| `.claude/skills/` | Project skills — source of truth (see [AI workflow](#ai-development-workflow)) | — |
| `.agents/skills/` | Skills for Codex / Antigravity / Cursor: symlinks to `.claude/skills/*` plus design/branding skills | — |
| `scripts/sync-agent-context.sh` | Creates the `AGENTS.md` and `.agents/skills/` symlinks | — |

## Commands (from repo root)

```bash
docker compose -f docker-compose.dev.yml up      # full stack with hot reload: postgres :5432, api :8000, web :3000
pnpm dev                                      # api + web locally (needs postgres + apps/api/.env)
pnpm client | client:ios | client:android     # Expo dev server (apps/client; copy apps/client/.env.example to .env)
pnpm lint && pnpm check-types && pnpm test   # lint only reports; api auto-fix: pnpm --filter api-nest lint:fix
pnpm nx affected -t lint check-types test --base=origin/main   # only affected projects (same as the pre-push hook)
pnpm nx run web:dev | pnpm nx run api-nest:test:e2e                 # one target of one project
pnpm nx graph                                                      # project dependency graph in the browser
pnpm exec playwright test                              # e2e (starts web dev server itself)
cd apps/api && pnpm exec prisma migrate dev --name <change>             # new migration after schema edit
```

Full setup instructions are in [`README.md`](README.md).

## Architecture in one screen

- **Auth:** phone + password. JWT access (15 min) and refresh (7 days) tokens in httpOnly cookies `auth_token` / `refresh_token`. Every login is a server-side `Session`; each refresh rotates the refresh token, reusing an old one revokes the session, and logout revokes it. Web axios client retries once via `POST /auth/refresh` on 401 (one tab at a time, Web Locks). Native clients send `X-Client: mobile` and get the tokens in the body instead of cookies; an explicit token always wins over a cookie.
- **Realtime:** one Socket.IO server (three gateways share it). The handshake is authenticated by a middleware; a rejected client gets `connect_error` with `data.status = 401`. On connect, the socket joins a room named after the **user id**; `joinChat` adds a room named after the **chat id** after a membership check. Server → client events are emitted through `RealtimeService`.
- **E2EE:** each user has an RSA-OAEP-3072 key pair generated in the browser (private key in `localStorage`). Each chat has an AES-GCM-256 key, wrapped per member and stored server-side as `ChatKeyEnvelope` rows, one per key version; each envelope records the recipient key fingerprint it was wrapped for. Chat responses carry `rekeyRequired` when a member cannot open the active version (the client then creates a new one), and every encrypted write under such a version gets `409 chat_rekey_required`. Older versions stay readable via `GET /chats/:chatId/key-envelopes`. Text messages are stored only as `encryptedPayload` + `encryptionIv`. Voice and video notes are encrypted client-side before upload. **Photos/files and their captions are not encrypted yet** (`keyVersion: 0`, plaintext caption/filename).
- **Uploads:** stored on local disk under `apps/api/uploads/{media,voice,video}/<chatId>/` and `uploads/avatars/`, served **publicly** at `/uploads/*`. The database stores paths relative to the API (`/uploads/...`); clients resolve them against their own API URL (web: `resolveUploadUrl` in `apps/web/src/lib/uploads.ts`).
- **Calls:** WebRTC peer-to-peer (Google STUN, no TURN). Signaling over Socket.IO `call:*` events; call history is a `Call` row plus a `Message` with `callId`.

## CI (`.github/workflows/ci.yml`)

Parallel jobs on every PR and push to `main` (a newer push cancels the PR's previous run). On PRs, a `Detect changes` job (`scripts/ci-changes.sh`) runs only the jobs the changed files need; pushes to `main` always run everything.

| Job | What it checks |
|-----|----------------|
| Detect changes | classifies changed files (see the table below) |
| PR conventions | PR title and every commit pass commitlint (skipped for Dependabot); agent-context symlinks in sync |
| Lint, types, unit tests | `nx affected -t lint check-types test` on PRs (changed projects + dependents), `nx run-many` for all on `main` |
| API e2e + migration drift | `prisma migrate diff` fails if `schema.prisma` changed without a migration, then API e2e tests |
| Build + Playwright e2e | production build of api + web, Playwright against them |
| Client (Expo web export) | `nx run client:export:web` (`expo export -p web`) must build; `expo-doctor` is informational only — Expo patch releases would otherwise turn CI red. The app's lint / types / unit tests run in the job above |

Which jobs a PR runs:

| Changed files | Lint / types / unit | API e2e + drift | Build + Playwright | Client |
|---|---|---|---|---|
| `apps/api/**` | ✓ | ✓ | ✓ (web e2e uses the real API) | — |
| `apps/web/**`, `tests/**`, `playwright.config.ts` | ✓ | — | ✓ | — |
| `apps/client/**` | ✓ | — | — | ✓ |
| `packages/**`, `package*.json`, `nx.json`, `tsconfig*.json`, `.github/workflows/**`, `scripts/ci-changes.sh`, `docker*`, lint/format configs | ✓ all | ✓ | ✓ | ✓ |
| anything else (`.claude/`, `.agents/`, `scripts/`, …) | ✓ | — | — | — |
| only `*.md` / `*.example` | — | — | — | — |

Add the **`ci: full`** label to a PR to run every job anyway (it re-triggers CI when added). Skipped jobs show as "skipped", which GitHub treats as passing for required checks. When a new top-level folder or shared config appears, update `scripts/ci-changes.sh` and this table.

PRs are labeled automatically by `.github/workflows/labeler.yml` (`.github/labeler.yml`): `area: api`, `area: web`, `area: client`, `area: shared`, `area: ci`, `area: docs`. These labels are informational; only `ci: full` changes what CI runs.

Every job installs pnpm with `pnpm/action-setup` (version from `package.json` → `packageManager`) and runs `pnpm install --frozen-lockfile`, which fails when `pnpm-lock.yaml` doesn't match the `package.json` files. Merge Dependabot PRs one at a time so each one is rebased onto the previous lockfile.

Workflow rules: pin every action to a full commit SHA with a version comment, set `persist-credentials: false` on `actions/checkout`, pass untrusted values (PR title, branch names) through `env`, never interpolate them into `run:`.

## Conventions

- TypeScript everywhere. Code comments may be in Ukrainian; everything that lands on GitHub (commits, branch names, PR titles and bodies, CodeRabbit) is **English**.
- Commits: Conventional Commits — see `.claude/skills/commit/SKILL.md`.
- API: thin controllers, business logic in services, Prisma only in services, DTOs with `class-validator`, auth via guards. Gateways must not use Prisma directly.
- Web: pages orchestrate, logic lives in hooks/`lib`, server-only code never in client components.
- Never commit `.env*` (except `.env.example`) or `apps/api/uploads/`. The generated Prisma client in `apps/api/src/generated/prisma` **is** committed — regenerate it with `pnpm exec prisma generate` after schema changes, never edit it by hand.

## Git hooks (Husky)

Installed by `pnpm install` (`prepare: husky`). They run for every agent and every human:

| Hook | Runs | Config |
|------|------|--------|
| `pre-commit` | lint-staged on staged files: ESLint `--fix` (+ Prettier, except `apps/web` until it is formatted once), then `gitleaks` if installed (`brew install gitleaks`) | `lint-staged.config.mjs` per workspace, `.gitleaks.toml` |
| `commit-msg` | commitlint — Conventional Commits, header ≤ 72 chars | `commitlint.config.mjs` |
| `pre-push` | lint + `check-types` + unit tests for workspaces changed vs `origin/main`, `scripts/sync-agent-context.sh --check` | `.husky/pre-push` |

If a hook fails, fix the cause. `--no-verify` is for emergencies only and CI runs the same checks.

## AI development workflow

Every AI agent (Claude Code, Codex, Antigravity, Cursor) follows this flow on every task in this repo. The skills named below are in `.claude/skills/` and, for other agents, in `.agents/skills/`. If your agent doesn't load skills automatically, open `<skill>/SKILL.md` and follow it.

### 1. Before writing code

- Read the `CLAUDE.md` of the app/module you are about to change (and its parent).
- If you are on `main`, create a branch `<type>/<short-kebab-description>` first.
- If the task belongs to a plan in `docs/plans/`, read the plan and take a task whose dependencies are done. Work that will need several PRs and has no plan yet gets one first, and its open questions are answered before code is written (see [Plans](#plans-for-multi-pr-work)).

### 2. While writing code — apply the matching skill

| Touching | Apply skill |
|----------|-------------|
| `apps/web/**` React components, hooks, pages, data fetching | `vercel-react-best-practices` |
| Component APIs, many boolean props, shared/reusable components | `vercel-composition-patterns` |
| `apps/api/**` modules, services, controllers, gateways | `nestjs-best-practices` |
| `apps/client/**` | Expo plugin skills (start with `expo-overview`) + `vercel-react-native-skills` |
| Auth, cookies/JWT, uploads, socket events, raw SQL, access checks, crypto | `project-security-review` on the changed files **before committing** |

### 3. Committing

- Use the `commit` skill: English Conventional Commits, one logical change per commit.
- **Update the relevant `CLAUDE.md` files in the same commit** as the code change (rules below).
- For a plan task, mark it ✅ in the plan and add a line to the plan's Log in the same PR.

### 4. Before opening a PR

1. Run `code-review-and-quality` on the branch diff and fix Critical / Required findings.
2. If the branch touches any security-sensitive area from the table above, run `project-security-review` on those files and fix HIGH-confidence findings.
3. Make sure affected checks pass (`pnpm nx affected -t lint check-types test --base=origin/main`).

### 5. Opening the PR

- Use the `create-pr` skill (it uses `write-pr-description` and `.github/pull_request_template.md`): English title in Conventional Commit format, English body with concrete **How to test** steps, opened as a **draft**.
- Mention in the PR body which reviews were run (code review / security review) and what they found.
- For a plan task, name it in the PR body: `Plan: mobile-app A1`.

The agent does steps 2–4 on its own; it never pushes, opens, or merges a PR unless the user asked for it.

## Plans for multi-PR work

A feature, migration or new app that needs several PRs gets a plan in `docs/plans/<topic>.md` before code is written. The plan is the shared source of truth for scope, decisions and task status, so any developer or agent can pick up where the previous one stopped. Plans are in English, like everything else that lands on GitHub.

Sections, in this order (see `docs/plans/mobile-app.md`):

1. **Goal** — the agreed scope.
2. **What already exists** — table "needed → exists? → where", so tasks reuse code instead of rewriting it.
3. **Architecture decisions.**
4. **Contracts** — API endpoints, socket events, DTO and model changes; approved before the tasks that implement them start.
5. **Tasks** — handoff protocol, then tables per phase: ID, task, files, pattern to copy, dependencies, estimate, ✅ when merged. Mark tasks that can be taken out of order as **[independent]**.
6. **Risks.**
7. **Decisions and open questions** — decided items with the date; open ones marked *to decide* and naming the tasks they block.
8. **Log** — newest first, one entry per PR: date, who, task, done / next / blocked.

Rules: update the plan in the same PR as the work it describes; when a decision changes, edit §3 and §7 instead of appending contradictions; when all tasks are done, set the status line to **done** and keep the file for history.

Active plans:

- [`docs/plans/mobile-app.md`](docs/plans/mobile-app.md) — one Expo app for iOS, Android and web (replaces the Next.js UI after a comparison gate); E2EE across devices via a PIN-encrypted key backup; contracts in §4 approved, MVP scope.

## Security checks in CI

`.github/workflows/security.yml` runs on every PR, on pushes to `main` and every Monday:

| Job | Tool | Fails when |
|-----|------|-----------|
| Secrets | gitleaks (`.gitleaks.toml`) | a secret appears in the PR's commits (full history on `main` / weekly) |
| Dependencies | `pnpm audit` via audit-ci (`audit-ci.jsonc`) | a high/critical production advisory that isn't in the allowlist (only advisories with no patched release belong there; full counts in the job summary) |
| Code scan | Semgrep OSS (TypeScript, Node, React, OWASP, JWT rules) | a new ERROR-severity finding (PRs compare against the base commit); warnings are reported only |
| Dockerfiles | hadolint | an error-level issue in `docker/*.Dockerfile` |
| Workflows | actionlint + zizmor | a broken workflow, an unpinned action, or an injection/credential risk |

These complement, not replace, `project-security-review`: CI catches known patterns; the skill reviews logic (access checks, E2EE, uploads). New GitHub Actions must be pinned to a full commit SHA with a version comment, and `actions/checkout` needs `persist-credentials: false`.

## Agent setup

| | Claude Code | Codex | Antigravity / Cursor |
|---|---|---|---|
| Context files | `CLAUDE.md` (nested ones load automatically) | `AGENTS.md` (root → current folder) | `AGENTS.md` |
| Project skills | `.claude/skills/` | `.agents/skills/` | `.agents/skills/` |
| Expo skills | Plugin enabled in `.claude/settings.json` | `codex plugin add expo@openai-curated` | `npx skills add expo/skills --skill '*' -g` |
| Nx skills + MCP | `nx@nx-claude-plugins` plugin in `.claude/settings.json` | `.codex/config.toml` + `.agents/skills/nx-*` | `.agents/skills/nx-*` |

The Nx entries come from `npx nx configure-ai-agents --agents claude codex` (re-run it, or `--check`, after Nx upgrades; it maintains the block between the `nx configuration` markers at the end of this file). Every `AGENTS.md` is a symlink to the `CLAUDE.md` in the same folder (except `apps/client/AGENTS.md`, which is a real file that `apps/client/CLAUDE.md` imports). Every skill in `.agents/skills/` that also exists in `.claude/skills/` is a symlink to it. On Windows, clone with `git config --global core.symlinks true` (needs Developer Mode), otherwise symlinks check out as plain text files.

**Not every agent loads nested context files automatically.** Before changing code in a folder, read its `AGENTS.md` / `CLAUDE.md` (and the parent ones):

- `apps/api/` — API overview, env, rules; `apps/api/prisma/` — models and migrations
- `apps/api/src/{auth,users,chats,messages,realtime,calls,media-messages,voice-messages,video-messages,location}/` — one per module
- `apps/web/` — web overview; `apps/web/src/{lib,store,hooks}/`; `apps/web/src/components/{chat,call,auth}/`
- `apps/client/` — Expo app and porting rules
- `packages/` — shared packages

## Keeping CLAUDE.md files up to date

These files are the team's living architecture docs. They are only useful if they match the code.

**When to update** — in the same commit as the code change, whenever you:
- add, remove, or rename a module, folder, route, socket event, Redux slice, hook, or Prisma model/field;
- change a flow (auth, message send/edit/delete, encryption, uploads, calls, presence);
- add an env variable, script, dependency with architectural impact, or a new convention;
- discover a gotcha or a known gap that the next person would trip over.

**Where** — the closest `CLAUDE.md` to the change (edit `CLAUDE.md`, not the `AGENTS.md` symlink). Cross-cutting changes also update this root file. A new module or folder with real logic gets its own `CLAUDE.md` (copy the shape of a sibling) — then run `scripts/sync-agent-context.sh` to add its `AGENTS.md` symlink and list it under [Agent setup](#agent-setup). The same script links a new skill from `.claude/skills/` into `.agents/skills/`.

**How** — describe the current state, not history ("messages are paginated by cursor", not "we changed pagination"). Keep it short: purpose, key files, flow, rules, gotchas. No secrets.

**Not needed for:** pure styling, copy changes, test-only changes, refactors that don't move responsibilities.

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
