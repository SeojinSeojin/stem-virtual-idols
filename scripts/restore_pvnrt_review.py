"""Restore cached review pictures for the 701f800 cut into a clean worktree."""
import hashlib
import json
import subprocess
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = "SeojinSeojin/stem-virtual-idols-artifacts"
TAG = "pvnrt-full-review-701f800"
CACHE = ROOT / "backups" / TAG
LAYOUTS = ("landscape_1920x1080_81790a485e", "portrait_1080x1920_8eb0560772")


def digest(path):
    with path.open("rb") as handle:
        return "sha256:" + hashlib.file_digest(handle, "sha256").hexdigest()


def restore(layout, start, assets):
    folder = "chunks_pvnrt_" + layout
    name = f"chunk_{start:03d}.mp4"
    archive = CACHE / f"{folder}-{name}.tar"
    expected = assets.get(archive.name)
    if not expected:
        print("Unavailable, render locally:", folder, name)
        return
    if not archive.exists():
        subprocess.run(["gh", "release", "download", TAG, "-R", REPO,
                        "-D", str(CACHE), "-p", archive.name], check=True)
    if digest(archive) != expected:
        raise ValueError(f"Checksum mismatch: {archive}")
    target = ROOT / "output/03-pvnrt" / folder
    target.mkdir(parents=True, exist_ok=True)
    paths = [target / name, target / (name + ".log")]
    names = [p.relative_to(ROOT).as_posix() for p in paths]
    with tarfile.open(archive, "r:") as tar:
        if sorted(tar.getnames()) != names or not all(m.isfile() for m in tar):
            raise ValueError(f"Unexpected archive members: {archive}")
        for path, member in zip(paths, names):
            data = tar.extractfile(member).read()
            if path.exists():
                if path.read_bytes() != data:
                    raise FileExistsError(path)
                continue
            with path.open("xb") as out:
                out.write(data)
    print("Verified", archive.name)


if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    release = json.loads(subprocess.check_output(
        ["gh", "api", f"repos/{REPO}/releases/tags/{TAG}"]))
    assets = {item["name"]: item["digest"] for item in release["assets"]}
    for layout in LAYOUTS:
        for start in range(0, 57, 8):
            restore(layout, start, assets)
