#!/usr/bin/env bash
set -eo pipefail
source scripts/_common.sh
s=05-git-story
o=output/$s
mkdir -p "$o" "work/$s"
ensure_wav "$s"
"$PY" productions/commit/click.py "$WAV"
CLICK_WAV=work/commit-click.wav
render_preview() {
  local view=$1 w=$2 h=$3
  node scripts/render.mjs --song "$s" --w "$w" --h "$h" --start 0 --end 43.2 --fps 30 --quality hq --out "work/$s/$view.mp4" >"work/$view.log" 2>&1
  ffmpeg -loglevel error -y -i "work/$s/$view.mp4" -i "$CLICK_WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart "$o/$view.mp4"
  media_ok "$o/$view.mp4" "$w" "$h" 43.2 audio
  local clean="$o/${view}-music.mp4"
  ffmpeg -loglevel error -y -i "work/$s/$view.mp4" -i "$WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart "$clean"
  media_ok "$clean" "$w" "$h" 43.2 audio
}
render_preview together-landscape 960 540 & a=$!
render_preview together-portrait 540 960 & b=$!
wait "$a"
wait "$b"
