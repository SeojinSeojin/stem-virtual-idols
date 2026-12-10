#!/usr/bin/env python3
"""Layered idol makeup for VRoid VRM0 faces (BOMI beauty redesign).

  .venv/bin/python experiments/bomi_redesign/makeup.py IN.vrm OUT.vrm --look looks.json:rose_quartz --layers-dir DIR

Why layers: a look is a stack of editable layers (mask x colour x blend x opacity), painted in the shared VRoid
face-atlas UV space, so the same look transfers to any VRoid-topology face (all our female idols) and survives every
expression / blink / viseme morph (morphs move vertices, the UVs and therefore the makeup stay put). Every layer
mask is written to --layers-dir as a PNG plus layers.json, so a look can be re-weighted, recoloured or repainted
without re-running the generator, and the glitter mask feeds the Blender view-dependent sparkle material.

Layers (face atlas): lid base, crease / outer-V depth, upper lash-line depth, lower outer-third shading, aegyo-sal
pearl highlight + rose-brown under-shadow, lid-centre highlight, inner-corner pearl, winged liner extension, sparse
lower lashes, blush, skin highlights (cheekbone, nose bridge/tip, brow bone, Cupid's bow), gradient lips, static
pearl shimmer (subtle, for renderers without the sparkle shader).
Other face textures: upper lashes get fine tapered strands in clusters (outer third longer), the liner gets an
espresso colour, a thinner fading inner end and a denser outer end, brows get hair-like strokes and an inner-to-tail
gradient matched to the hair.
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
sys.path.insert(0, os.path.join(ROOT, "experiments/bomi_pipeline"))
from upgrade_bomi import gradient_lips, image_get, image_set, read_glb, write_glb  # noqa: E402

N = 1024  # face atlas size
# VRoid female face-atlas landmarks (u right, v down), checked against renders of BOMI / Shino / F faces
EYES = [(0.335, -1), (0.665, +1)]   # eye centre u, outer direction in u
EYE_V, EYE_RX, EYE_RY = 0.555, 0.075, 0.048


def hexrgb(c):
    if isinstance(c, str):
        c = c.lstrip("#")
        return np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)
    return np.array(c, np.float32)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(m, px):
    if px <= 0:
        return m
    im = Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(px)), np.float32) / 255


U, V = np.meshgrid((np.arange(N) + 0.5) / N, (np.arange(N) + 0.5) / N)


def eye_xy(cu, sgn):
    """per-eye coordinates: x = -1 inner corner .. +1 outer corner, y = -1 upper lid edge .. +1 lower lid edge"""
    return (U - cu) * sgn / EYE_RX, (V - EYE_V) / EYE_RY


# ------------------------------------------------------------------ eye-area masks (union of both eyes)
def m_eyes(fn):
    return np.maximum(*[fn(*eye_xy(cu, s)) for cu, s in EYES])


# calibrated with UV stripe renders (open / closed / lowered lids, see REPORT): eye-y -1.05 = upper lash line with
# the eye open, -0.9..-0.3 = lid surface just above the lashes when closed, +0.65 = lower lash line
UP_OPEN, UP_CLOSED, LOW = -1.05, -0.3, 0.66


def lid_open(x, y, L):
    """one continuous lid gradient: from the closed-lid lash line (-0.3) up to the crease (-2.2)"""
    g = ss(-2.35, -1.5, y) * ss(-0.1, -0.35, y)
    r = np.sqrt(((x - 0.12) / 1.45) ** 2 + ((y + 1.2) / 1.25) ** 2)   # elliptical, never box-edged
    return g * ss(1.0, 0.62, r)


def inner_outer(x, lo=-0.9, hi=1.1):
    return ss(lo, hi, x)                                       # 0 at the inner corner -> 1 at the outer corner


def crease_outer(x, y, L):
    crease = np.exp(-((y + 1.8 - 0.25 * ss(0, 1.2, x)) / 0.32) ** 2) * ss(-0.2, 1.0, x)
    outer_v = np.exp(-(((x - 1.05) / 0.3) ** 2 + ((y + 0.75) / 0.5) ** 2))
    return np.maximum(crease, outer_v) * ss(1.65, 1.3, x)


def lashline(x, y, L):
    open_ = np.exp(-((y - UP_OPEN + 0.12) / 0.13) ** 2)
    closed = np.exp(-((y - UP_CLOSED - 0.02) / 0.14) ** 2) * L["closed_lid"]
    return np.maximum(open_, closed) * ss(1.35, 1.1, np.abs(x + 0.05)) * (0.5 + 0.5 * inner_outer(x))


def lower_y(x):
    return LOW - 0.35 * np.maximum(0, np.abs(x) - 0.25) ** 2


def lower_outer(x, y, L):
    return np.exp(-((y - lower_y(x) - 0.04) / 0.09) ** 2) * ss(0.2, 0.75, x) * ss(1.3, 1.05, x)


def aegyo_hi(x, y, L):
    return np.exp(-((y - lower_y(x) - 0.24) / 0.12) ** 2) * ss(1.05, 0.65, np.abs(x + 0.1))


def aegyo_shadow(x, y, L):
    return np.exp(-((y - lower_y(x) - 0.52) / 0.11) ** 2) * ss(1.0, 0.6, np.abs(x + 0.05))


def lid_center(x, y, L):
    open_ = np.exp(-(((x + 0.05) / 0.35) ** 2 + ((y + 1.45) / 0.2) ** 2))
    closed = np.exp(-(((x + 0.05) / 0.32) ** 2 + ((y + 0.62) / 0.22) ** 2)) * L["closed_lid"]
    return np.maximum(open_, closed)


def inner_corner(x, y, L):
    return np.exp(-(((x + 1.02) / 0.12) ** 2 + ((y + 0.2) / 0.35) ** 2))


def blush_mask(L):
    m = np.zeros_like(U)
    for cu, s in EYES:
        cx = cu + s * L["blush_out"]
        m = np.maximum(m, np.exp(-(((U - cx) / L["blush_rx"]) ** 2 + ((V - L["blush_v"]) / L["blush_ry"]) ** 2)))
    return m


def highlight_mask(L):
    g = lambda cu, cv, ru, rv: np.exp(-(((U - cu) / ru) ** 2 + ((V - cv) / rv) ** 2))
    m = np.zeros_like(U)
    for cu, s in EYES:
        m = np.maximum(m, g(cu + s * 0.07, 0.596, 0.045, 0.013) * 0.8)        # cheekbone, high and outward
        m = np.maximum(m, g(cu + s * 0.045, 0.474, 0.035, 0.008) * 0.55)      # brow bone under the tail
    m = np.maximum(m, g(0.5, 0.605, 0.0075, 0.035) * 0.6)                     # nose bridge
    m = np.maximum(m, g(0.5, 0.671, 0.006, 0.0045) * 0.7)                     # nose tip
    m = np.maximum(m, g(0.5, 0.7345, 0.011, 0.0022) * 0.75)                   # Cupid's bow
    return m


def wing_and_lower_lashes(L, col):
    """espresso wing (face atlas, outside the liner geometry) + sparse fine lower lashes; returns RGBA layer"""
    im = Image.new("RGBA", (N * 2, N * 2), (0, 0, 0, 0))  # 2x supersampled
    d = ImageDraw.Draw(im)
    S = 2 * N
    c = tuple(int(255 * v) for v in col)
    rng = np.random.default_rng(9)
    for cu, s in EYES:
        ox = cu + s * EYE_RX * L["wing_root"]                  # outer corner, just outside the lash/liner geometry
        oy = EYE_V + EYE_RY * (-0.8)
        tx, ty = ox + s * L["wing_len"], oy - L["wing_lift"]
        w0 = L["wing_w"]
        poly = [(ox - s * 0.014, oy - w0 * 0.55), (tx, ty), (ox - s * 0.008, oy + w0 * 0.45)]
        d.polygon([(px * S, py * S) for px, py in poly], fill=c + (int(255 * L["wing_alpha"]),))
        # sparse fine lower lashes on the outer half of the lower lash line, pointing down and out
        n = L["lower_lashes"]
        for k in range(n):
            xe = 0.25 + 0.75 * k / max(1, n - 1) + rng.uniform(-0.04, 0.04)
            ye = float(lower_y(np.array(xe)))
            ru, rv = cu + s * EYE_RX * xe, EYE_V + EYE_RY * ye
            ln = L["lower_len"] * (0.6 + 0.7 * xe) * rng.uniform(0.8, 1.15)
            ex, ey = ru + s * ln * (0.25 + 0.4 * xe), rv + ln
            d.line([(ru * S, rv * S), (ex * S, ey * S)], fill=c + (int(255 * L["lower_alpha"]),), width=1)
    return im.resize((N, N), Image.LANCZOS)


def static_shimmer(mask, cols, density, seed=21):
    """sparse, small, varied pearl specks (renderers without the sparkle shader); never uniform"""
    rng = np.random.default_rng(seed)
    out = np.zeros((N, N, 4), np.float32)
    ys, xs = np.where(mask > 0.25)
    if len(xs) == 0:
        return out
    n = int(density * len(xs) / 400)
    pick = rng.choice(len(xs), size=min(n, len(xs)), replace=False)
    for i in pick:
        y, x = ys[i], xs[i]
        c = hexrgb(cols[rng.integers(len(cols))])
        a = rng.uniform(0.25, 0.6) * mask[y, x]
        out[y, x, :3] = c
        out[y, x, 3] = max(out[y, x, 3], a)
        if rng.random() < 0.15 and x + 1 < N:                  # a few 2-px particles: distinguishable, not dust
            out[y, x + 1, :3] = c
            out[y, x + 1, 3] = a * 0.6
    return out


# ------------------------------------------------------------------ compositing
def apply_layer(base, mask, col, mode, opacity):
    k = (np.clip(mask, 0, 1) * opacity)[..., None]
    c = hexrgb(col)
    rgb = base[..., :3]
    if mode == "multiply":
        out = rgb * (1 - k) + rgb * c * k
    elif mode == "screen":
        out = 1 - (1 - rgb) * (1 - c * k)
    elif mode == "softlight":
        sl = np.where(c < 0.5, rgb - (1 - 2 * c) * rgb * (1 - rgb), rgb + (2 * c - 1) * (np.sqrt(rgb) - rgb))
        out = rgb * (1 - k) + sl * k
    else:
        out = rgb * (1 - k) + c * k
    base[..., :3] = np.clip(out, 0, 1)
    return base


def build_face_layers(L):
    """returns ordered [(name, mask, colour, mode, opacity)] for the face atlas"""
    P = L["palette"]
    lay = [
        ("lid_base", blur(m_eyes(lambda x, y: lid_open(x, y, L)), 10), P["lid_base"], "multiply", L["o_lid_base"]),
        ("lid_gradient_outer", blur(m_eyes(lambda x, y: lid_open(x, y, L) * inner_outer(x)), 10), P["lid_outer"], "multiply", L["o_lid_outer"]),
        ("crease_outer_v", blur(m_eyes(lambda x, y: crease_outer(x, y, L)), 11), P["crease"], "multiply", L["o_crease"]),
        ("lashline_depth", blur(m_eyes(lambda x, y: lashline(x, y, L)), 3), P["lashline"], "multiply", L["o_lashline"]),
        ("lower_outer_third", blur(m_eyes(lambda x, y: lower_outer(x, y, L)), 3), P["lower"], "multiply", L["o_lower"]),
        ("aegyo_shadow", blur(m_eyes(lambda x, y: aegyo_shadow(x, y, L)), 5), P["aegyo_shadow"], "multiply", L["o_aegyo_shadow"]),
        ("aegyo_pearl", blur(m_eyes(lambda x, y: aegyo_hi(x, y, L)), 4), P["pearl"], "screen", L["o_aegyo"]),
        ("lid_center_highlight", blur(m_eyes(lambda x, y: lid_center(x, y, L)), 5), P["lid_hi"], "screen", L["o_lid_hi"]),
        ("inner_corner_pearl", blur(m_eyes(lambda x, y: inner_corner(x, y, L)), 2), P["inner"], "screen", L["o_inner"]),
        ("blush", blur(blush_mask(L), 10), P["blush"], "multiply", L["o_blush"]),
        ("skin_highlights", blur(highlight_mask(L), 4), P["skin_hi"], "screen", L["o_skin_hi"]),
    ]
    return lay


def glitter_mask(L):
    """where the view-dependent sparkle lives: lid centre, lower lid / aegyo centre-inner, inner corners"""
    m = m_eyes(lambda x, y: np.maximum.reduce([lid_center(x, y, L) * 1.0, lid_open(x, y, L) * 0.45,
                                                aegyo_hi(x, y, L) * ss(0.9, -0.2, x) * 0.9, inner_corner(x, y, L)]))
    return blur(m, 3)


def lash_strands(img, L, col):
    """Clean idol upper lashes, drawn from scratch: the stock VRoid lash clumps are cleared and replaced by fine,
    separated, tapered strands with a soft curl, slightly longer and more outward-swept toward the outer corner.
    Strands stay inside the stock lash band (the region the lash geometry shows), so they follow the lid when the
    eye opens, closes or smiles. Texture RGB is white; the material colour gives the dark brown."""
    a = np.asarray(img.convert("RGBA"), np.float32) / 255
    H, W = a.shape[:2]
    S = 4
    over = Image.new("L", (W * S, H * S), 0)
    d = ImageDraw.Draw(over)
    rng = np.random.default_rng(L.get("lash_seed", 4))
    for x0, x1 in ((0, W // 2), (W // 2, W)):
        al = a[:, x0:x1, 3] > 0.35
        cols = np.where(al.any(0))[0]
        if len(cols) < 8:
            continue
        xl, xr = cols.min() + x0, cols.max() + x0
        outer_left = (x0 == 0)
        bot = np.full(W, -1.0)
        top = np.full(W, -1.0)
        for c in cols:
            rows = np.where(al[:, c])[0]
            bot[c + x0], top[c + x0] = rows.max(), rows.min()
        n = L["lash_strands"]
        for k in range(n):
            t = (k + 0.5 + rng.uniform(-0.3, 0.3)) / n               # 0 inner .. 1 outer
            t = float(np.clip(t, 0.02, 0.98))
            x = xr - t * (xr - xl) if outer_left else xl + t * (xr - xl)
            xi = int(round(x))
            if bot[xi] < 0:
                continue
            root = bot[xi] - 1.5
            band = max(4.0, bot[xi] - top[xi])
            ln = band * L["lash_fill"] * (0.55 + 0.45 * t ** 1.2) * rng.uniform(0.82, 1.12)
            out_sgn = -1 if outer_left else 1
            lean = out_sgn * ln * (0.08 + 0.5 * t ** 1.3) + rng.uniform(-1.0, 1.0)
            w0 = L["lash_w"] * rng.uniform(0.8, 1.15)
            pts_l, pts_r = [], []
            for st in np.linspace(0, 1, 12):
                px = x + lean * st ** 1.7
                py = root - ln * (st - 0.22 * st ** 2)                 # soft upward curl
                w = w0 * (1 - st) ** 1.15 + 0.15
                pts_l.append(((px - w / 2) * S, py * S))
                pts_r.append(((px + w / 2) * S, py * S))
            d.polygon(pts_l + pts_r[::-1], fill=255)
        # a thin continuous root line so strands read as one lash line, not floating hairs
        for c in range(xl, xr + 1):
            if bot[c] >= 0:
                y = bot[c] - 1.0
                d.rectangle([c * S, (y - L["lash_root"]) * S, (c + 1) * S, y * S], fill=255)
    m = np.asarray(over.resize((W, H), Image.LANCZOS), np.float32) / 255
    body = np.asarray(img.convert("RGBA").filter(ImageFilter.GaussianBlur(1.2)), np.float32)[..., 3] / 255
    m = np.maximum(m, body * L["lash_body"])                     # faint stock silhouette: no gaps between strands
    out = np.zeros((H, W, 4), np.float32)
    out[..., :3] = 1.0
    out[..., 3] = m
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), "RGBA")


def liner_refine(img, L):
    """thin elegant liner: keep only a slim line along the lash root (bottom edge of the stock bar), thin at the
    inner end and slightly fuller toward the outer corner; bright accent pixels of the stock texture are kept"""
    a = np.asarray(img.convert("RGBA"), np.float32) / 255
    H, W = a.shape[:2]
    lum = a[..., :3].mean(-1)
    dark = (a[..., 3] > 0.4) & (lum < 0.45)
    keep = np.zeros((H, W), np.float32)
    rows = np.arange(H)[:, None]
    for c in range(W):
        r = np.where(dark[:, c])[0]
        if len(r) == 0:
            continue
        dist_c = abs(c - W / 2) / (W / 2)                         # 0 inner end .. 1 outer corner
        th = L["liner_th_in"] + (L["liner_th_out"] - L["liner_th_in"]) * ss(0.15, 0.95, dist_c)
        b = r.max()
        keep[:, c] = np.clip((rows[:, 0] - (b - th)) / 1.5, 0, 1)
    keep *= ss(0.04, 0.2, np.abs(np.arange(W) - W / 2) / (W / 2))[None, :] * 0.6 + 0.4
    na = np.where(dark, a[..., 3] * keep, a[..., 3] * (lum >= 0.45))
    a[..., 3] = na
    a[..., :3] = np.where(dark[..., None], 1.0, a[..., :3])      # colour comes from the material
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")


def brow_refine(img, L, col_in, col_tail, seed=12):
    """hair-like strokes inside the brow shape and an inner-to-tail gradient (soft inner, defined body/tail)"""
    a = np.asarray(img.convert("RGBA"), np.float32) / 255
    H, W = a.shape[:2]
    out = a.copy()
    rng = np.random.default_rng(seed)
    S = 2
    strokes = Image.new("L", (W * S, H * S), 0)
    d = ImageDraw.Draw(strokes)
    for x0, x1 in ((0, W // 2), (W // 2, W)):
        al = a[:, x0:x1, 3]
        ys, xs = np.where(al > 0.3)
        if len(xs) == 0:
            continue
        xs = xs + x0
        xl, xr = xs.min(), xs.max()
        inner_right = (x0 == 0)                                    # inner end faces the texture centre
        xx = np.arange(x0, x1)
        t = (xx - xl) / max(1, xr - xl)
        t = 1 - t if inner_right else t                             # 0 at inner .. 1 at tail
        g = np.clip(t, 0, 1)[None, :]
        col = hexrgb(col_in)[None, None, :] * (1 - g[..., None]) + hexrgb(col_tail)[None, None, :] * g[..., None]
        out[:, x0:x1, :3] = col
        out[:, x0:x1, 3] = al * (0.55 + 0.45 * ss(0.0, 0.35, g))   # soft inner start
        for _ in range(L["brow_hairs"]):
            i = rng.integers(len(xs))
            px, py = xs[i], ys[i]
            tt = (px - xl) / max(1, xr - xl)
            tt = 1 - tt if inner_right else tt
            ang = np.deg2rad(70 - 60 * tt) * (1 if inner_right else -1)   # inner hairs upright, tail hairs flat
            ln = rng.uniform(6, 14)
            dx, dy = -np.cos(ang) * ln, -np.sin(abs(ang)) * ln
            if not inner_right:
                dx = -dx
            d.line([(px * S, py * S), ((px + dx) * S, (py + dy) * S)], fill=int(rng.uniform(90, 200)), width=1)
    st = np.asarray(strokes.resize((W, H), Image.LANCZOS), np.float32) / 255
    out[..., :3] = out[..., :3] * (1 - 0.35 * st[..., None])         # darker individual hairs
    out[..., 3] = np.clip(np.maximum(out[..., 3], st * a[..., 3].max() * 0.0) * (0.85 + 0.15 * st), 0, 1)
    return Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")


# ------------------------------------------------------------------ main
def apply_look(inp, outp, L, layers_dir):
    js, binb = read_glb(inp)
    mp = {m["name"]: m for m in js["extensions"]["VRM"]["materialProperties"]}
    face = next(m for m in js["meshes"] if m["name"].startswith("Face"))
    used = [js["materials"][p["material"]]["name"] for p in face["primitives"]]
    pick = lambda pat: next(n for n in used if pat in n)
    src_of = lambda n: js["textures"][mp[n]["textureProperties"]["_MainTex"]]["source"]
    os.makedirs(layers_dir, exist_ok=True)
    rec = {"look": L["name"], "space": "VRoid face atlas UV (1024x1024)", "layers": []}

    fn = pick("Face_00_SKIN")
    img = image_get(js, binb, src_of(fn)).convert("RGBA")
    if img.size != (N, N):
        raise SystemExit(f"unexpected face atlas size {img.size}")
    base = np.asarray(img, np.float32) / 255
    for name, mask, col, mode, op in build_face_layers(L):
        base = apply_layer(base, mask, col, mode, op)
        Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8)).save(os.path.join(layers_dir, f"{name}.png"))
        rec["layers"].append({"name": name, "mask": f"{name}.png", "colour": col, "blend": mode, "opacity": op})
    # liner wing + lower lashes (RGBA layer)
    wl = wing_and_lower_lashes(L, hexrgb(L["palette"]["liner"]))
    wl.save(os.path.join(layers_dir, "liner_wing_lower_lashes.png"))
    wa = np.asarray(wl, np.float32) / 255
    base[..., :3] = base[..., :3] * (1 - wa[..., 3:]) + wa[..., :3] * wa[..., 3:]
    rec["layers"].append({"name": "liner_wing_lower_lashes", "rgba": "liner_wing_lower_lashes.png", "blend": "over"})
    # static pearl shimmer
    gm = glitter_mask(L)
    Image.fromarray((gm * 255).astype(np.uint8)).save(os.path.join(layers_dir, "glitter_mask.png"))
    sh = static_shimmer(gm, L["palette"]["glitter"], L["shimmer_density"]) if L["shimmer_density"] > 0 else np.zeros((N, N, 4), np.float32)
    Image.fromarray((sh * 255).astype(np.uint8), "RGBA").save(os.path.join(layers_dir, "static_shimmer.png"))
    base[..., :3] = base[..., :3] * (1 - sh[..., 3:]) + sh[..., :3] * sh[..., 3:]
    rec["layers"].append({"name": "static_shimmer", "rgba": "static_shimmer.png", "blend": "over",
                          "note": "glitter_mask.png drives the Blender view-dependent sparkle (d_shading.face_glitter)"})
    out = Image.fromarray((np.clip(base, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
    # gradient lips (upgrade_bomi.gradient_lips, its own masks)
    lp = {"lip_v": 0.749, "lip_halfwidth": 0.05, "lips": L["lips"], "lip_inner": L["palette"]["lip_inner"],
          "lip_outer": L["palette"]["lip_outer"], "lip_gloss": L["lip_gloss"], "cupid": L["cupid"]}
    out = gradient_lips(out, lp)
    rec["layers"].append({"name": "gradient_lips", "params": lp})
    image_set(js, binb, src_of(fn), out)

    # lashes, liner, brows
    ln = pick("FaceEyelash")
    lash = lash_strands(image_get(js, binb, src_of(ln)), L, (1.0, 1.0, 1.0))
    lash.save(os.path.join(layers_dir, "upper_lashes_texture.png"))
    image_set(js, binb, src_of(ln), lash)
    mp[ln]["vectorProperties"]["_Color"] = list(map(float, hexrgb(L["palette"]["lash"]))) + [1.0]
    li = pick("FaceEyeline")
    image_set(js, binb, src_of(li), liner_refine(image_get(js, binb, src_of(li)), L))
    mp[li]["vectorProperties"]["_Color"] = list(map(float, hexrgb(L["palette"]["liner"]))) + [1.0]
    br = pick("FaceBrow")
    image_set(js, binb, src_of(br), brow_refine(image_get(js, binb, src_of(br)), L, L["palette"]["brow_inner"], L["palette"]["brow_tail"]))
    mp[br]["vectorProperties"]["_Color"] = [1.0, 1.0, 1.0, 1.0]
    rec["textures"] = {"face": fn, "lash": ln, "liner": li, "brow": br}
    json.dump({"look": L, **rec}, open(os.path.join(layers_dir, "layers.json"), "w"), indent=1, default=float)
    write_glb(outp, js, binb)
    return rec


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("inp")
    ap.add_argument("out")
    ap.add_argument("--look", required=True, help="looks.json:<id>")
    ap.add_argument("--layers-dir", required=True)
    a = ap.parse_args()
    f, k = a.look.split(":")
    LS = json.load(open(f))
    L = dict(LS["defaults"])
    L.update(LS["looks"][k])
    L["palette"] = {**LS["defaults"].get("palette", {}), **LS["looks"][k].get("palette", {})}
    L["name"] = k
    r = apply_look(a.inp, a.out, L, a.layers_dir)
    print(json.dumps({"look": k, "layers": len(r["layers"])}))
