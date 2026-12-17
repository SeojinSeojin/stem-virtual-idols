# idol-motion: physical validity for STEM POP characters

A permanent, reusable layer (not per-MV patches) that detects and, where it is safe, corrects:
- inter-character and self penetration
- impossible joints
- hair through faces and bodies
- awkward contact
- foot float, sink and slide
- feet in stairs
- gaze that misses the partner's eyes

Agents use it through the `idol-motion` skill (`.claude/skills/idol-motion/SKILL.md`, ~250 tokens; details in
`references/`). Three.js 0.170.0 and the VRM pipeline are unchanged. There are no new runtime dependencies.

## Pieces
| module | file | what |
|---|---|---|
| vrm-collision-guard | `src/web/src/motion/proxies.js`, `collision.js` | 51 capsules per member, calibrated from the skinned rest mesh (limbs from skin vertices, torso from height slabs of skin + clothing, head, nose, 15 finger capsules per hand, hair from spring joints). Inter-character and non-adjacent self checks with AABB broadphase, swept sub-samples for fast limbs, and declared-contact vs penetration classes. Partner capsules are added as three-vrm spring colliders to hair/skirt chains. |
| vrm-anatomy-guard | `anatomy.js` | Measured in VRM normalized rest frames (character frame, not world Euler): elbow hinge, hyperextension and deviation, forearm roll, wrist twist/flex/deviation, fingers, knee, hip, shoulder behind/twist, neck, spine, bone length, per-frame angular velocity. Correctors: pose-level neck/spine soft limits, bone-level wrist/finger soft limits, elbow-pole steering, and a simpler fallback gesture when a pose is unrepairable. |
| idol-partner-contact | `contact.js` | holdHands, fingertipTouch, reach, shoulderLean, armAroundShoulder, sideHug, backHug, highFive, faceToFace, eyeContact/stairGaze (shy glance schedule), with approach/hold/release, hand orientation and finger shapes, elbow poles, breathing, and targets from calibrated (wardrobe-aware) capsules. |
| idol-ground-contact | `ground.js`, `choreo.js` (`stairs` move), `character.js` | Stairs, boxes, seats, platforms, slopes. Sole calibration (heel/ball/toe), pelvis fit, stair-aware swing arcs, continuous pelvis height, soles kept on treads, planted feet keep their yaw, stepped 180° pivots. |
| idol-motion-qa | `system.js`, `qa.js`, `scripts/motion_qa.mjs` | Every frame at fps through the real pose path, no rendering. Ranges with time/frame, ids, regions, type, severity, value/tolerance, suggestion and resolved flag. JSON + jsonl + summary, debug stills, before/after strips, low-res previews. Input-hash cache. Render gate. NaN poses are blocking. |
| benchmark | `bench.js`, `scripts/motion_bench.mjs`, `tests/motion` | See below. |

Per-frame order (fix on):
1. Cut detection.
2. Pelvis fit and neck/spine soft limits.
3. Three interaction passes.
4. Measurement.
5. Two correction iterations: push limbs out along the contact normal, lean torsos/heads by half the overlap each, steer elbow poles.
6. Temporal smoothing: at most 2.5 cm or 9° of correction change per frame, so corrected limbs never snap.
7. Wrist/finger soft limits.
8. Final solve.
9. Post-measurement, which is what the report records. Anything fixed in between is recorded as `auto-fixed`, never hidden.

## Results (2026-12-17, measured; reproduce with the commands in `references/workflow.md`)
**Detector benchmark** (`scripts/motion_bench.mjs`, `output/motion_bench/summary.md`; 5 scenes: SEOL+BOMI academy,
SEOL+BOMI stage dress/cyber suit, HAEON+YUL academy, HAEON+YUL stage/casual, BOMI+HAEON casual):
- Recall **65/65** broken cases (any severity) and 64/65 at blocking severity. The one miss is
  forearm-through-head on one scene, which is flagged as a warning only (1.9 cm overlap).
- Detector false positives **0/20** static valid poses (idle with hands clear, elbow at 90°, head turned 40°,
  standing on a tread).
- **Deterministic**: every scene was run twice in fresh pages and produced identical result hashes.
- About 6 ms per static check; 25 ms/frame for the full per-frame guard with two members; a 36 s scene
  validates in about 33 s without rendering.
- Automatic correction where one exists, measured on the same cases:

| case | before | after correction |
|---|---|---|
| twisted wrist | 121° | 0 blocking |
| intersecting fingers | 35° | 22° (warning) |
| forearm through head | up to 7 cm | 0 blocking (≤ 2.9 cm) |
| hand placed inside the partner's chest | 8.6–12.5 cm | 9.3 cm, still blocking |
| torsos intersecting | 11.5–18.7 cm | unchanged: the guard never pushes partners apart |

  The last two are authoring errors that the report names, with a suggestion.
- The interaction primitives, run through the full pipeline (fix on), still leave blocking defects in 10 of
  15 runs, mostly on the male rigs (forearm against the own spine in hugs and leans, shoulder twist in the
  side hug). The library is tuned for SEOL/BOMI; this is the main open item.

**Demo scene** (`songs/90` vs `songs/91`, 1080 frames each, `scripts/motion_qa_stats.py`):

| version | frames with a blocking violation | auto-fixed frames |
|---|---|---|
| naive contacts, guard off (91) | 955 (88.4%) | – |
| contact library + guard on (90) | 179 (16.6%) | 963 |

Residual blocking in 90:
- side-hug shoulder contact depth (contactTooDeep, 88 frames)
- SEOL's shoulder twist in the side hug (61 frames)
- turn-start foot slides (56 frames)
- short finger/arm brushes (53 frames)
- 8 frames of fast arm motion

Visual evidence: `output/90-idol-motion/evidence/compare_*.jpg` (2×2: naive vs fixed, clean and capsules) and the
960×540 clean/debug/broken videos (private artifacts release `idol-motion-evidence-20261217`).

**Old songs**: the guard (fix off, report only) on 01-backpropagation found real defects. Fingertips sink into the
skirt in the idle (visible in stills), and gloves clip during a folded-arms pose at 48.85 s; an independent
agent session confirmed the glove clip from a still. The valley slide is exempt from the skating check because the feet
ride the surface on purpose. Renders of songs without a `motion` block are pixel-identical to main.

**Token efficiency.** I measured fresh `claude -p` sessions with no session persistence, capped at 60 turns and
$6. Both got the same read-only task: find hand/arm-into-body and foot-slide ranges in 01-backpropagation from
40 to 50 s, using only the checked-out tree.
- "Before" ran at main `9fd9b37`: no motion code, no skill, the original reading list.
- "After" ran on this branch.
- Both had the same external skills, assets and private `/tmp` output.

| | turns (≈ tool calls) | wall time | input tokens (cache create + read) | output tokens | cost | recall vs validator clusters |
|---|---|---|---|---|---|---|
| before | 32 | 253 s | 1.71 M | 23.7 k | $1.41 | 11/13 |
| after (idol-motion skill) | 10 | 88 s | 0.35 M | 5.2 k | $0.46 | 11/13 |

Reading the result:
- This is n = 1 per condition, so it is not a statistical claim.
- The ground truth comes from the validator itself, so the recall comparison favours "after". The before agent
  wrote its own capsule checker from scratch, reached the same recall, and independently confirmed a glove clip
  from a still.
- The saving is therefore in cost and time (≈ 80% fewer tokens, ≈ 65% less wall time), not in answer quality.
- An earlier pair on the demo scene was discarded as contaminated: the baseline recovered the QA tool from git
  history. Raw results: artifacts release.


## Known limits (honest)
- Capsules are an approximation. They never prove zero visible penetration. Loose cloth (skirts, puffed sleeves)
  is excluded from limb capsules on purpose. A hand resting on a skirt can therefore still clip the cloth mesh,
  so inspect stills of every contact moment. The authored idle in the existing choreography puts the fingertips
  inside the skirt (visible in `output/90-idol-motion/evidence/broken/`). The guard corrects that when `fix` is
  on; older songs (no `motion` block) only get a report, and by owner decision (2026-12-17) the gate is not
  applied to them.
- Mesh-level verification with three-mesh-bvh (skinned + morphed vertices on suspicious frames) was evaluated
  but not built in this pass. It is the next step for cloth-level checks.
- The primitives were tuned on SEOL/BOMI. On HAEON/YUL some outputs keep residual blocking defects, which the
  benchmark lists per primitive (e.g. side hug forearm against the own spine). They are reported, not hidden.
- The demo scene still fails the gate in a few ranges (listed in its report): walking arm swing brushing the
  skirt, a turn-start slide, and the hug's shoulder contact depth. A 4K render of it would need a fix or an owner
  waiver; the low-res evidence videos are not releases.
- Old songs: `pose.look` targets are now resolved after every skeleton is posed, which removes a one-frame
  lag in look-at for all songs (visually negligible; noted for exact reproduction of old renders).
