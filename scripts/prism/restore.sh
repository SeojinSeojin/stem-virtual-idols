#!/usr/bin/env bash
# Recover only the approved PRISM inputs into ignored production-local paths.
source "$(dirname "$0")/../_common.sh"
cd "$ROOT"
repo=SeojinSeojin/stem-virtual-idols-artifacts
[ "$(gh api "repos/$repo" --jq .visibility)" = private ]
umask 077
cache=backups/release
mkdir -p "$cache" assets/generated/prism songs/00-debut
while IFS=$'\t' read -r tag asset sum member; do
  archive="$cache/$asset"
  if [ ! -f "$archive" ] || [ "$(sha256 "$archive")" != "$sum" ]; then
    gh release download "$tag" --repo "$repo" --pattern "$asset" --dir "$cache" --clobber
  fi
  [ "$(sha256 "$archive")" = "$sum" ]
  if [ "$member" = audio ]; then
    dest=songs/00-debut/audio.mp3
    if [ -e "$dest" ]; then
      [ "$(sha256 "$dest")" = "$sum" ]
    else
      install -m 400 "$archive" "$dest"
    fi
    continue
  fi
  tar -tf "$archive"
  stem="assets/characters/$member/"
  while read -r expected path; do
    [[ "$path" == "${stem}model.vrm" || "$path" == "${stem}outfits/"* ]] || continue
    dest="assets/generated/prism/${path#assets/characters/}"
    if [ -e "$dest" ]; then
      [ "$(sha256 "$dest")" = "$expected" ]
      continue
    fi
    mkdir -p "$(dirname "$dest")"
    tmp="$(mktemp "${dest}.XXXXXXXX")"
    if ! tar -xOf "$archive" "$path" > "$tmp" || [ "$(sha256 "$tmp")" != "$expected" ]; then
      rm -f "$tmp"
      echo "Could not verify $path against the approved roster" >&2
      exit 1
    fi
    chmod 400 "$tmp"
    mv "$tmp" "$dest"
  done < assets/checksums.sha256
done < productions/prism/inputs.tsv
