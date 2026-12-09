"""Comparison board (stills), motion board (2 fps strips), side-by-side motion video and summary.json.
  .venv/bin/python experiments/bomi_pipeline/make_board.py output/experiments/bomi_pipeline_comparison
"""
import json
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
VARIANTS = [
    ("A_threejs_baseline", "A  Three.js baseline (production look)"),
    ("B_threejs_improved", "B  Three.js improved lighting/post"),
    ("C_blender_current", "C  Blender 5.2 EEVEE, current model"),
    ("D_blender_upgraded", "D  Blender-upgraded BOMI (EEVEE)"),
    ("D2_portable_vrm_in_threejs", "D2 upgraded VRM in Three.js (B look)"),
]
SHOTS = ["front_cu", "three_quarter_cu", "waist"]


def font(sz, bold=True):
    f = os.path.join(ROOT, "assets/fonts", "Pretendard-Bold.otf" if bold else "Pretendard-Medium.otf")
    return ImageFont.truetype(f, sz)


def board(E, out, variants):
    cw, ch, lab = 432, 540, 300
    rows = [v for v in variants if os.path.exists(os.path.join(E, v[0], "front_cu.png"))]
    W, H = lab + cw * len(SHOTS) + 8 * len(SHOTS), 70 + (ch + 8) * len(rows)
    img = Image.new("RGB", (W, H), (248, 246, 250))
    d = ImageDraw.Draw(img)
    d.text((16, 18), "BOMI pipeline comparison: identical pose, expression, camera and costume per column", font=font(26), fill=(40, 30, 50))
    for c, s in enumerate(SHOTS):
        d.text((lab + c * (cw + 8) + 8, 52 - 4), s.replace("_", " "), font=font(18, False), fill=(90, 80, 100))
    for r, (key, name) in enumerate(rows):
        y = 70 + r * (ch + 8)
        words, line, lines = name.split(), "", []
        for w_ in words:
            if len(line + " " + w_) > 22:
                lines.append(line)
                line = w_
            else:
                line = (line + " " + w_).strip()
        lines.append(line)
        for i, ln in enumerate(lines):
            d.text((16, y + 20 + i * 32), ln, font=font(24 if i == 0 else 20, i == 0), fill=(40, 30, 50))
        for c, s in enumerate(SHOTS):
            p = os.path.join(E, key, f"{s}.png")
            if os.path.exists(p):
                img.paste(Image.open(p).convert("RGB").resize((cw, ch), Image.LANCZOS), (lab + c * (cw + 8), y))
    img.save(out, quality=92)
    return out


def motion_board(E, out, variants):
    fw, fh, lab = 216, 270, 300
    rows = [v for v in variants if os.path.isdir(os.path.join(E, v[0], "frames"))]
    frames = sorted(os.listdir(os.path.join(E, rows[0][0], "frames")))
    W, H = lab + (fw + 4) * len(frames), 50 + (fh + 6) * len(rows)
    img = Image.new("RGB", (W, H), (248, 246, 250))
    d = ImageDraw.Draw(img)
    d.text((16, 12), "5 s motion test, every 15th frame (0.5 s); same baked motion in every row", font=font(24), fill=(40, 30, 50))
    for r, (key, name) in enumerate(rows):
        y = 50 + r * (fh + 6)
        d.text((16, y + 20), name.split("  ")[0], font=font(40), fill=(40, 30, 50))
        d.text((16, y + 80), name.split("  ")[-1][:30], font=font(16, False), fill=(90, 80, 100))
        for c, f in enumerate(frames):
            p = os.path.join(E, key, "frames", f)
            if os.path.exists(p):
                img.paste(Image.open(p).convert("RGB").resize((fw, fh), Image.LANCZOS), (lab + c * (fw + 4), y))
    img.save(out, quality=90)
    return out


def _frames(path, w, h):
    """Decode one clip to scaled RGB frames (one input per ffmpeg process: multi-input scale+stack crashed ffmpeg here)."""
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-vf", f"scale={w}:{h}:flags=lanczos",
                          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)


def stacked_video(E, out, rows, layout="rows", cell=(480, 600), panel=300):
    """rows: [(variant_dir, title, subtitle)]. layout 'rows' stacks vertically with a label panel; 'cols' side by side."""
    import numpy as np
    rows = [r for r in rows if os.path.exists(os.path.join(E, r[0], "motion.mp4"))]
    if len(rows) < 2:
        return None
    w, h = cell
    clips = [_frames(os.path.join(E, r[0], "motion.mp4"), w, h) for r in rows]
    n = min(len(c) for c in clips)
    gap, head = 6, 64
    if layout == "rows":
        W, H = panel + w, head + len(rows) * h + (len(rows) - 1) * gap
        pos = [(panel, head + i * (h + gap)) for i in range(len(rows))]
    else:
        W, H = len(rows) * w + (len(rows) - 1) * gap, head + h
        pos = [(i * (w + gap), head) for i in range(len(rows))]
    W, H = W + W % 2, H + H % 2
    bg = Image.new("RGB", (W, H), (248, 246, 250))
    d = ImageDraw.Draw(bg)
    d.text((16, 16), "BOMI: same baked motion, different renderer/character", font=font(24 if layout == "rows" else 28), fill=(40, 30, 50))
    for (key, title, sub), (x, y) in zip(rows, pos):
        if layout == "rows":
            d.text((20, y + 24), title, font=font(64), fill=(194, 64, 122))
            for i, ln in enumerate(sub.split("\n")):
                d.text((20, y + 110 + i * 30), ln, font=font(22, False), fill=(60, 50, 70))
    base = np.asarray(bg).copy()
    enc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", "30",
                            "-i", "-", "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out],
                           stdin=subprocess.PIPE)
    for f in range(n):
        fr = base.copy()
        for c, (x, y) in zip(clips, pos):
            fr[y:y + h, x:x + w] = c[f]
        if layout == "cols":
            im = Image.fromarray(fr)
            dd = ImageDraw.Draw(im)
            for (key, title, sub), (x, y) in zip(rows, pos):
                dd.text((x + 14, y + 10), title, font=font(40), fill=(255, 255, 255), stroke_width=3, stroke_fill=(48, 32, 64))
            fr = np.asarray(im)
        enc.stdin.write(fr.tobytes())
    enc.stdin.close()
    if enc.wait():
        raise RuntimeError("encode failed")
    return out


ROW_LABELS = {
    "A_threejs_baseline": ("A", "Three.js\ncurrent look"),
    "B_threejs_improved": ("B", "Three.js\nimproved lighting"),
    "C_blender_current": ("C", "Blender EEVEE\ncurrent model"),
    "D_blender_upgraded": ("D", "Blender EEVEE\nupgraded BOMI"),
    "D2_portable_vrm_in_threejs": ("D2", "upgraded VRM in\nThree.js (B look)"),
}


def rows_for(keys):
    return [(k,) + ROW_LABELS[k] for k in keys]


def main():
    E = os.path.abspath(sys.argv[1])
    if len(sys.argv) > 2 and sys.argv[2] == "rows":   # make_board.py E rows A_threejs_baseline B_threejs_improved C_blender_current
        keys = sys.argv[3:]
        name = "comparison_motion_rows_" + "".join(ROW_LABELS[k][0] for k in keys) + ".mp4"
        print(stacked_video(E, os.path.join(E, name), rows_for(keys)))
        return
    b = board(E, os.path.join(E, "comparison_board.jpg"), VARIANTS)
    m = motion_board(E, os.path.join(E, "motion_board.jpg"), VARIANTS)
    v = stacked_video(E, os.path.join(E, "comparison_motion_ABCD.mp4"), rows_for([k for k, _ in VARIANTS[:4]]), layout="cols", cell=(432, 540))
    timings = {}
    for k, _ in VARIANTS:
        for fn in ("timing.json", "timing_blender.json"):
            p = os.path.join(E, k, fn)
            if os.path.exists(p):
                timings[k] = json.load(open(p))
    json.dump(timings, open(os.path.join(E, "timings_collected.json"), "w"), indent=1)
    print("board:", b, "\nmotion:", m, "\nvideo:", v)


if __name__ == "__main__":
    main()
