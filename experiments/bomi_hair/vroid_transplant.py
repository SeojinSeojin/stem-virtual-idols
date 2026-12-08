#!/usr/bin/env python3
"""Fit a professionally designed VRoid hairstyle onto BOMI V4 (V4 itself is never modified).

  .venv/bin/python experiments/bomi_hair/vroid_transplant.py vroid023 [vroid031 healthy01 ...]
  -> output/design_exploration/bomi_beauty_redesign/vh_<donor>/bomi_vh_<donor>.vrm

Donors: output/design_exploration/bomi_beauty_redesign/vroid_donors/donor_<name>.vrm, exported by VRoid Studio 2.14
(running on this server under Wine with the VRoid MCP bridge, mcjo79/vroid-mcp v0.15.0) from a temporary default
female model wearing the hairstyle (VRoid's official HairSet presets, or free BOOTH custom items whose terms allow
commercial use; see docs/IMPLEMENTATION_STATUS.md). VRM 0.x, hair cross-section on, no reduction.

What changes on the V4 copy: the V4 bob (mesh ID_Bob) and its spring-bone groups are removed; the donor's hair mesh
(Hair001 (merged).baked) is transplanted with its spring chains and collider links by tools/idolforge/ops.transplant,
mapped head-to-head (donor head bone -> V4 head bone, scaled by the face-mesh extent ratio, as build_idols.py did for
the original bob); the donor's scalp hair texture (HairBack, same VRoid body UVs) replaces V4's. Both are recoloured
to a bright brown ombre: the VRoid hair texture is a vertical strip (v = root at the top -> tip at the bottom), so
the colour follows a root -> tip ramp and the texture's own strand detail and shine are kept as a brightness
modulation. Face, eyes, lashes, makeup, expressions, body and outfit are untouched.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
sys.path.insert(0, os.path.join(ROOT, "tools/idolforge"))
from glb import GLB  # noqa: E402
import ops  # noqa: E402

OUT = os.path.join(ROOT, "output/design_exploration/bomi_beauty_redesign")
BASE = os.path.join(OUT, "V4/bomi_V4.vrm")
DONORS = os.path.join(OUT, "vroid_donors")

# bright brown with gradations, root -> tip (owner, 2026-12-08)
# v4 (owner chose A = vroid023, 2026-12-08): deeper warm amber-brown on the hue of BOMI's rendered iris (~30 deg,
# mid #9d6125, ring #5e3414), slightly less saturated than the iris so it reads brown, not orange; roots stay lighter
# than the near-black v2 the owner rejected. v3 (lighter milk-tea): #7a5844 #8f6c54 #a8856a #c4a387 #d3b598.
OMBRE = [(0.0, "#62452a"), (0.25, "#76552f"), (0.55, "#8d6834"), (0.85, "#a88048"), (1.0, "#b89058")]   # hue ~35 in texture -> ~30 rendered
SCALP = [(0.0, "#583e26"), (1.0, "#74552f")]
SHADE = "#d2b0a6"          # MToon shade multiplier (warm, like V4's hair_shade)
OUTLINE = "#5c3a26"


def ramp(stops, t):
    ts = np.array([s[0] for s in stops])
    cs = np.array([ops.hex_rgb(s[1]) for s in stops])
    return np.stack([np.interp(t, ts, cs[:, c]) for c in range(3)], -1)


def ombre(img, stops, detail=0.45):
    """root -> tip colour ramp down the texture rows, modulated by the texture's own luminance detail."""
    a = np.asarray(img.convert("RGBA")).astype(np.float64) / 255.0
    H = a.shape[0]
    L = ops.luminance(a)
    op = a[..., 3] > 0.05
    lo, hi = (np.percentile(L[op], 2), np.percentile(L[op], 99.5)) if op.any() else (0.0, 1.0)
    Ln = np.clip((L - lo) / max(hi - lo, 1e-6), 0, 1)
    # keep only strand detail: remove each row's mean so the source texture's own dark root band does not survive
    rm = np.array([Ln[r][op[r]].mean() if op[r].any() else 0.5 for r in range(H)])
    D = np.clip(Ln - rm[:, None], -0.5, 0.5)
    base = ramp(stops, (np.arange(H) + 0.5) / H)[:, None, :]
    out = base * (1 + 2 * detail * D[..., None])
    out = np.clip(out, 0, 1)
    return Image.fromarray((np.concatenate([out, a[..., 3:]], -1) * 255 + 0.5).astype(np.uint8), "RGBA")


def head_pos(g):
    return g.world_matrices()[g.node_index("J_Bip_C_Head")][:3, 3].copy()


def face_extent(g, mesh):
    p = g.j["meshes"][g.mesh_index(mesh)]["primitives"][0]
    P = g.acc(p["attributes"]["POSITION"])
    return P.max(0) - P.min(0)


def mat_by_prefix(g, prefix, contains):
    return [i for i, m in enumerate(g.j["materials"]) if m["name"].startswith(prefix) and contains in m["name"]]


def build(name):
    g = GLB(BASE)
    e = GLB(os.path.join(DONORS, f"donor_{name}.vrm"))
    # 1. remove the V4 bob and its spring groups (BOB_ chains)
    ops.remove_prims(g, "ID_Bob", lambda i, p, m: True)
    sa = g.j["extensions"]["VRM"]["secondaryAnimation"]
    n_before = len(sa["boneGroups"])
    sa["boneGroups"] = [bg for bg in sa["boneGroups"]
                        if not all("BOB_HairJoint" in g.j["nodes"][b]["name"] for b in bg["bones"])]
    removed = n_before - len(sa["boneGroups"])
    # 2. head-to-head map
    Hs, Hd = head_pos(e), head_pos(g)
    fs, fd = face_extent(e, "Face (merged)(Clone).baked"), face_extent(g, "Face.baked")
    s = float(np.mean([fd[0] / fs[0], fd[1] / fs[1]]))

    def fmap(P, N):
        return Hd + (P - Hs) * s, N

    hair_mesh = "Hair001 (merged).baked"
    nprim = len(e.j["meshes"][e.mesh_index(hair_mesh)]["primitives"])
    res = ops.transplant(g, e, hair_mesh, list(range(nprim)), fmap, f"VH_{name}", prefix="VH_",
                         recolor=lambda prop, im: ombre(im, OMBRE), log=lambda *a: None,
                         copy_chain=lambda n: n.startswith("J_Sec_"))
    for mi in set(res["materials"].values()):
        ops.set_mtoon(g, mi, color="#ffffff", shade=SHADE, emission="#000000", outline=OUTLINE)
    # 3. scalp: the donor's HairBack texture (same VRoid body UVs), scalp-coloured
    dmi = mat_by_prefix(e, "N00_000_00_HairBack", "HAIR")[0]
    dtex = e.image(e.tex_image(e.j["extensions"]["VRM"]["materialProperties"][dmi]["textureProperties"]["_MainTex"]))
    gmi = mat_by_prefix(g, "ID_F00_000_HairBack", "HAIR")[0]
    ops.recolor_texture_of(g, gmi, "_MainTex", lambda im: ombre(dtex.resize(im.size, Image.LANCZOS), SCALP, detail=0.3))
    ops.set_mtoon(g, gmi, color="#ffffff", shade=SHADE, emission="#000000")
    g.j["extensions"]["VRM"]["meta"]["title"] = f"BOMI V4 + VRoid hair {name}"
    var = f"vh_{name}"
    od = os.path.join(OUT, var)
    os.makedirs(od, exist_ok=True)
    out = os.path.join(od, f"bomi_{var}.vrm")
    g.save(out)
    info = {"variant": var, "donor": f"donor_{name}.vrm", "head_scale": round(s, 4),
            "spring_groups_removed": removed, "spring_groups_total": len(sa["boneGroups"]),
            "out": os.path.relpath(out, ROOT)}
    print(json.dumps(info))
    return info


if __name__ == "__main__":
    for n in sys.argv[1:] or ["vroid023", "vroid031", "vroid022", "vroid002", "healthy01", "healthy02"]:
        build(n)
