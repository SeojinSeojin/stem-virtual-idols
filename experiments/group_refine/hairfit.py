#!/usr/bin/env python3
"""Fit a VRoid Studio hairstyle (donor VRM exported by VRoid Studio 2.14 through the vroid-mcp bridge) onto any STEM POP
member, keeping the member's own hair colour. Generalises experiments/bomi_hair/vroid_transplant.fit_hair (BOMI's
production path stays on that function, so her files stay reproducible).

  fit(g, donor, remove, colour, mesh_name)   g: target GLB, edited in place

Steps
  1. drop the member's current hair meshes (`remove`) and the spring groups whose bones all belong to them
  2. transplant the donor's hair (Hair001 (merged).baked) with its J_Sec_Hair spring chains, head-to-head mapped and
     scaled by the face-mesh extent ratio (ops.transplant)
  3. scalp: a member with a VRoid HairBack shell gets the donor's hairline texture on it; a member without one (the
     men, an older VRoid male body) gets the donor's HairBack primitive transplanted as its own small mesh
  4. colour: every new texture takes the colour distribution of `colour["ref_tex"]` by luminance rank (smoothed
     along the strands, darkest `floor` skipped, x `gain`), MToon colours/shading copied from `colour["mtoon"]`
  5. tuck the head shell (scalp + skull skin above the head bone; never the face) 1.5 mm under the hair, so no skin or
     scalp shows through between strands (ray test reported)
"""
import os
import sys

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../.."))
sys.path.insert(0, os.path.join(ROOT, "experiments/bomi_hair"))
sys.path.insert(0, os.path.join(ROOT, "tools/idolforge"))
import ops  # noqa: E402
from glb import GLB, prim_geometry  # noqa: E402
from vroid_transplant import (_ray_first, copy_mtoon, face_extent, head_pos, match_colours, tex)  # noqa: E402


def face_mesh(g):
    return next(m["name"] for m in g.j["meshes"] if m["name"].startswith("Face"))


def body_mesh(g):
    return next(m["name"] for m in g.j["meshes"] if m["name"].startswith("Body"))


def skin_joints(g, mesh):
    out = set()
    for n in g.j["nodes"]:
        if n.get("mesh") is not None and g.j["meshes"][n["mesh"]]["name"] == mesh and "skin" in n:
            out |= set(g.j["skins"][n["skin"]]["joints"])
    return out


def drop_hair(g, remove):
    hair_j = set()
    for mname in remove:
        if mname in [m["name"] for m in g.j["meshes"]]:
            hair_j |= skin_joints(g, mname)
            ops.remove_prims(g, mname, lambda i, p, m: True)
    head = g.node_index("J_Bip_C_Head")
    hair_j.discard(head)
    sa = g.j["extensions"]["VRM"]["secondaryAnimation"]
    n0 = len(sa["boneGroups"])
    sa["boneGroups"] = [bg for bg in sa["boneGroups"] if not (bg["bones"] and all(b in hair_j for b in bg["bones"]))]
    return n0 - len(sa["boneGroups"])


def head_shell(g):
    """(primitive, is_scalp) of the head under the hair: HairBack shells of the body or of the transplanted scalp mesh,
    and body skin primitives lying entirely above the head bone. Face meshes are never included."""
    H = head_pos(g)
    out = []
    for m in g.j["meshes"]:
        if m["name"].startswith("Face") or not m["primitives"]:
            continue
        for p in m["primitives"]:
            nm = g.j["materials"][p["material"]]["name"]
            if "HairBack" in nm:
                out.append(p)
            elif m["name"].startswith("Body") and "SKIN" in nm:
                P, N, UV, J, W, I = prim_geometry(g, p)
                if len(I) and (P[np.unique(I)][:, 1] - H[1]).min() > 0.0:
                    out.append(p)
    return out


def _tris(g, prims):
    T = []
    for p in prims:
        P, N, UV, J, W, I = prim_geometry(g, p)
        if len(I):
            T.append(P[I.reshape(-1, 3)])
    return np.concatenate(T) if T else np.zeros((0, 3, 3))


def gaps(g, mesh):
    """rays from around the back half and top of the head that meet scalp/skull before hair (rest pose)"""
    TH = _tris(g, g.j["meshes"][g.mesh_index(mesh)]["primitives"])
    TS = _tris(g, head_shell(g))
    C = head_pos(g) + np.array([0, 0.08, 0])
    n = 0
    for az in np.radians(np.arange(100, 261, 5)):
        for el in np.radians(np.arange(-10, 86, 4)):
            d = -np.array([np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)])
            o = C - d * 0.5
            ts = _ray_first(TS, o, d)
            if ts < _ray_first(TH, o, d):
                n += 1
    return n


def tuck(g, mesh, clearance=0.0015, floor=0.7):
    C = head_pos(g) + np.array([0, 0.08, 0])
    TH = _tris(g, g.j["meshes"][g.mesh_index(mesh)]["primitives"])
    lo, hi = TH.reshape(-1, 3).min(0) - 0.04, TH.reshape(-1, 3).max(0) + 0.04
    moved = 0
    for p in head_shell(g):
        P = g.acc(p["attributes"]["POSITION"]).copy()
        for k in np.unique(g.acc(p["indices"])):
            v = P[k]
            if np.any(v < lo) or np.any(v > hi):
                continue
            r = np.linalg.norm(v - C)
            d = (v - C) / r
            th = _ray_first(TH, C, d)
            if np.isfinite(th) and r > th - clearance:
                P[k] = C + d * max(th - clearance, floor * r)
                moved += 1
        p["attributes"]["POSITION"] = g.add_acc(P.astype(np.float32), target=34962, minmax=True)
    return moved


def sweep(g, mesh, a0=30.0, keep=0.4, lift=0.06, half_w=0.05, fade_w=0.035, clearance=0.004):
    """style the fringe swept back: in the head's side plane (y up, -z forward) every hair point in front of the
    hairline angle a0 (degrees from vertical, about the skull centre) has its angle compressed toward a0
    (new = a0 + keep*(old - a0)); monotone, so strands keep their order and roots (above a0) stay put. The radius
    grows by `lift` (crown volume) and never drops inside the head + clearance. Full effect for |x| < half_w,
    fading to none over fade_w, so the sides and back are untouched."""
    C = head_pos(g) + np.array([0, 0.075, 0])
    face = g.j["meshes"][g.mesh_index(face_mesh(g))]["primitives"]
    TS = np.concatenate([_tris(g, head_shell(g)), _tris(g, [p for p in face
                         if "SKIN" in g.j["materials"][p["material"]]["name"]])])
    done, moved = set(), 0
    for p in g.j["meshes"][g.mesh_index(mesh)]["primitives"]:
        a = p["attributes"]["POSITION"]
        if a in done:
            continue
        done.add(a)
        P = g.acc(a).astype(float).copy()
        Nn = g.acc(p["attributes"]["NORMAL"]).astype(float).copy() if "NORMAL" in p["attributes"] else None
        Q = P - C
        ang = np.degrees(np.arctan2(-Q[:, 2], Q[:, 1]))          # 0 = straight up, +90 = straight forward
        r = np.hypot(Q[:, 1], Q[:, 2])
        wx = np.clip((half_w + fade_w - np.abs(Q[:, 0])) / fade_w, 0, 1)
        wx = wx * wx * (3 - 2 * wx)
        sel = (ang > a0) & (wx > 0) & (Q[:, 2] < 0.02)
        new = np.where(sel, ang - (1 - keep) * (ang - a0) * wx, ang)
        t = np.clip((ang - a0) / 60.0, 0, 1)
        rn = r * (1 + lift * wx * np.sin(np.pi * np.clip(t, 0, 1)) * sel)
        for k in np.where(sel)[0]:
            d = np.array([Q[k, 0], rn[k] * np.cos(np.radians(new[k])), -rn[k] * np.sin(np.radians(new[k]))])
            dl = np.linalg.norm(d); u = d / dl
            th = _ray_first(TS, np.zeros(3) + C, u)
            if np.isfinite(th) and dl < th + clearance:
                d = u * (th + clearance)
            P[k] = C + d
            if Nn is not None:
                ph = np.radians(ang[k] - new[k])            # rotate normal about +x by the same angle
                y, z = Nn[k, 1], Nn[k, 2]
                Nn[k, 1], Nn[k, 2] = y * np.cos(ph) - z * np.sin(ph), y * np.sin(ph) + z * np.cos(ph)
            moved += 1
        g.set_acc(a, P.astype(np.float32))
        if Nn is not None:
            g.set_acc(p["attributes"]["NORMAL"], Nn.astype(np.float32))
    return moved


def fit(g, e, remove, colour, mesh_name="Hair_V", scalp_floor=0.3, sweep_back=None):
    """colour: {"ref_tex": PIL image (colour distribution), "mtoon": (GLB, material index), "gain", "flatten", "floor"}"""
    removed = drop_hair(g, remove)
    fe, fg = face_extent(e, face_mesh(e)), face_extent(g, face_mesh(g))
    s = float(np.mean([fg[0] / fe[0], fg[1] / fe[1]]))
    Hs, Hd = head_pos(e), head_pos(g)

    def fmap(P, N):
        return Hd + (P - Hs) * s, N

    gain, flat, fl = colour.get("gain", 1.0), colour.get("flatten", 0.8), colour.get("floor", 0.1)
    ref = colour["ref_tex"]
    hm = "Hair001 (merged).baked"
    n = len(e.j["meshes"][e.mesh_index(hm)]["primitives"])
    res = ops.transplant(g, e, hm, list(range(n)), fmap, mesh_name, prefix="VH_",
                         recolor=lambda prop, im: match_colours(im, ref, flatten=flat, gain=gain, floor=fl),
                         log=lambda *a: None, copy_chain=lambda nm: nm.startswith("J_Sec_"))
    mg, mi = colour["mtoon"]
    for m in set(res["materials"].values()):
        copy_mtoon(g, m, mg, mi)
    # scalp
    eb = body_mesh(e)
    e_hb = [i for i, p in enumerate(e.j["meshes"][e.mesh_index(eb)]["primitives"])
            if "HairBack" in e.j["materials"][p["material"]]["name"]]
    g_hb = [p for p in g.j["meshes"][g.mesh_index(body_mesh(g))]["primitives"]
            if "HairBack" in g.j["materials"][p["material"]]["name"]]
    # hairline texture: the donor's scalp when it has one, else the member's own scalp texture
    dtex = (tex(e, e.j["meshes"][e.mesh_index(eb)]["primitives"][e_hb[0]]["material"]) if e_hb
            else tex(g, g_hb[0]["material"]) if g_hb else None)
    paint = lambda im: match_colours(dtex.resize(im.size, Image.LANCZOS), ref, flatten=flat, gain=gain, floor=scalp_floor)
    if g_hb:
        mi_hb = g_hb[0]["material"]
        ops.recolor_texture_of(g, mi_hb, "_MainTex", paint)
        copy_mtoon(g, mi_hb, mg, mi)
        scalp = "body HairBack repainted"
    elif not e_hb:
        scalp = "none (donor has no HairBack)"
    else:
        r2 = ops.transplant(g, e, eb, e_hb, fmap, mesh_name + "_Scalp", prefix="VS_",
                            recolor=lambda prop, im: paint(im) if prop == "_MainTex" else im, log=lambda *a: None,
                            copy_chain=lambda nm: False)
        for m in set(r2["materials"].values()):
            copy_mtoon(g, m, mg, mi)
        scalp = "donor HairBack transplanted"
    swept = sweep(g, mesh_name, **sweep_back) if sweep_back is not None else 0
    moved = tuck(g, mesh_name)
    return {"head_scale": round(s, 4), "spring_groups_removed": removed, "scalp": scalp, "shell_verts_tucked": moved, "swept_verts": swept,
            "gap_rays_left": gaps(g, mesh_name)}
