#!/usr/bin/env bash
# Encode the lossless mezzanine with candidate x264 settings; report size, bitrate, encode fps, PSNR/SSIM
# against the same mezzanine converted with the same BT.709 matrix (isolates encoder loss).
set -uo pipefail
mkdir -p "$(dirname "$0")/../../output/quality-audit"; cd "$(dirname "$0")/../../output/quality-audit"
IN=mezz/$1; B=$(basename "$1" .mp4); OUT=enc; mkdir -p $OUT
VF="scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p"
TAGS="-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv"
REF=$OUT/${B}_ref_yuv.mkv
[ -f $REF ] || ffmpeg -nostdin -v error -y -i $IN -vf "$VF" -c:v ffv1 $REF
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 $IN)
printf "%-34s %8s %9s %8s %8s %8s\n" setting MB Mbps enc_fps PSNR SSIM
for s in "16 medium -" "14 medium -" "15 medium -" "18 medium -" "16 slow -" "15 slow -" "14 slow -" "15 slow animation" "15 slower -"; do
  set -- $s; crf=$1; pre=$2; tune=$3
  o=$OUT/${B}_crf${crf}_${pre}_${tune}.mp4
  t0=$(date +%s.%N)
  ffmpeg -nostdin -v error -y -i $IN -vf "$VF" -c:v libx264 -preset $pre -crf $crf $([ $tune != - ] && echo -tune $tune) $TAGS -movflags +faststart $o
  t=$(python3 -c "print($(date +%s.%N)-$t0)")
  sz=$(stat -c %s $o)
  m=$(ffmpeg -nostdin -i $o -i $REF -lavfi "[0:v]setpts=N/30/TB,trim=end_frame=120,split[a1][a2];[1:v]setpts=N/30/TB,trim=end_frame=120,split[b1][b2];[a1][b1]psnr;[a2][b2]ssim" -f null - 2>&1 | grep -oE "average:[0-9.]+|All:[0-9.]+" | cut -d: -f2 | tr '\n' ' ')
  printf "%-34s %8.1f %9.2f %8.1f %8s %8s\n" "crf$crf $pre $tune" $(python3 -c "print($sz/1e6, $sz*8/($N/30)/1e6, $N/$t)") $m
done
