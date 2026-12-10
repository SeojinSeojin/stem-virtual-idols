"""Finish Blender renders like variant B's post chain: +7% saturation, rose-lavender lift, gentle vignette,
then encode the clip (H.264 CRF 16, 30 fps) and a 2 fps review strip. Raw renders are kept in raw/.
  .venv/bin/python experiments/bomi_pipeline/post_grade.py <variant_dir> [--fps 30]
"""
import glob
import os
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image


def grade(img):
    a = np.asarray(img.convert("RGB"), dtype=np.float32) / 255.0
    lin = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)  # B grades in linear light
    lum = (lin * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    lin = lum + (lin - lum) * 1.07
    lin = lin * [1.02, 0.995, 1.01] + [0.004, 0.002, 0.006]
    h, w = lin.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    u, v = x / (w - 1) - 0.5, (1 - y / (h - 1)) - 0.5
    d = np.sqrt(u ** 2 + (v * 1.15) ** 2)
    t = np.clip((1.05 - d) / (1.05 - 0.35), 0, 1)
    vig = t * t * (3 - 2 * t)
    lin *= (0.86 + 0.14 * vig)[..., None]
    lin = np.clip(lin, 0, 1)
    s = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
    return Image.fromarray((np.clip(s, 0, 1) * 255 + 0.5).astype(np.uint8))


def main():
    d = sys.argv[1]
    fps = int(sys.argv[sys.argv.index("--fps") + 1]) if "--fps" in sys.argv else 30
    raw = os.path.join(d, "raw")
    os.makedirs(raw, exist_ok=True)
    for name in ("front_cu", "three_quarter_cu", "waist"):
        p = os.path.join(d, f"{name}.png")
        if os.path.exists(p):
            shutil.copy2(p, os.path.join(raw, f"{name}.png"))
            grade(Image.open(p)).save(p)
    frames = sorted(glob.glob(os.path.join(d, "clip_frames", "f*.png")))
    if frames:
        gdir = os.path.join(d, "clip_graded")
        sdir = os.path.join(d, "frames")
        os.makedirs(gdir, exist_ok=True)
        os.makedirs(sdir, exist_ok=True)
        for i, f in enumerate(frames):
            im = grade(Image.open(f))
            im.save(os.path.join(gdir, f"g{i:04d}.png"))
            if i % 15 == 0:
                im.save(os.path.join(sdir, f"f{i:03d}.png"))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", os.path.join(gdir, "g%04d.png"),
                        "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                        os.path.join(d, "motion.mp4")], check=True)
        shutil.rmtree(gdir)
        print(f"graded {len(frames)} frames -> {os.path.join(d, 'motion.mp4')}")


if __name__ == "__main__":
    main()
