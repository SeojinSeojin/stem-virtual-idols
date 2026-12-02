#!/usr/bin/env bash
# Restore the private render inputs pinned to this source revision.
source "$(dirname "$0")/_common.sh"
repo=SeojinSeojin/stem-virtual-idols-artifacts
tag=render-inputs-6564d56
asset="$tag.tar"
expected=473341441e88f24f009df17a2c258a829ec5a787c6f3950a691c980a9f71f8b8

if [ "$(gh api "repos/$repo" --jq .visibility)" != private ]; then
  echo "Cannot verify access to the private artifacts repository. Run gh auth login." >&2
  exit 1
fi

umask 077
tmp="$(mktemp -d)"
trap 'rm -f "$tmp/$asset"; rmdir "$tmp"' EXIT
gh release download "$tag" --repo "$repo" --pattern "$asset" --dir "$tmp"
if [ "$(sha256 "$tmp/$asset")" != "$expected" ]; then
  echo "Checksum mismatch for $asset" >&2
  exit 1
fi
"$ROOT/scripts/restore.sh" "$tmp/$asset"
