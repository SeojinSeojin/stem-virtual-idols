# Git Story · build and review

[Direction](GIT_STORY_DIRECTION.md) · [Board](GIT_STORY_BOARD.md) · [Frame ranges](../songs/05-git-story/shots.json)

Planning handoff on production base 87aa2bd. Measured audio, lyric data, cast selection, bilingual cue build and editorial ranges exist. No Git Story scene, costume fit, facial acting, contact, graph animation or rendered frame has been visually verified.

## Screen logic

Make one miniature lighting project legible throughout. Solid dots are snapshots, small tabs are refs, dashed trails are previews, travelling rings are transfers. A personal accent identifies a cursor only. Keep branch labels upright as the camera moves. Read left to right in wide frames and bottom to top in portrait. Show at most one changing operation at once. Reserve the caption band. Use these symbolic IDs internally and show abbreviated hex IDs for the hash close-up.

|Shots|State and visible action|
|---|---|
|1–6|SEOL's local chain ends at A. Its matching origin tip lights up beside four presence dots. Git records history locally. GitHub hosts the shared remote and review. Presence dots belong to the fictional stage UI.|
|7–8|Copy reachable history and refs into B's local repo, check out main at A. Create and switch to feature at A. Show a second label first. The path only becomes solid when a new commit appears.|
|9–11|In the desk reflection time-lapse, feature gains B (tint) and C (fade), previously shared through C. Main independently advances to D (different tint). Select only the flash file for Add. Index shows tracked tree plus that change. Commit E with parent C records the staged snapshot. Notes stay in the working directory. Keep E visible in the miniature.|
|12–14|Push sends missing E and advances remote feature C→E. Retain local E. H fetches E, moving origin/feature to E while his checked-out feature and files stay at C. Pull fetches again, then fast-forwards C→E since C is an ancestor. This example has no divergence on H's feature.|
|15–17|Y presents head feature E against base main D. S requests a change on the tint line. Compare both edits to A. Stop the join, mark the conflict with a split icon and red hatch. In the local integration view edit to gradient, stage the resolved file and clear the marker. Show review approval separately from the merge.|
|18|Complete the local merge on main. M has exactly two parents D and E. Push M to origin/main and mark the integrated PR merged. Keep the bridge rails split behind the new node.|
|19|Glass border and SQUASH badge reset the example to D versus B–C–E. Combine the net feature changes with the same tint resolution in a single new commit Q whose only parent is D. Original feature history remains on its own rail.|
|20–21|Reset again under REBASE. Replay B, C, E onto D in order, resolving tint on the first replay. Move the sandbox feature pointer to E′. Show B′→C′→E′ in time order. Parent IDs change so these commits get new IDs. Illustrative pairs 4ad91be → c58f230, 91c60df → 8de460a, e12bf80 → 706ac39. Dim the originals as comparison evidence. Never transplant these IDs back to the live stage.|
|22–24|Restore live M. Issue #7 tracks excessive flash. Y pushes a test change on a separate QA branch. A configured push workflow runs build then test. Green means tests passed. The visual issue stays open.|
|25–27|Two linked worktrees of one repo check out demo and fix at M. Shared object store, separate HEAD, index and working files. Show one edited preview while demo stays clean. Discard neither history nor files on screen.|
|28–33|On the original main worktree revert ordinary commit E, which introduced only flash. Append R on M with the inverse patch. M, E and the gradient remain. Push R to GitHub. Close #7 after checking the lights. The four cursor lights surround one tip without implying four parents.|

## Integration order

1. Keep production songs frozen. Restore dependencies and private assets per docs/REPRODUCIBILITY.md. Reconcile approved HAEON V2 from origin/main b705857, including its build recipe and private model checksums. The production base still names the old HAEON at the same paths. Check V2 head and every outfit against the approved sheet. Keep SEOL, BOMI and YUL pinned. Inspect all four faces in neutral light first.
2. Reuse assets/cast.json and the song cast. Academy is a common blocking proxy. Existing stage_dress for S/B and stage for H/Y are optional performance tests. For final smart-office fits source approved VRoid presets through the wardrobe workflow, adjust palette and check coverage. The unmerged wardrobe handoff 84bcb60 records rejected generated clothes. Do not use those samples.
3. Bring the idol-motion integration from fd94ef7 into a compatible production build before using its API. It lives in the sibling idol-motion worktree. Compare changes to main.js, choreo.js and render wrappers before porting. Preserve Three.js 0.170.0 and the production quality profile. Use interactions with a, b, t0, t1, in and out. Use reach with separation for 11, shy eyeContact for B/H, sustained eyeContact for 15, stairGaze for 18. Optional fingertipTouch only after a clean reach. Avoid overlapping wrist controls. No hugs required.
4. Follow src/storyboard/deriv.py and common.py for the proposed git_story.py generator. Read shots.json as editorial input, convert exclusive frame ranges to seconds once, expand all four start and choreo tracks, visibility, surfaces, interactions and camera keys into storyboard.json. Use CU, MCU/MED, TWO/WIDE with independent cam.p values and explicit pair midpoints. Frame group views from visible eye positions. Keep S left of Y and B left of H. Use the PRISM shots precedent at 93c265b for cut planning. Do not import its teaser renderer.
5. Reuse face.js, character.js, choreo.js and the existing world, HUD and props routing in src/web/src. Adapt props_deriv.js desks, STAIR and stairHeight, and hud_deriv.js teaching overlays. Build desk key anchors and short finger flex poses, physical display and miniature, frosted review cards, graph rails and four-person stage as song-specific modules. Derive UI and light states from absolute song time so seeking and chunk renders agree. Keep branch geometry independent of the walkable mesh. Use existing moods with neutral face fill. Time the pair release before any new arm target.
6. Audio steps completed using FFmpeg, htdemucs, src.audio.analyze, align and qc_alignment. Regenerate captions with the command below. Audit first consonants against the source, then reconcile overrides. Author events.json for lighting and highlights.json for portrait windows, build the web bundle through the existing build script and test the song loader. shots.json alone cannot run in render.mjs.

```bash
.venv/bin/python src/captions/build.py songs/05-git-story output/05-git-story
```

## Preview queue and rejection criteria

After implementation use 30 fps, 960×540 and 540×960 for internal dailies. First inspect entry, apex and exit stills with --frames, then contiguous motion. Step through contact and cut boundaries frame by frame. Watch both formats at speed with original sound.

|Order and seconds|Check|Fallback|
|---|---|---|
|1 · 9.50–12.50|Hand approaches before key travel, wrist clears bezel, fingertip lands once, E appears after stage. No notes in snapshot.|Single anchored key and separate screen reaction.|
|2 · 12.30–15.60 and 17.20–19.00|Desk and chair clearance, fingers release independently, hair clears shoulder, eye targets cross correctly. Read the review before approval.|Keep hands on separate desk edges and cut on the glance.|
|3 · 19.60–22.20|Use 0.46 m run and 0.17 m rise from STAIR. Pre-place partners on adjacent treads. Check sole height, gaze, no low angle, two distinct parents.|Static marks on adjacent landings.|
|4 · 36.30–43.20|Four identifiable faces and stable spacing through convergence and reflection. No reversed UI or blocked chin in portrait.|Hold the compact group and dissolve to an isolated model plate.|
|5 · 14.10–17.30, 21.80–26.70 and 32.90–36.60|Mute audio. Confirm fetch leaves HEAD, Q has one parent, all three IDs change and revert adds R. Test at phone size with subtitles.|Drop decorative particles and reduce labels to active refs. Keep the same graph layout.|

Example after integration, from a configured worktree with the pinned Node on PATH. Use the full portrait highlight label with --short once defined.

```bash
node scripts/motion_qa.mjs --song 05-git-story
node scripts/render.mjs --song 05-git-story --w 960 --h 540 --start 9.5 --end 12.5 --out output/05-git-story/keys-wide.mp4
node scripts/render.mjs --song 05-git-story --w 540 --h 960 --start 9.5 --end 12.5 --out output/05-git-story/keys-tall.mp4
```

Review --motionDebug and --cam inspection angles, --scan with --debugShorts for every frame and QA shoulder/elbow counters. Run motion QA again in final outfits. Resolve penetrations, foot slide, unsafe coverage, eye drift and spring resets. Require pass or documented owner waiver before 4K. Log actual inspected frames in IMPLEMENTATION_STATUS. Use scripts/render_full.sh and render_shorts.sh at native 3840×2160 and 2160×3840, HQ 30 fps, single encode and stream-copy joins. Check master faces at 1:1, both subtitle tracks and the final audio tail. Archive inputs and provenance privately per repository practice.
