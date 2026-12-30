#!/usr/bin/env bash
# Build the preset stage outfits (assets/characters/<id>/outfits/*.vrm) from the stock VRoid models.
# Female members (SEOL/BOMI): tools/idolforge/wardrobe.py. Male members (HAEON/YUL): identities from
# tools/idolforge/men.py (needs assets/sources/hairsample_male.vrm), then outfits from tools/idolforge/wardrobe_men.py (~2 min).
# Deterministic (~15 s); hashes are recorded in assets/checksums.sha256. See tools/idolforge/wardrobe.py.
#   scripts/build_wardrobe.sh               # rebuild all outfits
#   scripts/build_wardrobe.sh --if-missing  # only when an outfit listed in assets/cast.json is missing
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
if [ "${1:-}" = "--if-missing" ]; then
  # "basic" (motion capture T-shirt) comes from tools/idolforge/fit_basic.py: its absence must not rebuild every approved outfit
  miss=$("$PY" -c "import json,os;c=json.load(open('assets/cast.json'));print(sum(not os.path.exists(p) for m in c['members'].values() for k,p in m.get('outfits',{}).items() if k!='basic'))")
  [ "$miss" = 0 ] && exit 0
  log "building $miss missing wardrobe outfit(s)"
fi
"$PY" tools/idolforge/wardrobe.py
# BOMI final look (owner-approved 2026-12-08): V4 face + hair A on model.vrm and every outfit, + champagne_diva
"$PY" experiments/bomi_hair/finalize_bomi.py
# male identities (pre-final): men.py writes model.vrm, kept as identity_base.vrm
for c in haeon yul; do
  [ -f assets/characters/$c/identity_base.vrm ] || { "$PY" tools/idolforge/men.py --only $c && cp assets/characters/$c/model.vrm assets/characters/$c/identity_base.vrm; }
done
"$PY" tools/idolforge/wardrobe_men.py
# SEOL / HAEON / YUL final looks (owner-approved 2026-12-09): new faces, eyes, makeup and VRoid hair on model.vrm and every outfit
"$PY" experiments/group_refine/finalize_group.py
