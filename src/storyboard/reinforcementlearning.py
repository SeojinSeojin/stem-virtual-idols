"""Storyboard generator for 00-reinforcementlearning (강화학습): "Reward City" (docs/REINFORCEMENT_DIRECTION.md).

Cast: BOMI, SEOL, HAEON, YUL (no one else). Scene cards RL-01 … RL-30 map 1:1 to the blocks below. Sets, boards and
the value floor are rendered by src/web/src/songworld.js (props_rl.js / hud_rl.js / rlmath.js); the value floor,
policy arrows and every number come from value iteration on the 6 x 5 lesson gridworld (γ = 0.9), mirrored here
only to pick walking routes. Times come from alignment.json, beats.json and events.json (measured; 143.6 BPM).
Wardrobe changes (cast.json) land on the 13.886 and 33.506 cuts (casual -> academy -> stage / cyber_suit).
Accuracy notes (doc §2): ε-greedy explores with probability ε; the Bellman card is a worked example; returns are
discounted sums; exploration can find, but is not guaranteed to find, a better route.
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import MOODS, r, cam, CU, MCU, MED, FULL, WIDE, TWO, TEACH  # noqa: E402

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/00-reinforcementlearning")
AL = {l["line_id"]: l for l in json.loads((SONG / "alignment.json").read_text())["lines"]}
BT = json.loads((SONG / "beats.json").read_text())
BEATS, DUR = BT["beats"], BT["duration"]
BL = 60 / BT["bpm"]
PI = math.pi
MEM = ["bomi", "seol", "haeon", "yul"]


def B(t): return min(BEATS, key=lambda b: abs(b - t))
def W(i, k): return AL[i]["words"][k]["start"]   # word onset


def LEFT(c, k=1.0):
    """subjects in the left part of the frame (the board panel covers the right); portrait keeps them centred, low."""
    az = math.radians(c.get("az", 0)); off = c.get("offset", [0, 0, 0])
    c["offset"] = [round(off[0] + math.cos(az) * k, 3), off[1], round(off[2] - math.sin(az) * k, 3)]
    c["p"] = {"offset": [off[0], off[1] + 0.55, off[2]], "dist": round(c.get("dist", 4) * 1.35, 2)}
    return c


# ---------------- the lesson gridworld (mirror of rlmath.js; used only to route the walks) ----------------
NX, NZ, GAMMA, VAULT, DOOR = 6, 5, 0.9, (5, 0), (1, 3)
ACT = [(0, -1), (0, 1), (-1, 0), (1, 0)]  # ↑ ↓ ← →


def step(x, z, a):
    nx, nz = min(NX - 1, max(0, x + ACT[a][0])), min(NZ - 1, max(0, z + ACT[a][1]))
    rw = 10 if (nx, nz) == VAULT else (-1 if (nx, nz) == DOOR else 0)
    return nx, nz, rw


V = {(x, z): 0.0 for x in range(NX) for z in range(NZ)}
for _ in range(500):
    for (x, z) in V:
        if (x, z) == VAULT: continue
        V[(x, z)] = max(rw + GAMMA * (0 if (nx, nz) == VAULT else V[(nx, nz)]) for nx, nz, rw in (step(x, z, a) for a in range(4)))


def policy(x, z):
    q = [rw + GAMMA * (0 if (nx, nz) == VAULT else V[(nx, nz)]) for nx, nz, rw in (step(x, z, a) for a in range(4))]
    return max(range(4), key=lambda a: (q[a] - 1e-9 * a))


GC, GX0, GZ0 = 1.4, -3.5, -2.8
def cell(ix, iz): return [round(GX0 + ix * GC, 3), round(GZ0 + iz * GC, 3)]
STAIR_X = -6.15  # root on the top step (0.6); the feet slide onto the 0.4 step


# ---------------- palettes: cyan, purple, hot pink, gold, lime, electric blue ----------------
MOODS = dict(MOODS)
base = dict(gridAmt=0.0, netAmt=0.0)
MOODS["rl_night"] = dict(MOODS["verse"], **base, skyTop="#05031a", skyHorizon="#3a1a6e", glow="#5fe3ff", glowAmt=0.35, fog="#120a30", fogDensity=0.012, key=2.3, hemi=1.2, rim=1.8, rimA="#ff4fb0", rimB="#5fe3ff", particles=0.8, beatAmt=0.25)
MOODS["rl_build"] = dict(MOODS["rl_night"], beatAmt=0.6, particles=1.1, glowAmt=0.5)
MOODS["rl_hold"] = dict(MOODS["rl_night"], beatAmt=0.0, particles=0.5, key=2.0)
MOODS["rl_lesson"] = dict(MOODS["holo"], **base, skyTop="#030a1c", skyHorizon="#183070", glow="#4f8bff", glowAmt=0.45, fog="#081430", fogDensity=0.014, key=2.6, hemi=1.35, rim=1.9, rimA="#5fe3ff", rimB="#b6f25a", particles=0.7, beatAmt=0.8)
MOODS["rl_rest"] = dict(MOODS["rl_lesson"], glow="#ffd25e", glowAmt=0.3, rimA="#ffd25e", key=2.3, beatAmt=0.0, particles=0.35)
MOODS["rl_hit"] = dict(MOODS["rl_lesson"], beatAmt=1.0, particles=1.0)
MOODS["rl_roof"] = dict(MOODS["final"], **base, skyTop="#0a0526", skyHorizon="#6a2070", glow="#ffd25e", glowAmt=0.55, fog="#1c0c36", fogDensity=0.008, key=2.7, hemi=1.4, rim=2.1, rimA="#ff4fb0", rimB="#ffd25e", particles=1.2, beatAmt=1.0)
MOODS["rl_dip"] = dict(MOODS["rl_roof"], glow="#ff5a6e", rimA="#ff5a6e", beatAmt=0.4, particles=0.6)
MOODS["rl_vault"] = dict(MOODS["rl_roof"], glowAmt=0.5, particles=1.1, fogDensity=0.005)  # v1 glowAmt 0.85 washed out faces at the vault
MOODS["rl_end"] = dict(MOODS["rl_vault"], beatAmt=0.0, particles=0.8)

moods, shots, inserts, tags, flashes, fades, rings, letterbox, orbs, whips, spectacle = ([] for _ in range(11))
words, swev = [], []
singers = {}


def mood(t, name, fade=0.6): moods.append({"t": r(t), "fade": fade, "name": name, **MOODS[name]})
def shot(t0, t1, set_, c, sub="bl", **kw): shots.append({"t0": r(t0), "t1": r(t1), "zone": "city", "set": set_, "cam": c, "sub": sub, **kw})
def tag(t0, t1, en, ko, color="cyan", formula=None): tags.append({"t0": r(t0), "t1": r(t1), "en": en, "ko": ko, "color": color, **({"formula": formula} if formula else {})})
def insert(t0, t1, panel, **kw): inserts.append({"t0": r(t0), "t1": r(t1), "panel": panel, **kw})
def ev(type_, t0, t1=None, **kw): swev.append({"type": type_, "t0": r(t0), **({"t1": r(t1)} if t1 is not None else {}), **kw})
def word(text, t0, t1, set_, **kw): words.append({"text": text, "t0": r(t0), "t1": r(t1), "set": set_, **kw})
def reward(t, at, to=None, n=22, dur=1.3, **kw): ev("reward", t, at=at, **({"to": to} if to else {}), n=n, dur=dur, **kw)


CHO = {m: [] for m in MEM}
def mv(who, t0, t1, move, **kw):
    for w in ([who] if isinstance(who, str) else who): CHO[w].append({"t0": r(t0), "t1": r(t1), "move": move, **kw})
def place(t, spots, yaw=0.0, dur=0.05, move="idle", **kw):
    """teleport on a cut: every member listed gets an `at` (x, z) and a yaw"""
    for w, p in spots.items():
        y = p[2] if len(p) > 2 else yaw
        mv(w, t, t + dur, move, at=[p[0], p[1]], yaw=y, **kw)


# downbeats (bar starts) from beats.json
DB = BT["downbeats"]
def D(t): return min(DB, key=lambda b: abs(b - t))
T_DROP, T_FINAL = D(13.89), D(33.51)


# ================================================================================================
# HOOK · RL-01..08 · Reward City at night, the station of routes and the corridor of doors (casual)
# ================================================================================================
CITY = "rl_city"
mood(0.0, "rl_night", 0.01)
fades.append({"t0": 0.0, "t1": 0.5, "dir": "in"})
ST = {"bomi": [-0.75, 1.0], "seol": [0.75, 1.0], "haeon": [-0.75, 2.1], "yul": [0.0, 0.3]}
# RL-01 the station: four on the gold lane, backs half to the camera; BOMI turns her head on "explore"
place(0.0, {k: v for k, v in ST.items()}, yaw=PI, dur=2.44)
mv("bomi", 0.36, 2.44, "idle", lookAt=[-7.0, 1.2, -9.0], face=[[0, "curious"], [0.8, "soft"]])
mv("seol", 0.0, 2.44, "idle", face="soft", lookAt=[0.0, 1.0, -14.0])
shot(0.0, 2.438, CITY, WIDE("group:1.1", az=12, el=26, dist=7.5, fov=40, to={"el": 13, "dist": 5.2, "az": 4}, shake=0.15))
tag(0.4, 3.2, "EXPLORE", "탐험: 안 가 본 행동을 시도", "#a77bff")
# RL-02 BOMI looks at the unknown branch (gold on one side, purple on the other): EXPLORE shading the eyes
mv("bomi", 2.438, 3.2, "idle", yaw=PI + 0.55, face=[[0, "curious"], [0.5, "bright"]], lookAt=[-7.0, 1.2, -9.0])
mv("bomi", 3.2, 4.087, "point", target=[-6.0, 0.6, -8.5], face="bright")
word("?", 2.7, 4.0, CITY, kind="label", color="#a77bff", size=0.5, at=[-3.2, 1.3, -4.6])
shot(2.438, 4.087, CITY, MCU("bomi", az=-28, el=4, dist=1.05, to={"az": -48}))
# RL-03 EXPLOIT: YUL strides down the known lane, +1, +1, +1
mv("yul", 4.087, 5.2, "walk", at=ST["yul"], yaw=PI, stride=0.42, face="cool")
mv("yul", 5.2, 5.735, "reach", face="cool")
for k, tt in enumerate([4.3, 4.72, 5.14]):
    word("+1", tt, tt + 1.5, CITY, kind="label", color="gold", size=0.22, at=[0.25, 0.35, 0.1 - 0.42 * k], hitAt=tt)
    reward(tt, [0.0, 0.25, 0.1 - 0.42 * k], n=6, dur=0.9, spread=0.25)
word("Σ = 3", 5.3, 7.3, CITY, kind="label", color="gold", size=0.2, at=[0.6, 0.6, -1.3])
shot(4.087, 5.735, CITY, MED("yul", az=12, el=6, dist=2.1, to={"dist": 1.8}))
tag(3.3, 6.4, "EXPLOIT", "활용: 지금 아는 최선의 행동", "gold")
# RL-04 SEOL watches the counter stop low; far behind the fog, a much larger gold glow (the vault, foreshadowed)
mv("yul", 5.735, 7.361, "idle", face="cool", look="seol")
mv("seol", 5.735, 7.361, "think", face=[[0, "thoughtful"], [0.9, "curious"]], lookAt=[0.0, 3.0, -30.0])
word("★", 5.9, 7.36, CITY, kind="label", color="gold", size=1.6, at=[-1.5, 4.5, -32.0], fadeIn=0.6)
shot(5.735, 7.361, CITY, cam("yul:chest", 28, 9, 3.4, 34, rel=False, offset=[0.1, 0.05, 0], shake=0.2))
# RL-05 the corridor of doors: BOMI runs in, opens the left door: −1, she stumbles back
DX, DZ = -7.5, -6.0
LD = [DX - 1.5, DZ - 2.9]
mv("bomi", 7.361, 8.18, "goto", at=[LD[0] + 0.1, LD[1] + 2.1], yaw=PI, to=[LD[0], LD[1] + 0.85], stride=0.65, endYaw=PI, face=[[0, "excited"], [0.5, "determined"]])
mv("bomi", 8.18, 8.7, "stumble", face="surprised")
mv("bomi", 8.7, 9.009, "flustered", face="flustered")
place(7.361, {"haeon": [LD[0] - 0.95, LD[1] + 3.0]}, yaw=PI + 0.25, dur=1.4)
mv("haeon", 7.4, 8.76, "idle", look="bomi", face=[[0, "soft"], [0.9, "worried"]])
ev("doorfail", 8.18)
flashes.append({"t": 8.18, "color": "#ff5a6e", "amt": 0.4, "decay": 7})
word("−1", 8.18, 9.4, CITY, kind="label", color="#ff5a6e", size=0.42, at=[LD[0], 2.0, LD[1] + 0.3], hitAt=8.18)
shot(7.361, 9.009, CITY, cam("bomi:chest", 28, 12, 4.2, 38, rel=False, offset=[0, -0.2, 0], to={"az": 15}, shake=0.35))
tag(6.9, 9.9, "TRIAL AND ERROR", "시행착오: 보상(−1도)으로 배운다", "#ff4fb0")
# RL-06 HAEON helps her up; the checkpoint ring lights under their feet: retry from the checkpoint
BOMI6 = [LD[0], LD[1] + 1.3]   # after the stumble (0.45 back)
HAE6 = [LD[0] - 0.5, LD[1] + 1.85]
mv("haeon", 8.76, 9.6, "goto", to=HAE6, stride=0.75, endYaw=math.atan2(BOMI6[0] - HAE6[0], BOMI6[1] - HAE6[1]), face="warm")
mv("haeon", 9.6, 10.612, "idle", arms="holdR", face=[[0, "warm"], [0.5, "smile"]], look="bomi")
mv("bomi", 9.009, 9.6, "recover", face="shy", look="haeon")
mv("bomi", 9.6, 10.612, "idle", yaw=math.atan2(HAE6[0] - BOMI6[0], HAE6[1] - BOMI6[1]), arms="holdL", face=[[0, "shy"], [0.4, "bright"]], look="haeon")
mv("haeon", 10.2, 10.612, "boardNod", face="smile", look="bomi")
ev("checkpoint", 9.4, 10.612)
word("CHECKPOINT ↺", 9.5, 10.6, CITY, kind="label", color="cyan", size=0.2, at=[LD[0] + 0.2, 0.35, LD[1] + 1.4])
shot(9.009, 9.8, CITY, MCU("haeon", az=18, el=4, dist=1.1))
shot(9.8, 10.612, CITY, cam([(BOMI6[0] + HAE6[0]) / 2, 1.2, (BOMI6[1] + HAE6[1]) / 2], 15, 10, 2.7, 36, shake=0.2))
# RL-07 regroup at the station facing the open branches: EXPLORE 8 in unison (the build enters)
LINE = {"haeon": [-1.65, 1.6], "bomi": [-0.55, 1.6], "seol": [0.55, 1.6], "yul": [1.65, 1.6]}
place(10.612, LINE, yaw=0.0)
for w in MEM: mv(w, 10.662, 12.283, "rlexplore8")
ev("branches", 10.612, 12.283)
mood(10.612, "rl_build", 0.4)
shot(10.612, 12.283, CITY, WIDE("group:1.1", az=0, el=12, dist=6.6, fov=40, to={"dist": 5.6}))
title = {"t0": 10.9, "t1": 12.2}
# RL-08 the RETURN score meter rises; RETURN wave left to right, joined high pose ~13.5 (held breath 12.3-13.5)
for k, w in enumerate(["haeon", "bomi", "seol", "yul"]): mv(w, 12.283, 13.886, "rlreturn8", phase=4, delay=0.25 * k)
ev("meter", 12.283, 13.5, **{"from": 0.04, "to": 0.28})
mood(12.3, "rl_hold", 0.3)
shot(12.283, 13.886, CITY, TWO(az=-8, el=10, dist=4.6, fov=38, to={"dist": 3.4, "az": 4}))
flashes.append({"t": 13.886, "color": "#5fe3ff", "amt": 0.4, "decay": 8})

# ================================================================================================
# VERSE · RL-09..21 · the holographic lesson grid (academy)
# ================================================================================================
GRID = "rl_grid"
mood(T_DROP, "rl_lesson", 0.12)
# RL-09 state / action: four on state nodes; freeze (1), head turn (2), step and point (3-4)
NODES = {"yul": cell(2, 3), "haeon": cell(3, 3), "bomi": cell(2, 2), "seol": cell(3, 2)}
place(T_DROP, NODES, yaw=0.0, dur=0.42, move="freeze", pose="hit", face="determined")
c9 = [T_DROP + k * BL for k in range(9)]
for w, side in [("yul", -1), ("haeon", 1), ("bomi", -1), ("seol", 1)]:
    mv(w, c9[1], c9[2], "idle", lookAt=[NODES[w][0] + side * 3.0, 1.0, NODES[w][1] + 1.5], face="curious")
    mv(w, c9[2], c9[4], "point", target=[NODES[w][0] + side * 1.4, 0.2, NODES[w][1]], face="determined")
    mv(w, c9[4], 15.534, "idle", arms="palmup", face="bright")
for i, w in enumerate(["bomi", "seol", "yul", "haeon"]):
    word(f"s{'₁₂₃₄'[i]}", T_DROP + 0.1, 15.5, GRID, kind="label", color="cyan", size=0.16, at=f"{w}:head", off=[0, 0.12, 0])
for k, (sym, dx, dz) in enumerate([("←", -0.75, 0.0), ("↑", 0.0, -0.75), ("→", 0.75, 0.0)]):
    word(sym, c9[2] + 0.1 * k, 15.5, GRID, kind="label", color="#ff4fb0", size=0.24, at=[NODES["bomi"][0] + dx, 0.25, NODES["bomi"][1] + dz])
shot(T_DROP, 15.534, GRID, WIDE("group:1.2", az=0, el=16, dist=6.4, fov=40, to={"dist": 3.9, "el": 11}))
tag(13.95, 15.45, "STATE → ACTION", "상태를 보고 행동을 고른다", "cyan", formula="sₜ → aₜ")
# RL-10 the agent-environment loop: SEOL beside the loop board; reward pull-in on "reward"
mv("seol", 15.534, 16.3, "teach", yaw=0.0, face="proud")
mv("seol", 16.3, 17.16, "idle", arms="catch", face=[[0, "bright"], [0.4, "smile"]])
reward(W(5, 1), "seol:hands", to="seol:chest", n=20, dur=1.0, off=[0, 0.5, 0])
for w in ("bomi", "yul", "haeon"): mv(w, 15.534, 17.16, "idle", look="seol", face="curious")
insert(15.6, 17.1, "rlLoop")
shot(15.534, 17.16, GRID, TEACH("seol"), sub="br")
# RL-11 the policy map: arrows grow on every node; HAEON walks the arrows like stepping stones, then points
EDGE = {"bomi": [-1.6, 3.9], "seol": [0.0, 3.9], "yul": [1.6, 3.9]}
place(17.16, EDGE, yaw=PI * 0.92, dur=1.63)
ev("policy", 17.16, 18.1)
hx, hz = 2, 2
hp = [cell(hx, hz)]
for _ in range(2):
    nx, nz, _r = step(hx, hz, policy(hx, hz)); hx, hz = nx, nz; hp.append(cell(hx, hz))
yaw_of = lambda a, b: math.atan2(b[0] - a[0], b[1] - a[1])
mv("haeon", 17.16, 17.8, "goto", at=hp[0], yaw=yaw_of(hp[0], hp[1]), to=hp[1], stride=0.7, endYaw=yaw_of(hp[0], hp[1]), face="soft")
mv("haeon", 17.8, 18.4, "goto", to=hp[2], stride=0.7, endYaw=0.0, face="smile")
nx, nz, _r = step(hx, hz, policy(hx, hz))
mv("haeon", 18.4, 18.785, "point", target=[cell(nx, nz)[0], 0.1, cell(nx, nz)[1]], face="bright")
shot(17.16, 17.97, GRID, WIDE([0.0, 0.0, -0.4], az=0, el=58, dist=10.5, fov=40, to={"az": 12}, shake=0.1))
shot(17.97, 18.785, GRID, LEFT(MED("haeon", az=20, el=10, dist=2.4), 0.8))
insert(18.0, 18.75, "rlPolicy", teach=True)
tag(17.2, 17.95, "POLICY π(a | s)", "상태마다 행동을 고르는 규칙", "#4f8bff")
# RL-12 return: BOMI catches the reward orbs that drop into the running sum
place(18.785, {"bomi": cell(3, 2), "seol": cell(2, 1), "yul": cell(4, 1), "haeon": cell(5, 2)}, yaw=0.0)
mv("bomi", 18.835, 20.434, "idle", arms="catch", face=[[0, "excited"], [0.7, "laugh"], [1.3, "proud"]])
for tt in (19.0, 19.42, 19.84): reward(tt, "bomi:hands", to="bomi:chest", n=12, dur=0.9, off=[0, 0.7, 0])
shot(18.785, 19.45, GRID, MCU("bomi", az=-15, el=5, dist=1.1))
shot(19.45, 20.434, GRID, TEACH("bomi"), sub="br")
insert(19.5, 20.4, "rlReturn")
# RL-13 gamma: the same +10, 0-3 steps away: 10, 9, 8.1, 7.29; YUL flicks each one
place(20.434, {"yul": cell(2, 2), "bomi": cell(1, 1), "seol": cell(3, 3), "haeon": cell(4, 2)}, yaw=0.0)
for k in range(4):
    tt = 20.6 + k * 0.35
    mv("yul", tt, tt + 0.35, "idle", arms="flick", face="playful" if k == 3 else "cool")
    v = 10 * GAMMA ** k
    word(f"+{v:.2f}".rstrip("0").rstrip("."), tt, 22.0, GRID, kind="label", color="gold", size=0.22 * (0.55 + 0.45 * v / 10), at=[cell(2, 2)[0] - 0.55 - 0.3 * k, 1.35 + 0.1 * k, cell(2, 2)[1] - 0.6 - 1.0 * k], hitAt=tt)
for w in ("bomi", "seol", "haeon"): mv(w, 20.434, 22.059, "idle", look="yul", face="curious")
shot(20.434, 22.059, GRID, TEACH("yul"), sub="br")
insert(20.5, 22.0, "rlGamma")
# RL-14 the value floor (value iteration): the heatmap ripples out from the vault; the four step onto bright tiles
ev("heat", 22.059, 23.5)
BRIGHT = {"bomi": cell(3, 1), "seol": cell(4, 1), "haeon": cell(3, 0), "yul": cell(5, 1)}
FROM = {k: [v[0] - 0.3, v[1] + 0.85] for k, v in BRIGHT.items()}
place(22.059, FROM, yaw=PI * 0.85, dur=0.3)
for w in MEM:
    mv(w, 22.4, 23.1, "goto", to=BRIGHT[w], stride=0.45, endYaw=0.0, face="curious")
    mv(w, 23.1, 23.708, "idle", lookAt=[BRIGHT[w][0] + 0.5, 0.0, BRIGHT[w][1] + 1.5], face="amazed")
shot(22.059, 23.708, GRID, WIDE([0.0, 0.0, -0.6], az=-25, el=44, dist=10.0, fov=40, to={"el": 30, "dist": 8.0, "az": -10}, shake=0.1))
tag(22.1, 23.65, "VALUE FLOOR", "밝을수록 가치가 높은 상태", "#b6f25a", formula="V(s), γ = 0.9")
# RL-15 SEOL reads the value of her state (the tile under her flashes); she looks up toward the vault
mv("seol", 23.708, 24.6, "point", target=[BRIGHT["seol"][0] + 0.3, 0.0, BRIGHT["seol"][1] + 0.4], face="thoughtful")
mv("seol", 24.6, 25.333, "idle", lookAt=[cell(5, 0)[0], 1.6, cell(5, 0)[1]], face=[[0, "curious"], [0.4, "relieved"]])
ev("hot", 23.8, 25.2, cell=[4, 1])
shot(23.708, 25.333, GRID, TEACH("seol"), sub="br")
insert(23.75, 25.3, "rlValue")
# RL-16 rest on the stairs (the low end drops out): YUL holds the Q card, the argmax row glows
mood(25.333, "rl_rest", 0.4)
SEAT = {"bomi": [STAIR_X, -1.35], "seol": [STAIR_X, -0.6], "yul": [STAIR_X, 0.3], "haeon": [STAIR_X, 1.05]}  # seat 0.6, feet on the 0.4 step
for w in MEM:
    mv(w, 25.333, 26.958, "idle", at=SEAT[w], yaw=PI / 2, sit=0.02, footFwd=0.5)  # sit is measured from the ground under the root (the 0.6 top step)
CHO["bomi"][-1].update(face=[[0, "soft"], [0.8, "relieved"]], look="seol")
CHO["seol"][-1].update(face="warm", look="yul")
CHO["yul"][-1].update(arms="card", face=[[0, "cool"], [0.9, "playful"]])
CHO["haeon"][-1].update(face="curious", look="yul")
shot(25.333, 26.958, GRID, LEFT(cam("group:0.7", 122, 18, 3.9, 38, shake=0.15, to={"dist": 3.5}), 0.7))
insert(25.4, 26.9, "rlQ")
# RL-17 the Bellman board: big hit, up from the stairs; BOMI points at r on her node, HAEON at max Q of the next
mood(26.958, "rl_hit", 0.1)
sB = (2, 2); aB = policy(*sB); sN = step(*sB, aB)[:2]
BELL = {"bomi": cell(*sB), "haeon": [cell(*sB)[0] - 0.7, cell(*sB)[1] + 0.6], "seol": cell(4, 3), "yul": cell(3, 3)}
place(26.958, BELL, yaw=0.0, dur=0.4, move="freeze", pose="hit", face="excited")
mv("bomi", 27.36, 28.607, "point", target=[BELL["bomi"][0], 0.0, BELL["bomi"][1] + 0.3], face="bright")
mv("haeon", 27.36, 28.607, "point", target=[cell(*sN)[0], 0.3, cell(*sN)[1]], face="determined")
mv("seol", 27.36, 28.607, "idle", look="bomi", face="smile")
mv("yul", 27.36, 28.607, "idle", look="haeon", face="cool")
ev("hot", 27.4, 28.2, cell=list(sB))
ev("hot", 27.9, 28.6, cell=list(sN))
shot(26.958, 28.607, GRID, LEFT(cam([BELL["bomi"][0] - 0.35, 1.2, BELL["bomi"][1] + 0.3], 0, 10, 3.0, 36, shake=0.3), 0.8))
insert(27.0, 30.15, "rlBellman")
# RL-18 the result backs up into the Q row (8.2); YUL's nod and smirk; the four strike the Bellman pose
ev("backup", 28.75, 30.1, **{"from": [cell(*sN)[0], 0, cell(*sN)[1]], "to": [cell(*sB)[0], 0, cell(*sB)[1]]})
mv("yul", 28.607, 29.4, "boardNod", face="playful")
for w in MEM: mv(w, 29.4, 30.232, "reach", face="determined" if w != "yul" else "cool")
shot(28.607, 29.4, GRID, TEACH("yul"), sub="br")
shot(29.4, 30.232, GRID, LEFT(TWO(az=0, el=11, dist=4.6, fov=38), 0.9))
# RL-19 the ε crossroads: three keep formation on the greedy route; YUL breaks out at random (4 counts)
mood(30.232, "rl_lesson", 0.2)
FORM = {"bomi": [2.6, 2.6], "seol": [1.9, 3.3], "haeon": [3.3, 3.3], "yul": [2.6, 4.0]}
place(30.232, FORM, yaw=PI, dur=0.05)
c19 = [30.232 + k * BL for k in range(9)]
for w in ("bomi", "seol", "haeon"):
    mv(w, c19[0] + 0.05, 31.858, "goto", to=[FORM[w][0], FORM[w][1] - 1.8], stride=0.45, endYaw=PI, face="determined")
mv("yul", c19[0] + 0.05, c19[1], "goto", to=[2.6, 3.5], stride=0.5, endYaw=PI, face="cool")
mv("yul", c19[1], 31.858, "goto", to=[4.65, 3.3], stride=0.7, endYaw=PI / 2, face=[[0, "playful"], [0.6, "excited"]])
word("ε = 0.1", 30.3, 31.85, GRID, kind="label", color="#ff4fb0", size=0.22, at="yul:head", off=[0, 0.25, 0])
shot(30.232, 31.858, GRID, LEFT(WIDE("group:1.1", az=200, el=20, dist=8.0, fov=40, to={"az": 225}), 1.2))
insert(30.3, 32.9, "rlEps")
# RL-20 YUL's random branch reveals the hidden gold route; he beckons; SEOL and BOMI exchange a look
ev("hidden", 31.858, 33.6)
mv("yul", 31.858, 32.96, "idle", arms="offer", yaw=-PI / 2 - 0.4, face=[[0, "amazed"], [0.5, "playful"]], look="seol")
mv("seol", 31.858, 32.96, "idle", face=[[0, "surprised"], [0.5, "smile"]], look="bomi")
mv("bomi", 31.858, 32.96, "idle", face=[[0, "surprised"], [0.5, "bright"]], look="seol")
mv("haeon", 31.858, 32.96, "idle", face="amazed", look="yul")
reward(31.95, [4.7, 0.2, 2.6], n=26, dur=1.2, spread=1.2)
shot(31.858, 32.96, GRID, LEFT(MED("yul", az=25, el=10, dist=2.4), 0.8))
# RL-21 the pickup "늦게…": SEOL decides (last academy frame)
mv("seol", 32.96, T_FINAL, "idle", lookAt=[4.0, 2.0, -12.0], face=[[0, "thoughtful"], [0.3, "determined"]])
shot(32.96, T_FINAL, GRID, CU("seol", az=20, el=2, dist=0.75, shake=0.1))
flashes.append({"t": T_FINAL, "color": "#ffd25e", "amt": 0.45, "decay": 8})

# ================================================================================================
# FINAL HOOK · RL-22..30 · the neon rooftop, the delayed reward, the Reward Vault (stage outfits)
# ================================================================================================
ROOF = "rl_roof"
mood(T_FINAL, "rl_roof", 0.1)
DIA = {"bomi": [0.0, 0.5], "seol": [0.8, 1.3], "yul": [-0.8, 1.3], "haeon": [0.0, 2.1]}  # +x reads frame-left from the az-180 camera
place(T_FINAL, DIA, yaw=PI, dur=0.05)
# RL-22 DELAYED REWARD: walk past the +1; a small step back (1-2), then a big forward lunge (3-8)
c22 = [T_FINAL + k * BL for k in range(9)]
for w in MEM:
    mv(w, T_FINAL + 0.05, c22[2], "backwalk", stride=0.25, face="thoughtful")
    mv(w, c22[2], 35.155, "goto", to=[DIA[w][0], DIA[w][1] - 1.2], stride=0.85, endYaw=PI, face="determined")
ev("meter", T_FINAL, 34.8, **{"from": 0.28, "to": 0.36})
shot(T_FINAL, 35.155, ROOF, WIDE("group:1.1", az=205, el=17, dist=8.2, fov=40, to={"dist": 6.6}))
tag(33.55, 35.1, "DELAYED REWARD", "늦게 오는 보상도 리턴에 들어간다", "gold")
# RL-23 route A vs route B: SEOL points at B, YUL nods: they choose together
mv("seol", 35.155, 36.78, "point", target=[-0.4, 1.2, -9.0], face="proud")
mv("yul", 35.155, 36.0, "idle", look="seol", face="cool")
mv("yul", 36.0, 36.78, "boardNod", face="playful", look="seol")
mv("bomi", 35.155, 36.78, "idle", lookAt=[-2.4, 0.9, -1.5], face="curious")
mv("haeon", 35.155, 36.78, "idle", look="seol", face="soft")
shot(35.155, 36.78, ROOF, LEFT(cam([0.0, 1.25, 0.1], 180, 10, 3.3, 36, shake=0.25), 1.05))
insert(35.2, 36.75, "rlDelay")
# RL-24 the setback: BOMI takes the dark route first, the meter dips (−1), she stumbles
mv("bomi", 36.78, 37.6, "goto", to=[0.0, -1.9], stride=0.62, endYaw=PI, face="determined")
mv("bomi", 37.6, 38.0, "stumble", face="surprised")
mv("bomi", 38.0, 38.406, "recover", face=[[0, "worried"], [0.25, "determined"]])
ev("meter", 37.6, 38.0, **{"from": 0.36, "to": 0.22})
mood(37.6, "rl_dip", 0.15)
flashes.append({"t": 37.6, "color": "#ff5a6e", "amt": 0.35, "decay": 7})
word("−1", 37.6, 38.6, ROOF, kind="label", color="#ff5a6e", size=0.35, at=[0.5, 2.0, -2.2], hitAt=37.6)
shot(36.78, 37.6, ROOF, FULL("bomi", az=18, el=11, dist=3.8, shake=0.4))
shot(37.6, 38.406, ROOF, MCU("bomi", az=-14, el=4, dist=1.1, shake=0.5))
# RL-25 HAEON pulls her up again (callback to RL-06); the meter climbs past where it was
mv("haeon", 36.78, 38.4, "goto", to=[0.55, -1.0], stride=0.55, endYaw=PI + 0.6, face="worried")
mv("haeon", 38.406, 40.031, "idle", arms="holdR", face=[[0, "warm"], [0.6, "smile"]], look="bomi")
mv("bomi", 38.406, 40.031, "idle", arms="holdL", yaw=PI - 0.6, face=[[0, "bright"], [0.8, "laugh"]], look="haeon")
for w in ("seol", "yul"): mv(w, 36.78, 40.031, "idle", look="bomi", face="smile")
ev("meter", 38.6, 39.9, **{"from": 0.22, "to": 0.62})
mood(38.406, "rl_roof", 0.4)
reward(38.7, [4.6, 0.6, -9.5], to=[4.6, 3.8, -9.5], n=20, dur=1.2)
shot(38.406, 40.031, ROOF, cam([0.28, 1.25, -1.25], 205, 10, 2.7, 36, shake=0.25))
tag(38.45, 40.0, "COST NOW, RETURN LATER", "지금의 손해가 내일의 리턴", "gold", formula="−1 + 0.9·0 + 0.81·10 = 7.1")
# RL-26 the Reward Vault rotates open, ring by ring; EXPLORE 8 at full energy in a diamond
mood(40.031, "rl_vault", 0.2)
VD = {"bomi": [0.0, -5.4], "seol": [-0.95, -6.2], "yul": [0.95, -6.2], "haeon": [0.0, -7.0]}
place(40.031, VD, yaw=0.0)
for w in MEM: mv(w, 40.081, 43.305, "rlexplore8")
ev("vault", 40.031, 41.68)
shot(40.031, 41.68, ROOF, WIDE("group:1.2", az=0, el=12, dist=7.5, fov=42, to={"az": -10, "dist": 6.5}))
tag(40.05, 41.6, "EXPLORE TO FIND MORE", "탐험해야 더 큰 보상을 찾는다", "#b6f25a")
# RL-27 inside the treasure light: reward particles pulled into every chest; the meter maxes out
for k, w in enumerate(MEM): reward(41.7 + 0.15 * k, f"{w}:hands", to=f"{w}:chest", n=18, dur=1.3, off=[0, 0.6, 0])
ev("meter", 41.68, 43.0, **{"from": 0.62, "to": 1.0})
shot(41.68, 43.305, ROOF, TWO(az=0, el=10, dist=4.6, fov=38, to={"dist": 3.3}))
# RL-28 CU sequence on the beat: BOMI bright, HAEON warm, SEOL calm-proud, YUL smirk
c28 = [43.305 + k * BL * 1.0 for k in range(5)]
for k, (w, fc) in enumerate([("bomi", "bright"), ("haeon", "warm"), ("seol", "proud"), ("yul", "playful")]):
    t1_ = c28[k + 1] if k < 3 else 44.93
    mv(w, 43.305, 44.93, "idle", face=[[0, "smile"], [c28[k] - 43.305, fc]])
    shot(c28[k], t1_, ROOF, CU(w, az=10 if k % 2 else -10, el=2, dist=0.72, shake=0.1))
# RL-29 the wide crane-up over the vault balcony; RETURN wave -> joined high pose on the final word
LINE2 = {"haeon": [-1.65, -6.0], "bomi": [-0.55, -6.0], "seol": [0.55, -6.0], "yul": [1.65, -6.0]}
place(44.93, LINE2, yaw=0.0)
for k, w in enumerate(["haeon", "bomi", "seol", "yul"]): mv(w, 44.98, 46.6, "rlreturn8", phase=4, delay=0.25 * k)
shot(44.93, 46.6, ROOF, WIDE("group:1.9", az=0, el=10, dist=6.0, fov=48, to={"el": 13, "dist": 13.0}, shake=0.1))
tag(44.95, 46.5, "MAXIMIZE THE RETURN", "리턴을 끝까지 키워", "gold", formula="max 𝔼[G]")
# RL-30 the four turn to each other and laugh; fade to the night sky
mv("haeon", 46.6, DUR + 1, "idle", look="bomi", face="laugh")
mv("bomi", 46.6, DUR + 1, "idle", look="haeon", face="laugh")
mv("seol", 46.6, DUR + 1, "idle", look="yul", face="laugh")
mv("yul", 46.6, DUR + 1, "idle", look="seol", face="smile")
mood(46.6, "rl_end", 0.6)
shot(46.6, DUR + 1, ROOF, TWO(az=0, el=10, dist=3.6, fov=38, to={"dist": 4.4, "el": 14}, shake=0.05))
fades.append({"t0": DUR - 0.6, "t1": DUR + 0.05, "dir": "out"})
titles = [{"t0": 46.75, "t1": DUR - 0.05}]


# ---------------- spectacle: fireworks in the palette over Reward City ----------------
def cam_at(t):
    sh = next((x for x in shots if x["t0"] <= t < x["t1"]), shots[-1])
    c_ = sh["cam"]; to = c_.get("to", {})
    u = min(1.0, max(0.0, (t - sh["t0"]) / max(0.01, sh["t1"] - sh["t0"]))); u = u * u * (3 - 2 * u)
    g = lambda k, d: c_.get(k, d) + (to.get(k, c_.get(k, d)) - c_.get(k, d)) * u
    tg = c_["target"]
    if isinstance(tg, str) and tg.split(":")[0] in MEM: az = 0.0 + g("az", 0)  # members face +z in the finale
    else: az = g("az", 0)
    ty = float(tg.split(":")[1]) if isinstance(tg, str) and tg.startswith("group:") else 1.4
    return math.radians(az), g("el", 5), g("fov", 35), g("dist", 4), ty


def shell(t, kind="peony", color="gold", color2="white", side=0.0, dist=55, size=1.0, high=0.72, **kw):
    """a shell `dist` m beyond the group along the view, `side` across, at `high` of the way from frame centre to top"""
    az, el, fov, cd, ty = cam_at(t)
    ctr = [0.0, -6.0]
    vx, vz, lx, lz = -math.sin(az), -math.cos(az), math.cos(az), -math.sin(az)
    cam_y = ty + cd * math.sin(math.radians(el))
    ang = math.radians(fov / 2 * high - el)                      # elevation above horizontal of the target ray
    y = cam_y + (dist + cd) * math.tan(ang)
    spectacle.append({"t": r(t), "type": "firework", "kind": kind, "color": color, "color2": color2, "size": round(size * dist / 55, 2),
                      "pos": [r(ctr[0] + vx * dist + lx * side * dist * 0.45), r(max(8.0, y)), r(ctr[1] + vz * dist + lz * side * dist * 0.45)], **kw})


for t_, sd_, col_ in [(43.31, -0.5, "gold"), (43.72, 0.5, "#ff4fb0"), (44.14, -0.2, "cyan"), (44.55, 0.35, "#b6f25a")]: shell(t_, "peony", col_, side=sd_, size=0.8)
cl = [(44.93, -0.5, "peony", "gold"), (45.3, 0.55, "peony", "cyan"), (45.65, 0.0, "ring", "gold"), (45.96, -0.6, "peony", "#ff4fb0"),
      (46.18, 0.4, "peony", "#a77bff"), (46.35, -0.2, "peony", "#b6f25a"), (46.6, 0.0, "ring", "white"), (46.75, -0.55, "willow", "gold"), (46.9, 0.55, "willow", "gold"), (47.1, 0.0, "peony", "#4f8bff")]
for t_, sd_, kd_, col_ in cl: shell(t_, kd_, col_, "white" if col_ != "white" else "gold", side=sd_, size=0.85, amt=0.8)

# ---------------- finalize ----------------
for sh in shots:  # portrait (Shorts): close group shots need more distance (the frame is narrow)
    c_ = sh["cam"]
    if isinstance(c_["target"], str) and c_["target"].startswith("group") and c_.get("dist", 4) < 5 and "p" not in c_:
        c_["p"] = {"dist": round(c_.get("dist", 4) * 1.6, 2), **({"to": {"dist": round(c_["to"]["dist"] * 1.6, 2)}} if "dist" in c_.get("to", {}) else {})}
for sh in shots:  # portrait TEACH: keep the face clear of the board (shared TEACH() aims too high for these sets)
    c_ = sh["cam"]
    if sh.get("sub") == "br" and isinstance(c_["target"], str) and c_["target"].endswith(":chest") and "p" in c_ and c_["p"].get("fov") == 52:
        c_["p"] = {"offset": [0, 0.36, 0], "dist": 3.3, "fov": 50}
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
            out.append({**{k: v for k, v in out[-1].items() if k in ("sit", "ground", "footFwd")}, "t0": out[-1]["t1"], "t1": s["t0"], "move": "idle"})
        if out and s["t0"] < out[-1]["t1"]:
            out[-1]["t1"] = s["t0"]
        out.append(s)
    CHO[who] = [s for s in out if s["t1"] > s["t0"] + 1e-3]
shots.sort(key=lambda s: s["t0"])
for a_, b_ in zip(shots, shots[1:]):
    a_["t1"] = b_["t0"]
# sung parts (lip sync): per-line leads; the hooks are sung by all four
PARTS = {0: ["bomi"], 1: ["yul"], 2: ["bomi", "haeon"], 3: MEM, 4: ["haeon", "yul"], 5: ["seol"], 6: ["haeon"], 7: ["bomi"], 8: ["yul"],
         9: ["seol"], 10: ["yul"], 11: ["bomi", "haeon"], 12: ["yul"], 13: ["seol"], 14: ["bomi", "haeon"], 15: MEM, 16: MEM}
for i in range(len(AL)): singers[str(i)] = PARTS.get(i, MEM)

sb = {
    "song": "00-reinforcementlearning", "version": 1, "pick": {}, "world": "rl", "titleText": {"en": "REINFORCEMENT LEARNING", "ko": "강화학습"},
    "note": "Generated by src/storyboard/reinforcementlearning.py (scene cards: docs/REINFORCEMENT_DIRECTION.md). Editable; re-running overwrites.",
    "duration": DUR, "start": {k: {"pos": v, "yaw": PI} for k, v in ST.items()},
    "title": title, "titles": titles, "moods": sorted(moods, key=lambda m: m["t"]), "shots": shots, "choreo": CHO, "science": [],
    "gd": [], "inserts": sorted(inserts, key=lambda i: i["t0"]), "tags": tags, "flashes": flashes, "fades": fades, "rings": rings, "letterbox": letterbox,
    "holos": [], "orbs": orbs, "whips": whips, "singers": singers, "tokens": [],
    "spectacle": sorted(spectacle, key=lambda e: e.get("t", e.get("t0", 0))),
    "words": words, "fixtures": [], "swev": sorted(swev, key=lambda e: e["t0"]), "swconf": {},
}
tmp = SONG / "storyboard.json.tmp"
tmp.write_text(json.dumps(sb, ensure_ascii=False, indent=1))
tmp.replace(SONG / "storyboard.json")
nb = sum(1 for s in shots if isinstance(s["cam"]["target"], str) and s["cam"]["target"].split(":")[-1] in ("face", "head", "chest", "eyes")
         or (isinstance(s["cam"]["target"], str) and s["cam"]["target"].startswith("group") and s["cam"].get("dist", 9) <= 4.7)
         or (isinstance(s["cam"]["target"], list) and s["cam"].get("dist", 9) <= 3.2))
print(f"shots={len(shots)} bust/waist={nb} ({100 * nb / len(shots):.0f}%) inserts={len(inserts)} words={len(words)} ev={len(swev)} "
      + " ".join(f"{m}={len(CHO[m])}" for m in MEM) + f"  policy(2,2)={'↑↓←→'[policy(2, 2)]} V(0,4)={V[(0, 4)]:.2f}")
