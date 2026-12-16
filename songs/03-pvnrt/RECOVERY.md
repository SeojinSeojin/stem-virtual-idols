# UNDER PRESSURE recovery
## Start here for the December 15 full review

The latest scene is `701f800` on `production/pv-nrt-male-duet`. Use the
branch tip for review tools. The first hook uses finger signs and the last
uses full-body letters. Keep the Q and W gestures, central formula text,
hip rhythm, alternating definition shots and rap lights. Review P versus R
legibility and light intensity with the owner before a new 4K export.
The December 10 masters below predate this edit.

**December 15 owner formula review.** The working tree after `7d05f00` applies the
owner's formula feedback (derivation tags, glowing formulas, hand signs, heat colors,
the shrinking gas volume and the finale summary with fast face cuts). See the last
entry in `docs/IMPLEMENTATION_STATUS.md`. The 701f800 review chunks no longer match:
render fresh review encodes with `scripts/render_pvnrt.sh {landscape,portrait} review`.
The [private formula review release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/pvnrt-formula-review-573c9b5)
holds the 1080p review encodes of `573c9b5`, their verification JSON and all 16 picture chunks
(landscape cache `b17b944165`, portrait cache `bc37639059`). Each chunk tar has the
repository-relative chunk and its renderer log; check the asset digest before extracting.

In a fresh Linux workspace with authenticated GitHub CLI access to both
repositories, run the following. Use Python 3.12 and FFmpeg. The global
doctor also checks unrelated songs and optional transcription tools.

```bash
git clone -b production/pv-nrt-male-duet https://github.com/SeojinSeojin/stem-virtual-idols.git pv-review
cd pv-review
scripts/setup.sh
scripts/restore_pvnrt.sh
scripts/doctor.sh
python3 scripts/restore_pvnrt_review.py
scripts/render_pvnrt.sh landscape review
scripts/render_pvnrt.sh portrait review
```

The [private full review](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/pvnrt-full-review-701f800)
holds 1080p reviews and reusable picture chunks. The restore helper checks
GitHub SHA-256 digests and archive members before writing and refuses
conflicting local files. Missing chunks render on demand. Review mode
writes `output/03-pvnrt/under-pressure.{landscape,portrait}.review.mp4`.
For subsequent changes use a fresh private release as PVNRT_BACKUP_TAG.
Keep the original input archive and old master releases intact.


The source worktree follows `production/pv-nrt-male-duet`. Its original production tip was
`ac821e7e65c132c42279d1a725b459f92b0c46e9`. Merge `7ae4e45` integrated the main renderer
checkpoint at `9fd9b371bc1bd45f1a1a85f1ceff519280b8ec01`. PRISM reference masters were checked
against the hashes at `93c265b2571ec1fe8f4714521843dd6b3f835611`. Its input manifest pins the
same final group archive for both male performers.

| Input | SHA-256 |
| --- | --- |
| `03-pvnrt-production-recovery.tar` | `00d488ea0d57498f0ce6ddd5e42e955c13aa3666a09373fd0603aff3bd91f5c9` |
| `03-pvnrt-production-checkpoint.tar` | `64b4fa94cf559b402d832ff7dd46c56330a9f68372b0251b26569b9d968feeb0` |
| Original MP3 | `d07aba61e7b08b959bd5d33e59268374880af543c2d56d96b7990bec0196f45d` |
| Decoded stereo 24-bit PCM | `344bd0ec3b1a6b71384be1684ec16992c253d5d684428a53fa55d6dfec1adff6` |

The [private storyboard release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/pv-nrt-storyboard)
holds the input archives, checksums, original MP3 and lyrics. All ten model and wardrobe digests
are in [character-provenance.json](character-provenance.json).

From this branch, run `scripts/setup.sh` and `scripts/restore_pvnrt.sh`. The song-specific
restore validates the archive and copies only the selected frozen assets. The global doctor
also checks inputs for unrelated tracks. The renderer uses the 57.200-second decoded edit
clock and regenerates the existing renderer timeline from the 26-shot list. The masters store
the decoded sound as lossless 24-bit ALAC. The original MP3 remains the source of record.

```bash
export PVNRT_BACKUP_TAG=under-pressure-pvnrt-final-20261210
scripts/render_pvnrt.sh landscape
scripts/render_pvnrt.sh portrait
```

Render source `8119b92b86ec3393de93ec87578fd26d0ea92046` produces landscape cache key
`0add336a0a` and portrait key `05288a3976` using the default ANGLE/Vulkan backend.
A clean worktree reproduced both keys after restoring the frozen inputs and rebuilding with
Three.js 0.170.0, Node 22.11.0 and Puppeteer 23.10.4. Set `PVNRT_JOBS=4` to render four
independent chunks per layout on the L40S host. Job count does not enter the cache key.
The preceding costume and acting cut remains in the earlier private checkpoint release. Its landscape and portrait caches are `09f3e6981f` and `63e53d07c9`. Each
chunk tar has the original repository-relative path and the renderer log. Use
`gh release download` on the private production release to retrieve the matching chunk
archives. Verify each SHA-256 against the GitHub release asset digest, inspect the two
member names with `tar -tf`, then use `tar -xf` in the worktree. Repeat the render commands to
reuse complete chunks and fill gaps. The masters are stream-copied from compatible H.264
chunks and independently checked by `scripts/verify_pvnrt.py`.

## Hook choreography revision

The private [hook choreography release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/under-pressure-hook-choreography-20261210)
includes its own master verification and recovery manifest. The revision begins with the
shot at 49.04 seconds. Its lens-point cue takes the word onset of 기억해 from the frozen
alignment. YUL reaches the gesture at 53.900 s and HAEON reaches it at 54.060 s.

For the landscape key `b727dad4b6` and portrait key `a2f6c1bc1f`, use the revision
manifest to restore the 48 s and 56 s chunks from the hook release. Copy the first six
picture chunks and their logs from the matching academy caches into the new cache
directories. Re-run the normal wrappers to assemble and verify the revised masters.

### Automatic hook cache recovery

After restoring the song inputs, run `python3 scripts/restore_pvnrt_chunks.py` from
the repository root. The hook release now contains all 16 archives, including the
12 reused academy chunks. The script checks the pinned manifest, archive hashes,
exact picture and log member names, and picture hashes. It places both files in
the revised cache directories without replacing existing files. A mismatch stops
recovery. Inspect any conflicting file before moving it aside and retrying.
This command does not launch a render or assemble a master.
