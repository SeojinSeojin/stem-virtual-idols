#!/usr/bin/env bash
# One entry point for the CPU content studio (docs/STUDIO.md). Uses the pinned Node; needs no GPU.
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
cmd="${1:-help}"; shift || true
case "$cmd" in
  sprites) exec node --no-warnings scripts/studio/sprites.mjs "$@" ;;
  assets|catalog) exec node --no-warnings scripts/studio/catalog.mjs "$cmd" "$@" ;;
  site) exec node --no-warnings scripts/studio/site.mjs "$@" ;;
  edits) exec python3 scripts/studio/edits.py "$@" ;;
  qa) exec python3 scripts/studio/qa.py "$@" ;;
  report) exec python3 scripts/studio/analytics.py "$@" ;;
  masters) # finished music videos for the edits, the catalog and the site covers
    mkdir -p work/masters
    while IFS=$'\t' read -r tag asset file sum; do
      case "$tag" in ''|\#*) continue ;; esac
      f="work/masters/$file"
      [ -f "$f" ] || gh release download "$tag" -R SeojinSeojin/stem-virtual-idols-artifacts -p "$asset" -O "$f"
      [ "$(sha256 "$f")" = "$sum" ] || { echo "$f does not match its checksum" >&2; exit 1; }
      echo "ok $file"
    done < studio/masters.tsv ;;
  test) # split so that the slow parts run side by side
    r=0; pids=()
    node --no-warnings --test tests/studio/*.test.mjs & pids+=($!)
    python3 tests/studio/test_qa.py & pids+=($!)
    python3 tests/studio/test_analytics.py & pids+=($!)
    python3 tests/studio/test_glyphs.py & pids+=($!)
    for p in "${pids[@]}"; do wait "$p" || r=1; done; exit $r ;;
  *) exec node --no-warnings scripts/studio/studio.mjs "$cmd" "$@" ;;
esac
