# STEM POP: Production Bible

Status: **draft v1, not final.** It consolidates every creative and technical direction the user gave in the first production session (2026-12-01). Another reviewer is expected to strengthen it. Song-specific decisions live in `docs/BACKPROPAGATION_DIRECTION.md`. Pass/fail rules live in `docs/QUALITY_STANDARDS.md`.

Source of truth: the user's messages in the 2026-12-01 session. Each section ends with **Source** notes naming the user requests it comes from. When a later instruction replaced an earlier one, the earlier one is marked *superseded*.

---

## 1. Artistic identity

- The product is a **virtual K-pop idol music video production system**. It is not a classroom presentation, a slideshow or a generic explainer. Visual beauty and entertainment value come first, **and** the educational value must be real.
- Target feel: *a polished K-pop MV + an anime opening + a magical, futuristic science world.* Stylish, expressive, slightly moe. Never childish or goofy.
- Scientific worlds are **miniature 3D sci-fi worlds** where the science is part of the environment: networks are architecture, loss surfaces are landscapes, gradients are light. Avoid random floating equations, PowerPoint looks, flat backgrounds and overly bright neon.
- Theme for song #1: *"Going backward to move forward."* Learning from mistakes is personal growth.

## 2. K-pop music video conventions (what they mean concretely)

- **Shot variety in every section.** Mix extreme facial close-ups, eye close-ups, individual close-ups, medium performance shots, full-body choreography shots, wide group shots, duet/pair shots, face-to-face shots, over-the-shoulder shots, crossing/pass shots, environmental establishing shots, presenter shots beside graphs, dramatic pause shots, silhouette shots and overhead shots.
- **Never** keep the camera static for long or show every member all the time. Cut on musical phrases (downbeats/bars), not on every beat.
- **Multiple "sets".** A real MV moves between distinct sets (white studio, dark stage, pink set, hologram lab, landscape). See §15.
- **Center changes and line distribution.** The singer of a line gets the frame. Others react: they look at the singer, mirror them, or answer them.
- **Signature hook move.** The main hook ("Back, back, backpropagation") gets one recognizable move. It repeats in every chorus with variations in framing and partner staging.
- Performers should feel like members of an actual group: chemistry, eye contact, coordinated formations.

## 3. Anime music video conventions

- Expressive faces (eyes widen, smiles, embarrassed smiles, determined looks), hair and clothing that react to motion, dramatic reaching toward light or another member, and small acting beats such as winks, head tilts, a startled "whoa" and cute recoveries.
- Tasteful anime accents: tiny sparkle at a wink, star glint on discovery, small "?" while thinking, brief surprise marks on a stumble. These must be **short and integrated**, never sticker- or emoji-like.

## 4. Characters

### 4.1 Attractiveness and appearance
Beautiful anime faces, fashionable outfits, expressive eyes, good proportions, high-quality materials. **Forbidden:** crude geometric humanoids, stick figures, rectangular faces, placeholder characters.

### 4.2 Roster (reusable across songs): `assets/cast.json`
| id | gender | model (license) | personality |
|---|---|---|---|
| HANA | F | VRoid AvatarSample_G (VRoid Hub license: corporate commercial OK, credit unnecessary) | bright center, warm, expressive |
| SHINO | F | VRoid Sendagaya Shino (same license) | cool, precise, sharp rapper |
| RYU | M | VRoid Sakurada Fumiriya (same license) | charismatic, playful |
| KAI | M | VRoid Base_Male (CC0) | calm strong dancer (placeholder look; replace when a better licensed male is found) |
| (alt) VITA | F | VRoid AvatarSample_F | alternate |

### 4.3 Configurations
Support female solo, male solo, female duo/girl group, male duo/boy group, male-female duet and the four-member mixed group. A per-song `songs/<id>/cast.json` sets `mode`, `members`, `center` and `parts` (section → singer[s]). Per-line overrides go in `storyboard.singers`.
- Choose members from the **actual voices**. Analyze the audio (pYIN F0 per section on the Demucs vocal stem). Never assign a clearly male part to a visibly female singer, or the reverse. Do **not** claim to detect singer identity or harmonies from spectral features.
- Backpropagation: female vocals throughout (median F0 309–391 Hz), so the cast is a **female duo**.

## 5. Natural anatomy and joint constraints (mandatory)
- Joints must stay in believable human ranges. Forbidden: hyperextended elbows, arms bending the wrong way, shoulders rotating unnaturally, broken wrists, over-twisted necks, impossible hip rotations, backward knees, limbs through the torso, hands through the face, arms through hair or clothing, disturbing poses.
- **Directional gestures come from the whole body.** To point backward: shift weight onto the appropriate leg, then rotate the hips, torso, shoulders and head toward the target, and extend the arm only as far as a performer comfortably could, with the wrist aligned to the forearm. Alternatives: an over-the-shoulder glance with a diagonal point, or a half-turn and then a point. Never force the arm behind a forward-facing torso.
- Implementation rules: hinge-constrained IK for elbows and knees, with axes from each model's rest pose; flexion ≤ 150°; a shoulder range limit in the *torso* frame; hand paths interpolated by direction and length (no sweeping through the shoulder). See QUALITY_STANDARDS Q2.

## 6. Choreography

- **Semantic, not generic.** Movement reflects lyric meaning:
  - forward propagation = forward movement
  - backpropagation = clear backward stepping that actually travels
  - gradient descent = downward motion or movement across a loss landscape
  - learning rate = visibly different step sizes (giant overshooting leaps vs tiny steps)
  - overfitting = over-constrained, repetitive movement
  - generalization = stepping into a larger world, opening up
- **Real dance.** 8-count phrases with arm hits on the beat, footwork on every beat, hip and chest isolations, hand shapes (point, peace, fist, open, soft, claw), weight shifts, anticipation before big moves and follow-through after.
- **Natural, not robotic.** Idle breathing, small timing offsets between members, gaze targets, reactive non-center members. Synchronized moves should not look cloned.
- **Locomotion grounded in the feet.** The root follows planted feet (foot plan). No floating, sinking, skating or walking in place. Backward steps must visibly change position, so use world-fixed or side cameras to show the travel.
- Future-song examples to keep possible: group separation and reunion (Divide and Conquer), synchronized waves (Same Frequency), changing formations (Entropy).

### 6.1 Signature choreography: Backpropagation hook (current)
8-count `backprop8`:
- 0–1: two backward steps, pulling the "error" in from the front to the hips (fists)
- 2–3: right arm sweeps from forward-up to overhead
- 4: over-the-shoulder point. Torso and head turn toward the earlier layers, weight on the rear foot, arm side-forward in the torso frame.
- 5–6: body roll and chest pop
- 7: reach forward to reset

Variant `backwave8` (chorus 2): a reverse body wave from the fingertips through the wrist, elbow, shoulder and torso, finishing on a back step. Partner staging: the front member catches the gradient orb from the output node and passes it **backward** to the member behind, who releases it into the earlier layers. That is backprop's actual direction of gradient flow.

## 7. Partner chemistry and interaction
Eye contact (eyes track the partner's head), paired and mirrored choreography, call and response following the vocals, facing each other while dancing, moving toward and away from each other, crossing paths, passing energy or signals, reacting to each other's gestures, formation and center changes, staggered timing, and members looking at whoever sings or acts. Backprop-specific: pass glowing gradient signals backward, step back in pairs, step back while approaching each other, run a reverse-direction wave through the group, and face each other while stepping back in sync.

## 8. Gaze
Default gaze is the camera, since idols play to the lens. While another member sings, a non-singing member with no explicit gaze looks at the singer. Explicit `look: <member>` gives eye contact. `lookAway` is for over-the-shoulder and back-turned moments.

## 9. Expressive acting (by lyric meaning, never random)
- Thinking: fist to temple or chin, head tilt, eyes up, a breath, eyes closing before the answer.
- Discovery: anticipation dip, index finger up, eyes widen, small smile, lean toward the idea, share it with the partner, small fist pump.
- Surprise/confusion: startled face, shoulders up, hands lift, recoil, double take, head tilt, flustered hands, then recover.
- Determination: fist at chest, deliberate breath, eyes close then open with confidence, reach toward distant light, straighten posture.
- Cute/playful (sparingly): wink, head tilt with smile, playful finger gesture, embarrassed smile, shoulder bounce, tiny celebratory jump, "whoa" after nearly losing balance, light partner interactions.
- Every action has five phases: **anticipation → main movement → expressive hold → follow-through → transition.** Keep sharp hits for musical accents.

## 10. Facial expressions and emotional storytelling
Expression changes follow the story beat: wonder → confidence → shock at the error → reflection → realization → joy → determination. Blinking is deterministic and varied. Mouth movement during singing comes from word timing and vocal energy. Eye close-ups go at musical pauses.

## 11. Secondary motion
VRM spring bones drive hair, skirts and ribbons, simulated deterministically frame by frame (renders warm up 1–1.5 s before each chunk). Hair should lag a head turn and react to slides and jumps, and should settle after stops without exploding. **Skirts are stiffer** (coverage). Springs are **reset on cut/teleport** so nothing whips on hard cuts.

## 12. Cinematography

- Respectful composition is mandatory (§21).
- Action-specific placement:
  - backward travel: side or world-fixed cameras so displacement is visible
  - slides: three-quarter/side views that show slope, character and downhill displacement, with reference points (contours, GD dots)
  - presenter shots: idol on the left third with the board on the right (portrait: board on top, idol below)
  - pauses: tighten to a close-up or eye close-up and hold
  - drops: release to a wide shot or push-in
- Close-ups for emotion. Pair shots and face-to-face profiles for chemistry. Reaction shots of the non-singing member. Overheads for formations.
- Forbidden: unmotivated rear views, top-of-head shots, hands covering the face, empty frames (camera inside terrain or behind a wall), static cameras held too long.
- Camera moves: dolly/push-in, crane up or down, orbits of 60–180°, dutch roll (±6°), whip pans between shots, energy-driven handheld drift.

## 13. Music-driven editing, tension and release
- React to **musical events**, not only beats: pauses, instrumental breaks, drops, build-ups, chorus entrances, percussion accents, vocal entrances and exits, layered vocals and harmonies (only where audible), instrumentation and intensity changes, rap transitions, bridges, atmosphere shifts.
- Pause: freeze choreography in a deliberate pose, reduce environmental motion (particles nearly stop), dim, cut to a close-up, hold the tension.
- Drop/chorus entrance: release (flash, light wave through the environment, wide shot, synchronized choreography, science animation).
- Harmonies: more members, complementary light colors, richer composition.
- Quiet bridge: slower camera, faces, less clutter, delicate drifting lights.
- Fast rap: rhythmic editing, informative graphs, highlighted terms, but enough screen time to understand.
- Build-up: gradually more particles, light and activity.
- Do **not** fire random effects on every beat.
- Song-specific events are curated in `songs/<id>/events.json`, seeded by `src/audio/events.py`.

## 14. Environment design
- Layered depth:
  - foreground: bokeh, light particles, translucent fragments, ribbons
  - midground: floating nodes and clusters, hologram interfaces, glass structures, platforms, orbiting satellites
  - background: distant towers and silhouettes, giant constellation network, light streams, fog, light shafts
- Vary size, shape, material (glass, iridescent, metallic, matte), opacity, distance, speed, rotation, light intensity and trajectory. Not everything glows: contrast lit objects with dark structures.
- Organic motion: multi-frequency drift, orbits, delayed oscillation, depth-dependent parallax, different phases. No lockstep sine motion.
- Never clutter faces, choreography, subtitles or diagrams. Dressing near the lens is hidden automatically.

## 15. Multiple sets and palettes (latest direction; overrides "single world")
Rotate visual modes by section, energy, emotion, educational content and choreography focus. Do not stay in one style too long:
- bright white / clean studio
- dark or black dramatic space
- pink-toned charming set
- neon blue/purple scientific world
- holographic graph space
- emotionally charged dramatic space
- landscape (loss valley)

Vary density and darkness across sections for contrast. (Suggested section palettes: verse cool blue/violet, pre-chorus rising contrast, chorus cyan/magenta/gold, bridge soft and intimate, final chorus large scale and rich.) *Implementation status: see IMPLEMENTATION_STATUS.*

## 16. Interactive, action-driven effects
Effects originate from real world-space positions of feet, hands and props, and are timed to real contacts and gestures, never randomly on beats:
- FootstepGlow / GroundRipple at the actual foot-contact time and position, with strength from step energy. Backward steps magenta, leaps gold.
- GestureTrail along the real hand trajectory during fast meaningful gestures, fading with follow-through. Glint at the climax of a gesture (fast motion that stops).
- SignalTransfer: the receiving hand flashes when the gradient orb arrives.
- SlideParticles: foot trails proportional to speed.
- Expression accents (see §3).
- Reactive science: nodes brighten as a hand approaches.
- Planned, not done: spin ribbons, landing shockwaves, particles drifting toward a reaching hand, sweeping gestures nudging nearby objects, layer highlighting when pointed at.
- Decorative effects must stay visually distinct from scientific information.

## 17. Scientific visualization (educational value is mandatory)
- Real math drives the visuals: a 3-5-5-1 MLP actually trained (forward activations, backprop gradients, updates), the loss surface and the GD path, LR comparisons on L(w)=w², and polynomial over/under-fitting.
- Legible axes, labels and arrows. Consistent colors: forward/activation **cyan**, gradient/backward **magenta**, parameter update **gold**, data **white**.
- **Gradient computation (backprop) and parameter update (optimizer step) must stay visually distinct.**
- Mark illustrative curves as illustrative (train/validation curves).
- Graphics appear as holograms in the 3D world or as large boards. A performer is always present (§18).
- Scientifically questionable lyrics are documented, never silently changed (see BACKPROPAGATION_DIRECTION).

## 18. Characters as presenters (mandatory)
No concept-only shots. Whenever a diagram is shown, at least one member is visible and active: standing beside it pointing ("teacher at a board"), tracing a curve, following a signal with her gaze, touching a node, demonstrating the concept with her body, or reacting to changes. Presenter acting: examine the graph thoughtfully, realize, smile, point at the right region.

## 19. Bilingual subtitles (latest direction)
- **Top line = the original sung lyric, verbatim** (mixed Korean and English). Never re-translate the Korean. *Superseded: full Korean translations on the top line.*
- **Bottom line = natural English translation.** Omit it when it would be identical to an all-English original line.
- No dark box behind lyrics (*superseded: translucent backing box*). Legibility comes from a soft dark halo plus a thin outline.
- Korean slightly larger than English. Science terms highlighted in gold, consistent with the diagrams.
- Placement: bottom-left by default, bottom-right beside presenter boards, bottom-center in bridges and portrait. Never over faces or diagrams. Portrait keeps clear of platform UI.
- Export separate `subtitles-ko.srt` (original lyrics) and `subtitles-en.srt`.
- Karaoke highlighting only where word timing is reliable and meaningful. Not used now.

## 20. Typography and titles (latest direction)
- Remove `·` separators and punctuation-heavy styling, e.g. use a stacked "BACKPROPAGATION" with "역전파" below. Coherent styles for the opening title, section labels and concept labels.
- Title motion: appear clearly, stay briefly, leave naturally (gentle scale-up and fade, soft blur dissolve, or drift away while the scene emerges). Never abrupt or template-like.

## 21. Respectful clothing and camera composition (mandatory)
- **Zero visible underwear** in any frame, including transitions.
- No upskirt, under-skirt, extreme low-angle, rear low-angle or intimate-focus shots.
- Clothing and camera work together: opaque dance safety shorts on every female model, camera floor near performers, positive elevation for body shots, stiffer skirts, spring reset on cuts.
- Preferred framings: eye-level beauty close-ups, chest-up, three-quarter medium, frontal full-body, side action shots.

## 22. Layouts and deliverables
- Landscape: 1920×1080, 30 fps, H.264, original audio (AAC 320k), burned-in subtitles.
- Portrait shorts: 1080×1920, re-rendered with portrait-aware framing (camera FOV, presenter stacked under the board, centered subtitles above the platform UI). **Never center-crop.** Original audio excerpts with timing unchanged.
- Highlights: automatic, scored (chorus coverage, energy, terms, hook, boundaries, concept count). One chorus-focused and one concept-focused, 20–45 s each, stored with reasons in `highlights.json`.
- No YouTube integration, uploading, metadata or schedulers.

## 23. Constraints carried from the original brief
- Original Suno audio is immutable: no regeneration, tempo or pitch change, remix, removed sections or added SFX. Analysis may use conversions and stems.
- Free, license-verified assets only. No paid APIs, no extra LLM keys. Translations and storyboards are authored by the coding agent.
- Avoid over-engineering, and don't spend the session on infrastructure without a compelling video.

## 24. Conflicts and supersessions log
| Earlier | Later (current) |
|---|---|
| Subtitles: Korean translation + English translation | Top line = original lyric verbatim; bottom = English |
| Subtitle translucent background box | No box; halo + outline |
| Single neural-network world | Multiple sets and background palettes rotated by section |
| "Optional" anime accents | Expressive acting and tasteful moe moments required |
| Title "STEM POP · NO. 01 / BACKPROPAGATION / 역전파 — …" | Clean stacked title, no `·`, elegant exit |
| "Stop adding features until P0 fixed" (P0 round) | P0 fixed and verified, then continue with sets and titles |

## 25. Missing context
All instructions in this session were available. No earlier sessions exist. The original brief ("STEM POP — Automated Educational K-pop Music Video Production") and every follow-up message are reflected above.
