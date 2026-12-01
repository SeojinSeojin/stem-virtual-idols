"""Cross-check alignment.json against measured vocal activity (beats.json).

* If a line starts inside a no-vocal region, snap its start to the first vocal frame
  within the line and flag `start_snapped_to_vocal_onset`.
* Report vocal regions (>= 1.5 s) not covered by any lyric line as `unlisted_vocals`
  (ad-libs / repetitions Suno sang that are not in lyrics.txt).
* Lines with end-of-line gaps are extended up to 0.6 s (bounded by the next line) for
  subtitle display; raw alignment values are kept as `aligned_start/aligned_end`.
"""
import json
import sys
from pathlib import Path


def main(song_dir):
    song = Path(song_dir)
    al = json.loads((song / "alignment.json").read_text())
    bt = json.loads((song / "beats.json").read_text())
    hz, voc = bt["energy_hz"], bt["vocal_level"]
    raw = [v > 0.25 for v in voc]
    # bridge short dips between sung syllables (+-0.3 s dilation)
    active = [any(raw[max(0, i - 3): i + 4]) for i in range(len(raw))]

    def is_voc(t):
        i = int(t * hz)
        return any(active[max(0, i - 1): i + 2])

    lines = al["lines"]
    for l in lines:
        l.setdefault("aligned_start", l["start"])
        l.setdefault("aligned_end", l["end"])
        l["start"], l["end"] = l["aligned_start"], l["aligned_end"]
        l["review_reasons"] = [r for r in l["review_reasons"] if r != "start_snapped_to_vocal_onset"]
        if l["start"] is None:
            continue
        if not is_voc(l["start"]):
            t = l["start"]
            while t < l["end"] - 0.3 and not is_voc(t):
                t += 1 / hz
            if t < l["end"] - 0.3:
                l["start"] = round(t, 2)
                l["review_reasons"].append("start_snapped_to_vocal_onset")
        l["needs_review"] = bool([r for r in l["review_reasons"] if r != "start_snapped_to_vocal_onset"]) \
            or (l["confidence"] < 0.35)

    # display timing: hold a little after the line ends
    for a, b in zip(lines, lines[1:] + [None]):
        nxt = b["start"] if b else bt["duration"]
        a["display_end"] = round(min(a["end"] + 0.6, nxt - 0.05), 2)

    covered = [False] * len(active)
    for l in lines:
        for i in range(int(l["start"] * hz), int(l["end"] * hz) + 1):
            if i < len(covered):
                covered[i] = True
    unl, s = [], None
    for i, (a, c) in enumerate(zip(active + [False], covered + [True])):
        if a and not c and s is None:
            s = i
        elif (not a or c) and s is not None:
            if (i - s) / hz >= 1.5:
                unl.append([round(s / hz, 2), round(i / hz, 2)])
            s = None
    al["unlisted_vocals"] = unl
    al["qc"] = __doc__.strip()
    tmp = song / "alignment.json.tmp"
    tmp.write_text(json.dumps(al, ensure_ascii=False, indent=2))
    tmp.replace(song / "alignment.json")
    print("unlisted vocal regions:", unl)
    for l in lines:
        if l["review_reasons"]:
            print(l["line_id"], l["start"], l["end"], l["review_reasons"], l["original"])


if __name__ == "__main__":
    main(sys.argv[1])
