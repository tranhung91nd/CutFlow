#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
for tool in ffmpeg ffprobe node python3; do command -v "$tool" >/dev/null || { echo "Thiếu $tool" >&2; exit 1; }; done
node -e 'const {createCanvas}=require("@napi-rs/canvas");createCanvas(2,2)'
node --check scripts/effects.cjs
py="$HOME/.tour-ad-video/asr/bin/python"
if [ ! -x "$py" ]; then py=python3; fi
"$py" -B -c 'import numpy' 2>/dev/null || echo "Cần NumPy cho hiệu ứng spectrum."
command -v swiftc >/dev/null || echo "Cần macOS và Swift cho tách người và bám tay tự động."
