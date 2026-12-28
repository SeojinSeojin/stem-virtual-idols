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
  *) exec node --no-warnings scripts/studio/studio.mjs "$cmd" "$@" ;;
esac
