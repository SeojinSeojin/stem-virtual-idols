# UNDER PRESSURE — PV = nRT

A crystal sphere passes between two performers and becomes a lab sample, a window into the gas, then the central light of a performance stage. The first cut is eye to eye. YUL takes the compression challenge, HAEON takes command of the heater, and their roles continue to trade through the first law. At the end they find each other’s gaze and share the lens.

- [Shot list and lyric timing](STORYBOARD.md)
- [Machine-readable shot and caption plan](storyboard.json)
- [Composition boards](boards.html)
- [Timed storyboard playback](review.html)
- [Character provenance and checksums](character-provenance.json)

## Audio and edit

| Measurement | Result |
|---|---|
| Original | Owner-supplied `songs/03-pvnrt/pvnrt.mp3`, stereo MP3 at 48 kHz |
| Duration | **57.240 s** reported by FFprobe. **57.200 s** decoded after encoder padding, used for the edit. |
| Pulse | **152.00 BPM**, 141 detected beats, 35 candidate downbeats. Median beat interval about 0.395 s. The four-beat phase is a low-frequency heuristic with a score of 1.80. |
| Opening / verse | Eye cuts on the 0.766 and 1.440 s beat candidates. Verse enters around 12.88 s. The strongest nearby backing entrance at 14.68 s supports the collision sequence. |
| Kinetic / formula | Low-end falls away around 27.35 s. The 28.93 s backing entrance motivates the cut from the trajectories to the thermal stage. A second candidate entrance at 30.53 s supports the load lift. |
| Final hook | The detected backing pause at 42.10–43.60 s lies beneath the chant entrance. Start the final stage shot at the lyric cue near 41.90 s and let crystal lighting respond to the backing accents near 43.19 and 44.77 s. |
| Ending | Last aligned lyric ends near 55.96 s; vocal level is nearly gone by 56.40 s. Paired ending pose carries through the remaining source. |

The hook and two law lines cover about 0–12.74 s, the verse about 12.88–28.94 s, formula rap about 29.06–41.80 s, and the final hook about 41.90–55.96 s. The activity detector found no two-second vocal-free spans. Backing-stem pauses and vocal activity are separate measures. The visual lead alternates regardless of singer count, which the stem and ASR do not establish. Treat cut accents as candidates pending playback, particularly formula syllables, opening and finale pickups, and law names with inconsistent ASR. The supplied sheet’s single kinetic-energy line is supported by the independent transcription. Its two-shot split is on the aligned onset of 이분의 at 27.80 s.

The 26 shots include 12 close-ups (46%), nine bust or waist-up shots (35%), four full-body shots (15%) and one science insert (4%). By screen time the split is 37/45/17/2% rounded, because the paired apparatus and equation shots hold longer than eye and reaction inserts. YUL and HAEON each get seven solo features with 11 shared shots and one apparatus-only insert.

[Beat grid](beats.json) · [Musical event candidates](event_candidates.json) · [Word alignment](alignment.json) · [Independent ASR](transcription-asr.json) · [Korean captions](subtitles-ko.srt) · [English captions](subtitles-en.srt)

## Cast and wardrobe

Use owner-approved YUL HairSet 027 in gold with the soft-glamour oval face, amber jewel irises, taupe makeup and rose-beige lips. Use owner-approved HAEON HairSet 020 in black with his v3 face, rebuilt mouth and warm brown irises. The final production archive was restored into this worktree and all ten male model, identity-base and outfit hashes matched the source commit. I inspected its hair, expression and production-outfit comparison boards. Shape, makeup and textures on head and eyes stay pinned to the final assets.

The approval and build are recorded in [the character-development commit](https://github.com/SeojinSeojin/stem-virtual-idols/commit/5e22cb13ed8273bed7ec7a506e46006217d5ce36). The final models and the comparison renders are in the [private group-refinement release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/group-refine-20261209).

| | Lab and molecular continuity | Thermodynamic Stage | Palette |
|---|---|---|---|
| YUL | Champagne satin stand collar, opaque charcoal trousers, brushed amber clasp. Molecular light skims the same garment. | Stage preset silhouette, proposed garment-only champagne-gold panels over espresso and dark wine. | Champagne **#DEC49A**, amber **#D08C45**, espresso **#221A1B** |
| HAEON | Pearl structured jacket, midnight tapered trousers, dull silver closure. | Stage preset silhouette, proposed garment-only pearl jacquard over midnight tailoring. | Pearl **#EAE8E2**, midnight **#14233C**, silver **#AABCCB** |
| Shared | Clear glass against smoky blue-black, a trace of lilac at grazing angles. | Same crystal bevel and metal collars in larger architectural forms. | Glass **#D7F0F4**, smoke **#101924**, lilac **#ABA8D5** |

First costume pass can use pinned stage VRMs as fit references. Recolor garment materials on song-local copies or narrowly scoped material instances after a coverage review. Avoid colored face lighting strong enough to change iris or skin identity.

## Acting and rehearsals

| Beat | YUL | HAEON | Shared blocking |
|---|---|---|---|
| Opening | Relaxed half-lid, then shifts toward partner | Returns glance, focus settles into a small smile | Eyes lead head by a few frames. Each hand meets a separate side of the sphere. |
| Compression | Smirk gives way to effort through torso and planted foot | Watches lever, then acknowledges partner with brow lift and soft smile | Keep action on one screen axis. Pass wand at sternum height, close receiver fingers before donor release. |
| Heating and amount | Small surprise, one readable step back, then re-enters for capsule | Curious then assured, follows piston with eyes before chin | Alternate amplitude. One leads while the other reacts. Capsule never floats between disconnected hands. |
| Kinetic and first law | Small late smile then deliberate work accent | Leads counterrotation and heat cue | Weight changes before arm sweeps. Frame handoff and heat/work directions with open palms below cheeks. |
| Zeros and finish | Focused latch hit, then playful glance | Calm thermostat cue, then follows cooling plume with eyes | Flat palm, low crossed wrists, outward insulating panels. Finish with a shared breath and camera look. |

Block the torso, feet, gaze and single main action before adding finger shapes or secondary motion. Use eye and blink morphs independently of viseme intensity and check the approved mouth shapes at actual consonants. For a single lead in the recording, assign the foreground performer as visual lead and give the partner a reaction or silent count. A stereo mix and an isolated vocal stem cannot establish individual singer identities. Keep small asynchronous blinks and settling motion, with softened elbows, controlled shoulder elevation and neutral wrist alignment. Check grips from front, profile and three-quarter through anticipation, contact and release.

## Scientific visualization acceptance

- [ ] **Boyle.** Seal a fixed count and thermostat the gas. Set a one-axis piston stroke to halve its physical volume at constant cross-section. Show endpoints such as 24 markers at V and 24 at V/2, with mean kinetic energy unchanged. The wall-hit rate grows at comparable faces over equivalent windows. Compute the gauge from the equilibrium state.
- [ ] **Charles.** A free loaded piston fixes the external pressure. For a fixed amount, 300 K → 600 K gives V → 2V at equilibrium, with the same particles and a higher mean speed. Keep the piston free throughout this comparison.
- [ ] **Pressure law.** Show a visible mechanical latch on a separate rigid vessel. Duplicate the sample between endpoint comparisons at fixed V and n. At 300 K → 600 K, absolute pressure doubles in the same idealized model.
- [ ] **Avogadro.** Add 24 like-mass markers to 24 already present and double physical volume at the same P and T after equilibration. Keep the observation scale fixed and show equal number density. Capsule and port act as staging shorthand for an input of equilibrated gas.
- [ ] **Kinetic theory.** Use three independent zero-mean Gaussian velocity components with variance k_B T/m. At twice T scale all components by √2 for a controlled comparison of the same sample. Use persistent IDs and a spread of speeds, show individual short tracks, and label the ensemble mean ⟨E_trans⟩ = 3k_B T/2.
- [ ] **Particle implementation.** Seed once per state, use fixed-step or analytic reflected positions for stationary rectangular previews and show hits from swept boundary crossings. Render quasistatic piston moves as transitions between equilibrium snapshots. For a continuous moving-wall simulation, reflect in the wall frame and apply the process-specific thermal boundary or resampling where required. Do not derive instrument readings from a short noisy marker sample. Decorative trajectories sit behind the diagram and use a separate visual language.
- [ ] **Heat.** Show a weighed fixed-mass sample heated at constant pressure with the relevant c_p over a moderate interval where c_p is approximately constant. It stays in one phase. Label Q as energy crossing the boundary.
- [ ] **Work.** Show a closed gas lifting a constant load, with quasistatic P = P_ext. Boundary work W = PΔV is positive on expansion. Use absolute pressure including the external load and ambient pressure.
- [ ] **First law.** Q > 0 for input; W > 0 for work by the gas. Example Q = 5 energy units and W = 2 gives ΔU = 3. Illuminate the gas interior to represent the change and the load path for mechanical output. Internal energy is a state variable.
- [ ] **Zeros.** Isothermal ideal-gas expansion holds T and ΔU fixed with Q = W. Isochoric fixes V and sets boundary W = 0, with allowed heat transfer. Insulation sets Q = 0. Show an insulated loaded expansion doing positive work so ΔU and T drop. For quasistatic ideal gas with constant heat capacities use TV^(γ−1) = constant. No cooling inference for free expansion.
- [ ] **Labels.** All temperature axes and ratios use kelvin and pressure axes use absolute units. Hyperbola P(V) holds n,T fixed; V(T) is linear at fixed n,P in the ideal model. Hold axes and conditions on screen together, using a cut-spanning overlay if the lyric passes too quickly.

## Layout and rendering

Compose the shot cameras for 3840 × 2160 and 2160 × 3840 at 30 fps for the full source duration. Use eye-level or slightly elevated cameras and a 20–30° vertical FOV starting point in landscape for portraits. Use approximately 30–40° for medium and 35–45° for full-body. Back the camera away when tightening perspective. Portrait uses deeper blocking, with eye lines offset diagonally. Keep the stage axis and stage action, with separately selected yaw, target and lens distance per shot. In portrait, start with a caption baseline near 79–84% of image height and an 8–12% side inset. Landscape starts near 89–95% height with an 8% side inset. Adjust against projected hand, face and diagram bounds and mobile UI. Pretendard with a thin outline and soft halo. Korean above English. Use one centered formula caption when both tracks read **PV = nRT**. Preserve independent KO and EN SRT tracks.

Keep Three.js 0.170.0 WebGL and the existing deterministic renderer. Use the approved VRM shaders as a baseline. Establish a broad, neutral three-quarter key with controlled fill, an amber/cool edge and eye catchlights. Use a grazing anisotropy-like sheen restricted to hair lighting if the shader and GPU budget permit. Maintain shadow cues at the jaw and feet and soft contact shadows on floor and plinths. Use bevels and reflection cards or a low-cost environment map for glass, split refraction and opaque passes and avoid overlapping coplanar transparent shells. Use separate draw order for instrument labels and particle paths. Prefer physically plausible selective highlights over broad glare. Start with ACES filmic exposure around unity for the environment, preserve the approved skin response, and calibrate with test stills. Match exposure through cuts. Limit selective bloom to bright set accents. Keep both eyes and equations sharp on presenter shots; rack focus in shots specifically marked for it. Compare MSAA on available render targets and 1.25–1.5× supersampling for troublesome alpha edges before locking output. Reuse the existing FFmpeg picture encode and original audio mux path. Avoid filtering or normalizing the mix.

The inherited specialist references support motion lead-and-follow, grip constraints, edit geography, separate measured/observed/interpreted review notes, lighting, GPU batching and selective post. Scenario Labs’ pinned storyboard, animation and rigging references supply a blocking and review method. EL4CTEO’s Blender skill catalogue serves as a reference for rendering, materials and lighting checks. Majid Manzarpour’s Blender image-to-3D workflow supports reference-based QA, with its mesh generation outside this plan. No third-party DCC scripts or paid services are needed for the storyboard. [Scenario Labs](https://github.com/scenario-labs/skills) · [EL4CTEO](https://github.com/EL4CTEO/blender-skills) · [Blender Game Skills](https://github.com/majidmanzarpour/blender-game-skills)

Before any production render, cover the shot extrema and blends with eye/hand projection checks, parallel front/three-quarter/side stills using the inspection camera, and Q1 coverage scans with visual follow-up. Require zero exposure and plausible shoulders, elbow hinges, planted feet and unbroken grip before approval. Review bilingual lines, equation dwell and graph axis labels at phone size, in both aspects. Compare stop/hold points against the actual mix. A still review only validates the inspected frames.

## Estimate

At 30 fps the 57.200-second decoded source requires 1,716 frames in each aspect before review iterations. Planning allowance per final-size frame on a comparable GPU is 0.12–0.45 s including readback, so 3,432 frames would take roughly 7–26 GPU minutes for image capture across both aspects. Budget 0.5–1.5 GPU-hours including probes, encode and sampled rerenders. Multiply by the actual hourly host rate. For example, at an assumed USD 2/hour this is USD 1–3 of incremental GPU time. Labor estimate is 24–40 hours across set/look development, choreography and face animation, science effects and QA. These are planning assumptions. Character studio still throughput does not benchmark effects, final anti-aliasing or full-length render cost.

## Reproduce the review packet

The [private storyboard release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/pv-nrt-storyboard) holds the immutable original and preview evidence. Verify the audio SHA-256 against `storyboard.json`. Download the cast archives by their pinned private release and verify the selected VRMs against `character-provenance.json`. Use only the named final production entries, with the reference renders available separately for comparison.

With the repository environment installed, put the verified original at `songs/03-pvnrt/pvnrt.mp3`. From the repository root:

```bash
mkdir -p work/03-pvnrt
ffmpeg -nostdin -i songs/03-pvnrt/pvnrt.mp3 -ar 44100 -ac 2 work/03-pvnrt/audio.wav
.venv/bin/python -m demucs --two-stems=vocals -n htdemucs -d cuda -o work/03-pvnrt/demucs work/03-pvnrt/audio.wav
.venv/bin/python src/audio/analyze.py songs/03-pvnrt
.venv/bin/python src/audio/events.py songs/03-pvnrt
.venv/bin/python src/audio/align.py songs/03-pvnrt --transcribe
.venv/bin/python src/audio/qc_alignment.py songs/03-pvnrt
python3 songs/03-pvnrt/review_exports.py
(cd src/web && node build_studio.mjs)
node scripts/character_preview.mjs songs/03-pvnrt/preview-shots.json output/03-pvnrt/previews --w 640 --h 640
```

Recomputed analysis stays separate from editorial shot starts and reviewed caption fields in `storyboard.json`. To update the packet after a timing review, apply the approved lyric and cut adjustments there and rerun the export. The FFmpeg output above is a decoded analysis copy. A local ignored `audio.mp3` symlink can point to `pvnrt.mp3` for the repository's standard render path.

The preview set contains two 640 × 640 beauty stills, independently framed 960 × 540 and 540 × 960 pair blocking stills, and an image of the six schematic composition panels. The measured first four-still studio run took 9.2 s including browser startup on this host with an NVIDIA L40S. These studio renders use the shipped stage outfits and simplified lighting. The costume proposals, scientific scenery and choreography are storyboard designs.

### Timing review

From the repository root run `python3 -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/songs/03-pvnrt/review.html`. The page uses the original local MP3, storyboard cut points and synchronized display lyrics. Jump to a shot or switch the aspect ratio during playback. The cut notes show the proposed camera, acting and transition. Studio stills stand in for the performances and the environment boards give the composition plan.

The [equation cues](equation-cues.json) are editorial display windows. The Boyle comparison holds across the chamber insert and reaction cuts. The kinetic-energy formula crosses the stage transition and gives way to the heat equation on the aligned delta syllable. The three zero conditions each get their own clear display window. Formula-only captions appear once on screen.

## Production render

The render timeline in `render-storyboard.json` is generated from the approved editorial storyboard by `src/storyboard/pvnrt.py`. The generator also writes the renderer cue file and accents. The dedicated SongWorld supplies the laboratory, molecular field, stage, chamber and process lighting. The original audio and all ten frozen VRMs are checked against the song’s manifests before rendering. See the [recovery manifest](RECOVERY.md) for the private source and chunk backups.

After installing the repository’s Node dependencies and restoring the song and pinned cast files, run these commands from the repository root.

```bash
scripts/render_pvnrt.sh landscape
scripts/render_pvnrt.sh portrait
```

Each command renders the complete 57.200-second sequence at native 4K with its own camera framing. Eight-second H.264 chunks use CRF 14, slow, animation tune and BT.709, and are joined by stream copy. The audio is lossless ALAC verified against the original mix decoded to 24-bit PCM. The source MP3 stays byte-identical. The renderer outputs under `output/03-pvnrt/`. The body and eye performance uses the approved stage outfits in this pass. The final lighting, graphics, and three environments use the song’s palettes while preserving the frozen model materials.

Generate the four separate opening camera test stills with the built character studio.

```bash
node scripts/character_preview.mjs songs/03-pvnrt/opening-blocking.json output/03-pvnrt/opening-blocking
```
