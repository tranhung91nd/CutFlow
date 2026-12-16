#!/bin/bash
set -eu
root="$(cd "$(dirname "$0")/.." && pwd)"
py="${TH_PYTHON:-$root/.venv/bin/python}"
src="${1:?Cần đường dẫn video MP4}"
job="${2:?Cần thư mục dự án mới}"
test -f "$src" || { echo "Thiếu video $src"; exit 1; }
mkdir "$job"
mkdir "$job/media" "$job/work" "$job/out"
cp "$src" "$job/media/main.mp4"
cd "$job"
ffmpeg -v error -i media/main.mp4 -vf "fps=1,scale=135:240,tile=8x6" -q:v 2 work/main-%02d.jpg
"$py" - <<'PY'
import json, mlx_whisper
r = mlx_whisper.transcribe("media/main.mp4", path_or_hf_repo="mlx-community/whisper-large-v3-turbo", word_timestamps=True)
with open("work/words.json","w") as f:
    json.dump(r["segments"],f,ensure_ascii=False)
PY
