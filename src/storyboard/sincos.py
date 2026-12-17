"""Storyboard generator for 04-sincos: "UP & DOWN (삼각함수)" (docs/SINCOS_DIRECTION.md).

Cast: BOMI (sine: 높이, rose, UP) and SEOL (cosine: 밑변, sky blue, DOWN); tangent (gold) is their duet.
One right triangle is the motif: θ at the bottom-left corner, right angle bottom-right. With 빗변 = 1 its height IS
sin θ and its base IS cos θ, so sin² + cos² = 1 is Pythagoras on the same shape, and sweeping θ toward 90° makes
the height rise and the base shrink ("사인은 up, 코사인은 down").
Times come from alignment.json (word onsets), beats.json (152 BPM) and events.json (measured; the 34.4-36.2 s full
stop and the 36.3 / 36.6 / 36.9 s final stabs). Renderer side: src/web/src/props_trig.js (sets, hero triangle,
math tiles), hud_trig.js (math cards and boards), choreo.js (count / angleArm / trace / present / sinUp / cosDown /
updown8). Wardrobe changes (cast.json) land on the 12.94 and 19.58 cuts.
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import MOODS, r, cam, CU, MCU, MED, WIDE, TWO, TEACH  # noqa: E402

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/04-sincos")
AL = {l["line_id"]: l for l in json.loads((SONG / "alignment.json").read_text())["lines"]}
BT = json.loads((SONG / "beats.json").read_text())
BEATS, DUR = BT["beats"], BT["duration"]
BL = 60 / BT["bpm"]
PI = math.pi


def L(i): return AL[i]["start"]
def LE(i): return AL[i]["end"]
def W(i, k): return AL[i]["words"][k]["start"]   # word onset
def B(t): return min(BEATS, key=lambda b: abs(b - t))
def BAFTER(t): return min(b for b in BEATS if b >= t - 1e-3)


def tri_pts(A, Lh, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return list(A), [A[0] + Lh * c, A[1], A[2]], [A[0] + Lh * c, A[1] + Lh * s, A[2]]


# ---------------- palettes: night blue / pearl / stage (rose = sin, sky blue = cos, gold = tan) ----------------
MOODS = dict(MOODS)
off = dict(gridAmt=0.0, netAmt=0.0)
MOODS["tr_crystal"] = dict(MOODS["intro"], **off, skyTop="#02041a", skyHorizon="#1a2a6a", glow="#7f9cff", glowAmt=0.35, fog="#070b26", fogDensity=0.018, key=2.3, hemi=1.15, rim=1.9, rimA="#ff8fbf", rimB="#7cc4ff", particles=0.55, bloom=0.85, beatAmt=0.25)
MOODS["tr_build"] = dict(MOODS["tr_crystal"], glowAmt=0.5, particles=0.9, beatAmt=0.6)
MOODS["tr_hall"] = dict(MOODS["white"], **off, skyTop="#e4def8", skyHorizon="#fbf6ff", glow="#ffd6ea", glowAmt=0.15, fog="#eee9f8", fogDensity=0.022, key=2.4, hemi=1.9, rim=1.5, rimA="#ff9cc8", rimB="#8cc8ff", particles=0.3, bloom=0.4, beatAmt=0.5)
MOODS["tr_hush"] = dict(MOODS["tr_hall"], beatAmt=0.0, particles=0.15, key=2.2)
MOODS["tr_stage"] = dict(MOODS["final"], **off, skyTop="#050320", skyHorizon="#3a1e6a", glow="#c7a8ff", glowAmt=0.45, fog="#0c0826", fogDensity=0.012, key=2.5, hemi=1.3, rim=2.1, rimA="#ff8fbf", rimB="#7cc4ff", particles=1.0, bloom=0.9, beatAmt=0.8)
MOODS["tr_full"] = dict(MOODS["tr_stage"], glowAmt=0.6, particles=1.3, beatAmt=1.0)
MOODS["tr_stop"] = dict(MOODS["tr_stage"], key=1.9, hemi=0.8, glowAmt=0.2, particles=0.25, beatAmt=0.0, rim=2.4)
MOODS["tr_end"] = dict(MOODS["tr_stage"], glowAmt=0.55, particles=0.9, beatAmt=0.0)

moods, shots, inserts, tags, flashes, fades, rings, letterbox, orbs, whips, spectacle = ([] for _ in range(11))
words, fixtures, swev, mcards = [], [], [], []
singers = {}


def mood(t, name, fade=0.6): moods.append({"t": r(t), "fade": fade, "name": name, **MOODS[name]})
def shot(t0, t1, set_, c, sub="bl", kind="", **kw): shots.append({"t0": r(t0), "t1": r(t1), "zone": "city", "set": set_, "cam": c, "sub": sub, "kind": kind, **kw})
def insert(t0, t1, panel, **kw): inserts.append({"t0": r(t0), "t1": r(t1), "panel": panel, **kw})
def ev(type_, t0, t1=None, **kw): swev.append({"type": type_, "t0": r(t0), **({"t1": r(t1)} if t1 is not None else {}), **kw})
def card(type_, t0, t1, **kw):
    c = {"type": type_, "t0": r(t0), "t1": r(t1), "fit": "center", **kw}   # owner 2026-12-16: math big and centred, may cover members
    if "at" in c: c["at"] = {k: r(v) for k, v in c["at"].items()}
    mcards.append(c); return c
def word(text, t0, t1, set_, **kw):
    w = {"text": text, "t0": r(t0), "t1": r(t1), "set": set_, **kw}
    words.append(w); return w


CHO = {"bomi": [], "seol": []}
def mv(who, t0, t1, move, **kw):
    for w in ([who] if isinstance(who, str) else who): CHO[w].append({"t0": r(t0), "t1": r(t1), "move": move, **kw})
def both(t0, t1, move, **kw): mv(["bomi", "seol"], t0, t1, move, **kw)


# ================================================================================================
# A · 0.00-3.28 opening hook "삼각함수, 사인 코사인 탄젠트" (crystal stage, stage_dress)
# The triangle draws itself between the two members; sin / cos / tan light up on the sung words.
# ================================================================================================
CRY = "tr_crystal"
mood(0.0, "tr_crystal", 0.01)
fades.append({"t0": 0.0, "t1": 0.25, "dir": "in"})
T1A, T1L, T1D = [-1.2, 0.55, -0.6], 3.0, 37.0          # definitions triangle: base 2.40, height 1.81
A1, B1, C1 = tri_pts(T1A, T1L, T1D)
SE, BO = [-1.85, 0.55], [1.85, 0.55]                   # SEOL beside the θ corner (owns 밑변), BOMI beside 높이
ev("tri", 0.0, 12.94, at=T1A, L=T1L, theta=T1D, draw=[r(0.15), r(1.25)], labelScale=0.82, base=0.35,
   fnwords={"sin": r(W(0, 1)), "cos": r(W(0, 2)), "tan": r(W(0, 3))}, fnpos={"sin": [0.45, 1.55, 0.03], "cos": [1.2, 1.95, 0.03], "tan": [1.95, 1.55, 0.03]}, fnEnd=r(L(1) + 0.2))
ev("trihi", W(0, 1), W(0, 1) + 0.8, side="opp", amt=0.8)
ev("trihi", W(0, 2), W(0, 2) + 0.8, side="adj", amt=0.8)
ev("trihi", W(0, 3), W(0, 3) + 0.9, side="hyp", amt=0.8)
mv("seol", 0.0, 1.32, "idle", at=SE, yaw=0.25, face=[[0, "cool"], [0.8, "soft"]], lookAt=[0.0, 1.6, -0.6])
mv("bomi", 0.0, 1.32, "idle", at=BO, yaw=-0.25, face=[[0, "bright"], [0.8, "smile"]], lookAt=[0.0, 1.6, -0.6])
mv("bomi", W(0, 1) - 0.08, W(0, 2), "idle", arms="upR", face="excited")               # 사인: BOMI index up
mv("bomi", W(0, 2), W(0, 3), "idle", face="smile", look="seol")
mv("seol", W(0, 1), W(0, 2) - 0.08, "idle", face="soft", look="bomi")
mv("seol", W(0, 2) - 0.08, W(0, 3), "idle", arms="downL", face="playful")             # 코사인: SEOL palm down
both(W(0, 3) - 0.08, 3.28, "idle", arms="tri", face="bright")                          # 탄젠트: hands make a small triangle
shot(0.0, W(0, 2), CRY, WIDE("group:1.35", az=0, el=12, dist=8.2, fov=38, to={"dist": 7.0, "el": 9}, shake=0.05,
                             p={"dist": 11.5, "to": {"dist": 10.0}}), kind="full")
shot(W(0, 2), 3.28, CRY, cam([0.0, 1.2, 0.0], 0, 7, 5.2, 36, shake=0.12, to={"dist": 4.8}, p={"dist": 6.8, "to": {"dist": 6.3}}), kind="med", sub="bc")
title = {"t0": 0.2, "t1": 3.15, "y": 0.15, "py": 0.2, "inD": 0.7, "outD": 0.6}
singers.update({"0": ["bomi", "seol"]})

# ================================================================================================
# B · 3.28-6.30 "사인은 빗변 분의 높이" (BOMI owns sine). Korean puts the denominator first: 빗변 lights, then 높이.
# ================================================================================================
mv("bomi", 3.28, 4.62, "idle", yaw=-0.35, arms="upR", face=[[0, "bright"], [0.7, "playful"]])
mv("seol", 3.28, 4.62, "idle", yaw=0.3, face="soft", look="bomi")
ev("trihi", W(1, 1), 6.28, side="hyp", amt=0.9)
ev("trihi", W(1, 3), 6.28, side="opp", amt=1.0)
card("def", 3.32, 6.26, fn="sin", side="l", y=0.24, accent="sin", at={"fn": L(1), "den": W(1, 1), "num": W(1, 3)}, p={"y": 0.11})
shot(3.28, 4.62, CRY, MCU("bomi", az=-18, el=3, dist=1.15, fov=30), kind="cu", sub="br")
# presenter: BOMI traces 높이 bottom → top on "높이"
mv("bomi", 4.62, 6.30, "trace", path=[B1, C1], u=[(W(1, 3) - 4.62 - 0.12) / 1.68, (W(1, 3) - 4.62 + 0.75) / 1.68], face=[[0, "smile"], [0.6, "aha"]])
shot(4.62, 6.30, CRY, cam([0.6, 1.35, 0.0], -8, 6, 4.6, 36, to={"az": -2}, shake=0.1, p={"target": [0.9, 1.5, 0.0], "dist": 6.2}), kind="med", sub="br")
singers["1"] = ["bomi"]

# ================================================================================================
# C · 6.30-9.02 "코사인은 빗변 분의 밑변" (SEOL owns cosine)
# ================================================================================================
mv("seol", 6.30, 7.54, "idle", yaw=0.35, arms="downL", face=[[0, "cool"], [0.6, "smile"]])
mv("bomi", 4.62 + 1.68, 7.54, "idle", yaw=-0.3, face="warm", look="seol")
ev("trihi", W(2, 1), 9.0, side="hyp", amt=0.9)
ev("trihi", W(2, 3), 9.0, side="adj", amt=1.0)
card("def", 6.34, 8.98, fn="cos", side="r", y=0.24, accent="cos", at={"fn": L(2), "den": W(2, 1), "num": W(2, 3)}, p={"y": 0.11})
shot(6.30, 7.54, CRY, MCU("seol", az=18, el=3, dist=1.15, fov=30), kind="cu", sub="bl")
mv("seol", 7.54, 9.02, "trace", side="L", path=[A1, B1], u=[(W(2, 3) - 7.54 - 0.15) / 1.48, (W(2, 3) - 7.54 + 0.55) / 1.48], face=[[0, "cool"], [0.7, "proud"]])
mv("bomi", 7.54, 9.02, "idle", yaw=-0.4, face="curious", lookAt=[0.0, 0.55, -0.6])
shot(7.54, 9.02, CRY, cam([-0.6, 1.3, 0.0], 8, 6, 4.6, 36, to={"az": 2}, shake=0.1, p={"target": [-0.9, 1.4, 0.0], "dist": 6.2}), kind="med", sub="bl")
singers["2"] = ["seol"]

# ================================================================================================
# D · 9.02-12.94 "탄젠트는 밑변 분의 높이": layered hands (SEOL 밑변 low = denominator, BOMI 높이 high = numerator),
# then the recap card on the build and the first half of the hook (up, down).
# ================================================================================================
ev("trihi", W(3, 1), 11.6, side="adj", amt=1.0)
ev("trihi", W(3, 3), 11.6, side="opp", amt=1.0)
card("def", 9.06, 12.16, fn="tan", side="l", y=0.24, accent="tan", at={"fn": L(3), "den": W(3, 1), "num": W(3, 3)}, p={"y": 0.11})   # held to 12.16 so 높이 (sung 11.32) reads ~0.8 s (owner 2026-12-16)
mv("seol", 9.02, W(3, 1) - 0.05, "idle", yaw=0.2, face="smile", look="bomi")
mv("seol", W(3, 1) - 0.05, 11.6, "present", side="L", target=[0.0, 0.55, -0.6], face=[[0, "proud"], [1.0, "smile"]])
mv("bomi", 9.02, W(3, 3) - 0.05, "idle", yaw=-0.2, face="curious", look="seol")
mv("bomi", W(3, 3) - 0.05, 11.6, "present", target=[1.2, 1.45, -0.6], face=[[0, "aha"], [0.3, "bright"]])
shot(9.02, 10.12, CRY, MCU("seol", az=14, el=3, dist=1.3, fov=31, offset=[-0.42, -0.1, 0], p={"offset": [0, -0.04, 0], "dist": 1.75}), kind="cu", sub="bl")
shot(10.12, 11.6, CRY, MCU("bomi", az=-16, el=3, dist=1.3, fov=31, offset=[-0.42, -0.1, 0], p={"offset": [0, -0.04, 0], "dist": 1.75}), kind="cu", sub="bl")
# build 11.6-12.94: recap card + the first half of the hook (sin up, cos down), mirrored
mood(11.6, "tr_build", 0.8)
card("trio", 12.2, 12.92, side="c", y=0.06, at={"rows": 12.2}, p={"y": 0.1})
c0 = BAFTER(11.6)
mv("bomi", 11.6, c0, "idle", yaw=0.0, face="bright")
mv("seol", 11.6, c0, "idle", yaw=0.0, face="cool")
mv("bomi", c0, 12.94, "updown8", yaw=0.0, face=[[0, "bright"], [0.9, "excited"]])
mv("seol", c0, 12.94, "updown8", yaw=0.0, mirror=True, face=[[0, "cool"], [0.9, "playful"]])
ev("floorring", 11.75)
shot(11.6, 12.94, CRY, WIDE("group:1.2", az=0, el=10, dist=7.6, fov=38, to={"dist": 6.4, "el": 13}, shake=0.15, p={"dist": 10.5, "to": {"dist": 9.6}}), kind="full", sub="bc")
singers["3"] = ["bomi", "seol"]

# ================================================================================================
# E · 12.94-19.58 the special-angle memory hall (cyber_suit): 30 / 45 / 60 (arms at those angles), sin counts
# 1-2-3 rising (BOMI), cos counts 3-2-1 falling (SEOL, the reversal), V-sign "÷ 2", "that's the rule"
# ================================================================================================
HAL = "tr_hall"
mood(12.94, "tr_hall", 0.15)
flashes.append({"t": 13.2, "color": "#ffffff", "amt": 0.22, "decay": 10})
HB, HS_ = [-0.75, 1.0], [0.75, 1.0]
angs = [W(4, 0), W(4, 1), W(4, 2)]
mv("bomi", 12.94, 14.66, "angleArm", at=HB, yaw=0.0, angles=[[angs[0] - 12.94, 30], [angs[1] - 12.94, 45], [angs[2] - 12.94, 60]], face=[[0, "excited"], [0.9, "proud"]])
mv("seol", 12.94, 14.66, "angleArm", at=HS_, yaw=0.0, side="L", angles=[[angs[0] - 12.94, 30], [angs[1] - 12.94, 45], [angs[2] - 12.94, 60]], face=[[0, "cool"], [0.9, "smile"]])
for k, deg in enumerate((30, 45, 60)): ev("portal", angs[k], 19.5, deg=deg)
for k, deg in enumerate((30, 45, 60)): ev("portal", angs[k], angs[k] + 1.1, deg=deg, side="hyp")
shot(12.94, 14.66, HAL, WIDE([0.15, 1.45, -0.6], az=0, el=8, dist=8.0, fov=40, to={"dist": 7.2}, shake=0.12, p={"dist": 11.0, "to": {"dist": 10.4}}), kind="full")
singers["4"] = ["bomi", "seol"]
# sin: 1, 2, 3 rising (BOMI) + the table card's sin row (√1 √2 √3 appear on the words)
sinT = [W(5, 2), W(5, 4), W(5, 6)]
TAB = {"h0": angs[0], "h1": angs[1], "h2": angs[2], "sin": L(5), "sin0": sinT[0], "sin1": sinT[1], "sin2": sinT[2]}
mv("bomi", 14.66, 16.68, "count", counts=[[sinT[0] - 14.66 - 0.06, 1, 0], [sinT[1] - 14.66 - 0.06, 2, 1], [sinT[2] - 14.66 - 0.06, 3, 2]], face=[[0, "bright"], [1.0, "excited"]])
mv("seol", 14.66, 16.68, "idle", face="smile", look="bomi")
for k, deg in enumerate((30, 45, 60)): ev("portal", sinT[k], 16.68, deg=deg, side="opp")
shot(14.66, 16.68, HAL, MCU("bomi", az=10, el=3, dist=1.35, fov=32, offset=[0.42, 0.0, 0], p={"offset": [0, -0.04, 0], "dist": 1.75}), kind="cu", sub="bl")
# cos: 3, 2, 1 falling (SEOL), the reversal arrow on "거꾸로"
cosT = [W(6, 1), W(6, 2) + 0.18, W(6, 3)]
TAB.update({"cos": L(6), "cos0": cosT[0], "cos1": cosT[1], "cos2": cosT[2], "rev": W(6, 3)})   # 30° → 60°: √3, √2, √1 (SEOL counts 3-2-1)
mv("seol", 16.68, 18.08, "count", side="L", counts=[[cosT[0] - 16.68 - 0.05, 3, 2], [cosT[1] - 16.68 - 0.05, 2, 1], [cosT[2] - 16.68 - 0.05, 1, 0]], face=[[0, "cool"], [0.8, "playful"]])
mv("bomi", 16.68, 18.08, "idle", face="curious", look="seol")
mood(17.0, "tr_hush", 0.4)
for k, deg in enumerate((30, 45, 60)): ev("portal", cosT[k], 18.08, deg=deg, side="adj")
shot(16.68, 18.08, HAL, MCU("seol", az=-12, el=3, dist=1.35, fov=32, offset=[0.42, 0.0, 0], p={"offset": [0, -0.04, 0], "dist": 1.75}), kind="cu", sub="bl")
# ÷ 2: V-signs on "이로", the /2 appears on "나눠"; "that's the rule" to the lens
TAB.update({"div": W(7, 2)})
both(18.08, W(7, 1) - 0.05, "idle", face="bright")
mv("bomi", W(7, 1) - 0.05, 18.86, "idle", arms="vsign", face="playful")
mv("seol", W(7, 1) - 0.05, 18.86, "idle", arms="vsignL", face="playful")
mv("bomi", 18.86, 19.58, "point", target=[-0.2, 1.4, 6.0], face="proud")
mv("seol", 18.86, 19.58, "idle", arms="oneL", face=[[0, "cool"], [0.3, "smile"]])
mood(18.3, "tr_hall", 0.3)
shot(18.08, 19.58, HAL, TWO(az=0, el=6, dist=3.3, fov=34, shake=0.15, offset=[0, 0.42, 0], p={"offset": [0, -0.1, 0], "dist": 4.4}), kind="med", sub="bc")
card("table", 14.7, 19.54, side="r", y=0.06, scale=0.9, rows=["sin", "cos"], at=TAB, note="sin 30° = √1/2 = 1/2,  cos 60° = 1/2", p={"y": 0.09})
CARD_E = mcards[-1]
singers.update({"5": ["bomi"], "6": ["seol"], "7": ["bomi", "seol"]})
for k, deg in enumerate((30, 45, 60)):
    x0 = {30: -3.3, 45: -0.55, 60: 2.15}[deg]; Lh = 2.9; bx = x0 + Lh * math.cos(math.radians(deg)); cy = Lh * math.sin(math.radians(deg))
    word(f"√{k + 1}", sinT[k], W(7, 2), HAL, kind="math", expr=f"√{k + 1}", color="rose", size=0.36, at=[r(bx + 0.42), r(cy + 0.12), -3.0], face="cam")
    word(f"√{k + 1}/2", W(7, 2), 19.58, HAL, kind="math", expr=f"√{k + 1}/2", color="rose", size=0.5, at=[r(bx + 0.42), r(cy + 0.12), -3.0], face="cam")
    word(f"√{3 - k}", cosT[k], W(7, 2), HAL, kind="math", expr=f"√{3 - k}", color="blue", size=0.36, at=[r((x0 + bx) / 2), 0.42, -2.9], face="cam")
    word(f"√{3 - k}/2", W(7, 2), 19.58, HAL, kind="math", expr=f"√{3 - k}/2", color="blue", size=0.5, at=[r((x0 + bx) / 2), 0.42, -2.9], face="cam")

# ================================================================================================
# F · 19.58-25.38 the UP & DOWN stage (stage_dress): the full signature hook on "사인 나누기 코사인은 탄젠트"
# (sin up, cos down, the diagonal = slope = tan), then the tan values on the big triangle (θ 30 → 45 → 60)
# ================================================================================================
STG = "tr_stage"
mood(19.58, "tr_stage", 0.12)
flashes.append({"t": 19.58, "color": "#ffe8f4", "amt": 0.3, "decay": 9})
T2A, T2L = [-4.4, 0.02, -5.5], 7.2   # big triangle, hypotenuse = the giant arc's radius
SB, SS = [-0.62, 1.15], [0.62, 1.15]
mv("bomi", 19.58, 22.16, "updown8", at=SB, yaw=0.0, phase=0)
mv("seol", 19.58, 22.16, "updown8", at=SS, yaw=0.0, mirror=True, face=[[0, "cool"], [0.9, "smile"], [2.1, "playful"]])
ev("beams", W(8, 0), W(8, 0) + 1.0, dir="up", amt=1.2)
ev("beams", W(8, 2), W(8, 2) + 1.0, dir="down", amt=1.2)
card("ratio", 19.62, 22.12, side="tr", y=0.04, scale=0.85, at={"sin": W(8, 0), "cos": W(8, 2), "tan": W(8, 3)}, p={"y": 0.1})
ev("tri", 19.58, 31.44, at=T2A, L=T2L, theta=37.0, labelScale=2.0, base=0.45,
   glide=[[19.58, 37.0], [r(W(9, 0)), 30.0], [r(W(9, 3)), 45.0], [r(W(9, 4)), 60.0], [r(25.38), 37.0]], degLabel=False)
shot(19.58, 20.34, STG, WIDE("group:1.3", az=0, el=10, dist=11.0, fov=40, to={"dist": 6.2, "el": 9}, shake=0.15, p={"dist": 14.0, "to": {"dist": 9.0}}), kind="full")
shot(20.34, 22.16, STG, TWO(az=-12, el=10, dist=2.15, fov=34, offset=[0, 0.12, 0], to={"az": 8}, p={"dist": 5.2, "el": 14, "to": {"az": 8}}), kind="med", sub="bc")
singers["8"] = ["bomi", "seol"]
# tan values: √3/3 (30°), 1 (45°), √3 (60°): the slope of the hypotenuse grows
TV = {"v0": W(9, 1), "v1": W(9, 3), "v2": W(9, 4)}
card("tanvals", 22.2, 25.34, side="r", y=0.22, at=TV, p={"y": 0.1})
mv("bomi", 22.16, 23.62, "count", counts=[[W(9, 0) - 22.16 + 0.02, 3, 0]], face=[[0, "bright"], [0.8, "smile"]])
mv("seol", 22.16, 23.62, "idle", face="smile", look="bomi")
shot(22.16, 23.62, STG, MCU("bomi", az=-16, el=3, dist=1.15, fov=30), kind="cu", sub="bl")
ev("tri", 23.62, 25.38, at=T2A, L=T2L, theta=30.0, labelScale=2.0, base=0.5, glide=[[23.62, 30.0], [r(W(9, 3)), 45.0], [r(W(9, 4)), 60.0]], degLabel=True)
ev("trihi", 23.62, 25.38, side="hyp", amt=1.0)
both(23.62, 25.38, "present", target=[-1.0, 3.2, -5.5], face=[[0, "excited"], [0.8, "bright"]])
CHO["seol"][-1]["side"] = "R"
shot(23.62, 25.38, STG, WIDE([-0.6, 2.2, -2.0], az=8, el=10, dist=11.5, fov=42, to={"az": 2}, shake=0.12, p={"dist": 15.5}), kind="full", sub="bc")
singers["9"] = ["bomi", "seol"]

# ================================================================================================
# G · 25.38-31.44 "사인 제곱 더하기 코사인 제곱은 일": the board (빗변 = 1 so height = sin θ, base = cos θ:
# Pythagoras), SEOL's held "코사인~", then the floor ring closes on "일" and both show "1"
# ================================================================================================
mood(24.8, "tr_full", 0.3)
mv("bomi", 25.38, 27.58, "teach", yaw=0.0, face=[[0, "proud"], [1.2, "smile"]])
mv("seol", 25.38, 27.58, "idle", face="curious", look="bomi")
insert(25.42, 27.54, "trigIdentity", theta0=30, theta1=60, center=True)
shot(25.38, 27.58, STG, TEACH("bomi"), kind="teach", sub="br")
idc = card("identity", 27.62, 31.4, side="r", y=0.2, theta=36, at={"sin": 27.62, "plus": 27.62, "cos": W(10, 3), "one": W(10, 5)}, p={"y": 0.1})
mv("seol", 27.58, 29.14, "idle", arms="downL", face=[[0, "soft"], [0.8, "cool"]])
mv("bomi", 27.58, 29.14, "idle", face="warm", look="seol")
shot(27.58, 29.14, STG, MCU("seol", az=14, el=3, dist=1.25, fov=30, offset=[0.4, 0.0, 0], to={"dist": 1.15}, p={"offset": [0, 0.02, 0], "dist": 1.6, "to": {"dist": 1.5}}), kind="cu", sub="bl")
ev("tri", 29.14, 31.44, at=T2A, L=T2L, theta=37.0, labelScale=2.0, base=0.6, quarter=[r(29.14), r(30.4)], tip=True)
ev("ring", 29.14, 31.44, close=W(10, 5), r=1.9, at=[0.0, 1.15])
ev("floorring", W(10, 5))
mv("bomi", 29.14, W(10, 5) - 0.1, "idle", face="smile", look="seol")
mv("seol", 29.14, W(10, 5) - 0.1, "idle", face="smile", look="bomi")
mv("bomi", W(10, 5) - 0.1, 31.44, "idle", arms="one", face="bright")
mv("seol", W(10, 5) - 0.1, 31.44, "idle", arms="oneL", face="bright")
flashes.append({"t": W(10, 5), "color": "#ffffff", "amt": 0.18, "decay": 8})
shot(29.14, 30.36, STG, MCU("bomi", az=-14, el=3, dist=1.25, fov=30, offset=[0.4, -0.1, 0], p={"offset": [0, -0.04, 0], "dist": 1.65}), kind="cu", sub="bl")
shot(30.36, 31.44, STG, WIDE("group:1.2", az=0, el=14, dist=7.0, fov=40, to={"el": 22, "dist": 6.2}, shake=0.1, p={"dist": 9.6, "to": {"dist": 8.8}}), kind="full", sub="bc")
singers["10"] = ["bomi", "seol"]

# ================================================================================================
# H · 31.44-37.36 "예각에선 사인은 up, 코사인은 down": θ sweeps on the giant arc (height ↑, base ↓);
# BOMI rises with the rose columns, SEOL's a cappella "down" with the falling blue columns, then the final pose
# with the triangle's three sides lit on the three stabs (36.3 / 36.6 / 36.9)
# ================================================================================================
SW0, SW1 = 31.44, 36.1
ev("tri", 31.44, 36.22, at=T2A, L=T2L, labelScale=2.0, base=0.55, sweep=[r(SW0), r(SW1), 8.0, 82.0], quarter=True, tip=True)
card("updown", 31.48, 36.16, side="tl", y=0.06, sweep=[r(SW0), r(SW1)], at={"up": W(11, 1), "down": W(11, 3)}, scale=0.9, p={"y": 0.08})
both(31.44, 32.26, "idle", face=[[0, "curious"], [0.4, "smile"]], lookAt=[-2.0, 3.0, -5.5])
shot(31.44, 32.26, STG, TWO(az=0, el=8, dist=3.4, fov=36, to={"dist": 3.1}), kind="med", sub="bc")
mv("bomi", 32.26, 34.2, "sinUp", face=[[0, "determined"], [0.45, "excited"], [1.3, "bright"]])
mv("seol", 32.26, 34.2, "idle", face="smile", look="bomi")
ev("beams", W(11, 1), 34.35, dir="up", amt=1.8)
shot(32.26, 34.2, STG, cam("bomi:chest", -14, 2, 2.3, 34, to={"el": 16, "dist": 2.6, "offset": [0, 0.45, 0]}, shake=0.15, p={"dist": 2.9, "to": {"dist": 3.2, "el": 16}}), kind="med", sub="br")
mood(34.38, "tr_stop", 0.25)
mv("seol", 34.2, 36.22, "cosDown", side="L", lookUp=0.95, face=[[0, "cool"], [0.9, "soft"], [1.5, "warm"]])
mv("bomi", 34.2, 36.22, "idle", arms="upR", face="soft", look="seol")
ev("beams", W(11, 3), 36.2, dir="down", amt=1.8)
shot(34.2, 36.22, STG, cam("seol:face", 14, 7, 1.1, 30, to={"el": 2, "dist": 0.95}, shake=0.0), kind="cu", sub="bl")
singers["11"] = ["bomi", "seol"]
# final pose: BOMI up (sin), SEOL down (cos), the triangle's sides light on the stabs: 높이, 밑변, 빗변
mood(36.22, "tr_end", 0.05)
flashes.append({"t": 36.24, "color": "#fff0f8", "amt": 0.32, "decay": 7})
mv("bomi", 36.22, DUR + 1, "idle", arms="upR", face="bright", yaw=0.12)
mv("seol", 36.22, DUR + 1, "idle", arms="downL", face=[[0, "cool"], [0.4, "smile"]], yaw=-0.12)
ev("tri", 36.22, DUR + 1, at=T2A, L=T2L, theta=45.0, labelScale=2.0, base=0.3, quarter=True)
for t_, side in ((36.28, "opp"), (36.58, "adj"), (36.88, "hyp")): ev("trihi", t_, DUR + 1, side=side, amt=1.2)
ev("beams", 36.28, DUR + 1, dir="up", amt=1.0); ev("beams", 36.58, DUR + 1, dir="down", amt=1.0)
shot(36.22, DUR + 1, STG, WIDE("group:1.2", az=0, el=8, dist=5.6, fov=40, to={"dist": 5.1}, shake=0.03, p={"dist": 10.5, "to": {"dist": 9.8}}), kind="full", sub="bc")
titles = [{"t0": 36.3, "t1": DUR + 0.05, "y": 0.17, "py": 0.2, "inD": 0.55, "hold": True}]

# ---------------- finalize ----------------
for sh in shots:  # respectful framing: body/group shots never look up from below
    c_ = sh["cam"]
    if not (isinstance(c_["target"], str) and c_["target"].split(":")[-1] in ("face", "eyes", "head")):
        if c_.get("el", 5) < 6: c_["el"] = 6
        if "to" in c_ and c_["to"].get("el", 10) < 6: c_["to"]["el"] = 6
for who, segs in CHO.items():
    segs[:] = [s_ for s_ in segs if s_["t1"] > s_["t0"] + 1e-3]
    segs.sort(key=lambda s: s["t0"])
    out = []
    for s in segs:
        s = {k: v for k, v in s.items() if v is not None}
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
for i in range(len(AL)): singers.setdefault(str(i), ["bomi", "seol"])

# shot-mix report (brief: 35-40 % face close-ups, 30-35 % bust/waist, 20-25 % full duo, ~10 % math-focused)
tot = {}
for sh in shots: tot[sh["kind"]] = tot.get(sh["kind"], 0) + min(sh["t1"], DUR) - sh["t0"]
mix = {k: round(100 * v / DUR, 1) for k, v in sorted(tot.items())}

sb = {
    "song": "04-sincos", "version": 1, "pick": {}, "world": "trig", "titleText": {"en": "UP & DOWN", "ko": "삼각함수"},
    "note": "Generated by src/storyboard/sincos.py (scene cards: docs/SINCOS_DIRECTION.md). Editable; re-running overwrites.",
    "duration": DUR, "start": {"bomi": {"pos": BO, "yaw": -0.25}, "seol": {"pos": SE, "yaw": 0.25}},
    "title": title, "titles": titles, "moods": sorted(moods, key=lambda m: m["t"]), "shots": shots, "choreo": CHO, "science": [],
    "gd": [], "inserts": inserts, "tags": tags, "flashes": flashes, "fades": fades, "rings": rings, "letterbox": letterbox,
    "holos": [], "orbs": orbs, "whips": whips, "singers": singers, "tokens": [],
    "spectacle": spectacle, "words": words, "fixtures": fixtures, "swev": swev, "swconf": {}, "mcards": mcards, "shotMix": mix,
}
tmp = SONG / "storyboard.json.tmp"
tmp.write_text(json.dumps(sb, ensure_ascii=False, indent=1))
tmp.replace(SONG / "storyboard.json")
print(f"shots={len(shots)} cards={len(mcards)} inserts={len(inserts)} words={len(words)} ev={len(swev)} bomi={len(CHO['bomi'])} seol={len(CHO['seol'])} mix={mix}")
