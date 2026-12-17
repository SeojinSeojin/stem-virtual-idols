# UP & DOWN (삼각함수): direction, storyboard and lyric timing

Song `songs/04-sincos/` (audio untouched: 37.36 s, 48 kHz, 152 BPM, beat 0.395 s, bar 1.58 s). SEOL + BOMI duo.
Generator: `src/storyboard/sincos.py` → `songs/04-sincos/storyboard.json`. Renderer: `src/web/src/props_trig.js` (sets, hero triangle, 3D math tiles), `hud_trig.js` (math typesetter, cards, boards), new moves in `choreo.js`. Math validation: `src/storyboard/check_sincos_math.py` (51/51 pass; report `output/04-sincos/math_checklist.md`).

## 1. Treatment

One right triangle is the whole video. θ always sits at the bottom-left corner and the right angle at the bottom-right, so 높이 (opposite) and 밑변 (adjacent) never swap roles. With 빗변 = 1 the height *is* sin θ and the base *is* cos θ, so:
- tan = sin/cos is the slope of the hypotenuse.
- sin² + cos² = 1 is Pythagoras on the same triangle.
- Sweeping θ toward 90° makes the height rise and the base shrink. That is the hook: **사인은 up, 코사인은 down.**

**Ownership (colour-coded everywhere):**

| | BOMI | SEOL | Duet | |
|---|---|---|---|---|
| Owns | sine | cosine | tangent | |
| Side | 높이 | 밑변 | | 빗변 |
| Colour | rose #ff8fbf | sky blue #7cc4ff | gold #ffd77a | white |
| Gesture | UP (bright, playful) | DOWN (cool, precise) | | |

**Signature routine `updown8`, mirrored between the two members:**
1. Index finger up by the shoulder.
2. Rise up and out: UP.
3. Palm down at the chest.
4. Press down with a knee dip: DOWN.
5–6. Both arms form one diagonal, then the diagonal flips (the slope, tan).
7. Hands make a small triangle.
8. Cute point by the cheek.

**Other gesture vocabulary:**
- `trace`: a pointing hand follows a triangle side.
- `angleArm`: the arm is the hypotenuse at 30°/45°/60°.
- `count`: 1-2-3 fingers at rising heights for sin, 3-2-1 falling for cos.
- `sinUp` / `cosDown`: the final payoff.
- V-sign = "÷ 2".
- Layered hands: numerator high, denominator low.

## 2. Measured timeline (audio analysis: `songs/04-sincos/events.json`)

| Time (s) | Section | Visual answer |
|---|---|---|
| 0–11.6 | Sparse hook (no kick) | Calm definitions on the night-blue crystal stage |
| 11.6–12.9 | Hat build | Recap card plus the first updown8 |
| 13.2 | Kick enters (rap) | Cut to the pearl-white memory hall at 12.94; cyber_suit |
| 17.0–18.3 | Thin texture | Hush mood under "거꾸로" |
| 19.6 | Final hook | Cut to the UP & DOWN stage; back to stage_dress |
| 24.8–34.3 | Full energy | Identity, then the sweep |
| 34.4–36.2 | **Full instrumental stop** | "코사인은 down" a cappella on a SEOL close-up, falling blue columns |
| 36.3 / 36.6 / 36.9 | Three stabs | The triangle's 높이, 밑변, 빗변 light one by one; end title held |

## 3. Scene cards

| # | Time (s) | Set | Lyric | Picture | Math on screen |
|---|---|---|---|---|---|
| A | 0–3.28 | tr_crystal | 삼각함수, 사인 코사인 탄젠트 | Wide on the duo flanking the hero triangle as it draws itself, then a waist two-shot. BOMI index up on 사인, SEOL palm down on 코사인, both make a triangle on 탄젠트 | Title "UP & DOWN / 삼각함수"; the sin/cos/tan words and their sides light as each is sung |
| B | 3.28–6.30 | tr_crystal | 사인은 빗변 분의 높이 | BOMI close-up, then a medium shot as she traces 높이 bottom to top | Card sin θ = 높이/빗변 (denominator appears first, as sung) |
| C | 6.30–9.02 | tr_crystal | 코사인은 빗변 분의 밑변 | SEOL close-up, then a medium shot as she traces 밑변 | Card cos θ = 밑변/빗변 |
| D | 9.02–12.94 | tr_crystal | 탄젠트는 밑변 분의 높이 | SEOL close-up presenting 밑변, BOMI close-up presenting 높이, wide updown8 on the build | Card tan θ = 높이/밑변, then the three-definition recap |
| E1 | 12.94–14.66 | tr_hall | 삼십, 사십오, 육십 도 | Wide; both arms (the hypotenuse) at 30°, 45°, 60° | Three right-triangle portals light |
| E2 | 14.66–16.68 | tr_hall | 사인은 루트 일, 루트 이, 루트 삼 | BOMI close-up counting 1-2-3 at rising heights | Table sin row √1 √2 √3; rose tiles over each portal's height |
| E3 | 16.68–18.08 | tr_hall | 코사인은 그 순서를 거꾸로 | SEOL close-up counting 3-2-1 at falling heights | cos row √3 √2 √1 plus a reversal arrow; blue tiles on the bases |
| E4 | 18.08–19.58 | tr_hall | 각각 이로 나눠, that's the rule | Two-shot; V-signs on "이로", point to the lens on "that's the rule" | "/2" drops under every root; tiles become √k/2 |
| F1 | 19.58–22.16 | tr_stage | 사인 나누기 코사인은 탄젠트 | Wide, then a waist two-shot; full updown8 with rising rose and falling blue columns | tan θ = sin θ / cos θ (= 높이/밑변, 빗변 cancels) |
| F2 | 22.16–25.38 | tr_stage | 삼분의 루트 삼, 일, 루트 삼 | BOMI close-up (three fingers), then a wide as the giant triangle steps 30° → 45° → 60° | tan values √3/3, 1, √3 |
| G | 25.38–31.44 | tr_stage | 사인 제곱 더하기 코사인 제곱은 일 | BOMI teaches beside the board; SEOL close-up on the held "코사인"; BOMI close-up; wide as the floor ring closes on "일"; both show "1" | Board with a live θ sweep (sin² + cos² = 1.000); card sin²θ + cos²θ = 1 |
| H1 | 31.44–34.2 | tr_stage | 예각에선 사인은 up | Two-shot, then BOMI's sinUp with the camera rising | Graph sin ↑ while the hero triangle sweeps 8° → 82° |
| H2 | 34.2–36.22 | tr_stage | 코사인은 down | SEOL close-up a cappella; her hand presses down, then her eyes return to the lens | Graph cos ↓ |
| H3 | 36.22–end | tr_stage | (stabs) | Final pose: BOMI up, SEOL down | The three sides light on the three stabs; end title held |

**Wardrobe:**
- stage_dress, the sparkling pastel dresses (BOMI rose/cream, SEOL cobalt/sky). This covers the light blue / white / silver / pink brief.
- cyber_suit for the rap hall from 12.94.
- stage_dress again from 19.58.
- Two changes in total, each on a set-change cut.

**Shot mix** (time share, printed by the generator): close-ups 39.7%, bust/waist 28.8%, full-body duo 25.6%, teaching board 5.9%. Math cards also overlay most shots, so the formulas are on screen for about 85% of the song.

**Rules applied:**
- A presenter is visible with every card.
- Cards and the identity board are large and centred, above the subtitle band, and may cover the members (owner 2026-12-16; *superseded: cards beside faces, never over them*).
- Subtitles write numbers and math terms as notation (30°, √3, sin, ²; owner 2026-12-16); the rest of the lyric is verbatim, English below.
- No mirror floor: the planar Reflector showed the underside of skirts in the Q1 scan, so every trig set uses a dark glossy floor instead.
- Body shots are at el ≥ 6° (most are 8–14°).

## 4. Lyric timing (forced alignment, `songs/04-sincos/alignment.json`; 12/12 lines pass QC)

| # | start–end (s) | lyric (verbatim) | English | word onsets |
|---|---|---|---|---|
| 0 | 0.34–3.23 | 삼각함수, 사인 코사인 탄젠트 | Trig functions: sine, cosine, tangent | 삼각함수 0.34, 사인 1.32, 코사인 1.76, 탄젠트 2.42 |
| 1 | 3.28–6.25 | 사인은 빗변 분의 높이 | Sine is the height over the hypotenuse | 사인은 3.28, 빗변 4.08, 분의 4.74, 높이 5.06 |
| 2 | 6.30–8.97 | 코사인은 빗변 분의 밑변 | Cosine is the base over the hypotenuse | 코사인은 6.30, 빗변 7.54, 분의 8.00, 밑변 8.36 |
| 3 | 9.02–12.89 | 탄젠트는 밑변 분의 높이 | Tangent is the height over the base | 탄젠트는 9.02, 밑변 9.84, 분의 10.76, 높이 11.32 |
| 4 | 12.94–14.61 | 삼십, 사십오, 육십 도 | Thirty, forty-five, sixty degrees | 삼십 12.94, 사십오 13.56, 육십 13.98, 도 14.28 |
| 5 | 14.66–16.63 | 사인은 루트 일, 루트 이, 루트 삼 | Sine goes root one, root two, root three | 사인은 14.66, 루트 15.18, 일 15.42, 루트 15.84, 이 16.00, 루트 16.28, 삼 16.38 |
| 6 | 16.68–18.03 | 코사인은 그 순서를 거꾸로 | Cosine runs that order in reverse | 코사인은 16.68, 그 17.08, 순서를 17.14, 거꾸로 17.64 |
| 7 | 18.08–19.53 | 각각 이로 나눠, that's the rule | Divide each one by two, that's the rule | 각각 18.08, 이로 18.28, 나눠 18.46, that's 18.86, the 19.06, rule 19.14 |
| 8 | 19.58–22.11 | 사인 나누기 코사인은 탄젠트 | Sine divided by cosine is tangent | 사인 19.58, 나누기 20.02, 코사인은 20.34, 탄젠트 21.22 |
| 9 | 22.16–25.33 | 삼분의 루트 삼, 일, 루트 삼 | Root three over three, one, root three | 삼분의 22.16, 루트 22.80, 삼 23.30, 일 23.82, 루트 24.22, 삼 24.58 |
| 10 | 25.38–31.39 | 사인 제곱 더하기 코사인 제곱은 일 | Sine squared plus cosine squared is one | 사인 25.38, 제곱 26.00, 더하기 26.86, 코사인 27.58, 제곱은 29.14, 일 30.50 |
| 11 | 31.44–36.42 | 예각에선 사인은 up, 코사인은 down | In acute angles, sine goes up and cosine goes down | 예각에선 31.44, 사인은 32.26, up 33.34, 코사인은 34.20, down 35.38 |

Line 11's display is held to 36.15 s (`alignment_overrides.json`) because "down" is sustained a cappella. Whisper's free transcription misheard line 9's "루트 삼" as "루트 4"; the alignment uses the true lyric (lyrics.txt, identical to the MP3's embedded lyrics).

## 5. Shot list (generated)

| t0–t1 | set | kind | camera | subtitle |
|---|---|---|---|---|
| 0.00–1.76 | tr_crystal | full | group:1.35 az 0 el 12 d 8.2 | bl |
| 1.76–3.28 | tr_crystal | med | [0.0, 1.2, 0.0] az 0 el 7 d 5.2 | bc |
| 3.28–4.62 | tr_crystal | cu | bomi:head az -18 el 3 d 1.15 | br |
| 4.62–6.30 | tr_crystal | med | [0.6, 1.35, 0.0] az -8 el 6 d 4.6 | br |
| 6.30–7.54 | tr_crystal | cu | seol:head az 18 el 3 d 1.15 | bl |
| 7.54–9.02 | tr_crystal | med | [-0.6, 1.3, 0.0] az 8 el 6 d 4.6 | bl |
| 9.02–10.12 | tr_crystal | cu | seol:head az 14 el 3 d 1.3 | bl |
| 10.12–11.60 | tr_crystal | cu | bomi:head az -16 el 3 d 1.3 | bl |
| 11.60–12.94 | tr_crystal | full | group:1.2 az 0 el 10 d 7.6 | bc |
| 12.94–14.66 | tr_hall | full | [0.15, 1.45, -0.6] az 0 el 8 d 8.0 | bl |
| 14.66–16.68 | tr_hall | cu | bomi:head az 10 el 3 d 1.35 | bl |
| 16.68–18.08 | tr_hall | cu | seol:head az -12 el 3 d 1.35 | bl |
| 18.08–19.58 | tr_hall | med | group:1.25 az 0 el 6 d 3.3 | bc |
| 19.58–20.34 | tr_stage | full | group:1.3 az 0 el 10 d 11.0 | bl |
| 20.34–22.16 | tr_stage | med | group:1.25 az -12 el 10 d 2.15 | bc |
| 22.16–23.62 | tr_stage | cu | bomi:head az -16 el 3 d 1.15 | bl |
| 23.62–25.38 | tr_stage | full | [-0.6, 2.2, -2.0] az 8 el 10 d 11.5 | bc |
| 25.38–27.58 | tr_stage | teach | bomi:chest az 8 el 6 d 2.7 | br |
| 27.58–29.14 | tr_stage | cu | seol:head az 14 el 3 d 1.25 | bl |
| 29.14–30.36 | tr_stage | cu | bomi:head az -14 el 3 d 1.25 | bl |
| 30.36–31.44 | tr_stage | full | group:1.2 az 0 el 14 d 7.0 | bc |
| 31.44–32.26 | tr_stage | med | group:1.25 az 0 el 8 d 3.4 | bc |
| 32.26–34.20 | tr_stage | med | bomi:chest az -14 el 6 d 2.3 | br |
| 34.20–36.22 | tr_stage | cu | seol:face az 14 el 7 d 1.1 | bl |
| 36.22–37.36 | tr_stage | full | group:1.2 az 0 el 8 d 5.6 | bc |

## 6. Math accuracy checklist (summary; full list in `output/04-sincos/math_checklist.md`)

- [x] Definitions: sin = 높이/빗변, cos = 밑변/빗변, tan = 높이/밑변. Korean "A 분의 B" means B/A, and the cards reveal the denominator first, as sung.
- [x] Special angles:
  - sin 30°/45°/60° = √1/2, √2/2, √3/2.
  - cos is the same values reversed.
  - tan = √3/3, 1, √3.
  - Every tile is placed on the correct portal, and the finger counts match the columns.
- [x] tan θ = sin θ / cos θ for every θ, including the three special angles. The 빗변 cancels, which gives 높이/밑변.
- [x] sin²θ + cos²θ = 1. The board's live numbers are computed for the whole-degree θ it displays. A rounding bug that showed θ = 48° beside the values for 47.7° was caught and fixed by this check.
- [x] For 0° < θ < 90°, sin strictly increases and cos strictly decreases. The sweep stays at 8°–82°, and the graph spans 0°–90°.
- [x] Deliberate notation: √1/2 (= 1/2) matches the √1-√2-√3 memory pattern sung in the lyric; √3/3 is the rationalised 1/√3 ("삼분의 루트 삼").

## 7. Deliverables

| Deliverable | Path (under `output/04-sincos/`) |
|---|---|
| Horizontal MV (3840×2160) | `full.mp4` |
| Vertical MV (2160×3840) | `vertical.mp4` |
| Subtitles | `subtitles-ko.srt`, `subtitles-en.srt`, `subtitles.ass` (from `src/captions/build.py`) |
| Thumbnails | `thumbnails/thumb_{1,2,3}.jpg` (1280×720, from 4K stills) |
| Promo stills | `promo/duo_*.jpg`, `promo/concept_*.jpg` |
| Storyboard / lyric timing | this document plus `songs/04-sincos/storyboard.json` |
| Math checklist | `math_checklist.md` |
