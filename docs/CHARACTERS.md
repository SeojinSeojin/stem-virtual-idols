# Wardrobe v2 collections (current, owner-approved 2026-12-18)

Three outfit collections from official VRoid Studio 2.5.0 presets, picked by the owner and fitted onto the approved
SEOL, BOMI, HAEON (final v2) and YUL rigs. **Music agents: use these for new songs.** The older outfits below
(`stage_dress`, `cyber_suit`, `academy`, `casual`, `stage`) still work and stay pinned in frozen productions.

| Collection | SEOL | BOMI | HAEON | YUL |
|---|---|---|---|---|
| **Soft Romance** (pastel, romantic) | `v2_soft_a` lace-collar pastel dress, `v2_soft_b` black dress with a white collar | `v2_soft_a` pink off-shoulder dress | `v2_soft_a` beige trench coat, black turtleneck, olive trousers | `v2_soft_a` tailored suit (pilot), `v2_soft_b` black tuxedo |
| **Street Beat** (energetic, sporty) | `v2_street_a` black and ice-blue crop top with split trousers, `v2_street_b` ice-blue techwear with a belted mini skirt | `v2_street_b` cropped peach jacket, white trousers, white sneakers | `v2_street_a` navy shirt, check trousers, white sneakers | `v2_street_a` black tactical suit |
| **Academy** (school uniform) | `v2_academy_a` navy blazer with a plaid skirt, `v2_academy_b` navy sailor uniform | `v2_academy_b` beige blazer with a pleated skirt | `v2_academy_a` beige blazer, tie and check trousers, `v2_academy_b` shirt with tie and belt | `v2_academy_a` grey cardigan with a tie, `v2_academy_b` black stand-collar uniform with gold buttons |

**SEOL's default costume (`model.vrm`) is retired for new work (owner 2026-12-27):** always give her a v2 outfit.

Pick one collection per scene so the group reads as a set (for example Academy for classroom scenes, Street Beat for
drops, Soft Romance for ballads or endings). In `songs/<id>/cast.json`, outfits can differ per member:

```json
"wardrobe": {"default": {"bomi": "v2_academy_b", "seol": "v2_academy_a", "haeon": "v2_academy_a", "yul": "v2_academy_b"},
             "changes": [{"t": 45.45, "outfit": {"bomi": "v2_street_b", "seol": "v2_street_b", "haeon": "v2_street_a", "yul": "v2_street_a"}}]}
```

Changes must land on a shot cut; the renderer enforces it. Each key is listed under the member's `outfits` in
`assets/cast.json`.

**Basic practice outfit** (`basic`, all four members, owner 2026-12-28: "the most basic and normal ones, which show their dance well"):
plain T-shirt (BOMI pink, SEOL aqua, HAEON blue, YUL yellow), long grey trousers, sneakers. Default for group motion capture, not promoted
for songs. Built locally from restored assets with `.venv-mocap/bin/python tools/idolforge/fit_basic.py` (same result every time; not in a release).
No trunk or leg skin is left under the clothes.

**Get the files.** The models are not in Git (VRoid exports, Redistribution Prohibited). `scripts/restore_release.sh`
restores them from the private release `wardrobe-v2-fix1-20261218` (`wardrobe-v2-collections-fix1-20261218.tar`, which replaces the
first build in `wardrobe-v2-20261218`; sha256 in `scripts/release_manifest.tsv`). `scripts/checksums.sh verify` checks them.

**How they were made.** `tools/idolforge/fit_wardrobe.py` (about 2 s per look) takes the export of each preset
(`docs/WARDROBE_V2_PRESETS.tsv`: Whole Sets row/column and export sha256) and transplants every `_CLOTH` primitive onto
the member:
- An RBF over J_Bip landmarks maps the cloth onto the member's body.
- Cloth sits at least 4 mm above the member's skin. The push is shared by every layer, so stacked garments keep their spacing.
- Skin is hidden only under that look's opaque cloth (alpha-tested). Skin within 2.5 cm of an open hem stays, and so does skin
  under small floating bands, on forearms and on hands.
- Safety shorts are dropped only under tight trousers.
- Skirt and coat spring chains are copied.
- The face, hair, eyes, morphs and original textures are checked byte-identical.

For SEOL and BOMI, the approved rigs had their skin faces cut under their earlier costumes. The fitter rebuilds the faces from
VRoid Fem bodies that share the UV layout, plus the other member's rig. It also fixes their winding. SEOL's body texture had her
old costume painted on (brown top, black shoulders, purple tights, cut-out shoulders), so her v2 looks use an added, cleaned copy:
BOMI's clean skin, colour-matched to SEOL's. Her original texture is unchanged, so her bare legs in v2 looks are intended.
YUL `v2_soft_a` is the hand-tuned pilot (`fit_yul_pilot.py`).

**Checked (2026-12-18, fix 1):** stills of all 18 looks at 1080×1920 in standing, upper-body, arm-reach and seated poses; wrists
and shoulders at 1:1. Production renderer: Backpropagation stills at 1080p with v2 outfits and changes on cuts. The QA line
reports safety shorts on every female look tested (Q1).
**Seated skirts (2026-12-18): `src/web/src/skirtSeat.js`.** VRoid hangs the front/back skirt chains off the thighs, so a
seated member's skirt used to swing up over the lap like a tray and the thighs passed through it. The renderer
(`character.js`, after `vrm.update`) and the studio now drape long skirts automatically once a thigh is lifted forward (blend
40° to 75°): the chain roots stay pinned at the waist and are lifted clear of the thigh top, front chains lie on top of the
thighs, back chains lie back over the seat top, and the hip-hung side panels swing slightly out and forward. Chains shorter than
about 0.14 m (the academy pleated skirts, about 0.09 m) are left untouched, because their thin pleats tore apart when turned; they
were already fine seated. Standing poses are pixel-identical with and without the drape (all 18 looks checked).
Checked in the studio, by inspecting frames: chair/stool sitting (35°, 90° and a top-down lap view), squat, kneeling upright,
seiza (sitting back on the heels) and floor sitting (studio poses `kneel`, `seiza`, `floor`) on the six skirt and dress looks.
All of them may be used in skirts. Close-ups: the lace seen in the middle of SEOL `v2_soft_a` when seated is the dress's
open-front design, not clipping. Short skirts show the opaque safety shorts in squats and floor sitting (Q1 OK). A seat prop
can still meet the back of the skirt at a thin seam. Run the Q1 scan (`--scan --debugShorts`) on any song that uses a skirt
look, and check close-ups at 1:1.

# Beauty refinement (current, 2026-12-09)

BOMI’s V4 look with HairSet 023 and the YUL look from PR #4 remain approved.
**HAEON redesign v2 (owner-confirmed 2026-12-17):** HairSet 015, a softly downturned eye shape (K1), raspberry gem
irises (P3), thinner lashes and no lip gloss or upper-lip shade (candidate `V2` in
`experiments/haeon_v2/candidates.json`; boards and models in the private release `haeon-redesign-v2-20261217`).
It replaces the 2026-12-09 look (HairSet 020, warm-brown irises); earlier HAEON rows are historical.
**SEOL final (owner-confirmed 2026-12-09):** HairSet 024 with the green jewel irises (`seol_L024g`) is the
production look, replacing interim look b (HairSet 004, sapphire irises). Earlier rows that describe her with
sapphire/blue eyes are historical.

| | SEOL (final) | HAEON (final) | YUL (final) |
|---|---|---|---|
| Hair | VRoid HairSet 024 ponytail, own black | VRoid HairSet 015, fringe over one eye, own black | VRoid HairSet 027 layered, own gold |
| Face | 60% blend toward SHINO's face (same-topology pairing) | his v3 face; mouth interior rebuilt from the base head; outer eye corners softly lowered, rounder lids | rebuilt on VRoid Base_Male (kai, CC0) + face_sculpt "A Soft Glamour": softer oval jaw, rounded chin, almond eyes |
| Eyes | green jewel iris, crease lines removed | raspberry gem iris (P3), iris +15%, thinner lashes | amber jewel iris at 0.9 size, thicker golden brows |
| Makeup | cool rose-mauve | light natural; no lip gloss or upper-lip tint | soft taupe, rose-beige lips (heavy black wing removed) |

Build: recipes `seol_L024g`, `haeon_final` (+ the haeon_v2 `V2` steps), `yul_final` in `experiments/group_refine/recipes.json`, applied to
`model.vrm` and every outfit by `experiments/group_refine/finalize_group.py` (run by `scripts/build_wardrobe.sh`)
from `identity_base.vrm` (the pre-refinement models). Hair donors are pinned in `assets/sources/*_hair_vroid*.vrm`.
The SEOL preview sheet and production candidate archive are in the [private SEOL follow-up release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/seol-final-candidate-20261209). The original interim archive and comparison boards remain in `group-refine-20261209`. Frozen productions retain their existing asset pins.

# Wardrobe (current, 2026-12-02)

Owner direction: use attractive preset idol outfits instead of forcing custom designs that look awkward, with
safe coverage, intentional outfit changes and easy reuse (`docs/PRODUCTION_BIBLE.md` §4.1a). Custom costume work
on SEOL/BOMI (below) is **paused**. They stay in the roster unchanged.

**How it works.** `tools/idolforge/wardrobe.py` (`scripts/build_wardrobe.sh`, ~15 s, byte-deterministic, hashes
in `assets/checksums.sha256`) puts a character into a stock VRoid outfit by a *head swap*: it keeps the donor
avatar's body and outfit exactly as the VRoid artists designed it (including outfit parts painted on the skin,
such as stockings) and brings in the character's face geometry, all 41 expression morphs, face/eye textures and
hair with its spring chains. VRoid female avatars share face topology/UVs and body UVs, so `face.js`
works unchanged. A per-member colourway hue-maps the outfit textures (skin tones protected). Coverage layers
are painted on the skin atlas at build time. The renderer's safety shorts still apply on top.

| Outfit | Donor (license) | Look | Coverage | Use for |
|---|---|---|---|---|
| `stage_dress` | AvatarSample_G (VRoid Hub: commercial + modification OK) | pastel idol dress: ruffled blouse, puff sleeves, layered skirt, thigh-highs | knee-length skirt + runtime safety shorts | bright, sweet, hopeful scenes; intro, finale, pink/white/garden sets |
| `cyber_suit` | AvatarSample_F (same license) | futuristic stage suit: gradient opera gloves, crossed light bands, thigh-high boots | opaque dark bodysuit under-layer fills the chest/side/midriff/back cut-outs; suit's own opaque shorts; runtime shorts over the bare thigh band | cool, powerful, futuristic scenes; drops, rap, neon/black/holo sets |

| Member | `stage_dress` | `cyber_suit` |
|---|---|---|
| HANA | her own pink/cream preset (unchanged) | pink/magenta colourway |
| SHINO | sky-blue/periwinkle colourway | original cyan |

Files: `assets/characters/<id>/outfits/<outfit>.vrm` (gitignored, rebuilt). Registered in `assets/cast.json` →
`members.<id>.outfits`.

**Using it in a song.** `songs/<id>/cast.json`:
```json
"wardrobe": {"default": "stage_dress",
             "changes": [{"t": 45.45, "outfit": "cyber_suit"}, {"t": 122.88, "outfit": "stage_dress"}]}
```
`outfit` may also be per member: `{"hana": "stage_dress", "shino": "cyber_suit"}`. Each change must be at a
shot `t0` (a cut): `init` throws otherwise. The renderer loads one model per (member, outfit), drives the same
choreography, shows the active one, and resets springs and face smoothing on the swap. Without `wardrobe`, a song
uses `members.<id>.vrm` as before. Current plans: Backpropagation stage_dress → cyber_suit at the 45.45 s drop →
stage_dress at the 122.88 s garden. Attention stage_dress → cyber_suit at 45.88 s (iris) → stage_dress at 96.28 s (dawn).

**Adding an outfit.** Add an entry to `OUTFITS` (donor VRM from `assets/manifest.tsv` + coverage list) and a
colourway per member in `CHARACTERS[...]['looks']`, then add the path in `assets/cast.json`. Any VRoid female
sample can be a donor. `stage_dress` and the E sample's cottage dress share one mesh, so they're colourways of one
cut. More donors (VRoid AvatarSample A–D/H) need a license-checked download source. opengameart refuses automated
fetches from this machine.

**Limits.** Body proportions come from the donor (SHINO is ~5 cm taller in the outfits; height differences between
members stay small). Hair is the identity's own, so long hair can brush the donor's shoulder pieces as on the stock
models. The swap was checked on studio turnarounds, dance poses and pipeline stills (see IMPLEMENTATION_STATUS).

# Cast and wardrobe (current, 2026-12-02)

**The MVs star SEOL and BOMI** (owner direction, 2026-12-02). HANA and SHINO keep their original stock models and
outfits and are no longer cast. SEOL and BOMI keep their faces, hairstyles, eye colours and identities. Only their
outfits change, from the custom costumes (which the owner disliked) to attractive preset idol costumes.

| | SEOL (설) | BOMI (봄) |
|---|---|---|
| Identity (unchanged) | long straight black high ponytail, full blunt bangs, sapphire-blue eyes | light-brown C-curl bob, softly centre-parted curtain bangs, warm brown eyes |
| Identity source | `assets/characters/seol/model.vrm` (v3, sha 294158ce…) | `assets/characters/bomi/model.vrm` (v3, sha e837ad02…) |
| Storyboard role | `shino` (cool, precise; rap) | `hana` (bright centre) |
| `stage_dress` | cobalt / sky-blue / periwinkle colourway, blue sparkle | the preset's rose / cream, pink sparkle |
| `cyber_suit` | cobalt-blue colourway, blue sparkle | rose / magenta colourway, pink sparkle |

**Roles.** Storyboards are written with role ids `hana`/`shino` (choreo, camera targets such as `hana:face`,
singer parts). A song's `cast.json` maps characters to roles (`"members": ["bomi", "seol"], "roles": {"bomi": "hana",
"seol": "shino"}`), so the cast changes without touching storyboards or choreography. `parts`/`center` use role ids.

**How the wardrobe works.** `tools/idolforge/wardrobe.py` (`scripts/build_wardrobe.sh`, ~15 s, byte-deterministic,
hashes in `assets/checksums.sha256`) puts each idol into a stock VRoid outfit by a *head swap*. It keeps the donor
avatar's body and outfit exactly as the VRoid artists designed them (including outfit parts painted on the skin, such
as stockings), scales the donor so the idol keeps her own height, and brings in the idol's face geometry, all 41
expression morphs, face/eye/brow textures, hair meshes with their spring chains (SEOL: bangs + ponytail + earrings;
BOMI: bob) and the recoloured scalp. VRoid female avatars share face topology/UVs and body UVs, so `face.js` works
unchanged. A per-member colourway hue-maps the outfit textures (skin tones protected), and a crystal matcap plus a
sequin normal map add stage sparkle to the fabrics. Coverage layers are painted on the skin atlas at build time, and
the renderer's opaque safety shorts still apply on top.

| Outfit | Donor (license) | Look | Coverage | Use for |
|---|---|---|---|---|
| `stage_dress` | AvatarSample_G (VRoid Hub: commercial + modification OK) | idol dress: ruffled blouse, puff sleeves, layered skirt, thigh-highs | knee-length skirt + runtime safety shorts | bright, sweet, hopeful scenes; intro, finale, pink/white/garden sets |
| `cyber_suit` | AvatarSample_F (same license) | futuristic stage suit: gradient opera gloves, crossed light bands, thigh-high boots | opaque dark bodysuit under-layer fills the chest/side/midriff/back cut-outs; suit's own opaque shorts; runtime shorts over the bare thigh band | cool, powerful, futuristic scenes; drops, rap, neon/black/holo sets |

Files: `assets/characters/{seol,bomi}/outfits/<outfit>.vrm` (gitignored, rebuilt). Registered in `assets/cast.json`
→ `members.<id>.outfits`. `model.vrm` keeps each idol's previous (v3 concert) look as a variant.

**Using it in a song.** `songs/<id>/cast.json`:
```json
"wardrobe": {"default": "stage_dress",
             "changes": [{"t": 45.45, "outfit": "cyber_suit"}, {"t": 122.88, "outfit": "stage_dress"}]}
```
`outfit` may also be per member: `{"bomi": "stage_dress", "seol": "cyber_suit"}`. Each change must land on a shot
`t0` (a cut), or `init` throws. The renderer loads one model per (member, outfit), drives the same choreography,
shows the active one, and resets springs and face smoothing on the swap. Without `wardrobe`, a song uses
`members.<id>.vrm`. Current plans: Backpropagation stage_dress → cyber_suit at the 45.45 s drop → stage_dress at
the 122.88 s garden. Attention stage_dress → cyber_suit at 45.88 s (iris) → stage_dress at 96.28 s (dawn).

**Saved variants** (all preserved). The private release `render-inputs-6564d56` in
`SeojinSeojin/stem-virtual-idols-artifacts` holds every earlier build: v3 concert (`render-inputs`, `latest-design`),
v2 sportswear (`project-priority`), and v1 scratch builds (`design-scratch`). Local copies with checksums are in
`work/character_variants/` (gitignored). Every variant has the same faces and hair. Only the outfits differ.

**Adding an outfit.** Add an entry to `OUTFITS` (donor VRM + coverage list) and a colourway per member in
`CHARACTERS[...]['looks']`, then add the path in `assets/cast.json`. Any VRoid female sample can be a donor. The
other saved samples (AvatarSample_D, Shino, Base_Female, E's cottage dress) are uniforms or casual, not stage wear.

**Limits.** Body shape comes from the donor (height matches the idol). Long hair can brush the donor's shoulder
pieces, as on the stock models. Checked on studio turnarounds, dance poses and pipeline stills (see IMPLEMENTATION_STATUS).

---

# STEM POP female idols: SEOL and BOMI

> **History (superseded 2026-12-02 by the preset wardrobe above): v3 "concert" costumes.** Recipes are in `tools/idolforge/costumes.py`,
> built from the parts in `tools/idolforge/stage.py`. The v2 sportswear tables below describe the previous look, kept for history.
> - **SEOL "Midnight Crystal":**
>   - cobalt starry jacket-bodice with a lavender embroidered front panel, silver frog closures, crystal buttons and a star brooch
>   - silver shoulder cords, slight puff sleeves, lavender cuffs with crystals
>   - cobalt knife-pleated skirt over an iridescent lavender organza layer, silver chain belt with crystal drops
>   - navy tights, navy mid-calf boots with silver laces and ankle crystals
>   - crystal bracelets with a star charm, crystal drop earrings, star pins in the bangs
>   - silver crystal ponytail cuff with a lavender bow whose tails swing with the hair
> - **BOMI "Rose Champagne":**
>   - rose floral bodice with an ivory gold-embroidered panel and pearl buttons
>   - ivory Peter Pan collar with a rose bow
>   - rose puff sleeves with ivory lower sleeves and ivory ruffle cuffs
>   - three-tier skirt: sequined rose, peach ruffle, ivory lace tulle; gold waist band with a rose crystal
>   - big rose back bow with swinging tails
>   - ivory boots with rose laces and bows, gold block heel
>   - pearl strands and gold bangles, rose choker with a crystal drop, rose bow hairpin with gold stars, drop earrings
> - **Both:** opaque safety shorts under the skirts.
>
> **Resume on another machine.** Byte-identical output was checked on the build machine:
> ```bash
> scripts/download_assets.sh          # shino, hana, assets/sources/avatarsample_e.vrm (sha-checked via manifest)
> python3 -m venv .venv && .venv/bin/pip install numpy==1.26.4 pillow==13.0.0
> .venv/bin/python tools/idolforge/build_idols.py
> sha256sum assets/characters/{seol,bomi}/model.vrm
> #   seol 294158cebc1081fc7c542317365649dec19fb51f91a933f27f2fafd8f970146e
> #   bomi e837ad028187b381c95ec443dc8f0f7c675ca1b00ca55d646298d7c1d2f6337c
> (cd src/web && ../../.tools/node/bin/node build_studio.mjs)     # preview studio (needs three/three-vrm from src/web)
> .venv/bin/python tools/idolforge/shots.py previews /tmp/pv.json
> .tools/node/bin/node scripts/character_preview.mjs /tmp/pv.json output/characters/previews
> ```
> Built with Python 3.12.3, numpy 1.26.4 and Pillow 13.0.0. Other versions should give the same geometry, but PNG bytes and
> therefore hashes may differ. Inputs: shino `f11b2648e7e5…`, hana `ad5750ce944b…`, avatarsample_e `aea824cc43a9…` (sha256 prefixes).
>
> **Open to-dos for v3** (from the last multi-angle inspection):
> - Check the new SEOL shoulder cords and frog closures up close, plus BOMI's sequin tier and back bow.
> - Re-run the dance-pose safety sheet (step / kick / low-angle kick / squat).
> - Re-render the pair shots.
> - Refresh the lookbook page.
> - Update docs/IMPLEMENTATION_STATUS.md.


Two drop-in VRM 0.x idols for the three.js / three-vrm pipeline. They are built reproducibly from
license-cleared VRoid Project sample avatars by `tools/idolforge/build_idols.py`. Both are registered in
`assets/cast.json` next to the existing members. No song uses them yet: switching a song's cast is a
one-line change (see "Using them").

| | SEOL (설, "snow") | BOMI (봄, "spring") |
|---|---|---|
| Read | cool, sleek, powerful | warm, bright, charming |
| Signature colour | muted cobalt `#4a72b4` | dusty rose `#c98089` |
| Hair | black, long straight high ponytail, full blunt bangs, slim cobalt hair tie | light brown, short C-curl bob, centre-parted (5:5) curled bangs, silver bar clip with rose inlay |
| Eyes | sapphire blue | warm chestnut brown |
| Top | black zip track top, high mock neck, cobalt + white sleeve stripes, charcoal side panels with silver-grey piping | ivory zip track top (same cut), low black collar with rose edge, rose + black stripes, beige side panels with rose piping, black ribbed cuffs |
| Bottom | dark charcoal stage trousers, roomy thigh/knee, tapered into a ribbed ankle cuff; one hanging loop + one short tab per hip (mirrored, silver tips) | fitted black leather skirt (rose waist piping, front top-stitched seams, back zip) over opaque black dance shorts with rose side piping and hem line |
| Boots | black laced ankle boots, slightly chunky flat sole, cobalt heel tab | black mid-calf boots, block heel, inner zip, ankle strap with silver buckle, rose heel tab |
| Accessories | silver wrist cuff (L), black band with cobalt edges (R), small silver hoops | layered rose band + silver bangle (R), bangle (L), black choker with silver plate, small hoops with rose bead |
| Group mark | tiny 3-node "neural network" emblem on the left chest, in each member's colour | same |
| Height (head top, bare) | ~1.62 m | ~1.58 m (+ ~6 cm block heel) |
| Face base | Sendagaya Shino | AvatarSample_G |

One comeback concept: both share the track-top cut, side panels with fine piping, stripe layout, zip and
emblem, black faux leather, silver hardware and black stage boots, at the same level of texture detail.
Contrast comes from charcoal vs ivory bases, cobalt vs rose accents, long sleek ponytail vs short round bob,
tapered trousers vs fitted skirt, and laced flat ankle boots vs heeled mid-calf boots.
Lookbook page (private until shared): https://claude.ai/artifact/PoiienJb7X4w3HimVXL2n4

## Files

- `assets/characters/seol/model.vrm`, `assets/characters/bomi/model.vrm`: final assets (gitignored like the other VRMs, rebuilt by the script)
- `tools/idolforge/`: `glb.py` (GLB/VRM reader-writer), `ops.py` (recolour, hair transplant, uniform scale, spring pruning),
  `garments.py` (procedural garments, skin hiding, texture baking), `build_idols.py` (the two recipes and palettes), `shots.py` (preview shot lists)
- `src/web/studio/studio.js`, `src/web/studio.html`, `src/web/build_studio.mjs`, `scripts/character_preview.mjs`: the character studio
  (headless GPU stills; expressions run through the pipeline's own `face.js` FaceRig, so previews match the renders)
- Preview images (gitignored, under `output/characters/`):
  - `previews/<id>_{front,three_quarter,side,back,closeup}.png`
  - `previews/<id>_full_{front,three_quarter,side,back,dance}.png`
  - `previews/pair_{full,bust,three_quarter}.png`
  - `expression_sheet.png`, `dance_pose_safety_sheet.png`
  - `audition/aud_*.jpg`: stills from the real Backpropagation renderer with both idols cast

## Rebuild / preview

```bash
scripts/download_assets.sh                                   # shino, hana + assets/sources/avatarsample_e.vrm
.venv/bin/python tools/idolforge/build_idols.py              # -> assets/characters/{seol,bomi}/model.vrm (~10 s)
(cd src/web && ../../.tools/node/bin/node build_studio.mjs)
.venv/bin/python tools/idolforge/shots.py previews /tmp/pv.json   # sets: quick | faces | poses | previews
.tools/node/bin/node scripts/character_preview.mjs /tmp/pv.json output/characters/previews
```
The build uses no randomness. All palettes and garment parameters live at the top of `build_idols.py`.

## Workflow (and why not VRoid Studio)

VRoid Studio is a desktop GUI app and can't run on this headless Linux render machine. Blender with the
VRM add-on was also tried, but running the downloaded add-on was blocked in this environment. So
idolforge edits the VRM directly, and every step stays a VRM-native operation:

1. **Bases**: VRoid sample avatars (same skeleton family, MToon materials, VRoid face morphs, so `face.js`
   works unchanged).
2. **Hair**:
   - SEOL keeps Shino's full bangs and face-framing locks. Her long back layers and hairpin are removed, and
     the tight VRoid scalp shell reads as hair slicked into a ponytail. AvatarSample_G's side ponytail is
     transplanted with its spring chain, rotated to the centre back, gathered and lengthened.
   - BOMI gets AvatarSample_E's bob (back shell + curled side locks). Its blunt bangs are re-shaped into
     centre-parted C-curl curtain bangs (cylindrical sweep around the head, tips turned back in). E's ahoge,
     side puffs and clips are dropped.
   - Hair textures are gradient-mapped. Outlines, rims and brows are matched to the new colour.
3. **BOMI's body**: AvatarSample_G scaled to 0.93 (E's own body is child-proportioned at 1.38 m). G's white
   thigh-high stockings, painted on the skin atlas, are repainted as bare skin.
4. **Garments**: generated from each character's own skin mesh.
   - Shells use the same skin weights, so they cannot drift off the body under any pose. They are pushed out,
     smoothed with pinned hems, then clearance-checked.
   - Textures are baked procedurally (stripes, zip, ribs, pocket, piping, emblem).
   - The skirt is a ring mesh fitted to the top hem, safety shorts and thighs (not the raw skin, which has stray vertices at hip height) on 6 new `*Skirt*` spring chains. The dangling strap ends have their own
     spring chains.
   - Body skin fully covered by a garment is deleted, so skin can't poke through at bent knees or elbows.
     A band is kept at every opening.
5. **Expressions**: the stock VRoid face mesh and morphs are untouched, and only iris, highlight and brow
   textures change. All `face.js` named faces work, including the eyelid budget (no hard wink).

## Using them

- Roster: `assets/cast.json` → `members.seol`, `members.bomi`.
- To cast them in a song, set `"members": ["bomi", "seol"]` and map parts in `songs/<id>/cast.json`. Then
  update member ids in `storyboard.json`/`events.json`, including camera focus strings such as `"hana:face"`.
  A throwaway audition copy of Backpropagation with ids `hana→bomi`, `shino→seol` rendered without errors
  (`QA:` line normal, shorts painted on both).
- If they replace HANA/SHINO one-for-one, BOMI fits the "bright centre" slot and SEOL the "cool, precise" slot.
- Pipeline hooks they rely on, verified:
  - `loadIdol` stiffens bones named `/skirt/i`, which matches BOMI's skirt chains.
  - `addSafetyShorts` only touches materials matching `/Body.*SKIN|underwear|inner|pants/i`. That's why SEOL's
    trouser material is named `SEOL_StageTrousers`: a name with "pants" in it would get a dark band painted
    across the hips.

## Audition checklist (judged from studio stills and pipeline renders)

| | SEOL | BOMI | Notes |
|---|---|---|---|
| Close-up shots | ✅ | ✅ | Clean faces, blue/brown irises, warm highlights, brows matched to hair |
| Expressions (neutral, soft, bright smile, determined, surprised, thoughtful, embarrassed recovery) | ✅ | ✅ | `expression_sheet.png`. Blink and blink-while-smiling close cleanly; wink requests become a soft asymmetric smile |
| Dancing (steps, kicks, squats) | ✅ | ✅ | `dance_pose_safety_sheet.png`. No skin poke-through, no exposure |
| Backward stepping / turning | ✅ | ✅ | Back and low-angle views. BOMI's skirt can lift; only the opaque black shorts show beneath |
| Expressive gestures | ✅ | ✅ | Full sleeves to the wrist; no shoulder accessories to clip |
| Pair choreography | ✅ | ✅ | Audition frames: centre pair, mirrored poses, crossing |
| Full-motion video QA | ⚠️ | ⚠️ | Only stills were checked: no full-length render of either idol has been reviewed yet |

## Limitations and clipping risks

- **Ponytail**: excluded from the head collider on purpose (its root sits inside it). Stiffness keeps it
  off the skull, but an extreme head-back look can let the tail touch the nape. The neck, chest and arm
  colliders still apply. Some faint dark streaks show between strands from directly behind in flat light.
- **Stage trousers**: when the thighs cross deeply (tight pair crossing, cross-legged squat) the two wide
  legs intersect each other, which reads as fabric folding. The tapered cuff overlaps the boot shaft, so
  no skin shows at the ankle.
- **Hanging straps**: the two loops are skinned rigidly to the trousers and never swing. The two dangling ends
  swing on springs and can briefly pass through the trouser surface in fast leg swings, because the leg
  colliders are body-sized, not trouser-sized.
- **Skirt**: leather is stiff (high spring stiffness, plus the pipeline's extra stiffening). A very high
  front kick lifts the front panel. Shorts are always underneath, but keep the existing respectful-camera
  rule anyway.
- **Hems**: the bottom edges of tops and trousers follow the body mesh loops, so they're slightly wavy
  rather than ruler-straight in some views.
- **Boot toes**: the VRoid feet have separate toes, so the toe box is smoothed in code (point-cloud smoothing,
  then clearance). Clean at full body; very close low shots of BOMI's pointed toe show slight creases.
  AvatarSample_G's foot is shaped for heels, hence BOMI's ~6 cm block heel. Foot bones are unchanged, so the
  pipeline's ground contact is unaffected.
- **Earrings**: BOMI's are mostly hidden by the bob; both are rigid on the head (no swing).
- **Leftover materials**: unused original materials (old dress, uniform) remain in the files but aren't
  drawn. Pruning them would shrink the 17–20 MB files.

## Licensing

All bases are VRoid Project (pixiv) sample avatars under the VRoid Hub conditions embedded in each VRM:
- everyone may use them
- corporate commercial use is allowed
- modification and redistribution are allowed
- credit is unnecessary

The garments, textures and hair re-styling are generated by our own code. Courtesy credit: "Character
base models: VRoid Project / pixiv Inc." Details: `assets/licenses.json` (entries `seol`, `bomi`,
`avatarsample_e (build input)`). The outputs keep the original embedded license meta, with only the title
changed.

## Further accessory ideas (low animation cost)

- SEOL: one short fingerless glove on the cuffed hand, or a slim silver ear cuff.
- BOMI: a second small rose pin on the clip side, or rose boot laces.
- Avoid long ribbons, capes, big earrings and extra straps: they add spring overhead and clipping.

# Male idols: HAEON and YUL (restored 2026-12-02)

| | HAEON (해온) | YUL (율) |
|---|---|---|
| Identity | black hair, warm brown eyes; classic heartthrob (warm, composed, romantic) | golden wavy swept-back pompadour, amber eyes; charismatic, mature |
| Built by | `tools/idolforge/men.py` (identity) + `wardrobe_men.py` (outfits) from CC0 VRoid HairSample_Male / Base_Male | same |
| Outfits | `stage` (embroidered satin blouson), `academy` (uniform, vest + tie), `casual` (hoodie) | same, burgundy accents |

**Faces v3 (owner, 2026-12-02, second request: "they still look almost identical").** v2's sculpt offsets were only a
few millimetres on one shared base face, so the pair still read as twins. v3 changes the base head and pushes the
geometry 3-5x further (`tools/idolforge/men.py` IDOLS[...]: `face_from`, `face`, `makeup`):

| | HAEON (soft, youthful) | YUL (mature, cat-like) |
|---|---|---|
| Base head | Sakurada Fumiriya's face (`assets/characters/ryu`), transferred onto the base topology by UV (`face_transfer.py`): fuller, rounder lower face | CC0 HairSample_Male face (pointed chin) |
| Face | shorter oval, wider soft jaw, fuller cheeks, small rounded chin | 10 mm longer, defined jaw, high cheekbones with a hollow; chin v3.1: defined but with a wider, blunter tip and a smooth jaw-to-chin line (v3 was knife-like) |
| Eyes | 10% wider, 16% taller, outer corners down 6 deg (puppy eyes) | 12% longer, 22% narrower, outer corners up 11 deg + 3 mm lift |
| Brows | straight, moderately thick | arched, defined |
| Nose / lips | lower softer bridge, rounded tip; gentle lips, narrower mouth | higher bridge, defined narrow tip; cupid's bow, wider mouth |
| Makeup (`face_sculpt.eye_makeup`) | brown tightline, no black wing; soft warm-brown lid; faint lower-lash definition | elongated black liner with upward wing; bronze/champagne lid; darker outer V (subtle smoke); refined lower lash line |
| Smile | eye-curving (EYE_Joy x1.15) | asymmetric smirk |

All 54 morphs survive: morphs Fumiriya also has (37) take her deltas, the rest keep the base's; the sculpt re-derives
every one. Evidence: `output/qa_men/faces_v3/sheet_final.jpg` (columns neutral, smile, eyes closed, speaking,
three-quarter, side; rows with hair, then hair hidden) vs `sheet_before.jpg`. The v2 models are preserved in release
`characters-20261202/men-faces-v2-pre-v3-20261202.tar`.

**HAEON hair v3 (same request).** v2's 13 wide (6 cm) bang clumps read as thick, greasy chunks. `groom.style_airy_front`:
54 narrow locks (2-4.7 cm, thin lens profile, soft points) with gaps; a loose 6:4 part that opens into a soft inverted
V; curtain bangs sweeping away from the part, layered brow to eye level and kept higher over the eyes; fine
see-through strands; four face-framing temple pieces per side; three short flyaways; a soft satin black palette (no
wet shine). The stock back is unchanged (still slightly spiky at the nape in profile).

**Faces v2 (superseded by v3 above).**
`tools/idolforge/face_sculpt.py` applies a per-idol face recipe (`men.py IDOLS[...]['face']`): smooth landmark-based
deformations of the real face geometry (eye size/tilt/outer corners, face length, jaw, chin, cheekbones, nose bridge and
tip, lips). The deformation fades to zero at the mesh boundary, so no seam opens, and **every one of the 54
expression/viseme morphs is re-derived through the same deformation** (new delta = f(P + d) − f(P)), so blink, lip sync
and expressions fit the new shapes. Textures: skin undertone (face, plus the donor body of every outfit with the same
recipe), lip tint, eyeliner weight/wing, brows, iris.

| | HAEON | YUL |
|---|---|---|
| Face | oval, softly defined jaw, rounder chin | +5.5 mm longer lower face, defined jaw, sharper (not pointed) chin, higher cheekbones |
| Eyes | 6–8 % larger almond, outer corners gently lowered (−2°), fine soft brown liner, warm dark-brown iris | narrower (−10 % height), upturned (+6°), winged dark liner (cat-like), amber iris |
| Brows | moderately thick, straight | sharper, arched |
| Nose / lips | straight, softly rounded tip; fuller lower lip, natural pink | higher bridge, defined tip; cupid's-bow tint, slightly fuller lips |
| Skin | fair, neutral | warm ivory, golden undertone |
| Smile | eye-curving warm smile (EYE_Joy ×1.1) | asymmetric smirk baked into his own MTH_Fun/MTH_Joy morphs; cooler eye-smile (×0.8) |

Evidence: `output/qa_men/faces_v2/` (identical light/camera/expression side-by-side; front, three-quarter, side;
hair-hidden identity test; smile/soft/blink/"aa"/surprised close-ups; all 6 outfits). Studio stills only; not yet
seen in an MV render. Backup: release `characters-20261202` (`men-faces-v2-20261202.tar`, includes generator sources).

**HAEON hair v2 (owner request, 2026-12-02).** The old re-groomed side part had short, spiky bangs above the brows. Now
`groom='curtain'`: the stock back/crown locks are kept (rear up-pointing locks combed flat), all front locks are
dropped, and `groom.style_curtain_front` generates long, soft, layered bangs falling to brow–eye level from a soft
off-centre part (crown split at the part, bangs crossing over it), loose clumps with gaps so the eyes stay visible,
S-curved face-framing strands at the temples, and a light crown lift. Face, eyes, brows and height are unchanged
(the rebuild of the old recipe is byte-identical, so only the hair differs). Evidence:
`output/qa_men/haeon_hair_v2/` (before/after close-ups: front, both three-quarters, side, back, close-up smile,
determined; stage and academy outfits; rejected iterations). Backup: release `characters-20261202`.
Verified on studio stills only; not yet seen in an MV render.
