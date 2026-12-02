# Attention: Song Direction (song #2)

Inputs: `songs/02-attention/audio.mp3` (137.64 s, 48 kHz stereo, Suno; sha256 `90c49f7e…d1e9`, recorded in `work/02-attention/audio.sha256`) and `lyrics.txt`. BPM 112.3 (beat ≈ 0.534 s). All times are **measured** (alignment.json, alignment_overrides.json, beats.json, events.json).

## Treatment
1. **Premise:** two idols learn to *read between the lines*. A sentence is split into tokens, each token asks the others what it means (query), the others answer (key), and the meaning gathers from whoever matters most (value, weighted sum). Emotional line: noticing each other → connecting → choosing the next word together.
2. **Motif (props):** three lights: query **cyan**, key **magenta**, value **gold**. Intro: one light per word. Pre-chorus: HANA holds the query light and SHINO the key light; they meet in a violet "dot product" light. Chorus: a gold light gathers between them ("필요한 의미를 모아 하나로"). Final chorus: cyan → gold connection.
3. **3D concept object:** the sentence *The cat sat because it was tired* floats as glass word tiles in the set (`src/web/src/tokenworld.js`). Attention is drawn as light beams between tiles whose brightness comes from the real attention matrix (`attn.js`). Modes: split (tokenization), all (self-attention web), beams (one query), heads (multi-head colours), mask (future veiled), gen (one word at a time, with candidate next tokens floating above).
4. **Sets with roles (v2: every set exists only in this song, `src/web/src/props_attn.js`):**
   - black spotlight: intro (three lights) and the query/key duet + full stop
   - **word library**: verse (tokenization, embedding, positional encoding, the break, context clues); letters drift up out of open books; the sentence lies on the floor and each member steps onto her word ("the place where you stood")
   - **iris stage**: choruses, autoregressive "world opens", final chorus, ending (attention = looking closer; pupil pulses on the beat)
   - **attention theatre**: "pay attention" + interpretation; seven spotlights, one per token, brightness = the real attention weights (query sweeps; fixed on "it" during interpretation, so "cat" is brightest)
   - **prism room**: multi-head (one beam split into four head-coloured beams)
   - **transformer tower**: the rap (stacked layers above/below the glass stage, residual light pipes; "deeper we go" cranes down through the layers); words appear on the glass under their feet on "one more word"
   - **lantern lake at dawn**: bridge + near-silent bar; HANA reaches for the brightest candidate lantern ("tired 0.60")
5. **Hook (`attn8`):** 1 left hand beside the eye → 2 points out along a beam ("attention"), 3–4 the same on the right ("attention"), 5 both arms open wide (self-attention looks at every token), 6 gather to the chest (weighted sum), 7 push forward as one, 8 cute index-up hit with a head tilt. Hands stay beside the head, never over the face.
6. **Member roles:** HANA (curious, discovers; the query), SHINO (cool, secretly amused; the key and the rap teacher). Same duo as song 1 (group continuity).

7. **Board reactions (v2):** every board beat changes who reacts and how. Embedding: SHINO teaches, HANA beside the board is surprised (`boardWow`). Positional encoding: HANA teaches, SHINO nods, impressed (`boardNod`). Context clues: HANA "aha" then claps (`boardCheer`). Dot product: HANA is surprised by her own score. Relations: HANA claps and points. Weighted sum: SHINO's fighting fists (`hwaiting`). Multi-head: HANA wow → excited. FFN: HANA claps. LayerNorm: HANA balances beside the board. Causal mask: HANA tries to peek, pouts, flustered. Next token: SHINO cool → determined fists.

## Scientific content and accuracy
Concepts as sung: tokens, embedding, positional encoding, context/ambiguity, query, key, dot product, softmax, self-attention, weighted sum, multi-head, residual connection, feed-forward network, layer normalization, stacked transformer layers, causal mask, next-token prediction, autoregressive generation, sampling.
- Every number in the panels is computed live in `src/web/src/attn.js`: X = E + 0.25·PE (sinusoidal), Q = X·W_Q, K = X·W_K, V = X·W_V, A = softmax(QKᵀ/√d) with d = 4, out = A·V, causal mask = −∞ above the diagonal, LayerNorm (x − μ)/σ, next-token softmax.
- Embeddings, projection weights, the 2-D embedding map, the "bank" similarity scores, the next-token logits and the subword split are **illustrative** and labelled as such on screen. The computations applied to them are exact (head 1: "it" → "cat" = 0.92; LayerNorm output mean 0.00, variance 1.00; P(tired) = 0.60).
- Head 2 is a previous-token head built from the position code; it is shown with the causal mask (decoder-style), where it is exact.
- LayerNorm panel notes that the learned γ/β are omitted. FFN shows the standard form W₂·ReLU(W₁x + b₁) + b₂ with the usual 4× hidden width.
- Lyrics are unchanged. No scientifically questionable lines found; "Softmax, 비중을 나눠 가져" is shown literally as weights that sum to 1.

## Musical event timeline (curated: `events.json`)
| t (s) | event | response |
|---|---|---|
| 0–11.0 | whispered intro | three lights, wake, title 5.2–9.6 |
| 10.6–11.0 | gap | eye close-up |
| 11.0 | beat enters | word library reveal, tokens split, drop hit |
| 26.29–28.47 | mid-verse break (no drums) | HANA thinks in close-up ("같은 단어라도") |
| 37.06 | pre-chorus | spotlight duet, query/key lights |
| 43.75–45.88 | **full instrumental stop** | SHINO presents softmax, beams show the weights |
| 45.88 | chorus drop | `attn8` hook on the iris stage, token web |
| 76.2 | rap | transformer tower |
| 92.2 | "Autoregressive" | stage + tower activation wave |
| 96.3 | bridge | lantern lake at dawn, letterbox |
| 98.3–104.8 | bass returns | constellations awaken |
| 104.8–106.97 | near-silent bar | face to face ("The context brings me closer") |
| 106.97 | final drop | hook + first firework volley |
| 118.15–126.2 | "One word at a time" ×2, "Attention" ×2 (retimed) | weave one step per word, close-ups, hook |
| 124.46–131.0 | climax | biggest firework volley, then "Read between the lines" close-ups |
| 131.0 | band settles | heart shell, wide with the token web, end card 133.6 |

Alignment notes: lines 0–37 forced-aligned (confidence 0.44–0.95). Lines 38–40 were mis-placed by the aligner (0.0–0.38) and are **retimed** in `alignment_overrides.json` from the vocal-stem energy and the free transcription, plus two repeats as `extra_lines`. All flagged `needs_review`.

## Vocal analysis
pYIN on the Demucs vocal stem: median F0 277–311 Hz in all sections except the rap (237 Hz); ≤ 2 % of voiced frames below 165 Hz. Consistent with female vocals. Pitch does not establish singer identity or count.

## Spectacle escalation
Restrained intro and verse → the attention theatre's weight-driven spotlights on "pay attention" (chorus 2) → tower activation wave on "Autoregressive" → constellations awaken in the bridge build → fireworks on the final drop (5 shells) → climax volley (13 shells, 124.5–130.3) → one heart shell at 131.2 → two slow gold willows at 133.8 / 134.5.

## Status
v2 storyboard (new sets, board reactions, floor word tiles), see IMPLEMENTATION_STATUS for what has been rendered and inspected.
