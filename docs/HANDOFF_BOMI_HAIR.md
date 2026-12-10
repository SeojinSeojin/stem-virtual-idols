# Handoff: BOMI V4 refinement + new-hairstyle exploration (2026-12-08)

Resume on any Linux machine with an NVIDIA GPU (L40S intended). Code branch: `experiment/bomi-hairstyles`
(includes all of `experiment/bomi-pipeline`). Private outputs: release `bomi-redesign-20261208` of
`SeojinSeojin/stem-virtual-idols-artifacts` (restored by `scripts/restore_release.sh`).

## Why we moved machines
The first machine's L40S was unusable: unattended-upgrades replaced the NVIDIA userspace libraries (580.196.07)
while the old kernel module (580.178.04) stayed loaded -> "Driver/library version mismatch"; everything ran on CPU.
On the new machine, check `nvidia-smi` first, and pin the driver: `sudo apt-mark hold nvidia-dkms-580-server`
(or exclude `nvidia-` in `/etc/apt/apt.conf.d/50unattended-upgrades`).

## Resume (new machine)
```bash
git clone https://github.com/SeojinSeojin/stem-virtual-idols.git && cd stem-virtual-idols
git checkout experiment/bomi-hairstyles
gh auth login                                   # account with access to the private artifacts repo
scripts/setup.sh                                # system pkgs, Node, .venv
scripts/install_skills.sh                       # pinned agent skills into .claude/skills
scripts/restore_release.sh                      # core assets incl. bomi-redesign-20261208 (V4 models, renders, boards)
# Blender 5.2.5 into .tools/blender5 (same pinned download + SHA-256 as experiments/bomi_pipeline/run_all.sh)
mkdir -p .tools && curl -fsSL https://download.blender.org/release/Blender5.2/blender-5.2.5-linux-x64.tar.xz -o .tools/b.tar.xz \
  && echo "6a93f1316ea794dec3027129fbc05f48b368184be25a8f993dd0301a6020a204  .tools/b.tar.xz" | sha256sum -c - \
  && tar -xf .tools/b.tar.xz -C .tools && mv .tools/blender-5.2.5-linux-x64 .tools/blender5 && rm .tools/b.tar.xz
nvidia-smi                                      # must work before HairDeck / GPU rendering
```
Rebuild + check V4 (deterministic): `.venv/bin/python experiments/bomi_redesign/build_variant.py V4`, then
`experiments/bomi_redesign/render_variant.sh V4 three` (bake + Three.js preview) and the Blender stills (see the
command in `make_v4_boards.py` docstring / `render_variant.sh blender`). Boards: `experiments/bomi_redesign/make_v4_boards.py`.

## Decisions already made by the owner (do not revisit)
- **V4 "Champagne Diva" is the main BOMI candidate.** Judge looks in the **Blender** renders: the Three.js preview
  (`three_preview/`) pushes skin pink and makes the jewel iris look harsh; `review/` (Blender) is what the owner liked.
- Eye makeup experiments (makeup.py looks: Rose Quartz etc.) were **rejected** ("muddy", "messy"): V4 keeps its
  original light makeup. Do not add eyeshadow.
- Iris: the deeper "jewel2" iris (recipe `V4`, was `V4_iris`), pupil 97% (`pupil_scale` 0.97), darker pupil centre
  (`pupil_core` 0.7).
- Closed-lid wrinkle: fixed (painted crease line removed, `eye_refine.py`). Down-gaze dark arc: fixed (iris mesh
  recessed 1.2 mm). Painted lower lashes: **removed** at owner request (they looked detached / wrinkled).
- Do not overwrite the production model (`assets/characters/bomi/...`). Never commit models/renders/audio.

## Current task: four new hairstyles on the V4 face (owner briefs, latest wins)
1. Wispy see-through bangs + soft C-curl bob  2. Elegant side-swept layered bob (6:4 / 7:3 part)
3. Soft flowing wavy lob (shoulder length)  4. Half-up bob with a delicate crystal / translucent ribbon accessory.
Quality: no exposed scalp / bald front parting (the owner's main complaint about the current bob is the **front**
top where the bangs split, not the back crown), no disconnected bangs, no jagged hairline, no plastic chunks;
tapered tips, natural layers, silky milk-tea / light-brown colour, good silhouette from every angle. Real geometry,
not scalp recolouring. Validate per style: front, three-quarter, side, elevated front (hairline/roots), rear;
same light/camera; comparison board **with the current hair as baseline**, for owner review before finalising.
**Tools must actually be used, and the report must say which ran, versions, outputs, blockers.**

### Tool investigation so far (cloned to `.tools/hair_repos/`, gitignored; re-clone at these commits)
| Tool | Commit | Licence | Notes |
|---|---|---|---|
| hyz317/HairDeck | 2f954d5 | Apache-2.0 (code + ckpts) | Image -> hair cards + spring-bone chains, GLB/VRM export. Needs CUDA GPU, Python 3.12, torch 2.8 (`requirements.txt`). **Image path** needs gated SAM 3 + DINOv3: the owner must accept their licences on Hugging Face (facebook/sam3, facebook/dinov3-vitl16-pretrain-lvd1689m) and `hf auth login`. **Point-cloud path** (`scripts/test.py pointcloud`, `hairdeck/testset`) needs only the HairDeck ckpt + Dora VAE: condition on a point cloud of a designed hairstyle on BOMI's head. Downloader: `scripts/setup/download_weights.py --only hairdeck dora ...`. Not run yet (no GPU). Ships its own Blender 4.2 + VRM add-on. |
| riel-gab/hairmesh | f7187de | GPL-3 | v1.2.0, Blender 5.1+ extension (our 5.2.5 ok): curves on head -> walls -> clean quad locks. Install zip from Releases. Check whether its operators run headless / scriptable. |
| GixoXYZ/BlenderGBHTool | f347e7d | GPL-2+ | v2.2.3, Blender 4.2+: geometry-nodes hair, stylized mesh / cards, braids/curls, rigging + auto weights, card textures. |
| s-nako/HairArranger | 808ba7d | (none in repo) | fallback only, "under development". |
| icesixgod/awesome-astra-blender-characters | 2b54222 | MIT | agent skills for Blender characters (`skills/`): review and install if useful. |
Installed skills to use: `blender-hair-grooming` (hair curves, hair cards with strand atlas), `hair-blender`
(scenario hair), `blender-stylized-npr`, `blender-asset-qa`, `blender-export-pipelines`.

### Code in this branch
- `experiments/bomi_hair/hairgen.py` + `styles.json`: a numpy strand-card generator (shell/mid/fine layers, scalp
  roots, flow field, C-curl, waves, half-up gather, strand atlas), styles H1-H4 parameterised. **Not run yet.**
  Intended use now: produce the hairstyle point clouds that condition HairDeck, or a fallback if the tools fail.
- `recipes.json` entries `hair_H1..H4` (background / shading / look copied from V4, ring shading on `_HAIR`),
  `spec.json` shots `hs_front, hs_34, hs_side, hs_top, hs_rear`. `render_variant.sh hair_H1 three|blender` works
  once `output/design_exploration/bomi_beauty_redesign/hair_H1/bomi_hair_H1.vrm` exists.
- `build_variant.py crown_fill` (filler/bridge strands for the current bob; off in V4; face looks toward **-z**).

### Suggested next steps
1. GPU check; HairDeck env (`pip install -r requirements.txt`, CUDA torch), download weights (`--only hairdeck dora`
   at least; plus sam3/dinov3 if the owner grants HF access), run its quick start / point-cloud test to confirm.
2. Fit HairDeck output to BOMI V4 (head positions: head bone y 1.392, scalp shell y 1.361-1.593, face -z), attach
   with its VRM export or our GLB tools; keep the V4 face/body/materials.
3. Refine in Blender with HairMesh / GBH (install as extensions into `.tools/blender5`), QA with blender-asset-qa.
4. Render the 5 validation views per style + current hair baseline; comparison board; owner review.
5. Back up with `scripts/push_artifact.sh <tag> tar core "<desc>" FILE` and commit `scripts/release_manifest.tsv`.
