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


def side_by_side(E, out, keys):
    ins = [os.path.join(E, k, "motion.mp4") for k in keys if os.path.exists(os.path.join(E, k, "motion.mp4"))]
    if len(ins) < 2:
        return None
    args = ["ffmpeg", "-y", "-loglevel", "error"]
    for p in ins:
        args += ["-i", p]
    labels = [k.split("_")[0] for k in keys if os.path.exists(os.path.join(E, k, "motion.mp4"))]
    fontfile = os.path.join(ROOT, "assets/fonts/Pretendard-Bold.otf")
    fl = ";".join(f"[{i}:v]scale=540:675,drawtext=fontfile={fontfile}:text='{labels[i]}':x=18:y=14:fontsize=40:fontcolor=white:borderw=3:bordercolor=0x302040[v{i}]" for i in range(len(ins)))
    fl += ";" + "".join(f"[v{i}]" for i in range(len(ins))) + f"hstack=inputs={len(ins)}[o]"
    args += ["-filter_complex", fl, "-map", "[o]", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out]
    subprocess.run(args, check=True)
    return out


def main():
    E = os.path.abspath(sys.argv[1])
    b = board(E, os.path.join(E, "comparison_board.jpg"), VARIANTS)
    m = motion_board(E, os.path.join(E, "motion_board.jpg"), VARIANTS)
    v = side_by_side(E, os.path.join(E, "comparison_motion_ABCD.mp4"), [k for k, _ in VARIANTS[:4]])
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
