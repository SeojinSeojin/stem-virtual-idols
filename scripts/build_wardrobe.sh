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
  miss=$("$PY" -c "import json,os;c=json.load(open('assets/cast.json'));print(sum(not os.path.exists(p) for m in c['members'].values() for p in m.get('outfits',{}).values()))")
  [ "$miss" = 0 ] && exit 0
  log "building $miss missing wardrobe outfit(s)"
fi
"$PY" tools/idolforge/wardrobe.py
# BOMI final look (owner-approved 2026-12-08): V4 face + hair A on model.vrm and every outfit, + champagne_diva
"$PY" experiments/bomi_hair/finalize_bomi.py
[ -f assets/characters/haeon/model.vrm ] && [ -f assets/characters/yul/model.vrm ] || "$PY" tools/idolforge/men.py
"$PY" tools/idolforge/wardrobe_men.py
