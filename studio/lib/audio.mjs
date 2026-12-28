// Soundtrack of one episode: effect cues from the timeline plus a quiet bed (synthesised, or the PRISM song the owner chose for quizzes).
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { renderSound, wav, SR } from '../../quiz/audio/sound.mjs'; import { bed } from './beds.mjs'; import { ROOT, sha } from './load.mjs';
export function soundtrack(c, file) {
  const e = c.spec, name = e.music, N = Math.round(c.duration * SR); let music = null, o = { musicGain: 0.62 };
  if (name === 'prism') {
    const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'quiz/audio/music.json'))).prism, f = path.join(ROOT, S.file); if (!fs.existsSync(f)) throw new Error(`${S.file} is missing; restore it with:\n  ${S.restore}`); if (sha(fs.readFileSync(f)) !== S.sha256) throw new Error(`${S.file} is not the original track`);
    const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-i', f, '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }), x = new Float32Array(new Uint8Array(r.stdout).buffer), from = [0, ...S.downbeats].find((d) => S.end - d <= c.duration) ?? 0, a = Math.round(from * SR); // uncut: ends with the song's own ending when the episode is long enough
    const start = c.duration > S.end ? Math.round((c.duration - S.end) * SR) : 0; music = [0, 1].map((ch) => Float32Array.from({ length: N }, (_, i) => (i < start ? 0 : (x[2 * (a + i - start) + ch] || 0) * Math.min(1, (i - start) / 960)))); if (start > 0) { const b = bed('quiz', c.duration); for (const ch of [0, 1]) for (let i = 0; i < N; i++) music[ch][i] = music[ch][i] * 0.3 + (i < start ? b[ch][i] : 0); } else for (const ch of music) for (let i = 0; i < N; i++) ch[i] *= 0.3; o = { musicGain: 0.8, transpose: S.transpose };
  } else if (name !== 'none') music = bed(name, c.duration);
  fs.writeFileSync(file, wav(renderSound({ cues: c.cues, rounds: [], duration: c.duration, phases: {}, spec: { id: e.id, seed: e.seed || 7 } }, music, o)));
  level(file, name === 'prism');
}
// Phones are quiet and YouTube never turns a video up: bring the mix to -16 LUFS. Beds and effects go through a limiter; the song only gets plain gain.
function level(file, song) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr, I = +(r.match(/I:\s+(-?[\d.]+) LUFS/g) || []).pop()?.match(/-?[\d.]+/)[0], P = +(r.match(/Peak:\s+(-?[\d.]+) dBFS/) || [])[1];
  if (!Number.isFinite(I) || !Number.isFinite(P) || I < -50) return; const g = Math.max(-6, Math.min(song ? -1.5 - P : 7, -16 - I)), tmp = file + '.level.wav';
  const x = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-af', `volume=${g.toFixed(2)}dB${song ? '' : ',alimiter=limit=0.8:attack=2:release=60:level=false'}`, '-ar', String(SR), '-c:a', 'pcm_s16le', tmp]); if (x.status) throw new Error(x.stderr.toString()); fs.renameSync(tmp, file);
}
