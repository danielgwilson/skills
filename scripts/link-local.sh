#!/usr/bin/env bash
# Symlink every skill in this checkout into your local agent skill folders, so
# edits here are live everywhere. For people working on this repo; everyone else
# should install with the plugin or `npx skills add` (see README).
#
# Refuses to replace anything that is not already a link to this checkout.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGETS=("$HOME/.claude/skills" "$HOME/.agents/skills")
# Older Codex installs read ~/.codex/skills; link there too when it exists.
[[ -d "$HOME/.codex/skills" ]] && TARGETS+=("$HOME/.codex/skills")

status=0
for dir in "$ROOT"/skills/*/; do
  src="${dir%/}"
  name="$(basename "$src")"
  for target in "${TARGETS[@]}"; do
    mkdir -p "$target"
    link="$target/$name"
    if [[ -L "$link" && "$(readlink "$link")" == "$src" ]]; then
      echo "OK      $name -> ${target/#$HOME/~}"
    elif [[ -e "$link" || -L "$link" ]]; then
      echo "SKIP    $name: ${link/#$HOME/~} exists and points elsewhere"
      status=1
    else
      ln -s "$src" "$link"
      echo "LINKED  $name -> ${target/#$HOME/~}"
    fi
  done
done
exit "$status"
