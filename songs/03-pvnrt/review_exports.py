"""Validate the reviewed storyboard and export its Markdown shot list and SRTs."""
import json
from pathlib import Path

SONG = Path(__file__).resolve().parent


def timestamp(seconds, separator="."):
    milliseconds = round(seconds * 1000)
    minutes, rest = divmod(milliseconds, 60_000)
    secs, fraction = divmod(rest, 1000)
    return f"{minutes // 60:02d}:{minutes % 60:02d}:{secs:02d}{separator}{fraction:03d}"


def main():
    story = json.loads((SONG / "storyboard.json").read_text(encoding="utf-8"))
    lyrics = {line["id"]: line for line in story["lyrics"]}
    shots = story["shots"]
    audio = story["audio"]
    duration = audio["decoded_duration_s"]
    assert shots[0]["start_s"] == 0 and shots[-1]["end_s"] == duration
    for index, shot in enumerate(shots):
        assert shot["start_s"] < shot["end_s"]
        assert not index or shots[index - 1]["end_s"] == shot["start_s"]
        assert all(lyric_id in lyrics for lyric_id in shot["lyric_ids"])
    previous_end = 0
    for line in lyrics.values():
        assert previous_end <= line["start_s"] < line["end_s"] <= duration
        if line["ko"] == "피 브이 equals 엔 알 티":
            assert line["screen_ko"] == line["screen_en"] == "PV = nRT"
        previous_end = line["end_s"]

    for language in ("ko", "en"):
        cues = []
        for line in lyrics.values():
            start = timestamp(line["start_s"], ",")
            end = timestamp(line["end_s"], ",")
            cues.append(f'{line["id"]}\n{start} --> {end}\n{line[f"screen_{language}"]}')
        (SONG / f"subtitles-{language}.srt").write_text("\n\n".join(cues) + "\n", encoding="utf-8")

    output = [
        "# UNDER PRESSURE — PV = nRT",
        "",
        "Review draft. Times are in seconds from the decoded source. Cut times are editorial choices and lyric intervals are automated measurements with review flags.",
        "",
        "| Start–end | Screen lyric (KO) | English | Alignment |",
        "|---|---|---|---|",
    ]
    for line in lyrics.values():
        flag = " · review" if line["review_reasons"] else ""
        output.append(
            f'| {line["start_s"]:.3f}–{line["end_s"]:.3f} | {line["screen_ko"]} | '
            f'{line["screen_en"]} | {line["alignment_confidence"]:.3f}{flag} |'
        )
    labels = [
        ("Framing and movement", "camera"), ("Portrait reframe", "portrait"),
        ("Expression", "expression"), ("Interaction", "interaction"),
        ("Choreography", "choreography"), ("Scientific metaphor", "science"),
        ("Equation and effect", "effect"), ("Accuracy", "accuracy"),
        ("Transition", "transition"),
    ]
    for shot in shots:
        screen_lyrics = " / ".join(lyrics[i]["screen_ko"] for i in shot["lyric_ids"])
        framing = story["framing_legend"][shot["framing"]]
        output.extend([
            "",
            f'## {shot["id"]} · {shot["start_s"]:.3f}–{shot["end_s"]:.3f} · {shot["environment"]}',
            "",
            f'**{shot["featured"]}** · {framing} · {screen_lyrics}',
            "",
        ])
        output.extend(f'- **{label}** — {shot[key]}' for label, key in labels)
    (SONG / "STORYBOARD.md").write_text("\n".join(output) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
