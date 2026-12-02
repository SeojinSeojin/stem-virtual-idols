# STEM POP — automated educational K-pop music videos

Song #1: **Backpropagation**. Two VRoid idols (HANA, SHINO) perform in a neural-network world. The choreography carries the science: walking forward is the forward pass, stepping back is backprop, and sliding down the loss surface is gradient descent. The network values, gradients, loss surface and descent path on screen come from real computations. Bilingual subtitles are burned in.

## Pipeline

```
songs/<id>/audio.mp3|wav + lyrics.txt          (only mandatory inputs; audio is never modified)
  └─ src/audio/analyze.py      beats.json      tempo, beats, downbeats, energy, vocal activity, sections
  └─ src/audio/align.py        alignment.json  stable-ts forced alignment (Whisper large-v3) on the Demucs vocal stem
  └─ src/audio/qc_alignment.py                 snaps starts to vocal onsets, flags unlisted sung regions
  └─ src/audio/events.py       work/.../event_candidates.json -> curated songs/<id>/events.json
  └─ translations.json (written by the agent) + alignment_overrides.json
  └─ src/captions/build.py     output/<id>/cues.json, subtitles-ko.srt (original lyric), subtitles-en.srt
  └─ src/storyboard/<song>.py  storyboard.json (shots, choreography, science, moods, panels, orbs, singers)
  └─ src/highlights.py         highlights.json (two auto-selected short windows + scores)
  └─ src/web (three.js + three-vrm, esbuild bundle) rendered by scripts/render.mjs
       headless Chrome with GPU (ANGLE/Vulkan) -> raw RGBA over WebSocket -> FFmpeg H.264
  └─ scripts/render_full.sh    resumable 20 s chunks -> concat -> mux original audio (AAC 320k)
  └─ scripts/render_shorts.sh  1080x1920 re-render of each highlight (portrait-aware layout)
```

Renderer modules (`src/web/src/`): `character.js` (VRM, 2-bone IK, foot plan, hand shapes), `choreo.js` (8-count routines, signature `backprop8`, walk/goto/leap/slide/spin/wobble/teach), `world.js` (sky, mirror stage, network corridor, loss valley, holograms), `hud.js` (subtitles, tags, science panels), `nn.js` (tiny MLP trained for real, loss surface, GD, LR and overfitting data), `main.js` (director: camera shots, moods, science state, compositing).

Cast and members: `assets/cast.json` holds the roster (2 female, 2 male). `songs/<id>/cast.json` picks the members and voice parts for a song. Backpropagation is a **female duo**: pYIN measured female vocals throughout.

## Fresh machine

```bash
git clone <repo> stem-pop && cd stem-pop
# provide inputs (not in git):  songs/01-backpropagation/audio.mp3  (lyrics.txt is in git)
scripts/setup.sh              # system pkgs (apt/brew), pinned Node 22.11 in .tools/, npm ci, Python venv + torch
scripts/download_assets.sh    # characters + fonts from assets/manifest.tsv (sha256-verified, resumable)
scripts/download_models.sh    # Demucs htdemucs + Whisper large-v3 (only needed to redo analysis/alignment)
scripts/doctor.sh             # verifies deps, GPU/WebGL backend (warns on software rendering), assets
# optional: restore artifacts from an earlier session
scripts/restore.sh backups/stem-pop-artifacts-<stamp>.tar.gz
```

## Reproduce Backpropagation

```bash
S=songs/01-backpropagation; P=.venv/bin/python
mkdir -p work/01-backpropagation && ffmpeg -i $S/audio.mp3 -map 0:a -c:a pcm_s16le work/01-backpropagation/audio.wav
$P -m demucs --two-stems=vocals -n htdemucs -d cuda -o work/01-backpropagation/demucs work/01-backpropagation/audio.wav
$P src/audio/analyze.py $S
$P src/audio/align.py $S --transcribe
$P src/audio/qc_alignment.py $S
$P src/audio/events.py $S              # candidates; songs/<id>/events.json is the curated version
$P src/captions/build.py $S output/01-backpropagation
$P src/storyboard/backpropagation.py $S
$P src/highlights.py $S
scripts/render_full.sh 01-backpropagation 1920 1080 full     # -> output/01-backpropagation/full.mp4
scripts/render_shorts.sh 01-backpropagation                  # -> short-01.mp4, short-02.mp4
# quick previews / stills
node scripts/render.mjs --w 960 --h 540 --frames 46.5,53.5 --prefix test
node scripts/render.mjs --w 1280 --h 720 --start 43 --end 75 --out output/01-backpropagation/test.mp4
```

The alignment review tool is `tools/alignment_review.html`. Serve the repo with `python3 -m http.server`, open `/tools/alignment_review.html`, play the audio, fix line times and export JSON.

## Reproduce Attention (song #2)

```bash
S=songs/02-attention; W=work/02-attention; P=.venv/bin/python
mkdir -p $W && ffmpeg -i $S/audio.mp3 -map 0:a -c:a pcm_s16le $W/audio.wav
$P -m demucs --two-stems=vocals -n htdemucs -d cuda -o $W/demucs $W/audio.wav
$P src/audio/analyze.py $S && $P src/audio/align.py $S --transcribe && $P src/audio/qc_alignment.py $S && $P src/audio/events.py $S
$P src/captions/build.py $S output/02-attention        # applies alignment_overrides.json (retime + repeats)
$P src/storyboard/attention.py $S
scripts/render_full.sh 02-attention 1920 1080 full
```
Song-agnostic pieces: `face.js` (face rig), `props.js` (sets), `spectacle.js` (fireworks / towers / sky), `tokenworld.js` + `attn.js` + `hud_attn.js` (attention world, math, panels), `src/storyboard/common.py` (moods and camera helpers).

## Backup

`scripts/backup.sh` packs everything outside git that can't be regenerated (song JSONs, output videos, SRTs, stills, generated assets) into `backups/*.tar.gz` with a sha256 file. Add `--with-audio` to include the private original audio. Copy the archive off the machine, for example with `scp`.

## Portability status
- **Tested:** Ubuntu 24.04 + NVIDIA L40S (driver 580, CUDA 12.4 wheels), headless Chrome WebGL2 via ANGLE/Vulkan (`scripts/doctor.sh` passes).
- **Intended, not tested:**
  - macOS Apple Silicon: Homebrew; Chrome uses Metal via ANGLE, selected by `STEM_GL=default`; torch on MPS or CPU.
  - Linux CPU-only: rendering falls back to SwiftShader, which doctor warns about and which is very slow; analysis runs on CPU torch.
  - Override the GL backend with `STEM_GL=vulkan|egl|default`.

## Licenses

`assets/licenses.json` covers every asset:
- **Characters:** pixiv VRoid Project sample avatars, VRoid Hub license embedded in each VRM. Corporate commercial use, modification and redistribution are allowed; no credit is required.
- **Font:** Pretendard, OFL-1.1.
- **Libraries:** three.js and three-vrm, MIT.
- **Models:** Whisper and Demucs, MIT.

Original audio, model weights and rendered videos are excluded from git.
