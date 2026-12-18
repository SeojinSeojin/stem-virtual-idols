#!/usr/bin/env python3
"""HAEON redesign v2: rose gemstone iris + catchlight textures (replaces the EyeIris and EyeHighlight images of a
built VRM; geometry untouched). Own generator, because the shared jewel_iris_v2 (BOMI/SEOL/YUL production) draws a
bright collarette that turns into a bullseye in pink, and keeps VRoid's orange catchlight.

Layers per iris disc (normalised radius r, 1 = limbal edge; ny + = down):
  body      inner (peach-pink / lavender) -> clear rose mid -> deeper rose outer, smooth (no rings)
  fibres    fine multi-scale radial fibres, light and dark, strongest mid-iris
  facets    a few soft crystalline wedges in the lower half (light through a cut gem), low contrast
  crescent  luminous lower crescent just inside the limbus
  depth     upper-lid shadow over the top ~45%, gentle inner vignette
  limbus    thin, crisp deep-rose ring with a soft rim of refraction inside
  pupil     dark, clearly defined, soft edge, plum-black
Catchlight: VRoid's primary highlight recoloured to warm white with a faint rose halo, plus one small crisp
secondary dot; no glow, no emissive.

  .venv/bin/python experiments/haeon_v2/iris_gem.py IN.vrm OUT.vrm '{"palette": {...}, "pupil": 0.27}'
Deterministic (seeded).
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../.."))
sys.path.insert(0, os.path.join(ROOT, "experiments/bomi_pipeline"))
sys.path.insert(0, os.path.join(ROOT, "tools/idolforge"))
from upgrade_bomi import _blobs, _hex, sstep  # noqa: E402
from glb import GLB  # noqa: E402


def gem_iris(img, pal, pupil=0.27, fibre=0.10, facets=0.10, crescent=0.7, shadow=0.5, seed=7):
    a = np.asarray(img.convert("RGBA"), dtype=np.float32) / 255
    H, W = a.shape[:2]
    out = a.copy()
    rng = np.random.default_rng(seed)
    C = {k: _hex(pal[k]) for k in ("ring", "outer", "mid", "inner", "glow", "pupil")}
    for x0, x1, cy, cx, ry, rx in _blobs(a[..., 3]):
        yy, xx = np.mgrid[0:H, x0:x1]
        ny, nx = (yy - cy) / ry, (xx - cx) / rx
        r = np.sqrt(nx ** 2 + ny ** 2)
        th = np.arctan2(ny, nx)
        t1 = sstep(pupil + 0.06, 0.6, r)[..., None]
        t2 = sstep(0.55, 0.9, r)[..., None]
        col = C["inner"] * (1 - t1) + C["mid"] * t1
        col = col * (1 - t2) + C["outer"] * t2
        ph = rng.uniform(0, 6.28, 6)
        f1 = np.sin(th * 72 + ph[0] + 0.8 * np.sin(th * 11 + ph[1]))
        f2 = np.sin(th * 173 + ph[2] + 0.5 * np.sin(th * 29 + ph[3]))
        nz = np.asarray(Image.fromarray((rng.random((H, x1 - x0)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0)), np.float32) / 255
        fib = (0.5 * f1 + 0.35 * f2 + 0.35 * (nz - 0.5)) * sstep(pupil, pupil + 0.12, r) * sstep(0.92, 0.7, r)
        col = col * (1 + fibre * fib[..., None])
        # crystalline wedges: soft angular sectors, lower half, brighter toward the rim
        wedge = np.zeros_like(r)
        for k in range(5):
            c0 = rng.uniform(0.25, 0.75) * np.pi                      # angles in the lower half (y down)
            wd = rng.uniform(0.10, 0.22)
            wedge += np.clip(1 - np.abs(np.angle(np.exp(1j * (th - c0)))) / wd, 0, 1) * rng.uniform(0.5, 1.0)
        wedge = np.clip(wedge, 0, 1) * sstep(pupil + 0.08, 0.55, r) * sstep(0.88, 0.7, r) * sstep(-0.2, 0.4, ny)
        col = 1 - (1 - col) * (1 - C["glow"] * facets * wedge[..., None])
        cres = sstep(0.05, 0.8, ny) * sstep(0.45, 0.66, r) * sstep(0.9, 0.76, r)
        col = 1 - (1 - col) * (1 - C["glow"] * crescent * 0.6 * cres[..., None])
        col = col * (1 - 0.12 * sstep(0.6, 0.88, r)[..., None])
        col = col * (1 - shadow * sstep(0.15, -0.85, ny)[..., None])
        rim = np.exp(-((r - 0.83) / 0.03) ** 2) * sstep(-0.1, 0.5, ny)
        col = 1 - (1 - col) * (1 - C["glow"] * 0.3 * rim[..., None])
        lim = sstep(0.87, 0.93, r)[..., None]
        col = col * (1 - lim) + C["ring"] * lim
        pu = sstep(pupil + 0.025, pupil - 0.025, r)[..., None]
        col = col * (1 - pu) + C["pupil"] * pu
        col = col * (1 - 0.25 * np.exp(-((r - pupil - 0.03) / 0.03) ** 2)[..., None])   # soft dark pupil edge
        inside = (a[:, x0:x1, 3] > 0)[..., None]
        out[:, x0:x1, :3] = np.where(inside, np.clip(col, 0, 1), a[:, x0:x1, :3])
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), "RGBA")


def gem_highlight(img, iris_img, tint=(1.0, 0.97, 0.97), halo=(1.0, 0.86, 0.9), halo_a=0.22, secondary=True):
    base = np.asarray(img.convert("RGBA"), dtype=np.float32) / 255
    al = base[..., 3]
    rgb = np.ones_like(base[..., :3]) * np.array(tint)               # recolour: warm white, no orange
    main = Image.fromarray((np.dstack([rgb, al]) * 255 + 0.5).astype(np.uint8), "RGBA")
    h = Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))
    ha = np.asarray(h, np.float32) / 255 * halo_a
    halo_im = Image.fromarray((np.dstack([np.ones_like(rgb) * np.array(halo), ha]) * 255 + 0.5).astype(np.uint8), "RGBA")
    out = Image.alpha_composite(Image.new("RGBA", img.size, (0, 0, 0, 0)), halo_im)
    out = Image.alpha_composite(out, main)
    if secondary:
        ia = np.asarray(iris_img.convert("RGBA"), np.float32)[..., 3] / 255
        over = Image.new("RGBA", img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(over)
        for x0, x1, cy, cx, ry, rx in _blobs(ia):
            sx, sy, r2 = cx + rx * 0.40, cy + ry * 0.36, max(1.5, rx * 0.06)
            d.ellipse([sx - r2, sy - r2, sx + r2, sy + r2], fill=(255, 248, 250, 200))
        out = Image.alpha_composite(out, over.filter(ImageFilter.GaussianBlur(0.8)))
    return out


def _img(g, mat_key):
    """image index of the _MainTex of the (used) material whose name contains mat_key"""
    used = {p["material"] for m in g.j["meshes"] for p in m["primitives"]}
    mi = next(i for i in sorted(used) if mat_key in g.j["materials"][i]["name"])
    return g.tex_image(g.j["extensions"]["VRM"]["materialProperties"][mi]["textureProperties"]["_MainTex"])


def apply(in_path, out_path, P):
    g = GLB(in_path)
    si, sh = _img(g, "EyeIris"), _img(g, "EyeHighlight")
    assert si != sh
    iris = gem_iris(g.image(si), P["palette"], **{k: v for k, v in P.items() if k in
                    ("pupil", "fibre", "facets", "crescent", "shadow", "seed")})
    hl = gem_highlight(g.image(sh), iris)
    g.set_image(si, iris)
    g.set_image(sh, hl)
    g.save(out_path)
    return "gem iris + highlight"


if __name__ == "__main__":
    apply(sys.argv[1], sys.argv[2], json.loads(sys.argv[3]))
