# Next Token: Song Direction and Storyboard (song 00-nexttoken)

Status: **storyboard v1 (2026-12-02), pending owner review.** Implementation and renders are tracked in
`docs/IMPLEMENTATION_STATUS.md`. Creative rules: `docs/PRODUCTION_BIBLE.md`; acceptance: `docs/QUALITY_STANDARDS.md`.

## 0. Inputs (verified)

| Item | Value |
|---|---|
| Audio | `songs/00-nexttoken/audio.mp3`, sha256 `28a61cac…cbb9` (matches release `song-inputs-new`), 59.18 s, Suno tag title **"Next Token"**, created 2026-12-02T05:57:47Z |
| Lyrics | `songs/00-nexttoken/lyrics.txt`, identical to the lyrics embedded in the MP3 tag |
| Tempo | 152 BPM (beat 0.395 s, bar 1.58 s, 8-count = 3.16 s), downbeats from 0.42 s (phase confirmed by the 13.12 / 44.91 entrances) |
| Alignment | Whisper large-v3 forced alignment on the Demucs vocal stem, 17/17 lines pass QC (confidence 0.44–0.96). The free transcription agrees with every line start within 0.3 s. Lowest: line 14 "Pretrain, fine-tune, RLHF" (0.44). Word times inside fast English terms are approximate. |
| Unlisted vocal | 57.66–58.26 s, an echo heard as "RLHF, 한 걸음씩" (free transcription). Not subtitled (it is a partial repeat), flagged for owner review |
| Voice | pYIN median F0 263 Hz (hook, 34 % of voiced frames < 165 Hz: a lower layer or octave errors, unresolved), 331 Hz (verse), 309 Hz (final hook). Pitch does not identify singers; the owner fixed the cast as BOMI + SEOL |
| Original audio | never modified; analysis uses `work/00-nexttoken/audio.wav` (lossless decode) and stems |

All timestamps below are **measured** from `alignment.json`, `beats.json` and `events.json` in this folder.

## 1. Treatment

1. **Premise.** *The Library of Unwritten Words.* At midnight, BOMI and SEOL slip into an enormous library that holds
   all the world's text. A single blinking cursor starts a game: SEOL types a token, BOMI catches it and sets it
   into a sentence that floats in the air. Every lesson that turns a next-token predictor into a helpful
   reasoning model happens in a different room of the library. **Conflict:** *"I, who only predicted"* wants to
   *think*. The journey goes from copying letters to choosing the path to an answer.
2. **Motif prop: the glowing token.** A small amber word tile. *Beginning:* one token from the typewriter.
   *Development:* tokens become training text (pretraining), question/answer cards (fine-tuning), answer cards A/B
   (RLHF), and stepping stones through the maze (reasoning). *Payoff:* thousands of tokens assemble into a city,
   sentences and constellations. *Ending:* one last token appears on a blank page.
3. **Sets (each has a dramatic role, not just a palette).**
   | Set | Role | Look |
   |---|---|---|
   | Midnight reading room | the game begins | pitch dark, one brass typewriter on a desk, cursor glow, moonlight through a tall arched window, shelf silhouettes |
   | Grand archive | pretraining (reading everything) | a vertical ring of shelves rising out of sight, floating open books shedding text streams, rolling ladders, amber lamps against midnight blue |
   | Moonlit classroom | fine-tuning / instruction tuning | two wooden desks, a transparent glass board, card racks, notebooks and pens, violet night outside |
   | Hall of two answers | RLHF | two giant answer cards on stands, a silver balance, a floor-lit flow path: preference → reward model → policy |
   | Labyrinth of paths | reasoning | shelves become maze walls seen from above, branching light paths, dead ends that dim to red, the right path ignites cyan |
   | City of words | final hook | towers built of letter blocks, a typography stage (giant letter platforms), token lanterns and constellation sentences in the sky |
4. **Signature hook: "Token Relay 8"** (one 8-count = 2 bars). *1:* SEOL taps a key in the air (index finger, wrist soft).
   *2:* she flicks the palm forward, and the token leaves her hand. *3:* BOMI catches it in cupped hands (knees soften).
   *4:* BOMI sets it beside her into the floating sentence (open palm, push out to the side). *5–6:* roles swap
   (BOMI taps and flicks, SEOL catches and places). *7:* both step in, turning shoulders to centre. *8:* both face
   the lens, index finger up beside the cheek ("next!"). Musical accents: the downbeat and beat 3 of each bar. On
   repetitions the framing and roles vary; the first two counts are always recognizable.
5. **Member roles.** **BOMI** (bright, curious, discovers; catches and places tokens; quick open reactions).
   **SEOL** (cool, precise, secretly playful; types and teaches; small amused smiles). Relationship: SEOL starts
   the game, BOMI makes it beautiful; in the maze BOMI points the way and SEOL notices the flaw; they solve it together.
6. **Concept map.** See section 4 (education). Every board has a presenter physically involved (Q8).
7. **Timeline.** Section 2 (events) and section 3 (scene cards).
8. **Key images.** *Opening:* a cursor blinking in total darkness. *First reveal:* the 13.12 s drop; the archive
   ignites ring by ring. *Contrast:* the hushed maze breakdown (38.57–44.12) with hand-in-hand walking. *Climax:* the
   city of words, letter fireworks 55.24–57.59. *Ending:* a blank page; one token appears.

## 2. Musical event timeline (`events.json`, measured)

| t (s) | Event | Response |
|---|---|---|
| 0.00–9.91 | intro hook, no drums, soft pad | darkness, cursor, intimate inserts, first relay |
| 9.91–13.12 | hats enter (build) | final "Next token": both turn to camera; lamps ignite row by row |
| 13.12 | **drop** (verse beat in) | archive reveal, costume change to school uniform |
| 23.45–24.24 | short dip | a quiet beat at the desks |
| 25.04 | crash | cut to the instruction card |
| 36.97 | bass hit | the first dead end flares red |
| 38.57–44.12 | **breakdown** (hats out, vocal forward) | maze resolution, hand-in-hand walk, quiet two-shots |
| 44.12–44.91 | half-bar dip | breath; the walls start to unfold |
| 44.91 | **final drop** | city of words, costume change to stage suit, aerial reveal |
| 55.24–57.59 | climax | letter fireworks, hero pullback |
| 57.59 | band out | ending fairy close-up, then the blank page |

## 3. Storyboard (scene cards)

Line numbers refer to `alignment.json`. Counts are beats of the 152 BPM grid; "8-count" = 2 bars.
Costume keys: `casual`, `academy` (school uniform), `cyber_suit` (stage). All female costumes carry opaque safety shorts (Q1).

### NT-01: The cursor · 0.00–1.08
| Field | Content |
|---|---|
| Timestamp | 0.00–1.08 |
| Lyrics | (line 0) "Next token," |
| Musical event | intro hook, first downbeat 0.42, vocal from 0.08, no drums |
| Scene | Total darkness. A text cursor blinks on the platen of a brass typewriter. SEOL's finger presses a key; one amber token **"The"** lifts off the paper |
| Environment | midnight reading room: only the cursor glow and a thin moon slit on the floor |
| Characters | SEOL (hands, then face) |
| Costume | casual |
| Props | typewriter, paper, glowing token "The" |
| Acting | SEOL's eyes lowered to the keys, a tiny breath in, a soft press on "token" (0.42), the corner of her mouth lifts as the token glows |
| Choreography | none (acting); the key press lands on the 0.42 downbeat |
| Camera | 0.00 fade from black into an extreme close-up of the cursor/keys (dist 0.5 m, FOV 26°, slow push); 0.42 tilt-up cut to a SEOL bust shot, 3/4 front, eye level |
| Lighting | black stage; amber key light from the cursor and paper only; cool blue moon rim |
| Effects | cursor blink (1 Hz, deterministic), key-press ripple, token lift with a few amber sparks |
| Education | autoregressive start: one token is produced from the context (here: nothing but the start) |
| Transition | the token drifts screen right; match-cut on its motion to BOMI's hands |

### NT-02: The catch · 1.08–1.88
| Field | Content |
|---|---|
| Timestamp | 1.08–1.88 |
| Lyrics | (line 0) "next token," |
| Musical event | second "next token" (1.08) |
| Scene | BOMI catches the drifting token and sets it in mid-air; a second token **"library"** appears from SEOL's key as the first one lands |
| Environment | same reading room; the floating sentence starts at chest height between them |
| Characters | BOMI, SEOL |
| Costume | casual |
| Props | tokens "The", "library" |
| Acting | BOMI: eyes widen, delighted "oh!" smile as the token lands in her cupped hands |
| Choreography | BOMI counts 1–2: knees soften, catch with cupped hands, place it to her right with an open palm |
| Camera | waist two-shot in profile (az 90°), eye level, slow dolly along the sentence |
| Lighting | the token glow lights both faces from below-front (soft, not underlit horror: key stays above eye line) |
| Effects | catch glint on BOMI's palms; the placed token snaps in with a soft ring |
| Education | tokens are produced one at a time and appended to the context |
| Transition | continuous |

### NT-03: One by one · 1.88–3.10
| Field | Content |
|---|---|
| Timestamp | 1.88–3.10 |
| Lyrics | (line 0) "단어 하나씩" |
| Musical event | phrase end, beat 2.02 |
| Scene | The relay alternates once: BOMI taps a key in the air, SEOL catches. The sentence reads *The library remembers* |
| Environment | reading room |
| Characters | both |
| Costume | casual |
| Props | tokens "remembers" |
| Acting | SEOL catches with a cool little nod; BOMI teases with a head tilt |
| Choreography | Token Relay counts 5–6 (roles swapped), on 2.02 and 2.41 |
| Camera | close-up of the hands passing (dist 1.0 m), then a pull to a medium two-shot |
| Lighting | warm amber on hands, moon rim on hair |
| Effects | hand-gesture sparkles following the real hand path (trail), token glints |
| Education | "one word at a time": generation is sequential |
| Transition | cut on the beat 3.10 |

### NT-04: Reading the world · 3.10–5.92
| Field | Content |
|---|---|
| Timestamp | 3.10–5.92 |
| Lyrics | (line 1) "세상의 글을 읽고 다음을 맞혀" |
| Musical event | vocal phrase over pad |
| Scene | The two walk between dark shelves; book spines glow faintly as they pass. Above them three candidate tokens hover after "*The library remembers*": **every** (0.62), **nothing** (0.21), **dust** (0.17). On "맞혀" (5.16) BOMI points at **every**; it brightens and joins the sentence |
| Environment | reading room aisle, shelves in silhouette |
| Characters | both |
| Costume | casual |
| Props | candidate tokens with probability bars |
| Acting | BOMI reads spines with a fingertip; SEOL watches her, amused; BOMI "aha" on the guess |
| Choreography | walk (4 steps), stop on 5.18 downbeat, point |
| Camera | side tracking medium shot (world-fixed rail, so the walk visibly travels), then a 3/4 bust on BOMI |
| Lighting | moonlight shafts crossing the aisle, amber glows on the spines |
| Effects | footstep glows on the wooden floor; spines light as a hand passes (proximity) |
| Education | prediction = a probability distribution over next tokens; the guess is the most likely one (greedy pick shown) |
| Transition | eyeline: BOMI looks up toward the window |

### NT-05: Daydream · 5.92–8.96
| Field | Content |
|---|---|
| Timestamp | 5.92–8.96 |
| Lyrics | (line 2) "예측만 하던 내가 생각을 배워" |
| Musical event | quietest vocal phrase |
| Scene | BOMI sits in the window seat and looks out at the moon, daydreaming. SEOL leans on the shelf beside her and quietly watches. A sentence of tokens drifts slowly past the glass |
| Environment | tall arched window, moonlight, books stacked on the seat |
| Characters | both |
| Costume | casual |
| Props | book on BOMI's knees, drifting tokens outside the window |
| Acting | BOMI: soft, wistful, eyes up, then a small determined breath on "배워"; SEOL: warm smile, glances at the camera, then back to BOMI |
| Choreography | none (seated acting) |
| Camera | 5.92 BOMI close-up through the window frame (eye level), 7.4 slow rack to SEOL's bust (3/4) |
| Lighting | blue moonlight key, faint amber fill from the desk |
| Effects | dust motes in the moonbeam slowing down; no beat effects |
| Education | the arc of the song: predicting → learning to think |
| Transition | SEOL offers her hand; cut on the touch |

### NT-06: Token Relay hook · 8.96–13.12
| Field | Content |
|---|---|
| Timestamp | 8.96–13.12 |
| Lyrics | (line 3) "Next token, 그 너머로" |
| Musical event | hats enter 9.91 (build), "Next"@9.18 is the final repetition of the opening hook |
| Scene | Full Token Relay 8 in the aisle. On "Next"@9.18 both turn to the camera for the first time. On "그 너머로" (10.64–12.6) they reach forward; lamps begin igniting shelf by shelf |
| Environment | reading room, lamps waking up behind them |
| Characters | both |
| Costume | casual |
| Props | the sentence *The library remembers every word*, tokens passed hand to hand |
| Acting | confident, playful; both look into the lens on 9.18; BOMI's bright smile, SEOL's cool half-smile |
| Choreography | Token Relay 8 counts 1–8 from 8.36 (downbeat) to 11.52; count 8 (index up) lands on 11.1; reach forward 11.52–12.6; brief hold, then gather to the chest on 12.32 |
| Camera | 8.96 full-body two-shot (front, el 8°); 9.18 push to a waist two-shot facing the lens; 11.52 slow dolly back as the lamps ignite |
| Lighting | lamps turning on in sequence behind (amber), cyan rim from the floating sentence |
| Effects | the lamp ignition wave follows the build; sparkles on each catch |
| Education | (performance) |
| Transition | 12.62–13.12: lights rush up the shelves; white-amber flash on the 13.12 drop |

### NT-07: The archive awakens · 13.12–16.18
| Field | Content |
|---|---|
| Timestamp | 13.12–16.18 |
| Lyrics | (line 4) "Pretraining, 세상의 글을 전부 읽어" |
| Musical event | **drop** 13.12 (verse beat in) |
| Scene | The reading room opens into the grand archive: shelves ring upward into the dark. Books fly open; pages turn; streams of text spiral around the girls |
| Environment | grand archive (vertical ring of shelves, floating books, rolling ladders) |
| Characters | both |
| Costume | **academy** (change on the 13.12 cut) |
| Props | floating open books, text streams |
| Acting | wonder: BOMI spins slowly, looking up, mouth open; SEOL opens a book and lets the text flow up from it |
| Choreography | 13.12 hit pose (count 1), then 4 counts of travelling walk to centre; BOMI's slow turn on 14.70 |
| Camera | 13.12 wide crane-up from waist height to a high angle above the shelves (reveal), 14.70 cut to a waist two-shot |
| Lighting | midnight blue ambience, amber reading lamps, silver page shimmer |
| Effects | text streams (letter particles), pages flipping, book glow pulses on the beat |
| Education | pretraining reads a huge amount of general text |
| Transition | a text stream curls into the glass board |

### NT-08: The answer is the next token · 16.18–19.74
| Field | Content |
|---|---|
| Timestamp | 16.18–19.74 |
| Lyrics | (line 5) "정답은 다음 토큰, 라벨 없는 self-supervised" |
| Musical event | verse groove |
| Scene | A glass board in the archive. SEOL teaches: a sentence *the cat sat on the mat* is split into tokens; for each prefix the target is the **next token from the same text** (arrows from position *t* to the token at *t+1*). On "self-supervised" (18.36) the target tokens glow gold |
| Environment | archive floor, glass board to the right of frame |
| Characters | SEOL presenter, BOMI beside the board reacting |
| Costume | academy |
| Props | board panel `ntPredict` |
| Acting | SEOL points at each target as it lights; BOMI "boardWow": surprised that the labels come from the text itself, then claps |
| Choreography | presenter `teach` (point / present, alternating every 2 beats) |
| Camera | teacher layout: SEOL on the left third, board on the right (portrait: board top, SEOL below); then cut 18.1 to BOMI beside the same board |
| Lighting | cooler key on faces, cyan board glow |
| Effects | target tiles glint as they are pointed at |
| Education | **Self-supervised**: the targets are the text shifted by one position; no manual labels per prediction. Accurate: pretraining still needs a corpus, tokenizer and objective chosen by people; "label-free" means no hand labels per token |
| Transition | the last target turns red: cut to the loss board |

### NT-09: Wrong, then better · 19.74–22.54
| Field | Content |
|---|---|
| Timestamp | 19.74–22.54 |
| Lyrics | (line 6) "틀린 만큼 로스, 경사하강법으로 고쳐" |
| Musical event | verse groove |
| Scene | Context *the cat sat on the*: the model's top guess is **floor**; the true next token is **mat**. A red error marker appears; loss = −log p(mat) is shown. A gradient-descent update raises p(mat); the loss curve drops over steps |
| Environment | same board, archive behind |
| Characters | BOMI presenter (points at the red marker), SEOL reacts |
| Costume | academy |
| Props | board panel `ntLoss` |
| Acting | BOMI: flustered at the red mark, then relieved when the curve drops; SEOL hides a laugh, then gives an approving nod |
| Choreography | BOMI `teach`, then `relief`; SEOL `boardNod` |
| Camera | teacher layout (BOMI), cut 21.2 to a two-shot reacting |
| Lighting | a brief red accent on the error only (local, no full-screen red flash) |
| Effects | red cross on the wrong token, gold update shimmer on the probabilities |
| Education | **Cross-entropy loss** −log p(target). Values come from a small illustrative softmax computed in the renderer (`hud_nt.js`): logits are illustrative and labelled so; the loss and the probabilities after each gradient step are computed exactly on that softmax |
| Transition | whip to the classroom on 22.54 |

### NT-10: Fine-tuning at the desks · 22.54–25.04
| Field | Content |
|---|---|
| Timestamp | 22.54–25.04 |
| Lyrics | (line 7) "Fine-tuning, 질문과 모범 답안으로 다시 배워" |
| Musical event | dip 23.45–24.24 |
| Scene | A moonlit classroom. The girls sit at separate desks. SEOL holds up a question card (*"Why is the sky blue?"*); BOMI flips through example answer cards and selects the model answer (*"Air scatters blue light more…"*), placing it on the transparent board beside the question |
| Environment | moonlit classroom: two desks, glass board, card racks, notebooks, pens |
| Characters | both, seated |
| Costume | academy |
| Props | question card, answer cards, glass board, pens |
| Acting | SEOL: teacherly raised brow; BOMI: concentrating, tongue-in-cheek pout, then a proud smile |
| Choreography | seated acting; card raise on 22.66 downbeat; card place on 24.24 |
| Camera | over-the-shoulder from BOMI to SEOL's card (bust), reverse shot of BOMI choosing, then a medium two-shot of both desks |
| Lighting | violet night windows, warm desk lamps |
| Effects | the chosen card glows; chalk-like sparkles on the board |
| Education | **Supervised fine-tuning**: (prompt, model answer) pairs written as examples; distinct from pretraining on general text (board panel `ntStages`, column 2) |
| Transition | crash at 25.04: hard cut to the instruction card |

### NT-11: Instruction tuning · 25.04–28.12
| Field | Content |
|---|---|
| Timestamp | 25.04–28.12 |
| Lyrics | (line 8) "지시를 따르는 법, instruction tuning" |
| Musical event | crash 25.04, groove |
| Scene | BOMI writes an instruction card (*"Summarize in one sentence."*); SEOL answers by placing a one-sentence card; the board shows the three stages side by side: pretraining (raw text) → fine-tuning (Q + model answer) → instruction tuning (instruction + following answer) |
| Environment | classroom, glass board |
| Characters | both |
| Costume | academy |
| Props | instruction card, notebook, pen, board panel `ntStages` |
| Acting | BOMI writes with focus, then shows the card with an excited "this one!"; SEOL's playful salute |
| Choreography | BOMI stands on 25.84 downbeat; small shoulder bounce on the beat while presenting |
| Camera | insert CU on pen writing (hand, 0.6 m), then teacher layout on BOMI beside the stages board |
| Lighting | classroom warm/cool mix |
| Effects | the stage columns light in order |
| Education | **Instruction tuning** = fine-tuning on many instruction→response examples so the model follows instructions. Accurate: it is a kind of supervised fine-tuning, not a separate learning rule |
| Transition | the two cards rise and become the two giant answer cards |

### NT-12: Two answers · 28.12–31.40
| Field | Content |
|---|---|
| Timestamp | 28.12–31.40 |
| Lyrics | (line 9) "RLHF, 사람이 두 답 중 더 나은 걸 골라" |
| Musical event | groove |
| Scene | Hall of two answers. Two giant cards for one prompt (*"Explain rain to a child"*): **A** is correct but cold and technical, **B** is correct, kind and clear. BOMI holds A, SEOL holds B; they compare and look at each other, then both choose **B**; BOMI stamps a gold check on B |
| Environment | hall of two answers, silver balance in the background |
| Characters | both |
| Costume | academy |
| Props | answer cards A/B, gold check stamp |
| Acting | comic beat: they first point at different cards, raised brows, then agree with a laugh |
| Choreography | call-and-response: BOMI raises A (29.02), SEOL raises B (29.5), they swap glances, both point at B on "골라" (30.42) |
| Camera | medium two-shot across the cards, CU of the stamp on 30.6 |
| Lighting | silver key, warm gold on B |
| Effects | the balance tips toward B; a gold glint on the stamp |
| Education | **Human preference comparison**: people compare two responses and record which is better |
| Transition | B's card slides onto the flow path on the floor |

### NT-13: Reward model → policy · 31.40–34.50
| Field | Content |
|---|---|
| Timestamp | 31.40–34.50 |
| Lyrics | (line 10) "그 선호로 reward model, 보상으로 정책을 다듬어" |
| Musical event | groove |
| Scene | The flow lights up in three stations along the floor and on the board: **preference pairs (A ≺ B)** → **reward model r(x, y)** trained so r(B) > r(A) → **policy optimization** (the language model is updated to get higher reward, kept close to the reference model by a KL penalty). SEOL walks the path tracing each arrow; BOMI carries a new answer to the reward model and gets a score |
| Environment | hall, floor path with three plinths |
| Characters | SEOL presenter, BOMI interacting |
| Costume | academy |
| Props | board panel `rlhf`, score display on the reward plinth |
| Acting | SEOL precise, proud; BOMI excited when her answer scores high, a small fist pump |
| Choreography | SEOL `walk` along the path (3 steps per station), BOMI `boardCheer` |
| Camera | 31.40 high three-quarter showing the path (el 30°), 32.9 teacher layout on SEOL with the board |
| Lighting | silver and cyan |
| Effects | light travels along the arrows; the reward number counts up |
| Education | Scientifically ordered RLHF: (1) collect human comparisons, (2) fit a reward model to predict preferences, (3) optimize the policy (e.g. PPO) against that reward with a KL penalty. The reward model is a learned approximation of preferences, not a perfect judge |
| Transition | the floor path splits into many branches: the labyrinth |

### NT-14: The labyrinth · 34.50–37.52
| Field | Content |
|---|---|
| Timestamp | 34.50–37.52 |
| Lyrics | (line 11) "Reasoning, 답하기 전에 생각을 길게" |
| Musical event | bass hit 36.97 |
| Scene | The shelves rearrange into a branching maze. Overhead: three light paths fork from the girls. BOMI points down the left route; they walk; on 36.97 SEOL notices the problem: it dead-ends (red) |
| Environment | labyrinth of paths (shelf walls, floor-lit branches) |
| Characters | both |
| Costume | academy |
| Props | a puzzle card (*"17 × 24 = ?"*) in BOMI's hand; maze branches |
| Acting | BOMI eager pointing; SEOL `think` (hand at chin) then "wait" palm; they reconsider |
| Choreography | walk 4 steps, stop, look-back over the shoulder (motivated) |
| Camera | 34.50 drone overhead (el 60°, slow rotate) showing the forks; 36.0 waist two-shot at the dead end |
| Lighting | cyan path light, red on the dead end only |
| Effects | footstep-triggered path illumination; the dead end dims |
| Education | **Reasoning** = generating intermediate steps before the final answer; exploring and discarding a wrong step. Not consciousness: it is structured problem solving in text |
| Transition | they turn back together |

### NT-15: The right path · 37.52–43.50
| Field | Content |
|---|---|
| Timestamp | 37.52–43.50 |
| Lyrics | (line 12) "맞힌 풀이에 보상, 스스로 푸는 법을 배워" |
| Musical event | **breakdown** 38.57–44.12 (hats out, vocal forward) |
| Scene | The board shows the steps: 17 × 24 = 17 × 20 + 17 × 4 = 340 + 68 = **408** ✓, and a discarded branch *17 × 24 = 398* ✗. The verified correct answer earns a gold reward that flows back along the path. In the hush, the girls walk hand in hand down the lit corridor toward a door of light |
| Environment | labyrinth corridor, door of light at the end |
| Characters | both |
| Costume | academy |
| Props | board panel `reason`, gold reward light |
| Acting | quiet, tender: shared glance, small smiles, BOMI squeezes SEOL's hand |
| Choreography | walk hand in hand (side by side, 2 steps per bar), stop on 41.75 |
| Camera | 37.52 teacher layout (SEOL, board); 38.57 side tracking two-shot (world-fixed); 40.15 close-up of joined hands; 41.75 slow push on their faces looking at the door |
| Lighting | dimmed, warm gold from the door ahead |
| Effects | ambient particles slow down (breakdown), gold reward ripple along the path |
| Education | **Reinforcement learning on reasoning**: a solution whose final answer checks out gets reward; the model learns to produce better step-by-step solutions. Accurate: the reward here checks the final answer (verifiable task), not "thoughts" |
| Transition | the door opens on 43.33; tokens rise like lanterns |

### NT-16: The walls unfold · 43.50–44.91
| Field | Content |
|---|---|
| Timestamp | 43.50–44.91 |
| Lyrics | (line 13, first half) "글자만 따라 하던…" |
| Musical event | dip 44.12–44.91 (the breath before the drop) |
| Scene | The library walls fold outward like pages; thousands of tokens rise into the night |
| Environment | transition: library → city |
| Characters | BOMI close-up, SEOL reflected in her eyes' direction |
| Costume | academy |
| Props | rising tokens |
| Acting | awe: eyes widen, lips part, a slow inhale |
| Choreography | still |
| Camera | eye-level close-up on BOMI, tiny push-in; hold through the dip |
| Lighting | lamps dim; tokens become the light |
| Effects | particles nearly stop in the dip (env clock), then release |
| Education | (story) |
| Transition | white-amber flash on the 44.91 drop |

### NT-17: City of words · 44.91–47.34
| Field | Content |
|---|---|
| Timestamp | 44.91–47.34 |
| Lyrics | (line 13, second half) "…내가 이제 생각해" |
| Musical event | **final drop** 44.91 |
| Scene | An illuminated city built of letters: towers of glyph blocks, sentences crossing the sky, a typography stage. The girls strike the opening pose on the stage |
| Environment | city of words, typography stage |
| Characters | both |
| Costume | **cyber_suit** (change on the 44.91 cut) |
| Props | floating tokens, constellation sentences |
| Acting | confident, radiant |
| Choreography | hit (count 1), 7 counts of a travelling groove into a diagonal formation |
| Camera | 44.91 aerial: high crane descending toward the stage (el 40° → 15°); 46.51 waist two-shot |
| Lighting | midnight blue sky, silver and cyan city, amber lanterns |
| Effects | tower activation wave, tokens assembling, bokeh burst |
| Education | (payoff) |
| Transition | the stage letters light up as steps |

### NT-18: One step at a time · 47.34–50.92
| Field | Content |
|---|---|
| Timestamp | 47.34–50.92 |
| Lyrics | (line 14) "Pretrain, fine-tune, RLHF, 한 걸음씩" |
| Musical event | final hook groove |
| Scene | Three glowing stage steps: **PRETRAIN**, **FINE-TUNE**, **RLHF**. The girls climb one per word in mirrored steps; on "한 걸음씩" they step down together to the front |
| Environment | typography stage, letter steps |
| Characters | both |
| Costume | cyber_suit |
| Props | stage step labels |
| Acting | playful competitiveness, then synchronized smiles |
| Choreography | "Three Steps 8": 1 step up (PRETRAIN), 2 hit, 3 step up (FINE-TUNE), 4 hit, 5 step up (RLHF), 6 arms open, 7–8 step down together and point at the lens |
| Camera | side three-quarter full-body (to show the climb), then a front waist shot |
| Lighting | each step lights the colour of its stage (amber, violet, cyan) |
| Effects | footstep glows on each step |
| Education | the training stages in order: pretraining → fine-tuning → RLHF |
| Transition | match on action to the hook |

### NT-19: Token Relay finale · 50.92–53.56
| Field | Content |
|---|---|
| Timestamp | 50.92–53.56 |
| Lyrics | (line 15) "Next token, next token, 그 너머로" |
| Musical event | final hook |
| Scene | The signature relay returns, mirrored and bigger: every catch sends a token up to join a constellation sentence in the sky |
| Environment | city of words |
| Characters | both |
| Costume | cyber_suit |
| Props | tokens, constellation |
| Acting | joyful; eye contact on every catch |
| Choreography | Token Relay 8 (mirrored variant: SEOL catches first), count 8 index-up on 53.0 |
| Camera | front full-body for counts 1–4, close-ups on each "Next token" (50.92 BOMI, 51.62 SEOL), wide for "그 너머로" |
| Lighting | full concert light |
| Effects | tokens streaking into constellations; hand sparkles |
| Education | (callback) next-token generation builds the whole text |
| Transition | crane up |

### NT-20: Beyond prediction · 53.56–57.59
| Field | Content |
|---|---|
| Timestamp | 53.56–57.59 |
| Lyrics | (line 16) "예측을 넘어서, 생각하는 나로" |
| Musical event | climax 55.24–57.59 |
| Scene | Back-to-back pose, then a turn to face each other with palms meeting; letter fireworks burst over the city; dramatic final pullback revealing the whole city of words |
| Environment | city of words |
| Characters | both |
| Costume | cyber_suit |
| Props | fireworks made of letters, constellations |
| Acting | proud, moved; shared smile |
| Choreography | back-to-back (53.56), half-turn to face each other (54.45), palms meet (55.24), both turn to the lens (56.03) |
| Camera | 53.56 orbit around the back-to-back pair (waist), 55.24 hero pullback (crane up and back, 6 m → 16 m) |
| Lighting | gold/cyan/violet fireworks behind; faces kept clean |
| Effects | biggest firework volley (climax), constellations awake |
| Education | (theme) from prediction to reasoning |
| Transition | the band stops on 57.59: cut to black |

### NT-21: The last token · 57.59–59.16
| Field | Content |
|---|---|
| Timestamp | 57.59–59.16 |
| Lyrics | (unlisted echo 57.66–58.26 "RLHF, 한 걸음씩", not subtitled) |
| Musical event | band out, tail |
| Scene | 57.59 ending fairy: a close two-shot of both smiling at the lens. 58.3 the dark reading room: a blank page on the typewriter; one last token appears: **beyond** |
| Environment | city (fairy shot), then the reading room |
| Characters | both, then none (insert after the performers' final shot) |
| Costume | cyber_suit |
| Props | blank page, final token |
| Acting | gentle bright smiles, a tiny head tilt |
| Choreography | still |
| Camera | eye-level close two-shot; then the cursor ECU from the opening (bookend) |
| Lighting | soft key; then only the cursor glow |
| Effects | the token's soft glint; fade to black |
| Education | (bookend) |
| Transition | fade out |

## 4. Educational content and accuracy

| Lyric | Concept | On-screen representation | Accuracy note |
|---|---|---|---|
| line 0–3 | autoregressive generation | tokens appear one at a time and are appended | the opening tokens are illustrative |
| line 1 | next-token prediction | candidate tokens with probabilities | probabilities illustrative, labelled |
| line 4 | pretraining | the archive: a huge general-text corpus | — |
| line 5 | self-supervised objective | targets = the same text shifted by one | "label-free" = no human label per prediction |
| line 6 | cross-entropy loss + gradient descent | red error, −log p(target), loss curve decreasing after updates | the update is computed on an illustrative softmax |
| line 7 | supervised fine-tuning | question card + model answer card | — |
| line 8 | instruction tuning | instruction → following response, stages board | a kind of fine-tuning |
| line 9 | human preference data | A vs B, humans pick B | comparisons, not absolute scores |
| line 10 | reward model, policy optimization | flow: preferences → r(x,y) → policy update (with KL penalty) | reward model ≈ preferences; can be imperfect |
| line 11–12 | reasoning + RL on verifiable answers | branching steps, wrong branch discarded, correct final answer rewarded | not human consciousness; reward on checkable answers |

Colours: tokens amber; targets gold; errors red (only on the wrong token); preference/reward silver-gold; reasoning paths cyan.

## 5. Wardrobe

`casual` 0.00–13.12 (night visitors) → `academy` 13.12–44.91 (lessons; boards) → `cyber_suit` 44.91–end (concert).
Two changes, each on a set-change cut on a musical drop. `academy`/`casual` are built by the wardrobe session
(preset head swap onto stock VRoid outfits; coverage per Q1).

## 6. Shorts (1080×1920, re-rendered with portrait framing, faces prominent)

| id | window | content |
|---|---|---|
| nt-opening | 0.00–28.12 (28.1 s) | cursor, Token Relay hook, archive reveal, self-supervised, loss, fine-tuning |
| nt-finale | 28.12–59.16 (31.0 s) | RLHF, maze, breakdown, city of words, finale, last token |

## 7. Renderer mapping (production specification)

The scene cards are implemented by `src/storyboard/nexttoken.py` → `songs/00-nexttoken/storyboard.json`
(`world: "nexttoken"`), using the existing schema (shots, choreo, moods, inserts, tags, orbs, spectacle, flashes,
fades) plus two additive tracks: `words` (glowing token/card props with hand-to-hand paths) and `nt` (set state
such as lamp ignition, maze path state, city unfold). New code: `src/web/src/props_nt.js` (sets),
`src/web/src/hud_nt.js` (boards `ntPredict`, `ntLoss`, `ntStages`, `rlhf`, `reason`), and the `words` prop layer.

## 8. As implemented (deviations from the scene cards; v1, commits bfbe158 / 8d356d2)
The renders follow the scene cards above, except for these changes made after inspecting frames:
- NT-06: the Token Relay starts on the measured downbeat 9.108 s, not 8.96.
- NT-11: the over-the-shoulder desk insert (25.04–25.84) cropped BOMI's head and framed her lap. It's now a ¾ close-up (`bomi:eyes`, az 35, el 14) that keeps her face and typing hands in frame.
- NT-12/14: stage-cheated yaws (±0.95 / ±1.05) for back-to-back and face-to-face, so neither member turns her back to the lens. The maze turns are 90° steps (a fast 180° turn whipped SEOL's hair across her face).
- NT-10/11: the held cards sit to the side of the face (`card` arm preset), not in front of it.
- Lighting: door glow, city bloom (1.05) and the maze floor were rebalanced after exposure checks.
- Teach scenes: the teacher faces the camera (yaw 0) while the board is up.
- Shorts: close group shots get a 1.5× distance override in portrait (`cam.p`).
