# STEM POP: Production Bible

Status: **v2 director's review proposal; pending owner approval and rendered validation.** It consolidates every creative and technical direction the user gave in the first production session (2026-12-01). Sections 26–36 are the director's operational supplement; they refine the earlier requirements without relaxing any mandatory user constraint. Song-specific decisions live in `docs/BACKPROPAGATION_DIRECTION.md`. Pass/fail rules live in `docs/QUALITY_STANDARDS.md`.

Source of truth: the user's messages in the 2026-12-01 session. Each section ends with **Source** notes naming the user requests it comes from. When a later instruction replaced an earlier one, the earlier one is marked *superseded*.

---

## 1. Artistic identity

- The product is a **virtual K-pop idol music video production system**. It is not a classroom presentation, a slideshow or a generic explainer. Visual beauty and entertainment value come first, **and** the educational value must be real.
- Target feel: *a polished K-pop MV + an anime opening + a magical, futuristic science world.* Stylish, expressive, slightly moe. Never childish or goofy.
- Scientific worlds are **miniature 3D sci-fi worlds** where the science is part of the environment: networks are architecture, loss surfaces are landscapes, gradients are light. Avoid random floating equations, PowerPoint looks, flat backgrounds and overly bright neon.
- Theme for song #1: *"Going backward to move forward."* Learning from mistakes is personal growth.

## 2. K-pop music video conventions (what they mean concretely)

- **Shot variety in every section.** Mix extreme facial close-ups, eye close-ups, individual close-ups, medium performance shots, full-body choreography shots, wide group shots, duet/pair shots, face-to-face shots, over-the-shoulder shots, crossing/pass shots, environmental establishing shots, presenter shots beside graphs, dramatic pause shots, silhouette shots and overhead shots.
- Do not default to a static camera or keep every member visible all the time. A deliberate locked-off shot is valuable for choreography, tension, or teaching. Cut on motivated musical and action events, not on every beat.
- **Multiple "sets".** A real MV moves between distinct sets (white studio, dark stage, pink set, hologram lab, landscape). See §15.
- **Center changes and line distribution.** The singer of a line gets the frame. Others react: they look at the singer, mirror them, or answer them.
- **Signature hook move.** The main hook ("Back, back, backpropagation") gets one recognizable move. It repeats in every chorus with variations in framing and partner staging.
- Performers should feel like members of an actual group: chemistry, eye contact, coordinated formations.

## 3. Anime music video conventions

- Expressive faces (eyes widen, smiles, embarrassed smiles, determined looks), hair and clothing that react to motion, dramatic reaching toward light or another member, and small acting beats such as winks, head tilts, a startled "whoa" and cute recoveries.
- Tasteful anime accents: tiny sparkle at a wink, star glint on discovery, small "?" while thinking, brief surprise marks on a stumble. These must be **short and integrated**, never sticker- or emoji-like.

## 4. Characters

**Dialogue, comedy and quizzes:** personalities, speech, pair relationships and reactions are written down in `docs/CHARACTER_WRITING.md` (added 2026-12-28, awaiting the owner's review). This section stays the higher authority.

### 4.1 Attractiveness and appearance
Beautiful anime faces, fashionable outfits, expressive eyes, good proportions, high-quality materials. **Forbidden:** crude geometric humanoids, stick figures, rectangular faces, placeholder characters.

### 4.1a Wardrobe: attractive preset outfits (latest direction, 2026-12-02)
- **Prefer good-looking preset/stock idol outfits over custom designs that look awkward.** The priority order is: (1) attractive result, (2) safe coverage, (3) smooth integration into the VRM/MV pipeline, (4) easy re-rendering and reuse in future songs.
- Outfits should read as K-pop / anime-VTuber idol stage costumes: pretty, stylish, believable on stage.
- If a preset is too revealing, add opaque coverage (dance safety shorts, bike shorts, leggings, a bodysuit under-layer). Mandatory for skirts, short dresses, dancing, backward stepping and low or moving cameras. Never visible underwear.
- Outfit changes are allowed between scene transitions, visual sets or songs. Keep each character recognizable (face, hair, signature colour), make changes intentional, and don't change so often that the MV feels chaotic (default: at most 2 changes per song, each on a set-change cut).
- **Cast (2026-12-02): the MVs star SEOL and BOMI**, the two idols designed for the project. Keep their faces, hairstyles, eye colours and identities. Change only their outfits. **Do not redesign or re-dress the original HANA and SHINO.** Storyboards keep role ids `hana`/`shino`; songs map BOMI → `hana` and SEOL → `shino` (`docs/CHARACTERS.md`).
- **Wardrobe v2 collections (owner-approved 2026-12-18; use for new songs):** Soft Romance, Street Beat and Academy, 18 VRoid preset looks keyed `v2_<collection>_<a|b>` (table and usage in `docs/CHARACTERS.md` "Wardrobe v2 collections"). Dress the group from one collection per scene so the members read as a set.
- **SEOL's default costume is retired (owner, 2026-12-27).** The blue jacket and skirt in `assets/characters/seol/model.vrm` must not be used in new work. Use her v2 looks; `v2_street_a` is the default (`new_work_outfit` in `assets/cast.json`). New songs must therefore set SEOL's `wardrobe` in `songs/<id>/cast.json`, because the renderer still falls back to `model.vrm`. The file stays only so finished songs can be rebuilt.
- **Skirts and sitting (owner, 2026-12-18).** Members in skirts or dresses may sit on chairs, stools, benches or the floor, kneel and squat: the renderer drapes long skirts over the lap automatically (`src/web/src/skirtSeat.js`; details and checks in `docs/CHARACTERS.md`). Check seated frames at 1:1 for thighs through cloth, and keep the opaque safety shorts (Q1) in mind for short skirts in squats and floor sitting.
- Costumes should be colourful and sparkling. Implementation: a small wardrobe (`tools/idolforge/wardrobe.py`, details in `docs/CHARACTERS.md`). Current presets: **stage_dress** (idol dress: bright, sweet, hopeful scenes) and **cyber_suit** (futuristic stage suit with an opaque bodysuit under-layer: rap, drops, neon/holo sets), each in a per-member colourway with stage sparkle (SEOL cobalt/blue, BOMI rose/pink). Songs pick outfits in `songs/<id>/cast.json` → `wardrobe`.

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
- Choose members from the actual audible vocal character and artistic intent. Use pYIN F0 per section on the Demucs vocal stem as a clue only; pitch cannot establish gender, singer identity or the number of voices. Use curated assignments when uncertain. Do **not** claim to detect singer identity or harmonies from spectral features.
- Backpropagation: the existing artistic assignment is a female duo; median F0 of 309–391 Hz is a reported measurement, not proof of gender or singer count.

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
- **Real dance.** 8-count phrases with arm hits on the beat, purposeful footwork and grounded holds across each phrase, hip and chest isolations, hand shapes (point, peace, fist, open, soft, claw), weight shifts, anticipation before big moves and follow-through after.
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
Eye contact (eyes track the partner's head), paired and mirrored choreography, call and response following the vocals, facing each other while dancing, moving toward and away from each other, crossing paths, passing energy or signals, reacting to each other's gestures, formation and center changes, staggered timing, and members looking at whoever sings or acts. Backprop-specific: pass glowing gradient signals backward, step back in pairs, step back while approaching each other, run a reverse-direction wave through the group, and face each other during mirrored steps, or let one retreat while the other advances (two performers directly facing one another cannot both travel backward toward each other without turning).

## 8. Gaze
Default gaze depends on shot intent; address the lens in performance shots, and look at partners or targets in narrative and teaching shots. While another member sings, a non-singing member with no explicit gaze looks at the singer. Explicit `look: <member>` gives eye contact. `lookAway` is for over-the-shoulder and back-turned moments.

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
- Clothing and camera work together: opaque dance safety shorts on every female model (and on every wardrobe outfit), build-time coverage layers on revealing presets (§4.1a), camera floor near performers, positive elevation for body shots, stiffer skirts, spring reset on cuts.
- Preferred framings: eye-level beauty close-ups, chest-up, three-quarter medium, frontal full-body, side action shots.

## 22. Layouts and deliverables
- Landscape: **3840×2160** native (from 2026-12-09, owner: best quality even if slow; 1920×1080 before), 30 fps, H.264 BT.709 (CRF 14, slow, tune animation), render profile `hq`, original audio (AAC 320k), burned-in subtitles. See `docs/QUALITY_AUDIT_1440P.md`.
- Portrait shorts: **2160×3840** native (1080×1920 before), re-rendered with portrait-aware framing (camera FOV, presenter stacked under the board, centered subtitles above the platform UI). **Never center-crop.** Original audio excerpts with timing unchanged.
- Highlights: automatic, scored (chorus coverage, energy, terms, hook, boundaries, concept count). One chorus-focused and one concept-focused, 20–45 s each, stored with reasons in `highlights.json`.
- No YouTube integration, uploading, metadata or schedulers.

## 23. Constraints carried from the original brief
- Original Suno audio is immutable: no regeneration, tempo or pitch change, remix, removed sections or added SFX. Analysis may use conversions and stems.
- Free, license-verified assets only. No paid APIs, no extra LLM keys. Translations and storyboards are authored by the coding agent.
- Avoid over-engineering, and don't spend the session on infrastructure without a compelling video.

## 24. Conflicts and supersessions log
| Earlier | Later (current) |
|---|---|
| HAEON look 2026-12-09: VRoid HairSet 020, warm-brown jewel irises | **2026-12-17 (owner):** HAEON redesign v2: HairSet 015 (fringe over one eye), softly downturned eyes (K1), raspberry gem irises (P3), thinner lashes, no lip gloss or upper-lip tint. Still black-haired, adult and masculine, clearly distinct from YUL. See docs/CHARACTERS.md. |
| Subtitles: Korean translation + English translation | Top line = original lyric verbatim; bottom = English |
| Subtitle translucent background box | No box; halo + outline |
| Single neural-network world | Multiple sets and background palettes rotated by section |
| "Optional" anime accents | Expressive acting and tasteful moe moments required |
| Title "STEM POP · NO. 01 / BACKPROPAGATION / 역전파 — …" | Clean stacked title, no `·`, elegant exit |
| "Stop adding features until P0 fixed" (P0 round) | P0 fixes attempted; current full-length and portrait footage must pass regression review before release. See IMPLEMENTATION_STATUS. |
| Winks (§3, §9, §36 ending fairy "gentle smile or wink") | **v6 (2026-12-01): no hard winks.** The old wink (Joy + Blink_L) collapsed one eye and looked uncanny. Replacements: `playful` (soft one-eye smile: both eyes open, mild asymmetric smile arcs), `bright` (ending fairy: bright eyes, head tilt, tiny star glint beside the temple). The face rig enforces an eyelid budget so no eye can close much more than the other. |
| Sets differ mainly by palette | **v6:** sets must also differ in physical set dressing (props): floating classroom, transformer/training lab, golden garden, spectacle stage (steps, arches, pillars, suspended frames), candy room (giant blooms, round frames), white studio (memory frames, plinths), valley flowers. Props never crowd the dance area. |
| Spectacle on drops only | **v6:** spectacle escalates by section: restrained early, soft holographic blooms in chorus 2, tower activation wave when "the world opens", constellations awakening in the bridge build, fireworks on the final drop, biggest volley at the climax, one heart shell on the band stop, two slow gold willows to settle the ending. Effects stay behind performers and never cover faces or subtitles. |
| Expression presets (happy/surprised/sad) | **v6:** 22 named faces (soft, smile, laugh, curious, thoughtful, excited, surprised, flustered, shy, playful, determined, proud, relieved, amazed, aha, worried, pout, bright, cool, warm, neutral) built from separate brow / eye / mouth morphs, plus face timelines inside a segment and per-move defaults so nobody holds one neutral smile. |
| Each new song reuses the shared set rotation (classroom / lab / garden / stage / pink / white) | **Attention v2 (2026-12-01, owner: "too many things are repeated from the previous song"):** each song gets its own sets built around its concept. Attention: word library, attention theatre (one spotlight per token, brightness = real attention weight), prism room (multi-head), transformer tower (stacked layers + residual light pipes), lantern lake at dawn (candidate next words, glow = probability), iris stage. Shared sets stay available but a new song must not lean on them. |
| Board beats: the presenter teaches, the partner watches | **Attention v2 (owner: characters beside the board should not only teach but be surprised / motivated / enthusiastic about its content):** board beats cut to the partner beside the same board reacting (`boardWow` surprised take, `boardCheer` clapping then pointing, `hwaiting` fighting fists, `boardNod` impressed), or the presenter is surprised by her own result. Vary the reaction from beat to beat. |
| Landscape 1920×1080 / portrait 1080×1920, x264 CRF 16 medium, untagged (BT.601 matrix) | **Quality audit (2026-12-09, owner: "adopt 2560×1440 / 1440×2560 at 30 fps if testing shows a meaningful improvement"):** tested 1440p; then owner: "make the best quality video even if it takes a long time" → native 3840×2160 and 2160×3840, render profile `hq` (MSAA 8, alpha-to-coverage on hair/cloth cut-outs, anisotropic 8, bloom at 1080p-equivalent size), CRF 14 slow tune animation, BT.709 matrix + tags. 1080p/1440p masters stay valid. Evidence: `docs/QUALITY_AUDIT_1440P.md`. |
| SEOL's default costume (blue jacket and skirt, `model.vrm`) | **Retired for new work (2026-12-27, owner).** Use her v2 looks, `v2_street_a` by default (§4.1a). |
| Any outfit in any pose | **Wardrobe v2 (2026-12-18, owner):** new songs use the v2 collections; skirt and dress looks may sit (chairs, stools, floor), kneel and squat (automatic seated drape, `skirtSeat.js`, §4.1a). Supersedes the same-day "skirts never sit" rule. |
| Fully custom procedural costumes for new idols (idolforge v2 sportswear, v3 "concert" outfits for SEOL/BOMI) | **Wardrobe (2026-12-02, owner: "stop trying to force fully custom outfit designs if the results look awkward or unattractive"):** attractive preset/stock idol outfits, with opaque coverage layers where a preset is too revealing; a small reusable wardrobe; intentional outfit changes on set-change cuts are allowed (§4.1a). Later the same day (owner): the MVs use SEOL and BOMI with these presets instead of HANA/SHINO; their faces, hair and eyes stay unchanged, and HANA/SHINO's original outfits are not to be changed. |

## 25. Missing context
The v1 document reports having access to its production session. This review preserves its recorded user directions and adds proposed directing defaults; it does not independently verify the completeness of the coding agent's conversation history. Where a preference conflicts with a new suggestion, the latest explicit user preference wins.


---

# Director's operational supplement (v2)

## 26. The actual creative target: a music video, not a rendered demo

A viewer should want to replay the video even without studying STEM. The educational material should become more understandable because it is performed, not because it interrupts the performance.

Three complementary modes, not three isolated products:
- **Performance:** star-making beauty shots, memorable point choreography, center changes, controlled musical energy.
- **Narrative:** characters want something, face an obstacle, react, help one another, discover something, and change.
- **Discovery:** the idol demonstrates a real scientific mechanism with legible graphics and visible intent. A presenter is always present in scientific inserts.

Build a continuous emotional arc across these modes. Do not force every mode into every line. A quiet portrait of an idol can be as effective as a complex stage. Do not confuse richness with constant activity.

Creative hierarchy: user P0 constraints and scientific/audio integrity > readable acting and choreography > coherent musical edit > attractive set/light/camera > decorative effects. If a gesture cannot be made anatomically convincing, simplify or replace it; do not conceal a broken animation with a cut.

### Song treatment before adding effects

For each song, author a short treatment in its song-specific direction file:
1. One-sentence visual premise and emotional conflict.
2. A recurring prop or motif with a beginning, development and payoff.
3. Three to six visually distinct sets, each with a role rather than merely a different hue.
4. A signature 4–8-count hook, with the musical accents and physical steps identified.
5. Individual members' performance roles, relationships and recurring gestures.
6. A map from lyric concepts to accurate visual examples and presenter actions.
7. A phrase/event timeline from the actual recording, including uncertainty.
8. A planned opening image, first memorable reveal, contrast section, climax and ending image.

Do not reuse the exact treatment on every track. The renderer is reusable; the direction is song-specific.

## 27. Musical direction and editing: cut a performance, not a metronome

Use actual audio and aligned lyrics. Beat, onset, RMS, chroma and vocal activity suggest events; they do not prove harmonic changes, singer identity or emotional intent. When audio cannot be auditioned, mark an event as inferred and keep it editable. Never fabricate observations.

For each important phrase, annotate entry, anticipation, peak, release, and focal performer. In the existing storyboard/event files, add metadata only where useful, such as: event source, confidence, section, action accent, shot intent, focal member, eyeline target, set and FX envelope. Avoid building a new framework.

| Musical cue | Performer and edit | Light and environment |
|---|---|---|
| Breath or whisper | quiet eye-level close-up; eyes lead head; slight inhale; hold | one soft key, small reflected catchlights |
| Pickup into a chorus | weight settles onto support foot; hand gathers toward chest; look to partner | floor paths brighten inward; restrained camera push |
| True pause | settle into a pose, hold gaze; tiny breathing/cloth settling allowed; no accidental frozen dead eyes | decrease ambient movement, narrow light, preserve continuity |
| Drop | reveal full-body or duo formation on first strong hit; finish complete hook once | coordinated floor/architecture pulse then decay |
| Syncopation | small shoulder/head accent or controlled change of direction; not a cut per hit | localized accent, not global flash |
| Sustained vocal | reach or slow turn through the note; let the pose breathe; smooth dolly | prolonged ribbon or slow lighting change |
| Alternating voices | shot/reverse-shot, center handoff, response from other member | handoff motif or individual accent color |
| Audibly layered voices | depth-staggered pair/group portrait, complementary gestures | two light streams join; do not assert unverified vocalist identity |
| Rap | confident medium performance shot intercut with held educational board and reaction | focused high contrast, labels remain stable |
| Bridge | simpler movement, facial reaction, hand reaches toward meaningful target | quiet set, softer light, reduced clutter |
| Final chorus | return to recognizable hook with changed formation or narrative payoff | broaden set scale, richer but controlled light |
| Last note | complete gesture, settle into ending pose; allow expression to resolve | motif settles, title-free unless motivated |

Editing defaults (not quotas): emotional shots 2–5 s; reaction inserts 0.5–1.5 s; a full hook phrase without interruption at least once; educational shots typically 3–8 s or enough to read. Do not cut just because a timer elapsed. A cut must reveal a new action, emotion, perspective, vocal focus or conceptual step.

Prefer these transitions:
- **Match on action:** cut during one continuous arm arc or step, preserving phase and screen direction.
- **Graphic match:** a gradient orb becomes the circular marker on a loss curve; same screen position/scale at cut.
- **Eyeline match:** idol looks toward a node, then cut to idol-plus-node composition revealing it.
- **Gesture wipe:** actual hand passes near the edge of the lens; transition with a brief matching light trail; no face occlusion.
- **Lighting reveal:** silhouette becomes illuminated on a real musical entrance.
- **Set match:** identical dance pose and screen framing across white/pink/black sets; no false locomotion or pose pop.
- **Hard cut to silence:** remove visual motion intentionally, not a random flash.
Use whip/flash transitions sparingly and never as a default between shots. Avoid intense repetitive full-screen flashes.

## 28. Camera blocking, coverage and the art of flattering faces

For each shot, declare a primary subject, dramatic purpose, required landmarks and action extent. Compose against the full movement path. A single beautiful angle is better than an arbitrary orbit.

Three.js camera starting ranges (vertical FOV, not universal lens standards): beauty 20–30°, medium 30–40°, full-body 35–45°, group wide 40–55°. Adjust distance to preserve proportions; do not put a wide lens extremely close to a face. Angles below are relative to actual animated performer facing, not world axes.

| Intent | Blocking and camera | Reject when |
|---|---|---|
| Beauty/ending fairy | eye level, frontal or 15–30° three-quarter, shoulder or face crop; catchlights and clean facial lighting | only scalp/back of head, distorted nose, eyes hidden |
| Reach toward light | 30–60° off front; medium or medium-full; hand, eyes and target on separate screen regions; leave action room | hand covers face or target disappears |
| Backward dance | frontal/diagonal 30–60° full-body, stable floor references; hold complete phrase; tracking slower than character travel | feet cropped, camera cancels apparent displacement |
| Turn/look back | frame the start and final face; partial orbit only if motivated; whole-body turn | lingering rear view, arm forced behind torso |
| Stumble/slide | diagonal or side full-body at respectful height; reaction close-up only after establishing movement | fall hidden by cut, upskirt, terrain collision |
| Pair chemistry | both faces visible in medium two-shot, clear separation; consistent interaction axis | both stare at lens during eye contact, bodies overlap |
| Hand-off | medium two-shot including sender, receiver and prop; cut on handoff only when spatial direction clear | orb jumps, hand contact intersects |
| Science presenter | roughly 1/3 character and 2/3 readable board; camera nearly normal to board; body 20–45° toward diagram | random pointing, unreadable axes, presenter cropped out |
| Group hook | front or diagonal full body, floor and all selected members visible; intentional center | dancers hide each other or limbs cut at joints |
| Formation reveal | mildly elevated wide shot; overhead only if formation is the subject and coverage safe | top-of-head beauty shot, voyeuristic angle |

Maintain look room, action room and clear headroom. For pair continuity, keep cameras on one side of the interaction axis; change sides via a neutral establishing shot or clearly motivated continuous move. Leave adequate space for subtitles. In close-ups, cropping hair deliberately is fine; accidental face/joint crops are not. Never use an overhead or rear camera simply because a camera preset exists. Never use revealing low-angle shots.

### Practical coverage workflow

For a hero phrase, create a master shot, a beauty/two-shot and an optional detail/reaction shot from the same deterministic choreography. Choose in edit rather than improvising camera motion continuously. No need to render every alternative in full resolution: use cheap thumbnails and a brief clip first.

Project animated landmarks and relevant object bounds into the frame throughout the shot, including motion extrema. Evaluate facing, hand-face overlap, inter-member occlusion, subtitle safe regions and near-plane collisions. Ray/visibility tests supplement projection; projection alone cannot prove visibility. Precompute smooth framing fixes or replace a shot; do not introduce per-frame camera jitter. Validate landscape and portrait separately.

Lighting: use a soft key above/near the face, controlled fill and rim separation, with eye catchlights. Test the actual VRM material and skin tone on each background; do not blow out pale faces in white sets or crush eyes in black sets. Keep decorative particles behind the facial plane when possible.

## 29. Choreography direction: musical phrases and physically readable dance

Use the existing routines as raw material, not a mandate to keep every existing keyframe. A convincing 8-count contains a preparation, a recognizable rhythmic motif, a change in level/direction, and a recovery or transition. Count from the real audio grid; not every beat requires a new footstep.

- Block lower body first. Declare support foot and swing foot per step, move pelvis/center of mass over support, then release the other foot. Add heel/toe roll when supported. A grounded hold is a valid dance beat.
- Retarget licensed dance clips where useful, but inspect actual model proportions and contact. Procedural moves should have arcs, clear weight transfer, shoulder/hip counter-rotation, wrist follow-through, and varied dynamics. Avoid straight-line limb teleportation, locked elbows, constant oscillation or generic bounce.
- Strong group hits should be intentionally synchronized. Personalize secondary motions, expressions, non-leading hands and transitional timing rather than randomly delaying every dancer. Offset only where a ripple/canon is intended.
- Plan formations in floor coordinates. Assign roles and center position; reserve walking lanes and minimum body clearance. Use V/diamond/diagonal/side-by-side/staggered duet when appropriate. Change formation over enough steps; no teleportation within a continuous shot.
- Make gestures comfortably inside rig-specific joint limits throughout animation blending. Clamping is a safety net, not evidence of good choreography. If clamps repeatedly activate, reauthor the pose.
- Slides must show actual downhill travel and contact. A controlled standing slide needs flexed knees, balanced arms, plausible speed and recovery; if the model cannot do it safely, choose a seated slide in suitable clothing or a controlled downhill stepping metaphor. Keep discrete optimization markers distinct from continuous physical motion.

### Ready-to-stage original 8-count phrases

These are proposed building blocks, not copied choreography or verified existing moves. Adapt to song accents and each character's mobility.

**Reverse hook:** 1 shift back onto right foot, 2 transfer back to left, 3 hands gather at chest, 4 rotate hips and torso toward earlier layer, 5 open palm toward target without forcing shoulder, 6 eyes follow target, 7 return torso and reset stance, 8 confident front-facing hit. Wide diagonal master; foot-contact glows only at plants; magenta gradient paths on the backward computation.

**Back-to-back convergence:** 1–2 stand facing outward on separated marks, 3–4 both backstep toward center, 5 glance over shoulders before contact, 6 turn toward one another, 7 exchange surprised smiles, 8 mirrored open-palm pose. Stop with safe separation; no collision or arm contortion. Use diagonal wide then two-shot.

**Retreat/follow duet:** A steps backward while B advances; both maintain a comfortable gap and eye contact, then swap leader at next phrase. Show the movement against a world-fixed grid. Do not have both facing each other and simultaneously moving backward toward each other.

**Gradient relay:** output-side member receives a signal, looks to earlier-layer partner, turns torso, offers it with relaxed elbow; partner anticipates, reaches and receives, reacts, then directs it upstream. Use actual prop trajectory and hand positions. If contact would intersect, transfer across a small visible gap. For groups, ripple only in the intended computation order.

**Learning-rate triptych:** small step and patient expression; large step overshoots with a brief safe wobble; appropriate steps reduce distance on the illustrative loss curve. Present in three panels or match cuts with identical scale and axes. Do not imply larger is always worse or a chosen learning rate universally optimal.

**Signature return:** repeat the recognizable first two counts of the reverse hook, then reveal a new formation or costume/set context and finish facing forward. The recognizable motif matters more than a new routine on every repetition.

## 30. Anime acting, member chemistry and micro-storytelling

Every acting beat has an objective, target, anticipation, action, reaction and recovery. Give each member a distinct reaction style (e.g., HANA openly curious; SHINO composed but secretly amused) without stereotyped or constant cute poses. Keep non-lead members alive through purposeful listening, breathing and eye shifts.

| Micro-scene | Precise acting and coverage | Optional accent |
|---|---|---|
| Thought to answer | eyes shift to chart; head tilts; raise relaxed fist near temple without penetration; hold; eyes widen; lower fist then raise index | tiny glint at realization |
| Wrong answer | compare target/prediction; blink twice; brows lift; glance at partner; shoulders drop slightly | chart error marker, not random red flash |
| Almost bump | outward-facing backsteps converge; glance over shoulder; startled stop; exchange amused smile; recover to hook | short foot skid spark |
| Catch/reassure | A wobbles with knees bent and arms comfortably open; B notices, weight shifts, extends hand; A stabilizes and smiles | small warm shared light |
| Shared discovery | A points at object; B eyes follow; B realizes and turns to A; both smile; A returns to teaching | object highlights precisely |
| Reaching | eyes lead; shoulder and torso turn; hand opens toward prop; hold; slow release | fine particles converge toward palm |
| Playful handoff | B initially misses floating orb by a small margin; reacts, reaches again, catches it; A grins | one small glimmer, no prolonged slapstick |
| Quiet determination | exhale; lower gaze; fist at chest; eyes open with resolve; straighten and step | subtle rim light grows |
| Ending fairy | finish dance, settle weight, look to lens, gentle smile or wink | restrained eye sparkle |

Animate in layers: gaze/eyelids, expression, head, torso, supporting legs, arms/hands, hair/cloth. Let eyes lead a purposeful head turn by a small interval; do not roll eyes unnaturally or apply permanent smiles. Use supported VRM expression shapes, avoid clipping/multiple incompatible expressions. Lip motion follows real vocal intervals; if not phoneme-aligned, keep close-up mouth movement subtle and avoid claiming accurate lip sync. No invented audible reaction or SFX.

Pair interactions should occupy actual shared space. A reaction must follow an observable cause. Give the partner time to see and respond; don't animate two unrelated solo loops with the same timestamp. Hair and cloth follow through and settle; reset springs on discontinuous teleports, not indiscriminately on ordinary cuts between views of continuous motion.

## 31. Art direction: distinct sets with recurring visual identity

A palette change alone is not a new set. Change material language, geometry, lighting, scale, silhouette, and staging while keeping motifs recognizable. Build a few excellent reusable environments, not dozens of shallow presets.

| Set | Art direction | Best use |
|---|---|---|
| Porcelain white studio | matte ivory floor, soft contact shadow, curved white panels, clear colored graph accents, gentle reflections | crisp dance, definitions and visual explanations |
| Black velvet stage | dark matte floor, isolated spotlights, distant star-like points, restrained rims; preserve facial exposure | pause, suspense, dramatic solo |
| Rose candy room | dusty rose gradients, satin/glass shapes, suspended translucent petals or ribbons, warm soft light | playful partner interaction, eureka moments |
| Neural city | layered luminous architecture, grounded pathways, glass nodes at different depths, selective cyan/magenta/gold | forward/backward flow, chorus |
| Holographic lab | restrained neutral surfaces, readable flat board, meaningful pointer-linked objects, fewer particles | rap and teaching |
| Loss valley | curved terrain with visible contours, axis/scale where scientifically needed, stable physical contact, distant horizon | descent and emotional change |

Color motifs connect sets: cyan forward activation, magenta backward gradients, gold optimizer update. Avoid using these science colors in misleading ways; labels and directional symbols supplement color. Each set has foreground/midground/background, but density differs. Use a mix of matte and translucent shapes, varied sizes, purposeful asymmetry, parallax and soft lighting. Avoid repeating identical spheres, ubiquitous grids, neon soup, empty voids and full-screen decorative text. Keep a clean region for idols and graphics.

For every new set, render one face shot, one full-body shot, and one educational layout if applicable. Check subject/background separation, contact shadows, material response, depth, subtitle contrast and mobile legibility. Do not judge solely from a wide establishing view.

## 32. VFX as cause and effect, not decoration

Author events on the actual action/contact timeline, with anchor, trigger, peak, decay, priority and color. Preserve deterministic positions across render chunks. Use existing FX code; add only missing high-value components.

- Footstep: detect/author actual plant; glow at foot-floor intersection; expanding thin ripple then fade, not a glow attached to the moving root. Strong landing produces a larger but brief response.
- Gesture: sample wrist/fingertip history over a short window; trail follows arc, then fades from oldest segment. Stop emitting when gesture ends; no constant hand orb.
- Pointing: pointer endpoint is the specific board element; highlight corresponding node/curve/label; deactivate when focus changes.
- Reach: particles drift toward palm; target must be spatially visible. Keep face and hands readable.
- Handoff: orb follows continuous sender-to-receiver path, emits glint on arrival; receiving actor reacts at arrival, not before.
- Slide: light/small particles originate near contact and move uphill relative to travel; intensity depends on speed; stop when motion stops.
- Spin: a short ribbon follows actual torso/hand rotation; do not wrap face in bloom.
- Pause/drop: ambient motion eases down, motif remains visible, then coordinated release at actual entrance. A single well-timed effect can outperform a screen full of flashes.

Intensity budget: quiet = one small focus accent; verse = local contact/gesture effects; chorus = coordinated environmental response; climax = larger reveal reserved for a genuine payoff. Never obscure face, choreography, scientific data or captions. Decorative light must not be confused with mathematical variables.

## 33. Educational scenes that play like discovery

An idol is visible and meaningfully involved in every scientific insert, as explicitly requested by the owner. Presenters do not merely wave at a board. Use the sequence: pose a question through expression or lyric, show the current state, physically direct attention to the relevant element, animate the mechanism, reveal the result, react. Not every detail needs a separate diagram.

- Neuron: presenter points to inputs/weights/bias, shows weighted sum, then activation.
- Forward pass: reveal input → hidden → output; highlight actual ordered activations. Maintain network orientation across cuts.
- Loss: display prediction and target and a named loss; show how discrepancy maps to it. If using numerical examples, derive them from the implemented model.
- Chain rule/backprop: show a local derivative and upstream contribution; backward magenta flow represents gradients, not literal reversed forward data. Distinguish gradient sign and magnitude where taught.
- Optimizer: separate gold phase with w_new = w_old − eta * gradient; update only after gradients computed in the example.
- Loss landscape: name axes and the represented parameter slice or illustrative function. Mark discrete steps; continuous sliding is a metaphor, not a literal optimization algorithm.
- Overfitting: compare training and unseen/validation points or curves with consistent axes; label illustrative data. Avoid implying all low training loss is overfitting.
- Generalization: show a prediction on new examples, not merely a larger decorative world.

Keep boards at readable orientation. Presenters stand to the side, target exact graph coordinates and look toward them. If labels cannot be read on a phone while the scene plays at speed, simplify/reframe or extend the hold. Do not solve information overload by shrinking type. Original audio is immutable; flag questionable lyrics and provide accurate visual context without rewriting them.

## 34. Backpropagation director's cut proposal (first song only)

These are proposed uses of the existing measured/curated event timeline in BACKPROPAGATION_DIRECTION, not independently verified audio observations. Adjust to actual playback, lyric timing and current cast. Preserve the current female duo for the prototype unless the owner chooses otherwise.

| Existing event time | Proposed treatment and payoff |
|---|---|
| 0–11.75 | Black-stage close-up, HANA notices a small cyan signal; SHINO silhouette; hand reaches from diagonal; opening title stacked and gently scales/softens away. Build toward the first light reveal. |
| 11.75–32.68 | Reveal white studio/network city via matched pose; duo groove and actual forward travel; switch center between lines; presenter activates input and follows it through layers. |
| 32.68–43.7 | Loss mismatch shown beside idol; double take, partner glance, fist-to-temple thought, then local derivative/chain-rule discovery. Shift from white lab to darker stage as tension grows. |
| 43.7–45.45 | Hold gradient orb and a flattering face close-up through the documented instrumental stop; retain small expressive motion, no camera orbit. |
| 45.45–51.5 | Release to a diagonal full-body duo master; complete reverse hook, visible backsteps, actual gradient relay upstream. Avoid the old impossible backward arm pose. |
| 51.5–59.7 | Reveal loss valley with visible slope; peek, knees bend, actual descent, hair follow-through, startled reaction and stable recovery. Presenter and discrete GD markers remain readable. |
| 59.7–73.8 | Rose/pink or contrasting studio match cut; reverse wave duet, near-bump or retreat/follow interaction, gold parameter update as separate phase. Backward-to-forward payoff. |
| 73.8–75.35 | Intimate two-shot or one beauty shot with partner reaction for the documented a cappella hold. No gratuitous effects. |
| 75.35–90.26 | White/hologram rap set; SHINO points at LR and fitting graphs, HANA demonstrates differences in step size and reactions; stable board shots intercut with confident medium rap shots. |
| 90.26–105.05 | Dawn valley or black/soft studio; quiet face, reach toward distant light, partner notices; gradually expand the environment. |
| 105.05–108.74 | Tight close-up or pair shot; alternate expressions only on meaningful accents, save the wide reveal. |
| 108.74–123.4 | Largest neural-city reveal; signature hook returns with new pair formation and upstream signal; second descent varies framing and reaction, not scientific meaning. |
| 123.4–end | Backward/forward weaving, return to original motif, group victory pose then ending fairy or shared smile; settle lights. Preserve unlisted sung regions and verify final line timing. |

Do not treat timestamps as automatic cut boundaries. Choose cuts on the actual phrase/action. Prefer improving the 43.7–74.92 excerpt first, then rap/bridge, then whole song. A complete first song remains the scope; no YouTube integration, no implementation of remaining songs yet.

## 35. Production and approval gates (mandatory release constraints)

The coding agent must not mark a fix verified from code changes, a counter, or a few stills alone. The older IMPLEMENTATION_STATUS is a report, not independent verification. Apply the following acceptance process to new output, not old previews.

1. P0 wardrobe/framing and anatomy first. Use opaque appropriate dancewear; never show underwear or use upskirt/intimate-focus compositions even if safety shorts exist. If an outfit remains problematic, use appropriate trousers, leggings or a different licensed costume. Inspect all delivered frames for exposure via full playback and targeted frame inspection; full-frame-rate diagnostic scans where feasible. Sparse sampling and a texture-zone scan cannot prove absence of problematic angles.
2. Inspect every reused routine and animation blend that showed abnormal arm rotation; require no visually unnatural joint poses. High clamp counts or residual shoulder flags trigger review, not a pass. Inspect at normal playback and slow/stepped playback; use side/front diagnostic renders. Do not hide defects by cutting away.
3. Validate scientific data and subtitle timing; retain flagged low-confidence lyric intervals for review. No unauthorized audio modification. Confirm both landscape and portrait.
4. Produce a 20–35 s director's cut with a full hook, an interpersonal moment, a facial shot, a science-presenter moment and a meaningful musical contrast where present. Review with sound at normal speed. Record issue timestamps and before/after evidence.
5. Check every shot's composition, motion extrema and transitions. A contact sheet is useful for coverage, not for verifying weight transfer, slide motion, lip sync or editing rhythm.
6. Review final full MV and portrait clips at normal playback; inspect difficult sequences slowly. If reviewer cannot play audio/video, say so and mark timing/motion verification pending. Do not claim subjective beauty automatically.
7. Save final render provenance (git commit, source audio hash, asset/config hashes, dimensions, frame rate, actual inspected ranges, reviewer, unresolved issues). Update IMPLEMENTATION_STATUS with evidence paths; do not upgrade unrelated rows without proof.

Suggested qualitative rubric (1–5, descriptive not a scientific metric): idol appeal, believable movement, partner chemistry, musical synchronization, shot composition, set design, emotional arc, educational clarity, typography/subtitles, overall replay appeal. A score of 3 means functional but obviously improvable; 5 means convincing and polished for this project. Do not average away a P0 failure. Owner review, rather than an agent's self-score, decides artistic acceptance. Prioritize weakest visible result over new infrastructure.

## 36. Implementation order and references

Keep the existing Three.js/VRM/Puppeteer pipeline and current assets where working. No paid API, no new broad architecture, no scope creep. Verify current scripts and scene files before changing them. Reproduce setup on other machines using the existing setup/download manifests; save generated assets separately. Keep original audio, private inputs, credentials and large renders out of public Git. No YouTube integration.

Recommended next iteration: (a) regression fix P0 across full timeline, (b) make one chorus master dance/duet and its close-up coverage convincing, (c) improve 3–4 meaningful set changes and music-event edit, (d) improve science pointing and slope, (e) full MV/portrait renders. Implement optional polish only where it improves visible footage.

Professional references used to inform this supplement (general principles; not instructions to replicate protected choreography, costumes, sets or any existing MV):
- [Sam Son interview, Weverse Magazine](https://magazine.weverse.io/article/view/1061?lang=en) — tailor performance and framing to group identity and size.
- [Director Shin Hee-won interview, Korea.net](https://www.korea.net/NewsFocus/HonoraryReporters/view?articleId=275389&pageIndex=1) — preproduction grounded in artist, song and choreography.
- [Director team interview, Korea.net](https://www.korea.net/NewsFocus/HonoraryReporters/view?articleId=207348) — concept development and coordinated production/postproduction.
- [YG Entertainment on performance production](https://ygfamily.com/en/news/report/7541) — performance and editing treated together.
- [Animation Mentor: believable weight](https://www.animationmentor.com/blog/how-to-create-believable-weight-in-animation/) — weight, timing and motion arcs.
- [Animation Mentor: staging](https://www.animationmentor.com/blog/tutorial-use-character-staging-to-guide-viewer-focus/) — direct attention through pose and composition.
- [Learn About Film: continuity](https://learnaboutfilm.com/film-language/sequence/) and [eyeline/180-degree rule](https://learnaboutfilm.com/film-language/sequence/180-degree-rule/) — spatial continuity and motivated coverage.

The numerical defaults, original choreography ideas, sets, event treatments and review rubric above are project-specific proposals, not claims about a universal K-pop standard. They require actual rendered validation and owner feedback.
