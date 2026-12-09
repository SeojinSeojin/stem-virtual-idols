# PRISM recovery

Base source commit is `9fd9b371bc1bd45f1a1a85f1ceff519280b8ec01`, checked against GitHub on December 9, 2026. Use the isolated `production/prism-group-teaser` branch. The worktree on the recovery host is `/home/skim253/prism-group-teaser`.

Run `scripts/prism/restore.sh` from the production checkout after authenticating GitHub CLI. The script opens only the release archives listed in [inputs.tsv](inputs.tsv), verifies archive SHA-256, lists the members, and copies only the approved base models and wardrobe into `assets/generated/prism/`. Each VRM must match the per-file checksum in [the promoted roster](../../assets/checksums.sha256). The official SEOL HairSet 024 and green irises come from the artifact named “candidate” because the base source commit explicitly promoted its contents. HAEON and YUL come from the group final archive, and BOMI comes from her final-production archive. The original MP3 is restored byte-for-byte under `songs/00-debut/`. Its SHA-256 was measured from the private release download because the old release sidecar omits that file.

The original inputs already have private off-host copies at the exact references in the manifest. The restored production copies are read-only. Re-running restoration verifies any existing copies before reuse.

The recovery host has an L40S with driver 580.178.04. The privileged VCL reservation record listed an end of December 10, 2026 at 00:30 Eastern.

The approved base-model front and three-quarter portraits and four sample wardrobe renders were inspected. The first SEOL preview encountered a Chrome context loss and was replaced with a successful rerun. The 36-shot timeline is [shots.json](shots.json). It drives both separately framed versions.

## Rendering

Run `scripts/setup.sh` and `scripts/prism/restore.sh` in the isolated checkout. The full project doctor also checks unrelated song inputs and may report them missing on a PRISM-only restore.

```bash
CHUNK=8 STEM_QUALITY=hq_face scripts/render_full.sh 00-debut 3840 2160 prism_horizontal
CHUNK=8 STEM_QUALITY=hq_face scripts/render_full.sh 00-debut 2160 3840 prism_vertical
scripts/prism/promos.sh
.venv/bin/python scripts/prism/verify_master.py output/00-debut/prism_horizontal.mp4 output/00-debut/prism_vertical.mp4
```

The full wrapper builds the same Three.js bundle and uses 30 fps, x264 CRF 14, slow preset, animation tune and BT.709. It verifies and reuses each complete eight-second chunk. The last chunk is two seconds. The stock projects' media and cast directories are outside PRISM's cache key. PRISM's frozen models, fonts, timeline, soundtrack PCM, GL backend and HQ settings contribute to its key. Chunks appear under `output/00-debut/chunks_prism_*`.

The private [PRISM release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/prism-group-teaser-20261209) carries preview and render artifacts. Download any backed-up chunk archives with `gh release download` from that release, verify the hashes recorded in `scripts/release_manifest.tsv`, and inspect `tar -tf` before extracting the single expected chunk path from the root of the isolated worktree. Use the recorded source commit and render settings so the cache key matches. Re-run the two render commands to verify chunks and fill any gaps. `scripts/prism/backup_chunks.sh` uploads newly completed chunks and verifies them by re-downloading.

## GPU userspace recovery on the December 9 host

The unattended Ubuntu upgrade replaced NVIDIA 580.178.04 userspace libraries with 580.196.07 while the 580.178.04 kernel module was still loaded. Both first native chunks were already backed up. The subsequent software fallback attempts were stopped and their part files were excluded from the final cache. The render restarted using a per-process library path with matching NVIDIA 580.178.04 vendor libraries. Host driver packages and system library paths were untouched.

For the same mismatch, check `/proc/driver/nvidia/version`. The matching official [NVIDIA 580.178.04 archive](https://us.download.nvidia.com/tesla/580.178.04/NVIDIA-Linux-x86_64-580.178.04.run) has SHA-256 `5975a86ee45bffcb626f51ae33d1169b108186a2ea47ad651e72f13fa4b6d6f9`. After verification, use `sh driver.run --extract-only --target extracted`. Make a separate directory of links to the extracted `libnvidia*.so*`, `libGLX_nvidia.so*`, `libEGL_nvidia.so*` and `libcuda.so*` files, including their ELF SONAME links. Keep the system GL dispatcher libraries on their normal paths. Point `LD_LIBRARY_PATH` to that vendor-only directory and `VK_DRIVER_FILES` to the extracted `nvidia_icd.json`. Confirm `nvidia-smi`, `ffprobe -version` and `node scripts/gl_probe.mjs` succeed in the same shell before restarting the render.

The final render cache key `90cb61e867` was reproduced in a separate worktree with a local copy of the pinned npm dependencies. The first horizontal chunk was downloaded from the private release, matched its archived hash, and the existing wrapper reused it to produce an eight-second test mux. The resume test used the same host in a clean directory.

## Polished cut

Use source `28ba4d9538e78c116c5cc8c649aac5afbeb9bd68` and cache key `fa809e87f3`. The private release includes all five hashed chunks per layout with the original cache paths. After restoring the inputs and downloading and inspecting those chunk archives as above, use the same render commands with output names `prism_horizontal_polish` and `prism_vertical_polish`. The release QA archive contains chunk checksums, contact sheets, and logs for the separately rendered replacement frames. The [master verification](master-verification-polish.json) records the delivered file hashes.

The P27 backdrop update uses source `0178fa17f58dbd0ab0600bad76a565977a3dccf2` and cache key `82e4309fe4`. Use output names `prism_horizontal_backdrop` and `prism_vertical_backdrop` with the same chunked recovery workflow. [Master hashes](master-verification-backdrop.json) and privately archived QA cover the 30 replacement frames in each layout.

The final name and wave revision uses source `e045517d5045ae991676ff29ac42b04e0e57cf7e` and cache key `83b341b0c8`. Restore the five chunks per layout from the private release and use the same render commands with output names `prism_horizontal_final` and `prism_vertical_final`. The [final master verification](master-verification-final.json) and QA archive document the output hashes and the closed GOPs replaced since the backdrop cut.

The PRISM release retains only the final horizontal and vertical standalone MP4 masters. Earlier preview and master URLs in the revision history are archival references. The storyboard, QA, promotional and resumable render archives remain in the private release.
