#!/usr/bin/env bash
# Ship the batch on `redesign` to production (one Netlify deploy = 15 credits).
#   tools/ship.sh --dry   list what would go out, build and check it, push nothing
#   tools/ship.sh         same checks, then merge into main and push (one deploy)
set -euo pipefail
cd "$(dirname "$0")/.."
git fetch -q origin main
[ -z "$(git status --porcelain)" ] || { echo "Uncommitted changes. Commit them to redesign first."; exit 1; }
n=$(git rev-list --count origin/main..redesign)
[ "$n" -gt 0 ] || { echo "Nothing new on redesign. No deploy needed."; exit 0; }
echo "== $n commit(s) in this batch =="; git log --oneline origin/main..redesign
site=$(git diff --name-only origin/main redesign -- . ':(exclude)*.md' ':(exclude)supabase/' ':(exclude)tools/ship.sh' ':(exclude)tools/legal-pages.py' ':(exclude).gitignore' | wc -l)
echo "== files that reach the live site: $site =="
node tools/build.mjs >/dev/null
for f in netlify/functions/*.js netlify/lib/*.js js/*.js; do node --check "$f"; done
[ -z "$(git status --porcelain)" ] || { echo "The build changed generated files. Commit them, then ship again."; git status --short; exit 1; }
echo "== build + syntax checks passed =="
if [ "${1:-}" = "--dry" ]; then echo "(dry run: nothing pushed)"; exit 0; fi
[ "$site" -gt 0 ] && echo "This push deploys (15 credits)." || echo "Notes-only push: Netlify will skip the build (0 credits)."
git checkout -q main && git merge -q --ff-only redesign && git -c push.negotiate=true push -q origin main
git checkout -q redesign
echo "== shipped $(git rev-parse --short origin/main) =="
