#!/bin/bash
# Dùng: new_job.sh <video> <job_dir>
# Tạo job, đổi video về 1080x1920 30 fps (media/raw.mp4), chép lời vào analysis/.
set -e
SK="$(cd "$(dirname "$0")/.." && pwd)"; SRC="$1"; JOB="$2"
mkdir -p "$JOB/media/assets" "$JOB/analysis" "$JOB/out"
ffmpeg -v error -y -i "$SRC" -map 0:v:0 -map 0:a:0 -vf "fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" \
  -c:v libx264 -crf 17 -preset fast -c:a aac -b:a 192k -ar 48000 "$JOB/media/raw.mp4"
"$(cat "$SK/.python")" "$SK/scripts/transcribe.py" "$JOB/media/raw.mp4" "$JOB/analysis"
