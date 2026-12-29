# LET ME GO v2 · Owner review cut

SEOL leaves. BOMI keeps the crystal. The sunset pier returns once, as a memory.
The final shot leaves BOMI alone and the retaining path intact. No additional
collection or reunion occurs. The v1 direction and render notes are archived
in LET_ME_GO_V1_DIRECTION.md. Approval of both new previews is required before 4K.

## 2.3 revision (owner, 2026-12-29)

- The garbage collector is a real machine that shares the stage with SEOL and
  BOMI. It takes P and Q (4.00), scans the row while the board marks (12.44),
  and draws in X and Y (23.56). At 32.49 it reads BOMI's crystal, finds the path
  Root → Cache → L, and must leave it with her. It rolls away in the last shots.
- The graph is a board beside or above the performers, never a full-screen insert.
- The couple walks at a steady pace. No bounce, sway or nod on the beat.
- Elbows stay beside the body. Gestures use the forearms.
- These points override the full-frame graph shots listed below.

## Changes from v1

- Replaced idle and freeze cues with walking, a moving clasp, an exchange,
  a coordinated open-arm approach, a back embrace, a retreat and a solo.
  The two lovers walk beside the sea, turn toward each other on the pier
  and embrace only once on the rooftop. The last memory is a shared smile.
- Gave the trace, cycle and cache separate full-frame shots. A vertical
  root rail replaces the landscape fan on mobile. Arrowheads, checks,
  FREE labels and fixed storage positions carry meaning without color.
- Preserved the two approved models and outfits, SEOL v2_soft_b and BOMI
  v2_soft_a. Original MP3 SHA-256
  cc7984d4993ef1842ff9d5ee14c202269d67ff5a8f9bb641f4fcbb0d06e6f221.
  The decoded song runs 38.760 seconds. The 395 ms pulse gives about
  152 BPM. The vocal mix supports timing but cannot identify individual
  singers reliably. Solo and shared lines remain editorial assignments.

## Cut map

| Song seconds | Picture |
|---|---|
| 0–2.80 | Moving handhold, answering close-ups, reach and release |
| 2.80–6 | Separate introductory example of reclamation |
| 6–8.86 | Approach, BOMI passes a crystal to SEOL, free slot takes A |
| 8.86–12 | Walk together, build references, drop Root → X at 11.62 |
| 12–15.52 | Trace from Root to A, Cache, B and L |
| 15.52–17.88 | They walk up to each other at sunset with quiet, open hands, and stop |
| 17.88–22.12 | Replay the earlier disconnect, return to the isolated cycle |
| 22.12–25.26 | Sweep X and Y at 23.56 and hold both free slots |
| 25.26–28.36 | Catch up, embrace and separate on the rooftop |
| 28.36–31.34 | Reuse both slots for C and D, SEOL looks back |
| 31.34–34.76 | BOMI alone, trace Root → Cache → L again |
| 34.76–38.76 | Flashback, then BOMI draws the retained memory close |

This example uses tracing mark-and-sweep. Reuse happens inside the heap.
There is no compaction or promise of memory returning to the operating system.
L is no longer needed but remains reachable.

## Restore and review

Use the production/let-me-go-relaxed-arms branch with the dependencies in REPRODUCIBILITY.md.
The original audio remains in the private let-me-go-20261228 release.
For the review files alone, use an authenticated GitHub CLI in an empty directory.

```sh
gh release download let-me-go-arms-20261229 -R SeojinSeojin/stem-virtual-idols-artifacts
sha256sum -c SHA256SUMS
```

For a fresh render from the checkout, run the following in order. Inspect
all three director cuts before starting the two previews.

```sh
scripts/restore_release.sh
scripts/let_me_go_review.sh check
scripts/let_me_go_review.sh clips
# Inspect output/03-memoryleak/v2-machine/{A-memory,B-trace,C-farewell}.mp4
scripts/let_me_go_review.sh previews
python3 scripts/check_let_me_go_v2.py
```

The review encodes use AAC from the decoded original. The validator compares
each complete soundtrack against its original time window. The motion report
lists remaining nonblocking warnings, including wrist angles and arm speeds.
The approach cuts into the embrace. The exchange and the transition into
contact deserve particular attention at normal playback speed. Frame sequences
and signal checks cannot establish the emotional effect of the finished edit.
