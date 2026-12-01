"""Music analysis: duration, BPM, beats, downbeats, energy, vocal activity, sections.

Outputs songs/<song>/beats.json. Uses librosa on the original mix plus the Demucs
vocal stem (analysis only; the original audio is never modified).
"""
import argparse
import json
from pathlib import Path

import librosa
import numpy as np

HOP = 512


def atomic_write(path, data):
    tmp = Path(str(path) + ".tmp")
    tmp.write_text(json.dumps(data, indent=1), encoding="utf-8")
    tmp.replace(path)


def smooth(x, n):
    k = np.hanning(n)
    k /= k.sum()
    return np.convolve(x, k, mode="same")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("song_dir")
    a = ap.parse_args()
    song = Path(a.song_dir)
    work = Path("work") / song.name

    y, sr = librosa.load(work / "audio.wav", sr=22050, mono=True)
    dur = len(y) / sr
    tempo, beats = librosa.beat.beat_track(y=y, sr=sr, hop_length=HOP, units="frames", tightness=120)
    tempo = float(np.atleast_1d(tempo)[0])
    beat_t = librosa.frames_to_time(beats, sr=sr, hop_length=HOP)

    # Downbeats: choose the phase (0..3) whose beats have the highest low-freq onset strength.
    onset = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP, fmax=200)
    phase_score = [onset[beats[p::4]].mean() for p in range(4)]
    phase = int(np.argmax(phase_score))
    downbeats = beat_t[phase::4]
    db_reliability = float((max(phase_score) - np.median(phase_score)) / (np.std(phase_score) + 1e-9))

    # Energy curve (RMS, normalized) at 10 Hz
    rms = librosa.feature.rms(y=y, hop_length=HOP)[0]
    t_rms = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=HOP)
    grid = np.arange(0, dur, 0.1)
    energy = np.interp(grid, t_rms, smooth(rms, 21))
    energy = (energy - energy.min()) / (np.ptp(energy) + 1e-9)

    # Vocal activity from the separated stem
    v, _ = librosa.load(work / "demucs/htdemucs/audio/vocals.wav", sr=22050, mono=True)
    vr = librosa.feature.rms(y=v, hop_length=HOP)[0]
    vr = np.interp(grid, librosa.frames_to_time(np.arange(len(vr)), sr=sr, hop_length=HOP), smooth(vr, 9))
    vthr = 0.25 * np.percentile(vr, 95)
    vocal = (vr > vthr).astype(int)
    vocal_level = np.clip(vr / (np.percentile(vr, 95) + 1e-9), 0, 1)

    # Instrumental regions (no vocals for >= 2 s)
    inst, start = [], None
    for i, on in enumerate(list(vocal) + [1]):
        if not on and start is None:
            start = i
        elif on and start is not None:
            if (i - start) * 0.1 >= 2.0:
                inst.append([round(start * 0.1, 2), round(i * 0.1, 2)])
            start = None

    # Novelty-based structural boundaries (snapped to downbeats) for reference
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=HOP)
    mfcc = librosa.feature.mfcc(y=y, sr=sr, hop_length=HOP, n_mfcc=13)
    feat = librosa.util.sync(np.vstack([chroma, librosa.util.normalize(mfcc, axis=1)]), beats)
    bounds = librosa.segment.agglomerative(feat, 10)
    bound_t = sorted({round(float(beat_t[min(b, len(beat_t) - 1)]), 2) for b in bounds})

    out = {
        "duration": round(dur, 3), "bpm": round(tempo, 2),
        "beats": [round(float(t), 3) for t in beat_t],
        "downbeats": [round(float(t), 3) for t in downbeats],
        "downbeat_phase": phase, "downbeat_reliability_z": round(db_reliability, 2),
        "energy_hz": 10, "energy": [round(float(e), 3) for e in energy],
        "vocal_level": [round(float(e), 3) for e in vocal_level],
        "instrumental_regions": inst,
        "novelty_boundaries": bound_t,
    }
    atomic_write(song / "beats.json", out)
    print(f"dur={dur:.2f}s bpm={tempo:.1f} beats={len(beat_t)} downbeat_phase={phase} "
          f"z={db_reliability:.2f} inst={inst} bounds={bound_t}")


if __name__ == "__main__":
    main()
