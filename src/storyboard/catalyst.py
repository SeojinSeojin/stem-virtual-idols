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


land, port, moods, swev, props, contacts, inter, panels, tags = ([] for _ in range(9))
CHO = {"bomi": [], "haeon": []}
base = dict(MOODS["classroom"], skyTop="#f6e7cf", skyHorizon="#fff3df", glow="#fff0d2", glowAmt=0.1, fog="#f7ead4", fogDensity=0.006, key=2.0, hemi=1.75, rim=1.25,
            rimA="#ffd9b8", rimB="#bfeee4", keyCol="#fff4e6", particles=0.0, bloom=0.3, beatAmt=0.2)
MD = {"lab": base, "race": dict(base, rimA="#ffcdb4", rimB="#c9fff2"), "rap": dict(base, key=2.1, rimA="#ffd29a", rimB="#a9efe2"),
      "pop": dict(base, key=1.95, hemi=1.5, rim=1.9, rimA="#ffb795", rimB="#9ff0df", fog="#f9d8b4", bloom=0.42, beatAmt=0.8, particles=0.25)}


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
def cap(id_, t0, t1, owner, **kw): props.append({"id": id_, "kind": "capsule", "t0": r(t0), "t1": r(t1), "owner": owner, "scale": 1.0, **kw})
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


TANG, TEAL, HON, PET = "#E76F51", "#2A9D8F", "#E9C46A", "#294B5B"
PORT, PORT5 = [0.0, 1.13, 0.46], [12.8, 1.13, 0.46]
HY, G = 1.17, 0.45                        # handoff height, half the distance between the two members

# ================= CAT-01 · lower the activation energy =================
a1, a2, a3 = B(1.277), B(1.904), B(3.111)
mood(0, "lab")
ev("lab", 0, a3, k=0.16, cat=1.66)
cap("c1a", 0, a1, "haeon:R", grip="palm")
put("bomi", 0, a1, "react", -G, 0.0, E_ - 0.45, face=[[0, "curious"], [0.45, "excited"]], headTo=[[0, "prop:c1a"], [0.72, "haeon"]])
put("haeon", 0, a1, "react", G - 0.06, 0.0, W_ + 0.35, face=[[0, "playful"], [0.6, "warm"]], headTo="bomi")
con("handoff", -0.6, 0.34, 0.56, 1.1, prop="c1a", giver="haeon:R", taker="bomi:R", at=[-0.07, HY, 0.0])
shot(0, a1, "catlab", cam([-0.3, 1.34, 0], 46, 4, 1.45, 34, to={"target": [0.0, 1.3, 0], "dist": 2.3, "az": 22}), cam([-0.14, 1.36, 0], 40, 4, 2.2, 44, to={"target": [0.0, 1.32, 0], "dist": 2.75, "az": 22}))
cap("c1b", a1, a2, "bomi:R", grip="side")
put("bomi", a1, a2, "react", 0.17, 0.02, 0.0, face=[[0, "excited"]], headTo=PORT)
put("haeon", a1, a2, "attend", 0.95, 0.0, -0.45, turn=-0.5, gesture=True, face="warm", headTo=PORT)
con("place", 0.7, 1.5, 1.66, 2.2, prop="c1b", giver="bomi:R", at=PORT, dir2=[0, 0, 1], grip="side")
shot(a1, a2, "catlab", cam([0.22, 1.3, 0.1], -14, 6, 1.75, 34, to={"dist": 1.55}), cam([0.42, 1.33, 0.1], -10, 6, 2.75, 46, to={"dist": 2.5}))
for w, x in (("bomi", -0.42), ("haeon", 0.42)):
    put(w, a2, a3, "shortcut8", x * 0.9, 2.3, face="bright")
split(a2, a3, "catlab", "energy", 0, 2.3, at=0.2)

# ================= CAT-02 · raise the reaction rate =================
b1, b2, b3 = B(4.226), B(5.433), B(6.06)
mood(a3, "race"); ev("race", 3.62, None, k=0.17)
put("bomi", a3, b1, "react", -0.47, 0.09, 0.0, face=[[0, "determined"], [0.5, "excited"]], headTo=[[0, [-0.62, 0.99, 0.46]], [0.62, [1.5, 1.7, 3.0]]])
put("haeon", a3, b1, "react", 0.45, 0.17, 0.0, face=[[0, "cool"], [0.5, "playful"]], headTo=[[0, [0.62, 0.99, 0.46]], [0.62, "bomi"]])
for who, x in (("bomi:R", -0.62), ("haeon:L", 0.62)):
    con("press", 2.95, 3.5, 3.72, 4.15, who=who, at=[x, 0.99, 0.46], depth=0.022, fingers=[0, 1], set="catrace")
shot(a3, b1, "catrace", cam([0, 1.72, -0.6], 7, 5, 5.3, 38, to={"az": -3, "dist": 5.0}), cam([0, 1.75, -0.6], 5, 5, 6.4, 50, to={"az": -3, "dist": 6.0}))
for w, x in (("bomi", -0.42), ("haeon", 0.42)):
    put(w, b1, b2, "shortcut8", x * 1.05, 2.3, phase=-2, face="excited" if w == "bomi" else "cool")
split(b1, b2, "catrace", "race", 0, 2.3, at=0.0, k=0.2)
put("bomi", b2, b3, "boardCheer", -0.4, 1.9, 0.35, face="excited", headTo="haeon")
put("haeon", b2, b3, "attend", 0.42, 1.9, -0.35, turn=-0.5, gesture=True, face="warm", headTo="bomi")
shot(b2, b3, "catrace", cam([0, 1.32, 1.9], -8, 4, 2.6, 33, to={"dist": 2.4}), cam([0, 1.3, 1.9], -8, 4, 3.0, 46, to={"dist": 2.8}))

# ================= CAT-03 · open a new pathway =================
c1, c2, c3 = B(6.641), B(7.779), B(9.52)
ev("gate", 6.5, 7.3)
con("lever", 5.6, 6.12, 6.56, 7.05, who="haeon:R", pivot=[1.42, 0.8, 0.98], len=0.36, a0=0.42, a1=-0.3, fingers=[0, 1])
put("haeon", b3, c1, "react", 1.59, 0.66, 0.0, face="determined", headTo=[1.42, 1.1, 1.0])
mv("haeon", c1, c2, "attend", turn=-0.5, gesture=True, face=[[0, "proud"], [0.4, "warm"]], headTo=[[0, "cam"], [0.45, "bomi"]])
put("bomi", b3, c1, "curious", -0.35, 1.05, 0.7, headTo="haeon")
put("bomi", c1, c2, "shortcut8", -0.35, 1.05, 0.0, phase=-4, face="amazed")
shot(b3, c1, "catgate", cam([1.45, 1.3, 0.75], 24, 5, 1.7, 34, to={"dist": 1.55}), cam([1.45, 1.27, 0.75], 20, 5, 1.95, 46, to={"dist": 1.8}))
shot(c1, c2, "catgate", cam([-0.3, 1.65, 0.4], -3, 5, 6.1, 37, to={"dist": 5.6}), cam([-0.12, 1.75, 0.4], -3, 5, 8.1, 52, to={"dist": 7.6}))
for w, x, z in (("bomi", -0.33, 0.35), ("haeon", 0.33, 0.47)):       # she is a step ahead and leads
    mv(w, c2, c3, "travel", at=[x, z], yaw=r(N), rollIn=True, rollOut=True, path=[[x, z], [x, z - 1.3]], cadence=0.4, roll=0.3, **({"arms": "leadL"} if w == "bomi" else {}),
       face="laugh" if w == "bomi" else "warm", headTo=[[0, "haeon"], [0.75, "cam"]] if w == "bomi" else [[0, "bomi"]])
hold(c2, c3)
shot(c2, c3, "catgate", cam([-0.25, 1.45, 0.2], 180, 5, 4.2, 38, to={"target": [-0.2, 1.4, -1.35], "az": 172, "dist": 4.0}), cam([-0.2, 1.55, 0.2], 180, 5, 5.0, 50, to={"target": [-0.15, 1.5, -1.35], "az": 174, "dist": 4.6}))

# ================= CAT-04 · the equilibrium stays =================
d1, d2 = B(10.728), B(12.516)
mood(c3, "lab"); ev("lab", c3, B(14.211), k=0.12, th0=0.9, cat=0)
for w, x in (("bomi", -0.46), ("haeon", 0.46)):
    put(w, c3, d1, "shortcut8", x, 1.5, phase=-6, face="playful" if w == "bomi" else "cool")
    put(w, d1, d2, "sway8", x * 0.92, 2.3, mirror=(w == "haeon"), face="bright" if w == "bomi" else "warm", headTo=[[0, [-3.0, 1.7, 4.0]], [1.0, "haeon" if w == "bomi" else "bomi"]])
shot(c3, d1, "catlab", cam([0, 1.45, 0.4], 0, 5, 5.0, 37, to={"dist": 4.6}), cam([0, 1.5, 0.4], 0, 5, 7.2, 50, to={"dist": 6.8}))
split(d1, d2, "catlab", "equil", 0, 2.3, dur=1.0)

# ================= CAT-05 · both directions, the same factor =================
e1, e2 = B(14.211), B(16.672)
away("haeon", d2, e2)
put("bomi", d2, e1, "bothways", 0, 2.3, 0.0, swap=[0.3, 1.3], face=[[0, "bright"], [1.2, "playful"]], headTo="cam")
shot(d2, e1, "catlab", cam("bomi:head", 10, 3, 1.7, 32, offset=[0, -0.13, 0], to={"dist": 1.45, "az": -8}), cam("bomi:head", 10, 3, 2.0, 42, offset=[0, -0.16, 0], to={"dist": 1.75, "az": -8}))
mood(e1, "race")
put("bomi", e1, e2, "bothways", 0, 2.3, 0.0, swap=[0.1, 0.62, 1.2, 1.8], face=[[0, "smile"], [0.8, "excited"]], headTo=[[0, "cam"], [0.5, [-3.0, 1.6, 4.0]], [1.3, "cam"]])
split(e1, e2, "catrace", "rev", 0, 2.3, n=1, at=0.75)

# ================= CAT-06 · only the speed =================
f1, f2 = B(17.879), B(19.087)
mood(e2, "lab"); ev("lab", e2, f2, k=0.12, th0=0.9, cat=0)
put("bomi", e2, f1, "attend", -0.36, 2.3, 0.0, turn=-0.6, gesture=True, face="proud", headTo=[[0, [-3.0, 1.6, 4.2]], [0.7, "haeon"]])
put("haeon", e2, f1, "attend", 0.36, 2.3, 0.0, turn=-0.4, face=[[0, "amazed"], [0.6, "warm"]], headTo=[[0, [-3.0, 1.6, 4.2]], [0.5, "bomi"]])
hold(e2, f1)
split(e2, f1, "catlab", "speed", 0, 2.3)
put("bomi", f1, f2, "react", -G, 1.5, E_, face=[[0, "excited"], [0.55, "laugh"]], headTo="haeon")
put("haeon", f1, f2, "react", G, 1.5, W_, face=[[0, "bright"], [0.55, "laugh"]], headTo="bomi")
con("highfive", f1 - 0.1, B(18.483), B(18.483) + 0.14, f2 - 0.1, a="bomi:R", b="haeon:R", at=[0.0, 1.42, 1.5])
shot(f1, f2, "catlab", cam([0, 1.3, 1.5], 14, 4, 2.7, 34, to={"dist": 2.35, "az": 4}), cam([0, 1.3, 1.5], 14, 4, 3.1, 46, to={"dist": 2.8, "az": 4}))

# ================= CAT-07 .. CAT-11 · five things that stay the same =================
mood(f2, "rap")
RAP = [(f2, B(19.691), B(20.782), "cool", TANG), (B(20.782), B(21.339), 22.33, "determined", TEAL), (22.33, 22.96, 23.99, "bright", HON), (23.99, B(24.404), B(25.612), "cool", PET)]
for i, (t0, tm, t1, face, col) in enumerate(RAP):
    x = 3.2 * i
    put("haeon", t0, t1, "count4", x, 0.1, 0.0, count=i + 1, face=[[0, face], [r(tm - t0), "playful" if i % 2 else "bright"]], headTo="cam", mirror=False)
    if i in (1, 3):                                                       # she joins him on two and four
        put("bomi", t0, t1, "count4", x + 0.86, -0.12, -0.15, count=i + 1, mirror=False, face="playful", headTo=[[0, "haeon"], [r(tm - t0 + 0.3), "cam"]])
    else:
        away("bomi", t0, t1)
    shot(t0, tm, "catcorr", cam("haeon:head", 8 if i % 2 else -8, 2, 1.45, 32, offset=[-0.06, -0.1, 0], to={"dist": 1.2}), cam("haeon:head", -8, 2, 1.7, 42, offset=[-0.04, -0.1, 0], to={"dist": 1.45}))
    split(tm, t1, "catcorr", f"inv{i + 1}", x + (0.43 if i in (1, 3) else 0), 0.1, n=2 if i in (1, 3) else 1, color=col, cut=True)
g0, g1, g2, g3 = B(25.612), B(27.469), B(28.677), B(29.907)
X5 = PORT5[0]
cap("c5a", g0, g2, PORT5, grip="side")
put("haeon", g0, g1, "count4", X5 + 0.5, 1.6, 0.0, count=5, face=[[0, "bright"], [0.9, "warm"]], headTo=[[0, "cam"], [1.0, "bomi"]])
put("bomi", g0, g1, "sway8", X5 - 0.42, 1.6, 0.0, face=[[0, "curious"], [0.9, "excited"]], headTo=[[0, "haeon"], [0.95, "cam"]])
split(g0, g1, "catcorr", "inv5", X5 + 0.04, 1.6, color=TANG, dur=1.55)
put("haeon", g1, g2, "react", X5 + 0.17, 0.02, 0.0, face=[[0, "determined"], [0.5, "proud"]], headTo=[[0, PORT5], [0.6, "prop:c5a"]])
put("bomi", g1, g2, "react", X5 - 0.62, -0.02, 0.55, face=[[0, "curious"], [0.45, "amazed"]], headTo="prop:c5a")
con("take", 27.0, 27.7, 27.88, 28.75, prop="c5a", taker="haeon:R", at=PORT5, dir2=[0, 0, 1], grip="side")
shot(g1, g2, "catcorr", cam([X5 - 0.18, 1.36, 0.1], 10, 6, 2.15, 35, to={"dist": 1.75}), cam([X5 - 0.18, 1.27, 0.1], 8, 6, 2.35, 48, to={"dist": 2.15}))
tags.append({"t0": r(g1), "t1": r(g2), "en": "5. Catalyst — Regenerated", "color": TANG, "only": "portrait"})
cap("c5b", g2, g3, "haeon:R", grip="palm")
put("haeon", g2, g3, "react", X5 + G - 0.06, 1.6, W_ + 0.3, face="warm", headTo=[[0, "bomi"]])
put("bomi", g2, g3, "react", X5 - G, 1.6, E_ - 0.5, face=[[0, "bright"], [0.5, "laugh"]], headTo=[[0, "prop:c5b"], [0.4, "haeon"], [0.8, "cam"]])
con("handoff", g2 - 0.5, 29.0, 29.22, 29.8, prop="c5b", giver="haeon:R", taker="bomi:R", at=[X5 + -0.07, HY, 1.6])
shot(g2, g3, "catcorr", cam([X5, 1.32, 1.6], 24, 4, 2.2, 33, to={"dist": 1.8, "az": 14, "target": [X5 - 0.1, 1.36, 1.6]}), cam([X5, 1.32, 1.6], 24, 4, 2.7, 46, to={"dist": 2.4, "az": 14, "target": [X5 - 0.04, 1.36, 1.6]}))

# ================= CAT-12 · final chorus: down, up, open =================
h1, h2 = B(31.138), B(32.345)
mood(g3, "pop"); ev("popDown", g3, h2); ev("popUp", B(30.511), DUR); ev("popOpen", h1 - 0.05, h2)
for w, x in (("bomi", -0.55), ("haeon", 0.55)):
    put(w, g3, h2, "shortcut4", x, 0.2, 0.0, face=[[0, "bright"], [1.2, "excited"]] if w == "bomi" else [[0, "cool"], [1.2, "bright"]])
shot(g3, h1, "catpop", cam([0, 1.55, -0.4], -8, 6, 5.2, 37, to={"dist": 4.6, "az": 2}), cam([0, 1.6, -0.4], -6, 6, 6.0, 50, to={"dist": 5.4, "az": 2}))
shot(h1, h2, "catpop", cam([0, 1.18, 0.2], 10, 6, 3.7, 35, to={"dist": 3.4, "az": 2}), cam([0, 1.2, 0.2], 8, 6, 4.6, 47, to={"dist": 4.3, "az": 2}))

# ================= CAT-13 · everything else stays; they meet =================
i1, i2 = B(34.18), B(35.41)
for w, s in (("bomi", -1), ("haeon", 1)):
    mv(w, h2, i1, "travel", at=[r(s * 2.05), 0.3], yaw=r(-s * PI / 2), rollIn=True, path=[[r(s * 2.05), 0.3], [r(s * 0.75), 0.3]], cadence=0.38, roll=0.2, face="bright" if s < 0 else "warm", headTo="haeon" if s < 0 else "bomi")
    put(w, i1, i2, "react", s * 0.36, 0.3, -s * 0.7, face=[[0, "warm"], [0.6, "laugh" if s < 0 else "smile"]], headTo=[[0, "haeon"], [0.72, "cam"]] if s < 0 else [[0, "bomi"]])
hold(i1, i2); eyes(i1, i2)
shot(h2, i1, "catpop", cam([0, 1.45, 0], 0, 6, 5.2, 37, to={"dist": 4.4}), cam([0, 1.7, 0], 0, 6, 9.0, 50, to={"dist": 5.4}))
shot(i1, i2, "catpop", cam([0, 1.52, 0.3], 24, 4, 2.75, 33, to={"dist": 2.55, "az": 14}), cam([0, 1.42, 0.3], 24, 4, 3.0, 46, to={"dist": 2.7, "az": 14}))
INV = {"t0": r(h2 + 0.1), "t1": i2, "at": [r(h2 + 0.35 + 0.4 * k) for k in range(5)]}

# ================= CAT-14, 15 · hero =================
j1, j2, j3 = B(36.571), B(37.663), 39.42
away("haeon", i2, j1); away("bomi", j1, j2)
put("bomi", i2, j1, "sway8", 0, 0.2, 0.12, amp=0.6, face=[[0, "soft"], [0.6, "bright"]], headTo="cam")
put("haeon", j1, j2, "sway8", 0, 0.2, -0.12, amp=0.6, mirror=True, noBlink=True, face=[[0, "soft"], [0.6, "bright"]], headTo="cam")
shot(i2, j1, "catpop", cam("bomi:face", 12, 2, 1.0, 29, offset=[0, -0.05, 0], to={"dist": 0.84, "az": 4}, sx=0.1), cam("bomi:face", 10, 2, 1.12, 36, offset=[0, -0.09, 0], to={"dist": 0.98, "az": 3}))
shot(j1, j2, "catpop", cam("haeon:face", -12, 2, 1.0, 29, offset=[0, -0.05, 0], to={"dist": 0.84, "az": -4}, sx=-0.1), cam("haeon:face", -10, 2, 1.12, 36, offset=[0, -0.09, 0], to={"dist": 0.98, "az": -3}))
for w, x in (("bomi", -0.4), ("haeon", 0.4)):
    put(w, j2, j3, "shortcut8", x, 0.2, 0.0, face="bright")
    mv(w, j3, DUR + 0.05, "hero", inner="L" if w == "bomi" else "R", face="laugh" if w == "bomi" else "warm", headTo="cam")
hold(j3 - 0.05, DUR + 0.4, **{"in": 0.5})
shot(j2, DUR + 0.05, "catpop", cam([0, 1.3, 0.2], 6, 5, 3.0, 35, to={"dist": 5.4, "el": 11, "az": 0, "target": [0, 1.62, 0]}), cam([0, 1.4, 0.2], 6, 5, 4.2, 48, to={"dist": 6.6, "el": 11, "az": 0, "target": [0, 1.75, 0]}))

for c in contacts:                        # a contact lives inside the shot it belongs to
    own = next(s for s in land if s["t0"] <= c["tm"] < s["t1"])
    c["from"], c["until"] = own["t0"], c2 if c["kind"] == "lever" else own["t1"]
for lst in CHO.values(): lst.sort(key=lambda s: s["t0"])
BO, HA = ["bomi"], ["haeon"]
sb = {"song": "03-catalyst", "world": "catalyst", "duration": DUR, "moods": moods, "shots": land, "shotsPortrait": port, "choreo": CHO,
      "start": {w: {"pos": CHO[w][0]["at"], "yaw": CHO[w][0]["yaw"]} for w in CHO}, "props": props, "contacts": contacts, "interactions": inter, "swev": swev,
      "catalyst": {"port": PORT, "port5": PORT5}, "panels": panels, "catTags": tags, "invRow": INV, "endTitle": {"t0": 38.95},
      "singers": {**{str(i): BO for i in range(6)}, **{str(i): HA for i in range(6, 11)}, **{str(i): ["bomi", "haeon"] for i in (11, 12, 13)}},
      "singerSpans": [{"t0": 7.2, "t1": 7.82, "who": ["bomi", "haeon"]}, {"t0": 10.0, "t1": 10.92, "who": ["bomi", "haeon"]}, {"t0": 26.6, "t1": 29.5, "who": BO}],
      "aim": True, "strictCam": True, "exactCuts": True, "motionFx": False, "vignette": 0.1, "motion": {"fix": True}, "soleFit": True, "subInk": 0.92, "closeSkin": True, "insetLegs": {"bomi": ["v2_street_b"]}, "insetFeet": {"bomi": ["v2_street_b"]}, "title": None}
(SONG / "storyboard.json").write_text(json.dumps(sb, ensure_ascii=False, indent=1))
print(f"{len(land)} shots, {sum(len(v) for v in CHO.values())} cues, {len(panels)} panels, {len(contacts)} contacts")
