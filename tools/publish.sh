#!/bin/sh
# Copies the runnable site into the personal page repository next to this folder: projects/the-wheel.
# The source lives in its own repository (github.com/PengyueW/the-wheel). It does not commit or push.
set -e
cd "$(dirname "$0")/.."
site=../PengyueW.github.io
[ -d "$site/projects" ] || { echo "not found: $site/projects"; exit 1; }
rsync -a --delete --exclude .DS_Store index.html map.html css js data regions i18n "$site/projects/the-wheel/"
git -C "$site" status --short -- projects/the-wheel | head
