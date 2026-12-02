#!/usr/bin/env bash
# Download external assets listed in assets/manifest.tsv (idempotent, checksum-verified, resumable).
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
CACHE="$ROOT/.cache/downloads"; mkdir -p "$CACHE"
fail=0
while IFS= read -r row <&3; do   # manifest on fd 3: curl/unzip can't consume it
  # A non-whitespace delimiter preserves the empty ZIP member field for direct downloads.
  IFS=$'\x1f' read -r dest url sum member lic <<< "${row//$'\t'/$'\x1f'}"
  [[ -z "$dest" || "$dest" == \#* ]] && continue
  if [ -f "$dest" ] && [ -z "$member" ] && [ "$(sha256 "$dest")" = "$sum" ]; then log "ok    $dest"; continue; fi
  if [ -f "$dest" ] && [ -n "$member" ]; then log "ok    $dest (present)"; continue; fi
  f="$CACHE/$(basename "$url")"
  if [ ! -f "$f" ] || [ "$(sha256 "$f")" != "$sum" ]; then
    log "fetch $url"; curl -fL --retry 3 -C - -o "$f" "$url" </dev/null || { rm -f "$f"; curl -fL --retry 3 -o "$f" "$url" </dev/null; }
  fi
  got="$(sha256 "$f")"
  if [ "$got" != "$sum" ]; then echo "CHECKSUM MISMATCH $url ($got)"; fail=1; continue; fi
  mkdir -p "$(dirname "$dest")"
  if [ -n "$member" ]; then
    tmpd="$(mktemp -d)"; unzip -q -o "$f" -d "$tmpd" </dev/null
    src="$(find "$tmpd" -name "$member" | head -1)"; cp "$src" "$dest.tmp" && mv "$dest.tmp" "$dest"; rm -rf "$tmpd"
  else cp "$f" "$dest.tmp" && mv "$dest.tmp" "$dest"; fi
  log "saved $dest"
done 3< assets/manifest.tsv
exit $fail
