#!/usr/bin/env python3
"""Idol-motion demonstration scene (SEOL + BOMI): no song audio, a 100 BPM grid only.

Writes songs/90-idol-motion/ (clean: partner-contact library + guard) and songs/91-idol-motion-broken/
(same blocking with naive contacts, for before/after evidence). Run:
    .venv/bin/python src/storyboard/idol_motion_demo.py
"""
import json, os, math, copy

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BPM, DUR = 100.0, 36.0
BEAT = 60.0 / BPM
PI = math.pi
r = lambda x: round(x, 3)

def moods():
    src = json.load(open(os.path.join(ROOT, "songs/01-backpropagation/storyboard.json")))["moods"]
    by = {m["name"]: m for m in src}
    out = []
    for t, name, fade in [(0.0, "white", 0.1), (20.4, "garden", 1.6), (31.0, "white", 1.4)]:
        m = dict(by[name]); m["t"] = t; m["fade"] = fade; out.append(m)
    return out

def cam(target, az=0, el=5, dist=3.0, fov=35, to=None, **kw):
    c = {"target": target, "az": az, "el": el, "dist": dist, "fov": fov, "shake": kw.pop("shake", 0.08)}
    if to: c["to"] = to
    c.update(kw)
    return c

# Stairs ascend toward +X (yaw 90); the top step is a 1.4 m landing. Width spans world Z.
STAIRS = {"id": "stairs", "type": "stairs", "at": [0.8, -0.9], "yaw": 90, "steps": 3, "rise": 0.16, "tread": 0.38, "width": 1.8, "landing": 1.4}

def build(broken=False):
    A, B = "seol", "bomi"
    seg = lambda t0, t1, move="idle", **kw: {"t0": r(t0), "t1": r(t1), "move": move, "ground": "stage", **kw}
    choreo = {
        A: [seg(0, 4.2, "goto", to=[-0.33, 0.2], endYaw=r(PI / 2), forceEnd=True, face="soft"),
            seg(4.2, 7.8, face="shy"), seg(7.8, 11.0, face="soft"),
            seg(11.0, 12.2, "goto", to=[-0.26, 0.25], face=False, endYaw=0, forceEnd=True),
            seg(12.2, 14.6, face="smile"), seg(14.6, 17.6, face="soft"), seg(17.6, 20.6, face="laugh"),
            seg(20.6, 23.4, "goto", to=[0.2, -0.7], endYaw=r(PI / 2), forceEnd=True, face="soft"),
            seg(23.4, 25.0, "stairs", surface="stairs", **{"from": 0, "to": 1}, lateral=0.06, along=-0.05, face="soft"),
            seg(25.0, 29.2, face="shy"),
            seg(29.2, 31.4, "stairs", surface="stairs", **{"from": 1, "to": 3}, lateral=0.06, along=-0.45, face="smile"),
            seg(31.4, 32.6, "goto", to=[1.9, -0.55], face=False, endYaw=0.55, forceEnd=True, face_="smile"),
            seg(32.6, DUR, face="smile")],
        B: [seg(0, 4.2, "goto", to=[0.33, 0.2], endYaw=r(-PI / 2), forceEnd=True, face="soft"),
            seg(4.2, 7.8, face="shy"), seg(7.8, 11.0, face="soft"),
            seg(11.0, 12.2, "goto", to=[0.26, 0.25], face=False, endYaw=0, forceEnd=True),
            seg(12.2, 13.8, face="smile"),
            seg(13.8, 14.6, "goto", to=[0.16, 0.25], face=False, endYaw=0, forceEnd=True),  # shuffle in before leaning
            seg(14.6, 17.6, face="relief"), seg(17.6, 20.6, face="laugh"),
            seg(20.6, 22.4, "goto", to=[0.25, -1.0], endYaw=r(PI / 2), forceEnd=True, face="soft"),
            seg(22.4, 24.4, "stairs", surface="stairs", **{"from": 0, "to": 2}, lateral=-0.06, along=0.07, face="soft"),
            seg(24.4, 25.0, yaw=r(-PI / 2), face="shy"), seg(25.0, 29.2, face="shy"),
            seg(29.2, 30.6, "stairs", surface="stairs", **{"from": 2, "to": 3}, lateral=-0.06, along=-0.3, face="smile"),
            seg(30.6, 32.6, "goto", to=[2.42, -0.55], face=False, endYaw=-0.55, forceEnd=True),
            seg(32.6, DUR, face="smile")],
    }
    for k in choreo:
        for s in choreo[k]:
            if "face_" in s: s["face"] = s.pop("face_")
    I = lambda typ, t0, t1, **kw: {"type": typ, "a": A, "b": B, "t0": r(t0), "t1": r(t1), **kw}
    inter = [I("eyeContact", 4.4, 7.8, shy=True, period=2.6, offset=0.8),
             I("eyeContact", 7.8, 11.0),
             I("fingertipTouch", 8.0, 11.0, **{"in": 1.8, "out": 0.5}),
             I("holdHands", 12.2, 14.2, **{"in": 0.8, "out": 0.5}),
             I("shoulderLean", 14.6, 17.6, a=B, b=A, **{"in": 1.0, "out": 0.6}),
             I("sideHug", 17.9, 20.6, **{"in": 0.7, "out": 0.6}),
             I("stairGaze", 25.0, 29.2, shy=True, period=2.8, offset=1.0),
             I("eyeContact", 32.8, 34.6),
             ]
    if broken:  # same timing, naive contacts (no shared anchor, arm through the torso, head roll into the partner)
        inter = [i for i in inter if i["type"] not in ("holdHands", "sideHug", "shoulderLean")]
        inter += [I("naiveHoldHands", 12.2, 14.2, **{"in": 0.8, "out": 0.5}), I("naiveLean", 14.6, 17.6, a=B, b=A, **{"in": 1.0, "out": 0.6}),
                  I("naiveHug", 17.9, 20.6, **{"in": 0.7, "out": 0.6})]
    shots = [
        {"t0": 0, "t1": 4.2, "set": "white", "cam": cam("group:1.05", az=6, el=6, dist=5.6, fov=34, to={"dist": 4.4})},
        {"t0": 4.2, "t1": 7.8, "set": "white", "cam": cam("group:1.42", az=4, el=3, dist=1.75, fov=32, to={"az": -4})},
        {"t0": 7.8, "t1": 11.0, "set": "white", "cam": cam("group:1.22", az=14, el=4, dist=1.6, fov=32, to={"dist": 1.35})},
        {"t0": 11.0, "t1": 14.6, "set": "white", "cam": cam("group:1.02", az=0, el=5, dist=3.1, fov=34, to={"dist": 2.7})},
        {"t0": 14.6, "t1": 17.6, "set": "white", "cam": cam("group:1.38", az=-8, el=3, dist=1.55, fov=32, to={"az": 4})},
        {"t0": 17.6, "t1": 20.4, "set": "white", "cam": cam("group:1.2", az=10, el=4, dist=2.2, fov=34)},
        {"t0": 20.4, "t1": 25.0, "set": "garden", "cam": cam([1.0, 1.25, -0.9], az=8, el=6, dist=4.3, fov=36, to={"az": 2})},
        {"t0": 25.0, "t1": 29.2, "set": "garden", "cam": cam([1.2, 1.62, -0.9], az=2, el=3, dist=1.9, fov=33, to={"dist": 1.7})},
        {"t0": 29.2, "t1": 32.6, "set": "garden", "cam": cam([1.7, 1.45, -0.9], az=10, el=5, dist=3.8, fov=36)},
        {"t0": 32.6, "t1": DUR, "set": "white", "cam": cam([2.15, 1.98, -0.55], az=0, el=2, dist=1.25, fov=30, to={"dist": 1.05})},
    ]
    return {
        "song": "91-idol-motion-broken" if broken else "90-idol-motion", "version": 1, "duration": DUR,
        "note": "idol-motion demonstration: partner contact, gaze and stairs (docs/IDOL_MOTION.md). No audio.",
        "world": "white", "motion": {"fix": not broken},
        "surfaces": [STAIRS], "surfaceStyle": {"color": "#f6f1f7", "edge": "#e2c9da"},
        "start": {A: {"pos": [-2.6, 0.2], "yaw": r(PI / 2)}, B: {"pos": [2.6, 0.2], "yaw": r(-PI / 2)}},
        "moods": moods(), "shots": shots, "choreo": choreo, "interactions": inter,
        "science": [], "gd": [], "inserts": [], "tags": [], "flashes": [], "fades": [{"t0": 0, "t1": 0.5, "dir": "in"}, {"t0": DUR - 0.6, "t1": DUR, "dir": "out"}],
        "rings": [], "letterbox": [], "holos": [], "orbs": [], "whips": [], "singers": {}, "spectacle": [],
    }

# Regression-benchmark scenes: the same set and stairs, two members idle side by side (cases are built in the page by
# src/web/src/motion/bench.js). Covers all four approved members and representative wardrobes.
BENCH = [("92-motion-bench-seol-bomi-academy", "seol", "bomi", "academy", "academy"),
         ("93-motion-bench-seol-bomi-stage", "seol", "bomi", "stage_dress", "cyber_suit"),
         ("94-motion-bench-haeon-yul-academy", "haeon", "yul", "academy", "academy"),
         ("95-motion-bench-haeon-yul-stage", "haeon", "yul", "stage", "casual"),
         ("96-motion-bench-bomi-haeon-casual", "bomi", "haeon", "casual", "casual")]

def build_bench(song, a, b):
    sb = build(False)
    idle = {k: v for k, v in sb["choreo"]["seol"][1].items() if k not in ("move", "to")}
    sb.update(song=song, duration=4.0, interactions=[], shots=[{"t0": 0, "t1": 4.0, "set": "white", "cam": cam("group:1.1", dist=3.4)}],
              start={a: {"pos": [-0.4, 0.2], "yaw": 0}, b: {"pos": [0.4, 0.2], "yaw": 0}},
              choreo={a: [dict(idle, t0=0, t1=4.0)], b: [dict(idle, t0=0, t1=4.0)]}, fades=[])
    return sb

def write(song, sb, members=("seol", "bomi"), outfits=("academy", "academy")):
    d = os.path.join(ROOT, "songs", song); os.makedirs(d, exist_ok=True)
    n = int(DUR / BEAT) + 2
    beats = {"duration": DUR, "bpm": BPM, "beats": [r(i * BEAT) for i in range(n)], "downbeats": [r(i * BEAT * 4) for i in range(n // 4)],
             "energy_hz": 10, "energy": [0.35] * int(DUR * 10 + 20), "vocal_level": [0.0] * int(DUR * 10 + 20), "note": "synthetic 100 BPM grid (no audio)"}
    m0, m1 = members
    mode = "female_duo" if set(members) <= {"seol", "bomi"} else "duo"
    cast = {"song": song, "mode": mode, "members": [m0, m1], "center": m0, "parts": {"default": m0},
            "wardrobe": {"default": {m0: outfits[0], m1: outfits[1]}, "note": "school uniforms suit the shy duet acting"}}
    for name, obj in [("storyboard.json", sb), ("beats.json", beats), ("cast.json", cast), ("events.json", {"note": "none", "events": []})]:
        json.dump(obj, open(os.path.join(d, name), "w"), indent=1)
    od = os.path.join(ROOT, "output", song); os.makedirs(od, exist_ok=True)
    json.dump([], open(os.path.join(od, "cues.json"), "w"))
    print("wrote", d)

if __name__ == "__main__":
    write("90-idol-motion", build(False))
    write("91-idol-motion-broken", build(True))
    for song, a, b, oa, ob in BENCH:
        write(song, build_bench(song, a, b), (a, b), (oa, ob))
