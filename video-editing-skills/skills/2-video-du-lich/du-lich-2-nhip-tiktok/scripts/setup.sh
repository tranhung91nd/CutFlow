#!/bin/bash
# One-time setup on a Mac with Apple Silicon (M1/M2/M3/M4). Re-running is safe.
# Creates ~/.tour-ad-video/tts (VieNeu) and ~/.tour-ad-video/asr (mlx-whisper); HyperFrames runs through npx.
set -e
HOME_DIR="$HOME/.tour-ad-video"
command -v brew >/dev/null || { echo "Cài Homebrew trước: https://brew.sh"; exit 1; }
for p in ffmpeg node yt-dlp python@3.10 rclone; do brew list $p >/dev/null 2>&1 || brew install $p; done
PY=$(brew --prefix python@3.10)/bin/python3.10
xcode-select -p >/dev/null 2>&1 || xcode-select --install   # swiftc for OCR + PDFKit
mkdir -p "$HOME_DIR"
[ -x "$HOME_DIR/tts/bin/python" ] || $PY -m venv "$HOME_DIR/tts"
"$HOME_DIR/tts/bin/pip" install -q --upgrade pip
"$HOME_DIR/tts/bin/pip" install -q "vieneu==3.8.3" soundfile pillow librosa
[ -x "$HOME_DIR/asr/bin/python" ] || $PY -m venv "$HOME_DIR/asr"
"$HOME_DIR/asr/bin/pip" install -q --upgrade pip
"$HOME_DIR/asr/bin/pip" install -q "mlx-whisper==0.4.3" soundfile numpy pillow
npx --yes hyperframes@0.8.181 --version >/dev/null   # warm the npx cache + headless browser
echo "Xong. Kiểm tra: bash $(dirname "$0")/doctor.sh"
