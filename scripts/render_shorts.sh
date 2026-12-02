#!/usr/bin/env bash
# Render portrait shorts (1080x1920) for the windows in songs/<song>/highlights.json, with original audio excerpts.
#   scripts/render_shorts.sh [song] [W] [H]
source "$(dirname "$0")/_common.sh"
SONG="${1:-01-backpropagation}"; W="${2:-1080}"; H="${3:-1920}"
cd "$ROOT"
ensure_wav "$SONG"
(cd src/web && node build.mjs)
[ -f "songs/$SONG/highlights.json" ] || { echo "songs/$SONG/highlights.json missing (no shorts defined for this song)"; exit 1; }
KEY=$(render_key "$SONG" "${STEM_GL:-}")
SDIR="output/$SONG/shorts_${W}x${H}_${KEY}"; mkdir -p "$SDIR"; log "shorts dir $SDIR"
LIST="$SDIR/list.tsv"
"$PY" - "$SONG" <<'PY' > "$LIST"
import json,sys; h=json.load(open(f"songs/{sys.argv[1]}/highlights.json"))["highlights"]
for x in h:
    lab = x.get("label") or ("chorus  역전파" if x["kind"] == "chorus" else "learning rate  overfitting  학습률  과적합")
    print(x["id"], x["start"], x["end"], lab, sep="\t")
PY
while IFS=$'\t' read -r ID S E LABEL; do
  OUT="$SDIR/$ID.mp4"; V="$SDIR/${ID}_video.mp4"
  [ -f "$OUT" ] && { log "skip $ID (done)"; cp -f "$OUT" "output/$SONG/$ID.mp4"; continue; }
  [ -f "$V" ] || node scripts/render.mjs --song "$SONG" --w "$W" --h "$H" --start "$S" --end "$E" --out "$V" --short "$LABEL" | grep -E "done|WARN|error"
  DUR=$("$PY" -c "print(round($E-$S,3))")
  ffmpeg -v error -y -i "$V" -ss "$S" -t "$DUR" -i "$WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -shortest -movflags +faststart "$OUT.part.mp4" && mv "$OUT.part.mp4" "$OUT"
  cp -f "$OUT" "output/$SONG/$ID.mp4"
  ffprobe -v error -show_entries stream=codec_name,width,height:format=duration -of compact "$OUT"
done < "$LIST"
