#!/bin/bash
# Kiểm tra đủ công cụ cho mẫu Đồ Hoạ Động.
SK="$(cd "$(dirname "$0")/.." && pwd)"; ok=1
chk(){ if eval "$2" >/dev/null 2>&1; then echo "ok   $1"; else echo "THIẾU $1  ->  $3"; ok=0; fi; }
chk ffmpeg "command -v ffmpeg" "brew install ffmpeg"
chk node "command -v node" "brew install node"
chk "HyperFrames (Nhịp Nhanh, Đồ Hoạ Động)" "command -v hyperframes" "npm i -g hyperframes"
chk "GSAP" "test -f '$SK/assets/vendor/gsap.min.js'" "scripts/setup.sh"
chk "Whisper (mlx_whisper)" "\"\$(cat '$SK/.python')\" -c 'import mlx_whisper'" "scripts/setup.sh hoặc TH_PYTHON=..."
[ $ok = 1 ] && echo "Sẵn sàng." || exit 1
