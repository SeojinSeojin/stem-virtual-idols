# Video quality audit and 1440p rendering upgrade (2026-12-09)

Branch `quality-audit-1440p`. The evidence (comparison PNGs, clips, encoding tables, logs and audit scripts) is in
`output/quality-audit/` and backed up to the private artifacts repo as release `quality-audit-20261209`
(see `scripts/release_manifest.tsv`). Regenerate with `scripts/quality_audit/matrix.sh`, then
`encode_tests.sh <mezzanine>.mp4` and `clips.sh`. **No full music video was rendered and nothing was uploaded.**

## 1. Audit of the published masters

All 17 published YouTube videos were checked. Their source files were downloaded from the private releases, and each
SHA-256 matches `youtube-publishing/manifest.json`. One exception: `backpropagation-mv` and `backpropagation-hook`
are inside the 1.4 GB `videos.tar`, which was not downloaded. They came from the same `render_full.sh` pipeline.

| Master (published id) | Size | Codec / profile | fps | Pix fmt | Colour tags | Video Mbps | Duration |
|---|---|---|---|---|---|---|---|
| Next Token MV `00-nexttoken.full_v1` | 1920×1080 | H.264 High L4.0 | 30 | yuv420p | **none** | 9.8 | 59.2 s |
| Gradient Descent MV `full_v3` | 1920×1080 | H.264 High L4.0 | 30 | yuv420p | none | 9.3 | 55.9 s |
| RL MV `full_v2` | 1920×1080 | H.264 High L4.0 | 30 | yuv420p | none | 12.0 | 47.5 s |
| RL dance duo MV `boys.full_v1` | 1920×1080 | H.264 High L4.0 | 30 | yuv420p | none | 10.7 | 47.5 s |
| Attention MV `attention-full-v2` | 1920×1080 | H.264 High L4.0 | 30 | yuv420p | none | 12.4 | 137.6 s |
| 9 Shorts (nt-opening/finale, gd-valley/optimizers, rl-explore/return, rlb-explore/return) | 1080×1920 | H.264 High L4.0 | 30 | yuv420p | none | 7.6–12.1 | 20.6–31.0 s |
| **Superposition MV `03-superposition.landscape`** | **960×540** | H.264 High L3.1 (x264 fast preset) | 30 | yuv420p | none | 4.4 | 35.9 s |
| **Superposition portrait `03-superposition.portrait`** | **540×960** | H.264 High L3.1 | 30 | yuv420p | none | 4.5 | 35.9 s |

Audio on every master is AAC-LC, 48 kHz stereo, about 320 kbps. The embedded x264 settings of the 1080p masters are
`crf=16`, preset medium (`subme=7 ref=3`). The pipeline encodes once: raw RGBA goes over a WebSocket into libx264,
and chunks are joined and muxed with `-c copy`. **There is no intermediate lossy step.**

### Where the quality is lost (most important first)

1. **YouTube transcoding (all videos).** On the Next Token MV, YouTube's 1080p renditions are AVC (itag 137) at about
   3.4 Mbps and AV1 (itag 399) at about 2.0 Mbps. Our master is 10.2 Mbps. Measured against our master over the first
   20 s: **AV1 36.3 dB PSNR (SSIM 0.981)** and AVC 42.1 dB (SSIM 0.986). The nt-finale Short gives the same picture:
   AV1 36.0 dB, AVC 41.7 dB. Most browsers are served AV1 or VP9. In
   `compare_published_master_vs_youtube_1to1.png`, the AVC stream smears hair-strand texture and skin shading, and
   the AV1 stream removes most of the strand texture. Uploads at 1080p get the smallest YouTube bitrate ladder.
2. **Superposition was published at 540p.** YouTube's top rendition for it is **480p**: the 540p master falls below
   the 720p rung. This is the only published video that is substantially blurry because of its own master. It was
   produced outside this repo's `render_full.sh`, on the `upload/superposition-mv-20261208` branch, with
   `"resolution": [960, 540]` pinned in releases.json.
3. **Render-side aliasing and softness.** These show in the master itself; see section 3.
   - Hair strand cards and cloth cut-outs use alpha-MASK materials, and MSAA does not antialias alpha-test edges. The
     result is stair-stepped bang tips and strands, which compression then turns into shimmer.
   - Performer textures have no anisotropic filtering, so strands at oblique angles are smeared.
   - Close and medium shots use BokehPass. Its focus point is the group anchor, so in two-shots the member standing
     behind goes soft and gets a dark fringe at depth edges (creative setting; left unchanged).
   - The bloom chain is selective, but its blur spreads a cyan haze over faces next to bright neon.
4. **Colour, not sharpness.** swscale converted RGB to Y'CbCr with its default **BT.601** matrix, and the files carry
   no tags. Players decode untagged HD as BT.709, so hues shift. Round-trip test with pure colours: (120,255,120)
   comes back as (109,233,116), and (255,40,140) as (255,65,140). Fixed path: ±1.

**Conclusion.** Most of the softness people see comes from YouTube's low-bitrate 1080p transcodes. Superposition
also has a genuinely low-resolution master. The render adds visible edge aliasing. Our own encoding at CRF 16 was
not the problem (see section 4).

## 2. Native-resolution test (latest approved models)

Models: BOMI final (`bomi-final-production-20261208`) and SEOL interim look b (`group-final-production-20261209`),
restored read-only from the private releases. Window: Next Token 49.4–53.6 s (126 frames). It contains a group dance
with moving hands, reflective cyber suits, neon token towers with bloom, sparkle particles, and BOMI and SEOL face
close-ups at 0.85 m (lashes, irises, hair). Each render is a lossless RGB mezzanine (`--lossless`), so render and
encode were measured separately. GPU: NVIDIA L40S (ANGLE/Vulkan).

| Size | Profile | Render fps | Time per frame vs 1080 legacy |
|---|---|---|---|
| 1920×1080 | legacy (published settings) | 4.22 | 1.00× |
| 1920×1080 | hq | 4.04 | 1.04× |
| 1920×1080 | hq_face | 3.94 | 1.07× |
| 2560×1440 | legacy | 2.31 | 1.83× |
| **2560×1440** | **hq** | **2.22** | **1.90×** |
| 2560×1440 | hq_face | 2.20 | 1.92× |
| 2560×1440 | hq_smaa | 2.10 | 2.01× |
| 3840×2160 | hq_face | 1.00 | 4.22× |
| 1080×1920 | legacy (Short) | 3.93 | 1.07× |
| **1440×2560** | hq_face (Short) | 2.11 | 2.00× |

Render cost scales with pixel count, not with the quality options. **During rendering the GPU sits at 0% and
Chrome's main thread at 100% CPU.** The per-frame cost is the readback into a software 2D canvas
(`willReadFrequently`), software HUD compositing, `getImageData`, and a 15 MB WebSocket send at 1440p. This is the
place to optimise throughput (WebGL `readPixels` into a PBO plus a GPU HUD pass, or several chunk processes in
parallel). Neither was tested here.

What the comparisons show (`cmp_*.png`, clips in `clips/`):
- **hq vs legacy, same size:** stair-steps on bang tips, strand edges and the lower eye line are gone; strand texture
  is crisper. Colours and look are unchanged.
- **1440 hq vs 1080 (shown at the same field of view):** irises keep their radial detail, lash and lid lines are
  cleaner, single strands separate. The gain is clear on face close-ups and smaller in wide shots.
- **2160 vs 1440:** small gain. Detail is now limited by the model textures (512–2048 px). 4K costs 2.2× the 1440p
  render time and is **not recommended**.
- **hq_face:** keeps 45% of the bloom over performers, so neon glow no longer veils faces. Skin and blush read warmer
  and more saturated. This visibly changes the refined look, so it is **not the default**; it needs owner review.
- **SMAA on top of hq:** almost no visible gain, about 5% more time. Not recommended.

## 3. Renderer changes (`src/web/src/main.js`, `scripts/render.mjs`)

Quality profiles are chosen with `--quality` or `STEM_QUALITY`. The default is now `hq`. `legacy` reproduces the
published 1080p look.

| Option | legacy | hq | Why |
|---|---|---|---|
| MSAA samples (HDR scene RT) | 4 | 8 | smoother geometric edges; cost is in the noise |
| Alpha-to-coverage on performers' MASK materials | off | on | antialiases the edges of hair cards, eyelash cut-outs and cloth cut-outs |
| Anisotropic filtering, performer textures | 1 | 8 | strand and fabric texture at grazing angles |
| Bloom chain at 1080p-equivalent size | no | yes | UnrealBloom kernels are in pixels; keeps glow spread identical at 1440/2160 (and saves work) |
| Bloom kept over performers (`perfBloom`) | 1 | 1 (`hq_face`: 0.45) | optional face-clarity fix; owner decision |
| SMAA after tone mapping | off | off (`hq_smaa`) | tested, not worth it |

Things checked and left as they are:
- **Shadow maps.** None exist: the renderer uses blob shadows and `renderer.shadowMap` is off, so there is no
  shadow-map resolution to raise.
- **Transparency.** Eyelashes, eyeline and brows are BLEND and already smooth.
- **Texture resolution.** The VRM textures are 512–2048 px, which is enough at 1440p. Higher resolution would need
  new model textures, a character-team change.
- **Motion clarity.** 30 fps with no motion blur. The test window showed no judder or strobing.
- **Canvas size.** It is independent of the 1920 puppeteer viewport cap.
- **HUD, subtitles and particles.** They already scale with H/1080 (W/1080 in portrait).

## 4. Encoding

All tests used the 1440 hq mezzanine. Quality is measured against the same mezzanine converted with the same BT.709
matrix, so only encoder loss is counted (first 120 frames).

| x264 setting (1440p) | Mbps | Encode fps | PSNR dB | SSIM |
|---|---|---|---|---|
| CRF 18 medium | 15.3 | 33 | 47.65 | 0.9935 |
| CRF 16 medium (old default) | 19.2 | 32 | 48.84 | 0.9945 |
| CRF 15 slow | 20.7 | 22 | 49.42 | 0.9949 |
| CRF 14 slow | 23.3 | 21 | 49.98 | 0.9953 |
| **CRF 15 slow, tune animation** | **17.8** | **18** | **49.94** | **0.9951** |
| CRF 15 slower | 19.8 | 11 | 49.58 | 0.9951 |

At 1080p the same choice gives 12.3 Mbps and 49.05 dB. CRF 14–16 is visually transparent in every case.
`tune animation` (psy-rd 0.4, stronger deblocking, more reference frames) matches CRF 14 quality at 24% lower
bitrate on this cel-shaded content. The encoder runs about 8× faster than the renderer and in parallel with it, so
the slow preset adds no wall time. This window is the densest test case; whole MVs will average a lower bitrate.

Every encode now uses `scale=out_color_matrix=bt709:out_range=tv` and tags
`-color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv`. Audio is unchanged: the original WAV is
muxed as AAC 320k with sample-accurate excerpts and no tempo, pitch or level processing.

## 5. Production settings

**Update (owner, 2026-12-09): "make the best quality video even if it takes a long time".** The defaults are now
native **3840×2160 / 2160×3840 at CRF 14** (slow, tune animation, `hq`). That costs 4.2× the 1080p render time and
1.9× the 1440p time, puts uploads on YouTube's highest-bitrate (4K) ladder, and gives the small extra detail
measured in section 2. The 1440p settings below remain valid and accepted.

Settings as first adopted on this branch:

- Horizontal MV: **2560×1440, 30 fps**, `STEM_QUALITY=hq`, x264 **CRF 15, preset slow, tune animation**, yuv420p
  BT.709 limited range, AAC 320k original audio. `scripts/render_full.sh` defaults.
- Vertical: **1440×2560, 30 fps**, same settings. `scripts/render_shorts.sh` defaults.
- 1080p still works: `scripts/render_full.sh <song> 1920 1080`. For the old look also pass `STEM_QUALITY=legacy`.
  Cache keys now include the quality profile, CRF, preset, tune and an encode-format tag (`full-format-2-bt709`,
  `shorts-format-2-bt709`), so no chunk with the old colour matrix is reused.
- Publishing: `verify_video` accepts 2560×1440 or 1920×1080 for MVs and 1440×2560 or 1080×1920 for Shorts.
  An entry may pin one size with `"resolution": [w, h]`, the same key the superposition branch uses.
- Smoke test on the real wrappers (4.2 s each): 2560×1440 at 17.8 Mbps and 1440×2560 at 18.0 Mbps, both with BT.709
  tags; both pass `verify_video`.
- Open owner decisions: `hq_face` (bloom held off faces); DoF focus on the nearest performer in two-shots.

**Not measured:** YouTube's handling of a 1440p upload. 1440p uploads get VP9/AV1 1440p renditions, and their 1080p
renditions are downscaled from a sharper source. A **private test upload** of the 4 s clip would measure this; it
needs owner approval.

## 6. Existing published videos: recommendation and cost

YouTube cannot replace a file under an existing video id. A remaster is a new upload with a new id, so views,
comments and links start from zero.

- **Superposition MV and portrait (540p): remaster recommended.** The gain is substantial: from 480p on YouTube to
  1440p. These are rendered by the Superposition pipeline on another branch, so their cost must be measured there.
- **The other 15 videos: do not re-upload.** The gain is real but moderate (edge antialiasing, finer face detail,
  better YouTube ladder). Those songs would also be re-rendered with the newer character models, which makes it a new
  version rather than a remaster. Apply the new settings to future releases.
- **Cost if everything is remastered anyway** (measured 1440p hq rate of 2.2 fps on one L40S, one process):
  - MVs: 524.9 s = 15,747 frames, about 2.0 h.
  - Shorts: 276.1 s = 8,283 frames, about 1.05 h.
  - Add about 15% for per-chunk warm-up and browser start.
  - **Total about 3.5 GPU-machine hours, about 1.8 GB of uploads at about 18 Mbps.**
  - Parallel chunk processes would likely cut wall time, because rendering is bound to one CPU thread. Not measured.
  - Add owner QA time per video. YouTube upload quota is 1,600 units per upload, and the default daily quota is
    10,000 units, so about 6 uploads per day.
