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
