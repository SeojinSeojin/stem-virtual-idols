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

## 3. Facial expressions (v6 face rig) ✅
`src/web/src/face.js` drives the VRoid face morphs directly (brows, eyes and mouth are separate channels) with an eyelid budget: total closure per eye ≤ 1, blinks only fill what a smile leaves open, smile arcs never fully shut, and the two eyes never differ by more than 0.3. The VRoid `EyeExtra` overlay (a dark ">_<") stays off.
Named faces (storyboard `face: "name"` or a timeline `face: [[0, "surprised"], [0.6, "shy"]]`; QA sheet `node scripts/face_sheet.mjs`):
- soft, smile, warm (eye-contact smile toward a member), laugh (brief, eye arcs not shut)
- curious (brow lift, head tilt), thoughtful (inner brows, eyes slightly narrowed), aha (eyes brighten + smile + glint)
- surprised, amazed (+ glint), excited (+ glint), worried, flustered, shy (head down + tilt), pout (cute "hmph")
- determined (brows down, chin up), proud (chin up, smile), cool, relieved, playful (soft one-eye smile, replaces the wink), bright (ending fairy)
Per-move defaults (`DEFAULT_FACE` in `choreo.js`) give every move a fitting face when the storyboard names none. Legacy keys (`happy`, `surprised`, ...) still work and are softened; `blinkLeft/Right` become a soft asymmetric smile, never a closed eye.
**Never:** a hard one-eye wink, eyes closing past the lid line, EyeExtra overlays.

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
- **Board reactions (v7, `choreo.js`)** ✅: `boardWow` (anticipation dip, head snaps to the board, open hands pop up in front of the chest, lean back, then back to camera amazed), `boardCheer` (claps on the beat while bouncing, then points at the board with a small fist), `hwaiting` (glance at the board, then "fighting!" fists pulled down with a nod every 2 beats), `boardNod` (hand at the chin, head to the board, slow impressed nods). `board:false` keeps the head on camera. Storyboard helper `lesson()` (attention.py): teacher in TEACH framing, then a cut to the partner beside the same board reacting, or the teacher surprised by her own result.

## 9. Camera movements
Push-in, pull-out, crane, orbit (60–180°), dutch roll ±6°, static world-fixed (to show travel), chase (slide), drone overhead, eye close-up drift.

## 10. Background styles (sets) and set dressing (`src/web/src/props.js`, v6) ✅
- neon network city; loss-valley landscape (dusk/dawn) with flowers that bloom outward from the minimum as GD converges
- **classroom** (teaching): floating classroom island, chalkboard (song-specific sketch), desks + chairs in two side rows, book stacks, open notebooks, a bookshelf, window frames with daylight, pencils/books/notebooks floating slowly overhead
- **lab** (rap / training): lab tables with glowing beakers and a flask, a turning ball-and-stick network model, glowing pillars that pulse on the beat, floating tools
- **garden** (emotional / charming): lawn with instanced grass, flowers, sakura and green trees, a path, park benches, lamp posts
- **stage** (chorus spectacle): glossy steps with neon edges, two light arches far behind, four glowing pillars, suspended neon frames
- **pink** candy room: giant blooms, a petal arch, round suspended frames; **white** studio: suspended "memory" frames on wires, plinths, steps; **black** stage: spotlight pool + beam
- **Attention-only sets (`src/web/src/props_attn.js`, v2)** ✅: **library** (curved wall of instanced bookshelves, open books shedding letters that rise, reading lamps, pendant lights, rolling ladder); **theatre** (velvet curtain, bulb frames, seven spotlights on seven token marks; each beam's brightness = the real attention weight of the current query, query sweeps or is fixed per shot via `spotQ`); **prism** (white beam → crystal prism → four head-coloured beams onto the floor, mirror panels, floating prisms); **layers** (glass stage inside a tower of stacked transformer layers labelled attention / add & norm / FFN, four residual-stream light pipes with sparks flowing up); **dawn** (wooden deck on still water, rising paper lanterns, five candidate-word lanterns whose glow = next-token probability, the chosen one brightens via storyboard `pick`); **iris** (giant iris backdrop whose blades turn and pupil pulses on the beat, token light columns).
- Floor word tiles (`tokenworld.js` modes `row` and `trail`): the sentence lies on the floor and members step onto their word; or each word appears under the walker's feet (positions sampled from the deterministic foot plan).
- Rules: every set has a storyboard anchor `[x, z, yaw]` (deterministic placement), props sit to the sides and behind, the dance/walk area stays clear, props within 1.3 m of the lens are hidden.

## 10b. Spectacle (`src/web/src/spectacle.js`, v6) ✅
Deterministic fireworks (peony, willow, ring, heart, soft holo "bloom"), placed far behind the performers along the shot's view direction by the storyboard (`shell()`); tower activation wave (`towers`); constellations awakening (`awaken`); valley flower bloom (`bloom`). Escalation template: restrained → soft blooms → tower wave → awaken → drop volley → climax volley → heart on the stop → slow willows on the ending.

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
