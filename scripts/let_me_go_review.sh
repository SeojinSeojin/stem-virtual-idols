#!/usr/bin/env bash
# v2 director review and previews only. No master targets.
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
song=03-memoryleak
out="output/$song/v2-machine"
mkdir -p "$out"
render_review() {
  local tag=$1 w=$2 h=$3 start=$4 stop=$5
  local silent="$out/$tag.video.mp4"
  node scripts/render.mjs --song "$song" --w "$w" --h "$h" --start "$start" --end "$stop" \
    --fps 30 --quality hq --tune animation --preset fast --crf 14 --out "$silent" >"$out/$tag.log" 2>&1
  local duration
  duration=$(python3 -c "print($stop-$start)")
  ffmpeg -v error -nostdin -y -i "$silent" -ss "$start" -t "$duration" -i "$WAV" \
    -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart "$out/$tag.mp4"
  media_ok "$out/$tag.mp4" "$w" "$h" "$duration" audio
}
case "${1:-}" in
  check)
    python3 src/storyboard/garbagecollection.py
    node scripts/test_gc.mjs | tee "$out/semantic.txt"
    (cd src/web && node build.mjs)
    node scripts/motion_qa.mjs --song "$song" | tee "$out/motion.txt"
    ensure_wav "$song"
    ;;
  clips|previews)
    ensure_wav "$song"
    node scripts/motion_qa.mjs --song "$song"
    if [[ $1 == clips ]]; then
      render_review A-memory 960 540 6 17.866666667 &
      a=$!
      render_review B-trace 360 640 10.466666667 25.266666667 &
      b=$!
      render_review C-farewell 960 540 25.266666667 38.76 &
      c=$!
      wait "$a"; wait "$b"; wait "$c"
    else
      render_review v2-landscape 960 540 0 38.76 &
      a=$!
      render_review v2-portrait 540 960 0 38.76 &
      b=$!
      wait "$a"; wait "$b"
    fi ;;
  *) echo "Use check, clips or previews" >&2; exit 2 ;;
esac
