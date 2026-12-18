#!/usr/bin/env python3
"""HAEON redesign v2: build candidate VRMs from experiments/haeon_v2/candidates.json.

  .venv/bin/python experiments/haeon_v2/build.py E1 E2 ...          # -> output/design_exploration/haeon_v2/<id>/haeon_<id>.vrm
  .venv/bin/python experiments/haeon_v2/build.py E2 --outfit casual

A candidate = the approved recipe `haeon_final` (experiments/group_refine/recipes.json, rebuilt byte-identically by
experiments/group_refine/build.make from the pre-final outfit) + deep-merged overrides (`recipe`), then the eye-region
geometry (`eye_shape`, experiments/haeon_v2/eye_shape.py) and the rose gem iris textures (`iris_gem`, iris_gem.py); `hair_style` restyles the fitted
VRoid fringe (hairstyle.py part_sweep). `extends` names another candidate to start from.
The production files are only read. Deterministic.
"""
import argparse
import copy
import hashlib
import json
import os
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, "experiments/group_refine"))
import build as group_build  # noqa: E402
import eye_shape  # noqa: E402
import iris_gem  # noqa: E402
import hairstyle  # noqa: E402
import brows  # noqa: E402
import lips  # noqa: E402
import lashes  # noqa: E402
from hairfit import GLB  # noqa: E402

OUT = os.path.join(ROOT, "output/design_exploration/haeon_v2")
PRE = "output/production_backup/group_pre_final_20261209/haeon/outfits/{}.vrm"
TITLES = {"stage": "HAEON / Embroidered stage blouson (STEM POP)", "academy": "HAEON / Academy uniform (STEM POP)",
          "casual": "HAEON / Casual hoodie (STEM POP)"}


def merge(a, b):
    out = copy.deepcopy(a)
    for k, v in b.items():
        out[k] = merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else copy.deepcopy(v)
    return out


STEPS = ("recipe", "hair_style", "eye_shape", "iris_gem", "brows", "lips", "lashes")


def resolve(C, cid):
    c = C[cid]
    p = resolve(C, c["extends"]) if "extends" in c else {k: {} for k in STEPS}
    return {k: merge(p[k], c.get(k, {})) for k in STEPS}  # "note" is documentation only


PINNED = {"donor_m020": "assets/sources/haeon_hair_vroid020.vrm",   # pinned copies of the same VRoid exports
          "donor_m015": "assets/sources/haeon_hair_vroid015.vrm"}


def make(cid, outfit="stage", out=None, base=None, title=None, report_dir=None):
    """Build candidate `cid` on the pre-final `outfit` (or on `base`, as finalize_group does for production)."""
    C = json.load(open(os.path.join(HERE, "candidates.json")))["candidates"]
    spec = resolve(C, cid)
    R0 = json.load(open(os.path.join(ROOT, "experiments/group_refine/recipes.json")))["variants"]["haeon_final"]
    R = merge(R0, spec["recipe"])
    pal = R["polish"].get("iris_palette")
    if isinstance(pal, str):                      # palette by name prefix from candidates.json "palettes"
        P = json.load(open(os.path.join(HERE, "candidates.json")))["palettes"]
        R["polish"]["iris_palette"] = next(v for k, v in P.items() if k.split("_")[0] == pal)
    R["base"] = base or PRE.format(outfit)
    R["hair"].setdefault("donor", PINNED["donor_m020"])
    for k, v in PINNED.items():
        if k in R["hair"]["donor"] and os.path.exists(os.path.join(ROOT, v)):
            R["hair"]["donor"] = v
    R["hair"]["remove"] = ["Hair001.baked", "Groom", "ID_Hair001.baked", "ID_Groom"]
    od = report_dir or os.path.join(OUT, cid)
    os.makedirs(od, exist_ok=True)
    out = out or os.path.join(od, f"haeon_{cid}.vrm" if outfit == "stage" else f"haeon_{cid}_{outfit}.vrm")
    with tempfile.TemporaryDirectory() as tmp:
        t = os.path.join(tmp, "a.vrm")
        rep = group_build.make(R, t, title or f"{TITLES[outfit]} redesign v2 {cid}", vid=cid)
        if spec["hair_style"]:
            g = GLB(t)
            rep["hair_style"] = hairstyle.apply(g, spec["hair_style"])
            g.save(t)
        if spec["eye_shape"]:
            rep["eye_shape"] = eye_shape.apply(t, t, spec["eye_shape"])
        if spec["iris_gem"]:
            G = dict(spec["iris_gem"])
            if isinstance(G.get("palette"), str):
                P = json.load(open(os.path.join(HERE, "candidates.json")))["gem_palettes"]
                G["palette"] = next(v for k, v in P.items() if k.split("_")[0] == G["palette"])
            rep["iris_gem"] = iris_gem.apply(t, t, G)
        if spec["brows"]:
            g = GLB(t)
            rep["brows"] = brows.sharpen(g, **spec["brows"])
            g.save(t)
        if spec["lashes"]:
            g = GLB(t)
            rep["lashes"] = lashes.thin(g, **spec["lashes"])
            g.save(t)
        if spec["lips"]:
            g = GLB(t)
            rep["lips"] = lips.remove_gloss(g, **spec["lips"].get("args", {}))
            if spec["lips"].get("upper_shade") is False:
                rep["lips"].update(lips.remove_upper_shade(g))
            g.save(t)
        os.replace(t, out)
    rep["sha256"] = hashlib.sha256(open(out, "rb").read()).hexdigest()
    rep["candidate"] = spec
    json.dump(rep, open(os.path.join(od, f"build_report_{outfit}.json"), "w"), indent=1, default=str)
    print(cid, outfit, rep["sha256"][:12], json.dumps(rep.get("hair")))
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("ids", nargs="+")
    ap.add_argument("--outfit", default="stage")
    a = ap.parse_args()
    for i in a.ids:
        make(i, a.outfit)
