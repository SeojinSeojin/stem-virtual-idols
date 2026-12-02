"""Storyboard generator for 02-attention (song-specific creative decisions), v2.

v2: every section has a set that exists only in this song (word library, attention theatre, prism room,
transformer tower, lantern lake at dawn, iris stage; src/web/src/props_attn.js); board beats cut to the partner
beside the board reacting to its content (boardWow / boardCheer / hwaiting / boardNod); words appear on the floor
under the members' feet ("where you stood in the sentence", "one word at a time").

Story: "Read between the lines"
  INTRO   three lights (query cyan, key magenta, value gold) in the dark; HANA and SHINO wake and notice each
          other ("Tell me what you mean")
  VERSE   a floating classroom: the sentence is split into tokens, embedded, given positions; then the
          break: the same word means different things, the neighbours give the clue; context connects the two
  PRE     duet in the spotlight: HANA is the query, SHINO is the key; their lights meet (dot product);
          softmax shares the weights during the full instrumental stop
  CHORUS  the spectacle stage: every token looks at every token (beams computed from the real attention
          matrix); query, key, value, weighted sum; gather into one; multi-head = two members, two views
  RAP     SHINO's transformer lab: residual, feed-forward, layer norm, layers, causal mask, next token;
          the members literally step forward one word at a time
  BRIDGE  golden garden at dawn: the unwritten next sentence, choosing one of many possibilities; the
          context brings them closer (face to face in the near-silent bar)
  FINAL   drop with fireworks; one word at a time; biggest payoff at the climax; ending fairy

All times derive from alignment.json / alignment_overrides.json / beats.json / events.json.
Science numbers come from src/web/src/attn.js (computed live in the renderer).
"""
import json
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from common import MOODS, r, cam, CU, MCU, MED, FULL, WIDE, TWO, TEACH  # noqa: E402

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/02-attention")
AL = {l["line_id"]: l for l in json.loads((SONG / "alignment.json").read_text())["lines"]}
OV = json.loads((SONG / "alignment_overrides.json").read_text())
for rt in OV.get("retime", []): AL[rt["line_id"]].update(start=rt["start"], end=rt["end"])
BT = json.loads((SONG / "beats.json").read_text())
BEATS, DUR = BT["beats"], BT["duration"]
BL = 60 / BT["bpm"]
PI = math.pi


def L(i): return AL[i]["start"]
def LE(i): return AL[i]["end"]
def B(t): return min(BEATS, key=lambda b: abs(b - t))


MOODS = dict(MOODS)
MOODS["duet"] = dict(MOODS["black"], rimA="#5fe3ff", rimB="#ff5fa2", key=1.9, rim=2.8)
# v2: palettes for the sets that exist only in this song (props_attn.js)
MOODS["library"] = dict(MOODS["classroom"], skyTop="#2a1a12", skyHorizon="#7a4a2a", glow="#ffb860", glowAmt=0.35, fog="#3a2618", fogDensity=0.02, key=2.7, hemi=1.8, rim=1.6, rimA="#ffcf8a", rimB="#ffe6c0", particles=0.5, bloom=0.5)
MOODS["theatre"] = dict(MOODS["black"], skyTop="#0a0306", skyHorizon="#2a0a14", glow="#ffcf6e", glowAmt=0.1, fog="#0c0408", fogDensity=0.03, key=2.2, hemi=0.9, rim=2.4, rimA="#ffd79a", rimB="#ff5f8a", particles=0.6)
MOODS["prism"] = dict(MOODS["holo"], skyTop="#05030f", skyHorizon="#1a1038", glow="#a48bff", glowAmt=0.4, fog="#0a0718", fogDensity=0.025, key=2.4, hemi=1.15, rimA="#5fe3ff", rimB="#ff5fa2", gridAmt=0.0)
MOODS["layers"] = dict(MOODS["rap"], skyTop="#02040f", skyHorizon="#0c1f4a", glow="#5fe3ff", glowAmt=0.45, fog="#040a1c", fogDensity=0.018, gridAmt=0.0, rimA="#5fe3ff", rimB="#ff7ab8")
MOODS["dawn"] = dict(MOODS["bridge"], skyTop="#3a2a6a", skyHorizon="#ffb08a", glow="#ffc890", glowAmt=0.65, fog="#d99a8c", fogDensity=0.009, key=2.4, hemi=1.7, rim=1.7, rimA="#ffc08a", rimB="#ffd8f0")
moods, shots, inserts, tags, science, gd, flashes, fades, rings, letterbox, holos, orbs, whips, spectacle, tokens = ([] for _ in range(15))
singers = {}


def mood(t, name, fade=0.6): moods.append({"t": r(t), "fade": fade, "name": name, **MOODS[name]})
def shot(t0, t1, zone, c, sub="bl", **kw): shots.append({"t0": r(t0), "t1": r(t1), "zone": zone, "cam": c, "sub": sub, **kw})
def tag(t0, t1, en, ko, color="cyan", formula=None): tags.append({"t0": r(t0), "t1": r(t1), "en": en, "ko": ko, "color": color, **({"formula": formula} if formula else {})})
def insert(t0, t1, panel, **kw): inserts.append({"t0": r(t0), "t1": r(t1), "panel": panel, **kw})
def tok(t0, t1, mode, **kw): tokens.append({"t0": r(t0), "t1": r(t1), "mode": mode, **kw})
pick = {}
def sing(lines, who):
    for i in ([lines] if isinstance(lines, int) else lines): singers[str(i)] = who if isinstance(who, list) else [who]


CHO = {"hana": [], "shino": []}
def mv(who, t0, t1, move, **kw):
    for w in ([who] if isinstance(who, str) else who): CHO[w].append({"t0": r(t0), "t1": r(t1), "move": move, **kw})
def both(t0, t1, move, **kw): mv(["hana", "shino"], t0, t1, move, **kw)
def pair(t0, t1, move, kh=None, ks=None, **kw):
    mv("hana", t0, t1, move, **{**kw, **(kh or {})})
    mv("shino", t0, t1, move, mirror=True, **{"delay": 0.06, **kw, **(ks or {})})


def lesson(t0, t1, panel, teacher, reactor=None, rmove="boardWow", tface="proud", rface=None, split=0.55, ins0=None, ins1=None, pre=0.5, **ikw):
    """a board beat: the teacher presents (TEACH framing), then the camera cuts to the partner BESIDE the same
    board reacting to its content (surprised / enthusiastic / motivated / impressed). reactor == teacher:
    the teacher is surprised by her own result."""
    tc = t0 + (t1 - t0) * split if reactor else t1
    if pre: mv(teacher, t0, t0 + pre, "eureka", yaw=0)
    mv(teacher, t0 + pre, tc if reactor == teacher else t1, "teach", face=tface)
    insert(ins0 if ins0 is not None else t0 + 0.05, ins1 if ins1 is not None else t1 - 0.05, panel, **ikw)
    shot(t0, tc, "city", TEACH(teacher), sub="br")
    if reactor:
        if reactor != teacher: mv(reactor, t0, tc, "curious", look=teacher)
        if isinstance(rmove, list):
            tt = tc
            for (mname, dur, fc) in rmove:
                t2 = t1 if dur is None else tt + dur
                mv(reactor, tt, t2, mname, yaw=0, face=fc); tt = t2
        else: mv(reactor, tc, t1, rmove, yaw=0, face=rface)
        shot(tc, t1, "city", TEACH(reactor), sub="br")
    return tc


TOK_BACK = [0.0, 2.75, -3.6]   # token arc floats behind the performers (middle tile position)
HP, SP = [-0.8, 1.2], [0.8, 1.2]  # home marks

# ====================== INTRO: three lights ======================
mood(0, "intro", 0.1)
fades.append({"t0": -0.45, "t1": 0.35, "dir": "in"})
Q0, K0, V0 = [-0.5, 1.55, 3.2], [0.0, 1.62, 3.2], [0.5, 1.55, 3.2]
# "Query, key, value": one light per word, then they orbit together
for (t_a, p_, col) in [(0.48, Q0, "cyan"), (0.95, K0, "magenta"), (1.4, V0, "gold")]:
    orbs.append({"t0": r(t_a), "t1": 4.4, "from": p_, "to": [p_[0] * 0.4, p_[1] + 0.25, p_[2] - 0.6], "arc": 0.1, "color": col, "size": 0.45})
title = {"t0": 5.2, "t1": 9.6}
titles = []
mv("hana", 0, 4.4, "freeze", pose="curl", at=HP, yaw=0.2)
mv("shino", 0, 4.4, "freeze", pose="curl", at=SP, yaw=-0.2)
shot(0, 4.4, "city", cam([0, 1.6, 3.2], az=0, el=3, dist=1.9, fov=30, to={"dist": 1.5}, shake=0.05))
mv("shino", 4.4, 7.05, "freeze", pose="wake", look="hana", face=[[0, "thoughtful"], [1.2, "curious"]])
mv("hana", 4.4, 7.05, "freeze", pose="wake", face="thoughtful")
shot(4.4, 7.05, "city", cam("shino:eyes", az=-12, el=2, dist=0.85, fov=28, to={"dist": 0.72}, shake=0.1))
pair(7.05, 10.6, "react", kh={"face": [[0, "curious"], [1.4, "soft"]], "look": "shino"}, ks={"face": [[0, "soft"], [1.6, "warm"]], "look": "hana"})
shot(7.05, 10.6, "city", WIDE("group:1.0", az=0, el=14, dist=7.5, fov=36, to={"dist": 5.0, "el": 10}))
tag(L(0), 4.4, "QUERY  KEY  VALUE", "쿼리  키  밸류", "cyan", "three views of every token")
mood(10.6, "pause", 0.2)
mv("hana", 10.6, 11.0, "freeze", pose="hold", face="curious")
mv("shino", 10.6, 11.0, "freeze", pose="hold", face="curious")
shot(10.6, 11.0, "city", cam("hana:eyes", az=10, el=2, dist=0.5, fov=24, to={"dist": 0.42}, shake=0.1))

# ====================== VERSE 1: the floating classroom ======================
sing(list(range(0, 11)), "hana"); sing([1], "shino"); sing([4, 8], "shino")
mood(11.0, "verse", 0.3)
flashes.append({"t": 11.0, "color": "#d8f4ff", "amt": 0.22, "decay": 10})
tok(11.0, 13.2, "split", anchor=TOK_BACK)
pair(11.0, B(11.0) + 2 * BL, "freeze", pose="hit", kh={"face": "determined"}, ks={"face": "cool"})
pair(B(11.0) + 2 * BL, L(4) - 0.1, "groove8", kh={"face": "excited"}, ks={"face": "smile"}, amp=0.6)
shot(11.0, L(4) - 0.1, "city", WIDE("group:1.6", az=-12, el=12, dist=8.0, fov=40, to={"dist": 6.0, "az": 8}))
tag(L(3), LE(3) + 0.2, "TOKENIZATION", "토큰화", "cyan", "text → tokens → ids")
# SHINO teaches embedding; HANA, beside the board, is surprised that a word is a list of numbers
lesson(L(4) - 0.1, LE(4) + 0.1, "embed", "shino", "hana", "boardWow", tface="proud", ins0=L(4), ins1=LE(4))
tag(L(4), LE(4), "EMBEDDING", "임베딩", "cyan", "token → vector of numbers")
# HANA teaches positional encoding with excitement; SHINO, beside the waves, nods, impressed
lesson(LE(4) + 0.1, LE(5) + 0.3, "posenc", "hana", "shino", "boardNod", tface="excited", ins0=L(5), ins1=LE(5) + 0.2, pre=L(5) + 0.5 - LE(4) - 0.1)
tag(L(5), LE(5), "POSITIONAL ENCODING", "위치 인코딩", "cyan", "word order as sin / cos waves")
# "the place where you stood in the sentence": each walks to her own spot in the token row
tok(LE(5) + 0.3, 26.29, "row", anchor=[0.0, 0.0, 0.75], spacing=0.8, lit=[1, 4], litAt=24.0)
mv("hana", LE(5) + 0.3, 26.29, "goto", to=[[-1.6, 0.75]], endYaw=0.25, look="shino", face=[[0, "soft"], [2.4, "excited"]])
mv("shino", LE(5) + 0.3, 26.29, "goto", to=[[0.8, 0.75]], endYaw=-0.25, look="hana", face=[[0, "warm"], [2.6, "playful"]])
shot(LE(5) + 0.3, 24.3, "city", cam("group:0.8", az=25, el=34, dist=5.6, fov=40, to={"az": 8, "el": 26}, shake=0.2))
shot(24.3, 26.29, "city", MCU("hana", az=-20, el=6, to={"az": -5}))
# BREAK (no drums): the same word, different meaning — HANA wonders
mood(26.29, "pause", 0.2)
mv("hana", 26.29, 28.47, "think", look=None, face=[[0, "curious"], [1.2, "thoughtful"]])
mv("shino", 26.29, 28.47, "react", look="hana", face="soft")
shot(26.29, 28.47, "city", CU("hana", az=18, dist=0.8, to={"dist": 0.68}, shake=0.08))
tag(L(7), 28.47, "AMBIGUITY", "중의성", "magenta", "same token, different meaning")
mood(28.47, "verse", 0.25)
lesson(28.47, LE(8) + 0.1, "context", "shino", "hana", [("eureka", 0.6, "aha"), ("boardCheer", None, "excited")], tface="smile", ins0=28.6, ins1=LE(8), pre=L(8) + 0.3 - 28.47, split=0.5)
tag(L(8), LE(8), "CONTEXT CLUES", "문맥 단서", "cyan", "neighbours decide the meaning")
# "Context, you and me, connected": face to face, open palms, the web of beams lights up behind them
mv("hana", LE(8) + 0.1, LE(9) + 0.1, "freeze", pose="palm", yaw=PI / 2, side="R", look="shino", face=[[0, "surprised"], [0.4, "shy"]])
mv("shino", LE(8) + 0.1, LE(9) + 0.1, "freeze", pose="palm", yaw=-PI / 2, side="L", look="hana", face=[[0, "warm"], [0.8, "laugh"]])
tok(LE(8) + 0.1, LE(10) + 0.3, "all", anchor=TOK_BACK, query=4)
shot(LE(8) + 0.1, LE(9) + 0.1, "city", cam("group:1.6", az=0, el=10, dist=5.6, fov=38, to={"dist": 5.1}, shake=0.12))
tag(L(9), LE(9), "CONTEXT", "문맥", "gold", "every token mixes in its neighbours")
pair(LE(9) + 0.1, L(11), "groove8", yaw=0, kh={"face": "excited"}, ks={"face": "smile"})
shot(LE(9) + 0.1, L(11), "city", WIDE("group:1.6", az=20, el=18, dist=7.0, fov=40, to={"az": -15, "el": 26, "dist": 8.0}))

# ====================== PRE-CHORUS: the query / key duet ======================
sing(11, "hana"); sing(12, "shino"); sing([13, 14], ["hana", "shino"])
mood(L(11), "duet", 0.5)
mv("hana", L(11), L(12), "point", at=[-1.0, 1.4], yaw=0.4, target=[2.5, 2.2, 3.0], face="curious")
mv("shino", L(11), L(12), "react", at=[1.0, 1.4], yaw=-0.5, look="hana", face="cool")
orbs.append({"t0": r(L(11)), "t1": r(L(13) + 0.6), "who": "hana", "color": "cyan"})
shot(L(11), L(12), "city", MED("hana", az=25, el=6, to={"az": 10}))
tag(L(11), LE(11), "QUERY", "쿼리", "cyan", "q = x · W_Q : what I am looking for")
mv("shino", L(12), L(13), "reach", target=[-2.5, 2.0, 3.5], face="playful")
mv("hana", L(12), L(13), "react", look="shino", face=[[0, "surprised"], [0.6, "shy"]])
orbs.append({"t0": r(L(12)), "t1": r(L(13) + 0.6), "who": "shino", "color": "magenta"})
shot(L(12), L(13), "city", MED("shino", az=-25, el=6, to={"az": -10}))
tag(L(12), LE(12), "KEY", "키", "magenta", "k = x · W_K : what I can offer")
# dot product: they turn to each other, the two lights meet in the middle
MID = [0.0, 1.45, 1.4]
mv("hana", L(13), L(13) + 1.0, "freeze", pose="palm", yaw=PI / 2, side="R", look="shino", face="determined")
mv("hana", L(13) + 1.0, L(13) + 2.7, "teach", yaw=0, face=[[0, "curious"], [1.0, "thoughtful"]])
mv("hana", L(13) + 2.7, 43.75, "boardWow", yaw=0, face=[[0, "surprised"], [0.7, "excited"]])  # the match score appears: wow
mv("shino", L(13), 43.75, "freeze", pose="palm", yaw=-PI / 2, side="L", look="hana", face="determined")
orbs.append({"t0": r(L(13) + 0.6), "t1": r(L(13) + 1.4), "from": "hana", "to": MID, "arc": 0.25, "color": "cyan"})
orbs.append({"t0": r(L(13) + 1.4), "t1": 43.75, "from": MID, "to": MID, "arc": 0, "color": "violet", "size": 1.4})
shot(L(13), L(13) + 1.0, "city", TWO(az=0, el=4, dist=3.0, fov=34, to={"dist": 2.6}), sub="bc")
insert(L(13) + 1.05, 43.7, "dot")
shot(L(13) + 1.0, 43.75, "city", TEACH("hana"), sub="br")
tag(L(13), 43.75, "DOT PRODUCT", "내적", "violet", "q · k / √d = how well they match")
# FULL STOP: softmax shares out the weights — the token beams light up with the real weights
mood(43.75, "pause", 0.15)
mv("hana", 43.75, 45.88, "freeze", pose="hold", look=None, face="amazed")
mv("shino", 43.75, 45.32, "teach", yaw=0, face="cool")
mv("shino", 45.32, 45.88, "freeze", pose="hold", look="hana", face="curious")
tok(43.75, 45.95, "beams", anchor=[0.0, 2.4, -2.2], query=4, radius=4.5)
shot(43.75, 45.32, "city", TEACH("shino"), sub="br")
shot(45.32, 45.88, "city", cam("hana:face", az=15, el=3, dist=0.9, fov=26, to={"dist": 0.78}, shake=0.08))
insert(43.8, 45.3, "softmax")
tag(43.75, 45.88, "SOFTMAX", "소프트맥스", "gold", "scores → weights that sum to 1")


# ====================== CHORUS ======================
def hook(t0, cam_variant, fh="excited", fs="cool", tiles=True):
    """the attn8 hook (8 beats): both members, SHINO mirrored and a hair late; token web behind"""
    s = B(t0)
    mv("hana", t0, s + 8 * BL, "attn8", at=[-0.75, 1.6], yaw=0, face=[[0, "determined"], [4 * BL, fh]])
    mv("shino", t0, s + 8 * BL, "attn8", at=[0.75, 1.6], yaw=0, mirror=True, delay=0.06, face=[[0, "cool"], [4 * BL, fs]])
    if tiles: tok(t0, s + 8 * BL, "all", anchor=TOK_BACK, query=4, cycle=True)
    rings.append({"t0": r(s), "t1": r(s + 3)})
    if cam_variant == 0:
        shot(t0, s + 4 * BL, "city", WIDE("group:1.3", az=-20, el=10, dist=7.5, fov=40, to={"az": -6, "dist": 6.2}))
        shot(s + 4 * BL, s + 8 * BL, "city", cam("group:1.3", az=30, el=8, dist=4.2, fov=36, to={"az": 12}, shake=0.3))
    else:
        shot(t0, s + 4 * BL, "city", cam("group:1.3", az=25, el=10, dist=5.0, fov=38, to={"az": 5}, shake=0.3))
        shot(s + 4 * BL, s + 8 * BL, "city", WIDE("group:1.4", az=-10, el=24, dist=8.0, fov=40, to={"az": 10, "el": 16}))
    return s + 8 * BL


sing([15, 17, 19, 21], ["hana", "shino"]); sing([16, 20], "hana"); sing([18, 22], "shino")
mood(45.88, "chorus", 0.25)
flashes.append({"t": 45.88, "color": "#e0d0ff", "amt": 0.3, "decay": 9})
mv("hana", 45.32, 45.88, "freeze", pose="hold", face="amazed")
mv("shino", 45.32, 45.88, "freeze", pose="hold", face="curious")
tEnd = hook(45.88, 0)
tag(L(15), LE(15), "SELF-ATTENTION", "셀프 어텐션", "cyan", "every token looks at every token")
# relations: SHINO teaches the attention matrix
lesson(tEnd, LE(16) + 0.2, "matrix", "shino", "hana", "boardCheer", tface="proud", ins0=tEnd + 0.1, ins1=LE(16) + 0.1)
tag(L(16), LE(16), "RELATIONS", "관계", "violet", "A = softmax(QKᵀ / √d)")
# query, key, value, weighted sum: three lights travel to HANA's hands and merge
lesson(LE(16) + 0.2, LE(17) + 0.1, "wsum", "hana", "shino", "hwaiting", tface="excited", ins0=L(17), ins1=LE(17), pre=L(17) + 0.5 - LE(16) - 0.2)
tag(L(17), LE(17), "WEIGHTED SUM", "가중합", "gold", "out = Σ aⱼ · vⱼ")
# gather the meaning into one: both gather, a gold light forms between them
pair(LE(17) + 0.1, L(19), "wave8", yaw=0, kh={"face": "smile"}, ks={"face": "warm"})
orbs.append({"t0": r(LE(17) + 0.5), "t1": r(LE(18)), "from": [-1.6, 2.4, 0.5], "to": [0.0, 1.6, 1.8], "arc": 0.4, "color": "gold", "size": 1.2})
shot(LE(17) + 0.1, L(19), "city", cam("group:1.3", az=-25, el=8, dist=4.4, fov=38, to={"az": 15, "dist": 4.0}, shake=0.2))
tag(L(18), LE(18), "ONE VECTOR", "하나의 벡터", "gold", "the needed meaning, gathered")
tEnd = hook(L(19), 1, fh="laugh", fs="playful", tiles=False)
tag(L(19), LE(19), "PAY ATTENTION", "집중", "cyan", "high weight = high influence")
# interpretation shifts with context: face to face, HANA reacts, SHINO amused
mv("hana", tEnd, LE(20) + 0.1, "curious", yaw=PI / 2 * 0.6, look="shino", face=[[0, "curious"], [1.4, "aha"], [2.4, "laugh"]])
mv("shino", tEnd, LE(20) + 0.1, "react", yaw=-PI / 2 * 0.6, look="hana", face=[[0, "cool"], [1.6, "playful"]])
shot(tEnd, (tEnd + LE(20)) / 2, "city", MED("hana", az=-30, el=10, to={"az": -15}), spotQ=4)
shot((tEnd + LE(20)) / 2, LE(20) + 0.1, "city", WIDE("group:1.4", az=8, el=16, dist=6.5, fov=40, to={"dist": 6.0}), spotQ=4)
tag(L(20), LE(20), "INTERPRETATION", "해석", "violet", "the same token, reread in context")
# multi-head: two members, two views; heads mode beams (cyan head 1, magenta head 2)
lesson(LE(20) + 0.1, LE(21) + 0.1, "multihead", "shino", "hana", "boardWow", tface="cool", rface=[[0, "surprised"], [0.6, "amazed"], [1.3, "excited"]], ins0=L(21), ins1=LE(21), pre=L(21) + 0.4 - LE(20) - 0.1)
tok(LE(20) + 0.1, LE(22) + 0.2, "heads", anchor=TOK_BACK, query=4)
tag(L(21), LE(21), "MULTI-HEAD", "멀티헤드", "magenta", "several attention patterns in parallel")
# one sentence, many views: back to back, each looking her own way, then a spin to the front
mv("hana", LE(21) + 0.1, LE(22) - 0.6, "freeze", pose="lookBack", at=[-0.35, 1.4], yaw=-PI / 2, lookAt=[-4, 2.5, 4], face="amazed")
mv("shino", LE(21) + 0.1, LE(22) - 0.6, "freeze", pose="lookBack", at=[0.35, 1.4], yaw=PI / 2, lookAt=[4, 2.5, 4], face="cool")
both(LE(22) - 0.6, LE(22) + 0.2, "spin", yaw=0)
shot(LE(21) + 0.1, LE(22) + 0.2, "city", cam("group:1.3", az=-60, el=10, dist=3.4, fov=36, to={"az": 40}, shake=0.2))

# ====================== RAP: SHINO's transformer lab ======================
sing(list(range(23, 31)), "shino"); sing([29], ["hana", "shino"])
mood(L(23), "rap", 0.2)
flashes.append({"t": r(L(23)), "color": "#bff4ff", "amt": 0.3, "decay": 12})
mv("shino", LE(22) + 0.2, LE(23) + 0.1, "teach", at=[0.4, 1.0], yaw=0, face="cool")
mv("hana", LE(22) + 0.2, LE(23) + 0.1, "groove8", at=[-1.2, 0.5], yaw=0.3, look="shino", amp=0.5, face="curious")
insert(L(23), LE(23), "block", focus="res")
shot(LE(22) + 0.2, LE(23) + 0.1, "city", TEACH("shino"), sub="br")
tag(L(23), LE(23), "RESIDUAL CONNECTION", "잔차 연결", "magenta", "x + f(x): the input is kept")
lesson(LE(23) + 0.1, LE(24) + 0.05, "block", "shino", "hana", "boardCheer", tface="proud", ins0=L(24), ins1=LE(24), pre=0, split=0.5, focus="ffn")
tag(L(24), LE(24), "FEED-FORWARD", "피드포워드", "gold", "a small MLP on every token")
# layer norm: balance — both find their balance (arms out, weight shifts), then settle
mv("hana", LE(24) + 0.05, LE(25) + 0.2, "balance", yaw=0)  # HANA balances right beside the LayerNorm board
mv("shino", LE(24) + 0.05, LE(25) + 0.2, "teach", face="cool")
insert(L(25), LE(25) + 0.1, "block", focus="ln")
shot(LE(24) + 0.05, LE(25) + 0.2, "city", TEACH("hana"), sub="br")
tag(L(25), LE(25), "LAYER NORMALIZATION", "레이어 정규화", "white", "(x − μ) / σ : mean 0, variance 1")
# transformer layers, deeper we go: crane down through the lab
pair(LE(25) + 0.2, LE(26) + 0.2, "groove8", yaw=0, kh={"face": "determined"}, ks={"face": "cool"}, amp=0.8)
shot(LE(25) + 0.2, L(26) + 0.6, "city", WIDE("group:1.2", az=10, el=55, dist=9.0, fov=40, to={"el": 20, "dist": 6.5}), sub="bc")
insert(L(26) + 0.65, LE(26), "block", focus="stack")
shot(L(26) + 0.6, LE(26) + 0.2, "city", TEACH("shino"), sub="br")
tag(L(26), LE(26), "TRANSFORMER LAYERS", "트랜스포머 층", "violet", "N blocks stacked: deeper = richer")
# causal mask: the future tiles are veiled
lesson(LE(26) + 0.2, LE(27) + 0.05, "mask", "shino", "hana", [("boardWow", 0.7, [[0, "surprised"], [0.4, "pout"]]), ("flustered", None, [[0, "flustered"], [0.9, "laugh"]])], tface="cool", ins0=L(27), ins1=LE(27), pre=0, split=0.45)
tok(LE(26) + 0.2, LE(27) + 0.05, "mask", anchor=TOK_BACK, query=4)
tag(L(27), LE(27), "CAUSAL MASK", "인과 마스크", "magenta", "no peeking at future tokens")
lesson(LE(27) + 0.05, LE(28) + 0.1, "next", "hana", "shino", "hwaiting", tface="excited", rface=[[0, "cool"], [0.4, "determined"]], ins0=L(28), ins1=LE(28), pre=L(28) + 0.6 - LE(27) - 0.05)
tag(L(28), LE(28), "NEXT TOKEN", "다음 토큰", "gold", "P(next | context) via softmax")
# one more word, then one more word: they step forward one word at a time while tiles appear
both(LE(28) + 0.1, LE(29) + 0.1, "walk", stride=0.3, yaw=0, face="playful")
TR = LE(28) + 0.1; dTR = (LE(29) + 0.1 - TR) / 7
tok(TR, LE(29) + 0.1, "trail", trail=[[TR + (i + 0.6) * dTR, "group", 0.0, 0.25] for i in range(7)], tileScale=0.8)
tok(LE(29) + 0.1, LE(30) + 0.1, "gen", anchor=TOK_BACK)
shot(LE(28) + 0.1, LE(29) + 0.1, "city", cam("group:0.9", az=35, el=30, dist=5.2, fov=40, rel=False, to={"az": 20, "el": 24}, shake=0.2))
tag(L(29), LE(29), "ONE WORD AT A TIME", "한 단어씩", "gold", "generate, append, repeat")
pair(LE(29) + 0.1, LE(30) + 0.2, "groove8", yaw=0, kh={"face": "excited"}, ks={"face": "laugh"}, amp=0.9)
shot(LE(29) + 0.1, LE(30) + 0.2, "city", WIDE("group:1.4", az=-15, el=12, dist=7.5, fov=40, to={"az": 15, "dist": 9.0, "el": 20}))
tag(L(30), LE(30), "AUTOREGRESSIVE", "자기회귀", "gold", "each output becomes the next input")

# ====================== BRIDGE: golden garden at dawn ======================
sing([31, 32, 34], "hana"); sing(33, "shino")
mood(L(31), "garden", 1.0)
letterbox.append({"t0": r(L(31)), "t1": 106.9})
whips.append(r(L(31)))
mv("hana", LE(30) + 0.2, L(32), "goto", at=[-2.6, 0.2], yaw=0.6, to=[[-1.2, 1.4]], stride=0.32, face="thoughtful")
mv("shino", LE(30) + 0.2, (L(32) + L(33)) / 2, "react", at=[1.6, -0.4], yaw=-0.8, look="hana", face="soft")
shot(LE(30) + 0.2, L(32), "city", cam("hana:full", az=55, el=10, dist=4.0, fov=36, to={"az": 80}, shake=0.15), sub="bc")
tag(L(31), LE(31), "THE UNWRITTEN NEXT", "아직 쓰이지 않은", "gold", "the model has not chosen yet")
# choosing one of many possibilities: candidate tiles float; HANA reaches for one
pick.update(t0=r(L(32) + 1.0), t1=r(LE(33)))
mv("hana", L(32), LE(32) + 0.2, "reach", target=[0.4, 2.6, -1.2], face=[[0, "amazed"], [1.2, "excited"]])
shot(L(32), LE(32) + 0.2, "city", cam("hana:chest", az=-12, el=12, dist=3.6, fov=42, offset=[0.8, 0.55, 0], to={"az": -2}), sub="bc")
tag(L(32), LE(32), "SAMPLING", "선택", "gold", "pick one token from the probabilities")
mv("shino", (L(32) + L(33)) / 2, LE(33) + 0.1, "relief", look="hana", face="warm")
mv("hana", LE(32) + 0.2, LE(33) + 0.1, "goto", to=[[-0.5, 0.9]], endYaw=PI / 2 * 0.8, stride=0.3, look="shino", face="soft")
shot(LE(32) + 0.2, LE(33) + 0.1, "city", CU("shino", az=-25, dist=0.8, to={"az": -10}), sub="bc")
# the context brings me closer: near-silent bar — face to face, close, warm
mood(104.3, "pause", 0.4)
mv("hana", LE(33) + 0.1, 106.97, "freeze", pose="palm", at=[-0.58, 1.0], yaw=PI / 2, side="R", look="shino", face=[[0, "shy"], [1.4, "warm"]])
mv("shino", LE(33) + 0.1, 106.97, "freeze", pose="palm", at=[0.58, 1.0], yaw=-PI / 2, side="L", look="hana", face=[[0, "warm"], [1.6, "soft"]])
shot(LE(33) + 0.1, 106.97, "city", cam("group:1.35", az=0, el=4, dist=2.0, fov=30, to={"dist": 1.8}, shake=0.06), sub="bc")
tag(L(34), LE(34), "CONTEXT", "문맥", "gold", "every earlier word shapes the next one")

# ====================== FINAL CHORUS ======================
sing([35, 36, 37, 38, 39, 40], ["hana", "shino"])
mood(106.97, "final", 0.2)
flashes.append({"t": 106.97, "color": "#fff0d0", "amt": 0.5, "decay": 9})
tEnd = hook(106.97, 0, fh="excited", fs="laugh")
# query, key, value, connection: three lights from the members meet in a gold connection
orbs.append({"t0": r(L(36)), "t1": r(L(36) + 1.2), "from": "hana", "to": [0, 2.2, 1.6], "arc": 0.4, "color": "cyan"})
orbs.append({"t0": r(L(36) + 1.2), "t1": r(LE(36)), "from": [0, 2.2, 1.6], "to": "shino", "arc": 0.4, "color": "gold"})
pair(tEnd, LE(36) + 0.3, "groove8", yaw=0, kh={"face": "laugh"}, ks={"face": "excited"})
tok(tEnd, LE(36) + 0.3, "all", anchor=TOK_BACK, query=4, cycle=True)
shot(tEnd, LE(36) + 0.3, "city", cam("group:1.3", az=-60, el=10, dist=5.0, fov=40, roll=5, to={"az": 50, "roll": -5}))
tag(L(36), LE(36), "CONNECTION", "연결", "gold", "attention links every token")
# next token, next token / one word at a time: step forward on the beat while tiles generate
t_, k_ = B(LE(36) + 0.3), 0
mv(["hana", "shino"], LE(36) + 0.3, t_, "groove8", yaw=0, amp=0.5)
trail = []
while t_ < 122.1 - 0.2:
    a_, b_ = ("hana", "shino") if k_ % 2 == 0 else ("shino", "hana")
    t2_ = min(122.1, t_ + 2 * BL)
    mv(a_, t_, t2_, "walk", stride=0.28, look=b_, face="laugh" if a_ == "hana" else "playful")
    mv(b_, t_, t2_, "backwalk", stride=0.28, look=a_, face="warm")
    if len(trail) < 7 and t2_ - t_ > 0.6: trail.append([r(t2_ - 0.15), a_, 0.0, 0.32])  # a word lights up where the walker lands
    t_, k_ = t2_, k_ + 1
tok(LE(36) + 0.3, 122.1, "trail", trail=trail, tileScale=0.8)
shot(LE(36) + 0.3, 118.15, "city", cam("group:1.1", az=85, el=8, dist=6.0, fov=40, rel=False, to={"az": 70}, shake=0.2))
shot(118.15, 120.1, "city", MCU("hana", az=15, el=5, to={"az": 0}))
shot(120.1, 122.1, "city", MCU("shino", az=-15, el=5, to={"az": 0}))
tag(L(37), 122.1, "ONE WORD AT A TIME", "한 번에 한 단어", "gold", "autoregressive generation")
tEnd = hook(122.1, 1, fh="laugh", fs="playful")
pair(tEnd, 131.0, "victory4", yaw=0, kh={"face": "excited"}, ks={"face": "laugh"})
shot(tEnd, 127.6, "city", WIDE("group:1.3", az=-50, el=10, dist=6.5, fov=40, to={"az": 40}))
# read between the lines: close, warm, a small knowing smile
mv("hana", 127.6, 131.0, "freeze", pose="heart", yaw=0.15, face=[[0, "warm"], [1.0, "bright"]])
mv("shino", 127.6, 131.0, "freeze", pose="heart", yaw=-0.15, face=[[0, "cool"], [1.2, "playful"]])
shot(127.6, 129.3, "city", CU("hana", az=10, el=3, dist=0.8, fov=27, to={"dist": 0.72}, shake=0.06))
shot(129.3, 131.0, "city", CU("shino", az=-10, el=3, dist=0.8, fov=27, to={"dist": 0.72}, shake=0.06))
tag(127.7, 131.0, "READ BETWEEN THE LINES", "행간을 읽다", "gold", "meaning lives in the connections")
# ending: the band settles; final wide with the web, end card
mood(131.0, "end", 0.8)
pair(131.0, DUR + 1, "freeze", pose="heart", yaw=0, kh={"face": "warm", "look": "shino"}, ks={"face": "warm", "look": "hana"})
tok(131.0, DUR + 1, "all", anchor=TOK_BACK, query=4)
shot(131.0, DUR + 1, "city", WIDE("group:1.5", az=0, el=14, dist=6.0, fov=40, to={"dist": 9.0, "el": 20}, shake=0.08))
titles.append({"t0": 133.6, "t1": DUR + 1.3})
fades.append({"t0": DUR - 0.8, "t1": DUR + 0.05, "dir": "out"})

# ---------------- set rotation ----------------
SETS = [
    (0.0, 11.0, "black", None),
    (11.0, L(11), "library", [0.0, 0.6, 0.0]),       # tokens, embedding, positions, the break, context: the word library
    (L(11), 45.88, "black", None),                   # query / key duet + the full stop (duet palette)
    (45.88, LE(18), "iris", [0.0, 0.0, 0.0]),        # chorus 1a: the iris stage
    (LE(18), LE(20) + 0.1, "theatre", [0.0, 1.6, 0.0]),  # pay attention / interpretation: the attention theatre
    (LE(20) + 0.1, LE(22) + 0.2, "prism", [0.0, 1.2, 0.0]),  # multi-head: the prism room
    (LE(22) + 0.2, LE(29) + 0.1, "layers", [0.0, 0.0, 0.0]),  # rap: the transformer tower
    (LE(29) + 0.1, LE(30) + 0.2, "iris", [0.0, 0.0, 0.0]),  # autoregressive: the world opens (tower wave)
    (LE(30) + 0.2, 106.97, "dawn", [0.0, 0.8, 0.0]),  # bridge + near-silent bar: the lantern lake at dawn
    (106.97, DUR + 2, "iris", [0.0, 0.0, 0.0]),      # final chorus + climax + ending
]
OWN_PALETTE = {"black", "library", "theatre", "prism", "layers", "dawn"}


def set_at(t):
    for a_, b_, n_, an_ in SETS:
        if a_ - 1e-3 <= t < b_ - 1e-3: return n_, an_
    return "neon", None


for sh in shots:
    n_, an_ = set_at(sh["t0"] + 0.01)
    sh["set"] = n_
    if an_: sh["anchor"] = an_
orig = list(moods)
kept = [m for m in moods if set_at(m["t"] + 0.001)[0] not in OWN_PALETTE or (m["name"] in ("duet", "pause") and set_at(m["t"] + 0.001)[0] == "black")]
for a_, b_, n_, an_ in SETS:
    if n_ not in OWN_PALETTE: continue
    if n_ == "black" and any(m["name"] in ("duet", "pause") and a_ - 0.01 <= m["t"] < b_ for m in orig): continue
    kept.append({"t": r(a_), "fade": 0.12, "name": n_, **MOODS[n_]})
    if set_at(b_ + 0.001)[0] not in OWN_PALETTE:
        prev = [m for m in orig if m["t"] <= b_]
        base = prev[-1] if prev else {"name": "verse", **MOODS["verse"]}
        kept.append({**base, "t": r(b_), "fade": 0.12})
moods[:] = sorted(kept, key=lambda m: m["t"])

# ---------------- spectacle escalation ----------------
def cam_world(t):
    sh = next((x for x in shots if x["t0"] <= t < x["t1"]), shots[-1])
    c = sh["cam"]; tg = c["target"]; to = c.get("to", {})
    u = min(1.0, max(0.0, (t - sh["t0"]) / max(0.01, sh["t1"] - sh["t0"]))); u = u * u * (3 - 2 * u)
    az = c.get("az", 0) + (to.get("az", c.get("az", 0)) - c.get("az", 0)) * u
    el = max(10, c.get("el", 5) + (to.get("el", c.get("el", 5)) - c.get("el", 5)) * u)
    ctr = [tg[0], tg[2]] if isinstance(tg, list) else [0.0, 1.4]
    return math.radians(az), el, c.get("fov", 35), ctr


def shell(t, kind="peony", color="gold", color2="white", side=0.0, dist=55, size=1.0, lift=1.0, **kw):
    az, el, fov, ctr = cam_world(t)
    vx, vz, lx, lz = -math.sin(az), -math.cos(az), math.cos(az), -math.sin(az)
    up = math.tan(math.radians(max(2.0, (fov / 2 - el) * 0.55))) * dist * lift
    spectacle.append({"t": r(t), "type": "firework", "kind": kind, "color": color, "color2": color2, "size": round(size * dist / 55, 2),
                      "pos": [r(ctr[0] + vx * dist + lx * side * dist * 0.45), r(3.0 + up), r(ctr[1] + vz * dist + lz * side * dist * 0.45)], **kw})


# chorus 2 accent: the attention theatre's spotlights (props_attn.js) are the spectacle; no shells behind the curtain
# autoregressive: the world opens up
spectacle.append({"type": "towers", "t0": r(LE(29) + 0.1), "t1": r(LE(30) + 0.2), "center": [0, 0]})
# bridge build (bass returns 98.3): constellations awaken over the garden
spectacle.append({"type": "awaken", "t0": 98.3, "t1": 104.8, "ramp": 3.0})
# final drop: towers + volley
spectacle.append({"type": "towers", "t0": 106.97, "t1": DUR + 2, "center": [0, 0]})
for dt_, sd_, kd_, col_ in [(0.0, -0.55, "peony", "cyan"), (0.45, 0.6, "peony", "magenta"), (0.95, 0.0, "ring", "gold"), (2 * BL + 0.9, -0.3, "peony", "gold"), (4 * BL + 0.9, 0.45, "willow", "gold")]:
    shell(106.97 + dt_, kd_, col_, "white", side=sd_, size=0.9)
# climax 124.46-131: biggest payoff
cl = [(124.46, -0.5, "peony", "magenta"), (124.8, 0.55, "peony", "cyan"), (125.4, 0.0, "ring", "gold"), (125.9, -0.65, "peony", "gold"), (126.3, 0.35, "peony", "violet"),
      (126.7, 0.7, "peony", "cyan"), (127.1, -0.3, "willow", "gold"), (127.15, 0.35, "willow", "gold"), (128.2, 0.0, "ring", "white"), (128.9, -0.6, "peony", "cyan"),
      (129.3, 0.6, "peony", "magenta"), (129.8, -0.15, "willow", "gold"), (130.3, 0.25, "willow", "gold")]
for t_, sd_, kd_, col_ in cl: shell(t_, kd_, col_, "white" if col_ != "white" else "gold", side=sd_, size=0.85, amt=0.8)
shell(131.2, "heart", "pink", "white", side=0.0, dist=40, size=0.75, rise=0.6)
shell(133.8, "willow", "gold", "white", side=-0.4, dist=70, size=0.8, life=4.0)
shell(134.5, "willow", "gold", "white", side=0.45, dist=70, size=0.8, life=4.0)

# ---------------- finalize ----------------
for sh in shots:  # respectful framing: body/group shots never look up from below
    c = sh["cam"]
    if not (isinstance(c["target"], str) and c["target"].split(":")[-1] in ("face", "eyes", "head")):
        if c.get("el", 5) < 10: c["el"] = 10
        if "to" in c and c["to"].get("el", 10) < 10: c["to"]["el"] = 10
cut_times = [sh["t0"] for sh in shots]
for who, segs in CHO.items():
    for sg in segs:
        if sg["move"] == "freeze" and not sg.get("at") and any(abs(sg["t0"] - ct) < 0.03 for ct in cut_times) and sg["t0"] > 0.5:
            sg["t0"] = r(sg["t0"] - 0.3)
for who, segs in CHO.items():
    segs[:] = [s_ for s_ in segs if s_["t1"] > s_["t0"] + 1e-3]
    segs.sort(key=lambda s: s["t0"])
    out = []
    for s in segs:
        s = {k: v for k, v in s.items() if v is not None}
        if out and s["t0"] > out[-1]["t1"] + 1e-3:
            out.append({"t0": out[-1]["t1"], "t1": s["t0"], "move": "groove8", "amp": 0.5})
        if out and s["t0"] < out[-1]["t1"]:
            out[-1]["t1"] = s["t0"]
        out.append(s)
    CHO[who] = [s for s in out if s["t1"] > s["t0"] + 1e-3]
shots.sort(key=lambda s: s["t0"])
for a_, b_ in zip(shots, shots[1:]):
    a_["t1"] = b_["t0"]

sb = {
    "song": "02-attention", "version": 2, "pick": pick, "world": "attention", "titleText": {"en": "ATTENTION", "ko": "어텐션"},
    "note": "Generated by src/storyboard/attention.py (story in its docstring). Editable; re-running overwrites.",
    "duration": DUR, "start": {"hana": {"pos": HP, "yaw": 0}, "shino": {"pos": SP, "yaw": 0}},
    "title": title, "titles": titles, "moods": moods, "shots": shots, "choreo": CHO, "science": [],
    "gd": gd, "inserts": inserts, "tags": tags, "flashes": flashes, "fades": fades, "rings": rings, "letterbox": letterbox,
    "holos": holos, "orbs": orbs, "whips": whips, "singers": singers, "tokens": tokens,
    "spectacle": sorted(spectacle, key=lambda e: e.get("t", e.get("t0", 0))),
}
tmp = SONG / "storyboard.json.tmp"
tmp.write_text(json.dumps(sb, ensure_ascii=False, indent=1))
tmp.replace(SONG / "storyboard.json")
print(f"shots={len(shots)} inserts={len(inserts)} tokens={len(tokens)} hana={len(CHO['hana'])} shino={len(CHO['shino'])}")
