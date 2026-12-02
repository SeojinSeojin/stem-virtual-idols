#!/usr/bin/env bash
# Build the preset stage outfits (assets/characters/<id>/outfits/*.vrm) from the stock VRoid models.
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
