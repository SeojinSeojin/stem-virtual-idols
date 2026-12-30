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
### Video-to-motion pipeline, Phases 1 and 2 (2026-12-26)
- **P**: `scripts/mocap.sh`, `tools/mocap/`, `Idol.applyMotion`. Single person, fixed camera. Details, numbers and artifacts: `docs/MOTION_CAPTURE.md`.
- Inspected frames: front sheets of four reference clips (YUL), side view of two, SEOL on two. Three of four pass the gate; the burpee is rejected (hidden legs).
- Fixed the same day: skin through the hoodie shoulder in repaired clips (upper-arm twist now limited and validated; frames re-inspected on four YUL clips, front and side renders regenerated for all clips).
- Added: skirt review note (`qa.review`): lists times when a thigh is lifted more than 40 degrees on skirt models, for 1:1 inspection. Not a gate failure (skirts may sit since 2026-12-18).
- 2026-12-27 hands: swapped left/right labels, reversed thumb and doubled wrist bends fixed; checked in close-up frames of four YUL clips. Three unseen videos tried, all refused by the gate (hidden arms or legs).
- 2026-12-27 contacts: pressed palms, clasped hands and supporting hands on the floor; covered skin hidden during mocap playback. Checked in rendered frames of YUL, HAEON and SEOL.
- 2026-12-27 out of the picture: legs and hips that leave the frame take a calm standing pose instead of an invented one; checked in frames of `mudra` and two crops. SEOL's default costume retired for new work; mocap uses `v2_street_a`.
- Known remainder: knees unreliable from the side, seat and some supporting hands hover slightly, crossed fingers and hands on the body not matched, ankle skin through SEOL's `v2_street_a` boots when the foot bends far, face not reviewed close up, no Q1 scan for mocap clips.
- Production unchanged: Backpropagation stills at 40 s and 75 s byte-identical to HEAD. Not wired into storyboards.
- 2026-12-28 several people: **P**, `scripts/mocap.sh group` (`people.py`, `group.py`). One 28 s clip with four dancers: group checks pass, no pops or self-overlap left, Q1 scan 0 of 839 frames in five views. All four members still fail the single-person gate (hidden arms, misread frames), so it is for review only. New `basic` outfit for all members (`tools/idolforge/fit_basic.py`). Inspected 8 moments of the final solve against the video. Details: `docs/MOTION_CAPTURE.md` Phase 3.
### Seated skirt drape (2026-12-18)
- New `src/web/src/skirtSeat.js`, applied after `vrm.update` in the renderer (`character.js`) and in the studio preview. While a thigh is lifted forward (blend 40°→75°), it pins the thigh-hung skirt chain roots at the waist, lays the front chains on top of the thighs, lies the back chains over the seat and swings the side panels slightly out and forward. three-vrm turns matrixAutoUpdate off on spring joints, so the module calls updateMatrix() itself.
- Verified by inspecting frames: studio stills of all 18 v2 looks. Standing front poses are pixel-identical with and without the drape (AE 0 on all 18). Seated at 35° and 90°, the long dresses (SEOL soft_a/soft_b, BOMI soft_a) now sit over the lap instead of floating like a tray with the thighs through them; short skirts and trousers are unchanged. Backpropagation production stills (20/60/90/130 s) render normally.
- Follow-up: back panels now rest on the seat top (backDrop 0.9; verified at 35° and 90° on five skirt looks). Studio squat checked on six skirt looks: dresses cover the thighs better, and short skirts show opaque shorts.
- Follow-up 2: chain roots lifted clear of the thigh top (fixes thighs showing through the lap in a top-down view), back panels lie on the seat top (backDrop 0.3), and chains shorter than 0.14 m (academy pleated skirts) are skipped: the drape tore their pleats (verified identical to no-drape on academy SEOL A and BOMI B). New studio poses `kneel`, `seiza`, `floor`; checked on six skirt looks.
- Not verified: a full-song Q1 scan of a song with seated skirt shots (no song on main has seated choreography yet). Known remainder: a seat prop can meet the back of the skirt at a thin seam. The lace seen on SEOL soft_a when seated is its open-front design.
- Studio poses also had backward knees on VRM0 rigs in step/kick/walk/squat (fixed, 29715f3).
### Wardrobe v2 fix 1 (2026-12-18)
- Fixed the known issues from the first build. Restored female skin faces (the approved SEOL/BOMI rigs had them cut under their old costumes) and fixed their winding. Added a cleaned SEOL body texture (her old costume was painted on and cut out). Coverage is now alpha-aware and leaves forearms, hands and small floating bands alone. Clearance is shared across layers. Safety shorts are dropped under tight trousers (this was the "pattern" on BOMI street_b). Release `wardrobe-v2-fix1-20261218`.
- V (stills, 1:1 crops): 18 looks standing, upper body, arm reach and seated; Backpropagation production stills at 1080p, QA shows safety shorts on all six female looks tested. Remaining: skirts clip the thighs when seated (pre-existing VRoid limitation, also in the older outfits); full-song Q1 scans not run.
### Wardrobe v2 collections merged to production (2026-12-18, owner-approved)
- 18 looks from three collections (Soft Romance, Street Beat, Academy) exported from official VRoid 2.5.0 presets, fitted with `tools/idolforge/fit_wardrobe.py`, installed as `assets/characters/<m>/outfits/v2_*.vrm`, registered in `assets/cast.json`, checksummed, and backed up to the private release `wardrobe-v2-20261218` (restore verified on this server).
- V (stills): front sheet of all 18 looks (owner: "awesome", approved); Backpropagation stills at 20/33/60/90/130/150 s with v2 outfits and changes on cuts render cleanly; QA reports safety shorts on all six female looks tested.
- I: sitting, wide arm raises, low angles, full-song Q1 scans. Known issues: dark ring or gap at some wrist cuffs, missing upper-arm or ankle skin on BOMI soft_a and SEOL soft_a/b, wrong pattern on BOMI street_b trousers. See docs/CHARACTERS.md "Wardrobe v2 collections".
### HAEON redesign v2 promoted to production (2026-12-17, owner-confirmed)
- `experiments/group_refine/finalize_group.py --only haeon` now builds HAEON through `experiments/haeon_v2/build.py` candidate `V2` (HairSet 015 donor pinned as `assets/sources/haeon_hair_vroid015.vrm`). Run on the pre-final inputs: model.vrm + stage/casual/academy are "final"; `assets/checksums.sha256` updated; core archive `haeon-final-production-20261217.tar` (release haeon-redesign-v2-20261217, download re-verified).
- V (stills/clip): MV lighting stills in `00-reinforcementlearning-boys` (40.5-46.8 s, incl. the 43.5 s close-up at 1:1: clean hair edges, iris reads pink under purple light) and `00-reinforcementlearning` (3-47.5 s); 6 s clip `00-reinforcementlearning` 40-46 s at 960x540 sampled frame by frame: hair moves with the head, no breakup or clipping. QA line: camClamped 0, armLimited 0.
- README images re-rendered with the new model: members/haeon.webp and lookbook/haeon.webp (studio), members/duo_haeon_yul.webp (boys version 46.8 s, no HUD), banner.webp (four-member version 12.9 s, no HUD).
- Not verified: native 4K close-up of HAEON, a full-length render with the new look. Existing released videos keep the old look.

### HAEON redesign v2 owner pick V2 (2026-12-17)
- Owner notes this round: lashes (not brows) thinner; remove lip gloss and upper-lip shade; P3 iris; restyled hair rejected, unmodified presets only; first eye candidates indistinguishable.
- Owner pick: VRoid HairSet 015 (unmodified) + K1 eye shape (= E2) + P3 raspberry gem iris + lashes squashed to 60% (`lashes.py`, FaceEyeline band) + original brows + gloss and upper-lip tint filled with skin (`lips.py`). Candidate `V2` in experiments/haeon_v2/candidates.json.
- Inspected renders (studio light): close-up/smile/shy/three-quarter/profile/bust vs approved, stage/casual/academy front and back, group with YUL/SEOL/BOMI, 6 s motion (blink, shy, smile, head turn, visemes). No clipping or holes seen. HairSet 015 covers most of his right eye from the front (preset design) and has a small curl on top.
- Not verified: hair spring sway, MV stage lighting, native 4K close-ups. Backup: release haeon-redesign-v2-20261217, haeon-redesign-v2-pick-20261217.tar.

### HAEON redesign v2 candidates (2026-12-17, branch experiment/haeon-redesign-v2; production untouched, awaiting owner)
- Code: `experiments/haeon_v2/` (README.md). Candidates in `candidates.json`; `build.py` rebuilds approved `haeon_final`
  byte-identically, then applies hair restyle, eye geometry and gem iris. Deterministic (F1 rebuild hash-identical).
- Verified on rendered Three.js studio stills (production face rig): E2 eyes blink/close cleanly, all visemes and
  smile/shy/surprised work, no iris clipping at the studio's gaze range. Fixed: face_sculpt boundary fade pinned eye edits
  at the eye openings (eye_shape.py excludes them).
- Known defects: F1/F2 (forehead-revealing restyles of VRoid HairSet 014) show a skin notch at one temple and torn card
  tips at the part in three-quarter views; F3 is clean. Hair spring motion and MV stage lighting were NOT checked
  (the studio motion preview re-settles springs per frame). Pre-existing: a tooth glint under the lip at neutral.
- Evidence and models: private release `haeon-redesign-v2-20261217` (manifest row, group extra).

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

### Wardrobe v2 editor setup (2026-12-17)

The official VRoid Studio 2.17.1 installer passed the download checksum and
the app displayed Get Started on Xvfb. Input is blocked there. No new model,
VRM export, preset shortlist, member fitting or visual QA yet. See
[setup notes](REPRODUCIBILITY.md#wardrobe-v2-editor-setup-2026-12-17).

On the same server, Wine 9 launched the original 2.14.0 installer's build
but Get Started did not advance, including under a Wine virtual desktop.
The 2.5.0 comparison reached startup step 19/19 and displayed a black
client area. No outfit or production asset was changed.

### Wardrobe v2 Phase 1 shortlist (2026-12-17)

The setup blocker above is resolved for **2.5.0**. The new launcher was
retested from startup through the base chooser. With Wine 9, DXVK 2.5.3
and the 60 Hz Xorg dummy screen, both Fem and Masc can export VRM 0.0.
See [reproduction steps](REPRODUCIBILITY.md#working-headless-wardrobe-editor-2026-12-17)
and [24 private file fingerprints and preset choices](WARDROBE_V2_PRESETS.tsv).

- Soft Romance, Street Beat and Academy each have A/B looks per member.
  The renders use unmodified default identities. All wardrobe items are
  official presets. BOMI Street B and YUL Academy B combine presets.
  YUL Street B uses a garnet shell tinted in Studio. Exact palette matching
  remains open for the other selections.
- Inspected all 24 standing views on the three PDF pages. Native sources
  are 2160×3840. The opt-in studio safety layer now clips the lower paint
  boundary at mid-thigh. Checked the corrected blazer/skirt hem at 1:1.
  Dropped a bamboo-print option with a seam artifact.
- Tested the self-contained HTML in Chromium at 320, 390 and 1440 pixels
  wide. All 24 photos loaded. Tested enlargement, switching choices, the
  twelve-pick summary and copying. Selections live in the open page.
- Pending owner picks and one fitted prototype. No identity transfer,
  choreography, coverage scan, release validation or production changes.

### YUL Soft Romance A pilot

The owner sent 12 decisions selecting 18 looks. See WARDROBE_V2_PICKS.json.
Using the approved YUL model, fit_yul_pilot.py transferred only the selected
suit. Original nodes, non-body mesh descriptors, existing accessor contents
and original image bytes were checked against the approved file. The source
and output catalog are unchanged. Two local builds were byte-identical.

Inspected six native studio renders at review scale and collar and cuff crops
at 1:1. Corrected skin showing through the collar and sleeve cuff. Inspected
standing, profile, upper body, reach, bent arm and seated views. The wave
test foreshortens the arm and does not establish a convincing wave. Five
views are on the private review Site. Approval, partner interaction, motion
checks, production QA and the remaining 17 fits are pending.

2026-12-18 rebuild on a fresh server: the 2026-12-17 private exports were not
backed up. VRoid Studio 2.5.0 was reinstalled and `soft_yul_a` re-exported
(new SHA-256 `ea1c5296…`). It has the same five suit materials in a different
primitive order, so the recipe now checks them by name. Output
`23c58fe5083e8a4e66b2a8946192c4ed7501783afb9ad890d56dd00cc6623115`. The identity
checks passed. Inspected the front, side, bust, reach, seated and wave renders,
plus collar, cuff and raised-arm crops at 1:1: no skin shows through. The owner
review now uses a private Claude artifact, "YUL first fitting".
Owner flagged the seated view as twisted. Cause: the studio `sit` pose did not
mirror forward (x) bends for VRM0 rigs, so the thighs swung back behind the stool.
The approved base showed the same fault. Fixed in `src/web/studio/studio.js`
(preview only; the production renderer is unchanged). Re-inspected the seated
front, 3/4 and side views, plus the waist and knees at 1:1: no clipping.
The owner then flagged the arms. The old sit-arm angles bent the elbows backward, and the
forearm twist in XYZ order swung both hands together, so the thumbs went through
the sleeves. New sit arms: a slight forward lean, near-vertical upper arms, and YXZ
forearms with the palms resting on the thighs. Checked at 3/4, side, front and
back-3/4, with hands and sleeves at 1:1. VRM1 mirroring follows the axis math
but has not been checked in renders. `c.bones` adds per-bone inspection overrides.
Approval is still pending.

## Beyond the Maze (Reinforcement Learning remake, 2026-12-27)

Direction: `docs/BEYOND_THE_MAZE_DIRECTION.md`. Report: `docs/BEYOND_THE_MAZE_REPORT.md`. Song folder `00-reinforcementlearning-beyond-the-maze`; earlier Reinforcement Learning productions are unchanged.

| Area | Status | Where | Evidence / notes |
|---|---|---|---|
| Maze set, state graph, on-screen numbers from one file | V (stills), tested | `maze.json`, `props_maze.js`, `mazemath.js`, `hud_maze.js` | `node --test tests/maze/*.test.mjs`: 22 pass |
| Physical handoff primitive, contact-solved grip | V (stills, strips) | `interact.js`, `ownership.js` | wrist to contact 0 mm in three handoffs, 5.6 mm for HAEON giving YUL the +10; fingertip overlap with the crystal up to 2.4 mm by the solver's own model |
| Token payment | V (strip) | `interact.js` | hand is 13.8 mm short of the solved point |
| Planted-foot walking | V (15 fps strips), tested | `gait.js` | not watched at normal speed |
| Cut-away walls, strict camera, settled hair on cuts | V (first and last frame of every shot, first edit) | `props_maze.js`, `main.js`, `character.js` | `settle` is active only with `strictCam` |
| Shared engine changes | V (5 stills) | `character.js`, `choreo.js`, `songworld.js`, `main.js` | Backpropagation 30, 63.5, 100 s and Attention 25, 60 s are pixel-identical to commit a86a7bb; no full re-render |
| Subtitle line shrinks when wider than 93% of the frame | V here, I for other songs | `hud.js drawSubtitle` | affects any song, only when a line would overflow |
| `JOBS` parallel chunks | V | `scripts/render_full.sh` | default 1 keeps the serial behaviour |
| Recorded dance in RL-04 (v2) | V (6 fps strips and 1080p stills, both layouts), tested | `main.js playClip`, `songs/<id>/motion/` | clips pass the unchanged gate; dancers' hips stay over 1.2 m apart |
| Uniform-to-coat transformation (v2) | V (7 fps strips and 1080p stills, both layouts), tested | `morph.js` | hard clip edge, no alpha-to-coverage, for 1.6 s |
| Pondering pose with hands on chin and waist (v2) | V (stills, both layouts) | `handmarks.js`, face `ponder` | ported from Quiz Lab |
| Engine changes for v2 | V (6 stills) | `character.js`, `main.js`, `face.js` | Backpropagation and Attention at 20, 45.5, 80 s identical to commit 415f74c |

## idol-motion: physical validity (2026-12-17, branch feature/idol-motion-skills; docs/IDOL_MOTION.md)
| Area | Status | Where | Evidence / notes |
|---|---|---|---|
| Collision capsules (51/member, skin-fit limbs, slab torso, fingers, hair) | V (debug stills) | `motion/proxies.js` | `--motionDebug` stills of SEOL/BOMI (`output/90-idol-motion/evidence/*_debug`); HAEON/YUL only through the benchmark (no stills inspected) |
| Inter/self penetration checks + correction (push-out, lean, pole steering, temporal smoothing) | V (stills) / I (male rigs) | `motion/collision.js`, `system.js` | broken-vs-fixed sheets `evidence/compare_*.jpg`; no snaps in QA after smoothing |
| Joint limits in rest frames + soft-limit correctors | I | `motion/anatomy.js` | benchmark: every anatomy case detected on 4 members; correctors measured (wrist/finger), not inspected frame by frame |
| Partner contact library (hold hands, fingertips, lean, side hug, eye contact; others unexercised in renders) | V for holdHands/fingertips/lean/sideHug/eyeContact on SEOL+BOMI; I for reach/armAround/backHug/highFive/faceToFace | `motion/contact.js` | compare sheets at 9.6/13.4/16.4/19.3/34.2 s |
| Stairs (tread-safe placement, stepped pivots, planted-foot yaw, stair gaze) | V (stills) | `choreo.js stairs`, `motion/ground.js`, `character.js FootPlan` | turn-on-tread fix checked in QA and stills; stair gaze framed at eye level (Q1) at 26.6 s |
| Motion QA CLI + render gate + waiver | V (CLI runs) | `scripts/motion_qa.mjs`, `scripts/_common.sh motion_gate` | gate blocks 90-idol-motion as expected; old songs report-only |
| Regression benchmark + unit tests | V (runs) | `scripts/motion_bench.mjs`, `tests/motion` | `output/motion_bench/summary.md`; 9/9 unit tests |
| Old songs unchanged | V | main vs branch | 01-backpropagation frames 20/52.3/95.1 s: 0 differing pixels |
| Mesh-level (three-mesh-bvh) check on suspicious frames | N | - | evaluated, not built |
| Demo scene passes the gate | B | `songs/90-idol-motion` | residual ranges listed in its report (arm swing vs skirt, turn-start slide, hug shoulder depth) |

## Quiz Lab (2026-12-26, branch `feature/quiz-lab`)
Details: `docs/QUIZ_LAB.md`. Evidence: `output/quiz/` (not in git).

| Area | Status | Where | Evidence / notes |
|---|---|---|---|
| Reaction library: 18 presets, per-member variants | V (stills), look approved by owner 2026-12-26 | `src/web/src/quiz/presets.js`, `persona.js`, `perform.js` | `scripts/quiz.sh lab`: 150/150 pass, 66 with warnings; sheets for all four members inspected |
| Paired scenes: 8 scenes, 6 duos, both ways round | V (bomi-yul, seol-haeon sheets), I (other duos) | `pairs.js` | `scripts/quiz.sh pairs`: 96/96 pass, 85 with warnings |
| Three pilots (invariant, insufficient evidence, greedy scheduling) | V (stills and motion strips), look approved by owner 2026-12-26 | `quiz/episodes`, `quiz/verify` | answers proved by `scripts/quiz.sh check`; motion QA 0 blocking |
| Changed-chunk rendering | V | `scripts/quiz.mjs`, `digest.js` | a one-gesture edit redrew 4 of 44 chunks; joins checked with `scripts/quiz.sh seams` |
| Sound effects from the timeline, PRISM song fitted to each reveal | I (levels, timing and spectrogram measured; not yet heard by anyone) | `quiz/audio/sound.mjs`, `quiz/audio/music.json` | reveal on its frame, -18 LUFS overall, peaks -2 dBFS, video streams identical after adding audio |
| Korean versions of the three mystery quizzes | V (contact sheets of the 4K masters inspected 2026-12-27; wording awaits the owner) | `quiz/i18n/` | same timing, acting and answer check as the English originals |
| Speed quiz format, question bank, three pilots | V (stills and 1:1 crops inspected; motion gate 0 blocking; owner review pending) | `src/web/src/quiz/speed.js`, `quiz/speed/` | 15 facts proven and sourced; 3.000 s thinking time; dark armpit slits on HAEON's blazer fixed for this format |
| YouTube publication of the mystery quizzes, English and Korean | Public 2026-12-27 (publisher confirmed visibility; playback not reviewed) | `config/publishing/`, `docs/QUIZ_UPLOAD_GUIDE.md` | EN: elevator https://youtu.be/c8JG4eEmuVE, cameras https://youtu.be/JR3QzdUKMR8, robots https://youtu.be/Rmny8Q5TFvM. KO: elevator https://youtu.be/uLGGDVBynRU, cameras https://youtu.be/Y3-QFPm2mUE, robots https://youtu.be/koj7DH1lu30. The three speed quizzes are approved and not yet uploaded (daily quota) |
| Music videos unchanged by the opt-in hooks (`shrug`, `handLocal`, guard `ease`) | V | `character.js`, `motion/system.js`, `motion/anatomy.js` | 8 Backpropagation frames pixel-identical, 3 with the guard on |

## BEYOND THE MAZE v2 on YouTube (2026-12-28, branch `upload/beyond-the-maze-20261227`)
Masters: release `rl-beyond-the-maze-v2`, uploaded unchanged (SHA-256 checked by the publisher). Rebuilt from `upload/quiz-20261227`; the earlier local upload branch was never pushed.

| Video ID | Link | Published (New York time) |
|---|---|---|
| `beyond-the-maze-mv` | https://youtu.be/P7ulgmBrJkY | public, 2026-12-28 10:28 |
| `beyond-the-maze-full` | https://youtu.be/a-_GVDaCGKU | public, 2026-12-28 10:28 |

- `publish-calendar` uploads one approved video privately and takes the next free slot of `releases.json`; `publish_after` keeps a Short behind its MV. `status` is a read-only check. `release-now` makes a scheduled upload public at once; the owner asked for that here.
- `publish-now`, `publish-calendar`, `release-now` and `status` exist only on the `upload/*` branches. `main` keeps its scheduled publisher unchanged (owner 2026-12-28); bring them over separately if wanted. Merging those branches does not do it, because their commits are already in the history of `feature/content-studio`.
- Korean and English captions are serving. The MV uses the release thumbnail; the Short uses its own 41.0 s frame, because the release thumbnail is 16:9.
- Both public pages offer 2160p. Playback has not been reviewed.

## Content studio (2026-12-28, branch `feature/content-studio`)
Guide: `docs/STUDIO.md`. Media: private release `content-studio-20261228`. Everything ran on the CPU. V here means contact sheets (12 or more stills per video) were looked at by an agent; **nobody has played the videos or listened to them yet**.

| Area | Status | Where | Evidence / notes |
|---|---|---|---|
| Episode engine and eight formats, 48 episodes in 2160x3840 | V (sheets of all 48), I (motion at normal speed) | `studio/`, `scripts/studio/studio.mjs` | answers computed, executed or sourced by `validate`; `audit` 48/48; `qa` 48/48; about 21 minutes of video, about 2 hours of rendering in total on a shared 16-core machine |
| Edits of existing music videos, 11 | V (sheets) | `studio/edits/`, `scripts/studio/edits.py` | 7 in 4K, 4 member introductions in 1080p because they are close crops; `qa` 11/11. In the HAEON and YUL introductions some half-second shots from other songs show a moving mouth |
| Member stills, 179 | V (sheets) | `studio/sprites.mjs` | 2880x3600 with transparency, approved Quiz Lab poses and v2 outfits |
| Sound | I | `studio/lib/audio.mjs`, `beds.mjs` | measured only: -19.3 to -15.3 LUFS, peaks at or below -1.5 dBFS |
| Captions | I | `studio.mjs srt()` | present and in time for all 48; observation games caption the question only |
| Video QA | V | `scripts/studio/qa.py`, `studio/reviews.yaml` | `tests/studio/test_qa.py` plants 10 faults and finds them; does not judge anatomy, clothing or humour |
| Asset catalog, 497 entries | V | `studio/catalog.html`, `studio/lib/assets.mjs` | lookup by meaning, Korean and English |
| Website and browser quizzes, 45 questions | V (phone and desktop) | `site/` | 16 browser tests; not deployed, Pages is off |
| Views report and experiment log | I | `scripts/studio/analytics.py`, `studio/experiments.yaml` | public feed read only; watch time and retention need another sign-in scope |
| Character writing guide | P (new facts await the owner) | `docs/CHARACTER_WRITING.md` | new facts are marked in the text |
| Korean wording and jokes | P | episodes | written by an agent, not yet read by the owner |

## LET ME GO · 03-memoryleak
SEOL and BOMI. Graph model and reverse-seek tests in scripts/test_gc.mjs. Visual review pending.

LET ME GO production pass adds the conservatory, archive, graph overlay, crystal transfer,
face timelines and two camera tracks. First contact run blocked on lean, hug and walk.
Changed to a cradled arm position, face-to-face clasp and short walking steps.
Motion QA now passes 1,163 samples with 52 warning ranges, including arm speed,
wrist angles and contact residuals. Review still required. First still sheets inspected
at 24 times per layout before the final lighting and lean adjustments.

The final walking pass has zero blocking ranges and 52 warnings. Scans at
480×270 and 270×480 sampled every frame and returned zero shorts pixels,
zero shoulder-behind counts and maximum elbow flexion of 108 degrees.
This does not establish full-resolution clearance. Motion evidence and source
are stored under let-me-go-20261228. scripts/let_me_go_stills.sh reproduces
beauty checks and thumbnail camera overrides after motion gating.

Preview review at 1 s intervals in each layout and 5-frame intervals across
contact shots found unrelated cyan foot rings and a cut that hid the release.
Disable the default FX layer in this world and return to hands at 2.34 s.
Portrait push-ins now end at their own distance. Review via extracted frames,
without normal-speed listening. Final masters pending.

Native samples showed a forearm-angle issue with the opposed clasp at 20.78 s
and skirt occlusion in the release at 2.52 s. The release now finishes later,
and face-to-face finger contact replaces the folded wrist pose. Inspected
2.36, 2.50, 2.70, 20.60, 21.16, 25.94 and 27.50 s in landscape.

Final production source 4fae933a29794ffea9515a5cb54f5cff54d503ac.
Full-range gate a0a3796f9b2703e5 passed with 42 warning ranges and zero
blocking ranges. The rescan at each aspect ratio counted zero shorts pixels.
Both muxed previews passed scripts/check_let_me_go.py --preview (38.760 s
audio, 1,163 frames each). Production evidence lives in production-evidence.tar.gz
in the private let-me-go-20261228 release. The earlier let-me-go-qa.tar.gz
and let-me-go-source.tar.gz are pre-revision checkpoints.

Both native masters completed, decoded and matched remote copies by SHA-256.
Verified timebase and BT.709 tags. Reviewed selected output frames and joins in
both layouts. See docs/LET_ME_GO_DIRECTION.md for scope and limitations.
The 30 s stream-copy review clip awaits audio playback review. No distribution.

## LET ME GO v2 · director review only

The owner rejected the first cut. Its archived source is at 98ea98d on
production/garbage-collection-let-me-go. Work on production/let-me-go-v2
is isolated. Do not produce 4K masters before explicit owner approval.
The v2 timing and review procedure supersede the v1 ending and render
instructions. Run scripts/let_me_go_review.sh check, then clips. Inspect
A-memory, B-trace and C-farewell before running the previews target.

V2 replaces the default idle/freeze blocking with walking, hand leading,
a palm transfer, coordinated open-arm approach, a back embrace, a reach after
separation, a look back and a solo phrase. The daylight orchard and moonlit
corridor alternate. Full-frame inserts have independent portrait and
landscape layouts. The last frame keeps the cache reference.

Review evidence for render source 9ab8681, private tag let-me-go-v2-20261228

- All three director cuts were sampled before rendering the full previews.
  Reviewed full-duration contact sheets in both formats, dense opening,
  transfer and hug sequences, and the mobile cycle replay at 360 × 640.
  The clasp releases during a face cut. The approach cuts to the back hug.
  BOMI draws the crystal back instead of completing a shelf placement.
- Both previews contain 1,163 frames at 30 fps with 38.760 s audio.
  All five files decoded and passed timing and waveform checks. Normal-speed
  listening with picture was unavailable. Artistic acceptance remains open.
- Graph tests passed, including the unresolved cache ending. Motion QA passed
  with zero blockers, 88 warning ranges and 272 corrected ranges. Each full
  render logged eight shoulder-behind counts during walking. Six occur in
  BOMI's solo close-up with SEOL out of view. No obvious arm reversal was
  visible in sampled footage. Recheck the release and wrist motion before
  master production. The seven single-pixel coverage alerts across the two
  scans showed no visible exposure on inspection.
- No v2 master render or publication. V1 remains on its original release.

## LET ME GO · scenery and rhythm revision

The branch production/let-me-go-v2-scenery replaces the blossom path with a
coast, promenade, sunset pier, rooftop and vaulted archive. One rooftop hug
remains. A full spin failed foot contact tests. The revised mirrored steps
and eye-contact flashback passed with zero blockers, 72 warning ranges
and 251 auto-fixed ranges. Silver direction dashes and alternating cycle
accents follow the 152 BPM grid. Gold traversal and slot impacts are driven
by the graph. All outputs go to v2-scenes. The 4K approval hold remains.

Reviewed three director sequences and full-length contact sheets in both
orientations, including the animated X/Y arrows at mobile size. The two
single-pixel landscape alerts at 7.467 and 9.633 showed no visible exposure.
Portrait scan was clear. Eight walking shoulder flags remain per full cut.
Audio length 38.760 s, correlation 0.999818 in each preview. Normal-speed
audiovisual review remains outstanding. The development mocap branch has
no song playback integration, so both performers use authored motion.

## LET ME GO 2.2 · relaxed arms

The pier steps use a low outward arc with a timed return. BOMI offers the
crystal and reaches after SEOL with her elbow below her shoulder. The
flashback uses a quiet low gesture. The exchange and hug retain their
contact poses after lowering those poses caused hand or forearm overlap.
Frame measurements in v2-arms use the world Y of UpperArm minus LowerArm,
in centimetres. At the closest point on the pier the distance rose from
1.85 cm to 17.70 cm. Motion QA passed all 1,163 frames with 67 warnings,
242 corrected ranges and no blockers. The original track and GC model
are unchanged. The owner approval hold on 4K remains active.

Compared rendered sequences before and after the pier and reach edits,
then sampled both complete previews. The two landscape single-pixel alerts
showed no visible exposure. Portrait scan clear. Eight walking shoulder
flags remain per full render. Audio verified by signal comparison, not
normal-speed listening. Both full previews have 38.760 s of original audio.

## LET ME GO 2.3 · the collector on stage, continuous walking, no bounce

Owner directions 2026-12-29: show a real garbage collector machine with the
characters, fix the unnatural walk and the raised elbows, remove the bounce on
the beat. Not yet approved by the owner. The 4K hold remains.

- `src/web/src/gcmachine.js`: sweeper robot with scanner, brushes and glass
  hopper, plus floor crystals. Driven by `gcgraph.stateAt` and `viewTime`, the
  same source as the board. Shots opt in with a `gc` block. The full-screen
  graph is now a board beside the performers (portrait: above them), so no
  concept shot is without a character (Q8).
- `stroll` move: constant root speed, footholds derived from the path, starts
  mid-stride at a cut. The old `walk` stopped between beats. It is unchanged
  for other songs.
- `calm` on a cue removes the groove layer and raises the hips to a standing
  height. Handover, reach, keepsake, approach and hug keep the elbows low.
- `exactCuts` in the storyboard fixes a one-frame camera miss after a cut. The
  camera aimed at the performers' positions from the previous shot.

Checks: motion QA 1,163 frames, 0 blockers, 37 warning ranges (67 in 2.2), no
angular-speed warnings. Shoulder-behind 0 (8 in 2.2), maximum elbow flexion
115 degrees. Every-frame coverage scans in both formats found no shorts pixels.
Graph tests and motion unit tests pass. All five review encodes pass the audio
and format check. Stills of 00-nexttoken and 01-backpropagation match the
previous code pixel for pixel. Reviewed by sampled frames, not by normal-speed
playback with sound. Review files are in the
private release `let-me-go-machine-20261229`.

## LET ME GO 2.6 · the performers are the objects

Owner directions 2026-12-29, previews approved for 4K and YouTube the same day. Story and cuts: `docs/LET_ME_GO_DIRECTION.md`.

- `src/web/src/gcstage.js` (new): ROOT post, head markers, cords, pointers, draught, leak, the ropes around BOMI (a convex
  hull of body and arms, so they sit on her like a taut rope), SEOL's broken cord. Shot flags `gc.tie`, `gc.wind`, `bind`, `fallen`, `hush`.
- Storyboard options, all opt-in: `soleFit`, `insetFeet`, `insetLegs` (the painted safety shorts no longer poke through trousers),
  `closeSkin` (no dark holes under lifted sleeves), `shadowTint`, cue `clip*`, cue `recline`.
- `recline`: the pose is solved and checked standing, then the whole performer is laid on her back. Motion QA therefore does not
  test floor contact in that pose; it was checked by eye.
- Face channels `mthFrown` and `brwPlead` run the smile and the angry brow backwards. The models' own Sorrow shapes keep the
  mouth corners up and read as a smile. Above about 0.6 `mthFrown` shows teeth.
- Checks: motion QA 1,163 frames, 0 blockers, 97 warning ranges; graph tests pass; coverage scans in both formats leave only
  SEOL's green irises, the visible shorts of `v2_street_b` and single pixels. 01-backpropagation stills are pixel-identical to the
  previous code. One 00-nexttoken still differs by 57 pixels in some runs, also between two runs of the same code.
- Reviewed by frames, not by normal-speed playback with sound.

### LET ME GO on YouTube (2026-12-29, branch `upload/let-me-go-20261229`)
4K masters: private release `let-me-go-v2.6-20261229`, made by `scripts/let_me_go_release.sh`. All decode, and their sound matches the
original song. Published with `publish-now`; the publisher confirmed public visibility, thumbnails and both caption tracks.
Playback has not been reviewed.

| Video ID | Song seconds | Link |
|---|---|---|
| `let-me-go-mv` | all, landscape | https://youtu.be/OjZNO_woPj8 |
| `let-me-go-full` | all, vertical | https://youtu.be/GwrBUjE717s |
| `let-me-go-reachable` | 6.00–17.90 | https://youtu.be/RvkNXqX-oPo |
| `let-me-go-cycle` | 17.90–25.27 | https://youtu.be/_0u4m-2W72I |
| `let-me-go-no-free` | 25.27–31.37 | https://youtu.be/6--c9rrrdSw |
| `let-me-go-leak` | 31.37–38.77 | https://youtu.be/xjMEV9vzS2c |

## SHORTCUT (Catalyst) · previews for owner review (2026-12-29)

Branch `production/catalyst-shortcut`; direction and commands: `docs/SHORTCUT_DIRECTION.md`; private release `catalyst-shortcut-20261229`.
**No 4K render and no upload before the owner approves the full preview.**

- New: `catalystmath.js` (tested model), `hud_catalyst.js` (panels), `props_catalyst.js` (five sets), `src/storyboard/catalyst.py`.
- Engine, all opt-in: capsule prop and the contacts `take`, `place`, `press`, `lever`; routines `shortcut8`, `shortcut4`, `count4`; cue flags
  `cut`, `roll`, `count`, `noBlink`; storyboard keys `singerSpans`, `vignette`, `subInk`; recolour options `flat`, `solid`.
- Not opt-in: video chunks warm up for 4 s and draw one frame that is not captured (see REPRODUCIBILITY, Determinism).
- Q1: `v2_street_b` has hip and leg panels in different greys, which reads as a briefs shape on pale trousers, and pinholes along the
  seams. Here the trousers are petrol with filled seams and `insetLegs`. LET ME GO uses the same outfit without this change.
- Checks: 57 unit tests; motion QA 1,212 frames, 0 blockers, 74 warning ranges; coverage scans of every second frame in both formats,
  0 frames with shorts pixels; determinism at least 75 dB; 01-backpropagation stills pixel-identical to the start of this branch.
- Reviewed as frames and motion strips at preview size, not by normal-speed playback with sound. No 4K close-up check yet.
- Open: walking feet of 00-reinforcementlearning-beyond-the-maze fail motion QA on this branch's merged engine (17 blockers in 300
  frames with the fixer off). Not caused by this song and not fixed here.

## SHORTCUT (Catalyst) · second previews after the owner's notes (2026-12-30)

Replaces the look described above. Direction: `docs/SHORTCUT_DIRECTION.md`. The owner approved 4K and YouTube on 2026-12-30 (see the end of this section).

- Sets rewritten (`props_catalyst.js`, new `scenery.js`): inside a flask of clear solution, a crystal ridge, five bubbles, the water surface.
  Set materials have their own sun, shadows and water light; the performers' lighting is unchanged.
- Roles: HAEON is the catalyst, BOMI the scientist (`v2_academy_b` recoloured white; goggles removed at the owner's request). Capsule, lever and buttons are gone from this song.
- Engine, all opt-in: split screens (`shot.split`), moves `word`, `heart`, `leanIn`, arms `leadR`; contacts `ownHeart`, `palmOnChest`; clip key
  `clipWrist`; recolour option `front`; `swev` types `flow`, `act`, `burst`.
- Captured pair dance at 32.3-35.4 s (two clips, gate passed, limits unchanged). Credit is required; see the direction doc.
- `build_wardrobe.sh --if-missing` ignores `basic` outfits: their absence used to rebuild every approved legacy outfit in place.
- Reviewed as still frames at preview size only, not by normal-speed playback with sound. No 4K close-up check yet.
- Third previews (owner notes of 2026-12-30, see the direction doc): no goggles or opening name tags, the 4x race dance (`race.*.json`), hits and
  attitude for the pair dance (`clipHits`, `clipStyle`, `clipSplay`), palm on the chest. Motion QA PASS (0 blocking), coverage 0 frames.
- Open: `check_determinism.sh` reaches 61.5 dB (limit 65) when a chunk starts inside the pair dance (33.4 s): about 5 to 66 edge pixels at 640x360.
  Keep chunk seams out of 32.3-35.4 s (`CHUNK` 14 and 20 both do).
- 4K masters (2026-12-30): private release `catalyst-v1-20261230`, `mv.mp4` and `full_portrait.mp4`, 1,211 frames each.
  The first landscape master had a black rectangle in one frame (21.13 s): the rim light in `scenery.js` took `pow` of a value just below 0,
  and bloom spread the NaN pixel. Fixed; only 14-28 s was rendered again, the rest and the vertical master come from build 38c277d.
  Contact sheets missed it. `scripts/check_master.sh MASTER PREVIEW` compares every frame and finds it; run it on every master.
- Known: at 4K, small bits of the tie band show at HAEON's shirt collar. `front` on the shirt hides them but also covers the tie, so it was not used.

### SHORTCUT on YouTube (2026-12-30, branch `upload/catalyst-20261230`)

Published with `publish-now`; the publisher confirmed public visibility, thumbnails and both caption tracks. Playback not reviewed.
The descriptions carry the CC BY credit for the pair dance.

| Video ID | Format | Link |
|---|---|---|
| `catalyst-mv` | landscape 4K | https://youtu.be/F3P7Q1XPvLQ |
| `catalyst-full` | vertical 4K | https://youtu.be/DO3NCuwNNDQ |
