#!/usr/bin/env bash
# Invoke from repository root. Existing render driver, setup, mux and QA vocabulary.
set -eo pipefail
source scripts/_common.sh
song=05-git-story
out=output/$song
repo=SeojinSeojin/stem-virtual-idols-artifacts
tag=commit-to-you-20261217
ensure_wav "$song"
export STEM_QUALITY=hq
# Bind cache to the exact song fixture, selected VRMs and bundle, even for linked assets.
key=$( { sha256sum scripts/{render,gl_flags}.mjs src/web/{dist/bundle.js,index.html} songs/$song/*.json songs/$song/*.sha256 "$out/cues.json" assets/cast.json assets/fonts/*.otf; echo hq-slow-14-animation-30-v1; } | sha256sum | cut -c1-12)
dir="$out/native-$key"
mkdir -p "$dir"
printf '%s\n' "$dir" >work/native-dir
backup() {
  local file=$1 name hash old
  name=$(basename "$file");hash=$(sha256 "$file")
  for attempt in 1 2 3; do
    old=$(gh api "repos/$repo/releases/tags/$tag" --jq ".assets[]|select(.name==\"$name\")|.digest") || continue
    if [[ "$old" == "sha256:$hash" ]]; then return 0; fi
    if [[ -n "$old" ]]; then echo "Different existing $name" >&2; return 1; fi
    gh release upload "$tag" "$file" -R "$repo" && return 0
    sleep 3
  done
  return 1
}
# Boundaries coincide with actual cuts. Render 1.5 s of spring history before each chunk.
cuts=(0 242 476 607 799 897 998 1171 1296)
chunk() {
  local side=$1 n=$2 w=3840 h=2160
  if [[ "$side" == portrait ]];then w=2160; h=3840;fi
  local f="$dir/$key-$side-$n.mp4" start end dur
  read -r start end dur < <(python3 -c "a=${cuts[n]};b=${cuts[n+1]};print(a/30,b/30,(b-a)/30)")
  if ! media_ok "$f" "$w" "$h" "$dur"; then
    node scripts/render.mjs --song "$song" --w "$w" --h "$h" --start "$start" --end "$end" --quality hq --preset slow --crf 14 --tune animation --fps 30 --out "$f" >"$f.log" 2>&1
    media_ok "$f" "$w" "$h" "$dur"
  fi
  echo "$(date -u) $f"
  backup "$f"
}
finish() {
  local side=$1 w=3840 h=2160
  if [[ "$side" == portrait ]];then w=2160; h=3840;fi
  local f="$out/commit-to-you-$side-4k.mp4"
  for n in {0..7}; do echo "file '$key-$side-$n.mp4'";done >"$dir/$side.txt"
  ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$dir/$side.txt" -i "$WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart "$f.part.mp4"
  media_ok "$f.part.mp4" "$w" "$h" 43.2 audio
  mv "$f.part.mp4" "$f"
  backup "$f"
}
case "${1:-render}" in
  one) chunk "$2" "$3";;
  finish) finish "$2";;
  render)
    sha256sum -c songs/$song/{source,models}.sha256
    node productions/commit/verify.mjs
    "$PY" productions/commit/gate.py
    for n in 0 1 2 3 4 5 6 7;do for side in landscape portrait; do echo "$side $n"; done;done |
      xargs -P "${JOBS:-2}" -n2 bash productions/commit/master.sh one
    finish landscape
    finish portrait;;
esac
