"""Check PRISM masters against the production clock and original mix."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np

AUDIO = Path("songs/00-debut/audio.mp3")
SOURCE_SHA256 = "d24530328725b7e33d78065b572012053e22f4cba755f293c510345b43523829"


def run(*args):
    return subprocess.check_output(args)


def decode_audio(path):
    return np.frombuffer(run(
        "ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-map", "0:a:0",
        "-c:a", "pcm_f32le", "-f", "f32le", "-",
    ), dtype="<f4").reshape(-1, 2)


def verify(path, size):
    evidence = json.loads(run(
        "ffprobe", "-v", "error", "-count_frames", "-show_format", "-show_streams", "-of", "json", str(path)
    ))
    video = next(stream for stream in evidence["streams"] if stream["codec_type"] == "video")
    audio = next(stream for stream in evidence["streams"] if stream["codec_type"] == "audio")
    assert (video["width"], video["height"]) == size
    assert video["avg_frame_rate"] == "30/1" and int(video["nb_read_frames"]) == 1020
    assert video["codec_name"] == "h264" and video["pix_fmt"] == "yuv420p"
    assert [video[key] for key in ("color_space", "color_transfer", "color_primaries", "color_range")] == ["bt709", "bt709", "bt709", "tv"]
    assert audio["channels"] == 2 and int(audio["sample_rate"]) == 48000
    assert float(audio["start_time"]) == 0 and float(video["start_time"]) == 0
    assert abs(float(evidence["format"]["duration"]) - 34) < 1 / 30
    original = decode_audio(AUDIO)
    decoded = decode_audio(path)
    assert len(original) == 1632000
    assert abs(len(decoded) - len(original)) <= 1024  # AAC packet padding.
    overlap = min(len(original), len(decoded))
    scores = []
    for start in range(0, overlap, 4 * 48000):
        reference = original[start:min(start + 4 * 48000, overlap)].ravel()
        sample = decoded[start:min(start + 4 * 48000, overlap)].ravel()
        scores.append(round(float(np.corrcoef(reference, sample)[0, 1]), 7))
    assert min(scores) > 0.99, f"Unexpected audio timing or content: {scores}"
    with path.open("rb") as handle:
        checksum = hashlib.file_digest(handle, "sha256").hexdigest()
    return {
        "file": str(path), "sha256": checksum,
        "source_audio_sha256": SOURCE_SHA256, "size": size, "fps": 30, "frames": 1020, "duration": 34,
        "color": {key: video[key] for key in ("color_space", "color_transfer", "color_primaries", "color_range")},
        "decoded_audio_samples_per_channel": len(decoded), "audio_correlation_per_four_seconds": scores,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("horizontal", type=Path)
    parser.add_argument("vertical", type=Path)
    options = parser.parse_args()
    assert hashlib.sha256(AUDIO.read_bytes()).hexdigest() == SOURCE_SHA256
    print(json.dumps([verify(options.horizontal, (3840, 2160)), verify(options.vertical, (2160, 3840))], indent=2))


if __name__ == "__main__":
    main()
