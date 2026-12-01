#!/usr/bin/env bash
# Render portrait shorts (1080x1920) for the windows in songs/<song>/highlights.json, with original audio excerpts.
#   scripts/render_shorts.sh [song] [W] [H]
source "$(dirname "$0")/_common.sh"
SONG="${1:-01-backpropagation}"; W="${2:-1080}"; H="${3:-1920}"
cd "$ROOT"
WAV="work/$SONG/audio.wav"
(cd src/web && node build.mjs)
"$PY" - "$SONG" <<'PY' > /tmp/stem_shorts_$$.txt
import json,sys; h=json.load(open(f"songs/{sys.argv[1]}/highlights.json"))["highlights"]
for x in h: print(x["id"], x["start"], x["end"], x["kind"])
PY
while read -r ID S E KIND; do
  OUT="output/$SONG/$ID.mp4"; V="output/$SONG/${ID}_video_${W}x${H}.mp4"
  [ -f "$OUT" ] && { log "skip $ID (done)"; continue; }
  LABEL=$([ "$KIND" = chorus ] && echo "chorus · 역전파" || echo "learning rate · overfitting · 학습률 · 과적합")
  [ -f "$V" ] || node scripts/render.mjs --song "$SONG" --w "$W" --h "$H" --start "$S" --end "$E" --out "$V" --short "$LABEL" | grep -E "done|WARN|error"
  DUR=$("$PY" -c "print(round($E-$S,3))")
  ffmpeg -v error -y -i "$V" -ss "$S" -t "$DUR" -i "$WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -shortest -movflags +faststart "$OUT.part.mp4" && mv "$OUT.part.mp4" "$OUT"
  ffprobe -v error -show_entries stream=codec_name,width,height:format=duration -of compact "$OUT"
done < /tmp/stem_shorts_$$.txt
rm -f /tmp/stem_shorts_$$.txt
