#!/usr/bin/env bash
# Exposes the Claude Code setup to other AI agents (Codex, Antigravity, Cursor, ...)
# without duplicating files:
#   - every CLAUDE.md gets a sibling AGENTS.md symlink pointing to it
#   - every skill in .claude/skills/ gets a symlink in .agents/skills/
# CLAUDE.md and .claude/skills/ stay the source of truth — edit those.
#
# Usage: scripts/sync-agent-context.sh          create missing links
#        scripts/sync-agent-context.sh --check  exit 1 if any link is missing (for CI)

set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

check_only=false
[[ "${1:-}" == "--check" ]] && check_only=true
missing=0

link() {
  local target="$1" path="$2"
  if [[ -L "$path" ]]; then
    return
  fi
  if [[ -e "$path" ]]; then
    # A real file/dir already exists (e.g. apps/mobile/AGENTS.md from Expo) — leave it alone.
    return
  fi
  missing=$((missing + 1))
  if $check_only; then
    echo "missing: $path -> $target"
  else
    ln -s "$target" "$path"
    echo "linked:  $path -> $target"
  fi
}

# 1. AGENTS.md next to every CLAUDE.md
while IFS= read -r claude_md; do
  link "CLAUDE.md" "$(dirname "$claude_md")/AGENTS.md"
done < <(git ls-files --cached --others --exclude-standard '*CLAUDE.md' | grep -v '^\.claude/')

# 2. .agents/skills/<name> for every .claude/skills/<name>
mkdir -p .agents/skills
for skill in .claude/skills/*/; do
  name="$(basename "$skill")"
  link "../../.claude/skills/$name" ".agents/skills/$name"
done

if $check_only && (( missing > 0 )); then
  echo "Run scripts/sync-agent-context.sh to create the missing links."
  exit 1
fi
