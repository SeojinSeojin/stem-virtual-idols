#!/usr/bin/env python3
"""Targeted eye refinements for the selected BOMI (V4), applied after the polish pass. No eyeshadow is added.

  .venv/bin/python experiments/bomi_redesign/eye_refine.py IN.vrm OUT.vrm --params '{"crease_keep":0.15,...}' --layers-dir DIR

1. Closed-lid wrinkles. Cause (found with UV calibration renders): the stock VRoid face atlas paints a thin
   double-eyelid crease arc ~1.9 eye-heights above the eye centre. With the eye open it reads as a fold; the blink
   morph compresses that band of the lid onto the closed eye, folding the line into a wavy "M" squiggle. The blink
   shape key itself is smooth and there is no normal map. Fix: in the lid band only, subtract the thin *dark*
   detail (high-pass) and keep `crease_keep` of it, blurred, so a faint natural fold remains when open.
2. Lower lashes: fuller, delicate, tapered, separated strands painted into the face skin along the calibrated lower
   lash line (they move with the lower lid and can never cross the upper lash mesh); outer strands longer, natural
   variation in length, spacing and curve; soft brown roots (no outline).
3. Down-gaze arc: with the F-face lid shape (and the 4% iris enlargement) the top of the iris mesh pokes through the
   half-lowered upper lid when seen from slightly above (found by painting each material green in turn). The eye
   bones barely rotate in that shot, so it is placement, not gaze range: recess the iris + highlight vertices toward
   the eyeball by `iris_recess` metres (blink/expression morph deltas are unchanged). `look_down` (VRM gaze cap,
   degrees) is available but off.
Both texture edits are saved as PNG masks in --layers-dir for reuse.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from makeup import EYES, EYE_RX, EYE_RY, EYE_V, N, blur, eye_xy, hexrgb, lower_y, m_eyes, ss  # noqa: E402
from upgrade_bomi import acc_get, acc_index, acc_set, image_get, image_set, read_glb, write_glb  # noqa: E402

DEFAULT = dict(crease_keep=0.15, crease_band=(-2.75, -1.25), lower_n=16, lower_len=0.0115, lower_w=1.5,
               lower_alpha=0.82, lower_col="#3a2219", lower_seed=11, lower_root=0.05, look_down=None, iris_recess=0.0)


def erase_crease(base, P):
    """remove thin dark lines in the upper-lid band; smooth gradients (lid tint, blush) are untouched"""
    lo, hi = P["crease_band"]
    band = m_eyes(lambda x, y: ss(lo - 0.25, lo + 0.2, y) * ss(hi + 0.2, hi - 0.2, y) * ss(1.75, 1.35, np.abs(x)))
    rgb = base[..., :3]
    smooth = np.stack([blur(rgb[..., c], 7) for c in range(3)], -1)
    dark = np.clip(smooth - rgb, 0, None)                         # positive where a thin line is darker than its surroundings
    faint = np.stack([blur(dark[..., c], 2.5) for c in range(3)], -1) * P["crease_keep"]
    out = base.copy()
    out[..., :3] = np.clip(rgb + (dark - faint) * band[..., None], 0, 1)
    return out, band * dark.mean(-1) / max(1e-6, dark.mean(-1).max())


def lower_lashes(P):
    """RGBA overlay (face atlas) of fine lower lashes"""
    S = 4
    over = Image.new("L", (N * S, N * S), 0)
    d = ImageDraw.Draw(over)
    rng = np.random.default_rng(P["lower_seed"])
    for cu, s in EYES:
        n = P["lower_n"]
        for k in range(n):
            xe = -0.55 + 1.55 * (k + 0.5 + rng.uniform(-0.3, 0.3)) / n           # inner third sparse .. outer corner
            t = ss(-0.55, 1.0, xe)                                               # 0 inner .. 1 outer
            if xe < 0.0 and rng.random() < 0.45:
                continue                                                         # inner lashes stay sparse
            ye = float(lower_y(np.array(xe))) + P["lower_root"]
            ru, rv = cu + s * EYE_RX * xe, EYE_V + EYE_RY * ye
            ln = P["lower_len"] * (0.45 + 0.75 * t ** 1.3) * rng.uniform(0.8, 1.15)
            lean = s * ln * (0.08 + 0.55 * t ** 1.5) + rng.uniform(-0.0008, 0.0008)
            curl = s * ln * rng.uniform(0.04, 0.12)
            w0 = P["lower_w"] * (0.85 + 0.4 * t) * rng.uniform(0.85, 1.1)
            L, R = [], []
            for st in np.linspace(0, 1, 10):
                px = ru + lean * st + curl * st ** 2
                py = rv + ln * st
                w = (w0 * (1 - st) ** 1.2 + 0.2) / N
                L.append(((px - w / 2) * N * S, py * N * S))
                R.append(((px + w / 2) * N * S, py * N * S))
            d.polygon(L + R[::-1], fill=int(255 * P["lower_alpha"] * rng.uniform(0.8, 1.0)))
    return np.asarray(over.resize((N, N), Image.LANCZOS), np.float32) / 255


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inp")
    ap.add_argument("out")
    ap.add_argument("--params", default="{}")
    ap.add_argument("--layers-dir", required=True)
    a = ap.parse_args()
    P = dict(DEFAULT, **json.loads(a.params))
    js, binb = read_glb(a.inp)
    mp = {m["name"]: m for m in js["extensions"]["VRM"]["materialProperties"]}
    face = next(m for m in js["meshes"] if m["name"].startswith("Face"))
    used = [js["materials"][p["material"]]["name"] for p in face["primitives"]]
    fn = next(n for n in used if "Face_00_SKIN" in n)
    src = js["textures"][mp[fn]["textureProperties"]["_MainTex"]]["source"]
    img = image_get(js, binb, src).convert("RGBA")
    assert img.size == (N, N), img.size
    base = np.asarray(img, np.float32) / 255
    os.makedirs(a.layers_dir, exist_ok=True)
    rep = {}
    if P["crease_keep"] < 1:
        base, m = erase_crease(base, P)
        Image.fromarray((m * 255).astype(np.uint8)).save(os.path.join(a.layers_dir, "removed_crease_lines.png"))
        rep["crease_removed_px"] = int((m > 0.1).sum())
    if P["lower_n"] > 0:
        lm = lower_lashes(P)
        Image.fromarray((lm * 255).astype(np.uint8)).save(os.path.join(a.layers_dir, "lower_lashes_mask.png"))
        c = hexrgb(P["lower_col"])
        base[..., :3] = base[..., :3] * (1 - lm[..., None]) + c * lm[..., None]
        rep["lower_lash_px"] = int((lm > 0.2).sum())
    if P.get("iris_recess"):
        prims = {js["materials"][q["material"]]["name"]: q for q in face["primitives"]}
        ai = face["primitives"][0]["attributes"]["POSITION"]
        assert all(q["attributes"]["POSITION"] == ai for q in face["primitives"]), "face primitives must share positions"
        pos = acc_get(js, binb, ai)
        vid = lambda pat: np.unique(np.concatenate([acc_index(js, binb, q["indices"]) for n, q in prims.items() if pat in n]))
        iris = np.union1d(vid("EyeIris"), vid("EyeHighlight"))
        white = vid("EyeWhite")
        front = np.sign(pos[iris, 2].mean() - pos[white, 2].mean())          # iris sits in front of the eye white
        pos[iris, 2] -= front * P["iris_recess"]
        acc_set(js, binb, ai, pos)
        rep["iris_recess"] = {"verts": int(len(iris)), "m": P["iris_recess"], "front_z_sign": int(front)}
    if P.get("look_down"):
        fp = js["extensions"]["VRM"]["firstPerson"]
        rep["look_down_deg"] = [fp["lookAtVerticalDown"]["yRange"], P["look_down"]]
        fp["lookAtVerticalDown"]["yRange"] = min(fp["lookAtVerticalDown"]["yRange"], P["look_down"])
    image_set(js, binb, src, Image.fromarray((np.clip(base, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA"))
    write_glb(a.out, js, binb)
    json.dump(P, open(os.path.join(a.layers_dir, "eye_refine.json"), "w"), indent=1)
    print(json.dumps(rep))


if __name__ == "__main__":
    main()
