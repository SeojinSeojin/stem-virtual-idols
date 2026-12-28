#!/usr/bin/env python3
"""HAEON redesign v2: restyle the fringe of a fitted VRoid HairSet (after experiments/group_refine/hairfit.fit) into a
parted style: side part (6:4, 7:3), centre-part curtain (5:5), or a slightly opened down-perm fringe.

part_sweep(g, mesh, part_x, a0, side, small, lift, ...)
  Lock-wise: each fringe lock (a connected VRoid hair card hanging past the hairline angle a0 over the forehead) is
  rotated rigidly about its own root: a roll about the forward axis sweeps it away from the part line x = part_x
  (`side` degrees on the big side, `small` on the other), a pitch of `lift` degrees raises it off the forehead.
  Whole locks move, so cards overlap instead of fanning apart (a first per-vertex version sheared the locks and
  opened skin-coloured holes), and every vertex keeps its distance from the skull centre (x (1 + vol)), so a lock
  slides over the head instead of swinging off it like a wing. Every vertex stays `clearance` outside scalp and face skin (ray test, as in
  hairfit.sweep). Full effect for lock roots with |x| < half_w, fading over fade_w; sides and back untouched.
After restyling, the head shell is re-tucked and the scalp-gap rays recounted (hairfit.tuck / hairfit.gaps).
Deterministic.
"""
import os
import sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../.."))
sys.path.insert(0, os.path.join(ROOT, "experiments/group_refine"))
import hairfit  # noqa: E402
from hairfit import _ray_first, _tris, face_mesh, head_pos, head_shell  # noqa: E402


def _ss(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def _locks(P, I):
    """connected components (hair locks/cards) of one primitive, welded by position"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    key = np.round(P * 1e5).astype(np.int64)
    _, mid = np.unique(key, axis=0, return_inverse=True)
    mid = mid.reshape(-1)
    T = I.reshape(-1, 3)
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]]])
    n = mid.max() + 1
    A = coo_matrix((np.ones(len(e)), (mid[e[:, 0]], mid[e[:, 1]])), shape=(n, n))
    _, lab = connected_components(A, directed=False)
    return lab[mid]


def _rot(axis, deg):
    a = np.asarray(axis, float) / np.linalg.norm(axis)
    t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def part_sweep(g, mesh, part_x=0.0, a0=40.0, side=30.0, small=None, lift=10.0, half_w=0.06, fade_w=0.035,
               clearance=0.004, part_open=0.0, vol=0.0, length=1.0, **_):
    """lock-wise styling: every fringe lock (a connected hair card whose tip hangs past the hairline angle a0 over
    the forehead) is rotated rigidly about its own root (its vertices nearest the crown): a roll about the forward
    axis sweeps it away from the part line (big side `side` degrees, small side `small`), and a pitch of `lift`
    degrees raises it off the forehead. Whole locks move, so neighbouring cards overlap instead of fanning apart.
    Then every vertex is kept `clearance` outside scalp and face skin (ray test from the skull centre).
    part_open (m) nudges the two locks either side of the part apart at the root, for a visible part line."""
    small = side if small is None else small
    C = head_pos(g) + np.array([0, 0.075, 0])
    face = g.j["meshes"][g.mesh_index(face_mesh(g))]["primitives"]
    TS = np.concatenate([_tris(g, head_shell(g)), _tris(g, [p for p in face
                         if "SKIN" in g.j["materials"][p["material"]]["name"]])])
    big_sign = -np.sign(part_x) if part_x else 0.0          # the big side contains the face centre line
    done, moved, nlocks = set(), 0, 0
    for p in g.j["meshes"][g.mesh_index(mesh)]["primitives"]:
        a = p["attributes"]["POSITION"]
        if a in done:
            continue
        done.add(a)
        P = g.acc(a).astype(float).copy()
        Nn = g.acc(p["attributes"]["NORMAL"]).astype(float).copy() if "NORMAL" in p["attributes"] else None
        lab = _locks(P, g.acc(p["indices"]).astype(np.int64))
        Q = P - C
        ang = np.degrees(np.arctan2(-Q[:, 2], Q[:, 1]))
        for c in np.unique(lab):
            m = np.where(lab == c)[0]
            q = Q[m]
            if q[:, 2].mean() > -0.02 or np.percentile(ang[m], 90) < a0:
                continue                                     # not a fringe lock
            root = q[ang[m] <= np.percentile(ang[m], 8)].mean(0)
            wx = _ss((half_w + fade_w - abs(root[0])) / fade_w)
            if wx <= 0:
                continue
            side_of = np.sign(root[0] - part_x) or 1.0
            mag = side if (side_of == big_sign or big_sign == 0) else small
            roll = mag * side_of * wx
            R = _rot([0, 0, -1], -roll) @ _rot([1, 0, 0], lift * wx)   # +roll moves hanging tips toward +x
            new = ((q - root) * (1 + (length - 1) * wx)) @ R.T + root   # length < 1 trims the lock toward its root
            r0 = np.linalg.norm(q, axis=1)                   # slide over the skull: keep each vertex's distance from C
            new = new / np.linalg.norm(new, axis=1)[:, None] * (r0 * (1 + vol * wx))[:, None]
            if part_open:
                new[:, 0] += side_of * part_open * wx * _ss(1 - abs(root[0] - part_x) / 0.02)
            for j, k in enumerate(m):
                d = new[j]
                dl = np.linalg.norm(d)
                th = _ray_first(TS, C, d / dl)
                if np.isfinite(th) and dl < th + clearance:
                    d = d / dl * (th + clearance)
                P[k] = C + d
            if Nn is not None:
                Nn[m] = Nn[m] @ R.T
            moved += len(m)
            nlocks += 1
        g.set_acc(a, P.astype(np.float32))
        if Nn is not None:
            g.set_acc(p["attributes"]["NORMAL"], Nn.astype(np.float32))
    return {"locks": nlocks, "verts": moved}


def darken_scalp(g, mesh, k):
    """multiply the scalp shell's MToon lit/shade colours by k: the VRoid HairBack hairline gradient reads as a tan
    band once a swept fringe uncovers it"""
    mats = {p["material"] for p in g.j["meshes"][g.mesh_index(mesh)]["primitives"]}
    for mi in mats:
        vp = g.j["extensions"]["VRM"]["materialProperties"][mi]["vectorProperties"]
        for key in ("_Color", "_ShadeColor"):
            if key in vp:
                vp[key] = [c * k for c in vp[key][:3]] + vp[key][3:]
    return len(mats)


def hairline(g, lo=0.3, hi=0.7, v_max=0.42, hair=(0.09, 0.09, 0.12)):
    """face-atlas hair cap (painted black over the top of the forehead): its blurred edge mixes black into the warm
    skin and renders olive-brown once a swept fringe uncovers it. Re-map every pixel in the top v_max of the atlas
    onto the straight skin -> cool-black ramp, with the ramp tightened to [lo, hi] (a soft but clean hairline), in both
    _MainTex and _ShadeTexture. The face's golden matcap rim also lit the cap's silhouette: a _RimTexture mask
    (MToon rimMultiplyTexture, which scales matcap + rim in three-vrm) turns it off on the cap only."""
    used = {p["material"] for m in g.j["meshes"] for p in m["primitives"]}
    mi = next(i for i in sorted(used) if "Face_00_SKIN" in g.j["materials"][i]["name"])
    tp = g.j["extensions"]["VRM"]["materialProperties"][mi]["textureProperties"]
    out = {}
    for prop in ("_MainTex", "_ShadeTexture"):            # MToon shows _ShadeTexture in shade (top of the head)
        if prop not in tp:
            continue
        ii = g.tex_image(tp[prop])
        a = np.asarray(g.image(ii), np.float32) / 255
        H, W = a.shape[:2]
        top = a[: int(H * v_max), int(W * 0.2): int(W * 0.8), :3].reshape(-1, 3)
        lum = top.mean(1)
        skin = np.median(top[lum > np.percentile(lum, 70)], 0)
        hb = np.array(hair, np.float32)
        d = skin - hb
        reg = a[: int(H * v_max), :, :3]
        t = np.clip(((skin - reg) @ d) / (d @ d), 0, 1)
        t2 = _ss((t - lo) / (hi - lo))[..., None]
        hit = (t > 0.02)[..., None]
        a[: int(H * v_max), :, :3] = np.where(hit, skin * (1 - t2) + hb * t2, reg)
        from PIL import Image
        g.set_image(ii, Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA"))
        out[prop] = skin.round(3).tolist()
        if prop == "_MainTex":                           # matcap/rim mask: no golden face rim on the painted cap
            from PIL import ImageFilter
            m = np.ones((H, W), np.float32)
            m[: int(H * v_max)] = 1 - (t2[..., 0] * hit[..., 0])
            mk = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)).convert("RGBA")
            tp["_RimTexture"] = g.add_image(mk, "haeon_v2_face_rim_mask")
    return out


def apply(g, S, mesh="Hair_V"):
    S = dict(S)
    if S.get("hairline"):
        hairline(g, *S["hairline"])
    if S.get("scalp_dark"):
        darken_scalp(g, mesh + "_Scalp", S["scalp_dark"])
    n = part_sweep(g, mesh, **S)
    return {"restyled": n, "shell_verts_tucked": hairfit.tuck(g, mesh), "gap_rays_left": hairfit.gaps(g, mesh)}
