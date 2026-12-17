# External Agent Skills

These are approved third-party skills, used as **reference craft** under our own documents. Precedence: user P0 requirements (zero visible underwear, believable anatomy, scientific accuracy, original audio, visible presenters) > `PRODUCTION_BIBLE.md` / `QUALITY_STANDARDS.md` > these skills.

Install or restore everything with `scripts/install_skills.sh`. It is project-local (`.claude/skills/`, with `.agents/skills` symlinked for Codex), pins each repo to a commit, and copies only allow-listed skill folders. No repo-level hooks, CI or scripts are installed, and the installer executes nothing from these repos.

Security review (2026-12-01): every SKILL.md listed below was read. External instructions are treated as untrusted guidance. No bundled script was executed except `video-director/scripts/qa_video.py`, which was audited first: it only calls local `ffmpeg`/`ffprobe`, reads frames with numpy/PIL, and makes no network calls or credential use.

| Repo | Skill(s) | Pinned commit | License | Purpose | Compatibility |
|---|---|---|---|---|---|
| github.com/win4r/video-director | video-director | `4ea7a14f5ef164587c39447387d270cd56a5c88b` | MIT | direction, timing, editing, review workflow, `qa_video.py` | Fits: our renderer already follows its build contract (time is the only input, deterministic frames) |
| github.com/CloudAI-X/threejs-skills | threejs-animation, -lighting, -materials, -shaders, -postprocessing, -geometry, -performance | `0e181866f095b5f06d005133876e926515390d95` | MIT | three.js techniques | Our three.js 0.170.0: the WebGL examples apply. WebGPU/TSL sections are **not** used, and the renderer is **not** upgraded |
| github.com/gitethanwoo/video-editing | video-editing, analyze-video-editing | `8b633c2d698410e523f95335aa6433766264cc7f` | MIT | edit analysis: measured / observed / interpreted layers | Principles only. Its `video_analyzer.py` (needs `uv`, optional `yt-dlp`) and `audio_listener.py` (**Gemini API key**) are **not used** |
| github.com/AustinZ21/cinematic-skills | shot-director | `0e5b3fe575740cd022d9ffdec7b7568684c885a5` | MIT | shot planning, one sealed move per shot, geography, review checklist | Fits as a planning and review vocabulary |
| github.com/fal-ai-community/skills | cinematography (installed as `cinematography-reference`) | `ca79376d624d244e601f9182fa80b5bf66efec9c` | MIT | lighting, lens and composition vocabulary | Its workflow calls the paid fal `genmedia` API: **never invoked**. Reference text only |
| github.com/scenario-labs/skills | scenario-blender-animation, scenario-blender-rigging, scenario-storyboards (installed as `*-principles*`) | `0a105d211a153584e697583b1f33d3562bcd6ab9` | MIT | animation principles (blocking, snaps, arcs, lead-and-layer, lip-sync rhythm), rigging and constraint checks, storyboard method | Blender-specific steps are ignored; the project is **not** migrated to Blender. The repo's `.claude/hooks` are **not** installed |
| github.com/scenario-labs/skills (2nd pin) | scenario-blender-lighting-rendering, -texturing-shading, -expert, -hair, -export (installed as `lighting-rendering-blender`, `texturing-shading-blender`, `blender-expert`, `hair-blender`, `export-blender`) | `65cdc363ac004173c644c0758265946c1fcdef22` | MIT | Blender lookdev, toon/NPR lighting, skin/eye shading, hair, glTF/VRM export (BOMI pipeline experiment) | Bundled scripts only launch Blender itself (`bx_export.py` subprocess = `bpy.app.binary_path`); reviewed 2026-12-08 |
| github.com/EL4CTEO/blender-skills | blender-core, -stylized-npr, -lighting-lookdev, -rendering, -facial-shapekeys, -hair-grooming, -animation, -export-pipelines, -asset-qa | `6a3a46fe136f07a00f27ac961d6cb3762057e7a0` | MIT | Blender 5.2+ API rules, toon setup, render/comp, shape keys, QA | Needs Blender 5.2 LTS+ → local `.tools/blender5` (5.2.5). Reviewed 2026-12-08: no hooks, no network; only `run_in_blender.py` spawns Blender/`wslpath`. Its plugin/npx/CLI installers are **not** used; our pinned copier is |
| github.com/EpicGames/unreal-engine-skills-for-claude-code-plugin | (none installed) | `0e27bde2b55c5d3f6948532f4296aaa3654d8f4b` reviewed | see repo | Unreal Editor MCP | **Not installed**: needs a running Unreal Editor with the ModelContextProtocol plugin; UE could not be obtained on this machine (no Epic-linked account: source repo 404, ghcr image 401). Its SessionStart hook only prints a context note in `.uproject` folders |

## Techniques adopted (with where they were applied)

| Technique (source) | Applied in | Status |
|---|---|---|
| Selective bloom: performers painted black in a bloom-only pass, then mixed with the clean scene (threejs-postprocessing) | `src/web/src/main.js` `renderSelective()` | implemented; verified in stills (see IMPLEMENTATION_STATUS) |
| Depth of field on close/medium shots, focus distance = camera-to-subject (threejs-postprocessing BokehPass) | `renderSelective()` | implemented; verified in stills |
| One main camera move per shot, sealed start/end, static first, geography before action, hold before reveal, no white flashes or unmotivated strobes (shot-director) | storyboard director's-cut pass (single diagonal master, whips reduced to the two valley reveals, flashes halved, valley establishing shot before close-ups) | applied in the 43.7–75.4 s pass; motion review pending owner playback |
| Cue every reveal to something; reads set the length; vary the pace; objects carry continuity, e.g. the gradient-orb motif (video-director principles 3–6) | song treatment (orb motif), shot durations in the director's cut | partially applied |
| Motion has weight: anticipation → action → follow-through, children lag parents, ration overshoot (video-director principle 9; scenario-blender-animation "snaps are authored", "lead with one part, layer the rest") | existing hit easing / `env3` envelopes; **not yet**: explicit 2–4-frame child lag | partial |
| Pop / flash / frozen-stretch scan, phone-size sheet, cut detection (video-director `qa_video.py`) | run on the rendered MV (`output/<song>/qa/vd_qa/`) | used; results in IMPLEMENTATION_STATUS |
| Measured vs observed vs interpreted labeling in reviews (analyze-video-editing) | review notes and reports | adopted as reporting convention |
| Three-point lighting with key/fill/rim and contact shadows (threejs-lighting) | existing key/hemi/rim lights and blob contact shadows on light floors | already present; no change this pass |

## Physical-validity investigation for idol-motion (2026-12-17)
Audited through the GitHub API (license file plus HEAD commit) before use. Nothing was installed blindly, no bundled script was run, and no paid API was called. Our own skill is `.claude/skills/idol-motion` (project code under the repository's terms). `install_skills.sh` never touches it.

| Source | HEAD reviewed | License | Decision |
|---|---|---|---|
| Project-N-E-K-O (vrm-physics) | `6bbf09b2` | Apache-2.0 | Technique only, no code copied: clamp spring-bone delta time, and remember that three-vrm collider radii are not scaled by the world matrix (our members are scale 1; partner colliders are built in world-scale units). |
| scenario-labs/skills | `ba5474f9` | MIT | Animation/rigging principles were already installed at the existing pins; we used their arcs/anticipation guidance (hand approach arcs, stepped pivots). |
| CloudAI-X/threejs-skills | `0e181866` (pinned) | MIT | `threejs-animation`/`-performance` guidance: no per-frame allocations in hot loops, deterministic updates. |
| EL4CTEO/blender-skills | `164b01d0` | MIT | Rigging/QA checklists only (joint ranges, foot contact). No Blender migration. |
| pixiv/three-vrm | `52e00602` (we use 3.3.3) | MIT | Runtime API only: `VRMSpringBoneCollider` + `VRMSpringBoneColliderShapeCapsule` for partner hair/skirt colliders, normalized humanoid rest frames. |
| three-mesh-bvh | `37ea8d77` | MIT | Evaluated for mesh-level checks on suspicious frames (peer three >= 0.159). **Not added yet**: the capsule guard plus rendered-still inspection covered the demo. It stays the planned next step for cloth-level checks (see docs/IDOL_MOTION.md). |
| dimforge/rapier.js | `9f638c53` | Apache-2.0 | Evaluated; **not adopted**. A WASM physics world is unnecessary for kinematic capsule/box queries; our analytic queries are deterministic and about 25 ms/frame for two members. |
| agentskills.io spec (agentskills/agentskills) | `83021e2b` | Apache-2.0 | `idol-motion` follows it: name equals the folder, description <= 1024 chars, SKILL.md well under 500 lines, progressive disclosure via `references/`. |

## Animation resources investigated
- **pixiv three-vrm-animation** (`@pixiv/three-vrm-animation`, the VRMA loader): compatible in principle with three-vrm 3.3.3. The repo ships only an 11 KB `test.vrma` test clip, with no dance or gesture library.
- **pixiv VRoid Project VRMA motion pack** (BOOTH): downloading requires a BOOTH login, and the license page could not be verified, so it is **not used** (brief: no authentication, no unclear licenses).
- **Community VRMA packs** on BOOTH: those checked were non-commercial. Not used.
- **Recommended next step (not done):** retarget clips from the CMU Graphics Lab Motion Capture Database ("free to use for any purpose") for natural base locomotion and dance accents. Layer our semantic choreography, hinge IK and acting on top. This needs a BVH-to-VRM retargeting pass with per-model rest-pose correction and a rendered review.

## Limitations
- These skills target general motion graphics, generative video or DCC tools. Their numerical defaults, such as hook text in 3 s and LUFS targets, do not override our song-specific direction or the immutable original audio. Loudness normalization in particular is **not** applied to the Suno audio.
- The independent-critic step from video-director requires a fresh-context reviewer. If one is used, it receives frames and briefs only, and the owner's review remains decisive.
