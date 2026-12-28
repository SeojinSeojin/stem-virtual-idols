// Quiz sound effects, synthesised from the compiled episode timeline (no samples, nothing to license).
// cues(ep) -> what plays when; renderSound(ep, music?) -> stereo Float32 at 48 kHz. Pure and deterministic.
export const SR = 48000;
const TAU = Math.PI * 2, hz = (midi) => 440 * 2 ** ((midi - 69) / 12), PENTA = [0, 2, 4, 7, 9];
const scale = (i) => 72 + 12 * Math.floor(i / 5) + PENTA[((i % 5) + 5) % 5];
const VOICE = { seol: 79, bomi: 84, haeon: 76, yul: 74 }; // each idol's caption blip has its own pitch
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };

// speed quiz: `sound` in the episode picks each cue (or 'none'); every cue sits exactly on its timeline event
export const SPEED_SOUNDS = { countdown: { tick: { name: 'tick', midi: 86, g: 0.62 }, blip: { name: 'pop', midi: 84, g: 0.55 } }, reveal: { ding: { name: 'ding', midi: 79, g: 0.75 }, chime: { name: 'chime', midi: 72, g: 0.6 } }, transition: { whoosh: { name: 'whoosh', g: 0.42 }, pop: { name: 'pop', midi: 76, g: 0.5 } } };
function speedCues(ep) {
  const want = { countdown: 'tick', reveal: 'ding', transition: 'whoosh', ...ep.spec.sound }, out = [], add = (t, kind, o) => { if (want[kind] === 'none') return; const c = SPEED_SOUNDS[kind][want[kind]]; if (!c) throw new Error(`${ep.spec.id}: unknown ${kind} sound "${want[kind]}"`); out.push({ t: Math.round(t * 1000) / 1000, kind, ...c, ...o }); };
  for (const q of ep.rounds) { add(q.t0, 'transition'); for (let s = 0; q.think + s < q.reveal - 1e-6; s++) add(q.think + s, 'countdown', s === Math.ceil(q.reveal - q.think) - 1 ? { g: 0.8 } : {}); add(q.reveal, 'reveal'); }
  add(ep.phases.outro[0], 'transition'); out.push({ t: ep.phases.outro[0] + 0.3, name: 'bell', midi: 79, g: 0.45 }); for (const l of ep.lines) out.push({ t: l.t0, name: 'blip', midi: VOICE[l.who] ?? 79, g: 0.3 }); return out.sort((a, b) => a.t - b.t);
}
export function cues(ep) {
  if (ep.cues) return ep.cues.map((c) => ({ ...c })).sort((a, b) => a.t - b.t); // content studio episodes compile their own cue list
  if (ep.rounds) return speedCues(ep);
  const P = ep.phases, e = ep.spec, out = [], add = (t, name, o = {}) => out.push({ t: Math.round(t * 1000) / 1000, name, ...o });
  add(0.02, 'whoosh', { g: 0.5 });
  e.options.forEach((_, i) => add(0.2 + i * 0.09, 'pop', { midi: scale(i), g: 0.45, pan: (i / Math.max(1, e.options.length - 1) - 0.5) * 0.5 }));
  // countdown: one tick a second, clearer for the last three
  for (let k = Math.floor(P.think[1] - P.think[0]); k >= 1; k--) add(P.think[1] - k, 'tick', { g: k <= 3 ? 0.62 : 0.26, midi: k <= 3 ? 88 : 83 });
  add(P.suspense[0], 'riser', { dur: P.suspense[1] - P.suspense[0], g: 0.4 });
  add(P.reveal[0], 'chime', { midi: 72, g: 0.8 }); add(P.reveal[0], 'thump', { g: 0.6 });
  // a guess sounds the same whether it is right or wrong, so it never gives the answer away
  for (const p of ep.picks) add(p.t0, 'pop', { midi: 76, g: 0.7 });
  for (const l of ep.lines) add(l.t0, 'blip', { midi: VOICE[l.who] ?? 79, g: 0.3 });
  ep.steps.forEach((s) => {
    add(s.t0, 'whoosh', { g: 0.35 });
    if (s.show === 'hops') e.puzzle.demoPath.forEach((f, i) => { const t = s.t0 + 0.5 + i * 0.42; if (t < s.t1 - 0.2) add(t, 'pluck', { midi: scale(Math.round((f - e.puzzle.start) / 3)), g: 0.4 }); });
    if (s.show === 'cases') for (let i = 0; i < 4; i++) add(s.t0 + 0.45 + i * 0.75, 'pop', { midi: scale(i), g: 0.45 });
    if (s.show === 'fake') add(s.t0 + 0.1, 'thump', { g: 0.5 });
    if (s.show === 'late') add(s.t0 + 2.1, 'thump', { g: 0.5 });
  });
  add(P.outro[0], 'whoosh', { g: 0.35 }); add(P.outro[0] + 0.15, 'bell', { midi: 79, g: 0.5 });
  return out.sort((a, b) => a.t - b.t);
}

// ---------- instruments: (seconds since onset, cue, noise) -> sample ----------
const env = (t, a, d) => Math.min(1, t / a) * Math.exp(-t / d);
const tone = (t, m, d) => { const w = TAU * hz(m) * t; return env(t, 0.003, d) * (Math.sin(w) + 0.22 * Math.exp(-t / 0.03) * Math.sin(3.93 * w)); };
const bellAt = (t, m, d) => { const w = TAU * hz(m) * t; return env(t, 0.004, d) * (Math.sin(w) + 0.35 * Math.exp(-t / 0.35) * Math.sin(2.0 * w) + 0.16 * Math.exp(-t / 0.12) * Math.sin(4.2 * w)); };
const run = (t, notes, gap, d) => notes.reduce((s, m, i) => s + (t >= i * gap ? bellAt(t - i * gap, m, d) : 0), 0);
const INST = {
  pop: { dur: 0.3, f: (t, c) => { const f0 = hz(c.midi); return 0.8 * env(t, 0.002, 0.05) * Math.sin(TAU * (f0 * t + f0 * 0.35 * 0.02 * (1 - Math.exp(-t / 0.02)))); } },
  tick: { dur: 0.12, f: (t, c, n) => 0.7 * env(t, 0.0008, 0.016) * (Math.sin(TAU * hz(c.midi) * t) + 0.25 * n) },
  blip: { dur: 0.3, f: (t, c) => 0.6 * (tone(t, c.midi, 0.05) + (t > 0.07 ? tone(t - 0.07, c.midi + 5, 0.06) : 0)) },
  pluck: { dur: 0.8, f: (t, c) => 0.7 * tone(t, c.midi - 12, 0.18) },
  thump: { dur: 0.45, f: (t) => env(t, 0.003, 0.11) * (Math.sin(TAU * (62 * t + 3.2 * (1 - Math.exp(-t / 0.03)))) + 0.35 * Math.sin(TAU * 190 * t) * Math.exp(-t / 0.04)) },
  chime: { dur: 2.6, wet: 0.35, f: (t, c) => 0.34 * run(t, [0, 4, 7, 12, 16].map((k) => c.midi + k), 0.07, 0.75) },
  ding: { dur: 1.3, wet: 0.25, f: (t, c) => 0.5 * run(t, [c.midi, c.midi + 5, c.midi + 9], 0.06, 0.34) },
  bell: { dur: 2.4, wet: 0.35, f: (t, c) => 0.36 * run(t, [c.midi, c.midi + 5], 0.13, 0.7) },
  whoosh: { dur: 0.42, noise: (u) => 500 + 2600 * Math.sin(Math.PI * u), f: (t, c, n) => 0.9 * n * Math.sin(Math.PI * Math.min(1, t / 0.42)) ** 2 },
  riser: { noise: (u) => 400 + 4200 * u * u, f: (t, c, n) => { const u = t / c.dur, cut = Math.min(1, (c.dur - t) / 0.05), beat = t % 0.65; return cut * (0.8 * u * u * n + 0.16 * u * Math.sin(TAU * (220 * t + (110 * t * t) / c.dur))) + 0.9 * cut * env(beat, 0.004, 0.08) * Math.sin(TAU * 70 * beat); } },
};

// Fits a finished song to an episode without stretching or looping it. It opens the video, and the cut hides in the suspense dip: the
// song comes back on the reveal at the earliest downbeat from which its own ending still fits, so the video ends where the song ends.
export function arrange(track, ep, { downbeats, end }) {
  if (ep.rounds) { // speed quiz: one uncut stretch of the song that ends with the video
    const from = [0, ...downbeats].find((d) => end - d <= ep.duration); if (from === undefined) throw new Error(`${ep.spec.id}: this track has no downbeat close enough to its end`);
    const d0 = Math.round(from * SR); return { from, music: track.map((x) => Float32Array.from({ length: Math.round(ep.duration * SR) }, (_, i) => (x[d0 + i] || 0) * Math.min(1, i / (0.02 * SR)))) };
  }
  const N = Math.round(ep.duration * SR), t = ep.phases.reveal[0], cut = Math.round(t * SR), from = downbeats.find((d) => end - d <= ep.duration - t) ?? downbeats.at(-1), F = Math.round(0.02 * SR), d0 = Math.round(from * SR);
  if (t > end || end - from > ep.duration - t) throw new Error(`${ep.spec.id}: this track does not fit the episode`);
  return { from, music: track.map((x) => { const y = new Float32Array(N); for (let i = 0; i < cut - F; i++) y[i] = (x[i] || 0) * Math.min(1, (cut - F - i) / (0.4 * SR)); for (let i = cut - F; i < N; i++) y[i] = (x[d0 + i - cut] || 0) * Math.min(1, (i - cut + F) / F); return y; }) };
}

// music: optional [left, right] at 48 kHz; it plays under the effects, dips for the suspense and comes back on the reveal
export function renderSound(ep, music, o = {}) {
  const N = Math.round(ep.duration * SR), L = new Float32Array(N), R = new Float32Array(N), wet = new Float32Array(N);
  const key = o.transpose || 0; // move the pitched effects into the song's key
  cues(ep).forEach((c, ci) => {
    if (music && !ep.rounds && c.name === 'tick' && c.g < 0.5) return; // with music only the last three seconds tick
    if (c.midi) c.midi += key; const I = INST[c.name]; if (!I) throw new Error(`unknown sound "${c.name}"`); const dur = c.dur || I.dur, n0 = Math.round(c.t * SR), len = Math.round(dur * SR), rand = rng((ep.spec.seed || 1) * 1009 + ci), pan = c.pan || 0; let lo = 0, bp = 0;
    for (let i = 0; i < len && n0 + i < N; i++) {
      const t = i / SR; let n = rand() * 2 - 1;
      if (I.noise) { const f = 2 * Math.sin((Math.PI * I.noise(i / len)) / SR); lo += f * bp; bp += f * (n - lo - 0.8 * bp); n = bp; } // sweeping band-pass
      const tail = Math.min(1, (len - i) / (0.02 * SR)), x = c.g * tail * I.f(t, c, n);
      L[n0 + i] += x * (1 - Math.max(0, pan)); R[n0 + i] += x * (1 + Math.min(0, pan)); wet[n0 + i] += x * (I.wet || 0.08);
    }
  });
  for (const [ch, taps] of [[L, [1483, 1867, 2371, 2999]], [R, [1559, 1933, 2281, 3119]]]) for (const d of taps) { // small room
    const buf = new Float32Array(d); let k = 0, lp = 0; for (let i = 0; i < N; i++) { const y = buf[k]; lp += 0.45 * (y - lp); buf[k] = wet[i] + 0.78 * lp; k = (k + 1) % d; ch[i] += 0.25 * y; }
  }
  const P = ep.phases, mg = o.musicGain ?? 0.5, ramp = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  for (let i = 0; i < N; i++) {
    const t = i / SR, end = Math.min(1, (N - 1 - i) / (0.3 * SR));
    if (music) { const dip = ep.rounds ? 1 : 1 - 0.8 * (ramp(t, P.suspense[0] - 0.2, P.suspense[0] + 0.3) - ramp(t, P.reveal[0] - (o.fitted ? 0.02 : 0), P.reveal[0] + (o.fitted ? 0 : 0.15))), g = mg * dip * Math.min(1, t / 0.1) * Math.min(1, (ep.duration - t) / (o.fitted ? 0.3 : 1.5)); L[i] += g * (music[0][i] || 0); R[i] += g * (music[1][i] || 0); }
    for (const c of [L, R]) { const x = c[i] * end * 0.8, a = Math.abs(x); c[i] = a < 0.6 ? x : Math.sign(x) * (0.6 + 0.2 * Math.tanh((a - 0.6) / 0.2)); } // never above 0.8 (-1.9 dBFS)
  }
  return [L, R];
}
export function wav([L, R]) {
  const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(L[i] * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * 32767), 46 + i * 4); } return b;
}
