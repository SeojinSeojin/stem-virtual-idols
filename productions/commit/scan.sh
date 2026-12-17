#!/usr/bin/env bash
set -eo pipefail
source scripts/_common.sh
mkdir -p work
scan() {
 node scripts/render.mjs --song 05-git-story --w "$2" --h "$3" --start 0 --end 43.2 --step 1 --debugShorts --scan "work/$1.json" >"work/$1.log" 2>&1
 "$PY" -c 'import json,sys; a=json.load(open(sys.argv[1])); print(sys.argv[1],len(a["frames_with_shorts_visible"])); assert not a["frames_with_shorts_visible"]' "work/$1.json"
}
scan wide-scan 640 360 & a=$!
scan tall-scan 360 640 & b=$!
wait "$a"
wait "$b"
