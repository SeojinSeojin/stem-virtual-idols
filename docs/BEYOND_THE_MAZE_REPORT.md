# BEYOND THE MAZE: production report

**Current release: v2 (2026-12-28)**, second edit after owner feedback. The v1 record is kept below.

## v2 changes
- RL-04 dance replaced by a motion-captured freestyle (Pexels 7480858, Pexels License; source seconds 6.8-10.8, gate passed for both outfits).
- HAEON wears the school uniform until the delayed +10, then changes into the coat (`src/web/src/morph.js`).
- YUL eye close-up on "Exploit만 하면"; HAEON's Quiz Lab pondering pose on the discount line.
- Vertical only: the "next state" label was cut at the left edge at 17 s. Event field `atP` gives it its own vertical position.

## v2 masters
| File | Size | Video | SHA-256 |
|---|---|---|---|
| `full.mp4` | 194,697,705 B | 3840×2160, 30 fps, 1426 frames | `3c3aacbeb5233d75ddd27013829a05959b6b660374d3227c0c819f7bb0fb88aa` |
| `full_portrait.mp4` | 181,697,439 B | 2160×3840, 30 fps, 1426 frames | `52c41f9d576f44d5b17a6e25ad6c91f91ee9717f80be14ebf42d3374107eac0d` |

Rendered at commit `efeafeb`. After the label fix (`fe1c67e`) only the vertical 16-20 s chunk was rendered again and the 11 other verified chunks were copied into the new chunk folder; a packet comparison with the earlier vertical master shows 22 changed packets, 16.4-17.1 s. The landscape master was not rendered again because `atP` is read only in vertical frames.

## v2 checks
- `node --test tests/maze/*.test.mjs`: 22 pass, 0 fail.
- Both masters decode without errors; audio against the original 32.2 dB SDR (lossy AAC). Original song file unchanged.
- QA over all 24 chunks: camera in a wall 0, subject blocked 0, camera floor clamps 0.
- First and last frame of every shot inspected in both masters; dense strips of the dance and the costume change; 1:1 crops at 5.2, 11.4, 22.0 and 45.6 s.
- **Not watched at normal speed with sound.** Solo time HAEON 14.9 s, YUL 9.6 s. Token hand still 13.8 mm short; HAEON's +10 hand 5.6 mm short.

## v2 backup
Release `rl-beyond-the-maze-v2` in the private repository: both masters, thumbnail, evidence, chunks and the dance source video. All six files were downloaded again and matched. Checksums: `scripts/release_manifest.tsv`.

## YouTube
Authorized by the owner on 2026-12-27 for this production. Branch `upload/beyond-the-maze-20261227`, video IDs `beyond-the-maze-mv` and `beyond-the-maze-full`. Local dry run passed for both. Not published yet: pushing the branch needs a GitHub login with the `workflow` scope. TikTok is not authorized.

---

# v1 record (2026-12-27)

Branch `production/rl-beyond-the-maze`, render source commit `018fa4c`. The branch is pushed and the binaries are in the private artifacts repository (see below). Working copies are under `output/00-reinforcementlearning-beyond-the-maze/`.

## Masters
| File | Size | Video | SHA-256 |
|---|---|---|---|
| `full.mp4` | 186,966,176 B | 3840×2160, 30 fps, 1426 frames | `3c6074044fee858e201fd60e154f9ba3d339b1fa1688ac25ce1b489b483e8f87` |
| `full_portrait.mp4` | 174,429,723 B | 2160×3840, 30 fps, 1426 frames | `f61773e325cfc9ad744e154341413d1b36bad45ead12103e5520c189596a8d2c` |

H.264 CRF 14, preset slow, tune animation, BT.709; one lossy video encode, chunks joined by copy. Audio is the original MP3 encoded once to AAC 320k.

## Implemented
3D maze from `maze.json`; handoff, token payment, wall touch and high-five; planted-foot walking; RL overlays; 44 shots per orientation, portrait framed separately; Korean and English burned-in subtitles and SRTs; three thumbnail candidates; parallel chunk rendering.

## Tested
- `node --test tests/maze/*.test.mjs`: 19 pass, 0 fail (values, returns, Bellman, epsilon-greedy, geometry, walking pace, foot planting, handoff ownership, cuts).
- Seek against sequential playback at three times on the first edit: two identical, one 79 dB PSNR.
- Both masters decode without errors. Decoded audio against the original: 32.2 dB SDR, with no offset (lossy AAC).
- QA over all 24 chunks: camera in a wall 0, subject blocked 0. Landscape: camera floor clamps 0.
- Backpropagation (3 frames) and Attention (2 frames) are pixel-identical to the base commit.

## Visually verified
First and last frame of every shot in both final masters; 1:1 crops of close-ups and handoffs; dense strips of the dead-end turn. The first edit was also reviewed as 2 fps sheets. **Not watched at normal speed with sound.**

## Rendered
Both masters, nine preview scenes in both orientations (`previews/`, cut from the final masters), three thumbnails. Before the final render the risk scenes were reviewed as 540p full-song passes and stills. Thumbnail C uses a camera angle that is not in the video.

## Remotely backed up
Private repository `stem-virtual-idols-artifacts`, release `rl-beyond-the-maze-v1`, uploaded 2026-12-27. Each file was downloaded again and its SHA-256 matched. Checksums are in `scripts/release_manifest.tsv`.

| Asset | Contents |
|---|---|
| `full.mp4`, `full_portrait.mp4` | 4K masters |
| `rl-beyond-the-maze-evidence.tar.gz` | previews, QA sheets, thumbnails, SRTs, cues, song folder with the original audio |
| `rl-beyond-the-maze-chunks.tar` | verified 4K chunks of both masters |

Character models and the original song inputs were already in earlier releases (`scripts/restore_release.sh`). To fetch only this production, from the repository root:
```bash
mkdir -p backups/rl-maze
gh release download rl-beyond-the-maze-v1 --repo SeojinSeojin/stem-virtual-idols-artifacts --dir backups/rl-maze
grep rl-beyond-the-maze-v1 scripts/release_manifest.tsv | awk -F'\t' '{print $3"  backups/rl-maze/"$2}' | sha256sum -c
tar xzf backups/rl-maze/rl-beyond-the-maze-evidence.tar.gz
tar xf backups/rl-maze/rl-beyond-the-maze-chunks.tar
```
A full restore on a fresh server has not been tried.

## Incomplete or needing owner review
- HAEON's recoloured costume, thumbnail and title choice.
- A full viewing at normal speed.
- Solo screen time is HAEON 12.3 s and YUL 8.2 s, not equal.
- HAEON's hand is 5.6 mm short when giving YUL the +10, and 13.8 mm short at the token bowl. Fingertips overlap the crystal by up to 2.4 mm.
- The elbow-behind-shoulder counter reads 83 arm-frames in the landscape master, mostly in the terrace dance and walking. No reversed elbow was seen in the frames inspected.
- PR #6 was not merged. Nothing was uploaded to YouTube or TikTok.
