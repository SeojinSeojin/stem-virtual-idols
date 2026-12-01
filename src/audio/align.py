"""Transcript-guided lyric alignment with stable-ts (Whisper forced alignment).

Method (documented for the confidence values):
  * The known lyrics are force-aligned to the Demucs-separated vocal stem with
    stable_whisper `model.align(..., original_split=True)` so each lyric line
    becomes one segment.
  * Word confidence = Whisper's token probability for that word under forced
    decoding (stable-ts `word.probability`).
  * Line confidence = mean word probability of the line.
  * A line is flagged `needs_review` if: confidence < 0.35, duration < 0.35 s
    or > 9 s, words implausibly dense (> 9 syllable-ish chars/s for Korean-heavy
    lines is not used; we use > 7 words/s), it overlaps the previous line, or it
    starts before the previous line.
  * A free transcription of the same stem is stored for side-by-side review.
"""
import argparse
import json
import sys
from pathlib import Path

import stable_whisper

sys.path.insert(0, str(Path(__file__).parent))
from lyrics import parse_lyrics  # noqa: E402


def atomic_write(path: Path, data):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("song_dir")
    ap.add_argument("--audio", help="audio to align (default: separated vocals)")
    ap.add_argument("--model", default="large-v3")
    ap.add_argument("--transcribe", action="store_true")
    a = ap.parse_args()

    song = Path(a.song_dir)
    work = Path("work") / song.name
    audio = a.audio or str(work / "demucs/htdemucs/audio/vocals.wav")
    lines = parse_lyrics(song / "lyrics.txt")
    text = "\n".join(l["original"] for l in lines)

    model = stable_whisper.load_model(a.model, device="cuda")
    res = model.align(audio, text, language="ko", original_split=True)
    segs = res.segments
    if len(segs) != len(lines):
        print(f"WARNING: {len(segs)} segments vs {len(lines)} lines", file=sys.stderr)

    out, prev_end = [], 0.0
    for i, l in enumerate(lines):
        seg = segs[i] if i < len(segs) else None
        words = []
        if seg is not None:
            for w in seg.words:
                words.append({"word": w.word.strip(), "start": round(w.start, 3),
                              "end": round(w.end, 3), "probability": round(float(w.probability), 3)})
        start = words[0]["start"] if words else None
        end = words[-1]["end"] if words else None
        conf = round(sum(w["probability"] for w in words) / len(words), 3) if words else 0.0
        reasons = []
        if not words:
            reasons.append("no_alignment")
        else:
            dur = end - start
            if conf < 0.35:
                reasons.append("low_confidence")
            if dur < 0.35:
                reasons.append("too_short")
            if dur > 9:
                reasons.append("too_long")
            if len(words) / max(dur, 1e-3) > 7:
                reasons.append("too_dense")
            if start < prev_end - 0.05:
                reasons.append("overlaps_previous")
            prev_end = end
        out.append({**l, "start": start, "end": end, "confidence": conf,
                    "confidence_method": "mean whisper forced-alignment word probability (stable-ts)",
                    "needs_review": bool(reasons), "review_reasons": reasons, "words": words})

    atomic_write(song / "alignment.json", {"audio_used": audio, "model": a.model,
                                            "method": __doc__.strip(), "lines": out})
    print(f"wrote {song/'alignment.json'}; flagged {sum(o['needs_review'] for o in out)}/{len(out)}")

    if a.transcribe:
        t = model.transcribe(audio, language="ko", vad=False, word_timestamps=True)
        atomic_write(work / "transcription.json",
                     [{"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text} for s in t.segments])
        print("wrote transcription.json")


if __name__ == "__main__":
    main()
