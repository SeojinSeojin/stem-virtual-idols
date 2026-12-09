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
  seol-beauty=3.63 bomi-beauty=6.22 bomi-full=6.95 \
  haeon-beauty=8.95 yul-beauty=11.35 group-hero=33.50
# The revised solo endings are close-ups. Use static solo moments for the full-length stills.
for pair in seol=3.48 haeon=8.90 yul=12.22; do
  t="${pair#*=}"
  node scripts/render.mjs --song 00-debut --quality hq_face --w 2160 --h 3840 --noHud \
    --cam '{"target":[0,0.87,0],"az":10,"el":8,"dist":3.71,"fov":32,"move":0,"endScale":1}' \
    --frames "$t" --stillType png --outdir "$out/portrait"
  mv "$out/portrait/$(printf 'still_%.2f.png' "$t")" "$out/portrait/${pair%=*}-full.png"
done
still_batch 3840 2160 "$out/landscape" \
  seol-bomi=14.37 seol-bomi-sky=16.85 seol-bomi-embrace=28.70 haeon-yul=21.23 group-sofa=24.82 group-campaign=30.40 group-hero=33.60
for form in group-hero group-campaign group-sofa; do
  ffmpeg -nostdin -v error -y -i "$out/landscape/$form.png" -vf "scale=1280:720:flags=lanczos" \
    -frames:v 1 -threads 1 "$out/thumbnails/$form.png"
done
