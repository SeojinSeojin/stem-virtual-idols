#!/usr/bin/env bash
# Cut director-review clips from the finished previews (review copies only: re-encoded, original audio).
#   scripts/review_clips.sh <song> "<name> <start> <end>" ...
source "$(dirname "$0")/_common.sh"; SONG="$1"; shift; O="$ROOT/output/$SONG"
for C in "$@"; do read -r N A B <<<"$C"
  for F in "preview landscape" "preview_portrait portrait"; do read -r V L <<<"$F"
    ffmpeg -nostdin -v error -y -ss "$A" -to "$B" -i "$O/$V.mp4" -ss "$A" -to "$B" -i "$ROOT/songs/$SONG/audio.mp3" -map 0:v -map 1:a \
      -c:v libx264 -crf 16 -preset medium -tune animation -c:a aac -b:a 256k -movflags +faststart "$O/review_${N}_$L.mp4" & done; done; wait
