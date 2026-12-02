#!/usr/bin/env bash
# Back up a song's original owner inputs (audio + lyrics + any other uploaded file) right after they arrive.
#   scripts/backup_song_inputs.sh 00-nexttoken
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
s="${1:?song id}"
files=(); for f in songs/"$s"/audio.* songs/"$s"/lyrics*.txt; do [ -f "$f" ] && files+=("$f"); done
[ ${#files[@]} -gt 0 ] || { echo "no inputs in songs/$s" >&2; exit 1; }
scripts/push_artifact.sh song-inputs-new song core "original upload (immutable)" "${files[@]}"
