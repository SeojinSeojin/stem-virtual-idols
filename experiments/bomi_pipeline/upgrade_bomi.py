"""Variant D, portable part: an upgraded BOMI written straight into a copy of her VRM (all VRM data kept, so the
production Three.js pipeline loads it unchanged). Never touches the original file.

  .venv/bin/python experiments/bomi_pipeline/upgrade_bomi.py IN.vrm OUT.vrm [--params upgrade.json] [--report r.json]

Edits (identity-preserving: same face topology, hair style, colours, outfit):
  face geometry  - eyes ~6% larger with a smooth falloff (sockets, lids, lashes and brows follow), irises a few
                   percent larger inside the eye white, softer V-line (lower face narrowed toward the chin),
                   chin lifted a few mm. Applied to the base mesh AND every morph target (delta' = f(p+d) - f(p)),
                   so all 41 expression morphs stay consistent.
  hair geometry  - rounder bob: crown volume and lift, ends tucked inward (C-curl).
  makeup (face texture) - soft coral eyeshadow, a defined rosy blush, warmer lips, a lower-lash warm shadow.
  eyes (iris/highlight textures, MToon colours) - deeper top shading, warm amber lower crescent, darker limbal
                   ring, an extra sparkle highlight; eyeline/eyelash a deeper warm brown.
"""
import argparse
import io
import json
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

DEFAULT = {
    "eye_scale": 1.06, "eye_radius_mul": 2.3, "iris_scale": 1.04,
    "vline": 0.035, "chin_lift": 0.003,
    "hair_volume": 1.03, "hair_crown_lift": 0.005, "hair_curl": 0.045,
    "eyeshadow": 0.32, "blush": 0.42, "lips": 0.30,
    "eyeline_color": [0.30, 0.17, 0.13], "eyelash_color": [0.27, 0.10, 0.10],
    # makeup palette (defaults = variant D) and optional K-pop details, 0 = off
    "eyeshadow_rgb": [1.0, 0.70, 0.68], "lower_rgb": [0.92, 0.66, 0.62], "blush_rgb": [0.97, 0.56, 0.62],
    "lips_rgb": [0.95, 0.52, 0.52], "aegyo": 0.0, "lip_gloss": 0.0, "lid_glitter": 0.0,
    "iris_rgb": [1.0, 0.72, 0.38], "iris_amount": 0.55, "hair_mesh": "ID_Bob",
}


# ------------------------------------------------------------------ glb io
def read_glb(p):
    b = open(p, "rb").read()
    magic, ver, total = struct.unpack("<III", b[:12])
    assert magic == 0x46546C67
    n, t = struct.unpack("<II", b[12:20])
    js = json.loads(b[20:20 + n])
    off = 20 + n
    bn, bt = struct.unpack("<II", b[off:off + 8])
    return js, bytearray(b[off + 8: off + 8 + bn])


def write_glb(p, js, binb):
    while len(binb) % 4:
        binb.append(0)
    js["buffers"][0]["byteLength"] = len(binb)
    jb = json.dumps(js, separators=(",", ":")).encode()
    while len(jb) % 4:
        jb += b" "
    total = 12 + 8 + len(jb) + 8 + len(binb)
    with open(p, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(jb), 0x4E4F534A))
        f.write(jb)
        f.write(struct.pack("<II", len(binb), 0x004E4942))
        f.write(binb)


def acc_view(js, binb, ai):
    a = js["accessors"][ai]
    assert a["componentType"] == 5126 and a["type"] == "VEC3", a
    bv = js["bufferViews"][a["bufferView"]]
    off = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = bv.get("byteStride", 12)
    assert stride == 12, "interleaved buffers not supported"
    return off, a["count"]


def acc_get(js, binb, ai):
    off, cnt = acc_view(js, binb, ai)
    return np.frombuffer(bytes(binb[off: off + cnt * 12]), dtype="<f4").reshape(cnt, 3).astype(np.float64)


def acc_set(js, binb, ai, arr):
    off, cnt = acc_view(js, binb, ai)
    assert arr.shape == (cnt, 3)
    binb[off: off + cnt * 12] = arr.astype("<f4").tobytes()
    a = js["accessors"][ai]
    if "min" in a:
        a["min"] = arr.min(0).tolist()
        a["max"] = arr.max(0).tolist()


def image_get(js, binb, src):
    bv = js["bufferViews"][js["images"][src]["bufferView"]]
    o = bv.get("byteOffset", 0)
    return Image.open(io.BytesIO(bytes(binb[o: o + bv["byteLength"]]))).convert("RGBA")


def image_set(js, binb, src, img):
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True)
    data = buf.getvalue()
    while len(binb) % 4:
        binb.append(0)
    off = len(binb)
    binb.extend(data)
    js["bufferViews"].append({"buffer": 0, "byteOffset": off, "byteLength": len(data)})
    js["images"][src]["bufferView"] = len(js["bufferViews"]) - 1
    js["images"][src]["mimeType"] = "image/png"


def smoothfall(x):
    x = np.clip(x, 0.0, 1.0)
    return 1 - x * x * (3 - 2 * x)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ warps
def face_warp_factory(P, js, binb, face_mesh):
    pos = acc_get(js, binb, face_mesh["primitives"][0]["attributes"]["POSITION"])
    mats = {js["materials"][p["material"]]["name"]: p for p in face_mesh["primitives"]}
    iris_p = next(p for n, p in mats.items() if "EyeIris" in n)
    idx = np.unique(acc_index(js, binb, iris_p["indices"]))
    ip = pos[idx]
    eyes = []
    for side in (ip[:, 0] > 0, ip[:, 0] < 0):
        q = ip[side]
        eyes.append({"c": q.mean(0), "r": float(np.max(np.abs(q[:, :2] - q[:, :2].mean(0)), axis=0).max())})
    skin_p = next(p for n, p in mats.items() if "Face_00_SKIN" in n)
    sk = pos[np.unique(acc_index(js, binb, skin_p["indices"]))]
    y_eye = float(np.mean([e["c"][1] for e in eyes]))
    y_chin = float(sk[:, 1].min())
    z_front = float(sk[:, 2].min())
    z_back = float(sk[:, 2].max())
    iris_set = set(idx.tolist())

    def f(p, vid=None):
        p = p.copy()
        # 1) eyes larger, smooth falloff (in the face plane x/y; VRM0 faces -Z)
        for e in eyes:
            d = p - e["c"]
            r = np.sqrt(d[:, 0] ** 2 + d[:, 1] ** 2) / (e["r"] * P["eye_radius_mul"])
            front = sstep(e["c"][2] + 0.03, e["c"][2] - 0.005, p[:, 2])  # only the front of the head
            w = smoothfall(r) * front
            p[:, 0] += d[:, 0] * (P["eye_scale"] - 1) * w
            p[:, 1] += d[:, 1] * (P.get("eye_scale_y", P["eye_scale"]) - 1) * w
        # 2) softer V-line: narrow toward the chin below the eye line, front half only
        down = sstep(y_eye - 0.015, y_chin + 0.005, p[:, 1])
        front = sstep(z_back - 0.03, z_front + 0.04, p[:, 2])
        p[:, 0] *= 1 - P["vline"] * down * front
        # 3) chin lifted a few mm (shorter lower face), fading out toward the jaw corners and neck
        chin = sstep(y_eye - 0.04, y_chin, p[:, 1]) * sstep(0.05, 0.0, np.abs(p[:, 0])) * front
        p[:, 1] += P["chin_lift"] * chin
        return p

    def f_iris(p, ids):
        # extra iris enlargement inside the eye white (applied after f on iris vertices only)
        m = np.array([i in iris_set for i in ids])
        if not m.any():
            return p
        for e in eyes:
            sel = m & ((p[:, 0] > 0) == (e["c"][0] > 0))
            c = f(e["c"][None, :])[0]
            p[sel, :2] = c[:2] + (p[sel, :2] - c[:2]) * P["iris_scale"]
        return p

    info = {"eyes": [{"c": e["c"].round(4).tolist(), "r": round(e["r"], 4)} for e in eyes], "y_eye": y_eye, "y_chin": y_chin}
    return f, f_iris, info


def acc_index(js, binb, ai):
    a = js["accessors"][ai]
    bv = js["bufferViews"][a["bufferView"]]
    off = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    dt = {5121: "<u1", 5123: "<u2", 5125: "<u4"}[a["componentType"]]
    sz = np.dtype(dt).itemsize
    return np.frombuffer(bytes(binb[off: off + a["count"] * sz]), dtype=dt).astype(np.int64)


def hair_warp_factory(P, pos, head_c, top, bottom):
    def f(p):
        p = p.copy()
        rel = p - head_c
        h = (p[:, 1] - bottom) / (top - bottom)  # 0 at the ends, 1 at the crown
        # crown volume: radial (x, z) push growing with height above the eye line
        # keep the parting and bangs on the scalp: no push on the front-top (z toward the face is negative)
        front_top = sstep(head_c[2] + 0.005, head_c[2] - 0.045, p[:, 2])
        vol = sstep(0.35, 0.85, h) * (1 - front_top)
        k = 1 + (P["hair_volume"] - 1) * vol
        p[:, 0] = head_c[0] + rel[:, 0] * k
        p[:, 2] = head_c[2] + rel[:, 2] * k
        p[:, 1] += P["hair_crown_lift"] * sstep(0.6, 1.0, h) * (1 - front_top)
        # C-curl: ends tucked toward the neck axis
        curl = sstep(0.28, 0.0, h)
        p[:, 0] -= rel[:, 0] * P["hair_curl"] * curl
        p[:, 2] -= rel[:, 2] * P["hair_curl"] * curl * 0.7
        return p
    return f


def warp_mesh(js, binb, mesh, f, extra=None):
    """apply f to every POSITION accessor of the mesh and to every morph target (delta' = f(p+d) - f(p))"""
    done, stats = set(), []
    for prim in mesh["primitives"]:
        pa = prim["attributes"]["POSITION"]
        if pa in done:
            continue
        pos = acc_get(js, binb, pa)
        ids = np.arange(len(pos))
        newp = f(pos)
        if extra:
            newp = extra(newp, ids)
        for p in mesh["primitives"]:
            if p["attributes"]["POSITION"] != pa:
                continue
            for t in p.get("targets", []):
                ta = t.get("POSITION")
                if ta is None or ta in done:
                    continue
                moved = f(pos + acc_get(js, binb, ta))
                if extra:
                    moved = extra(moved, ids)
                acc_set(js, binb, ta, moved - newp)
                done.add(ta)
        acc_set(js, binb, pa, newp)
        done.add(pa)
        stats.append(np.linalg.norm(newp - pos, axis=1))
    disp = np.concatenate(stats)
    return {"verts": int(len(disp)), "accessors": len(done), "max_disp_mm": round(float(disp.max()) * 1000, 2),
            "mean_disp_mm": round(float(disp.mean()) * 1000, 3)}


# ------------------------------------------------------------------ textures
def soft_mask(size, ellipses, blur):
    m = Image.new("L", size, 0)
    d = ImageDraw.Draw(m)
    for (cx, cy, rx, ry, v) in ellipses:
        d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=int(255 * v))
    return m.filter(ImageFilter.GaussianBlur(blur))


def tint(img, mask, rgb, amount, mode="multiply"):
    a = np.asarray(img, dtype=np.float32) / 255
    m = (np.asarray(mask, dtype=np.float32) / 255)[..., None] * amount
    c = np.array(rgb, dtype=np.float32)
    if mode == "multiply":
        out = a[..., :3] * (1 - m) + a[..., :3] * c * m
    else:  # normal
        out = a[..., :3] * (1 - m) + c * m
    a[..., :3] = out
    return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")


def makeup(img, P, uv_eyes):
    W, H = img.size
    out = img
    for (u, v, ru, rv) in uv_eyes:
        cx, cy, rx, ry = u * W, v * H, ru * W, rv * H
        # eyeshadow: soft coral-rose above the upper lid, a hint at the outer corner
        out = tint(out, soft_mask(img.size, [(cx, cy - ry * 0.55, rx * 1.25, ry * 0.85, 1.0)], blur=rx * 0.35),
                   P["eyeshadow_rgb"], P["eyeshadow"])
        # lower-lash warm shadow (defines the eye from a distance)
        out = tint(out, soft_mask(img.size, [(cx, cy + ry * 0.75, rx * 0.9, ry * 0.28, 1.0)], blur=rx * 0.18),
                   P["lower_rgb"], P["eyeshadow"] * 0.6)
        if P["aegyo"]:   # aegyo-sal: a soft luminous band just under the lower lash line
            out = tint(out, soft_mask(img.size, [(cx, cy + ry * 1.08, rx * 0.8, ry * 0.22, 1.0)], blur=rx * 0.12),
                       (1.0, 0.93, 0.92), P["aegyo"], mode="normal")
        if P["lid_glitter"]:   # fine shimmer specks on the lid
            rng = np.random.default_rng(7 + int(cx))
            a = np.asarray(out, dtype=np.float32) / 255
            n = int(140 * P["lid_glitter"])
            xs = cx + rng.normal(0, rx * 0.55, n); ys = cy - ry * 0.55 + rng.normal(0, ry * 0.35, n)
            for x, y, b in zip(xs.astype(int), ys.astype(int), rng.uniform(0.5, 1.0, n)):
                if 0 <= x < W and 0 <= y < H:
                    a[y, x, :3] = a[y, x, :3] * (1 - b) + b
            out = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
    return out


def blush_and_lips(img, P, cheeks, mouth):
    W, H = img.size
    out = img
    ell = [(u * W, v * H, ru * W, rv * H, 1.0) for (u, v, ru, rv) in cheeks]
    out = tint(out, soft_mask(img.size, ell, blur=W * 0.022), P["blush_rgb"], P["blush"])
    (u, v, ru, rv) = mouth
    out = tint(out, soft_mask(img.size, [(u * W, v * H, ru * W, rv * H, 1.0)], blur=W * 0.006), P["lips_rgb"], P["lips"])
    if P["lip_gloss"]:   # a small specular sheen on the lower lip
        out = tint(out, soft_mask(img.size, [(u * W, (v + rv * 0.9) * H, ru * 0.45 * W, rv * 0.35 * H, 1.0)], blur=W * 0.0025),
                   (1.0, 0.97, 0.97), P["lip_gloss"], mode="normal")
    return out


def iris_upgrade(img, amber=(1.0, 0.72, 0.38), amount=0.55):
    a = np.asarray(img, dtype=np.float32) / 255
    alpha = a[..., 3]
    H, W = alpha.shape
    out = a.copy()
    lab = np.zeros_like(alpha, dtype=np.int32)
    xs = np.where(alpha.max(0) > 0.5)[0]
    # two irises side by side: split at the gap
    halves = [(0, W // 2), (W // 2, W)]
    for x0, x1 in halves:
        sub = alpha[:, x0:x1] > 0.5
        if not sub.any():
            continue
        ys, xx = np.where(sub)
        cy, cx = ys.mean(), xx.mean() + x0
        ry, rx = (ys.max() - ys.min()) / 2, (xx.max() - xx.min()) / 2
        yy, xg = np.mgrid[0:H, x0:x1]
        ny, nx = (yy - cy) / ry, (xg - cx) / rx
        r = np.sqrt(nx ** 2 + ny ** 2)
        reg = out[:, x0:x1, :3]
        # deeper top (lid shadow), warm amber lower crescent, darker limbal ring
        top = sstep(0.1, -0.9, ny) * 0.32
        low = sstep(0.05, 0.75, ny) * sstep(1.0, 0.55, r) * amount
        ring = sstep(0.78, 0.98, r) * 0.45
        reg = reg * (1 - top[..., None])
        amber = np.array(amber)
        reg = reg * (1 - low[..., None]) + (reg * 0.4 + amber * 0.75) * low[..., None]
        reg = reg * (1 - ring[..., None] * np.array([0.55, 0.62, 0.68]))
        # subtle saturation lift
        lum = (reg * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
        reg = lum + (reg - lum) * 1.18
        out[:, x0:x1, :3] = np.clip(reg, 0, 1)
    return Image.fromarray((out * 255 + 0.5).astype(np.uint8), "RGBA")


def highlight_upgrade(img):
    # add a small sparkle under each main highlight (anime double catchlight)
    a = np.asarray(img, dtype=np.float32) / 255
    alpha = a[..., 3]
    H, W = alpha.shape
    im = img.copy()
    d = ImageDraw.Draw(im)
    for x0, x1 in ((0, W // 2), (W // 2, W)):
        sub = alpha[:, x0:x1] > 0.5
        if not sub.any():
            continue
        ys, xs = np.where(sub)
        # the biggest blob ~ upper; put a sparkle on the opposite lower side
        cy, cx = ys.mean(), xs.mean() + x0
        sx, sy = cx + (xs.max() - xs.min()) * 0.05, cy + (ys.max() - ys.min()) * 0.62
        r = max(3, (xs.max() - xs.min()) * 0.06)
        d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(255, 252, 246, 235))
    return im.filter(ImageFilter.GaussianBlur(0.6))


# ------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inp")
    ap.add_argument("out")
    ap.add_argument("--params", default="")
    ap.add_argument("--report", default="")
    a = ap.parse_args()
    P = dict(DEFAULT)
    if a.params:
        P.update(json.load(open(a.params)))
    js, binb = read_glb(a.inp)
    rep = {"params": P}
    meshes = {m["name"]: m for m in js["meshes"]}
    face = next(m for n, m in meshes.items() if n.startswith("Face"))
    f, f_iris, info = face_warp_factory(P, js, binb, face)
    rep["face_landmarks"] = info
    rep["face"] = warp_mesh(js, binb, face, f, extra=f_iris)
    hair = meshes.get(P["hair_mesh"])
    if hair:
        hp = np.concatenate([acc_get(js, binb, a) for a in sorted({p["attributes"]["POSITION"] for p in hair["primitives"]})])
        ey = info["y_eye"]
        head_c = np.array([0.0, ey + 0.02, float(np.median(hp[:, 2]))])
        rep["hair"] = warp_mesh(js, binb, hair, hair_warp_factory(P, hp, head_c, float(hp[:, 1].max()), float(hp[:, 1].min())))
    mp = {m["name"]: m for m in js["extensions"]["VRM"]["materialProperties"]}

    def src_of(name):
        return js["textures"][mp[name]["textureProperties"]["_MainTex"]]["source"]

    used = [js["materials"][p_["material"]]["name"] for p_ in face["primitives"]]  # BOMI's own (ID_*) materials,
    # not the donor's unused ones that share the same suffixes

    def pick(pat):
        return next(n for n in used if pat in n)

    fn = pick("Face_00_SKIN")
    face_img = image_get(js, binb, src_of(fn))
    # UV landmarks on the VRoid face atlas (front projection; image y down)
    uv_eyes = [(0.335, 0.555, 0.075, 0.048), (0.665, 0.555, 0.075, 0.048)]
    face_img = makeup(face_img, P, uv_eyes)
    face_img = blush_and_lips(face_img, P, [(0.285, 0.64, 0.07, 0.04), (0.715, 0.64, 0.07, 0.04)], (0.5, 0.748, 0.022, 0.008))
    image_set(js, binb, src_of(fn), face_img)
    iname = pick("EyeIris")
    image_set(js, binb, src_of(iname), iris_upgrade(image_get(js, binb, src_of(iname)), P["iris_rgb"], P["iris_amount"]))
    hname = pick("EyeHighlight")
    image_set(js, binb, src_of(hname), highlight_upgrade(image_get(js, binb, src_of(hname))))
    for key, pat in (("eyeline_color", "FaceEyeline"), ("eyelash_color", "FaceEyelash")):
        for n, m in mp.items():
            if pat in n and n in used:
                m["vectorProperties"]["_Color"] = list(P[key]) + [1.0]
    js.setdefault("asset", {})["extras"] = {"note": P.get("note", "BOMI variant D (pipeline experiment): face/hair warps, makeup, eye textures")}
    write_glb(a.out, js, binb)
    rep["textures_replaced"] = [fn, iname, hname]
    if a.report:
        json.dump(rep, open(a.report, "w"), indent=1, default=float)
    print(json.dumps({k: v for k, v in rep.items() if k in ("face", "hair")}))


if __name__ == "__main__":
    main()
