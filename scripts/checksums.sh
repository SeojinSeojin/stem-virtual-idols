#!/usr/bin/env bash
# Asset checksums (characters, wardrobe outfits, idolforge sources, fonts) in assets/checksums.sha256 (committed).
#   scripts/checksums.sh write    # record current hashes
#   scripts/checksums.sh verify   # exit 1 if any asset is missing or differs
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
F=assets/checksums.sha256
case "${1:-verify}" in
  write) { for f in assets/characters/*/model.vrm assets/characters/*/identity_base.vrm assets/characters/*/outfits/*.vrm assets/sources/*.vrm assets/fonts/*; do [ -f "$f" ] && echo "$(sha256 "$f")  $f"; done; } > "$F"; log "wrote $F ($(wc -l < "$F") files)" ;;
  verify) FAIL=0; while read -r h f; do if [ ! -f "$f" ]; then echo "MISSING $f"; FAIL=1; elif [ "$(sha256 "$f")" != "$h" ]; then echo "DIFFERS $f"; FAIL=1; else echo "ok $f"; fi; done < "$F"; exit $FAIL ;;
esac
