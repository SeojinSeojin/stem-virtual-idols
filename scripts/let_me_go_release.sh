#!/usr/bin/env bash
# 4K masters of LET ME GO: the landscape MV, the full portrait Short and one Short per idea (songs/03-memoryleak/highlights.json).
#   scripts/let_me_go_release.sh            output: output/03-memoryleak/release/
# Segments start on picture cuts and render in parallel; every master is joined from them with -c copy, so the
# picture is encoded once (hq profile, CRF 14, preset slow, tune animation). Verified segments are reused.
source "$(dirname "$0")/_common.sh"

main() {
  cd "$ROOT"
  local SONG=03-memoryleak KEY D N=1163 FPS=30 bad=0 pids=() p
  local OUT="output/$SONG/release"
  (cd src/web && node build.mjs) </dev/null
  scripts/build_wardrobe.sh --if-missing </dev/null
  ensure_wav "$SONG"; motion_gate "$SONG"
  KEY=$(render_key "$SONG" hq slow 14 animation "${STEM_GL:-}" "let-me-go-release-1"); D="$OUT/segments_$KEY"; mkdir -p "$D"; log "segments $D"
  t() { python3 -c "print(f'{$1/$FPS:.6f}')"; }
  seg() { # tag W H firstFrame endFrame
    local F="$D/$1_$4_$5.mp4" L; L=$(t $(($5 - $4)))
    media_ok "$F" "$2" "$3" "$L" && return 0
    rm -f "$F"
    node scripts/render.mjs --song "$SONG" --w "$2" --h "$3" --start "$(t "$4")" --end "$(t "$5")" --out "$F" --preset slow --crf 14 --tune animation --quality hq </dev/null >"$F.log" 2>&1 || return 1
    media_ok "$F" "$2" "$3" "$L"
  }
  join() { # name W H firstFrame endFrame segment...
    local name="$1" W="$2" H="$3" a="$4" L f; L=$(t $(($5 - $4))); shift 5
    for f in "$@"; do echo "file '$f'"; done >"$D/$name.txt"
    ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$D/$name.txt" -ss "$(t "$a")" -t "$L" -i "$WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart "$OUT/$name.part.mp4"
    media_ok "$OUT/$name.part.mp4" "$W" "$H" "$L" audio || { echo "$name failed verification" >&2; return 1; }
    mv "$OUT/$name.part.mp4" "$OUT/$name.mp4"; log "wrote $OUT/$name.mp4"
  }
  for p in "L 3840 2160 0 315" "L 3840 2160 315 758" "L 3840 2160 758 $N" "P 2160 3840 0 180" "P 2160 3840 180 537" "P 2160 3840 537 758" "P 2160 3840 758 941" "P 2160 3840 941 $N"; do
    # shellcheck disable=SC2086
    seg $p & pids+=($!)
  done
  for p in "${pids[@]}"; do wait "$p" || bad=1; done
  [ "$bad" -eq 0 ] || { echo "a segment failed; see $D/*.log" >&2; exit 1; }
  join mv 3840 2160 0 $N L_0_315.mp4 L_315_758.mp4 "L_758_$N.mp4"
  join full_portrait 2160 3840 0 $N P_0_180.mp4 P_180_537.mp4 P_537_758.mp4 P_758_941.mp4 "P_941_$N.mp4"
  join reachable 2160 3840 180 537 P_180_537.mp4
  join cycle 2160 3840 537 758 P_537_758.mp4
  join no-free 2160 3840 758 941 P_758_941.mp4
  join leak 2160 3840 941 $N "P_941_$N.mp4"
  (cd "$OUT" && sha256sum ./*.mp4 | sed 's# \./# #' >SHA256SUMS && cat SHA256SUMS)
}
main "$@"
exit
