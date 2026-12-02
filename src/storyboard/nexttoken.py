"""Storyboard generator for 00-nexttoken: "The Library of Unwritten Words" (docs/NEXTTOKEN_DIRECTION.md).

Cast: BOMI and SEOL only (role ids are the member ids). Scene cards NT-01 … NT-21 map 1:1 to the blocks below.
Sets, fixtures, the hand-carried word tiles and set events are rendered by src/web/src/songworld.js
(props_nt.js / hud_nt.js). Times come from alignment.json, beats.json and events.json (measured; 152 BPM).
Wardrobe changes (cast.json) land on the 13.12 and 44.91 cuts.
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import MOODS, r, cam, CU, MCU, MED, WIDE, TWO, TEACH  # noqa: E402

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/00-nexttoken")
AL = {l["line_id"]: l for l in json.loads((SONG / "alignment.json").read_text())["lines"]}
BT = json.loads((SONG / "beats.json").read_text())
BEATS, DUR = BT["beats"], BT["duration"]
BL = 60 / BT["bpm"]
PI = math.pi


def L(i): return AL[i]["start"]
def LE(i): return AL[i]["end"]
def B(t): return min(BEATS, key=lambda b: abs(b - t))
def BAFTER(t): return min(b for b in BEATS if b >= t - 1e-3)


# ---------------- palettes (midnight blue, violet, silver, amber, cyan) ----------------
MOODS = dict(MOODS)
base = dict(gridAmt=0.0, netAmt=0.0)
MOODS["nt_room"] = dict(MOODS["black"], **base, skyTop="#010210", skyHorizon="#0a0f2e", glow="#ffc36a", glowAmt=0.08, fog="#03040e", fogDensity=0.045, key=1.5, hemi=0.55, rim=2.2, rimA="#9fb8ff", rimB="#ffc36a", particles=0.35, beatAmt=0.15)
MOODS["nt_room_lit"] = dict(MOODS["nt_room"], glowAmt=0.2, key=2.0, hemi=0.8, beatAmt=0.45, particles=0.6)
MOODS["nt_archive"] = dict(MOODS["verse"], **base, skyTop="#03061c", skyHorizon="#1a1a4a", glow="#ffc36a", glowAmt=0.35, fog="#070a22", fogDensity=0.018, key=2.4, hemi=1.2, rim=1.8, rimA="#ffc36a", rimB="#b49bff", particles=1.0, beatAmt=0.6)
MOODS["nt_class"] = dict(MOODS["verse"], **base, skyTop="#0a0824", skyHorizon="#2a1f5a", glow="#ffd08a", glowAmt=0.3, fog="#0d0b26", fogDensity=0.02, key=2.5, hemi=1.4, rim=1.5, rimA="#b49bff", rimB="#ffd08a", particles=0.5, beatAmt=0.45)
MOODS["nt_hall"] = dict(MOODS["verse"], **base, skyTop="#050818", skyHorizon="#26305a", glow="#e6ecff", glowAmt=0.35, fog="#0a0e24", fogDensity=0.018, key=2.6, hemi=1.4, rim=2.0, rimA="#e6ecff", rimB="#ffd77a", particles=0.6, beatAmt=0.55)
MOODS["nt_maze"] = dict(MOODS["rap"], **base, skyTop="#02030f", skyHorizon="#0c1838", glow="#6fe8ff", glowAmt=0.3, fog="#040816", fogDensity=0.016, key=2.8, hemi=1.5, rim=2.0, rimA="#6fe8ff", rimB="#ffc36a", particles=0.6, beatAmt=0.6)
MOODS["nt_hush"] = dict(MOODS["nt_maze"], key=1.8, hemi=0.8, rimA="#ffd89a", rimB="#6fe8ff", particles=0.3, beatAmt=0.1)
MOODS["nt_city"] = dict(MOODS["final"], **base, skyTop="#020522", skyHorizon="#1c1a5a", glow="#8fe9ff", glowAmt=0.35, fog="#060a26", fogDensity=0.008, key=2.7, hemi=1.1, rim=2.2, rimA="#8fe9ff", rimB="#ffc36a", particles=1.3, beatAmt=1.0)
MOODS["nt_end"] = dict(MOODS["nt_room"], beatAmt=0.0, particles=0.2)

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
OTHER = {"bomi": "seol", "seol": "bomi"}


def lesson(set_, t0, t1, panel, teacher, reactor, rmove="boardWow", tface="proud", rface=None, split=0.55, pre=0.45, **ikw):
    """board beat: the presenter teaches (TEACH framing: presenter left third, board right), then the camera cuts
    to the partner beside the same board reacting to its content."""
    tc = t0 + (t1 - t0) * split
    if pre: mv(teacher, t0, t0 + pre, "eureka", yaw=0)
    mv(teacher, t0 + pre, t1, "teach", yaw=0, face=tface)
    insert(t0 + 0.05, t1 - 0.05, panel, **ikw)
    shot(t0, tc, set_, TEACH(teacher), sub="br")
    mv(reactor, t0, tc, "curious", look=teacher)
    if isinstance(rmove, list):
        tt = tc
        for (mname, dur, fc) in rmove:
            t2 = t1 if dur is None else tt + dur
            mv(reactor, tt, t2, mname, yaw=0, face=fc); tt = t2
    else: mv(reactor, tc, t1, rmove, yaw=0, face=rface)
    shot(tc, t1, set_, TEACH(reactor), sub="br")
    return tc


def hop(text, set_, legs, t_end, color="amber", size=0.16, **kw):
    """a token tile carried along legs [(t_start, from, to, t_arrive), ...]; stays at the last `to` until t_end.
    Each leg after the first continues without a pop so it reads as one object."""
    for i, (ta, fr, to, tb) in enumerate(legs):
        nxt = legs[i + 1][0] if i + 1 < len(legs) else t_end
        word(text, ta, nxt, set_, kind="token", color=color, size=size, **({"from": fr} if fr is not None else {}), to=to, tm=tb,
             **({"pop": False, "fadeIn": 0.01} if i else {}), **({"fadeOut": 0.01} if i + 1 < len(legs) else {}), **kw)


def relay(set_, c0, A, Bc, text1, slot1, text2, slot2, t_end, faces=("cool", "excited"), up=False):
    """Token Relay 8 (signature hook): A taps (1) and flicks (2), B catches (3) and places (4); roles swap (5-6:
    B taps+flicks, A catches+places); both step in (7) and face the lens with the index finger up (8)."""
    c = [c0 + k * BL for k in range(9)]
    fa, fb = faces
    mv(A, c[0] - 0.05, c[1], "idle", arms="tap", face=fa); mv(A, c[1], c[2], "idle", arms="flick", face=fa)
    mv(Bc, c[0] - 0.05, c[2] - 0.1, "idle", face="curious", look=A); mv(Bc, c[2] - 0.1, c[3], "idle", arms="catch", face="surprised")
    mv(Bc, c[3], c[4], "idle", arms="place", face=fb)
    mv(A, c[2], c[4], "idle", face="playful", look=Bc)
    mv(Bc, c[4], c[4] + BL * 0.5, "idle", arms="tap", face="playful"); mv(Bc, c[4] + BL * 0.5, c[5], "idle", arms="flick", face="playful")
    mv(A, c[4], c[5] - 0.08, "idle", arms="catch", face="surprised"); mv(A, c[5] - 0.08, c[6] - 0.15, "idle", arms="place", face=fb)
    mv(Bc, c[5], c[6] - 0.15, "idle", face="smile", look=A)
    hop(text1, set_, [(c[1], f"{A}:R", f"{Bc}:hands", c[2]), (c[3], f"{Bc}:hands", slot1, c[3] + 0.35)], t_end, arc=0.25, hitAt=c[3] + 0.35)
    hop(text2, set_, [(c[4] + BL * 0.5, f"{Bc}:R", f"{A}:hands", c[5]), (c[5] + 0.1, f"{A}:hands", slot2, c[5] + 0.45)], t_end, arc=0.25, hitAt=c[5] + 0.45)
    return c


# ================================================================================================
# NT-01..06 · midnight reading room (casual)
# ================================================================================================
ROOM = "nt_room"
TW = [0.6, 0.0, 0.75]                   # typewriter desk (keys face the typist, who faces the lens)
PAPER = [0.6, 1.13, 0.68]
def _slots(ws, y=1.84, z=0.55, size=0.16, gap=0.12):
    wd = [size * 1.1 * max(1.0, (len(w) * 58 + 90) / 150) for w in ws]
    x = -(sum(wd) + gap * (len(ws) - 1)) / 2; out = []
    for w_ in wd: out.append([round(x + w_ / 2, 3), y, z]); x += w_ + gap
    return out
SLOT = _slots(["The", "library", "remembers", "every", "word", "and"])
HP0, SP0 = [-0.25, 0.4], [0.6, 0.25]
mood(0.0, "nt_room", 0.01)
fades.append({"t0": 0.0, "t1": 0.35, "dir": "in"})
fix("typewriter", 0.0, 5.92, TW, ROOM, yaw=PI)

# NT-01 the cursor 0.00–1.08: SEOL presses a key on the 0.42 downbeat; "The" lifts off the paper
mv("seol", 0.0, 1.5, "idle", at=SP0, yaw=0.0, arms="type", face=[[0, "soft"], [0.5, "smile"]])
mv("bomi", 0.0, 1.08, "idle", at=HP0, yaw=0.35, face="curious", look="seol")
shot(0.0, 0.42, ROOM, cam([0.62, 1.0, 0.8], 200, 30, 0.8, 30, to={"dist": 0.68}, shake=0.05))
shot(0.42, 1.08, ROOM, MCU("seol", az=25, el=4, dist=1.05, shake=0.1))
hop("The", ROOM, [(0.42, PAPER, "bomi:hands", 1.3), (1.5, "bomi:hands", SLOT[0], 1.85)], 13.12, arc=0.3, hitAt=1.85)

# NT-02 the catch 1.08–1.88
mv("bomi", 1.08, 1.5, "idle", arms="catch", face=[[0, "surprised"], [0.25, "excited"]])
mv("bomi", 1.5, 1.88, "idle", arms="place", face="bright")
mv("seol", 1.5, 1.88, "idle", arms="type", face="playful", look="bomi")
word("library", 1.55, 13.12, ROOM, kind="token", color="amber", size=0.16, **{"from": PAPER}, to=SLOT[1], tm=2.05, arc=0.35, hitAt=2.05)
shot(1.08, 1.88, ROOM, TWO(az=80, el=10, dist=2.4, fov=36, to={"az": 70}, shake=0.1))

# NT-03 one by one 1.88–3.10: roles swap once; SEOL catches "remembers"
b1 = B(2.02); b2 = B(2.41)
mv("bomi", 1.88, b1 + 0.15, "idle", arms="tap", face="playful", look="seol"); mv("bomi", b1 + 0.15, 3.10, "idle", arms="flick", face="playful", look="seol")
mv("seol", 1.88, b2 - 0.1, "idle", face="curious", look="bomi"); mv("seol", b2 - 0.1, b2 + 0.3, "idle", arms="catch", face="cool"); mv("seol", b2 + 0.3, 3.10, "idle", arms="place", face="smile")
hop("remembers", ROOM, [(b1 + 0.15, "bomi:R", "seol:hands", b2), (b2 + 0.32, "seol:hands", SLOT[2], 2.95)], 13.12, arc=0.25, hitAt=2.95)
shot(1.88, 2.5, ROOM, cam("group:1.15", 0, 12, 1.3, 32, shake=0.1))
shot(2.5, 3.10, ROOM, TWO(az=10, el=10, dist=2.7, fov=36, shake=0.15))

# NT-04 reading the world 3.10–5.92: walk the aisle, three candidates, BOMI points at "every" on 맞혀 (5.16)
mv("bomi", 3.10, B(5.18), "walk", at=[-1.7, 1.0], yaw=PI / 2, stride=0.3, face="curious")
mv("seol", 3.10, B(5.18), "walk", at=[-2.0, 0.35], yaw=PI / 2, stride=0.3, face="soft", look="bomi")
mv("bomi", B(5.18), 5.92, "point", yaw=0.2, target=[0.5, 2.15, 0.4], face=[[0, "aha"], [0.4, "excited"]])
mv("seol", B(5.18), 5.92, "idle", yaw=0.4, face="smile", look="bomi")
for txt, x, p_, col in [("every  62%", 0.55, 0.62, "gold"), ("nothing  21%", -0.25, 0.21, "silver"), ("dust  17%", -0.95, 0.17, "silver")]:
    word(txt, 3.6, 5.9 if txt.startswith("every") else 5.75, ROOM, kind="token", color=col, size=0.12 + 0.1 * p_, at=[x, 2.3, 0.35],
         **({"hitAt": 5.16, "grow": 0.25, "growAt": 5.16} if txt.startswith("every") else {"dimAt": 5.3}))
word("every", 5.9, 13.12, ROOM, kind="token", color="amber", size=0.16, **{"from": [0.55, 2.3, 0.35]}, to=SLOT[3], tm=6.3, arc=0.1)
shot(3.10, 4.90, ROOM, cam([-1.6, 1.25, 0.7], 0, 10, 3.4, 36, to={"target": [-0.4, 1.25, 0.7]}, shake=0.15, p={"dist": 3.0, "fov": 58}))
shot(4.90, 5.92, ROOM, MCU("bomi", az=-25, el=4, dist=1.15, shake=0.15))
tag(3.6, 5.85, "NEXT-TOKEN PREDICTION", "다음 토큰 예측", "amber", formula="p(next | context)")

# NT-05 daydream 5.92–8.96: BOMI in the window seat, SEOL leaning beside her
SEAT, SEATY = [-2.4, -1.6], 0.75
mv("bomi", 5.92, 8.96, "idle", at=SEAT, yaw=SEATY, sit=0.5, arms="book", face=[[0, "soft"], [1.2, "thoughtful"], [2.2, "determined"]], lookAt=[-4.4, 2.6, -3.6])
SEOLW = [-1.3, -1.45]
mv("seol", 5.92, 8.45, "idle", at=SEOLW, yaw=-1.6, face=[[0, "warm"], [1.6, "soft"]], look="bomi")
mv("seol", 8.45, 8.96, "idle", arms="offer", face="smile", look="bomi")
fix("seat", 5.92, 8.96, [SEAT[0], 0.0, SEAT[1]], ROOM, yaw=SEATY)
for k, txt in enumerate(["the", "moon", "is", "listening"]):
    word(txt, 5.92 + k * 0.35, 8.96, ROOM, kind="token", color="silver", size=0.22, **{"from": [-6.2 + k * 0.7, 2.4 + 0.1 * k, -2.6]}, to=[-3.4 + k * 0.7, 2.9, -4.9 + 0.4 * k], tm=8.96, arc=0.0, face="cam")
shot(5.92, 7.40, ROOM, cam("bomi:eyes", 18, 3, 0.95, 30, shake=0.05))
shot(7.40, 8.96, ROOM, MCU("seol", az=20, el=4, dist=1.2, to={"az": 8}, shake=0.05))
tag(6.2, 8.8, "FROM PREDICTING TO THINKING", "예측에서 생각으로", "violet")
title = {"t0": 13.35, "t1": 14.65}

# NT-06 Token Relay hook 8.96–13.12 (first time both face the lens on "Next"@9.18)
HP, SP = [-0.7, 1.0], [0.7, 1.0]
mv("bomi", 8.96, 9.10, "idle", at=HP, yaw=0.0, face="bright")
mv("seol", 8.96, 9.10, "idle", at=SP, yaw=0.0, face="cool")
c = relay(ROOM, B(9.108), "seol", "bomi", "word", SLOT[4], "and", SLOT[5], 13.12, faces=("cool", "bright"))
mv("bomi", c[6] - 0.15, c[7], "goto", to=[HP[0] + 0.25, HP[1]], endYaw=0.0, face="bright")
mv("seol", c[6] - 0.15, c[7], "goto", to=[SP[0] - 0.25, SP[1]], endYaw=0.0, face="cool")
both(c[7], c[8], "idle", arms="next", face="bright")
both(c[8], 13.12, "reach", face="excited")
ev("lamps", 9.91, 12.9)
mood(9.91, "nt_room_lit", 2.0)
shot(8.96, 9.18, ROOM, WIDE("group:1.0", az=0, el=10, dist=4.6, fov=36, shake=0.1))
shot(9.18, 11.52, ROOM, TWO(az=0, el=10, dist=2.7, fov=36, shake=0.2))
shot(11.52, 13.12, ROOM, TWO(az=0, el=10, dist=2.7, fov=36, to={"dist": 4.4, "el": 14}, shake=0.2))
flashes.append({"t": 13.12, "color": "#ffe2b0", "amt": 0.35, "decay": 9})

# ================================================================================================
# NT-07..09 · the grand archive (academy)
# ================================================================================================
ARC = "nt_archive"
mood(13.12, "nt_archive", 0.12)
mv("bomi", 13.12, 13.5, "freeze", at=[-1.3, 1.6], yaw=0.0, pose="hit", face="excited")
mv("seol", 13.12, 13.5, "freeze", at=[1.3, 1.6], yaw=0.0, pose="hit", face="cool")
mv("bomi", 13.5, 14.70, "goto", to=[-0.5, 0.7], endYaw=0.0, face="amazed")
mv("seol", 13.5, 14.70, "goto", to=[0.5, 0.7], endYaw=0.0, face="curious")
mv("bomi", 14.70, 16.18, "spin", yaw=0.0, turns=1, face="amazed")
mv("seol", 14.70, 16.18, "idle", arms="book", face=[[0, "soft"], [0.6, "smile"]], look="bomi")
for k in range(10):  # text streaming up from SEOL's open book
    word(["the", "rain", "fell", "on", "every", "page", "of", "the", "old", "library"][k], 14.8 + k * 0.13, 16.18, ARC, kind="token", color="silver", size=0.09,
         **{"from": "seol:hands"}, to=[0.5 + 0.6 * math.sin(k * 1.3), 2.9 + 0.12 * k, 0.4 + 0.4 * math.cos(k * 1.3)], tm=16.18, arc=0.3)
shot(13.12, 14.70, ARC, WIDE("group:1.2", az=0, el=12, dist=5.0, fov=40, to={"el": 58, "dist": 9.5}, shake=0.1))
shot(14.70, 16.18, ARC, TWO(az=10, el=10, dist=2.5, fov=36))
tag(14.75, 16.1, "PRETRAINING", "사전학습: 세상의 글을 읽다", "amber")
# NT-08 self-supervised: SEOL presents ntPredict, cut 18.1 to BOMI beside the board
lesson(ARC, 16.18, 19.74, "ntPredict", "seol", "bomi", rmove=[("boardWow", 1.0, None), ("boardCheer", None, "excited")], tface="proud", split=0.54)
tag(18.3, 19.7, "SELF-SUPERVISED", "정답 = 같은 글의 다음 토큰", "gold")
# NT-09 cross-entropy + gradient descent: BOMI presents ntLoss, SEOL reacts
lesson(ARC, 19.74, 22.54, "ntLoss", "bomi", "seol", rmove=[("boardNod", None, None)], tface="flustered", split=0.52)
mv("bomi", 21.2, 22.54, "relief", yaw=0)
tag(19.8, 22.5, "CROSS-ENTROPY LOSS", "틀린 만큼 로스", "red", formula="L = −log p(mat)")
whips.append(22.54)

# ================================================================================================
# NT-10..11 · moonlit classroom (academy)
# ================================================================================================
CLS = "nt_class"
mood(22.54, "nt_class", 0.12)
DA, DB = [-0.9, 0.3], [0.9, 0.3]            # chairs (desks stand 0.45 m in front)
fix("desk", 22.54, 28.12, [DA[0], 0.0, DA[1]], CLS)
fix("desk", 22.54, 28.12, [DB[0], 0.0, DB[1]], CLS)
fix("glass", 22.54, 28.12, [0.0, 0.0, -1.5], CLS)
mv("seol", 22.54, 28.12, "idle", at=DB, yaw=0.0, sit=0.46, face=[[0, "cool"], [0.6, "playful"]])
mv("seol", 22.66, 24.24, "idle", sit=0.46, arms="card", face="cool", look="bomi")
mv("seol", 26.8, 27.5, "idle", sit=0.46, arms="offer", face="smile")
mv("seol", 27.5, 28.12, "idle", sit=0.46, arms="next", face="playful")
mv("bomi", 22.54, 25.84, "idle", at=DA, yaw=0.0, sit=0.46, arms="book", face=[[0, "thoughtful"], [0.9, "pout"], [1.7, "proud"]])
mv("bomi", 24.1, 24.6, "idle", sit=0.46, arms="offer", face="proud")
mv("bomi", 25.04, 25.84, "idle", sit=0.46, arms="type", face="determined")
Q = word("Why is the sky blue?", 22.66, 24.24, CLS, kind="card", color="violet", size=0.28, at="seol:R", off=[-0.05, 0.18, 0], sub="QUESTION")
hop("Air scatters blue light more than red.", CLS, [(22.9, "bomi:hands", "bomi:hands", 23.0), (24.24, "bomi:hands", [0.55, 1.62, -1.45], 24.7)], 28.12)
words[-1]["kind"] = words[-2]["kind"] = "card"; words[-1]["sub"] = words[-2]["sub"] = "MODEL ANSWER"; words[-1]["size"] = words[-2]["size"] = 0.3
word("Why is the sky blue?", 24.24, 28.12, CLS, kind="card", color="violet", size=0.34, **{"from": "seol:R"}, to=[-0.55, 1.62, -1.45], tm=24.7, sub="QUESTION", pop=False, fadeIn=0.01)
shot(22.54, 23.45, CLS, cam("seol:eyes", -30, 6, 1.6, 34, offset=[-0.15, -0.1, 0], shake=0.1))
shot(23.45, 24.24, CLS, cam("bomi:eyes", 24, 6, 1.3, 33, offset=[0.0, -0.12, 0], shake=0.1))
shot(24.24, 25.04, CLS, TWO(az=0, el=14, dist=3.3, fov=36))
tag(22.6, 25.0, "SUPERVISED FINE-TUNING", "질문 + 모범 답안", "violet")
# NT-11 instruction tuning
word("Summarize in one sentence.", 25.1, 28.12, CLS, kind="card", color="cyan", size=0.22, **{"from": [DA[0], 0.8, DA[1] + 0.42]}, to="bomi:R", tm=25.84, sub="INSTRUCTION", toOff=[0, 0.2, 0])
word("It learns to follow instructions.", 26.8, 28.12, CLS, kind="card", color="cyan", size=0.26, **{"from": "seol:R"}, to=[0.0, 1.62, -1.45], tm=27.4, sub="RESPONSE")
shot(25.04, 25.84, CLS, cam("bomi:eyes", 35, 14, 1.6, 36, offset=[0.0, -0.22, 0], shake=0.05))  # face + typing hands (no headless desk crop)
mv("bomi", 25.84, 26.2, "eureka", yaw=0)
mv("bomi", 26.2, 28.12, "teach", face=[[0, "excited"], [0.8, "proud"]], arms=None)
insert(25.9, 28.07, "ntStages", focus=2)
shot(25.84, 27.3, CLS, TEACH("bomi"), sub="br")
shot(27.3, 28.12, CLS, MCU("seol", az=-20, el=5, dist=1.2), sub="br")
tag(25.1, 28.0, "INSTRUCTION TUNING", "지시를 따르는 법", "cyan")

# ================================================================================================
# NT-12..13 · hall of two answers (RLHF)
# ================================================================================================
HALL = "nt_hall"
mood(28.12, "nt_hall", 0.12)
HA, SA = [-0.75, 0.8], [0.75, 0.8]
ta, tb, tpick = B(29.02), B(29.5), B(30.42)
mv("bomi", 28.12, ta, "idle", at=HA, yaw=0.25, face="curious", look="seol")
mv("seol", 28.12, tb, "idle", at=SA, yaw=-0.25, face="cool", look="bomi")
mv("bomi", ta, tpick, "idle", arms="card", face=[[0, "proud"], [0.6, "pout"]], look="seol")
mv("seol", tb, tpick, "idle", arms="card", face=[[0, "playful"], [0.4, "cool"]], look="bomi")
mv("bomi", tpick, 31.40, "point", target=[0.95, 1.75, 0.95], face=[[0, "laugh"], [0.6, "smile"]])
mv("seol", tpick, 31.40, "idle", arms="card", face="laugh", look="bomi")
word("Explain rain to a child", 28.2, 31.4, HALL, kind="label", color="silver", size=0.22, at=[0.0, 2.35, 0.6])
word("A", ta - 0.3, 31.4, HALL, kind="card", color="silver", size=0.42, at="bomi:R", off=[0, 0.24, 0], sub="Precipitation occurs when condensed vapour exceeds saturation.", dimAt=30.6)
word("B", tb - 0.3, 31.4, HALL, kind="card", color="gold", size=0.42, at="seol:R", off=[0, 0.24, 0], sub="Tiny drops in a cloud join until they're too heavy, then they fall!", hitAt=30.6)
word("", 30.6, 31.4, HALL, kind="stamp", color="gold", size=0.3, at="seol:R", off=[0, 0.24, 0.06])
ev("balance", 30.42, 31.3)
shot(28.12, 30.60, HALL, TWO(az=0, el=10, dist=2.9, fov=36))
shot(30.60, 31.40, HALL, MCU("seol", az=-22, el=5, dist=1.3))
tag(28.2, 31.3, "HUMAN PREFERENCES", "사람이 두 답 중 더 나은 걸 골라", "silver", formula="A ≺ B")
# NT-13 reward model -> policy
ev("flow", 31.4, 34.2)
mv("seol", 31.40, 32.90, "goto", to=[[-1.0, 0.4], [0.9, 0.4]], endYaw=0.0, face="proud")
mv("bomi", 31.40, 32.90, "idle", at=[-1.4, 1.2], yaw=0.3, face="curious", look="seol")
word("r(x, B) = 1.3  >  r(x, A) = −0.4", 32.3, 34.5, HALL, kind="label", color="gold", size=0.2, at=[0.0, 1.95, -3.1])
shot(31.40, 32.90, HALL, WIDE("group:1.0", az=18, el=30, dist=6.8, fov=40))
lesson(HALL, 32.90, 34.50, "rlhf", "seol", "bomi", rmove=[("boardCheer", 0.8, "excited"), ("fistpump", None, "excited")], pre=0.0, split=0.5)
tag(31.5, 34.4, "REWARD MODEL → POLICY", "보상으로 정책을 다듬어", "gold", formula="max E[r] − β·KL")

# ================================================================================================
# NT-14..16 · labyrinth of paths (reasoning)
# ================================================================================================
MAZE = "nt_maze"
mood(34.50, "nt_maze", 0.12)
MAZECONF = {
    "walls": [[-2.4, 2.6, -2.4, -3.6], [3.7, 2.6, 3.7, -3.6], [-2.4, -3.6, -0.8, -3.6], [0.8, -3.6, 3.7, -3.6],
              [-0.25, 1.0, -0.25, -2.5], [-2.4, -1.4, -0.25, -1.4]],
    "paths": {"left": [[0.0, 1.9], [-0.9, 1.2], [-1.3, 0.2], [-1.3, -1.15]],
              "mid": [[0.0, 1.9], [0.2, 1.3], [0.25, 1.1]],
              "right": [[0.0, 1.9], [0.9, 1.0], [1.0, -0.6], [0.9, -2.0], [0.2, -2.9], [0.0, -3.5]]},
    "door": [0.0, -3.55, 0.0],
}
mv("bomi", 34.50, 35.00, "point", at=[-0.35, 1.7], yaw=PI, target=[-1.3, 0.8, 0.4], face="excited")
mv("seol", 34.50, 35.00, "idle", at=[0.2, 1.9], yaw=PI, arms="chin", face="thoughtful")
mv("bomi", 35.00, 36.45, "goto", to=[[-1.2, 0.7], [-1.35, -0.6]], stride=0.6, endYaw=PI / 2, face="excited")
mv("bomi", 36.45, 36.97, "idle", yaw=0.0, face="curious")
mv("seol", 35.00, 36.45, "goto", to=[[-0.6, 1.0], [-0.75, -0.4]], stride=0.6, endYaw=-PI / 2, face="curious")
mv("seol", 36.45, 36.97, "idle", yaw=0.0, face="thoughtful")
mv("bomi", 36.97, 37.52, "idle", arms="card", face=[[0, "curious"], [0.45, "worried"]], look="seol")
mv("seol", 36.97, 37.52, "idle", arms="wait", face="worried", look="bomi")
word("17 × 24 = ?", 34.5, 37.52, MAZE, kind="card", color="cyan", size=0.2, at="bomi:R", off=[0, 0.14, 0], sub="PUZZLE")
ev("path", 34.9, 35.9, name="left", state="lit", grow=True)
ev("path", 34.9, 35.4, name="mid", state="lit", grow=True)
ev("path", 35.5, 35.6, name="mid", state="dim")
ev("path", 36.97, 37.2, name="left", state="red")
shot(34.50, 36.00, MAZE, WIDE("group:0.5", az=15, el=62, dist=11.0, fov=42, to={"az": -12}, shake=0.05))
shot(36.00, 37.52, MAZE, TWO(az=0, el=10, dist=2.4, fov=38))
tag(34.6, 37.4, "REASONING", "답하기 전에 생각을 길게", "cyan")
# NT-15 the right path (breakdown 38.57–44.12): board, then hand in hand toward the door of light
lesson(MAZE, 37.52, 38.57, "reason", "seol", "bomi", rmove=[("amazed", None, None)], pre=0.0, split=0.99)
inserts[-1]["t1"] = r(39.4)
ev("path", 37.6, 38.6, name="right", state="lit", grow=True)
ev("path", 39.2, 40.6, name="right", state="gold", grow=True)
mood(38.57, "nt_hush", 1.0)
w0 = B(38.57)
mv("bomi", 38.57, 41.75, "walk", at=[1.25, 0.6], yaw=PI, stride=0.42, every=2, arms="holdL", face=[[0, "soft"], [1.2, "warm"]])
mv("seol", 38.57, 41.75, "walk", at=[0.65, 0.6], yaw=PI, stride=0.42, every=2, arms="holdR", face=[[0, "soft"], [1.6, "smile"]])
mv("bomi", 41.75, 43.50, "idle", arms="holdL", face=[[0, "amazed"], [0.8, "soft"]], lookAt=[0.0, 1.5, -3.6])
mv("seol", 41.75, 43.50, "idle", arms="holdR", face=[[0, "surprised"], [0.8, "warm"]], lookAt=[0.0, 1.5, -3.6])
shot(38.57, 40.15, MAZE, cam([0.95, 1.25, -0.1], 150, 10, 2.5, 38, to={"target": [0.95, 1.25, -1.2]}, shake=0.05, p={"dist": 2.1}))
shot(40.15, 41.75, MAZE, cam("group:0.9", 160, 28, 1.2, 34, to={"az": 170}, shake=0.05))
shot(41.75, 43.50, MAZE, cam("group:1.45", 180, 10, 1.9, 34, to={"dist": 1.35}, shake=0.05))
ev("door", 42.6, 43.33)
tag(39.0, 43.3, "REWARD FOR A CORRECT ANSWER", "맞힌 풀이에 보상", "gold", formula="17×24 = 340 + 68 = 408 ✓")
# NT-16 the walls unfold
ev("unfold", 43.5, 44.85)
mv("bomi", 43.50, 44.91, "idle", yaw=0.0, face=[[0, "amazed"], [0.7, "surprised"]], lookAt=[0.5, 3.5, 3.0])
mv("seol", 43.50, 44.91, "idle", yaw=0.0, face="amazed", lookAt=[0.5, 3.5, 3.0])
shot(43.50, 44.91, MAZE, CU("bomi", az=8, el=3, dist=0.8, fov=30, to={"dist": 0.68}, shake=0.02))
flashes.append({"t": 44.91, "color": "#ffe2b0", "amt": 0.4, "decay": 9})

# ================================================================================================
# NT-17..21 · city of words (cyber_suit)
# ================================================================================================
CITY = "nt_city"
mood(44.91, "nt_city", 0.12)
ev("citylit", 44.91, 47.0)
mv("bomi", 44.91, 45.30, "freeze", at=[-1.1, 2.1], yaw=0.0, pose="hit", face="excited")
mv("seol", 44.91, 45.30, "freeze", at=[1.1, 2.1], yaw=0.0, pose="hit", face="cool")
mv("bomi", 45.30, 46.51, "goto", to=[-0.75, 1.65], endYaw=0.0, face="bright")
mv("seol", 45.30, 46.51, "goto", to=[0.35, 2.0], endYaw=0.0, face="cool")
mv(["bomi", "seol"], 46.51, 47.34, "groove8", face="smile")
shot(44.91, 46.51, CITY, WIDE("group:1.2", az=0, el=40, dist=12.0, fov=40, to={"el": 14, "dist": 5.6}, shake=0.1))
shot(46.51, 47.34, CITY, TWO(az=0, el=10, dist=2.6, fov=36))
# NT-18 Three Steps 8 (PRETRAIN / FINE-TUNE / RLHF)
c0 = BAFTER(47.34); cs = [c0 + k * BL for k in range(9)]
STEPX = [0.7, 1.5, 2.3]
for who, z in (("bomi", 0.65), ("seol", -0.2)):
    mv(who, 47.34, cs[0] - 0.15, "idle", at=[0.0, z], yaw=PI / 2, face="playful")
    for k in range(3):
        mv(who, cs[2 * k] - 0.15, cs[2 * k] + 0.25, "goto", to=[STEPX[k], z], stride=1.0, endYaw=0.0, face="excited")
        mv(who, cs[2 * k] + 0.25, cs[2 * k + 1] + 0.3, "freeze", pose="hit" if k < 2 else "reachUp", face="proud" if k < 2 else "laugh")
    mv(who, cs[6] - 0.15, cs[7] + 0.1, "goto", to=[[STEPX[2] + 0.1, 1.5], [1.6 if who == "bomi" else 2.3, 1.75]], stride=0.7, endYaw=0.0, face="bright")
    mv(who, cs[7] + 0.1, 50.92, "point", face="cool" if who == "seol" else "excited")
for k in range(3): ev("steplit", cs[2 * k], 50.92, i=k)
shot(47.34, 49.40, CITY, WIDE("group:1.0", az=38, el=12, dist=5.2, fov=36, to={"az": 28}))
shot(49.40, 50.92, CITY, TWO(az=0, el=10, dist=2.8, fov=36))
tag(47.4, 50.8, "PRETRAIN → FINE-TUNE → RLHF", "한 걸음씩", "amber")
# NT-19 Token Relay finale (mirrored: BOMI taps, SEOL catches first); every token flies up into the sky
mv("bomi", 50.92, B(50.92) - 0.05, "idle", at=[-0.7, 1.5], yaw=0.0)
mv("seol", 50.92, B(50.92) - 0.05, "idle", at=[0.7, 1.5], yaw=0.0)
c = relay(CITY, BAFTER(50.92), "bomi", "seol", "next", [-1.2, 5.5, -4.0], "token", [1.4, 6.0, -4.5], 53.56, faces=("bright", "cool"))
mv("bomi", c[6] - 0.15, c[7], "goto", to=[-0.45, 1.5], endYaw=0.0, face="bright")
mv("seol", c[6] - 0.15, c[7], "goto", to=[0.45, 1.5], endYaw=0.0, face="cool")
both(c[7], 53.56, "idle", arms="next", face="laugh")
ev("cons", 50.92, 53.5)
shot(50.92, 51.62, CITY, CU("bomi", az=14, el=3, dist=0.85))
shot(51.62, 52.32, CITY, CU("seol", az=-14, el=3, dist=0.85))
shot(52.32, 53.56, CITY, WIDE("group:1.1", az=0, el=12, dist=6.2, fov=38))
# NT-20 beyond prediction: back to back (53.56), face each other (54.45), palms meet (55.24), to the lens (56.03)
mv("bomi", 53.56, 54.45, "idle", at=[-0.28, 1.4], yaw=-0.95, face="proud")
mv("seol", 53.56, 54.45, "idle", at=[0.28, 1.4], yaw=0.95, face="cool")
mv("bomi", 54.45, 55.24, "idle", yaw=1.05, face="warm", look="seol")
mv("seol", 54.45, 55.24, "idle", yaw=-1.05, face="warm", look="bomi")
mv("bomi", 55.24, 56.03, "idle", arms="push", face="laugh", look="seol")
mv("seol", 55.24, 56.03, "idle", arms="push", face="smile", look="bomi")
both(56.03, 57.59, "idle", yaw=0.0, arms="next", face="bright")
shot(53.56, 55.24, CITY, TWO(az=-30, el=10, dist=2.6, fov=36, to={"az": 15}))
shot(55.24, 57.59, CITY, WIDE("group:1.6", az=0, el=10, dist=6.0, fov=42, to={"el": 20, "dist": 14.0, "offset": [0, 3.0, 0]}, shake=0.1))
for k, (t_, x_) in enumerate([(55.24, -10), (55.7, 12), (56.2, 0), (56.6, -16), (57.0, 15), (57.3, 4)]):
    swev.append({"type": "burst", "t": r(t_), "pos": [x_, 14 + 4 * (k % 3), -26 - 3 * k]})
# NT-21 ending fairy and the last token
both(57.59, 58.30, "idle", yaw=0.0, face=[[0, "smile"], [0.3, "bright"]])
shot(57.59, 58.30, CITY, TWO(az=0, el=10, dist=1.7, fov=32, shake=0.03))
both(58.30, DUR + 1, "idle", at=[-9.0, 9.0], yaw=0.0)
CHO["seol"][-1]["at"] = [-10.0, 9.0]
mood(58.30, "nt_end", 0.05)
fix("typewriter", 58.30, DUR + 1, TW, ROOM, yaw=PI, blank=True)
word("beyond", 58.55, DUR + 1, ROOM, kind="token", color="amber", size=0.06, at=[0.6, 1.16, 0.84], face="cam", hitAt=58.6, bob=False)
shot(58.30, DUR + 1, ROOM, cam([0.6, 1.08, 0.84], 200, 20, 0.95, 28, to={"dist": 0.75}, shake=0.02))
fades.append({"t0": DUR - 0.5, "t1": DUR + 0.05, "dir": "out"})
titles = [{"t0": 57.65, "t1": 58.3}]

# ---------------- spectacle: letter fireworks over the city (climax 55.24–57.59) ----------------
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


for t_, sd_, kd_, col_ in [(44.95, -0.5, "peony", "cyan"), (45.4, 0.55, "peony", "gold")]: shell(t_, kd_, col_, side=sd_, size=0.8)
cl = [(55.24, -0.5, "peony", "gold"), (55.6, 0.55, "peony", "cyan"), (56.0, 0.0, "ring", "violet"), (56.4, -0.65, "peony", "cyan"), (56.8, 0.4, "peony", "gold"),
      (57.0, -0.3, "willow", "gold"), (57.2, 0.35, "willow", "gold"), (57.45, 0.0, "ring", "white")]
for t_, sd_, kd_, col_ in cl: shell(t_, kd_, col_, "white" if col_ != "white" else "gold", side=sd_, size=0.85, amt=0.8)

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
    "song": "00-nexttoken", "version": 1, "pick": {}, "world": "nexttoken", "titleText": {"en": "NEXT TOKEN", "ko": "다음 토큰"},
    "note": "Generated by src/storyboard/nexttoken.py (scene cards: docs/NEXTTOKEN_DIRECTION.md). Editable; re-running overwrites.",
    "duration": DUR, "start": {"bomi": {"pos": HP0, "yaw": 0.35}, "seol": {"pos": SP0, "yaw": 0}},
    "title": title, "titles": titles, "moods": sorted(moods, key=lambda m: m["t"]), "shots": shots, "choreo": CHO, "science": [],
    "gd": [], "inserts": inserts, "tags": tags, "flashes": flashes, "fades": fades, "rings": rings, "letterbox": letterbox,
    "holos": [], "orbs": orbs, "whips": whips, "singers": singers, "tokens": [],
    "spectacle": sorted(spectacle, key=lambda e: e.get("t", e.get("t0", 0))),
    "words": words, "fixtures": fixtures, "swev": swev, "swconf": {"maze": MAZECONF},
}
tmp = SONG / "storyboard.json.tmp"
tmp.write_text(json.dumps(sb, ensure_ascii=False, indent=1))
tmp.replace(SONG / "storyboard.json")
print(f"shots={len(shots)} inserts={len(inserts)} words={len(words)} fixtures={len(fixtures)} ev={len(swev)} bomi={len(CHO['bomi'])} seol={len(CHO['seol'])}")
