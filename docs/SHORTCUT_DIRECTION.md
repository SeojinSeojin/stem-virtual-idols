# SHORTCUT (Catalyst): direction

Song `03-catalyst`, BOMI (The Experimenter) and HAEON (The Catalyst Engineer) only. Source: owner brief, December 2026.
Status: **full previews ready, waiting for owner approval. No 4K render before that.**

## Rules for this song
- The performers always do something: no `idle` cue, and no camera move in place of a body move.
- Teaching graphics are large panels, one at a time, on a locked camera, clear of the subtitles.
- Every number on screen comes from `src/web/src/catalystmath.js`, which has its own tests.
- Bright cream sets with tangerine, teal, honey and petrol. No dark neon stage.
- BOMI's trousers are petrol, not the preset's white: in pale colours the join between hip and leg panels looks like underwear (Q1).

## Science
| Shown | Model |
|---|---|
| Energy curve | same A and B, one barrier without, two lower barriers with the catalyst |
| Race and equilibrium | A to B with k = 3 forward and 2 back; the catalyst multiplies both by 4; both end at 40 % A, 60 % B |
| Five things that stay | ΔH, K, equilibrium yield, ΔG° (−1.0 kJ/mol, from K = 1.5 at 298 K), the catalyst |
| Regeneration | A + C → AC → B + C; C is one object from start to end |

The singer says "delta G"; the panel says ΔG°, because ΔG itself changes while a reaction runs.

## Story
| Seconds | Scene |
|---|---|
| 0-3.1 | Lab. HAEON hands BOMI the catalyst, she inserts it, the barrier drops |
| 3.1-6.1 | Reaction race. Both press a button; the new route wins |
| 6.1-9.5 | HAEON pulls the lever, the door opens, BOMI leads him through by the hand |
| 9.5-19.1 | Same equilibrium, both directions ×4, only the speed changes, high-five |
| 19.1-29.9 | Five Things Corridor: HAEON counts, one station and one panel each; he recovers the catalyst and hands it back |
| 29.9-40.4 | Pop stage, new costumes: signature routine, five badges, they meet, close-ups, paired hero pose with the title |

Signature routine: `shortcut8` / `shortcut4` in `choreo.js`, DOWN, UP, OPEN, SAME.

## Work on it
```bash
python3 src/storyboard/catalyst.py                    # storyboard.json from the generator; never edit the JSON by hand
node --test tests/catalyst/*.test.mjs
node scripts/motion_qa.mjs --song 03-catalyst
scripts/check_determinism.sh 03-catalyst "0 0.8 1.4" "28 29.2 30.4"
JOBS=3 CHUNK=14 PRESET=medium CRF=17 scripts/render_full.sh 03-catalyst 960 540 preview
JOBS=3 CHUNK=14 PRESET=medium CRF=17 scripts/render_full.sh 03-catalyst 540 960 preview_portrait
scripts/review_clips.sh 03-catalyst "A_signature_hook 0 9.5" "B_reaction_science 9.5 19.08" "C_five_things_rap 19.08 29.89"
```

After approval: `scripts/render_full.sh 03-catalyst 3840 2160 full` and `2160 3840 full_portrait`, then Shorts A (opening hook) and
B (five things), captions, three thumbnails, manifest and report. Publishing needs a separate owner approval.
