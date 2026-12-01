"""Candidate musical-event detection -> work/<song>/event_candidates.json.

Cues (not ground truth): per-bar RMS of the instrumental stem, low-band (<150 Hz)
energy (kick/bass), spectral flux (onset strength), vocal RMS. Candidates:
  drop/entrance : bar energy jumps >= +0.18 (normalized) vs the previous 2 bars
  break/pause   : bar low-band energy falls below 35% of the local median
  build         : >= 3 consecutive bars of rising onset density before a drop
  vocal_in/out  : vocal activity transitions (>= 1 bar)
The curated, editable timeline lives in songs/<song>/events.json.
"""
import json
import sys
from pathlib import Path

import librosa
import numpy as np


def main(song_dir):
    song = Path(song_dir)
    work = Path("work") / song.name
    bt = json.loads((song / "beats.json").read_text())
    db = np.array(bt["downbeats"])
    inst, sr = librosa.load(work / "demucs/htdemucs/audio/no_vocals.wav", sr=22050)
    voc, _ = librosa.load(work / "demucs/htdemucs/audio/vocals.wav", sr=22050)
    hop = 512
    S = np.abs(librosa.stft(inst, hop_length=hop))
    freqs = librosa.fft_frequencies(sr=sr)
    low = S[freqs < 150].sum(0)
    rms = librosa.feature.rms(S=S)[0]
    flux = librosa.onset.onset_strength(S=librosa.amplitude_to_db(S), sr=sr)
    vr = librosa.feature.rms(y=voc, hop_length=hop)[0]
    t = librosa.frames_to_time(np.arange(S.shape[1]), sr=sr, hop_length=hop)

    def per_bar(x):
        out = []
        for a, b in zip(db, list(db[1:]) + [bt["duration"]]):
            m = (t >= a) & (t < b)
            out.append(float(x[m].mean()) if m.any() else 0.0)
        out = np.array(out)
        return (out - out.min()) / (np.ptp(out) + 1e-9)

    E, L, F, V = per_bar(rms), per_bar(low), per_bar(flux), per_bar(vr)
    ev = []
    for i in range(len(db)):
        prev = E[max(0, i - 2):i]
        if len(prev) and E[i] - prev.mean() >= 0.18:
            ev.append({"t": round(float(db[i]), 2), "bar": i, "type": "drop_or_entrance", "delta": round(float(E[i] - prev.mean()), 2)})
        med = np.median(L[max(0, i - 4):i + 4])
        if med > 0.2 and L[i] < 0.35 * med:
            ev.append({"t": round(float(db[i]), 2), "bar": i, "type": "break_low_end_drop", "low": round(float(L[i]), 2)})
        if i >= 1 and (V[i] > 0.15) != (V[i - 1] > 0.15):
            ev.append({"t": round(float(db[i]), 2), "bar": i, "type": "vocal_in" if V[i] > 0.15 else "vocal_out"})
    # sub-bar silences in the instrumental (sudden pauses), 10 Hz grid
    g = np.arange(0, bt["duration"], 0.1)
    ri = np.interp(g, t, rms)
    ref = np.percentile(ri, 60)
    quiet = ri < 0.12 * ref
    s = None
    for k, q in enumerate(list(quiet) + [False]):
        if q and s is None:
            s = k
        elif not q and s is not None:
            if 0.25 <= (k - s) * 0.1 <= 4 and 3 < s * 0.1 < bt["duration"] - 3:
                ev.append({"t": round(s * 0.1, 2), "end": round(k * 0.1, 2), "type": "instrumental_pause"})
            s = None
    bars = [{"bar": i, "t": round(float(db[i]), 2), "energy": round(float(E[i]), 2), "low": round(float(L[i]), 2),
             "flux": round(float(F[i]), 2), "vocal": round(float(V[i]), 2)} for i in range(len(db))]
    (work / "event_candidates.json").write_text(json.dumps({"method": __doc__, "events": ev, "bars": bars}, indent=1))
    for b in bars:
        print(f"bar {b['bar']:3d} t={b['t']:6.2f}  E={'#'*int(b['energy']*20):20s} L={b['low']:.2f} F={b['flux']:.2f} V={b['vocal']:.2f}")
    for e in ev:
        print(e)


if __name__ == "__main__":
    main(sys.argv[1])
