# Implementation Status (audit as of 2026-12-01, ~20:35 UTC)

Legend: **V** = implemented and visually verified in rendered frames · **I** = implemented, not visually verified · **P** = partial · **N** = not implemented · **B** = known bug / regression.
Evidence paths are under `output/01-backpropagation/` (not in git; see backup).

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
| Pointing highlights a network layer | N | n/a | only hand-proximity node glow exists |
| Music-reactive env (pause freeze, drop burst, build) | I | `main.js envClock`, bokeh burst | not separately inspected |
| Portrait layout | V (stills) | `hud.js`, `shotCamera` portrait rules | sheet_p1 (older build); needs a re-check with the new build |
| Highlights selection | V | `src/highlights.py` | 44.98–74.92 (chorus) and 74.54–105.42 (concept) |
| Full 1080p MV with current fixes | N | `scripts/render_full.sh` | last complete full render `full_v2.mp4` predates the P0 fixes (**contains the P0 bugs; do not publish**) |
| Shorts 1080×1920 | N | `scripts/render_shorts.sh` | script ready, not run on the current build |
| Reproducibility scripts | V (Linux/L40S) | `scripts/*.sh` | `doctor.sh` passes on this machine; fresh-machine run not tested |

## Known bugs
- `full_v2.mp4`: an old build containing the P0 issues. It must be re-rendered.
- The coverage scan still finds frames where the (opaque) shorts crotch zone is visible, mostly from SHINO's short skirt in wide stances. No underwear is visible since it was removed from the texture. Further reduction would need longer skirt geometry or less wide stances.
- `armLimited` counts are high (the limiter actively clamps). Poses are clamped, not authored to be in range.

## Evidence log
### full_v3.mp4 (commit 7f… "Director's cut pass per bible v2", rendered 21:20 UTC)
- video-director `qa_video.py` (output/01-backpropagation/qa/vd_qa_v3/): 1920x1080 @ 30 fps, 141.16 s, audio present. **No single-frame flashes.** One small pop at 48.8 s (inside the uninterrupted hook master; not yet explained). Frame 0 black = designed fade-in from black stage (flagged FAIL by the tool's thumbnail rule; owner decision). Loudness -16.1 LUFS / -4.9 dBTP = **original Suno audio, intentionally not normalized** (audio is immutable). Flat frames 140.93–141.1 s = designed fade-out.
- Multi-frame "cut clusters" found at 5.8 s and 136.3 s: visual inspection showed a top-of-head close-up and a pose pop / hand-trail smear across faces at shot starts. Root cause: held poses beginning exactly on a cut. Fixed in v4 (poses led 0.3 s before cuts; trails suppressed near the lens; eyes-anchored close-up) and verified in stills `stills/sheet_v4b.jpg`.
- Director's cut range 43.4–75.4 s: full-frame-rate coverage scan 149 frames with shorts-zone pixels, max 72 px at 640x360 (no underwear: removed at source); shoulder-behind flags 15 arm-frames (was 70).
- Motion, timing and audio sync at normal playback: **not verified by the agent** (cannot play video/audio). Pending owner review.

### v4 build (selective bloom + DOF)
- Stills `stills/sheet_v4.jpg`: performers no longer bloom; close shots have soft background bokeh. Full v4 render: in progress.
