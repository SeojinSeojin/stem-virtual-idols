#!/usr/bin/env bash
# Render one complete Under Pressure format from the pinned local inputs.
#   scripts/render_pvnrt.sh landscape
#   scripts/render_pvnrt.sh portrait
source "$(dirname "$0")/_common.sh"
cd "$ROOT"

main() {
FORMAT="${1:-landscape}"
case "$FORMAT" in
  landscape) W=3840; H=2160 ;;
  portrait) W=2160; H=3840 ;;
  *) printf 'Usage: %s landscape|portrait [master|review|preview]\n' "$0" >&2; exit 2 ;;
esac

MODE=${2:-master}
case "$MODE" in
  master) ;;
  review) W=$((W / 2)); H=$((H / 2)) ;;
  preview) W=$((W / 6)); H=$((H / 6)) ;;
  *) echo "Expected master, review or preview" >&2; exit 2 ;;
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
for path, digest in manifest["models"].items():
    require_digest(path, digest)
print(storyboard["audio"]["decoded_duration_s"])
PY
)
python3 src/storyboard/pvnrt.py
(cd src/web && node build.mjs)
mkdir -p "$OUT"
exec 9>"$OUT/.$FORMAT-$MODE.lock"
flock 9
CHUNK=8
KEY=$(render_key "$SONG" "$DURATION" "$CHUNK" "$W" "$H" "${STEM_GL:-}" hq pvnrt-bt709-v1 \
  "$(sha256 "songs/$SONG/render-storyboard.json")" "$(sha256 "$SOURCE")")
CACHE="$OUT/chunks_pvnrt_${FORMAT}_${W}x${H}_$KEY"
mkdir -p "$CACHE"
JOBS=${PVNRT_JOBS:-1}
[[ "$JOBS" =~ ^[1-8]$ ]] || { echo "PVNRT_JOBS must be 1 through 8" >&2; exit 2; }

render_chunk() {
  local start="$1" end len file chunk
  end=$((start+CHUNK))
  if ((end > ${DURATION%.*})); then end=$DURATION; fi
  len=$(awk -v start="$start" -v end="$end" 'BEGIN {print end-start}')
  file=$(printf 'chunk_%03d.mp4' "$start")
  chunk="$CACHE/$file"
  if ! media_ok "$chunk" "$W" "$H" "$len"; then
    node scripts/render.mjs --song "$SONG" --w "$W" --h "$H" --fps 30 --start "$start" --end "$end" \
      --preset slow --crf 14 --tune animation --quality hq --out "$chunk" </dev/null | tee "$CACHE/$file.log" || return
    media_ok "$chunk" "$W" "$H" "$len" || return
  fi
  if [[ "$MODE" != preview && -n "${PVNRT_BACKUP_TAG:-}" ]]; then
    python3 - "$CACHE/$file.log" "$W" "$H" <<'PYLOG' || return
import json, sys
from pathlib import Path
log = Path(sys.argv[1]).read_text()
info = json.loads(next(line.removeprefix("renderer: ") for line in log.splitlines()
                       if line.startswith("renderer: ")))
size = [int(sys.argv[2]), int(sys.argv[3])]
assert info["canvas"] == info["sceneTarget"] == size, info
assert info["maxSamples"] >= 8 and info["quality"]["msaa"] == 8, info
assert info["quality"]["a2c"] and info["quality"]["aniso"] == 8, info
assert "NVIDIA" in info["gpu"], info
PYLOG
    scripts/backup_pvnrt_chunk.sh "$PVNRT_BACKUP_TAG" "$chunk"
  fi
}

worker() {
  local start
  for ((start=$1 * CHUNK; start<${DURATION%.*}; start+=CHUNK * JOBS)); do
    render_chunk "$start" || return
  done
}

pids=()
for ((worker_index=0; worker_index<JOBS; worker_index++)); do
  worker "$worker_index" &
  pids+=("$!")
done
failed=0
for pid in "${pids[@]}"; do
  wait "$pid" || failed=1
done
[[ "$failed" == 0 ]] || exit 1
: > "$CACHE/list.txt.tmp"
for ((start=0; start<${DURATION%.*}; start+=CHUNK)); do
  printf "file 'chunk_%03d.mp4'\n" "$start" >> "$CACHE/list.txt.tmp"
done
mv "$CACHE/list.txt.tmp" "$CACHE/list.txt"
DELIVERY="$OUT/under-pressure.$FORMAT.mp4"
if [[ "$MODE" == preview ]]; then DELIVERY="$OUT/under-pressure.$FORMAT.preview.mp4"; fi
if [[ "$MODE" == review ]]; then DELIVERY="$OUT/under-pressure.$FORMAT.review.mp4"; fi
ffmpeg -nostdin -v error -xerror -y -f concat -safe 0 -i "$CACHE/list.txt" -i "$SOURCE" \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a alac -sample_fmt s32p -movflags +faststart "$DELIVERY.part.mp4"
media_ok "$DELIVERY.part.mp4" "$W" "$H" "$DURATION"
python3 scripts/verify_pvnrt.py "$DELIVERY.part.mp4" "$W" "$H" > "$DELIVERY.verification.json.tmp"
mv "$DELIVERY.part.mp4" "$DELIVERY"
mv "$DELIVERY.verification.json.tmp" "$DELIVERY.verification.json"
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,color_space:format=duration -of compact "$DELIVERY"
}

main "$@"
exit
