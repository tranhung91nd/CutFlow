#!/bin/bash
# Tạo job mới: bash new_job.sh <thư_mục_job> <video_nguồn> [reel_mẫu]
SK="$(cd "$(dirname "$0")/.." && pwd)"
[ $# -lt 2 ] && { echo "Dùng: $0 <thư_mục_job> <video_nguồn> [reel_mẫu]"; exit 1; }
if [ -n "$3" ]; then exec python3 "$SK/scripts/reel.py" init "$1" --source "$2" --reference "$3"; fi
exec python3 "$SK/scripts/reel.py" init "$1" --source "$2"
