"""Automatic short-form highlight selection -> songs/<song>/highlights.json

Candidate windows start at a lyric-line start (0.4 s lead-in) or a curated event, and end at a
line end (+0.5 s tail); duration 20-45 s. Scores (each 0..1, documented in the output):
  chorus      fraction of the window covered by chorus/final_chorus lines
  energy      mean normalized RMS energy (beats.json)
  terms       distinct highlighted science terms inside the window / 8
  hook        contains a curated pause->drop or drop event (events.json)
  boundary    starts on a section start or right after a pause, ends at a section end or pause
  concept     number of distinct concept lines (non-chorus lines with highlight terms) / 6
Highlight 1 = argmax(chorus-weighted score); highlight 2 = argmax(concept-weighted score) among
windows overlapping highlight 1 by < 25 %.
"""
import json
import sys
from pathlib import Path

song = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/01-backpropagation")
al = json.loads((song / "alignment.json").read_text())["lines"]
tr = {t["line_id"]: t for t in json.loads((song / "translations.json").read_text())["lines"]}
bt = json.loads((song / "beats.json").read_text())
ev = json.loads((song / "events.json").read_text())["events"]
E = bt["energy"]
CHORUS = {"chorus", "final_chorus"}
section_starts = {l["start"] for i, l in enumerate(al) if i == 0 or al[i - 1]["section"] != l["section"]}
section_ends = {l["end"] for i, l in enumerate(al) if i == len(al) - 1 or al[i + 1]["section"] != l["section"]}
pauses = [(e["t"], e.get("end", e["t"])) for e in ev if e["type"] in ("pause", "breakdown", "stop")]
drops = [e["t"] for e in ev if e["type"] == "drop"]


def score(t0, t1):
    lines = [l for l in al if l["start"] >= t0 - 0.05 and l["end"] <= t1 + 0.05]
    dur = t1 - t0
    ch = sum(l["end"] - l["start"] for l in lines if l["section"] in CHORUS) / dur
    en = sum(E[int(t0 * 10):int(t1 * 10)]) / max(1, int(t1 * 10) - int(t0 * 10))
    terms = {t.lower() for l in lines for t in tr[l["line_id"]]["highlight_terms"] if t.isascii()}
    hook = 1.0 if any(t0 < d < t1 - 3 for d in drops) else 0.0
    st = any(abs(t0 + 0.4 - s) < 0.05 for s in section_starts) or any(abs(t0 - p1) < 0.6 or abs(t0 - p0) < 0.6 for p0, p1 in pauses)
    en_ = any(abs(t1 - 0.5 - s) < 0.05 for s in section_ends) or any(abs(t1 - p0) < 0.8 for p0, _ in pauses)
    concept = len([l for l in lines if l["section"] not in CHORUS and tr[l["line_id"]]["highlight_terms"]])
    return {"chorus": round(ch, 3), "energy": round(en, 3), "terms": round(min(1, len(terms) / 8), 3), "hook": hook,
            "boundary": (0.5 if st else 0) + (0.5 if en_ else 0), "concept": round(min(1, concept / 6), 3),
            "lines": [l["line_id"] for l in lines], "term_list": sorted(terms)}


starts = sorted({round(l["start"] - 0.4, 2) for l in al} | {round(p0, 2) for p0, _ in pauses})
ends = sorted({round(l["end"] + 0.5, 2) for l in al})
cands = []
for a in starts:
    for b in ends:
        if 20 <= b - a <= 45:
            s = score(max(0, a), min(bt["duration"], b))
            cands.append((max(0, a), min(bt["duration"], b), s))


def total(s, kind):
    if kind == "chorus":
        return 0.4 * s["chorus"] + 0.2 * s["energy"] + 0.15 * s["hook"] + 0.15 * s["boundary"] + 0.1 * s["terms"]
    return 0.35 * s["concept"] + 0.25 * s["terms"] + 0.15 * s["boundary"] + 0.15 * s["energy"] + 0.1 * (1 - s["chorus"])


best1 = max(cands, key=lambda c: (total(c[2], "chorus"), -(c[1] - c[0])))
def overlap(a, b): return max(0, min(a[1], b[1]) - max(a[0], b[0])) / (b[1] - b[0])
rest = [c for c in cands if overlap(best1, c) < 0.25]
best2 = max(rest, key=lambda c: (total(c[2], "concept"), -(c[1] - c[0])))
out = {"method": __doc__.strip(), "highlights": []}
for i, (c, kind, why) in enumerate([(best1, "chorus", "catchy chorus hook with the signature backprop move, musical pause->drop, high energy"),
                                    (best2, "concept", "most distinct science concepts with presenter shots, clean section boundaries")], 1):
    a, b, s = c
    out["highlights"].append({"id": f"short-0{i}", "kind": kind, "start": round(a, 2), "end": round(b, 2), "duration": round(b - a, 2),
                              "score": round(total(s, kind), 3), "components": s, "reason": why})
    print(f"short-0{i} [{kind}] {a:.2f}-{b:.2f} ({b - a:.1f}s) score={total(s, kind):.3f} lines={s['lines'][0]}..{s['lines'][-1]} terms={s['term_list']}")
tmp = song / "highlights.json.tmp"
tmp.write_text(json.dumps(out, ensure_ascii=False, indent=1))
tmp.replace(song / "highlights.json")
