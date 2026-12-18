#!/usr/bin/env python3
"""Build the production looks for SEOL, HAEON and YUL after the wardrobe builders.
SEOL and YUL use their approved recipes here; HAEON uses the redesign v2 final look (owner pick 2026-12-17), built by
experiments/haeon_v2/build.py candidate V2 on the same inputs.

  .venv/bin/python experiments/group_refine/finalize_group.py [--only seol|haeon|yul]

Recipes: experiments/group_refine/recipes.json, variants seol_L024g / haeon_final / yul_final (built and reviewed
with experiments/group_refine/build.py), with the hair donors read from their pinned copies in assets/sources:
  SEOL   shino face blend 0.6 (same-topology pairing) + eye/iris/makeup polish (green jewel iris) + eye refine
         + VRoid HairSet 024 ponytail in her own black
  HAEON  redesign v2 "V2": haeon_final (mouth rebuilt from his base head, jewel polish, eye refine) + VRoid HairSet 015
         in his own black + softly downturned eye shape (K1) + raspberry gem iris (P3) + thinner lashes + no lip
         gloss or upper-lip shade (experiments/haeon_v2/candidates.json)
  YUL    face rebuilt on VRoid Base_Male (kai) + face_sculpt "A Soft Glamour" (all 54 expression morphs re-derived)
         + soft taupe/rose-beige makeup, golden brows + amber jewel iris (iris 0.9) + VRoid HairSet 027 in his gold

Inputs (pre-final; checksum-pinned in assets/checksums.sha256):
  assets/characters/<id>/identity_base.vrm      identity before the final look (= the old model.vrm)
  assets/characters/<id>/outfits/<outfit>.vrm   wardrobe output from identity_base (must not be final yet)
  assets/sources/{seol_hair_vroid024,haeon_hair_vroid015,yul_hair_vroid027}.vrm   VRoid Studio 2.14 exports
Outputs (in place): assets/characters/<id>/model.vrm and every outfit, in the final look (outfits untouched).
Deterministic. Already-final inputs are refused (the look must not be applied twice).
"""
import argparse
import copy
import glob
import json
import os
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../.."))
sys.path.insert(0, HERE)
import build  # noqa: E402
from hairfit import GLB  # noqa: E402
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location("haeon_v2_build", os.path.join(ROOT, "experiments/haeon_v2/build.py"))
haeon_v2 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(haeon_v2)

MEMBERS = {
    "seol": dict(recipe="seol_L024g", name="SEOL", donor="assets/sources/seol_hair_vroid024.vrm",
                 remove=["Hair001.baked", "Ponytail", "ID_Hair001.baked", "ID_Ponytail"]),
    "haeon": dict(recipe="haeon_final", name="HAEON", donor="assets/sources/haeon_hair_vroid015.vrm",
                  remove=["Hair001.baked", "Groom", "ID_Hair001.baked", "ID_Groom"], v2="V2"),
    "yul": dict(recipe="yul_final", name="YUL", donor="assets/sources/yul_hair_vroid027.vrm",
                remove=["Hair001.baked", "Groom", "ID_Hair001.baked", "ID_Groom"]),
}


def A(p):
    return os.path.join(ROOT, p)


def is_final(path):
    return "final" in GLB(path).j["extensions"]["VRM"]["meta"]["title"].lower()


def finalize(cid):
    M = MEMBERS[cid]
    R0 = json.load(open(os.path.join(HERE, "recipes.json")))["variants"][M["recipe"]]
    base = A(f"assets/characters/{cid}/identity_base.vrm")
    assert os.path.exists(base), f"missing {base} (restore the private release)"
    jobs = [(base, A(f"assets/characters/{cid}/model.vrm"), f"{M['name']} (STEM POP) final")]
    for o in sorted(glob.glob(A(f"assets/characters/{cid}/outfits/*.vrm"))):
        t = GLB(o).j["extensions"]["VRM"]["meta"]["title"]
        assert "final" not in t.lower(), f"{o} is already final: rebuild outfits with scripts/build_wardrobe.sh"
        jobs.append((o, o, t.replace("(STEM POP)", "(STEM POP) final")))
    assert not is_final(base), f"{base} is already final"
    reps = {}
    with tempfile.TemporaryDirectory() as tmp:
        for src, dst, title in jobs:
            if M.get("v2"):                                   # HAEON redesign v2: whole look from haeon_v2/build.py
                tmp_out = os.path.join(tmp, os.path.basename(dst))
                rep = haeon_v2.make(M["v2"], out=tmp_out, base=src, title=title, report_dir=tmp)
                shutil.move(tmp_out, dst)
                reps[os.path.relpath(dst, ROOT)] = rep
                print(f"  {os.path.relpath(dst, ROOT)}")
                continue
            R = copy.deepcopy(R0)
            R["base"] = src
            R["hair"]["donor"] = M["donor"]
            R["hair"]["remove"] = M["remove"]
            tmp_out = os.path.join(tmp, os.path.basename(dst))
            rep = build.make(R, tmp_out, title, vid=f"{cid}_final")
            shutil.move(tmp_out, dst)
            reps[os.path.relpath(dst, ROOT)] = rep.get("hair")
            print(f"  {os.path.relpath(dst, ROOT)}: {json.dumps(rep.get('hair'))}")
    return reps


def finalize_file(cid, src, dst):
    """apply the final look to ONE pre-final VRM (used by tools/idolforge/wardrobe_v2.py for new outfits;
    the approved outfits keep using finalize() above). src must not be final; dst may equal src."""
    M = MEMBERS[cid]
    R = copy.deepcopy(json.load(open(os.path.join(HERE, "recipes.json")))["variants"][M["recipe"]])
    t = GLB(src).j["extensions"]["VRM"]["meta"]["title"]
    assert "final" not in t.lower(), f"{src} is already final"
    R["base"] = src
    R["hair"]["donor"] = M["donor"]
    R["hair"]["remove"] = M["remove"]
    with tempfile.TemporaryDirectory() as tmp:
        tmp_out = os.path.join(tmp, os.path.basename(dst))
        rep = build.make(R, tmp_out, t.replace("(STEM POP)", "(STEM POP) final"), vid=f"{cid}_final")
        shutil.move(tmp_out, dst)
    return {"recipe": M["recipe"], "hair": rep.get("hair")}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--only")
    a = ap.parse_args()
    for cid in MEMBERS:
        if not a.only or a.only == cid:
            print(cid.upper())
            finalize(cid)
