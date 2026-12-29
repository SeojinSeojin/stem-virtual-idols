"""Verify approved release assets and prepare captions and thumbnail candidates."""
import hashlib
import io
import json
import math
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import unicodedata

from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageStat

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from src.captions.build import build, ts

ARTIFACT_REPO = "SeojinSeojin/stem-virtual-idols-artifacts"


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def gh(*args):
    result = subprocess.run(["gh", *args], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    if result.returncode:
        raise ValueError(f"GitHub {args[0]} {args[1]} failed. Check repository access and asset availability.")
    return result.stdout


def discover(entries):
    result = {}
    identities = set()
    for entry in entries:
        identity = (entry["id"], entry["version"])
        if identity in identities:
            raise ValueError(f"Duplicate approved version for {entry['id']}")
        identities.add(identity)
        previous = result.get(entry["id"])
        if previous is None or entry["version"] > previous["version"]:
            result[entry["id"]] = entry
    releases = {}
    for entry in result.values():
        tag = entry["release"]
        if tag not in releases:
            data = json.loads(gh("release", "view", tag, "-R", ARTIFACT_REPO,
                                 "--json", "assets,isDraft,isPrerelease"))
            if data["isDraft"] or data["isPrerelease"]:
                raise ValueError(f"{tag} is not a final release")
            releases[tag] = {asset["name"] for asset in data["assets"]}
        if entry["asset"] not in releases[tag]:
            raise ValueError(f"{tag} is missing {entry['asset']}")
    return result


def download(entry, cache):
    cache.mkdir(parents=True, exist_ok=True)
    name = entry["asset"]
    expected = entry.get("archive_sha256", entry["sha256"])
    folder = cache / expected
    folder.mkdir(exist_ok=True)
    path = folder / name
    if not path.exists() or digest(path) != expected:
        with tempfile.TemporaryDirectory(dir=folder) as staging:
            gh("release", "download", entry["release"], "-R", ARTIFACT_REPO,
               "--pattern", name, "--dir", staging)
            candidate = Path(staging) / name
            if digest(candidate) != expected:
                raise ValueError(f"SHA-256 mismatch for {name}")
            candidate.replace(path)
    if "member" not in entry:
        return path
    target = folder / (entry["sha256"] + ".mp4")
    if not target.exists() or digest(target) != entry["sha256"]:
        temp = target.with_suffix(".part")
        with tarfile.open(path, "r") as archive:
            member = archive.getmember(entry["member"])
            if not member.isfile():
                raise ValueError("Approved archive member must be a regular file")
            with archive.extractfile(member) as source, temp.open("wb") as dest:
                shutil.copyfileobj(source, dest)
        if digest(temp) != entry["sha256"]:
            temp.unlink()
            raise ValueError(f"SHA-256 mismatch for {entry['member']}")
        temp.replace(target)
    return target


def command(args):
    result = subprocess.run(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, check=False)
    if result.returncode:
        raise ValueError(f"{args[0]} failed: {result.stderr.decode(errors='replace')[:1000]}")
    return result.stdout


# Accepted master sizes. 1080p masters stay valid (everything published before 2026-12-09); native 2160p is the
# production size from then on, 1440p allowed (docs/QUALITY_AUDIT_1440P.md). An entry may pin one size with
# "resolution": [w, h].
MASTER_SIZES = {"mv": [(3840, 2160), (2560, 1440), (1920, 1080)], "short": [(2160, 3840), (1440, 2560), (1080, 1920)]}


def expected_sizes(entry):
    if entry.get("resolution"):
        return [tuple(entry["resolution"])]
    return MASTER_SIZES["short" if entry["kind"] == "short" else "mv"]


def verify_video(path, entry):
    probe = json.loads(command(["ffprobe", "-v", "error", "-show_streams", "-show_format",
                                "-of", "json", str(path)]))
    streams = probe["streams"]
    video, = [s for s in streams if s["codec_type"] == "video"]
    audio, = [s for s in streams if s["codec_type"] == "audio"]
    size = (video["width"], video["height"])
    duration = float(probe["format"]["duration"])
    if (size not in expected_sizes(entry) or not math.isfinite(duration) or duration <= 0
            or abs(float(video["duration"]) - duration) > 0.12
            or abs(float(audio["duration"]) - duration) > 0.12):
        raise ValueError(f"Invalid video dimensions or A/V durations for {entry['id']}")
    if "window" in entry and (duration > 180 or abs(duration - (entry["window"][1] - entry["window"][0])) > 0.12):
        raise ValueError(f"Short duration does not match its approved window for {entry['id']}")
    command(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(path),
             "-map", "0:v:0", "-map", "0:a:0", "-f", "null", "-"])
    return duration


def caption_input_hash(entry):
    song = ROOT / "songs" / entry["song"]
    inputs = hashlib.sha256()
    for name in ("alignment.json", "translations.json", "alignment_overrides.json", "lyrics.txt"):
        path = song / name
        inputs.update(name.encode() + b"\0")
        if path.exists():
            inputs.update(bytes.fromhex(digest(path)))
    return inputs.hexdigest()


def srt_seconds(stamp):
    match = re.fullmatch(r"(\d+):(\d\d):(\d\d),(\d\d\d)", stamp.strip())
    if not match:
        raise ValueError(f"Invalid SRT time {stamp!r}")
    h, m, sec, ms = map(int, match.groups())
    return h * 3600 + m * 60 + sec + ms / 1000


def srt_captions(entry, duration, out):
    """Use the song's reviewed SRT files, pinned by checksum, as the caption tracks."""
    counts = {}
    for field, spec in entry["caption_srt"].items():
        source = ROOT / spec["path"]
        if field not in {"original", "english"} or digest(source) != spec["sha256"]:
            raise ValueError(f"Caption source changed for {entry['id']}; verify against the exact render")
        blocks = source.read_text(encoding="utf-8").strip().split("\n\n")
        previous = 0
        for block in blocks:
            lines = block.split("\n")
            if len(lines) < 3 or "-->" not in lines[1]:
                raise ValueError(f"Malformed {field} caption block in {entry['id']}")
            first, last = (srt_seconds(t) for t in lines[1].split("-->"))
            if (len(lines) < 3 or not 0 <= first < last or first < previous - 1e-6
                    or last > duration + 0.12 or "\ufffd" in block):
                raise ValueError(f"Invalid {field} caption at {lines[1]}")
            previous = last
        (out / f"{field}.srt").write_text("\n\n".join(blocks) + "\n", encoding="utf-8")
        counts[field] = len(blocks)
    if set(counts) != {"original", "english"}:
        raise ValueError("Both caption tracks are required")
    return counts


def captions(entry, duration, out):
    if "caption_srt" in entry:
        return srt_captions(entry, duration, out)
    song = ROOT / "songs" / entry["song"]
    if caption_input_hash(entry) != entry["caption_sha256"]:
        raise ValueError(f"Caption source changed for {entry['id']}; verify against the exact render")
    alignment = json.loads((song / "alignment.json").read_text(encoding="utf-8"))["lines"]
    lyrics = [line for line in map(str.strip, (song / "lyrics.txt").read_text(encoding="utf-8").splitlines())
              if line and not re.fullmatch(r"\[.*\]", line)]
    if lyrics != [line["original"] for line in alignment]:
        raise ValueError(f"Aligned originals do not match the sung lyric source for {entry['song']}")
    start, end = entry.get("window", [0, duration])
    if "highlight" in entry:
        windows = json.loads((song / "highlights.json").read_text())["highlights"]
        window, = [window for window in windows if window["id"] == entry["highlight"]]
        if [window["start"], window["end"]] != [start, end]:
            raise ValueError("Highlight differs from the approved render window")
    with tempfile.TemporaryDirectory() as scratch:
        build(song, scratch)
        cues = json.loads((Path(scratch) / "cues.json").read_text(encoding="utf-8"))
    end = min(end, start + duration)
    tracks = {"original": [], "english": []}
    previous = 0
    for cue in cues:
        first, last = cue["start"], cue["end"]
        if not (math.isfinite(first) and math.isfinite(last) and 0 <= first < last):
            raise ValueError(f"Invalid cue {cue['line_id']} in {entry['song']}")
        if "window" not in entry and (first >= duration or last > duration + 0.12):
            raise ValueError(f"Full-video cue outside the render at {first:.3f}s")
        first_ms = round((max(start, first) - start) * 1000)
        last_ms = round((min(end, last) - start) * 1000)
        if first_ms >= last_ms:
            continue
        if first_ms < previous or last_ms > round(duration * 1000):
            raise ValueError(f"Overlapping or out-of-range cue at {first:.3f}s")
        previous = last_ms
        for field, blocks in tracks.items():
            line = cue[field]
            if (not line.strip() or any(not part.strip() for part in line.split("\n"))
                    or any(unicodedata.category(c) == "Cc" and c != "\n" for c in line)
                    or "-->" in line or "\ufffd" in line):
                raise ValueError(f"Invalid {field} lyric at {first:.3f}s")
            blocks.append(f"{len(blocks) + 1}\n{ts(first_ms / 1000)} --> {ts(last_ms / 1000)}\n{line}")
    for field, blocks in tracks.items():
        if not blocks:
            raise ValueError(f"Empty {field} caption track")
        path = out / f"{field}.srt"
        path.write_text("\n\n".join(blocks) + "\n", encoding="utf-8")
    return {field: len(blocks) for field, blocks in tracks.items()}


def frame(path, time, size):
    data = command(["ffmpeg", "-nostdin", "-v", "error", "-ss", str(time), "-i", str(path),
                    "-frames:v", "1", "-vf", f"scale={size[0]}:{size[1]}:flags=lanczos",
                    "-threads", "1", "-f", "image2pipe", "-c:v", "png", "-"])
    return Image.open(io.BytesIO(data)).convert("RGB")


def decorate(image, label, accent, side):
    width, height = image.size
    portrait = height > width
    left = side != "right" or portrait
    overlay = Image.new("RGBA", image.size)
    draw = ImageDraw.Draw(overlay)
    for y in range(height):
        position = y / height
        floor = 0.69 if portrait else 0.83
        start = 0.59 if portrait else 0.73
        fade = max(0.0, min(1.0, (position - start) / (floor - start)))
        # The lower fade covers the lyrics already burned into the master.
        header = max(0.0, min(1.0, (0.18 - position) / 0.08)) if portrait else 0
        draw.line((0, y, width, y), fill=(10, 12, 25, round(255 * max(fade, header))))
    image = Image.alpha_composite(image.convert("RGBA"), overlay)
    draw = ImageDraw.Draw(image)
    pad = 52
    x = pad if left else width - pad
    anchor = "ls" if left else "rs"
    font_path = ROOT / "assets/fonts/Pretendard-ExtraBold.otf"
    font = ImageFont.truetype(str(font_path), 86 if not portrait else 92)
    while max(font.getlength(line) for line in label.splitlines()) > width - 2 * pad:
        font = ImageFont.truetype(str(font_path), font.size - 2)
    brand = ImageFont.truetype(str(font_path), 34 if not portrait else 44)
    y = height - (270 if portrait else 69)
    for line in reversed(label.splitlines()):
        draw.text((x, y), line, font=font, fill="#ffffff", stroke_width=3,
                  stroke_fill="#17132a", anchor=anchor)
        y -= round(font.size * 0.95)
    draw.text((x, y - 7), "STEM POP", font=brand, fill=accent, stroke_width=2,
              stroke_fill="#17132a", anchor=anchor)
    return image.convert("RGB")


def approved_captions(entry, duration, out):
    """Download the Korean caption file from the entry's release and check its times."""
    spec = entry["caption_asset"]
    with tempfile.TemporaryDirectory() as staging:
        gh("release", "download", entry["release"], "-R", ARTIFACT_REPO,
           "--pattern", spec["name"], "--dir", staging)
        candidate = Path(staging) / spec["name"]
        if digest(candidate) != spec["sha256"]:
            raise ValueError(f"SHA-256 mismatch for {spec['name']}")
        text = candidate.read_text(encoding="utf-8")
    previous = 0
    blocks = text.strip().split("\n\n")
    for block in blocks:
        lines = block.split("\n")
        if len(lines) < 3 or "-->" not in lines[1]:
            raise ValueError(f"Malformed caption block in {entry['id']}")
        first, last = (srt_seconds(t) for t in lines[1].split("-->"))
        if not previous - 1e-6 <= first < last <= duration + 0.12:
            raise ValueError(f"Invalid caption at {lines[1]}")
        previous = last
    (out / "korean.srt").write_text(text, encoding="utf-8")
    return {"korean": len(blocks)}


def approved_thumbnail(entry, out):
    """Download the owner-approved designed thumbnail from the entry's release."""
    spec = entry["thumbnail_asset"]
    with tempfile.TemporaryDirectory() as staging:
        gh("release", "download", entry["release"], "-R", ARTIFACT_REPO,
           "--pattern", spec["name"], "--dir", staging)
        candidate = Path(staging) / spec["name"]
        if digest(candidate) != spec["sha256"]:
            raise ValueError(f"SHA-256 mismatch for {spec['name']}")
        with Image.open(candidate) as image:
            size = image.size
        portrait = entry["kind"] == "short"
        if (size[0] * 9 != size[1] * 16 and not portrait) or candidate.stat().st_size > 2_000_000:
            raise ValueError("Approved thumbnail must be 16:9 and under 2 MB")
        shutil.copyfile(candidate, out / "thumbnail.jpg")
    return None


def thumbnail(path, entry, metadata, duration, out):
    if "thumbnail_asset" in entry:
        return approved_thumbnail(entry, out)
    portrait = entry["kind"] == "short"
    size = (1080, 1920) if portrait else (1280, 720)
    reviewed = entry.get("frames", [])
    candidates = reviewed or [[round(duration * f, 3), "left", 0] for f in (0.14, 0.30, 0.50, 0.70, 0.87)]
    scores = []
    for index, (time, side, composition) in enumerate(candidates):
        if not 0 <= time < duration:
            raise ValueError("Thumbnail timestamp outside the verified video")
        image = frame(path, time, size)
        sample = ImageOps.grayscale(image.resize((320, 180)))
        contrast = ImageStat.Stat(sample).stddev[0]
        detail = ImageStat.Stat(sample.filter(ImageFilter.FIND_EDGES)).mean[0]
        score = composition + min(contrast, 65) / 65 + min(detail, 30) / 30
        thumb = decorate(image, metadata["thumbnail"], metadata["accent"], side)
        dest = out / f"candidate-{index + 1}.jpg"
        thumb.save(dest, quality=91, optimize=True)
        if dest.stat().st_size > 2_000_000:
            thumb.save(dest, quality=80, optimize=True)
        if dest.stat().st_size > 2_000_000:
            raise ValueError("Thumbnail exceeds the YouTube upload limit")
        scores.append((score, time, dest))
    _, time, winner = max(scores)
    shutil.copyfile(winner, out / "thumbnail.jpg")
    return time
