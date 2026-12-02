#!/usr/bin/env bash
# Upload private files to a GitHub Release of the artifacts repo, verify the remote copy by re-downloading it,
# and record each one in scripts/release_manifest.tsv (commit that file afterwards).
#   scripts/push_artifact.sh <tag> <kind:tar|song|file> <group:core|extra|media> "<description>" FILE [FILE...]
# For kind=song the asset is named "<song-id>.<basename>" (FILE must be songs/<id>/<name>).
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
repo=SeojinSeojin/stem-virtual-idols-artifacts
tag="${1:?tag}"; kind="${2:?kind}"; group="${3:?group}"; desc="${4:?description}"; shift 4
[ "$(gh api "repos/$repo" --jq .visibility)" = private ] || { echo "artifacts repo not private/accessible" >&2; exit 1; }
gh release view "$tag" --repo "$repo" >/dev/null 2>&1 || gh release create "$tag" --repo "$repo" --title "$tag" --notes "Private STEM POP artifacts ($tag). Restore: scripts/restore_release.sh" </dev/null
stage="$(mktemp -d)"; check="$(mktemp -d)"; trap 'rm -rf "$stage" "$check"' EXIT
for f in "$@"; do
  [ -f "$f" ] || { echo "missing $f" >&2; exit 1; }
  if [ "$kind" = song ]; then id="$(basename "$(dirname "$f")")"; name="$id.$(basename "$f")"; else name="$(basename "$f")"; fi
  ln -sf "$(realpath "$f")" "$stage/$name"
  sum="$(sha256 "$f")"
  # split >2 GB files (GitHub release asset limit)
  if [ "$(stat -c %s "$f")" -gt 2000000000 ]; then echo "$f is larger than 2 GB: split it first (split -b 1900M)" >&2; exit 1; fi
  log "upload $tag/$name ($(du -h "$f" | cut -f1))"
  gh release upload "$tag" --repo "$repo" --clobber "$stage/$name" </dev/null
  gh release download "$tag" --repo "$repo" --pattern "$name" --dir "$check" --clobber </dev/null
  [ "$(sha256 "$check/$name")" = "$sum" ] || { echo "remote verification FAILED for $name" >&2; exit 1; }
  rm -f "$check/$name"
  awk -F'\t' -v t="$tag" -v a="$name" '!($1==t && $2==a)' scripts/release_manifest.tsv > "$stage/.m" && cat "$stage/.m" > scripts/release_manifest.tsv
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$tag" "$name" "$sum" "$kind" "$group" "$desc" >> scripts/release_manifest.tsv
  log "verified remote $name sha256=$sum"
done
