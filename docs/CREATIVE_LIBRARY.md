# Creative Library (extensible)

Each entry gives its **purpose**, **musical context**, **movement**, **camera** and optional **FX**. Entries marked ✅ exist in code (`choreo.js` move/routine names, `storyboard` helpers). Unmarked entries are ideas for future songs.

## 1. K-pop shot sequences
| Name | Purpose | Musical context | Sequence | Camera |
|---|---|---|---|---|
| Drop reveal ✅ | release tension | beat drop / chorus entrance | freeze → flash → group hit | eye close-up during the pause → flash → wide push-in from 12 m to 5.5 m |
| Line pass | spotlight the singer | verse lines alternating singers | singer close-up (2 beats) → partner reaction medium (1 beat) → back | cut on the bar line |
| Breakdown flicker ✅ | rhythmic energy before a drop | filtered/breakdown bars | alternating member close-ups every 2 beats, every 3rd a two-shot | hard cuts on beats |
| Hero crane ✅ | climax | last bars of a chorus | spin → victory | from a low three-quarter (el ≥ 6°) crane up to a high orbit |
| Overhead formation | show patterns | group choreography | formation change seen from above | el 45–78°, slow rotation |
| Whip transition ✅ | energetic scene change | section boundary | motion-smear cut | `whips` list |
| Silhouette ✅ | mood | bridge / intro | backlit walk | `silhouette: true` (key light dimmed, rim boosted) |

## 2. Anime acting sequences
| Name | Purpose | Context | Movement | Camera | FX |
|---|---|---|---|---|---|
| Think → eureka ✅ | show reasoning | before an explanation | `think` (fist to temple/chin, head tilt) → `eureka` (dip, index up, eyes widen) | medium close-up | "?" → star glint |
| Whoa recover ✅ | charming imperfection | backward steps, a too-big step | `wobble` (windmill arms, torso tips back, "oh" mouth) → partner `reach` → recover | two-shot side | surprise marks |
| Shock at error ✅ | story turn | loss revealed | `stumble` → `wobble` → `confused` | close-up → two-shot | red flash |
| Determined breath ✅ | growth | bridge / "I'm not who I was" | `determined` (fist at chest, eyes close and open) | close-up, slow push | soft sparkle |
| Wake ✅ | intro | opening | `wake` pose (head lifts from a curl) | low close-up | dim |

## 3. Facial reactions (expression presets)
- surprise `{surprised .6-.9, oh .5}`
- joy `{happy .8}`
- soft smile `{happy .35, relaxed .3}`
- sad reflection `{sad .45}`
- determination `{happy .35, angry .12}`
- wink `{happy .5, blinkLeft 1}`, with a star sparkle

## 4. Cute gestures (use sparingly)
Heart hands (`freeze pose:heart` ✅), peace sign by the face (in `rap8` ✅), head tilt with smile, tiny jump, shoulder bounce, embarrassed hand wave, finger point at the camera on a hit.

## 5. Partner choreography
| Name | Purpose | Context | Movement | Camera |
|---|---|---|---|---|
| Gradient pass ✅ | backprop meaning | hook | front member catches the orb from the output, passes it backward to the rear member, who releases it to the input | front wide → side static |
| Reverse wave ✅ | backward flow through the group | update / outro | `wave8` with `delay` 1 beat, back member last | orbit |
| Weave ✅ | "backward, forward" | chant | one member backwalks while the other walks, then swap | side static, then overhead |
| Face-to-face mirror ✅ | chemistry | epochs / breakdown | yaw ±90°, `mirror`, `look` partner | profile two-shot orbit |
| Catch the fall ✅ | care | after a wobble | partner `reach` toward the wobbling member | two-shot |

## 6. Group formations
Side by side; staggered depth (front/back, for passing); face to face; V and inverted V (four members); diamond (four); line crossing.

## 7. Signature moves
- **Backprop hook ✅:** `backprop8` (pull, pull, overhead arc, over-the-shoulder point, roll, reset) and `backwave8`.
- Future: "Divide & Conquer" split and rejoin; "Same Frequency" synchronized wave; "Entropy" formation dissolve.

## 8. Presenter gestures
`teach` ✅ (point at the board / present with an open palm, alternating every 2 beats, head toward the board), eureka before teaching ✅, tracing a curve (future), touching a node ✅ (nodes brighten when a hand is near).

## 9. Camera movements
Push-in, pull-out, crane, orbit (60–180°), dutch roll ±6°, static world-fixed (to show travel), chase (slide), drone overhead, eye close-up drift.

## 10. Background styles (sets)
- neon network city ✅
- loss-valley landscape ✅ (dusk/dawn moods)
- clean white studio, black dramatic stage, pink set, hologram graph lab (see IMPLEMENTATION_STATUS)

## 11. Scene transitions
Flash on drop ✅, whip ✅, fade ✅, letterbox in/out ✅. Future: light-wipe following a signal, iris on the orb.

## 12. Musical event responses
- pause: freeze + close-up + dim + particles slow ✅
- drop: flash + bokeh burst + rings ✅
- build: particles grow ✅
- bridge: letterbox + soft palette ✅
- rap: teacher boards + rhythmic cuts ✅

## 13. Interactive FX
Footstep ripples ✅, gesture trails ✅, glints ✅, signal-transfer flash ✅, slide trails ✅, node proximity glow ✅. Future: spin ribbons, landing shockwave, reach-attract particles.

## 14. Emotional storytelling beats
Wake → journey → offer → error → reflection → realization (gradient) → backward → descent → joy → growth → reunion → finale.
