#!/bin/bash
# Kiểm tra đủ công cụ cho mẫu Studio Trắng Đỏ.
CACHE="${STUDIO_REEL_CACHE:-$HOME/.cache/studio-talking-head-reel}"; MODELS="${STUDIO_REEL_MODEL_DIR:-$CACHE/models}"; ok=1
chk(){ if eval "$2" >/dev/null 2>&1; then echo "ok   $1"; else echo "THIẾU $1  ->  $3"; ok=0; fi; }
chk ffmpeg "command -v ffmpeg" "brew install ffmpeg"
chk "Node.js + npm" "command -v npm" "brew install node"
chk "Python 3.10+" "python3 -c 'import sys; assert sys.version_info >= (3, 10)'" "brew install python"
chk "Runtime Python" "test -x '$CACHE/venv/bin/python'" "bash scripts/setup.sh"
chk "HyperFrames" "command -v hyperframes || test -x '$CACHE/node/node_modules/.bin/hyperframes'" "bash scripts/setup.sh"
chk "Mô hình tách người (RVM)" "test -f '$MODELS/rvm/rvm_resnet50_fp32.torchscript'" "bash scripts/setup.sh --profile person"
[ -d "$MODELS/sam2.1-tiny-coreml" ] && echo "ok   Mô hình tách ghế (SAM 2.1)" || echo "--   Chưa có mô hình tách ghế: chỉ cần khi giữ ghế (bash scripts/setup.sh)"
[ $ok = 1 ] && echo "Sẵn sàng." || exit 1
