# 강화학습 (Reinforcement Learning and Return): MV direction and storyboard v1

Song `songs/00-reinforcementlearning` (owner-supplied Suno audio, untouched; sha256 1642aacd…). Cast: **BOMI, SEOL, HAEON,
YUL**, the first four-member STEM POP MV. No other characters.

Measured inputs (all in `songs/00-reinforcementlearning/`):
- **Duration and tempo:** 47.52 s at 143.6 BPM. One beat is 0.418 s, one bar is 1.67 s, and one 8-count is 3.34 s.
- **Downbeats:** 0.81, 2.44, 4.09, 5.74 … 43.31 (`beats.json`). Downbeat reliability z = 2.31.
- **Lyrics:** Whisper large-v3 forced alignment on the Demucs vocal stem, 17/17 lines, 0 flagged (`alignment.json`).
- **Energy:** stem energy per bar (`work/00-reinforcementlearning/event_candidates.json`, curated in `events.json`).
  - Hook: soft, with no kick (bars 0–5). A build enters at 10.61.
  - Verse: the drop lands at 13.89. The low end cuts out at 25.33 (a breath under "가치 함수 / 큐").
  - Big hits at 26.96 (the Bellman line) and 30.23 (epsilon).
  - Final hook: the loudest and fullest part, bars 20–25. The tail starts at 46.0.

## 1. Concept: "Reward City"

A night-time **decision city** built like a game board: glass walkways, glowing nodes and routes that branch at every corner.
Each member is an **agent**. The city is the **environment**. Every route they take answers with **reward light**
(gold particles) and a new **state** (the next platform lighting up). The MV is one evening's run through the city, in three moves:

1. **Hook: leaving the known road.** A safe gold lane pays small, sure rewards. The members step off it into the
   unknown branches, fail at a door, and retry from a checkpoint.
2. **Verse: learning the city.** A holographic lesson inside the city (academy uniforms):
   - the agent–environment loop
   - the policy
   - the return and gamma
   - the value floor map
   - the Q table
   - the Bellman board
   - epsilon-greedy
   The city is the classroom: every concept is a place the members stand in, not only a slide.
3. **Final hook: the delayed reward.** On the neon rooftop the members pass up a small immediate reward. The score meter dips
   (a setback, and one member is helped up), then the route pays off: the **Reward Vault** opens and fireworks fill
   the sky. A big, emotional, triumphant finish.

Emotional arc: curiosity → hesitation and failure → understanding → sacrifice → triumph.

### Character roles (acting)
| Member | Agent personality | Through-line |
|---|---|---|
| BOMI | the brave explorer | the first to step off the safe lane; fails the first door; laughs it off and retries |
| SEOL | the careful planner | reads the value floor and the policy map; the one who sees the delayed reward |
| HAEON | the warm partner | helps BOMI up after the failed door and again on the rooftop; gentle reactions |
| YUL | the confident exploiter | always takes the best-looking route; at the epsilon line he breaks formation once, at random, and finds the hidden gold route |

Pairs: **BOMI + HAEON** (warmth, help after failure) and **SEOL + YUL** (cool, strategic). All four are together in the hook
formations and the vault finale.

### Wardrobe (changes only on cuts)
| Time | Scene | BOMI / SEOL | HAEON / YUL |
|---|---|---|---|
| 0.00–13.89 | the night city, walking and choosing (narrative) | `casual` (cottage dresses) | `casual` (hoodies) |
| 13.89–33.51 | the holographic lesson in the city (board scenes) | `academy` | `academy` |
| 33.51–end | rooftop, vault, finale (performance) | `cyber_suit` (neon stage) | `stage` |

### Palette
- **Cyan:** states and nodes.
- **Purple:** unexplored routes.
- **Hot pink:** actions and choices.
- **Gold:** reward.
- **Lime:** value and the "good" side of the heatmap.
- **Electric blue:** the policy arrows and the Bellman board.
- **Red:** used only for the failed door and the dip (−1 reward), and kept brief.

## 2. Educational content (accuracy checked)

| Concept | On screen | Exact meaning kept |
|---|---|---|
| Agent / environment loop | ring board: `Agent →action aₜ→ Environment → reward rₜ₊₁, next state sₜ₊₁ → Agent` | the reward and the next state come **from the environment**, after the action |
| Policy | arrows painted on every floor node; caption `policy π(a｜s): the rule for picking an action in each state` | the policy is a mapping from state to action (or action probabilities) |
| Return | reward orbs dropping into a running sum: `G = r₁ + γr₂ + γ²r₃ + …`; caption "the goal: maximize the sum of rewards" | the objective is the **expected discounted return**, not the immediate reward |
| Gamma | the same +10 reward shown 0, 1, 2 and 3 steps away, shrinking and dimming: 10 → 9 → 8.1 → 7.29 (`γ = 0.9`) | discounting multiplies by γ once per step of delay |
| Value function | the walkway floor becomes a heatmap (lime = high, purple = low) computed by **real value iteration** on the set's grid | `V(s)` = expected return from state s (following the policy) |
| Q value | a holo card with one row per action at the members' node: `Q(s, ←) 2.1, Q(s, →) 8.2, Q(s, ↑) 4.0` | `Q(s,a)` = expected return after taking a in s, then following the policy |
| Bellman equation | the board: `Q(s,a) = r + γ · maxₐ′ Q(s′,a′)` with the worked numbers `1 + 0.9 × 8 = 8.2`; the members point to **r** (here) and **max Q(s′)** (the best next action, one node ahead) | the Q-learning / optimality target; it is an expectation over next states in general (footnote on the board: "in expectation") |
| ε-greedy | a counter: 9 of 10 steps take the argmax route (gold), 1 of 10 is random (pink dice); `ε = 0.1` | with probability ε a random action, otherwise the greedy action under the current Q |
| Delayed reward | rooftop board: route A `+1 now → G = 1`; route B `−1 now, 0, +10 → G = −1 + 0.9·0 + 0.81·10 = 7.1` | the lower immediate reward wins on discounted return |

All numbers are computed in code (an `rlmath.js` gridworld and value iteration), not typed by hand. The board text is checked
against the formulas above in review.

## 3. Choreography vocabulary (concept-driven)

| Motif | Move | Used at |
|---|---|---|
| EXPLOIT | straight, confident forward reach, a step on the beat, a palm pushing toward the camera | "Exploit만 하면", YUL's lines |
| EXPLORE | searching side gestures: hand shading the eyes, then branching arms (one up-left, one down-right), a direction change every 2 counts | "Explore, explore" |
| REWARD | both hands pulling light inward to the chest (gold particles follow the hands) | every reward hit |
| STATE / ACTION | pause on count 1 (freeze, look), decide on 2 (a head turn), move on 3–4 (a step and a point) | Verse lines 1–2 |
| DELAYED REWARD | a small step back (a setback, counts 1–2), then a bigger forward lunge (counts 3–8) | final hook 1–2 |
| EPSILON | three hold formation; one breaks out for 4 counts, returns | Verse line 9 (YUL) |
| RETURN | the four in a line, rolling arm wave from left to right (adding up), ending in a joined high pose | "리턴을 끝까지 키워" |

8-count phrases (one 8-count = 3.34 s), aligned to downbeats:
- **Hook:** 4 eight-counts from 0.81, with a pickup on "Explore" at 0.36.
- **Verse:** 6 eight-counts from 13.89.
- **Final hook:** 4 eight-counts from 33.51.
- **Tail:** from 46.6.

The verse is acting-heavy: dance phrases sit on the drop (13.89–17.16) and the hits (26.96–33.51). In between, the members walk,
point, sit and react.

## 4. Camera rules for this song
- **Shot mix:** at least 55% bust/waist (CU, MCU, MED, TWO); full/wide only for formations, footwork, branching route
  layouts and the vault scale.
- **Low angles:** none near performers (Q1); finalizer el ≥ 6° on every non-face shot.
- **Teaching shots:** TEACH framing, with the idol on one third and the board on the other.
- **Shorts:** recomposed portrait framing, faces large; not a crop of the landscape.

## 5. Timestamped storyboard

Times are seconds. **Shot types:**
- CU: face close-up
- MCU: bust
- MED: waist
- FULL: full body
- WIDE: environment
- TWO: two-shot
- OTS: over-the-shoulder
- TEACH: idol + board

### HOOK: "leaving the known road" (0.00–13.89, casual, night city)

| # | Time | Lyric | Shot | Scene / action | Props, environment, FX | Acting / choreo |
|---|---|---|---|---|---|---|
| RL-01 | 0.00–2.44 | "Explore, explore," | WIDE crane-down → FULL | **Station of routes.** A circular glass platform above the night city; one **gold lane** (the known road) runs straight ahead, five dim purple branches fan out. The four stand on the gold lane, backs half to camera. | gold lane pulses on each beat; small "+1" coins float along it; city lights below | stillness; on "explore" (0.36, 0.98) BOMI turns her head toward a purple branch |
| RL-02 | 2.44–4.09 | "아는 길을 벗어나" | MCU BOMI → pan to the branch | BOMI's face lit gold on one side, purple on the other; she looks at the unknown route | branch flickers awake under her gaze | small smile, a breath in; EXPLORE gesture (hand shading the eyes) |
| RL-03 | 4.09–5.74 | "Exploit만 하면" | MED YUL (front, slightly low-eye-level) | YUL steps forward on the gold lane, sure of himself | each step drops a "+1" coin into a small counter at his feet (1, 2, 3) | EXPLOIT: straight forward reach, palm out |
| RL-04 | 5.74–7.36 | "더 큰 reward는 못 찾아" | TWO SEOL + YUL, OTS from SEOL | SEOL watches the counter stop at a low number; behind the purple fog a much larger gold glow is barely visible | a distant vault glow (the final reward, foreshadowed) | SEOL tilts her head, a quiet "hmm"; YUL glances back |
| RL-05 | 7.36–9.01 | "Trial and error," | FULL tracking | **Corridor of doors.** BOMI runs into a branching corridor (three doors); she opens the left one: red flash, `−1`, she stumbles back | door frame glitch, red particles, a short camera shake | BOMI's fall is a soft sit-down on the floor (no hard fall); hands up, embarrassed laugh |
| RL-06 | 9.01–10.61 | "틀려도 다시" | MCU HAEON → TWO BOMI + HAEON | HAEON reaches down and pulls BOMI up; a **checkpoint ring** lights under their feet ("retry from checkpoint") | checkpoint ring (cyan), soft respawn shimmer | warm eye contact; HAEON nods "again" |
| RL-07 | 10.61–12.28 | "강화학습," | WIDE (build enters) | All four regroup at the corridor mouth, now facing the open branches together | routes light up one by one (cyan → pink), particle swell with the hats | EXPLORE 8-count in unison: branching arms, direction change every 2 counts |
| RL-08 | 12.28–13.89 | "리턴을 끝까지 키워" | MED group, push-in | a giant **score meter** rises behind them, showing `RETURN` | meter fills from 0 to a first notch, gold | RETURN wave left to right, ending in a joined pose on 13.4; instrumental gap (12.3–13.5) = a held breath before the drop |

### VERSE: "learning the city" (13.89–33.51, academy, holographic lesson)

| # | Time | Lyric | Shot | Scene / action | Props, environment, FX | Acting / choreo |
|---|---|---|---|---|---|---|
| RL-09 | 13.89–15.53 | "에이전트는 state를 보고 action을 골라" | FULL → MED (drop) | **Lesson grid.** The city floor becomes a lit grid of state nodes; each member stands on a node; outfit cut to academy on the drop | state nodes (cyan hexes) with a label above each member: `s₁…s₄`; three action arrows (pink) appear around each | STATE/ACTION: freeze on 1, head turn on 2, step and point on 3–4; YUL and HAEON in front, BOMI and SEOL behind, then swap |
| RL-10 | 15.53–17.16 | "환경은 reward와 다음 state를 돌려줘" | TEACH SEOL (board right) | SEOL beside the **loop board**: Agent → action → Environment → reward + next state → Agent | loop arrows animate in order; when SEOL's action arrow fires, gold reward drops and the next node lights | SEOL traces the loop with her hand; REWARD pull-in on "reward" |
| RL-11 | 17.16–18.79 | "상태마다 행동을 고르는 규칙, 그게 policy" | WIDE top-down 60° → MED HAEON | the **policy map**: every node on the floor grows a blue arrow; HAEON walks across, following the arrows | blue arrows (policy π(a｜s)), caption | HAEON walks the arrows like stepping stones (footwork shot), then turns and points down at one |
| RL-12 | 18.79–20.43 | "목표는 보상의 합, 리턴을 최대로" | MCU BOMI → board insert | BOMI catches reward orbs that drop into a **running sum** `G = r₁ + γr₂ + …`; the score meter climbs | orbs fall into a glass tube; numbers add | BOMI counts on her fingers, delighted; REWARD pull-in |
| RL-13 | 20.43–22.06 | "감마는 할인율, 먼 보상일수록 작게" | TEACH YUL (board left), slow dolly | YUL faces a row of the **same +10 reward** placed 0, 1, 2, 3 steps away; they shrink and dim: 10, 9, 8.1, 7.29, `γ = 0.9` | a receding line of gold orbs on the walkway, each with its discounted value | YUL flicks each orb with a finger as it dims; cool half-smile |
| RL-14 | 22.06–23.71 | (cont.) "가치 함수는 이 상태가" | WIDE high (no low angle) → FULL | the **value floor**: the whole walkway grid turns into a heatmap (lime high near the vault, purple low near the failed door), from real value iteration | heatmap tiles ripple outward from the vault; numbers on tiles | the four step onto bright tiles and look around, reading the floor |
| RL-15 | 23.71–25.33 | "얼마나 좋은지" | MCU SEOL | SEOL kneels and touches a bright lime tile; its value number glows | tile under her hand brightens | quiet realization; she looks up toward the vault |
| RL-16 | 25.33–26.96 | "큐는 이 상태에서 이 행동의 가치" | MED group seated (low end drops out) | **Rest on the stairs.** The four sit on glowing steps at the edge of the grid; YUL holds a **Q card**, one row per action: `Q(s,←) 2.1`, `Q(s,→) 8.2`, `Q(s,↑) 4.0` | the holo card; the argmax row glows gold | a breather: BOMI leans on SEOL's shoulder, HAEON reads over YUL's shoulder, YUL taps the best row |
| RL-17 | 26.96–28.61 | "보상 더하기 감마 곱하기 다음 최대 큐," | TEACH HAEON + BOMI (two at the board) | the **Bellman board**: `Q(s,a) = r + γ · max Q(s′,a′)`; BOMI points at **r = 1** on her own node, HAEON points ahead to the next node's best arrow **max Q(s′) = 8** | the terms light up as they are pointed at; the next node glows ahead | big hit: both jump up from the stairs on 26.96 and point on the beat |
| RL-18 | 28.61–30.23 | "벨만 방정식" | MCU YUL → board insert: `1 + 0.9 × 8 = 8.2` | the result drops into the Q card's row, which updates (backup) | the 8.2 slides back along the route to the current node (a backup arrow, electric blue) | YUL: a confident nod, the smirk; the four strike the Bellman pose (one arm back, one forward) |
| RL-19 | 30.23–31.86 | "엡실론만큼은 랜덤으로," | WIDE → FULL YUL | **ε crossroads.** Four routes; three members take the gold (argmax) route in formation. A pink dice flips; YUL breaks formation into a random purple branch | ε counter `ε = 0.1`: 9 gold ticks, 1 pink dice | EPSILON: three hold formation, YUL breaks out for 4 counts |
| RL-20 | 31.86–33.51 | "explore와 exploit 사이" | MED YUL, reveal | YUL's random branch reveals a **hidden gold route** under the floor; the heatmap updates and the policy arrow on that node flips toward it | hidden route lights up; value tiles re-color | YUL turns back to the others, beckons; SEOL and BOMI exchange a surprised look |

### FINAL HOOK: "the delayed reward" (33.51–47.52, stage outfits, rooftop → vault)

| # | Time | Lyric | Shot | Scene / action | Props, environment, FX | Acting / choreo |
|---|---|---|---|---|---|---|
| RL-21 | 32.96–33.51 | "늦게…" (pickup) | CU SEOL (academy) | SEOL looks toward the vault glow, decides | last academy frame; light swells | a breath, resolve |
| RL-22 | 33.51–35.16 | "늦게 오는 reward, 그래도 난 가" | WIDE rooftop (cut: stage outfits) | **Neon rooftop high walkway** over Reward City, the giant **score meter** behind; a small gold "+1" glows on the left fork; the right fork leads into the dark | city panorama, the vault light far away | the four walk past the +1 (DELAYED REWARD: small step back, then a big forward lunge) |
| RL-23 | 35.16–36.78 | (cont.) | TWO SEOL + YUL, waist | the rooftop board: route A `+1 → G = 1`, route B `−1, 0, +10 → G = 7.1` | the board pinned to the meter | SEOL points at B, YUL nods: they choose together |
| RL-24 | 36.78–38.41 | "지금의 손해가" | FULL → MCU BOMI | the setback: the meter **dips** (−1, red flash) and BOMI stumbles on the dark route | red dip on the meter; wind gust | BOMI catches herself on one knee |
| RL-25 | 38.41–40.03 | "내일의 return" | TWO BOMI + HAEON | HAEON pulls BOMI up again (the callback to RL-06); behind them the meter starts to climb past where it was | gold rush up the meter | the smile this time is confident; hands stay joined for a beat |
| RL-26 | 40.03–41.68 | "Explore, explore," | WIDE group, tracking | **Reward Vault**: a giant gold vault door at the end of the route rotates open | vault rings unlock one by one on the beats; light floods out | EXPLORE 8-count at full energy, four in a diamond |
| RL-27 | 41.68–43.31 | "두려워도 다시" | MED 4-shot, push-in | inside the vault: a treasure space of gold reward particles rising around them | particles swirl into the meter: it maxes out | REWARD pull-in, all four, chest-level, then open arms |
| RL-28 | 43.31–44.93 | "강화학습," | CU sequence: BOMI → HAEON → SEOL → YUL (0.4 s each, on the beat) | face beats: each member's signature expression (bright, warm, calm-proud, smirk) | fireworks begin over the city | facial acting only |
| RL-29 | 44.93–46.60 | "리턴을 끝까지 키워" | WIDE crane-up (high, never low) | the four on the vault balcony; **fireworks** fill the sky in the palette colours; the score meter reads `RETURN ↑` | large-scale fireworks, city lights pulsing | RETURN wave → joined high pose on the final word |
| RL-30 | 46.60–47.52 | (tail) | MCU group → fade | the four turn to each other and laugh; the gold lane from the opening is visible far below, tiny | fade to the night sky | the end |

### Shot-size count (v1 plan)
- **Bust/waist (CU, MCU, MED, TWO, TEACH):** 19 of 30 shots, about 63%.
- **Full/wide:** 11 of 30, used for the station, corridor run, policy walk, value floor, ε crossroads, rooftop and vault.

## 6. Environment notes (sets, in `props_rl.js`)
- **Station of routes:** circular glass platform, a gold lane, five purple branches, coins.
- **Corridor of doors:** three door frames with glitch and checkpoint ring.
- **Lesson grid:** a 6×5 node grid on the walkway with policy arrows, heatmap tiles, state labels and stairs on one edge.
  The same space is used for the lesson boards (loop, return tube, gamma row, Q card, Bellman board).
- **ε crossroads:** four routes with a hidden route revealed under the floor.
- **Rooftop walkway:** a narrow neon bridge, the score meter (tall glass tube with gold fill) and a city skyline backdrop.
- **Reward Vault:** a gold ring door that rotates open, a treasure particle field and fireworks.

## 7. Risks and checks before final
- **Seated pose (RL-16):** uses choreo `seg.sit`. Check skirts with the coverage scan; the academy skirt has opaque tights.
- **Coverage scan:** run the four-member scan over 0–47.5 s with `--debugShorts`. No low angles.
- **Board text:** every formula and number is checked frame by frame against Section 2.
- **Faces:** HAEON/YUL v3 in an MV render for the first time; recheck the YUL face band noted in IMPLEMENTATION_STATUS.
- **Performance:** four members with three outfits each means 12 loaded VRMs. Check memory and render speed on the L40S.

## 8. As implemented in v1 (deviations from the storyboard above)
- RL-02: BOMI points at the unknown branch instead of shading her eyes (the shading hand covered her face in the MCU).
- RL-05/06: BOMI stumbles back from the −1 door and stays standing (no sit-down on the floor: the casual dress has no tights); HAEON takes her hand inside the checkpoint ring.
- RL-14/15: the value board is shown in RL-15 (TEACH SEOL) rather than over the wide value-floor shot; SEOL points at her tile instead of kneeling.
- RL-16: seated on the top step of the grid stairs; camera ¾ high (18°).
- RL-19/20: the ε crossroads use the lesson grid's right edge (the hidden gold route runs under it) instead of a separate set; the ε board runs across RL-19/20.
- RL-24: BOMI recovers standing (stumble + recover) rather than on one knee.
- Moves are laid out for one step per beat (the choreo engine's `goto`), so distances are shorter than the prose suggests.
