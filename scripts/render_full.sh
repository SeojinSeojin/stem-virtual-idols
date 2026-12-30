#!/usr/bin/env bash
# Resumable full-song render in independent chunks, then concat + mux original audio.
#   scripts/render_full.sh [song] [W] [H] [layout-tag]      e.g. scripts/render_full.sh 01-backpropagation 2560 1440 full
#   Default size 3840x2160 (owner 2026-12-09: best quality even if slow; docs/QUALITY_AUDIT_1440P.md); 2560 1440 and 1920 1080 still work.
#   env: CHUNK (seconds, default 20), PRESET (x264 preset, default slow), CRF (default 14), TUNE (x264 tune, default animation), STEM_GL (GL backend),
#        JOBS (chunks rendered at the same time, default 1; the renderer is CPU/readback-bound, so 4-6 on a 16-core machine),
#        STEM_QUALITY (render profile, default hq; legacy = published 1080p look), START/END (smoke test range)
# Completed chunks (atomic rename by render.mjs) are reused only if ffprobe confirms size and duration.
# Every subprocess gets stdin from /dev/null, and the script is fully parsed before it runs (main() wrapper),
# so editing it during a long render can't break the running copy.
source "$(dirname "$0")/_common.sh"

main() {
  local SONG="${1:-01-backpropagation}" W="${2:-3840}" H="${3:-2160}" TAG="${4:-full}" CH="${CHUNK:-20}"
  cd "$ROOT"
  local OUT="output/$SONG"
  (cd src/web && node build.mjs) </dev/null
  scripts/build_wardrobe.sh --if-missing </dev/null
  ensure_wav "$SONG"
  motion_gate "$SONG"
  # chunks are keyed by the exact build + storyboard + captions + assets, so a changed build never reuses stale chunks
  local KEY CDIR DUR T0 T1 N
  export STEM_QUALITY="${STEM_QUALITY:-hq}"
  KEY=$(render_key "$SONG" "$CH" "${PRESET:-slow}" "${CRF:-14}" "${TUNE:-animation}" "${STEM_GL:-}" "$STEM_QUALITY" "full-format-2-bt709")
  CDIR="$OUT/chunks_${TAG}_${W}x${H}_${KEY}"; mkdir -p "$CDIR"; log "chunk dir $CDIR"
  DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WAV" </dev/null)
  T0="${START:-0}"; T1="${END:-$DUR}"
  [[ "$T0" =~ ^[0-9]+(\.[0-9]+)?$ && "$T1" =~ ^[0-9]+(\.[0-9]+)?$ ]] || { echo "bad START/END: $T0 $T1" >&2; exit 1; }
  N=$(python3 -c "import math;print(math.ceil(($T1-$T0)/$CH - 1e-9))")
  [ "$N" -ge 1 ] || { echo "empty range $T0..$T1" >&2; exit 1; }
  local i S E LEN F
  # optional parallel pass: frames are addressed by time, so chunks are independent; the loop below verifies every chunk
  if [ "${JOBS:-1}" -gt 1 ]; then
    for ((i = 0; i < N; i++)); do
      S=$(python3 -c "print(f'{$T0+$i*$CH:.3f}')"); E=$(python3 -c "print(f'{min($T0+($i+1)*$CH,$T1):.3f}')"); LEN=$(python3 -c "print(f'{$E-$S:.3f}')")
      F="$CDIR/chunk_$(printf %03d "$i")_${S}.mp4"; [ -f "$F" ] && media_ok "$F" "$W" "$H" "$LEN" && continue
      while [ "$(jobs -rp | wc -l)" -ge "$JOBS" ]; do wait -n || true; done
      log "chunk $i  $S-$E (parallel)"
      node scripts/render.mjs --song "$SONG" --w "$W" --h "$H" --start "$S" --end "$E" --out "$F" --preset "${PRESET:-slow}" --crf "${CRF:-14}" --tune "${TUNE:-animation}" --quality "$STEM_QUALITY" </dev/null > "$F.log" 2>&1 &
    done
    wait || true
  fi
  : > "$CDIR/list.txt.tmp"
  for ((i = 0; i < N; i++)); do
    S=$(python3 -c "print(f'{$T0+$i*$CH:.3f}')"); E=$(python3 -c "print(f'{min($T0+($i+1)*$CH,$T1):.3f}')")
    LEN=$(python3 -c "print(f'{$E-$S:.3f}')")
    F="$CDIR/chunk_$(printf %03d "$i")_${S}.mp4"
    if [ -f "$F" ] && media_ok "$F" "$W" "$H" "$LEN"; then
      log "skip chunk $i (verified)"
    else
      [ -f "$F" ] && { log "discarding invalid $F"; rm -f "$F"; }
      log "chunk $i  $S-$E"
      node scripts/render.mjs --song "$SONG" --w "$W" --h "$H" --start "$S" --end "$E" --out "$F" --preset "${PRESET:-slow}" --crf "${CRF:-14}" --tune "${TUNE:-animation}" --quality "$STEM_QUALITY" </dev/null \
        | { grep -E "done|WARN|error" || true; }
      media_ok "$F" "$W" "$H" "$LEN" || { echo "chunk $i failed verification ($F)" >&2; rm -f "$F"; exit 1; }
    fi
    echo "file '$(basename "$F")'" >> "$CDIR/list.txt.tmp"
  done
  mv "$CDIR/list.txt.tmp" "$CDIR/list.txt"
  ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$CDIR/list.txt" -c copy "$CDIR/video.part.mp4" </dev/null
  mv "$CDIR/video.part.mp4" "$CDIR/video.mp4"
  local FINAL="$OUT/$TAG.mp4" LENALL
  LENALL=$(python3 -c "print(f'{$T1-$T0:.3f}')")
  ffmpeg -nostdin -v error -y -i "$CDIR/video.mp4" -ss "$T0" -t "$LENALL" -i "$WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k \
    -movflags +faststart "$FINAL.part.mp4" </dev/null
  media_ok "$FINAL.part.mp4" "$W" "$H" "$LENALL" audio || { echo "final mux failed verification" >&2; exit 1; }
  mv "$FINAL.part.mp4" "$FINAL"
  ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate:format=duration -of compact "$FINAL" </dev/null
  log "wrote $FINAL"
}

main "$@"
exit
