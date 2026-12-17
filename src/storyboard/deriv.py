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
MOODS["dv_stage"] = dict(MOODS["final"], **off, skyTop="#090420", skyHorizon="#4a1d5c", glow="#ffc0e0", glowAmt=0.45, fog="#150a28", fogDensity=0.012, key=2.6, hemi=1.35, rim=2.2, rimA="#ff9ccb", rimB="#8fd0ff", particles=0.9, bloom=0.88, beatAmt=0.7)
MOODS["dv_stop"] = dict(MOODS["dv_stage"], key=2.1, hemi=0.95, glowAmt=0.2, particles=0.2, beatAmt=0.0, rim=2.5)
MOODS["dv_end"] = dict(MOODS["dv_stage"], glowAmt=0.55, particles=0.8, beatAmt=0.5)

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
TER = "dv_terrace"
mood(0.0, "dv_hushT", 0.01)
mood(2.0, "dv_twilight", 1.2)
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
# 6. "순간의 기울기": SEOL close, a glance to BOMI and down again
mv("seol", 7.2, 9.06, "idle", face=[[0, "breath"], [0.7, "bashful"]], look="bomi", headTo="bomi", headKeys=[[0, 0.7], [0.7, 0.1]])
mv("bomi", 7.2, 9.06, "idle", face="tender", look="seol", headTo="seol", headAmt=0.6)
shot(7.2, TER, CUc("seol", az=-16, dist=1.0, fov=27, offset=[-0.28, -0.06, 0], to={"dist": 0.92}, p={"offset": [0, -0.04, 0], "dist": 1.35}), "cu", sub="br")
singers.update({"0": ["bomi", "seol"], "1": ["bomi", "seol"]})
# 7. "변화하는": BOMI holds her gaze on SEOL
mv("bomi", 9.06, 12.24, "idle", face=[[0, "tender"], [1.6, "warm"]], look="seol", headTo="seol", headAmt=0.65)
shot(9.06, TER, CUc("bomi", az=24, dist=1.0, fov=27, offset=[0.2, -0.06, 0], to={"dist": 0.9, "az": 18}, p={"offset": [0, -0.04, 0], "dist": 1.35}), "cu", sub="bl")
# 8. "너의 그 순간까지": SEOL looks away first ... then back at BOMI with a small smile on "순간까지"
mv("seol", 9.06, 12.24, "idle", face=[[0, "bashful"], [W(2, 3) - 9.06, "breath"], [W(2, 3) - 9.06 + 0.5, "tender"]], lookAt=[1.9, 0.9, 1.6], headTo=[1.9, 1.1, 1.6], headKeys=[[0, 0.5], [W(2, 3) - 9.06 - 0.3, 0.5]])
mv("seol", W(2, 3) - 0.05, 12.24, "idle", face=[[0, "breath"], [0.4, "tender"]], look="bomi", headTo="bomi", headAmt=0.75)
shot(W(2, 1), TER, CUc("seol", az=-22, dist=0.95, fov=27, offset=[-0.2, -0.06, 0], p={"offset": [0, -0.04, 0], "dist": 1.3}), "cu", sub="br")
singers["2"] = ["seol"]
# 9. "Differentiate me" (the hush): they face each other; BOMI's hand drifts to her heart
mv("bomi", 12.24, 16.28, "heart", side="R", yaw=0.95, face=[[0, "flutter"], [1.0, "bashful"], [2.2, "tender"]], look="seol", headTo="seol", headAmt=0.5)
mv("seol", 12.24, 16.28, "goto", to=[[0.6, 0.35]], endYaw=-0.95, face=[[0, "tender"], [1.6, "warm"]], look="bomi", headTo="bomi", headAmt=0.5)
shot(12.24, TER, PAIR([-0.08, 1.42, 0.35], az=0, el=4, dist=3.3, fov=30, to={"dist": 2.9}, p={"dist": 4.6, "to": {"dist": 4.3}}), "pair", sub="bc")
# 10. "순간의 변화율": BOMI bust, the definition card
shot(W(3, 2), TER, BUST("bomi", az=36, el=4, dist=1.6, fov=30, offset=[0.32, 0.18, 0], p={"offset": [0, 0.25, 0], "dist": 1.45, "az": 48}), "bust", sub="bl")
card("inst", W(3, 2) - 0.02, 16.2, side="r", y=0.14, scale=1.05, at={"lhs": W(3, 2), "rhs": W(3, 3), "sub": W(3, 3) + 0.35}, p={"y": 0.07})
singers["3"] = ["bomi", "seol"]

# ================================================================================================
# B · 16.28-19.96 the limit garden: two separated points, rise over run, the secant = average rate of change
# ================================================================================================
GAR = "dv_garden"
mood(16.28, "dv_garden", 0.15)
BOg, SEg = [-1.3, 0.45], [0.95, 0.45]
hc(16.28, 19.96, [1.35, 0.62, -1.0], 1.5, [[0, 1.5]], pts=True, sec=[W(5, 0), W(5, 0) + 0.5], legs=[W(4, 0), W(4, 0) + 0.5], labels=True, secLabel=True)
ev("marks", 16.28, 19.96)
# 11. "델타 y 나누기 델타 x": BOMI shows Δy (hands one above the other), SEOL shows Δx (hands side by side)
mv("bomi", 16.28, 18.36, "span", at=BOg, yaw=0.2, axis="y", gap=[[0, 0.25], [W(4, 1) - 16.28, 0.6]], face=[[0, "curious"], [0.6, "smile"]], lookAt=[1.35, 1.9, -1.0])
mv("seol", 16.28, 18.36, "span", at=SEg, yaw=-0.2, axis="x", gap=[[0, 0.25], [W(4, 4) - 16.28, 0.7]], face=[[0, "cool"], [1.4, "soft"]], lookAt=[0.5, 1.45, -1.0])
shot(16.28, GAR, WIDEc([0.05, 1.45, -0.6], az=0, el=7, dist=6.6, fov=40, to={"dist": 6.1}, p={"dist": 9.6, "to": {"dist": 9.0}}), "full", sub="bc")
shot(W(4, 3), GAR, BUST("seol", az=-24, el=4, dist=1.75, fov=30, offset=[0.38, 0.12, 0], p={"offset": [0, 0.3, 0], "dist": 2.7}), "bust", sub="bl")
card("ratio", 16.32, 18.34, side="r", y=0.08, scale=0.95, hk=[[0, 1.5]], at={"dy": W(4, 1), "div": W(4, 2), "dx": W(4, 4)}, p={"y": 0.05})
singers["4"] = ["bomi"]
# 12. "두 점 사이 평균 변화율": still apart; they look at each other across the distance under the glowing secant
mv("bomi", 18.36, 19.96, "idle", yaw=0.55, face=[[0, "longing"], [0.8, "tender"]], look="seol", headTo="seol", headAmt=0.6)
mv("seol", 18.36, 19.96, "idle", yaw=-0.55, face=[[0, "tender"], [0.9, "bashful"]], look="bomi", headTo="bomi", headAmt=0.6)
shot(18.36, GAR, PAIR([-0.15, 1.5, 0.45], az=0, el=6, dist=4.4, fov=34, to={"dist": 4.1}, p={"dist": 6.8, "to": {"dist": 6.4}}), "pair", sub="bc")
card("avg", 18.4, 19.92, side="c", y=0.05, scale=0.85, at={"avg": W(5, 3), "frac": W(5, 3) + 0.15, "sec": W(5, 4)}, p={"y": 0.05})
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
mv("bomi", 22.75, 24.92, "handTo", side="R", with_="seol", keys=[[0, 0.0], [TOUCH - 22.75 - 0.6, 0.35], [TOUCH - 22.75 - 0.1, 0.9], [TOUCH - 22.75 + 0.15, 1.0]], dy=0.0, fwd=0.0, hs="open", other="heart", face=[[0, "flutter"], [TOUCH - 22.75 + 0.2, "tender"]], look="seol", headTo="seol", headAmt=0.75, **SG)
mv("seol", 22.95, 24.92, "handTo", side="L", with_="bomi", keys=[[0, 0.0], [TOUCH - 22.95 - 0.5, 0.3], [TOUCH - 22.95 - 0.1, 0.9], [TOUCH - 22.95 + 0.15, 1.0]], dy=0.0, fwd=0.0, hs="open", face=[[0, "breath"], [TOUCH - 22.95 + 0.15, "flutter"], [TOUCH - 22.95 + 0.8, "tender"]], look="bomi", headTo="bomi", headAmt=0.75, **SG)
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
# 18. product rule: panels f (rose, BOMI) and g (blue, SEOL) slide together on "더하기"
ev("panels", W(9, 0), 30.26, join=W(9, 5))
mv("bomi", 26.68, 28.2, "span", axis="x", gap=[[0, 0.3], [0.5, 0.75]], face=[[0, "proud"], [0.8, "smile"]], lookAt=[-1.4, 1.9, -2.4])
mv("seol", 26.68, 28.2, "idle", face="soft", look="bomi", headTo="bomi", headAmt=0.5)
shot(26.68, HAL, BUST("bomi", az=18, el=5, dist=1.75, fov=30, offset=[-0.42, 0.16, 0], p={"offset": [0, 0.32, 0], "dist": 2.7}), "bust", sub="br")
card("product", 26.72, 30.2, side="l", y=0.1, scale=0.85, at={"lhs": W(9, 0), "t1": W(9, 2), "plus": W(9, 5), "t2": W(9, 6)}, p={"y": 0.05})
mv("seol", 28.2, 29.16, "span", axis="x", gap=[[0, 0.7], [0.6, 0.2]], face=[[0, "cool"], [0.5, "smile"]], look="bomi", headTo="bomi", headAmt=0.45)
mv("bomi", 28.2, 29.16, "idle", face="warm", look="seol", headTo="seol", headAmt=0.55)
shot(28.2, HAL, CUc("seol", az=-14, dist=1.0, fov=27, offset=[-0.3, -0.06, 0], p={"offset": [0, -0.04, 0], "dist": 1.35}), "cu", sub="br")
# shoulders nearly touching, a shared smile as the two panels join
mv("bomi", 29.16, 30.26, "idle", face=[[0, "smile"], [0.5, "bashful"]], look="seol", headTo="seol", headAmt=0.6)
mv("seol", 29.16, 30.26, "idle", face=[[0, "smile"], [0.4, "warm"]], look="bomi", headTo="bomi", headAmt=0.6)
shot(29.16, HAL, PAIR([0.05, 1.42, 0.6], az=4, el=4, dist=2.1, fov=30, offset=[-0.3, 0, 0], p={"offset": [0, -0.05, 0], "dist": 3.7}), "pair", sub="br")
singers["9"] = ["bomi", "seol"]
# 19. chain rule: nested frames, outer f (rose) around inner g (blue); BOMI draws the outer, SEOL the inner
ev("nest", 30.26, 33.88, outer=W(10, 2), inner=W(10, 5))
mv("bomi", 30.26, 31.54, "span", axis="pts", gap=[[0, 0.3], [0.6, 0.85]], h=-0.05, face=[[0, "playful"], [0.6, "smile"]], look="seol", headTo="seol", headAmt=0.35)
mv("seol", 30.26, 31.54, "idle", face="soft", look="bomi", headTo="bomi", headAmt=0.5)
shot(30.26, HAL, PAIR([0.05, 1.5, 0.3], az=0, el=7, dist=4.6, fov=36, to={"dist": 4.2}, offset=[-0.55, 0, 0], p={"offset": [0, 0.1, 0], "dist": 6.6}), "pair", sub="br")
card("chain", 30.3, 33.84, side="l", y=0.1, scale=0.85, at={"lhs": W(10, 0), "outer": W(10, 2), "times": W(10, 4), "inner": W(10, 5)}, p={"y": 0.05})
mv("bomi", 31.54, 32.76, "idle", face=[[0, "smile"], [0.6, "tender"]], look="seol", headTo="seol", headAmt=0.7)
mv("seol", 31.54, 32.76, "idle", face="soft", look="bomi", headTo="bomi", headAmt=0.55)
shot(31.54, HAL, CUc("bomi", az=26, dist=1.0, fov=27, offset=[-0.26, -0.06, 0], p={"offset": [0, -0.04, 0], "dist": 1.35}), "cu", sub="br")
mv("seol", 32.76, 33.88, "span", axis="pts", gap=[[0, 0.35], [0.5, 0.18]], h=0.0, face=[[0, "cool"], [0.5, "bashful"]], look="bomi", headTo="bomi", headAmt=0.45)
mv("bomi", 32.76, 33.88, "idle", face="warm", look="seol", headTo="seol", headAmt=0.6)
shot(32.76, HAL, CUc("seol", az=-24, dist=1.05, fov=27, offset=[-0.3, -0.08, 0], p={"offset": [0, -0.04, 0], "dist": 1.4}), "cu", sub="br")
singers["10"] = ["bomi"]

# ================================================================================================
# E2 · 33.88-37.38 back in the limit garden: the interior extremum; the a cappella "기울기는 영" is a still
# moment of eye contact under the horizontal gold tangent
# ================================================================================================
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
mv("seol", 36.2, 37.38, "idle", yaw=-0.95, face=[[0, "breath"], [0.5, "warm"]], look="bomi", headTo="bomi", headAmt=0.75)
shot(36.2, GAR, PAIR([0.0, 1.47, 0.55], az=0, el=3, dist=1.95, fov=28, to={"dist": 1.8}, p={"dist": 3.0}), "cu", sub="bc")
singers["11"] = ["seol"]

# ================================================================================================
# F · 37.38-41.26 final hook on the stairs: now SEOL comes down to BOMI and takes her hand
# ================================================================================================
mood(37.38, "dv_stairs", 0.1)
flashes.append({"t": 37.4, "color": "#fff0f6", "amt": 0.16, "decay": 8})
ev("stairline", 37.38, 41.26)
mv("bomi", 37.38, 39.76, "idle", at=[tread(5), zB], yaw=1.2, face=[[0, "longing"], [1.2, "tender"]], look="seol", headTo="seol", headAmt=0.75, **SG)
mv("seol", 37.38, 38.8, "idle", at=[tread(9), zS], yaw=-1.25, face=[[0, "tender"], [0.8, "warm"]], look="bomi", headTo="bomi", headAmt=0.75, **SG)
shot(37.38, STR, CUc("bomi", az=-30, el=12, dist=1.15, fov=28, p={"dist": 1.5}), "cu", sub="bl")
mv("seol", 38.8, 40.2, "goto", to=[[tread(8), zS], [tread(7), zS]], stride=0.5, endYaw=-1.25, face=[[0, "warm"], [0.8, "tender"]], look="bomi", headTo="bomi", headAmt=0.7, **SG)
shot(38.8, STR, CUc("seol", az=30, el=-6, dist=1.15, fov=28, p={"dist": 1.5}), "cu", sub="br")
HOLD = W(12, 4)
mv("seol", 40.2, 41.26, "handTo", side="L", with_="bomi", keys=[[0, 0.3], [HOLD - 40.2, 1.0]], dy=-0.12, fwd=0.0, face=[[0, "tender"], [HOLD - 40.2, "warm"]], look="bomi", headTo="bomi", headAmt=0.75, **SG)
mv("bomi", 39.76, 41.26, "handTo", side="R", with_="seol", keys=[[0, 0.0], [HOLD - 39.76 + 0.05, 1.0]], dy=-0.12, fwd=0.0, other="heart", face=[[0, "flutter"], [HOLD - 39.76 + 0.1, "bashful"], [HOLD - 39.76 + 0.5, "warm"]], look="seol", headTo="seol", headAmt=0.75, **SG)
ev("thread", 39.76, 41.26, a="bomi:R", b="seol:L", touch=HOLD + 0.05, amt=0.6)
shot(39.76, STR, PAIR([tread(6) - 0.1, th(6) + 1.22, 0.05], az=6, el=5, dist=2.6, fov=31, to={"dist": 2.35}, p={"dist": 3.6, "to": {"dist": 3.3}}), "pair", sub="bc")
singers["12"] = ["bomi", "seol"]

# ================================================================================================
# F2 · 41.26-52.45 the final tangent stage: secant -> tangent in its final form; faces close; hand in hand
# ================================================================================================
STG = "dv_stage"
mood(41.26, "dv_stage", 0.12)
flashes.append({"t": 41.3, "color": "#ffe8f4", "amt": 0.22, "decay": 7})
BOs, SEs = [-0.36, 0.7], [0.36, 0.7]
MERGE = W(13, 3)
HKS = [[0, 1.6], [41.5, 0.0, MERGE - 41.5]]
hc(41.26, DUR + 1, [0.36 + 0.3, 1.0, -3.4], 2.2, HKS, pts=True, sec=True, legs=[41.4, 42.0], labels=True, mergeAt=MERGE, tanLabel=True, secLabel=True, rings=[42.4, 43.4])
ev("tbeam", MERGE, DUR + 1, at=[0.66, 1.0 + 2.2, -3.42], L=17.0, grow=1.2)
ev("marks", 41.26, DUR + 1)
# side by side, hand in hand, looking up at the curve as Q slides toward P
mv("bomi", 41.26, 43.12, "handTo", at=BOs, yaw=0.05, side="L", with_="seol", keys=[[0, 1.0]], dy=-0.46, fwd=0.06, face=[[0, "curious"], [1.0, "soft"]], lookAt=[-1.2, 3.0, -3.4])
mv("seol", 41.26, 43.12, "handTo", at=SEs, yaw=-0.05, side="R", with_="bomi", keys=[[0, 1.0]], dy=-0.46, fwd=0.06, face="soft", lookAt=[0.4, 3.2, -3.4])
shot(41.26, STG, WIDEc([0.0, 2.0, -1.2], az=0, el=6, dist=8.6, fov=40, to={"dist": 7.8}, p={"dist": 12.5, "to": {"dist": 11.5}}), "full", sub="bc")
# BOMI turns from the curve to SEOL
mv("bomi", 42.2, 43.12, "handTo", side="L", with_="seol", keys=[[0, 1.0]], dy=-0.46, fwd=0.06, face=[[0, "flutter"], [0.5, "tender"]], look="seol", headTo="seol", headAmt=0.8)
shot(42.2, STG, CUc("bomi", az=28, dist=0.95, fov=27, offset=[0.22, -0.06, 0], p={"offset": [0, -0.04, 0], "dist": 1.3}), "cu", sub="bl")
card("sectan", 42.25, 45.05, side="r", y=0.08, scale=0.8, hk=HKS, p={"y": 0.05})
# they turn to face each other, both hands held; the tangent locks on "기울기", slow dolly-in
mv("bomi", 43.12, 43.9, "goto", to=[[-0.27, 0.7]], endYaw=1.2, face="tender", look="seol", headTo="seol", headAmt=0.8)
mv("bomi", 43.9, 48.64, "handTo", yaw=1.2, side="L", both=True, with_="seol", keys=[[0, 0.3], [0.5, 1.0]], dy=-0.4, fwd=0.0, lean=0.8, face=[[0, "flutter"], [0.7, "warm"]], look="seol", headTo="seol", headAmt=0.8)
mv("seol", 43.12, 43.9, "goto", to=[[0.27, 0.7]], endYaw=-1.2, face="tender", look="bomi", headTo="bomi", headAmt=0.8)
mv("seol", 43.9, 48.64, "handTo", yaw=-1.2, side="R", both=True, with_="bomi", keys=[[0, 0.3], [0.5, 1.0]], dy=-0.4, fwd=0.0, lean=0.8, face=[[0, "tender"], [0.3, "warm"]], look="bomi", headTo="bomi", headAmt=0.8)
shot(43.12, STG, PAIR([0.0, 1.95, 0.3], az=0, el=5, dist=4.4, fov=36, to={"dist": 2.0, "target": [0.0, 1.48, 0.7]}, p={"dist": 6.4, "to": {"dist": 3.6, "target": [0.0, 1.4, 0.7]}}), "pair", sub="bc")
singers["13"] = ["bomi", "seol"]
# 45.10 "변화하는": SEOL now holds the gaze (no looking away any more)
shot(45.1, STG, CUc("seol", az=-34, dist=0.9, fov=27, offset=[0.0, -0.05, 0], p={"dist": 1.25}), "cu", sub="br")
shot(46.38, STG, CUc("bomi", az=34, dist=0.9, fov=27, offset=[0.0, -0.05, 0], p={"dist": 1.25}), "cu", sub="bl")
# "순간까지": the joined hands and both faces, intimate two-shot from the side
shot(47.06, STG, PAIR([0.0, 1.25, 0.7], az=24, el=8, dist=1.9, fov=30, to={"az": 16}, p={"dist": 3.2}), "pair", sub="bc")
singers["14"] = ["bomi"]
# "Differentiate me": closer still, foreheads near; the last "변화율" a cappella, held still
mood(50.75, "dv_stop", 0.3)
mv("bomi", 48.64, 52.45, "handTo", side="L", both=True, with_="seol", keys=[[0, 1.0]], dy=-0.4, fwd=0.0, lean=1.0, face=[[0, "warm"], [1.8, "bashful"], [2.6, "tender"]], look="seol", headTo="seol", headAmt=0.85)
mv("seol", 48.64, 52.45, "handTo", side="R", both=True, with_="bomi", keys=[[0, 1.0]], dy=-0.4, fwd=0.0, lean=1.0, face=[[0, "warm"], [2.0, "tender"]], look="bomi", headTo="bomi", headAmt=0.85)
shot(48.64, STG, PAIR([0.0, 1.5, 0.7], az=0, el=3, dist=1.75, fov=28, to={"dist": 1.6}, p={"dist": 2.7, "fov": 34, "offset": [0, -0.3, 0], "to": {"dist": 2.5}}), "cu", sub="bc")
shot(W(15, 2), STG, PAIR([0.0, 1.5, 0.7], az=0, el=2, dist=1.3, fov=26, to={"dist": 1.22}, offset=[0, 0.02, 0], p={"dist": 2.15, "fov": 34, "offset": [0, -0.3, 0], "to": {"dist": 2.0}}), "cu", sub="bc")
singers["15"] = ["bomi", "seol"]

# ================================================================================================
# G · 52.45-60.0 outro: hand in hand under the tangent; the closing definition; the end title; fade
# ================================================================================================
mood(52.45, "dv_end", 0.2)
flashes.append({"t": 52.5, "color": "#fff2f8", "amt": 0.14, "decay": 6})
mv("bomi", 52.45, 55.22, "handTo", yaw=0.15, side="L", with_="seol", keys=[[0, 0.6], [0.6, 1.0]], dy=-0.46, fwd=0.06, face=[[0, "warm"], [1.2, "smile"]], look="seol", headTo="seol", headAmt=0.5)
mv("seol", 52.45, 55.22, "handTo", yaw=-0.15, side="R", with_="bomi", keys=[[0, 0.6], [0.6, 1.0]], dy=-0.46, fwd=0.06, face=[[0, "warm"], [1.4, "smile"]], look="bomi", headTo="bomi", headAmt=0.45)
shot(52.45, STG, WIDEc([0.0, 2.1, -1.4], az=0, el=7, dist=9.0, fov=40, to={"dist": 7.6, "el": 9}, p={"dist": 13.0, "to": {"dist": 11.6}}), "full", sub="bc")
card("final", 52.7, 55.2, side="c", y=0.05, scale=0.8, at={"lhs": 52.7, "rhs": 53.4}, p={"y": 0.05})
ev("floorpulse", 52.5)
# they look at each other, then to the lens together (ending fairy, hand in hand)
mv("bomi", 55.22, DUR + 1, "handTo", side="L", with_="seol", keys=[[0, 1.0]], dy=-0.46, fwd=0.06, face=[[0, "smile"], [1.4, "bright"]], look="seol", headTo="seol", headKeys=[[0, 0.5], [1.3, 0.0]])
mv("seol", 55.22, DUR + 1, "handTo", side="R", with_="bomi", keys=[[0, 1.0]], dy=-0.46, fwd=0.06, face=[[0, "warm"], [1.5, "bright"]], look="bomi", headTo="bomi", headKeys=[[0, 0.5], [1.4, 0.0]])
CHO["bomi"][-1]["lookCamAt"] = 1.3
shot(55.22, STG, PAIR([0.0, 1.32, 0.7], az=0, el=6, dist=2.5, fov=30, to={"dist": 2.25}, p={"dist": 3.9, "to": {"dist": 3.6}}), "bust", sub="bc")
shot(57.84, STG, PAIR([0.0, 1.5, 0.7], az=0, el=3, dist=1.5, fov=28, to={"dist": 1.38}, p={"dist": 2.6, "to": {"dist": 2.4}}), "cu", sub="bc")
titles = [{"t0": 55.4, "t1": DUR + 0.05, "y": 0.14, "py": 0.16, "inD": 0.9, "hold": True}]
fades.append({"t0": 59.45, "t1": DUR + 0.02, "dir": "out"})

# ---------------- finalize ----------------
# the end-of-song "look to the lens": split the last segments so gaze returns to the camera
for who, t_ in (("bomi", 56.5), ("seol", 56.6)):
    seg = CHO[who][-1]; seg.pop("lookCamAt", None)
    tail = {k: v for k, v in seg.items() if k not in ("look", "headTo", "headKeys", "at", "yaw")}
    tail["t0"], seg["t1"] = r(t_), r(t_)
    tail["face"] = "bright"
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
    "song": "04-differenciate", "version": 1, "pick": {}, "world": "deriv", "titleText": {"en": "DIFFERENTIATE ME", "ko": "미분계수"},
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
