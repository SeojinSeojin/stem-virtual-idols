# STEM POP Quiz Lab

Vertical quiz Shorts in which one or two idols solve the puzzle along with the viewer. It is a separate module: its own
page (`src/web/quiz.html`), bundle (`build_quiz.mjs`) and driver (`scripts/quiz.sh`). It reuses the VRMs, outfits, face
rig, arm/leg solver and idol-motion guard of the music videos.

**Status: the owner approved the look of the three pilots and the reaction library (2026-12-26). The Korean versions and the speed quiz pilots (2026-12-27) await the owner's review. The sound effects and the PRISM mix still need the owner's ear.**

## Commands
```bash
scripts/quiz.sh check [id ...]              # spec validation + executable proof of the answer (seconds, no GPU)
scripts/quiz.sh stills <id> --t 0,8,18      # JPEG stills
scripts/quiz.sh qa <id>                     # motion, face and eye checks on every frame, nothing drawn
scripts/quiz.sh seams [id ...]              # chunk joins match a continuous run
scripts/quiz.sh render <id> --w 540 --h 960 --preset fast   # draft
scripts/quiz.sh render <id>                 # 2160x3840 master (CRF 14, slow, animation tune, BT.709)
scripts/quiz.sh render <id> --music none    # effects without the PRISM song (or a file; --silent: no sound at all)
scripts/quiz.sh sound [id ...]              # only the soundtrack, output/quiz/<id>/sound.wav
scripts/quiz.sh lab [--only bomi] [--presets eureka,thinking] [--what qa,sheet,video]
scripts/quiz.sh pairs [--only seol-bomi] [--what qa,sheet,video]
node --test tests/quiz/*.test.mjs
```
`render` refuses to run if the proof or a blocking motion/face check fails (`--draft` overrides the motion gate only).

## Make an episode
Add `quiz/episodes/<id>.json`. No animation code and no LLM call is needed.

| Field | Meaning |
|---|---|
| `category`, `difficulty`, `theme`, `seed` | category key from `compile.js`, 1 to 5, `violet` / `teal` / `rose`, any integer |
| `question.text`, `question.sub` | `**word**` highlights; text that does not fit stops the render |
| `visual.type`, `puzzle` | diagram from `visuals.js` and its data. The proof reads the same `puzzle` object |
| `verify` | `quiz/verify/<name>.mjs`; its `check(puzzle)` returns every correct answer. Exactly one option must match |
| `options`, `answer`, `explanation[]`, `concept` | 2 to 4 options; explanation steps name a `show` state of the diagram |
| `timing` | seconds for question, think (at least 5), suspense, reveal, explain, outro |
| `cast.members` | one or two `{id, outfit}`; use outfits from one v2 collection |
| `direction` | reactions: `{at, who, r, variant?, k?}` or a paired scene `{at, pair, a, b}` |
| `lines`, `picks` | short captions and the name tag that shows an idol's current guess |

Times are seconds or relative to a phase, for example `"think+2.5"`. `k` is intensity (1 = normal). Clip length is the gap
to the member's next clip (0.95 s minimum). Without `variant`, the engine rotates through that member's own variants.

A new kind of puzzle needs one visual and one verifier. For "can't be known" answers the verifier must enumerate every
world that fits the clues and show that they disagree.

## Reactions
18 presets in `presets.js`: neutral, curious, thinking, deep_thinking, confused, eureka, confident, uncertain, wrong_answer,
embarrassed, impressed, teasing, celebrate, waiting, explaining, looking_at_partner, looking_at_question, looking_at_camera.
Each has two to four variants. Paired scenes in `pairs.js`: concentrate, one_gets_it_first, confident_wrong, amused_look,
both_celebrate, caught_watching, wrong_and_right, explain_to. Beats in a pair never start together.

How a frame is made (`perform.js`, a pure function of time): eyes move first, then face, head, torso and hands. Breathing,
weight drift, blinks and small eye movements run underneath. Hands touch landmarks measured on each model's own face and
chest. Forearm roll and wrist bend are blended in the arm's frame, so a hand going from the hip to the chin never flips.
The idol-motion guard then corrects the pose.

`persona.js` sets how each member plays the same preset: preferred variants, size, tempo, head versus eyes, posture, blink
rate and expression gains.

## Checks
- Motion: the shared idol-motion limits, unchanged. Block = render stops. Warn = reported.
- Face and eyes (`FACE_LIMITS` in `quiz.mjs`): over-closed or uneven lids, stacked mouth or brow shapes, sudden shape jumps
  (wide eyes yielding to the lid inside a blink are exempt), eye jitter.
- Hitches: a bone that jumps more than 2 degrees for one frame while otherwise nearly still. The shared speed limit (45 degrees
  per frame) is meant for dance and does not see these.
- Every drawn frame checks that the backdrop exists. GPU-backed 2D canvases uploaded empty when 12 browsers ran together, so
  backdrop textures are built on the CPU.

## Rendering only what changed
The QA pass fingerprints everything visible in each frame. Video is cut into 3 s chunks named by those fingerprints, so an
edit re-renders only the chunks it touches; chunks are joined with `-c copy`. Physics warm-up (1.5 s) is part of each key.
Changes to the lighting, camera or character code in `RENDER_CODE` invalidate all chunks. If you edit `visuals.js` drawing
code, the fingerprints pick it up by themselves.

## Sound
`quiz/audio/sound.mjs` synthesises the effects from the compiled timeline, so new episodes get them without extra work: countdown
ticks, guess pops, caption blips, suspense riser, reveal chime, explanation cues. Right and wrong guesses sound the same. No samples
are used. Changing sound never re-encodes the video.

Music is the PRISM teaser song (owner's choice, 2026-12-27), described in `quiz/audio/music.json` with its checksum and restore command.
The MP3 is private and gitignored; a copy is mixed and the original stays untouched. It plays at its own speed, without looping: it opens
the video, dips for the suspense, and returns on the reveal at a measured downbeat chosen so the song's own ending closes the video.
Pitched effects move into the song's key, and only the last three countdown seconds tick. It sits at -20 LUFS (`--level`).
`--music none` gives effects only; `--music <file>` takes any other track (for example from the YouTube Audio Library: note any
attribution it requires). Do not commit music files. The "no added SFX" rule in the production bible is about songs, not quizzes.

To publish finished quizzes, follow `docs/QUIZ_UPLOAD_GUIDE.md`.

## Languages
`<episode>-ko` is the Korean version of `<episode>`: `quiz/i18n/ko/<episode>.json` replaces the words, `quiz/i18n/ko.json` the fixed
labels. Puzzle, answer, timing and acting come from the one original, so both are proven by the same check. A missing translation stops
the render.

## Speed quiz
Five four-option questions in 29.9 s: 0.4 s to slide in, exactly 3 s to think, 1.9 s of answer with a one-line fact, then a 3.4 s
"How many did you get?". It is a second format on the same engine (`"format": "speed"`): `speed.js` turns questions into rounds, picks and
acting clips and draws the card; idols, presets, guard, QA, chunk cache, captions and sound mixing are shared.

    scripts/quiz.sh check                            # proves every fact, refuses repeated questions
    scripts/quiz.sh facts                            # live cross-check of the answers that have a Wikidata entry
    scripts/quiz.sh speed-new science --count 3 --seed 7   # batch: new episodes from unused questions, acting chosen and checked
    scripts/quiz.sh render speed-001-general [speed-001-general-ko]

- **Questions** live in `quiz/speed/bank/<category>.json` (general, science, math, geography, history, technology, language,
  misconceptions). Each has a difficulty 1 to 5, sources, the date it was checked, a `proof` that is executed against all four options, and
  optional Korean text. The proof guarantees one right answer *given the values*; a person still has to check those values in the sources.
- **Episodes** (`quiz/speed/episodes/`) only name five question ids, a cast, a theme and seeds. Answer places are shuffled by the seed.
- **Acting** is picked from the reaction presets: no per-episode animation. In rounds 2 and 4 one member realises first. `results` fixes
  who is right. `speed-new` and `speed-fit` try acting combinations until every frame passes the motion gate and store the choice.
- **Sound**: `"music": "<name in quiz/audio/music.json>"`, `"sound": {"countdown": "tick|blip|none", "reveal": "ding|chime|none",
  "transition": "whoosh|pop|none"}`. PRISM starts at the downbeat from which its own ending closes the video, without a cut. A new
  soundtrack needs one entry in `music.json`.
- Members' answers appear together with the solution, so they never give it away.
- Do not mass-produce before the owner has approved the three pilots.

## Shared code touched
All opt-in, off for songs: `character.js` pose keys `shrug` and `handLocal`; `MotionSystem` option `ease` (guard corrections ease in
instead of flickering, and the wrist limiter rebuilds the exact rotation it measured). Eight Backpropagation frames at 1280x720 are
pixel-identical before and after, three of them with `--motionFix 1`; five were also compared with `main`.

## Known limits
- HAEON `v2_academy_a`: the shirt pokes through the blazer front in the model; `stage.js` hides it with a small depth offset.
- Do not use HAEON `v2_academy_b` in quizzes: skin shows through a gap at the belt buckle in this framing (model flaw, not changed here).
- No voices. Captions carry the dialogue; mouths move lightly with them.
- Warnings that remain (see `motion_qa.json`): wrists and elbows slightly past the comfort range in hand-to-face poses, and thumbs
  touching in claps.
