# Gradient Descent: Song Direction and Storyboard (song 00-GradientDescent)

Status: **storyboard v1 (2026-12-02), pending owner review.** Implementation and renders are tracked in
`docs/IMPLEMENTATION_STATUS.md`. Creative rules: `docs/PRODUCTION_BIBLE.md`; acceptance: `docs/QUALITY_STANDARDS.md`.

## 0. Inputs and the naming discrepancy (resolved)

| Item | Value |
|---|---|
| Audio | `songs/00-GradientDescent/audio.mp3`, sha256 `371356e2…063c`, 55.94 s, Suno tag title **"경사하강법"** (Gradient Descent), created 2026-12-02T05:57:32Z |
| Lyrics | `songs/00-GradientDescent/lyrics.txt`, identical to the MP3's embedded lyrics: gradient descent, learning rate, SGD, momentum, AdaGrad, RMSProp, Adam |
| Naming | The upload arrived as `songs/00-linearregression/`. Its audio hash is byte-identical to this file, and its title tag and lyrics are about **gradient descent**. **No Linear Regression song exists** in the project, the releases or the manifest. The owner renamed the folder (commit 467c577); the private backup holds the same bytes as `song-inputs-new/00-GradientDescent.*`. If a Linear Regression song is wanted, its audio and lyrics still need to be supplied; these lyrics are not substituted for it. |
| Tempo | 152 BPM (beat 0.395 s, bar 1.58 s), downbeats from 0.81 s (phase confirmed by the 13.56 / 26.31 / 42.19 entrances) |
| Alignment | Whisper large-v3 forced alignment on the Demucs vocal stem, 18/18 lines pass QC (confidence 0.44–0.94), consistent with the free transcription. Lines 6–8 are fast; word times inside them are approximate (±0.3 s) |
| Voice | pYIN median F0 365 Hz (hook), 295 Hz (verse), 349 Hz (final hook), 0 % below 165 Hz |
| Original audio | never modified |

## 1. Treatment

1. **Premise.** *The Valley of Learning.* BOMI wakes in a small, shallow hollow where the ground is flat in every
   direction: the gradient is zero and it *feels* like the end. SEOL, on a ridge, sees a much deeper valley far
   away. Together they cross an enormous magical landscape, which **is** the loss landscape, learning each
   optimizer as a way of travelling. **Conflict:** comfort in a shallow minimum vs. the courage to climb a little to
   go deeper.
2. **Motif prop: the glowing parameter ball** (champagne gold). *Beginning:* it rests motionless in the shallow
   hollow. *Development:* it hops downhill one step per beat (gradient descent), overshoots (large α), zigzags (SGD),
   becomes the giant momentum sphere, and is guided by Adam's merged light. *Payoff:* the whole landscape lights
   up from the deep valley outward; the ball's journey is drawn as a golden trail seen from the summit stage.
3. **Sets.**
   | Set | Role | Look |
   |---|---|---|
   | Shallow hollow | the false end | small grassy basin, a still puddle that reflects a *much larger* mountain range, flowers, low dusk sun |
   | Ridge and the great valley | the call to go deeper | wind on a grass ridge, sunset orange behind, a vast emerald valley glowing deep blue in the distance |
   | Loss atlas | gradient descent lesson | a huge 3D terrain with champagne-gold contour lines, a transparent board on a viewing platform, the gold ball and a magenta gradient arrow |
   | Staircase of strides | learning rate | giant floating stone steps over the valley at sunset; coral light on the landing |
   | Winding highlands | SGD, momentum, AdaGrad, RMSProp | winding paths across hills, a slope with a shallow basin, parallel lanes with illuminated footprints, a trail of fading gradient marks |
   | Confluence | Adam | darkness at the instrumental stop; two luminous streams (gold and teal) merge into one guiding light |
   | Summit stage | final hook | elevated round stage on a peak overlooking the valleys; the whole landscape illuminates; fireworks |
4. **Signature hook: "Descent 8"** (2 bars). *1:* look down at the slope, hand at brow. *2:* point down the slope
   (the direction of −∇L). *3–4:* two travelling steps diagonally downhill, arms gliding down. *5:* body roll from chest
   to knees (descent). *6:* rise, arms open. *7:* hands draw a circle (a globe). *8:* push the globe up and out to the
   lens ("go global"). Accents on beats 1, 5 and 8.
5. **Member roles.** **BOMI**: warm, impulsive, brave; takes the big leaps (overshoot), gets surprised, laughs at
   herself. **SEOL**: calm, perceptive, the one who sees further; tiny careful steps, explains at the board. They
   pull each other along: SEOL reaches down to BOMI in the opening; BOMI drags SEOL up the final ridge.
6. **Concept map.** Section 4.
7. **Timeline.** Sections 2 and 3.
8. **Key images.** *Opening:* BOMI alone in a flat hollow; the puddle reflects mountains that aren't there. *First
   reveal:* "go global": the vast valley lights up from the ridge. *Contrast:* the 24.71–26.31 silence of the
   learning-rate comedy; the 39.03–40.61 total stop of Adam's merge. *Climax:* summit-stage fireworks over the
   illuminated landscape. *Ending:* the two on the summit looking down at the tiny hollow where it began.

## 2. Musical event timeline (`events.json`, measured)

| t (s) | Event | Response |
|---|---|---|
| 0.00–7.24 | sparse intro hook | the hollow, close and quiet |
| 7.24–12.01 | build (bass thickens) | the climb out of the hollow |
| 11.20 | cymbal fill | arms open on "global", valley lights up |
| 12.78–13.56 | **stop** | the ball in SEOL's palm, hold |
| 13.56 | **drop** (verse) | loss atlas, costume change to school uniform |
| 24.71–26.31 | **breakdown** (bass/drums out) | learning-rate comedy in near silence |
| 26.31 | beat returns | SGD walk begins |
| 35.85 | swell | the RMSProp trail flares |
| 39.03–40.61 | **full stop** | Adam's merge in darkness |
| 40.61–42.19 | riser | the merged light races ahead |
| 42.19 | **final drop** | summit stage, costume change to stage dress |
| 50.11–53.27 | climax | landscape illumination + fireworks |
| 53.27 | band out | ending close-up and pullback |

## 3. Storyboard (scene cards)

Costume keys: `casual`, `academy` (school uniform), `stage_dress`. All carry opaque coverage (Q1). Line numbers refer to `alignment.json`.

### GD-01: Flat ground · 0.00–2.14
| Field | Content |
|---|---|
| Timestamp | 0.00–2.14 |
| Lyrics | (line 0) "기울기가 0이래도…" |
| Musical event | intro hook, first downbeat 0.81, vocal from 0.66 |
| Scene | BOMI sits in a small, shallow hollow. The ground is flat. A little gradient compass at her feet has a drooping needle that reads **∇L = 0**. She pats the grass and looks left and right, confused |
| Environment | shallow hollow at dusk: grass, wildflowers, a still puddle |
| Characters | BOMI |
| Costume | casual |
| Props | gradient compass, puddle |
| Acting | puzzled head tilt, "is this it?" pout, glances around (eyes lead the head) |
| Choreography | seated acting |
| Camera | 0.00 fade in on a three-quarter close-up (eye level), 1.34 cut to a high wide (el 35°) showing the hollow's small size |
| Lighting | sunset-orange rim, emerald bounce from the grass, soft coral key |
| Effects | slow drifting pollen, fireflies |
| Education | **zero gradient**: a stationary point, where no direction looks downhill locally |
| Transition | BOMI looks up the slope: eyeline cut |

### GD-02: The one who sees further · 2.14–3.76
| Field | Content |
|---|---|
| Timestamp | 2.14–3.76 |
| Lyrics | (line 0) "…여긴 끝이 아냐" |
| Musical event | downbeat 2.44 |
| Scene | SEOL stands on a higher ridge, wind in her ponytail, and notices a much deeper valley in the distance, glowing deep blue |
| Environment | ridge, sunset behind, the great valley beyond |
| Characters | SEOL |
| Costume | casual |
| Props | — |
| Acting | eyes narrow then widen; a small certain smile |
| Choreography | turn of the head and shoulders toward the far valley (whole-body turn) |
| Camera | 2.14 waist shot, 3/4 front (SEOL), 3.0 over-the-shoulder (from the side, not behind: az 120°) revealing the far valley |
| Lighting | strong sunset rim, deep blue valley glow |
| Effects | light breeze particles across the ridge |
| Education | a lower region exists elsewhere: zero gradient ≠ global minimum |
| Transition | cut to the puddle |

### GD-03: The puddle · 3.76–6.76
| Field | Content |
|---|---|
| Timestamp | 3.76–6.76 |
| Lyrics | (line 1) "얕은 웅덩이에 내 이름 묻지 마" |
| Musical event | sparse groove |
| Scene | Close on the small puddle: its surface reflects not the hollow but a *vast* mountain landscape. BOMI leans over it, sees the reflection, and her eyes widen. SEOL's hand reaches into frame from above; on "묻지 마" (5.78) BOMI takes it and stands up |
| Environment | hollow, puddle reflection |
| Characters | both |
| Costume | casual |
| Props | puddle (magical reflection), SEOL's hand |
| Acting | BOMI: wonder, then determination; SEOL: warm encouraging smile |
| Choreography | BOMI rise from sitting (anticipation dip, weight over feet, stand) on 5.64 downbeat |
| Camera | 3.76 top-down puddle insert (no performer below the lens: the camera looks down at the water beside BOMI), 4.6 BOMI bust reflected-light close-up, 5.64 medium two-shot of the handhold |
| Lighting | reflection glow lights BOMI's face from below-front gently; sunset rim |
| Effects | ripples spread from her fingertip; flowers bloom where she stands |
| Education | a shallow puddle is a **local minimum**: low compared with its neighbours, high compared with the valley |
| Transition | continuous into the climb |

### GD-04: Climb out · 6.76–9.74
| Field | Content |
|---|---|
| Timestamp | 6.76–9.74 |
| Lyrics | (line 2) "한 번 더 오를게, 더 깊이 가려고" |
| Musical event | build starts 7.24 |
| Scene | Hand in hand they climb out of the hollow, *uphill*, toward the ridge. The loss readout above the hollow rises slightly as they climb (honest: leaving a basin costs loss first) |
| Environment | hollow slope → ridge |
| Characters | both |
| Costume | casual |
| Props | small loss readout (illustrative) |
| Acting | BOMI determined, SEOL encouraging; a playful tug |
| Choreography | walk uphill (stride 0.35, terrain-following feet), 2 steps per bar |
| Camera | side tracking full-body (world-fixed so the climb visibly travels), el 10° |
| Lighting | sun brightening as they rise |
| Effects | footstep glows on the grass |
| Education | foreshadows the final hook: going up temporarily can lead to a lower place |
| Transition | they crest the ridge on 9.74 |

### GD-05: Go global · 9.74–12.78
| Field | Content |
|---|---|
| Timestamp | 9.74–12.78 |
| Lyrics | (line 3) "경사하강법, go global" |
| Musical event | build, cymbal fill 11.20 |
| Scene | On the ridge, the first Descent 8. On "go global" (11.26) both throw their arms wide; the far valley lights up in gold contour lines |
| Environment | ridge over the great valley |
| Characters | both |
| Costume | casual |
| Props | — |
| Acting | joyful, confident; eye contact on counts 7–8 |
| Choreography | Descent 8 counts 1–8 from 10.40 (downbeat) to 13.2; count 8 globe-push on 12.6 |
| Camera | 9.74 front full-body (el 10°), 11.2 crane up and back over their shoulders to reveal the valley |
| Lighting | sunset gold, valley lines igniting |
| Effects | contour lines ignite outward from the valley floor |
| Education | (title idea) "global": a lower region beyond the local one |
| Transition | stop at 12.78 |

### GD-06: The parameter · 12.78–13.56
| Field | Content |
|---|---|
| Timestamp | 12.78–13.56 |
| Lyrics | — (gap) |
| Musical event | **stop** (half bar) |
| Scene | A glowing gold ball rests in SEOL's palm; she looks at it, then at the lens |
| Environment | ridge, dimmed |
| Characters | SEOL |
| Costume | casual |
| Props | the parameter ball θ |
| Acting | a held breath, a knowing look |
| Choreography | freeze, palm up |
| Camera | close-up (ball and face), still |
| Lighting | dimmed, only the ball glow |
| Effects | particles nearly stop |
| Education | the ball = the current parameter θ |
| Transition | flash on 13.56 |

### GD-07: The loss atlas · 13.56–16.24
| Field | Content |
|---|---|
| Timestamp | 13.56–16.24 |
| Lyrics | (line 4) "경사하강법, 로스를 줄이는 반복" |
| Musical event | **drop** 13.56 |
| Scene | A vast three-dimensional loss landscape with glowing contour lines. The ball hops downhill, one step per beat, leaving gold rings; a loss readout ticks down. The girls watch from the edge, then walk beside the path |
| Environment | loss atlas (terrain, contours, axes θ₁, θ₂, loss) |
| Characters | both |
| Costume | **academy** (change on the 13.56 cut) |
| Props | ball, step rings, loss readout |
| Acting | BOMI counts the hops with a nodding head; SEOL calm, pointing to each step |
| Choreography | hit (count 1), groove with a down-step on each count 1 and 5 |
| Camera | 13.56 high wide (el 35°) over the terrain, 15.19 waist two-shot at the edge |
| Lighting | emerald and deep blue terrain, champagne contours |
| Effects | step rings on each hop; flowers bloom along the path |
| Education | GD repeats one rule many times; loss decreases on this illustrative surface |
| Transition | pan to the transparent board |

### GD-08: Uphill direction · 16.24–19.20
| Field | Content |
|---|---|
| Timestamp | 16.24–19.20 |
| Lyrics | (line 5) "미분으로 구한 기울기는 오르막 방향" |
| Musical event | groove |
| Scene | At the ball a magenta arrow appears: the gradient ∇L, pointing **uphill**. SEOL traces it on the transparent board (partial derivatives ∂L/∂θ₁, ∂L/∂θ₂); BOMI follows the arrow with her body, leaning uphill |
| Environment | board on the viewing platform, terrain behind |
| Characters | SEOL presenter, BOMI demonstrating |
| Costume | academy |
| Props | board panel `gdRule` (gradient phase), 3D arrow |
| Acting | SEOL precise; BOMI curious, then "ohh" understanding |
| Choreography | SEOL `teach`; BOMI points uphill along the arrow |
| Camera | teacher layout on SEOL; 18.37 medium on BOMI pointing uphill with the arrow in frame |
| Lighting | cool board glow |
| Effects | the arrow pulses on the beat |
| Education | the gradient points in the direction of steepest **increase** |
| Transition | BOMI turns around |

### GD-09: One step the other way · 19.20–22.76
| Field | Content |
|---|---|
| Timestamp | 19.20–22.76 |
| Lyrics | (line 6) "그 반대로 한 걸음, 세타 빼기 알파 곱하기 그래디언트" |
| Musical event | groove |
| Scene | BOMI turns her back on the arrow and takes one deliberate step downhill; the ball moves one step along −∇L. SEOL points at each term of θₜ₊₁ = θₜ − α∇L(θₜ) as it is sung (θ, −, α, ×, ∇L) |
| Environment | board + terrain |
| Characters | both (SEOL at the equation, BOMI demonstrating) |
| Costume | academy |
| Props | board panel `gdRule` (update phase), ball |
| Acting | BOMI proud of her one step; SEOL's approving nod |
| Choreography | BOMI: turn (whole body), one big step down on 19.95 downbeat; SEOL `teach` |
| Camera | 19.20 teacher layout (SEOL + equation), 20.75 side full shot of BOMI's step with the ball |
| Lighting | gold highlight on each term |
| Effects | term highlight follows the words; the ball hop leaves a gold ring |
| Education | update rule **θₜ₊₁ = θₜ − α∇L(θₜ)**; gradient (magenta) and update (gold) visually distinct |
| Transition | the terrain steps rise into a staircase |

### GD-10: Alpha is the stride · 22.76–24.71
| Field | Content |
|---|---|
| Timestamp | 22.76–24.71 |
| Lyrics | (line 7) "알파는 보폭, 러닝 레이트" + (line 8 starts 24.56) |
| Musical event | groove, last bar before the breakdown |
| Scene | An enormous floating staircase at sunset. "α" is written on the stride between the girls' feet. BOMI winds up for a big step |
| Environment | staircase of strides |
| Characters | both |
| Costume | academy |
| Props | α marker |
| Acting | BOMI cocky "watch this"; SEOL skeptical eyebrow |
| Choreography | 4 counts of groove, BOMI anticipation crouch |
| Camera | side full-body (to show stride length), el 10° |
| Lighting | coral and sunset orange |
| Effects | footstep glows |
| Education | α (learning rate) = step size |
| Transition | the leap |

### GD-11: Too big, too small, just right · 24.71–26.31
| Field | Content |
|---|---|
| Timestamp | 24.71–26.31 |
| Lyrics | (line 8) "크면 발산, 작으면 수렴이 느려" |
| Musical event | **breakdown**: bass and drums out |
| Scene | In the near-silence: BOMI's huge leap overshoots the landing and wobbles (24.6–25.0); SEOL takes tiny, tiny steps and barely moves (25.06–25.8). They exchange a look. Then both take a medium step together, in rhythm, as the beat returns |
| Environment | staircase; a small inset board `gdLr` on the right |
| Characters | both |
| Costume | academy |
| Props | board panel `gdLr` (three iterate plots) |
| Acting | BOMI "whoa" recovery, flustered laugh; SEOL deadpan tiny steps; mutual look; shared grin |
| Choreography | `leap` → `wobble` (BOMI); `tiptoe` (SEOL); matched medium step on 26.0 |
| Camera | side wide holding both (the staircase scale is the joke), cut to a two-shot for the look (25.8) |
| Lighting | dimmed during the breakdown, lifts at 26.31 |
| Effects | red ripples at the overshoot, tiny blue ripples for the small steps, gold for the good step |
| Education | on L(θ) = θ² the iterates are θ ← (1 − 2α)θ. α = 1.05 diverges (|1 − 2α| = 1.1 > 1), α = 0.02 crawls (×0.96 per step), α = 0.3 converges steadily (×0.4). Thresholds hold for this function only; there is no universal best α |
| Transition | beat returns: walking off the staircase into the highlands |

### GD-12: Mini-batches · 26.31–28.34
| Field | Content |
|---|---|
| Timestamp | 26.31–28.34 |
| Lyrics | (line 9) "SGD는 미니배치로, 흔들려도 빠르게" |
| Musical event | beat returns 26.31 |
| Scene | The girls carry small sample cards (a mini-batch of 4 data points each) across a winding landscape. Their path zigzags. Aerial view: the noisy trajectory still trends toward the lower region |
| Environment | winding highlands |
| Characters | both |
| Costume | academy |
| Props | mini-batch cards |
| Acting | brisk, cheerful; BOMI swerves, SEOL steadies |
| Choreography | zigzag walk (direction change every 2 beats) |
| Camera | 26.31 waist two-shot walking, 27.1 drone aerial (el 60°) with the zigzag trail drawn on the ground |
| Lighting | late afternoon gold |
| Effects | zigzag trail of footprints; cards flutter |
| Education | **SGD** uses a gradient estimate from a random mini-batch: noisy but cheap. Panel `sgd`: full-batch path vs mini-batch path on the same contours (seeded noise, computed) |
| Transition | the path leads to a slope with a giant sphere |

### GD-13: Momentum · 28.34–32.36
| Field | Content |
|---|---|
| Timestamp | 28.34–32.36 |
| Lyrics | (line 10) "모멘텀은 지난 속도를 더해 웅덩이를 넘어" |
| Musical event | groove |
| Scene | A giant glowing sphere sits on a slope. The girls push it together; it rolls, gaining speed (velocity arrows stack each step), rolls through a shallow basin without stopping and over its rim ("웅덩이를 넘어", 30.38–31.34). BOMI is surprised by how fast it goes; SEOL laughs |
| Environment | highlands slope with a shallow basin |
| Characters | both |
| Costume | academy |
| Props | momentum sphere, velocity arrows; panel `momentum` |
| Acting | effort (pushing, weight forward), then surprise and laughter |
| Choreography | push (lean, legs driving, 2 bars), then run 3 steps after it, stop |
| Camera | 28.34 three-quarter full on the push, 30.29 side tracking with the sphere through the basin, 31.6 two-shot reaction |
| Lighting | warm coral |
| Effects | velocity arrows grow; grass bends in the sphere's wake |
| Education | **Momentum**: v ← βv − α∇L, θ ← θ + v. Accumulated velocity *can* carry past a shallow basin; it is not guaranteed and can also overshoot |
| Transition | the sphere rolls off; three parallel lanes appear |

### GD-14: AdaGrad lanes · 32.36–35.02
| Field | Content |
|---|---|
| Timestamp | 32.36–35.02 |
| Lyrics | (line 11) "아다그라드는 많이 움직인 파라미터일수록 보폭을 줄여" |
| Musical event | groove |
| Scene | Three parallel lit lanes θ₁, θ₂, θ₃. BOMI walks the busy lane (large, frequent gradients): her glowing footprints shrink step by step. SEOL walks a quiet lane: her footprints stay large |
| Environment | highlands, parallel lanes |
| Characters | both |
| Costume | academy |
| Props | footprints sized by the effective step; panel `adagrad` |
| Acting | BOMI notices her steps getting smaller, puzzled pout; SEOL explains with a palm |
| Choreography | walk forward in parallel lanes, side by side |
| Camera | front three-quarter high (el 30°) so the footprint sizes read, then teacher layout on SEOL |
| Lighting | teal and gold |
| Effects | footprint size = α/√(G + ε), computed |
| Education | **AdaGrad**: G accumulates squared gradients per parameter; parameters with large/frequent gradients get smaller steps. G never forgets, so steps can become very small |
| Transition | BOMI looks back at her trail |

### GD-15: RMSProp memory · 35.02–38.44
| Field | Content |
|---|---|
| Timestamp | 35.02–38.44 |
| Lyrics | (line 12) "알엠에스프롭은 최근 기울기만 기억해" |
| Musical event | swell 35.85 |
| Scene | Behind them a trail of glowing gradient marks: the newest are bright, older ones fade. A meter shows the exponentially weighted average of squared gradients |
| Environment | highlands at dusk |
| Characters | both |
| Costume | academy |
| Props | fading trail marks; panel `rmsprop` |
| Acting | SEOL looks back over her shoulder (motivated), a soft nostalgic smile; BOMI catches up |
| Choreography | walk, over-the-shoulder look-back (whole-body turn), continue |
| Camera | 35.02 front waist shot with the trail behind, 36.64 teacher layout on BOMI with the meter |
| Lighting | dusk: violet sky, warm path |
| Effects | marks fade with weight ρᵏ (ρ = 0.9) |
| Education | **RMSProp**: s ← ρs + (1 − ρ)g²; step α g/√(s + ε). Old gradients fade exponentially instead of accumulating forever |
| Transition | night falls; the music stops |

### GD-16: Adam, the confluence · 38.44–41.52
| Field | Content |
|---|---|
| Timestamp | 38.44–41.52 |
| Lyrics | (line 13) "아담은 모멘텀 더하기 알엠에스프롭" |
| Musical event | **full stop** 39.03–40.61, riser 40.61 |
| Scene | Darkness. BOMI holds a gold stream (momentum: first moment *m*); SEOL holds a teal stream (RMSProp: second moment *v*). On "더하기" (39.84) in the silence, they bring their hands together; the streams merge into one moving light (*m̂ / (√v̂ + ε)*) that races ahead on the riser, lighting a path toward the deep valley |
| Environment | confluence (dark highlands, starlight) |
| Characters | both |
| Costume | academy |
| Props | two light streams, merged light; panel `adam` |
| Acting | stillness, reverence, then wonder as the light takes off |
| Choreography | face each other, palms forward (39.03), hands meet (39.84), both turn and point as the light shoots ahead (40.61) |
| Camera | 38.44 medium two-shot in profile, 39.84 close-up of the hands merging, 40.61 follow the light, then a wide |
| Lighting | near black; only the streams; then the path lights |
| Effects | two ribbon streams, merge glint, speed trail |
| Education | **Adam** = momentum-like first moment + RMSProp-like second moment, with bias correction. Not magic: it rescales each step |
| Transition | flash on the 42.19 drop |

### GD-17: Up is not back · 41.52–44.88
| Field | Content |
|---|---|
| Timestamp | 41.52–44.88 |
| Lyrics | (line 14) "잠깐 높아져도 돼, 이건 후퇴가 아냐" |
| Musical event | **final drop** 42.19 |
| Scene | 41.52 close two-shot looking up at a ridge (still uniform). 42.19 the summit world: the girls in stage dresses; a glowing loss-vs-step trace behind them rises for a moment, then continues down lower than before |
| Environment | summit stage edge, landscape below |
| Characters | both |
| Costume | **stage_dress** (change on the 42.19 cut) |
| Props | loss trace (illustrative) |
| Acting | determined, confident |
| Choreography | 42.19 hit, then a groove with a rising step (count 3) and a dip (count 7) mirroring the trace |
| Camera | 41.52 bust two-shot; 42.19 wide push-in from 12 m; 43.79 waist shot |
| Lighting | sunset to blue hour, gold stage rim |
| Effects | drop burst, rings |
| Education | loss can rise temporarily (noise, momentum, a learning-rate change) on the way to a lower region; illustrative trace, not a guarantee |
| Transition | they turn toward the ridge |

### GD-18: The uphill road · 44.88–48.16
| Field | Content |
|---|---|
| Timestamp | 44.88–48.16 |
| Lyrics | (line 15) "더 깊은 골짜기로 가는 오르막" |
| Musical event | final hook |
| Scene | BOMI pulls SEOL up the last ridge (a role reversal of the opening). As they crest it the camera rises dramatically to reveal the enormous landscape with the deep valley glowing |
| Environment | summit ridge |
| Characters | both |
| Costume | stage_dress |
| Props | — |
| Acting | BOMI cheerful, leading; SEOL laughing |
| Choreography | walk uphill hand in hand, stop on the crest (46.95) and turn to the view |
| Camera | side tracking, then crane up from 2 m to 25 m (el 10° → 45°) |
| Lighting | blue hour; valley lights |
| Effects | the deep valley glow pulses |
| Education | a deeper valley reached by crossing a ridge |
| Transition | match to the hollow from far above |

### GD-19: Not the end · 48.16–51.20
| Field | Content |
|---|---|
| Timestamp | 48.16–51.20 |
| Lyrics | (line 16) "기울기가 0이래도 여긴 끝이 아냐" |
| Musical event | final hook |
| Scene | 48.16 a high wide shot back over the landscape: the tiny shallow hollow from the opening, its puddle a single glint, far above the deep valley floor. 49.32 the girls on the summit stage, the Descent 8 hook |
| Environment | landscape aerial → summit stage |
| Characters | both |
| Costume | stage_dress |
| Props | the opening compass (tiny, glinting) |
| Acting | knowing smiles |
| Choreography | Descent 8 counts 1–8 from 48.53 (downbeat) |
| Camera | 48.16 aerial (performers small but visible at the stage edge), 49.32 front full-body on stage |
| Lighting | landscape lit from below |
| Effects | contour rings ripple outward |
| Education | the same zero gradient seen at scale: a local feature, not the end |
| Transition | climax |

### GD-20: Go global · 51.20–53.27
| Field | Content |
|---|---|
| Timestamp | 51.20–53.27 |
| Lyrics | (line 17) "경사하강법, go global" |
| Musical event | climax (peak 52.49) |
| Scene | The entire landscape illuminates; fireworks over the valleys; the final synchronized choreography on the summit stage, finishing on the globe push |
| Environment | summit stage over the valleys |
| Characters | both |
| Costume | stage_dress |
| Props | fireworks |
| Acting | radiant |
| Choreography | Descent 8 counts 5–8 into a held globe push on 52.49 |
| Camera | 51.20 orbit (waist), 52.49 hero crane up |
| Lighting | gold, coral and emerald fireworks |
| Effects | biggest firework volley; contour wave |
| Education | the illustrative optimization path is drawn in gold across the landscape; tag: "illustrative path, no global guarantee" |
| Transition | band out at 53.27 |

### GD-21: Ending · 53.27–55.92
| Field | Content |
|---|---|
| Timestamp | 53.27–55.92 |
| Lyrics | (line 17 tail) "…global" (to 54.2) |
| Musical event | band out, tail |
| Scene | Ending fairy: a close two-shot smiling at the lens; then a slow pullback over the illuminated landscape; two gold willow fireworks settle |
| Environment | summit stage |
| Characters | both |
| Costume | stage_dress |
| Props | — |
| Acting | gentle bright smiles, head tilt |
| Choreography | settle, heart hands |
| Camera | eye-level close two-shot (53.27), slow pullback (54.4) |
| Lighting | soft, warm |
| Effects | willow fireworks, fade |
| Education | — |
| Transition | fade to black |

## 4. Educational content and accuracy

| Lyric | Concept | Representation | Accuracy note |
|---|---|---|---|
| line 0, 16 | zero gradient | compass needle at 0 in the hollow | a stationary point can be a local minimum, saddle or flat region; **not** necessarily the global minimum |
| line 1 | local minimum | shallow puddle | — |
| line 4 | gradient descent | repeated steps, decreasing loss on an illustrative surface | — |
| line 5 | gradient | magenta arrow uphill | direction of steepest increase |
| line 6 | update rule | θₜ₊₁ = θₜ − α∇L(θₜ) | update (gold) distinct from gradient (magenta) |
| line 7–8 | learning rate | stride; L = θ² triptych | thresholds specific to that function |
| line 9 | SGD | mini-batch cards, noisy path (computed) | noisy estimate; "fast" = cheap steps |
| line 10 | momentum | sphere, velocity accumulation | *can* pass shallow basins; no guarantee |
| line 11 | AdaGrad | per-lane footprints α/√(G+ε) | accumulation never decays |
| line 12 | RMSProp | fading marks, EMA meter | exponential decay ρ = 0.9 |
| line 13 | Adam | merged streams, m̂/(√v̂+ε) | plus bias correction |
| line 14–15 | non-monotone loss | brief rise then lower | illustrative trace |
| line 17 | "go global" | aspiration | **gradient descent does not guarantee a global minimum**; on-screen tag says so |

The landscape is an illustrative 2-parameter loss L(θ₁, θ₂) with a shallow local basin and a deeper global basin
(`hud_gd.js` / `props_gd.js` share the function). Optimizer paths in the panels are computed by running the actual
update rules on that function (seeded noise for SGD).

## 5. Wardrobe

`casual` 0.00–13.56 (explorers) → `academy` 13.56–42.19 (lessons) → `stage_dress` 42.19–end (summit concert).

## 6. Shorts (1080×1920)

| id | window | content |
|---|---|---|
| gd-valley | 0.00–26.31 (26.3 s) | hollow, puddle, go global, update rule, learning-rate comedy |
| gd-optimizers | 26.31–55.92 (29.6 s) | SGD, momentum, AdaGrad, RMSProp, Adam merge, summit finale |

## 7. Renderer mapping

`src/storyboard/gradientdescent.py` → `songs/00-GradientDescent/storyboard.json` (`world: "gradient"`), existing schema
plus the additive tracks `words` (cards, labels) and `gdx` (ball, arrow, lanes, trail, streams, sphere states). New
code: `src/web/src/props_gd.js` (terrain, puddle, staircase, lanes, summit stage), `src/web/src/hud_gd.js` (boards
`gdRule`, `gdLr`, `sgd`, `momentum`, `adagrad`, `rmsprop`, `adam`), terrain ground function for foot contact.

## 8. As implemented (deviations from the scene cards; v1, commit 8d356d2)
The renders follow the scene cards above, except for these changes made after inspecting frames:
- GD-01/02: SEOL is parked off-world until 2.14 s, so the camera floor isn't pushed up by a distant performer. The 1.34 s wide shot moved to a ¾ angle (az 50, el 30) so the seated BOMI isn't framed straight on.
- GD-04 climb (6.76–9.74) and GD-18 (44.88–46.95) were first shot from az 50. After the terrain pass both camera positions ended up inside the hillside, so both are now profile shots on BOMI (`bomi:eyes`, az 70; GD-04 el 12 with stride 0.3, GD-18 el 10 with stride 0.28). Final render: `full_v3.mp4`.
- GD-11: BOMI's overshoot leap has a 1.15 m stride, filmed from el 20 with the subject shifted out from under the `gdLr` board. The "just right" step (25.92–26.31) ends exactly on the cut, and the members hold for 0.3 s before the SGD zigzag.
- Board scenes (25.8, 27.1, 30.29, 31.6, 40.61, 41.52, 43.79): `LEFT()` framing keeps the members out of the right 60% of the frame. In portrait the subjects are centred and lower under the board.
- GD-17 Adam merge: particle and core glow reduced (the first pass washed the frame white). The plain-GD label in the momentum board reads "(stuck in the dip)".
- Finale: the final freeze is a staged two-shot (±0.36 m, yaw ±0.12), and the title card moved to 54.6–55.85 so it no longer covers the faces.
- Accuracy notes shown on screen: "zero gradient ≠ global minimum" (2.14–) and "gradient descent does not guarantee the global minimum; this path is one illustration" (the loss-rises board and the finale tag).
- **Terrain relief (owner feedback: "the slopes don't look high, most of the plane is flat")**: every set now has steep valley walls, hills and mountains (`zoneMask` × `relief` in `props_gd.js`) that ramp in 1.5–2 m outside the members' dancing zones. Inside the zones the heights are unchanged, so the choreography and every camera target stay valid (the regenerated storyboard was byte-identical). Per set:
  - hollow: the land beyond the ridge drops 5.5 m into a deeper valley, and the far valley is now −14 m.
  - highlands: hills up to ~8 m around the trail, which descends ahead.
  - momentum slope: profile 1.4 → 2.5× (the rolling ball follows it).
  - lanes: they run along a valley floor between rising walls.
  - confluence: hills on both sides and a long drop ahead.
  - summit: landscape relief 9 → 13.
  
  The hollow floor stays shallow on purpose: the members climb its wall, and a deeper bowl made the climbing step lift the knees too high.
- GD-18 climb (44.88–46.95): shot in profile on BOMI (`bomi:eyes`, az 70) with a shorter 0.28 m stride. The earlier az-50 camera ended up inside the hillside, and a front view showed the knee lift.

