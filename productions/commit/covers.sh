#!/usr/bin/env bash
set -eo pipefail
source scripts/_common.sh
d=output/05-git-story
node scripts/render.mjs --song 05-git-story --gitCover --frames 37.36,39.78,24.66 --w 1920 --h 1080 --noHud --noSubs --outdir "$d" --prefix cover
mv "$d/cover_37.36.jpg" "$d/A-chemistry.jpg"
mv "$d/cover_39.78.jpg" "$d/B-comeback.jpg"
mv "$d/cover_24.66.jpg" "$d/C-git.jpg"
