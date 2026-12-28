#!/usr/bin/env python3
"""HAEON redesign v2: render review stills with the production Three.js face rig (scripts/character_preview.mjs,
studio scene: neutral studio key/rim/hemi light) and assemble labelled boards.

  .venv/bin/python experiments/haeon_v2/render.py BOARD_OUT.jpg --rows "Label=vrm" ... --set eyes [--w 640]
Shot sets (identical camera, light and expressions for every row):
  eyes    Board A: neutral, gentle smile, shy, surprised, half blink, closed, look down/up/side, 'aa', 'ee', eye ECU
  iris    Board B: eye ECU neutral, ECU look side, face neutral, smile
  hair    Board C: front, three-quarter, side, back, smile three-quarter, gaze to partner
  final   Board D: neutral ECU, gentle smile, shy, three-quarter, profile, outfit portraits are separate rows
Rows are rendered as their own directory (output/design_exploration/haeon_v2/_shots/<label>/), so boards re-use them.
"""
import argparse
import json
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
SHOTS = os.path.join(ROOT, "output/design_exploration/haeon_v2/_shots")

FACE = {"target": "face", "zoom": 0.62, "pitch": 0}
ECU = {"target": "face", "zoom": 0.24, "pitch": 0, "xOff": 0.034}
EYES2 = {"target": "face", "zoom": 0.36, "pitch": 0}
SETS = {
    "eyes": [
        ("neutral", {}, FACE, 0), ("gentle smile", {"face": "soft"}, FACE, 0), ("open smile", {"face": "smile"}, FACE, 0),
        ("shy", {"face": "shy"}, FACE, 0), ("embarrassed", {"face": "flustered"}, FACE, 0),
        ("surprised", {"face": "surprised"}, FACE, 0), ("half blink", {"expr": {"blink": 0.5}}, FACE, 0),
        ("closed", {"expr": {"blink": 1.0}}, FACE, 0), ("look down", {"look": [0, -14]}, FACE, 0),
        ("look up", {"look": [0, 12]}, FACE, 0), ("look side", {"look": [-20, 0]}, FACE, 0),
        ("'aa'", {"expr": {"aa": 0.85}}, FACE, 0), ("'ee'", {"expr": {"ee": 0.85}}, FACE, 0),
        ("'ou'", {"expr": {"ou": 0.85}}, FACE, 0), ("eye ECU", {}, ECU, 0),
    ],
    "ecu": [("eyes", {}, EYES2, 0), ("gentle smile", {"face": "soft"}, EYES2, 0), ("shy", {"face": "shy"}, EYES2, 0),
            ("half blink", {"expr": {"blink": 0.5}}, EYES2, 0), ("closed", {"expr": {"blink": 1.0}}, EYES2, 0),
            ("look side", {"look": [-25, 0]}, EYES2, 0), ("look down", {"look": [0, -20]}, EYES2, 0),
            ("three-quarter", {}, EYES2, 30)],
    "iris": [("eye ECU", {}, ECU, 0), ("ECU look side", {"look": [-18, 0]}, ECU, 0), ("ECU 3/4", {}, ECU, 30),
             ("neutral", {}, FACE, 0), ("gentle smile", {"face": "soft"}, FACE, 0)],
    "hair": [("front", {}, {"target": "face", "zoom": 1.1, "pitch": 2}, 0),
             ("three-quarter", {}, {"target": "face", "zoom": 1.1, "pitch": 2}, 35),
             ("side", {}, {"target": "face", "zoom": 1.1, "pitch": 2}, 90),
             ("back 3/4", {}, {"target": "face", "zoom": 1.1, "pitch": 6}, 150),
             ("above", {}, {"target": "face", "zoom": 1.1, "pitch": 28}, 20),
             ("smile 3/4", {"face": "soft"}, {"target": "face", "zoom": 0.8, "pitch": 0}, 25)],
    "final": [("neutral close-up", {}, {"target": "face", "zoom": 0.62, "pitch": 0}, 0),
              ("gentle smile", {"face": "soft"}, {"target": "face", "zoom": 0.8, "pitch": 0}, 0), ("shy", {"face": "shy", "look": [-12, -8]}, {"target": "face", "zoom": 0.8, "pitch": 0}, 0),
              ("three-quarter", {"face": "warm"}, {"target": "face", "zoom": 0.9, "pitch": 1}, 32),
              ("profile", {}, {"target": "face", "zoom": 0.9, "pitch": 1}, 90),
              ("bust", {"face": "soft"}, {"target": "bust", "zoom": 0.9, "pitch": 2}, 12)],
}


def url(p):
    p = os.path.abspath(p)
    return "/" + os.path.relpath(p, ROOT) if p.startswith(ROOT + "/") else "/@fs" + p


def render_rows(rows, set_name, w, h, force=False):
    shots, dirs = [], []
    for label, vrm in rows:
        d = os.path.join(SHOTS, f"{set_name}_{w}", label.replace(" ", "_").replace("/", "-"))
        dirs.append(d)
        stamp = os.path.join(d, "_src.txt")
        src = f"{os.path.abspath(vrm)} {os.path.getmtime(vrm)}"
        if not force and os.path.exists(stamp) and open(stamp).read() == src:
            continue
        os.makedirs(d, exist_ok=True)
        for i, (name, c, cam, yaw) in enumerate(SETS[set_name]):
            shots.append({"name": os.path.relpath(os.path.join(d, f"{i:02d}"), SHOTS), "w": w, "h": h, "bg": "#e9e6f0",
                          "chars": [dict({"url": url(vrm), "yaw": yaw}, **c)], "cam": cam})
        open(stamp + ".pending", "w").write(src)
    if shots:
        sj = os.path.join(SHOTS, "_shots.json")
        json.dump(shots, open(sj, "w"))
        env = dict(os.environ, PATH=os.path.join(ROOT, ".tools/node/bin") + ":" + os.environ["PATH"])
        r = subprocess.run(["node", "scripts/character_preview.mjs", sj, SHOTS], cwd=ROOT, env=env, capture_output=True, text=True)
        if r.returncode:
            sys.exit(r.stderr[-2000:])
        for d in dirs:
            if os.path.exists(os.path.join(d, "_src.txt.pending")):
                os.replace(os.path.join(d, "_src.txt.pending"), os.path.join(d, "_src.txt"))
    return dirs


def board(out, rows, dirs, set_name, w, h, title, scale=1.0):
    names = [s[0] for s in SETS[set_name]]
    W, H = int(w * scale), int(h * scale)
    try:
        font = ImageFont.truetype(os.path.join(ROOT, "assets/fonts/Pretendard-SemiBold.otf"), 22)
        big = ImageFont.truetype(os.path.join(ROOT, "assets/fonts/Pretendard-Bold.otf"), 30)
    except OSError:
        font = big = ImageFont.load_default()
    L, T = 170, 84
    sheet = Image.new("RGB", (L + W * len(names), T + H * len(rows)), "white")
    d = ImageDraw.Draw(sheet)
    d.text((12, 10), title, fill="black", font=big)
    for k, n in enumerate(names):
        d.text((L + k * W + 8, 52), n, fill="#555", font=font)
    for r, ((label, _), dd) in enumerate(zip(rows, dirs)):
        d.text((10, T + r * H + H // 2 - 12), label, fill="black", font=font)
        for k in range(len(names)):
            f = os.path.join(dd, f"{k:02d}.png")
            if os.path.exists(f):
                sheet.paste(Image.open(f).convert("RGB").resize((W, H), Image.LANCZOS), (L + k * W, T + r * H))
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    sheet.save(out, quality=90)
    print(out, sheet.size)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--rows", nargs="+", required=True)
    ap.add_argument("--set", default="eyes")
    ap.add_argument("--w", type=int, default=480)
    ap.add_argument("--h", type=int, default=600)
    ap.add_argument("--scale", type=float, default=1.0)
    ap.add_argument("--title", default="")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    rows = [tuple(r.split("=", 1)) for r in a.rows]
    dirs = render_rows(rows, a.set, a.w, a.h, a.force)
    board(a.out, rows, dirs, a.set, a.w, a.h, a.title or a.set, a.scale)
