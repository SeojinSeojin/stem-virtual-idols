#!/usr/bin/env bash
# Copy complete, atomically named chunks to private releases.
source "$(dirname "$0")/../_common.sh"
cd "$ROOT"
tag=prism-group-teaser-20261209
cache_key="${1:-}"
shopt -s nullglob
mkdir -p backups/prism-chunks
exec 9>backups/.prism-release.lock
flock 9
for dir in output/00-debut/chunks_prism_*; do
  [[ -z "$cache_key" || "$dir" == *_"$cache_key" ]] || continue
  files=()
  for chunk in "$dir"/chunk_*.mp4; do
    [[ "$chunk" != *.part.mp4 ]] || continue
    name="prism-${dir##*/}-${chunk##*/}.tar"
    if awk -F '\t' -v tag="$tag" -v name="$name" '$1 == tag && $2 == name { found=1 } END { exit !found }' scripts/release_manifest.tsv; then
      continue
    fi
    tar -cf "backups/prism-chunks/$name" "$chunk"
    files+=("backups/prism-chunks/$name")
  done
  if [ "${#files[@]}" -gt 0 ]; then
    scripts/push_artifact.sh "$tag" file media 'PRISM resumable master chunk and original cache path' "${files[@]}"
  fi
done
