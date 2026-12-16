#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
for tool in node ffmpeg ffprobe; do command -v "$tool" >/dev/null || { echo "Thiếu $tool" >&2; exit 1; }; done
node scripts/render.cjs --check
