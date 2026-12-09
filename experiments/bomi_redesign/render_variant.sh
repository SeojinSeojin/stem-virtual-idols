#!/usr/bin/env bash
# BOMI beauty redesign: render one variant (after build_variant.py).
#   experiments/bomi_redesign/render_variant.sh V1 [three|blender|all] [still-samples]
# three:   production Three.js renderer (B look) preview stills + bake of pose/expression/camera (the "does it travel
#          back to production" check)
# neutral: validation portraits (front + three-quarter) in plain white light, no rims, no bloom, no bokeh
# blender: Blender 5.2.5 EEVEE beauty stills replaying that bake, with the recipe's look, Blender-only shading
#          (angel ring, glitter, organza, iridescence) and background
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
export PATH="$ROOT/.tools/node/bin:$PATH"
V=$1; WHAT=${2:-all}; SPP=${3:-64}
X=experiments/bomi_redesign; O=${RV_ROOT:-output/design_exploration/bomi_beauty_redesign}/$V   # RV_ROOT: other output root (group refinement)
[ -f "$O/bomi_$V.vrm" ] || { echo "build first: .venv/bin/python $X/build_variant.py $V" >&2; exit 2; }
.venv/bin/python - "$V" "$O" <<'EOF'
import json, sys
v, o = sys.argv[1:]
spec = json.load(open("experiments/bomi_redesign/spec.json"))
RV = json.load(open("experiments/bomi_redesign/recipes.json"))["variants"]
# hd_<style>_s<seed> (HairDeck hair, experiments/bomi_hair/hairdeck_attach.py) renders with the recipe of hair_<style>
# vh_<donor> (VRoid hair on V4, experiments/bomi_hair/vroid_transplant.py) and v4base render with the V4 recipe
R = RV[v] if v in RV else (RV["hair_" + v.split("_")[1]] if v.startswith("hd_") else RV["V4"])
spec["vrm"] = f"/{o}/bomi_{v}.vrm"
import os as _os
if _os.environ.get("RV_EXPR"):   # expression validation (group refinement): same framing as front_cu
    fc = next(s for s in spec["stills"]["shots"] if s["name"] == "front_cu")
    lp = next(s for s in spec["stills"]["shots"] if s["name"] == "lips_ecu")
    X = [("expr_neutral", {}, fc, 0), ("expr_smile", {"happy": 0.6}, fc, 0),
         ("expr_allure", {"relaxed": 0.35, "happy": 0.15, "blink": 0.15}, fc, 0),
         ("expr_halflid", {"blink": 0.45}, fc, 0), ("expr_closed", {"blink": 1.0}, fc, 0),
         ("face_profile", {}, fc, 90),
         ("mouth_aa", {"aa": 0.8}, lp, 0), ("mouth_ou", {"ou": 0.8}, lp, 0), ("mouth_ee", {"ee": 0.8}, lp, 0)]
    for n, e, b, az in X:
        if not any(s["name"] == n for s in spec["stills"]["shots"]):
            spec["stills"]["shots"].append(dict(b, name=n, expr=e, az=az or b["az"]))
# other members (group refinement): frame on their own eyes and face size; BOMI-sized faces keep the spec as is
sys.path.insert(0, "experiments/group_refine")
from framing import measure
ey, fh = measure(f"{o}/bomi_{v}.vrm")
EY_B, FH_B = 0.056619, 0.222963            # BOMI V4 (experiments/group_refine/framing.py)
sc = fh / FH_B
if abs(sc - 1) > 0.02 or abs(ey - EY_B) > 0.002:
    for sh in spec["stills"]["shots"]:
        sh["off"] = [sh["off"][0] * sc, (sh["off"][1] - EY_B) * sc + ey, sh["off"][2] * sc]
        sh["dist"] = sh["dist"] * sc
    spec["framing"] = {"eye_dy": round(ey, 4), "face_h": round(fh, 4), "scale": round(sc, 3)}
spec["background"] = R.get("background", spec["background"])
json.dump(spec, open(f"{o}/spec.json", "w"), indent=1)
import os
sh = dict(R.get("shading", {}))
gm = os.path.abspath(f"{o}/makeup_layers/glitter_mask.png")
if R.get("makeup_look") and os.path.exists(gm):
    L = json.load(open("experiments/bomi_redesign/looks.json"))["looks"][R["makeup_look"]]
    h2l = lambda h: [int(h.lstrip("#")[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    sh.setdefault("face_glitter_mask", gm)
    sh.setdefault("face_glitter_cols", [h2l(c) for c in L["palette"]["glitter"]])
    sh.setdefault("face_glitter", 0.0)   # owner: little or no visible glitter
    sh.setdefault("cornea", 0.35)
json.dump({"shading": sh, "look": R.get("look", {})}, open(f"{o}/blender_look.json", "w"), indent=1)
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
if [ "$WHAT" = neutral ] || [ "$WHAT" = all ]; then
  mkdir -p "$O/neutral"
  .tools/blender5/blender -b --factory-startup --python-exit-code 1 -P experiments/bomi_pipeline/blender/bomi_blender.py -- \
    --variant "$V" --vrm "$O/bomi_$V.vrm" --bake "$O/bake.json" --spec "$O/spec.json" --upgrade "$O/blender_look.json" \
    --out "$O/neutral" --stills --still-samples "$SPP" --neutral --only front_cu,three_quarter_cu 2>&1 | grep -E "TIMING|Error|Traceback" || true
  rm -rf "$O"/neutral/_work
fi
