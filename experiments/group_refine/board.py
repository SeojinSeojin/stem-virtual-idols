#!/usr/bin/env python3
"""Comparison boards for the group refinement (Blender beauty stills from experiments/bomi_redesign/render_variant.sh).

  .venv/bin/python experiments/group_refine/board.py OUT.jpg "Label=dir" ["Label=dir" ...] [--shots a,b,c] [--w 300]
dir: a render_variant output dir (holds front_cu.png, three_quarter_cu.png, ...). One row per dir.
"""
import argparse
import os

from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("rows", nargs="+")
ap.add_argument("--shots", default="front_cu,three_quarter_cu,waist_up,full_body,eyes_ecu,eyes_closed")
ap.add_argument("--w", type=int, default=300)
ap.add_argument("--crop", default="", help="shot:x0,y0,x1,y1 fractions; ';'-separated")
a = ap.parse_args()
shots = a.shots.split(",")
crops = {}
for c in filter(None, a.crop.split(";")):
    k, v = c.split(":")
    crops[k] = tuple(float(x) for x in v.split(","))
W = a.w
H = int(W * 1.25)
try:
    font = ImageFont.truetype("assets/fonts/Pretendard-SemiBold.otf", 22)
except OSError:
    font = ImageFont.load_default()
L = 150
sheet = Image.new("RGB", (L + W * len(shots), 30 + H * len(a.rows)), "white")
d = ImageDraw.Draw(sheet)
for k, s in enumerate(shots):
    d.text((L + k * W + 8, 6), s, fill="#555", font=font)
for r, row in enumerate(a.rows):
    label, path = row.split("=", 1)
    d.text((8, 30 + r * H + H // 2 - 12), label, fill="black", font=font)
    for k, s in enumerate(shots):
        f = os.path.join(path, s + ".png")
        if not os.path.exists(f):
            continue
        im = Image.open(f).convert("RGB")
        if s in crops:
            w, h = im.size
            x0, y0, x1, y1 = crops[s]
            im = im.crop((int(w * x0), int(h * y0), int(w * x1), int(h * y1)))
        im = im.resize((W, H), Image.LANCZOS)
        sheet.paste(im, (L + k * W, 30 + r * H))
sheet.save(a.out, quality=88)
print(a.out, sheet.size)
