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
