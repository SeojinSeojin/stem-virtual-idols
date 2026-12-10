#!/usr/bin/env bash
# Restore only the frozen inputs for this production from its private recovery release.
source "$(dirname "$0")/_common.sh"
cd "$ROOT"
repo=SeojinSeojin/stem-virtual-idols-artifacts
tag=pv-nrt-storyboard
archive=03-pvnrt-production-recovery.tar
digest=00d488ea0d57498f0ce6ddd5e42e955c13aa3666a09373fd0603aff3bd91f5c9
[[ "$(gh api "repos/$repo" --jq .visibility)" == private ]]
umask 077
cache="$ROOT/backups/pvnrt-inputs"
mkdir -p "$cache"
if [[ ! -s "$cache/$archive" || "$(sha256 "$cache/$archive")" != "$digest" ]]; then
  gh release download "$tag" -R "$repo" -D "$cache" -p "$archive" -p "$archive.sha256" -p '03-pvnrt-production-recovery.contents' --clobber
fi
[[ "$(sha256 "$cache/$archive")" == "$digest" ]]
(cd "$cache" && sha256sum -c "$archive.sha256")
tar -tf "$cache/$archive" > "$cache/members.txt"
python3 - "$cache/$archive" <<'PY'
import hashlib
import json
import shutil
import sys
import tarfile
import tempfile
from pathlib import Path

song = Path("songs/03-pvnrt")
models = json.loads((song / "character-provenance.json").read_text())["models"]
audio = json.loads((song / "storyboard.json").read_text())["audio"]["sha256"]
checksums = {**models, str(song / "pvnrt.mp3"): audio}


def digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


with tempfile.TemporaryDirectory(prefix="pvnrt-") as temp, tarfile.open(sys.argv[1]) as archive:
    stage = Path(temp)
    lookup = {member.name.removeprefix("./"): member for member in archive.getmembers()}
    fonts = ["Pretendard-Medium.otf", "Pretendard-SemiBold.otf", "Pretendard-Bold.otf",
             "Pretendard-ExtraBold.otf", "LICENSE-Pretendard.txt"]
    needed = [*checksums, *(f"assets/fonts/{font}" for font in fonts)]
    entries = [lookup[path] for path in needed]
    if any(not entry.isfile() for entry in entries):
        raise SystemExit("Unexpected recovery member type")
    archive.extractall(stage, members=entries, filter="data")
    for name, expected in checksums.items():
        if digest(stage / name) != expected:
            raise SystemExit(f"Digest mismatch for archived {name}")
    for name in needed:
        target = Path(name)
        if target.exists() and digest(target) != digest(stage / name):
            raise SystemExit(f"Existing file differs from frozen input: {name}")
    for name in needed:
        target = Path(name)
        if not target.exists():
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(stage / name, target)
print("Restored and verified frozen YUL and HAEON wardrobes, fonts, and original MP3.")
PY
