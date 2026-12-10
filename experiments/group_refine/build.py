#!/usr/bin/env python3
"""Group refinement (SEOL / HAEON / YUL to BOMI's polish level): build one variant VRM from a recipe.

  .venv/bin/python experiments/group_refine/build.py <variant> [<variant> ...]
  -> output/design_exploration/group_refine/<variant>/bomi_<variant>.vrm   (file name as render_variant.sh expects)
  then: RV_ROOT=output/design_exploration/group_refine experiments/bomi_redesign/render_variant.sh <variant> all

Recipe (experiments/group_refine/recipes.json, "variants"):
  base         production VRM of the member (only read)
  face/polish/eye_refine   optional: BOMI's proven chain (experiments/bomi_redesign/build_variant.py: VRoid face
               blend, experiments/bomi_pipeline/upgrade_bomi.py eye/iris/makeup polish, eye_refine.py); outfit untouched
  hair         optional: {"donor": VRoid Studio export, "remove": [hair meshes], "colour_mat": substring of the member's
               current hair material (its texture's colour distribution and MToon values are kept), "gain", "floor"}
               fitted by experiments/group_refine/hairfit.py
"""
import copy
import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "experiments/bomi_redesign"))
import build_variant  # noqa: E402
sys.path.insert(0, os.path.join(ROOT, "tools/idolforge"))
import face_sculpt  # noqa: E402
import face_transfer  # noqa: E402
import ops as iops  # noqa: E402
import hairfit  # noqa: E402
from hairfit import GLB  # noqa: E402
from vroid_transplant import tex  # noqa: E402

OUT = os.path.join(ROOT, "output/design_exploration/group_refine")


def A(p):
    return p if os.path.isabs(p) else os.path.join(ROOT, p)


def hair_colour(base, R):
    g = GLB(A(base))
    used = {p["material"] for m in g.j["meshes"] if m["name"] in R["remove"] for p in m["primitives"]}
    mi = next(i for i in sorted(used) if R["colour_mat"] in g.j["materials"][i]["name"])
    return {"ref_tex": tex(g, mi), "mtoon": (g, mi), "gain": R.get("gain", 1.0), "flatten": R.get("flatten", 0.8),
            "floor": R.get("floor", 0.1)}


def _fade_mouth_interior(self):
    """face_sculpt.Face._boundary_fade, except that the skin's mouth opening is not an open boundary and the mouth
    interior (teeth, tongue) moves as one with the face. Stock behaviour faded every edit to 0 at the inner lip rim
    and behind the face plane, which sheared the teeth into shards (worst in the 'ee' viseme)."""
    import numpy as np
    from face_sculpt import _sstep
    g, P = self.g, self.Q0
    ps = [p for p in self.me['primitives'] if 'Face_00_SKIN' in g.j['materials'][p['material']]['name']]
    I = np.concatenate([g.acc(p['indices']).astype(np.int64).reshape(-1, 3) for p in ps])
    key = np.round(P * 2e4).astype(np.int64); _, mid = np.unique(key, axis=0, return_inverse=True); mid = mid.reshape(-1)
    E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); Em = np.sort(mid[E], 1)
    u, cnt = np.unique(Em, axis=0, return_counts=True)
    bnd = np.unique(u[cnt == 1])
    first = {}
    for i, m in enumerate(mid):
        first.setdefault(m, i)
    Bp = P[[first[b] for b in bnd]]
    m = self.mouth
    Bp = Bp[~((np.abs(Bp[:, 0] - m[0]) < 0.04 * self.s) & (np.abs(Bp[:, 1] - m[1]) < 0.02 * self.s))]
    d = np.full(len(P), 9.0)
    for k in range(0, len(Bp), 64):
        d = np.minimum(d, np.linalg.norm(P[:, None, :] - Bp[None, k:k + 64, :], axis=2).min(1))
    self.bdist = d
    fade = _sstep(d / (0.022 * self.s))
    fade *= _sstep((-P[:, 2] - 0.005 * self.s) / (0.03 * self.s))
    mv = self.vids('FaceMouth')
    fade[mv] = fade[mv].max()
    self.bdist[mv] = self.bdist[mv].max()
    return fade


def repair_mouth(g, src_path):
    """rebuild the mouth interior (teeth, tongue: FaceMouth vertices) from the face it came from, paired by vertex
    index (same M00 topology), keeping its current placement (centroid). Fixes teeth scrambled by UV-only face
    transfer (shared UVs between upper and lower teeth). Expression deltas of those vertices are restored too."""
    import numpy as np
    from glb import prim_geometry
    s = GLB(src_path)
    md, ms = g.j["meshes"][g.mesh_index("Face.baked")], s.j["meshes"][s.mesh_index("Face.baked")]
    Pd = g.acc(md["primitives"][0]["attributes"]["POSITION"]).astype(float)
    Ps = s.acc(ms["primitives"][0]["attributes"]["POSITION"]).astype(float)
    assert len(Pd) == len(Ps)
    mv = np.unique(g.acc(next(p for p in md["primitives"] if "FaceMouth" in g.j["materials"][p["material"]]["name"])["indices"]))
    skin = lambda gg, me, P: np.unique(np.concatenate([gg.acc(p["indices"]) for p in me["primitives"]
                                                       if "Face_00_SKIN" in gg.j["materials"][p["material"]]["name"]]))
    k = np.ptp(Pd[skin(g, md, Pd), 1]) / np.ptp(Ps[skin(s, ms, Ps), 1])
    new = (Ps[mv] - Ps[mv].mean(0)) * k + Pd[mv].mean(0)
    Pd[mv] = new
    g.set_acc(md["primitives"][0]["attributes"]["POSITION"], Pd.astype(np.float32))
    nd = md["primitives"][0].get("extras", {}).get("targetNames") or md.get("extras", {}).get("targetNames", [])
    ns = ms["primitives"][0].get("extras", {}).get("targetNames") or ms.get("extras", {}).get("targetNames", [])
    si = {n: q for q, n in enumerate(ns)}
    n = 0
    for q, t in enumerate(md["primitives"][0].get("targets", [])):
        if q < len(nd) and nd[q] in si:
            D = g.acc(t["POSITION"]).astype(float)
            D[mv] = s.acc(ms["primitives"][0]["targets"][si[nd[q]]]["POSITION"]).astype(float)[mv] * k
            g.set_acc(t["POSITION"], D.astype(np.float32)); n += 1
    return f"  mouth interior rebuilt from {os.path.basename(os.path.dirname(src_path))}: {len(mv)} verts, {n} morphs"


def men_face(src, M, out, rep):
    """male face rebuild on the member's own topology: VRoid face transfer (geometry + expression morphs + clean face
    textures), then face_sculpt (morphs re-derived through the same deformation, so blink/visemes stay consistent),
    then soft makeup, brows and lash colour"""
    import men  # tools/idolforge/men.py (style_brows, mat_by_suffix)
    g = GLB(src)
    log = []
    if M.get("mouth_fix", True):
        face_sculpt.Face._boundary_fade = _fade_mouth_interior   # group-refine builds only (production unaffected)
    if M.get("mouth_from"):
        log.append(repair_mouth(g, A(M["mouth_from"])))
    if M.get("src"):
        face_transfer.transfer(g, A(M["src"]), copy_textures=M.get("textures", True), amount=M.get("amount", 1.0),
                               log=log.append, same_topology=M.get("same_topology", True))
    if M.get("sculpt"):
        face_sculpt.apply(g, M["sculpt"], log=log.append)
    if M.get("brow"):
        men.style_brows(g, M["brow"], M.get("brow_thicken", 2), M.get("brow_tilt", 0))
    if M.get("lash"):
        iops.set_mtoon(g, men.mat_by_suffix(g, "_FaceEyelash_00_FACE"), color=M["lash"], shade=M["lash"])
    rep["men_face"] = log
    g.save(out)
    return out


def build(vid, R):
    od = os.path.join(OUT, vid)
    os.makedirs(od, exist_ok=True)
    out = os.path.join(od, f"bomi_{vid}.vrm")
    rep = make(R, out, f"{R.get('name', vid)} (STEM POP group refinement {vid})", vid)
    json.dump(rep, open(os.path.join(od, "build_report.json"), "w"), indent=1, default=str)
    print(json.dumps({"variant": vid, **{k: v for k, v in rep.items() if k == "hair"}}))
    return out


def make(R, out, title, vid="final"):
    """apply recipe R to R["base"] and write `out` (VRM meta title = title); returns the build report"""
    src = A(R["base"])
    rep = {"variant": vid, "recipe": R}
    with tempfile.TemporaryDirectory() as tmp:
        if R.get("men_face"):
            src = men_face(src, R["men_face"], os.path.join(tmp, "face.vrm"), rep)
        if R.get("polish") is not None or R.get("face"):
            R2 = {"name": R.get("name", vid), "base": src, "face": R.get("face", {}), "hair": {}, "outfit": {},
                  "polish": copy.deepcopy(R.get("polish", {}))}
            if R.get("eye_refine") is not None:
                R2["eye_refine"] = R["eye_refine"]
            so, sys.stdout = sys.stdout, open(os.devnull, "w")
            try:
                src = build_variant.build(vid, R2, tmp)
            finally:
                sys.stdout = so
        g = GLB(src)
        if R.get("hair"):
            H = R["hair"]
            rep["hair"] = hairfit.fit(g, GLB(A(H["donor"])), H["remove"], hair_colour(R["base"], H),
                                      H.get("mesh_name", "Hair_V"), sweep_back=H.get("sweep"))
        g.j["extensions"]["VRM"]["meta"]["title"] = title
        g.save(out)
    return rep


if __name__ == "__main__":
    RS = json.load(open(os.path.join(HERE, "recipes.json")))["variants"]
    for v in sys.argv[1:]:
        build(v, RS[v])
