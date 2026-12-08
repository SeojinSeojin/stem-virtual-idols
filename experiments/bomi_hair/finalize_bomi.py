#!/usr/bin/env python3
"""Build BOMI's FINAL production look (owner approved 2026-12-08: "perfect", "the final version of bomi").

  .venv/bin/python experiments/bomi_hair/finalize_bomi.py        (run by scripts/build_wardrobe.sh after wardrobe.py)

Final look = the V4 "Champagne Diva" face (recipe V4 in experiments/bomi_redesign/recipes.json: VITA face blend 0.8,
eye/iris/V-line polish + light makeup, eye refinement, iris recess, flat scalp tone, V4 hair colour) + hairstyle A
(VRoid Studio official HairSet 023, fitted by vroid_transplant.fit_hair, in the V4 baseline hair colour).

Inputs (pre-final; all checksum-pinned in assets/checksums.sha256):
  assets/characters/bomi/identity_base.vrm        BOMI identity before the final look (= the old model.vrm)
  assets/characters/bomi/outfits/<outfit>.vrm     wardrobe.py output from identity_base (must not be final yet)
  assets/sources/bomi_hair_vroid023.vrm           VRoid Studio 2.14 export of a default model wearing HairSet 023
Outputs (in place):
  assets/characters/bomi/model.vrm                identity in the final look (face + hair; outfit untouched)
  assets/characters/bomi/outfits/<outfit>.vrm     each stock outfit in the final look (outfit untouched)
  assets/characters/bomi/outfits/champagne_diva.vrm   the approved review model: cyber_suit graded to champagne by
                                                  recipe V4 (sheer sleeves, baked shorts) = vh_vroid023
Deterministic. Already-final inputs are refused (the look must not be applied twice): rebuild them with
scripts/build_wardrobe.sh, which runs wardrobe.py first.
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
from vroid_transplant import GLB, fit_hair  # noqa: E402

C = os.path.join(ROOT, "assets/characters/bomi")
DONOR = os.path.join(ROOT, "assets/sources/bomi_hair_vroid023.vrm")
FINAL_TITLE = "BOMI (STEM POP) final"
STOCK = ["stage_dress", "cyber_suit", "academy", "casual"]


def is_final(path):
    return GLB(path).j["extensions"]["VRM"]["meta"].get("title", "").startswith(FINAL_TITLE)


def make(base, out, outfit, tmp, tag):
    R = copy.deepcopy(json.load(open(os.path.join(ROOT, "experiments/bomi_redesign/recipes.json")))["variants"]["V4"])
    R["base"] = base
    if not outfit:
        R["outfit"] = {}
    with open(os.devnull, "w") as dn:
        so, sys.stdout = sys.stdout, dn
        try:
            built = build_variant.build(tag, R, tmp)
        finally:
            sys.stdout = so
    g = GLB(built)
    info = fit_hair(g, GLB(DONOR), None, "Hair_A")
    g.j["extensions"]["VRM"]["meta"]["title"] = FINAL_TITLE
    g.save(out)
    print(json.dumps({"out": os.path.relpath(out, ROOT), "base": os.path.relpath(base, ROOT), "outfit_graded": bool(outfit), **info}))


def main():
    sources = {"model": os.path.join(C, "identity_base.vrm"), **{o: os.path.join(C, "outfits", f"{o}.vrm") for o in STOCK}}
    bad = [k for k, p in sources.items() if is_final(p)]
    if bad:
        sys.exit(f"already final: {bad}; rebuild the pre-final outfits with scripts/build_wardrobe.sh")
    with tempfile.TemporaryDirectory() as tmp:
        # champagne_diva first: it is built from the pre-final cyber_suit, which is overwritten below
        make(sources["cyber_suit"], os.path.join(C, "outfits", "champagne_diva.vrm"), True, tmp, "champagne_diva")
        make(sources["model"], os.path.join(C, "model.vrm"), False, tmp, "model")
        for o in STOCK:
            make(sources[o], sources[o], False, tmp, o)


if __name__ == "__main__":
    main()
