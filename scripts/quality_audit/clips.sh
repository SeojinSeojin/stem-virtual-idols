#!/usr/bin/env bash
# Review clips (native 1440 output): left = A scaled to the 1440 frame, right = B native; centre halves side by side.
set -euo pipefail
mkdir -p "$(dirname "$0")/../../output/quality-audit"; cd "$(dirname "$0")/../../output/quality-audit"
WAV=$(ls ../../work/00-nexttoken/audio-*.wav | head -1)
VF="scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
T="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
lab(){ echo "drawtext=text='$1':x=16:y=16:fontsize=34:fontcolor=white:box=1:boxcolor=black@0.6"; }
mkdir -p clips
sbs() { # out A B W H labelA labelB  (landscape: halves of width; portrait: halves of height)
  local o=$1 a=$2 b=$3 w=$4 h=$5
  if [ $w -gt $h ]; then C="crop=$((w/2)):$h:$((w/4)):0"; ST=hstack; else C="crop=$w:$((h/2)):0:$((h/4))"; ST=vstack; fi
  ffmpeg -nostdin -v error -y -i mezz/$a.mp4 -i mezz/$b.mp4 -ss 49.4 -t 4.2 -i "$WAV" -filter_complex \
    "[0:v]scale=$w:$h:flags=lanczos,$C,$(lab "$6")[l];[1:v]$C,$(lab "$7")[r];[l][r]$ST,$VF[v]" \
    -map "[v]" -map 2:a -c:v libx264 -preset slow -crf 12 $T -c:a aac -b:a 320k -shortest -movflags +faststart clips/$o.mp4
}
sbs L_1080legacy_vs_1440hq   L1080_legacy L1440_hq   2560 1440 "1080 published settings (upscaled)" "1440 hq native"
sbs L_1080legacy_vs_1080hq   L1080_legacy L1080_hq   1920 1080 "1080 published settings" "1080 hq"
sbs L_1440hq_vs_1440face     L1440_hq     L1440_face 2560 1440 "1440 hq" "1440 hq_face (bloom held off faces)"
[ -f mezz/V1440_face.mp4 ] && sbs V_1080legacy_vs_1440face V1080_legacy V1440_face 1440 2560 "1080x1920 published settings (upscaled)" "1440x2560 hq_face native"
ls -la clips
