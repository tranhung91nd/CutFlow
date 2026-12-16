#!/bin/bash
# Cài một lần. Tuỳ chọn dùng lại thứ đã có trên máy:
#   TH_NODE_MODULES=/đường/dẫn/node_modules  (Remotion 4.0.484 có sẵn) -> tạo liên kết thay vì npm ci
#   TH_PYTHON=/đường/dẫn/python               (đã có mlx_whisper)      -> không tạo .venv
set -e
SK="$(cd "$(dirname "$0")/.." && pwd)"
TPL="$SK/assets/remotion"
if [ ! -e "$TPL/node_modules" ]; then
  if [ -n "$TH_NODE_MODULES" ]; then ln -s "$TH_NODE_MODULES" "$TPL/node_modules"; else (cd "$TPL" && npm ci); fi
fi
if [ -n "$TH_PYTHON" ]; then
  echo "$TH_PYTHON" > "$SK/.python"
elif [ ! -f "$SK/.python" ]; then
  python3 -m venv "$SK/.venv" && "$SK/.venv/bin/pip" -q install mlx-whisper && echo "$SK/.venv/bin/python" > "$SK/.python"
fi
"$SK/scripts/doctor.sh"
