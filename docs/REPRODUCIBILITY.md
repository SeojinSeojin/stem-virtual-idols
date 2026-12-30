# Reproducibility

## Tested on this session's machine
Ubuntu 24.04.5, 16 vCPU, 88 GB RAM, NVIDIA L40S 46 GB, driver 580.178.04 (CUDA 13 driver; torch cu124 wheels).
- `scripts/setup.sh`: the steps were run piecemeal during the session. The script as a whole was **not** run end-to-end on a fresh machine.
- `scripts/doctor.sh`: **tested, passes.** WebGL reports `ANGLE (NVIDIA, Vulkan 1.4.312 (NVIDIA L40S))`.
- `scripts/download_assets.sh`: manifest checksums match the local files (computed this session). The download path was not re-run from scratch.
- `scripts/download_models.sh`: models were downloaded implicitly by Demucs and Whisper this session. The script itself was not run.
- `scripts/render_full.sh`: **tested** (full 1080p v2 render, 8 chunks, resumable, atomic chunk names).
- `scripts/render.mjs`: **tested** (video, stills, `--scan`, `--cam` inspection override, `--debugShorts`).
- Backup and restore include customized character assets. See the restore procedure below.
- `scripts/face_sheet.mjs` (v6): **tested.** Renders every named face for both members as close-ups and builds a labelled contact sheet (`node scripts/face_sheet.mjs --t 70.5 --out output/01-backpropagation/qa/faces_v6.jpg`).
- `render.mjs --noHud` hides subtitles, tags, titles and boards (for Q2 inspection with `--cam`).
- `render_full.sh` / `render_shorts.sh` mux without `-shortest`: the audio is already trimmed with `-t`, and `-shortest` dropped the last video frames whenever the duration isn't a whole number of frames (NT 59.16 s: 1773 instead of 1775 frames, which failed verification).
- `render.mjs --face '{"hana":"shy"}'` forces a face for QA; `noHud` (face sheet) hides subtitles/tags/titles.
- Song #2 (Attention) pipeline: **tested** on this machine. Demucs → analyze → align (Whisper large-v3) → qc → events → curated `events.json` → `translations.json` → `alignment_overrides.json` (`retime` for mis-aligned lines, new in `captions/build.py`) → `src/storyboard/attention.py` → render.
- `scripts/qa_video.sh`, `scripts/render_shorts.sh`: written. To be run on the final build.
- `scripts/build_wardrobe.sh` (SEOL/BOMI outfits, `tools/idolforge/wardrobe.py`): **tested**. Byte-identical on rebuild (numpy 1.26.4, Pillow 13.0.0). Inputs: the stock donors (AvatarSample_G = hana, F = vita) plus the SEOL/BOMI models from the private release; all are checksum-pinned. `render_full.sh`/`render_shorts.sh` build missing outfits automatically. `doctor.sh` checks they exist, and `checksums.sh verify` checks their hashes.

- SEOL/HAEON/YUL final looks (`experiments/group_refine/finalize_group.py`, run by `scripts/build_wardrobe.sh`): **tested**, deterministic (two runs byte-identical). Inputs (private release `group-refine-20261209`, checksum-pinned): `assets/characters/<id>/identity_base.vrm` (pre-refinement identities; the wardrobe builders read them), `assets/sources/{seol_hair_vroid004,haeon_hair_vroid020,yul_hair_vroid027}.vrm` (VRoid Studio 2.14 HairSet exports), plus `assets/characters/{kai,shino}/model.vrm` and `assets/sources/hairsample_male.vrm`. Recipes: `experiments/group_refine/recipes.json`. Refuses already-final inputs.
- BOMI final look (`experiments/bomi_hair/finalize_bomi.py`, run by `scripts/build_wardrobe.sh`): **tested**, deterministic. Inputs (private release, checksum-pinned): `assets/characters/bomi/identity_base.vrm` (pre-final identity) and `assets/sources/bomi_hair_vroid023.vrm` (VRoid Studio 2.14 export of official HairSet 023, made headless under Wine with the vroid-mcp bridge; not needed to rebuild). Needs numpy, Pillow, scipy from `.venv`. Refuses already-final inputs (rebuild via build_wardrobe.sh).
- BOMI pipeline experiment (`experiments/bomi_pipeline/run_all.sh`): **tested** on this machine (2026-12-08). Adds Blender 5.2.5 LTS, downloaded into `.tools/blender5` and verified by SHA-256 inside the script (not needed for production renders). The Blender side uses only the built-in glTF importer (no add-ons). The upgraded VRM needs only numpy and Pillow from `.venv`. Render machines should not auto-upgrade NVIDIA userspace packages: a library/kernel-module mismatch silently drops EEVEE and Chrome to CPU rendering.

## Intended (untested) portability
- macOS Apple Silicon: Homebrew + Node arm64 + torch MPS/CPU; Chrome Metal via `STEM_GL=default`.
- CPU-only Linux: SwiftShader rendering (doctor warns about it; very slow); CPU torch for analysis.

## Dependencies (pinned)
- Python: `requirements.txt` + torch 2.5.1 / torchaudio 2.5.1 (cu124 on NVIDIA).
- Node 22.11.0 local in `.tools/node`. npm: three 0.170.0, @pixiv/three-vrm 3.3.3, puppeteer 23.10.4 (bundles Chrome headless shell), esbuild 0.24.0, ws 8.18.0 (`src/web/package-lock.json`).
- System: ffmpeg 6.1, imagemagick, fonts-noto-cjk, Chrome runtime libs.

- Motion capture (optional, separate from `.venv`): `scripts/mocap.sh setup` creates `.venv-mocap` from `tools/mocap/requirements.txt` (mediapipe 1.5.0) and fetches the models pinned by sha256 in `tools/mocap/models.json` into `.cache/mocap/`. See `docs/MOTION_CAPTURE.md`.

## Assets and licenses
`assets/manifest.tsv` (URL, sha256, extraction member, license) and `assets/licenses.json`. Characters are pixiv VRoid Project samples (VRoid Hub license embedded in the VRM meta: corporate commercial use, modification and redistribution allowed, credit unnecessary). Safety shorts are a runtime texture modification, which the license permits. Pretendard font OFL-1.1. Models: Whisper large-v3 and Demucs htdemucs (MIT, analysis only).

## Determinism
Frame-addressed rendering (no wall clock). Spring bones are stepped sequentially at 1/fps with 1–1.5 s warm-up before each chunk or still. The trail history is rebuilt during warm-up. Pseudo-random values come from seeded RNGs (`nn.js rng`). Chunk boundaries can show tiny spring differences, though none were observed.


Chunks (2026-12-29): `render.mjs` warms video chunks for 4 s and draws one frame it does not capture. Before that, a chunk's first
frames could differ (hair and cloth still settling, and a glow missing in a chunk that starts at 0). `scripts/check_determinism.sh`
compares a range with the same range rendered from its middle; the limit is 65 dB, because two identical runs can already differ by
single pixels. Renders of other songs may differ from older ones in the first few frames of each chunk.

### idol-motion (physical validity)
No new dependencies: the guard runs in the existing bundle (three 0.170.0, three-vrm 3.3.3) via puppeteer. `scripts/motion_qa.mjs` is deterministic (no wall clock, no randomness). Its cache key (`.cache/motion_qa/`) hashes the built bundle, storyboard, cast, beats, the member VRMs/wardrobe files and the CLI config, so a stale result can't be reused. `scripts/motion_bench.mjs` runs every benchmark scene twice in fresh pages and compares result hashes (deterministic: true on 2026-12-17). Demo and benchmark scenes are regenerated by `python3 src/storyboard/idol_motion_demo.py` (no audio; synthetic beat grid). The custom skill is tracked in git (`.claude/skills/idol-motion`, un-ignored in `.gitignore`); `scripts/install_skills.sh` only replaces its allow-listed external skills and links `.agents/skills` for Codex. Unit tests: `.tools/node/bin/node --test tests/motion/*.test.mjs`.

## Render quality and encoding
`STEM_QUALITY` / `--quality` selects the render profile (`hq` default, `legacy` = pre-2026-12-09 look). Encodes convert RGB with the BT.709 matrix and tag BT.709 limited range. Production sizes are 2560×1440 and 1440×2560; 1920×1080 / 1080×1920 still render and verify. Audit tooling for comparisons (`output/quality-audit/scripts/`) needs only ffmpeg; the YouTube rendition download used a throwaway yt-dlp venv outside the checkout (not a project dependency).

## Original audio preservation
Source audio is decoded once to PCM WAV (`work/<song>/audio.wav`) for analysis and muxing. Final videos mux the original audio (AAC 320 kbps), with no edits to tempo, pitch, sections or levels. Shorts use sample-accurate excerpts of the same WAV.

## Restore on a fresh GPU server

Use Ubuntu 24.04 with a working NVIDIA driver and Python 3.12. Copy the private
artifact archive and its SHA-256 sidecar onto the server. Restore into a fresh
checkout because archive members can overwrite matching files.

```bash
git clone https://github.com/SeojinSeojin/stem-virtual-idols.git
cd stem-virtual-idols
scripts/restore.sh /absolute/path/to/stem-pop-artifacts.tar.gz
scripts/setup.sh
scripts/download_assets.sh
scripts/install_skills.sh   # project-local references, optional for rendering
```

The private archive supplies the exact Bomi and Seol models and includes any
custom assets under `assets/`. Restore it before downloading stock assets.
The download script verifies direct downloads against the manifest and leaves
existing model files from ZIP entries in place. Keep scratchpad auditions
outside the checkout. Promote a selected variant explicitly after review.

```bash
for song in 01-backpropagation 02-attention; do
  test -s "output/$song/cues.json" ||
    .venv/bin/python src/captions/build.py "songs/$song" "output/$song"
done
scripts/render_full.sh 01-backpropagation 1920 1080 restored_full
scripts/render_full.sh 02-attention 1920 1080 restored_full
scripts/render_shorts.sh 01-backpropagation 1080 1920
```

Attention has no Shorts windows in the saved project. Existing captions and
storyboards allow rendering without rerunning analysis. For re-analysis or
the full preflight, run `scripts/download_models.sh` before `scripts/doctor.sh`.
Rendering needs no coding agent. Fresh-server setup and rendering remain untested.

## Private backups

`scripts/backup.sh --with-audio` preserves the song inputs, all asset folders
(including custom VRMs), character-generation tools, subtitles, QA evidence and
finished video outputs. `--with-work` adds the working directory, which may contain
decoded audio and stems. `--with-intermediates` also adds chunk and frame cache
directories. The script writes a private archive and SHA-256 sidecar in
`backups/`. Keep source changes in Git and copy off-repo design experiments
separately. For the emergency snapshot use the supplied priority, design,
videos and intermediates archives.

## Direct restore from the private GitHub Release

For the render snapshot paired with source `6564d56`, use the pinned release
restore script from this checkout. It checks that the repository is private
and compares the downloaded archive against the SHA-256 recorded in the
script before extraction. Run it in a fresh checkout to avoid replacing
local changes to the archived paths.

```bash
# Ubuntu 24.04 with a working NVIDIA driver.
sudo apt-get update
sudo apt-get install -y git gh
gh auth login --hostname github.com
gh auth setup-git
git clone https://github.com/SeojinSeojin/stem-virtual-idols.git
cd stem-virtual-idols
scripts/restore_release.sh
scripts/setup.sh
scripts/download_assets.sh
scripts/render_full.sh 01-backpropagation 1920 1080 restored_full
scripts/render_full.sh 02-attention 1920 1080 restored_full
scripts/render_shorts.sh 01-backpropagation 1080 1920
```

The archive contains both original MP3s, the seven cast VRMs, the
AvatarSample E generation source, and the saved cues and SRTs for both songs.
Bomi and Seol's clothing, textures, hair and accessories are embedded in their
VRMs. Git contains the character-generation code, cast and render configurations,
alignment, beats, events, storyboards, lyrics and translations. The saved songs'
cast files select Hana and Shino. Restoring Bomi and Seol makes them available
for audition without changing those assignments. Attention has no saved
Shorts windows.

The release restore needs no package or model caches, decoded audio, stems,
render chunks, earlier exports or scratchpad designs. Analysis model downloads
are needed only to rerun analysis. `scripts/install_skills.sh` restores the
pinned craft references when needed. A fresh GPU render has yet to be tested.

### CPU-only YouTube publishing

Publishing uses the separately pinned dependencies in `config/publishing/requirements.txt`, FFmpeg/ffprobe,
the tracked Pretendard font, and private Release assets. The release catalog pins approved video and caption
inputs. Preserve the private artifact repository's `youtube-publishing/manifest.json` and its git history
with the release backups. See [YouTube publishing](YOUTUBE_PUBLISHING.md) for the dry run and rollout.

### SEOL HairSet 024 follow-up

On `production/seol-final`, run `scripts/restore_release.sh` followed by `scripts/checksums.sh verify`. The manifest restores the PR #4 assets first, then overlays the SEOL candidate model, four outfits and HairSet 024 donor from the private `seol-final-candidate-20261209` release. That release has a SHA-256 file, an archive inventory and the studio review sheet. For a SEOL-only rebuild in an isolated checkout, stage the pre-final SEOL outfits from `group-pre-final-production-20261209.tar` into `assets/characters/seol/outfits/`, then run `.venv/bin/python experiments/group_refine/finalize_group.py --only seol` and verify the asset hashes. SEOL’s pre-final identity base and source Shino model come from the existing core restoration. Use the original frozen checkout and asset manifest for any active render.

## Wardrobe v2 editor setup (2026-12-17)

Run from the isolated wardrobe worktree on Ubuntu with Wine 9 (including i386),
Xvfb and xdotool. Use a free display. The [official Studio page](https://vroid.com/en/studio)
linked 2.17.1 when tested. The earlier 2.14 hair exports remain pinned separately.
Keep the installer, prefix and logs local and ignored.

```bash
mkdir -p .tools/vroid
cd .tools/vroid
export DISPLAY=:77 WINEPREFIX="$PWD/prefix" WINEDEBUG=-all
Xvfb "$DISPLAY" -screen 0 1600x900x24 -nolisten tcp >x.log 2>&1 &
curl -fLsS https://download.vroid.com/dist/JJz6DYf3Yh/VRoidStudio-v2.17.1-win.exe -o installer.exe
echo '3ff3321a81e9f90c6755de5429840bbd6d18666bd3b6a862874974eb39bf71c3  installer.exe' | sha256sum -c - &&
  wineboot -u && wine installer.exe /VERYSILENT /NORESTART '/LOG=C:\setup.log'
```

Launch in the same shell with the display running.

```bash
wine "$WINEPREFIX/drive_c/users/$USER/AppData/Local/Programs/VRoidStudio/2.17.1/VRoidStudio.exe" -screen-fullscreen 0 -screen-width 1600 -screen-height 900 -logFile 'C:\studio.log' >wine.log 2>&1
```

The welcome screen rendered. The Get Started button did not respond under
Wine 9 in either windowed or virtual desktop mode. The same issue occurred
with WineHQ stable 11.0 (Noble 11.0.0.0~noble-1 packages extracted locally
under `.tools/vroid/local`, separate `test11` prefix). A Win32 mouse probe
confirmed focus and the window at the click point. Neither that probe nor
xdotool advanced the screen. The log reports EnableMouseInPointer as
unimplemented. Its role in the failure is unknown. No export was verified.

### Reproducing the 2.14.0 test

From `.tools/vroid` on the same Xvfb display, use a separate prefix.
The [package listing](https://community.chocolatey.org/packages/vroid-studio/2.14.0)
identified the original URL. Download only from pixiv's host.

```bash
export WINEPREFIX="$PWD/p214"
curl -fsSL https://download.vroid.com/dist/VHpx0Opa4q/VRoidStudio-v2.14.0-win.exe -o setup214.exe
echo 'd59ad962cebcaa3375b7add4c457f653b4b82d1b554b3040ce1b092caea18f38  setup214.exe' | sha256sum -c - &&
  wineboot -u && wine setup214.exe /VERYSILENT /NORESTART '/LOG=C:\setup.log'
wine "$WINEPREFIX/drive_c/users/$USER/AppData/Local/Programs/VRoidStudio/2.14.0/VRoidStudio.exe" -screen-fullscreen 0 -screen-width 1280 -screen-height 720 -logFile 'C:\studio.log'
```

The 2.14.0 download matched the host's MD5 and installed on Wine 9.
Startup reached 19/19. Get Started remained unresponsive with and without
xfwm4. No bridge was installed.

For the compatibility test, repeat the 2.14.0 commands with prefix
`p25`, filename `setup25.exe`, version directory `2.5.0`, and these values
from the [2.5.0 listing](https://community.chocolatey.org/packages/vroid-studio/2.5.0)
and the downloaded file.

- https://download.vroid.com/dist/hwxajUtQsO/VRoidStudio-v2.5.0-win.exe
- SHA-256 `89672e5bfeff0bc3608a75ecc99cff63f720b7264f405e1d5db55205bca669cf`

### Working headless wardrobe editor (2026-12-17)

Use the 2.5.0 installer and SHA-256 above. This is the working alternative to
the unsuccessful 2.14 and 2.17 input tests. Wine 9, the Ubuntu Noble Xorg
dummy video driver at **60 Hz**, DXVK 2.5.3 and NVIDIA Vulkan on the L40S
reached the editor and exported VRM 0.0. Xvfb reported 0 Hz here and the
DXVK runs crashed inside DXGI. VRoid 2.14 still ignored clicks on the
60 Hz display. No third-party editor bridge is required.

From the isolated wardrobe checkout, after installing Studio in
`.tools/vroid/p25`, prepare the driver and DXVK locally. System prerequisites
include Xorg, xauth, xrandr, mcookie, Wine, xdotool, curl and ImageMagick.

```bash
(
  set -eu
  cd .tools/vroid
  apt download xserver-xorg-video-dummy=1:0.4.0-1build1
  deb=$(ls xserver-xorg-video-dummy_*0.4.0-1build1_amd64.deb)
  echo "8a8b5ce3e7a9bbc37808d82261363d47ec71783d5d659a990529ab6fcc07d9f1  $deb" | sha256sum -c -
  dpkg-deb -x "$deb" dummy
  curl -fsSL https://github.com/doitsujin/dxvk/releases/download/v2.5.3/dxvk-2.5.3.tar.gz -o dx.tar.gz
  echo 'd8e6ef7d1168095165e1f8a98c7d5a4485b080467bb573d2a9ef3e3d79ea1eb8  dx.tar.gz' | sha256sum -c -
  tar xf dx.tar.gz
  cp dxvk-2.5.3/x64/{dxgi,d3d11}.dll "p25/drive_c/users/$USER/AppData/Local/Programs/VRoidStudio/2.5.0/"
)
scripts/vroid_studio.sh
```

Use the displayed shell exports for screenshots and xdotool. A new prefix
presents pixiv's terms. The owner authorized agreement for this project.
Choose Create New, Fem or Masc, Outfit, Whole Sets. Use the row and column
in the review manifest, counting from the top. Wait for the outfit to load.
Use Export as VRM, unchanged reduction settings and **VRM 0.0**. The review
title is PresetStudy, creator STEM POP, redistribution prohibited. Save
privately into C:\looks using the manifest stem and .vrm. Do not upload to Hub.
The source exports include stock faces. Do not use them as member assets.

For local review, put the exported files under .tools/vroid/review.
Use one neutral standing view per outfit. These previews enable the opaque
shorts layer on the Fem base and straighten its lower edge by clipping the
paint mask in UV space. Production rendering retains its existing defaults.

```bash
export PATH="$PWD/.tools/node/bin:$PATH"
(cd src/web && node build_studio.mjs)
node scripts/wardrobe_stills.mjs .tools/vroid/still .tools/vroid/review/*.vrm
node scripts/wardrobe_lookbook.mjs .tools/vroid/still .tools/vroid/book
```

The offline HTML and printable PDF use smaller JPEG copies of native
2160×3840 PNGs. Keep these files, Wine prefixes and VRMs out of Git.
No release backup or distribution of model files is authorized by this review.

### YUL Soft Romance A pilot

Run in the wardrobe checkout with the existing project virtual environment,
web dependencies and the approved member and local Studio export. The
selection JSON can also be imported with My picks / Load choices. Local
VRMs are deliberately excluded from Git. The recipe checks SHA-256 against
the approved model and the review manifest. On a different host, restore the
exact private inputs first. A fresh Studio export may differ. Compare it with
the reviewed source before changing any expected hash.

```bash
export PATH="$PWD/.tools/node/bin:$PATH"
(cd src/web && node build_studio.mjs)
.venv/bin/python tools/idolforge/fit_yul_pilot.py
node scripts/character_preview.mjs .tools/vroid/pilot/shots.json .tools/vroid/pilot
sha256sum .tools/vroid/pilot/pilot.vrm
```

Two builds produced `84ede40715765a5c3f55cacae616a81e35a4e31f25e5662a731813d4667ab8b6`
from the 2026-12-17 export. The 2026-12-18 re-export (`ea1c5296…`, recorded in the
manifest) builds `23c58fe5083e8a4e66b2a8946192c4ed7501783afb9ad890d56dd00cc6623115`.
The Inno Setup installer ignores `/S`: click through it on the dummy display.
Studio exports are not backed up; re-export them after a server move.
This pilot is private and unregistered in the cast. Only five review JPEGs
(front, bust, side, reach, sit) are on the owner-only Site under /pilot/.
The source PNGs are 2160×3840. The wave frame is a diagnostic only.

## Wardrobe v2 outfits (2026-12-18)

`scripts/restore_release.sh` (core) restores `assets/characters/*/outfits/v2_*.vrm` from `wardrobe-v2-fix1-20261218` (it supersedes `wardrobe-v2-20261218`); then run
`scripts/checksums.sh verify`. To rebuild instead, export each preset listed in `docs/WARDROBE_V2_PRESETS.tsv` from
VRoid Studio 2.5.0 to `.tools/vroid/review/<stem>.vrm` (the hash must match), run `.venv/bin/python tools/idolforge/fit_wardrobe.py`
(writes `.tools/vroid/fitted/`), copy each `<stem>.vrm` to `assets/characters/<member>/outfits/v2_<collection>_<a|b>.vrm`,
and update `assets/checksums.sha256`. After restoring into a fresh worktree, build the renderer once: `cd src/web && node build.mjs`.

## Beyond the Maze (2026-12-27)

```bash
git checkout production/rl-beyond-the-maze
scripts/restore_release.sh                       # characters, original song inputs
SID=00-reinforcementlearning-beyond-the-maze
cp songs/00-reinforcementlearning/audio.mp3 songs/$SID/audio.mp3
sha256sum songs/$SID/audio.mp3                   # 1642aacd9f3bafce216014e79d0b178bcc0cf86094026e5f526badcdd54513e6
python3 src/storyboard/rl_beyond_the_maze.py     # storyboard.json
python3 src/captions/build.py songs/$SID output/$SID
node --test tests/maze/*.test.mjs
source scripts/gpu_env.sh
CHUNK=4 JOBS=3 scripts/render_full.sh $SID 3840 2160 full &
CHUNK=4 JOBS=3 scripts/render_full.sh $SID 2160 3840 full_portrait & wait
```

Both 4K masters together took about 12 minutes on 16 cores and an L40S. Rerunning the same command resumes from the verified chunks. A fresh-server restore of this variant has not been tried.

## Quiz Lab and GPU library check (2026-12-26)
- `scripts/quiz.sh` needs the normal setup (Node, `src/web/node_modules`, restored character VRMs, FFmpeg) plus ImageMagick
  for contact sheets. It adds no npm packages. See `docs/QUIZ_LAB.md`.
- `scripts/gpu_env.sh` (source it) compares the loaded NVIDIA kernel module with the installed user libraries. If they differ,
  for example after an unattended driver upgrade without a reboot, it downloads the matching libraries to `.tools/nvidia/<version>` and
  points Vulkan at them. The system driver is not changed; a reboot is the permanent fix.

## Content studio (2026-12-28, CPU only)

- Node 22.11 (`scripts/setup.sh`) with `js-yaml` and `ws` now listed in `src/web/package.json`; Python 3.12 with `pyyaml`, `pillow`, `fonttools`, `brotli`; ffmpeg 6.1.
- Fonts are committed in `assets/fonts` with their licences (six more OFL families, listed in `assets/licenses.json`).
- Character stills are generated: `scripts/studio.sh sprites`, or restore `studio-sprites.tar` from the private release `content-studio-20261228`.
- Music video masters for the edits: `scripts/studio.sh masters` (`studio/masters.tsv` holds release, asset and SHA-256).
- Episodes are deterministic: the same YAML, code and stills give the same timeline and the same pictures. Puzzles are seeded. ffmpeg's x264 output can differ between versions.
- Finished videos are not in Git; they are in the same private release. `docs/STUDIO.md` has the commands.

## SHORTCUT / Catalyst (2026-12-29)
Branch `production/catalyst-shortcut`, private release `catalyst-shortcut-20261229`. After the normal setup and asset restore:
restore the audio (`songs/03-catalyst/AUDIO_RESTORATION.md`), then run the commands in `docs/SHORTCUT_DIRECTION.md`.
