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
    if n == 5:
        return cam([-.15, 1.35, .03], 12, 9, 2.85, 37, shake=0,
                   to={"az": 5}, p={"dist": 3.98, "fov": 45, "to": {"az": 2}})
    if n == 9:
        return cam([.13, 1.34, .03], -11, 8, 2.75, 37, shake=0,
                   to={"az": -4}, p={"dist": 3.95, "fov": 45, "to": {"az": 1}})
    if n == 6:
        return cam([0, 1.18, -.40], 4, 10, 1.29, 36, shake=0,
                   p={"dist": 1.70, "fov": 39})
    if n in (11, 16, 17, 19, 20, 22):
        side = -.21 if featured == "yul" else .21
        az = -8 if featured == "yul" else 8
        return cam([side, 1.36, -.19], az, 8, 2.78, 35, shake=0,
                   p={"target": [side * .24, 1.32, -.26], "dist": 4.02, "fov": 43})
    if shot["framing"] == "F":
        return cam("group:1.02", -8 if n % 2 else 10, 9, 4.25, 36, shake=0,
                   to={"az": 5}, p={"dist": 4.75, "fov": 44, "to": {"az": 16}})
    if n == 24:
        return cam("group:1.53", -9, 5, 2.08, 36, shake=0, to={"dist": 1.97},
                   p={"az": -6, "dist": 2.73, "fov": 40, "to": {"dist": 2.59}})
    if n == 26:
        return cam("group:1.54", 5, 4, 1.76, 31, shake=0, to={"dist": 1.64},
                   p={"dist": 2.54, "fov": 38, "to": {"dist": 2.39}})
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
    ("idle/cool", "idle/soft"), ("idle/soft", "idle/curious"),
    ("idle/proud/hold", "idle/warm"), ("idle/soft", "idle/thoughtful"),
    ("idle/determined/pvPress", "idle/curious"), ("idle/soft", "idle/curious"),
    ("idle/proud", "idle/warm"), ("idle/thoughtful", "idle/soft"),
    ("idle/curious", "idle/determined/pvLevel"), ("idle/curious", "idle/proud"),
    ("idle/determined/pvLatch", "idle/curious"), ("idle/soft", "idle/warm"),
    ("idle/warm", "idle/smile"), ("idle/proud", "idle/thoughtful"),
    ("idle/soft", "idle/proud"), ("idle/curious", "idle/determined/pvLevel"),
    ("idle/proud", "idle/curious"), ("idle/determined", "idle/soft"),
    ("idle/curious", "idle/determined/pvLevel"), ("idle/determined/pvLatch", "idle/soft"),
    ("idle/thoughtful", "idle/determined"), ("idle/curious", "idle/curious"),
    ("idle/proud", "idle/warm"), ("idle/cool", "idle/soft"),
    ("idle/proud", "idle/smile"), ("idle/soft", "idle/warm"),
)



def main():
    story = read("storyboard.json")
    shots = []
    choreo = {member: [] for member in CAST}
    for idx, shot in enumerate(story["shots"], 1):
        t0, t1 = shot["start_s"], shot["end_s"]
        shots.append(dict(t0=t0, t1=t1, zone="city", set=f"pv{shot['environment']}",
                          cam=camera(shot, idx), sub="bc", captionLower=idx in (1, 2)))
        for member, action in zip(CAST, ACTIONS[idx - 1], strict=True):
            move, face, *arms = action.split("/")
            segment = dict(t0=t0, t1=t1, move=move, face=face, ground="sw")
            if arms:
                segment["arms"] = arms[0]
            partner = "haeon" if member == "yul" else "yul"
            if idx == 24:
                segment["at"] = [-.28, .085] if member == "yul" else [.28, -.13]
                segment["look"] = partner
                segment["lookToLens"] = [.36, .98] if member == "yul" else [.57, 1.18]
            if idx == 25:
                segment["at"] = [-.48, .08] if member == "yul" else [.48, -.10]
            if idx == 26:
                segment["at"] = [-.255, .13] if member == "yul" else [.255, -.16]
                segment["look"] = partner
                segment["lookToLens"] = [0.45, 1.12] if member == "yul" else [0.56, 1.23]
                segment["face"] = [[0, "soft"], [0.64, "warm"], [1.45, "proud" if member == "yul" else "smile"]]
            if idx == 5 and member == "yul":
                segment.update(at=[-.65, -.04], yaw=.72)
            if idx == 6 and member == "yul":
                segment.update(at=[-.58, .08], yaw=.13)
            if idx == 9 and member == "haeon":
                segment.update(at=[.68, -.035], yaw=-.76, contact="heater")
            if idx == 10 and member == "haeon":
                segment.update(at=[.58, -.10], yaw=-.13)
            if idx == 10 and member == "yul":
                segment["face"] = [[0, "curious"], [0.39, "aha"], [0.88, "warm"]]
            if idx == 7 and member == "haeon":
                segment["face"] = [[0, "curious"], [0.35, "warm"]]
            if idx in (4, 7, 8, 13):
                segment["look"] = partner
            if idx in (5, 9, 10, 11, 12, 16, 17, 19, 20, 21, 22):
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
        dict(t0=22.9, t1=24.68, from_=[-.35, 1.19, .12], to=[.27, 1.25, -.17], arc=.13, color="cyan", size=.43),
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
