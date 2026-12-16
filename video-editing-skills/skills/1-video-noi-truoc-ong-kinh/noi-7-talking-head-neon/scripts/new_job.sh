#!/usr/bin/env bash
set -eu
if [ "$#" -ne 1 ]; then echo "Cách dùng  scripts/new_job.sh THƯ_MỤC_MỚI" >&2; exit 1; fi
mkdir "$1"
printf '%s\n' '{"subtitles":true,"cues":[]}' > "$1/neon-plan.json"
