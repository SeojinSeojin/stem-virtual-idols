# Runtime map (for changing the guard itself)

`src/web/src/motion/`: `system.js` (MotionSystem: per-frame order: cut detection, pelvis fit + neck/spine soft
limits, 3 interaction passes, measure, 2 correction iterations, temporal smoothing, final solve, report),
`proxies.js` (capsule calibration from skinned rest vertices; limbs fit to skin, torso from height slabs, hair
from spring joints), `anatomy.js` (rest-frame joint metrics, LIMITS, soft-limit correctors), `collision.js`
(pair/self/hair checks, raw overlaps, correction planning, partner spring colliders), `contact.js` (primitives),
`ground.js` (surfaces, soles, feet checks, stair swing), `qa.js` (ranges/summary), `debug.js` (overlay),
`bench.js` (benchmark cases), `geom.js` (pure math, unit-tested).
Hooks in `character.js`: `pose.handWorld/poleWorld/handAim/hipShift`, planted-foot yaw (`FootPlan`). Hooks in
`choreo.js`: the `stairs` move, stair-aware swing, `setPlantYaw`. Page API: `window.STEM.motionStart/motionReport/
motionInfo/motionBench`.
