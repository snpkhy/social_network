# Social Network

A Telegram-style messenger: phone-number sign-up, direct chats with end-to-end encrypted messages, photos and files, voice and round video notes, reactions, replies, pinned messages, online presence, and WebRTC audio/video calls. Web app today, Expo mobile app in progress.

| App | Stack | Port |
|-----|-------|------|
| `apps/api` | NestJS 11, Prisma 7, PostgreSQL 16, Socket.IO | 8000 |
| `apps/web` | Next.js 16 (App Router), React 19, Redux Toolkit | 3000 |
| `apps/mobile` | Expo 58, React Native 0.88 | Expo dev server |

Monorepo with npm workspaces and [Nx](https://nx.dev). Shared code lives in `packages/` (`@repo/types` DTOs, ESLint and TypeScript configs).

## Prerequisites

- Node.js 22 (same as CI and Docker images) and npm 11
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
npm install

# 1. Database (Docker just for Postgres)
docker compose -f docker-compose.dev.yml up -d postgres

# 2. API env
cp apps/api/.env.example apps/api/.env

# 3. Prisma client + migrations
cd apps/api && npx prisma generate && npx prisma migrate deploy && cd ../..

# 4. API + web with hot reload
npm run dev
```

The web app reads `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`).

### Creating an account locally

Open http://localhost:3000, register with any valid phone number, and enter **any 6 digits** on the verification step — SMS verification is not wired into the web flow yet, so Twilio credentials are not needed. Use two browsers (or a normal + private window) to chat between two users.

> Each browser generates its own encryption keys. Messages sent before you logged in on a new browser can't be decrypted there.

## Mobile app

```bash
npm run mobile          # Expo dev server — scan the QR code with Expo Go
npm run mobile:ios      # iOS simulator
npm run mobile:android  # Android emulator
```

The mobile app is an early skeleton; see [`apps/mobile/CLAUDE.md`](apps/mobile/CLAUDE.md) for the plan and the rules for porting web features.

## Production-like stack

```bash
docker compose up --build
```

Builds production images (`docker/api.Dockerfile`, `docker/web.Dockerfile`). Set real `JWT_SECRET`, `JWT_REFRESH_SECRET` and Twilio values through the environment.

## Scripts (repo root)

| Command | What it does |
|---------|--------------|
| `npm run dev` | API + web in watch mode |
| `npm run build` | Build all apps |
| `npm run lint` | ESLint in every workspace (the API lint auto-fixes) |
| `npm run check-types` | TypeScript checks |
| `npm run test` | Unit tests (Jest in the API, Vitest in web) |
| `npm run format` | Prettier |
| `npx nx affected -t lint check-types test --base=origin/main` | Only projects changed vs `main` (and their dependents) |
| `npx nx graph` | Interactive project dependency graph |

### Tests

```bash
npm run test                                   # unit tests
npm run test:e2e --workspace api-nest          # API e2e (needs Postgres + apps/api/.env)
npx playwright install                         # once
npx playwright test                            # web e2e — starts the web dev server; the API must be running
```

### Security checks

CI runs a separate **Security** workflow on every PR and weekly: gitleaks (secrets), `npm audit` (vulnerable dependencies), Semgrep (code patterns), hadolint (Dockerfiles), actionlint + zizmor (workflows). Run the same locally:

```bash
gitleaks git --config .gitleaks.toml .                  # brew install gitleaks
npm audit --omit=dev
```

Details and thresholds: [`CLAUDE.md` → Security checks in CI](CLAUDE.md#security-checks-in-ci).

### Database changes

```bash
cd apps/api
npx prisma migrate dev --name <describe_change>   # after editing prisma/schema.prisma
npx prisma studio                                 # browse data
```

## Project structure

```
apps/
  api/        NestJS API — modules: auth, users, chats, messages, realtime, calls, media/voice/video uploads
  web/        Next.js app — app/, components/, hooks/, lib/ (API client, E2EE), store/ (Redux)
  mobile/     Expo app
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
- **Git hooks** (installed by `npm install`): `pre-commit` lints/formats staged files and scans them for secrets (install [gitleaks](https://github.com/gitleaks/gitleaks): `brew install gitleaks`), `commit-msg` enforces Conventional Commits, `pre-push` runs lint, type checks and unit tests for changed workspaces. Details: [`CLAUDE.md` → Git hooks](CLAUDE.md#git-hooks-husky).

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
