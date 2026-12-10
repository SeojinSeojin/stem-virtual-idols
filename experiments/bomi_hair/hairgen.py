#!/usr/bin/env python3
"""BOMI hairstyle generator: new layered strand-card hair on the V4 face (the V4 model itself is never modified).

  .venv/bin/python experiments/bomi_hair/hairgen.py H1            # style id from styles.json
  -> output/design_exploration/bomi_beauty_redesign/hair_H1/bomi_hair_H1.vrm  (+ guides.json, hair_atlas.png)

Construction (game hair-card practice, blender-hair-grooming skill "Game hair cards"): strands are grown from roots
sampled on the scalp shell (VRoid HairBack, which stays as the opaque innermost layer, retinted), steered by a
per-style flow field (part line, sweep, gravity), kept outside the head / neck / shoulders by a point-cloud
signed-distance push, then shaped (length per azimuth, C-curl, waves, half-up gather). Each strand becomes a
slightly cupped tapered ribbon (3 vertices across) textured from a generated strand atlas (separated tapered
tips, darker roots, soft highlight). Layers, inner to outer:
  shell  wide near-opaque cards hugging the scalp: no skin can show (root coverage)
  mid    the silhouette
  fine   thin separated strands on top, plus hairline / bang / flyaway strands
Everything is skinned rigidly to the head bone; guides.json keeps every strand polyline (editable asset; can be
turned into VRM spring-bone chains later).
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
sys.path.insert(0, os.path.join(ROOT, "tools/idolforge"))
from glb import GLB  # noqa: E402
import ops  # noqa: E402

OUT = os.path.join(ROOT, "output/design_exploration/bomi_beauty_redesign")
BASE = os.path.join(OUT, "V4/bomi_V4.vrm")


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def nrm(v):
    return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))


def hexrgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])


# ------------------------------------------------------------------ head model
class Head:
    def __init__(self, g):
        self.g = g
        pts, nor, scalp_tris = [], [], []
        for m in g.j["meshes"]:
            for p in m["primitives"]:
                nm = g.j["materials"][p["material"]]["name"]
                P = g.acc(p["attributes"]["POSITION"]).astype(np.float64)
                N = g.acc(p["attributes"]["NORMAL"]).astype(np.float64)
                I = g.acc(p["indices"]).astype(np.int64).reshape(-1, 3)
                used = np.unique(I)
                if m["name"] == "Face.baked" and "Face_00_SKIN" in nm:
                    sel = used
                elif m["name"] == "Body.baked" and ("SKIN" in nm or "CLOTH" in nm):
                    sel = used[P[used, 1] > 1.12]          # neck, shoulders, upper chest, back of head
                elif m["name"] == "Body.baked" and "HairBack" in nm:
                    sel = used
                    scalp_tris.append(P[I])
                else:
                    continue
                pts.append(P[sel])
                nor.append(N[sel])
        self.P = np.concatenate(pts)
        self.N = nrm(np.concatenate(nor))
        self.tree = cKDTree(self.P)
        self.scalp = np.concatenate(scalp_tris)            # (T,3,3)
        sp = self.scalp.reshape(-1, 3)
        self.c = np.array([0.0, (sp[:, 1].min() + sp[:, 1].max()) / 2 - 0.005, (sp[:, 2].min() + sp[:, 2].max()) / 2])
        self.top = sp[:, 1].max()
        self.front_z = sp[:, 2].min()

    def sdf(self, X, k=6):
        d, i = self.tree.query(X, k=k)
        n = self.N[i].mean(1)
        p = self.P[i].mean(1)
        return ((X - p) * nrm(n)).sum(-1), nrm(n)

    def push_out(self, X, off):
        s, n = self.sdf(X)
        bad = s < off
        X = X.copy()
        X[bad] += n[bad] * (off - s[bad])[:, None]
        return X

    def sample_scalp(self, n, rng):
        T = self.scalp
        a = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)
        t = rng.choice(len(T), n, p=a / a.sum())
        u, v = rng.random(n), rng.random(n)
        f = u + v > 1
        u[f], v[f] = 1 - u[f], 1 - v[f]
        return T[t, 0] + (T[t, 1] - T[t, 0]) * u[:, None] + (T[t, 2] - T[t, 0]) * v[:, None]


# ------------------------------------------------------------------ strands
def grow(head, root, S, layer, rng, kind="main"):
    """grow one strand polyline from a scalp root; returns (M,3) points"""
    c = head.c
    off = {"shell": S["off_shell"], "mid": S["off_mid"], "fine": S["off_fine"]}[layer]
    seg = S["seg"]
    rel = root - c
    side = np.sign(root[0] - S["part_x"]) or 1.0
    # length: target end height by azimuth (front = -z)
    az = np.arctan2(rel[0], -rel[2])                       # 0 front, +-pi back
    front_w = ss(1.6, 0.4, abs(az))                        # 1 toward the face
    y_end = S["end_y_back"] + (S["end_y_front"] - S["end_y_back"]) * front_w
    if S.get("asym"):                                      # longer on the heavy side of a side part
        y_end -= S["asym"] * (1 if side != np.sign(S["part_x"] or 1) else -0.5) * front_w
    y_end += rng.normal(0, S["end_jitter"])
    if kind == "bang":
        y_end = S["bang_y"] + rng.normal(0, S["bang_jitter"])
    pts = [head.push_out(root[None], off)[0]]
    p = pts[0].copy()
    # initial direction on the scalp: away from the part, then down; bangs go forward/down over the forehead
    out = nrm(p - c)
    if kind == "bang":
        d0 = np.array([S["bang_sweep"] * side * 0.4, -0.35, -1.0])
    else:
        d0 = np.array([side * S["part_sweep"] * ss(0.0, 0.05, abs(root[0] - S["part_x"]) + 0.02), -0.6, 0.0])
        d0 += np.array([0, 0, 0.35]) * ss(-0.02, 0.06, rel[2])     # back roots flow back/down
        d0 += np.array([0, 0, -0.4]) * ss(0.0, -0.07, rel[2]) * (1 - abs(side) * 0.3)
    if S.get("sweep_x") and kind == "bang":
        d0 += np.array([S["sweep_x"], 0, 0])
    d = nrm(d0 - out * (d0 @ out))
    L = 0.0
    curl_dir = None
    max_len = S["max_len"] if kind != "bang" else S["bang_len"]
    while L < max_len:
        out = nrm(p - c)
        on_scalp = p[1] > head.c[1] + S["scalp_drop"] and kind != "bang"
        g = np.array([0, -1.0, 0])
        if on_scalp:
            want = d * 0.85 + g * 0.15
        else:
            want = d * 0.6 + g * 0.4 + out * S["flare"]
        if kind == "bang":
            want = d * 0.55 + g * 0.45
        # C-curl: near the end, bend toward the head axis (under), bangs curl toward the forehead
        rem = (p[1] - y_end)
        if rem < S["curl_len"] and S["curl"] > 0:
            inward = nrm(np.array([c[0] - p[0], 0, c[2] - p[2]]))
            k = S["curl"] * ss(S["curl_len"], 0.0, rem)
            want = want + inward * k * 1.6 + np.array([0, 1, 0]) * k * 0.5
        if S.get("wave") and not on_scalp:
            ph = L / S["wave_len"] * 2 * np.pi + rng.uniform(0, 0.2)
            tang = nrm(np.cross(out, d))
            want = want + tang * np.sin(ph) * S["wave"]
        d = nrm(d * 0.55 + nrm(want) * 0.45)
        p = p + d * seg
        p = head.push_out(p[None], off + (0.0 if on_scalp else S["hang_off"]))[0]
        pts.append(p)
        L += seg
        if p[1] < y_end and (kind == "bang" or rem < -0.004):
            break
    return np.array(pts)


def half_up_gather(P, S, head, layer):
    """top-section strands are drawn back to a gathering point behind the crown"""
    gp = head.c + np.array(S["gather_at"])
    out = []
    for q in P:
        t = np.linspace(0, 1, len(q))
        tgt = gp + (q[0] - gp) * 0.0
        w = ss(0.0, 0.7, t)[:, None]
        r = q * (1 - w) + (q[0] + (tgt - q[0]) * t[:, None] / 0.7) * w
        out.append(head.push_out(r, S["off_" + layer]))
    return out


# ------------------------------------------------------------------ cards
def ribbon(Pl, w0, head, taper=0.18, cup=0.18, root_narrow=0.0):
    M = len(Pl)
    t = np.linspace(0, 1, M)
    tan = np.gradient(Pl, axis=0)
    tan = nrm(tan)
    out = nrm(Pl - head.c)
    side = nrm(np.cross(tan, out))
    w = w0 * ((1 - t) ** 0.8 * (1 - taper) + taper) * (1 - root_narrow * ss(0.12, 0.0, t))
    up = nrm(np.cross(side, tan))
    L = Pl - side * (w / 2)[:, None]
    R = Pl + side * (w / 2)[:, None]
    C = Pl + up * (w * cup)[:, None]
    V = np.stack([L, C, R], 1).reshape(-1, 3)
    Nn = np.stack([nrm(up - side * 0.6), up, nrm(up + side * 0.6)], 1).reshape(-1, 3)
    return V, Nn, t


def atlas(S, rng, cols=8, W=2048, H=1024):
    """strand atlas: one column per card variant. RGB = strand colour (root shade -> body -> lighter tips, fine
    strand lines, soft lengthwise highlight); A = coverage with separated, tapered strand tips."""
    img = np.zeros((H, W, 4), np.float32)
    cw = W // cols
    base, shade, tip, hi = (hexrgb(S["col"][k]) for k in ("base", "shade", "tip", "hi"))
    v = (np.arange(H) + 0.5) / H
    for c in range(cols):
        dense = c < cols // 2                                  # left half: dense (shell/mid), right: wispy (fine)
        n = rng.integers(14, 22) if dense else rng.integers(6, 11)
        u = (np.arange(cw) + 0.5) / cw
        A = np.zeros((H, cw))
        Lm = np.zeros((H, cw))
        for k in range(n):
            x0 = rng.uniform(0.04, 0.96) if not dense else (k + rng.uniform(0.2, 0.8)) / n
            wid = rng.uniform(0.025, 0.06) if dense else rng.uniform(0.018, 0.04)
            end = rng.uniform(0.82, 1.0) if dense else rng.uniform(0.62, 0.98)
            drift = rng.uniform(-0.03, 0.03)
            xc = x0 + drift * v[:, None]
            wv = wid * (1 - 0.85 * ss(end - 0.35, end, v))[:, None]
            prof = np.exp(-((u[None, :] - xc) / np.maximum(1e-4, wv)) ** 2)
            prof *= (v[:, None] < end)
            A = np.maximum(A, prof * rng.uniform(0.8, 1.0))
            Lm += prof * rng.uniform(-0.12, 0.12)
        if dense:
            A = np.maximum(A, 0.92 * ss(0.98, 0.55, v)[:, None] * ss(0.0, 0.08, u)[None, :] * ss(1.0, 0.92, u)[None, :])
        col = shade[None, None] * (1 - ss(0.0, 0.25, v))[:, None, None] + base[None, None] * ss(0.0, 0.25, v)[:, None, None]
        col = col * (1 - ss(0.55, 1.0, v))[:, None, None] + tip[None, None] * ss(0.55, 1.0, v)[:, None, None]
        col = col * (1 + Lm[..., None])
        hl = np.exp(-((v - S["hi_v"]) / 0.06) ** 2)[:, None, None] * (0.35 + 0.65 * A[..., None])
        col = col * (1 - 0.45 * hl) + hi[None, None] * 0.45 * hl
        img[:, c * cw:(c + 1) * cw, :3] = np.clip(col, 0, 1)
        img[:, c * cw:(c + 1) * cw, 3] = np.clip(A, 0, 1)
    im = Image.fromarray((img * 255 + 0.5).astype(np.uint8), "RGBA")
    return im.filter(ImageFilter.GaussianBlur(0.6)), cols


# ------------------------------------------------------------------ build
def build(sid, styles):
    S = dict(styles["defaults"], **styles["styles"][sid])
    rng = np.random.default_rng(S["seed"])
    g = GLB(BASE)
    head = Head(g)
    out_dir = os.path.join(OUT, f"hair_{sid}")
    os.makedirs(out_dir, exist_ok=True)

    strands = []                                            # (layer, kind, points, width, column)
    for layer, n, w in (("shell", S["n_shell"], S["w_shell"]), ("mid", S["n_mid"], S["w_mid"]), ("fine", S["n_fine"], S["w_fine"])):
        roots = head.sample_scalp(n * 3, rng)
        rel = roots - head.c
        keep = (rel[:, 1] > S["root_min_y"]) & ~((rel[:, 2] < -0.055) & (rel[:, 1] < S["hairline_y"]))
        roots = roots[keep][:n]
        for r in roots:
            P = grow(head, r, S, layer, rng)
            if len(P) >= 4:
                strands.append((layer, "main", P, w * rng.uniform(0.85, 1.15), rng.integers(0, 4) if layer != "fine" else rng.integers(4, 8)))
    # bangs: roots along the front hairline band
    if S["n_bang"]:
        fr = head.sample_scalp(S["n_bang"] * 30, rng)
        rel = fr - head.c
        band = (rel[:, 2] < -0.045) & (rel[:, 1] > S["bang_root_y"][0]) & (rel[:, 1] < S["bang_root_y"][1]) & (np.abs(fr[:, 0] - S["bang_center_x"]) < S["bang_halfwidth"])
        fr = fr[band][:S["n_bang"]]
        for r in fr:
            P = grow(head, r, S, "fine", rng, kind="bang")
            if len(P) >= 4:
                strands.append(("fine", "bang", P, S["w_bang"] * rng.uniform(0.75, 1.2), rng.integers(4, 8)))
    if S.get("half_up"):
        sel = [i for i, s in enumerate(strands) if s[1] == "main" and s[2][0, 1] - head.c[1] > S["half_up_y"] and s[2][0, 2] - head.c[2] > -0.07]
        G = half_up_gather([strands[i][2] for i in sel], S, head, "mid")
        for i, q in zip(sel, G):
            strands[i] = (strands[i][0], "up", q, strands[i][3], strands[i][4])

    # geometry per layer
    tex, cols = atlas(S, rng)
    tex_path = os.path.join(out_dir, "hair_atlas.png")
    tex.save(tex_path)
    layers = {}
    for layer, kind, P, w, col in strands:
        V, Nn, t = ribbon(P, w, head, taper=S["taper_" + layer], cup=S["cup"], root_narrow=0.3 if layer == "fine" else 0.0)
        M = len(P)
        uv = np.zeros((M, 3, 2))
        uv[:, :, 0] = (col + np.array([0.02, 0.5, 0.98])[None, :]) / cols
        uv[:, :, 1] = t[:, None]
        tri = []
        for a in range(M - 1):
            for b in range(2):
                i0, i1, i2, i3 = a * 3 + b, a * 3 + b + 1, (a + 1) * 3 + b, (a + 1) * 3 + b + 1
                tri += [[i0, i2, i1], [i1, i2, i3]]
        L = layers.setdefault(layer, {"V": [], "N": [], "UV": [], "I": [], "n": 0})
        L["I"].append(np.array(tri) + L["n"])
        L["V"].append(V)
        L["N"].append(Nn)
        L["UV"].append(uv.reshape(-1, 2))
        L["n"] += len(V)

    # remove old hair, add new mesh skinned to the head
    for mname in ("ID_Bob", "Hair001.baked"):
        if mname in [m["name"] for m in g.j["meshes"]]:
            ops.remove_prims(g, mname, lambda i, p, m: True)
    face_node = next(n for n in g.j["nodes"] if n.get("mesh") is not None and g.j["meshes"][n["mesh"]]["name"] == "Face.baked")
    skin = face_node["skin"]
    joints = g.j["skins"][skin]["joints"]
    hj = joints.index(g.node_index("J_Bip_C_Head"))
    src_mat = next(i for i, m in enumerate(g.j["materials"]) if "BOB" in m["name"] and "HAIR_01" in m["name"])
    tex_i = g.add_image(tex, f"HS_{sid}_atlas")
    prims = []
    for layer in ("shell", "mid", "fine"):
        if layer not in layers:
            continue
        L = layers[layer]
        V = np.concatenate(L["V"]).astype(np.float32)
        N = np.concatenate(L["N"]).astype(np.float32)
        UV = np.concatenate(L["UV"]).astype(np.float32)
        I = np.concatenate(L["I"]).astype(np.uint32).reshape(-1)
        J = np.zeros((len(V), 4), np.uint16)
        J[:, 0] = hj
        Wt = np.zeros((len(V), 4), np.float32)
        Wt[:, 0] = 1
        mi = clone_material(g, src_mat, f"HS_{sid}_{layer}_HAIR", tex_i, S, layer)
        prims.append({"attributes": {"POSITION": g.add_acc(V, minmax=True), "NORMAL": g.add_acc(N), "TEXCOORD_0": g.add_acc(UV),
                                     "JOINTS_0": g.add_acc(J), "WEIGHTS_0": g.add_acc(Wt)},
                      "indices": g.add_acc(I), "material": mi, "mode": 4})
    g.j["meshes"].append({"name": f"HS_{sid}", "primitives": prims})
    g.j["nodes"].append({"name": f"HS_{sid}", "mesh": len(g.j["meshes"]) - 1, "skin": skin})
    g.j["scenes"][g.j.get("scene", 0)]["nodes"].append(len(g.j["nodes"]) - 1)
    # scalp shell: retint flat to the hair shade (innermost opaque layer)
    for mi, m in enumerate(g.j["materials"]):
        if "HairBack" in m["name"]:
            ops.recolor_texture_of(g, mi, "_MainTex", lambda im: ops.gradient_map(im, [[0, S["col"]["shade"]], [1, S["col"]["shell"]]]), {})
            ops.set_mtoon(g, mi, color="#ffffff", shade=S["col"]["shade"])
    meta = g.j["extensions"]["VRM"]["meta"]
    meta["title"] = f"BOMI hairstyle {sid} ({S['name']})"
    out = os.path.join(out_dir, f"bomi_hair_{sid}.vrm")
    g.save(out)
    json.dump({"style": sid, "params": S, "strands": [{"layer": l, "kind": k, "width": float(w), "points": np.round(P, 5).tolist()}
                                                       for l, k, P, w, _ in strands]}, open(os.path.join(out_dir, "guides.json"), "w"))
    tris = sum(len(np.concatenate(L["I"])) for L in layers.values())
    print(json.dumps({"style": sid, "out": os.path.relpath(out, ROOT), "strands": len(strands), "tris": int(tris),
                      "by_layer": {k: len(v["V"]) for k, v in layers.items()}}))


def clone_material(g, src, name, tex_i, S, layer):
    import copy
    m = copy.deepcopy(g.j["materials"][src])
    m["name"] = name
    m["alphaMode"] = "MASK"
    m["alphaCutoff"] = 0.5
    m["doubleSided"] = True
    m.setdefault("pbrMetallicRoughness", {})["baseColorTexture"] = {"index": tex_i}
    g.j["materials"].append(m)
    mi = len(g.j["materials"]) - 1
    vm = copy.deepcopy(next(x for x in g.j["extensions"]["VRM"]["materialProperties"] if x["name"] == g.j["materials"][src]["name"]))
    vm["name"] = name
    vm["textureProperties"]["_MainTex"] = tex_i
    vm["textureProperties"]["_ShadeTexture"] = tex_i
    vm["floatProperties"].update({"_Cutoff": 0.5, "_CullMode": 0, "_BlendMode": 1, "_OutlineWidth": 0.0, "_OutlineWidthMode": 0})
    vm["keywordMap"] = {"_ALPHATEST_ON": True}
    vm["tagMap"] = {"RenderType": "TransparentCutout"}
    vm["renderQueue"] = 2450 + {"shell": 0, "mid": 1, "fine": 2}[layer]
    vm["vectorProperties"]["_Color"] = [1, 1, 1, 1]
    vm["vectorProperties"]["_ShadeColor"] = list(hexrgb(S["col"]["shade_mul"])) + [1]
    g.j["extensions"]["VRM"]["materialProperties"].append(vm)
    return mi


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("style")
    a = ap.parse_args()
    build(a.style, json.load(open(os.path.join(HERE, "styles.json"))))
