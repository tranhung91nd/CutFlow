#!/bin/bash
# Áp mẫu giao diện cho job.  Usage: bash use_theme.sh <job> <theme>
#   theme = tên thư mục trong themes/ (nhip-tiktok, áp sẵn khi tạo job) hoặc "goc" (mẫu gốc vàng-navy)
#   Chạy lại build_html.py sau khi đổi mẫu.
set -e
SKILL="$(cd "$(dirname "$0")/.." && pwd)"
JOB="$(cd "$1" && pwd)"; NAME="$2"; SRC="$JOB/hyperframes/src"
BASE="$SKILL/assets/hyperframes/src/template.tpl"
if [ "$NAME" = goc ]; then
  cp "$BASE" "$SRC/template.tpl"; rm -f "$SRC/theme.json"; echo "đã về mẫu gốc"; exit 0
fi
TH="$SKILL/themes/$NAME"
[ -f "$TH/theme.css" ] || { echo "không có mẫu: $NAME — chọn một trong: $(ls "$SKILL/themes" | tr '\n' ' ')"; exit 1; }
python3 - "$BASE" "$TH/theme.css" "$SRC/template.tpl" <<'PY'
import sys
base, css, out = (open(p, encoding="utf-8").read() if i < 2 else p for i, p in enumerate(sys.argv[1:]))
i = base.rindex("</style>")
open(out, "w", encoding="utf-8").write(base[:i] + "\n      /* ---- theme ---- */\n" + css + base[i:])
PY
cp "$TH/theme.json" "$SRC/theme.json"
mkdir -p "$JOB/hyperframes/assets/fonts"; cp "$TH"/fonts/*.ttf "$JOB/hyperframes/assets/fonts/"
echo "đã áp mẫu $NAME"
