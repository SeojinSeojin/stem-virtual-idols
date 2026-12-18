# HAEON redesign v2 (experiment, not production)

Staged search (owner brief 2026-12-17): eyes -> iris -> hair -> finalists. Production HAEON files are only read.

    .venv/bin/python experiments/haeon_v2/build.py F1 [--outfit stage|academy|casual]
    .venv/bin/python experiments/haeon_v2/render.py OUT.jpg --set eyes|ecu|iris|hair|final --rows "Label=path.vrm" ...
    .venv/bin/python experiments/haeon_v2/eye_metrics.py A.vrm B.vrm

Inputs: restored release assets (`scripts/restore_release.sh`) plus the extra `group-refine-donors-20261209.tar`
(VRoid HairSet 014 donor) extracted into the checkout.

| step | module | chosen |
|---|---|---|
| eye geometry | `eye_shape.py` (tareme droop, lash-tail droop, taller opening, rounder lids, rigid round iris x1.15, brow tail) | E2 |
| iris | `iris_gem.py` (rose gem iris: dark pupil, fine fibres, soft facets, lower crescent; white catchlight) | P2 rose quartz (P3 raspberry in F3) |
| hair | `hairstyle.py` (lock-wise part sweep on VRoid HairSet 014, hairline texture + rim-mask fix) | H1 6:4, H2 7:3, H3 down-perm |

Finalists: F1 = E2+P2+H1, F2 = E2+P2+H2, F3 = E2+P3+H3. Every VRoid male HairSet (014-037) was screened first; none is
a forehead-revealing side part, so H1/H2/H4 are restyles. Their three-quarter hairlines still have defects; a
production 6:4/7:3 would need hair authored in VRoid Studio (vroid-mcp) and then fitted with the same pipeline.
After owner approval: add the chosen recipe to `experiments/group_refine/finalize_group.py` and rebuild every outfit
with `scripts/build_wardrobe.sh`.
