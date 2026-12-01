#!/usr/bin/env bash
# Pack non-reproducible artifacts (NOT in git) into backups/stem-pop-artifacts-<stamp>.tar.gz + sha256.
#   scripts/backup.sh [--with-audio] [--with-work]
# Includes: song JSONs (alignment/translations/storyboard/events/beats/cast/highlights), output/ (videos, srt, stills,
# contact sheets, reports), assets/generated, modified characters. Original audio only with --with-audio (private!).
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"; mkdir -p backups
LIST="$(mktemp)"
find songs -type f \( -name '*.json' -o -name 'lyrics.txt' \) >> "$LIST"
[ -d output ] && find output -type f ! -name '*.part.mp4' >> "$LIST"
[ -d assets/generated ] && find assets/generated -type f >> "$LIST"
for a in "$@"; do
  [ "$a" = --with-audio ] && find songs -type f \( -name 'audio.mp3' -o -name 'audio.wav' \) >> "$LIST"
  [ "$a" = --with-work ] && [ -d work ] && find work -type f >> "$LIST"
done
OUT="backups/stem-pop-artifacts-$STAMP.tar.gz"
tar -czf "$OUT.tmp" -T "$LIST" && mv "$OUT.tmp" "$OUT"
(cd backups && sha256sum "$(basename "$OUT")" > "$(basename "$OUT").sha256" 2>/dev/null || shasum -a 256 "$(basename "$OUT")" > "$(basename "$OUT").sha256")
rm -f "$LIST"
log "wrote $OUT ($(du -h "$OUT" | cut -f1)). Download e.g.: scp <user>@<host>:$ROOT/$OUT ."
