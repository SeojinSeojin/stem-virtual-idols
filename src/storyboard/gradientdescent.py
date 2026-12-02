"""Storyboard generator for 00-GradientDescent: "The Valley of Learning" (docs/GRADIENTDESCENT_DIRECTION.md).

Cast: BOMI and SEOL only. Scene cards GD-01 … GD-21 map 1:1 to the blocks below. The landscape IS the loss
landscape: sets, the parameter ball, arrows, lanes, streams and the summit stage are rendered by
src/web/src/songworld.js (props_gd.js / hud_gd.js / gdmath.js; every optimizer path is computed by running the
real update rule). Times come from alignment.json, beats.json and events.json (measured; 152 BPM).
Wardrobe changes (cast.json) land on the 13.56 and 42.19 cuts.
Accuracy: zero gradient is not a global minimum; gradient descent does not guarantee the global minimum.
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import MOODS, r, cam, CU, MCU, MED, WIDE, TWO, TEACH  # noqa: E402


def LEFT(c, k=1.0):
    """shift the framing so the subjects sit in the left part of the frame (the board panel covers the right):
    the target moves along the camera's right vector (world-anchored group / point targets)."""
    az = math.radians(c.get("az", 0)); off = c.get("offset", [0, 0, 0])
    c["offset"] = [round(off[0] + math.cos(az) * k, 3), off[1], round(off[2] - math.sin(az) * k, 3)]
    # portrait: the board sits on top, so keep the subjects centred and low instead of shifted left
    c["p"] = {"offset": [off[0], off[1] + 0.55, off[2]], "dist": round(c.get("dist", 4) * 1.35, 2)}
    return c

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/00-GradientDescent")
AL = {l["line_id"]: l for l in json.loads((SONG / "alignment.json").read_text())["lines"]}
BT = json.loads((SONG / "beats.json").read_text())
BEATS, DUR = BT["beats"], BT["duration"]
BL = 60 / BT["bpm"]
PI = math.pi


def L(i): return AL[i]["start"]
def LE(i): return AL[i]["end"]
def B(t): return min(BEATS, key=lambda b: abs(b - t))
def BAFTER(t): return min(b for b in BEATS if b >= t - 1e-3)
def W(i, k): return AL[i]["words"][k]["start"]   # word onset


# terrain of the opening hollow (same function as props_gd.js hollowH) for fixture heights / camera targets
def sstep(a, b, x): x = max(0.0, min(1.0, (x - a) / (b - a))); return x * x * (3 - 2 * x)
def hollowH(x, z):
    rr = math.hypot(x, z * 1.1)
    bowl = -0.32 * (1 - sstep(1.9, 3.4, rr))
    ridge = 2.2 * math.exp(-(((x - 5.8) / 1.7) ** 2)) * (1 - sstep(6, 14, abs(z)))
    roll = (0.35 * math.sin(0.35 * x + 1.0) * math.cos(0.42 * z) + 0.25) * sstep(3.0, 6.5, rr)
    far = -14 * sstep(-12, -30, z)
    # port of props_gd.js relief (zero inside the performers' zone)
    x0, x1, z0, z1 = -3, 7.5, -2.5, 2.5
    m = sstep(1.5, 10, math.hypot(max(x0 - x, 0, x - x1), max(z0 - z, 0, z - z1)))
    rel = 5.5 * (0.55 * math.sin(0.13 * x + 0.6) * math.cos(0.11 * z - 0.3) + 0.3 * math.sin(0.29 * x - 0.21 * z + 1.1) + 0.15 * math.cos(0.53 * x + 0.47 * z))
    beyond = -5.5 * sstep(7.5, 17, x) * (1 - sstep(8, 18, abs(z)))
    peaks = m * (2.6 + rel) * (1 - sstep(-9, -20, z)) * (1 - 0.8 * sstep(7.5, 13, x) * (1 - sstep(8, 18, abs(z))))
    return bowl + ridge + roll + far + beyond + peaks


# ---------------- palettes (emerald, deep blue, champagne gold, coral, sunset orange) ----------------
MOODS = dict(MOODS)
base = dict(gridAmt=0.0, netAmt=0.0)
MOODS["gd_dusk"] = dict(MOODS["garden"], **base, skyTop="#2a3f7a", skyHorizon="#ff9a5a", glow="#ffb070", glowAmt=0.55, fog="#d8a080", fogDensity=0.006, key=2.6, hemi=1.8, rim=1.8, rimA="#ffb070", rimB="#ffe0b0", particles=0.6, beatAmt=0.2)
MOODS["gd_ridge"] = dict(MOODS["gd_dusk"], skyTop="#1f3470", skyHorizon="#ff8a4a", glowAmt=0.7, beatAmt=0.6, particles=0.9)
MOODS["gd_stop"] = dict(MOODS["gd_dusk"], key=1.9, hemi=1.2, glowAmt=0.4, beatAmt=0.0, particles=0.2)
MOODS["gd_atlas"] = dict(MOODS["bridge"], **base, skyTop="#14284f", skyHorizon="#e8b27a", glow="#ffd77a", glowAmt=0.5, fog="#9a8a7a", fogDensity=0.008, key=2.7, hemi=1.6, rim=1.8, rimA="#ffd77a", rimB="#4fdc9a", particles=0.7, beatAmt=0.6)
MOODS["gd_stairs"] = dict(MOODS["bridge"], **base, skyTop="#35286a", skyHorizon="#ff9a60", glow="#ffb07a", glowAmt=0.75, fog="#e8a090", fogDensity=0.007, key=2.6, hemi=1.8, rim=1.9, rimA="#ff8f7a", rimB="#ffd77a", particles=0.6, beatAmt=0.6)
MOODS["gd_hush"] = dict(MOODS["gd_stairs"], beatAmt=0.0, particles=0.3, key=2.3)
MOODS["gd_high"] = dict(MOODS["garden"], **base, skyTop="#3a6ab0", skyHorizon="#ffd2a0", glow="#ffc890", glowAmt=0.45, fog="#e6d0b0", fogDensity=0.006, key=2.9, hemi=2.0, rim=1.7, rimA="#ffc890", rimB="#4fdc9a", particles=0.7, beatAmt=0.7)
MOODS["gd_conf"] = dict(MOODS["black"], **base, skyTop="#01030c", skyHorizon="#081a34", glow="#4fe0c0", glowAmt=0.12, fog="#020610", fogDensity=0.02, key=1.6, hemi=0.55, rim=2.4, rimA="#ffd77a", rimB="#4fe0c0", particles=0.35, beatAmt=0.0)
MOODS["gd_summit"] = dict(MOODS["final"], **base, skyTop="#101a4a", skyHorizon="#ff8a5a", glow="#ffd77a", glowAmt=0.6, fog="#3a2a4a", fogDensity=0.0035, key=2.7, hemi=1.5, rim=2.2, rimA="#ffd77a", rimB="#4fdc9a", particles=1.2, beatAmt=1.0)
MOODS["gd_end"] = dict(MOODS["gd_summit"], beatAmt=0.0, particles=0.6)

moods, shots, inserts, tags, flashes, fades, rings, letterbox, orbs, whips, spectacle = ([] for _ in range(11))
words, fixtures, swev = [], [], []
singers = {}


def mood(t, name, fade=0.6): moods.append({"t": r(t), "fade": fade, "name": name, **MOODS[name]})
def shot(t0, t1, set_, c, sub="bl", **kw): shots.append({"t0": r(t0), "t1": r(t1), "zone": "city", "set": set_, "cam": c, "sub": sub, **kw})
def tag(t0, t1, en, ko, color="cyan", formula=None): tags.append({"t0": r(t0), "t1": r(t1), "en": en, "ko": ko, "color": color, **({"formula": formula} if formula else {})})
def insert(t0, t1, panel, **kw): inserts.append({"t0": r(t0), "t1": r(t1), "panel": panel, **kw})
def ev(type_, t0, t1=None, **kw): swev.append({"type": type_, "t0": r(t0), **({"t1": r(t1)} if t1 is not None else {}), **kw})
def fix(kind, t0, t1, at, set_, yaw=0.0, **kw): fixtures.append({"kind": kind, "t0": r(t0), "t1": r(t1), "at": at, "yaw": yaw, "set": set_, **kw})
def word(text, t0, t1, set_, **kw):
    w = {"text": text, "t0": r(t0), "t1": r(t1), "set": set_, **kw}
    for k in ("tm", "hitAt", "dimAt", "wrongAt", "growAt"):
        if k in w: w[k] = r(w[k])
    words.append(w); return w


CHO = {"bomi": [], "seol": []}
def mv(who, t0, t1, move, **kw):
    for w in ([who] if isinstance(who, str) else who): CHO[w].append({"t0": r(t0), "t1": r(t1), "move": move, **kw})
def both(t0, t1, move, **kw): mv(["bomi", "seol"], t0, t1, move, **kw)


def lesson(set_, t0, t1, panel, teacher, reactor, rmove="boardWow", tface="proud", rface=None, split=0.55, pre=0.45, ins=None, **ikw):
    tc = t0 + (t1 - t0) * split
    if pre: mv(teacher, t0, t0 + pre, "eureka", yaw=0)
    mv(teacher, t0 + pre, t1, "teach", yaw=0, face=tface)
    if ins is not False: insert(t0 + 0.05, t1 - 0.05, panel, **ikw)
    shot(t0, tc, set_, TEACH(teacher), sub="br")
    if reactor:
        mv(reactor, t0, tc, "curious", look=teacher)
        if isinstance(rmove, list):
            tt = tc
            for (mname, dur, fc) in rmove:
                t2 = t1 if dur is None else tt + dur
                mv(reactor, tt, t2, mname, yaw=0, face=fc); tt = t2
        else: mv(reactor, tc, t1, rmove, yaw=0, face=rface)
        shot(tc, t1, set_, TEACH(reactor), sub="br")
    return tc


def descent8(c0, who, pos, down=(0.0, -1.0), counts=range(8), faces=("determined", "excited")):
    """signature hook "Descent 8": 1 look down (hand at brow), 2 point downslope, 3-4 two travelling steps
    diagonally down, 5 drop (weight down), 6 rise arms open, 7 hands draw the globe, 8 push the globe to the lens."""
    c = [c0 + k * BL for k in range(9)]
    fd, fx_ = faces
    x, z = pos
    dx, dz = down
    seq = {
        0: ("idle", dict(arms="brow", face="curious")),
        1: ("point", dict(target=[x + dx * 3.0, 0.2, z + dz * 3.0 + 1.5], face=fd)),
        2: ("goto", dict(to=[x + 0.22 * (1 if who == "bomi" else -1), z + 0.12], stride=0.3, endYaw=0.0, face=fd)),
        3: ("goto", dict(to=[x, z + 0.24], stride=0.3, endYaw=0.0, face=fd)),
        4: ("freeze", dict(pose="hit", face=fd)),
        5: ("reach", dict(face=fx_)),
        6: ("idle", dict(arms="globe", face=fx_)),
        7: ("idle", dict(arms="pushup", face=fx_)),
    }
    for k in counts:
        m, kw = seq[k]
        t0 = c[k] - (0.12 if m == "goto" else 0.0)
        mv(who, t0, c[k + 1] - (0.12 if k + 1 in (2, 3) else 0.0), m, **kw)
    return c


# ================================================================================================
# GD-01..06 · the shallow hollow, the ridge, go global (casual)
# ================================================================================================
HOL = "gd_hollow"
ROCK = [-0.35, 0.0]; ROCKY = hollowH(*ROCK)
PUD = [-1.4, 0.7]
mood(0.0, "gd_dusk", 0.01)
fades.append({"t0": 0.0, "t1": 0.45, "dir": "in"})
fix("rock", 0.0, 6.4, [ROCK[0], round(ROCKY, 3), ROCK[1]], HOL, yaw=0.4)
fix("compass", 0.0, 9.74, [0.15, round(hollowH(0.15, 0.75) + 0.01, 3), 0.75], HOL)
# GD-01 flat ground: BOMI sits in the hollow, ∇L = 0
mv("bomi", 0.0, 3.76, "idle", at=ROCK, yaw=0.35, sit=0.45, face=[[0, "curious"], [0.7, "pout"], [1.5, "worried"]], lookAt=[0.15, ROCKY, 0.9])
mv("bomi", 1.34, 2.14, "think", sit=0.45, face="pout")
word("∇L = 0", 0.66, 3.7, HOL, kind="label", color="coral", size=0.13, at=[0.15, ROCKY + 0.42, 0.75])
shot(0.0, 1.34, HOL, cam("bomi:eyes", 30, 4, 1.0, 30, shake=0.05))
shot(1.34, 2.14, HOL, WIDE([-0.3, 0.0, 0.2], az=50, el=30, dist=6.5, fov=38, shake=0.05))
tag(0.7, 3.6, "ZERO GRADIENT", "기울기 0 ≠ 전역 최솟값", "coral", formula="∇L = 0")
# GD-02 the one who sees further: SEOL on the ridge
RIDGE_S = [5.7, 0.4]
mv("seol", 0.0, 2.14, "idle", at=[0.0, 40.0], yaw=0.3)
mv("seol", 2.14, 2.9, "idle", at=RIDGE_S, yaw=0.3, face=[[0, "thoughtful"], [0.5, "curious"]])
mv("seol", 2.9, 3.76, "idle", yaw=2.5, face=[[0, "surprised"], [0.4, "proud"]], lookAt=[-8.0, -10.0, -110.0])
shot(2.14, 3.0, HOL, MED("seol", az=25, el=6, dist=2.0))
shot(3.0, 3.76, HOL, cam("seol:chest", 110, 12, 2.6, 40, rel=True, offset=[0, 0.3, 0]))
# GD-03 the puddle reflects a vast range; SEOL's hand; BOMI stands on 5.64
mv("bomi", 3.76, 5.64, "curious", sit=0.45, yaw=-0.6, face=[[0, "curious"], [0.6, "amazed"], [1.5, "determined"]], lookAt=[PUD[0], -0.3, PUD[1]])
ev("ripple", 4.25, 6.5)
SEOL_H = [0.55, -0.55]
mv("seol", 3.76, 5.2, "idle", at=SEOL_H, yaw=-1.0, face="warm", look="bomi")
mv("seol", 5.2, 6.76, "idle", arms="offer", face="smile", look="bomi")
mv("bomi", 5.64, 6.2, "idle", sit=0.45, arms="offer", face="determined", look="seol")
mv("bomi", 6.2, 6.76, "idle", arms="offer", face="bright", look="seol")
shot(3.76, 4.6, HOL, cam([PUD[0] + 0.25, hollowH(*PUD), PUD[1] - 0.1], 20, 70, 2.7, 36, shake=0.02))
shot(4.6, 5.64, HOL, cam("bomi:eyes", -25, 4, 1.0, 30, shake=0.05))
shot(5.64, 6.76, HOL, TWO(az=10, el=12, dist=2.6, fov=36, shake=0.1))
tag(3.85, 6.6, "LOCAL MINIMUM", "얕은 웅덩이 = 지역 최솟값", "coral")
# GD-04 climb out, hand in hand, uphill (+x)
mv("bomi", 6.76, 9.74, "walk", at=[0.6, 0.3], yaw=PI / 2, stride=0.3, arms="holdL", face=[[0, "determined"], [1.6, "bright"]])
mv("seol", 6.76, 9.74, "walk", at=[0.6, -0.3], yaw=PI / 2, stride=0.3, arms="holdR", face=[[0, "smile"], [1.2, "playful"]])
word("loss ↑ for a moment", 7.4, 9.6, HOL, kind="label", color="coral", size=0.17, at=[2.4, hollowH(2.4, -0.6) + 2.3, -0.6])
shot(6.76, 9.74, HOL, cam("bomi:eyes", 70, 12, 2.6, 40, offset=[0.0, -0.12, 0], shake=0.08))  # climb in profile (a camera tracking ahead ended inside the ridge)
# GD-05 go global: Descent 8 on the ridge crest, the far valley lights up
CB, CS = [5.35, 0.75], [5.95, 0.05]
mv("bomi", 9.74, 9.9, "idle", at=CB, yaw=0.0, face="bright")
mv("seol", 9.74, 9.9, "idle", at=CS, yaw=0.0, face="cool")
c = descent8(B(9.9), "bomi", CB)
descent8(B(9.9), "seol", CS, faces=("cool", "smile"))
ev("valleylit", 11.2, 13.4)
mood(9.74, "gd_ridge", 1.0)
shot(9.74, 11.2, HOL, WIDE("group:1.0", az=0, el=10, dist=4.4, fov=36))
shot(11.2, 12.78, HOL, WIDE("group:1.2", az=130, el=16, dist=3.6, fov=42, to={"el": 30, "dist": 9.0, "az": 150}, shake=0.1))
title = {"t0": 11.3, "t1": 12.7}
# GD-06 the parameter: the gold ball in SEOL's palm (stop)
mood(12.78, "gd_stop", 0.3)
mv("seol", 12.78, 13.56, "idle", arms="palmup", face=[[0, "soft"], [0.4, "cool"]])
mv("bomi", 12.78, 13.56, "idle", face="curious", look="seol")
word("θ", 12.78, 13.56, HOL, kind="ball", color="gold", size=0.06, at="seol:R", off=[0, 0.09, 0], fadeIn=0.2)
shot(12.78, 13.56, HOL, cam("seol:face", 18, 3, 0.95, 32, offset=[0, -0.1, 0], shake=0.0))
flashes.append({"t": 13.56, "color": "#ffe8b8", "amt": 0.35, "decay": 9})

# ================================================================================================
# GD-07..09 · the loss atlas (academy)
# ================================================================================================
ATL = "gd_atlas"
mood(13.56, "gd_atlas", 0.12)
HA, SA = [-0.75, 1.5], [0.75, 1.5]
mv("bomi", 13.56, 13.95, "freeze", at=HA, yaw=0.0, pose="hit", face="excited")
mv("seol", 13.56, 13.95, "freeze", at=SA, yaw=0.0, pose="hit", face="cool")
both(13.95, 15.19, "groove8", face="smile")
mv("bomi", 15.19, 16.24, "idle", yaw=-0.5, face=[[0, "amazed"], [0.5, "excited"]], lookAt=[0.0, -4.0, -16.0])
mv("seol", 15.19, 16.24, "point", yaw=0.4, target=[0.0, -3.0, -14.0], face="proud")
hops = [BAFTER(13.95) + k * BL for k in range(6)]
ev("ball", 13.6, 16.24, beats=[r(b) for b in hops], k0=0, k1=6)
ev("ball", 16.24, 21.0, beats=[r(B(19.95))], k0=0, k1=1)
ev("ball", 21.0, 22.76, beats=[r(BAFTER(21.0) + k * BL) for k in range(4)], k0=1, k1=5)
word("L ↓", 13.7, 16.2, ATL, kind="label", color="gold", size=0.25, at=[2.6, 1.9, -1.2])
shot(13.56, 15.19, ATL, cam([0.0, -1.0, -7.0], 0, 34, 13.0, 40, to={"el": 30, "dist": 11.0}, shake=0.05))
shot(15.19, 16.24, ATL, TWO(az=-15, el=10, dist=2.6, fov=36))
tag(13.6, 16.2, "GRADIENT DESCENT", "로스를 줄이는 반복", "gold", formula="repeat: θ ← θ − α∇L(θ)")
# GD-08 the gradient points uphill (SEOL teaches, BOMI points uphill along the arrow at 18.37)
ev("arrow", 16.6, 20.6, kind="grad")
lesson(ATL, 16.24, 19.20, "gdRule", "seol", "bomi", rmove=[("point", None, "aha")], split=(18.37 - 16.24) / (19.20 - 16.24), phase="grad")
CHO["bomi"][-1]["target"] = [1.5, 2.6, -1.0]
tag(16.3, 19.1, "GRADIENT", "기울기 = 오르막 방향", "magenta", formula="∇L = (∂L/∂θ₁, ∂L/∂θ₂)")
# GD-09 one step the other way: θ ← θ − α∇L, terms lit as sung
ev("arrow", 19.6, 22.76, kind="step")
terms = [[r(W(6, 4)), 0], [r(W(6, 5)), 1], [r(W(6, 6)), 2], [r(W(6, 7)), 3], [r(W(6, 8)), 4]]
insert(19.25, 22.7, "gdRule", phase="update", terms=terms)
mv("seol", 19.20, 22.76, "teach", face=[[0, "proud"], [1.4, "smile"]])
mv("bomi", 19.20, 19.6, "idle", yaw=PI * 0.75, face="determined")
mv("bomi", 19.6, 20.4, "goto", to=[HA[0] - 0.35, HA[1] - 0.55], stride=0.7, endYaw=0.0, face="determined")
mv("bomi", 20.4, 22.76, "proud", yaw=0.0, face="proud")
shot(19.20, 20.75, ATL, TEACH("seol"), sub="br")
shot(20.75, 22.76, ATL, TEACH("bomi"), sub="br")
tag(19.3, 22.7, "UPDATE RULE", "반대로 한 걸음", "gold", formula="θₜ₊₁ = θₜ − α∇L(θₜ)")

# ================================================================================================
# GD-10..11 · the staircase of strides (learning rate)
# ================================================================================================
STA = "gd_stairs"
mood(22.76, "gd_stairs", 0.12)
SB0, SS0 = [-1.75, 1.0], [-1.75, -0.25]
mv("bomi", 22.76, 24.3, "groove8", at=SB0, yaw=0.0, face=[[0, "playful"], [0.8, "proud"]])
mv("seol", 22.76, 24.3, "groove8", at=SS0, yaw=0.0, face=[[0, "cool"], [0.9, "thoughtful"]])
mv("bomi", 24.3, 24.6, "freeze", yaw=PI / 2, pose="hit", face="determined")
mv("seol", 24.3, 25.06, "idle", yaw=PI / 2, face="cool", look="bomi")
word("α", 22.9, 24.6, STA, kind="label", color="coral", size=0.32, at=[-1.75, 0.35, 0.4])
# GD-11 the breakdown: overshoot, crawl, then a good step together on the returning beat
mv("bomi", 24.6, 25.3, "leap", stride=1.15, face="excited")
mv("bomi", 25.3, 25.8, "wobble", face="surprised")
mv("bomi", 25.8, 26.0, "recover", face="flustered")
mv("seol", 25.06, 25.8, "tiptoe", stride=0.09, face="neutral")
mv("seol", 25.8, 26.0, "idle", face="playful", look="bomi")
both(25.92, 26.31, "goto", to=None, stride=0.55, endYaw=0.0, face="laugh")
CHO["bomi"][-1]["to"] = [1.0, 1.0]; CHO["seol"][-1]["to"] = [-0.75, -0.25]
mood(24.71, "gd_hush", 0.3)
for tt, txt, x, y, col in [(24.95, "too big", 0.2, 0.0, "red"), (25.4, "too small", -1.55, 0.55, "cyan"), (26.1, "just right", 1.0, 0.25, "gold")]:
    word(txt, tt, 26.31 if txt != "just right" else 26.31, STA, kind="label", color=col, size=0.16, at=[x, y + 0.2, 1.9])
insert(24.71, 26.28, "gdLr")
shot(22.76, 24.6, STA, WIDE("group:1.0", az=0, el=10, dist=4.8, fov=38, offset=[1.0, 0, 0]))
shot(24.6, 25.8, STA, WIDE([2.3, 0.4, 0.4], az=0, el=20, dist=6.6, fov=40, p={"target": [-0.6, 1.2, 0.4], "dist": 7.5}), sub="bl")
shot(25.8, 26.31, STA, LEFT(WIDE("group:1.0", az=0, el=10, dist=4.6, fov=38), 1.5))
tag(22.8, 24.6, "LEARNING RATE α", "알파는 보폭", "coral")

# ================================================================================================
# GD-12..15 · the winding highlands (SGD, momentum, AdaGrad, RMSProp)
# ================================================================================================
HIG = "gd_high"
mood(26.31, "gd_high", 0.12)
zig = [[-2.0, 0.6]]
for k in range(1, 6): zig.append([round(-2.0 + 0.75 * k, 2), round(0.6 + (0.38 if k % 2 else -0.38), 2)])
mv("bomi", 26.31, 26.6, "idle", at=[-2.0, 0.95], yaw=0.0, face="excited")
mv("bomi", 26.6, 28.34, "goto", to=[[x, z + 0.35] for x, z in zig[1:]], stride=0.42, endYaw=0.0, face=[[0, "excited"], [1.0, "laugh"]])
mv("seol", 26.31, 26.6, "idle", at=[-2.0, 0.25], yaw=0.0, face="smile")
mv("seol", 26.6, 28.34, "goto", to=[[x, z - 0.35] for x, z in zig[1:]], stride=0.42, endYaw=0.0, face=[[0, "smile"], [1.0, "cool"]])
word("mini-batch", 26.4, 28.3, HIG, kind="card", color="gold", size=0.16, at="bomi:R", off=[0, 0.1, 0], sub="4 of 32")
word("mini-batch", 26.4, 28.3, HIG, kind="card", color="teal", size=0.16, at="seol:R", off=[0, 0.1, 0], sub="4 of 32")
trail = []
for (x0, z0), (x1, z1) in zip(zig, zig[1:] + [[2.6, 0.6]]):
    for u in (0.0, 0.5): trail.append([round(x0 + (x1 - x0) * u, 2), round(z0 + (z1 - z0) * u, 2)])
ev("trail", 26.31, 28.3, pts=trail)
shot(26.31, 27.1, HIG, TWO(az=10, el=10, dist=2.8, fov=36))
shot(27.1, 28.34, HIG, LEFT(WIDE("group:0.5", az=0, el=60, dist=8.5, fov=40), 2.6))
insert(27.15, 28.3, "sgd")
tag(26.4, 28.3, "SGD", "미니배치: 흔들려도 빠르게", "gold", formula="g ≈ (1/|B|) Σ ∇Lᵢ")

# GD-13 momentum: push the giant sphere; it rolls through the shallow dip ("웅덩이를 넘어" 30.38–31.34)
SLO = "gd_slope"
def slopeX(xp): return -2.0 + xp * 1.2
mv("bomi", 28.34, 29.5, "idle", at=[-2.7, 0.34], yaw=PI / 2, arms="push", face=[[0, "determined"], [0.6, "excited"]])
mv("seol", 28.34, 29.5, "idle", at=[-2.7, -0.34], yaw=PI / 2, arms="push", face="determined")
mv("bomi", 29.5, 30.3, "idle", arms="push", face="surprised")
mv("seol", 29.5, 30.3, "idle", face="smile", look="bomi")
both(30.3, 31.6, "goto", to=None, stride=0.42, endYaw=0.6, face="excited")
CHO["bomi"][-1]["to"] = [-1.3, 0.4]; CHO["seol"][-1]["to"] = [-1.3, -0.4]
mv("bomi", 31.6, 32.36, "amazed", yaw=0.6, face="amazed")
mv("seol", 31.6, 32.36, "react", yaw=0.6, face="laugh", look="bomi")
ev("roll", 29.4, 33.4)
shot(28.34, 30.29, SLO, WIDE("group:1.0", az=45, el=12, dist=4.6, fov=38))
shot(30.29, 31.6, SLO, LEFT(cam([slopeX(1.11), 0.6, 0.0], 0, 12, 6.0, 40, to={"target": [slopeX(2.9), 0.4, 0.0]}, shake=0.1), 1.8))
shot(31.6, 32.36, SLO, LEFT(TWO(az=20, el=10, dist=3.0, fov=36), 0.9))
insert(30.29, 32.3, "momentum")
tag(28.4, 32.3, "MOMENTUM", "지난 속도를 더해", "coral", formula="v ← βv − α∇L,  θ ← θ + v")

# GD-14 AdaGrad lanes (footprints sized by the real α/√G) / GD-15 RMSProp fading marks
LAN = "gd_lanes"
mv("bomi", 32.36, 33.7, "walk", at=[-4.6, -0.35], yaw=PI / 2, stride=0.34, face=[[0, "smile"], [0.8, "pout"]])
mv("seol", 32.36, 33.7, "walk", at=[-4.6, 0.75], yaw=PI / 2, stride=0.34, face="cool")
ev("lanes", 32.36, 35.0)
shot(32.36, 33.7, LAN, WIDE("group:0.8", az=70, el=30, dist=6.2, fov=40))
lesson(LAN, 33.7, 35.02, "adagrad", "seol", "bomi", rmove=[("confused", None, "pout")], pre=0.0, split=0.62)
tag(32.4, 35.0, "ADAGRAD", "많이 움직이면 보폭을 줄여", "coral", formula="G ← G + g²,  θ ← θ − α g / √(G + ε)")
mv("bomi", 35.02, 36.64, "walk", at=[-1.0, -0.2], yaw=PI / 2, stride=0.34, face="smile")
mv("seol", 35.02, 35.85, "walk", at=[-1.0, 0.55], yaw=PI / 2, stride=0.34, face="soft")
mv("seol", 35.85, 36.64, "lookback", face=[[0, "soft"], [0.4, "warm"]])
ev("marks", 35.02, 38.44, **{"from": [-1.0, 0.18]}, dir=[1.0, 0.0], spacing=0.34, beat=round(BL, 4), every=1)
shot(35.02, 36.64, LAN, TWO(az=110, el=10, dist=3.2, fov=38, to={"az": 100}))
lesson(LAN, 36.64, 38.44, "rmsprop", "bomi", "seol", rmove=[("boardNod", None, None)], pre=0.0, split=0.6)
tag(35.1, 38.4, "RMSPROP", "최근 기울기만 기억해", "teal", formula="s ← ρs + (1 − ρ)g²")

# ================================================================================================
# GD-16 · the confluence (Adam) and GD-17a · looking up at the ridge (academy, night)
# ================================================================================================
CON = "gd_conf"
mood(38.44, "gd_conf", 0.3)
mv("bomi", 38.44, 39.03, "idle", at=[-0.42, 1.0], yaw=1.05, arms="stream", face="soft")
mv("seol", 38.44, 39.03, "idle", at=[0.42, 1.0], yaw=-1.05, arms="stream", face="soft")
both(39.03, 40.61, "idle", arms="push", face=[[0, "soft"], [0.8, "amazed"]])
mv("bomi", 40.61, 41.52, "point", yaw=0.5, target=[2.0, 1.2, -7.0], face="excited")
mv("seol", 40.61, 41.52, "point", yaw=-0.2, target=[2.0, 1.2, -7.0], face="amazed")
both(41.52, 42.19, "idle", yaw=0.0, face="determined", lookAt=[0.0, 6.0, -10.0])
ev("streams", 38.44, 41.0, a="bomi", b="seol")
ev("merge", 39.84, 42.19, at=[0.0, 1.28, 1.32])
ev("fly", 40.61, 42.0)
shot(38.44, 39.84, CON, TWO(az=0, el=10, dist=2.3, fov=36, shake=0.05))
shot(39.84, 40.61, CON, cam([0.0, 1.28, 1.25], 12, 14, 1.15, 32, shake=0.0))
shot(40.61, 41.52, CON, LEFT(WIDE("group:1.2", az=25, el=12, dist=4.2, fov=42, to={"az": 5}), 1.6))
shot(41.52, 42.19, CON, LEFT(TWO(az=0, el=10, dist=2.4, fov=34), 0.9))
insert(40.65, 42.15, "adam")
tag(38.5, 42.1, "ADAM", "모멘텀 + RMSProp", "gold", formula="θ ← θ − α m̂ / (√v̂ + ε)")
flashes.append({"t": 42.19, "color": "#ffe8b8", "amt": 0.4, "decay": 9})

# ================================================================================================
# GD-17..21 · the summit stage (stage_dress) and the last ridge
# ================================================================================================
SUM = "gd_summit"
mood(42.19, "gd_summit", 0.12)
SBP, SSP = [-0.8, 1.4], [0.8, 1.4]
mv("bomi", 42.19, 42.6, "freeze", at=SBP, yaw=0.0, pose="hit", face="excited")
mv("seol", 42.19, 42.6, "freeze", at=SSP, yaw=0.0, pose="hit", face="cool")
both(42.6, 44.88, "groove8", face="smile")
shot(42.19, 43.79, SUM, WIDE("group:1.3", az=0, el=14, dist=12.0, fov=40, to={"dist": 6.0, "el": 11}))
shot(43.79, 44.88, SUM, LEFT(TWO(az=0, el=10, dist=3.1, fov=36), 0.85))
insert(43.0, 44.85, "uphill")
tag(42.3, 44.8, "LOSS CAN RISE FOR A WHILE", "잠깐 높아져도 후퇴가 아냐", "coral")
# GD-18 the uphill road: BOMI pulls SEOL up the last ridge (opening set, role reversal)
mv("bomi", 44.88, 46.95, "walk", at=[3.0, 0.3], yaw=PI / 2, stride=0.28, arms="holdL", face=[[0, "bright"], [1.0, "laugh"]])
mv("seol", 44.88, 46.95, "walk", at=[2.7, -0.3], yaw=PI / 2, stride=0.28, arms="holdR", face=[[0, "laugh"], [1.0, "smile"]])
both(46.95, 48.16, "idle", yaw=PI * 0.85, face=[[0, "amazed"], [0.6, "warm"]], lookAt=[-8.0, -10.0, -110.0])
ev("valleylit", 44.88, 47.0)
shot(44.88, 46.95, HOL, cam("bomi:eyes", 70, 10, 2.6, 40, offset=[0.0, -0.15, 0], shake=0.08))  # climb in profile: the steep hill reads behind them
shot(46.95, 48.16, HOL, WIDE("group:1.2", az=35, el=10, dist=3.2, fov=42, to={"el": 32, "dist": 22.0, "az": 15}, shake=0.05))
# GD-19 not the end: the tiny hollow far below; Descent 8 on the stage
ev("hollowglint", 48.16, 49.5)
both(48.16, 49.32, "idle", at=None, yaw=0.0, face="soft")
CHO["bomi"][-1]["at"] = SBP; CHO["seol"][-1]["at"] = SSP
shot(48.16, 49.32, SUM, cam([-20.0, -30.0, -120.0], 0, 22, 130.0, 34, shake=0.02))
both(49.32, BAFTER(49.78) - 0.02, "groove8", face="smile")
c0 = BAFTER(49.78)
descent8(c0, "bomi", SBP)
descent8(c0, "seol", SSP, faces=("cool", "laugh"))
ev("lit", 50.11, 53.0)
ev("pathlit", 50.11, 52.49)
shot(49.32, 51.20, SUM, WIDE("group:1.0", az=0, el=10, dist=4.8, fov=36))
# GD-20 go global (climax 52.49)
both(c0 + 8 * BL, 53.27, "idle", arms="pushup", face="laugh")
shot(51.20, 52.49, SUM, TWO(az=-35, el=10, dist=2.7, fov=36, to={"az": 30}))
shot(52.49, 53.27, SUM, WIDE("group:1.3", az=0, el=12, dist=5.0, fov=42, to={"el": 30, "dist": 13.0}))
tag(51.2, 53.2, "ILLUSTRATIVE PATH", "전역 최솟값 보장은 없어요", "gold", formula="no global-minimum guarantee")
# GD-21 ending fairy and the pullback
mv("bomi", 53.27, DUR + 1, "freeze", at=[-0.36, 1.5], yaw=0.12, pose="heart", face="laugh")
mv("seol", 53.27, DUR + 1, "freeze", at=[0.36, 1.5], yaw=-0.12, pose="heart", face="smile")
shot(53.27, 54.4, SUM, TWO(az=0, el=10, dist=1.7, fov=32, shake=0.03))
shot(54.4, DUR + 1, SUM, WIDE("group:1.4", az=0, el=14, dist=4.0, fov=40, to={"el": 28, "dist": 22.0}, shake=0.03))
fades.append({"t0": DUR - 0.7, "t1": DUR + 0.05, "dir": "out"})
titles = [{"t0": 54.6, "t1": 55.85}]


# ---------------- spectacle: fireworks over the illuminated landscape ----------------
def cam_world(t):
    sh = next((x for x in shots if x["t0"] <= t < x["t1"]), shots[-1])
    c_ = sh["cam"]; to = c_.get("to", {})
    u = min(1.0, max(0.0, (t - sh["t0"]) / max(0.01, sh["t1"] - sh["t0"]))); u = u * u * (3 - 2 * u)
    az = c_.get("az", 0) + (to.get("az", c_.get("az", 0)) - c_.get("az", 0)) * u
    el = max(10, c_.get("el", 5) + (to.get("el", c_.get("el", 5)) - c_.get("el", 5)) * u)
    return math.radians(az), el, c_.get("fov", 35), [0.0, 1.4]


def shell(t, kind="peony", color="gold", color2="white", side=0.0, dist=55, size=1.0, lift=1.0, **kw):
    az, el, fov, ctr = cam_world(t)
    vx, vz, lx, lz = -math.sin(az), -math.cos(az), math.cos(az), -math.sin(az)
    up = math.tan(math.radians(max(2.0, (fov / 2 - el) * 0.55))) * dist * lift
    spectacle.append({"t": r(t), "type": "firework", "kind": kind, "color": color, "color2": color2, "size": round(size * dist / 55, 2),
                      "pos": [r(ctr[0] + vx * dist + lx * side * dist * 0.45), r(3.0 + up), r(ctr[1] + vz * dist + lz * side * dist * 0.45)], **kw})


for t_, sd_, kd_, col_ in [(42.22, -0.5, "peony", "gold"), (42.6, 0.55, "peony", "#4fdc9a")]: shell(t_, kd_, col_, side=sd_, size=0.8)
cl = [(50.11, -0.5, "peony", "gold"), (50.5, 0.55, "peony", "cyan"), (50.9, 0.0, "ring", "gold"), (51.3, -0.6, "peony", "coral"), (51.7, 0.4, "peony", "gold"),
      (52.1, -0.2, "peony", "#4fdc9a"), (52.49, 0.0, "ring", "white"), (52.6, -0.55, "willow", "gold"), (52.75, 0.55, "willow", "gold"), (53.0, 0.0, "peony", "orange")]
for t_, sd_, kd_, col_ in cl: shell(t_, kd_, col_, "white" if col_ != "white" else "gold", side=sd_, size=0.85, amt=0.8)
shell(54.5, "willow", "gold", "white", side=-0.4, dist=70, size=0.8, life=4.0)
shell(54.95, "willow", "gold", "white", side=0.45, dist=70, size=0.8, life=4.0)

# ---------------- finalize ----------------
for sh in shots:  # portrait (Shorts): close group shots need more distance (the frame is narrow)
    c_ = sh["cam"]
    if isinstance(c_["target"], str) and c_["target"].startswith("group") and c_.get("dist", 4) < 4 and "p" not in c_:
        c_["p"] = {"dist": round(c_.get("dist", 4) * 1.5, 2), **({"to": {"dist": round(c_["to"]["dist"] * 1.5, 2)}} if "dist" in c_.get("to", {}) else {})}
for sh in shots:  # respectful framing: body/group shots never look up from below
    c_ = sh["cam"]
    if not (isinstance(c_["target"], str) and c_["target"].split(":")[-1] in ("face", "eyes", "head")):
        if c_.get("el", 5) < 10: c_["el"] = 10
        if "to" in c_ and c_["to"].get("el", 10) < 10: c_["to"]["el"] = 10
for who, segs in CHO.items():
    segs[:] = [s_ for s_ in segs if s_["t1"] > s_["t0"] + 1e-3]
    segs.sort(key=lambda s: s["t0"])
    out = []
    for s in segs:
        s = {k: v for k, v in s.items() if v is not None}
        s["ground"] = "sw"
        if s["move"] == "goto": s["forceEnd"] = True
        if out and s["t0"] > out[-1]["t1"] + 1e-3:
            out.append({**{k: v for k, v in out[-1].items() if k in ("sit", "ground")}, "t0": out[-1]["t1"], "t1": s["t0"], "move": "idle"})
        if out and s["t0"] < out[-1]["t1"]:
            out[-1]["t1"] = s["t0"]
        out.append(s)
    CHO[who] = [s for s in out if s["t1"] > s["t0"] + 1e-3]
shots.sort(key=lambda s: s["t0"])
for a_, b_ in zip(shots, shots[1:]):
    a_["t1"] = b_["t0"]
for i in range(len(AL)): singers[str(i)] = ["bomi", "seol"]

sb = {
    "song": "00-GradientDescent", "version": 1, "pick": {}, "world": "gradient", "titleText": {"en": "GRADIENT DESCENT", "ko": "경사하강법"},
    "note": "Generated by src/storyboard/gradientdescent.py (scene cards: docs/GRADIENTDESCENT_DIRECTION.md). Editable; re-running overwrites.",
    "duration": DUR, "start": {"bomi": {"pos": ROCK, "yaw": 0.35}, "seol": {"pos": [0.0, 40.0], "yaw": 0.3}},
    "title": title, "titles": titles, "moods": sorted(moods, key=lambda m: m["t"]), "shots": shots, "choreo": CHO, "science": [],
    "gd": [], "inserts": inserts, "tags": tags, "flashes": flashes, "fades": fades, "rings": rings, "letterbox": letterbox,
    "holos": [], "orbs": orbs, "whips": whips, "singers": singers, "tokens": [],
    "spectacle": sorted(spectacle, key=lambda e: e.get("t", e.get("t0", 0))),
    "words": words, "fixtures": fixtures, "swev": swev, "swconf": {},
}
tmp = SONG / "storyboard.json.tmp"
tmp.write_text(json.dumps(sb, ensure_ascii=False, indent=1))
tmp.replace(SONG / "storyboard.json")
print(f"shots={len(shots)} inserts={len(inserts)} words={len(words)} fixtures={len(fixtures)} ev={len(swev)} bomi={len(CHO['bomi'])} seol={len(CHO['seol'])}")
