#!/usr/bin/env python3
"""HAEON redesign v2: thinner upper lashes (owner 2026-12-17: "what I wanted was eyelashes to be thinner").
FaceEyelash _MainTex: every lash piece (connected component) is squashed vertically toward its own lower edge, which sits
on the lid line, by `scale`. Shape, flicks and lid contact are kept; only the band thickness shrinks. Texture only."""
import numpy as np
from PIL import Image
from scipy import ndimage


def thin(g, scale=0.6, mats=("_FaceEyeline_00_FACE", "_FaceEyelash_00_FACE")):
    """FaceEyeline holds the thick upper lash band, FaceEyelash the corner flicks."""
    used = {p["material"] for m in g.j["meshes"] for p in m["primitives"]}
    n = 0
    for suf in mats:
        mi = next(i for i in sorted(used) if g.j["materials"][i]["name"].endswith(suf))
        n += _thin_tex(g, mi, scale)
    return {"lash_scale": scale, "pieces": n}


def _thin_tex(g, mi, scale):
    ii = g.tex_image(g.j["extensions"]["VRM"]["materialProperties"][mi]["textureProperties"]["_MainTex"])
    a = np.asarray(g.image(ii).convert("RGBA")).astype(np.float32)
    al = a[..., 3]
    lab, n = ndimage.label(ndimage.binary_dilation(al > 8, iterations=2))
    out = np.zeros_like(al)
    H = al.shape[0]
    for k in range(1, n + 1):
        m = lab == k
        ys, xs = np.nonzero(m)
        yb = ys.max()
        src = al * m
        y = np.arange(H, dtype=np.float32)
        sy = yb - (yb - y) / scale                               # new row y samples old row sy
        ok = (sy >= 0) & (sy <= H - 1)
        y0 = np.clip(np.floor(sy).astype(int), 0, H - 1); y1 = np.clip(y0 + 1, 0, H - 1); f = (sy - y0)[:, None]
        res = src[y0] * (1 - f) + src[y1] * f
        res[~ok] = 0
        out = np.maximum(out, res)
    a[..., 3] = out
    g.set_image(ii, Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA"))
    return int(n)
