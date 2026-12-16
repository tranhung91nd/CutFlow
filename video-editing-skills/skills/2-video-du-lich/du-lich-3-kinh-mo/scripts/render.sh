#!/bin/bash
# Render the job.  Usage: bash render.sh <job> draft|final [name]
#   draft -> out/<name>-draft-720p.mp4 (dùng cho các vòng sửa)
#   final -> out/<name>-1080p.mp4      (chỉ render khi người dùng đã chốt)
set -e
JOB="$(cd "$1" && pwd)"; MODE="${2:-draft}"; NAME="${3:-video}"
cd "$JOB/hyperframes"
if [ "$MODE" = final ]; then
  npx --yes hyperframes@0.8.181 render -q delivery -o "$JOB/out/$NAME-1080p.mp4" --quiet > "$JOB/out/render.log" 2>&1
  echo "$JOB/out/$NAME-1080p.mp4"
else
  npx --yes hyperframes@0.8.181 render -q draft -o "$JOB/out/_draft-1080.mp4" --quiet > "$JOB/out/render.log" 2>&1
  ffmpeg -v error -y -i "$JOB/out/_draft-1080.mp4" -vf scale=720:1280 -c:v libx264 -crf 22 -preset fast -c:a aac -b:a 160k -movflags +faststart "$JOB/out/$NAME-draft-720p.mp4"
  echo "$JOB/out/$NAME-draft-720p.mp4"
fi
