#!/usr/bin/env bash
# Render portrait shorts (default 2160x3840; 1440 2560 and 1080 1920 still work) for the windows in songs/<song>/highlights.json,
# with original audio excerpts.
#   scripts/render_shorts.sh [song] [W] [H]
#   env: STEM_QUALITY (default hq), PRESET (default slow), CRF (default 14), TUNE (default animation)
#   env: HIGHLIGHTS=<file> (default songs/<song>/highlights.json; e.g. a 2-entry file for a smoke test), OUTDIR=<dir>
#
# Robustness rules (a long render must not misparse or silently reuse broken files):
# - The highlight list is read on its own file descriptor (3), and every subprocess gets stdin from /dev/null
#   (ffmpeg also -nostdin). ffmpeg reads stdin by default; reading the list on stdin let it swallow the rest of
#   the TSV, so the 2nd entry was parsed from the middle of a row (e.g. "4.54_video.mp4", frames=NaN).
# - IDs, timestamps and durations are validated before anything renders.
# - Cached files are reused only if ffprobe confirms the expected size, streams and duration. Anything else
#   is deleted and rendered again. render.mjs and the mux step write *.part.mp4 and rename only on success.
# - The whole script is parsed before it runs (main() wrapper), so editing it during a render is safe.
source "$(dirname "$0")/_common.sh"

main() {
  local SONG="${1:-01-backpropagation}" W="${2:-2160}" H="${3:-3840}"
  cd "$ROOT"
  ensure_wav "$SONG"
  motion_gate "$SONG"
  (cd src/web && node build.mjs) </dev/null
  scripts/build_wardrobe.sh --if-missing </dev/null
  local HL="${HIGHLIGHTS:-songs/$SONG/highlights.json}" DEST="${OUTDIR:-output/$SONG}"
  [ -f "$HL" ] || { echo "$HL missing (no shorts defined for this song)" >&2; exit 1; }
  local KEY SDIR LIST
  export STEM_QUALITY="${STEM_QUALITY:-hq}"
  KEY=$(render_key "$SONG" "${STEM_GL:-}" "${PRESET:-slow}" "${CRF:-14}" "${TUNE:-animation}" "$STEM_QUALITY" "shorts-format-2-bt709")
  SDIR="$DEST/shorts_${W}x${H}_${KEY}"; mkdir -p "$SDIR"; log "shorts dir $SDIR"
  LIST="$SDIR/list.tsv"
  # validated list: id, start, end, duration, label (tabs/newlines removed from labels)
  trap "rm -f '$LIST.tmp'" EXIT   # expanded now: LIST is local to main
  "$PY" - "$HL" > "$LIST.tmp" <<'PY'
import json, math, re, sys
h = json.load(open(sys.argv[1]))["highlights"]
seen, bad = set(), []
for k, x in enumerate(h):
    i = str(x.get("id", ""))
    try:
        s, e = float(x["start"]), float(x["end"])
    except (KeyError, TypeError, ValueError):
        bad.append(f"entry {k} ({i!r}): start/end missing or not numeric"); continue
    d = e - s
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]*", i): bad.append(f"entry {k}: invalid id {i!r}")
    elif i in seen: bad.append(f"entry {k}: duplicate id {i!r}")
    if not (math.isfinite(s) and math.isfinite(e) and s >= 0): bad.append(f"{i}: bad timestamps {s}..{e}")
    elif not (1.0 <= d <= 180.0): bad.append(f"{i}: duration {d:.3f}s outside 1..180 s")
    seen.add(i)
    lab = x.get("label") or ("chorus  역전파" if x.get("kind") == "chorus" else "learning rate  overfitting  학습률  과적합")
    lab = re.sub(r"[\t\r\n]+", " ", str(lab))
    print(i, f"{s:.3f}", f"{e:.3f}", f"{d:.3f}", lab, sep="\t")
if bad:
    print("highlights.json is invalid:\n  " + "\n  ".join(bad), file=sys.stderr); sys.exit(1)
PY
  mv "$LIST.tmp" "$LIST"; trap - EXIT
  local n=0 ID S E DUR LABEL OUT V
  while IFS=$'\t' read -r ID S E DUR LABEL <&3; do
    [[ "$ID" =~ ^[A-Za-z0-9][A-Za-z0-9_-]*$ && "$S" =~ ^[0-9]+\.[0-9]+$ && "$E" =~ ^[0-9]+\.[0-9]+$ && "$DUR" =~ ^[0-9]+\.[0-9]+$ ]] \
      || { echo "corrupt list row: $ID $S $E $DUR" >&2; exit 1; }
    OUT="$SDIR/$ID.mp4"; V="$SDIR/${ID}_video.mp4"
    if [ -f "$OUT" ] && media_ok "$OUT" "$W" "$H" "$DUR" audio; then
      log "skip $ID (verified)"
    else
      [ -f "$OUT" ] && { log "discarding invalid $OUT"; rm -f "$OUT"; }
      if [ -f "$V" ] && ! media_ok "$V" "$W" "$H" "$DUR"; then log "discarding invalid $V"; rm -f "$V"; fi
      if [ ! -f "$V" ]; then
        log "render $ID  $S-$E  (${DUR}s)"
        node scripts/render.mjs --song "$SONG" --w "$W" --h "$H" --start "$S" --end "$E" --out "$V" --short "$LABEL" --preset "${PRESET:-slow}" --crf "${CRF:-14}" --tune "${TUNE:-animation}" --quality "$STEM_QUALITY" </dev/null \
          | { grep -E "done|WARN|error" || true; }
        media_ok "$V" "$W" "$H" "$DUR" || { echo "render of $ID failed verification ($V)" >&2; rm -f "$V"; exit 1; }
      fi
      ffmpeg -nostdin -v error -y -i "$V" -ss "$S" -t "$DUR" -i "$WAV" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k \
        -movflags +faststart "$OUT.part.mp4" </dev/null
      media_ok "$OUT.part.mp4" "$W" "$H" "$DUR" audio || { echo "mux of $ID failed verification" >&2; rm -f "$OUT.part.mp4"; exit 1; }
      mv "$OUT.part.mp4" "$OUT"
    fi
    cp -f "$OUT" "$DEST/$ID.mp4"
    ffprobe -v error -show_entries stream=codec_name,width,height:format=duration -of compact "$OUT" </dev/null
    n=$((n + 1))
  done 3< "$LIST"
  [ "$n" -gt 0 ] || { echo "no shorts rendered (empty list)" >&2; exit 1; }
  log "$n short(s) in $DEST/"
}

main "$@"
exit
