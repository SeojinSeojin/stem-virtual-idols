"""Merge alignment + translations + overrides -> cues.json (renderer) and SRT files."""
import json
import sys
from pathlib import Path


def ts(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def build(song_dir, out_dir):
    song, out = Path(song_dir), Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    al = json.loads((song / "alignment.json").read_text())["lines"]
    tr = {t["line_id"]: t for t in json.loads((song / "translations.json").read_text())["lines"]}
    ov_p = song / "alignment_overrides.json"
    ov = json.loads(ov_p.read_text()) if ov_p.exists() else {}
    ext = {e["line_id"]: e["display_end"] for e in ov.get("extend_display", [])}
    # retime: lines the forced aligner placed wrongly (QC low confidence) moved to manually located vocals
    for rt in ov.get("retime", []):
        for l in al:
            if l["line_id"] == rt["line_id"]:
                l.update(start=rt["start"], end=rt["end"], display_end=rt.get("display_end", rt["end"] + 0.3), words=[], needs_review=True)

    # words: correct single word times found by ear/onset analysis, the other words of the line stay as aligned
    for w in ov.get("words", []):
        for l in al:
            if l["line_id"] == w["line_id"]:
                l["words"][w["index"]].update({k: w[k] for k in ("start", "end") if k in w})
                l.update(start=l["words"][0]["start"], end=max(l["end"], l["words"][-1]["end"]))
                l["display_end"] = max(l["display_end"], l["end"] + 0.15)

    cues = []
    for l in al:
        t = tr[l["line_id"]]
        cues.append({"line_id": l["line_id"], "section": l["section"], "start": l["start"],
                     "end": ext.get(l["line_id"], l["display_end"]), "sung_end": l["end"],
                     "original": l["original"], "korean": t["korean"], "english": t["english"],
                     "highlight_terms": t["highlight_terms"], "needs_review": l["needs_review"],
                     "words": l["words"]})
    for e in ov.get("extra_lines", []):
        base = next(c for c in cues if c["line_id"] == e["repeat_of"])
        cues.append({**base, "line_id": f"{e['repeat_of']}r{e['start']}", "start": e["start"],
                     "end": e["end"], "sung_end": e["end"], "needs_review": True, "words": []})
    cues.sort(key=lambda c: c["start"])
    for a, b in zip(cues, cues[1:]):  # no overlaps
        a["end"] = round(min(a["end"], b["start"] - 0.04), 3)

    (out / "cues.json").write_text(json.dumps(cues, ensure_ascii=False, indent=1))
    for c in cues:  # Korean track = the original lyric verbatim (never re-translated); English = translation
        c["ko_display"] = c["original"]
    (out / "cues.json").write_text(json.dumps(cues, ensure_ascii=False, indent=1))
    for lang in ("ko_display", "english"):
        srt = [f"{i}\n{ts(c['start'])} --> {ts(c['end'])}\n{c[lang]}\n" for i, c in enumerate(cues, 1)]
        (out / f"subtitles-{lang[:2] if lang == 'english' else 'ko'}.srt").write_text("\n".join(srt), encoding="utf-8")
    print(f"{len(cues)} cues -> {out}")


if __name__ == "__main__":
    build(sys.argv[1], sys.argv[2])
