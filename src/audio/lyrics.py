"""Parse a Suno-style lyrics file into sections and lines."""
import re
from pathlib import Path

SECTION_RE = re.compile(r"^\[(.+?)\]\s*$")


def slug(name: str) -> str:
    base = name.split("-")[0].strip().lower()
    return re.sub(r"[^a-z0-9]+", "_", base).strip("_")


def parse_lyrics(path: Path):
    """Return list of dicts: line_id, section, section_label, stanza, original."""
    lines, section, label, stanza = [], "intro", "Intro", 0
    for raw in Path(path).read_text(encoding="utf-8").splitlines():
        s = raw.strip()
        if not s:
            stanza += 1
            continue
        m = SECTION_RE.match(s)
        if m:
            label = m.group(1).strip()
            section = slug(label)
            stanza += 1
            continue
        lines.append({"line_id": len(lines), "section": section,
                      "section_label": label, "stanza": stanza, "original": s})
    return lines
