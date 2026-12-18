# Wardrobe v2 handoff: find good clothes (2026-12-17)

Branch/worktree: `feature/wardrobe-collections-v2` at `/home/skim253/wardrobe-v2` (unmerged; keep it that way).
The full brief ("STEM POP — Complete Virtual Idol Wardrobe Expansion") covers 8 collections × 4 members (SEOL, BOMI,
HAEON, YUL). Collection IDs: `academy_v2`, `soft_romance`, `street_beat`, `prism`, `midnight`, `daydream`, `stem_lab`,
`gala`. Phase 1 is Soft Romance, Street Beat and Academy.

## Status 2026-12-18: merged to main

The owner approved all 18 fitted looks and asked to merge them to main for music agents. Usage, keys and known issues are in
docs/CHARACTERS.md under "Wardrobe v2 collections". Next: fix the wrist rings and the dress arm and ankle gaps in `fit_wardrobe.py`,
test sitting and arm raises, then re-fit, re-checksum and re-upload (new release tag; do not overwrite the old one).
The text below is the history before the merge.

## Resume here — first fitting awaiting owner review

The 12 decisions are backed up in commit `cc1118a`. They select 18 outfits,
including six A+B pairs. See the table below. The only fitted outfit is
**YUL · Soft Romance A** (`soft_yul_a`, black three-piece). The agent chose
this pilot to check the neckline and cuff fit. The owner has not approved
the fitted result yet. **Do not scale to the remaining 17 until approval.**

- Give the next agent [this prompt](WARDROBE_V2_PROMPT.md).
- Review via the private Claude artifact **YUL first fitting** (rebuilt 2026-12-18 on a fresh server;
  the older owner-only ChatGPT Site shows the 2026-12-17 build).
  The owner cannot use sandbox downloads. Preserve the current audience and
  existing picks, notes, Both option, backup import and browser storage key.
  No public links to the private files. The public repo stores code and data
  about selections. Raw VRMs, rendered stills and the Wine setup stay local.
- The approved YUL model is the base. The script copies just five official
  suit primitives and binds them to that rig. It hides covered body triangles,
  maps donor bust influences to the upper chest, and corrects collar and cuff
  clearance. It does not run the old garment generator or reapply a face recipe.
- [Rebuild instructions](REPRODUCIBILITY.md#yul-soft-romance-a-pilot).
  [Review evidence](IMPLEMENTATION_STATUS.md#yul-soft-romance-a-pilot).
  The worktree had about 5 GB free when checked. Check space before new exports.
- After feedback, revise this one fit if needed. After approval, test arm
  raises, elbows, partner contact, sitting and movement with production cameras.
  The pilot assumes full coverage of the torso, legs and feet. Never reuse its
  skin mask on another outfit. The other looks need their own rig and coverage
  checks. Preserve the approved member assets throughout.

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
motion coverage are still pending. The original review exports are in
`.tools/vroid/review`. Keep this private directory out of Git.

**Owner selections received.** [Importable fitting-room backup](WARDROBE_V2_PICKS.json)
contains the 12 decisions and empty notes in the original display order.
The owner selected 18 looks for fitting. Only one pilot is authorized before review.

| Collection | SEOL | BOMI | HAEON | YUL |
|---|---|---|---|---|
| Soft Romance | A + B | A | A | A + B |
| Street Beat | A + B | B | A | A |
| Academy | A + B | B | A + B | A + B |

Do not replace a member's identity with a default model. The 2.5.0 Academy
blazer export also has 3,989 face vertices and 57 targets. Its merged body
and clothing mesh has 9,041 vertices. Check each export individually.

## Remaining release work

Complete member-by-member fit checks and the P0 QA gates before promotion.
Check opaque coverage for all female looks, use production render scans
and inspect rendered frames. Update the catalog, licenses and checksums.
Only back up assets with verified redistribution rights to the private
artifacts repository. Open a PR for owner review when ready. Do not merge.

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
  sit pose bent VRM0 legs backward behind the stool until 2026-12-18 (fixed in studio.js).
- **Identity configs:** `tools/idolforge/wardrobe_v2.py` → `IDENTITY` (base VRMs, hair meshes, final adapters).
- **Earlier hair-preset pipeline, for reference:** `experiments/bomi_hair/vroid_transplant.py` and
  `experiments/group_refine/hairfit.py`.
