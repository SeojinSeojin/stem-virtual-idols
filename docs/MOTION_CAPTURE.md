# Motion capture from video (Phases 1 to 3)

Offline: one person, one fixed camera, local video file -> reusable VRM motion clip, repaired and checked before it may be rendered.
Status 2026-12-27: working baseline. First used in a song in Beyond the Maze (branch `production/rl-beyond-the-maze`).
Status 2026-12-27: working baseline. Since 2026-12-29 a song storyboard can play a clip (step 5; first used in LET ME GO). Authored choreography is unchanged.

```bash
scripts/mocap.sh setup                                    # .venv-mocap + pinned models (sha256 checked)
scripts/mocap.sh solve VIDEO --name NAME --character yul [--start S --end S] [--device auto|gpu|cpu] \
                 [--license L --author A --url U]         # exit 3 = the clip failed the gate
scripts/mocap.sh group VIDEO --name NAME --people 4 --cast bomi,yul,seol,haeon --start S --end S   # several people, see Phase 3
scripts/mocap.sh compare NAME VIDEO [--az 90]             # reference | raw | repaired (always check --az 90 too)
scripts/mocap.sh evaluate [NAME ...]                      # the table below
scripts/mocap.sh test                                     # synthetic tests with known answers
```
Outputs: `output/mocap/NAME/` (`NAME.json` repaired, `NAME.raw.json`, `report.json`, videos), not in git.

## Guide for agents
**1. Pick the video.** One person, fixed camera, no cuts, whole body and both hands in view, 5 to 30 s, a licence that allows reuse. Cut longer videos with `--start` / `--end`. Several people: use `group` (Phase 3 below). Moving cameras (`solve`) and hidden arms or legs are refused.

**2. Solve it** for the character who will perform it (`yul`, `haeon`, `seol`, `bomi`). Once per machine: `scripts/setup.sh`, then `scripts/mocap.sh setup`.
```bash
scripts/mocap.sh solve dance.mp4 --name mydance --character yul --license "CC BY 3.0" --author "NAME" --url "URL"
```
- Exit 0 = PASS. Exit 3 = refused; the reason is printed and stored in `output/mocap/mydance/report.json`.
- `--outfit KEY` picks an outfit from `assets/cast.json`. Without it SEOL gets `v2_street_a`, the others their default model.
- Solve again for each character and outfit; the landmarks are cached, so this takes seconds.

**3. Look at it.** PASS is not enough: errors have been found by eye in clips that passed.
```bash
scripts/mocap.sh compare mydance dance.mp4            # front: output/mocap/mydance/compare.mp4
scripts/mocap.sh compare mydance dance.mp4 --az 90    # side:  compare_az90.mp4
(source scripts/_common.sh; source scripts/mocap_env.sh
 node scripts/mocap_render.mjs --clips output/mocap/mydance/mydance.json --frames 1.0,2.5 --outdir output/mocap/mydance/stills --w 1400 --h 1800 --dist 2.2)
```
Check hands, shoulders, knees from the side, feet on the floor, and every time listed under `REVIEW` (thighs under skirts).

**4. If it is refused:**
| Reason | What to do |
|---|---|
| `low_confidence_span_s` | Arms or legs were hidden. Trim to the visible part (`low_confidence_spans` in the report) or use another video |
| `camera is moving`, `camera cuts` | Solve each fixed shot separately, or use another video |
| `misread_frames_pct`, `off_balance_cm`, `pops`, collisions | Inspect with `mocap_render.mjs --review`; trim, or fix the cause in `repair.py`. Do not raise the limits |

**5. Using a clip in a music video.** Add `"clips": {"name": {"haeon": "songs/<id>/motion/file.json"}}` to the storyboard and `clip`, `clip0` (start in the clip, s) and `rate` to a choreography segment that starts and ends on shot cuts; its `at`, `yaw` and `ground` place the dancer. Example: RL-04 in `src/storyboard/rl_beyond_the_maze.py`. There is no blending with authored moves. What `main.js` (`loadClips`, `playClip`) does:
- load the clip with `MotionClip.load(url)` (`motionclip.js`), refuse it if `!clip.passed`, and make sure the clip's `vrm` is the outfit on stage;
- for that member and time span, call `idol.applyMotion(clip.sample(t - start), dt, { x, z, yaw })` instead of `idol.apply`;
- call `hideCoveredSkin(idol.vrm)` (`coveredSkin.js`) once per idol that plays clips;
- blend or cut between authored moves and the clip (cut on a shot change is simplest), then run the Q1 coverage scan and the `QA:` line, which have never been run on clips.
**5. Using a clip in a music video.** Put the solved clip in `songs/<song>/motion/<name>.json` and name it on the cue:

- `clip`: file name without `.json`; `clipStart`: seconds into the clip; `clipRate`: playback speed (fit the dance's pulse to the song's beat); `clipOpen`: optional `[[t0, t1, degrees]]` in song time, lifts both arms away from the body where hands brush the thighs.
- `clipHits`: optional `[[song time, clip time], ...]` instead of `clipRate`: each captured pose lands on its beat, hangs, then snaps on. `clipStyle` adds body accents on those hits (`src/web/src/motion/clipstyle.js`; example: the pair dance in `src/storyboard/catalyst.py`).
- The clip's first hip position is placed on the cue's `at`, turned by its `yaw`. Face, gaze and singing mouth still come from the cue.
- `main.js` refuses to start if the clip did not pass the gate, was solved for another VRM or outfit, or is shorter than the cue. Solve one clip per performer and outfit.
- `scripts/motion_qa.mjs` checks the played frames together with the partner; the cue still has to pass it.

Example: `dance_seol` and `dance_bomi` in `songs/03-memoryleak/motion/`, from https://mixkit.co/free-stock-video/dynamic-choreography-by-a-girl-on-the-street-at-night-51304/ (Mixkit free video licence: music videos and commercial projects allowed; the licence does not settle rights in the choreography). Source seconds 9.5–12.4, rate 0.86. The whole video did not pass the gate; this window did, with unchanged limits. The source video is not in the repository.

**When changing the code:** run `scripts/mocap.sh test` (35 tests), re-solve the known clips, compare the numbers with the table below, and inspect frames. After editing `src/web/studio/mocap.js` or `src/web/src/*.js`, rebuild with `cd src/web && node build_mocap.mjs` (`compare` renders with the built bundle).

## How it works
| Step | File | Notes |
|---|---|---|
| Landmarks | `tools/mocap/extract.py` | MediaPipe Tasks pose, hands and face, called directly. 120-frame chunks cached in `work/mocap/`; a stopped job resumes at the next chunk. Also detects cuts and camera motion. |
| Rig | `rig.py` | Rest pose, bone lengths, elbow/knee hinge axes, soles and collision capsules measured from each character's VRM |
| Raw retarget | `solve.py` | Direct landmark-to-bone directions; the baseline to compare against |
| Repair | `repair.py` | Left/right swaps, glitches, confidence-weighted smoothing and gap filling, camera tilt, standing balance, joint limits, one-way hinges, ground, foot lock + leg IK, arm collisions |
| Validation | `validate.py`, `limits.json` | Measured on the final rotations only. `scripts/mocap_render.mjs` refuses failed clips unless `--review` is given |
| Playback | `motionclip.js`, `Idol.applyMotion` | Sampling depends on time only, so renders stay deterministic |

Clip format `stem-motion-clip` v1: fps/timestamps, local quaternions per humanoid bone, hips path, expressions, foot contacts, confidence, source (file, sha256, license, author, URL), pipeline versions, QA result.
Space: +x character's left, +y up, +z forward, T-pose = identity. VRM0 rigs flip x/z at playback.
Clips are solved for one character's proportions; run `solve` again for another character (landmarks come from the cache).

## Results (2026-12-27)
YUL. Each cell is raw -> repaired.

| raw -> repaired | jumpingjack | armstep | twostep | burpee | authored |
|---|---|---|---|---|---|
| limit violations (% frames) | 100 -> 0 | 100 -> 0 | 100 -> 0 | 100 -> 0 | 100 -> 0 |
| elbow/knee bent the wrong way (frames) | 637 -> 0 | 67 -> 0 | 146 -> 0 | 82 -> 0 | 329 -> 0 |
| elbow behind torso (frames) | 0 -> 0 | 0 -> 0 | 7 -> 0 | 0 -> 0 | 0 -> 0 |
| one-frame pops | 8 -> 0 | 21 -> 0 | 19 -> 0 | 24 -> 0 | 65 -> 0 |
| jitter > 7 Hz (m/s2) | 87.23 -> 2.7 | 43.29 -> 5.64 | 38.75 -> 6.74 | 137.7 -> 2.38 | 19.27 -> 4.87 |
| planted-foot slide (cm/s) | 93.44 -> 0.25 | 65.4 -> 0.03 | 76.72 -> 1.77 | 33.03 -> 0.13 | 47.91 -> 0.07 |
| ground penetration (cm) | 19.13 -> 0.06 | 4.77 -> 0 | 16.62 -> 0.23 | 20.51 -> 0.06 | 10.61 -> 0.01 |
| self-collision (% frames) | 12.69 -> 0 | 70 -> 0 | 24.49 -> 0.68 | 35.09 -> 0 | 17.5 -> 0 |
| self-collision (max cm) | 3.84 -> 0 | 3.94 -> 0.46 | 12.31 -> 1.95 | 8.54 -> 0.4 | 14.09 -> 1.2 |
| standing off balance (cm) | 20.3 -> 3.8 | 23.3 -> 1.9 | 0 -> 0 | 20.8 -> 4.5 | 22.6 -> 2.9 |
| misread (% frames) | 0 -> 0.1 | 0 -> 3 | 0 -> 1.4 | 0 -> 1.2 | 0 -> 2.8 |
| gate | PASS | PASS | PASS | FAIL: low_confidence_span_s: 1.33 > 0.5 | PASS |
| solve + repair + validate (s) | 1.62 | 0.6 | 0.85 | 0.87 | 1.28 |

- "Limit violations" is 100% for raw partly because the raw retarget leaves the elbow/knee twist undefined; do not read it as 100% visibly broken frames.
- `authored` is our own YUL choreography, rendered and captured again, so the true joints are known. Mean joint error relative to the hips: **12.3 cm raw, 7.3 cm repaired** (hands 12.1, elbows 10.0, knees 12.1, feet 10.0, head 4.7). One clip only. This clip was also used while tuning.
- Thresholds were set during development on these same clips, and `low_confidence_span_s`, `misread_frames_pct` and `off_balance_cm` were added after looking at failures. They are not proven on unseen videos.
- Speed, two-step clip (1080p), GPU job run alone: 133 frames in 7.0 s (19 fps), 323 MB GPU memory added, utilization peak 37%, mean 15%. Solve + repair + validate takes 0.5 to 1.9 s per clip.
- CPU, arm-step clip (720p): 96 frames in 13.8 s (7 fps), passes the gate. Pose model alone on the same 300 frames: 56 ms/frame CPU, 9 ms GPU.
- Tests: 29 pass, including browser-versus-Python joint parity (< 1 mm) and refusal of failed clips. Interrupt and resume was checked on a real clip.
- MV renderer: Backpropagation stills at 40 s and 75 s are byte-identical with and without the `character.js` addition.

- Sleeve twist: the first version twisted the upper arm up to 107 degrees to orient the elbow, and skin showed through the front of YUL's hoodie shoulder in three clips although the gate said PASS. A twist sweep on YUL and HAEON (casual hoodies) showed skin from about +40 degrees forward, and only near -100 the other way. `hinge_twist_arm` was set to [-95, 50] and on 2026-12-27 to [-70, 50] (a patch was still visible on YUL in the two-step at 3 s, which the first check missed), and `arm_twist_straight` 30 for nearly straight arms; `validate.py` checks the range (5 degrees tolerance). Cost on `authored`: hands 11.8 -> 12.1 cm, misread 0.3 -> 2.5 % (gate 3 %), max collision 2.01 -> 2.95 cm (gate 3 cm).
- `peak GPU memory` in the evaluation table is for the whole device and includes other jobs that ran at the same time (12.9 GB on the SEOL clips); only the 323 MB run above was measured alone.

## Remaining visual artifacts (seen in rendered frames)
1. **Knees.** Standing figures look slightly crouched at `--az 90`. Single-camera depth is the cause; from the front it is barely visible. Limiting the bend by the leg length seen in the picture was tried on 2026-12-27 and dropped: on `authored`, where the truth is known, the knees are already too straight (median 27 instead of 58 degrees) and it raised the error from 25 to 28 degrees.
2. **Floor work.** A supporting hand now goes to the floor (`floor_hands`): the arm stretches and the body sinks by at most 12 cm. Where that is not enough (two-step around 2 s, end of the burpee's bend) the hand still hovers a little, and so does the seat.
3. **Burpee is rejected.** The legs are hidden behind the body for 1.33 s and the pose there is a guess (standing bend instead of a plank). The gate refuses it, correctly.
4. **Skirts.** SEOL's default costume, whose skirt let the thigh through, is retired; her clips now use `v2_street_a` (trousers), and both pass the gate. In that outfit some ankle skin shows through the boots when the foot bends far. For other skirts: no underwear was visible in the inspected frames, but the Q1 coverage scan does not run on mocap clips. Sitting, kneeling and squatting in skirts is allowed (owner 2026-12-18, PRODUCTION_BIBLE 4.1a), but must be inspected at 1:1. On models with skirt chains, `solve` therefore lists the times when a thigh is lifted more than 40 degrees (`qa.review` in the clip, `REVIEW` lines, "CHECK SKIRT" in comparisons). This is a note, not a gate failure. It is conservative: it measures the thigh, not the cloth, and also fires on outfits that only inherit skirt bones (cyber_suit).
5. **Softened accents.** Smoothing takes the edge off very fast hits.
6. **Sleeves.** Skin poked through the hoodie shoulder when the upper arm twisted far (YUL two-step around 3 s, HAEON `mudra`). `src/web/src/coveredSkin.js` now drops shoulder, upper-arm and chest skin that lies fully under a top, once, in the rest pose. Tops without real sleeves are skipped (it cut holes at the armholes of SEOL's `v2_street_a`). Checked in frames of YUL, HAEON and SEOL. It is used by the mocap review page only; music-video rendering is unchanged, so call `hideCoveredSkin(vrm)` there too before using a clip in an MV. BOMI and non-default outfits were not checked.
7. **HAEON:** a stray hair arc above the head while moving. It also appears with authored choreography, so it is a hair-spring issue that predates this work.

8. **Hand contacts.** Palms that meet and face each other are pressed together, and a loose clasp is brought together without overlap (`press_palms`; hands count as 2.8 cm thick, not as 6 cm tubes). Crossed or interlaced fingers and hands resting on the body are still not matched. Loose clasps are not measurably better: in `authored` the wrists stay 14 cm apart on average where the true gap is under 6 cm. The visible gain is on flat, pressed palms (arm-step, `mudra`).

Face motion is extracted and applied but was not reviewed in close-up.

## Hands (revised 2026-12-27 after the owner found them strange)
- **Left/right was swapped.** The extractor assumed MediaPipe labels hands for mirrored video. It does not: on jumping jacks, 88 of 88 checked hands carry their real side. Right hands got 35 % weight, and depth-mirrored fits of the wrong side were preferred. Wrong-side hands are now dropped (`hand_side_ok`, extract version 7).
- **The thumb opened when it should close** (sign error in the clip convention). It now follows the angles of the measured thumb, with limits and a relaxed default.
- **Impossible wrists are ignored:** more than 75 to 100 degrees off the forearm, or a jump away from the neighbouring frames.
- **Small wrist bends are halved** (`soften_wrist`): the avatar bent 27 to 29 degrees on jumping jacks where the picture shows 12 to 15. Bends over 60 degrees stay. Costs accuracy on the two-step's supporting hand (12 -> 17 degrees).
- **Hanging straight arms** lean towards palm-to-thigh (`hanging`), because small dark hands beside the thighs are often read palm-forward. A deliberate palm-forward hanging arm is weakened too.
- Result on `authored`, against the true hands: palm direction error left 56 -> 27, right 38 -> 34 degrees; finger direction left 29 -> 17, right 25 -> 20. One clip, also used for tuning.
- A crash on videos where a joint is never visible (seated or cropped people) is fixed.

## Body parts outside the picture (2026-12-27)
The pose model returns a position for every joint, also for those it cannot see, and that position is invented (HAEON `mudra`: one leg kicked out although the dancer's lower legs are cut off). `rest_unseen` in `repair.py` now handles joints that are out of the picture for more than 0.25 s:
- **Legs** stand under the body. **Hips** out of the picture: upright trunk under the shoulders. Chest-up videos used to be refused as untracked and can now be solved.
- **Arms** keep the model's estimate. Hanging, or reaching towards the edge, was worse (hand error 26 cm with the estimate, 38 to 42 cm with the others, side crop).
- `pipeline.repair.unseen_pct` in the clip lists what was missing. The gate still rejects clips whose legs were never seen: a calm pose is not a measurement.

Mean error in cm against the true pose, `authored` cropped so that parts leave the picture (one clip, YUL):

| crop | knees before -> now | feet before -> now | head before -> now |
|---|---|---|---|
| below the knees cut off | 19.8 -> 16.1 | 21.7 -> 17.2 | 6.1 -> 6.1 |
| below the waist cut off | 16.6 -> 16.0 | 19.4 -> 17.1 | 4.5 -> 2.5 |
| one side cut off | 20.2 -> 16.1 | 37.5 -> 17.6 | 9.3 -> 4.8 |
| chest-up | refused -> 16.6 | refused -> 17.4 | refused -> 2.2 |

A seated person with the lower legs cut off becomes a standing one: from the picture alone it is not known what carries the body. Parts that are in the picture but hidden (`ddr`, `stanky`, the burpee) are not covered by this.

## Phase 3: several people (2026-12-28)
```bash
scripts/mocap.sh group VIDEO --name NAME --people 4 --cast bomi,yul,seol,haeon --start S --end S [--no-stabilise] --license L --author A --url U
scripts/mocap.sh compare NAME x --h 540          # reference | same camera / raised | from above
```
`--cast` is the order from left to right at the start of the span. Use one uncut shot. Output: `NAME.json` (group), one ordinary clip per member, `report.json`.

| Step | File | Notes |
|---|---|---|
| Stabilise | `people.py` | Background corners followed by optical flow from one keyframe per second; stops at a hidden cut. The existing camera check then measures what motion is left. A camera that travels sideways leaves parallax that this cannot remove. `--no-stabilise` for a tripod |
| Detect | `people.py` | EfficientDet-Lite2 (MediaPipe model, Apache-2.0 according to Google's model page; not checked further). Passers-by are dropped by size |
| Identities | `people.py` | Outfit colours plus motion, run forwards and backwards; where the two disagree the frame stays undecided. Needs outfits that differ |
| Pose | `people.py` | One crop per dancer; a body found in two crops counts once and goes to one dancer |
| Floor | `group.py` | Camera height, pitch and focal length from everybody who stands straight; feet are placed by their floor position in the picture. One scale for the formation, assuming adults (1.27 m ankle to shoulder) |
| Hidden arms | `repair.py` `bridge_arms` | While elbow and wrist are both unseen the arm turns with the chest, from where it was last seen to where it is seen next. A plausible guess, not a measurement |
| Partners | `group.py` | Overlapping bodies are moved apart mostly in depth (left and right were seen, depth was not; the hidden dancer goes behind) and solved again; the best round is kept |
| Held hands | `group.py` `hand_contacts` | Two hands that stay together for 0.6 s in the picture and in space are joined instead of pushed apart. Tested on synthetic dancers only: nobody holds hands in `hylt4` |
| Outfit | `--outfit basic` (default) | Plain T-shirt, trousers, sneakers, one shirt colour per member (owner 2026-12-28). Build once: `.venv-mocap/bin/python tools/idolforge/fit_basic.py` |
| Gate | `limits.json` `group_gate` | New limits for the group, set on this one clip; every member must also pass the unchanged single-person gate |

Result on `hylt4` (28 s, 4 dancers, "How You Like That" cover, 100.6 to 128.6 s):

| Check | Value |
|---|---|
| Group checks | all pass: left-right order wrong 0 %, placement error 2.1 % of body height (95th percentile 5.9 %), partner overlap 15 cm -> 0.5 cm, 17 position swaps |
| Camera after stabilising | 0.8 % pan per second, 5.6 % zoom (removed: 14 % shift, 22 % zoom) |
| Jerks and self-overlap | none left: 0 pops, deepest self-overlap 2.2 cm (limit 3) |
| Q1 coverage scan | 0 of 839 frames in five views (`mocap_render.mjs --group ... --scan`); BOMI's old dress triggers it as a control |
| Members | **all four still fail**: arms hidden for 1.0 to 4.7 s (limit 0.5), misread 3.2 to 13.1 % (limit 3) |

So the clip is for review and may not be used in a video. The two failures left come from the footage: one camera cannot show an arm behind a body. Misread frames are partly the price of the fixes: pushing hands out of the body moves visible arms (SEOL went from 5.6 to 9.5 %, HAEON improved from 6.3 to 3.2 %). Moving partners apart shifted somebody by up to 36 cm for a moment. Order and placement are measured against the same landmarks that drive the solve, not against independent truth.

Clips, report, comparison and the reference video: private release `mocap-group-20261228` (`scripts/restore_release.sh --all`; the `-v2` file is the current result).

Videos looked at and not used: AIST Dance Video Database (needs an application form, and a commercial licence for products); `V7yCe_6BeZo` (zooms all the time); `UritfAeiraI` (many cuts). `sEZFvm7BZOk` (4K tripod, five dancers at 87 to 108 s) is the next test (not in the release).

## Unseen videos (2026-12-27)
Not used to set any threshold. All three are refused by the gate, for real reasons:
| Clip | What it tests | Gate |
|---|---|---|
| ddr (HAEON) | full body, arms holding a bar behind the back | FAIL: arms hidden 9.9 s, 1 pop |
| stanky (HAEON) | full body, hands behind the back | FAIL: hands hidden 2.6 s, off balance 24 cm (deep lean) |
| mudra (HAEON) | seated hand gestures, legs under a sari | FAIL: lower legs never visible, slow zoom, and 56 % misread because the standing legs differ from the visible knees. Only the upper body is usable |

So there is still no unseen full-body clip that passes. A suitable one shows the whole body, both hands in view, from a fixed camera.

## Reference videos and licenses
| Clip | Source (Wikimedia Commons) | License |
|---|---|---|
| jumpingjack | Performing jumping jacks near the ocean, THE BODY GUIDE | CC BY 3.0 |
| armstep | Simple step demo, Secarver7 | CC BY 3.0 |
| twostep | Demonstration of a 2-step, VincaniTV | CC BY 3.0 |
| burpee | Burpee How To, Gyglim | CC BY-SA 3.0 (share-alike) |
| ddr | Man playing Dance Dance revolution, PkGam | CC BY 3.0 |
| stanky | Stanky Leg - Tutorial, El Martial | CC BY 3.0 |
| mudra | Double hand gestures lesson in Bharatanatyam dance (2019), Antara Bhadra - Sraddhanjali | CC BY 3.0 |
| hylt4 | "How you like that" Dance Cover by SEV from Taiwan, SEV Single Eyelid, https://www.youtube.com/watch?v=JIUw38gz-nM | YouTube Creative Commons Attribution |

Credit the author if a comparison video is ever published. A license on the video does not settle rights in a choreography or in a person's likeness.

- Code: MediaPipe and opencv-contrib-python Apache-2.0; numpy and scipy BSD-style (from package metadata and MediaPipe's LICENSE file).
- Models: Apache-2.0 according to Google's `litert-community` model pages on Hugging Face, which cite the model-card PDFs. The PDFs themselves were not read. The cards exclude surveillance and identity recognition.
- No XR Animator code is used.

## GPU note
On this machine the loaded NVIDIA kernel module (580.178.04) does not match the installed libraries (580.196). `scripts/gpu_env.sh` uses matching libraries from `.tools/nvidia/`; nothing on the system was changed. The permanent fix is a reboot by the machine's owner.

## Next
- Phase 3, rest: really recovering hidden arms (second camera or a learned motion prior), held hands on real footage, a second and third group video.
- Phase 4: moving cameras. Clips with cuts, pans or zooms currently fail the gate; a background without texture (sea, sky) cannot be checked, see `checked_frames_pct`.
- Artifacts 1 and 3 are limits of the landmark model and the reason to try GVHMR or GEM-X next, after checking their licenses.

## Group capture: two options added for SHORTCUT (2026-12-30)
- `--outfit bomi=KEY,haeon=KEY`: solve each member on their own costume.
- `--calibrate S:E[,S:E]`: a window in which nobody stands straight has no floor ("only N frames show somebody standing straight"). Name other
  moments of the **same take** where they do; their frames are used for the floor only. The tool compares the background and refuses when
  the camera moved (tutorials are often re-framed between sections). No gate limit is changed by either option.
- Finding a window: hidden arms fail the gate. Read the `lowconf` spans, then cut the window between them.
