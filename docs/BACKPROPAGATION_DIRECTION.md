# Backpropagation: Song Direction

Inputs: `songs/01-backpropagation/audio.mp3` (141.16 s, 48 kHz stereo, Suno) and `lyrics.txt`. All times below are **measured** (alignment.json / beats.json / events.json). BPM 129.2 (beat ≈ 0.464 s).

## Treatment (PRODUCTION_BIBLE §26)
1. **Premise / conflict:** two idols travel forward through a living neural network, give a wrong answer, and must go *backward*, passing the error signal upstream, to learn. Conflict: the urge to keep moving forward vs the need to look back at mistakes.
2. **Motif (prop):** the magenta *gradient orb*. Beginning: HANA cradles it in the 43.7 s silence. Development: relayed upstream between members in every chorus. Payoff: in the final chorus it reaches the input layer, the network turns gold (trained), and the duo faces forward together.
3. **Sets with roles:**
   - black velvet stage: suspense, pauses, breakdown
   - neural city: forward/backward flow, choruses
   - rose candy room: playful partner interaction, the update
   - porcelain white studio: "going backward to move forward", the clean reset, outro chant
   - holographic lab: rap teaching
   - loss valley: descent and dawn reflection
4. **Hook (`backprop8`, reverse hook):** 1 R back, 2 L back, 3 hands gather at chest, 4 hips and torso turn toward the earlier layers, 5 open palm toward them (no forced shoulder), 6 eyes follow, 7 return to front, 8 confident front hit. The first two counts are the recognizable motif and return in every chorus. Variation: `backwave8`.
5. **Member roles:**
   - HANA (center, openly curious; gestures: reaching, eureka finger)
   - SHINO (composed, secretly amused; rap lead and teacher; gestures: precise pointing, wink)
   - Relationship: SHINO steadies and teaches; HANA discovers and shares.
6. **Concept map:** see the science requirements below (neuron board → forward pulse → pred/target board → chain-rule board → magenta relay → valley descent with discrete GD markers → gold update → LR triptych → overfit board).
7. **Timeline:** the measured events table below. Unlisted sung regions are flagged.
8. **Key images:**
   - opening: HANA's face in the black void with a small cyan signal
   - first reveal: the 11.75 s drop into the network
   - contrast: the white studio back-to-back convergence and the dawn valley
   - climax: the 108.74 s drop with the relay reaching the input layer
   - ending: a shared smile and heart pose as the lights settle

## Scientific concepts (as sung)
neuron, weights and bias, activation, layers, forward propagation, prediction, loss function, chain rule, gradient, backpropagation, gradient descent, loss decrease, parameter update ("information"), learning rate (too fast / too slow), epochs, training data, overfitting, unseen data, generalization.

**Accuracy notes** (lyrics unchanged, visuals avoid misconceptions):
- "Gradient, 어디를 바꿔야 할지": the gradient points toward *increase*. The visuals step along **−∇L**.
- "뒷걸음질로 찾은 direction": backprop finds gradients; the step direction is the negative gradient. Shown as such.
- "실수마저 나의 information": the update phase (gold) is shown **after** the backward pass (magenta).

## Emotional narrative
Awakening → forward journey → wrong answer (shock) → looking back → holding the gradient (pause) → backward pass with the gradient passed between members → sliding down the loss → update → SHINO's training arena (rap) → dawn reflection → reunion at the minimum → final growth and joy.

## Cast and voice
Female duo: HANA (center, verses and bridge) and SHINO (rap lead, chorus partner). Measured median vocal F0 is 309–391 Hz in every section. Singer per line: `storyboard.singers` (call and response in the choruses).

## Musical event timeline (curated: `events.json`)
| t (s) | event | response |
|---|---|---|
| 0–11.75 | whispered intro | dark network, curled performers, wake |
| 10.9–11.75 | pause | eye close-up |
| 11.75 | drop (beat enters) | flash, wide push-in, groove8 |
| 15.6 | verse | walk forward through the layers |
| 32.68 | "loss function" | red flash, stumble, wobble, confused |
| 37.28 | pre-chorus | look back, think, chain rule |
| 43.7–45.45 | **full instrumental stop** | freeze, HANA holds the gradient orb, eye close-up |
| 45.45 | chorus drop | gradient pass and backprop8 |
| 51.5 | "Down, down" | valley: peek → slide → recover |
| 59.7 | chorus line 19 | backwave8 pass (epoch 2) |
| 62.8 | "information" | update (gold) + reverse wave |
| 66.6 | "Going backward to move forward" | back 3 beats, wobble/catch, forward |
| 73.8–75.35 | a cappella hold | heart / wink close-up |
| 75.35 | rap entrance | SHINO teaches learning rate |
| 77.0 / 78.9 | too fast / too slow | leaps / tiptoes |
| 82.7–88.1 | overfitting | SHINO teaches the overfit board, HANA confused |
| 90.26 | bridge | dawn valley, letterbox, silhouette |
| 99.5–105.05 | build | rising light, reach to the sky |
| 105.05–108.74 | breakdown (bass filtered) | close-up flicker, face-to-face |
| 108.74 | biggest drop | pass again (epoch 3) |
| 114.6 | "Down, down" | second slide |
| 118.4 | "I'm not who I was yesterday" | determined → joy, update |
| 123.4–130.8 | chant + unlisted repeats | weave backward and forward |
| 130.82–136.35 | climax | reverse wave, victory |
| 136.35 | band stop | heart pose, fade |

Unlisted sung regions (from QC): 11.6–15.6, 109.0–110.9 and 126.8–131.6 (repeats, subtitled via `alignment_overrides.json`, flagged for review). Low-confidence line: 41 "Backpropagation" (131.68 s, conf 0.15).

## Signature choreography
`backprop8` (choruses 1 and 3) and `backwave8` (chorus 2), with the gradient orb passed front → back. Verified frame by frame after the P0 fix (`output/01-backpropagation/qa/inspect/`).

## Scene / palette (current, to be expanded per the latest direction)
Neon network city (verse/chorus/rap, moods: intro, verse, error, pre, pause, chorus, rap, breakdown, final, end) and the loss valley (slides, dawn bridge).
**Planned:** rotate in a white studio, a black stage, a pink set and a hologram lab (see IMPLEMENTATION_STATUS).

## Camera direction
See `storyboard.json` (`shots`, generated by `src/storyboard/backpropagation.py`). Key rules: world-fixed cameras for backward travel, three-quarter in-bowl cameras for slides, the TEACH framing for boards, eye close-ups at pauses, el ≥ 6° on body shots.

## Science visualization requirements
- Network: arches of nodes along Z (input far, output near); edge color = sign, thickness = |w|.
- Forward pulse cyan, backward magenta (brightness ∝ |∂L/∂w|), update gold with weights interpolated between epochs.
- Panels: neuron (real h¹₁ values), pred-vs-target, chain rule (real local derivatives), learning-rate comparison, overfitting (degree 9 vs 3, illustrative data), train/val (illustrative), update rule.

## Current problems / status
- P0 underwear: fixed at the source (safety shorts) and scanned. See IMPLEMENTATION_STATUS for numbers.
- P0 arms: root cause fixed (hinge IK). Frame-by-frame inspection done for the signature move.
- Remaining: set variety, title redesign, spin/landing FX, layer highlight on pointing, final full render, and shorts.
