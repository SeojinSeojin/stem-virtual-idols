#!/usr/bin/env bash
# Resumable full-song render in independent chunks, then concat + mux original audio.
#   scripts/render_full.sh [song] [W] [H] [layout-tag]      e.g. scripts/render_full.sh 01-backpropagation 1920 1080 full
# Completed chunks (atomic rename by render.mjs) are skipped on re-run.
source "$(dirname "$0")/_common.sh"
SONG="${1:-01-backpropagation}"; W="${2:-1920}"; H="${3:-1080}"; TAG="${4:-full}"; CH="${CHUNK:-20}"
cd "$ROOT"
OUT="output/$SONG"
(cd src/web && node build.mjs)
# chunks are keyed by the exact build + storyboard + captions, so a changed build never reuses stale chunks
KEY=$(cat src/web/dist/bundle.js "songs/$SONG/storyboard.json" "output/$SONG/cues.json" | sha256sum | cut -c1-10)
CDIR="$OUT/chunks_${TAG}_${W}x${H}_${KEY}"; mkdir -p "$CDIR"; log "chunk dir $CDIR"
WAV="work/$SONG/audio.wav"
[ -f "$WAV" ] || { SRC="songs/$SONG/audio.wav"; [ -f "$SRC" ] || SRC="songs/$SONG/audio.mp3"; mkdir -p "work/$SONG"; ffmpeg -v error -y -i "$SRC" -map 0:a -c:a pcm_s16le "$WAV"; }
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WAV")
N=$(python3 -c "import math;print(math.ceil($DUR/$CH))")
: > "$CDIR/list.txt"
for i in $(seq 0 $((N-1))); do
  S=$(python3 -c "print(round($i*$CH,3))"); E=$(python3 -c "print(round(min(($i+1)*$CH,$DUR),3))")
  F="$CDIR/chunk_$(printf %03d $i).mp4"
  if [ ! -f "$F" ]; then log "chunk $i  $S-$E"; node scripts/render.mjs --song "$SONG" --w "$W" --h "$H" --start "$S" --end "$E" --out "$F" ${PRESET:+--preset $PRESET} | grep -E "done|WARN|error" ; else log "skip chunk $i (done)"; fi
  echo "file '$(basename "$F")'" >> "$CDIR/list.txt"
done
ffmpeg -v error -y -f concat -safe 0 -i "$CDIR/list.txt" -c copy "$CDIR/video.mp4"
FINAL="$OUT/$TAG.mp4"
ffmpeg -v error -y -i "$CDIR/video.mp4" -i "$WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -shortest -movflags +faststart "$FINAL.part.mp4" && mv "$FINAL.part.mp4" "$FINAL"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration -of compact "$FINAL"
log "wrote $FINAL"
