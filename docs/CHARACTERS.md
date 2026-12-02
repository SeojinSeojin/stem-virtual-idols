# STEM POP female idols: SEOL and BOMI

> **Current state (2026-12-02): v3 "concert" costumes, work in progress.** Recipes are in `tools/idolforge/costumes.py`,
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
