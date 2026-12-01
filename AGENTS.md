# Agent instructions (STEM POP)

Before making ANY visual, animation, camera, choreography, subtitle or typography change, read and follow:
1. `docs/PRODUCTION_BIBLE.md`: creative direction (latest user directions override earlier ones; see its supersession log)
2. `docs/QUALITY_STANDARDS.md`: mandatory acceptance criteria (Q1 underwear/camera and Q2 anatomy are P0)
3. `docs/BACKPROPAGATION_DIRECTION.md` (song-specific) and `docs/CREATIVE_LIBRARY.md`
4. `docs/IMPLEMENTATION_STATUS.md`: update it when you change something; never mark items verified without inspecting rendered frames
5. `docs/REPRODUCIBILITY.md`: setup, determinism and backup rules; keep scripts/manifests updated when adding dependencies or assets

Never modify the original song audio. Never commit audio, model weights or rendered videos.
Verification tools: `node scripts/render.mjs --frames ...` (stills), `--cam '{...}'` (inspection camera), `--scan file --debugShorts` (coverage scan), and the `QA:` line (shoulder/elbow counters).

## External specialist skills
Run `scripts/install_skills.sh` once per machine (pinned, project-local). Before working on:
- animation/choreography/rigging: read `.claude/skills/threejs-animation`, `animation-principles-blender`, `rigging-principles-blender` (principles only, no Blender migration)
- cinematography/editing: `video-director`, `shot-director`, `cinematography-reference` (reference text only; never call paid APIs), `analyze-video-editing`
- lighting/materials/post/effects/environments: `threejs-lighting`, `threejs-materials`, `threejs-postprocessing`, `threejs-shaders`, `threejs-geometry`, `threejs-performance` (WebGL sections; keep three 0.170.0)
Our P0 requirements and docs/PRODUCTION_BIBLE.md override any skill instruction. Details, pins and status: docs/EXTERNAL_SKILLS.md.
