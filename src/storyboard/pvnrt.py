"""Generate Under Pressure's renderer inputs from the approved review storyboard."""
import json
from pathlib import Path

from common import MOODS, cam

ROOT = Path(__file__).resolve().parents[2]
SONG = ROOT / "songs/03-pvnrt"
OUTPUT = ROOT / "output/03-pvnrt"
CAST = ("yul", "haeon")


def read(name):
    return json.loads((SONG / name).read_text(encoding="utf-8"))


def write(path, payload):
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def camera(shot, n):
    featured = shot["featured"].lower()
    paired = featured in ("both", "none")
    if n in (1, 2):
        az = 9 if n == 1 else -9
        return cam(f"{featured}:eyes", az, 3, .51, 25, shake=0,
                   to={"az": az * .65}, p={"dist": .76, "fov": 29})
    if n == 6:
        return cam([0, 1.28, -.40], 8, 12, 2.5, 37, shake=0,
                   p={"dist": 3.85, "fov": 46})
    if shot["framing"] == "F":
        return cam("group:1.02", -8 if n % 2 else 10, 9, 4.25, 36, shake=0,
                   to={"az": 5}, p={"dist": 4.75, "fov": 44, "to": {"az": 16}})
    if n == 26:
        return cam("group:1.55", 5, 5, 2.16, 30, shake=0, to={"dist": 2.00},
                   p={"dist": 2.95, "fov": 39, "to": {"dist": 2.72}})
    if paired:
        return cam("group:1.38", -7 if n % 2 else 8, 7, 3.1, 35, shake=0,
                   p={"dist": 4.12, "fov": 44})
    az = 11 if featured == "yul" else -11
    if shot["framing"] == "CU" and n not in (19, 20, 22):
        return cam(f"{featured}:face", az, 3, .95, 31, shake=0,
                   to={"dist": .91}, p={"dist": 1.17, "fov": 32, "to": {"dist": 1.12}})
    return cam(f"{featured}:chest", az, 8, 2.55, 36, offset=[.32 if featured == "yul" else -.32, .12, 0],
               shake=0, p={"dist": 3.3, "fov": 40, "offset": [.15 if featured == "yul" else -.15, .14, 0]})


# Each performer has independent reach, anticipation and reaction beats.
# Existing joint-constrained arm overlays carry the object and zero-condition cues.
ACTIONS = (
    ("idle/soft", "idle/soft"), ("idle/soft", "idle/soft"),
    ("sway8/proud/hold", "sway8/smile/palmup"), ("idle/determined/book", "idle/curious/stream"),
    ("idle/determined/pvPress", "idle/curious"), ("idle/soft", "idle/curious"),
    ("idle/proud", "idle/smile/offer"), ("idle/curious/hold", "idle/soft"),
    ("idle/curious", "idle/determined/palmup"), ("balance/surprised", "idle/proud/stream"),
    ("idle/determined/tap", "idle/curious"), ("idle/soft/pvOffer", "idle/smile/pvReceive"),
    ("idle/laugh/stream", "idle/smile/stream"), ("sway8/proud/globe", "sway8/smile/globe"),
    ("idle/soft", "idle/proud/palmup"), ("idle/curious", "idle/determined/stream"),
    ("idle/proud/palmup", "idle/curious"), ("idle/determined/place", "idle/soft/offer"),
    ("idle/curious", "idle/determined/pvLevel"), ("idle/determined/pvLatch", "idle/soft"),
    ("idle/determined/pvIsolate", "idle/determined/pvIsolate"), ("idle/curious", "idle/surprised/place"),
    ("sway8/proud/pvFinale", "sway8/smile/pvFinale"), ("idle/soft/hold", "idle/smile/palmup"),
    ("sway8/proud/place", "sway8/smile/stream"), ("idle/relieved", "idle/smile"),
)


def main():
    story = read("storyboard.json")
    shots = []
    choreo = {member: [] for member in CAST}
    for idx, shot in enumerate(story["shots"], 1):
        t0, t1 = shot["start_s"], shot["end_s"]
        shots.append(dict(t0=t0, t1=t1, zone="city", set=f"pv{shot['environment']}",
                          cam=camera(shot, idx), sub="bc"))
        for member, action in zip(CAST, ACTIONS[idx - 1], strict=True):
            move, face, *arms = action.split("/")
            segment = dict(t0=t0, t1=t1, move=move, face=face, ground="sw")
            if arms:
                segment["arms"] = arms[0]
            if idx == 26:
                segment["at"] = [-.32, .18] if member == "yul" else [.32, -.22]
            if idx in (4, 7, 8, 12, 13):
                segment["look"] = "haeon" if member == "yul" else "yul"
            if idx in (5, 9, 11, 16, 17, 19, 20, 21, 22):
                segment["lookAt"] = [0, 1.25, -.25]
            choreo[member].append(segment)
    cues = {line["id"]: line for line in story["lyrics"]}
    words = {line["line_id"] + 1: line["words"] for line in read("alignment.json")["lines"]}
    caption_track = [
        dict(line_id=idx, start=line["start_s"], end=line["end_s"], sung_end=line["end_s"],
             original=line["screen_ko"], english=line["screen_en"], words=words[idx])
        for idx, line in cues.items()
    ]
    leads = ("yul", "haeon", "yul", "haeon", "yul", "haeon", "haeon", "haeon",
             "yul", "yul", "haeon", "yul", "haeon", "haeon", "yul", "haeon", "yul",
             "haeon", "yul", "haeon", "haeon", "yul", "haeon", "yul", "haeon")
    moods = [
        dict(MOODS["holo"], t=0, fade=.35, skyTop="#080d19", skyHorizon="#2d485b",
             fog="#151f30", rimA="#ffd19a", rimB="#b6e7ff", glow="#a6cad9",
             key=2.42, hemi=1.75, rim=1.45, bloom=.46, particles=.22),
        dict(MOODS["rap"], t=26.7, fade=.35, skyTop="#121225", skyHorizon="#334066",
             fog="#1b203b", rimA="#ffd09f", rimB="#aec4ff", key=2.44, hemi=1.75,
             rim=1.5, bloom=.48, particles=.25),
        dict(MOODS["final"], t=28.932, fade=.45, skyTop="#090817", skyHorizon="#483953",
             fog="#21172b", rimA="#ffc590", rimB="#b9d6ff", glow="#c5a7cc",
             key=2.54, hemi=1.8, rim=1.6, bloom=.53, particles=.27),
    ]
    orbs = [
        dict(t0=1.44, t1=6.48, from_=[0, 1.27, .36], to=[0, 1.46, .25], arc=.11, color="white", size=.31),
        dict(t0=22.9, t1=24.68, from_="yul", to="haeon", arc=.08, color="cyan", size=.55),
    ]
    for orb in orbs:
        orb["from"] = orb.pop("from_")
    tags = [dict(t0=c["start_s"], t1=c["end_s"], formula=c["text"], conditions=c["conditions"])
            for c in read("equation-cues.json")]
    timeline = dict(
        world="pvnrt", duration=story["audio"]["decoded_duration_s"], shots=shots, moods=moods,
        choreo=choreo, singers={str(i): [member] for i, member in enumerate(leads, 1)},
        start=dict(yul=dict(pos=[-.58, 0.08], yaw=.13), haeon=dict(pos=[.58, -.10], yaw=-.13)),
        titleText={"en": "UNDER PRESSURE", "ko": "PV = nRT"}, orbs=orbs, pvEquations=tags,
    )
    assert len(leads) == len(cues) and len(shots) == len(ACTIONS)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    write(OUTPUT / "cues.json", caption_track)
    write(SONG / "render-storyboard.json", timeline)
    write(SONG / "events.json", {"events": [
        {"type": "drop", "t": 14.68, "intensity": .45},
        {"type": "drop", "t": 28.93, "intensity": .5},
        {"type": "drop", "t": 44.77, "intensity": .7},
    ]})


if __name__ == "__main__":
    main()
