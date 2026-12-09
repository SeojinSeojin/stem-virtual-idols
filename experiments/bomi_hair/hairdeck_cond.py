#!/usr/bin/env python3
"""HairDeck bridge, step 1 (project .venv): the point-cloud condition of a hairgen style on BOMI V4.

  .venv/bin/python experiments/bomi_hair/hairdeck_cond.py H1 [H2 ...]
  -> output/design_exploration/bomi_beauty_redesign/hairdeck/cond/H1.ply

The hair surface of hair_<id>/bomi_hair_<id>.vrm (its HS_<id> mesh: the new strand cards) is sampled area-weighted
(NPTS points, normals turned away from the head centre) and written in HairDeck's condition format (CHARM
hair_reform.ply: binary little endian, double x y z nx ny nz + uchar rgb) in CHARM's dataset frame: Y up, facing +z,
the whole character scaled to unit height with the feet at y = -0.5 and the hair top at +0.5. BOMI's VRM (glTF, Y up)
faces -z, so  p_ds = s * (-x, y, -z) + (0, -0.5 - s * y_min, 0),  s = 1 / height of the V4 model (frame.json keeps s,
y_min; hairdeck_gen.py maps the generated cards back with the inverse).
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
sys.path.insert(0, os.path.join(ROOT, "tools/idolforge"))
from glb import GLB  # noqa: E402

OUT = os.path.join(ROOT, "output/design_exploration/bomi_beauty_redesign")
BASE = os.path.join(OUT, "V4/bomi_V4.vrm")
HD = os.path.join(OUT, "hairdeck")
NPTS = 10000


def frame():
    """s and y_min from the V4 model's bounding box (all meshes, rest pose)."""
    g = GLB(BASE)
    lo, hi = np.full(3, np.inf), np.full(3, -np.inf)
    for m in g.j["meshes"]:
        for p in m["primitives"]:
            P = g.acc(p["attributes"]["POSITION"])
            lo, hi = np.minimum(lo, P.min(0)), np.maximum(hi, P.max(0))
    f = {"s": float(1.0 / (hi[1] - lo[1])), "y_min": float(lo[1]), "bbox": [lo.tolist(), hi.tolist()],
         "note": "p_ds = s*(-x, y, -z) + (0, -0.5 - s*y_min, 0); BOMI glTF faces -z, CHARM faces +z"}
    return f


def to_ds(P, f):
    P = np.asarray(P, np.float64)
    return np.stack([-P[:, 0], P[:, 1], -P[:, 2]], -1) * f["s"] + np.array([0.0, -0.5 - f["s"] * f["y_min"], 0.0])


def hair_mesh(sid):
    g = GLB(os.path.join(OUT, f"hair_{sid}", f"bomi_hair_{sid}.vrm"))
    V, F, n = [], [], 0
    for m in g.j["meshes"]:
        if m["name"] != f"HS_{sid}":
            continue
        for p in m["primitives"]:
            P = g.acc(p["attributes"]["POSITION"]).astype(np.float64)
            I = g.acc(p["indices"]).reshape(-1, 3).astype(np.int64)
            V.append(P)
            F.append(I + n)
            n += len(P)
    if not V:
        raise SystemExit(f"no HS_{sid} mesh: run hairgen.py {sid} first")
    return np.concatenate(V), np.concatenate(F)


def sample(V, F, n, rng, centre):
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    cr = np.cross(b - a, c - a)
    area = np.linalg.norm(cr, axis=1)
    ok = area > 1e-12
    F, a, b, c, cr, area = F[ok], a[ok], b[ok], c[ok], cr[ok], area[ok]
    i = rng.choice(len(F), n, p=area / area.sum())
    u, v = rng.random(n), rng.random(n)
    flip = u + v > 1
    u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    P = a[i] + u[:, None] * (b[i] - a[i]) + v[:, None] * (c[i] - a[i])
    N = cr[i] / area[i, None]
    out = np.einsum("ij,ij->i", N, P - centre) < 0      # cards are double-sided: face the normal away from the head
    N[out] *= -1
    return P, N


def write_ply(fn, P, N):
    dt = np.dtype([("p", "<f8", 6), ("c", "u1", 3)])
    rec = np.zeros(len(P), dt)
    rec["p"] = np.concatenate([P, N], 1)
    rec["c"] = 128
    hdr = ("ply\nformat binary_little_endian 1.0\nelement vertex %d\n" % len(P)
           + "".join(f"property double {k}\n" for k in ("x", "y", "z", "nx", "ny", "nz"))
           + "property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n")
    with open(fn, "wb") as fh:
        fh.write(hdr.encode("ascii"))
        fh.write(rec.tobytes())


def main(sids):
    os.makedirs(os.path.join(HD, "cond"), exist_ok=True)
    f = frame()
    json.dump(f, open(os.path.join(HD, "frame.json"), "w"), indent=1)
    # head centre for the normal orientation: the head bone, raised to the middle of the skull
    head_y = 1.392 + 0.085
    for sid in sids:
        V, F = hair_mesh(sid)
        P, N = sample(V, F, NPTS, np.random.default_rng(0), np.array([0.0, head_y, -0.01]))
        Pd = to_ds(P, f)
        Nd = np.stack([-N[:, 0], N[:, 1], -N[:, 2]], -1)
        fn = os.path.join(HD, "cond", f"{sid}.ply")
        write_ply(fn, Pd, Nd)
        print(json.dumps({"style": sid, "ply": os.path.relpath(fn, ROOT), "pts": len(Pd),
                          "ds_min": Pd.min(0).round(3).tolist(), "ds_max": Pd.max(0).round(3).tolist()}))


if __name__ == "__main__":
    main(sys.argv[1:] or ["H1", "H2", "H3", "H4"])
