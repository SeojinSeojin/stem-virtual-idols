"""Verify Under Pressure picture, decoded source audio, and exact edit length."""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SONG = ROOT / "songs/03-pvnrt"


def output(*args):
    return subprocess.check_output(args)


def digest(file):
    with file.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def pcm_digest(file):
    raw = output(
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(file),
        "-map", "0:a:0", "-f", "s24le", "-",
    )
    return len(raw), hashlib.sha256(raw).hexdigest()


def check(path, width, height):
    source = SONG / "pvnrt.mp3"
    clock = json.loads((SONG / "storyboard.json").read_text())["audio"]
    duration = clock["decoded_duration_s"]
    probe = json.loads(output(
        "ffprobe", "-v", "error", "-count_frames", "-show_streams", "-show_format",
        "-of", "json", str(path),
    ))
    video, audio = probe["streams"]
    fields = ("color_space", "color_transfer", "color_primaries", "color_range")
    checks = {
        "source_audio": digest(source) == clock["sha256"],
        "dimensions": [video["width"], video["height"]] == [width, height],
        "encoding": (video["codec_name"], video["pix_fmt"]) == ("h264", "yuv420p"),
        "color": tuple(video.get(key) for key in fields) == ("bt709", "bt709", "bt709", "tv"),
        "frame_rate": video["avg_frame_rate"] == "30/1",
        "frame_count": int(video["nb_read_frames"]) == round(duration * 30),
        "start": all(float(stream["start_time"]) == 0 for stream in (video, audio)),
        "duration": abs(float(probe["format"]["duration"]) - duration) < .001,
        "audio_format": (audio["codec_name"], audio["channels"], audio["sample_rate"]) == ("alac", 2, "48000"),
    }
    decoded = pcm_digest(path)
    checks["audio_samples"] = decoded[0] == round(duration * 48000) * 2 * 3
    checks["audio_pcm"] = decoded == pcm_digest(source)
    failures = [name for name, passed in checks.items() if not passed]
    if failures:
        raise SystemExit(f"{path}: failed {', '.join(failures)}")
    subprocess.run(
        ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(path), "-map", "0:v:0", "-f", "null", "-"],
        check=True,
    )
    return {
        "file": path.name.removesuffix(".part.mp4") if path.name.endswith(".part.mp4") else path.name,
        "sha256": digest(path), "size": [width, height], "fps": 30,
        "frames": int(video["nb_read_frames"]), "duration_s": duration,
        "color": {key: video[key] for key in fields}, "audio_pcm_sha256": decoded[1],
        "source_audio_sha256": clock["sha256"], "decoded_audio_samples_per_channel": decoded[0] // 6,
        "full_video_decode": True,
    }


if __name__ == "__main__":
    filename, width, height = sys.argv[1:]
    print(json.dumps(check(Path(filename), int(width), int(height)), indent=2))
