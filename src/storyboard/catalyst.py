"""Storyboard generator for SHORTCUT (Catalyst), BOMI + HAEON. Direction: docs/SHORTCUT_DIRECTION.md.

Cuts sit on songs/<id>/beats.json. Landscape and portrait are two shot lists over one performance: beside a teaching panel in
landscape, below it in portrait. No scientific number is typed here; hud_catalyst.js reads the tested model (catalystmath.js).
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import MOODS, r, cam  # noqa: E402

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/03-catalyst")
BT = json.loads((SONG / "beats.json").read_text())
BEATS, DUR = BT["beats"], 40.39
PI = math.pi
E_, W_, N = PI / 2, -PI / 2, PI          # yaw: 0 faces +z (the camera side), E_ faces +x


def B(t):  # nearest beat on the 30 fps grid
    return round(round(min(BEATS, key=lambda b: abs(b - t)) * 30) / 30 - 0.01, 3)


land, port, moods, swev, props, contacts, inter, panels, tags, roles, race = ([] for _ in range(11))
CHO = {"bomi": [], "haeon": []}
base = dict(MOODS["classroom"], skyTop="#dcebfb", skyHorizon="#e8e4fb", glow="#ffffff", glowAmt=0.1, fog="#e2e2fa", fogDensity=0.004, key=2.0, hemi=1.75, rim=1.35,
            rimA="#ffd9e8", rimB="#cfe2ff", keyCol="#ffffff", particles=0.0, bloom=0.3, beatAmt=0.2)
MD = {"sol": base, "five": dict(base, key=2.05), "top": dict(base, key=1.95, hemi=1.6, rim=1.8, rimA="#ffc9de", rimB="#c5d2ff", fog="#fbeaf2", bloom=0.4, beatAmt=0.6)}


def mood(t, name): moods.append({"t": r(t), "fade": 0.01, "name": name, **MD[name]})
def shot(t0, t1, set_, L, P, sub="bl", **kw):
    P = dict(P); P["p"] = {"fov": P["fov"]}
    for lst, c, s in ((land, L, sub), (port, P, "bc")):
        lst.append({"t0": r(t0), "t1": r(t1), "zone": "city", "set": set_, "cam": {"shake": 0.12, **c}, "sub": s, **kw})


def ev(type_, t0, t1=None, **kw): swev.append({"type": type_, "t0": r(t0), **({"t1": r(t1)} if t1 is not None else {}), **kw})
def mv(who, t0, t1, move, **kw): CHO[who].append({"t0": r(t0), "t1": r(t1), "move": move, **kw})
def put(who, t0, t1, move, x, z, yaw=0.0, **kw): mv(who, t0, t1, move, at=[r(x), r(z)], yaw=r(yaw), cut=True, calm=kw.pop("calm", move in ("react", "attend")), **kw)
def away(who, t0, t1): put(who, t0, t1, "react", 70 if who == "bomi" else 74, 70)
def con(kind, t0, tm, tr, t1, **kw): contacts.append({"kind": kind, "t0": r(t0), "tm": r(tm), "tr": r(tr), "t1": r(t1), **kw})
def hold(t0, t1, **kw): inter.append({"type": "holdHands", "a": "bomi", "b": "haeon", "t0": r(t0), "t1": r(t1), "in": 0.001, "out": 0.001, **kw})
def eyes(t0, t1): inter.append({"type": "eyeContact", "a": "bomi", "b": "haeon", "t0": r(t0), "t1": r(t1), "in": 0.2, "out": 0.2})


def split(t0, t1, set_, kind, cx, z, n=2, color=None, az=0, **kw):
    """a large panel with the live performers next to it (landscape) or under it (portrait); cx = middle of the performers"""
    h, hp = (2.75, 3.6) if n == 2 else (1.95, 2.45)                       # metres of picture height at the performers
    d, dp = h / 2 / math.tan(math.radians(16)), hp / 2 / math.tan(math.radians(23))
    ch = 1.02 if n == 2 else 1.13
    shot(t0, t1, set_, cam([r(cx - 0.305 * h * 16 / 9), ch, z], az, 4, r(d), 32, to={"dist": r(d * 0.95)}, shake=0.05),
         cam([cx, r(1.62 + (0.088 if n == 2 else 0.07) * hp), z], az, 4, r(dp), 46, to={"dist": r(dp * 0.97)}, shake=0.05), sub="bl")
    panels.append({"t0": r(t0), "t1": r(t1), "kind": kind, **({"color": color} if color else {}), **kw})


G = 0.45                                   # half the distance between the two members at a high five
ROSE, BLUE, LILAC, NAVY = "#D95C7E", "#3F6FD8", "#8E78D6", "#2A3556"


def word(who, t0, t1, step, frm="ready", **kw): mv(who, t0, t1, "word", step=step, **{"from": frm}, **{**({"depth": 0.08, "skirt": True} if who == "bomi" else {}), **kw})  # she wears a skirt: a small dip, knees together
def words(t0, t1, step, frm, at, **kw):
    """both members in one held lyric position from a cut; at = {who: (x, z, yaw)}"""
    for w, (x, z, y) in at.items(): word(w, t0, t1, step, frm, at=[r(x), r(z)], yaw=r(y), cut=True, calm=True, mirror=(w == "haeon"), **kw)


def flow(t, rate, ramp=0.35): ev("flow", t, rate=rate, ramp=ramp)
def act(t0, t1): ev("act", t0, t1)


def screens(t0, t1, L, P, **kw):
    """split screen. L, P = [(set, camera, box, who, flow)] for landscape and portrait"""
    for lst, V, sub in ((land, L, "bl"), (port, P, "bc")):
        lst.append({"t0": r(t0), "t1": r(t1), "zone": "city", "set": V[0][0], "cam": V[0][1], "sub": sub, **kw,
                    "split": [{"set": q[0], "cam": {"shake": 0.06, **q[1], "p": {"fov": q[1]["fov"]}}, "box": q[2], "who": q[3], **({"flow": q[4]} if q[4] else {})} for q in V]})


PAIR = {"bomi": -0.4, "haeon": 0.4}
DIAG = ([[0, 0], [0.56, 0], [0.44, 1], [0, 1]], [[0.56, 0], [1, 0], [1, 1], [0.44, 1]])
DIAGP = ([[0, 0], [1, 0], [1, 0.46], [0, 0.52]], [[0, 0.52], [1, 0.46], [1, 1], [0, 1]])
HALF = ([[0, 0], [0.5, 0], [0.5, 1], [0, 1]], [[0.5, 0], [1, 0], [1, 1], [0.5, 1]])
HALFP = ([[0, 0], [1, 0], [1, 0.405], [0, 0.405]], [[0, 0.405], [1, 0.405], [1, 1], [0, 1]])
GAIN = 4                                   # visual flow speed; equals MODEL.gain (checked by the storyboard test)

# ================= CAT-01 · who is who, then down =================
a1, a2, a3 = B(1.277), B(1.904), B(3.111)
mood(0, "sol"); ev("lab", 0, k=0.1); act(0.72, 1.9)
put("bomi", 0, 0.72, "react", -1.1, 0.4, 0.12, face=[[0, "curious"], [0.3, "bright"]], headTo="cam")
put("haeon", 0, 0.72, "react", 1.1, 0.4, -0.12, face=[[0, "cool"], [0.3, "playful"]], headTo="cam")
for w in PAIR: word(w, 0.72, a1, "down", over=0.42, depth=0.08 if w == "bomi" else 0.15, mirror=(w == "haeon"), face="bright" if w == "bomi" else "cool", headTo="cam")
screens(0, a1, [("catsol", cam([-1.1, 1.22, 0.4], 8, 4, 2.9, 32, to={"dist": 2.7}), DIAG[0], ["bomi"], None), ("catsol", cam([1.1, 1.42, 0.4], -8, 4, 3.1, 32, to={"dist": 2.9}), DIAG[1], ["haeon"], None)],
        [("catsol", cam([-1.1, 1.2, 0.4], 6, 4, 3.2, 44, to={"dist": 3.0}), DIAGP[0], ["bomi"], None), ("catsol", cam([1.1, 1.34, 0.4], -6, 4, 4.0, 44, to={"dist": 3.9}), DIAGP[1], ["haeon"], None)])
roles.append({"t0": 0, "t1": r(a1), "big": True, "at": {"bomi": [0.03, 0.15, "left"], "haeon": [0.97, 0.15, "right"]}, "atP": {"bomi": [0.05, 0.075, "left"], "haeon": [0.95, 0.56, "right"]}})
words(a1, a2, "down", "down", {"bomi": (-0.5, 0.4, 0.15), "haeon": (0.5, 0.4, -0.15)}, face="bright", headTo="cam")
shot(a1, a2, "catsol", cam([0, 1.02, 0.4], -10, 7, 3.9, 35, to={"dist": 3.6, "az": -4}), cam([0, 1.1, 0.4], -8, 7, 4.8, 48, to={"dist": 4.5, "az": -4}))
words(a2, a3, "down", "down", {"bomi": (-0.4, 2.3, 0.1), "haeon": (0.4, 2.3, -0.1)}, face="bright", headTo="cam")
split(a2, a3, "catsol", "energy", 0, 2.3, at=0.2)

# ================= CAT-02 · up: the reaction really runs faster =================
UP, b1, b2 = 4.02, B(4.226), B(6.06)
flow(UP, GAIN, 0.2); ev("lab", b1, k=0.2); act(UP - 0.05, b2)
put("bomi", a3, UP - 0.22, "curious", -0.62, 0.35, 0.3, headTo="haeon")
word("bomi", UP - 0.22, b1, "up", over=0.4, face="amazed")
put("haeon", a3, UP - 0.22, "react", 0.42, 0.5, -0.1, face=[[0, "cool"], [0.5, "playful"]], headTo="cam")
word("haeon", UP - 0.22, b1, "up", over=0.4, face="playful", mirror=True)
shot(a3, b1, "catsol", cam([0, 1.42, 0.4], 8, 5, 4.4, 37, to={"dist": 4.0, "az": 2}), cam([0, 1.5, 0.4], 6, 5, 5.6, 50, to={"dist": 5.2, "az": 2}))
# the same captured dance in both halves; with the catalyst it runs GAIN times as fast, like the reaction (docs/SHORTCUT_DIRECTION.md)
SLOW = 0.415
for w, x, k, f in (("bomi", -1.1, 1, [[0, "determined"], [0.75, "curious"], [1.2, "amazed"]]), ("haeon", 0.95, GAIN, [[0, "cool"], [0.6, "playful"], [1.3, "laugh"]])):
    mv(w, b1, b2, "react", at=[x, 0.4], yaw=0.0, cut=True, clip=f"songs/03-catalyst/motion/race.{w}.json", clipStart=0, clipRate=r(SLOW * k), clipWrist=0.9, face=f, clipSplay=[[4.0, 6.6, -3]] if w == "bomi" else [[5.0, 6.3, 2.2]])
FL = [{"at": r(b1 + 0.1), "gain": 1}, {"at": r(b1 + 0.1), "gain": GAIN}]
screens(b1, b2, [("catsol", cam([-1.1, 1.2, 0.4], 0, 13, 3.9, 36, to={"dist": 3.7}), HALF[0], ["bomi"], FL[0]), ("catsol", cam([1.1, 1.3, 0.4], 0, 4, 4.4, 36, to={"dist": 4.2}), HALF[1], ["haeon"], FL[1])],
        [("catsol", cam([-1.1, 1.4, 0.4], 0, 16, 5.0, 46, to={"dist": 4.8}), HALFP[0], ["bomi"], FL[0]), ("catsol", cam([1.1, 1.42, 0.4], 0, 4, 5.6, 46, to={"dist": 5.4}), HALFP[1], ["haeon"], FL[1])])
race.append({"t0": r(b1), "t1": r(b2), "at": r(b1 + 0.1), "k": 0.2})

# ================= CAT-03 · he opens a new pathway and leads her through =================
c1, c2, c3 = B(6.641), B(7.779), B(9.52)
flow(b2, 1, 0.01); ev("gate", 7.2, 7.72); act(7.15, 8.0); flow(7.3, GAIN); ev("lab", b2, k=0.1)
put("haeon", b2, 7.14, "react", 0.12, 0.95, 0.0, face="determined", headTo="cam")
word("haeon", 7.14, c2, "open", over=0.42, face=[[0, "determined"], [0.35, "proud"]], headTo="cam")
put("bomi", b2, c1, "curious", -1.25, 1.0, 0.7, headTo="haeon")
put("bomi", c1, c2, "react", -1.25, 1.0, 0.75, face=[[0, "curious"], [0.65, "amazed"]], headTo=[[0, "haeon"], [0.75, [0, 1.8, -1]]])
shot(b2, c1, "catgate", cam([0.1, 1.38, 0.95], 14, 3, 1.75, 33, to={"dist": 1.55}), cam([0.1, 1.33, 0.95], 10, 3, 2.05, 45, to={"dist": 1.85}))
shot(c1, c2, "catgate", cam([-0.25, 1.6, 0.6], -3, 5, 5.7, 37, to={"dist": 5.1}), cam([-0.35, 1.7, 0.6], -3, 5, 6.9, 52, to={"dist": 6.3}))
roles.append({"t0": r(c1), "t1": 7.2})
for w, x, z in (("bomi", -0.33, 0.47), ("haeon", 0.33, 0.35)):       # the catalyst is a step ahead and leads
    mv(w, c2, c3, "travel", at=[x, z], yaw=r(N), rollIn=True, rollOut=True, path=[[x, z], [x, z - 1.3]], cadence=0.4, roll=0.3, **({"arms": "leadR"} if w == "haeon" else {}),
       face="laugh" if w == "bomi" else "warm", headTo=[[0, "haeon"], [0.75, "cam"]] if w == "bomi" else [[0, "bomi"], [0.9, "cam"]])
hold(c2, c3)
shot(c2, c3, "catgate", cam([0.1, 1.45, 0.2], 180, 5, 4.2, 38, to={"target": [0.05, 1.4, -1.35], "az": 172, "dist": 4.0}), cam([0.05, 1.55, 0.2], 180, 5, 5.0, 50, to={"target": [0.0, 1.5, -1.35], "az": 174, "dist": 4.6}))

# ================= CAT-04 · the equilibrium stays =================
d1, d2 = B(10.728), B(12.516)
flow(c3, 1, 0.01); ev("lab", c3, k=0.12, th0=0.9)
for w, x in (("bomi", -0.46), ("haeon", 0.46)):
    word(w, c3, d1, "same", at=[x, 1.2], yaw=0.0, cut=True, calm=True, delay=0.1, mirror=(w == "haeon"), face="playful" if w == "bomi" else "cool", headTo="cam")
    put(w, d1, d2, "sway8", x * 0.92, 2.3, mirror=(w == "haeon"), face="bright" if w == "bomi" else "warm", headTo=[[0, [-3.0, 1.7, 4.0]], [1.0, "haeon" if w == "bomi" else "bomi"]])
shot(c3, d1, "catsol", cam([0, 1.35, 0.9], -6, 5, 4.0, 36, to={"dist": 3.6, "az": 4}), cam([0, 1.4, 0.9], -6, 5, 5.2, 49, to={"dist": 4.8, "az": 4}))
split(d1, d2, "catsol", "equil", 0, 2.3, dur=1.0)

# ================= CAT-05 · both directions, the same factor =================
e1, e2 = B(14.211), B(16.672)
away("haeon", d2, e2)
put("bomi", d2, e1, "bothways", 0, 2.3, 0.0, swap=[0.3, 1.3], face=[[0, "bright"], [1.2, "playful"]], headTo="cam")
shot(d2, e1, "catsol", cam("bomi:head", 10, 3, 1.7, 32, offset=[0, -0.13, 0], to={"dist": 1.45, "az": -8}), cam("bomi:head", 10, 3, 2.0, 42, offset=[0, -0.16, 0], to={"dist": 1.75, "az": -8}))
put("bomi", e1, e2, "bothways", 0, 2.3, 0.0, swap=[0.1, 0.62, 1.2, 1.8], face=[[0, "smile"], [0.8, "excited"]], headTo=[[0, "cam"], [0.5, [-3.0, 1.6, 4.0]], [1.3, "cam"]])
flow(e1 + 0.75, GAIN)
split(e1, e2, "catsol", "rev", 0, 2.3, n=1, at=0.75)

# ================= CAT-06 · only the speed =================
f1, f2 = B(17.879), B(19.087)
put("bomi", e2, f1, "attend", -0.36, 2.3, 0.0, turn=-0.6, gesture=True, face="proud", headTo=[[0, [-3.0, 1.6, 4.2]], [0.7, "haeon"]])
put("haeon", e2, f1, "attend", 0.36, 2.3, 0.0, turn=-0.4, face=[[0, "amazed"], [0.6, "warm"]], headTo=[[0, [-3.0, 1.6, 4.2]], [0.5, "bomi"]])
hold(e2, f1)
split(e2, f1, "catsol", "speed", 0, 2.3)
put("bomi", f1, f2, "react", -G, 1.5, E_, face=[[0, "excited"], [0.55, "laugh"]], headTo="haeon")
put("haeon", f1, f2, "react", G, 1.5, W_, face=[[0, "bright"], [0.55, "laugh"]], headTo="bomi")
con("highfive", f1 - 0.1, B(18.483), B(18.483) + 0.14, f2 - 0.1, a="bomi:R", b="haeon:R", at=[0.0, 1.42, 1.5])
shot(f1, f2, "catsol", cam([0, 1.3, 1.5], 14, 4, 2.7, 34, to={"dist": 2.35, "az": 4}), cam([0, 1.3, 1.5], 14, 4, 3.1, 46, to={"dist": 2.8, "az": 4}))

# ================= CAT-07 .. CAT-11 · five things that stay the same =================
mood(f2, "five"); flow(f2, 1, 0.01)
RAP = [(f2, B(19.691), B(20.782), "cool", ROSE), (B(20.782), B(21.339), 22.33, "determined", BLUE), (22.33, 22.96, 23.99, "bright", LILAC), (23.99, B(24.404), B(25.612), "cool", NAVY)]
for i, (t0, tm, t1, face, col) in enumerate(RAP):
    x = 3.2 * i
    put("haeon", t0, t1, "count4", x, 0.1, 0.0, count=i + 1, face=[[0, face], [r(tm - t0), "playful" if i % 2 else "bright"]], headTo="cam", mirror=False)
    if i in (1, 3):                                                       # she joins him on two and four
        if i in (1, 3):                                                   # wide steps lift her skirt here: she answers with the arm, feet together
            put("bomi", t0, t1, "attend", x + 0.86, -0.12, -0.15, turn=0.4, gesture=True, face="playful", headTo=[[0, "haeon"], [r(tm - t0 + 0.3), "cam"]])
        else:
            put("bomi", t0, t1, "count4", x + 0.86, -0.12, -0.15, count=i + 1, mirror=False, face="playful", headTo=[[0, "haeon"], [r(tm - t0 + 0.3), "cam"]])
    else:
        away("bomi", t0, t1)
    shot(t0, tm, "catfive", cam("haeon:head", 8 if i % 2 else -8, 2, 2.0, 32, offset=[0.22, -0.02, 0], to={"dist": 1.75}), cam("haeon:head", -8, 2, 2.4, 42, offset=[0.4 if i % 2 else 0.14, 0.0, 0], to={"dist": 2.1}))
    split(tm, t1, "catfive", f"inv{i + 1}", x + (0.43 if i in (1, 3) else 0), 0.1, n=2 if i in (1, 3) else 1, color=col, cut=True)
# five: the catalyst itself
g0, g1, g2, g3 = B(25.612), 26.69, 28.29, B(29.907)
X5 = 12.8
put("haeon", g0, g1, "count4", X5 + 0.44, 1.6, 0.0, count=5, face="bright", headTo="cam")
put("bomi", g0, g1, "sway8", X5 - 0.42, 1.6, 0.0, face="excited", headTo="haeon")
split(g0, g1, "catfive", "inv5", X5, 1.6, color="#6F56C8", cut=True, dur=1.0)
act(g1, g2)
put("haeon", g1, g2, "heart", X5, 1.0, 0.0, delay=0.02, calm=True, face=[[0, "soft"], [0.7, "warm"]], headTo="cam")
away("bomi", g1, g2)
inter.append({"type": "ownHeart", "a": "haeon", "b": "haeon", "t0": r(g1), "t1": r(g2), "in": 0.001, "out": 0.001})
HB = {"offset": [0, -0.14, 0]}
shot(g1, g2, "catfive", cam("haeon:head", 7, 2, 1.42, 30, to={"dist": 1.24, "az": 2}, **HB), cam("haeon:head", 6, 2, 1.4, 36, to={"dist": 1.24, "az": 2}, **HB), owner=True)
tags.append({"t0": r(g1 + 0.1), "t1": r(g2), "en": "The catalyst itself", "color": "#6F56C8"})
for w, x in PAIR.items():
    word(w, g2, g3, "same", at=[r(X5 + x * 1.05), 1.6], yaw=0.0, cut=True, calm=True, mirror=(w == "haeon"), face="bright" if w == "bomi" else "warm", headTo=[[0, "cam"], [0.8, "haeon" if w == "bomi" else "bomi"]])
split(g2, g3, "catfive", "cycle", X5, 1.6, color="#6F56C8", cut=True, dur=1.45)

# ================= CAT-12 · up on the surface: down, up, open =================
h1, h2 = B(31.138), B(32.345)
U2, O2, C2 = 30.6, 31.0, 31.62
mood(g3, "top"); flow(g3, 1, 0.01); flow(U2, GAIN, 0.2); ev("burst", U2 + 0.15); act(O2, h2)
for w, x in (("bomi", -0.55), ("haeon", 0.55)):
    m = {"mirror": w == "haeon", "headTo": "cam", "calm": True}
    word(w, g3, U2, "down", at=[x, 0.2], yaw=0.0, cut=True, over=0.3, face="bright", **m)
    word(w, U2, O2, "up", "down", over=0.32, face="excited", **m)
    word(w, O2, C2, "open", "up", over=0.36, face="laugh" if w == "bomi" else "bright", **m)
mv("bomi", C2, h2, "attend", turn=0.5, gesture=True, face="bright", headTo="haeon")
mv("haeon", C2, h2, "heart", **{"from": "open"}, face="proud", headTo="cam", calm=True)
shot(g3, h1, "cattop", cam([0, 1.4, 0.2], -8, 7, 4.9, 37, to={"dist": 4.4, "az": 2}), cam([0, 1.55, 0.2], -6, 7, 6.0, 50, to={"dist": 5.4, "az": 2}))
shot(h1, h2, "cattop", cam([0, 1.22, 0.2], 10, 6, 3.8, 35, to={"dist": 3.4, "az": 2}), cam([0, 1.25, 0.2], 8, 6, 4.6, 47, to={"dist": 4.3, "az": 2}))
roles.append({"t0": r(C2), "t1": r(h2)})

# ================= CAT-13 · pair dance =================
i1, i2 = B(34.18), B(35.41)
flow(h2 + 0.2, GAIN); flow(34.0, 1)
# the captured steps, landed on our beats: [song time, clip time]. The clip times are the moments where both dancers arrive in a pose
D1, D2, D3, D4, D5, D6 = B(32.972), 33.274, B(33.576), B(34.18), 34.493, B(34.807)
HITS = [[h2, 0], [D1, 0.48], [D2, 0.80], [D3, 1.20], [D4, 1.60], [D5, 1.97], [D6, 2.28], [i2, 2.52]]
POWER = [0.9, 0.6, 1.1, 1.15, 0.7, 1.25]
STYLE = {"bomi": {"side": -1, "sink": 0.028, "pop": 10, "twist": 8, "dip": 5, "chin": 4, "tilt": 6, "look": -26, "gaze": [1, 1, 0, 1, 0, 0], "power": [0.9, 0.6, 1.0, 1.0, 0.4, 0.55], "drift": 0.4, "partner": "haeon"},
         "haeon": {"side": 1, "sink": 0.05, "pop": 11, "twist": 11, "dip": 6, "chin": 5, "tilt": 6, "look": 24, "gaze": [1, 0, 0, 1, 1, 0], "power": POWER, "partner": "bomi"}}
DFACE = {"bomi": [[0, "cool"], [0.65, "playful"], [1.86, "proud"], [2.48, "playful"]], "haeon": [[0, "determined"], [0.65, "cool"], [1.86, "determined"], [2.48, "cool"]]}
CLIP = SONG / "motion" / "pair.json"       # captured pair dance: { start, x, z, yaw, bomi/haeon: { clip, at, yaw } }
if CLIP.exists():
    pc = json.loads(CLIP.read_text())
    for w in PAIR:
        q = pc[w]; mv(w, h2, i2, "react", at=q["at"], yaw=q["yaw"], cut=True, clip=q["clip"], clipStart=pc["start"], clipHits=[[r(a), b] for a, b in HITS], clipStyle=STYLE[w], clipWrist=0.9, face=DFACE[w], **({"clipOpen": q["open"]} if q.get("open") else {}))
else:
    for w, s in (("bomi", -1), ("haeon", 1)):
        mv(w, h2, i1, "travel", at=[r(s * 2.05), 0.3], yaw=r(-s * PI / 2), rollIn=True, path=[[r(s * 2.05), 0.3], [r(s * 0.75), 0.3]], cadence=0.38, roll=0.2, face="bright" if s < 0 else "warm", headTo="haeon" if s < 0 else "bomi")
        put(w, i1, i2, "react", s * 0.36, 0.3, -s * 0.7, face="warm", headTo="haeon" if s < 0 else "bomi")
    hold(i1, i2); eyes(i1, i2)
# closer and lower than a stage view; each cut falls on a hit
shot(h2, D3, "cattop", cam([0, 1.12, 0.2], -14, 4, 3.75, 35, to={"dist": 3.3, "az": -6}), cam([0, 1.3, 0.2], -10, 4, 5.0, 48, to={"dist": 4.4, "az": -4}))
shot(D3, D6, "cattop", cam([0, 1.28, 0.2], 16, 3, 2.75, 34, to={"dist": 2.4, "az": 8}), cam([0, 1.32, 0.2], 12, 3, 3.5, 46, to={"dist": 3.0, "az": 6}))
shot(D6, i2, "cattop", cam([0, 1.1, 0.2], -8, 9, 3.5, 35, to={"dist": 3.2, "az": -4}), cam([0, 1.28, 0.2], -6, 9, 4.6, 48, to={"dist": 4.2, "az": -4}))
INV = {"t0": r(h2 + 0.1), "t1": i2, "at": [r(x) for x in (D1, D3, D4, D5, D6)]}

# ================= CAT-14 · close: neither looks away; then back to back, down =================
j1, j2, j3 = B(36.571), B(37.663), 39.0
put("bomi", i2, j1, "react", -0.185, 0.2, E_, face=[[0, "soft"], [0.7, "playful"]], headTo="haeon")
put("haeon", i2, j1, "leanIn", 0.175, 0.2, W_, calm=True, face=[[0, "cool"], [0.7, "soft"]], headTo="bomi")
eyes(i2, j1); inter.append({"type": "faceToFace", "a": "bomi", "b": "haeon", "t0": r(i2), "t1": r(j1), "in": 0.5, "out": 0.001}); inter.append({"type": "palmOnChest", "a": "bomi", "b": "haeon", "sideA": "R", "press": [[35.4, 0.034], [35.75, 0.043], [36.56, 0.047]], "t0": r(i2 - 0.35), "t1": r(j1), "in": 0.6, "out": 0.001})  # her palm on his chest
shot(i2, j1, "cattop", cam([0, 1.45, 0.2], 14, 2, 1.95, 32, to={"dist": 1.6, "az": 3}), cam([0, 1.42, 0.2], 12, 2, 2.0, 42, to={"dist": 1.7, "az": 3}))
words(j1, j2, "down", "ready", {"bomi": (-0.2, 0.2, W_ + 0.35), "haeon": (0.2, 0.2, E_ - 0.35)}, over=0.75, face="playful", headTo="cam")
shot(j1, j2, "cattop", cam([0, 1.16, 0.2], -8, 5, 3.0, 34, to={"dist": 2.7, "az": 4}), cam([0, 1.2, 0.2], -6, 5, 3.7, 46, to={"dist": 3.4, "az": 4}))

# ================= CAT-15 · only the speed goes up =================
for w, x in PAIR.items():
    put(w, j2, j3, "sway8", x, 0.2, 0.0, mirror=(w == "haeon"), face="bright", headTo="cam")
    word(w, j3, DUR + 0.05, "up", over=0.4, mirror=(w == "haeon"), face="laugh" if w == "bomi" else "warm", headTo="cam")
flow(j3, GAIN, 0.2); ev("burst", j3 + 0.15); act(j3, DUR)
shot(j2, DUR + 0.05, "cattop", cam([0, 1.3, 0.2], 6, 5, 3.0, 35, to={"dist": 5.0, "el": 8, "az": 0, "target": [0, 1.78, 0]}), cam([0, 1.4, 0.2], 6, 5, 4.2, 48, to={"dist": 6.8, "el": 9, "az": 0, "target": [0, 1.95, 0]}))

for c in contacts:                        # a contact lives inside the shot it belongs to
    own = next(s for s in land if s["t0"] <= c["tm"] < s["t1"])
    c["from"], c["until"] = own["t0"], own["t1"]
for lst in CHO.values(): lst.sort(key=lambda s: s["t0"])
swev.sort(key=lambda e: e["t0"])
BO, HA = ["bomi"], ["haeon"]
sb = {"song": "03-catalyst", "world": "catalyst", "duration": DUR, "moods": moods, "shots": land, "shotsPortrait": port, "choreo": CHO,
      "start": {w: {"pos": CHO[w][0]["at"], "yaw": CHO[w][0]["yaw"]} for w in CHO}, "props": props, "contacts": contacts, "interactions": inter, "swev": swev,
      "panels": panels, "catTags": tags, "roles": roles, "race": race, "invRow": INV, "endTitle": {"t0": 38.95},
      "shortsColor": {"bomi/v2_academy_b": ["#1d3a86", "#16296a"], "bomi/v2_soft_a": ["#a34a38", "#843a30"]},  # safety shorts read as the lining of the skirt
      "singers": {**{str(i): BO for i in range(6)}, **{str(i): HA for i in range(6, 11)}, **{str(i): ["bomi", "haeon"] for i in (11, 12, 13)}},
      "singerSpans": [{"t0": 7.2, "t1": 7.82, "who": ["bomi", "haeon"]}, {"t0": 10.0, "t1": 10.92, "who": ["bomi", "haeon"]}, {"t0": 26.6, "t1": 29.5, "who": BO}],
      "aim": True, "strictCam": True, "exactCuts": True, "motionFx": False, "vignette": 0.06, "motion": {"fix": True}, "soleFit": True, "subInk": 0.92, "closeSkin": True, "shadowTint": "#4a4f86", "title": None}
(SONG / "storyboard.json").write_text(json.dumps(sb, ensure_ascii=False, indent=1))
print(f"{len(land)} shots, {sum(len(v) for v in CHO.values())} cues, {len(panels)} panels, {len(contacts)} contacts")
