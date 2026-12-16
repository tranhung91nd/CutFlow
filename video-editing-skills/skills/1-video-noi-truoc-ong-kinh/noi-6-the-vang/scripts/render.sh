#!/bin/bash
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
job="$(cd "${1:?Give a job folder}" && pwd)"
name="${2:-reel}"
scale="${3:-1}"
py="${PYTHON:-${TH_PYTHON:-$here/../.venv/bin/python}}"
mkdir -p "$job/out"
test ! -f "$job/out/$name.mp4" || { echo 'Use a fresh output name'; exit 1; }
"$py" "$here/prepare.py" "$job"
(
  cd "$job/studio"
  if [ ! -x node_modules/.bin/remotion ]; then npm ci --no-audit --no-fund; fi
  node_modules/.bin/remotion render src/index.tsx Reel "../out/$name.mp4" --scale="$scale" --timeout=120000 --concurrency=4 --crf=18
)
"$py" "$here/qa.py" "$job/out/$name.mp4" "$job/edit-plan.json"
