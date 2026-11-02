#!/usr/bin/env bash
# Decides which CI jobs a change needs, from the files it touches.
# Used by the "changes" job in .github/workflows/ci.yml; also runnable locally:
#
#   scripts/ci-changes.sh origin/main HEAD
#
# Prints key=value lines (and appends them to $GITHUB_OUTPUT when set):
#   quality   lint / type-check / unit tests (nx affected)
#   api_e2e   API e2e + Prisma migration drift
#   web_e2e   production build + Playwright (web talks to the real API, so API changes count)
#   client    Expo web export + expo-doctor (lint / types / tests of the app run in "quality")
#
# Set FULL=true (push to main, or the "ci: full" label) to run everything.

set -euo pipefail

base="${1:?usage: ci-changes.sh <base> <head>}"
head="${2:?usage: ci-changes.sh <base> <head>}"

api=false web=false client=false shared=false other=false

if [[ "${FULL:-false}" == "true" ]]; then
  shared=true
else
  while IFS= read -r file; do
    [[ -z "$file" ]] && continue
    case "$file" in
      *.md | *.example) ;; # docs (incl. CLAUDE.md / AGENTS.md) and env templates never need builds or tests
      apps/api/*) api=true ;;
      apps/web/* | tests/* | playwright.config.ts) web=true ;;
      apps/client/*) client=true ;;
      # Anything every app depends on, or that defines how CI/builds run.
      packages/* | package.json | pnpm-lock.yaml | pnpm-workspace.yaml | nx.json | tsconfig*.json | .npmrc \
        | .github/workflows/* | scripts/ci-changes.sh | docker/* | docker-compose*.yml \
        | .prettierrc* | .prettierignore | lint-staged.config.mjs | commitlint.config.mjs)
        shared=true ;;
      *) other=true ;; # e.g. .claude/, .agents/, scripts/, .coderabbit.yaml — lint/tests only
    esac
  done < <(git diff --name-only "$base...$head")
fi

any() { for v in "$@"; do [[ "$v" == "true" ]] && { echo true; return; }; done; echo false; }

quality=$(any "$api" "$web" "$client" "$shared" "$other")
api_e2e=$(any "$api" "$shared")
web_e2e=$(any "$api" "$web" "$shared")
client_job=$(any "$client" "$shared")

out="quality=$quality
api_e2e=$api_e2e
web_e2e=$web_e2e
client=$client_job"

echo "$out"
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "$out" >> "$GITHUB_OUTPUT"
fi
