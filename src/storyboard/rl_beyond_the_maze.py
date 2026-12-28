"""Storyboard generator for BEYOND THE MAZE (강화학습 remake, HAEON + YUL). Direction: docs/BEYOND_THE_MAZE_DIRECTION.md.

Positions come from songs/<id>/maze.json (the same file the renderer builds the walls from), cut times from beats.json, line
times from alignment.json. Landscape and portrait have separate shot lists over one performance. RL-01 .. RL-18 map to the
blocks below. Numbers on screen are never typed here: events name a quantity ("Q.S0.B") and mazemath.js evaluates it.
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import MOODS, r, cam  # noqa: E402

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/00-reinforcementlearning-beyond-the-maze")
MZ = json.loads((SONG / "maze.json").read_text())
BT = json.loads((SONG / "beats.json").read_text())
BEATS, DUR, PI = list(BT["beats"]), BT["duration"], math.pi
while BEATS[-1] + 0.418 < DUR: BEATS.append(round(BEATS[-1] + 0.418, 3))   # the detector stops at 44.54 s; the tempo is constant
N, S, E_, W_ = PI, 0.0, PI / 2, -PI / 2        # facing (yaw 0 = +z = south)


def B(t):
    """nearest beat, 10 ms before the first frame of the new shot: a cut and its teleports never straddle a frame"""
    return round(round(min(BEATS, key=lambda b: abs(b - t)) * 30) / 30 - 0.01, 3)
def xz(c): return [(c[0] - MZ["origin"][0]) * MZ["cell"], (c[1] - MZ["origin"][1]) * MZ["cell"]]
def st(s): return xz(MZ["states"][s]["cell"])
def via(s, a): return [xz(c) for c in MZ["actions"][s][a]["via"]]


S0, S1, S2, TA, TB, DC = (st(s) for s in ("S0", "S1", "S2", "TA", "TB", "DC"))
TC = [(a + b) / 2 for a, b in zip(xz(MZ["terrace"]["from"]), xz(MZ["terrace"]["to"]))]
TY = MZ["terrace"]["height"]

moods, land, port, swev, overlays, props, contacts, flashes = ([] for _ in range(8))
CHO = {"haeon": [], "yul": []}
base = dict(MOODS["verse"], gridAmt=0.0, netAmt=0.0, beatAmt=0.25, skyTop="#050720", skyHorizon="#2a2f7a", glow="#8ea6ff", glowAmt=0.22, fog="#171a48", fogDensity=0.011,
            key=2.35, hemi=1.25, rim=2.0, rimA="#b7a2ff", rimB="#8fd0ff", particles=0.55, bloom=0.5, keyCol="#fff0e4")
MD = {
    "moon": base,
    "deep": dict(base, skyHorizon="#33246e", fog="#1a1440", rimA="#a07bff", key=2.15, hemi=1.1),
    "fail": dict(base, skyHorizon="#3a1f58", fog="#1f1238", rimA="#ff6d84", rimB="#9a86ff", key=2.0, hemi=1.0, glow="#ff6d84", glowAmt=0.12),
    "gold": dict(base, rimA="#ffdfb4", rimB="#d6c6ff", key=2.3, hemi=1.2, keyCol="#fff3e4", fog="#241c48", glow="#ffc97a", glowAmt=0.25),
    "stage": dict(base, beatAmt=0.8, particles=1.0, rimA="#c3a5ff", rimB="#ffd48c", key=2.45, bloom=0.55),
    "sanct": dict(base, rimA="#ffe2b8", rimB="#cfc0ff", key=2.2, hemi=1.15, keyCol="#fff2e2", fog="#2a2148", fogDensity=0.008, glow="#ffc97a", glowAmt=0.4, particles=1.1, bloom=0.52),
}

MD["map"] = dict(base, fogDensity=0.002, particles=0.2)


def mood(t, name, fade=0.01): moods.append({"t": r(t), "fade": fade, "name": name, **MD[name]})
def pc(target, dist=2.0, fov=40, **kw): return cam(target, dist=dist, fov=fov, **kw)
def shot(t0, t1, L, P, sub="bl", **kw):
    a, b = r(t0), r(t1)
    if L.get("target") in ("haeon:face", "yul:face") and "offset" not in L:   # keep the chin and the hair inside the frame
        L = dict(L, dist=r(L["dist"] * 1.24), offset=[0, -0.045, 0])
        if sub == "bl": L["sx"] = r(0.155 * L["dist"])
        if "dist" in L.get("to", {}): L["to"] = dict(L["to"], dist=r(L["to"]["dist"] * 1.24))
    P = dict(P)
    if P.get("target") in ("haeon:face", "yul:face"):       # vertical close-ups: chin above the subtitle band
        P["offset"] = [0, -0.095, 0]
        P["dist"] = r(P["dist"] * 1.32)
        if "dist" in P.get("to", {}): P["to"] = dict(P["to"], dist=r(P["to"]["dist"] * 1.32))
    P["p"] = {"fov": P["fov"]}                     # keep the authored vertical lens
    for lst, c, s_ in ((land, L, sub), (port, P, "bc")):
        lst.append({"t0": a, "t1": b, "zone": "city", "set": "maze", "cam": {"shake": 0.18, **c}, "sub": s_, **kw})


def ev(type_, t0, t1=None, **kw): swev.append({"type": type_, "t0": r(t0), **({"t1": r(t1)} if t1 is not None else {}), **kw})
def hud(kind, t0, t1, **kw): overlays.append({"kind": kind, "t0": r(t0), "t1": r(t1), **kw})
def mv(who, t0, t1, move, **kw): CHO[who].append({"t0": r(t0), "t1": r(t1), "move": move, **kw})
def put(who, t, p, yaw, t1, move="react", **kw): mv(who, t, t1, move, at=[r(p[0]), r(p[1])], yaw=r(yaw), **kw)
def walk(who, t0, t1, path, **kw):
    """continuous walk; with a cut (first=True) the member starts at path[0] already moving"""
    if kw.pop("cut", False):
        d = [path[1][0] - path[0][0], path[1][1] - path[0][1]]
        kw.update(at=[r(path[0][0]), r(path[0][1])], yaw=r(math.atan2(*d)), rollIn=True)
    mv(who, t0, t1, "travel", path=[[r(a), r(b)] for a, b in path], **kw)
def away(who, t0, t1): put(who, t0, [70 if who == "yul" else 74, 70], 0, t1, "idle")
def on(p, dx=0.0, dz=0.0): return [p[0] + dx, p[1] + dz]


def handoff(prop, giver, taker, at, t0, tm, tr, t1, d=0.03):
    g, k = [s_["at"] for s_ in CHO[giver.split(":")[0]] if "at" in s_][-1], at          # meet a little nearer to the giver, whose palm is under the crystal
    dx, dz = g[0] - k[0], g[1] - k[2]
    l = math.hypot(dx, dz)
    at = [k[0] + dx / l * d, k[1], k[2] + dz / l * d]
    contacts.append({"kind": "handoff", "prop": prop, "giver": giver, "taker": taker, "at": [r(v) for v in at], "t0": r(t0), "tm": r(tm), "tr": r(tr), "t1": r(t1)})
def crystal(id_, value, t0, t1, owner, scale=1.0, **kw): props.append({"id": id_, "kind": "crystal", "value": value, "t0": r(t0), "t1": r(t1), "owner": owner, "scale": scale, "grip": "palm", **kw})


GAP = 0.90            # distance between two members during a handoff
HY = 1.17             # height of the crystal at the handoff

# terrace frame (used by RL-01, 04, 08, 18)
FY = math.atan2(-0.6, -0.8)                       # facing: away from the moon, toward the camera; the maze lies behind them
FA = math.degrees(FY)
PX = [math.cos(FY), -math.sin(FY)]                # their left (screen right)
def ter(u, f=0.0): return [TC[0] + PX[0] * u + math.sin(FY) * f, TC[1] + PX[1] * u + math.cos(FY) * f]
def terc(u, y, f=0.0): p = ter(u, f); return [r(p[0]), r(TY + y), r(p[1])]

# ================= RL-01 · the known corridor, the unknown door =================
C1, C2, C3 = B(1.207), B(2.043), B(3.29)
mood(0, "moon")
walk("haeon", 0, C3, [[0, 1.9], S0, on(S0, -2.6)], cut=True, rollOut=True, headTo=[[0, "cam"], [0.42, [-1.6, 1.5, 0.0]], [1.75, [-5.0, 1.45, 0.0]]],
     face=[[0, "soft"], [0.5, "curious"], [1.5, "determined"], [2.2, "bright"]])
away("yul", 0, C1); away("yul", C2, C3)
put("yul", C1, ter(0.0), FY, C2, ground="sw", headTo=[[0, "cam"]], face=[[0, "cool"], [0.4, "playful"]])       # the Keeper has noticed
CHO["yul"].sort(key=lambda s_: s_["t0"])
ev("door", 1.35, 2.15, id="doorC"); ev("path", 0, 2.2, pts=[[0, 6.4], S0, TA], color="gold", grow=0.01, a=0.55, **{"in": 0.01})
ev("path", 1.5, C3, pts=[S0, on(S0, -3.2), [-6.4, 0], DC], color="violet", grow=1.8, a=0.8)
shot(0, C1, cam("haeon:face", 17, 2, 0.80, 28, offset=[0, -0.045, 0], sx=0.12, to={"dist": 0.70, "az": 10}, shake=0.1), pc("haeon:face", 0.72, 31, az=12, el=2, to={"dist": 0.62}, shake=0.1), see=["haeon"], autoCut=True)
shot(C1, C2, cam("yul:face", -20, 2, 0.80, 29, to={"az": -10, "dist": 0.72}), pc("yul:face", 0.84, 35, az=-16, el=2, to={"dist": 0.76}), see=["yul"], autoCut=True)
shot(C2, C3, cam("haeon:chest", pos=[-3.9, 1.62, 0.42], fov=36, offset=[0, 0.18, 0], to={"pos": [-4.75, 1.6, 0.42]}), pc("haeon:chest", pos=[-3.9, 1.62, 0.3], fov=50, offset=[0, 0.12, 0], to={"pos": [-4.75, 1.58, 0.3]}), see=["haeon"], autoCut=True, key=0.45)

# ================= RL-02 · the familiar route: +3 from YUL's hand; the far light =================
C4, C5, C6 = B(4.505), B(5.75), B(6.97)
mood(C3, "gold")
ev("path", C3, C5, pts=via("S0", "A"), color="gold", grow=0.01, a=0.7, **{"in": 0.01})
walk("haeon", C3, 3.95, [on(TA, -0.3), TA], cut=True, headTo=[[0, "prop:r3a"]], face="soft")
mv("haeon", 3.95, C5, "react", headTo=[[0, "prop:r3a"], [0.75, "yul"]], face=[[0, "curious"], [0.35, "amazed"], [0.9, "warm"]])
mv("haeon", C5, C6, "react", yaw=N, headTo=[7.0, 3.4, -16.0], face=[[0, "curious"], [0.5, "amazed"]])
put("yul", C3, on(TA, GAP), W_, C4, headTo=[[0, "haeon"]], face="playful"); mv("yul", C4, C5, "react", headTo="cam", headW=1.0, face=[[0, "cool"], [0.6, "playful"]]); mv("yul", C5, C6, "react", headTo="haeon", face="cool")
crystal("r3a", 3, C3, C6, "yul:R", labelOff=[[r(C4), r(C5)]])
handoff("r3a", "yul:R", "haeon:R", [TA[0] + GAP / 2, HY, 0.0], 3.1, 4.12, 4.36, 4.95)
hud("term", C3 + 0.1, C4, en="KNOWN ROUTE", ko="아는 길: 바로 받는 보상", place="tl", color="#ffd27a")
shot(C3, C4, cam([TA[0] + GAP / 2 - 0.2, 1.27, 0], 14, 5, 2.25, 31, to={"dist": 1.75, "az": 6}), pc([TA[0] + GAP / 2, 1.3, 0], 2.75, 50, az=12, el=5, to={"dist": 2.45}), sub="bc", see=["haeon", "yul"], autoCut=True)
shot(C4, C5, cam("yul:head", -12, 1, 0.62, 18, offset=[0, -0.012, 0], to={"fov": 12, "az": -18}), pc("yul:head", 0.66, 24, az=-12, el=1, offset=[0, -0.018, 0], sx=-0.002, to={"fov": 22, "az": -18}), see=["yul"], autoCut=True, sub="bc")   # extreme close-up on YUL's eyes (owner)
shot(C5, C6, cam([6.4, 1.75, -0.4], pos=[5.9, 2.3, 2.6], fov=38, to={"pos": [6.4, 6.6, 4.6], "target": [6.4, 1.6, -12.0]}), pc([6.4, 1.75, -0.4], pos=[5.6, 2.3, 2.6], fov=52, to={"pos": [5.4, 7.2, 4.8], "target": [6.4, 1.6, -11.0]}), see=["haeon"], autoCut=True, sub="bl")
ev("door", C5 - 0.5, C5 - 0.4, id="golden", open=0.55); ev("ghost", C5, C6, at=[6.4, 3.9, -13.6], scale=9.0, op=0.8, label="?")
ev("door", C6, C6 + 0.001, id="golden", open=0)

# ================= RL-03 · the dead end =================
D1, D2, D3, D4 = B(7.36), B(8.2), B(9.0), B(10.2)
mood(C6, "deep"); mood(D1, "fail", 0.5)
WALL = DC[1] - MZ["cell"] / 2 + MZ["wallT"] / 2
away("yul", C6, D4)
walk("haeon", C6, D2, [on(DC, 0, 2.2), on(DC, 0, 1.2)], cut=True, headTo=[[0, [DC[0], 1.5, WALL]]], face=[[0, "curious"], [0.55, "surprised"]])
put("haeon", D2, [DC[0] + 0.02, WALL + 0.39], N, D3, headTo=[[0, [DC[0] - 0.16, 1.42, WALL]], [0.55, [DC[0], 1.0, WALL]]], face=[[0, "worried"], [0.5, "thoughtful"]])
contacts.append({"kind": "touch", "who": "haeon:R", "at": [r(DC[0] + 0.17), 1.44, r(WALL)], "normal": [0, 0, 1], "from": r(D2), "t0": r(D2 - 0.3), "tm": r(D2 + 0.12), "tr": r(D3 - 0.12), "t1": r(D3 + 0.22)})
mv("haeon", D3, D3 + 0.62, "pivot", yawTo=S, dir=1, face=[[0, "thoughtful"], [0.3, "determined"]], headTo=[[0, [DC[0], 1.0, WALL]], [0.12, [DC[0] - 0.2, 1.5, 1.0]]])
walk("haeon", D3 + 0.62, D4, [on(DC, 0, -0.85)], rollOut=True, cadence=0.3, headTo=[DC[0], 1.5, 2.0], face="determined")
trail = [S0, on(S0, -6.4), DC, on(DC, 0, -0.9)]
ev("steps", D1, D4, pts=trail, color="red", a=0.8); ev("rune", D1 - 0.35, D4); ev("state", D1, D4, s="DC", color="red")
hud("term", D1, D2 + 0.4, en="DEAD END", ko="막다른 길: 보상 0", place="tl", color="#ff9aa6")
shot(C6, D1, cam("haeon:chest", pos=[DC[0] + 0.75, 2.0, 1.25], fov=42, offset=[0, 0.2, -1.4], to={"pos": [DC[0] + 0.6, 1.95, 0.95]}), pc("haeon:chest", pos=[DC[0] + 0.55, 2.0, 1.3], fov=58, offset=[0, 0.1, -1.4], to={"pos": [DC[0] + 0.45, 1.95, 1.0]}), see=["haeon"], autoCut=True, sub="bl")
shot(D1, D2, cam("haeon:head", 16, 3, 1.25, 32, offset=[0, -0.08, 0], to={"dist": 0.85}), pc("haeon:head", 1.45, 40, az=12, el=3, offset=[0, 0.0, 0], to={"dist": 0.95}), see=["haeon"], autoCut=True)
shot(D2, D3, cam("haeon:head", 78, 4, 1.15, 34, offset=[0, -0.08, -0.12], to={"az": 66}), pc("haeon:head", 1.25, 44, az=72, el=4, offset=[0, -0.1, -0.1], to={"az": 62}), see=["haeon"], autoCut=True, key=0.2)
shot(D3, D4, cam([DC[0], 1.28, WALL + 0.9], pos=[DC[0] + 0.5, 1.6, -1.35], fov=36, to={"target": "haeon:chest", "pos": [DC[0] + 0.35, 1.55, -0.2], "offset": [0, 0.15, 0]}), pc([DC[0], 1.2, WALL + 0.9], pos=[DC[0] + 0.3, 1.75, -1.0], fov=54, to={"target": "haeon:chest", "pos": [DC[0] + 0.2, 1.65, 0.3], "offset": [0, 0.05, 0]}), see=["haeon"], autoCut=True)

# ================= RL-04 · duet on the terrace =================
E1, E2 = B(11.86), B(13.47)
mood(D4, "stage"); flashes.append({"t": r(D4), "dur": 0.3, "amt": 0.35, "color": "#cdd8ff"})
for who, u in (("haeon", -0.5), ("yul", 0.9)):
    # recorded dance (tools/mocap, songs/<id>/motion): in unison, speed and start fitted to the beats
    put(who, D4, ter(u), FY, E2, "react", ground="sw", clip="dance", clip0=0.26, rate=1.08, face=[[0, "cool" if who == "yul" else "bright"], [1.2, "excited"], [2.4, "playful" if who == "yul" else "bright"]])
ev("pulse", E1, E2 + 0.4, at=TC, v=17)
shot(D4, E1, cam(terc(-0.05, 1.0), FA - 12, 4, 3.5, 34, to={"az": FA + 4, "dist": 3.3, "target": terc(0.25, 0.98)}), pc(terc(-0.2, 0.98), 4.9, 46, az=FA + 28, el=5, to={"dist": 4.7, "az": FA + 20, "target": terc(0.08, 0.98)}), sub="bc")
shot(E1, E2, cam(terc(0.3, 0.95), FA + 6, 9, 3.6, 38, to={"dist": 4.6, "el": 15, "az": FA - 6, "target": terc(0.15, 0.95)}), pc(terc(0.22, 0.95), 4.9, 50, az=FA + 14, el=8, to={"dist": 5.3, "el": 15, "az": FA + 2, "target": terc(0.45, 0.95)}), sub="bc")

# ================= RL-05 · state, action =================
G1, G2 = B(14.3), B(15.53)
mood(E2, "moon"); away("yul", E2, G2 - 0.0)
put("haeon", E2, on(S0, 0, 0.1), N, 14.62, "react", headTo=[[0, [3.0, 1.4, -1.6]], [0.3, [0.0, 1.4, -4.0]], [0.55, [-2.4, 1.4, -1.6]], [0.98, [3.0, 1.3, -0.4]]], face=[[0, "curious"], [0.5, "thoughtful"], [0.95, "aha"]])
walk("haeon", 14.62, G2, [on(S0, 1.0)], rollOut=True, headTo=[6.0, 1.4, 0.0], face="determined")
ev("state", E2 + 0.05, G2, s="S0", color="cyan"); ev("text", G1, G2, text="state S₀", at=[-0.72, 0.45, 0.8], size=0.3, color="cyan")
ev("arrow", 14.78, G2, at=on(S0, 2.0), yaw=E_, len=1.7, color="gold"); ev("text", 14.86, G2, text="action", at=[2.5, 0.95, -0.55], size=0.34, color="gold")
shot(E2, G1, cam("haeon:face", 14, 3, 0.78, 29, to={"az": 4, "dist": 0.7}), pc("haeon:face", 0.85, 34, az=10, el=3, to={"dist": 0.76}), see=["haeon"], autoCut=True)
shot(G1, G2, cam([0.35, 0.95, -0.6], pos=[0.1, 2.9, 3.3], fov=48, to={"pos": [0.2, 5.0, 3.7], "target": [0.5, 0.4, -0.9]}), pc([0.25, 0.9, -0.5], pos=[0.0, 3.2, 3.3], fov=66, to={"pos": [0.3, 5.6, 3.6], "target": [0.6, 0.4, -0.8]}), sub="br")

# ================= RL-06 · the environment answers: reward + next state =================
H1, H2, H3 = B(15.95), B(16.76), B(17.16)
mood(G2, "gold")
put("haeon", G2, TA, E_, H1, headTo="prop:r3b", face="soft")
mv("haeon", H1, H3, "react", headTo=[[0, "prop:r3b"], [0.55, "yul"]], face=[[0, "amazed"], [0.7, "bright"]])
put("yul", G2, on(TA, GAP), W_, H3, headTo="haeon", face=[[0, "cool"], [0.6, "warm"]])
crystal("r3b", 3, G2, H3, "yul:R"); handoff("r3b", "yul:R", "haeon:R", [TA[0] + GAP / 2, HY, 0.0], 15.0, 16.02, 16.3, 16.95)
ev("state", 16.24, H3, s="TA", color="cyan"); ev("text", 16.3, H3, text="next state", at=[TA[0] - 0.5, 0.62, 0.1], atP=[TA[0] + 0.38, 0.58, 0.1], size=0.19, color="cyan"); ev("path", G2, H3, pts=via("S0", "A"), color="gold", grow=0.01, a=0.7, **{"in": 0.01})
hud("term", G2 + 0.1, H3, en="reward  r = +3", ko="환경이 돌려주는 보상", place="tl")
shot(G2, H1, cam([TA[0] + 0.85, 1.36, 0.0], pos=[TA[0] - 1.05, 1.68, 0.78], fov=30, to={"pos": [TA[0] - 0.85, 1.66, 0.88]}), pc([TA[0] + 0.62, 1.3, 0.0], pos=[TA[0] - 1.1, 1.7, 0.85], fov=46, to={"pos": [TA[0] - 0.95, 1.66, 0.95]}), sub="br", see=["yul"], autoCut=True)
shot(H1, H2, cam([TA[0] + GAP / 2, 1.2, 0], 8, 12, 0.92, 32, to={"dist": 0.86, "el": 9}), pc([TA[0] + GAP / 2, 1.24, 0], 1.1, 46, az=10, el=10, to={"dist": 1.0}), sub="bc", see=[[TA[0] + GAP / 2, 1.2, 0]], autoCut=True)
shot(H2, H3, cam([TA[0] + 0.32, 0.98, 0], pos=[TA[0] + 1.15, 2.35, 2.2], fov=38), pc([TA[0] + 0.3, 0.95, 0], pos=[TA[0] + 0.95, 2.5, 2.3], fov=54), sub="bl", see=["haeon", "yul"], autoCut=True)

# ================= RL-07 · policy (YUL's episode) =================
I1, I2 = B(18.38), B(19.24)
mood(H3, "moon"); away("haeon", H3, I2)
walk("yul", H3, I2, [on(S2, -1.45), S2, on(S2, 0, -1.35)], cut=True, rollOut=True, headTo=[[0, [S2[0] + 0.4, 1.4, S2[1]]], [0.55, [S2[0], 1.45, S2[1] - 4]], [1.25, "cam"]], face=[[0, "cool"], [1.1, "playful"]])
for s_, yaw, p in (("S0", N, on(S0, 0, -0.35)), ("S1", E_, on(S1, 0.35)), ("S2", N, on(S2, 0, -0.55))):
    ev("arrow", H3, I2, at=p, yaw=yaw, len=1.5, color="violet"); ev("state", H3, I2, s=s_, color="violet")
hud("term", H3 + 0.1, I2 - 0.02, en="policy  π(s)", ko="상태마다 행동을 고르는 규칙", place="tr", color="#c9b2ff")
shot(H3, I1, cam([S2[0] - 1.7, 0.5, S2[1] - 0.1], pos=[S2[0] - 0.4, 6.4, S2[1] + 4.2], fov=42, to={"pos": [S2[0] + 0.3, 5.2, S2[1] + 3.6], "target": [S2[0] - 0.7, 0.6, S2[1] - 0.4]}), pc([S2[0] - 1.1, 0.4, S2[1] - 0.1], pos=[S2[0] - 0.4, 8.6, S2[1] + 5.4], fov=56, to={"pos": [S2[0] + 0.1, 7.0, S2[1] + 4.6], "target": [S2[0] - 0.3, 0.5, S2[1] - 0.4]}), sub="bl", see=["yul", "yul:feet", [S2[0] - 2.6, 0.2, S2[1]], S2 and [S2[0], 0.2, S2[1] - 1.2]], autoCut=True)
shot(I1, I2, cam("yul:head", -22, 3, 1.0, 32, offset=[0, -0.05, 0], to={"az": -10, "dist": 0.85}), pc("yul:head", 1.3, 40, az=-18, el=3, offset=[0, -0.02, 0], to={"az": -8, "dist": 1.18}), see=["yul"], autoCut=True)

# ================= RL-08 · return: compare the two routes =================
J1 = B(20.85)
mood(I2, "stage")
crystal("cmp3", 3, I2, J1, "haeon:R", 0.9, hold={"palm": [0.2, -0.36, 0.6]}); crystal("cmp10", 10, I2, J1, "yul:R", 1.3, hold={"palm": [0.24, -0.46, 0.58]})
put("haeon", I2, ter(-0.46), FY, J1, "react", ground="sw", headTo=[[0, "prop:cmp3"], [0.6, "yul"]], face=[[0, "soft"], [0.6, "curious"], [1.0, "amazed"]])
put("yul", I2, ter(0.42), FY, J1, "react", ground="sw", headTo=[[0, "cam"], [0.9, "haeon"]], face=[[0, "cool"], [0.6, "playful"]])
hud("returns", I2 + 0.02, J1 + 0.0, place="tr", y=0.2, py=0.12)
shot(I2, J1, cam(terc(0.5, 1.27), FA + 6, 4, 2.6, 32, to={"az": FA - 3}), pc(terc(0, 1.42), 2.9, 52, az=FA + 4, el=4, to={"az": FA - 3}), sub="bl")

# ================= RL-09 · discount =================
K1 = B(23.1)
mood(J1, "deep"); away("yul", J1, K1)
put("haeon", J1, on(S2, -0.52, -0.25), 0.3, K1, "react", handsOn={"R": "lips", "L": "across"}, headTo=[[0, [S2[0] + 0.7, 1.75, S2[1] + 0.6]], [0.95, [S2[0] + 0.4, 0.9, S2[1] + 0.9]], [1.75, [S2[0] + 0.7, 1.75, S2[1] + 0.6]]], face="ponder")   # the pondering look of the speed quiz (owner)
g_ = MZ["gamma"]
for k in range(4):
    v = 10 * g_ ** k                                # label text is produced by the same expression as mazemath.discountRow
    ev("ghost", J1 + (0.05 if k == 0 else 0.45 + 0.32 * k), K1, at=[r(S2[0] + (0.3, 0.32, 0.26, -0.02)[k]), 1.26, r(S2[1] - 0.6 - 0.95 * k)], scale=r(1.7 * g_ ** k), lab=r(1 + 0.42 * k), op=r(0.95 * 0.86 ** k), label=f"{v:.2f}".rstrip("0").rstrip("."))
hud("gamma", J1 + 0.1, K1, place="tr")
shot(J1, K1, cam([S2[0] - 0.08, 1.34, S2[1] - 1.0], pos=[S2[0] - 0.24, 1.6, S2[1] + 0.92], fov=42, to={"pos": [S2[0] - 0.26, 1.58, S2[1] + 0.8]}), pc([S2[0] - 0.14, 1.3, S2[1] - 1.0], pos=[S2[0] - 0.33, 1.72, S2[1] + 1.3], fov=57, to={"pos": [S2[0] - 0.33, 1.7, S2[1] + 1.18]}), sub="bl", see=["haeon"], autoCut=True)

# ================= RL-10 · V(s)   RL-11 · Q(s,a) (matched camera) =================
L1, L2, L3 = B(24.93), B(25.75), B(26.6)
mood(K1, "moon"); away("yul", K1, L1); away("haeon", L1, L3)
put("haeon", K1, on(S0, 0, 0.0), 0.0, L1, "react", headTo=[[0, "cam"], [0.7, [0, 0.0, 0.9]], [1.2, "cam"]], face=[[0, "curious"], [0.8, "aha"]])
MATCH = dict(pos=[1.3, 8.3, 3.8], fov=50); MATCHP = dict(pos=[0.0, 8.4, 3.8], fov=63); MT, MTP = [1.45, 0.6, -2.75], [0.0, 0.6, -1.35]
for s_, p in (("S0", [0.78, 0.95, 0.5]), ("S1", [S1[0], 2.7, S1[1]]), ("S2", [S2[0] - 0.4, 3.0, S2[1]])):
    ev("text", K1 + 0.35, L1, text=f"V.{s_}", pre="V = ", at=[r(q) for q in p], size=0.42 if s_ == "S0" else 0.62, color="green" if s_ == "S0" else "silver"); ev("state", K1 + 0.2, L1, s=s_, color="green" if s_ == "S0" else "cyan")
ev("path", K1 + 0.3, L1, pts=via("S0", "B") + via("S1", "go")[1:] + via("S2", "go")[1:], color="green", grow=1.0, a=0.4)
hud("term", K1 + 0.15, L1, en="V*(s)", ko="상태의 가치: 최선으로 갈 때의 리턴", place="tl", color="#a5f3c0")
shot(K1, L1, cam("haeon:head", pos=[0.3, 2.5, 1.9], fov=40, offset=[0, -0.2, 0], to={"pos": MATCH["pos"], "fov": MATCH["fov"], "target": MT, "offset": [0, 0, 0]}), pc("haeon:head", pos=[0.15, 2.5, 2.0], fov=46, offset=[0, -0.2, 0], to={"pos": MATCHP["pos"], "target": MTP, "offset": [0, 0, 0]}), sub="bl")
land[-1]["sub"] = "br"; port[-1]["cam"]["p"] = {"fov": 46}; port[-1]["cam"]["to"]["fov"] = MATCHP["fov"]
put("yul", L1, on(S0, 0, 0.0), 0.0, L2, "react", headTo=[[0, [3.0, 0.4, 0.0]], [0.4, [-1.5, 0.6, 1.0]]], face=[[0, "thoughtful"]])
put("yul", L2, on(S0, 0, 0.0), N, L2 + 0.35, "react", headTo=[2.4, 0.9, -1.6], face="thoughtful")
walk("yul", L2 + 0.35, L3, [on(S0, 0, -0.3)], rollOut=True, cadence=0.27, headTo=[[0, [0, 1.45, -6]], [0.15, "cam"]], face=[[0, "aha"], [0.25, "playful"]])
for a, yaw, p, q in (("A", E_, on(S0, 0.98), [0.84, 0.45, 0.72]), ("B", N, on(S0, 0, -1.0), [0.85, 0.5, -1.0]), ("C", W_, on(S0, -0.98), [-1.0, 0.45, 0.72])):
    col = {"A": "gold", "B": "green", "C": "silver"}[a]
    ev("arrow", L1, L3, at=p, yaw=yaw, len=0.95, color=col, dim=1 if a == "B" else 0.65); ev("text", L1 + 0.05, L2, text=f"Q.S0.{a}", pre="Q = ", at=q, size=0.46, color=col)
ev("state", L1, L3, s="S0", color="cyan"); hud("term", L1 + 0.05, L3, en="Q*(s, a)", ko="이 상태에서 이 행동의 가치", place="tl", color="#ffd27a")
shot(L1, L2, cam(MT, **MATCH), pc(MTP, **MATCHP), sub="br")
shot(L2, L3, cam("yul:head", 20, 3, 0.95, 31, to={"az": 6, "dist": 0.78}), pc("yul:head", 1.3, 40, az=16, el=3, offset=[0, -0.02, 0], to={"az": 5, "dist": 1.18}), see=["yul"], autoCut=True)

# ================= RL-12 · pay the gate, Bellman =================
M1, M2 = B(27.6), B(29.66)
mood(L3, "deep")
PED = [-0.98, -MZ["cell"] * 1.5 + 0.72]           # props_maze.js pedestal (left of the gate)
hp = [-0.86, PED[1] + 0.41]; py = math.atan2(PED[0] - hp[0], PED[1] - hp[1])
put("haeon", L3, hp, py, M1, "react", headTo=[[0, [PED[0], 1.0, PED[1]]], [0.75, [0, 1.4, -6]]], face=[[0, "worried"], [0.6, "determined"]])
props.append({"id": "pay", "kind": "token", "value": -1, "t0": r(L3), "t1": r(28.4), "owner": "haeon:R", "grip": "pinch", "fadeOut": 0.4})
contacts.append({"kind": "place", "prop": "pay", "giver": "haeon:R", "at": [PED[0], 1.04, PED[1]], "dir2": [r(PED[0] - hp[0]), 0, r(PED[1] - hp[1])], "t0": 26.35, "tm": 26.98, "tr": 27.1, "t1": 27.55})
away("yul", L3, M1)
ev("door", 27.12, 27.75, id="gate"); hud("ledger", 27.08, M1, rewards=[-1], place="tl", title="reward", at=0.0)
walk("haeon", M1, 29.05, [[0.0, -5.25], on(S1, 0, 0.12)], cut=True, headTo=[[0, [1.2, 1.35, S1[1]]], [0.7, "cam"]], face=[[0, "curious"], [0.8, "aha"], [1.5, "bright"]])
mv("haeon", 29.05, M2, "react", headTo="cam", face="bright")
put("yul", M1, on(S1, -0.72, -0.1), 2.6, M2, "react", headTo=[[0, "haeon"], [1.15, "cam"]], face=[[0, "warm"], [1.2, "cool"]])
ev("arrow", M1, M2, at=on(S1, 1.25), yaw=E_, len=1.4, color="gold"); ev("text", M1 + 0.3, M2, text="Q.S1.go", pre="max Q = ", at=[0.34, 1.84, S1[1] + 0.05], size=0.15, color="gold")
ev("link", M1 + 0.35, M2, **{"from": [0.44, 1.5, S1[1] + 0.1], "to": [0.5, 0.35, -4.5]}, color="gold", arc=0.7); ev("state", M1, M2, s="S1", color="cyan")
hud("bellman", M1 + 0.02, M2, place="tr", y=0.13, py=0.13)
shot(L3, M1, cam([-0.72, 1.26, -3.82], pos=[0.42, 1.56, -4.5], fov=44, to={"pos": [0.3, 1.55, -4.5]}), pc([-0.8, 1.36, -3.82], pos=[0.5, 1.6, -4.5], fov=66, to={"pos": [0.42, 1.58, -4.5]}), sub="br")
shot(M1, M2, cam([-0.52, 1.34, -6.0], pos=[-0.35, 1.62, -9.2], fov=34, to={"pos": [-0.4, 1.6, -8.75], "target": [-0.56, 1.34, -6.3]}), pc([-0.2, 1.55, -6.0], pos=[-0.15, 1.66, -9.6], fov=54, to={"pos": [-0.15, 1.62, -9.2], "target": [-0.17, 1.55, -6.3]}), sub="bl", see=["haeon", "yul"], autoCut=True)
ev("door", M2, M2 + 0.001, id="gate", open=0)

# ================= RL-13 · epsilon-greedy =================
N1, N2, N3 = B(30.65), B(31.86), B(32.96)
mood(M2, "moon"); away("haeon", M2, N3)
put("yul", M2, on(S0, 0.05, 0.0), 0.0, N1, "react", headTo=[[0, "cam"], [0.12, [0.0, 1.62, 0.5]], [0.72, "cam"]], face=[[0, "playful"], [0.7, "cool"]])
mv("yul", N1, N2 - 0.45, "react", headTo=[[0, [0.3, 1.1, 0.5]], [0.35, "cam"]], face=[[0, "curious"], [0.4, "playful"]]); mv("yul", N2 - 0.45, N2, "pivot", yawTo=W_, face="playful", headTo=[-3, 1.5, 0.1])
props.append({"id": "die", "kind": "die", "t0": r(M2), "t1": r(N2), "owner": "yul:R", "grip": "palm", "hold": {"palm": [-0.3, -0.36, 0.5]}, "toss": [{"t0": r(M2 + 0.1), "t1": r(M2 + 0.78), "h": 0.34}]})
walk("yul", N2, N3, [on(S0, -0.9), on(S0, -2.3)], cut=True, rollOut=True, headTo=[[0, [-6, 1.45, 0.2]], [0.3, "cam"]], face=[[0, "cool"], [0.35, "playful"]])
ev("door", N1, N2 - 0.1, id="doorC")
for a, yaw, p in (("A", E_, on(S0, 0.98)), ("B", N, on(S0, 0, -1.0)), ("C", W_, on(S0, -0.98))): ev("arrow", N1 if a != "C" else N1 + 0.55, N3, at=p, yaw=yaw, len=0.95, color="violet" if a == "C" else "silver", dim=1 if a == "C" else 0.4)
hud("eps", N1 - 0.25, N2, place="tr", land=0.9, settle=0.75, y=0.15, py=0.14)
shot(M2, N1, cam("yul:head", 10, 3, 1.15, 33, offset=[0, -0.06, 0], to={"az": -4, "dist": 1.02}), pc("yul:head", 1.2, 42, az=8, el=3, offset=[0, -0.04, 0], to={"az": -4}), see=["yul"], autoCut=True)
shot(N1, N2, cam([0.55, 1.32, 0], pos=[0.5, 1.66, 2.5], fov=36, to={"pos": [0.42, 1.64, 2.3]}), pc([0.0, 1.5, 0], pos=[0.1, 1.68, 2.5], fov=52, to={"pos": [0.0, 1.66, 2.35]}), sub="bl")
shot(N2, N3, cam("yul:chest", 14, 4, 1.75, 34, offset=[0, 0.14, 0], to={"az": 4, "dist": 1.4}), pc("yul:chest", 1.8, 46, az=10, el=4, offset=[0, 0.12, 0], to={"az": 3, "dist": 1.5}), see=["yul"], autoCut=True)
ev("door", N3, N3 + 0.001, id="doorC", open=0)

# ================= RL-14 · the long corridor =================
O1, O2, O3 = B(34.63), B(35.3), B(36.12)
mood(N3, "deep"); mood(O1, "gold", 1.6); away("yul", N3, B(38.02))
walk("haeon", N3, O3, [on(S2, 0, -1.9), on(S2, 0, -5.7)], cut=True, rollOut=True, headTo=[[0, [S2[0], 1.5, -15]]], face=[[0, "thoughtful"], [1.2, "determined"]])
ev("path", N3, O3 + 1.1, pts=[S2, on(S2, 0, -7.6)], color="gold", grow=3.2, a=0.45)
shot(N3, O1, cam("haeon:chest", 84, 3, 1.95, 32, offset=[0, 0.16, -0.12], to={"az": 62, "dist": 1.75}), pc("haeon:chest", 1.95, 46, az=74, el=3, offset=[0, 0.12, 0], to={"az": 54}), see=["haeon"], autoCut=True)
shot(O1, O2, cam("haeon:face", -14, 2, 0.72, 28, to={"dist": 0.64}), pc("haeon:face", 0.8, 34, az=-10, el=2, to={"dist": 0.72}), see=["haeon"], autoCut=True)
shot(O2, O3, cam([S2[0], 1.5, -14.0], pos=[S2[0] + 0.45, 2.75, -7.7], fov=40, to={"pos": [S2[0] + 0.3, 2.95, -8.5]}), pc([S2[0], 1.6, -14.0], pos=[S2[0] + 0.25, 2.8, -7.5], fov=52, to={"pos": [S2[0] + 0.15, 2.95, -8.3]}), sub="bc")

# ================= RL-15 · the empty palm, the door opens =================
P1, P2 = B(37.24), B(39.42)
mood(O3, "deep", 0.05); mood(37.5, "sanct", 1.5)
put("haeon", O3, on(S2, 0, -6.0), N, P1, "react", arms="lookpalm", headTo=[[0, [S2[0] - 0.06, 1.02, -12.85]], [0.8, [S2[0], 1.5, -15]]], face=[[0, "worried"], [0.85, "thoughtful"]])
mv("haeon", P1, P2, "react", headTo=[S2[0] + 0.05, 1.62, -15.0], face=[[0, "worried"], [0.55, "surprised"], [1.15, "amazed"], [1.65, "bright"]])
hud("ledger", O3 + 0.08, P1, rewards=[-1, 0], place="tl", title="reward so far", at=0.0)
ev("door", 37.45, 38.7, id="golden"); ev("door", P2, P2 + 0.001, id="golden", open=0)
shot(O3, P1, cam("haeon:chest", 26, 9, 1.35, 34, offset=[0, 0.1, 0], to={"az": 16, "dist": 1.2}), pc("haeon:chest", 1.6, 48, az=20, el=9, offset=[0, 0.26, 0], to={"dist": 1.35}), see=["haeon"], autoCut=True)
PM = B(38.02)
shot(P1, PM, cam("haeon:face", 20, 2, 0.70, 28, to={"az": 10, "dist": 0.56}), pc("haeon:face", 0.8, 33, az=16, el=2, to={"az": 8, "dist": 0.66}), see=["haeon"], autoCut=True, shake=0.05)
put("yul", PM, on(TB, 0, 0.1), S, P2, headTo=[[0, "haeon"]], face=[[0, "cool"], [0.45, "warm"]])        # who was waiting behind the golden door
shot(PM, P2, cam("yul:chest", pos=[TB[0] + 0.12, 1.55, -13.2], fov=26, offset=[0, 0.14, 0], to={"pos": [TB[0] + 0.06, 1.52, -13.75]}), pc("yul:chest", pos=[TB[0] + 0.1, 1.55, -13.2], fov=42, offset=[0, 0.06, 0], to={"pos": [TB[0] + 0.05, 1.52, -13.7]}), see=["yul"], autoCut=True)

# ================= RL-16 · explore again =================
Q1, Q2, Q3 = B(40.03), B(40.87), B(41.9)
mood(P2, "fail"); mood(Q1, "moon"); mood(Q2, "sanct"); mood(Q3, "map")
put("haeon", P2, [DC[0] + 0.02, WALL + 0.75], S, Q1, "react", headTo=[DC[0] - 0.3, 1.0, 0.5], face="worried"); ev("rune", P2 - 0.2, Q1); ev("steps", P2, Q1, pts=trail, color="red", a=0.7)
away("yul", P2, Q1)
away("haeon", Q1, Q2)
walk("yul", Q1, Q2, [on(S2, 0, -4.2), on(S2, 0, -5.3)], cut=True, rollOut=True, headTo=[[0, [S2[0], 1.5, -15]], [0.2, "cam"]], face=[[0, "determined"], [0.3, "bright"]])   # YUL's own episode
shot(P2, Q1, cam("haeon:face", 14, 3, 0.85, 30), pc("haeon:face", 0.92, 36, az=10, el=3), see=["haeon"], autoCut=True)
shot(Q1, Q2, cam("yul:face", -16, 3, 0.85, 30, to={"dist": 0.76}), pc("yul:face", 0.9, 36, az=-12, el=3, to={"dist": 0.82}), see=["yul"], autoCut=True)
# YUL's own episode ends in the sanctuary: HAEON is the giver
TBx, TBz = TB[0], TB[1] - 0.9
put("yul", Q2, [TBx - GAP / 2, TBz], E_, Q3, headTo=[[0, "prop:r10y"], [0.6, "haeon"]], face=[[0, "surprised"], [0.55, "bright"]])
put("haeon", Q2, [TBx + GAP / 2, TBz], W_, Q3, headTo="yul", face="warm")
crystal("r10y", 10, Q2, Q3, "haeon:R", 1.3); handoff("r10y", "haeon:R", "yul:R", [TBx, HY, TBz], 40.0, 41.15, 41.36, 41.85)
ev("door", Q2, Q2 + 0.001, id="golden", open=1)
shot(Q2, Q3, cam([TBx, 1.28, TBz], 10, 4, 1.95, 31, to={"az": -4, "dist": 1.75}), pc([TBx, 1.3, TBz], 2.7, 50, az=6, el=4, to={"dist": 2.5}), sub="bc", see=["haeon", "yul"], autoCut=True)
# the whole labyrinth
R1 = B(42.87)
best = via("S0", "B") + via("S1", "go")[1:] + via("S2", "go")[1:]
walk("haeon", Q3, R1, [on(S2, 0, -4.2), on(S2, 0, -5.4)], cut=True, rollOut=True, face="determined"); away("yul", Q3, R1)
ev("path", Q3, R1, pts=[[0, 6.4]] + best, color="gold", grow=0.5, w=0.8, a=1.5); ev("path", Q3, R1, pts=trail[:3], color="red", grow=0.3, w=0.6, a=0.9); ev("path", Q3, R1, pts=via("S0", "A"), color="silver", grow=0.3, w=0.6, a=0.9)
shot(Q3, R1, cam([1.6, 0, -5.8], pos=[2.0, 21.0, 9.0], fov=42, to={"pos": [3.4, 24.0, 2.5], "target": [2.6, 0, -7.0]}, shake=0.0), pc([2.2, 0, -6.0], pos=[2.6, 26.0, 9.0], fov=52, to={"pos": [3.2, 28.0, 2.5], "target": [2.6, 0, -6.6]}, shake=0.0), sub="bl")

# ================= RL-17 · the sanctuary =================
U1, U2, U3, U4 = B(43.7), B(45.37), B(45.79), B(46.4)
mood(R1, "sanct")
YP = [TBx, TBz - GAP]
walk("haeon", R1, U1 + 0.1, [[TBx, TBz + 0.42], [TBx, TBz]], cut=True, headTo=[[0, "yul"]], face=[[0, "amazed"]])
mv("haeon", U1 + 0.1, U2, "react", headTo=[[0, "prop:goal"], [0.75, "yul"]], face=[[0, "amazed"], [0.8, "bright"]])
put("yul", R1, YP, 0.0, U2, headTo="haeon", face=[[0, "proud"], [1.2, "warm"]])
crystal("goal", 10, R1, U4, "yul:R", 1.3, labelOff=[[r(U2), r(U4)]]); handoff("goal", "yul:R", "haeon:R", [TBx, HY + 0.02, TBz - GAP / 2], 42.6, 44.2, 44.46, 45.02)
ev("state", 44.3, U4, s="TB", color="gold"); ev("path", R1, U2, pts=best, color="gold", grow=0.01, w=0.45, a=0.9, **{"in": 0.01})
hud("term", 44.35, U2 - 0.03, en="+10", ko="늦게 온 보상", place="tl")
shot(R1, U1, cam([TBx, 1.32, TBz - 0.35], pos=[TBx + 2.1, 1.75, TBz + 1.6], fov=38, to={"pos": [TBx + 2.0, 1.68, TBz + 0.9]}), pc([TBx, 1.3, TBz - 0.4], pos=[TBx + 1.7, 1.85, TBz + 1.7], fov=52, to={"pos": [TBx + 1.7, 1.7, TBz + 1.1]}), sub="bl", see=["haeon", "yul"], autoCut=True)
# the reward turns the school uniform into the coat: a gold ring climbs from the shoes to the collar right after the transfer
MORPH = {"who": "haeon", "from": "academy", "to": "v2_soft_a", "shot0": r(U1), "end": r(U2), "t0": 44.56, "t1": 45.16, "y0": 0.0, "y1": 1.5}
shot(U1, U2, cam([TBx, HY + 0.02, TBz - GAP / 2], 78, 6, 1.35, 31, to={"target": [TBx, 1.13, TBz - 0.3], "dist": 3.1, "el": 4, "az": 116}), pc([TBx, HY + 0.04, TBz - GAP / 2], 1.55, 46, az=78, el=7, to={"target": [TBx, 0.95, TBz - 0.2], "dist": 3.1, "el": 4, "az": 124}), sub="bc")
put("haeon", U2, [TBx, TBz], 0.0, U4, headTo=[[0, "prop:goal"], [0.3, "cam"]], face=[[0, "amazed"], [0.4, "bright"]])
put("yul", U2, YP, 0.0, U4, headTo=[[0, "haeon"], [0.3, "cam"]], face=[[0, "warm"], [0.75, "playful"]])
shot(U2, U3, cam("haeon:face", 12, 2, 0.80, 29, offset=[0, -0.05, 0], to={"az": 4, "dist": 0.70}), pc("haeon:face", 0.86, 37, az=10, el=2, offset=[0, -0.06, 0], to={"dist": 0.78}), sub="bl")
shot(U3, U4, cam("yul:face", -16, 2, 0.74, 28, to={"az": -6, "dist": 0.66}), pc("yul:face", 0.8, 34, az=-12, el=2, to={"dist": 0.72}), sub="bl", see=["yul"])

# ================= RL-18 · ending =================
mood(U4, "stage")
hx = 0.44
for who, u in (("haeon", -hx), ("yul", hx)):
    turn = 0.75 if who == "haeon" else -0.75
    put(who, U4, ter(u), FY + turn, 47.02, "react", ground="sw", headTo=[[0, "yul" if who == "haeon" else "haeon"]], face="laugh" if who == "haeon" else "bright")
    mv(who, 47.02, DUR + 0.5, "react", ground="sw", yaw=r(FY + turn * 0.25), headTo="cam", face="bright" if who == "haeon" else "playful")
contacts.append({"kind": "highfive", "a": "haeon:L", "b": "yul:R", "at": terc(0, 1.68, 0.22), "dir": [r(PX[0]), r(PX[1])], "t0": r(U4), "tm": 46.72, "tr": 46.86, "t1": 47.3})
ev("pulse", 46.72, DUR + 0.6, at=TC, v=20); ev("path", U4, DUR + 1, pts=[[0, 6.4]] + best, color="gold", grow=0.01, w=0.6, a=1.0, **{"in": 0.01})
hud("title", 46.5, DUR + 1, out=0.01)
shot(U4, DUR + 1, cam(terc(0, 1.42), FA + 8, 6, 2.5, 36, to={"dist": 13.5, "el": 33, "az": FA - 4, "target": [TC[0] + 3.4, TY - 0.2, TC[1] + 4.0]}), pc(terc(0, 1.5), 2.9, 54, az=FA + 6, el=6, to={"dist": 14.0, "el": 36, "az": FA - 2, "target": [TC[0] + 2.2, TY + 1.2, TC[1] + 2.8]}), sub="bc")

singers = {"1": ["haeon"], "2": ["yul"], "3": ["haeon"], "4": ["haeon", "yul"], "5": ["haeon"], "6": ["yul"], "7": ["yul"], "8": ["haeon", "yul"], "9": ["haeon"], "10": ["haeon"], "11": ["yul"], "12": ["haeon", "yul"], "13": ["yul"], "14": ["haeon"], "15": ["haeon"], "16": ["haeon", "yul"], "17": ["haeon", "yul"]}
for w in CHO:
    CHO[w].sort(key=lambda s_: s_["t0"])
    for a, b in zip(CHO[w], CHO[w][1:]): assert abs(a["t1"] - b["t0"]) < 0.002, (w, a["t0"], a["t1"], b["t0"], b["move"])
for lst in (land, port):
    for a, b in zip(lst, lst[1:]): assert abs(a["t1"] - b["t0"]) < 0.002, (a["t1"], b["t0"])
CLIPS = {"dance": {"haeon": f"songs/{SONG.name}/motion/dance_haeon_academy.json", "yul": f"songs/{SONG.name}/motion/dance_yul_v2_soft_b.json"}}
sb = {"song": SONG.name, "world": "maze", "motionFx": False, "aim": True, "strictCam": True, "maze": MZ, "titleText": {"en": "BEYOND THE MAZE", "ko": "강화학습"}, "start": {w: {"pos": CHO[w][0]["at"], "yaw": CHO[w][0]["yaw"]} for w in CHO},
      "choreo": CHO, "shots": land, "shotsPortrait": port, "moods": moods, "singers": singers, "swev": swev, "overlays": overlays, "clips": CLIPS, "morph": MORPH, "props": props, "contacts": contacts, "flashes": flashes, "spectacle": [], "science": [], "inserts": [], "tags": [], "holos": []}
(SONG / "storyboard.json").write_text(json.dumps(sb, ensure_ascii=False, indent=1))
print(f"{len(land)} shots, {len(swev)} events, {len(contacts)} contacts")
