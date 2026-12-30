#!/usr/bin/env bash
# Same frame, different chunking: renders a range in one piece and again from the middle, losslessly, and compares them.
# Two runs of one identical command already differ by a pixel now and then (GPU rounding), so the limit is 65 dB, not equality.
#   scripts/check_determinism.sh <song> "<start> <mid> <end>" ["<start> <mid> <end>" ...]     exits 1 if any frame is below 65 dB
source "$(dirname "$0")/_common.sh"
SONG="$1"; shift; TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT; cd "$ROOT"; BAD=0; i=0
for R in "$@"; do read -r A M B <<<"$R"
  for V in "a $A" "b $M"; do read -r T S <<<"$V"; node scripts/render.mjs --song "$SONG" --start "$S" --end "$B" --w 640 --h 360 --lossless --out "$TMP/$i$T.mp4" >"$TMP/$i$T.log" 2>&1 & done; i=$((i + 1)); done
wait; i=0
for R in "$@"; do read -r A M B <<<"$R"
  P=$(ffmpeg -nostdin -v error -ss "$(python3 -c "print(round($M-$A,4))")" -i "$TMP/${i}a.mp4" -i "$TMP/${i}b.mp4" -lavfi "[0:v]setpts=N/30/TB[x];[1:v]setpts=N/30/TB[y];[x][y]psnr=stats_file=-" -f null - | grep -o 'psnr_avg:[^ ]*' | cut -d: -f2)
  python3 - "$R" $P <<'PY' || BAD=1
import sys
v=[float(x) for x in sys.argv[2:]]; lo=min(v) if v else 0
print(f"range {sys.argv[1]}: {len(v)} shared frames, {sum(x==float('inf') for x in v)} bit-identical, worst PSNR {lo:.1f} dB"); sys.exit(not v or lo<65)
PY
  i=$((i + 1)); done
exit $BAD
