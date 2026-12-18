# COMMIT TO YOU · render and recovery

## Repository preview revision

On production/git-mouse-review use repository-landscape.mp4 and repository-portrait.mp4 in the same private release. The earlier 4K masters belong to the previous edit. Keep those files intact. The night, flight, crystal, snapshot, gather and review-merge clips are intermediate studies. The repository cut uses 45 shots, with one four-person monitor reaction across the Actions line.

Run the storyboard generator and web build below, then node productions/commit/verify.mjs and bash productions/commit/preview.sh. For pose checks run node scripts/render.mjs --song 05-git-story --w 640 --h 360 --start 0 --end 43.2 --fps 30 --gitAudit work/poses.json and python3 productions/commit/gate.py --poses-only. Renew the coverage scans before any new master and select a new private tag and filenames.

## Original release

[Creative treatment](../../docs/COMMIT_TO_YOU.md) · [46 shots](../../docs/COMMIT_TO_YOU_BOARD.md) · [Private release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/commit-to-you-20261217)

The rendering revision is bd189abb02c0fbad537c1e8b57bbd3bb153e665e on production/git-commit-to-you. Subsequent documentation and delivery checks do not change its pictures. Use the current production branch for recovery scripts. Keep main and earlier song manifests unchanged. In the release use commit-to-you-*-4k.mp4 for masters, *-preview.mp4 for full dailies, commit-ko.srt and commit-en.srt for captions, and A/B/C for cover candidates. The fit, Review and Git-Story clips and subtitles-* are earlier tests. No upload to a channel is part of this workflow.

## Recover just the deliverables

In a clean directory with gh authenticated for private releases:

```bash
R=SeojinSeojin/stem-virtual-idols-artifacts
T=commit-to-you-20261217
gh release download "$T" -R "$R" -p 'commit-*' -p '*-preview.mp4' -p '[ABC]-*.jpg' -p manifest.json -p SHA256SUMS
sha256sum --ignore-missing -c SHA256SUMS
```

## Restore inputs in a new checkout

Use the repository's pinned Node 22.11, Chrome, three 0.170.0, VRM loader, FFmpeg, Python environment and GPU setup. Run commands at the repository root. Restore only in a fresh checkout with no links to active character assets. Never run a rebuild over the restored outfits. The source MP3 and VRMs stay outside source control.

```bash
git clone -b production/git-commit-to-you --single-branch https://github.com/SeojinSeojin/stem-virtual-idols.git cty
cd cty
SKIP_SYSTEM=1 bash scripts/setup.sh
export PATH="$PWD/.tools/node/bin:$PATH"
R=SeojinSeojin/stem-virtual-idols-artifacts
T=commit-to-you-20261217
s=songs/05-git-story
o=output/05-git-story
mkdir -p work/restore "$o"
gh release download "$T" -R "$R" -D work/restore -p models.tar -p audio.mp3 -p SHA256SUMS
(cd work/restore && sha256sum --ignore-missing -c SHA256SUMS)
tar -xf work/restore/models.tar
cp work/restore/audio.mp3 "$s/"
sha256sum -c "$s/source.sha256" "$s/models.sha256"
.venv/bin/python src/captions/build.py "$s" "$o"
.venv/bin/python -m src.storyboard.git_collaboration
.venv/bin/python productions/commit/board.py
(cd src/web && node build.mjs)
node productions/commit/verify.mjs
```

Use committed beats.json, alignment.json, alignment_overrides.json, translations.json and git.json for the recorded cut. Raw inputs were demixed with htdemucs, analysed by src.audio.analyze and src.audio.events, and aligned with src.audio.align --model large-v3 --transcribe and src.audio.qc_alignment. The work directory and weights are unnecessary for rendering. To regenerate the graph on the original Git version, run python3 productions/commit/fixture.py in a disposable checkout and compare git.json. Git-generated merge messages can differ across versions. A fixture change should be reviewed before adopting new object IDs.

## Preview, gates, resume

```bash
node scripts/render.mjs --song 05-git-story --start 0 --end 43.2 --w 640 --h 360 --gitAudit work/poses.json
bash productions/commit/scan.sh
.venv/bin/python productions/commit/gate.py
bash productions/commit/preview.sh
bash productions/commit/covers.sh
.venv/bin/python productions/commit/delivery.py --preview
```

Review the actual preview movies and verify the original sound. The local gate checks bone proxies, timing, hand approach to the keyboard, footprint stability and diagnostic shorts pixels. It does not implement PR #6 or grant an owner waiver. Authenticated master rendering writes to the stated private release. To resume the recorded build, download only validated complete chunks. Skip the download for a clean render. The cache includes the exact bundle, source, wardrobe pins, HUD inputs and renderer. Never rename incompatible chunks to force reuse.

```bash
bash productions/commit/master.sh key
D=$(cat work/native-dir)
K=${D##*native-}
gh release download "$T" -R "$R" -D "$D" -p "$K-*.mp4" --skip-existing
(cd "$D" && sha256sum --ignore-missing -c ../../../work/restore/SHA256SUMS)
JOBS=4 bash productions/commit/master.sh render
.venv/bin/python productions/commit/delivery.py
```

The original cache key is e872356ebaf8. In a fresh checkout module resolution or inline sourcemaps can differ. The release also includes a private render-pack archive with the pinned web bundle, score, captions and logs. Verify its digest before using it. The driver skips complete cached segments, retains the 1.5 s pose warm-up, resumes at shot cuts and verifies 30 fps packet counts. Interrupted .part.mp4 files never qualify. It uses the same flags and mux as scripts/render_full.sh with split jobs and per-chunk checkpoints. A single x264 CRF 14 slow animation encode feeds a copy join. FFmpeg decodes the untouched approved MP3 to PCM for the established 320 kbps AAC mux. No tempo, pitch, level or effects filters. Do not overwrite an existing remote master if the new digest differs. Compare the local reconstruction against the downloaded original. Use a fresh private tag for a new cut.

## Direct evidence

The canonical media manifest contains the source and output hashes, frame counts, codec tags, decoded audio comparison, and per-asset private links. For an interrupted run before the manifest exists, query the private GitHub release API for individual SHA-256 digests. Do not confuse a low-resolution fit, coverage check or benchmark with a master.

## Evidence and tests

- Git 2.43.0 generated the tested fixture twice from empty temporary repositories. The generator compares all recorded states before writing.
- Run bash productions/commit/seek.sh to compare actual GPU stills before and after seeking. State and draw commands must match exactly. Full pictures include hair springs and antialiased transparency and can vary slightly.
- Run .venv/bin/python productions/commit/frames.py after the master jobs. This decodes every video frame and compares a 160×90 or 90×160 luma reduction against the matching preview. It also records dark frames and chunk-entry differences. It cannot replace artistic viewing.
- The cache key uses the web bundle including source maps. To restore the matching bundle, download render-pack.tar from the private release, compare its SHA-256 to the release API, extract it in a scratch directory, and copy only src/web/dist/bundle.js into the clean checkout. The master command does not rebuild that bundle.
- SHA256SUMS is relative to a flat download directory. The render-pack and delivery manifest have their own release digests. The only delivery SRT files are commit-ko.srt and commit-en.srt.
