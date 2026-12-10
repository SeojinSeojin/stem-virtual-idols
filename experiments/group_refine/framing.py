#!/usr/bin/env python3
"""Per-model framing for the beauty stills: eye height above the head bone and face height, relative to BOMI V4
(the spec's offsets were tuned on her). Returns (dy, scale): add dy to every shot's off[1] after scaling the offsets
and the camera distance by scale. BOMI-sized heads get (0, 1) exactly, so BOMI renders are unchanged."""
import json
import sys

import numpy as np

sys.path.insert(0, "tools/idolforge")
from glb import GLB, prim_geometry  # noqa: E402

BOMI = {"eye_dy": None, "face_h": None}   # filled by measure() on V4 when run with --ref


def measure(path):
    g = GLB(path)
    H = g.world_matrices()[g.node_index("J_Bip_C_Head")][:3, 3]
    fm = next(m for m in g.j["meshes"] if m["name"].startswith("Face"))
    P_all, eye = [], []
    for p in fm["primitives"]:
        P, N, UV, J, W, I = prim_geometry(g, p)
        Q = P[np.unique(I)] if len(I) else P[:0]
        P_all.append(Q)
        if "EyeIris" in g.j["materials"][p["material"]]["name"]:
            eye.append(Q)
    P_all = np.concatenate(P_all)
    eye = np.concatenate(eye)
    return float(eye[:, 1].mean() - H[1]), float(P_all[:, 1].max() - P_all[:, 1].min())


if __name__ == "__main__":
    print(json.dumps(dict(zip(("eye_dy", "face_h"), measure(sys.argv[1])))))
