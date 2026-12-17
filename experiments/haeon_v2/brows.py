#!/usr/bin/env python3
"""HAEON redesign v2: sharper brows (owner 2026-12-17: "eyebrow too thick, make it a little sharper").
HAEON's identity build dilated the brow alpha 6x (men.py brow_thicken=6), a blunt uniform stroke. Erode it back by
`k0` px at the inner head to `k1` px at the tail (taper), then crisp the edge (alpha smoothstep lo..hi).
Texture only (FaceBrow _MainTex); geometry and brow morphs unchanged. Each brow fills one half of the texture, with the
inner ends at the centre and the tails at the image edges."""
import numpy as np
from PIL import Image, ImageFilter


def sharpen(g, k0=3, k1=6, lo=0.3, hi=0.7):
    used = {p["material"] for m in g.j["meshes"] for p in m["primitives"]}
    mi = next(i for i in sorted(used) if "FaceBrow" in g.j["materials"][i]["name"])
    ii = g.tex_image(g.j["extensions"]["VRM"]["materialProperties"][mi]["textureProperties"]["_MainTex"])
    im = g.image(ii)
    a = np.asarray(im).astype(np.float32)
    al = Image.fromarray(a[..., 3].astype(np.uint8))
    E = [np.asarray(al, np.float32)]
    for _ in range(k1):
        al = al.filter(ImageFilter.MinFilter(3))
        E.append(np.asarray(al, np.float32))
    H, W = a.shape[:2]
    u = np.abs(np.arange(W) - W / 2) / (W / 2)                 # 0 inner ends, 1 tails
    ys, xs = np.nonzero(a[..., 3] > 20)
    u = np.clip((u - np.abs(xs - W / 2).min() / (W / 2)) / max(1e-3, np.abs(xs - W / 2).max() / (W / 2) - np.abs(xs - W / 2).min() / (W / 2)), 0, 1)
    k = k0 + (k1 - k0) * u ** 1.3
    kf, kc = np.floor(k).astype(int), np.minimum(np.floor(k).astype(int) + 1, k1)
    f = (k - kf)[None, :]
    stack = np.stack(E)                                          # (k1+1, H, W)
    cols = np.arange(W)
    A = stack[kf, :, cols].T * (1 - f) + stack[kc, :, cols].T * f
    t = np.clip((A / 255 - lo) / (hi - lo), 0, 1)
    a[..., 3] = t * t * (3 - 2 * t) * 255
    g.set_image(ii, Image.fromarray(a.astype(np.uint8), "RGBA"))
    return {"brow_erode_px": [k0, k1]}
