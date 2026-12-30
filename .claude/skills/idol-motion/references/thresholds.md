# Thresholds, rationale, limits

Collision is measured as capsule overlap depth (m). Sources: `collision.js TOL`, `ground.js checkFeet`,
`anatomy.js LIMITS`. Each check has a warn and a block band; NaN/inf is always blocking.

| check | warn / block | why |
|---|---|---|
| inter-member penetration (undeclared) | 1.5 / 3 cm | capsule fit error is about 1 cm; at 3 cm a limb visibly sinks |
| declared contact too deep | 3 / 5 cm | cheeks, hair, sleeves and flesh compress on purpose |
| self, non-adjacent | 2.2 / 4 cm | |
| thigh vs thigh | 3.5 / 6 cm | thighs touch at rest |
| own arm vs own torso | 4 / 6.5 cm | twin torso capsules overestimate the flanks, and the vest compresses (bench: 0 false positives) |
| finger vs finger | 0.6 / 1.2 cm | |
| hair joint inside partner | 2 / 4 cm (contact tolerance when a head contact is declared) | |
| foot sink / float (stance) / slide | 1/2.5, 1.5/3, 1.5/4 cm | slide is measured at the better of heel or ball, so pivots are allowed |
| limb in step | 2 cm (foot), 1.2 cm (leg); block at 2x + 1 cm | |
| elbow flex | -3..150 / -10..158 deg | hyperextension is blocking from -10 |
| forearm roll (thumb-forward neutral) | -100..175 / -140..195 | pronation of about 90 is normal (palm back) |
| wrist twist / flex / deviation | ±30/±50, -70..75/-85..90, -32..22/-45..35 | |
| knee flex | -3..150 / -10..158 | |
| shoulder behind / twist | 40/55, ±95/±125 | |
| neck yaw / pitch / roll | ±75/±90, -50..60/-65..75, ±38/±50 | |
| spine yaw / pitch / roll | ±55/±70, -35..50/-50..70, ±30/±42 | |
| fingers flex / dev / twist | -18..105/-35..120, ±22/±35, ±18/±35 | |
| bone angular velocity | 24 / 45 deg per frame | cuts are exempt |
| contact target error | per primitive (3–5 cm); block at 2x + 1 cm | |

Limits (the guard never claims zero visible penetration):
- Capsules approximate skin. Loose cloth (skirts, puffed sleeves) is left out of limb capsules; it is covered by
  spring colliders (hair/skirt vs partner capsules) and by inspecting stills. A hand resting on a skirt can still
  clip the cloth mesh.
- The torso is two capsules (left/right) per slab, so the flanks are generous. Only the arm-on-flank class has
  a wider tolerance.
- Joint ranges are generic young-adult ranges, measured from the VRM normalized rest frame (character frame),
  not world Euler angles.
- The thresholds were calibrated on SEOL/BOMI/HAEON/YUL in academy, stage, cyber and casual outfits. Re-run
  `scripts/motion_bench.mjs` after any change, and record the change here.
