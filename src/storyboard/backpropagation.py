"""Storyboard generator for 01-backpropagation (song-specific creative decisions).

Every time below is derived from measured data (alignment.json line starts, beats.json,
events.json) so the edit stays locked to the actual song. Output: songs/<song>/storyboard.json
(editable by hand afterwards; re-running overwrites it).
"""
import json
import sys
from pathlib import Path

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/01-backpropagation")
AL = {l["line_id"]: l for l in json.loads((SONG / "alignment.json").read_text())["lines"]}
BT = json.loads((SONG / "beats.json").read_text())
BEATS = BT["beats"]
DUR = BT["duration"]
BL = 60 / BT["bpm"]


def L(i):  # line start
    return AL[i]["start"]


def LE(i):
    return AL[i]["end"]


def B(t):  # nearest beat
    return min(BEATS, key=lambda b: abs(b - t))


def r(x):
    return round(x, 3)


# ---------------- moods ----------------
MOODS = {
    "intro": dict(skyTop="#03030c", skyHorizon="#1a1240", glow="#5f7bff", glowAmt=0.15, fog="#0a0820", fogDensity=0.03, key=1.3, hemi=0.7, rim=1.2, rimA="#6f8bff", rimB="#5fe3ff", gridAmt=0.45, particles=0.5, bloom=0.9, netAmt=0.35, beatAmt=0.2),
    "verse": dict(skyTop="#05061a", skyHorizon="#2a1a5e", glow="#5fe3ff", glowAmt=0.3, fog="#0f0b28", fogDensity=0.02, key=2.3, hemi=1.25, rim=1.4, rimA="#ff6fb0", rimB="#5fe3ff", gridAmt=1.0, particles=1.0, bloom=0.8, netAmt=1.0, beatAmt=0.5),
    "pre": dict(skyTop="#07041a", skyHorizon="#3a1450", glow="#ff4f9a", glowAmt=0.35, fog="#140a2a", fogDensity=0.022, key=1.9, hemi=1.0, rim=1.7, rimA="#ff4f9a", rimB="#8a6bff", gridAmt=0.8, particles=0.8, bloom=0.85, netAmt=0.8, beatAmt=0.45),
    "pause": dict(skyTop="#020208", skyHorizon="#0c0820", glow="#ff4f9a", glowAmt=0.06, fog="#050410", fogDensity=0.04, key=0.9, hemi=0.4, rim=2.4, rimA="#ff4f9a", rimB="#ff4f9a", gridAmt=0.12, particles=0.25, bloom=1.0, netAmt=0.22, beatAmt=0.0),
    "chorus": dict(skyTop="#0a0524", skyHorizon="#5a1f7a", glow="#ff4f9a", glowAmt=0.5, fog="#1a0c30", fogDensity=0.016, key=2.6, hemi=1.4, rim=2.0, rimA="#ff4f9a", rimB="#5fe3ff", gridAmt=1.3, particles=1.3, bloom=0.95, netAmt=1.1, beatAmt=0.9),
    "valley": dict(skyTop="#070a26", skyHorizon="#2b2a7a", glow="#ffc864", glowAmt=0.4, fog="#120f30", fogDensity=0.010, key=2.4, hemi=1.3, rim=1.6, rimA="#ffc864", rimB="#5fe3ff", gridAmt=0.0, particles=1.0, bloom=0.85, netAmt=1.0, beatAmt=0.7),
    "rap": dict(skyTop="#04081a", skyHorizon="#10345a", glow="#5fe3ff", glowAmt=0.4, fog="#08122a", fogDensity=0.02, key=2.4, hemi=1.2, rim=1.8, rimA="#5fe3ff", rimB="#9b85ff", gridAmt=1.2, particles=0.9, bloom=0.85, netAmt=0.55, beatAmt=1.0),
    "bridge": dict(skyTop="#1a1040", skyHorizon="#ff8fb0", glow="#ffc8a0", glowAmt=0.6, fog="#2a1a40", fogDensity=0.011, key=2.0, hemi=1.5, rim=1.3, rimA="#ffb0c8", rimB="#ffd8a0", gridAmt=0.0, particles=0.8, bloom=0.9, netAmt=0.6, beatAmt=0.2),
    "breakdown": dict(skyTop="#05030f", skyHorizon="#200c36", glow="#ff4f9a", glowAmt=0.2, fog="#0a0618", fogDensity=0.03, key=1.4, hemi=0.6, rim=2.2, rimA="#ff4f9a", rimB="#5fe3ff", gridAmt=0.4, particles=0.5, bloom=1.0, netAmt=0.45, beatAmt=0.3),
    "final": dict(skyTop="#0c0626", skyHorizon="#6a2a7a", glow="#ffc864", glowAmt=0.6, fog="#1c0e32", fogDensity=0.015, key=2.7, hemi=1.45, rim=2.1, rimA="#ff4f9a", rimB="#ffc864", gridAmt=1.4, particles=1.4, bloom=1.0, netAmt=1.15, beatAmt=1.0),
    "end": dict(skyTop="#020208", skyHorizon="#140a28", glow="#ff4f9a", glowAmt=0.15, fog="#06040f", fogDensity=0.03, key=1.2, hemi=0.6, rim=2.0, rimA="#ff4f9a", rimB="#ffc864", gridAmt=0.3, particles=0.4, bloom=1.0, netAmt=0.4, beatAmt=0.0),
}
moods = []


def mood(t, name, fade=0.6):
    moods.append({"t": r(t), "fade": fade, "name": name, **MOODS[name]})


# ---------------- camera presets ----------------
def cam(target, az=0, el=5, dist=4, fov=35, to=None, p=None, **kw):
    c = {"target": target, "az": az, "el": el, "dist": dist, "fov": fov, **kw}
    if to:
        c["to"] = to
    if p:
        c["p"] = p
    return c


def CU(who, az=12, el=2, dist=0.62, fov=30, **kw):
    return cam(f"{who}:face", az, el, dist, fov, shake=0.25, **kw)


def MCU(who, az=15, el=4, dist=1.05, fov=32, **kw):
    return cam(f"{who}:head", az, el, dist, fov, offset=[0, -0.12, 0], shake=0.3, **kw)


def MED(who, az=20, el=5, dist=1.9, fov=33, **kw):
    return cam(f"{who}:chest", az, el, dist, fov, shake=0.4, **kw)


def FULL(who, az=20, el=6, dist=3.7, fov=35, **kw):
    return cam(f"{who}:full", az, el, dist, fov, shake=0.45, **kw)


def WIDE(target="group:1.1", az=0, el=10, dist=8.5, fov=40, **kw):
    return cam(target, az, el, dist, fov, shake=0.5, **kw)


shots, inserts, tags, science, gd, flashes, fades, rings, letterbox, holos = [], [], [], [], [], [], [], [], [], []


def shot(t0, t1, zone, c, sub="bl", **kw):
    shots.append({"t0": r(t0), "t1": r(t1), "zone": zone, "cam": c, "sub": sub, **kw})


def tag(t0, t1, en, ko, color="cyan", formula=None):
    tags.append({"t0": r(t0), "t1": r(t1), "en": en, "ko": ko, "color": color, **({"formula": formula} if formula else {})})


def sci(t0, t1, typ, **kw):
    science.append({"t0": r(t0), "t1": r(t1), "type": typ, **kw})


def insert(t0, t1, panel, **kw):
    inserts.append({"t0": r(t0), "t1": r(t1), "panel": panel, **kw})


# ---------------- choreography ----------------
CHO = {"hana": [], "shino": []}


def mv(who, t0, t1, move, **kw):
    for w in ([who] if isinstance(who, str) else who):
        CHO[w].append({"t0": r(t0), "t1": r(t1), "move": move, **kw})


def both(t0, t1, move, **kw):
    mv(["hana", "shino"], t0, t1, move, **kw)


NET = {"in": [-12, 2.6], "out": [1.5, 4.6]}
CITY = {"hana": [-0.75, 3.2], "shino": [0.75, 3.2]}
PLAT = {"hana": [-9.65, -55.6], "shino": [-8.35, -55.6]}
ZONE_VALLEY = "valley"

# ====================== INTRO 0 - 15.6 ======================
mood(0, "intro", 0.1)
fades.append({"t0": 0, "t1": 1.6, "dir": "in"})
both(0, 11.75, "freeze", pose="lookBack", expr={"relaxed": 0.4})
CHO["hana"][-1].update(at=[-0.75, 2.4], yaw=0)
CHO["shino"][-1].update(at=[0.75, 2.4], yaw=0)
shot(0, 5.8, "city", WIDE("group:1.6", az=0, el=38, dist=22, fov=36, to={"el": 12, "dist": 10}))
shot(5.8, L(2), "city", CU("shino", az=-18, dist=0.58, to={"dist": 0.5}), lookAway=[])
shot(L(2), 10.9, "city", MED("hana", az=24, to={"az": 8, "dist": 1.6}))
sci(L(2), 10.9, "backward")
shot(10.9, 11.75, "city", CU("hana", az=0, dist=0.5, fov=28))
mood(10.9, "pause", 0.2)
title = {"t0": 0.6, "t1": 5.6}
# DROP 11.75
mood(11.75, "verse", 0.4)
flashes.append({"t": 11.75, "color": "#c9f6ff", "amt": 0.7})
rings.append({"t0": 11.75, "t1": 14.5})
sci(11.75, 13.6, "forward")
both(11.75, 15.6, "stepTouch", expr={"happy": 0.4})
shot(11.75, 13.65, "city", WIDE("group:1.4", az=-35, el=6, dist=7.5, to={"az": 25}))
shot(13.65, 15.6, "city", FULL("hana", az=30, el=-6, dist=3.4, to={"az": 5}))

# ====================== VERSE 1 15.6 - 37.28 (walk forward through the network) ======================
v0 = L(3)
mv("hana", v0, LE(3) + 0.1, "point", at=[-0.7, -11.0], yaw=0, target=[-3.0, 2.2, -12.0], expr={"happy": 0.3})
mv("shino", v0, LE(3) + 0.1, "groove", at=[0.8, -10.6], yaw=0)
shot(v0, LE(3), "city", MCU("hana", az=-20, to={"az": -5}), sub="bl")
tag(v0, LE(3) + 0.3, "NEURON", "뉴런", "cyan", "one unit: weighted sum + activation")
# weights & bias
mv("shino", L(4) - 0.2, L(5), "point", target=[3.4, 3.0, -7.5])
mv("hana", LE(3) + 0.1, L(5), "walk", stride=0.3, every=2)
shot(L(4), L(5), "city", MED("shino", az=-30, to={"az": -12}))
tag(L(4), L(5) + 0.4, "WEIGHTS & BIAS", "가중치와 편향", "cyan", "z = Σ wᵢ·xᵢ + b")
# activation: forward wave lights the first hidden layer
sci(L(5), L(7) + 1.8, "forward")
both(L(5), L(7), "walk", stride=0.34, every=1)
shot(L(5), L(6), "city", WIDE("group:2.4", az=8, el=-4, dist=6.5, fov=44, to={"el": 2, "dist": 5.5}))
tag(L(5), L(6), "ACTIVATION", "활성화", "cyan", "a = tanh(z)")
shot(L(6), L(7), "city", FULL("group", az=80, el=5, dist=5.0, fov=38, to={"az": 60}))
# forward propagation: strong forward walk toward camera
both(L(7), LE(7) + 0.2, "walk", stride=0.45, every=1, expr={"happy": 0.4})
shot(L(7), L(8), "city", WIDE("group:1.3", az=0, el=4, dist=5.0, fov=40, to={"dist": 6.5}))
tag(L(7), L(8) + 0.3, "FORWARD PASS", "순전파", "cyan", "input → hidden → output")
# offer the answer (prediction)
mv("hana", LE(7) + 0.2, LE(8), "reach", expr={"happy": 0.2})
mv("shino", LE(7) + 0.2, LE(8), "groove")
shot(L(8), (L(8) + LE(8)) / 2, "city", MCU("hana", az=25, to={"az": 10}))
shot((L(8) + LE(8)) / 2, L(9), "city", WIDE("net:out", az=-20, el=25, dist=9, fov=40, offset=[0, -2.2, 1], to={"az": -5}))
# loss function says: still far -> prediction vs target panel
both(LE(8), L(11), "groove")
insert(L(9) - 0.2, LE(10) + 0.2, "pred")
shot(L(9), L(11), "city", FULL("group", az=-15, el=3, dist=5.2))
tag(L(9), LE(10), "LOSS FUNCTION", "손실 함수", "magenta", "L = (ŷ − y)²")

# ====================== PRE-CHORUS 37.28 - 45.45 ======================
mood(L(11), "pre", 1.2)
mv("hana", L(11), L(12), "sing", expr={"sad": 0.25})
mv("shino", L(11), L(12), "sway")
shot(L(11), L(12), "city", MED("hana", az=-18, dist=2.0, to={"dist": 1.5}))
both(L(12), L(13), "lookback")
shot(L(12), L(13), "city", cam("group:1.5", az=168, el=22, dist=4.5, fov=42, to={"az": 180, "el": 14}, shake=0.3), lookAway=["hana", "shino"])
sci(L(12), L(13), "dim", amt=0.6)
both(L(13), 43.7, "sing")
insert(L(13) - 0.15, 43.75, "chain")
shot(L(13), 43.7, "city", FULL("group", az=30, dist=5))
tag(L(13), 43.7, "CHAIN RULE", "연쇄 법칙", "magenta", "∂L/∂w = ∂L/∂ŷ · ∂ŷ/∂h · ∂h/∂w")
# PAUSE 43.7 - 45.45: instruments stop -> freeze, dim, extreme close-up
mood(43.7, "pause", 0.15)
mv("hana", 43.7, 45.45, "freeze", pose="reachUp")
mv("shino", 43.7, 45.45, "freeze", pose="lookBack")
shot(43.7, 45.45, "city", CU("hana", az=-28, el=-4, dist=0.78, fov=28, to={"dist": 0.66}))
tag(43.75, 45.45, "GRADIENT", "기울기", "magenta", "∂L/∂w : which way, how much")
sci(43.7, 45.45, "dim", amt=0.25)

# ====================== CHORUS 1 45.45 - 73.8 ======================
def chorus_backprop(t0, t1, variant, epoch_note=""):
    """Signature 'Back, back, backpropagation' + backward pass (gradients flow output -> input)."""
    s = B(t0)
    both(s, t1, "backsig")
    sci(s, s + 4 * BL, "backward")
    rings.append({"t0": r(s), "t1": r(s + 3)})
    if variant == 0:
        shot(t0, s + 2 * BL, "city", WIDE("group:1.2", az=0, el=6, dist=6.0, fov=42, to={"dist": 7.5}))
        shot(s + 2 * BL, t1, "city", WIDE("group:2.2", az=-28, el=16, dist=10.5, fov=46, to={"az": -12, "dist": 11.5}))
    elif variant == 1:
        shot(t0, s + 2 * BL, "city", cam("group:1.0", az=0, el=62, dist=9.5, fov=40, to={"az": 12, "dist": 8.5}, shake=0.3))
        shot(s + 2 * BL, t1, "city", FULL("hana", az=-28, el=-5, dist=3.6, to={"az": -10}))
    else:
        shot(t0, s + 2 * BL, "city", WIDE("group:1.2", az=35, el=4, dist=6.5, to={"az": -35}))
        shot(s + 2 * BL, t1, "city", WIDE("group:2.2", az=32, el=20, dist=11, fov=46, to={"az": 15}))
    tag(s, t1, "BACKWARD PASS", "역전파", "magenta", "compute ∂L/∂w, output → input" + epoch_note)


mood(45.45, "chorus", 0.25)
flashes.append({"t": 45.45, "color": "#ffd0e8", "amt": 0.85})
chorus_backprop(45.45, L(16), 0)
# 'direction found by stepping back' -> point along -gradient, orbit
mv("hana", L(16), LE(16) + 0.3, "point", target=[-1.5, 1.4, -2], expr={"happy": 0.5})
mv("shino", L(16), LE(16) + 0.3, "groove", expr={"happy": 0.4})
mid16 = B((L(16) + LE(16)) / 2)
shot(L(16), mid16, "city", FULL("hana", az=-40, el=-8, dist=3.3, to={"az": 20}))
shot(mid16, LE(16) + 0.3, "city", MED("shino", az=25, to={"az": 5}))
# DOWN DOWN GRADIENT DESCENT -> loss valley
gd_t0 = B(L(17))
both(LE(16) + 0.3, gd_t0, "groove")
both(gd_t0, LE(18) + 0.2, "descend")
CHO["hana"][-1].update(at=PLAT["hana"], yaw=0)
CHO["shino"][-1].update(at=PLAT["shino"], yaw=0)
mood(gd_t0, "valley", 0.2)
gd.append({"t0": r(gd_t0), "t1": r(LE(18) + 0.2), "k0": 0, "k1": 14})
shot(gd_t0, B(L(18)), ZONE_VALLEY, cam("valley:", az=-35, el=30, dist=19, fov=42, offset=[-3, 0, 4], to={"az": -10, "dist": 16}, shake=0.25))
shot(B(L(18)), (L(18) + LE(18)) / 2 + 0.3, ZONE_VALLEY, MCU("hana", az=15, el=-6, to={"az": 25}))
shot((L(18) + LE(18)) / 2 + 0.3, L(19), ZONE_VALLEY, WIDE("valley:", az=-40, el=24, dist=14, fov=42, offset=[0, 0, 0], to={"az": -20}))
tag(gd_t0, LE(17) + 0.2, "GRADIENT DESCENT", "경사 하강법", "gold", "step downhill along −∇L")
tag(L(18), LE(18), "LOSS ↓", "손실 감소", "gold", "each step: smaller loss")
# second half: backprop again, then UPDATE (optimizer step)
both(LE(18) + 0.2, B(L(19)), "groove")
CHO["hana"][-1].update(at=CITY["hana"], yaw=0)
CHO["shino"][-1].update(at=CITY["shino"], yaw=0)
mood(L(19) - 0.3, "chorus", 0.3)
chorus_backprop(L(19), L(20), 1, "  (epoch 2)")
# 'even mistakes become information' -> parameter UPDATE, reverse group wave (shino first, then hana)
mv("shino", L(20), LE(20) + 0.6, "wave", delay=0, dir=-1)
mv("hana", L(20), LE(20) + 0.6, "wave", delay=0.5, dir=-1)
sci(L(20), LE(20), "update")
shot(L(20), LE(20) + 0.6, "city", WIDE("group:2.4", az=62, el=10, dist=11, fov=46, offset=[0, 0, -3], to={"az": 45}))
tag(L(20), LE(20) + 0.6, "UPDATE", "파라미터 업데이트", "gold", "w ← w − η·∂L/∂w  (after backprop)")
# going backward to move forward
gb = B(L(21))
mv(["hana", "shino"], LE(20) + 0.6, gb, "groove")
both(gb, gb + 4 * BL, "backsig")
both(gb + 4 * BL, L(22), "walk", stride=0.42)
shot(L(21) - 0.3, L(22), "city", cam("group:0.8", az=0, el=78, dist=10, fov=40, to={"az": 40, "dist": 8}, shake=0.2))
sci(gb, gb + 2.2, "backward")
sci(gb + 4 * BL, L(22) + 0.8, "forward")
# reborn answer: arms up, then a cappella freeze 73.8
both(L(22), 73.8, "armsUp")
shot(L(22), 72.2, "city", FULL("group", az=-20, el=-4, dist=5.2, to={"az": 15}))
shot(72.2, 73.8, "city", MED("hana", az=10, to={"dist": 1.5}))
mood(73.8, "pause", 0.15)
mv("hana", 73.8, 75.35, "freeze", pose="reachUp")
mv("shino", 73.8, 75.35, "freeze", pose="heart")
shot(73.8, 75.35, "city", CU("shino", az=-18, dist=0.75, fov=28))

# ====================== RAP 75.35 - 90.26 (SHINO center) ======================
mood(75.35, "rap", 0.2)
flashes.append({"t": 75.35, "color": "#bff4ff", "amt": 0.6})
mv("shino", 75.35, L(24), "rap")
mv("hana", 75.35, L(24), "groove")
shot(75.35, L(24), "city", MED("shino", az=-22, to={"az": -8}))
tag(L(23), LE(23) + 0.3, "LEARNING RATE", "학습률", "gold", "η = size of each update step")
holos.append({"id": "lr", "pos": [2.6, 2.3, 1.6], "rotY": -25, "width": 3.4, "track": [{"t0": r(75.35), "t1": r(L(24)), "panel": "lr", "focus": -1}]})
# too fast: giant steps / too slow: tiny steps  (step size = learning rate)
mv("shino", L(24), L(25), "walk", stride=0.62, every=1)
mv("hana", L(24), L(25), "groove")
insert(L(24) - 0.1, LE(24) + 0.1, "lr", focus=2)
shot(L(24), L(25), "city", FULL("shino", az=70, dist=4.2, to={"az": 50}))
mv("shino", L(25), L(26), "walk", stride=0.1, every=1)
mv("hana", L(25), L(26), "walk", stride=0.1, every=1)
insert(L(25) - 0.1, LE(25) + 0.1, "lr", focus=0)
shot(L(25), L(26), "city", FULL("group", az=-60, dist=5.0, to={"az": -40}))
# epochs: quick forward/backward/update cycles
both(L(26), L(27), "stepTouch")
e0 = L(26)
sci(e0, e0 + 0.55, "forward"); sci(e0 + 0.55, e0 + 1.1, "backward"); sci(e0 + 1.1, e0 + 1.6, "update")
shot(L(26), L(27), "city", WIDE("group:1.6", az=20, el=14, dist=9, fov=44, to={"az": -10}))
tag(L(26), LE(26) + 0.2, "EPOCH", "에포크", "cyan", "one full pass over the training data")
# overfitting / generalization
insert(L(27) - 0.1, LE(29) + 0.1, "overfit")
mv("shino", L(27), L(28), "rap")
mv("hana", L(27), L(28), "groove")
mv(["hana", "shino"], L(28), L(29), "stepTouch")  # constrained, repetitive
both(L(29), L(30), "rap")
shot(L(27), L(28), "city", MED("shino", az=15))
shot(L(28), L(29), "city", MED("hana", az=-15))
shot(L(29), L(30), "city", FULL("shino", az=0, el=-6, dist=3.8))
tag(L(28), LE(28) + 0.2, "OVERFITTING", "과적합", "magenta", "memorizes training noise")
both(L(30), L(31), "armsUp")
holos.append({"id": "tv", "pos": [0, 3.3, -1.0], "rotY": 0, "width": 4.6, "track": [{"t0": r(L(30) - 0.2), "t1": r(L(31) + 0.3), "panel": "trainval"}]})
shot(L(30), L(31), "city", WIDE("group:2.0", az=0, el=6, dist=7.5, fov=42, to={"dist": 6.2}))
tag(L(30), LE(30), "GENERALIZATION", "일반화", "gold", "works on unseen data")

# ====================== BRIDGE 90.26 - 105.05 (valley at dawn) ======================
mood(L(31), "bridge", 1.5)
letterbox.append({"t0": r(L(31)), "t1": 104.6})
both(L(31), 105.05, "sway")
CHO["hana"][-1].update(at=PLAT["hana"], yaw=0)
CHO["shino"][-1].update(at=PLAT["shino"], yaw=0)
gd.append({"t0": r(L(33)), "t1": r(104.9), "k0": 14, "k1": 26})
shot(L(31), L(32) - 0.2, ZONE_VALLEY, MCU("hana", az=55, el=0, to={"az": 40, "dist": 0.9}), sub="bc")
shot(L(32) - 0.2, L(33), ZONE_VALLEY, MCU("shino", az=-50, to={"az": -35}), sub="bc")
shot(L(33), L(34), ZONE_VALLEY, cam("valley:", az=10, el=70, dist=15, fov=40, to={"az": 30}, shake=0.15), sub="bc")
tag(L(33), LE(33), "ERROR → DIRECTION", "오차가 방향이 된다", "gold", "the gradient of the error points the way")
shot(L(34), 105.05, ZONE_VALLEY, WIDE("group:1.0", az=-30, el=10, dist=6, fov=40, to={"az": 40, "dist": 10, "el": 20}), sub="bc")

# ====================== FINAL CHORUS 105.05 - 123.4 ======================
mood(105.05, "breakdown", 0.2)
both(105.05, 108.74, "backsig")
CHO["hana"][-1].update(at=[-0.75, 4.0], yaw=0)
CHO["shino"][-1].update(at=[0.75, 4.0], yaw=0)
# breakdown: rhythmic close-up cuts on every 2 beats
t = 105.05
k = 0
while t < 108.74 - 0.1:
    t2 = min(108.74, t + 2 * BL)
    who = "hana" if k % 2 == 0 else "shino"
    shot(t, t2, "city", CU(who, az=(-15 if k % 2 else 15), dist=0.6) if k % 3 != 2 else MED(who, az=0))
    t = t2
    k += 1
mood(108.74, "final", 0.2)
flashes.append({"t": 108.74, "color": "#fff0d0", "amt": 0.9})
chorus_backprop(108.74, L(36), 2, "  (epoch 3)")
mv("hana", L(36), LE(36) + 0.4, "point", target=[-1.5, 1.4, -3], expr={"happy": 0.5})
mv("shino", L(36), LE(36) + 0.4, "point", target=[1.5, 1.4, -3], expr={"happy": 0.5})
shot(L(36), LE(36) + 0.4, "city", WIDE("group:1.2", az=-70, el=4, dist=5.5, to={"az": 70}))
gd_t1 = B(L(37))
both(LE(36) + 0.4, gd_t1, "groove")
both(gd_t1, LE(37) + 0.3, "descend")
CHO["hana"][-1].update(at=PLAT["hana"], yaw=0)
CHO["shino"][-1].update(at=PLAT["shino"], yaw=0)
gd.append({"t0": r(gd_t1), "t1": r(LE(37) + 0.3), "k0": 26, "k1": 36})
shot(gd_t1, LE(37) + 0.3, ZONE_VALLEY, cam("valley:", az=60, el=45, dist=14, fov=42, to={"az": 20, "el": 60}))
tag(gd_t1, LE(37), "GRADIENT DESCENT", "경사 하강법", "gold", "near the minimum: steps shrink")
both(LE(37) + 0.3, L(38), "groove")
CHO["hana"][-1].update(at=CITY["hana"], yaw=0)
CHO["shino"][-1].update(at=CITY["shino"], yaw=0)
mv("hana", L(38), LE(38) + 0.6, "sing", expr={"happy": 0.5})
mv("shino", L(38), LE(38) + 0.6, "wave", delay=0.5, dir=-1)
sci(L(38), LE(38), "update")
shot(L(38) - 0.4, (L(38) + LE(38)) / 2, "city", CU("hana", az=-5, dist=0.6, to={"dist": 0.8}))
shot((L(38) + LE(38)) / 2, LE(38) + 0.6, "city", WIDE("group:1.4", az=0, el=8, dist=4, to={"dist": 9, "el": 14}))
tag(L(38), LE(38), "UPDATE", "파라미터 업데이트", "gold", "w ← w − η·∂L/∂w")

# ====================== OUTRO 123.4 - 141.2 ======================
# 'Backward, forward' chant: 2 beats back, 2 beats forward (and the unlisted repeats)
t = B(L(39))
both(LE(38) + 0.6, t, "groove")
sec = 0
while t < 130.6:
    mv(["hana", "shino"], t, t + 2 * BL, "backwalk", stride=0.3)
    mv(["hana", "shino"], t + 2 * BL, t + 4 * BL, "walk", stride=0.3)
    sci(t, t + 2 * BL, "backward"); sci(t + 2 * BL, t + 4 * BL, "forward")
    t += 4 * BL
    sec += 1
shot(L(39) - 0.5, L(40), "city", WIDE("group:1.0", az=0, el=8, dist=7))
shot(L(40), 127.0, "city", FULL("shino", az=30, dist=3.6, to={"az": 10}))
shot(127.0, 130.82, "city", cam("group:0.8", az=0, el=80, dist=11, fov=40, to={"az": 90}, shake=0.2))
mood(130.82, "final", 0.2)
flashes.append({"t": 130.82, "color": "#ffd0e8", "amt": 0.6})
mv("shino", t, 133.6, "wave", delay=0, dir=-1)
mv("hana", t, 133.6, "wave", delay=0.5, dir=-1)
both(133.6, 136.35, "armsUp")
rings.append({"t0": 130.82, "t1": 133.5})
sci(130.82, 132.6, "backward"); sci(132.6, 134.0, "update"); sci(134.0, 136.3, "forward")
shot(130.82, 133.6, "city", WIDE("group:1.4", az=-60, el=10, dist=7, to={"az": 60}))
shot(133.6, 136.35, "city", FULL("hana", az=-10, el=-8, dist=3.5, to={"dist": 4.5}))
mood(136.35, "end", 0.8)
mv("hana", 136.35, DUR + 1, "freeze", pose="heart")
mv("shino", 136.35, DUR + 1, "freeze", pose="reachUp")
shot(136.35, DUR + 1, "city", CU("hana", az=6, dist=0.6, to={"dist": 1.1}))
fades.append({"t0": DUR - 2.2, "t1": DUR + 0.05, "dir": "out"})

# fill choreography gaps with groove and sort
for who, segs in CHO.items():
    segs.sort(key=lambda s: s["t0"])
    filled = []
    for s in segs:
        if filled and s["t0"] > filled[-1]["t1"] + 1e-3:
            filled.append({"t0": filled[-1]["t1"], "t1": s["t0"], "move": "groove"})
        if filled and s["t0"] < filled[-1]["t1"]:
            filled[-1]["t1"] = s["t0"]
        filled.append(s)
    CHO[who] = [s for s in filled if s["t1"] > s["t0"] + 1e-3]
shots.sort(key=lambda s: s["t0"])
for a, b in zip(shots, shots[1:]):
    a["t1"] = b["t0"]

sb = {
    "song": "01-backpropagation",
    "note": "Generated by src/storyboard/backpropagation.py from alignment/beats/events. Editable; schema documented in README.",
    "duration": DUR, "start": {"hana": {"pos": [-0.75, 2.4], "yaw": 0}, "shino": {"pos": [0.75, 2.4], "yaw": 0}},
    "title": title, "moods": moods, "shots": shots, "choreo": CHO, "science": sorted(science, key=lambda s: s["t0"]),
    "gd": gd, "inserts": inserts, "tags": tags, "flashes": flashes, "fades": fades, "rings": rings, "letterbox": letterbox, "holos": holos,
}
tmp = SONG / "storyboard.json.tmp"
tmp.write_text(json.dumps(sb, ensure_ascii=False, indent=1))
tmp.replace(SONG / "storyboard.json")
print(f"shots={len(shots)} science={len(science)} inserts={len(inserts)} tags={len(tags)} hana_segs={len(CHO['hana'])}")
