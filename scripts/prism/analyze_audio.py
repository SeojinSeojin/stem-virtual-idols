"""Measure PRISM's original mix using the project's librosa beat-analysis method."""
import json
import subprocess
from pathlib import Path

import librosa
import numpy as np

SOURCE = Path("songs/00-debut/audio.mp3")
OUTPUT = Path("productions/prism/audio-analysis.json")
RATE = 22050
HOP = 220


def times(frames):
    return np.round(librosa.frames_to_time(frames, sr=RATE, hop_length=HOP), 3).tolist()


def main():
    native_rate = int(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "a:0",
        "-show_entries", "stream=sample_rate", "-of", "csv=p=0", SOURCE,
    ]))
    audio = subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-i", SOURCE,
        "-map", "0:a:0", "-ac", "1", "-f", "f32le", "-",
    ])
    waveform = np.frombuffer(audio, dtype="<f4")
    samples = librosa.resample(waveform, orig_sr=native_rate, target_sr=RATE)
    duration = waveform.size / native_rate
    onset = librosa.onset.onset_strength(y=samples, sr=RATE, hop_length=HOP)
    tempo, beats = librosa.beat.beat_track(
        onset_envelope=onset, sr=RATE, hop_length=HOP, tightness=120,
    )
    low = librosa.onset.onset_strength(y=samples, sr=RATE, hop_length=HOP, fmax=180)
    scores = [float(np.mean(low[beats[phase::4]])) for phase in range(4)]
    phase = int(np.argmax(scores))
    onsets = librosa.onset.onset_detect(onset_envelope=onset, sr=RATE, hop_length=HOP)
    rms = librosa.feature.rms(y=samples, frame_length=2048, hop_length=HOP)[0]
    output = {
        "decoded_duration_seconds": duration,
        "decoded_samples_per_channel": waveform.size,
        "native_sample_rate": native_rate,
        "analysis_hop_seconds": HOP / RATE,
        "bpm_estimate": round(float(np.atleast_1d(tempo)[0]), 3),
        "beat_estimates": times(beats),
        "downbeat_hypothesis": times(beats[phase::4]),
        "downbeat_phase_scores": [round(score, 4) for score in scores],
        "detected_onsets": times(onsets),
        "rms_hz": 10,
        "rms": np.round(np.interp(np.arange(0, duration, 0.1), np.arange(rms.size) * HOP / RATE, rms), 5).tolist(),
    }
    OUTPUT.write_text(json.dumps(output, indent=2) + "\n")


if __name__ == "__main__":
    main()
