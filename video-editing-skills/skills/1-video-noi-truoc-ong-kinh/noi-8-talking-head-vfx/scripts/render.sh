#!/usr/bin/env bash
set -eu
py="$HOME/.tour-ad-video/asr/bin/python"
if [ ! -x "$py" ]; then py=python3; fi
exec "$py" -B "$(dirname "$0")/render.py" "$@"
