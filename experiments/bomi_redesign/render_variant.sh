#!/usr/bin/env bash
# BOMI beauty redesign: render one variant (after build_variant.py).
#   experiments/bomi_redesign/render_variant.sh V1 [three|blender|all] [still-samples]
# three:   production Three.js renderer (B look) preview stills + bake of pose/expression/camera (the "does it travel
#          back to production" check)
# blender: Blender 5.2.5 EEVEE beauty stills replaying that bake, with the recipe's look, Blender-only shading
#          (angel ring, glitter, organza, iridescence) and background
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
export PATH="$ROOT/.tools/node/bin:$PATH"
V=$1; WHAT=${2:-all}; SPP=${3:-64}
X=experiments/bomi_redesign; O=output/design_exploration/bomi_beauty_redesign/$V
[ -f "$O/bomi_$V.vrm" ] || { echo "build first: .venv/bin/python $X/build_variant.py $V" >&2; exit 2; }
.venv/bin/python - "$V" "$O" <<'EOF'
import json, sys
v, o = sys.argv[1:]
spec = json.load(open("experiments/bomi_redesign/spec.json"))
R = json.load(open("experiments/bomi_redesign/recipes.json"))["variants"][v]
spec["vrm"] = f"/{o}/bomi_{v}.vrm"
spec["background"] = R.get("background", spec["background"])
json.dump(spec, open(f"{o}/spec.json", "w"), indent=1)
json.dump({"shading": R.get("shading", {}), "look": R.get("look", {})}, open(f"{o}/blender_look.json", "w"), indent=1)
EOF
if [ "$WHAT" = three ] || [ "$WHAT" = all ]; then
  node experiments/bomi_pipeline/render_three.mjs --variant "$V" --look B --spec "$O/spec.json" --vrm "/$O/bomi_$V.vrm" \
    --out "$O/three_preview" --bake "$O/bake.json" --noClip 2>&1 | grep -E "timing|error|Error" || true
fi
if [ "$WHAT" = blender ] || [ "$WHAT" = all ]; then
  .tools/blender5/blender -b --factory-startup --python-exit-code 1 -P experiments/bomi_pipeline/blender/bomi_blender.py -- \
    --variant "$V" --vrm "$O/bomi_$V.vrm" --bake "$O/bake.json" --spec "$O/spec.json" --upgrade "$O/blender_look.json" \
    --out "$O" --stills --still-samples "$SPP" 2>&1 | grep -E "TIMING|D shading|Error|Traceback" || true
  rm -f "$O"/_work/*.glb
fi
