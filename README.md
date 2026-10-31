# Social Network

A Telegram-style messenger: phone-number sign-up, direct chats with end-to-end encrypted messages, photos and files, voice and round video notes, reactions, replies, pinned messages, online presence, and WebRTC audio/video calls. Web app today, Expo mobile app in progress.

| App | Stack | Port |
|-----|-------|------|
| `apps/api` | NestJS 11, Prisma 7, PostgreSQL 16, Socket.IO | 8000 |
| `apps/web` | Next.js 16 (App Router), React 19, Redux Toolkit | 3000 |
| `apps/client` | Expo 58, React Native 0.88 | Expo dev server |

Monorepo with pnpm workspaces and [Nx](https://nx.dev). Shared code lives in `packages/` (`@repo/types` DTOs, ESLint and TypeScript configs).

## Prerequisites

- Node.js 22 (same as CI and Docker images) and pnpm 12 (`npm install -g pnpm@12` or `brew install pnpm`); pnpm switches to the exact version pinned in `package.json` → `packageManager` automatically
- Docker Desktop (for PostgreSQL, or for the whole stack)
- For mobile: the Expo Go app on a phone, or Xcode / Android Studio simulators

## Quick start (Docker, recommended)

Runs PostgreSQL, the API and the web app with hot reload. No local `.env` needed.

```bash
docker compose -f docker-compose.dev.yml up
```

- Web: http://localhost:3000
- API: http://localhost:8000
- PostgreSQL: `localhost:5432`, user/password/db `social` / `social` / `social_network` (change the host port with `POSTGRES_HOST_PORT=5433`)

Migrations run automatically on API start. After adding or updating dependencies, rebuild: `docker compose -f docker-compose.dev.yml up --build`.

## Running locally without Docker for the apps

```bash
pnpm install

# 1. Database (Docker just for Postgres)
docker compose -f docker-compose.dev.yml up -d postgres

# 2. API env
cp apps/api/.env.example apps/api/.env

# 3. Prisma client + migrations
cd apps/api && pnpm exec prisma generate && pnpm exec prisma migrate deploy && cd ../..

# 4. API + web with hot reload
pnpm dev
```

The web app reads `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`).

### Creating an account locally

Open http://localhost:3000, register with any valid phone number, and enter **any 6 digits** on the verification step — SMS verification is not wired into the web flow yet, so Twilio credentials are not needed. Use two browsers (or a normal + private window) to chat between two users.

> Each browser generates its own encryption keys. Messages sent before you logged in on a new browser can't be decrypted there.

## Expo app (`apps/client`)

```bash
pnpm client          # Expo dev server — scan the QR code with Expo Go
pnpm client:ios      # iOS simulator
pnpm client:android  # Android emulator
```

The Expo app (iOS, Android and web) is an early skeleton; see [`apps/client/CLAUDE.md`](apps/client/CLAUDE.md) for the plan and the rules for porting web features.

## Production-like stack

```bash
docker compose up --build
```

Builds production images (`docker/api.Dockerfile`, `docker/web.Dockerfile`). Set real `JWT_SECRET`, `JWT_REFRESH_SECRET` and Twilio values through the environment.

## Scripts (repo root)

| Command | What it does |
|---------|--------------|
| `pnpm dev` | API + web in watch mode |
| `pnpm build` | Build all apps |
| `pnpm lint` | ESLint in every workspace (reports only; API auto-fix: `pnpm --filter api-nest lint:fix`) |
| `pnpm check-types` | TypeScript checks |
| `pnpm test` | Unit tests (Jest in the API, Vitest in web) |
| `pnpm format` | Prettier |
| `pnpm nx affected -t lint check-types test --base=origin/main` | Only projects changed vs `main` (and their dependents) |
| `pnpm nx graph` | Interactive project dependency graph |

### Tests

```bash
pnpm test                                   # unit tests
pnpm --filter api-nest test:e2e          # API e2e (needs Postgres + apps/api/.env)
pnpm exec playwright install                         # once
pnpm exec playwright test                            # web e2e — starts the web dev server; the API must be running
```

### Security checks

CI runs a separate **Security** workflow on every PR and weekly: gitleaks (secrets), `pnpm audit` (vulnerable dependencies), Semgrep (code patterns), hadolint (Dockerfiles), actionlint + zizmor (workflows). Run the same locally:

```bash
gitleaks git --config .gitleaks.toml .                  # brew install gitleaks
pnpm audit --prod
```

Details and thresholds: [`CLAUDE.md` → Security checks in CI](CLAUDE.md#security-checks-in-ci).

### Database changes

```bash
cd apps/api
pnpm exec prisma migrate dev --name <describe_change>   # after editing prisma/schema.prisma
pnpm exec prisma studio                                 # browse data
```

## Project structure

```
apps/
  api/        NestJS API — modules: auth, users, chats, messages, realtime, calls, media/voice/video uploads
  web/        Next.js app — app/, components/, hooks/, lib/ (API client, E2EE), store/ (Redux)
  client/     Expo app (iOS, Android, web)
packages/     @repo/types, @repo/ui, eslint-config, typescript-config
tests/        Playwright e2e
docker/       Dockerfiles
design-system/  design rules (MASTER.md + per-page overrides)
```

Every app and most modules have a `CLAUDE.md` (with an identical `AGENTS.md` next to it) describing how they work — start with the root [`CLAUDE.md`](CLAUDE.md). They are kept up to date with each change and are useful for humans too.

## Contributing

- **Branches:** `<type>/<short-description>`, e.g. `feat/message-pinning`, `fix/voice-record-race`.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/) in English — `feat(chat): add message pinning`, `fix(auth): reject expired refresh tokens`. Full rules: [`.claude/skills/commit/SKILL.md`](.claude/skills/commit/SKILL.md).
- **Pull requests:** English title in the same format, body from the PR template with concrete "How to test" steps. CodeRabbit reviews every non-draft PR; CI runs PR-convention checks, lint, type checks, unit tests, a Prisma migration-drift check, API e2e and Playwright tests in parallel jobs — on PRs only the jobs the changed files need (add the `ci: full` label to run everything). PRs get `area: …` labels automatically.
- **Docs:** update the nearest `CLAUDE.md` when you change a flow, module, route, socket event or model.
- **Git hooks** (installed by `pnpm install`): `pre-commit` lints/formats staged files and scans them for secrets (install [gitleaks](https://github.com/gitleaks/gitleaks): `brew install gitleaks`), `commit-msg` enforces Conventional Commits, `pre-push` runs lint, type checks and unit tests for changed workspaces. Details: [`CLAUDE.md` → Git hooks](CLAUDE.md#git-hooks-husky).

## Working with AI agents

The repo ships one shared setup for Claude Code, Codex, Antigravity and Cursor:

- **Context:** `CLAUDE.md` files, with an `AGENTS.md` symlink next to each one, so every agent reads the same rules.
- **Skills** in `.claude/skills/` (symlinked into `.agents/skills/` for other agents): `commit`, `create-pr`, `write-pr-description`, `code-review-and-quality`, `project-security-review`, `vercel-react-best-practices`, `vercel-composition-patterns`, `vercel-react-native-skills`, `nestjs-best-practices`. Design/branding skills live in `.agents/skills/`.
- **Workflow:** the agent applies the matching best-practice skill while coding, runs a security review on auth/upload/socket/crypto changes, updates `CLAUDE.md` files with each commit, runs a code review before opening a PR, and opens English draft PRs. The full flow is in [`CLAUDE.md` → AI development workflow](CLAUDE.md#ai-development-workflow).

| Agent | Extra setup |
|-------|-------------|
| Claude Code | Nothing — accept the Expo and Nx plugin prompts when you open the repo. Commands: `/commit`, `/create-pr`, `/code-review-and-quality`, `/project-security-review <path>` |
| Codex | `codex plugin add expo@openai-curated` for Expo skills; Nx skills and MCP come with the repo (`.codex/`, `.agents/skills/nx-*`) |
| Antigravity / Cursor | `npx skills add expo/skills --skill '*' -g` for Expo skills. Keep shared rules in `AGENTS.md`, not in a local `GEMINI.md` (Antigravity gives `GEMINI.md` priority) |

On Windows, enable symlinks before cloning: `git config --global core.symlinks true` (requires Developer Mode). After adding a new `CLAUDE.md` or skill, run `scripts/sync-agent-context.sh`.
