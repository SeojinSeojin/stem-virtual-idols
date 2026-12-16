"""Restore both hook caches from the private release without rendering."""
import hashlib
import json
import subprocess
import tarfile
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "backups/pvnrt-hook"
MANIFEST = "hook-recovery-manifest.json"
PIN = "75f99c378b146b8ea6d28623129c49ed73ea0995901eee04507db38e5a921fca"


def checked(path, expected):
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
            raise ValueError(f"Checksum mismatch: {path}")
    return path


def restore(chunk):
    archive = checked(CACHE / chunk["archive"], chunk["archive_sha256"])
    source = chunk["archive_source_path"]
    target = ROOT / chunk["path"]
    target.parent.mkdir(parents=True, exist_ok=True)
    with tarfile.open(archive) as tar, tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        members = tar.getmembers()
        if (sorted(m.name for m in members) != [source, source + ".log"]
                or not all(m.isfile() for m in members)):
            raise ValueError(f"Unexpected archive contents: {archive}")
        files = []
        for suffix in ("", ".log"):
            staged = Path(tmp) / (target.name + suffix)
            staged.write_bytes(tar.extractfile(source + suffix).read())
            if not suffix:
                checked(staged, chunk["picture_sha256"])
            dest = target.parent / staged.name
            if dest.exists():
                checked(dest, hashlib.sha256(staged.read_bytes()).hexdigest())
            else:
                files.append((staged, dest))
        for staged, dest in reversed(files):
            dest.hardlink_to(staged)


if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    if not (CACHE / MANIFEST).exists() or len(list(CACHE.glob("chunks_*.tar"))) < 16:
        subprocess.run(["gh", "release", "download", "under-pressure-hook-choreography-20261210",
                        "-R", "SeojinSeojin/stem-virtual-idols-artifacts", "-D", str(CACHE),
                        "-p", MANIFEST, "-p", "chunks_*.tar", "--skip-existing"], check=True)
    manifest = json.loads(checked(CACHE / MANIFEST, PIN).read_text())
    for layout in manifest["layouts"].values():
        for item in layout["chunks"]:
            restore(item)
        print(f"Verified {len(layout['chunks'])} chunks for {layout['cache_key']}")
