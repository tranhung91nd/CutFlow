#!/bin/bash
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
tpl="$root/assets/remotion"
if [ -z "${TH_PYTHON:-}" ]; then
  python3 -m venv "$root/.venv"
  "$root/.venv/bin/python" -m pip install numpy mlx-whisper
fi
if [ ! -x "$tpl/node_modules/.bin/remotion" ]; then
  if [ -n "${TH_NODE_MODULES:-}" ]; then
    ln -s "$(cd "$TH_NODE_MODULES" && pwd)" "$tpl/node_modules"
  else
    (cd "$tpl" && npm ci --no-audit --no-fund)
  fi
fi
"$root/scripts/doctor.sh"
