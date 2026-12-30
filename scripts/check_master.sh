#!/usr/bin/env bash
# Compare every frame of a master with the approved preview of the same build. Finds one-frame render glitches
# (e.g. a black tile) that contact sheets miss.   scripts/check_master.sh MASTER PREVIEW
set -euo pipefail
[ $# -eq 2 ] || { echo "usage: check_master.sh MASTER PREVIEW" >&2; exit 2; }
S=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$2"); W=${S%,*}; H=${S#*,}
ffmpeg -nostdin -v error -i "$1" -i "$2" -lavfi "[0:v]scale=$W:$H:flags=area,format=yuv420p[a];[1:v]format=yuv420p[b];[a][b]psnr=stats_file=-" -an -f null - </dev/null |
python3 -c '
import re, statistics as st, sys
v = [float(m) for m in re.findall(r"psnr_avg:(\S+)", sys.stdin.read())]
if not v: sys.exit("no frames compared")
bad = []
for i, x in enumerate(v):
    near = v[max(0, i - 15):i] + v[i + 1:i + 16]
    if x < 24 or x < st.median(near) - 5: bad.append((i, round(i / 30, 2), x))
print("frames", len(v), "lowest PSNR", min(v), "suspect frames (index, s, dB):", bad)
sys.exit(1 if bad else 0)'
