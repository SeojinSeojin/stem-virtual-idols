#!/usr/bin/env python3
"""HairDeck bridge, step 3 (project .venv): put HairDeck's cards on BOMI V4 as a VRM (V4 itself is never modified).

  .venv/bin/python experiments/bomi_hair/hairdeck_attach.py H1 --seed 0 [--variant hd_H1_s0]
  -> output/design_exploration/bomi_beauty_redesign/<variant>/bomi_<variant>.vrm   (default variant hd_<id>_s<seed>)

Input: hairdeck/<id>/seed<k>/mesh.npz (hairdeck_gen.py: HairDeck card tubes in BOMI glTF coordinates, card_uv).
The V4 bob (ID_Bob, Hair001.baked) is removed, the cards are added as one mesh skinned rigidly to J_Bip_C_Head, with
hairgen.py's strand atlas (style colours from styles.json; dense columns: root shade -> body -> lighter tips,
separated tapered tips in the alpha) and hairgen.py's MToon cutout material clone of the V4 hair; the HairBack scalp
shell is retinted to the hair shade, exactly as hairgen.py does. The card's u (0 | 0.5 | 1 | 0.5 around the diamond
ring) maps across one atlas column, v (root 0 -> tip 1) along it; each card gets its own column (seeded).
"""
import argparse
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hairgen  # noqa: E402
from hairgen import GLB, OUT, BASE, ops, clone_material  # noqa: E402

HD = os.path.join(OUT, "hairdeck")


def smooth_normals(V, F):
    N = np.zeros_like(V, dtype=np.float64)
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3):
        np.add.at(N, F[:, k], fn)
    return hairgen.nrm(N).astype(np.float32)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("style")
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--variant")
    a = ap.parse_args()
    sid, var = a.style, a.variant or f"hd_{a.style}_s{a.seed}"
    styles = json.load(open(os.path.join(HERE, "styles.json")))
    S = dict(styles["defaults"], **styles["styles"][sid])
    m = np.load(os.path.join(HD, sid, f"seed{a.seed}", "mesh.npz"))
    V, F, UV, card = m["V"].astype(np.float64), m["F"], m["UV"].astype(np.float64), m["card"]
    rng = np.random.default_rng(S["seed"] + a.seed)

    tex, cols = hairgen.atlas(S, rng)
    ncard = int(card.max()) + 1
    colmap = rng.integers(0, cols // 2, ncard)                  # dense columns for the HairDeck cards
    uv = np.stack([(colmap[card] + 0.03 + 0.94 * UV[:, 0]) / cols, UV[:, 1]], -1).astype(np.float32)

    g = GLB(BASE)
    for mname in ("ID_Bob", "Hair001.baked"):
        if mname in [mm["name"] for mm in g.j["meshes"]]:
            ops.remove_prims(g, mname, lambda i, p, mm: True)
    face_node = next(n for n in g.j["nodes"] if n.get("mesh") is not None and g.j["meshes"][n["mesh"]]["name"] == "Face.baked")
    skin = face_node["skin"]
    hj = g.j["skins"][skin]["joints"].index(g.node_index("J_Bip_C_Head"))
    src_mat = next(i for i, mm in enumerate(g.j["materials"]) if "BOB" in mm["name"] and "HAIR_01" in mm["name"])
    tex_i = g.add_image(tex, f"HD_{var}_atlas")
    mi = clone_material(g, src_mat, f"HD_{var}_mid_HAIR", tex_i, S, "mid")
    J = np.zeros((len(V), 4), np.uint16)
    J[:, 0] = hj
    Wt = np.zeros((len(V), 4), np.float32)
    Wt[:, 0] = 1
    prim = {"attributes": {"POSITION": g.add_acc(V.astype(np.float32), minmax=True), "NORMAL": g.add_acc(smooth_normals(V, F)),
                           "TEXCOORD_0": g.add_acc(uv), "JOINTS_0": g.add_acc(J), "WEIGHTS_0": g.add_acc(Wt)},
            "indices": g.add_acc(F.astype(np.uint32).reshape(-1)), "material": mi, "mode": 4}
    g.j["meshes"].append({"name": f"HD_{var}", "primitives": [prim]})
    g.j["nodes"].append({"name": f"HD_{var}", "mesh": len(g.j["meshes"]) - 1, "skin": skin})
    g.j["scenes"][g.j.get("scene", 0)]["nodes"].append(len(g.j["nodes"]) - 1)
    for i, mm in enumerate(g.j["materials"]):
        if "HairBack" in mm["name"]:
            ops.recolor_texture_of(g, i, "_MainTex", lambda im: ops.gradient_map(im, [[0, S["col"]["shade"]], [1, S["col"]["shell"]]]), {})
            ops.set_mtoon(g, i, color="#ffffff", shade=S["col"]["shade"])
    g.j["extensions"]["VRM"]["meta"]["title"] = f"BOMI hairstyle {sid} via HairDeck (seed {a.seed})"
    out_dir = os.path.join(OUT, var)
    os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, f"bomi_{var}.vrm")
    g.save(out)
    tex.save(os.path.join(out_dir, "hair_atlas.png"))
    print(json.dumps({"variant": var, "out": os.path.relpath(out, hairgen.ROOT), "cards": ncard, "verts": len(V), "tris": len(F)}))


if __name__ == "__main__":
    main()
