#!/bin/bash
# Викласти креслярку: bash tools/vyklasty.sh test   — лише тестова сторінка
#                     bash tools/vyklasty.sh live   — для всіх і тестова (тільки зі слова власника)
# Не викладає, якщо зміни не відправлені або «Перевірки» для цього коміту не зелені.
set -eu; cd "$(dirname "$0")/.."; M=${1:-}; [ "$M" = test ] || [ "$M" = live ] || { sed -n 2,4p "$0"; exit 1; }
REPO=bohdanbazura25091-beep/7seven; SITE='index.html sw.js room3d.js three.min.js KRESLYARKA.md'
[ -z "$(git status --porcelain)" ] || { echo "Є незбережені зміни"; exit 1; }
C=$(git rev-parse HEAD); V=$(grep -o '7seven-v[0-9]*' sw.js | head -1); grep -q "'$V'" index.html || { echo "Версії в index.html і sw.js різні"; exit 1; }
# останній коміт, що змінював щось, крім документації, має бути зелений
K=$(git log -1 --format=%H -- . ':!*.md' ':!android' ':!desktop' ':!ios'); ST=
for c in "$C" "$K"; do ST=$(gh api "repos/$REPO/actions/workflows/perevirky.yml/runs?head_sha=$c&per_page=1" --jq '.workflow_runs[0]|"\(.status) \(.conclusion)"'); [ "$ST" = "completed success" ] && break; done
[ "$ST" = "completed success" ] || { echo "«Перевірки» не зелені ($ST) — не викладаю"; exit 1; }
W=$(mktemp -d); R=$PWD; trap 'cd "$R"; git worktree remove --force "$W/w" 2>/dev/null; rm -rf "$W"' EXIT
git fetch -q origin main; git worktree add -q --detach "$W/w" origin/main; python3 tools/test-site.py "$W/w" >/dev/null
[ "$M" = live ] && cp $SITE "$W/w/"
cd "$W/w"; git add test; [ "$M" = live ] && git add $SITE
git diff --cached --quiet && { echo "На сайті вже це саме"; exit 0; }
git commit -qm "${V/7seven-v/v} $([ "$M" = live ] && echo 'для всіх і на тестовій' || echo 'на тестовій')${TRAILER:+

$TRAILER}"; git push -q origin HEAD:main; echo "Викладено ($M): $V"
