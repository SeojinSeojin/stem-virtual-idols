#!/usr/bin/env bash
# BOMI pipeline comparison: reproduce every variant from a restored checkout (scripts/restore_release.sh + setup.sh).
#   experiments/bomi_pipeline/run_all.sh [A B C D D2 board]   (default: all)
# Outputs: output/experiments/bomi_pipeline_comparison/ (binaries are gitignored; back up with scripts/push_artifact.sh)
# Needs: Node 22.11 (.tools/node), Python venv (.venv: numpy, Pillow), ffmpeg, a GPU for speed (CPU works, ~20x slower).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
export PATH="$ROOT/.tools/node/bin:$PATH"
E=output/experiments/bomi_pipeline_comparison; X=experiments/bomi_pipeline
steps="${*:-A B C D D2 board}"
BL_VER=5.2.5; BL_SHA=6a93f1316ea794dec3027129fbc05f48b368184be25a8f993dd0301a6020a204
BL="$ROOT/.tools/blender5/blender"
if [[ " $steps " == *" C "* || " $steps " == *" D "* ]] && [ ! -x "$BL" ]; then
  mkdir -p .tools; f=.tools/blender-$BL_VER.tar.xz
  curl -fsSL "https://download.blender.org/release/Blender5.2/blender-$BL_VER-linux-x64.tar.xz" -o "$f"
  echo "$BL_SHA  $f" | sha256sum -c -
  tar -xf "$f" -C .tools && mv ".tools/blender-$BL_VER-linux-x64" .tools/blender5 && rm "$f"
fi
SRC="$E/source_backup/bomi_stage_dress.vrm"
if [ ! -f "$SRC" ]; then   # read-only copy of the production model (never modified)
  mkdir -p "$E/source_backup"; cp -p assets/characters/bomi/outfits/stage_dress.vrm "$SRC"; cp -p assets/characters/bomi/model.vrm "$E/source_backup/bomi_model.vrm"
  chmod a-w "$E"/source_backup/*.vrm; (cd "$E/source_backup" && sha256sum *.vrm > SHA256SUMS)
fi
blender_variant() { # $1 variant $2 outdir $3 vrm [extra...]
  local v=$1 out=$2 vrm=$3; shift 3
  "$BL" -b --factory-startup --python-exit-code 1 -P $X/blender/bomi_blender.py -- --variant "$v" --vrm "$vrm" \
    --bake $E/bake/bake.json --spec $X/spec.json --out "$out" --stills --clip --save "$out/bomi_$v.blend" "$@"
  .venv/bin/python $X/post_grade.py "$out"; rm -f "$out"/_work/*.glb
}
for s in $steps; do case $s in
  A)  mkdir -p $E/bake; node $X/render_three.mjs --variant A --out $E/A_threejs_baseline --bake $E/bake/bake.json ;;
  B)  node $X/render_three.mjs --variant B --out $E/B_threejs_improved ;;
  C)  blender_variant C $E/C_blender_current "$SRC" ;;
  D)  mkdir -p $E/D_blender_upgraded
      .venv/bin/python $X/upgrade_bomi.py "$SRC" $E/D_blender_upgraded/bomi_stage_dress_D.vrm --params $X/upgrade_params.json --report $E/D_blender_upgraded/upgrade_report.json
      blender_variant D $E/D_blender_upgraded $E/D_blender_upgraded/bomi_stage_dress_D.vrm --upgrade $X/upgrade_params.json ;;
  D2) node $X/render_three.mjs --variant D_portable --look B --vrm /$E/D_blender_upgraded/bomi_stage_dress_D.vrm --out $E/D2_portable_vrm_in_threejs ;;
  board) .venv/bin/python $X/make_board.py $E ;;
  *) echo "unknown step $s" >&2; exit 2 ;;
esac; done
