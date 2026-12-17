# Partner-contact primitives (storyboard `interactions`)

Each entry: `{"type": T, "a": idA, "b": idB, "t0": s, "t1": s, "in": s, "out": s, ...options}`. Weight ramps
approach -> hold -> release over `in`/`out`. Targets come from both members' live bones and calibrated
(wardrobe-aware) capsules, so the same spec works for every member and outfit. Each primitive declares its
intended contact regions, which the guard then judges with contact tolerances instead of penetration tolerances.
Code: `src/web/src/motion/contact.js`.

| type | what it does | options |
|---|---|---|
| holdHands | shared clasp between the near hands: side by side, palm-back meets palm-forward; facing, mirrored hands. The anchor moves forward when hips are close. | forward, reach, sideA/sideB |
| fingertipTouch | index fingertips meet between the members, other fingers curled; elbows down and out | drop, gap |
| reach | A reaches toward B's near hand (no contact required) | sideA |
| shoulderLean | A leans on B: hip weight shift, whole-body tilt, spine, head. Temple-on-head for similar heights, head-on-shoulder when B is 10 cm or more taller. Both near hands rest in front. | target: 'shoulder', nearHands: false |
| armAroundShoulder | A's near arm over B's far shoulder blade, elbow back and up | |
| sideHug | A's hand on B's far waist from behind plus B's arm around A's shoulders, at two heights so the arms never cross | |
| backHug | A behind B, both hands crossing at B's front waist | |
| highFive | raised palms meet above the shoulders | height |
| faceToFace | close face-to-face with a minimum clearance between faces | minClear |
| eyeContact / stairGaze | gaze to the partner's eye midpoint (works across stair levels). `shy`: look, then look away, then glance back | shy, period, offset, share |

Rules: don't push partners apart to "fix" contact; the corrector leans and moves limbs only. Gaze and acting
stay restrained. For stairs use the `stairs` move (`{"move": "stairs", "surface": id, "from": k, "to": k2,
"lateral": m, "along": m}`): one tread per beat, soles kept on the tread, and 180-degree turns are done as
stepped pivots. Surfaces go in storyboard `surfaces` (stairs/box/seat/platform/slope).
Naive baselines for before/after evidence: naiveHoldHands, naiveLean, naiveHug.
