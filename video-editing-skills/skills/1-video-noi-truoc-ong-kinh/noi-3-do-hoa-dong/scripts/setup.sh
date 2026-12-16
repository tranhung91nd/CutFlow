#!/bin/bash
# Cài một lần. Tuỳ chọn dùng lại thứ đã có trên máy:
#   TH_PYTHON=/đường/dẫn/python               (đã có mlx_whisper)      -> không tạo .venv
set -e
SK="$(cd "$(dirname "$0")/.." && pwd)"
if [ -n "$TH_PYTHON" ]; then
  echo "$TH_PYTHON" > "$SK/.python"
elif [ ! -f "$SK/.python" ]; then
  python3 -m venv "$SK/.venv" && "$SK/.venv/bin/pip" -q install mlx-whisper && echo "$SK/.venv/bin/python" > "$SK/.python"
fi
command -v hyperframes >/dev/null || npm i -g hyperframes
G="$(npm root -g)/hyperframes/dist/vendor/npm"
mkdir -p "$SK/assets/vendor"
cp "$(ls -d "$G"/gsap@*/dist/gsap.min.js | tail -1)" "$SK/assets/vendor/gsap.min.js"
"$SK/scripts/doctor.sh"
