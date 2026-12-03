#!/bin/bash
# Points this clone at the tracked hooks and replaces an AI vendor's git identity. Both are local
# config a fresh clone lacks, and this runs before a session's first commit.
set -euo pipefail

cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}"

git config core.hooksPath .githooks

# The author for every commit here. It only replaces an AI vendor's identity, so a person's own
# name is kept.
AUTHOR_NAME='Trenton Taylor'
AUTHOR_EMAIL='194311257+bradley-t-t@users.noreply.github.com'
AI_IDENTITY='anthropic|claude|openai|codex|copilot|windsurf|devin|bard|githubcopilot|cursor\.(sh|com)'

current="$(git config user.name || true) $(git config user.email || true)"

if [ -z "${current// /}" ] || printf '%s' "$current" | grep -qiE "$AI_IDENTITY"; then
  git config user.name "$AUTHOR_NAME"
  git config user.email "$AUTHOR_EMAIL"
  echo "session-start: git identity set to $AUTHOR_NAME <$AUTHOR_EMAIL>"
fi

echo "session-start: hooks are $(git config core.hooksPath)"
