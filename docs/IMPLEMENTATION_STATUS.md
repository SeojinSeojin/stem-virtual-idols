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

## UNDER PRESSURE — PV = nRT

Storyboard development is isolated on `production/pv-nrt-male-duet`. See [the production packet](../songs/03-pvnrt/PRODUCTION.md) for cast provenance, both aspect ratios, shot timing, physics acceptance and render review. Final production motion, Q1/Q2 and full-length playback remain pending.

The PV = nRT branch now has an audio-synchronized storyboard review page. Equation holds, cut notes and bilingual captions can be reviewed against the original track in both frame ratios. The page uses the studio references for timing review.

The PV = nRT production branch has a generated 26-shot render timeline, independently framed cameras, pinned stage outfits, production captions, and a custom physics set. Inspected the opening eye blocking, laboratory, kinetic, stage, and zero-condition stills. Portrait framing and the opening cut were revised after the initial still review. Full-length playback review follows the full-resolution encodes.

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

### UNDER PRESSURE native 4K recovery

Recovered the archived approved male asset set and soundtrack into an isolated worktree.
The compression native 4K benchmark confirmed a 3840 × 2160 scene target and canvas at HQ
MSAA 8. The follow-up pose changes use held, asymmetric acting, controls on the apparatus,
and a partner-to-lens gaze cue. Full-motion and release qualification are tracked in the
[song production packet](../songs/03-pvnrt/PRODUCTION.md).

Preview feedback shifted the duet to the approved academy uniforms and replaced rhythmic
idle motion with individually timed actions. HAEON recoils on the Boyle piston stroke
and YUL reacts to the heated piston. The pair inspects the sample, trades reactions,
walks into the final stage, and turns from partner to camera. The revised previews and
native masters are tracked in the private final production release.

The final academy cut rendered to both native 4K layouts. The 26-shot decoded preview
review, eight motion samples per acting beat, and native close-ups were inspected.
Every final chunk reported HQ native canvas and scene target dimensions with zero
camera clamps, arm-limit triggers or shoulder-behind flags. Both full masters decoded
at 30 fps for 1,716 picture frames and their 24-bit decoded audio matched the source.
[Final private artifact release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/under-pressure-pvnrt-final-20261210)

The hook choreography revision adds two planted traveling steps and a uniform adjustment
in shot 25. In shot 26, YUL reaches the lens-directed index point on the aligned onset of
기억해 at 53.900 s. HAEON answers 0.160 s later. The inner arms keep both gestures in the
portrait frame. The edit returns both hands to rest before the final pose. The revision's
first affected frame is in the 48–56 s chunk. Both layouts reuse the academy master's
first six chunks. The changed chunks are stored in the private hook choreography release.

### PV = nRT recovery audit, December 15

Recovered the hook release at source `5fa83c4`. All 71 downloaded assets matched
GitHub digests. Both full decodes matched the archived verification reports,
including 1,716 frames and the original decoded PCM hash per layout. Regenerated
the cues and reproduced both hook cache keys. Restored all 16 picture chunks and
logs with `scripts/restore_pvnrt_chunks.py` and repeated the restore successfully.

Inspected new L40S HQ stills at 53.90 and 54.06 seconds landscape and 53.90
portrait. Both academy performers loaded. Sampled camera, arm-limit and
shoulder-behind counters were zero. The landscape subtitles overlap the pointing
hands at 53.90. Review that overlap in motion before any new release. No visual
edits or full renders were made. The global doctor still reports missing inputs
for other songs, other cast assets and the optional analysis environment.

### PV = nRT dance study, December 15

The opening now uses waist-up singles into the lab duet. YUL and HAEON mark
P, V, equals, n, R and T with a shoulder-relative phrase, then trade forearm
accents over alternating knee bends and weight shifts. The reprise adds a
lighter hip and shoulder counter-rotation under the existing steps, fading
before the lens point. The equation lyric is 106 design pixels, with a gold
accent following the recorded word starts. Its separate header is 96 pixels.

Inspected both layouts at the sign holds and sampled the return at 43.12,
46.90 and 50.40 s. The V reads most clearly. P, n and R are stylized cues
that depend on the visible formula. Both 640×360 and 360×640 every-frame
scans over 0–6.80 and 41.90–53.80 s reported zero coverage hits, camera
clamps, arm limits or shoulders behind the body. Peak elbow flexion was
125° and 131° respectively. The male academy outfits have no shorts
counter. These are review checks only. The previous 4K masters are unchanged.

### Lyric accents and central equation study

Sampled both layouts at the pressure rise, palm-down sweep, two cheek signs
and alternating high knees. The wider lab frame keeps the extended index
fingers in view. The first central title study obscured part of the equals
gesture and clipped the partner at frame edges. Framing and motion review
are still in progress. The song audio and prior masters are unchanged.

### PV = nRT definition graphics and gesture reprise

Both definition lines now use the P, V, n and T poses from the chant. The
graphic pairs each symbol with its Korean meaning and highlights the active
quantity. R remains labeled as the gas constant. Inspected the chant and
definition holds in both layouts. Moved the camera to isolate the opening
soloists and raised the parallel forearms above the center title.

An initial transition scan found 28 shoulder flags per layout. A forward arc
on the wrist path and revised running elbow guides cleared those flags.
Every-frame scans at 640×360 and 360×640 over 0–6.8, 19.48–28.1 and
45.9–49.4 s now report zero camera clamps, arm limits, shoulder-behind flags
and coverage hits. Maximum elbow flexion was 134°. These checks cover the
revised movement ranges only. Full-length 4K review remains pending.

Inspected the transition from title to definitions at 3.05, 3.10, 3.14,
45.88, 46.01 and 46.10 s. The Korean symbol guide now fades in directly
without an intervening header flash. The lyric gesture excerpts at 19.4–27.9 s
decoded to 255 frames per layout and matched the source PCM excerpt exactly.

### First definition camera relay

The first pressure, volume, amount and absolute-temperature word onsets
now cut to YUL, HAEON, YUL and HAEON respectively. The temperature shot
holds through the sung T. Camera-only edits preserve the parent shot clock,
hand poses and second definition duet. Inspected horizontal and vertical
framing at the word boundaries. The original 26 performance sections remain.

### Full-song sway and verse scenery

All 26 segments for each performer carry a continuous beat-based sway.
The amplitude drops for contact, running, travel and the final point. The
pressure verse uses a rotating copper instrument ring at 12.88 s. The
molecular interlude at 26.70 s leads into an indigo hexagonal tunnel at
28.932 s. The original crystal stage returns at 41.90 s. These layers use
procedural geometry and leave the gas state and song audio intact.

Inspected samples of both layouts across the sets and the first camera relay.
Every-frame scans covered 1,716 frames per layout at 640×360 and 360×640.
Both reported zero coverage hits, camera clamps, arm limits and shoulders
behind, with peak elbow flexion 134°. The academy models have no shorts
counter. No new 4K master has been rendered. Review excerpts and scan logs
are stored in the private release `pvnrt-relay-20261215`.

### Final chant dance

The final chant now reuses all six opening shapes with its own recorded
onsets at 41.90, 43.12, 43.86, 44.54, 45.18 and 45.48 s. The forward
steps continue beneath the signs. Reframed shot 23 to clear the central
equation and held the T through the cut into the Korean definitions.
Inspected the six holds and transition samples in both layouts.

### Rap lighting and final chant review

Six local beam fixtures chase the song's recorded beat grid from 12.88
through 41.90 s. Alternating half-beats pass across the copper, molecular
and indigo sets with separate colors. The beams sit behind the performers.
There is no added global exposure modulation or full-screen strobe.
Inspected samples in both layouts including the piston close-up, high
knees and formula section. Every-frame scans at 640×360 and 360×640 for
41.60–46.70 s reported zero coverage hits, camera clamps, arm limits and
shoulders behind, with peak flexion 125°. The debug scan hides scenery
and cannot validate lighting. The 4K masters remain the earlier cut.

### Heat and work hand dance and centered formulas

Shot 16 uses a rounded Q, paired downward m, cupped c, joined index fingers
for Δ and the chant T. Shot 17 uses a double V for W, then P, the same Δ
and the open V. Both retain the beat-driven sway. The first T-to-W pickup
triggered shoulder flags. A chest-height preparation cleared the transition
in both short scans. Inspected the formula holds in both layouts, including
the revised Δ at landscape resolution. The quick m and c are stylized beats.

The rendered equation track now starts Q, W and ΔU at 29.06, 30.32 and
31.90 s with the lyric changes. Formula-only captions use the central graphic
once. The compression relation moves above the piston at 14.14 s for the
insert and reaction close-ups. The bilingual lyrics and definition strip
remain in place. Sampled every formula in both layouts. No new 4K export.

### PV = nRT hook variation • 2026-12-15

The opening retains the finger signs. Shot 23 (41.90–46.06 s) answers
with overhead P, open V, parallel forearms, rounded n, an R lean and
outward step, then a horizontal T. P and R are dance silhouettes with
the highlighted lyric as a reading aid. Both performers fold their arms
in before the closer definition shot. The large formula sits just below
center to clear the arm line.

Inspected sampled frames in both layouts through the cut. Every frame
from 41.6 to 46.7 s scanned at 640×360 and 360×640 with zero visible
shorts, arm limits, shoulder-behind events or camera clamps. Review
excerpts and scans belong to private release pvnrt-body-chant-20261215.
No master replacement.

### PV = nRT device handoff • 2026-12-15

Added native 1080p review mode to the existing chunk renderer and a
digest-checked cache restore for scene 701f800. See songs/03-pvnrt/RECOVERY.md.
The frozen inputs matched the recovery archive. No scene or audio changes.

### PV = nRT owner formula review • 2026-12-15

Owner feedback on the formula beats, applied to the generator, HUD, chamber and gestures:

- **Gas laws (6.9–12.9, 19.98–26.7 s).** Bare "PV = constant" and the "Fixed T and n"
  header are removed. The center shows PV = nRT with constant and fixed symbols tagged
  상수/고정, rewrites it when the lyric does (V/T = nR/P, P/T = nR/V, V/n = RT/P), then
  shows "… = 일정" with the reason ("n, R은 상수이고 T도 고정이니까").
  아보가드로 법칙 replaces the derivation line when the lyric names it.
- **Compression (12.9–16.1 s).** The V/2 and 2P text is removed. A glowing gas volume
  shrinks with flaring edges and piston glints, and a dashed ghost keeps the start
  volume. The squeeze runs to 14.52 s so the close-up shows it moving.
- **Temperature.** Gas, molecules and the kinetic field run cyan → red as T rises
  and turn blue in adiabatic cooling. Fading ghost dots trail each molecule, longer at
  higher T. Speed stays √T. The 300 K → 600 K center text is removed.
- **Hand signs.** P, V, over, T on the two law lines; Δ, U, =, Q, −, W on the first
  law; Δ U 0, W 0, Q 0 on the zero conditions (new U, =, −, over and 0 shapes). The
  run continues through 3/2 k_B T.
- **Zeros (35.2–41.9 s).** ΔU = Q − W stays in the center with the zero term tagged
  "= 0". The result (ΔU = 0, W = 0, Q = 0, ΔU < 0) sits under it, with the condition
  (등온, 등적, 단열) beneath.
- **Finale (51.84–57.2 s).** Six beat-timed camera cuts (YUL, HAEON, two-shot for the
  lens point, YUL, HAEON, pull-back) around a centered card listing every formula in
  the song, condition first. The condition column brightens on 조건부터.
- **All center formulas.** Colored halo, a light band sweeping across the glyphs,
  twinkling glints on the text outline (never over a symbol), and a soft dark pool
  behind for focus.

Inspected 1080p landscape and portrait stills at every changed beat, plus side-camera
stills of the sign transitions. QA over 1,820 simulated frames matches the previous
scene: 0 shoulder-behind events, 0 arm limits and 0 camera clamps, with a 134° elbow
maximum. A first pass showed 28 shoulder-behind frames on the sign release; it was fixed
with a forward wrist and elbow arc. No 4K master replacement yet; full playback review
of the new 1080p review encodes is pending with the owner.
