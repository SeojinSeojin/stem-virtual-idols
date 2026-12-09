"""Extract shot and motion sheets from a rendered PRISM cut."""
import argparse
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]


def frames_for(kind, shots):
    if kind == "shots":
        return [(s["start"] + (s["end"] - s["start"]) // 2, s["id"]) for s in shots]
    if kind == "cuts":
        return [(n, str(n)) for s in shots for n in [max(0, s["start"] - 1), s["start"]]]
    return [(n, str(n)) for s in shots for n in range(s["start"], s["end"], 5)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--kind", choices=["shots", "cuts", "motion"], default="shots")
    parser.add_argument("--vertical", action="store_true")
    args = parser.parse_args()
    frame_plan = frames_for(args.kind, json.loads((ROOT / "productions/prism/shots.json").read_text())["shots"])
    width, height = (114, 202) if args.vertical else (224, 126)
    want = dict(frame_plan)
    select = "+".join(f"eq(n,{n})" for n in sorted(want))
    raw = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-i", args.video,
        "-vf", f"select='{select}',scale={width}:{height}", "-fps_mode", "passthrough",
        "-c:v", "rawvideo", "-threads", "1", "-pix_fmt", "rgb24", "-f", "rawvideo", "-",
    ])
    stride = width * height * 3
    if len(raw) != stride * len(want):
        raise RuntimeError("Incomplete decoded frame batch")
    args.destination.mkdir(parents=True, exist_ok=True)
    cols = 8 if args.vertical else 6
    page_size = cols * (6 if args.vertical else 7)
    for start in range(0, len(want), page_size):
        page = list(sorted(want))[start:start + page_size]
        rows = (len(page) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * (width + 3), rows * (height + 19)), "#191821")
        draw = ImageDraw.Draw(sheet)
        for i, frame in enumerate(page):
            offset = (start + i) * stride
            image = Image.frombytes("RGB", (width, height), raw[offset:offset + stride])
            x, y = (i % cols) * (width + 3), (i // cols) * (height + 19)
            sheet.paste(image, (x, y))
            draw.text((x + 3, y + height + 2), f"{want[frame]} / {frame / 30:.2f}s", fill="#f5f0f7")
        sheet.save(args.destination / f"{args.kind}-{start // page_size + 1:02}.png")


if __name__ == "__main__":
    main()
