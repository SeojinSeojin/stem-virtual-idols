#!/usr/bin/env bash
# Quality-audit render matrix: lossless RGB mezzanines of the same window at several sizes/profiles.
set -uo pipefail
cd "$(dirname "$0")/../.."
export PATH="$PWD/.tools/node/bin:$PATH"
OUT=output/quality-audit/mezz; mkdir -p "$OUT"
S=49.4; E=53.6; SONG=00-nexttoken
run() { # name W H quality [extra...]
  local n=$1 w=$2 h=$3 q=$4; shift 4
  [ -f "$OUT/$n.mp4" ] && { echo "skip $n"; return; }
  local t0=$(date +%s.%N)
  node scripts/render.mjs --song $SONG --w $w --h $h --start $S --end $E --quality $q --lossless --out "$OUT/$n.mp4" "$@" </dev/null 2>&1 | grep -E "^done|renderer|WARN|rror" | grep -v "page\] Failed"
  echo "TIMING $n wall=$(python3 -c "print(round($(date +%s.%N)-$t0,2))")"
}
run L1080_legacy 1920 1080 legacy
run L1080_hq     1920 1080 hq
run L1080_face   1920 1080 hq_face
run L1440_legacy 2560 1440 legacy
run L1440_hq     2560 1440 hq
run L1440_face   2560 1440 hq_face
run L1440_smaa   2560 1440 hq_smaa
run L2160_face   3840 2160 hq_face
run V1080_legacy 1080 1920 legacy --short "learning rate"
run V1440_face   1440 2560 hq_face --short "learning rate"
echo MATRIX_DONE
