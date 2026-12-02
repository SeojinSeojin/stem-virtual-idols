#!/usr/bin/env bash
# Verify rendered videos and build contact sheets.  scripts/qa_video.sh [song]
source "$(dirname "$0")/_common.sh"
SONG="${1:-01-backpropagation}"; cd "$ROOT"; OUT="output/$SONG"
ensure_wav "$SONG"; AUD="$WAV"; ADUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$AUD")
REP="$OUT/qa.txt"; : > "$REP"
for V in "$OUT"/full.mp4 "$OUT"/short-0*.mp4; do
  [ -f "$V" ] || continue
  INFO=$(ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate:format=duration -of compact=p=0:nk=0 "$V" | tr '\n' ' ')
  BLACK=$(ffmpeg -nostdin -v info -i "$V" -vf "blackdetect=d=0.25:pix_th=0.06" -an -f null - 2>&1 | grep -c "black_start" || true)
  echo "$(basename "$V"): $INFO | black_segments(>=0.25s)=$BLACK" | tee -a "$REP"
done
VD=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/full.mp4" 2>/dev/null || echo 0)
python3 -c "a=$ADUR;v=$VD;print(f'full duration {v:.3f}s vs original audio {a:.3f}s  diff={abs(a-v)*1000:.0f} ms')" | tee -a "$REP"
mkdir -p "$OUT/qa/sheet" && rm -f "$OUT"/qa/sheet/*
ffmpeg -nostdin -v error -i "$OUT/full.mp4" -vf "fps=40/$ADUR,scale=480:-1" "$OUT/qa/sheet/f_%03d.jpg"
montage "$OUT"/qa/sheet/f_*.jpg -tile 8x -geometry +2+2 -background '#111' "$OUT/contact-sheet.jpg"
for S in "$OUT"/short-0*.mp4; do [ -f "$S" ] || continue; B=$(basename "$S" .mp4); rm -f "$OUT"/qa/sheet/s_*; ffmpeg -nostdin -v error -i "$S" -vf "fps=10/30,scale=270:-1" "$OUT/qa/sheet/s_%03d.jpg"; montage "$OUT"/qa/sheet/s_*.jpg -tile 10x -geometry +2+2 -background '#111' "$OUT/contact-sheet-$B.jpg"; done
log "wrote $REP and contact sheets"
