# Reproducibility

## Tested on this session's machine
Ubuntu 24.04.5, 16 vCPU, 88 GB RAM, NVIDIA L40S 46 GB, driver 580.178.04 (CUDA 13 driver; torch cu124 wheels).
- `scripts/setup.sh`: the steps were run piecemeal during the session. The script as a whole was **not** run end-to-end on a fresh machine.
- `scripts/doctor.sh`: **tested, passes.** WebGL reports `ANGLE (NVIDIA, Vulkan 1.4.312 (NVIDIA L40S))`.
- `scripts/download_assets.sh`: manifest checksums match the local files (computed this session). The download path was not re-run from scratch.
- `scripts/download_models.sh`: models were downloaded implicitly by Demucs and Whisper this session. The script itself was not run.
- `scripts/render_full.sh`: **tested** (full 1080p v2 render, 8 chunks, resumable, atomic chunk names).
- `scripts/render.mjs`: **tested** (video, stills, `--scan`, `--cam` inspection override, `--debugShorts`).
- `scripts/backup.sh` / `restore.sh`: written. Backup to be executed at session end.
- `scripts/qa_video.sh`, `scripts/render_shorts.sh`: written. To be run on the final build.

## Intended (untested) portability
- macOS Apple Silicon: Homebrew + Node arm64 + torch MPS/CPU; Chrome Metal via `STEM_GL=default`.
- CPU-only Linux: SwiftShader rendering (doctor warns about it; very slow); CPU torch for analysis.

## Dependencies (pinned)
- Python: `requirements.txt` + torch 2.5.1 / torchaudio 2.5.1 (cu124 on NVIDIA).
- Node 22.11.0 local in `.tools/node`. npm: three 0.170.0, @pixiv/three-vrm 3.3.3, puppeteer 23.10.4 (bundles Chrome headless shell), esbuild 0.24.0, ws 8.18.0 (`src/web/package-lock.json`).
- System: ffmpeg 6.1, imagemagick, fonts-noto-cjk, Chrome runtime libs.

## Assets and licenses
`assets/manifest.tsv` (URL, sha256, extraction member, license) and `assets/licenses.json`. Characters are pixiv VRoid Project samples (VRoid Hub license embedded in the VRM meta: corporate commercial use, modification and redistribution allowed, credit unnecessary). Safety shorts are a runtime texture modification, which the license permits. Pretendard font OFL-1.1. Models: Whisper large-v3 and Demucs htdemucs (MIT, analysis only).

## Determinism
Frame-addressed rendering (no wall clock). Spring bones are stepped sequentially at 1/fps with 1–1.5 s warm-up before each chunk or still. The trail history is rebuilt during warm-up. Pseudo-random values come from seeded RNGs (`nn.js rng`). Chunk boundaries can show tiny spring differences, though none were observed.

## Original audio preservation
Source audio is decoded once to PCM WAV (`work/<song>/audio.wav`) for analysis and muxing. Final videos mux the original audio (AAC 320 kbps), with no edits to tempo, pitch, sections or levels. Shorts use sample-accurate excerpts of the same WAV.

## Artifacts
- In git: code, lyrics, all song JSON (alignment, translations, beats, events, storyboard, highlights, cast), docs, manifests.
- Not in git: original audio, models, VRM/font binaries (re-downloaded), `work/` and `output/` (back them up with `scripts/backup.sh`; add `--with-audio` for a private full archive).
