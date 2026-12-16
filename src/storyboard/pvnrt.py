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


def definition_cuts(words, end):
    # The sung 티 sustains the temperature sign. Stay with HAEON for that syllable.
    pressure, volume, amount, temperature, _ = [word["start"] for word in words]
    cuts = []
    for start, stop, member, angle, distance, finish in (
        (pressure, volume, "yul", 13, 1.91, 1.84),
        (volume, amount, "haeon", -10, 1.97, 1.97),
        (amount, temperature, "yul", 6, 1.82, 1.82),
        (temperature, end, "haeon", -6, 1.93, 1.86),
    ):
        lens = cam(f"{member}:1.45", angle, 6, distance, 34, shake=0,
                   offset=[-.08 if member == "yul" else .22, 0, 0],
                   to={"dist": finish, "az": angle * .76 if distance != finish else angle},
                   p={"dist": 2.34, "fov": 39, "offset": [0 if member == "yul" else .065, 0, 0],
                      "to": {"dist": 2.34 + finish - distance}})
        cuts.append(dict(t0=start, t1=stop, cam=lens))
    return cuts


def camera(shot, n):
    featured = shot["featured"].lower()
    paired = featured in ("both", "none")
    if n in (1, 2):
        az = 16 if n == 1 else -16
        return cam(f"{featured}:1.23", az, 6, 2.11, 34, shake=0,
                   offset=[-.16 if n == 1 else .16, 0, 0], to={"az": az * .8},
                   p={"dist": 2.40, "fov": 40, "offset": [0, 0, 0]})
    if n == 3:
        return cam("group:1.00", -7, 7, 3.35, 35, shake=0,
                   to={"target": "group:1.52"},
                   p={"dist": 4.12, "fov": 44, "target": "group:1.00", "to": {"target": "group:1.20"}})
    if n == 5:
        return cam([-.15, 1.05, .03], 12, 9, 3.31, 37, shake=0,
                   to={"az": 5}, p={"dist": 3.98, "fov": 45, "to": {"az": 2}})
    if n == 10:
        return cam([-.06, 1.06, -.13], 4, 6, 3.42, 37, shake=0, to={"dist": 3.32},
                   p={"az": 3, "dist": 3.92, "fov": 43, "to": {"dist": 3.80}})
    if n == 9:
        return cam([.13, 1.06, .03], -11, 8, 3.35, 37, shake=0,
                   to={"az": -4}, p={"dist": 3.95, "fov": 45, "to": {"az": 1}})
    if n == 6:
        return cam([0, 1.18, -.40], 4, 10, 1.29, 36, shake=0,
                   p={"dist": 1.70, "fov": 39})
    if n == 11:
        return cam("group:1.02", -5, 7, 4.08, 36, shake=0,
                   p={"dist": 4.65, "fov": 44, "target": "group:.98"})
    if n == 15:
        return cam("haeon:1.23", -16, 7, 2.17, 35, shake=0, offset=[.23, 0, 0],
                   p={"dist": 2.66, "fov": 39, "offset": [0, 0, 0]})
    if n in (16, 17):
        return cam("group:.97", 6 if n == 16 else -6, 7, 3.32, 36, shake=0,
                   p={"dist": 4.78, "fov": 44, "target": "group:.89"})
    if n in (19, 20, 22):
        side = -.21 if featured == "yul" else .21
        az = -8 if featured == "yul" else 8
        return cam([side, 1.07, -.19], az, 8, 3.32, 35, shake=0,
                   p={"target": [side * .24, 1.04, -.26], "dist": 4.02, "fov": 43})
    if n == 23:
        # Put the letter signs above the centered lyric as the duet advances.
        return cam("group:.80", -8, 9, 3.91, 35, shake=0, to={"az": 5, "dist": 3.65},
                   p={"target": "group:.76", "dist": 4.52, "fov": 44, "to": {"az": 8, "dist": 4.35}})
    if shot["framing"] == "F":
        return cam("group:1.02", -8 if n % 2 else 10, 9, 4.25, 36, shake=0,
                   to={"az": 5}, p={"dist": 4.75, "fov": 44, "to": {"az": 16}})
    if n == 24:
        return cam("group:1.39", -5, 6, 2.75, 36, shake=0, to={"dist": 2.62},
                   p={"az": -6, "dist": 3.28, "fov": 42, "to": {"dist": 3.18}})
    if n == 26:
        return cam("group:1.54", 5, 4, 1.76, 31, shake=0, to={"dist": 1.64},
                   p={"dist": 2.54, "fov": 38, "to": {"dist": 2.39}})
    if paired:
        return cam("group:1.03", -7 if n % 2 else 8, 7, 3.38, 36, shake=0,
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
    ("pvHold/cool", "pvHold/soft"), ("pvHold/soft", "pvHold/curious"),
    ("pvHold/proud", "pvHold/warm"), ("pvHold/soft", "pvHold/thoughtful"),
    ("pvHold/determined/pvPress", "pvHold/curious"), ("pvHold/soft", "pvHold/curious"),
    ("pvHold/proud", "pvHold/warm"), ("pvHold/thoughtful", "pvHold/soft"),
    ("pvHold/curious", "pvHold/determined/pvLevel"), ("pvHold/curious", "pvHold/proud"),
    ("pvHold/determined/pvLatch", "pvHold/curious"), ("pvHold/soft", "pvHold/warm"),
    ("pvHold/warm", "pvHold/smile"), ("pvHold/proud", "pvHold/thoughtful"),
    ("pvHold/soft", "pvHold/proud"), ("pvHold/proud", "pvHold/smile"),
    ("pvHold/proud", "pvHold/curious"), ("pvHold/determined", "pvHold/soft"),
    ("pvHold/curious", "pvHold/determined/pvLevel"), ("pvHold/determined/pvLatch", "pvHold/soft"),
    ("pvHold/thoughtful", "pvHold/determined"), ("pvHold/curious", "pvHold/curious"),
    ("pvHold/proud", "pvHold/warm"), ("pvHold/cool", "pvHold/soft"),
    ("pvHold/proud", "pvHold/smile"), ("pvHold/soft", "pvHold/warm"),
)


# Each cue has one motivated action, timed in seconds from the shot cut.
# The two leads' reactions are offset so the eye has a clear subject to follow.
ACTING = {
    4: (("inspect", .36, 1.02, 2.13, 3.09), ("offer", 2.40, 3.08, 4.1, 4.74)),
    5: (("work", .05, .42, 1.12, 1.25), ("recoil", .60, .87, 1.21, 1.54)),
    7: (None, ("acknowledge", .02, .26, .50, .86)),
    8: (("acknowledge", 0, .15, .28, .46), None),
    9: (("inspect", .28, .70, 1.21, 1.67), ("work", .02, .36, 1.12, 1.53)),
    10: (("recoil", .11, .43, .74, 1.30), ("guide", .24, .64, 1.32, 1.60)),
    11: (("work", .04, .54, 1.07, 2.11), ("inspect", .38, .96, 1.62, 2.42)),
    12: (("offer", .03, .31, .68, 1.13), ("inspect", .44, .99, 1.52, 1.92)),
    13: (("inspect", .05, .60, 1.15, 1.75), ("acknowledge", .48, .86, 1.25, 1.94)),
    14: (("guide", .04, .37, .70, 1.10), ("inspect", .10, .44, .72, 1.16)),
    15: (None, ("acknowledge", .13, .47, .73, 1.15)),
    18: (("acknowledge", .32, .87, 1.64, 2.31), ("acknowledge", .61, 1.10, 1.80, 2.52)),
    19: (("inspect", .06, .53, .93, 1.75), ("guide", .18, .56, 1.35, 1.98)),
    20: (("work", .03, .38, .79, 1.45), ("inspect", .22, .64, 1.03, 1.40)),
    21: (("inspect", .23, .70, 1.14, 1.50), ("offer", .04, .43, .93, 1.45)),
    22: (("recoil", .38, .61, 1.04, 1.52), ("guide", .12, .45, 1.12, 1.56)),
    24: (("collar", .12, .53, .85, 1.52), ("acknowledge", .12, .51, .83, 1.36)),
    25: (("guide", .30, .75, 1.36, 2.13), ("acknowledge", .61, 1.00, 1.78, 2.35)),
    26: (("acknowledge", .04, .46, .84, 1.41), ("acknowledge", .12, .57, .93, 1.55)),
}



def main():
    story = read("storyboard.json")
    alignment = read("alignment.json")["lines"]
    remember = next(word for line in alignment for word in line["words"] if word["word"] == "기억해")
    def phrase(text):
        words = next(line["words"] for line in alignment if text in line["original"])
        return {w["word"].rstrip(","): w for w in words}

    rise = phrase("압력이 상승")["상승"]
    ratio = phrase("일정한 비율")
    molecules = phrase("분자가 두 배")
    volume = phrase("부피도 두 배")
    energy = phrase("운동 에너지")
    heat = phrase("큐는 엠 씨")
    work = phrase("등압의 일은")
    formula_steps = {
        16: [[heat["큐는"]["start"], "Q"], [heat["엠"]["start"] + .10, "m"],
             [heat["씨"]["start"] + .04, "c"], [heat["델타"]["start"] + .21, "delta"],
             [heat["티"]["start"], "T"]],
        17: [[work["일은"]["start"] - .08, "W"], [work["피"]["start"], "P"],
             [work["델타"]["start"] + .14, "delta"], [work["브이"]["start"] + .04, "V"]],
    }
    chants = [line["words"] for line in alignment if "equals" in line["original"]]
    definitions = [line["words"] for line in alignment if "절대온도" in line["original"]]
    accents = {
        11: dict(rise=rise["start"], peak=rise["end"], sweep=ratio["일정한"]["start"],
                 reverse=ratio["비율"]["start"], finish=ratio["비율"]["end"]),
        12: dict(two=molecules["두"]["start"], finish=molecules["배"]["end"]),
        13: dict(outside=True, two=volume["두"]["start"], finish=volume["배"]["end"]),
        14: dict(run=energy["운동"]["start"], finish=energy["에너지"]["end"]),
    }
    shots = []
    choreo = {member: [] for member in CAST}
    for idx, shot in enumerate(story["shots"], 1):
        t0, t1 = shot["start_s"], shot["end_s"]
        shots.append(dict(t0=t0, t1=t1, zone="city", set=f"pv{shot['environment']}",
                          cam=camera(shot, idx), sub="bc", captionLower=idx in (1, 2)))
        if idx == 3:
            shots[-1]["cam"]["cuts"] = definition_cuts(definitions[0], t1)
        for member, action in zip(CAST, ACTIONS[idx - 1], strict=True):
            move, face, *arms = action.split("/")
            segment = dict(t0=t0, t1=t1, move=move, face=face, ground="sw")
            action_plan = ACTING.get(idx, (None, None))[CAST.index(member)]
            if action_plan:
                name, start, hit, hold, end = action_plan
                segment["pvActing"] = dict(action=name, side=1 if member == "yul" else -1,
                                           start=start, hit=hit, hold=hold, end=end)
            if arms:
                segment["arms"] = arms[0]
            partner = "haeon" if member == "yul" else "yul"
            if idx == 23:
                mark = [-.57, -.65] if member == "yul" else [.57, -.82]
                finish = [-.47, .12] if member == "yul" else [.47, -.04]
                yaw = .13 if member == "yul" else -.13
                segment.update(move="goto", at=mark, to=finish, yaw=yaw, endYaw=yaw, stride=.27)
            if idx == 24:
                segment["at"] = [-.38, .085] if member == "yul" else [.38, -.13]
                segment["look"] = partner
                segment["lookToLens"] = [.36, .98] if member == "yul" else [.57, 1.18]
            if idx == 25:
                mark = [-.48, -.12] if member == "yul" else [.48, -.30]
                finish = [-.38, .10] if member == "yul" else [.38, -.07]
                segment.update(move="goto", at=mark, to=finish, stride=.15, stepArms=.15)
                if member == "haeon":
                    segment["pvActing"].update(action="collar", side=1)

            if idx == 26:
                segment["at"] = [-.255, .13] if member == "yul" else [.255, -.16]
                segment["look"] = partner
                segment["lookToLens"] = [0.45, 1.12] if member == "yul" else [0.56, 1.23]
                segment["face"] = [[0, "soft"], [0.64, "warm"], [1.45, "proud" if member == "yul" else "smile"]]
                hit = remember["start"] - t0 + (0 if member == "yul" else .16)
                segment["pvLensPoint"] = dict(action="lensPoint", side=1 if member == "yul" else -1,
                                              start=round(hit - .34, 3), hit=round(hit, 3),
                                              hold=round(hit + .86, 3), end=round(hit + 1.55, 3))
            if idx == 5 and member == "yul":
                segment.update(at=[-.65, -.04], yaw=.72)
            if idx == 5 and member == "haeon":
                segment["face"] = [[0, "curious"], [.78, "surprised"], [1.20, "aha"]]
            if idx == 6 and member == "haeon":
                segment["face"] = [[0, "aha"], [.48, "warm"]]
            if idx == 6 and member == "yul":
                segment.update(at=[-.58, .08], yaw=.13)
            if idx == 9 and member == "haeon":
                segment.update(at=[.68, -.035], yaw=-.76, contact="heater")
            if idx == 10 and member == "haeon":
                segment.update(at=[.58, -.10], yaw=-.13)
            if idx == 10 and member == "yul":
                segment["face"] = [[0, "curious"], [0.40, "surprised"], [0.82, "aha"], [1.34, "warm"]]
            if idx == 7 and member == "haeon":
                segment["face"] = [[0, "curious"], [0.35, "warm"]]
            # Continuous beat phase, with smaller weight shifts during contact and travel.
            segment["pvGroove"] = 1.0
            if segment.get("contact") or segment.get("arms") == "pvPress":
                segment["pvGroove"] = .38
            elif idx == 14:
                segment["pvGroove"] = .35  # running already shifts the support foot
            elif idx in (23, 25, 26):
                segment["pvGroove"] = .67
            elif idx in (5, 6, 9, 11, 16, 17, 20, 22):
                segment["pvGroove"] = .76
            if idx <= 3 or idx == 23:
                chant = chants[0 if idx <= 3 else -1]
                segment["pvLetters"] = [word["start"] for word in chant]
                segment["face"] = "proud" if member == "yul" else "smile"
            if idx in (4, 7, 8, 13, 18):
                segment["look"] = partner
            if idx in formula_steps:
                segment["pvFormula"] = formula_steps[idx]
            if idx in (5, 9, 10, 11, 12, 19, 20, 21, 22):
                segment["lookAt"] = [0, 1.25, -.25]
            if idx in (3, 24):
                words_for_shot = definitions[0 if idx == 3 else 1]
                segment["pvDefinitions"] = [w["start"] for w in words_for_shot]
            if idx in accents:
                segment["pvAccent"] = dict(side=1 if member == "yul" else -1, **accents[idx])
                if idx in (12, 13, 14):
                    segment["face"] = "smile" if idx != 14 else "determined"
                if idx == 14:
                    segment.pop("pvActing")
            choreo[member].append(segment)
    cues = {line["id"]: line for line in story["lyrics"]}
    words = {line["line_id"] + 1: line["words"] for line in alignment}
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
    for tag, line in zip((tag for tag in tags if tag["formula"] == "PV = nRT"), definitions, strict=True):
        tag["definitions"] = [w["start"] for w in line]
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
