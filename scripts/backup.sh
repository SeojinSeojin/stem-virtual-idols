#!/usr/bin/env bash
# Usage: scripts/backup.sh [--with-audio] [--with-work] [--with-intermediates]
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
umask 077
audio=0 work=0 intermediates=0
for arg in "$@"; do
  case "$arg" in
    --with-audio) audio=1 ;;
    --with-work) work=1 ;;
    --with-intermediates) intermediates=1 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done
mkdir -p backups
tmp="$(mktemp backups/.artifacts.XXXXXXXX)"
list="$(mktemp)"
trap 'rm -f "$tmp" "$list"' EXIT
out="backups/stem-pop-artifacts-$(date -u +%Y%m%dT%H%M%SZ)-${tmp##*.}.tar.gz"
roots=(assets songs tools)
[ ! -d output ] || roots+=(output)
[ "$work" = 0 ] || [ ! -d work ] || roots+=(work)
prune=()
if [ "$intermediates" = 0 ]; then
  prune=(-o -path 'output/*/chunks*' -o -path 'output/*/shorts_*' -o -path 'output/*/frames')
fi
find "${roots[@]}" \( -name .git -o -name node_modules -o -name __pycache__ "${prune[@]}" \) -prune -o \
  -type f ! -name '*.part.mp4' ! -name '.env*' ! -name '*.key' ! -name '*.pem' \
  ! -iname '*credential*' ! -iname '*token*' ! -iname '*auth*' ! -name '.netrc' -print0 > "$list"
exclude=()
if [ "$audio" = 0 ]; then
  exclude=(--exclude='songs/*/audio.mp3' --exclude='songs/*/audio.wav')
fi
tar "${exclude[@]}" --null -T "$list" -czf "$tmp"
tar -tzf "$tmp" >/dev/null
mv "$tmp" "$out"
printf '%s  %s\n' "$(sha256 "$out")" "${out##*/}" > "$out.sha256"
log "wrote $out ($(du -h "$out" | cut -f1))"
