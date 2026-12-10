#!/usr/bin/env bash
# Store one verified picture chunk and its original resumable path in a private release.
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
tag="$1"
chunk="$2"
repo=SeojinSeojin/stem-virtual-idols-artifacts
[[ "$(gh api "repos/$repo" --jq .visibility)" == private ]]
mkdir -p backups/pvnrt-chunks
archive="backups/pvnrt-chunks/$(basename "$(dirname "$chunk")")-${chunk##*/}.tar"
tar --mtime=@0 -cf "$archive.tmp" "$chunk" "$chunk.log"
mv "$archive.tmp" "$archive"
digest="sha256:$(sha256 "$archive")"
release_url=$(gh release view "$tag" -R "$repo" --json apiUrl --jq .apiUrl)
remote_digest() {
  gh api --paginate "$release_url/assets" \
    --jq ".[] | select(.name == \"${archive##*/}\") | .digest"
}
remote=$(remote_digest)
if [[ -z "$remote" ]]; then
  gh release upload "$tag" -R "$repo" "$archive"
  remote=$(remote_digest)
fi
[[ "$remote" == "$digest" ]] || { echo "Remote digest mismatch for $archive" >&2; exit 1; }
