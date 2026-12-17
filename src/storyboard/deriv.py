"""Storyboard generator for 04-differenciate: "Differentiate Me (미분계수)" (docs/DIFFERENTIATE_DIRECTION.md).

Premise: "as the two points get closer, the hidden slope is revealed". SEOL is the point P = (0, f(0)) (sky blue);
BOMI is Q = (-Δx, f(-Δx)) (rose) and climbs the curve f(x) = -x³/3 + x + 1 toward her. The secant slope
1 - Δx²/3 becomes the tangent slope f'(0) = 1 (gold) as Δx -> 0, and the members' distance closes with it:
glances (hook) -> separated across the secant (average rate) -> BOMI climbs the stairs, fingertips touch on
"미분계수" -> shoulder to shoulder through the rules -> eye contact in the a cappella "기울기는 영" -> SEOL comes
down the stairs and takes BOMI's hand -> faces close as the secant locks into the tangent -> hand in hand.

Times come from alignment.json (word onsets), beats.json (89.1 BPM) and events.json (full stops 36.20-37.35 and
50.75-52.45, outro 52.5-60). Renderer: src/web/src/props_deriv.js (sets, hero curve, stairs, thread, marks),
hud_deriv.js (cards), choreo.js (handTo / span / heart, headTo, stairs feet), face.js (bashful, tender, ...).
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import MOODS, r, cam  # noqa: E402

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/04-differenciate")
AL = {l["line_id"]: l for l in json.loads((SONG / "alignment.json").read_text())["lines"]}
BT = json.loads((SONG / "beats.json").read_text())
BEATS, DUR = BT["beats"], BT["duration"]


def W(i, k): return AL[i]["words"][k]["start"]   # word onset
def L(i): return AL[i]["start"]


def F(x): return -x ** 3 / 3 + x + 1


# staircase (mirror of props_deriv.js STAIR)
ST = dict(x0=-2.6, run=0.46, rise=0.17, n=10)
def tread(k): return r(ST["x0"] + (k - 0.5) * ST["run"])          # centre x of step k (1..n)
def th(k): return r(k * ST["rise"])                                  # its height


# ---------------- moods ----------------
MOODS = dict(MOODS)
off = dict(gridAmt=0.0, netAmt=0.0)
MOODS["dv_twilight"] = dict(MOODS["bridge"], **off, skyTop="#262660", skyHorizon="#ffb59c", glow="#ffc4b0", glowAmt=0.4, fog="#5d4f7e", fogDensity=0.011, key=2.5, hemi=1.55, rim=1.9, rimA="#ffb3cf", rimB="#a9c6ff", particles=0.55, bloom=0.78, beatAmt=0.25)
MOODS["dv_hushT"] = dict(MOODS["dv_twilight"], particles=0.3, beatAmt=0.0, glowAmt=0.3)
MOODS["dv_garden"] = dict(MOODS["bridge"], **off, skyTop="#08061c", skyHorizon="#2e2560", glow="#b6a6ff", glowAmt=0.35, fog="#120e2c", fogDensity=0.018, key=2.4, hemi=1.2, rim=2.1, rimA="#ff9ccb", rimB="#8fd0ff", particles=0.7, bloom=0.85, beatAmt=0.4)
MOODS["dv_still"] = dict(MOODS["dv_garden"], key=2.1, hemi=1.0, glowAmt=0.2, particles=0.2, beatAmt=0.0, rim=2.4)
MOODS["dv_stairs"] = dict(MOODS["bridge"], **off, skyTop="#3c3170", skyHorizon="#ffc9bd", glow="#ffd0dc", glowAmt=0.3, fog="#d2c3dc", fogDensity=0.016, key=2.6, hemi=1.75, rim=1.7, rimA="#ffb3cf", rimB="#a9c6ff", particles=0.4, bloom=0.6, beatAmt=0.3)
MOODS["dv_hall"] = dict(MOODS["white"], **off, skyTop="#e2e8fb", skyHorizon="#fdf7ff", glow="#ffd6ea", glowAmt=0.15, fog="#eceef8", fogDensity=0.02, key=2.5, hemi=1.95, rim=1.5, rimA="#ff9ccb", rimB="#8fc8ff", particles=0.3, bloom=0.4, beatAmt=0.45)
MOODS["dv_stage"] = dict(MOODS["final"], **off, skyTop="#020617", skyHorizon="#0b3552", glow="#7fe3ff", glowAmt=0.45, fog="#051226", fogDensity=0.012, key=2.6, hemi=1.35, rim=2.2, rimA="#8fe9ff", rimB="#b6a6ff",   # owner 2026-12-17: mysterious midnight teal, not pink/purple
    particles=0.9, bloom=0.88, beatAmt=0.7)
MOODS["dv_stop"] = dict(MOODS["dv_stage"], key=2.1, hemi=0.95, glowAmt=0.2, particles=0.2, beatAmt=0.0, rim=2.5)
MOODS["dv_end"] = dict(MOODS["dv_stage"], glowAmt=0.55, particles=0.8, beatAmt=0.5)
MOODS["dv_class"] = dict(MOODS["white"], **off, skyTop="#f6d6c4", skyHorizon="#ffd2b0", glow="#ffc89c", glowAmt=0.35, fog="#f2d6c8", fogDensity=0.012, key=2.3, hemi=1.6, rim=2.0, rimA="#ffb88a", rimB="#ffc4dc", particles=0.6, bloom=0.62, beatAmt=0.2)
MOODS["dv_classEnd"] = dict(MOODS["dv_class"], glowAmt=0.45, particles=0.8, beatAmt=0.15)
# giant graph paper (owner: the opening on graph paper with x / y axes; line 14 lying on it): soft daylight, rose glow
MOODS["dv_paper"] = dict(MOODS["white"], **off, skyTop="#f3ecfa", skyHorizon="#fff3ea", glow="#ffd2e6", glowAmt=0.3, fog="#f4eef4", fogDensity=0.01, key=2.3, hemi=1.7, rim=1.9, rimA="#ffb3cf", rimB="#a9c6ff", particles=0.6, bloom=0.55, beatAmt=0.2)
MOODS["dv_hushP"] = dict(MOODS["dv_paper"], particles=0.35, beatAmt=0.0, glowAmt=0.22)
MOODS["dv_paperLie"] = dict(MOODS["dv_paper"], glow="#ffc4dc", glowAmt=0.42, key=2.2, hemi=1.6, particles=0.8, beatAmt=0.1)
# romance pass (owner 2026-12-16 "더 romantic한 분위기"): warmer rose/gold glow, more drifting petals, softer key
for _k, _over in {"dv_twilight": dict(glowAmt=0.55, particles=0.8, rimA="#ffb0c8", bloom=0.85), "dv_garden": dict(glow="#e6a8ff", glowAmt=0.45, particles=0.9),
                  "dv_stairs": dict(glowAmt=0.45, particles=0.65, glow="#ffc8d8", bloom=0.7), "dv_hall": dict(glow="#ffc8e2", glowAmt=0.28, particles=0.5),
                  "dv_stage": dict(glowAmt=0.6, particles=1.0, bloom=0.92), "dv_stop": dict(glowAmt=0.3, particles=0.45), "dv_still": dict(glowAmt=0.3, particles=0.4)}.items():
    MOODS[_k] = dict(MOODS[_k], **_over)
MOODS["dv_ridge"] = dict(MOODS["dv_stage"], skyHorizon="#08263f", glowAmt=0.1, particles=0.45, bloom=0.48, key=3.1, hemi=1.6, rim=2.6, beatAmt=0.25)

moods, shots, inserts, tags, flashes, fades, rings, letterbox, orbs, whips, spectacle = ([] for _ in range(11))
words, fixtures, swev, mcards = [], [], [], []
singers = {}


def mood(t, name, fade=0.6): moods.append({"t": r(t), "fade": fade, "name": name, **MOODS[name]})
def shot(t0, set_, c, kind, sub="bc", **kw): shots.append({"t0": r(t0), "t1": None, "zone": "city", "set": set_, "cam": c, "sub": sub, "kind": kind, **kw})
def ev(type_, t0, t1=None, **kw):
    e = {"type": type_, "t0": r(t0), **({"t1": r(t1)} if t1 is not None else {}), **kw}; swev.append(e); return e
def card(type_, t0, t1, **kw):
    c = {"type": type_, "t0": r(t0), "t1": r(t1), **kw}
    if "at" in c: c["at"] = {k: r(v) for k, v in c["at"].items()}
    mcards.append(c); return c


CHO = {"bomi": [], "seol": []}
def mv(who, t0, t1, move, **kw):
    for w in ([who] if isinstance(who, str) else who): CHO[w].append({"t0": r(t0), "t1": r(t1), "move": move, **kw})


# camera helpers (targets: 'who:head' / 'who:face' / 'who:chest' / 'group:h' / [x,y,z]; az relative to the
# target member's facing when the target is a member)
def CUc(who, az=0, el=2, dist=1.05, fov=28, **kw): return cam(f"{who}:head", az, el, dist, fov, **{"offset": [0, -0.08, 0], "shake": 0.12, **kw})
def ECU(who, az=0, el=1, dist=0.62, fov=26, **kw): return cam(f"{who}:face", az, el, dist, fov, **{"shake": 0.08, **kw})
def BUST(who, az=0, el=5, dist=1.7, fov=30, **kw): return cam(f"{who}:chest", az, el, dist, fov, **{"shake": 0.15, **kw})
def PAIR(target, az=0, el=6, dist=3.0, fov=32, **kw): return cam(target, az, el, dist, fov, **{"shake": 0.15, "rel": False, **kw})
def WIDEc(target, az=0, el=9, dist=8.0, fov=38, **kw): return cam(target, az, el, dist, fov, **{"shake": 0.12, "rel": False, **kw})


# shared curve placements (math origin in world space; P = origin + (0, s))
def hc(t0, t1, at, s, hk, **kw): return ev("hc", t0, t1, at=[r(v) for v in at], s=s, hk=[[r(a), r(b)] + ([r(c[0])] if c else []) for a, b, *c in hk], **kw)


SEOL_R, BOMI_L = "R", "L"   # BOMI stands screen-left of SEOL everywhere: BOMI's left hand meets SEOL's right

# ================================================================================================
# A · 0.00-16.28 the hook on the twilight graph terrace: curiosity -> awareness -> shyness
# ================================================================================================
PAP = TER = "dv_paper"   # owner 2026-12-16: the opening on giant graph paper with x and y axes (was the twilight terrace)
mood(0.0, "dv_hushP", 0.01)
mood(2.0, "dv_paper", 1.2)
fades.append({"t0": 0.0, "t1": 0.6, "dir": "in"})
BO0, SE0 = [-1.35, 0.3], [1.25, 0.3]
# terrace curve: P above SEOL; Q (Δx = 1.6) above BOMI; Q eases toward P as BOMI comes closer
HKT = [[0, 1.6], [5.5, 1.25, 1.6], [12.4, 1.0, 1.8]]
hc(0.0, 16.28, [1.25 + 0.2, 0.75, -1.4], 1.62, HKT, draw=[0.25, 2.4], pts=[1.9, 2.4], sec=[W(0, 2), W(0, 2) + 0.6], labels=[3.6, 4.2], secLabel=True)
ev("marks", 3.64, 16.28)
# 1. SEOL alone, eyes lowered, then lifting toward where BOMI stands (off screen-left)
mv("seol", 0.0, 2.72, "idle", at=SE0, yaw=-0.2, face=[[0, "longing"], [1.4, "breath"]], lookAt=[-1.6, 1.3, 0.8], headTo=[-1.6, 1.45, 0.6], headKeys=[[0, 0.0], [1.3, 0.55]])
mv("bomi", 0.0, 2.12, "idle", at=BO0, yaw=0.15, face="soft", lookAt=[0.0, 2.3, -1.4])
shot(0.0, TER, ECU("seol", az=-24, el=2, dist=0.72, fov=26, to={"dist": 0.64, "az": -18}, p={"dist": 0.95}), "cu", sub="bl")
# 2. "가까이" BOMI notices her
mv("bomi", 2.12, 3.64, "idle", face=[[0, "curious"], [0.5, "soft"]], look="seol", headTo="seol", headAmt=0.55)
shot(2.12, TER, CUc("bomi", az=22, dist=0.95, fov=27, offset=[0.18, -0.08, 0], p={"offset": [0, -0.04, 0], "dist": 1.3}), "cu", sub="br")
# 3. "가까이" SEOL meets her eyes, then looks away first
mv("seol", 2.72, 3.64, "idle", face=[[0, "breath"], [0.45, "bashful"]], look="bomi", headTo="bomi", headKeys=[[0, 0.6], [0.5, -0.1]])
shot(2.72, TER, CUc("seol", az=-20, dist=0.95, fov=27, offset=[-0.18, -0.08, 0], p={"offset": [0, -0.04, 0], "dist": 1.3}), "cu", sub="bl")
# 4. "두 점의 거리": wide. Two points on the curve, a member under each, the secant appears between them
mv("seol", 3.64, 5.26, "idle", face="tender", lookAt=[1.45, 2.4, -1.4])
mv("bomi", 3.64, 5.26, "idle", face="curious", lookAt=[-1.15, 2.0, -1.4])
shot(3.64, TER, WIDEc([0.0, 1.55, -0.4], az=0, el=8, dist=7.4, fov=40, to={"dist": 6.8}, p={"dist": 10.5, "to": {"dist": 9.8}}), "full", sub="bc")
title = {"t0": 0.5, "t1": 5.1, "y": 0.13, "py": 0.16, "inD": 0.9, "outD": 0.7}
# 5. "좁혀 가면": BOMI takes two steps toward SEOL; SEOL turns her head toward her
mv("bomi", 5.26, 7.2, "goto", to=[[-0.75, 0.35]], endYaw=0.45, face=[[0, "soft"], [1.0, "flutter"]], look="seol", headTo="seol", headAmt=0.6)
mv("seol", 5.26, 7.2, "idle", yaw=-0.35, face=[[0, "tender"], [1.1, "bashful"]], look="bomi", headTo="bomi", headKeys=[[0, 0.2], [0.7, 0.75]])
shot(5.26, TER, PAIR("group:1.3", az=0, el=6, dist=3.6, fov=32, to={"dist": 3.2}, p={"dist": 5.6, "to": {"dist": 5.2}}), "pair", sub="bc")
card("reveal", 5.4, 8.62, side="l", y=0.1, scale=0.95, hk=[[5.4, 1.6], [5.9, 0.0, 2.05]], at={"sec": 5.5}, p={"y": 0.06})
# 6. "순간의 기울기": SEOL close, a glance to BOMI and down again ...
mv("seol", 7.2, 7.8, "idle", face=[[0, "breath"], [0.4, "bashful"]], look="bomi", headTo="bomi", headKeys=[[0, 0.7], [0.4, 0.2]])
mv("bomi", 7.2, 7.8, "idle", face="tender", look="seol", headTo="seol", headAmt=0.6)
shot(7.2, TER, CUc("seol", az=-16, dist=1.0, fov=27, offset=[-0.28, -0.06, 0], to={"dist": 0.92}, p={"offset": [0, -0.04, 0], "dist": 1.35}), "cu", sub="br")
# ... then on "기울기" both draw the slope with their arms: one straight '/' line at 45° (slope 1 = f'(0)), parallel,
# and catch each other's eye in the middle of it
SL_K = [[0, 0.0], [W(1, 4) - 7.8 + 0.15, 1.0], [8.75 - 7.8, 1.0], [9.06 - 7.8, 0.25]]
mv("bomi", 7.8, 9.06, "slope", yaw=0.25, deg=45, keys=SL_K, face=[[0, "smile"], [0.7, "bashful"]], look="seol", headTo="seol", headAmt=0.35)
mv("seol", 7.8, 9.06, "slope", yaw=-0.2, deg=45, keys=SL_K, face=[[0, "smile"], [0.6, "flutter"]], look="bomi", headTo="bomi", headAmt=0.35)
shot(7.8, TER, PAIR([0.25, 1.35, 0.35], az=0, el=5, dist=4.6, fov=34, to={"dist": 4.3}, p={"dist": 6.6, "to": {"dist": 6.2}}), "pair", sub="bc")
singers.update({"0": ["bomi", "seol"], "1": ["bomi", "seol"]})
# 7. "변화하는": BOMI holds her gaze on SEOL
mv("bomi", 9.06, 12.24, "idle", face=[[0, "tender"], [1.6, "warm"]], look="seol", headTo="seol", headAmt=0.65)
shot(9.06, TER, CUc("bomi", az=24, dist=1.0, fov=27, offset=[0.2, -0.06, 0], to={"dist": 0.9, "az": 18}, p={"offset": [0, -0.04, 0], "dist": 1.35}), "cu", sub="bl")
# 8. "너의 그 순간까지": SEOL looks away first ... then back at BOMI with a small smile on "순간까지"
mv("seol", 9.06, 12.24, "idle", face=[[0, "bashful"], [W(2, 3) - 9.06, "breath"], [W(2, 3) - 9.06 + 0.5, "tender"]], lookAt=[1.9, 0.9, 1.6], headTo=[1.9, 1.1, 1.6], headKeys=[[0, 0.5], [W(2, 3) - 9.06 - 0.3, 0.5]])
mv("seol", W(2, 3) - 0.05, 12.24, "idle", face=[[0, "breath"], [0.4, "tender"]], look="bomi", headTo="bomi", headAmt=0.75)
shot(W(2, 1), TER, CUc("seol", az=-22, dist=0.95, fov=27, offset=[-0.2, -0.06, 0], p={"offset": [0, -0.04, 0], "dist": 1.3}), "cu", sub="br")
singers["2"] = ["seol"]
# 9. "Differentiate me" (owner 2026-12-17: the old bust showed only the back of SEOL's head): SEOL comes to BOMI's
# side and both, facing the lens, look up at the definition floating large in the middle of the frame
FORM = [-0.45, 2.35, 2.6]   # where they look: above the lens, as if at the formula hanging in front of them
mv("bomi", 12.24, W(3, 2), "heart", side="R", yaw=0.2, face=[[0, "flutter"], [1.0, "curious"], [1.6, "soft"]], lookAt=FORM, headTo=FORM, headAmt=0.45)
mv("seol", 12.24, W(3, 2), "idle", at=[-0.2, 0.42], yaw=-0.2, face=[[0, "curious"], [0.6, "soft"]], lookAt=FORM, headTo=FORM, headAmt=0.45)
shot(12.24, TER, PAIR([-0.5, 1.25, 0.37], az=0, el=3, dist=3.2, fov=32, to={"dist": 2.9}, p={"dist": 4.8, "target": [-0.5, 1.1, 0.37], "to": {"dist": 4.5}}), "pair", sub="bc")
card("inst", 12.5, 16.2, side="c", y=0.1, scale=1.7, at={"lhs": 12.6, "rhs": W(3, 2), "sub": W(3, 3) + 0.35}, p={"y": 0.1, "scale": 1.5})
# 10. "순간의 변화율": closer; they turn from the formula to each other with a shy smile
mv("bomi", W(3, 2), 16.28, "heart", side="R", yaw=0.35, face=[[0, "soft"], [0.5, "bashful"], [1.2, "tender"]], look="seol", headTo="seol", headAmt=0.45)
mv("seol", W(3, 2), 16.28, "idle", yaw=-0.35, face=[[0, "soft"], [0.4, "flutter"], [1.1, "warm"]], look="bomi", headTo="bomi", headAmt=0.45)
shot(W(3, 2), TER, PAIR([-0.5, 1.38, 0.37], az=0, el=2, dist=1.75, fov=30, to={"dist": 1.6}, p={"dist": 2.6, "target": [-0.5, 1.2, 0.37], "to": {"dist": 2.4}}), "pair", sub="bc")
singers["3"] = ["bomi", "seol"]

# ================================================================================================
# B · 16.28-19.96 the sunset classroom (school uniform for the whole lesson): two separated points, rise over run,
# the secant = average rate of change, drawn on the blackboard behind them
# ================================================================================================
CLS = "dv_class"
mood(16.28, "dv_class", 0.15)
BOc, SEc = [-1.2, -1.5], [1.1, -1.5]
# owner: the board was up too briefly to read -> one board for the whole beat: 평균 변화율 = Δy/Δx = (f(b) − f(a))/(b − a)
# is written as "델타 y 나누기 델타 x" is sung (3.4 s on the board), the secant line joins on "평균"
ev("board", 16.28, 19.96, card={"type": "avg", "at": {"avg": 16.4, "frac": W(4, 1), "sec": W(5, 3)}})
# 11. "델타 y 나누기 델타 x": BOMI shows Δy (hands one above the other), SEOL shows Δx (hands side by side)
# owner 2026-12-17: both make a Δ (triangle) with their hands, since delta is a triangle
mv("bomi", 16.28, 18.36, "delta", at=BOc, yaw=0.2, keys=[[0, 0.0], [0.45, 1.0]], face=[[0, "curious"], [0.6, "smile"]], look="seol", headTo="seol", headAmt=0.3)
mv("seol", 16.28, 18.36, "delta", at=SEc, yaw=-0.2, keys=[[0, 0.0], [W(4, 3) - 16.28, 0.0], [W(4, 3) - 16.28 + 0.45, 1.0]], face=[[0, "cool"], [1.4, "soft"]], look="bomi", headTo="bomi", headAmt=0.3)
shot(16.28, CLS, WIDEc([0.0, 1.7, -2.4], az=0, el=6, dist=6.4, fov=40, to={"dist": 5.9}, p={"target": [0.0, 1.3, -1.5], "dist": 7.8, "to": {"dist": 7.3}}), "full", sub="bc")
shot(W(4, 3), CLS, BUST("seol", az=-24, el=4, dist=1.75, fov=30, offset=[0.38, 0.12, 0], p={"offset": [0, 0.3, 0], "dist": 2.7}), "bust", sub="bl")
card("avg", 16.32, 19.92, only="portrait", side="c", y=0.05, scale=0.85, at={"avg": 16.4, "frac": W(4, 1), "sec": W(5, 3)}, p={"y": 0.05})
singers["4"] = ["bomi"]
# 12. "두 점 사이 평균 변화율": still apart; they look at each other across the classroom in the sunset light
mv("bomi", 18.36, 19.96, "idle", yaw=0.55, face=[[0, "longing"], [0.8, "tender"]], look="seol", headTo="seol", headAmt=0.6)
mv("seol", 18.36, 19.96, "idle", yaw=-0.55, face=[[0, "tender"], [0.9, "bashful"]], look="bomi", headTo="bomi", headAmt=0.6)
shot(18.36, CLS, PAIR([-0.05, 1.45, -1.5], az=0, el=6, dist=4.2, fov=34, to={"dist": 3.9}, p={"dist": 6.6, "to": {"dist": 6.2}}), "pair", sub="bc")
singers["5"] = ["seol"]

# ================================================================================================
# C/D · 19.96-24.92 the stairway of slope: Δx -> 0. BOMI climbs toward SEOL, SEOL comes one step down,
# their fingertips touch on "미분계수" (the derivative appears when the distance closes)
# ================================================================================================
STR = "dv_stairs"
mood(19.96, "dv_stairs", 0.12)
SG = dict(ground="stairs", stairs=True)
zB, zS = 0.08, 0.08                       # staggered across the stair width so both faces read from the front
bomi_start = [tread(1), zB]
mv("bomi", 19.96, 20.2, "idle", at=bomi_start, yaw=1.2, face="breath", look="seol", headTo="seol", headAmt=0.6, **SG)
mv("seol", 19.96, 22.3, "idle", at=[tread(8), zS], yaw=-1.25, face=[[0, "tender"], [1.4, "bashful"]], look="bomi", headTo="bomi", headAmt=0.7, **SG)
climb = [[tread(k), zB] for k in range(2, 6)]
mv("bomi", 20.2, 22.75, "goto", to=climb, stride=0.5, endYaw=1.2, face=[[0, "longing"], [1.5, "flutter"]], look="seol", headTo="seol", headAmt=0.6, **SG)
mv("seol", 22.2, 22.95, "goto", to=[[tread(7), zS]], stride=0.5, endYaw=-1.25, face="tender", look="bomi", headTo="bomi", headAmt=0.7, **SG)
ev("stairline", 19.96, 24.92)
# 13. wide: the staircase in profile = a slope; BOMI at the bottom looking up, SEOL above looking down
shot(19.96, STR, WIDEc([-0.9, 1.25, 0.0], az=0, el=8, dist=7.2, fov=40, to={"dist": 6.6}, p={"dist": 10.0, "to": {"dist": 9.4}}), "full", sub="bc")
# 14. BOMI climbing, looking up at SEOL (camera above her eye line: SEOL's point of view)
shot(W(6, 3), STR, CUc("bomi", az=-34, el=10, dist=1.15, fov=28, offset=[0, -0.04, 0], p={"dist": 1.0, "offset": [0, 0.04, 0]}), "cu", sub="bl")
# 15. adjacent steps: eye contact at close range; fingertips touch on "미분계수"
TOUCH = W(7, 3)
mv("bomi", 22.75, 24.92, "handTo", side="R", with_="seol", keys=[[0, 0.0], [TOUCH - 22.75 - 0.6, 0.35], [TOUCH - 22.75 - 0.1, 0.9], [TOUCH - 22.75 + 0.15, 1.0]], dy=0.0, fwd=0.0, tip=True, hs="open", other="heart", face=[[0, "flutter"], [TOUCH - 22.75 + 0.2, "tender"]], look="seol", headTo="seol", headAmt=0.75, **SG)
mv("seol", 22.95, 24.92, "handTo", side="L", with_="bomi", keys=[[0, 0.0], [TOUCH - 22.95 - 0.5, 0.3], [TOUCH - 22.95 - 0.1, 0.9], [TOUCH - 22.95 + 0.15, 1.0]], dy=0.0, fwd=0.0, tip=True, hs="open", face=[[0, "breath"], [TOUCH - 22.95 + 0.15, "flutter"], [TOUCH - 22.95 + 0.8, "tender"]], look="bomi", headTo="bomi", headAmt=0.75, **SG)
ev("thread", 22.6, 24.92, a="bomi:R", b="seol:L", touch=TOUCH + 0.1, amt=0.7)
shot(W(7, 2), STR, PAIR([tread(6) - 0.15, th(6) + 1.3, 0.05], az=4, el=4, dist=2.5, fov=30, to={"dist": 2.3}, p={"dist": 3.4, "to": {"dist": 3.1}}), "pair", sub="bc")
card("limit", 20.0, 23.86, side="l", y=0.07, scale=0.95, hk=[[20.0, 1.6], [20.35, 0.0, 2.95]], at={"lim": W(6, 0), "name": TOUCH}, p={"y": 0.05})
singers.update({"6": ["bomi"], "7": ["seol"]})
# 16. "x의 n승은": SEOL close, still on the stair, a shy smile after the touch (the power rule card begins)
shot(W(8, 0), STR, CUc("seol", az=24, el=0, dist=1.0, fov=27, offset=[-0.22, -0.06, 0], p={"offset": [0, -0.04, 0], "dist": 1.35}), "cu", sub="br")

# ================================================================================================
# E · 24.92-33.88 the glass calculus hall: power / product / chain rules, shoulder to shoulder
# ================================================================================================
HAL = "dv_hall"
CUT_H = W(8, 2)
mood(CUT_H, "dv_hall", 0.12)
BOh, SEh = [-0.42, 0.6], [0.48, 0.6]
card("power", W(8, 0) - 0.02, 26.6, side="l", y=0.1, scale=0.92, at={"lhs": W(8, 0), "n": W(8, 2), "rhs": W(8, 5), "ex": W(8, 6) + 0.1}, p={"y": 0.05})
# 17. hall pair: BOMI traces the exponent coming down in the air; SEOL watches her, not the board
mv("bomi", CUT_H, 26.68, "trace", at=BOh, yaw=0.12, side="R", path=[[-1.6, 2.15, -0.8], [-1.9, 1.55, -0.8]], u=[0.15, 0.7], face=[[0, "smile"], [0.8, "aha"]], lookAt=[-1.8, 1.8, -0.8])
mv("seol", CUT_H, 26.68, "idle", at=SEh, yaw=-0.25, face=[[0, "tender"], [0.9, "soft"]], look="bomi", headTo="bomi", headAmt=0.55)
shot(CUT_H, HAL, PAIR([-0.35, 1.25, 0.6], az=-6, el=6, dist=3.0, fov=32, to={"dist": 2.75}, p={"target": [0.05, 1.05, 0.6], "dist": 4.8}), "pair", sub="br")
singers["8"] = ["bomi"]
# 18. product rule "곱의 미분, 앞 미분 뒤 더하기 앞 뒤 미분": the camera cuts to the FRONT on every "앞" and BEHIND
# them on every "뒤"; panels f (rose, BOMI) and g (blue, SEOL) slide together on "더하기"
ev("panels", W(9, 0), 30.26, join=W(9, 5))
FRONT = lambda dist=2.8, **kw: PAIR([0.03, 1.38, 0.6], az=0, el=5, dist=dist, fov=32, **kw)
BACK = lambda dist=2.5, **kw: PAIR([0.03, 1.38, 0.6], az=180, el=9, dist=dist, fov=32, **kw)
mv("bomi", 26.68, 28.2, "span", axis="x", gap=[[0, 0.3], [0.5, 0.75]], face=[[0, "proud"], [0.8, "smile"]], look="seol", headTo="seol", headAmt=0.3)
mv("seol", 26.68, 28.2, "idle", face="soft", look="bomi", headTo="bomi", headAmt=0.5)
shot(26.68, HAL, FRONT(3.0, p={"dist": 4.6}), "pair", sub="br")                                     # 곱의 미분
shot(W(9, 2), HAL, CUc("bomi", az=12, dist=1.0, fov=27, offset=[-0.26, -0.06, 0], p={"offset": [0, -0.04, 0], "dist": 1.3}), "cu", sub="br")   # 앞 (front)
shot(W(9, 4), HAL, BACK(2.4, p={"dist": 4.0}), "pair", sub="br")                                     # 뒤 (back)
shot(W(9, 5), HAL, PAIR([0.0, 1.7, -0.6], az=0, el=6, dist=5.2, fov=36, p={"dist": 7.2}), "pair", sub="br")   # 더하기: panels join
card("product", 26.72, 30.2, side="l", y=0.1, scale=0.85, at={"lhs": W(9, 0), "t1": W(9, 2), "plus": W(9, 5), "t2": W(9, 6)}, p={"y": 0.05})
mv("seol", 28.2, 29.16, "span", axis="x", gap=[[0, 0.7], [0.6, 0.2]], face=[[0, "cool"], [0.5, "smile"]], look="bomi", headTo="bomi", headAmt=0.45)
mv("bomi", 28.2, 29.16, "idle", face="warm", look="seol", headTo="seol", headAmt=0.55)
shot(W(9, 6), HAL, CUc("seol", az=-12, dist=1.0, fov=27, offset=[-0.3, -0.06, 0], p={"offset": [0, -0.04, 0], "dist": 1.35}), "cu", sub="br")   # 앞 (front)
shot(W(9, 7), HAL, BACK(2.0, p={"dist": 3.6}), "pair", sub="br")                                     # 뒤 (back)
# their hands drift toward each other, almost touch, and shyly pull back (seen from behind on the last "뒤")
BR = [[0, 0.0], [0.55, 0.86], [0.8, 0.86], [1.1, 0.3]]
mv("bomi", 29.16, 30.26, "handTo", side="L", with_="seol", keys=BR, dy=-0.62, fwd=0.04, hs="open", face=[[0, "smile"], [0.6, "bashful"]], look="seol", headTo="seol", headAmt=0.6)
mv("seol", 29.16, 30.26, "handTo", side="R", with_="bomi", keys=BR, dy=-0.62, fwd=0.04, hs="open", face=[[0, "smile"], [0.55, "flutter"]], look="bomi", headTo="bomi", headAmt=0.6)
singers["9"] = ["bomi", "seol"]
# 19. chain rule: BOMI (outer f, rose) holds SEOL (inner g, blue) from behind, as if g sits inside f;
# SEOL's hands rest over BOMI's. Nested frames behind them light the outer on "겉의", the inner on "속의"
ev("nest", 30.26, 33.88, outer=W(10, 2), inner=W(10, 5))
SE_h, BO_h = [0.0, 0.62], [-0.21, 0.44]   # owner: hold her closer and tighter (chest to back, cheek beside her cheek)
# owner: more intimate inside the hug: cheek to cheek, BOMI nuzzles; SEOL strokes BOMI's arm around her waist and leans into her
mv("seol", 30.26, 33.88, "held", at=SE_h, yaw=0.0, keys=[[0, 0.0], [0.9, 1.0]], arms="down", side="R", nestle=[[0, 0.0], [1.4, 0.0], [2.1, 1.0]],
   face=[[0, "flutter"], [0.8, "bashful"], [1.6, "breath"], [W(10, 5) - 30.26, "tender"]], look="bomi")   # owner: in the close-ups SEOL's eyes go to BOMI
mv("bomi", 30.26, 33.88, "hug", at=BO_h, yaw=0.06, with_="seol", wrap="side", keys=[[0, 0.25], [0.75, 1.0]], tilt=-0.3, hy=0.12, lean=0.09, nuzzle=[[0, 0.0], [0.9, 0.0], [1.4, 1.0], [2.2, 1.0], [2.6, 0.3]],
   face=[[0, "tender"], [W(10, 2) - 30.26, "warm"], [1.5, "breath"], [2.6, "bashful"]], lookAt=[0.0, 1.5, 3.0])
shot(30.26, HAL, PAIR([-0.07, 1.3, 0.5], az=-16, el=5, dist=3.2, fov=32, to={"dist": 2.8}, p={"dist": 4.6, "to": {"dist": 4.2}}), "pair", sub="br")
card("chain", 30.3, 33.84, side="l", y=0.1, scale=0.85, at={"lhs": W(10, 0), "outer": W(10, 2), "times": W(10, 4), "inner": W(10, 5)}, p={"y": 0.05})
shot(W(10, 2), HAL, PAIR([-0.1, 1.5, 0.5], az=-20, el=3, dist=1.35, fov=28, to={"dist": 1.25}, p={"dist": 2.0, "offset": [0, -0.12, 0]}), "cu", sub="br")   # 겉의 미분: BOMI cheek by SEOL's shoulder
shot(W(10, 5), HAL, CUc("seol", az=-8, dist=1.05, fov=27, offset=[-0.06, -0.06, 0], to={"dist": 0.96}, p={"dist": 1.4}), "cu", sub="br")             # 속의 미분: SEOL inside the hug
singers["10"] = ["bomi"]

# ================================================================================================
# E2 · 33.88-37.38 back in the limit garden: the interior extremum; the a cappella "기울기는 영" is a still
# moment of eye contact under the horizontal gold tangent
# ================================================================================================
GAR = "dv_garden"
mood(33.88, "dv_garden", 0.15)
BOx, SEx = [-0.3, 0.55], [0.3, 0.55]
hc(33.88, 37.38, [-1.5, 0.35, -1.3], 1.5, [[0, 0.0001]], pts=False, sec=False, autoTan=False, ext=[W(11, 2), W(11, 2) + 0.6], labels=True)
mv("bomi", 33.88, 35.56, "idle", at=BOx, yaw=0.35, face=[[0, "curious"], [1.0, "soft"]], lookAt=[0.0, 2.9, -1.3])
mv("seol", 33.88, 35.56, "idle", at=SEx, yaw=-0.35, face=[[0, "soft"], [1.1, "tender"]], lookAt=[0.0, 2.9, -1.3])
shot(33.88, GAR, PAIR([0.0, 1.62, -0.2], az=0, el=6, dist=4.8, fov=38, to={"dist": 4.2, "el": 4}, p={"dist": 7.0, "to": {"dist": 6.6}}), "pair", sub="bc")
card("ext", 33.92, 37.36, side="l", y=0.07, scale=0.85, at={"graph": 33.92, "ext": W(11, 2), "zero": W(11, 5)}, p={"y": 0.05})
# BOMI pauses at the top and turns to SEOL
mv("bomi", 35.56, 37.38, "idle", yaw=0.95, face=[[0, "breath"], [0.7, "tender"]], look="seol", headTo="seol", headAmt=0.75)
mv("seol", 35.56, 36.2, "idle", yaw=-0.6, face="tender", lookAt=[0.0, 2.9, -1.3])
shot(35.56, GAR, CUc("bomi", az=28, dist=1.0, fov=27, offset=[0.0, -0.06, 0], p={"dist": 1.35}), "cu", sub="br")
mood(36.2, "dv_still", 0.25)
# "기울기는 영": both hands held at the same height, the line between their hands level (slope 0)
mv("bomi", 36.2, 37.38, "handTo", yaw=1.2, side="L", both=True, with_="seol", keys=[[0, 0.2], [0.45, 1.0]], dy=-0.1, fwd=0.0, fingers="up", lean=0.6, face=[[0, "breath"], [0.6, "tender"]], look="seol", headTo="seol", headAmt=0.75)
mv("seol", 36.2, 37.38, "handTo", yaw=-1.2, side="R", both=True, with_="bomi", keys=[[0, 0.2], [0.45, 1.0]], dy=-0.1, fwd=0.0, fingers="up", lean=0.6, face=[[0, "breath"], [0.5, "warm"]], look="bomi", headTo="bomi", headAmt=0.75)
shot(36.2, GAR, PAIR([0.0, 1.3, 0.55], az=0, el=4, dist=2.5, fov=28, to={"dist": 2.3}, p={"dist": 3.2}), "cu", sub="bc")
letterbox.append({"t0": 36.2, "t1": 37.38})
singers["11"] = ["seol"]

# ================================================================================================
# F · 37.38-41.26 final hook on the stairs: SEOL comes down to BOMI, they reach and almost touch
# ================================================================================================
mood(37.38, "dv_stairs", 0.1)
flashes.append({"t": 37.4, "color": "#fff0f6", "amt": 0.16, "decay": 8})
ev("stairline", 37.38, 41.26)
mv("bomi", 37.38, 39.76, "idle", at=[tread(5), zB], yaw=1.2, face=[[0, "longing"], [1.2, "tender"]], look="seol", headTo="seol", headAmt=0.75, **SG)
mv("seol", 37.38, 38.8, "idle", at=[tread(9), zS], yaw=-1.25, face=[[0, "tender"], [0.8, "warm"]], look="bomi", headTo="bomi", headAmt=0.75, **SG)
shot(37.38, STR, CUc("bomi", az=-30, el=12, dist=1.15, fov=28, p={"dist": 1.5}), "cu", sub="bl")
mv("seol", 38.8, 40.2, "goto", to=[[tread(8), zS], [tread(7), zS]], stride=0.5, endYaw=-1.25, face=[[0, "warm"], [0.8, "tender"]], look="bomi", headTo="bomi", headAmt=0.7, **SG)
shot(38.8, STR, CUc("seol", az=30, el=-6, dist=1.15, fov=28, p={"dist": 1.5}), "cu", sub="br")
NEAR = W(12, 4)
mv("seol", 40.2, 41.26, "handTo", side="L", with_="bomi", keys=[[0, 0.3], [NEAR - 40.2, 0.84]], dy=-0.05, fwd=0.0, hs="open", face=[[0, "tender"], [NEAR - 40.2, "longing"]], look="bomi", headTo="bomi", headAmt=0.75, **SG)
mv("bomi", 39.76, 41.26, "handTo", side="R", with_="seol", keys=[[0, 0.0], [NEAR - 39.76 + 0.05, 0.84]], dy=-0.05, fwd=0.0, hs="open", other="heart", face=[[0, "flutter"], [NEAR - 39.76 + 0.1, "longing"]], look="seol", headTo="seol", headAmt=0.75, **SG)
ev("thread", 39.76, 41.26, a="bomi:R", b="seol:L", amt=0.6)
shot(39.76, STR, PAIR([tread(6) - 0.1, th(6) + 1.22, 0.05], az=6, el=5, dist=2.6, fov=31, to={"dist": 2.35}, p={"dist": 3.6, "to": {"dist": 3.3}}), "pair", sub="bc")
singers["12"] = ["bomi", "seol"]

# ================================================================================================
# F2 · 41.26-52.45 the final tangent stage: secant -> tangent in its final form; faces close; hand in hand
# ================================================================================================
STG = "dv_stage"
mood(41.26, "dv_ridge", 0.12)
flashes.append({"t": 41.3, "color": "#ffe8f4", "amt": 0.22, "decay": 7})
# the walkable curve y = A f((x - ox)/B) (mirror of props_deriv.js RIDGE); SEOL stands at P (u = 0), BOMI starts at
# Q (u = -1.6) and walks along the curve toward her; the light line between their hands is a secant of the ridge
RG = dict(ox=0.3, zc=-0.4, A=0.63, B=1.4)
def rx(u): return r(RG["ox"] + u * RG["B"])
RGD = dict(ground="ridge")   # gentle slope: ordinary step height (the stair lift raised the knee, Q1)
zR = -0.32
MERGE = W(13, 3)
Q_END = 0.6 / RG["B"]                                  # BOMI stops 0.6 m from SEOL: Δx = 0.43 in curve units
HKS = [[0, 1.6], [41.4, r(Q_END), 2.25], [43.65, 0.0, MERGE - 43.65]]
hc(41.26, 52.45, [RG["ox"], 1.0, -3.4], 2.2, HKS, pts=True, sec=True, legs=[41.4, 42.0], labels=True, mergeAt=MERGE, tanLabel=True, secLabel=True, fout=0.03)   # ends on a hard cut: a visible fade dimmed the glow on their hair 0.3 s early   # owner: the converging gold rings were too busy
ev("tbeam", MERGE, 45.1, at=[RG["ox"], 1.0 + 2.2, -3.42], L=17.0, grow=1.2)
ev("marks", 41.26, 45.1)
walk = [[rx(-1.6 + (1.6 - Q_END) * k / 4), zR] for k in range(1, 5)]
mv("seol", 41.26, MERGE, "reachTo", at=[rx(0), zR], yaw=-0.15, side="R", with_="bomi", keys=[[0, 0.0], [0.6, 1.0]], face=[[0, "tender"], [1.5, "longing"]], look="bomi", headTo="bomi", headAmt=0.5, **RGD)
mv("bomi", 41.26, MERGE, "reachTo", at=[rx(-1.6), zR], yaw=0.85, side="L", with_="seol", keys=[[0, 0.0], [0.5, 1.0]], walk=True, noTurn=True, to=walk, stride=0.45, forceEnd=True, endYaw=0.15,
   face=[[0, "longing"], [1.4, "flutter"]], look="seol", headTo="seol", headAmt=0.5, **RGD)
ev("thread", 41.3, MERGE + 0.4, a="bomi:L", b="seol:R", touch=MERGE, amt=0.85)
shot(41.26, STG, WIDEc([-0.7, 2.0, -1.4], az=0, el=6, dist=8.0, fov=40, to={"dist": 7.4}, p={"dist": 11.5, "to": {"dist": 10.8}}), "full", sub="bc")
shot(42.2, STG, PAIR([-0.75, 1.45, zR], az=0, el=5, dist=3.9, fov=34, to={"dist": 3.4, "target": [-0.35, 1.5, zR]}, p={"dist": 6.0, "to": {"dist": 5.4}}), "pair", sub="bc")
card("sectan", 42.25, 45.05, side="r", y=0.03, scale=0.62, hk=HKS, p={"y": 0.05})   # small, in the corner: the faces come first
# "기울기": their inner hands join, the outer arms rise along one 45° line: the tangent, drawn with their bodies
mv("bomi", MERGE, 45.1, "slope", with_="seol", inner="L", deg=45, keys=[[0, 0.0], [0.5, 1.0]], face=[[0, "flutter"], [0.5, "smile"]], look="seol", headTo="seol", headAmt=0.45, **RGD)
mv("seol", MERGE, 45.1, "slope", with_="bomi", inner="R", deg=45, keys=[[0, 0.0], [0.5, 1.0]], face=[[0, "warm"], [0.4, "smile"]], look="bomi", headTo="bomi", headAmt=0.45, **RGD)
shot(MERGE, STG, PAIR([0.0, 1.95, -0.6], az=0, el=5, dist=5.2, fov=38, to={"dist": 4.7}, p={"dist": 7.4, "to": {"dist": 6.8}}), "pair", sub="bc")
singers["13"] = ["bomi", "seol"]
# 45.10 "변화하는 너의 그 순간까지" (owner): lying side by side on the giant graph paper, faces turned to each other,
# the near hands reaching across the y axis toward each other (keys < 0 = arm half extended); fingertips meet on "순간까지". SEOL flirts and winks,
# BOMI blushes and winks back with a giggle; SEOL goes shy. Heads toward +z, the y axis of the paper between them.
mood(45.1, "dv_paperLie", 0.05)
LZ = 0.55   # root (feet end) z; heads lie ~1.45 m further toward +z
# owner 2026-12-17: the hands passed through each other: they creep to an almost-touch (~3.5 cm) and the scene ends there
mv("bomi", 45.1, 48.64, "lieReach", at=[0.44, LZ], yaw=3.1416, lie=True, with_="seol", keys=[[0, -1.3], [1.2, -0.95], [2.4, -0.7], [3.4, -0.62]],
   face=[[0, "flutter"], [0.9, "bashful"], [1.4, "flirt"], [1.62, "winkL"], [1.95, "giggle"], [2.7, "tender"]], look="seol", headTo="seol", headAmt=0.9)
mv("seol", 45.1, 48.64, "lieReach", at=[-0.44, LZ], yaw=3.1416, lie=True, with_="bomi", keys=[[0, -1.3], [1.2, -0.95], [2.4, -0.7], [3.4, -0.62]],
   face=[[0, "tender"], [0.45, "flirt"], [0.85, "wink"], [1.2, "flirt"], [1.75, "bashful"], [2.9, "tender"]], look="bomi", headTo="bomi", headKeys=[[0, 0.9], [1.8, 0.9], [2.05, 0.3], [2.8, 0.9]])
HEADZ = LZ + 1.38
shot(45.1, PAP, PAIR([0.0, 0.1, HEADZ - 0.55], az=180, el=89, dist=2.05, fov=46, roll=-9, to={"dist": 1.85, "roll": 3}, p={"dist": 2.9, "to": {"dist": 2.65}}), "pair", sub="bc")
shot(45.75, PAP, PAIR([-0.44, 0.12, HEADZ], az=90, el=16, dist=0.85, fov=28, roll=90, p={"dist": 1.15}), "cu", sub="br")    # SEOL's face, from BOMI's side: the wink
shot(46.38, PAP, PAIR([0.44, 0.12, HEADZ], az=-90, el=16, dist=0.85, fov=28, roll=-90, p={"dist": 1.15}), "cu", sub="bl")    # BOMI's face, from SEOL's side: the wink back
# "순간까지": overhead again, the two hands closing the gap across the y axis
shot(47.06, PAP, PAIR([0.0, 0.1, HEADZ - 0.3], az=180, el=89, dist=1.55, fov=44, roll=7, to={"dist": 1.3, "roll": -2}, p={"dist": 2.3, "to": {"dist": 2.0}}), "pair", sub="bc")
singers["14"] = ["bomi"]
# "Differentiate me, 순간의 변화율" (owner): looking into each other's eyes they drift closer and closer, as if about to
# kiss; held a breath away in the a cappella stop. BOMI stands screen-right here (a fresh setup after the paper scene):
# BOMI stays three-quarter to the lens (eyes on SEOL, head only partly turned: in full profile her bob hides her face), SEOL in profile.
mood(48.64, "dv_ridge", 0.05)
mood(50.75, "dv_stop", 0.3)
letterbox.append({"t0": 50.75, "t1": 52.45})
for (t0_, t1_, x_, ln_, fb_, fs_) in ((48.64, 49.62, 0.29, 0.6, [[0, "warm"], [0.5, "flirt"]], [[0, "warm"], [0.6, "bashful"]]),
                                      (49.62, 50.75, 0.235, 0.85, [[0, "flirt"], [0.6, "flutter"]], [[0, "bashful"], [0.5, "tender"]]),
                                      (50.75, 52.45, 0.215, 1.1, [[0, "tender"], [0.5, "breath"]], [[0, "tender"], [0.6, "breath"]])):
    mv("bomi", t0_, t1_, "handTo", at=[x_, 0.72], yaw=-1.02, side="R", both=True, with_="seol", keys=[[0, 1.0]], dy=-0.4, fwd=0.0, lean=ln_, face=fb_, look="seol", headTo="seol", headAmt=0.3)
    mv("seol", t0_, t1_, "handTo", at=[-x_, 0.72], yaw=1.5, side="L", both=True, with_="bomi", keys=[[0, 1.0]], dy=-0.4, fwd=0.0, lean=ln_, face=fs_, look="bomi", headTo="bomi", headAmt=0.8)
shot(48.64, STG, PAIR([0.0, 1.47, 0.75], az=0, el=3, dist=1.6, fov=28, to={"dist": 1.45}, p={"dist": 1.75, "fov": 34, "offset": [0, 0.0, 0], "to": {"dist": 1.6}}), "cu", sub="bc")
shot(49.62, STG, CUc("bomi", az=-9, dist=0.85, fov=27, offset=[-0.12, -0.08, 0], p={"dist": 1.0, "az": -15, "offset": [0, -0.03, 0]}), "cu", sub="br")
shot(W(15, 2), STG, CUc("seol", az=33, dist=0.85, fov=27, offset=[0.12, -0.08, 0], p={"dist": 1.0, "az": 28, "offset": [0, -0.03, 0]}), "cu", sub="bl")
# a cappella "변화율": a breath apart, the camera creeping in
shot(50.75, STG, PAIR([0.0, 1.5, 0.75], az=0, el=2, dist=1.15, fov=26, to={"dist": 0.95}, p={"dist": 1.35, "fov": 34, "offset": [0, 0.0, 0], "to": {"dist": 1.2}}), "cu", sub="bc")
singers["15"] = ["bomi", "seol"]

# ================================================================================================
# G · 52.45-60.0 instrumental outro in the sunset classroom: the whole lesson written large on the blackboard,
# the two hand in hand beside it (school uniform again); a look to each other, to the lens; end title; fade
# ================================================================================================
mood(52.45, "dv_classEnd", 0.2)
SUM = {"type": "summary", "hk": [[0, 1.4], [52.8, 0.0, 1.8]], "at": {"title": 52.5, "graph": 52.55, "r1": 52.9, "r1b": 53.5, "r2": 54.2, "r3": 54.9, "r4": 55.6, "r5": 56.3}}
ev("board", 52.45, DUR + 1, card=SUM)
card("summary", 52.5, 57.4, only="portrait", side="c", y=0.06, scale=3.0, hk=SUM["hk"], at=SUM["at"])
BOo, SEo = [-2.6, -1.25], [-2.05, -1.25]
mv("bomi", 52.45, 57.4, "handTo", at=BOo, yaw=0.35, side="L", with_="seol", keys=[[0, 1.0]], dy=-0.46, fwd=0.06, gap=0.008, face=[[0, "warm"], [1.4, "smile"]], lookAt=[0.4, 1.9, -3.9])
mv("seol", 52.45, 57.4, "handTo", at=SEo, yaw=0.3, side="R", with_="bomi", keys=[[0, 1.0]], dy=-0.46, fwd=0.06, gap=0.008, face=[[0, "soft"], [1.6, "smile"]], lookAt=[0.4, 1.9, -3.9])
shot(52.45, CLS, WIDEc([-0.45, 1.75, -3.9], az=0, el=4, dist=7.0, fov=40, to={"dist": 6.7}, p={"target": [-2.3, 1.75, -1.25], "dist": 4.0, "to": {"dist": 3.8}}), "full", sub="bc")
shot(55.0, CLS, WIDEc([0.0, 1.95, -3.9], az=0, el=2, dist=5.0, fov=40, to={"dist": 4.9}, p={"target": [-2.3, 1.72, -1.25], "dist": 3.4, "to": {"dist": 3.2}}), "full", sub="bc")
# (owner: "마지막에도 거의 둘이 키스할것처럼 얼굴 가까이") they turn to each other, both hands, faces almost touching,
# eyes half closed; at the last second BOMI glances to the lens with a wink (finalize split below)
mv("bomi", 57.4, DUR + 1, "handTo", at=[-2.46, -1.2], yaw=0.6, side="L", both=True, with_="seol", keys=[[0, 0.5], [0.5, 1.0]], dy=-0.4, fwd=0.0, lean=1.0, face=[[0, "flutter"], [0.6, "tender"], [1.1, "breath"]], look="seol", headTo="seol", headAmt=0.3)
mv("seol", 57.4, DUR + 1, "handTo", at=[-2.14, -1.2], yaw=-1.35, side="R", both=True, with_="bomi", keys=[[0, 0.5], [0.5, 1.0]], dy=-0.4, fwd=0.0, lean=1.0, face=[[0, "bashful"], [0.7, "tender"], [1.2, "breath"]], look="bomi", headTo="bomi", headAmt=0.55)
shot(57.4, CLS, PAIR([-2.31, 1.47, -1.17], az=0, el=2, dist=1.25, fov=28, to={"dist": 1.1}, p={"dist": 2.0, "fov": 34, "offset": [0, -0.25, 0], "to": {"dist": 1.85}}), "cu", sub="bc")
titles = [{"t0": 57.9, "t1": DUR + 0.05, "y": 0.14, "py": 0.16, "inD": 0.8, "hold": True}]
fades.append({"t0": 59.45, "t1": DUR + 0.02, "dir": "out"})

# ---------------- finalize ----------------
# a mood change that lands on a cut into a different set is a hard cut: no crossfade (a fade there washed the first
# frames of the new shot with the old set's sky / fog, which read as broken frames)
_sets = sorted(((sh["t0"], sh["set"]) for sh in shots), key=lambda x: x[0])
def _set_at(t_):
    cur = None
    for t0_, st_ in _sets:
        if t0_ <= t_ + 1e-6: cur = st_
    return cur
for m_ in moods:
    if any(abs(m_["t"] - t0_) < 0.02 for t0_, _ in _sets) and _set_at(m_["t"] - 0.05) not in (None, _set_at(m_["t"] + 0.01)):
        m_["fade"] = 0.0
# the end-of-song "look to the lens": split the last segments so gaze returns to the camera
for who, t_ in (("bomi", 59.0), ("seol", 59.1)):
    seg = CHO[who][-1]
    tail = {k: v for k, v in seg.items() if k not in ("look", "headTo", "headKeys", "at", "yaw")}
    tail["t0"], seg["t1"] = r(t_), r(t_)
    tail["face"] = [[0, "bright"], [0.12, "winkL"], [0.4, "bright"]] if who == "bomi" else "bashful"   # BOMI winks to the lens
    CHO[who].append(tail)
for segs in CHO.values():   # handTo partner field: 'with' is a Python keyword in kwargs
    for s_ in segs:
        if "with_" in s_: s_["with"] = s_.pop("with_")
for sh in shots:            # respectful framing: body / group shots never look up from below (head shots exempt)
    c_ = sh["cam"]
    head = isinstance(c_["target"], str) and c_["target"].split(":")[-1] in ("face", "eyes", "head")
    if not head and sh["kind"] not in ("cu",):
        if c_.get("el", 5) < 4: c_["el"] = 4
        if "to" in c_ and c_["to"].get("el", 10) < 4: c_["to"]["el"] = 4
for who, segs in CHO.items():
    segs.sort(key=lambda s: s["t0"])
    out = []
    for s in segs:
        if s["move"] == "goto": s["forceEnd"] = True
        if out and s["t0"] > out[-1]["t1"] + 1e-3:
            out.append({"t0": out[-1]["t1"], "t1": s["t0"], "move": "idle"})
        if out and s["t0"] < out[-1]["t1"]:
            out[-1]["t1"] = s["t0"]
        out.append(s)
    CHO[who] = [s for s in out if s["t1"] > s["t0"] + 1e-3]
shots.sort(key=lambda s: s["t0"])
for a_, b_ in zip(shots, shots[1:]):
    a_["t1"] = b_["t0"]
shots[-1]["t1"] = r(DUR + 1)
for i in range(len(AL)): singers.setdefault(str(i), ["bomi", "seol"])

tot = {}
for sh in shots: tot[sh["kind"]] = tot.get(sh["kind"], 0) + min(sh["t1"], DUR) - sh["t0"]
mix = {k: round(100 * v / DUR, 1) for k, v in sorted(tot.items())}

sb = {
    "song": "04-differenciate", "version": 1, "pick": {}, "world": "deriv", "bloomKnee": 0.2, "stepRipples": False, "titleText": {"en": "DIFFERENTIATE ME", "ko": "미분계수"},
    "note": "Generated by src/storyboard/deriv.py (docs/DIFFERENTIATE_DIRECTION.md). Editable; re-running overwrites.",
    "duration": DUR, "start": {"bomi": {"pos": BO0, "yaw": 0.15}, "seol": {"pos": SE0, "yaw": -0.2}},
    "title": title, "titles": titles, "moods": sorted(moods, key=lambda m: m["t"]), "shots": shots, "choreo": CHO, "science": [],
    "gd": [], "inserts": inserts, "tags": tags, "flashes": flashes, "fades": fades, "rings": rings, "letterbox": letterbox,
    "holos": [], "orbs": orbs, "whips": whips, "singers": singers, "tokens": [],
    "spectacle": spectacle, "words": words, "fixtures": fixtures, "swev": swev, "swconf": {}, "mcards": mcards, "shotMix": mix,
}
tmp = SONG / "storyboard.json.tmp"
tmp.write_text(json.dumps(sb, ensure_ascii=False, indent=1))
tmp.replace(SONG / "storyboard.json")
print(f"shots={len(shots)} cards={len(mcards)} ev={len(swev)} bomi={len(CHO['bomi'])} seol={len(CHO['seol'])} mix={mix}")
