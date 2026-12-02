#!/usr/bin/env bash
# Restore private project state from GitHub Releases, as pinned in scripts/release_manifest.tsv.
#   scripts/restore_release.sh            # core: render inputs, latest wardrobe, male idols, new-song inputs (+ newer rows)
#   scripts/restore_release.sh --all      # also the older design/recovery snapshots (downloaded to backups/release/, not extracted)
#   scripts/restore_release.sh --media    # also old videos (downloaded only)
#   scripts/restore_release.sh --list     # show what would be restored
# Every download is checked against the SHA-256 in the manifest before use. Tar archives are extracted with the
# Python "data" filter; git-tracked files keep the checkout's version when an archive copy differs (--force takes the
# archive copy). Song inputs never overwrite an existing different file.
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
repo=SeojinSeojin/stem-virtual-idols-artifacts
groups="core"; force=0; list=0
for a in "$@"; do case "$a" in
  --all) groups="core extra" ;; --media) groups="$groups media" ;; --force) force=1 ;; --list) list=1 ;;
  *) echo "unknown option $a" >&2; exit 2 ;; esac; done
if [ "$(gh api "repos/$repo" --jq .visibility)" != private ]; then
  echo "Cannot verify access to the private artifacts repository. Run gh auth login." >&2; exit 1
fi
umask 077
cache="$ROOT/backups/release"; mkdir -p "$cache"
while IFS=$'\t' read -r tag asset sum kind group desc <&3; do
  [[ -z "$tag" || "$tag" == \#* ]] && continue
  [[ " $groups " == *" $group "* ]] || continue
  if [ "$list" = 1 ]; then printf '%-8s %-6s %s  (%s)\n' "$group" "$kind" "$asset" "$desc"; continue; fi
  f="$cache/$asset"
  if [ ! -f "$f" ] || [ "$(sha256 "$f")" != "$sum" ]; then
    log "download $tag/$asset"
    gh release download "$tag" --repo "$repo" --pattern "$asset" --dir "$cache" --clobber </dev/null
  fi
  [ "$(sha256 "$f")" = "$sum" ] || { echo "Checksum mismatch for $asset" >&2; exit 1; }
  case "$kind" in
    tar)
      python3 -I - "$f" "$ROOT" "$force" <<'PY'
import sys, tarfile, subprocess, hashlib, os
arc, root, force = sys.argv[1], sys.argv[2], sys.argv[3] == "1"
tracked = set(subprocess.run(["git", "-C", root, "ls-files"], capture_output=True, text=True).stdout.split("\n"))
with tarfile.open(arc) as t:
    bad = []
    for m in t.getmembers():
        p = os.path.join(root, m.name)
        if m.isfile() and m.name in tracked and os.path.exists(p):
            if hashlib.sha256(t.extractfile(m).read()).hexdigest() != hashlib.sha256(open(p, "rb").read()).hexdigest():
                bad.append(m.name)
    if bad and not force:   # git is the source of truth for tracked files: keep the checkout's version
        print("  kept git versions of: " + ", ".join(bad) + " (archive copies differ; --force to take them)")
    members = [m for m in t.getmembers() if force or m.name not in bad]
    t.extractall(root, members=members, filter="data")
PY
      log "restored $asset" ;;
    song)
      id="${asset%%.*}"; name="${asset#*.}"; dest="songs/$id/$name"; mkdir -p "songs/$id"
      if [ -f "$dest" ] && [ "$(sha256 "$dest")" != "$sum" ]; then echo "  keep existing different $dest (not overwritten)"; else cp "$f" "$dest"; log "restored $dest"; fi ;;
    file) log "downloaded $f (inspect before extracting; not extracted automatically)" ;;
  esac
done 3< scripts/release_manifest.tsv
[ "$list" = 1 ] || { scripts/checksums.sh verify >/dev/null && log "asset checksums OK" || echo "asset checksum problems: run scripts/checksums.sh verify"; }
