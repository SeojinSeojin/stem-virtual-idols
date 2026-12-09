#!/usr/bin/env bash
# Render one complete Under Pressure format from the pinned local inputs.
#   scripts/render_pvnrt.sh landscape
#   scripts/render_pvnrt.sh portrait
source "$(dirname "$0")/_common.sh"
cd "$ROOT"

FORMAT="${1:-landscape}"
case "$FORMAT" in
  landscape) W=1920; H=1080 ;;
  portrait) W=1080; H=1920 ;;
  *) printf 'Usage: %s landscape|portrait\n' "$0" >&2; exit 2 ;;
esac

SONG=03-pvnrt
OUT="output/$SONG"
SOURCE="songs/$SONG/pvnrt.mp3"
DURATION=$(python3 - "$SOURCE" <<'PY'
import hashlib, json, sys
from pathlib import Path
source = Path(sys.argv[1])
song = source.parent
manifest = json.loads((song / "character-provenance.json").read_text())
storyboard = json.loads((song / "storyboard.json").read_text())

def require_digest(path, want):
    with Path(path).open("rb") as handle:
        got = hashlib.file_digest(handle, "sha256").hexdigest()
    if got != want:
        raise SystemExit(f"Checksum mismatch: {path}")

require_digest(source, storyboard["audio"]["sha256"])
for member in ("yul", "haeon"):
    path = f"assets/characters/{member}/outfits/stage.vrm"
    require_digest(path, manifest["models"][path])
print(storyboard["audio"]["decoded_duration_s"])
PY
)
python3 src/storyboard/pvnrt.py
(cd src/web && node build.mjs)
mkdir -p "$OUT"
PICTURE="$OUT/under-pressure.$FORMAT.video.mp4"
DELIVERY="$OUT/under-pressure.$FORMAT.mp4"
node scripts/render.mjs --song "$SONG" --w "$W" --h "$H" --fps 30 --start 0 --end "$DURATION" \
  --preset "${PRESET:-fast}" --crf 16 --out "$PICTURE" </dev/null
media_ok "$PICTURE" "$W" "$H" "$DURATION"
ffmpeg -nostdin -v error -y -i "$PICTURE" -i "$SOURCE" -map 0:v:0 -map 1:a:0 \
  -c:v copy -c:a aac -b:a 320k -t "$DURATION" -movflags +faststart "$DELIVERY.part.mp4"
media_ok "$DELIVERY.part.mp4" "$W" "$H" "$DURATION" audio
mv "$DELIVERY.part.mp4" "$DELIVERY"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration -of compact "$DELIVERY"
