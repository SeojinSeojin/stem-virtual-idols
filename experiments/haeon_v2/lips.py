#!/usr/bin/env python3
"""HAEON redesign v2: remove the lower-lip gloss (owner 2026-12-17: "we can remove haeon's lip gloss").
The white sheen is painted into the base face atlas (already in group_pre_final), so polish lip_gloss=0 alone does not
remove it. Find pixels in the lower-lip box brighter than the local skin and fill them from the surrounding skin by
normalized convolution, in both _MainTex and _ShadeTexture. Lip tint and lip line are kept."""
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter

BOX = (0.44, 0.74, 0.56, 0.79)   # u0, v0, u1, v1 of the lower-lip area in the VRoid face atlas


def _blur(x, r):
    return gaussian_filter(np.asarray(x, np.float32), r)


def _clean(im, thr):
    a = np.asarray(im).astype(np.float32); H, W = a.shape[:2]
    u0, v0, u1, v1 = (int(BOX[0] * W), int(BOX[1] * H), int(BOX[2] * W), int(BOX[3] * H))
    reg = a[v0:v1, u0:u1, :3]
    lum = reg.mean(-1)
    base = np.percentile(lum, 75)                               # light-skin level of the box (lip tint/line are darker)
    hard = np.asarray(Image.fromarray(((lum - base > thr) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 0
    out = reg.copy()
    for y in range(reg.shape[0]):                               # fill each row from the skin left and right of the sheen
        xs = np.nonzero(~hard[y])[0]
        if hard[y].any() and len(xs) > 1:
            for c in range(3):
                out[y, :, c] = np.where(hard[y], np.interp(np.arange(reg.shape[1]), xs, reg[y, xs, c]), reg[y, :, c])
    m = np.clip(gaussian_filter(hard.astype(np.float32), 1.5) * 1.5, 0, 1)[..., None]
    out = reg * (1 - m) + gaussian_filter(out, (2, 2, 0)) * m
    a[v0:v1, u0:u1, :3] = out
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), im.mode), int(hard.sum())


def remove_gloss(g, thr=18):
    used = {p["material"] for m in g.j["meshes"] for p in m["primitives"]}
    mi = next(i for i in sorted(used) if g.j["materials"][i]["name"].endswith("_Face_00_SKIN"))
    tp = g.j["extensions"]["VRM"]["materialProperties"][mi]["textureProperties"]
    rep, done = {}, set()
    for k in ("_MainTex", "_ShadeTexture"):
        ii = g.tex_image(tp[k])
        if ii in done: continue
        im, n = _clean(g.image(ii), thr); g.set_image(ii, im); done.add(ii); rep[k] = n
    return {"lip_gloss_px_removed": rep}
