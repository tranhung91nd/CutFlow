#!/bin/bash
# Create a job folder with the template, default music and default voice.  Usage: bash new_job.sh <job-dir>
set -e
JOB="$1"; [ -n "$JOB" ] || { echo "usage: new_job.sh <job-dir>"; exit 1; }
SK="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$JOB"/{voice/takes,music,source/raw,work,out,hyperframes}
cp -Rn "$SK/assets/hyperframes/." "$JOB/hyperframes/"
# Nhạc nền không đóng gói (bản quyền): đặt file vào assets/music/bgm.mp3 của skill, hoặc music/bgm.wav của job.
if [ ! -f "$JOB/music/bgm.wav" ]; then
  if [ -f "$SK/assets/music/bgm.mp3" ]; then ffmpeg -v error -i "$SK/assets/music/bgm.mp3" -ac 2 -ar 48000 "$JOB/music/bgm.wav"
  else echo "Chưa có nhạc nền: đặt file nhạc vào $JOB/music/bgm.wav trước khi chạy mix_audio.py"; fi
fi
# Giọng mặc định của mẫu: Đoan Trang (VieNeu, nữ Bắc).
[ -f "$JOB/voice/script.json" ] || printf '{"voice": "Đoan Trang", "sentences": []}\n' > "$JOB/voice/script.json"
bash "$SK/scripts/use_theme.sh" "$JOB" nhip-tiktok
echo "Job: $JOB"
