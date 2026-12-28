<div align="center">

<img src="docs/showcase/banner.webp" alt="BOMI, SEOL, HAEON and YUL performing on the neon grid stage of the Reinforcement Learning music video" width="100%">

# STEM POP

### A virtual K-pop group that sings computer science, rendered end to end by code

Four VRM idols — **BOMI, SEOL, HAEON and YUL** — perform music videos about how machine learning works.<br>
Every beat, step, camera move, outfit change, subtitle and equation on screen is generated from the song itself<br>
by a deterministic Python + Three.js pipeline, then encoded into a full MV and vertical Shorts.

![three.js](https://img.shields.io/badge/three.js-0.170.0-1f2937?style=flat-square&logo=threedotjs)
![three-vrm](https://img.shields.io/badge/three--vrm-3.3.3-4a72b4?style=flat-square)
![Node](https://img.shields.io/badge/Node-22.11.0-3c873a?style=flat-square&logo=nodedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776ab?style=flat-square&logo=python&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-2.5.1-ee4c2c?style=flat-square&logo=pytorch&logoColor=white)
![FFmpeg](https://img.shields.io/badge/FFmpeg-H.264%20%2B%20AAC-007808?style=flat-square&logo=ffmpeg&logoColor=white)
![Status](https://img.shields.io/badge/music%20videos-4%20complete%20%C2%B7%201%20in%20production-c98089?style=flat-square)

[Meet the idols](#meet-the-idols) · [Wardrobe](#wardrobe-collection) · [Music videos](#music-video-gallery) · [Worlds](#cinematic-environments) · [Features](#animation-and-visual-features) · [Architecture](#technical-architecture) · [Quick start](#installation-and-quick-start) · [New MV](#creating-a-new-music-video) · [Docs](#documentation)

</div>

---

## About

STEM POP turns a finished song (audio + lyrics) into a K-pop music video whose choreography *is* the lesson.
In **Backpropagation** stepping forward is the forward pass and stepping back is backprop; in **Gradient
Descent** the members climb out of a shallow hollow toward a deeper valley while the parameter ball follows
real optimizer iterates; in **Next Token** they pass glowing words hand to hand. The math on the boards is
computed, not drawn: loss curves, gradients, attention weights and Q-values come from small, real
implementations inside the renderer.

The pipeline is fully automated after the creative storyboard is written: audio analysis, lyric alignment,
bilingual subtitles, beat-locked choreography, camera direction, wardrobe changes on cuts, GPU rendering in
headless Chrome, encoding, Shorts, quality scans and off-machine backups.

---

## Meet the Idols

> Fictional characters. Personalities and looks below are the project's character design, not real people.

<table>
<tr>
<td align="center" width="25%"><img src="docs/showcase/members/bomi.webp" width="220" alt="BOMI portrait"><br><b>BOMI</b> · 보미<br><sub>signature colour <code>#c98089</code> dusty rose</sub></td>
<td align="center" width="25%"><img src="docs/showcase/members/seol.webp" width="220" alt="SEOL portrait"><br><b>SEOL</b> · 설<br><sub>signature colour <code>#4a72b4</code> muted cobalt</sub></td>
<td align="center" width="25%"><img src="docs/showcase/members/haeon.webp" width="220" alt="HAEON portrait"><br><b>HAEON</b> · 해온<br><sub>signature colour <code>#2f5ea8</code> deep blue</sub></td>
<td align="center" width="25%"><img src="docs/showcase/members/yul.webp" width="220" alt="YUL portrait"><br><b>YUL</b> · 율<br><sub>signature colour <code>#8c1f3c</code> burgundy</sub></td>
</tr>
<tr valign="top">
<td><b>Personality</b> bright, warm, charming; big expressive reactions<br><b>Look</b> bright-brown layered bob with soft gradation (VRoid HairSet 023), amber-chestnut jewel eyes, soft rose makeup<br><b>On stage</b> the group's centre: open gestures, playful acting beats, eureka moments</td>
<td><b>Personality</b> cool, sleek, precise; quietly confident<br><b>Look</b> sleek black ponytail with full soft bangs (VRoid HairSet 024), green jewel eyes (final look, owner-confirmed 2026-12-09)<br><b>On stage</b> clean, elegant lines; takes the rap parts and the teacher role at the boards</td>
<td><b>Personality</b> warm, composed, dependable; romantic with a powerful edge<br><b>Look</b> soft tousled black hair (VRoid HairSet 020), warm-brown jewel eyes, rounder youthful face<br><b>On stage</b> grounded partner work and sincere eye contact</td>
<td><b>Personality</b> confident, mysterious, glamorous stage presence<br><b>Look</b> layered gold hair (VRoid HairSet 027), amber jewel eyes, soft-oval "Soft Glamour" face<br><b>On stage</b> sharp accents, smirks to camera, charismatic solo hits</td>
</tr>
<tr>
<td><sub>Outfits: casual · academy · stage dress · cyber suit</sub></td>
<td><sub>Outfits: casual · academy · stage dress · cyber suit</sub></td>
<td><sub>Outfits: casual · academy · stage blouson</sub></td>
<td><sub>Outfits: casual · academy · stage blouson</sub></td>
</tr>
</table>

<table>
<tr>
<td align="center" width="50%"><img src="docs/showcase/members/duo_seol_bomi.webp" alt="BOMI and SEOL in stage dresses at the sunset summit of Gradient Descent"><br><sub>BOMI & SEOL — summit stage, <i>Gradient Descent</i></sub></td>
<td align="center" width="50%"><img src="docs/showcase/members/duo_haeon_yul.webp" alt="HAEON and YUL in stage outfits at the vault finale of Reinforcement Learning"><br><sub>HAEON & YUL — vault finale, <i>Reinforcement Learning</i></sub></td>
</tr>
</table>

All four are VRM 0.x models built by our own code (`tools/idolforge/`) from license-cleared VRoid Project
sample avatars: faces are sculpted and re-derived (all expression morphs preserved), and every outfit is fitted by
a head swap that keeps each idol's own face, hair, eyes and height. Details: [docs/CHARACTERS.md](docs/CHARACTERS.md).

**Beauty refinement (December 2026).** BOMI's approved final look is the group's quality benchmark, and the other
members were brought up to it:

- **Hair.** Hairstyles are VRoid Studio's official HairSet presets (commercial use allowed for exported models),
  exported headless under Wine and fitted onto each idol with their own hair colour, spring chains and a scalp
  tucked under the strands so no gaps show (`experiments/group_refine/hairfit.py`, ray-tested).
- **Faces and eyes.** Layered jewel irises with limbal rings and highlights, light makeup per member, no crease
  lines on closed eyelids. YUL's face is rebuilt on VRoid's CC0 male base and sculpted softer; all 54 expression
  shapes are re-derived through the same deformation, so blinking and lip-sync still work.
- **Mouths.** A face-transfer bug scrambled the teeth (upper and lower teeth share texture coordinates). It is
  fixed by pairing identical topologies vertex by vertex, and HAEON's teeth are rebuilt from his base head.
- **Reproducible.** `scripts/build_wardrobe.sh` rebuilds every outfit, then applies the final looks
  (`experiments/bomi_hair/finalize_bomi.py`, `experiments/group_refine/finalize_group.py`); two runs are
  byte-identical. Models live in the private artifact release, not in Git.

---

## Wardrobe Collection

Same identities, different looks. Each strip is one idol in every implemented outfit, rendered with the same
studio light and pose (`scripts/character_preview.mjs`).

<table>
<tr><td align="center"><img src="docs/showcase/lookbook/seol.webp" width="560" alt="SEOL in casual, academy, stage dress and cyber suit"><br><sub><b>SEOL</b> — casual cottage dress · academy uniform · stage dress · cyber suit</sub></td></tr>
<tr><td align="center"><img src="docs/showcase/lookbook/bomi.webp" width="560" alt="BOMI in casual, academy, stage dress and cyber suit"><br><sub><b>BOMI</b> — casual cottage dress · academy uniform · stage dress · cyber suit</sub></td></tr>
<tr><td align="center"><img src="docs/showcase/lookbook/haeon.webp" width="420" alt="HAEON in casual, academy and stage outfits"><br><sub><b>HAEON</b> — casual hoodie · academy uniform · embroidered stage blouson</sub></td></tr>
<tr><td align="center"><img src="docs/showcase/lookbook/yul.webp" width="420" alt="YUL in casual, academy and stage outfits"><br><sub><b>YUL</b> — casual hoodie · academy uniform · embroidered stage blouson</sub></td></tr>
</table>

| Outfit | Members | Built by | Used for |
|---|---|---|---|
| `casual` | all four | `wardrobe.py` / `wardrobe_men.py` | narrative openings, hooks |
| `academy` | all four | same | lessons in front of the boards |
| `stage_dress` | BOMI, SEOL | `wardrobe.py` (per-member colourway + sparkle) | bright, hopeful finales |
| `cyber_suit` | BOMI, SEOL | `wardrobe.py` (opaque under-layer built in) | drops, neon and holographic sets |
| `stage` | HAEON, YUL | `wardrobe_men.py` (satin blouson, collar + tie) | performance sections |

Songs choose outfits in `songs/<id>/cast.json`; the renderer only allows a change on a shot cut and resets
hair/skirt springs at that moment, so outfits never "pop" mid-shot.

---

## Music Video Gallery

| | Song | Topic | Cast | Status |
|---|---|---|---|---|
| 1 | **Backpropagation** · 역전파 | neural networks, chain rule, learning rate, overfitting | BOMI, SEOL | Complete (1080p MV) |
| 2 | **Attention** · 어텐션 | attention, queries/keys/values, softmax, layer norm | BOMI, SEOL | Complete (1080p MV) |
| 3 | **Next Token** · 다음 토큰 | pretraining, fine-tuning, RLHF, reasoning | BOMI, SEOL | Complete (1080p MV + 2 Shorts) |
| 4 | **Gradient Descent** · 경사하강법 | update rule, learning rate, SGD, momentum, AdaGrad, RMSProp, Adam | BOMI, SEOL | Complete (1080p MV + 2 Shorts) |
| 5 | **Reinforcement Learning** · 강화학습 | agent and environment, policy, return, Bellman equation, ε-greedy | BOMI, SEOL, HAEON, YUL | In production (first full render done; final polish) |
| 5b | **Reinforcement Learning** (boys' version) | same song | HAEON, YUL | In production |

The videos are not publicly released yet; links will be added here when they are. Original songs are
private and are never committed.

<details open>
<summary><b>Backpropagation</b> — "the network learns by walking back through its mistakes"</summary>

A neural-network world: constellations of neurons, a holographic loss valley the members slide down, a
classroom blackboard, a neon stage for the drop and a sakura garden for the growth payoff.

<table><tr>
<td><img src="docs/showcase/mv/backpropagation_1.webp" alt="Backpropagation: neural constellation"></td>
<td><img src="docs/showcase/mv/backpropagation_2.webp" alt="Backpropagation: cyber-suit two-shot"></td>
<td><img src="docs/showcase/mv/backpropagation_3.webp" alt="Backpropagation: sakura garden"></td>
</tr></table>
</details>

<details open>
<summary><b>Attention</b> — "every word looks at every other word"</summary>

A library of glowing tokens, an attention-wheel stage, a spotlight stage where each word finds what it
should attend to, and a dawn resolution; the boards show real softmax weights and layer-norm values.

<table><tr>
<td><img src="docs/showcase/mv/attention_1.webp" alt="Attention: library"></td>
<td><img src="docs/showcase/mv/attention_2.webp" alt="Attention: spotlight token stage"></td>
<td><img src="docs/showcase/mv/attention_3.webp" alt="Attention: dawn"></td>
</tr></table>
</details>

<details open>
<summary><b>Next Token</b> — "Library of Unwritten Words"</summary>

A cursor in an endless library becomes a relay of words passed hand to hand (the *Token Relay* hook), then a
desk lesson in fine-tuning, a two-answer RLHF scale, a reasoning maze, and a city built of letters.

<table><tr>
<td><img src="docs/showcase/mv/nexttoken_1.webp" alt="Next Token: words above the library"></td>
<td><img src="docs/showcase/mv/nexttoken_2.webp" alt="Next Token: city of words"></td>
<td><img src="docs/showcase/mv/nexttoken_3.webp" alt="Next Token: SEOL close-up in the city"></td>
</tr></table>
</details>

<details open>
<summary><b>Gradient Descent</b> — "Valley of Learning"</summary>

The landscape *is* the loss function. A shallow hollow (zero gradient is not the global minimum), a ridge to
climb, floating learning-rate stairs, momentum rolling past a dip, and two light streams merging into Adam.
On-screen notes keep it honest: gradient descent does not guarantee the global minimum.

<table><tr>
<td><img src="docs/showcase/mv/gradientdescent_1.webp" alt="Gradient Descent: on the ridge"></td>
<td><img src="docs/showcase/mv/gradientdescent_2.webp" alt="Gradient Descent: Adam light streams"></td>
<td><img src="docs/showcase/mv/gradientdescent_3.webp" alt="Gradient Descent: summit finale"></td>
</tr></table>
</details>

<details open>
<summary><b>Reinforcement Learning</b> — first four-member video</summary>

A neon night city where exploring and exploiting are literal paths, a holographic grid world whose arrows
are a policy and whose tiles are values, and a vault finale for the long-term return.

<table><tr>
<td><img src="docs/showcase/mv/reinforcementlearning_1.webp" alt="Reinforcement Learning: four members on the neon stage"></td>
<td><img src="docs/showcase/mv/reinforcementlearning_2.webp" alt="Reinforcement Learning: policy grid world"></td>
<td><img src="docs/showcase/mv/reinforcementlearning_3.webp" alt="Reinforcement Learning: vault finale"></td>
</tr></table>
</details>

---

## Cinematic Environments

Every world is built procedurally in Three.js: no imported scene files.

<table>
<tr>
<td><img src="docs/showcase/env/loss_landscape.webp" alt="Loss landscape with contour lines"><br><sub>Loss landscape — Gradient Descent</sub></td>
<td><img src="docs/showcase/env/loss_surface.webp" alt="3-D loss surface below a terrace"><br><sub>3-D loss surface — Gradient Descent</sub></td>
<td><img src="docs/showcase/env/holo_valley.webp" alt="Holographic loss valley"><br><sub>Holographic valley — Backpropagation</sub></td>
</tr>
<tr>
<td><img src="docs/showcase/env/neon_stage.webp" alt="Neon concert stage"><br><sub>Neon stage — Backpropagation</sub></td>
<td><img src="docs/showcase/env/attention_wheel.webp" alt="Attention wheel stage"><br><sub>Attention wheel — Attention</sub></td>
<td><img src="docs/showcase/env/word_city.webp" alt="City built of letters"><br><sub>City of words — Next Token</sub></td>
</tr>
<tr>
<td><img src="docs/showcase/env/classroom.webp" alt="Classroom with a blackboard"><br><sub>Classroom — Backpropagation</sub></td>
<td><img src="docs/showcase/env/fireworks_finale.webp" alt="Fireworks over the finale stage"><br><sub>Fireworks finale — Backpropagation</sub></td>
<td><img src="docs/showcase/env/library_wheel.webp" alt="Library with a golden token wheel"><br><sub>Token library — Next Token</sub></td>
</tr>
</table>

---

## Animation and Visual Features

<table>
<tr>
<td width="33%" align="center"><img src="docs/showcase/features/choreo_relay.webp" alt="Token Relay choreography"><br><sub><b>Beat-locked choreography</b><br>the <i>Token Relay</i> hook, Next Token</sub></td>
<td width="33%" align="center"><img src="docs/showcase/features/adam_merge.webp" alt="Adam light streams merging"><br><sub><b>Concept-driven effects</b><br>momentum + RMSProp merge into Adam</sub></td>
<td width="33%" align="center"><img src="docs/showcase/features/costume_change.webp" alt="Costume change on a cut"><br><sub><b>Automated costume change</b><br>academy → cyber suit on the cut</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/showcase/features/subtitles_board.webp" alt="Bilingual subtitles and a next-token board"><br><sub><b>Bilingual subtitles + teaching boards</b></sub></td>
<td align="center"><img src="docs/showcase/features/math_board.webp" alt="Computed gradient board"><br><sub><b>Computed math</b>: the gradient points uphill</sub></td>
<td align="center"><img src="docs/showcase/features/landscape.webp" width="66%" alt="Landscape frame"> <img src="docs/showcase/features/portrait.webp" width="28%" alt="Portrait Shorts frame of the same moment"><br><sub><b>Landscape MV + portrait Shorts</b>, re-framed, not cropped</sub></td>
</tr>
</table>

| Capability | How it works | Where |
|---|---|---|
| Beat-synchronized choreography | 8-count routines and moves snap to measured beats/downbeats; a foot-plant planner keeps feet on the ground (no sliding) | `src/web/src/choreo.js`, `character.js` (`FootPlan`) |
| Concept-driven gestures | each song has signature hooks (`backprop8`, `attn8`, Token Relay, Descent 8, `rlreturn8`) plus acting moves: teach, eureka, think, wobble, recover | `choreo.js` `ROUTINES` / `MOVES` |
| Facial animation and singing | separate brow/eye/mouth channels with an eyelid budget (no "creepy wink"); singing visemes driven by the measured vocal energy during each singer's lines | `face.js`, `main.js` `mouth()` |
| Character interactions | gaze to the singer, hand-holds, mirrored call-and-response, objects handed between members | `choreo.js`, `songworld.js` words |
| Dynamic camera direction | per-shot framing helpers (two-shot, MCU, teach, wide), moves, shake, whips; a camera floor and minimum elevation keep framing respectful | `main.js` `shotCamera()`, `src/storyboard/common.py` |
| Automated costume changes | outfits per song in `cast.json`, swapped only on cuts with a spring reset | `main.js` `dressAt()` |
| VRM character customization | face sculpt and transfer, hair grooming, recolour, outfit head swap, all in Python on the GLB binary | `tools/idolforge/` |
| Hair and spring-bone physics | three-vrm spring bones with stiffened skirts; reset on teleports and cuts | `character.js` |
| Natural arm motion | hinge-constrained two-bone IK, shoulder range limits, whole-body turning for backward points | `character.js` `solve2()` |
| Scientific visualization | real implementations: a tiny trained MLP, attention softmax, optimizer iterates (SGD/momentum/AdaGrad/RMSProp/Adam), grid-world values | `nn.js`, `attn.js`, `gdmath.js`, `rlmath.js`, `hud_*.js` |
| Interactive props | glowing words carried in the hands, a parameter ball, typewriter, desks, rolling sphere, doors that open on cue | `songworld.js`, `props_*.js` |
| Music-reactive lighting | key/rim lights and bloom pulse with the beat; drops trigger flashes, bursts and fireworks | `main.js` `beatPulse()`, `spectacle.js` |
| Particles and fireworks | shells, willows, heart shells, bokeh, footstep ripples, light trails | `spectacle.js`, `fx.js` |
| Bilingual subtitles | original Korean lyric with an English translation underneath, key terms highlighted | `src/captions/build.py`, `hud.js` |
| Landscape and portrait | the same storyboard renders at 16:9 and 9:16 with portrait-specific camera overrides and layouts | `render.mjs --w/--h`, storyboard `cam.p` |
| Automated Shorts | highlight windows (auto-scored or curated) re-rendered at 1080×1920 with the original audio excerpt | `src/highlights.py`, `scripts/render_shorts.sh` |

---

## Technical Architecture

```mermaid
flowchart TD
    A["Original audio + lyrics<br/>songs/ID/audio.mp3 + lyrics.txt"] --> B["Vocal stem separation<br/>Demucs htdemucs"]
    A --> C["Audio analysis<br/>src/audio/analyze.py → beats.json<br/>tempo · beats · downbeats · energy · vocal level"]
    B --> D["Lyric alignment<br/>src/audio/align.py (stable-ts + Whisper large-v3)<br/>qc_alignment.py → alignment.json"]
    C --> E["Musical events<br/>events.py → curated events.json<br/>drops · pauses · builds"]
    D --> F["Translation + subtitles<br/>translations.json · captions/build.py<br/>cues.json · SRT (ko/en)"]
    E --> G["Storyboard<br/>src/storyboard/SONG.py → storyboard.json<br/>shots · choreography · moods · boards · props · wardrobe"]
    F --> G
    C --> G
    G --> H["Renderer (src/web, esbuild bundle)<br/>choreo.js · character.js · face.js<br/>three.js 0.170 + three-vrm 3.3.3"]
    H --> I["Headless Chrome (Puppeteer) on the GPU<br/>ANGLE/Vulkan WebGL2, frame-addressed: frame n = time n/30"]
    I --> J["Raw RGBA over WebSocket → FFmpeg libx264<br/>render.mjs"]
    J --> K["Full MV<br/>render_full.sh: resumable chunks → concat → mux original audio"]
    J --> L["Vertical Shorts<br/>render_shorts.sh: 1080×1920 portrait re-render"]
    K --> M["Quality assurance<br/>coverage scan · arm/elbow counters · contact sheets · ffprobe checks"]
    L --> M
    M --> N["Preservation<br/>push_artifact.sh → private GitHub Release, re-downloaded and sha256-verified"]
```

**Why it is built this way**

- **Time is the only input.** The page exposes `STEM.frame(t)`; every pose, camera, particle and board is a
  pure function of the storyboard and `t` (warm-up frames settle the springs). Frames can be rendered in any
  order, in parallel chunks, or as single stills for review.
- **Storyboards are code.** Each song's `src/storyboard/<song>.py` writes a JSON timeline, so creative
  direction is diffable, reviewable and regenerated in a second.
- **Identity, wardrobe and role are separate.** `assets/cast.json` defines who an idol is; outfits are
  separate VRMs; a song's `cast.json` maps members to storyboard roles and picks outfits per section.

---

## Technology Stack

| Layer | Technology (pinned) | Role |
|---|---|---|
| Audio separation | Demucs 4.0.1 (htdemucs) | isolates the vocal stem for alignment and vocal-activity analysis |
| Alignment | stable-ts 2.17.5 + openai-whisper 20240930 (large-v3) | word/line timing of the lyrics |
| Audio analysis | librosa 0.10.2.post1, NumPy 1.26.4, SciPy 1.17.1, soundfile 0.14.0 | tempo, beats, downbeats, energy, sections |
| ML runtime | PyTorch 2.5.1 / torchaudio 2.5.1 (CUDA 12.4 wheels on NVIDIA) | runs Demucs and Whisper on the GPU |
| Character tooling | Python 3.12, NumPy, Pillow 13.0.0 | GLB/VRM read-write, face sculpt, hair grooming, recolour, outfit fitting |
| Characters | VRM 0.x from VRoid Project sample avatars | humanoid rig, expressions, spring bones |
| Rendering | three.js 0.170.0, @pixiv/three-vrm 3.3.3, WebGL2 | scene, materials, selective bloom, depth of field |
| Bundling | esbuild 0.24.0, Node 22.11.0 (installed locally in `.tools/`) | builds `src/web/dist/bundle.js` |
| Capture | Puppeteer 23.10.4 (bundled Chrome headless shell), ws 8.23.1 | drives the page frame by frame on the GPU (ANGLE/Vulkan) |
| Encoding | FFmpeg 6.1 (libx264 CRF 16, AAC 320k) | video encode, concat, audio mux, contact sheets |
| GPU | tested on an NVIDIA L40S | WebGL rendering and ML inference |
| Preservation | GitHub Releases on a private repository, `gh` CLI | off-machine backups with checksum verification |
| Agent skills | pinned external skills (three.js, cinematography, animation principles) | reference guidance for the agents working on the project; nothing from them is executed |

Measured on the L40S: 1920×1080 renders at about 3.7–4.4 frames per second, so a one-minute MV takes
about 8 minutes. Pinned skill commits and licenses: [docs/EXTERNAL_SKILLS.md](docs/EXTERNAL_SKILLS.md).

---

## Installation and Quick Start

**Requirements.** Tested on Ubuntu 24.04 with an NVIDIA L40S (driver 580, CUDA 12.4 wheels). macOS on Apple
Silicon (Chrome on Metal via `STEM_GL=default`, torch on MPS) and CPU-only Linux (SwiftShader, very slow) are
intended but **not tested**. Disk: about 6 GB for the Python environment, 3 GB for the Whisper model (only for
re-running alignment), 0.6 GB of character assets, plus roughly 100 MB per rendered 1080p minute.

**What is public and what is private.** The code, song analysis files, storyboards, lyrics, and the VRoid base
models (downloaded by `download_assets.sh`) are public; SEOL and BOMI and their outfits are rebuilt
deterministically from them. The **original audio** and the HAEON/YUL source model live in a private GitHub
Release. Without them you can still build the characters, render stills and silent preview videos; muxed
MVs and Shorts need the audio.

```bash
git clone https://github.com/SeojinSeojin/stem-virtual-idols.git
cd stem-virtual-idols
scripts/setup.sh                 # system packages (apt/brew), Node 22.11 in .tools/, npm ci, Python venv + torch
scripts/download_assets.sh       # VRoid base models + fonts from assets/manifest.tsv (sha256-verified, resumable)
scripts/build_wardrobe.sh        # SEOL/BOMI outfits (and HAEON/YUL when their source is present)
scripts/doctor.sh                # checks deps, the GPU/WebGL backend and asset checksums
```

<details>
<summary><b>Fresh GPU server with access to the private backups</b></summary>

```bash
gh auth login                            # GitHub account with access to the private artifacts repository
scripts/restore_release.sh --list        # what would be restored (pinned in scripts/release_manifest.tsv)
scripts/restore_release.sh               # core: render inputs, audio, wardrobe, HAEON/YUL, new-song inputs
scripts/restore_release.sh --all         # also older design/recovery snapshots (downloaded, not extracted)
scripts/restore_release.sh --media       # also previously rendered videos
scripts/checksums.sh verify              # every character/outfit/font matches assets/checksums.sha256
scripts/download_models.sh               # Demucs + Whisper large-v3, only to redo analysis/alignment
```
Every download is checked against the SHA-256 in the manifest before it is used.
</details>

<details>
<summary><b>Render a music video, Shorts, a test segment or stills</b></summary>

```bash
scripts/render_full.sh 00-nexttoken 1920 1080 full     # → output/00-nexttoken/full.mp4 (resumable chunks + original audio)
scripts/render_shorts.sh 00-nexttoken                  # → output/00-nexttoken/<highlight-id>.mp4 at 1080×1920
START=40 END=48 scripts/render_full.sh 00-nexttoken 960 540 smoke   # short test range with audio

export PATH="$PWD/.tools/node/bin:$PATH"               # for direct node commands
node scripts/render.mjs --song 00-nexttoken --start 40 --end 48 --w 1280 --h 720 --out output/00-nexttoken/test.mp4   # silent clip
node scripts/render.mjs --song 00-nexttoken --frames 10.5,46.5 --w 1920 --h 1080          # JPEG stills → output/<song>/stills/
node scripts/render.mjs --song 00-nexttoken --frames 52 --w 1080 --h 1920                 # portrait still
node scripts/render.mjs --song 00-nexttoken --frames 52 --noHud --cam '{"target":"seol:face","az":20,"el":4,"dist":1.2,"fov":30}'   # inspection camera
```
An interrupted `render_full.sh` / `render_shorts.sh` is resumed by running the same command again: finished
chunks are reused only if `ffprobe` confirms their size and duration. Useful variables: `CHUNK` (seconds per
chunk, default 20), `PRESET` (x264 preset), `STEM_GL=vulkan|egl|default`.
</details>

<details>
<summary><b>Character previews and quality checks</b></summary>

```bash
export PATH="$PWD/.tools/node/bin:$PATH"
(cd src/web && node build_studio.mjs)                                   # studio page used by the previews
node scripts/character_preview.mjs shots.json output/characters/previews   # shots.json: chars, pose, face, camera
node scripts/face_sheet.mjs --t 137.9 --out output/01-backpropagation/qa/faces.jpg   # every named expression

# Q1 framing / coverage scan: paints the safety-shorts zone green and counts it in every 2nd frame
node scripts/render.mjs --song 00-nexttoken --start 0 --end 59.16 --w 960 --h 540 \
     --scan output/00-nexttoken/qa/coverage.json --debugShorts
# the QA: line printed by render.mjs reports shoulder/elbow counters (Q2 anatomy)
scripts/qa_video.sh 00-nexttoken                                        # verify videos + contact sheets
```
Acceptance criteria are in [docs/QUALITY_STANDARDS.md](docs/QUALITY_STANDARDS.md); flagged frames are always
inspected by eye.
</details>

<details>
<summary><b>Backups</b></summary>

```bash
scripts/backup_song_inputs.sh 00-nexttoken        # back up a new song's original uploads right after they arrive
scripts/push_artifact.sh renders-20261202 file media "Next Token renders" output/00-nexttoken/full.mp4
#   uploads to the private release, re-downloads, verifies sha256, records the row in scripts/release_manifest.tsv
scripts/backup.sh [--with-audio]                  # local tar.gz of everything outside git that can't be regenerated
scripts/restore.sh backups/stem-pop-artifacts-<stamp>.tar.gz
```
</details>

---

## Content Studio (no GPU)

Group chats, comics, quizzes, observation games and music video edits, made on an ordinary CPU from one YAML file per episode, plus a searchable
asset catalog and a website with quizzes you can play. Guide: [`docs/STUDIO.md`](docs/STUDIO.md). How the members talk: [`docs/CHARACTER_WRITING.md`](docs/CHARACTER_WRITING.md).

```bash
scripts/studio.sh list                      # 48 episodes in 8 formats
scripts/studio.sh validate                  # answers are executed, computed or solved by brute force
scripts/studio.sh render chat-001 --draft   # a small preview video; without --draft it is 2160x3840
scripts/studio.sh site --serve              # the website on http://127.0.0.1:8087
```

## Creating a New Music Video

```text
songs/<id>/
  audio.mp3 | audio.wav      original song (private, never modified, never committed)
  lyrics.txt                 lyrics, one sung line per row
  beats.json                 ← src/audio/analyze.py
  alignment.json             ← src/audio/align.py + qc_alignment.py (+ alignment_overrides.json)
  events.json                ← events.py candidates, curated by hand
  translations.json          English line for every lyric line
  cast.json                  members, roles, wardrobe plan
  storyboard.json            ← src/storyboard/<id>.py
  highlights.json            ← src/highlights.py or curated Shorts windows
```

<details open>
<summary><b>Step by step</b></summary>

```bash
S=songs/03-mysong; W=work/03-mysong; P=.venv/bin/python
scripts/backup_song_inputs.sh 03-mysong                               # 1. preserve the original upload
mkdir -p $W && ffmpeg -i $S/audio.mp3 -map 0:a -c:a pcm_s16le $W/audio.wav
$P -m demucs --two-stems=vocals -n htdemucs -d cuda -o $W/demucs $W/audio.wav
$P src/audio/analyze.py $S                                            # 2. beats, energy, vocal activity
$P src/audio/align.py $S --transcribe && $P src/audio/qc_alignment.py $S   # 3. lyric timing
$P src/audio/events.py $S                                             # 4. event candidates → curate events.json
$P src/captions/build.py $S output/03-mysong                          # 5. cues + ko/en SRT from translations.json
$P src/storyboard/mysong.py $S                                        # 6. storyboard.json
$P src/highlights.py $S                                               # 7. Shorts windows (or write them by hand)
scripts/render_full.sh 03-mysong 960 540 preview                      # 8. preview, inspect, then 1920 1080
scripts/render_shorts.sh 03-mysong
```
</details>

**Cast and wardrobe** (`songs/<id>/cast.json`). Changes must land on a shot cut.

```json
{
  "members": ["bomi", "seol", "haeon", "yul"],
  "wardrobe": {
    "default": "casual",
    "changes": [
      { "t": 13.886, "outfit": "academy" },
      { "t": 33.506, "outfit": { "bomi": "cyber_suit", "seol": "cyber_suit", "haeon": "stage", "yul": "stage" } }
    ]
  }
}
```

**Storyboard** (`src/storyboard/<song>.py`). Shots, choreography, boards and props are written with small
helpers and finalized into JSON; see `src/storyboard/nexttoken.py` for a complete example.

```python
shot(44.88, 46.95, HOL, cam("bomi:eyes", 70, 10, 2.6, 40))                 # set, camera target, azimuth, elevation, distance, fov
mv("bomi", 44.88, 46.95, "walk", at=[3.0, 0.3], yaw=PI / 2, stride=0.28, arms="holdL", face="bright")
insert(25.9, 28.07, "ntStages", focus=2)                                    # teaching board
word("Why is the sky blue?", 22.66, 24.24, CLS, kind="card", at="seol:R")   # prop carried in SEOL's hand
```

Environments are sets (`props.js`, or a song world registered in `songworld.js` with `props_<song>.js` /
`hud_<song>.js`), choreography comes from `choreo.js` moves and routines, and the creative rules every
storyboard follows are in the [production bible](docs/PRODUCTION_BIBLE.md).

---

## Engineering and Reproducibility

| Problem | What the pipeline does |
|---|---|
| Long GPU renders get interrupted | **Frame-addressed rendering** in independent 20 s chunks; each chunk is written atomically and reused on restart |
| Stale chunks after an edit | **Input-based cache keys**: the chunk folder name hashes the renderer bundle, storyboard, cues, cast, beats, events, audio and every asset file |
| Silently broken media | **Media validation**: `ffprobe` checks resolution, exact frame count and audio coverage for every chunk and final file before it is accepted |
| Drifting character files | **Asset checksums** in `assets/checksums.sha256`; `doctor.sh` and `checksums.sh verify` fail on any mismatch |
| Rebuilding characters elsewhere | **Deterministic character builds**: SEOL/BOMI and the outfits rebuild byte-identically with the pinned NumPy/Pillow versions (checked on the build machine) |
| Losing work on a temporary GPU server | **Remote preservation**: original inputs are backed up on arrival; renders and assets are uploaded to a private release, re-downloaded and sha256-verified, and pinned in `scripts/release_manifest.tsv` |
| Setting up a new machine | `setup.sh` (pinned Node, npm lockfile, pinned Python stack), `restore_release.sh`, `doctor.sh` |
| Regressions in framing and anatomy | **Automated QA**: coverage scans, shoulder/elbow counters, contact sheets, then human review of every flagged frame |
| Reusing idols across songs | **Identity / wardrobe / role separation**: songs map members to roles and outfits without touching the models |

Rendering is deterministic for a given machine and build; bit-identical frames across different GPUs or
drivers are **not** claimed. Details: [docs/REPRODUCIBILITY.md](docs/REPRODUCIBILITY.md).

---

## Roadmap

**Complete**
- Four music videos (Backpropagation, Attention, Next Token, Gradient Descent) with bilingual subtitles; Shorts for Next Token and Gradient Descent
- Four permanent idols with sculpted faces and a shared wardrobe system
- Song worlds with computed teaching boards for neural networks, attention, LLM training, optimizers and RL
- Resumable, verified rendering and private off-machine preservation

**In production**
- Reinforcement Learning (four members) final polish, and the HAEON/YUL boys' version

**Planned**
- Shorts re-renders for Backpropagation and Attention on the current build
- Public release of the finished videos
- More teaching worlds and a wider outfit library

Up-to-date, evidence-based status: [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

---

## Documentation

| Document | Contents |
|---|---|
| [Production bible](docs/PRODUCTION_BIBLE.md) | creative direction, camera and choreography rules, supersession log |
| [Quality standards](docs/QUALITY_STANDARDS.md) | acceptance criteria, including the P0 framing and anatomy rules |
| [Characters](docs/CHARACTERS.md) | how the idols and outfits are built, licensing |
| [Creative library](docs/CREATIVE_LIBRARY.md) | reusable moves, shots and visual ideas |
| [Reproducibility](docs/REPRODUCIBILITY.md) | setup, determinism, backup and restore |
| [Motion capture](docs/MOTION_CAPTURE.md) | video to VRM motion clips: usage, results, limits |
| [Implementation status](docs/IMPLEMENTATION_STATUS.md) | what is implemented and verified, with evidence |
| Song direction | [Backpropagation](docs/BACKPROPAGATION_DIRECTION.md) · [Attention](docs/ATTENTION_DIRECTION.md) · [Next Token](docs/NEXTTOKEN_DIRECTION.md) · [Gradient Descent](docs/GRADIENTDESCENT_DIRECTION.md) · [Reinforcement Learning](docs/REINFORCEMENT_DIRECTION.md) |
| [External skills](docs/EXTERNAL_SKILLS.md) | pinned agent skills and how they are used |

---

## Licensing and Attribution

- **Character bases:** VRoid Project (pixiv Inc.) sample avatars under the VRoid Hub conditions embedded in
  each VRM (use by anyone, corporate commercial use, modification and redistribution allowed, credit not
  required); HAEON/YUL bodies come from the CC0 VRoid HairSample_Male / Base_Male. Courtesy credit:
  *Character base models: VRoid Project / pixiv Inc.* Per-asset details: `assets/licenses.json`.
- **Font:** Pretendard (SIL OFL 1.1).
- **Libraries and models:** three.js and three-vrm (MIT); Whisper and Demucs (MIT), used for analysis only.
- **Original music and lyrics** belong to the project owner. The audio is private and is not part of this
  repository; please do not redistribute it or the rendered music videos.
- The showcase images in `docs/showcase/` are frames rendered by this pipeline.

<div align="center"><sub>STEM POP · made with code, music and a lot of rendered frames</sub></div>

## YouTube publishing

The [YouTube publishing workflow](docs/YOUTUBE_PUBLISHING.md) prepares verified private release assets,
thumbnails and bilingual captions on a CPU runner. It starts with a private Next Token pilot.
