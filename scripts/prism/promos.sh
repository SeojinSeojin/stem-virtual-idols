#!/usr/bin/env bash
# Native-resolution promotional frames drawn from the approved PRISM timeline.
source "$(dirname "$0")/../_common.sh"
cd "$ROOT"
out=output/prism/promos
mkdir -p "$out/portrait" "$out/landscape" "$out/thumbnails"
still_batch() {
  local size_x="$1" size_y="$2" dir="$3"
  shift 3
  local pair t joined="" file
  for pair in "$@"; do
    t="${pair#*=}"
    joined="${joined:+$joined,}$t"
  done
  node scripts/render.mjs --song 00-debut --quality hq_face --w "$size_x" --h "$size_y" \
    --frames "$joined" --stillType png --outdir "$dir"
  for pair in "$@"; do
    t="${pair#*=}"
    file="$(printf 'still_%.2f.png' "$t")"
    mv "$dir/$file" "$dir/${pair%=*}.png"
  done
}
still_batch 2160 3840 "$out/portrait" \
  seol-beauty=4.58 seol-full=5.76 bomi-beauty=8.53 bomi-full=9.30 \
  haeon-beauty=1.32 haeon-full=13.40 yul-beauty=27.62 yul-full=17.45 group-hero=33.50
still_batch 3840 2160 "$out/landscape" \
  seol-bomi=19.45 haeon-yul=23.70 group-sofa=26.45 group-campaign=30.40 group-hero=33.60
for form in group-hero group-campaign group-sofa; do
  ffmpeg -nostdin -v error -y -i "$out/landscape/$form.png" -vf "scale=1280:720:flags=lanczos" \
    -frames:v 1 -threads 1 "$out/thumbnails/$form.png"
done
