#!/usr/bin/env bash
set -eu
if [ "$#" -ne 1 ]; then echo 'scripts/new_job.sh THƯ_MỤC_MỚI' >&2; exit 1; fi
mkdir "$1"
printf '%s\n' '{"tracks":{},"events":[],"sounds":[]}' > "$1/vfx-plan.json"
