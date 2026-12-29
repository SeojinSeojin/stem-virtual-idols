# LET ME GO · 03-memoryleak

SEOL and BOMI are lovers saying goodbye. SEOL accepts the separation first. BOMI
keeps a crystal after SEOL leaves. Their last shared shot is a memory, not a reunion.
SEOL wears v2_soft_b and BOMI v2_soft_a. Both supplied VRMs and both wardrobe
files matched assets/checksums.sha256.

## Audio and edit
The owner workspace supplied songs/03-memoryleak/Memory Leak.mp3. Its SHA-256 is
cc7984d4993ef1842ff9d5ee14c202269d67ff5a8f9bb641f4fcbb0d06e6f221.
This is the intake hash, verified by downloading the private copy. No independent
prior digest was found. The MP3 reports 38.784 s, with 38.760 s decoded.
Only the original goes to the render wrapper. The analysis copy used Demucs
htdemucs, mono 16 kHz and faster-whisper small Korean word timings, reconciled
to the supplied lyrics. Manually split merged words remain flagged for review.
The 5 ms spectral-flux autocorrelation peaks at 79 samples (about 152 BPM).
The grid approximates the accents. The vocal envelope uses 100 ms RMS relative
to the 93rd percentile. Stereo side/mid RMS peaks on the two hook openings
(0.52 and 0.54). Pitch, voice width and a blended stem cannot establish separate
singer identities or harmony parts. Solo and shared lines are editorial casting.

|GC|Vocal start (s)|Action|
|---|---:|---|
|01|0.05|Clasp, two answering looks and release|
|02|2.80|Disconnect the P/Q vignette and show free storage|
|03|6.00|BOMI offers A to SEOL and the archive|
|04|9.00|Walking handoff, directed graph, Root drops X at 11.62|
|05|12.00|SEOL presents the root trace|
|06|15.22|BOMI leans into SEOL|
|07|17.88|Labelled replay, cycle intact, uncertain gaze|
|08|22.12|Sweep X and Y at 23.56|
|09|25.26|Farewell fingertip contact, separation and renewed reach|
|10|28.36|C and D reuse those slots, SEOL walks away|
|11|31.34|BOMI alone with L. Another sweep reclaims C and D|
|12|34.48|Flashback, then the unused memory still held by Cache|
|13|37.86|Release into dawn during the sustained ending|

This illustrates one tracing collector. Storage reuse means heap capacity, with
no promise of OS return or compaction. The unchanged L slot is eligible after
release. Only the test performs the subsequent collection. The people are never
nodes. The carried rose crystal in the last scene represents the retained memory.
The graph is a HUD projection with fixed slots, separate from the scenic shelves.

## Restore and render
Use the pinned setup and asset restore from docs/REPRODUCIBILITY.md. The song
inputs are core rows in scripts/release_manifest.tsv. For a targeted restore
on an otherwise set-up machine, run from the production worktree.

```bash
export PATH="$PWD/.tools/node/bin:$PATH"
s=03-memoryleak
gh release download let-me-go-20261228 -R SeojinSeojin/stem-virtual-idols-artifacts -p "$s.audio.mp3" -O "songs/$s/audio.mp3"
echo "cc7984d4993ef1842ff9d5ee14c202269d67ff5a8f9bb641f4fcbb0d06e6f221  songs/$s/audio.mp3" | sha256sum -c -
python3 src/storyboard/garbagecollection.py
node scripts/test_gc.mjs
(cd src/web && node build.mjs)
node scripts/motion_qa.mjs --song "$s" &&
CHUNK=10 scripts/render_full.sh "$s" 3840 2160 full &&
CHUNK=10 scripts/render_full.sh "$s" 2160 3840 portrait
```

Run `scripts/let_me_go_stills.sh` for native samples. With both previews and
both masters in output/03-memoryleak, run
`.venv/bin/python scripts/check_let_me_go.py` using Python 3.11+ and NumPy.
This decodes all frames and checks the presentation timestamps, resolution,
color tags and similarity of decoded audio to the input on a common sample grid.
This test cannot confirm the avatar assigned to a vocal or the quality of acting.

### Restoring rendered media

The release tag is `let-me-go-20261228`. From the repository root, download
to a fresh directory and verify the files against the tracked manifest.

```bash
dest=$(mktemp -d)
gh release download let-me-go-20261228 -R SeojinSeojin/stem-virtual-idols-artifacts -D "$dest"
awk -F '\t' '$1=="let-me-go-20261228" {print $3 "  " $2}' scripts/release_manifest.tsv > "$dest/checksums"
(cd "$dest" && sha256sum -c checksums)
```

For interrupted render recovery on the original worktree, rerun the commands
above with the same 10-second chunk size. The wrapper validates and reuses
complete chunks. The release stores each video-only chunk with its directory
name followed by a hyphen and its original filename. Restore only into a
matching render key. Joining uses stream copy. No upload to a publishing
platform is part of this workflow.

## Review record

Rendered on an L40S using production source `4fae933a29794ffea9515a5cb54f5cff54d503ac`.
The isolated worktree used the supplied character asset directory by symlink.
Production used the default HQ profile at 30 fps and native 3840×2160 and
2160×3840, x264 slow animation CRF 14, BT.709. Both 1,163-frame masters
decoded with continuous frame timestamps. Both audio streams are 38.760 s.
The last video frame ends at 38.766667 s due to the 30 fps grid. Mono
source correlation at 16 kHz was 0.999881 for both AAC tracks.

Codex inspected both previews at sampled intervals and stepped contact sequences,
native eye crops, all three thumbnail candidates and master frames 14, 73, 205,
284, 423, 494, 576, 719, 779, 868, 1006 and 1150 in both layouts. Frame pairs
299/300, 599/600 and 899/900 showed continuous framing and graph state across
the joins. Camera and contact samples are in the private release.

### Owner review still needed

- No normal-speed playback with sound or exhaustive human frame review. Check
  vocal ownership and word timing, especially the merged Korean/English words.
- The gate reports 42 warning ranges. They include wrist and forearm angles,
  velocity on gesture transitions, clasp depth and lean accuracy. Capsule tests
  do not measure exact finger-to-gem contact, dress folds or every hair strand.
- The farewell uses fingertip contact instead of a back hug. The lean is a
  temple rest. The three-quarter portraits and pair scenes use one shared
  conservatory with modular archive shelves and lighting changes. The directed
  graph uses explicit overlaid slots. Hand-to-slot placement is a projected
  transition. The root pulse is timed to SEOL's gesture, without a physical
  root switch. Dawn leaves L allocated and unreachable pending a later trace.
- The main review versions are the two full-length previews. No separate
  20–35 second cut has been reviewed with sound. No publishing authorization.
