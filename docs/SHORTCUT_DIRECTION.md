# SHORTCUT (Catalyst): direction

Song `03-catalyst`, BOMI and HAEON only. Source: owner brief, December 2026, and the owner's revision notes of 2026-12-29 (they win).
Status: **second previews ready, waiting for owner approval. No 4K render before that.**

## Rules for this song (owner, 2026-12-29)
- **HAEON is the catalyst, BOMI is the scientist.** Role titles in the opening split screen, name tags later. She wears a white blazer, no
  goggles (owner, 2026-12-30); he glitters, more when he acts (`act` events). No capsule or other prop stands in for him.
- **They are inside a flask of clear solution** and come up onto its surface for the final chorus. Clean and pretty, never creepy.
- Sets are pearl, pale sky blue, lavender and faint pink. No orange, yellow or teal sets; no tubes, arches, rails, tunnels or machines.
- On "낮춰" they go down and stay down; the hands do not come up again (`word` move, `step: "down"`).
- "올려" must look faster: `flow` events drive beads, bubbles and streaks at the model's factor, and a split screen compares both.
- "자신도": HAEON from face to chest, hand on his own heart. End title: SHORTCUT small, CATALYST large.
- "바뀌는 건 속도뿐": a captured couple dance. Then a close, tense scene between the two (never sexual).
- No `idle` cue, and no camera move in place of a body move. Teaching panels are large, one at a time, clear of the subtitles.
- Every number on screen comes from `src/web/src/catalystmath.js`, which has its own tests.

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
| 0-3.1 | Diagonal split: SCIENTIST / CATALYST. Both go down; the barrier drops |
| 3.1-6.1 | "올려": the solution runs 4× faster; split screen without / with the catalyst, live percentages |
| 6.1-9.5 | HAEON's arms open a ridge of crystals; he leads her through by the hand |
| 9.5-19.1 | Same equilibrium, both directions ×4, only the speed changes, high-five |
| 19.1-29.9 | Five bubbles, five things that stay; the fifth is HAEON himself |
| 29.9-32.3 | On the surface, new costumes: down, up, open |
| 32.3-35.4 | Captured pair dance, five badges |
| 35.4-37.7 | Face to face, her palm on his chest; back to back, down |
| 37.7-40.4 | "속도만 올려" and the title |

## Pair dance source
`songs/03-catalyst/motion/pair.{bomi,haeon}.json`: 768.95-771.5 s of "Bole Chudiyan Couple Dance Tutorial" by Dhruv Tiwari
(https://www.youtube.com/watch?v=KPbihm8JyWY), marked Creative Commons Attribution on YouTube; **credit is required in the video description**.
The licence covers the video; whether the steps themselves carry other rights was not checked. Played at 0.82x. Both clips passed the
unchanged capture gate. The floor was calibrated on other moments of the same take (`--calibrate`, docs/MOTION_CAPTURE.md).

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

## Owner notes of 2026-12-30 (they win over the text above)
- No goggles. No speech-bubble name tags right after the opening titles (the tags at 6 s and 31 s stay).
- "올려" split screen: both dance the **same captured dance**; he dances it `GAIN` (4) times as fast as she does, like the reaction.
  Source: Mixkit, https://mixkit.co/free-stock-video/boy-dancing-an-animated-choreography-at-night-51310/ , 5.25-8.35 s, Mixkit Stock Video
  Free License (no credit needed; rights in the steps themselves not checked). Clips: `motion/race.{bomi,haeon}.json`, gate passed, limits unchanged.
- The pair dance needs attitude: `clipHits` lands the captured poses on our beats and `clipStyle` adds chest hits, a dip, shoulders and glances
  (`src/web/src/motion/clipstyle.js`). The feet stay where the capture put them. Closer, lower camera; cuts on the hits.
- Her palm really rests on his chest in the last "낮춰" (`palmOnChest`, `press` follows his lean).
- Safety shorts take the colour of the skirt lining (`shortsColor`). The coverage scan counts only the underwear zone, not the legs of the
  shorts, so look at the hem in fast skirt moves too.
