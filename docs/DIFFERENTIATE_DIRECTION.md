# Differentiate Me (미분계수): direction, storyboard and lyric timing

Song `songs/04-differenciate` (60.0 s, 89.1 BPM; original `미분계수.mp3` kept byte-identical as `audio.mp3`). Cast: SEOL + BOMI only, latest approved looks, one outfit (`stage_dress`). Generator: `src/storyboard/deriv.py`; renderer: `src/web/src/props_deriv.js` (world `deriv`), `hud_deriv.js` (cards), duet moves in `choreo.js`.
Owner brief 2026-12-16 ("STEM POP — DIFFERENTIATE ME"): teach the derivative while showing an intimate, soft, increasingly romantic duet (subtle, never explicit).

## 1. Treatment

**Core metaphor: as the two points get closer, the hidden slope is revealed; as the math becomes more precise, the girls become emotionally closer.**

- One curve for the whole video: f(x) = −x³/3 + x + 1, f′(x) = 1 − x². SEOL is P = (0, f(0)) (sky blue #8fd0ff), BOMI is Q = (−Δx, f(−Δx)) (rose #ff9ccb), always screen-left of SEOL, and climbs the curve toward her. Secant slope (f(0) − f(−Δx))/Δx = 1 − Δx²/3 → 1 = f′(0); the tangent is gold #ffd77a. Δx mint, Δy peach. In the rules montage f is rose (BOMI) and g blue (SEOL).
- Relationship arc, matched to the math: glances across a distance (hook) → separated on either end of the secant (average rate) → BOMI climbs the stairs toward SEOL as Δx shrinks, their fingertips touch on "미분계수" (the derivative appears exactly when the distance closes) → shoulder to shoulder, watching each other more than the boards (rules) → eye contact in the a cappella "기울기는 영" → final hook: SEOL comes down the stairs and takes BOMI's hand, the secant locks into the tangent on "기울기", both hands held, faces close → hand in hand under the tangent beam, a look to the lens.
- Acting: SEOL averts her eyes first in the hook and looks back on "순간까지"; BOMI smiles, hesitates (hand to her heart) and leans in. In the final hook SEOL no longer looks away. Faces: `bashful`, `tender`, `longing`, `breath`, `flutter` (new in face.js) plus the library.
- Stairs (Stairway of Slope): the staircase profile is itself a slope (the glowing `stairline` runs through the nosings). BOMI below looking up, SEOL above looking down. The two stand one step apart for the touch and the hand-hold: adjacent treads (0.46 m) left their hands no room except against each other's bodies, which read wrongly.
- **Card placement decision.** Unlike the UP & DOWN study-first exception (PRODUCTION_BIBLE §18), this brief puts facial acting first, so cards are large but sit **beside** faces on close-ups and are centred only on graph or explanation shots (avg, final). Every formula stays on screen at least a full lyric line.
- Wardrobe: `stage_dress` throughout (BOMI rose/cream, SEOL cobalt/sky/periwinkle; white, blush, powder blue and silver as briefed; knee length; Q1 verified). No outfit change, so nothing competes with the relationship.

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
| A | 0–16.28 | Twilight Graph Terrace | ECU/CU glances, wide with a member under each point, BOMI steps closer, SEOL looks away and back, hand to heart in the hush | two points + secant over them; cards `reveal` (Δx → 0: 할선 → 접선), `inst` (f′(a) = 순간의 변화율) |
| B | 16.28–19.96 | Limit Garden | BOMI shows Δy (hands stacked), SEOL Δx (hands apart); apart, looking at each other across the secant | rise/run legs; `ratio`, `avg` ((f(b) − f(a))/(b − a)) |
| C/D | 19.96–24.92 | Stairway of Slope | BOMI climbs toward SEOL; SEOL steps down; fingertips touch on "미분계수" (light thread, spark) | `limit` live readout Δx → 0, slope → 1, then f′(a) = lim Δy/Δx, "미분계수" |
| E | 24.92–33.88 | Glass Calculus Hall | shoulder to shoulder; one gestures, the other watches her | `power` ((xⁿ)′ = n xⁿ⁻¹, (x³)′ = 3x²), `product` (f/g panels join on "더하기"), `chain` (nested frames outer/inner) |
| E2 | 33.88–37.38 | Limit Garden | BOMI turns to SEOL; the a cappella stop is a still two-shot of eye contact | horizontal tangent at the interior max; `ext` (f′(c) = 0) |
| F | 37.38–41.26 | Stairway of Slope | SEOL comes down two steps and takes BOMI's hand | stairline |
| F2 | 41.26–52.45 | Final Tangent Stage | hand in hand under the curve, BOMI turns to SEOL; they face each other holding both hands, faces close; still in the second stop | hero secant rotates into the tangent as Q merges into P at "기울기" (43.90); `sectan` (할선 기울기 → 접선 기울기 f′(0) = 1); tangent beam |
| G | 52.45–60.0 | Final Tangent Stage | wide hand in hand, look at each other, then to the lens; end title; fade from 59.45 | `final` f′(a) = lim_{h→0} (f(a+h) − f(a))/h = 순간의 변화율 |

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

41 shots (`songs/04-differenciate/storyboard.json`). Share of the running time: close-ups and extreme close-ups 45.5%, bust 11.7%, paired medium 29.7%, full/environment/graph 13.2% (brief target 45 / 25 / 20 / 10: the paired-medium share is higher because the intimate two-shots carry the story and most of them are framed chest-up). Head shots at eye level or slightly above; body shots el ≥ 4°; on the stairs the camera floor clamp lifts the camera near the upper girl, which becomes the motivated "looking down at BOMI" angle. No shake beyond the library's breathing amount, no hyperactive dance: weight shifts, steps on the beat, gestures.

## 6. Math checklist (full list: `output/04-differenciate/math_checklist.md`, `src/storyboard/check_deriv_math.py`)

25/25 pass, including: f′ = 1 − x²; secant slope 1 − Δx²/3 and its limit 1 = f′(0); every printed limit-card pair (Δx = 0.01 … 1.60) satisfies the formula for the printed Δx (a rounding mismatch, 0.181 vs 0.178 at Δx 1.57, was found and fixed in hud_deriv.js); critical points ±1, max at 1 interior and differentiable; power, product and chain rules (sympy, symbolic f and g); the closing definition; subtitle notation (xⁿ⁻¹ means exponent n − 1).

## 7. Deliverables

Landscape master 3840×2160 (`scripts/render_full.sh 04-differenciate`), full vertical 2160×3840 plus three shorts (`scripts/render_shorts.sh 04-differenciate`, `highlights.json`), subtitles-ko/en SRT, thumbnails, promo stills (staircase intimacy, hand-holding, secant → tangent, close-up eye contact), Q1 coverage scans in both aspects, contact sheets. Status: docs/IMPLEMENTATION_STATUS.md.
