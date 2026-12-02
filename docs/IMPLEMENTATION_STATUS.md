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
| Reproducibility scripts | V (Linux/L40S) | `scripts/*.sh` | `doctor.sh` passes on this machine; fresh-machine run not tested |

## Known bugs
- `full_v2.mp4`: an old build containing the P0 issues. It must be re-rendered.
- The coverage scan still finds frames where the (opaque) shorts crotch zone is visible, mostly from SHINO's short skirt in wide stances. No underwear is visible since it was removed from the texture. Further reduction would need longer skirt geometry or less wide stances.
- `armLimited` counts are high (the limiter actively clamps). Poses are clamped, not authored to be in range.

## Evidence log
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
