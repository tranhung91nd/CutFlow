#!/bin/bash
# Cài runtime cho mẫu Studio Trắng Đỏ. Mặc định profile chair (người + ghế, cần Mac Apple Silicon).
# Ví dụ: bash setup.sh --profile person --asr mlx
SK="$(cd "$(dirname "$0")/.." && pwd)"
args=("$@"); [[ " $* " == *" --profile "* ]] || args=(--profile chair "${args[@]}")
exec python3 "$SK/scripts/setup_runtime.py" "${args[@]}"
