# Quality Standards and Acceptance Criteria

**M** = mandatory (blocks release). **R** = recommendation (artistic).
Every item lists: (1) what's unacceptable, (2) why, (3) expected behavior, (4) how to implement or prevent it, (5) how to verify in rendered footage.
"Verified" always means *inspected in rendered frames*, never "the code exists".

---

## Q1 (M, P0): Visible underwear / inappropriate camera angles
1. Any visible underwear in any frame, including transitions, cuts, spins, jumps, stumbles and slides. Upskirt, under-skirt or low upward angles near performers. Rear low-angle dance shots. Focus on intimate areas.
2. Inappropriate for an educational K-pop MV. The user reported it twice as a blocking bug.
3. Female members wear opaque dance safety shorts at all times. The camera never looks up from below near a performer.
4. Implementation:
   - `addSafetyShorts()` in `src/web/src/character.js` repaints every body-skin triangle between mid-thigh and the hips (from each model's own bone heights) in the base and MToon shade textures. VRoid paints underwear on the skin atlas, so this removes it at the source.
   - Camera floor in `shotCamera()` (`src/web/src/main.js`): y ≥ rootY + 1.15 within 5 m, + 0.95 within 9 m.
   - The storyboard finalizer forces el ≥ 6° on all non-face shots.
   - Skirt spring bones ×3 stiffness, and springs reset on teleport.
   - Wardrobe outfits (`tools/idolforge/wardrobe.py`): every outfit model also gets the runtime safety shorts (the QA line reports `shorts_<member>_<outfit>`). Revealing presets get a build-time opaque layer (cyber_suit: bodysuit under-layer over the chest/side/midriff cut-outs; its own opaque shorts). Outfit swaps happen only on shot cuts (the renderer refuses other times) and reset springs, so no skirt whip carries across a cut.
   - Root cause of earlier exposure: underwear lives in the body texture, low cameras, and skirts whipping on teleport cuts.
5. Verification:
   - `node scripts/render.mjs --start 0 --end <dur> --scan qa/coverage.json --debugShorts` paints the former underwear zone pure green and counts green pixels in every scanned frame.
   - Underwear texels left in the models must be 0 (they're repainted).
   - Visually inspect the frames the scan flags, and re-check after any choreography or camera change.

## Q2 (M, P0): Anatomically impossible arm bending
1. Arms forced behind a forward-facing torso, forearms bending sideways or backward, hyperextension, wrists twisted against the forearm.
2. Disturbing and unnatural. Reported twice as a blocking bug.
3. Backward pointing uses weight shift, hip/torso/shoulder/head rotation, and an arm extended in the *new* facing direction. Elbows flex only along their anatomical axis.
4. Implementation:
   - Root cause found: the old IK set the forearm with a minimal rotation (any axis) and left the upper-arm twist arbitrary.
   - Fixed by `Idol.solve2()`: a hinge-constrained solver. Hinge axes come from the rest pose (`hingeData`), the upper arm is oriented to (direction, hinge), the forearm rotates only about the hinge, and flexion is capped at 150°.
   - Torso-frame shoulder limit in `Idol.apply`.
   - `H3()` interpolates hand paths by direction and length.
   - `turnToward()` rotates the body toward point/reach targets.
   - The backward-pointing keys in `backprop8`, `backwave8`, `lookback` and the lookBack freeze were rewritten.
5. Verification:
   - The QA output (`QA:` line from render.mjs) reports `shoulderBehind`, `shoulderByMove` and `maxElbowFlexDeg`.
   - Inspection camera: `--cam '{"target":"hana:full","az":75,...}' --frames <every 0.125–0.25 s>`, viewed from the front, side and three-quarter, frame by frame through every movement and blend.

## Q3 (M): Awkward joints / robotic motion
1. Mechanical interpolation between disconnected poses, identical cloned group motion, no weight shift, stiff idle.
2. Reads as mannequins, not idols.
3. Anticipation → action → hold → follow-through. Groove layer (knee bounce, hip sway, head nod). Timing offsets between members (mirrored partner +0.06 beat). Breathing during holds.
4. `choreo.js`: `routinePose` hit easing (`sstep(0.3,1,u)`) vs flow easing, the `groove()` layer, `env3()` envelopes for acting moves, and `pair()` offsets in the storyboard.
5. Inspect consecutive frames (8 fps) of each routine. Look for pops at segment blends (0.25 s blend window).

## Q4 (M): Unconvincing sliding and foot contact
1. Floating, sinking, foot skating, walking in place, rigid upright slides, teleports mid-motion, unexplained speed changes.
2. Breaks the gradient-descent metaphor and physical believability.
3. Peek (look down, hesitate, knees bend) → slide along the actual surface (root on the terrain, accelerate and decelerate by arc length, lean into the descent, arms out for balance, foot trails) → decelerate, wobble, recover → relieved celebration.
4. `Choreo.lower()` slide branch (arc-length easing, terrain height per foot), `MOVES.peek/slide/wobble`, and the `ground` field on valley segments. Cameras: three-quarter view from inside the bowl.
5. Render the slide windows (51.5–59.3 s and 114.6–118.6 s). Check feet against the contour lines frame by frame. Confirm downhill displacement against the GD dots.

## Q5 (M): Unmotivated rear views / top-of-head shots / hands over faces
1. The camera behind performers with no story reason. Shots where only hair is visible. Hands covering the face in close-ups.
2. Wastes screen time and kills emotion.
3. Rear views only when motivated ("look back" over-the-shoulder). Face visible in close-ups.
4. Character-relative camera azimuth (`shotCamera` `azBase`), the `eyes` anchor for eye close-ups, the `wake` pose (head lifted) instead of `curl` for close-ups.
5. Contact sheet review (one frame per 2.5 s) plus spot checks of every CU/MCU shot.

## Q6 (M): Empty or artificial environments; repetitive backgrounds
1. Empty voids, a few basic primitives, the same set for most of the song, cameras inside terrain showing nothing.
2. Looks procedural and cheap; the user asked for multiple sets.
3. Layered dressing (`env.js`), set rotation by section (PRODUCTION_BIBLE §15), no empty frames.
4. `Environment` class layers. Near-lens hiding. Valley cameras must stay above the bowl rim. NaN-safe shaders (two NaN sources caused full black frames: `pow(negative)` and `atan(0,0)`).
5. `scripts/qa_video.sh` runs blackdetect, plus a contact sheet review for empty frames.

## Q7 (M): Performers dancing independently
1. Members ignoring each other, identical placement and motion.
2. The user explicitly wants group chemistry.
3. Eye contact, call and response, mirroring, passing signals, formations, reactions.
4. `look` field, the auto-gaze to the singer, `mirror`/`delay` routine params, gradient orb passes (`storyboard.orbs`), the wobble-catch interaction.
5. Review pair shots in the contact sheet. Confirm gaze direction in close-ups.

## Q8 (M): Diagrams without a presenter
1. Concept-only frames.
2. The user requires a character beside or inside every concept.
3. Teacher layout: idol on the left third pointing at the board on the right (portrait: board on top, idol below).
4. `inserts[].teach` defaults to true. `TEACH(who)` camera. `MOVES.teach` alternates pointing and presenting, with eureka before teaching.
5. Every insert window shows the presenter in frame (check the stills at insert midpoints).

## Q9 (M): Subtitle problems
1. Re-translated Korean on the top line, boxes behind text, subtitles over faces or diagrams, clipping, wrong timing.
2. User corrections. Readability.
3. Top line = original lyric; bottom = English (omitted if identical). Halo and outline, no box. Safe margins.
4. `hud.js` `drawSubtitle()`, the `captions/build.py` `ko_display`, placement per shot (`sub`).
5. Read the subtitles in stills across the song. Check the SRTs.

## Q10 (M): Generic AI-looking typography / abrupt titles
1. `·` separators, punctuation-heavy layouts, template motion, abrupt pops.
2. User feedback: "feels too AI-generated".
3. A clean stacked title with an elegant entrance and exit (scale/blur/drift dissolve).
4. `hud.js` `drawTitle()` / `drawTag()` (being revised).
5. Frame-by-frame review of the title window (0.8–5.6 s) and the tag entrances.

## Q11 (M): Effects disconnected from motion
1. Effects on random beats, effects at the root instead of the foot or hand, permanent glowing spheres on hands, abrupt disappearance.
2. The user wants a world that responds to the performers.
3. Effects from real contact times and positions, with smooth lifecycles.
4. `fx.js`: footstep events from `FootPlan.events`, trails from real hand-bone history, gesture-climax detection.
5. Slow-step through frames around foot landings and confirm the ripple origin matches the foot.

## Q12 (M): Scientific accuracy
1. Fake numbers, conflating backprop with the update step, unlabeled illustrative data, misconceptions reinforced by visuals.
2. Educational integrity.
3. Real computations. Distinct backward (magenta) vs update (gold) phases. "Illustrative" labels.
4. `nn.js`, the `scienceState()` phases, panel subtitles.
5. Review the panels and tags in stills. Check that the numbers match `nn.js` outputs.

## Q13 (M): Audio integrity
1. Modified tempo, pitch, sections, added SFX, A/V drift.
3. Original audio muxed unchanged (decoded to lossless PCM, AAC 320k).
5. `scripts/qa_video.sh`: the full duration equals the source duration within one frame. Audio stream present.

## Q14 (M, P0 for partner contact): Physical validity of bodies, contact and ground (idol-motion)
1. Bodies or limbs passing through a partner or oneself, hands inside bodies, a forearm through a head, reversed elbows, over-twisted shoulders/wrists, intersecting fingers, hair through faces, overlapping wrists posing as hand-holding, floating/sinking/skating feet, legs through stairs, eye contact that misses the eyes.
2. These break the illusion immediately, and contact scenes are where viewers look closest.
3. Partner moments use the contact primitives (shared clasp, palm-on-back hugs, weight-shift leans, gaze to the eye midpoint). Members are never pushed apart to "fix" contact. Acting stays restrained.
4. `src/web/src/motion/` (guard + library), storyboard `interactions`, `surfaces` and `"motion": {"fix": true}`; skill `.claude/skills/idol-motion`.
5. `node scripts/motion_qa.mjs --song <song>` must PASS (0 unresolved blocking ranges, NaN counts as blocking) before a 4K render; `render_full.sh`/`render_shorts.sh` enforce it for songs with a `motion` block; existing songs without one are report-only and stay that way (owner decision 2026-12-17) (waiver: owner-written `output/<song>/motion_qa/WAIVER` naming the report key). Capsules are approximate: also inspect `--stills`/`--compare` frames of every contact moment, as for Q2. Detector regression: `node scripts/motion_bench.mjs` (recall and false-positive rate on all four members).

## R1 (R): Visual richness without clutter
Density varies per set. Faces, diagrams and subtitles are always readable.

## R2 (R): Moe moments used sparingly
At most a few per section, motivated by the story.

## Regression procedure (run before claiming any visual fix)
1. Identify the root cause and the affected timestamps.
2. Render those sequences, then inspect consecutive frames (≥ 4 fps) from at least two angles, including blends and cuts.
3. Produce before/after strips (`output/<song>/qa/compare_*.jpg`).
4. For Q1: run the coverage scan. For Q2: check the QA counters. For Q2/Q4/Q14: run `scripts/motion_qa.mjs` on the song.
5. Apply the fix globally (shared routines, camera logic) and re-check the other occurrences.


## V2 review gate (supplement to Q1–Q13)

Follow PRODUCTION_BIBLE §§26–36. The following clarifications strengthen the existing release criteria; they do not mark any implementation complete.

- Q1: zero visible underwear AND zero inappropriate upskirt/intimate-focus framing, even if opaque dance shorts are present. A diagnostic scan of repainted texture zones or every second frame cannot establish the latter. Inspect all final output, including transitions, in both aspect ratios. Replace an unsuitable costume or shot rather than accepting recurring exposure.
- Q2: residual shoulder flags and frequent clamp activations require investigation. Inspect the offending moves (including non-signature routines), their blends, and the rendered final pose. Reauthor a movement that depends on frequent clamping. An anatomically plausible simpler gesture is preferred to a broken complex gesture.
- Q3/Q4/Q7: still frames alone cannot verify motion quality, sliding, weight transfer, eye-contact timing, partner response, or choreography. Inspect consecutive frames and normal-speed video; use slow motion for defects.
- Q5/Q8/Q9: assess actual shot coverage over motion extrema, not only midpoint stills. Check required landmarks, occlusion, board readability, pointing targets, and subtitles in landscape and portrait.
- Q6/Q10/Q11: review scene changes, title exit and effect lifecycles in motion. A set must differ in composition/material/light, not merely hue. Effects must originate from the relevant contact/action and not obscure the main subject.
- Q12/Q13: verify mathematical values and phase order, original audio content/timing, and actual audiovisual sync. A duration match alone does not establish audio integrity.
- For any final release, record commit, source audio hash, asset/config hashes, aspect ratio, frame rate, reviewed ranges, review method, known limitations and evidence paths. The previous full_v2.mp4 is not a passing release. Never label unreviewed footage as verified.
- Owner feedback determines creative approval. The director's proposed defaults and shot durations are guidelines, not universal numerical acceptance thresholds.
