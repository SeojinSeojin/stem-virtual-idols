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
the original bob); the donor's scalp hair texture (HairBack, same VRoid body UVs) replaces V4's. Colour = V4's
baseline hair colour: each texture takes the colour distribution of the matching V4 texture (bob / scalp) by
luminance rank, and V4's bob MToon colours (shade, rim, outline) and shading floats are copied. (ombre() and the
OMBRE palettes are the earlier owner-reviewed alternatives, kept for reference.) Face, eyes, lashes, makeup, expressions, body and outfit are untouched.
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
FLATTEN = float(os.environ.get("VH_FLATTEN", "0.8"))
GAIN = float(os.environ.get("VH_GAIN", "1.18"))
SCALP_FLOOR = 0.3   # scalp uses the hair's mid tones (no darkest 30%)   # matched so rendered hair = V4 rendered hair (hs_front/side/rear medians)   # baseline-colour mode: see match_colours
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


def match_colours(img, ref, flatten=0.0, gain=1.0, floor=0.0):
    """give img the colour distribution of ref: each opaque pixel takes ref's mean colour at the same luminance rank
    (so the share of dark / mid / light tones equals the reference's); alpha kept."""
    a = np.asarray(img.convert("RGBA")).astype(np.float64) / 255.0
    r = np.asarray(ref.convert("RGBA")).astype(np.float64) / 255.0
    rop = r[..., 3] > 0.5
    rc = r[..., :3][rop]
    rc = rc[np.argsort(ops.luminance(rc))]
    K = 256
    lut = np.array([c.mean(0) for c in np.array_split(rc, K)])        # ref colour per luminance quantile
    lut = np.clip(lut * gain, 0, 1)   # gain: the VRoid hair self-shadows more than V4's bob under the same lights
    L = ops.luminance(a)
    op = a[..., 3] > 0.05
    # smooth along the strands (texture v) so faint source noise is not stretched into blotchy grain; keep strand lines (u)
    from scipy.ndimage import gaussian_filter
    L = gaussian_filter(L, sigma=(6, 0.7))
    if flatten:   # take out part of the source's per-row (root -> tip) shading so ranks follow strand detail
        rm = np.array([L[r][op[r]].mean() if op[r].any() else 0.0 for r in range(L.shape[0])])
        L = L - flatten * rm[:, None]
    q = np.zeros_like(L)
    order = np.argsort(L[op], kind="stable")
    rk = np.empty(len(order)); rk[order] = np.arange(len(order)) / max(len(order) - 1, 1)
    q[op] = rk
    q = floor + (1 - floor) * q   # floor: skip ref's darkest tones (V4 keeps them in hidden gaps; on VRoid roots they read as dark dashes)
    idx = np.clip((q * (K - 1)).round().astype(int), 0, K - 1)
    out = np.where(op[..., None], lut[idx], a[..., :3])
    return Image.fromarray((np.concatenate([out, a[..., 3:]], -1) * 255 + 0.5).astype(np.uint8), "RGBA")


def copy_mtoon(dst_g, dst_mi, src_g, src_mi):
    """copy MToon colours and shading floats (not textures) from src material to dst material."""
    sv = src_g.j["extensions"]["VRM"]["materialProperties"][src_mi]
    dv = dst_g.j["extensions"]["VRM"]["materialProperties"][dst_mi]
    for k, v in sv["vectorProperties"].items():
        if k in ("_Color", "_ShadeColor", "_EmissionColor", "_RimColor", "_OutlineColor"):
            dv["vectorProperties"][k] = list(v)
    for k in ("_ShadeShift", "_ShadeToony", "_RimFresnelPower", "_RimLift", "_RimLightingMix", "_LightColorAttenuation",
              "_IndirectLightIntensity"):
        if k in sv["floatProperties"]:
            dv["floatProperties"][k] = sv["floatProperties"][k]
    dst_g.j["materials"][dst_mi]["pbrMetallicRoughness"]["baseColorFactor"] = list(sv["vectorProperties"]["_Color"])


def tex(g, mi, prop="_MainTex"):
    return g.image(g.tex_image(g.j["extensions"]["VRM"]["materialProperties"][mi]["textureProperties"][prop]))


def head_pos(g):
    return g.world_matrices()[g.node_index("J_Bip_C_Head")][:3, 3].copy()


def face_extent(g, mesh):
    p = g.j["meshes"][g.mesh_index(mesh)]["primitives"][0]
    P = g.acc(p["attributes"]["POSITION"])
    return P.max(0) - P.min(0)


def mat_by_prefix(g, prefix, contains):
    return [i for i, m in enumerate(g.j["materials"]) if m["name"].startswith(prefix) and contains in m["name"]]


def body_hairback(g):
    """the scalp (HairBack) material used by the body mesh"""
    return next(p["material"] for p in g.j["meshes"][g.mesh_index("Body.baked")]["primitives"]
                if "HairBack" in g.j["materials"][p["material"]]["name"])


def _ray_first(T, o, d):
    """nearest hit distance of ray o + t d against triangles T [n,3,3] (Moller-Trumbore), inf if none"""
    v0, e1, e2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    pv = np.cross(d, e2)
    det = (e1 * pv).sum(1)
    ok = np.abs(det) > 1e-12
    inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
    tv = o - v0
    u = (tv * pv).sum(1) * inv
    qv = np.cross(tv, e1)
    v = (qv @ d) * inv
    t = (e2 * qv).sum(1) * inv
    m = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0)
    return float(t[m].min()) if m.any() else np.inf


def head_shell_prims(g):
    """Body.baked primitives that form the head under the hair: the scalp (HairBack) and skull skin (all vertices at
    least 2 cm above the head bone). The face is a separate mesh (Face.baked) and is never touched."""
    from glb import prim_geometry
    H = head_pos(g)
    out = []
    for p in g.j["meshes"][g.mesh_index("Body.baked")]["primitives"]:
        if "HairBack" in g.j["materials"][p["material"]]["name"]:
            out.append(p); continue
        P, N, UV, J, W, I = prim_geometry(g, p)
        if len(I) and (P[np.unique(I)][:, 1] - H[1]).min() > 0.0:
            out.append(p)
    return out


def scalp_gaps(g, mesh):
    """points on the scalp seen through the hair from around the back half / top of the head (rest pose)"""
    from glb import prim_geometry
    H = head_pos(g)

    def tris(mname, pred=lambda p: True):
        out = []
        for p in g.j["meshes"][g.mesh_index(mname)]["primitives"]:
            if pred(p):
                P, N, UV, J, W, I = prim_geometry(g, p)
                out.append(P[I.reshape(-1, 3)])
        return np.concatenate(out)
    TH = tris(mesh)
    shell = [id(p) for p in head_shell_prims(g)]
    TS = tris("Body.baked", lambda p: id(p) in shell)
    C = H + np.array([0, 0.08, 0])
    gaps = []
    for az in np.radians(np.arange(100, 261, 5)):          # 180 = straight behind (+z); the face looks toward -z
        for el in np.radians(np.arange(-10, 86, 4)):
            d = -np.array([np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)])
            side = np.cross(d, [0, 1, 0]); side /= np.linalg.norm(side) + 1e-9
            up = np.cross(side, d)
            for dx in (-0.003, 0.0, 0.003):
                for dy in (-0.003, 0.0, 0.003):
                    o = C - d * 0.5 + side * dx + up * dy
                    ts = _ray_first(TS, o, d)
                    if ts < _ray_first(TH, o, d):
                        gaps.append(o + d * ts)
    return np.array(gaps), C


def tuck_scalp(g, mesh, clearance=0.0015, log=lambda *a: None):
    """pull BOMI's head shell under the hair (scalp HairBack + skull skin, head_shell_prims) inward wherever it comes within `clearance` of the hair's
    inner surface. BOMI's scalp is a little larger than VRoid HairSet 023 expects, so at two spots on the upper back it
    poked through the hair (found by ray casting; showed as a dark diamond in the MV renderer, 2026-12-08).
    The casual outfit's donor body has a ~10% larger skull, which also poked through the old bob (pre-existing).
    Only head-shell vertices move, radially toward the head centre; each primitive gets its own POSITION accessor."""
    from glb import prim_geometry
    C = head_pos(g) + np.array([0, 0.08, 0])
    TH = []
    for p in g.j["meshes"][g.mesh_index(mesh)]["primitives"]:
        P, N, UV, J, W, I = prim_geometry(g, p)
        TH.append(P[I.reshape(-1, 3)])
    TH = np.concatenate(TH)
    lo, hi = TH.reshape(-1, 3).min(0) - 0.04, TH.reshape(-1, 3).max(0) + 0.04
    moved = 0
    for p in head_shell_prims(g):
        P = g.acc(p["attributes"]["POSITION"]).copy()
        used = np.unique(g.acc(p["indices"]))
        for k in used:
            v = P[k]
            if np.any(v < lo) or np.any(v > hi):
                continue
            r = np.linalg.norm(v - C)
            d = (v - C) / r
            th = _ray_first(TH, C, d)          # inner hair surface along the radial line
            if np.isfinite(th) and r > th - clearance:
                P[k] = C + d * max(th - clearance, 0.7 * r)
                moved += 1
        p["attributes"]["POSITION"] = g.add_acc(P.astype(np.float32), target=34962, minmax=True)
    left = len(scalp_gaps(g, mesh)[0])
    log({"scalp_verts_tucked": moved, "gap_rays_left": left})
    return {"scalp_verts_tucked": moved, "gap_rays_left": left}


def fit_hair(g, e, ref=None, mesh_name="VH_hair"):
    """replace BOMI's bob in g (GLB, edited in place) with donor e's VRoid hair, in the colours of ref's bob.
    ref: a BOMI GLB whose bob carries the wanted colour (default: g itself, read before the bob is removed)."""
    ref = g if ref is None else ref
    bob_mi = next(i for i, m in enumerate(ref.j["materials"]) if "BOB_" in m["name"] and "HAIR_01" in m["name"])
    bob_tex = tex(ref, bob_mi)
    scalp_ref = tex(ref, body_hairback(ref))
    if ref is g:   # keep a frozen copy of the MToon values before g changes
        ref = GLB.__new__(GLB); ref.j = json.loads(json.dumps({"materials": g.j["materials"], "extensions": g.j["extensions"]}))
    # 1. remove the bob and its spring groups
    bob = next(m["name"] for m in g.j["meshes"] if m["name"] in ("ID_Bob", "Bob"))
    ops.remove_prims(g, bob, lambda i, p, m: True)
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
    # colour = BOMI V4 baseline (owner, 2026-12-08: "use the color from baseline"): the bob texture's colour
    # distribution and the bob's MToon colours/shading; scalp likewise from the scalp material
    res = ops.transplant(g, e, hair_mesh, list(range(nprim)), fmap, mesh_name, prefix="VH_",
                         recolor=lambda prop, im: match_colours(im, bob_tex, flatten=FLATTEN, gain=GAIN, floor=0.1),
                         log=lambda *a: None, copy_chain=lambda n: n.startswith("J_Sec_"))
    for mi in set(res["materials"].values()):
        copy_mtoon(g, mi, ref, bob_mi)
    # 3. scalp: the donor's HairBack texture (hairline drawn for this hairstyle) painted in the HAIR's colours, as
    #    VRoid designs it, so small gaps between strands read as hair. With V4's flat dark scalp tone a gap at the
    #    upper back of HairSet 023 showed as a dark diamond in the MV renderer (found by ray casting, 2026-12-08).
    dtex = tex(e, mat_by_prefix(e, "N00_000_00_HairBack", "HAIR")[0])
    ops.recolor_texture_of(g, body_hairback(g), "_MainTex",
                           lambda im: match_colours(dtex.resize(im.size, Image.LANCZOS), bob_tex, flatten=FLATTEN,
                                                    gain=GAIN, floor=SCALP_FLOOR))
    copy_mtoon(g, body_hairback(g), ref, bob_mi)
    gaps = tuck_scalp(g, mesh_name)
    return {"head_scale": round(s, 4), "spring_groups_removed": removed, "spring_groups_total": len(sa["boneGroups"]),
            "scalp_tuck": gaps}


def build(name):
    g = GLB(BASE)
    e = GLB(os.path.join(DONORS, f"donor_{name}.vrm"))
    info = fit_hair(g, e, GLB(BASE), f"VH_{name}")
    g.j["extensions"]["VRM"]["meta"]["title"] = f"BOMI V4 + VRoid hair {name}"
    var = f"vh_{name}"
    od = os.path.join(OUT, var)
    os.makedirs(od, exist_ok=True)
    out = os.path.join(od, f"bomi_{var}.vrm")
    g.save(out)
    info = {"variant": var, "donor": f"donor_{name}.vrm", **info, "out": os.path.relpath(out, ROOT)}
    print(json.dumps(info))
    return info


if __name__ == "__main__":
    for n in sys.argv[1:] or ["vroid023", "vroid031", "vroid022", "vroid002", "healthy01", "healthy02"]:
        build(n)
