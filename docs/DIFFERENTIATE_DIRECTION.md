# Differentiate Me (미분계수): direction, storyboard and lyric timing

Song `songs/04-differenciate` (60.0 s, 89.1 BPM; original `미분계수.mp3` kept byte-identical as `audio.mp3`). Cast: SEOL + BOMI only, latest approved looks; `stage_dress` and the `academy` school uniform (owner v2). Generator: `src/storyboard/deriv.py`; renderer: `src/web/src/props_deriv.js` (world `deriv`), `hud_deriv.js` (cards), duet moves in `choreo.js`.
Owner brief 2026-12-16 ("STEM POP — DIFFERENTIATE ME"): teach the derivative while showing an intimate, soft, increasingly romantic duet (subtle, never explicit).

**Owner notes v2 (2026-12-16, mid-production; all implemented, rendered and inspected):**

| note | where | how |
|---|---|---|
| "더 romantic한 분위기" | everywhere | warmer glow and more petals/motes in every mood; letterboxed a cappella holds; fingers almost touch on the stairs (40.54 "거리") |
| "기울기" → arms held diagonally | 7.88 (hook), 43.90 (final hook) | `slope` move: both arms on one 45° line (slope tan 45° = 1 = f′(0)); at 43.90 their inner hands join and the line runs along the gold tangent beam. "기울기는 영" (36.86): both hands held level (slope 0) |
| 곱의 미분: fast front/back cuts | 26.68–30.26 | a cut on every 앞 (front close-up) and 뒤 (camera behind them, az 180): 27.38 / 28.20 / 29.16 / 29.60 |
| chain rule: back hug, "inside the function" | 30.26–33.88 | BOMI (outer f) back-hugs SEOL (inner g), arms around her waist, cheek at her shoulder (`hug` + `held` moves); f(g(x)) card |
| standing on the function, the hand line's slope changing as they close in | 41.26–45.10 | walkable ridge y = 0.63·f((x − 0.3)/1.4) on the final stage; SEOL at P, BOMI walks up from Q; the light line between their hands is the secant (its slope is 0.45 × the true secant slope, 0.066 → 0.422 → 0.450, checked), and the card shows the true number; hands join at 43.90 |
| big blackboard explanation in the final instrumental | 52.45–60 | sunset classroom; the real chalkboard writes the one-page summary line by line (definition, 순간의 변화율 = 접선의 기울기, power, product, chain, f′(c) = 0) with the secant → tangent graph; vertical adds the same summary as a large top card |
| more varied sets, school uniform a few times | 16.28–19.96, 52.45–60 | new `dv_class` set (sunset classroom with a live chalkboard); `academy` uniform (opaque tights) for the classroom lesson, the stairs and hall (16.28–37.38) and the outro |
| winks, shyness, flirting in face-to-face close-ups | 45.10–48.30, end | SEOL `flirt` → `wink` → shy look-away; BOMI `flutter` → `flirt` → `winkL` → `giggle`; BOMI winks to the lens at the end. New clean wink: one eye on its own Close shape with its smile arc removed (PRODUCTION_BIBLE supersession log) |

**Owner notes round 2 (2026-12-16/17; implemented, rendered and inspected):**

| note | where | how |
|---|---|---|
| line 15: no back-of-head shot; faces together, looking at each other | 48.64–52.45 | new setup with BOMI screen-right: BOMI three-quarter to the lens (head only partly turned; in full profile her bob hides her face), SEOL in profile; reverse close-ups on both faces |
| "differenciate me" look: closer and closer, as if about to kiss | 48.64–52.45 | three steps closer (±0.29 → ±0.235 → ±0.19 m, lean 0.6 → 1.15), held a breath apart in the a cappella stop while the camera creeps in |
| at the very end, faces close as if to kiss | 57.4–60 (classroom) | they turn to each other, both hands, faces almost touching; BOMI glances to the lens with a wink at 59.0 |
| opening on graph paper with x and y axes | 0–16.28 | new `dv_paper` set: cream graph paper (10 cm / 50 cm / 1 m grid) on the floor and a tall back wall, ink axes with arrows, ticks, numbers, y = f(x) drawn on the wall |
| line 14: lying on the graph paper, looking at each other, reaching to hold hands | 45.10–48.64 | new lie pose (character.js: the pose is solved standing, then laid on the back about the root; spring gravity follows the body so the skirt stays along the legs, hair falls toward the floor), `lieReach` move; top-down shots with a slow roll, face-level close-ups for the winks (camera roll ±90°); fingertips meet on "순간까지" across the paper's y axis |
| average-rate board: darker, too short to read | 16.28–19.96 | darker board; one board for the whole beat, 평균 변화율 = Δy/Δx = (f(b) − f(a))/(b − a) written at 16.4 and held 3.5 s |
| shadow on BOMI's face in the hug; hold closer and tighter; nuzzle / stroke | 30.26–33.88 | BOMI moved beside SEOL (cheek to cheek, out of the line where SEOL's head shadowed her face), tighter arms; `nuzzle` (BOMI's cheek rubs against SEOL's) and `stroke` (SEOL strokes BOMI's arm around her waist and leans into her) |
| final "할선에서 접선으로": background too bright | 41.26–45.10 | `dv_ridge` mood (darker sky, low glow and bloom, stronger key and rim), tangent beam ends at 45.1, smaller corner card |

Q1 for the lying pose: the camera floor clamp still applies near a lying performer except on the head side of her chest (face-level close-ups only, never from the feet end); per-frame scans of 45.0–52.5: 0 frames in both aspects.

## 1. Treatment

**Core metaphor: as the two points get closer, the hidden slope is revealed; as the math becomes more precise, the girls become emotionally closer.**

- One curve for the whole video: f(x) = −x³/3 + x + 1, f′(x) = 1 − x². SEOL is P = (0, f(0)) (sky blue #8fd0ff), BOMI is Q = (−Δx, f(−Δx)) (rose #ff9ccb), always screen-left of SEOL, and climbs the curve toward her. Secant slope (f(0) − f(−Δx))/Δx = 1 − Δx²/3 → 1 = f′(0); the tangent is gold #ffd77a. Δx mint, Δy peach. In the rules montage f is rose (BOMI) and g blue (SEOL).
- Relationship arc, matched to the math: glances across a distance (hook) → separated on either end of the secant (average rate) → BOMI climbs the stairs toward SEOL as Δx shrinks, their fingertips touch on "미분계수" (the derivative appears exactly when the distance closes) → shoulder to shoulder, watching each other more than the boards (rules) → eye contact in the a cappella "기울기는 영" → final hook: SEOL comes down the stairs and takes BOMI's hand, the secant locks into the tangent on "기울기", both hands held, faces close → hand in hand under the tangent beam, a look to the lens.
- Acting: SEOL averts her eyes first in the hook and looks back on "순간까지"; BOMI smiles, hesitates (hand to her heart) and leans in. In the final hook SEOL no longer looks away. Faces: `bashful`, `tender`, `longing`, `breath`, `flutter` (new in face.js) plus the library.
- Stairs (Stairway of Slope): the staircase profile is itself a slope (the glowing `stairline` runs through the nosings). BOMI below looking up, SEOL above looking down. The two stand one step apart for the touch and the hand-hold: adjacent treads (0.46 m) left their hands no room except against each other's bodies, which read wrongly.
- **Card placement decision.** Unlike the UP & DOWN study-first exception (PRODUCTION_BIBLE §18), this brief puts facial acting first, so cards are large but sit **beside** faces on close-ups and are centred only on graph or explanation shots (avg, final). Every formula stays on screen at least a full lyric line.
- Wardrobe (owner v2): `stage_dress` for the hook, garden, ridge and face-to-face (BOMI rose/cream, SEOL cobalt/sky/periwinkle; knee length); `academy` uniform 16.28–37.38 and 52.45–end (changes on cuts at 16.28, 37.38, 52.45). Both Q1 verified.

## 2. Measured timeline (`songs/04-differenciate/events.json`)

| time | event |
|---|---|
| 0.00–2.10 | soft instrumental pickup |
| 2.12–16.02 | hook (sparse); 13.0–15.6 low end drops under "Differentiate me" (hush) |
| 16.28–36.20 | verse (melodic rap) |
| **36.20–37.35** | **full instrumental stop**: "기울기는 영" a cappella (slope-0 freeze) |
| 37.38 | final hook enters, fuller than the first |
| **50.75–52.45** | **second full stop**: the last "변화율" held a cappella |
| 52.50–59.75 | instrumental outro, decays to near silence; file ends 60.0 |

## 3. Scene cards

| # | time | set | beat | math on screen |
|---|---|---|---|---|
| A | 0–16.28 | Giant Graph Paper (owner round 2; was the twilight terrace) | ECU/CU glances, wide with a member under each point, BOMI steps closer, SEOL looks away and back, hand to heart in the hush | two points + secant over them; cards `reveal` (Δx → 0: 할선 → 접선), `inst` (f′(a) = 순간의 변화율) |
| B | 16.28–19.96 | Sunset Classroom (uniform) | BOMI shows Δy (hands stacked), SEOL Δx (hands apart) in front of the chalkboard | the board writes `ratio` then `avg` ((f(b) − f(a))/(b − a)); HUD cards only in vertical |
| C/D | 19.96–24.92 | Stairway of Slope | BOMI climbs toward SEOL; SEOL steps down; fingertips touch on "미분계수" (light thread, spark) | `limit` live readout Δx → 0, slope → 1, then f′(a) = lim Δy/Δx, "미분계수" |
| E | 24.92–33.88 | Glass Calculus Hall | shoulder to shoulder; product rule cut front/back on 앞/뒤 with a hand brush; chain rule back hug | `power` ((xⁿ)′ = n xⁿ⁻¹, (x³)′ = 3x²), `product` (f/g panels join on "더하기"), `chain` (nested frames outer/inner) |
| E2 | 33.88–37.38 | Limit Garden | BOMI turns to SEOL; the a cappella stop is a letterboxed two-shot, both hands held level (slope 0) | horizontal tangent at the interior max; `ext` (f′(c) = 0) |
| F | 37.38–41.26 | Stairway of Slope | SEOL comes down; their fingers almost touch on "거리" | stairline, light thread |
| F2 | 41.26–52.45 | Final Tangent Stage | ridge walk: BOMI walks up the curve to SEOL, hands reaching, the hand line steepening; joined-hands slope pose on "기울기"; face-to-face close-ups with winks, flirting, shyness; still in the second stop | hero secant rotates into the tangent as Q merges into P at "기울기" (43.90); `sectan` (할선 기울기 → 접선 기울기 f′(0) = 1); tangent beam |
| G | 52.45–60.0 | Sunset Classroom (uniform) | hand in hand watching the board fill; close two-shot, BOMI winks to the lens; end title; fade from 59.45 | chalkboard summary (6 lines + graph) |

## 4. Lyric timing (`songs/04-differenciate/alignment.json`; 16/16 lines, 0 flagged)

| id | start–end | lyric (display) |
|---|---|---|
| 0 | 2.12–5.04 | 가까이, 가까이, 두 점의 거리 |
| 1 | 5.26–8.68 | 좁혀 가면 드러나는 순간의 기울기 |
| 2 | 9.06–12.24 | 변화하는 너의 그 순간까지 |
| 3 | 12.60–16.02 | Differentiate me, 순간의 변화율 |
| 4 | 16.28–18.36 | Δy ÷ Δx |
| 5 | 18.36–19.88 | 두 점 사이 평균 변화율 |
| 6 | 19.96–21.80 | Δx가 0에 다가갈 때 |
| 7 | 21.92–23.56 | 그 비율의 극한, 미분계수 (touch at 미분계수 23.06) |
| 8 | 23.94–26.52 | xⁿ은 n × xⁿ⁻¹ |
| 9 | 26.68–30.22 | 곱의 미분, 앞 미분 뒤 + 앞 뒤 미분 (join at 더하기 28.38) |
| 10 | 30.26–33.82 | Chain rule, 겉의 미분 × 속의 미분 |
| 11 | 33.88–37.24 (shown to 37.36) | 미분 가능한 내부 극값, 기울기는 0 |
| 12 | 37.40–41.24 | 가까이, 가까이, 두 점의 거리 (hand-hold at 거리 40.54) |
| 13 | 41.26–44.74 | 할선에서 접선으로 바뀌는 기울기 (merge at 기울기 43.90) |
| 14 | 45.10–48.30 | 변화하는 너의 그 순간까지 |
| 15 | 48.64–52.00 (shown to 52.40) | Differentiate me, 순간의 변화율 |

## 5. Shot list

45 shots (`songs/04-differenciate/storyboard.json`). Share of the running time: close-ups and extreme close-ups 43.9%, bust 4.8%, paired medium 34.5%, full/environment/graph 16.8% (brief target 45 / 25 / 20 / 10: the owner's v2 scenes (hug, ridge walk, front/back cuts, blackboard) are two-shots or wides by nature, so pair and full rose at the expense of bust). Head shots at eye level or slightly above; body shots el ≥ 4°; on the stairs the camera floor clamp lifts the camera near the upper girl, which becomes the motivated "looking down at BOMI" angle. No shake beyond the library's breathing amount, no hyperactive dance: weight shifts, steps on the beat, gestures.

## 6. Math checklist (full list: `output/04-differenciate/math_checklist.md`, `src/storyboard/check_deriv_math.py`)

28/28 pass, including the body-drawn slopes (45° arms = slope 1 = f′(0); level hands = slope 0 = f′(1); ridge hand line steepens monotonically to 0.45 × f′(0)), and: f′ = 1 − x²; secant slope 1 − Δx²/3 and its limit 1 = f′(0); every printed limit-card pair (Δx = 0.01 … 1.60) satisfies the formula for the printed Δx (a rounding mismatch, 0.181 vs 0.178 at Δx 1.57, was found and fixed in hud_deriv.js); critical points ±1, max at 1 interior and differentiable; power, product and chain rules (sympy, symbolic f and g); the closing definition; subtitle notation (xⁿ⁻¹ means exponent n − 1).

## 7. Deliverables

Landscape master 3840×2160 (`scripts/render_full.sh 04-differenciate`), full vertical 2160×3840 plus three shorts (`scripts/render_shorts.sh 04-differenciate`, `highlights.json`), subtitles-ko/en SRT, thumbnails, promo stills (staircase intimacy, hand-holding, secant → tangent, close-up eye contact), Q1 coverage scans in both aspects, contact sheets. Status: docs/IMPLEMENTATION_STATUS.md.
