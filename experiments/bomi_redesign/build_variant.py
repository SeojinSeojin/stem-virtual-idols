#!/usr/bin/env python3
"""BOMI beauty redesign: build one design variant VRM from a recipe (recipes.json).

  .venv/bin/python experiments/bomi_redesign/build_variant.py <variant id> [--out-root DIR]

Steps (all deterministic, byte-level VRM edits; the production BOMI files are only read):
  1. base outfit     a BOMI wardrobe VRM (stage_dress / cyber_suit): BOMI face + bob already on a stock VRoid outfit
  2. face base       optional transfer of another licence-cleared VRoid face (geometry + morphs, blended by
                     'amount'; only the listed face textures, e.g. eyes/lashes/brows, are copied)
  3. hair            keep BOMI's bob, or transplant a donor's hair locks (accessory primitives excluded), then
                     recolour by luminance gradient (hair + scalp)
  4. outfit          hue remap + saturation/value grade of the outfit atlas, crystal matcap tint, and an optional
                     'sheer' alpha painted on the texels of the sleeves (vertices weighted to the arm bones).
                     The alpha stays above MToon's 0.5 cutout, so Three.js shows the sleeves opaque as before;
                     the Blender beauty render treats it as organza.
  5. face polish     experiments/bomi_pipeline/upgrade_bomi.py: eye/iris/V-line/chin warp (morphs kept consistent),
                     makeup palette, aegyo-sal, lip gloss, lid shimmer, iris tint
Writes <out-root>/<id>/bomi_<id>.vrm and build_report.json.
"""
import argparse
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
sys.path.insert(0, os.path.join(ROOT, "tools/idolforge"))
import face_transfer  # noqa: E402
import ops  # noqa: E402
import wardrobe  # noqa: E402
from glb import GLB, prim_geometry  # noqa: E402


def A(p):
    return p if os.path.isabs(p) else os.path.join(ROOT, p)


def used_materials(g):
    return sorted({p["material"] for m in g.j["meshes"] for p in m["primitives"]})


# ------------------------------------------------------------------ hair
def transplant_hair(g, donor_path, exclude=("HAIR_03",)):
    src = GLB(A(donor_path))
    hm = src.j["meshes"][src.mesh_index("Hair001.baked")]
    keep = [i for i, p in enumerate(hm["primitives"]) if not any(x in src.j["materials"][p["material"]]["name"] for x in exclude)]
    for name in ("ID_Bob", "Hair001.baked"):
        if name in [m["name"] for m in g.j["meshes"]]:
            ops.remove_prims(g, name, lambda i, p, m: True)
    Hs, Hd = wardrobe.head_pos(src), wardrobe.head_pos(g)
    ops.transplant(g, src, "Hair001.baked", keep, lambda P, N: (P - Hs + Hd, N), "ID_Hair", prefix="IDH_")
    src_hb = [p for p in wardrobe.mesh_prims(src, "Body.baked") if "HairBack" in src.j["materials"][p["material"]]["name"]]
    if src_hb:
        mi = ops.copy_material(g, src, src_hb[0]["material"], "IDH_")
        for p in wardrobe.mesh_prims(g, "Body.baked"):
            if "HairBack" in g.j["materials"][p["material"]]["name"]:
                p["material"] = mi
    return "ID_Hair", len(keep)


def crown_fill(g, mesh, C):
    """Real hair coverage for a centre-part crown (owner: crown looked bald / split). VRoid bob locks all grow from
    one whorl point and taper to thin roots, so between the front locks wedge-shaped gaps open near the crown and the
    head shows through. Add filler strands: copies of the front-top locks (same material, UVs and skin weights, so
    they move with the head and the hair springs), cropped to the crown region, widened toward the root where the
    gaps are, fanned sideways in two mirrored copies to cover the gaps between neighbours, and lifted along the
    normal so they lie on top of the originals."""
    m = g.j["meshes"][g.mesh_index(mesh)]
    geo = [prim_geometry(g, p) for p in m["primitives"]]
    fz = C.get("front_sign", -1)                                       # VRoid VRM0: the face looks toward -z
    allP = np.concatenate([q[0] for q in geo])
    zc = np.median(allP[:, 2])
    sel = [i for i, q in enumerate(geo) if (q[0][:, 2].mean() - zc) * fz > C.get("front_dz", 0.02)
           and abs(q[0][:, 0].mean()) < C.get("max_x", 0.08)]
    fP = np.concatenate([geo[i][0] for i in sel])
    whorl = fP[fP[:, 1] > fP[:, 1].max() - 0.006].mean(0)               # where the front locks part / take root
    reach, added = C.get("reach", 0.12), 0
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    for i in sel:
        P, N, UV, J, W, I = geo[i]
        d = np.linalg.norm(P - whorl, axis=1)
        front_ok = (P[:, 2] - whorl[2]) * fz > -C.get("behind", 0.004)   # front of the parting only (never the back crown)
        keep = ((d[I] < reach) & front_ok[I]).all(1)
        if keep.sum() < 4:
            continue
        r = ss(0.004, 0.022, d) * ss(reach * 0.9, 0.045, d)           # 0 at the whorl, full 2-5 cm out (the gaps), 0 at the crop
        bins = np.clip((d / 0.01).astype(int), 0, 40)                  # lock centre line by distance band
        xc = np.array([P[bins == k, 0].mean() if (bins == k).any() else 0 for k in range(41)])[bins]
        centre = whorl - np.array([0, C.get("head_r", 0.105), 0])
        mid_x = P[:, 0].mean()
        sides = [-np.sign(mid_x)] if abs(mid_x) > C.get("fan_both_x", 0.012) else [-1, 1]   # fan toward the part line
        for side in sides:
            Q = P.copy()
            Q[:, 0] = xc + (P[:, 0] - xc) * (1 + C.get("widen", 0.8) * r) + side * C.get("shift", 0.007) * r
            rad0 = np.linalg.norm(P - centre, axis=1)
            Q = centre + (Q - centre) * (rad0 / np.linalg.norm(Q - centre, axis=1))[:, None]   # stay on the scalp
            Q += N * (C.get("lift", 0.0012) * (0.4 + 0.6 * r))[:, None]
            tri = I[keep]
            used = np.unique(tri)
            remap = -np.ones(len(P), np.int64)
            remap[used] = np.arange(len(used))
            prim = {"attributes": {"POSITION": g.add_acc(Q[used].astype(np.float32), minmax=True),
                                   "NORMAL": g.add_acc(N[used].astype(np.float32)),
                                   "TEXCOORD_0": g.add_acc(UV[used].astype(np.float32)),
                                   "JOINTS_0": g.add_acc(J[used].astype(np.uint16)),
                                   "WEIGHTS_0": g.add_acc(W[used].astype(np.float32))},
                    "indices": g.add_acc(remap[tri].reshape(-1).astype(np.uint32)),
                    "material": m["primitives"][i]["material"], "mode": 4}
            m["primitives"].append(prim)
            added += 1
        lo, hi = C.get("bridge_x", [0.03, 0.07])
        if lo < abs(P[:, 0].mean()) < hi:          # part bridge: copies of the curtain locks either side of the part, pulled to the midline
            rb = ss(0.0, 0.015, d) * ss(reach, 0.06, d)
            for k in C.get("bridge", [0.5, 0.9]):
                Q = P.copy()
                Q[:, 0] = P[:, 0] * (1 - k * rb)
                Q += N * (C.get("lift", 0.0012) * 1.6 * (0.3 + 0.7 * rb))[:, None]
                tri = I[keep]
                used = np.unique(tri)
                remap = -np.ones(len(P), np.int64)
                remap[used] = np.arange(len(used))
                m["primitives"].append({"attributes": {"POSITION": g.add_acc(Q[used].astype(np.float32), minmax=True),
                                                       "NORMAL": g.add_acc(N[used].astype(np.float32)),
                                                       "TEXCOORD_0": g.add_acc(UV[used].astype(np.float32)),
                                                       "JOINTS_0": g.add_acc(J[used].astype(np.uint16)),
                                                       "WEIGHTS_0": g.add_acc(W[used].astype(np.float32))},
                                        "indices": g.add_acc(remap[tri].reshape(-1).astype(np.uint32)),
                                        "material": m["primitives"][i]["material"], "mode": 4})
                added += 1
    return {"whorl": whorl.round(4).tolist(), "source_locks": sel, "filler_prims": added}


def recolor_hair(g, stops, shade, gamma=1.0):
    cache, done = {}, []
    for mi in used_materials(g):
        nm = g.j["materials"][mi]["name"]
        if "HAIR" not in nm:
            continue
        ops.recolor_texture_of(g, mi, "_MainTex", lambda im: ops.gradient_map(im, stops, gamma=gamma), cache)
        ops.set_mtoon(g, mi, color="#ffffff", shade=shade)
        done.append(nm)
    return done


# ------------------------------------------------------------------ outfit
def grade_img(im, maps, sat=1.0, lift=0.0, gamma=1.0, protect_skin=False):
    im = wardrobe.hue_remap(im, maps, protect_skin=protect_skin) if maps else im
    if sat == 1.0 and lift == 0.0 and gamma == 1.0:
        return im
    a = np.asarray(im.convert("RGBA")).astype(float) / 255
    rgb = a[..., :3]
    lum = (rgb * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    out = lum + (rgb - lum) * sat
    out = np.clip(out, 0, 1) ** gamma
    out = out + (1 - out) * lift
    if protect_skin:  # leave skin-coloured texels (outfit parts painted on the body atlas only)
        hsv = np.asarray(Image.fromarray((rgb * 255).astype(np.uint8)).convert("HSV")).astype(float) / 255
        h, s = hsv[..., 0] * 360, hsv[..., 1]
        skin = ((h > 5) & (h < 45) & (s < 0.55))[..., None]
        out = np.where(skin, rgb, out)
    a[..., :3] = out
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")


def grade_outfit(g, O):
    maps = [tuple(m) for m in O.get("maps", [])]
    sat, lift, gamma = O.get("sat", 1.0), O.get("lift", 0.0), O.get("gamma", 1.0)
    cache, done = {}, []
    for mi in used_materials(g):
        nm = g.j["materials"][mi]["name"]
        if nm.startswith("ID") or "HAIR" in nm or "FACE" in nm or "EYE" in nm:
            continue
        cloth = "CLOTH" in nm
        if not cloth and not ("SKIN" in nm and "Body" in nm):
            continue
        for prop in wardrobe.unique_props(g, mi, ("_MainTex", "_ShadeTexture")):
            ops.recolor_texture_of(g, mi, prop, lambda im: grade_img(im, maps, sat, lift, gamma, protect_skin=not cloth), cache)
        if cloth:
            vm = g.j["extensions"]["VRM"]["materialProperties"][mi]
            for k in ("_ShadeColor", "_RimColor"):
                if k in vm.get("vectorProperties", {}):
                    c = vm["vectorProperties"][k]
                    px = Image.fromarray((np.clip(np.array([[c[:3]]]), 0, 1) * 255).astype(np.uint8), "RGB").convert("RGBA")
                    c2 = np.asarray(grade_img(px, maps, sat, lift, gamma))[0, 0, :3] / 255.0
                    vm["vectorProperties"][k] = [float(x) for x in c2] + list(c[3:])
        done.append(nm)
    if O.get("sparkle"):
        wardrobe.add_sparkle(g, O["sparkle"])
    return done


def sheer_sleeves(g, alpha=0.62, bones=("UpperArm", "LowerArm"), feather=3):
    """paint texture alpha on the outfit texels of the sleeves (vertices weighted to the arm bones)"""
    body = g.j["meshes"][g.mesh_index("Body.baked")]
    node = [n for n in g.j["nodes"] if n.get("mesh") == g.mesh_index("Body.baked")][0]
    jn = [g.j["nodes"][q]["name"] for q in g.j["skins"][node["skin"]]["joints"]]
    arm = np.array([any(b in n for b in bones) and "Hand" not in n for n in jn])
    n_tri = 0
    for p in body["primitives"]:
        nm = g.j["materials"][p["material"]]["name"]
        if "CLOTH" not in nm or "Shoes" in nm:
            continue
        P, N, UV, J, W, _ = prim_geometry(g, p)
        wa = (W * arm[J]).sum(1) / np.maximum(W.sum(1), 1e-8)
        I = g.acc(p["indices"]).reshape(-1, 3)
        sel = I[(wa[I] > 0.6).all(1)]
        ti = g.j["extensions"]["VRM"]["materialProperties"][p["material"]]["textureProperties"]["_MainTex"]
        src = g.j["textures"][ti]["source"]
        im = g.image(src).convert("RGBA")
        Wd, Hd = im.size
        m = Image.new("L", im.size, 0)
        d = ImageDraw.Draw(m)
        for t in sel:
            d.polygon([(UV[k, 0] * Wd, UV[k, 1] * Hd) for k in t], fill=255)
        from PIL import ImageFilter
        m = m.filter(ImageFilter.MaxFilter(2 * feather + 1))
        a = np.asarray(im).astype(float)
        mk = np.asarray(m).astype(float) / 255
        a[..., 3] = np.minimum(a[..., 3], a[..., 3] * (1 - mk) + 255 * alpha * mk)
        g.set_image(src, Image.fromarray(a.round().astype(np.uint8), "RGBA"))
        n_tri += len(sel)
    return n_tri


def bake_shorts(g, color, shade):
    """Q1: opaque inner shorts painted on the body atlas, same band as the renderer's addSafetyShorts (mid-thigh to
    hips + 7 cm, from this model's bone heights), but in a colour matched to the costume. The production loader
    still paints its own shorts on top, so production coverage is unchanged; Blender renders get them too."""
    Wm = g.world_matrices()
    y = lambda n: Wm[g.node_index(n)][1, 3]
    hip, ul, knee = y("J_Bip_C_Hips"), y("J_Bip_L_UpperLeg"), y("J_Bip_L_LowerLeg")
    y0, y1 = knee + 0.5 * (ul - knee), hip + 0.07
    n = 0
    for p in wardrobe.mesh_prims(g, "Body.baked"):
        mi = p["material"]
        nm = g.j["materials"][mi]["name"]
        if "SKIN" not in nm:
            continue
        P, N, UV, *_ = prim_geometry(g, p)
        I = g.acc(p["indices"]).reshape(-1, 3)
        cy = P[I, 1].mean(1)
        sel = I[(cy > y0) & (cy < y1)]
        tp = g.j["extensions"]["VRM"]["materialProperties"][mi]["textureProperties"]
        for prop, col in (("_MainTex", color), ("_ShadeTexture", shade)):
            if prop not in tp:
                continue
            src = g.j["textures"][tp[prop]]["source"]
            im = g.image(src).convert("RGBA")
            d = ImageDraw.Draw(im)
            rgb = tuple(int(c * 255) for c in ops.hex_rgb(col)) + (255,)
            for t in sel:
                d.polygon([(UV[k, 0] * im.size[0], UV[k, 1] * im.size[1]) for k in t], fill=rgb, outline=rgb, width=3)
            g.set_image(src, im)
        n += len(sel)
    return n


# ------------------------------------------------------------------ build
def build(vid, R, out_root):
    out_dir = os.path.join(out_root, vid)
    os.makedirs(out_dir, exist_ok=True)
    rep = {"variant": vid, "name": R["name"]}
    g = GLB(A(R["base"]))
    F = R.get("face", {})
    if F.get("src"):
        face_transfer.transfer(g, A(F["src"]), copy_textures=bool(F.get("textures")), amount=F.get("amount", 1.0),
                               texture_keys=F.get("textures") if isinstance(F.get("textures"), list) else None,
                               same_topology=bool(F.get("same_topology")))
        rep["face_transfer"] = F
    hair_mesh = "ID_Bob"
    H = R.get("hair", {})
    if H.get("donor"):
        hair_mesh, n = transplant_hair(g, H["donor"], tuple(H.get("exclude", ["HAIR_03"])))
        rep["hair_transplant"] = {"donor": H["donor"], "locks": n}
    if H.get("stops"):
        rep["hair_recolor"] = recolor_hair(g, H["stops"], H.get("shade", "#7a4a35"), H.get("gamma", 1.0))
    if R.get("crown_fill") is not None:
        rep["crown_fill"] = crown_fill(g, R["crown_fill"].get("mesh", "ID_Bob"), R["crown_fill"])
    if H.get("scalp"):   # flat mid hair tone on the scalp shell, so a parting never shows a pale patch
        for mi in used_materials(g):
            if "HairBack" in g.j["materials"][mi]["name"]:
                ops.recolor_texture_of(g, mi, "_MainTex", lambda im: ops.gradient_map(im, [[0, H["scalp"]], [1, H["scalp"]]]), {})
                ops.set_mtoon(g, mi, color="#ffffff", shade=H["scalp"])
    O = R.get("outfit", {})
    if O:   # an empty outfit recipe keeps the base outfit untouched (production finalize: experiments/bomi_hair/finalize_bomi.py)
        rep["outfit_graded"] = grade_outfit(g, O)
    if O.get("shorts"):
        rep["shorts_tris"] = bake_shorts(g, *O["shorts"])
    if O.get("sheer_sleeves"):
        rep["sheer_sleeve_tris"] = sheer_sleeves(g, O["sheer_sleeves"])
    g.j["extensions"]["VRM"]["meta"]["title"] = f"BOMI redesign {vid}: {R['name']} (STEM POP design exploration)"
    mid = os.path.join(out_dir, f"_stage1_{vid}.vrm")
    g.save(mid)
    params = dict(R.get("polish", {}))
    params["hair_mesh"] = hair_mesh
    params["note"] = f"BOMI redesign {vid} ({R['name']}): design exploration, not a production asset"
    pf = os.path.join(out_dir, "polish_params.json")
    json.dump(params, open(pf, "w"), indent=1)
    final = os.path.join(out_dir, f"bomi_{vid}.vrm")
    r = subprocess.run([sys.executable, os.path.join(ROOT, "experiments/bomi_pipeline/upgrade_bomi.py"), mid, final,
                        "--params", pf, "--report", os.path.join(out_dir, "polish_report.json")], capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr)
    rep["polish"] = json.loads(r.stdout.strip().splitlines()[-1])
    os.remove(mid)
    if R.get("makeup_look"):   # layered makeup (editable masks in <variant>/makeup_layers/)
        r = subprocess.run([sys.executable, os.path.join(HERE, "makeup.py"), final, final, "--look",
                            f"{os.path.join(HERE, 'looks.json')}:{R['makeup_look']}", "--layers-dir", os.path.join(out_dir, "makeup_layers")],
                           capture_output=True, text=True)
        if r.returncode:
            sys.exit(r.stderr)
        rep["makeup"] = json.loads(r.stdout.strip().splitlines()[-1])
    if R.get("eye_refine") is not None:   # closed-lid crease fix + fuller lower lashes (eye_refine.py)
        r = subprocess.run([sys.executable, os.path.join(HERE, "eye_refine.py"), final, final, "--params", json.dumps(R["eye_refine"]),
                            "--layers-dir", os.path.join(out_dir, "eye_layers")], capture_output=True, text=True)
        if r.returncode:
            sys.exit(r.stderr)
        rep["eye_refine"] = json.loads(r.stdout.strip().splitlines()[-1])
    json.dump(rep, open(os.path.join(out_dir, "build_report.json"), "w"), indent=1, default=str)
    print(vid, "->", os.path.relpath(final, ROOT), f"{os.path.getsize(final) / 1e6:.1f} MB")
    return final


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("variant")
    ap.add_argument("--recipes", default=os.path.join(HERE, "recipes.json"))
    ap.add_argument("--out-root", default=os.path.join(ROOT, "output/design_exploration/bomi_beauty_redesign"))
    a = ap.parse_args()
    RS = json.load(open(a.recipes))["variants"]
    build(a.variant, RS[a.variant], a.out_root)
