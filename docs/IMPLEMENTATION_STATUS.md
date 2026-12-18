# Implementation Status (audit as of 2026-12-02, ~01:00 UTC; v6 + Attention v1)

Legend: **V** = implemented and visually verified in rendered frames · **I** = implemented, not visually verified · **P** = partial · **N** = not implemented · **B** = known bug / regression.
Evidence paths are under `output/01-backpropagation/` and `output/02-attention/` (not in git; see backup).

| Area | Status | Where | Evidence / notes |
|---|---|---|---|
| Audio analysis (BPM, beats, energy, vocal activity) | V | `src/audio/analyze.py` | beats.json; drops line up with the visual flashes in the renders |
| Forced lyric alignment + QC | V (line level) | `src/audio/align.py`, `qc_alignment.py` | 42/43 lines pass automatic checks; line 41 low confidence; 3 unlisted sung regions |
| Musical event timeline | V | `events.py`, `songs/.../events.json` | pause at 43.7 and drops at 45.45 / 108.74 drive the freeze and flash shots |
| Alignment review tool | I | `tools/alignment_review.html` | not opened in a browser this session |
| Bilingual subtitles (original + English, no box) | V | `hud.js drawSubtitle`, `captions/build.py` | stills t4–t8 show the original lyric on top; SRTs regenerated |
| Typography / title (no `·`, elegant exit) | V (still) | `hud.js drawTitle/drawTag` | stacked STEM POP / BACKPROPAGATION / 역전파, blur-sharpen in, scale+blur dissolve out; separators removed from panels/labels (math `·` kept) |
| Character roster + per-song cast | I | `assets/cast.json`, `songs/.../cast.json` | only the female duo is exercised; male members untested |
| Cast: SEOL + BOMI via storyboard roles (`roles` in song cast.json) | V (smoke renders) | `main.js` init, `songs/*/cast.json` | BOMI plays `hana`, SEOL plays `shino`; storyboards unchanged. Smoke full render 44–48 s and two portrait shorts show both idols (`output/characters/wardrobe/smoke_*.jpg`). |
| Wardrobe: SEOL/BOMI preset outfits (stage_dress, cyber_suit) with sparkle, head swap onto stock VRoid outfits | V (stills) | `tools/idolforge/wardrobe.py`, `scripts/build_wardrobe.sh` | turnarounds `output/characters/wardrobe/seol_bomi_turnaround.jpg`. Face, morphs, hair and eyes come from the v3 models; height kept. Byte-deterministic rebuild. HANA/SHINO untouched. Not watched at normal speed. |
| Wardrobe changes on cuts (song cast.json `wardrobe`) | V (stills), I (motion) | `main.js dressAt/wardrobePlan`, `character.js` swap reset | Backpropagation 45.45 / 122.88 s, Attention 45.88 / 96.28 s; frames before/after the cuts show a clean swap (45.30/45.50, 122.70/123.00). Spring/face reset on swap is in code; the first frames after a swap haven't been inspected at full frame rate. |
| Safety shorts (underwear removed at source) | V | `character.js addSafetyShorts` | debug render (green zone) confirms placement on both models; navy shorts visible in normal renders |
| Camera floor / respectful framing | V | `main.js shotCamera`, storyboard finalizer | coverage scan: 285 frames out of 2118 scanned (every 2nd frame) show the shorts crotch zone, mostly 1–30 px at 640×360; **underwear texels = 0** |
| Spring reset on teleport | I | `character.js apply` | logic in place; skirt-whip frames after cuts not separately re-inspected |
| Hinge-constrained IK | V | `character.js solve2/hingeData` | inspection sheets `qa/inspect/sheet_A_front/side.jpg` (one signature cycle every 0.25 s): no reversed elbows |
| Shoulder range limit / whole-body turning | V (signature), P (other moves) | `character.js apply`, `choreo.js turnToward` | full-song QA: shoulderBehind 732 → 129 arm-frames; remaining flags mostly in groove8 (60) and point (54) before the last tweak (not re-scanned) |
| Signature move (backprop8 / backwave8) | V | `choreo.js ROUTINES` | front + side sheets |
| Gradient orb passing | V | `storyboard.orbs`, `main.js` orb | stills t6/t8 show the orb passing between members |
| Partner interaction (gaze, mirror, call and response) | P | `look`, auto-gaze, `pair()` | gaze-to-singer implemented; eye contact not verified in close-ups frame by frame |
| Acting moves (think/eureka/confused/determined/fistpump/wobble) | I | `choreo.js MOVES` | appear in stills (eureka, wobble), not every instance reviewed |
| Teacher/presenter scenes | V | `TEACH()`, `MOVES.teach`, insert teach layout | stills show SHINO/HANA pointing at the neuron, loss, chain-rule, lr and overfit boards |
| Slide (peek, arc-length, lean, recover) | V | `choreo.js` slide/peek | stills t7/t8: performers on the surface along the GD path |
| Layered environment | V | `env.js` | stills t6–t8; near-lens hiding; NaN shader fixes |
| Multiple sets (black/neon/pink/white/holo/valley) | V (stills) | storyboard `SETS`, `main.js` set system, `env.js` layer toggles | stills s9: each set rendered; black-stage beam haze fixed after review |
| Action-driven FX (footsteps, trails, glints, signal transfer, accents) | V (footsteps, orb), I (trails/accents) | `fx.js` | ripples visible under steps |
| Spin ribbons, landing shockwave, reach-attract particles | N | n/a | planned |
| **v6 face rig (no hard wink)** | V (stills + 15 fps motion strips) | `face.js`, `character.js` | `qa/faces_v6.jpg` (22 faces × 2 members), `qa/motion_end_v6.jpg` (ending fairy 137.6–140 s at 15 fps), `qa/motion_mid_v6.jpg` (73.8 s old wink spot, 32.7 s error, 118.6 s growth). Root cause of the creepy wink: Joy (eyes already arced) + Blink_L stacked past closed. Now: eyelid budget, max 0.3 L/R difference, blinks fill only what a smile leaves open, EyeExtra (dark ">_<") off. Both winks replaced (`playful`, `bright`). Not watched at normal speed by the agent. |
| Named faces + face timelines + per-move defaults | V (stills), I (every instance) | `face.js FACES`, `choreo.js DEFAULT_FACE`, storyboards | ~70 segments re-cast with faces in Backpropagation; all segments in Attention |
| New acting moves (shy, flustered, proud, relief, amazed, curious, recover, react, balance) | V (stills) | `choreo.js MOVES` | recover after slide 1 (58.4 s), flustered at the leaps (77 s), curious/aha in teaching beats |
| Set dressing: classroom, lab, garden, stage, pink, white, valley flowers | V (stills + full_v6 contact sheet) | `props.js`, storyboard `SETS` anchors | `stills/sheet_v6a/b/c.jpg`, `contact-sheet-v6.jpg` |
| Spectacle escalation (blooms, tower wave, constellations, fireworks, heart shell, willows) | V (stills) | `spectacle.js`, `env.js`, storyboard `spectacle` | climax wash-out found in full_v6 contact sheet (130.8–134.3 s) → fireworks dimmed (×1.7, climax willows amt 0.55), re-checked `qa/climax.jpg`; mild glow remains at 134 s from the gold network payoff |
| Attention song pipeline (analysis, alignment, retime, cues, events, cast) | V | `songs/02-attention/*`, `captions/build.py retime` | lines 38–40 retimed from vocal energy + free transcription (needs owner review) |
| Attention math + panels + token world | V (stills) | `attn.js`, `hud_attn.js`, `tokenworld.js` | `output/02-attention/stills/sheet_p1.jpg`; numbers checked in node (it→cat 0.92, LN mean 0 var 1, P(tired) 0.60) |
| Attention hook `attn8` | V (front sheet), P (side occluded) | `choreo.js ROUTINES.attn8` | `output/02-attention/qa/attn8_front/side.jpg`; QA shoulder flags 21 arm-frames (limiter active, no visible reversal) |
| Pointing highlights a network layer | N | n/a | only hand-proximity node glow exists |
| Music-reactive env (pause freeze, drop burst, build) | I | `main.js envClock`, bokeh burst | not separately inspected |
| Portrait layout | V (stills) | `hud.js`, `shotCamera` portrait rules | sheet_p1 (older build); needs a re-check with the new build |
| Highlights selection | V | `src/highlights.py` | 44.98–74.92 (chorus) and 74.54–105.42 (concept) |
| Full 1080p MV with current fixes | V (contact sheet, scans) | `scripts/render_full.sh` | `output/01-backpropagation/full_v6.mp4`, `output/02-attention/full_v1.mp4` (see evidence log). Normal-speed playback, motion feel and A/V sync not verified by the agent. |
| Shorts 1080×1920 | N | `scripts/render_shorts.sh` | script ready, not run on the current build |
| 강화학습 (RL) world: Reward City sets (station/corridor/checkpoint/meter, lesson grid with value floor, policy arrows, stairs, hidden route, rooftop, Reward Vault) | V (stills + 640×360 preview) | `props_rl.js`, `rlmath.js`, `songworld.js` hook | `output/00-reinforcementlearning/qa/preview_v2/contact.jpg`, `stills/v1…v5`. Floor values/arrows from value iteration (γ = 0.9) |
| RL teaching boards (loop, policy, return, γ, V, Q, Bellman, ε-greedy, delayed reward) | V (stills, numbers) | `hud_rl.js` | every number from `rlmath.js` (checked in node: 10/9/8.1/7.29, G_B = 7.1, 1 + 0.9×8 = 8.2); the Q and Bellman cards are labelled "example" |
| RL routines `rlexplore8` / `rlreturn8` | V (front/side sheets), P (limiter) | `choreo.js ROUTINES` | full-song QA shoulderBehind 214 → 25 after the forward-hip / forward-branch keys; max elbow flex 141° |
| RL storyboard v1 (RL-01…30, 38 shots, ~71 % bust/waist, 4 members, wardrobe casual → academy 13.886 → stage/cyber_suit 33.506) | V (preview contact sheet), I (normal-speed playback) | `src/storyboard/reinforcementlearning.py` | `output/00-reinforcementlearning/preview_v2.mp4` (640×360, original audio stream muxed, source sha256 unchanged). Final 1080p and Shorts: not rendered (waiting for owner review) |
| Reproducibility scripts | V (Linux/L40S) | `scripts/*.sh` | `doctor.sh` passes on this machine; fresh-machine run not tested |

| Render quality profiles (`hq`: MSAA 8, alpha-to-coverage on MASK hair/cloth, aniso 8, bloom at 1080p-equivalent size; `hq_face`; `legacy`) | V (frames) | `main.js QUALITY/applyQuality`, `render.mjs --quality` | `output/quality-audit/cmp_1080_profiles_f57.png`, `cmp_1440_aa_eye_2x.png`: stair-steps on hair tips gone, look unchanged (hq). hq_face changes skin warmth: owner decision |
| SEOL final look promoted (HairSet 024, green jewel irises; owner-confirmed 2026-12-09) | V (stills) | `assets/characters/seol/*` from release `seol-final-candidate-20261209`, `cast.json`, README | in-scene close-up `output/quality-audit/seol_check/still_52.00.png` and studio portrait/lookbook show green irises in all 4 outfits; checksums verify |
| Native 4K production (3840×2160 / 2160×3840, CRF 14) replaces the 1440p default (owner: best quality even if slow) | I (4K landscape test window rendered; 4K vertical smoke below) | `render_full.sh`, `render_shorts.sh`, `publishing/media.py` | 2160p hq_face test render 1.0 fps |
| 1440p production (2560×1440 / 1440×2560), CRF 15 slow tune animation, BT.709 matrix + tags | V (4.2 s smoke via wrappers) | `render_full.sh`, `render_shorts.sh`, `render.mjs`, `publishing/media.py` | qa1440.mp4 / qa-smoke.mp4 ffprobe: bt709 tags, 17.8/18.0 Mbps, pass `verify_video`; no full MV rendered at 1440p yet |

## Known bugs
- **Coverage scan metric and cyber_suit:** the suit's shorts are painted on the body skin, so `--debugShorts` paints its visible shorts green, and every frontal shot counts as "shorts visible" (e.g. Backpropagation 919 flagged frames in the cyber phase). In normal renders these are opaque black bike shorts. Review cyber_suit frames visually instead of reading the count. A future fix: limit the debug band to the crotch and inner-thigh triangles.
- `full_v2.mp4`: an old build containing the P0 issues. It must be re-rendered.
- The coverage scan still finds frames where the (opaque) shorts crotch zone is visible, mostly from SHINO's short skirt in wide stances. No underwear is visible since it was removed from the texture. *(Superseded 2026-12-02: SHINO now wears the knee-length stage_dress or the cyber_suit, and the dress-phase counts dropped. See Evidence log → Wardrobe.)*
- `armLimited` counts are high (the limiter actively clamps). Poses are clamped, not authored to be in range.

## Evidence log
### Differentiate Me (04-differenciate) revived, verified and PUBLISHED (2026-12-17, owner: "upload youtube shortses and horizontal video")
- Fresh-machine restore: `SKIP_SYSTEM=1 scripts/setup.sh`, `scripts/download_assets.sh`, `scripts/restore_release.sh` (checksums OK), then `output/04-differenciate/cues.json` rebuilt with `src/captions/build.py` (the regenerated SRTs are byte-identical to the committed ones).
- Final-version check (V): 4K stills from this branch at 5, 16.9, 23.5, 30.9, 31.3, 32.4, 33.4, 36.9, 45, 47.9, 50, 51.5, 55, 58.3 vs the same frames of the released landscape master: 35–46 dB PSNR, identical poses (residual = encode noise + spring bones). The released master is the round-4 build. 1:1 crops: hug hands (BOMI's front hand follows the forearm), palms at 36.9, the Δ signs (BOMI 16.9, SEOL 18.3; owner: "delta hands are all fine"; from the side SEOL's index tips are offset in depth, never visible in the cut), the 23 s reach (cut before contact, no pass-through). 47.9: the dark patch under BOMI's hem is the dress lining; `--debugShorts` shows no green.
- New renders (V): `output/04-differenciate/differentiate-{full,tangent}.mp4` at 2160×3840 (60.000 s, 1800 frames; 17.867 s, 536 frames), contact sheets checked: cards below the header, hug and palms clean at 1:1. Uploaded to the private release as 04-differenciate-vertical-2160x3840.mp4 and 04-differenciate-short-tangent-2160x3840.mp4 (remote sha256 verified).
- Published PUBLIC via branch `upload/differentiate-20261217` (`publish-now`; captions ko/en, reviewed thumbnails): MV https://youtu.be/JdFZnWpH10g; Shorts hook https://youtu.be/dq_Uixlmq_0, definition https://youtu.be/WBtwNk2PRuk, tangent https://youtu.be/47VPktAcZGw, full vertical https://youtu.be/Onn5kO5Esi8. The first `publish-now` of three Shorts failed with "YouTube did not confirm the planned public reissue" (status read too soon); a rerun made each public without re-uploading.
- Thumbnail note: in wide stage-dress shots (e.g. 45.7 s) the dresses' black under-shorts show below the hem; avoid those frames for thumbnails.
- Still open: handoff item 3 (re-make the thumbnails/4K stills in the private release from the new build).

### Differentiate Me (04-differenciate) owner notes round 3 + HANDOFF (2026-12-17, branch production/differentiate-me)
Owner notes implemented (verified on 960×540 / 400×300 stills from the current storyboard unless noted):
- "기울기는 0" (36.2–37.4): palms pressed with the fingers up at chest height (`handTo fingers: 'up'`, clasp `fingers`) (V).
- Hug: SEOL is held quietly, arms relaxed at her sides, and the head nestles into BOMI's cheek (`held arms: 'down'`, `nestle`). BOMI's outer palm lies on the front of SEOL's waist; her inner hand goes round SEOL's back with the palm flat (clasp). Nothing passes through a body from any side (V). QA: 0 shoulder flags for hug (an intermediate version flagged 99; see below).
- First "Differentiate me, 순간의 변화율" (12.24–16.28): the old bust showed only the back of SEOL's head. Now both stand side by side facing the lens, looking up at the definition card, which floats large in the centre (`inst` side c, scale 1.7). On "순간의 변화율" a closer two-shot as they turn to each other. Verified landscape and vertical (the card sits under the Shorts header) (V).
- Average-rate blackboard (16.28–18.36): both make a Δ with their hands (new move `delta`: index tips touch on top, thumbs below, palms out; HS.tri) (V).
- 42 s tangent stage: the converging gold rings are removed; the set is recoloured from pink/purple to midnight teal (moods dv_stage/dv_ridge, stage props, ridge material). The math colours are kept (V).
- 47 s lying on the graph paper: the hands creep to an almost-touch (fingertips ~3.7 cm apart, measured) and the scene ends there; no pass-through (V).
- No footstep ripple rings in this song (storyboard `stepRipples: false`) (V).
- Frame jumps: on a shot's first frame, posing now runs twice (a near-zero-dt pass first) so moves aimed at the partner do not use her previous-frame bones (48.7 showed a half-turned frame after the lying scene). Lying↔standing never blends. The final-stage curve fades out in 0.03 s on its hard cut (its fading glow dimmed the hair rim 0.3 s early, 52.37).
- QA rule learned: putting BOMI's inner hug hand in the middle of SEOL's back (directly below BOMI's shoulder) folds her elbow behind the torso (shoulderBehind ~99). Keep it round to SEOL's far side (`away * 0.12`).
Checks: math 28/28. Q1 scans unchanged: landscape 30.27 3 px; vertical 30.27 2 px, 57.4 19 px (inspected earlier: nothing visible).
- Round 4 (owner, late 2026-12-17): BOMI's front hug hand no longer forced flat on SEOL's belly (the clasp bent the wrist sharply; it now follows the forearm, while the inner hand keeps a 0.6 clasp toward SEOL's back), and SEOL's eyes go to BOMI in the hug close-ups (look 'bomi'). Close-ups at 32.4 and the CU shots at 31.3/32.4/33.4 checked (V).
- 4K landscape: because of the round-4 fix, chunk 1 (20–40 s) was re-rendered separately into output/04-differenciate/chunk1_fix/ and joined with chunks 0 and 2 from chunks_full_3840x2160_7185c8dfc8 (those are bit-identical in content: the fix only affects 30.26–33.88). If the server went down before the upload, just rerun scripts/render_full.sh.
- UPLOADED 2026-12-17 ~04:55 EST to the private release differentiate-20261217 (verified sha256): 04-differenciate-full-3840x2160.mp4, the FINAL landscape master (chunks 0 and 2 from chunks_full_3840x2160_7185c8dfc8 plus the hug-fixed chunk 1, joined -c copy; seams at 20/40 s and the hug frames checked (V)); 04-differenciate-short-definition-2160x3840.mp4 (4K Short "평균 변화율에서 미분계수로", contact sheet checked: cards below the header (V)). Also uploaded ~05:05: 04-differenciate-short-hook-2160x3840.mp4 (4K Short "두 점이 가까워지면 보이는 기울기", contact sheet checked (V)).
OPEN (next agent):
1. DONE (V): the full-song frame-jump scan after the two-pass posing fix shows only the accepted 23.13 touch-flash spike (48.7 fixed). QA shoulderByMove: lieReach 195 (the lying arm on the floor, side-view stills fine) and handTo 1 (a single frame, not inspected).
2. The 4K landscape render was started at 2026-12-17 ~04:10 from commit 9913991+ (the server was shutting down within the hour; check output/04-differenciate/full.mp4 and render_4k.log, and whether it was uploaded). Render the 4K masters: `scripts/render_full.sh 04-differenciate 3840 2160 full`, then `scripts/render_shorts.sh 04-differenciate 2160 3840`. Each takes about 35 min plus ~1 h at 1 fps. Verify them: ffprobe, a contact sheet, 1:1 crops of faces and hands. Then replace the assets in the private release `differentiate-20261217` (scripts/push_artifact.sh, kind file, group media; the landscape asset name is 04-differenciate-full-3840x2160.mp4) and commit scripts/release_manifest.tsv. The current release assets are the OLD build (before rounds 3 and 4).
2b. VERTICAL 4K SET (still to do: full vertical + tangent Short; hook and definition are done) (owner 2026-12-17: render in 4K and upload; do NOT ship a lower-resolution interim). Steps:
   - `export PATH=$PWD/.tools/node/bin:$PATH && scripts/render_shorts.sh 04-differenciate 2160 3840` (~1–1.5 h at 1 fps). It writes output/04-differenciate/differentiate-{full,hook,definition,tangent}.mp4 from songs/04-differenciate/highlights.json: the full song, plus three meaning-unit Shorts (opening hook 0–16.28 "두 점이 가까워지면 보이는 기울기"; definition 12.24–26.68 "평균 변화율에서 미분계수로"; final hook/tangent 37.38–55.22 "할선에서 접선으로").
   - Verify each: ffprobe 2160×3840 at 30 fps; contact sheet; the math cards sit BELOW the burned-in header (main.js topMin 0.128); the first chorus formula card is centred and readable; 1:1 crops of faces and of the hands at 16.9 (Δ), 36.9, 47.9, 55.
   - Upload to the private release differentiate-20261217 with `scripts/push_artifact.sh differentiate-20261217 file media "<desc>" <file>`, using descriptive names via symlinks (as for sincos): 04-differenciate-vertical-2160x3840.mp4 (full), 04-differenciate-short-hook-2160x3840.mp4, 04-differenciate-short-definition-2160x3840.mp4, 04-differenciate-short-tangent-2160x3840.mp4. Then commit scripts/release_manifest.tsv and push.
3. Re-make the thumbnails and 4K stills from the new build (scripts/make_thumbs_deriv.py; the stills times are in the evidence entries below); 31.50 (hug) and 46.75 changed.

### Differentiate Me (04-differenciate) hand holds and hug hands (2026-12-17, owner: "손 잡을 때 손이 겹쳐서 이상해보여", "백허그할 때 손이 뚫는 이슈", "vertical 버전도")
- Clasp: character.js `clasp` turns the hand so its palm faces a world direction. handTo wrists stop a palm's thickness from the meeting point with the palms facing each other; `tip` makes the stairs a fingertip touch; the classroom uses `gap` 0.008. Close-ups of every hold (23.25–23.9, 36.9, 50.0, 51.5, 55.0, 58.3) show palms pressed or fingertips touching, with no fingers through hands (V).
- Hug: BOMI's palm lies on the near front of SEOL's waist, and her forearm curves round the flank. SEOL's right hand rests on and strokes BOMI's forearm from outside, and her free hand goes to her chest (reaching across pushed her own forearm through her body). Checked at 30.5, 30.9, 31.3, 32.4 and 33.4 from both sides and in the real shots: nothing through a body (V).
- Line 15 last segment spacing 0.19 → 0.215 (the dresses overlapped). Touch and merge flashes get a 0.1 s attack.
- Re-checks: math 28/28; frame-jump scan clean except the (now ramped) touch flash; Q1 unchanged (landscape 30.27 3 px; vertical 30.27 2 px, 57.4 19 px); QA shoulderBehind 168, all lieReach.
- 4K landscape and vertical masters: rendering (commit 41bce19).

### Differentiate Me (04-differenciate) broken frames and the hug arm (2026-12-17, owner: "프레임이 깨지는 부분", "백허그할 때 보미 팔이 설이를 뚫고 나옴")
- Method: frame-to-frame mean difference over the whole master (192×108 grey), with spikes away from storyboard cuts flagged; each flagged frame was inspected.
- Causes found and fixed:
  - main.js: the camera was aimed using the previous frame's poses, so the first frame after a cut framed the old positions. It is now re-framed after posing on a shot's first frames (shared code, affects every song).
  - fx.js: hand-trail history survived teleports, so a cyan streak ran from the old hand position to the new one after cuts. It is now dropped on any jump over 0.35 m (shared).
  - Bloom: the stock 0.01 knee made the fading-in garden curve pop its whole glow on in one frame (34.2). There is now a storyboard `bloomKnee` (0.2 for this song only), and the curve's beat flash is smaller (1.3+0.4bp → 1.3+0.1bp).
  - deriv.py: a mood change that lands on a cut into another set is now hard (fade 0).
- After the fixes: the only non-cut spike left is 23.17, the designed flash when the two points (their hands) meet (V, 960×540 full render).
- Hug: choreo `hug` gains `wrap: 'side'`. The outer arm goes round her near flank to her belly, and the inner arm stays behind her back to the far hip (it previously came out through SEOL's torso). Checked from the top, front, back, both sides, and across 30.6–33.7 (V). Q1 scans unchanged: landscape 30.27 3 px, vertical 30.27 2 px and 57.4 19 px; the debug still at 30.27 shows nothing visible (V). Math 28/28.

### Differentiate Me (04-differenciate) owner notes round 2 (2026-12-17, branch production/differentiate-me)
- Implemented (table: docs/DIFFERENTIATE_DIRECTION.md, round 2): graph-paper opening (`dv_paper`), line 14 lying on graph paper (lie pose in character.js, `lieReach`, lying-aware camera clamp in main.js), line 15 gradual near-kiss, classroom near-kiss ending, tighter chain-rule hug with `nuzzle` / `stroke` (fixes SEOL's head shadow on BOMI's face), darker longer average-rate board, darker ridge scene.
- Stills (V): landscape 960×540 of every changed scene, vertical 540×960 at 12 times; face-visibility fixes verified (BOMI's bob hides her face in full profile: she is kept three-quarter). Side view of the lying pose: arms along the floor, nothing through the floor (V).
- QA counter: `shoulderBehind` 168, all in `lieReach` (the counter measures in the standing frame, where "toward the floor" counts as behind the torso; side-view stills show the arms lying on the floor, anatomically fine). maxElbowFlex 131.
- Q1: full scans landscape 1 frame (30.27, 3 px), vertical 2 (30.27, 3 px; 57.4, 19 px, first frame of the ending, level camera, nothing readable); 45.0–52.5 per-frame rescan 0 / 0 after the final lying layout.
- Math 28/28. 4K masters: rendering.

### Differentiate Me (04-differenciate) v2 owner notes (2026-12-16, branch production/differentiate-me; SEOL + BOMI)
- Seven owner notes implemented (table in docs/DIFFERENTIATE_DIRECTION.md §owner notes v2): romance pass, 45° `slope` arm poses on "기울기", product-rule front/back cuts, chain-rule back hug (`hug`/`held`), walkable function ridge with the changing hand-line slope (`reachTo`, ground `ridge`), sunset classroom set with a live chalkboard (`dv_class`), `academy` uniform, clean winks (`wink`/`winkL`, Close_L/R only) + `flirt`/`giggle`.
- Stills (V): landscape 1280×720 / 1920×1080 at 26 times (qa/v7) plus fix rounds; portrait 720×1280 at 14 times (qa/v9p). Winks checked on a frontal inspection camera: one eye closes cleanly, the other stays open (V). The first wink close-ups were shot from the inside angle, so the open eye was hidden behind the partner; re-angled to az ±40 (V).
- Q1: full scans in both aspects after v2 (7 frames each): 13.6 (2 px, level camera), 30.27 (10–14 px, uniform hem on the first hug frame, level camera): accepted, nothing readable. 42.1–43.6 (up to 181 px) on the ridge walk: the stair-lift step plus a side-on walk raised BOMI's skirt; fixed (normal steps, three-quarter walk); per-frame rescan of 41.2–44.2 in both aspects: 0 frames (V).
- QA line: maxElbowFlex 124, shoulderBehind 0.
- Math: `check_deriv_math.py` 28/28.
- 4K masters: rendering (render_full.sh / render_shorts.sh).
### 삼각함수 "UP & DOWN" (04-sincos) v2 owner notes (2026-12-16, branch production/sincos-updown)
- **Study-first cards (owner note 1):** every math card has `fit: "center"`. `drawTrigCards` scales it to a centred box (landscape 70% W × 60% H, portrait 92% W × 42% H, at most 2.4×/2.6×) above the subtitle band, with a darker glass background (0.84). The sin²+cos²=1 board (`center: true` insert) is enlarged and centred, without background blur. Cards may cover the members by owner direction. Stills (V): landscape 1920×1080 at 1.5/4.5/7.5/10.5/12.3/15/17.5/18.8/21/24/26.5/30/33/35.5; portrait 1080×1920 at 12 of those times. Every card is centred and legible, and none overlaps the subtitles.
- **Notation subtitles (owner note 2):** `translations.json` has a per-line `display` (30°, √3, sin, ÷, ², 2로); `build.py` writes it to `ko_display` and the SRTs; `drawSubtitle` prefers `ko_display`; the English line uses the same notation. A line identical in both languages is shown once. Glyphs √ ² ° ÷ render in Pretendard (V, stills). Other songs have no `display`, so they keep the verbatim lyric.
- **tan card (owner note 3, "높이 not visible on 탄젠트는 밑변 분의 높이"):** 높이 is sung at 11.32 but the card ended at 11.56 (visible ~0.2 s). The tan card is now held to 12.16 and the recap trio moved to 12.2–12.92. Stills at 11.4/11.8/12.1/12.5 (V).
- **Masters:** `full.mp4` / `vertical.mp4` in `output/04-sincos/` are still v1 (pre-notes). They must be re-rendered before release.

### 삼각함수 "UP & DOWN" (04-sincos) v1 (2026-12-16, branch production/sincos-updown; SEOL + BOMI)
- **Restored on a fresh machine:**
  - Song inputs backed up to release song-inputs-new (audio sha256 8f9480d6…, lyrics f9bafde5…) and remotely verified.
  - Approved SEOL green-eye final and BOMI final models restored from the release, checksums OK.
- **Audio:** 37.36 s, 152 BPM. Alignment passes 12/12 lines.
- **Measured structure:**
  - Kick enters at 13.2.
  - Full stop 34.4–36.2, with "코사인은 down" a cappella.
  - Stabs at 36.3 / 36.6 / 36.9.
  - Details in `songs/04-sincos/events.json` and `docs/SINCOS_DIRECTION.md`.
- **New renderer pieces:**
  - `props_trig.js`: three sets (crystal, special-angle hall, UP & DOWN stage), hero right triangle, 3D math tiles.
  - `hud_trig.js`: canvas math typesetter and cards.
  - `choreo.js`: moves count, angleArm, trace, present, sinUp, cosDown, plus routine updown8.
  - `drawTitle` gains position/duration options.
  - `render.mjs --noSubs`.
- **Math:** `src/storyboard/check_sincos_math.py` passes 51/51 checks (`output/04-sincos/math_checklist.md`). It caught two bugs, both fixed:
  - The identity board showed decimals for an unrounded θ next to a rounded label.
  - The cos column revealed in the opposite order to SEOL's count.
- **Q1:**
  - The coverage scan found the shorts zone in the *mirror floor reflection* (an under-skirt view). Every trig set now uses a dark glossy non-mirror floor (V: stills 1.0/12.4/21.8/30.8/36.8).
  - Remaining flags: cyber_suit phase 12.94–19.58 (the known painted-shorts metric); dress phases ≤ 45 px at 1280×720.
  - The 20.5–22.2 two-shot was raised to el 12 and reframed as a waist shot after an inspection showed the shorts hem in the knee dip (V).
- **Q2:** shoulder-behind heuristic flags 4.7–5.6 (BOMI trace). Inspected with `--cam` az −40: the raised pointing arm is in front of the torso, elbow ≤ 98° (V).
- **Readability:** the hall's rose tiles were washed out on the white set and now use near-opaque ink glass (V at 1:1, 4K crop). Cards never cover faces in either aspect (V: landscape stills at every shot, portrait stills at 18 times).
- **Shot mix:** close-up 39.7%, waist 28.8%, full 25.6%, board 5.9%.
- **Deliverables** (`output/04-sincos/`):
  - 720p motion preview `preview.mp4`: watched as frame strips, not at normal speed.
  - Thumbnails ×3 and promo ×12 (V).
  - **Masters** (hq, x264 CRF 14 slow / animation, BT.709, original audio muxed with `-c copy` for video; duration 37.367 s vs audio 37.360 s; no black segments):
    - `full.mp4`: 3840×2160, 97 MB.
    - `vertical.mp4`: 2160×3840.
    - Both are backed up to the artifacts release `sincos-20261216` and verified.
  - **Checked:** contact sheets for both masters (V) and a 1:1 4K close-up of SEOL at 35.8 (lashes, iris, hair edges) (V).
  - **Vertical v1 rejected:** the cards covered faces at 9.4 / 29.6. The portrait-only (`p`) camera offsets were fixed and the vertical re-rendered. The horizontal master is unaffected: the storyboard diff touched only `p` fields.
  - **Not done:** neither master has been watched at normal speed with audio by a human.

### BOMI visual pipeline comparison (2026-12-08, branch experiment/bomi-pipeline; production untouched)
- Experiment only: no production renderer, asset or song changed. Report: `output/experiments/bomi_pipeline_comparison/REPORT.md`, machine summary `summary.json`, code `experiments/bomi_pipeline/` (`run_all.sh`).
- Variants rendered and inspected as stills + 2 fps strips (`comparison_board.jpg`, `motion_board.jpg`, `comparison_motion_ABCD.mp4`): A current Three.js look, B improved Three.js lighting/post, C Blender 5.2.5 EEVEE with a MToon port, D Blender-upgraded BOMI (portable VRM upgrade + Blender-only shading), D2 the upgraded VRM in the production Three.js renderer. E (Unreal) blocked: no Epic-linked account on this machine.
- Same baked motion/camera for all variants (Three.js production code → per-frame bone/morph/camera bake → Blender replay). Not watched at normal speed by the agent. D's warped VRM is **not** promoted to `assets/` (needs owner approval and a face-sheet check of all named faces).
- Environment incident: unattended-upgrades replaced the NVIDIA userspace libraries (580.196) under the loaded 580.178 kernel module at 09:21 UTC; GPU rendering fell back to CPU until reboot. D/D2 clip timings were measured on the CPU fallback.

### Video quality audit + 1440p (2026-12-09, branch quality-audit-1440p)
- Published masters: 1080p CRF 16 (10–12 Mbps) except Superposition (960×540 / 540×960, YouTube max 480p). YouTube 1080p AV1 ≈2 Mbps measures 36 dB PSNR vs master: the main softness source. Old encodes used the BT.601 matrix untagged (hue shift on HD players); fixed.
- Render matrix (Next Token 49.4–53.6 s, BOMI final + SEOL interim models): 1080 4.2 fps, 1440 2.2 fps, 2160 1.0 fps; renderer is CPU/readback-bound (GPU ~0%). Details and stills: `docs/QUALITY_AUDIT_1440P.md`, `output/quality-audit/` (backup release `quality-audit-20261209`).
### 강화학습 boys-only variant (2026-12-02, HAEON + YUL)
- Owner request: a version with only the boys. `songs/00-reinforcementlearning-boys/` (cast haeon + yul; wardrobe casual → academy 13.886 → stage 33.506). `audio.mp3` is a relative symlink to `../00-reinforcementlearning/audio.mp3` (same immutable file, sha256 1642aacd…; restore the RL audio first).
- Storyboard derived by `src/storyboard/duo_variant.py` from the four-member storyboard: per scene, HAEON and YUL take the roles that carry it (HAEON = explorer / the one who fails and is helped; YUL = exploiter, planner, helper). Cameras, words, rewards, gazes and sung lines are retargeted; every role switch is on a cut. Re-run it after any change to `reinforcementlearning.py`.
- **V (stills)** `output/00-reinforcementlearning-boys/stills/v1…v5`: 28 landscape timestamps. Found and fixed (affects both versions): the RETURN meter stood beside the members at the vault and its gold column plus bloom washed out faces (moved to x 4.6, z −9.5, glow lowered); the vault rings/core/door were dimmed; rl_vault mood glow 0.85 → 0.5.
- The four-member `full_v1.mp4` and Shorts were rendered **before** this vault fix (hazier finale, 40–47.5 s). Re-render pending.
- 1080p / Shorts for the boys version: not rendered yet (GPU in use by the GD re-render).

### 강화학습 (RL) v1 preview (2026-12-02, BOMI + SEOL + HAEON + YUL)
- Implemented: `props_rl.js`, `hud_rl.js`, `rlmath.js`, `reinforcementlearning.py`, routines `rlexplore8`/`rlreturn8`. Rendered from an isolated bundle (scratch root), so the shared `dist/bundle.js` used by the NT/GD 1080p chain was never rebuilt mid-render.
- **Inspected stills** (960×540, `stills/v1…v5`), with fixes: opaque corridor walls blocked shots (now rails); floor arrows inverted; the −1 door and members occluding TEACH shots; `goto` takes one step per beat, so long moves fell short (re-laid); the stair sit used the wrong reference (`sit` is measured from the ground under the root); fireworks out of frame (now placed from the camera); BOMI's eye-shading hand covered her face (replaced by a point).
- **Q1 coverage scan** (640×360, every 2nd frame, `qa/coverage_v1.json`): 174 flagged frames, 156 of them in the cyber_suit phase (painted-shorts metric, see Known bugs). The 18 pre-stage frames are the seated stair shot (25.5–26.5, ≤95 px). Inspected normal + debug at 26.0: a sliver at the skirt hem, opaque tights, high ¾ view, no low angle. The shot's elevation was then raised from 13° to 18°; not re-scanned.
- **Q2**: shoulderBehind 25 over the full song (rlexplore8 14), max elbow 141°. Side sheets `qa/explore_yul*.jpg`.
- **Faces**: HAEON/YUL v3 appear in an MV for the first time; the YUL face band was not seen at 5.0 (MED), 21.5 (TEACH) or in the 1280×720 CU at 44.7 (`qa/yulcu`); recheck in the 1080p render.
- Not verified: normal-speed playback, A/V sync by ear, 1080p, Shorts.
### Next Token + Gradient Descent v1 (2026-12-02, BOMI + SEOL only)
- Storyboards implemented: `src/storyboard/nexttoken.py` (48 shots, commit bfbe158) and `gradientdescent.py` (45 shots, 8d356d2). Scene cards are in `docs/NEXTTOKEN_DIRECTION.md` and `docs/GRADIENTDESCENT_DIRECTION.md`. Wardrobe: NT casual → academy 13.12 → cyber_suit 44.91; GD casual → academy 13.56 → stage_dress 42.19.
- **V (stills)**: landscape contact sheets at ~45 NT and ~50 GD timestamps, plus 12+12 portrait (Shorts) stills per song. Inspected and fixed: rear views (goto forceEnd), hair whipping across a face (180° turn split into 90° steps), boards covering performers (TEACH/LEFT framing plus portrait `p` overrides), the camera floor being pushed up by a distant performer (SEOL parked off-world), overexposed glow/bloom, a headless desk insert (NT 25.04, replaced), and a split stride after a teleport cut (GD 26.31, `FootPlan.cutAt`).
- **Q1 coverage scans** (960×540, every 2nd frame, `output/<song>/qa/coverage_land.json`; SongWorld terrain is hidden during the scan, while desks and props stay as real occluders): NT 204 flagged frames, of which 190 are in the cyber_suit phase (the known painted-shorts metric issue, see Known bugs; peak frames 46.6/53.0/57.87 inspected: eye-level frontal, opaque black shorts); the 6 pre-stage frames above 30 px (39.3–39.7, hand-in-hand walk in academy tights) were inspected: no upskirt angle. GD 51 flagged frames, max 116 px. Inspected: 1.4–2.1 (seated on the rock, high ¾ wide shot, ≤49 px), 24.8–25.0 (landing crouch from above, opaque tights), 26.0 (stair step). No underwear and no low or intimate-focus angle in any of them.
- **Q2 counters**: NT shoulderBehind 1 (goto), max elbow flex 131°. GD shoulderBehind 36 (point 24, idle 9), max 141°. GD point segments (SEOL 15.4/15.8/16.1, BOMI 18.6/19.0, BOMI 40.9/41.3, SEOL 41.1/50.65) inspected at relative az 0/90/200 with `--noHud --cam` (`qa` sheet in the session scratchpad): no reversed elbows, no arms forced behind the torso, no twisted wrists. The flags are the limiter clamping pointing poses.
- GD terrain relief pass (owner feedback): stills of every set inspected. The full-song scan shows 44 flagged frames, the same ones already inspected. The climb shot was re-framed and scans 0. Q2 counters are unchanged.
- Renders: NT `full_v1.mp4` (1080p) and Shorts `nt-opening.mp4` / `nt-finale.mp4` (1080×1920) are written and pass ffprobe checks. GD `full_v1.mp4` (pre-terrain) and `full_v2.mp4` (camera inside the hillside at ~9 s, found in its contact sheet) are superseded. GD-04 climb (6.76–9.74) re-shot in profile (`bomi:eyes` az 70, el 12, stride 0.3). **GD `full_v3.mp4`** (1920×1080, 1678 frames + AAC, 55.93 s) and Shorts `gd-valley.mp4` (26.31 s) / `gd-optimizers.mp4` (29.63 s) at 1080×1920 pass ffprobe checks; contact sheets of 0–25 s, 43.5–48.5 s and the gd-valley climb inspected: no buried camera, no rear or low angle. All NT and GD finals are backed up to release `renders-20261202`. Normal-speed playback and A/V sync were not verified by the agent.
### Recovery session (2026-12-02, production-20261202 branch)
- Restored and sha256-verified the private archives; `scripts/restore_release.sh` is now manifest-driven (`scripts/release_manifest.tsv`) and restores the render inputs, the SEOL/BOMI wardrobe, HAEON/YUL, the HAEON v2 hair and the new song inputs. `scripts/push_artifact.sh` uploads, re-downloads to verify, and records each asset.
- HAEON and YUL registered in `assets/cast.json`; their generator sources were recovered from the backup snapshot into `tools/idolforge/`.
- New songs: `00-GradientDescent` (renamed by the owner from `00-linearregression`; audio + lyrics; the lyrics are about gradient descent and optimizers) and `00-nexttoken` (audio + lyrics; LLM training) were backed up to release `song-inputs-new` on arrival.
- HAEON hair v2 (long soft layered bangs): studio close-ups only, see `docs/CHARACTERS.md`.
- SEOL/BOMI `academy` (Shino uniform + opaque tights) and `casual` (AvatarSample_E cottage dress) built and registered; Backprop 44-80 s coverage scan with these outfits (max 71 shorts-zone px at 640x360, opaque layers) and flagged frames inspected. Not yet used in a song storyboard.
- HAEON/YUL faces v3 + HAEON airy hair v3 (owner's second request): different base heads (YUL base, HAEON Fumiriya face transfer), 3-5x stronger sculpt, baked eye makeup. Verified on studio sheets incl. hair hidden, smile/closed/speaking, 3/4 and side, and all six outfits (`output/qa_men/faces_v3/`). Not yet in an MV render. Note: one six-model studio batch showed a faint horizontal band on YUL's face that does not reproduce in any other render (model and outfit faces are bit-identical); recheck in the MV renderer.
- (superseded by v3) HAEON/YUL faces v2 (sculpted geometry + re-derived morphs + skin/lip/liner textures): verified on studio close-ups incl. hair-hidden identity test and expression/blink/viseme checks (`output/qa_men/faces_v2/`). Not yet in an MV render. A full restore from the release manifest into a fresh checkout was tested (models byte-identical).
- Smoke test: `render.mjs --frames` on Backpropagation renders BOMI/SEOL in both outfits (WebGL ANGLE/Vulkan on the L40S).
- Not built yet: SEOL/BOMI `academy` outfits (referenced by an unapplied plan in the backup; removed from cast.json until built).

### SEOL/BOMI cast with preset wardrobe (2026-12-02)
- Restored and verified the private release archives (`render-inputs-6564d56`, `latest-design`, `design-scratch`, `project-priority`; all sha256 match). Identified SEOL (black ponytail, full bangs, blue eyes) and BOMI (light-brown C-curl bob, centre-parted bangs, brown eyes) in every saved variant (`output/characters/wardrobe/restored_variants.jpg`). The local v3 models are byte-identical to the backup and are the identity source.
- Q1 full-song scans (`--scan --debugShorts`, every 2nd frame, 640×360; `output/<song>/qa/coverage_bomi_seol.json`): Backpropagation 944 flagged frames (dress sections 42, max 31 px; cyber 902, which is the painted bike shorts, see Known bugs). Attention 772 (dress 17, max 1 px; cyber 755). Shorts painted on all 4 outfit models.
- Visual review in normal render of 30 flagged frames (one per 8 s of the cyber sections plus the top dress-section frames; `qa/wardrobe/flagged_frames_bomi_seol.jpg` in both songs): all eye-level or frontal, only opaque dark shorts, no underwear, no low or rear angles.
- QA counters unchanged: Backpropagation shoulderBehind 59, max elbow 150°. Attention 32, max 141°.
- Not verified: normal-speed playback of a full render, a full portrait render.

### Render scripts (2026-12-02)
- `render_shorts.sh`: the 2nd short was parsed from the middle of a TSV row (`4.54_video.mp4`, frames=NaN) because ffmpeg/node read stdin while the loop read the list from stdin. Reproduced with a 2-row list (ffmpeg ate the start of row 2). Fixed: list on fd 3, every subprocess `</dev/null`, `ffmpeg -nostdin`, IDs/timestamps/durations validated, cached files reused only after a packet-count check (`media_ok` in `_common.sh`; a truncated faststart file was accepted before this check was added). Tested: two consecutive shorts (540×960) rendered and verified, a rerun reused both, a truncated short was discarded and re-rendered alone, a malformed list exited 1 before rendering.
- `render_full.sh`: same stdin/verification rules, `START`/`END` for smoke tests, chunk names include the start time, and `grep` no longer aborts the script under `pipefail` when a chunk prints no matching line. Smoke test 44–48 s (2 chunks across the 45.45 s outfit change) passed twice (second run reused both chunks).
- Reported `render_full.sh: line 23: syntax error near unexpected token ')'`: not reproducible here. HEAD, origin/main and the working copy all parse under bash 5.2, `bash --posix` and dash, and a mid-run edit didn't break the old script. Both render scripts now run inside `main()`, so the file is fully parsed before execution.
- Other stdin fixes: `download_assets.sh` (manifest on fd 3), `qa_video.sh` (`-nostdin`; it read a stale `work/<song>/audio.wav` path and now uses `ensure_wav`). Render cache keys no longer hash the shell wrappers, so script fixes don't throw away valid renders.

### Wardrobe, first pass on HANA/SHINO (2026-12-02, superseded: cast is now SEOL/BOMI, HANA/SHINO keep original outfits)
- Owner direction: preset outfits instead of awkward custom costumes (bible §4.1a). Built 4 outfit models (HANA/SHINO × stage_dress/cyber_suit). Both songs now use stage_dress → cyber_suit → stage_dress.
- Q1 full-song scans (`--scan --debugShorts`, every 2nd frame, 640×360; `output/<song>/qa/coverage_wardrobe.json`): Backpropagation 946 frames (dress phases 20 + 7; previous build had 46 + 51 in the same windows, because SHINO's short uniform skirt is gone; cyber phase 919, see Known bugs). Attention 772 frames (cyber 755, dress 17). Underwear texels 0 on all 4 outfit models (742 shorts triangles each).
- Visual review of 27 flagged frames in normal render, one per 6 s of the cyber phase plus the top dress-phase frames (`qa/wardrobe/flagged_frames.jpg` in both songs; `qa/wardrobe/scan_debug_vs_normal.jpg`): all eye-level or frontal; only opaque dark shorts, no underwear, no upskirt or rear low angles.
- Studio pose safety without runtime shorts (`output/characters/wardrobe/cyber_suit_pose_safety.jpg`: step, back kick, low-angle squat): the suit's opaque shorts and bodysuit layer cover.
- QA counters unchanged in profile: Backpropagation shoulderBehind 59 (groove8 46), max elbow 150°. Attention 32, max 141°.
- Not verified: normal-speed playback of a full render with the wardrobe, portrait layout with the new outfits.

### v6 Backpropagation + Attention v1 (2026-12-02)
- Q1 coverage (`--scan --debugShorts`, every 2nd frame, 640×360): Backpropagation 209 frames with shorts-zone pixels, max 63 px (v3: 285); Attention 78 frames, max 6 px. Underwear texels 0. Grass/trees caused false positives in the first v6 scan (338 frames, max 2365 px in the garden); props are now hidden during scans and the frames were checked visually (`qa/dbg_125.80.jpg`: no shorts zone visible).
- Q2: Backpropagation shoulderBehind 59 arm-frames (groove8 46), max elbow flex 150°; Attention 50–103 flags (groove8 102, attn8 21). Same limiter-dominated profile as v5; attn8 inspected front-on.
- Bugs found in rendered output and fixed: HANA under the floor in chorus 2 (61.5 s; a zero-length beat truncated her backwave8 → guard added), fireworks off-frame (placement now uses the camera azimuth at burst time), oversized valley grass hiding the loss contours, stage arches dominating, sparkle glint too large in close-ups, Attention: peek move teleported both members to the valley path (new `balance` move), concept-only panels (all panels now use the presenter layout), walks leaving fixed cameras.

### full_v3.mp4 (commit 7f… "Director's cut pass per bible v2", rendered 21:20 UTC)
- video-director `qa_video.py` (output/01-backpropagation/qa/vd_qa_v3/): 1920x1080 @ 30 fps, 141.16 s, audio present. **No single-frame flashes.** One small pop at 48.8 s (inside the uninterrupted hook master; not yet explained). Frame 0 black = designed fade-in from black stage (flagged FAIL by the tool's thumbnail rule; owner decision). Loudness -16.1 LUFS / -4.9 dBTP = **original Suno audio, intentionally not normalized** (audio is immutable). Flat frames 140.93–141.1 s = designed fade-out.
- Multi-frame "cut clusters" found at 5.8 s and 136.3 s: visual inspection showed a top-of-head close-up and a pose pop / hand-trail smear across faces at shot starts. Root cause: held poses beginning exactly on a cut. Fixed in v4 (poses led 0.3 s before cuts; trails suppressed near the lens; eyes-anchored close-up) and verified in stills `stills/sheet_v4b.jpg`.
- Director's cut range 43.4–75.4 s: full-frame-rate coverage scan 149 frames with shorts-zone pixels, max 72 px at 640x360 (no underwear: removed at source); shoulder-behind flags 15 arm-frames (was 70).
- Motion, timing and audio sync at normal playback: **not verified by the agent** (cannot play video/audio). Pending owner review.

### v4 build (selective bloom + DOF)
- Stills `stills/sheet_v4.jpg`: performers no longer bloom; close shots have soft background bokeh. Full v4 render: in progress.

## Characters: SEOL and BOMI (2026-12-01)
- New female idols `seol` (cool, black ponytail, cobalt) and `bomi` (bright, light-brown C-curl bob, coral), built by `tools/idolforge/build_idols.py` from VRoid samples; registered in `assets/cast.json`, not yet cast in any song. Details, limitations and audition checklist: `docs/CHARACTERS.md`.
- Verified on stills only: character studio previews (turnaround, expressions through `face.js`, step/kick/squat incl. low angles) and 7 pipeline stills of Backpropagation with both idols cast (temporary audition copy, since removed). No full-length motion review yet.
- BOMI skirt tightened (user request): fit now taken from the garments underneath, so width at the hips went from ±0.20 m to ±0.15 m and depth from ±0.17 m to −0.13/+0.10 m, with very little flare. Checked on studio stills (turnaround, step, kick, low-angle kick, squat): shorts still cover underneath, no poke-through.
- Stage outfits v2, done on request: one comeback concept for both idols. Both now have black stage boots (SEOL laced flat ankle boots, BOMI heeled mid-calf), muted accents (cobalt `#4a72b4`, dusty rose `#c98089`) and panelled track tops. SEOL's trousers are tapered and pocket-free, with mirrored straps. BOMI's skirt is longer and her shorts have a costume trim. Accessories: wrist cuffs, earrings, BOMI's choker and hair clip. Also fixed a skin gap behind SEOL's collar. Verified on studio stills (turnarounds, detail close-ups, step/kick/low-angle kick/squat) only. Lookbook: https://claude.ai/artifact/PoiienJb7X4w3HimVXL2n4

## Preservation handoff
- Active and experimental character assets were archived privately, including off-repo scratchpad work. Existing visual review status is retained. Fresh-server setup and rendering remain untested.

### YouTube publishing

- Prepared the approved catalog from the private releases and the production branch's release history.
  Inspected rendered contact sheets and selected branded thumbnail frames for six MVs and nine Shorts, including the subsequently approved Backpropagation hook.
  The publishing pass uses the existing video and original audio bytes.
- Local verification covers release checksums, audiovisual decoding, both subtitle tracks and Short window
  timing, thumbnail composition, and upload recovery simulations. See [YouTube publishing](YOUTUBE_PUBLISHING.md)
  for the test results and setup. The private Next Token pilot processed successfully and both caption tracks are serving. The recovery run set the custom thumbnail on the original video. The owner then approved public scheduling.

### HAEON + YUL FINAL LOOKS in production; SEOL interim (2026-12-09)
- Owner: "yul with 027 and haeon with 020 looks good". assets/characters/{haeon,yul}/model.vrm and every outfit carry
  the final look; built by experiments/group_refine/finalize_group.py (recipes haeon_final / yul_final), run by
  scripts/build_wardrobe.sh after wardrobe_men.py, which now reads assets/characters/<id>/identity_base.vrm (pre-final).
  HAEON: VRoid HairSet 020 in his black, warm-brown jewel iris, mouth interior rebuilt (teeth fix). YUL: face rebuilt on
  VRoid Base_Male (kai) + face_sculpt "A Soft Glamour" (54/54 morphs re-derived), soft makeup, amber iris 0.9, thicker
  brows, VRoid HairSet 027 in his gold.
- SEOL: production holds interim look b (HairSet 004 ponytail + SHINO face blend 0.6 + sapphire jewel iris); owner
  reopened her (long hair, prettier face). 15 long VRoid hairstyles rendered (output/design_exploration/group_refine/final/seol_long_hair.jpg); waiting for the pick.
- Verified by inspecting rendered frames: Blender beauty stills of all 13 production files (final/production_check.jpg);
  front/three-quarter/waist-up/full-body/eye/closed-eye shots; expression shots (smile, allure, half-lid, closed,
  profile, visemes aa/ee/ou) and neutral-light fronts (final/expressions.jpg). Teeth clean in every viseme. Scalp ray test
  0 skin hits (HAEON, YUL). Finalize is deterministic (two runs byte-identical) and refuses already-final inputs.
- Bug found and fixed: face_transfer's UV-only matching scrambled the mouth interior (160/384 mouth verts share UVs);
  opt-in same_topology pairing (production default unchanged). BOMI's approved model shows mild teeth faceting from
  the same cause: NOT changed (approved asset); fix only with owner approval.
- Pre-final files: output/production_backup/group_pre_final_20261209 + private release group-refine-20261209
  (pre-final production, final production, VRoid donors, renders). Review page: claude.ai artifact 2b8bEtGfDyP5GT7J2edrxM.

### BOMI FINAL LOOK in production (2026-12-08, owner: "it is the final version of bomi")
- assets/characters/bomi/model.vrm and outfits/{stage_dress,cyber_suit,academy,casual}.vrm now carry the final look
  (V4 face + hair A = VRoid HairSet 023 in V4's hair colour); new outfit outfits/champagne_diva.vrm = the approved
  review model (cyber suit graded to champagne by recipe V4). Built by experiments/bomi_hair/finalize_bomi.py, which
  scripts/build_wardrobe.sh runs after wardrobe.py (wardrobe now reads assets/characters/bomi/identity_base.vrm = the
  pre-final identity). Pre-final files: output/production_backup/bomi_pre_final_20261208 + release
  bomi-vroid-hair-20261208 (bomi-pre-final-production-20261208.tar).
- Verified: face/hair/scalp identical to the approved model in every file (head-relative positions <= 2e-6 m,
  textures/materials bit-identical); Blender 5-view stills of identity, stage_dress, academy, casual inspected; MV
  renderer (three.js) close-ups during the song 02 dance (stage_dress + cyber_suit, 4 angles) inspected: hair holds
  shape, no face/shoulder clipping. QA line: camClamped 0, shorts present for bomi stage_dress/cyber_suit.
- Fixed during promotion: BOMI's scalp shell poked through hair A at two upper-back spots (dark diamond in the MV
  renderer) -> scalp painted in the hair's colours + head shell (scalp + skull skin, never the face) tucked 1.5 mm
  under the hair's inner surface; ray test: 0 rays reach scalp/skull in all six files. The casual outfit's larger
  donor skull also poked through the OLD bob (3970 rays, pre-existing) and is fixed by the same tuck.
- Not verified: casual/academy in the MV renderer (song 00-nexttoken lacks output/00-nexttoken/cues.json on this
  machine; unrelated to BOMI), full-length renders (not requested).

### BOMI beauty redesign + hairstyle exploration (2026-12-08, branch experiment/bomi-hairstyles)
- V4 "Champagne Diva" selected as main BOMI candidate (production model untouched). Verified on Blender renders
  (inspected): jewel2 iris, pupil 97% + darker core, closed-lid crease line removed, down-gaze iris poke-through
  fixed (iris recessed 1.2 mm), painted lower lashes removed. Boards: output/design_exploration/bomi_beauty_redesign/V4_*.jpg.
- Rejected: layered eye-makeup looks (makeup.py), crown-fill strands on the current bob (wrong side at first; owner
  then asked for entirely new hairstyles).
- Rejected by owner: procedural hair (hairgen.py H1-H4) and HairDeck GPU hair cards (hd_H1_s0..s3); flat paper
  strands, holes, low volume. Do not return to procedural hair generation.
- Professional VRoid hair fitted on V4 (owner review pending, nothing finalized): VRoid Studio 2.14.0 runs headless on
  the server (Wine 9.0 + Xvfb :77, vroid-mcp bridge v0.15.0 on 127.0.0.1:7811; setup under .tools/vroid, gitignored).
  Donor VRMs (temporary default female + hairstyle, VRM 0.x, hair cross-section on) in
  output/design_exploration/bomi_beauty_redesign/vroid_donors/: official HairSet 002/022/023/031 (VRoid guidelines:
  commercial use + modification OK) and Healthy Bob 01/02 by Bultmehr (BOOTH 7013317: personal commercial/YouTube OK,
  modification OK, no redistribution). experiments/bomi_hair/vroid_transplant.py moves only the hair mesh + spring
  chains (ops.transplant, new copy_chain filter for J_Sec_Hair* chains) and the scalp texture onto a copy of V4,
  bright milk-tea brown root->tip ombre; face/eyes/lashes/makeup/body untouched -> vh_<donor>/. 5-view Blender
  renders inspected: 023/031/002/022 clean (no scalp gaps, full volume; tiny dark speck at the upper-left rear of
  023/031 to check); Healthy Bob has a crown gap + jagged top-back edge (hairline texture not applied) - not ready.
  Spring-bone motion not yet tested. Review page https://claude.ai/artifact/Qzp13SU54Vj7tsuaez7zhn; backup release
  bomi-vroid-hair-20261208.
- APPROVED by owner 2026-12-08 ("perfect"): A in V4 baseline colour. Owner selected A (VRoid HairSet 023, vh_vroid023) and asked for a darker colour matching the eyes: amber-brown ombre
  (texture hue ~35 -> rendered hair hue 28 vs iris 30, measured on renders; roots kept well above near-black after
  the owner found earlier dark roots too dark). Verified on Blender stills (5 hair views, eye ECU, close-ups,
  waist-up, full body). Superseded the same day: owner asked for V4's baseline hair colour instead. Now
  vroid_transplant.py transfers V4's bob texture colour distribution by luminance rank (smoothed along strands,
  darkest 10% skipped, gain 1.18 for the VRoid hair's deeper self-shadow) and copies V4's bob MToon colours/shading;
  scalp likewise from V4's scalp. Rendered medians match V4 (front/side/rear hue within 2 deg, lightness within
  0.03); close-ups inspected (no grain, no dark root dashes). Not yet: spring-bone motion test, three.js MV renderer check, production promotion.
  Wavy Bob (BOOTH 2885128, old hair_presets format) not loadable via the bridge.


## SEOL HairSet 024 follow-up

Main at `ae4f010` retains HairSet 004 and sapphire irises as the interim production look. The SEOL-only follow-up uses the owner-selected HairSet 024 and the archived green-iris candidate. In the isolated follow-up worktree, the character studio rendered and we inspected 30 frames covering the main model and all four outfits, with front, three-quarter, side, full-body, blink and ee poses. Full-motion QA and approval of the complete look are pending. The private `seol-final-candidate-20261209` release stores the candidate VRMs, pinned hair donor, archive SHA-256, archive inventory and studio review sheet.

### Git Story · 05-git-story · 2026-12-17

[Direction](GIT_STORY_DIRECTION.md) · [33-shot editorial board](GIT_STORY_BOARD.md) · [Integration and preview queue](GIT_STORY_BUILD.md). Measured 43.200 s, 152 BPM. Demucs, large-v3 alignment, QC and 16 bilingual cues generated. Push onset provisional. Cast uses a blocking wardrobe. Editorial shots.json precedes renderer storyboard generation. No scenes implemented or visually verified. Motion QA, coverage scans, listening review and previews pending.

Git Story follow-up · [finale framing test](../experiments/git_story/README.md). Rendered 33.30–43.20 at 960×540, 297 frames, both streams 9.90 s. Inspected ten 1 fps samples across the five camera setups. Neighboring sleeves enter the solo edges. Idle poses, temporary outfits, stock stage and schematic HUD. No full motion gate, playback sync review or production clearance.

Git Story collaboration excerpt · 05-git-review, source 9.633–21.933. 369 frames and AAC, both streams 12.300 s. Inspected 15 samples including staged file, paired turns, remote transfer and tint resolution. Renderer recorded 56 arm limit interventions including warm-up, zero shoulder-behind or camera clamps. Remaining work includes arm transitions, continuous playback review, final sets and wardrobe, portrait and full motion QA. See experiments/git_story/README.md.

### COMMIT TO YOU · 05-git-story production · 2026-12-17

[Production treatment](COMMIT_TO_YOU.md), [conformed cut and vocal roles](COMMIT_TO_YOU_BOARD.md), [restore and tests](../productions/commit/README.md). Code pinned at bd189ab. This entry supersedes the Git Story planning/test status. The 46-shot 43.2 s full previews were rendered at 960×540 and 540×960 with the original mix. Shell and browser audit evidence in the private commit-to-you-20261217 release. Earlier fit, hand and camera tests are retained as development evidence only.

The first cyber_suit version failed the coverage check. The stage_dress replacement yielded zero visible diagnostic shorts pixels at step 1 across 1,296 frames per orientation in the 640×360 and 360×640 scans. The posed skeleton audit recorded zero camera clamps, elbow/arm limit interventions and behind-body flags. Git state and HUD draw calls were verified on all frames in scrambled order. GPU still comparisons after different seeks had full RGB mean absolute differences of 0.00067, 0.00506 and 0.00000 on the 0–255 scale at 16.99, 21.60 and 24.93 s. Minor spring and antialiasing variance remains.

Reviewed preview frame samples across both cuts, closer sequential frames at the typing, packet, reaction, merge and ending shots, and original-rate audio excerpts including the rap and tail. Subjective full-rate audiovisual playback, exact finger-skin contact and owner sign-off remain separate from those checks. No PR #6 integration or waiver. No channel changes.

[Native review masters and private download index](COMMIT_TO_YOU_DELIVERY.md) · Both 30 fps masters and all 16 segments matched private release digests. Decoded audio correlation was 0.999919 with zero measured lag at 16 kHz. Closing pair checks include landscape SEOL and YUL at 37.22 s and portrait BOMI and HAEON at 38.45 s. Owner review remains pending.
