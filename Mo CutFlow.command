#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH:/Applications/Gemini.app/Contents/Helpers"
fail() { echo "$1" >&2; echo "Xem CAI-DAT-CHO-CLAUDE.md trong thư mục CutFlow." >&2; exit 1; }
[ "$(uname -s)" = Darwin ] || fail 'Bản này cần macOS.'
[ -f web-app-mockup/server.mjs ] && [ -d "template-assets/Dat.Banquyen" ] && [ -d video-editing-skills/skills ] || fail 'Hãy giải nén đầy đủ và giữ nguyên cấu trúc thư mục.'
command -v node >/dev/null && node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' || fail 'Cần Node.js 22 trở lên.'

for tool in ffmpeg ffprobe yt-dlp python3 npm; do
  command -v "$tool" >/dev/null || echo "Chưa tìm thấy $tool. Một số tác vụ video sẽ bị giới hạn."
done
if command -v yt-dlp >/dev/null; then
  ytv=$(yt-dlp --version 2>/dev/null | cut -c1-10)
  ytd=$(date -j -f %Y.%m.%d "$ytv" +%s 2>/dev/null || date +%s)
  if [ $(( ($(date +%s) - ytd) / 86400 )) -gt 60 ]; then
    echo "yt-dlp bản $ytv đã cũ nên dễ lỗi tải YouTube 403. Cập nhật: brew upgrade yt-dlp (hoặc python3 -m pip install -U yt-dlp)."
  fi
fi
if ! command -v claude >/dev/null && ! command -v codex >/dev/null && ! command -v agy >/dev/null; then
  echo 'Cần cài và đăng nhập một công cụ AI để dùng chat và dựng với AI.'
fi
if [ ! -x "$HOME/.tour-ad-video/asr/bin/python" ] || [ ! -f "$HOME/.cache/huggingface/hub/models--mlx-community--whisper-large-v3-turbo/refs/main" ]; then
  echo 'Chép lời tự động cần cài Whisper theo hướng dẫn.'
fi
if [ "${1:-}" = --check ]; then
  node --check web-app-mockup/server.mjs
  python3 video-editing-skills/scripts/validate_package.py
  /usr/bin/swiftc -D WEB_BRIDGE -swift-version 5 -typecheck web-app-mockup/native/*.swift
  echo 'Đã kiểm tra mã nguồn CutFlow. Xem các cảnh báo công cụ ở trên nếu có.'
  exit 0
fi
exec node start.mjs
