# Wardrobe v2 handoff: find good clothes (2026-12-17)

Branch/worktree: `feature/wardrobe-collections-v2` at `/home/skim253/wardrobe-v2` (unmerged; keep it that way).
The full brief ("STEM POP — Complete Virtual Idol Wardrobe Expansion") covers 8 collections × 4 members (SEOL, BOMI,
HAEON, YUL). Collection IDs: `academy_v2`, `soft_romance`, `street_beat`, `prism`, `midnight`, `daydream`, `stem_lab`,
`gala`. Phase 1 is Soft Romance, Street Beat and Academy.

## What happened

- Round 1–2 of Soft Romance were built in code. The code reshaped the HairSample hoodie onto each member
  (`tools/idolforge/transfer.py`) and generated the skirts (`couture.py`, `wardrobe_v2.py`).
- **The owner rejected them.** Round 1 got "they look so fat and not charming"; round 2 got "it all sucks".
  Do not continue building clothes in code. The same lesson applied to hair: procedural hair was rejected,
  then the VRoid presets were approved.
- Review page with the rejected renders: https://claude.ai/artifact/4KNxEum7jtHr1HuN2gs9vm
- **The owner chose ready-made royalty-free presets, specifically VRoid Studio's official clothing presets.**
  - The owner approved reinstalling headless VRoid Studio on this server (option B).
  - The licence is the same one the approved hair already relies on: models exported from VRoid Studio,
    including preset assets, may be used commercially and modified. See https://vroid.com/en/studio/guidelines
    and `assets/licenses.json` → `vroid_hairset_presets`.

## Working editor and Phase 1 review

VRoid Studio **2.5.0** runs on Wine 9 with DXVK and a 60 Hz Xorg dummy
display. See [setup](REPRODUCIBILITY.md#working-headless-wardrobe-editor-2026-12-17).
The owner authorized agreement to pixiv's terms for this project. Do not
return to the Xvfb setup. Versions 2.14 and 2.17 ignored Get Started.

Phase 1 has two studies per member per collection. See
[review manifest](WARDROBE_V2_PRESETS.tsv) for the local filenames,
one-based Whole Sets row and column counted from the top left, and changes.
The review uses the actual built-in preset colors except for YUL's tinted
Street Beat shell. Some colorways are approximate. Final member palettes and
motion coverage are still pending. The editor selections are in
`.tools/vroid/review`. Keep this private directory out of Git.

**Owner selections received.** [Importable fitting-room backup](WARDROBE_V2_PICKS.json)
contains the 12 decisions and empty notes in the original display order.
The owner selected 18 looks for fitting. Only one pilot is authorized before review.

| Collection | SEOL | BOMI | HAEON | YUL |
|---|---|---|---|---|
| Soft Romance | A + B | A | A | A + B |
| Street Beat | A + B | B | A | A |
| Academy | A + B | B | A + B | A + B |

Fit only one approved outfit first.
Do not replace a member's identity with a default model. The 2.5.0 Academy
blazer export also has 3,989 face vertices and 57 targets. Its merged body
and clothing mesh has 9,041 vertices. Check each export individually.

## Original plan

1. Install VRoid Studio 2.14 under Wine, start it on Xvfb, and confirm it can create a new model and export a VRM.
2. **Shortlist first.** For each member, export full outfits made only from official clothing presets on the
   default female or male model.
   - Recolour each outfit to the member's palette, using VRoid's own colour controls and texture editor.
   - Make 2–3 options per member per collection.
   - Studio-render them as a lookbook page and **get the owner's picks before building anything.**
3. **Moving the clothes onto our members.** Face topology differs, so there are two options:
   - VRoid 2.14 exports have a 3989-vertex face with 57 morphs. Our identities have about 2056–2148 vertices
     with 41–54 morphs. The bodies differ too: about 7.6k vertices in a 2.14 export, 7.2–7.8k in ours.
   - Because of that, `wardrobe.py swap_face` (which needs the same topology) cannot simply drop our face onto a
     2.14 export.
   - **Option (a):** keep the 2.14 body and clothes, and graft our member's face and head onto them as separate
     meshes. Check the neck seam and the skin tone match.
   - **Option (b):** move the 2.14 clothing primitives onto our member's body. Before exporting, match the body
     sliders in VRoid (height, shoulders, chest, waist, legs) to our member, so the refit is small. Do not
     re-stretch other garments.
   - Prototype on one outfit, then show the owner before scaling up.
   - Then apply the approved final look with `wardrobe_v2.apply_final_identity`
     (`finalize_group.finalize_file` / `finalize_bomi.make`). Never change faces, hair, eyes or body proportions.
4. Accessories (`ACC_*` rigid bone nodes) and the material recipe in `couture.MATERIALS` can be reused.
5. Before anything ships, run the QA checklist:
   - Pose tests: sit, partner poses, arm raise, elbow bend.
   - Opaque coverage for the female outfits, then the production `scripts/render.mjs` check.
   - Catalog, checksums, licence entries and a backup to the artifacts repo, then a PR. Do not merge it.

## Fashion direction per member

| Member | Mood | Palette |
|---|---|---|
| SEOL | cool/chic | black, cobalt, ice blue, silver, charcoal |
| BOMI | lovely/romantic, not childish | rose, champagne, ivory, peach, warm brown |
| HAEON | soft/elegant | ivory, dusty rose, soft charcoal, mauve, cream |
| YUL | glamorous/confident | black, burgundy, antique gold, emerald, deep brown |

The owner wants outfits that are slim, flattering and charming. Avoid bulk and boxy fits. Give each member a
clearly different silhouette; HAEON and YUL looked too alike before.

## Rules

- **Licences:** use only assets whose licence explicitly allows video distribution and commercial use. Check
  redistribution rights separately before committing or backing up anything.
  - Record the source, licence, version and modifications in `assets/licenses.json`.
  - BOOTH and VRoid Hub items each need their own check; many are personal-use only.
- **Never commit:** VRMs, audio, video, `output/`, the `.venv` symlink, or the `src/web/node_modules` symlink
  (both are untracked; never `git add -A`).
- **No paid APIs or purchases.** Do not touch the main checkout `/home/skim253/stem-virtual-idols`; renders may be
  running there. Do not touch `experimental/haeon-redesign-v2`. Keep three.js at 0.170.0.
- **Docs:** read `docs/PRODUCTION_BIBLE.md` and `docs/QUALITY_STANDARDS.md` before visual work. Update
  `docs/IMPLEMENTATION_STATUS.md`, and only mark items verified after inspecting rendered frames.

## Useful paths

- **Studio preview:** `scripts/character_preview.mjs`. Needs `export PATH=$PWD/.tools/node/bin:$PATH`. The
  sit-pose stool hides the legs.
- **Identity configs:** `tools/idolforge/wardrobe_v2.py` → `IDENTITY` (base VRMs, hair meshes, final adapters).
- **Earlier hair-preset pipeline, for reference:** `experiments/bomi_hair/vroid_transplant.py` and
  `experiments/group_refine/hairfit.py`.
