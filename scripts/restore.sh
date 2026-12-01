#!/usr/bin/env bash
# Restore an artifact archive made by scripts/backup.sh (verifies checksum if .sha256 is present).
#   scripts/restore.sh backups/stem-pop-artifacts-XXXX.tar.gz
source "$(dirname "$0")/_common.sh"
A="${1:?usage: restore.sh <archive.tar.gz>}"
if [ -f "$A.sha256" ]; then (cd "$(dirname "$A")" && { sha256sum -c "$(basename "$A").sha256" 2>/dev/null || shasum -a 256 -c "$(basename "$A").sha256"; }); fi
tar -xzf "$A" -C "$ROOT"
log "restored into $ROOT"
