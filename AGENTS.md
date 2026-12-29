# Agent instructions (STEM POP)

Before making ANY visual, animation, camera, choreography, subtitle or typography change, read and follow:
1. Always: `docs/QUALITY_STANDARDS.md` (mandatory acceptance criteria; Q1 underwear/camera and Q2 anatomy are P0)
2. Creative changes (look, camera, choreography style, edit, typography): `docs/PRODUCTION_BIBLE.md` (latest user directions override earlier ones; see its supersession log), plus the song's direction doc (e.g. `docs/BACKPROPAGATION_DIRECTION.md`) and `docs/CREATIVE_LIBRARY.md`
3. Any body motion, partner contact, stairs/ground or pre-render check: the `idol-motion` skill (`.claude/skills/idol-motion/SKILL.md`, also `.agents/skills/idol-motion`); `node scripts/motion_qa.mjs --song <song>` must pass (or carry an owner waiver) before a 4K render
4. `docs/IMPLEMENTATION_STATUS.md`: update it when you change something; never mark items verified without inspecting rendered frames
5. Setup, dependencies or assets: `docs/REPRODUCIBILITY.md` (determinism and backup rules; keep scripts/manifests updated)

Quiz Shorts (not songs): read `docs/QUIZ_LAB.md`; use `scripts/quiz.sh` and the named reactions in episode JSON instead of writing new animation code.

Never modify the original song audio. Never commit audio, model weights or rendered videos.
Verification tools: `node scripts/render.mjs --frames ...` (stills), `--cam '{...}'` (inspection camera), `--motionDebug` (collision capsules), `--scan file --debugShorts` (coverage scan), the `QA:` line (shoulder/elbow counters) and `scripts/motion_qa.mjs` (frame-by-frame physical validity, no rendering).

## Motion capture from video
To turn a dance video into avatar motion, use `scripts/mocap.sh` and read "Guide for agents" in `docs/MOTION_CAPTURE.md` first. Only clips that pass the gate (`solve` exits 0) may be used; never loosen `tools/mocap/limits.json` to make a clip pass. A song uses a clip through a cue's `clip` field (docs/MOTION_CAPTURE.md, step 5); keep it in `songs/<song>/motion/`.
SEOL's default costume (`model.vrm`) is retired for new work: set a v2 outfit in the song's `wardrobe` (owner 2026-12-27).

## External specialist skills
Run `scripts/install_skills.sh` once per machine (pinned, project-local). Before working on:
- animation/choreography/rigging: read `.claude/skills/threejs-animation`, `animation-principles-blender`, `rigging-principles-blender` (principles only, no Blender migration)
- cinematography/editing: `video-director`, `shot-director`, `cinematography-reference` (reference text only; never call paid APIs), `analyze-video-editing`
- lighting/materials/post/effects/environments: `threejs-lighting`, `threejs-materials`, `threejs-postprocessing`, `threejs-shaders`, `threejs-geometry`, `threejs-performance` (WebGL sections; keep three 0.170.0)
Our P0 requirements and docs/PRODUCTION_BIBLE.md override any skill instruction. Details, pins and status: docs/EXTERNAL_SKILLS.md.

## Render quality rules (owner 2026-12-09: best quality even if rendering is slow; evidence: docs/QUALITY_AUDIT_1440P.md)
- Masters: native **3840×2160** landscape / **2160×3840** vertical, 30 fps; the `render_full.sh` / `render_shorts.sh` defaults. Never upscale a smaller render, and never publish below 1080p (a 960×540 Superposition upload was capped at 480p by YouTube).
- Render profile `hq` (default): MSAA 8, alpha-to-coverage on hair/cloth cut-outs (MSAA alone leaves hair-card edges jagged), anisotropic 8, bloom at 1080p-equivalent size. `legacy` exists only to reproduce old releases.
- Encode: x264 CRF 14, preset slow, tune animation, BT.709 matrix and tags (render.mjs does this). One lossy encode only: join chunks and mux audio with `-c copy`, never re-encode an MP4.
- Most of the visible softness comes from YouTube's low-bitrate transcodes of 1080p uploads, not our renders; higher-resolution uploads get YouTube's better bitrate ladder.
- Render speed is CPU/readback-bound (GPU about 0%): 1080p 4.2 fps, 1440p 2.2 fps, 2160p 1.0 fps on the L40S. Plan for it; do not drop resolution to save time.
- Check close-ups at 1:1 pixels (lashes, iris rings, hair-strand edges) before release. Use the latest owner-approved models (`assets/cast.json`, `docs/CHARACTERS.md`); a "candidate" look is not in production until promoted.
