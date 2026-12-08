#!/usr/bin/env python3
"""V4 targeted-refinement before/after boards (same bake, cameras and Blender look for both columns).
  .venv/bin/python experiments/bomi_redesign/make_v4_boards.py
Before = V4_orig (the version the owner picked); after = V4 (deeper iris, pupil 97% + darker core, closed-lid crease
removed, fuller lower lashes, iris recessed 1.2 mm, centre-part closed + scalp tint)."""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(ROOT, "output/design_exploration/bomi_beauty_redesign")
BG, INK, MUTE, ACC = (250, 246, 241), (45, 32, 42), (118, 102, 110), (168, 108, 72)
f = lambda s, w="Bold": ImageFont.truetype(os.path.join(ROOT, f"assets/fonts/Pretendard-{w}.otf"), s)


def board(name, title, sub, rows, crop=None, cw=760):
    ims = []
    for shot, label in rows:
        pair = []
        for v in ("V4_orig", "V4"):
            im = Image.open(os.path.join(OUT, v, "review", f"{shot}.png")).convert("RGB")
            if crop:
                im = im.crop(crop)
            pair.append(im.resize((cw, int(cw * im.height / im.width)), Image.LANCZOS))
        ims.append((label, pair))
    ch = ims[0][1][0].height
    W, H = 260 + 2 * (cw + 12) + 20, 150 + len(ims) * (ch + 12) + 20
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    d.text((24, 22), title, font=f(38), fill=INK)
    d.text((24, 72), sub, font=f(19, "Medium"), fill=MUTE)
    for c, t in enumerate(("Before (V4 as picked)", "After")):
        d.text((260 + c * (cw + 12), 112), t, font=f(22), fill=ACC if c else MUTE)
    for r, (label, pair) in enumerate(ims):
        y = 150 + r * (ch + 12)
        d.text((24, y + ch // 2 - 14), label, font=f(24), fill=INK)
        for c, im in enumerate(pair):
            img.paste(im, (260 + c * (cw + 12), y))
    p = os.path.join(OUT, f"V4_{name}.jpg")
    img.save(p, quality=92)
    print(p)


eye_crop = (0, 250, 1080, 830)
board("eyes_before_after", "BOMI V4: eye refinement",
      "Deeper amber iris, pupil 97% with a darker centre, crease line removed from the lid, fuller lower lashes. Blender EEVEE, same light.",
      [("eyes_ecu", "Open"), ("eyes_half", "Half-closed"), ("eyes_closed_ecu", "Closed (smile)")], crop=eye_crop)
board("lids_gaze_before_after", "BOMI V4: closed lids and downward gaze",
      "The wavy closed-lid wrinkle was a painted crease line folded by the blink morph; the arc in the down gaze was the iris mesh poking through the lid.",
      [("eyes_closed_ecu", "Closed (smile)"), ("gaze_down", "Looking down")], crop=(0, 200, 1080, 900))
board("hair_top_before_after", "BOMI V4: crown and bangs",
      "Centre-part locks pulled together at the crown; scalp shell tinted to the hair so the parting shows no pale patch.",
      [("hair_top", "From above"), ("front_cu", "Front")], crop=(140, 0, 940, 700))
board("portraits_before_after", "BOMI V4: portraits", "Front and three-quarter, same pose, light and camera.",
      [("front_cu", "Front"), ("three_quarter_cu", "Three-quarter")], cw=540)
