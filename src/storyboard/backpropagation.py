"""Storyboard generator for 01-backpropagation (song-specific creative decisions), v2.

Story: "Going backward to move forward"
  INTRO   awakening in the dark network
  VERSE   HANA & SHINO journey FORWARD through the layers (forward pass), offer an answer
          at the output gate -> it is wrong (loss) -> HANA recoils, SHINO explains the loss
  PRE     they turn and look back along the path; chain rule; HANA holds the gradient (pause)
  CHORUS  the gradient orb is pulled from the output and PASSED BACKWARD from the member
          nearer the output to the member nearer the input while both step back (backprop);
          then they slide down the loss surface along the real GD path; parameter update
  RAP     SHINO's training arena: learning-rate leaps / tiny steps, epochs, overfitting
  BRIDGE  dawn on the loss landscape, quiet reflection, reunion at the minimum
  FINAL   breakdown -> drop -> pass again -> slide to the minimum -> joy -> chant -> heart

All times derive from alignment.json / beats.json / events.json.
"""
import json
import sys
from pathlib import Path

SONG = Path(sys.argv[1] if len(sys.argv) > 1 else "songs/01-backpropagation")
AL = {l["line_id"]: l for l in json.loads((SONG / "alignment.json").read_text())["lines"]}
BT = json.loads((SONG / "beats.json").read_text())
BEATS, DUR = BT["beats"], BT["duration"]
BL = 60 / BT["bpm"]
PI = 3.14159265


def L(i): return AL[i]["start"]
def LE(i): return AL[i]["end"]
def B(t): return min(BEATS, key=lambda b: abs(b - t))
def r(x): return round(x, 3)


MOODS = {
    "intro": dict(skyTop="#03030c", skyHorizon="#1a1240", glow="#5f7bff", glowAmt=0.15, fog="#0a0820", fogDensity=0.03, key=1.3, hemi=0.7, rim=1.2, rimA="#6f8bff", rimB="#5fe3ff", gridAmt=0.45, particles=0.5, bloom=0.9, netAmt=0.35, beatAmt=0.2),
    "verse": dict(skyTop="#05061a", skyHorizon="#2a1a5e", glow="#5fe3ff", glowAmt=0.3, fog="#0f0b28", fogDensity=0.02, key=2.3, hemi=1.25, rim=1.4, rimA="#ff6fb0", rimB="#5fe3ff", gridAmt=1.0, particles=1.0, bloom=0.8, netAmt=1.0, beatAmt=0.5),
    "error": dict(skyTop="#14020a", skyHorizon="#5a0a28", glow="#ff3355", glowAmt=0.5, fog="#1a0610", fogDensity=0.025, key=2.0, hemi=1.0, rim=2.2, rimA="#ff3355", rimB="#ff7799", gridAmt=0.7, particles=0.6, bloom=0.9, netAmt=0.7, beatAmt=0.4),
    "pre": dict(skyTop="#07041a", skyHorizon="#3a1450", glow="#ff4f9a", glowAmt=0.35, fog="#140a2a", fogDensity=0.022, key=1.9, hemi=1.0, rim=1.7, rimA="#ff4f9a", rimB="#8a6bff", gridAmt=0.8, particles=0.8, bloom=0.85, netAmt=0.8, beatAmt=0.45),
    "pause": dict(skyTop="#020208", skyHorizon="#0c0820", glow="#ff4f9a", glowAmt=0.06, fog="#050410", fogDensity=0.04, key=1.1, hemi=0.55, rim=1.5, rimA="#ff4f9a", rimB="#6f8bff", gridAmt=0.12, particles=0.25, bloom=1.0, netAmt=0.22, beatAmt=0.0),
    "chorus": dict(skyTop="#0a0524", skyHorizon="#5a1f7a", glow="#ff4f9a", glowAmt=0.5, fog="#1a0c30", fogDensity=0.016, key=2.6, hemi=1.4, rim=2.0, rimA="#ff4f9a", rimB="#5fe3ff", gridAmt=1.3, particles=1.3, bloom=0.95, netAmt=1.1, beatAmt=0.9),
    "valley": dict(skyTop="#070a26", skyHorizon="#2b2a7a", glow="#ffc864", glowAmt=0.4, fog="#120f30", fogDensity=0.010, key=2.4, hemi=1.3, rim=1.6, rimA="#ffc864", rimB="#5fe3ff", gridAmt=0.0, particles=1.0, bloom=0.85, netAmt=1.0, beatAmt=0.7),
    "rap": dict(skyTop="#04081a", skyHorizon="#10345a", glow="#5fe3ff", glowAmt=0.4, fog="#08122a", fogDensity=0.02, key=2.4, hemi=1.2, rim=1.8, rimA="#5fe3ff", rimB="#9b85ff", gridAmt=1.2, particles=0.9, bloom=0.85, netAmt=0.55, beatAmt=1.0),
    "bridge": dict(skyTop="#1a1040", skyHorizon="#ff8fb0", glow="#ffc8a0", glowAmt=0.6, fog="#2a1a40", fogDensity=0.011, key=2.0, hemi=1.5, rim=1.3, rimA="#ffb0c8", rimB="#ffd8a0", gridAmt=0.0, particles=0.8, bloom=0.9, netAmt=0.6, beatAmt=0.2),
    "breakdown": dict(skyTop="#05030f", skyHorizon="#200c36", glow="#ff4f9a", glowAmt=0.2, fog="#0a0618", fogDensity=0.03, key=1.4, hemi=0.6, rim=2.2, rimA="#ff4f9a", rimB="#5fe3ff", gridAmt=0.4, particles=0.5, bloom=1.0, netAmt=0.45, beatAmt=0.3),
    "final": dict(skyTop="#0c0626", skyHorizon="#6a2a7a", glow="#ffc864", glowAmt=0.6, fog="#1c0e32", fogDensity=0.015, key=2.7, hemi=1.45, rim=2.1, rimA="#ff4f9a", rimB="#ffc864", gridAmt=1.4, particles=1.4, bloom=1.0, netAmt=1.15, beatAmt=1.0),
    "white": dict(skyTop="#f3f1f9", skyHorizon="#ffffff", glow="#ffd6ea", glowAmt=0.12, fog="#f2eff7", fogDensity=0.03, key=3.0, hemi=2.6, rim=1.1, rimA="#ffc4dd", rimB="#c4e8ff", gridAmt=0.0, particles=0.25, bloom=0.3, netAmt=0.0, beatAmt=0.3),
    "pink": dict(skyTop="#f98dbd", skyHorizon="#ffe4f1", glow="#ffffff", glowAmt=0.3, fog="#ffc6de", fogDensity=0.011, key=2.6, hemi=2.1, rim=1.4, rimA="#ffffff", rimB="#ff7ab8", gridAmt=0.0, particles=1.0, bloom=0.55, netAmt=0.9, beatAmt=0.7),
    "black": dict(skyTop="#000000", skyHorizon="#05040b", glow="#ff4f9a", glowAmt=0.04, fog="#000000", fogDensity=0.06, key=1.7, hemi=0.35, rim=2.6, rimA="#ff4f9a", rimB="#a0c8ff", gridAmt=0.05, particles=0.3, bloom=1.0, netAmt=0.0, beatAmt=0.2),
    "holo": dict(skyTop="#020a18", skyHorizon="#06304a", glow="#5fe3ff", glowAmt=0.5, fog="#031424", fogDensity=0.03, key=2.4, hemi=1.1, rim=1.8, rimA="#5fe3ff", rimB="#9b85ff", gridAmt=1.6, particles=0.6, bloom=0.8, netAmt=0.6, beatAmt=1.0),
    "classroom": dict(skyTop="#9cc6f2", skyHorizon="#fff3e2", glow="#ffe8c0", glowAmt=0.25, fog="#f1e8da", fogDensity=0.016, key=2.8, hemi=2.3, rim=1.1, rimA="#ffe3c0", rimB="#cfe6ff", gridAmt=0.0, particles=0.3, bloom=0.35, netAmt=0.0, beatAmt=0.3),
    "garden": dict(skyTop="#79a6e6", skyHorizon="#ffd9ad", glow="#ffb070", glowAmt=0.5, fog="#f4dcc0", fogDensity=0.011, key=2.9, hemi=2.0, rim=1.8, rimA="#ffc890", rimB="#ffe0f0", gridAmt=0.0, particles=0.6, bloom=0.5, netAmt=0.0, beatAmt=0.5),
    "end": dict(skyTop="#05030f", skyHorizon="#2a1238", glow="#ffc864", glowAmt=0.35, fog="#0a0614", fogDensity=0.02, key=1.9, hemi=0.9, rim=2.0, rimA="#ff8fc0", rimB="#ffc864", gridAmt=0.6, particles=0.7, bloom=1.0, netAmt=1.0, beatAmt=0.0),
}
moods, shots, inserts, tags, science, gd, flashes, fades, rings, letterbox, holos, orbs, whips, spectacle = ([] for _ in range(14))
singers = {}


def mood(t, name, fade=0.6): moods.append({"t": r(t), "fade": fade, "name": name, **MOODS[name]})


def cam(target, az=0, el=5, dist=4, fov=35, to=None, p=None, **kw):
    c = {"target": target, "az": az, "el": el, "dist": dist, "fov": fov, **kw}
    if to: c["to"] = to
    if p: c["p"] = p
    return c


def CU(who, az=12, el=2, dist=0.7, fov=30, **kw): return cam(f"{who}:face", az, el, dist, fov, **{"shake": 0.25, **kw})
def MCU(who, az=15, el=4, dist=1.1, fov=32, **kw): return cam(f"{who}:head", az, el, dist, fov, **{"offset": [0, -0.12, 0], "shake": 0.3, **kw})
def MED(who, az=20, el=5, dist=1.9, fov=33, **kw): return cam(f"{who}:chest", az, el, dist, fov, **{"shake": 0.4, **kw})
def FULL(who, az=20, el=6, dist=3.7, fov=35, **kw): return cam(f"{who}:full", az, el, dist, fov, **{"shake": 0.45, **kw})
def WIDE(target="group:1.1", az=0, el=10, dist=8.5, fov=40, **kw): return cam(target, az, el, dist, fov, **{"shake": 0.5, **kw})
def TWO(az=90, el=4, dist=3.2, fov=36, **kw): return cam("group:1.25", az, el, dist, fov, **{"shake": 0.35, **kw})
def TEACH(who):  # idol on the left third, board on the right (portrait: idol low, board on top)
    return cam(f"{who}:chest", 8, 4, 2.7, 34, offset=[0.95, 0.12, 0], shake=0.2, to={"az": -4}, p={"offset": [0, 0.75, 0], "dist": 3.0, "fov": 52})


def shot(t0, t1, zone, c, sub="bl", **kw): shots.append({"t0": r(t0), "t1": r(t1), "zone": zone, "cam": c, "sub": sub, **kw})
def tag(t0, t1, en, ko, color="cyan", formula=None): tags.append({"t0": r(t0), "t1": r(t1), "en": en, "ko": ko, "color": color, **({"formula": formula} if formula else {})})
def sci(t0, t1, typ, **kw): science.append({"t0": r(t0), "t1": r(t1), "type": typ, **kw})
def insert(t0, t1, panel, **kw): inserts.append({"t0": r(t0), "t1": r(t1), "panel": panel, **kw})
def sing(lines, who):
    for i in ([lines] if isinstance(lines, int) else lines): singers[str(i)] = who if isinstance(who, list) else [who]


CHO = {"hana": [], "shino": []}
def mv(who, t0, t1, move, **kw):
    for w in ([who] if isinstance(who, str) else who): CHO[w].append({"t0": r(t0), "t1": r(t1), "move": move, **kw})
def both(t0, t1, move, **kw): mv(["hana", "shino"], t0, t1, move, **kw)
def pair(t0, t1, move, kh=None, ks=None, **kw):
    """hana normal, shino mirrored (symmetric group look)."""
    mv("hana", t0, t1, move, **{**kw, **(kh or {})})
    mv("shino", t0, t1, move, mirror=True, **{"delay": 0.06, **kw, **(ks or {})})


OUT_NODE = [0, 4.6, 1.5]
IN_NODE = [0, 4.2, -12]
V = "valley"

# ====================== INTRO ======================
mood(0, "intro", 0.1)
fades.append({"t0": -0.45, "t1": 0.35, "dir": "in"})  # frame 0 is already a composed image (the lone signal)
# OPENING IMAGE: one glowing signal alone in the void. "Forward" -> it races forward (cyan);
# "backward" -> it snaps back (magenta). The motif is introduced before anything else.
SIG_A, SIG_B = [-0.9, 1.75, 4.6], [0.9, 1.75, 4.6]
orbs.append({"t0": 0.0, "t1": L(0) + 0.1, "from": SIG_A, "to": SIG_A, "arc": 0, "color": "cyan", "size": 0.45})
orbs.append({"t0": L(0) + 0.1, "t1": L(0) + 0.9, "from": SIG_A, "to": SIG_B, "arc": 0.15, "color": "cyan", "size": 0.45})
orbs.append({"t0": L(0) + 0.9, "t1": L(0) + 1.5, "from": SIG_B, "to": SIG_A, "arc": -0.1, "color": "magenta", "size": 0.45})
orbs.append({"t0": L(0) + 1.5, "t1": 3.2, "from": SIG_A, "to": [-0.7, 1.2, 2.9], "arc": 0.2, "color": "magenta", "size": 0.45})
shot(0, 3.2, "city", cam([0, 1.75, 4.6], az=0, el=4, dist=2.1, fov=30, to={"dist": 1.7}, shake=0.05))
title = {"t0": 3.0, "t1": 5.75}
titles = []  # extra title cards (end card)
mv("hana", 0, 5.8, "freeze", pose="curl", at=[-0.7, 2.6], yaw=0.25)
mv("hana", 5.8, L(2), "freeze", pose="wake", face=[[0, "thoughtful"], [1.6, "curious"]])
mv("shino", 0, 10.9, "freeze", pose="curl", at=[0.7, 2.6], yaw=-0.25)
shot(3.2, 5.8, "city", WIDE("group:0.6", az=10, el=55, dist=12, fov=36, to={"el": 18, "dist": 6.0, "az": -6}))
shot(5.8, L(2), "city", cam("hana:eyes", az=-15, el=2, dist=0.8, fov=28, offset=[0, -0.05, 0], roll=-5, to={"dist": 0.68, "roll": 0}, shake=0.1))
mv("hana", L(2), 10.9, "reach", target=[-2.0, 4.0, 7.0], face="amazed")
shot(L(2), 10.9, "city", MED("hana", az=-70, el=-6, to={"az": 25, "dist": 2.4}))
sci(L(2), 10.9, "backward")
mood(10.9, "pause", 0.2)
mv("shino", 10.9, 11.75, "freeze", pose="hold", face="curious")
mv("hana", 10.9, 11.75, "freeze", pose="hold", face="curious")
shot(10.9, 11.75, "city", cam("shino:eyes", az=6, el=2, dist=0.42, fov=22, to={"dist": 0.36}, shake=0.1))
# DROP 11.75: lighting reveal. Both hit a sharp pose ON the downbeat while the black stage gives way to the
# neon network; the forward pulse lights the layers in order; one floor shockwave; fast push-in.
mood(11.75, "verse", 0.35)
flashes.append({"t": 11.75, "color": "#c9f6ff", "amt": 0.22, "decay": 10})
rings.append({"t0": 11.75, "t1": 14.5})
sci(11.75, 13.6, "forward")
pair(11.75, B(11.75) + 2 * BL, "freeze", pose="hit", kh={"face": "determined"}, ks={"face": "cool"})
pair(B(11.75) + 2 * BL, 15.5, "groove8", kh={"face": "excited"}, ks={"face": "smile"})
shot(11.75, 13.65, "city", WIDE("group:1.2", az=-25, el=3, dist=12, fov=40, to={"dist": 5.5, "az": 10}))
shot(13.65, 15.5, "city", FULL("shino", az=60, el=-8, dist=3.4, roll=5, to={"az": -20, "roll": -3}))

# ====================== VERSE: forward journey ======================
sing([3, 5, 7, 8, 9, 10], "hana"); sing([4, 6], "shino")
mv("hana", 15.5, LE(3) + 0.2, "reach", at=[-0.9, -10.3], yaw=PI, target=[-3.1, 2.4, -12], face="amazed")
mv("shino", 15.5, LE(3) + 0.2, "groove8", at=[0.9, -9.6], yaw=PI * 0.85, look="hana", groove=0.4, amp=0.5, face="warm")
shot(15.5, LE(3) + 0.2, "city", cam("hana:head", az=150, el=14, dist=1.7, fov=38, offset=[0, 0.35, 0], to={"az": 168, "dist": 1.4}))
tag(L(3), LE(3) + 0.3, "NEURON", "뉴런", "cyan", "one unit: weighted sum + activation")
# SHINO teaches the neuron
mv("shino", LE(3) + 0.2, LE(3) + 0.8, "eureka", yaw=0)
mv("shino", LE(3) + 0.8, L(5), "teach", face="proud")
mv("hana", LE(3) + 0.2, LE(3) + 1.6, "curious", yaw=0, look="shino")
mv("hana", LE(3) + 1.6, L(5), "groove8", look="shino", amp=0.45, groove=0.5, face=[[0, "curious"], [1.2, "aha"], [2.0, "smile"]])
insert(LE(3) + 0.25, L(5) - 0.05, "neuron")
shot(LE(3) + 0.2, L(5), "city", TEACH("shino"), sub="br")
tag(L(4), L(5), "WEIGHTS & BIAS", "가중치와 편향", "cyan", "z = Σ wᵢ·xᵢ + b")
# activation: lights wake up, low crane
sci(L(5), L(7) + 1.8, "forward")
pair(L(5), L(6), "groove8", kh={"face": "excited"}, ks={"face": "smile"})
shot(L(5), L(6), "city", WIDE("group:2.6", az=10, el=-10, dist=6.0, fov=48, to={"el": 18, "dist": 7.5, "az": -15}))
tag(L(5), L(6), "ACTIVATION", "활성화", "cyan", "a = tanh(z)")
# layer by layer: wander forward between the pillars
mv("hana", L(6), L(7), "goto", to=[[-1.8, -8.0], [0.2, -6.0], [-0.7, -4.6]], endYaw=0, face="curious")
mv("shino", L(6), L(7), "goto", to=[[1.9, -7.4], [0.5, -5.6], [0.8, -4.2]], endYaw=0, look="hana", face="warm")
shot(L(6), L(7), "city", cam("group:1.1", az=95, el=8, dist=5.5, fov=40, to={"az": 55}, shake=0.4))
# forward propagation: march toward a STATIC camera (visible travel)
both(L(7), LE(7) + 0.25, "walk", stride=0.48, yaw=0, face="determined")
shot(L(7), L(8), "city", cam([0, 1.1, -3.2], az=0, el=4, dist=7.5, fov=40, to={"dist": 6.6}, shake=0.3))
tag(L(7), L(8) + 0.3, "FORWARD PASS", "순전파", "cyan", "input → hidden → output")
# offer the answer at the output gate
mv("hana", LE(7) + 0.25, L(9), "reach", target=OUT_NODE, face="excited")
mv("shino", LE(7) + 0.25, L(9), "sing4", look="hana", face="warm")
mid8 = B((L(8) + LE(8)) / 2)
shot(L(8), mid8, "city", cam("hana:full", az=180, el=-14, dist=3.2, fov=44, offset=[0, 1.2, 0], to={"az": 160, "el": -20}))
shot(mid8, L(9), "city", MCU("hana", az=20, el=12, to={"az": 5}))
# ERROR: the answer is wrong
mood(L(9) - 0.05, "error", 0.15)
mv("hana", L(9), L(9) + 0.45, "stumble", face="surprised")
mv("hana", L(9) + 0.45, L(9) + 1.5, "wobble")
mv("shino", L(9), L(10), "goto", to=[[-0.1, -2.6]], endYaw=-PI / 2, look="hana", face="worried")
shot(L(9), B(L(9)) + 2 * BL, "city", CU("hana", az=25, dist=0.75, to={"dist": 0.6}))
shot(B(L(9)) + 2 * BL, L(10) - 0.2, "city", TWO(az=-60, dist=3.4, to={"az": -85}))
tag(L(9), LE(10), "LOSS FUNCTION", "손실 함수", "magenta", "L = (ŷ − y)²")
mv("shino", L(10) - 0.2, L(11), "teach", yaw=0, face="soft")
mv("hana", L(10) - 0.2, L(10) + 1.0, "flustered", yaw=0.3, face=[[0, "worried"], [0.6, "flustered"]])
mv("hana", L(10) + 1.0, L(11), "think", look="shino")
insert(L(10) - 0.15, L(11) - 0.05, "pred")
shot(L(10) - 0.2, L(11), "city", TEACH("shino"), sub="br")

# ====================== PRE-CHORUS: look back ======================
sing([11, 12, 13, 14], "hana")
mood(L(11), "pre", 1.0)
mv("hana", L(11), L(12), "think", chin=True, yaw=PI / 2, look="shino", face=[[0, "worried"], [1.2, "thoughtful"]])
mv("shino", L(11), L(12), "goto", to=[[0.15, -2.2]], endYaw=-PI / 2, face=False, look="hana", expr={"relaxed": 0.4})
shot(L(11), L(12), "city", TWO(az=0, el=3, dist=2.6, fov=34, to={"dist": 2.1}))
both(L(12), L(13), "goto", to=[[-0.4, -4.4]], endYaw=PI, face="thoughtful")
CHO["shino"][-1]["to"] = [[0.6, -4.0]]
shot(L(12), L(13), "city", cam("group:1.5", az=8, el=24, dist=4.0, fov=44, to={"el": 12, "dist": 5.5}, shake=0.3), lookAway=["hana", "shino"])
sci(L(12), L(13), "dim", amt=0.6)
mv("hana", L(13), L(13) + 0.6, "eureka", yaw=0)
mv("hana", L(13) + 0.6, 43.7, "teach", face="excited")
mv("shino", L(13), 43.7, "groove8", yaw=0, look="hana", amp=0.4, groove=0.4, face=[[0, "amazed"], [1.5, "warm"]])
insert(L(13) - 0.1, 43.75, "chain")
shot(L(13), 43.7, "city", TEACH("hana"), sub="br")
tag(L(13), 43.7, "CHAIN RULE", "연쇄 법칙", "magenta", "∂L/∂w = ∂L/∂ŷ · ∂ŷ/∂h · ∂h/∂w")
# PAUSE: the band stops — HANA holds the gradient
mood(43.7, "pause", 0.15)
# one flattering beauty close-up held through the silence (no orbit), then the pickup: glance to partner
mv("hana", 43.7, 44.85, "freeze", pose="hold", face="amazed")
mv("hana", 44.85, 45.45, "freeze", pose="hold", look="shino", face="warm")
mv("shino", 43.7, 45.45, "freeze", pose="hold", look="hana", face="curious")
orbs.append({"t0": 43.75, "t1": 45.45, "who": "hana"})
shot(43.7, 44.85, "city", CU("hana", az=22, el=3, dist=0.85, fov=26, to={"dist": 0.74}, shake=0.08))
shot(44.85, 45.45, "city", TWO(az=18, el=5, dist=2.2, fov=30, to={"dist": 2.0}, shake=0.1))
tag(43.75, 45.45, "GRADIENT", "기울기", "magenta", "∂L/∂w : which way, how much")
sci(43.7, 45.45, "dim", amt=0.25)


# ====================== CHORUS helper: pass the gradient backward ======================
def backprop_pass(t0, front, back, epoch_note, cam_variant):
    """front member (near output) catches the gradient from the output node, both step back,
    front passes it BACKWARD to the back member, who releases it into the earlier layers."""
    s = B(t0)
    fpos = [-0.45, 3.1] if front == "hana" else [0.45, 3.1]
    bpos = [0.6, 1.3] if front == "hana" else [-0.6, 1.3]
    mvname = "backwave8" if cam_variant == 1 else "backprop8"
    fc = {"hana": "excited", "shino": "cool"} if cam_variant != 1 else {"hana": "excited", "shino": "playful"}
    mv(front, t0, s + 8 * BL, mvname, at=fpos, yaw=0, scale=1.3, face=[[0, "determined"], [2 * BL, fc[front]]])
    mv(back, t0, s + 8 * BL, mvname, at=bpos, yaw=0, scale=1.3, delay=1, mirror=True, face=[[0, fc[back]], [3.6 * BL, "determined"], [5.6 * BL, fc[back]]])
    orbs.append({"t0": r(s - 0.3), "t1": r(s + 0.35), "from": OUT_NODE, "to": front, "arc": 0.3})
    orbs.append({"t0": r(s + 0.35), "t1": r(s + 2 * BL), "who": front})
    orbs.append({"t0": r(s + 2 * BL), "t1": r(s + 3.6 * BL), "from": front, "to": back, "arc": 0.9})
    orbs.append({"t0": r(s + 3.6 * BL), "t1": r(s + 5.5 * BL), "who": back})
    orbs.append({"t0": r(s + 5.5 * BL), "t1": r(s + 7.5 * BL), "from": back, "to": IN_NODE, "arc": 1.2})
    sci(s, s + 8 * BL, "backward")
    rings.append({"t0": r(s), "t1": r(s + 3)})
    if cam_variant == 0:  # one uninterrupted diagonal master for the complete hook (bible §27/§28)
        shot(t0, s + 8 * BL, "city", cam([0, 1.05, 1.5], az=34, el=8, dist=6.8, fov=40, to={"az": 28, "dist": 6.4}, shake=0.2))
    elif cam_variant == 1:  # diagonal master, then a medium two-shot that holds sender, receiver and orb
        shot(t0, s + 2 * BL, "city", cam([0, 1.05, 1.5], az=-34, el=9, dist=6.6, fov=40, to={"az": -30}, shake=0.2))
        shot(s + 2 * BL, s + 8 * BL, "city", cam("group:1.45", az=-36, el=12, dist=2.7, fov=34, to={"az": -30, "dist": 2.5}, shake=0.2))  # waist-up hand-off
    else:
        shot(t0, s + 4 * BL, "city", cam([0, 1.1, 1.6], az=30, el=4, dist=7.0, fov=40, to={"az": -20}, shake=0.4))
        shot(s + 4 * BL, s + 8 * BL, "city", cam([0, 1.4, 0.4], az=110, el=14, dist=6.5, fov=42, to={"az": 70}))
    tag(s, s + 8 * BL, "BACKWARD PASS", "역전파", "magenta", "gradient flows output → input" + epoch_note)
    return s + 8 * BL


# ====================== CHORUS 1 ======================
mood(45.45, "chorus", 0.25)
flashes.append({"t": 45.45, "color": "#ffd0e8", "amt": 0.28, "decay": 9})
sing(15, "hana"); sing(16, "shino"); sing(17, ["hana", "shino"]); sing(18, "hana")
sing(19, "shino"); sing(20, "hana"); sing([21, 22], ["hana", "shino"])
tEnd = backprop_pass(45.45, "hana", "shino", "", 0)
# call & response on 'direction': SHINO points the way back, HANA answers
# shared discovery (bible §30): SHINO points toward the earlier layers, HANA's eyes follow, she realizes, they smile
DIR_TGT = [-4.2, 2.8, 2.2]  # side-forward: reachable with a torso turn, no shoulder clamping
mv("shino", tEnd, LE(16) + 0.3, "point", target=DIR_TGT, lookAt=DIR_TGT, face="proud")
mv("hana", tEnd, tEnd + 1.0, "groove8", amp=0.35, groove=0.3, lookAt=DIR_TGT, face="curious")
mv("hana", tEnd + 1.0, tEnd + 2.0, "eureka", lookAt=DIR_TGT)
mv("hana", tEnd + 2.0, LE(16) + 0.3, "groove8", amp=0.5, look="shino", face="laugh")
shot(tEnd, LE(16) + 0.3, "city", cam("group:1.35", az=-28, el=5, dist=3.0, fov=34, to={"az": -18}, shake=0.15))
whips.append(r(L(17) - 0.05))
# DOWN DOWN GRADIENT DESCENT: slide down the loss surface along the real GD path
gd0 = L(17) - 0.05
slide_end = B(L(18) + 2.6)
mv("hana", LE(16) + 0.3, gd0, "groove8", amp=0.6)
mv("shino", LE(16) + 0.3, gd0, "groove8", amp=0.6, mirror=True)
pk = gd0 + 2 * BL  # peek (look down, hesitate) then slide
mv("hana", gd0, pk, "peek", ground=V, k0=0, lane=-0.75)
mv("shino", gd0, pk, "peek", ground=V, k0=0, lane=0.75, flip=True)
mv("hana", pk, slide_end, "slide", ground=V, k0=0, k1=9, lane=-0.75, endYaw=0.4)
mv("shino", pk, slide_end, "slide", ground=V, k0=0, k1=9, lane=0.75, endYaw=-0.4, flip=True)
gd.append({"t0": r(pk), "t1": r(slide_end), "k0": 0, "k1": 9, "mode": "slide"})
mood(gd0, "valley", 0.2)
shot(gd0, pk, V, cam("group:0.9", az=-140, el=20, dist=6.0, fov=40, rel=False, to={"az": -128}, shake=0.15))
shot(pk, pk + 3.4, V, cam([-6.0, -8.0, -67.0], az=-140, el=44, dist=13, fov=42, to={"az": -128, "dist": 11.5}, shake=0.25))
shot(pk + 3.4, slide_end, V, cam("hana:full", az=60, el=24, dist=4.8, fov=40, to={"az": 35, "dist": 4.3}, shake=0.3))
tag(gd0, LE(17) + 0.3, "GRADIENT DESCENT", "경사 하강법", "gold", "slide downhill along −∇L")
tag(L(18), LE(18), "LOSS ↓", "손실 감소", "gold", "every step: smaller loss")
mv("hana", slide_end, slide_end + 0.7, "wobble", ground=V)
mv("hana", slide_end + 0.7, L(19) - 0.1, "recover", ground=V, look="shino")  # cute recovery replaces the fist pump
mv("shino", slide_end, slide_end + 0.9, "react", ground=V, look="hana", face=[[0, "surprised"], [0.5, "worried"]])
mv("shino", slide_end + 0.9, L(19) - 0.1, "victory4", ground=V, mirror=True, look="hana", face=[[0, "laugh"], [1.2, "warm"]])
shot(slide_end, L(19) - 0.1, V, TWO(az=180, el=10, dist=3.6, fov=38, to={"az": 150}))
mood(L(19) - 0.1, "chorus", 0.2)
tEnd = backprop_pass(L(19) - 0.1, "shino", "hana", "  (epoch 2)", 1)
# UPDATE: reverse sequential wave across the members
mv("shino", tEnd, LE(20) + 0.5, "wave8", yaw=0, look=None, face="smile")
mv("hana", tEnd, LE(20) + 0.5, "wave8", yaw=0, delay=1, face="excited")
sci(L(20), LE(20), "update")
shot(tEnd, LE(20) + 0.5, "city", cam("group:1.4", az=-20, el=7, dist=4.8, fov=38, to={"az": 10, "dist": 4.4}, shake=0.2))
tag(L(20), LE(20) + 0.5, "UPDATE", "파라미터 업데이트", "gold", "w ← w − η·∂L/∂w  (after backprop)")
# going backward to move forward: back 4 beats, forward 4 beats (static side camera)
gb = B(L(21))
# back-to-back convergence (bible §29): facing outward, both step BACK toward the centre, glance over the
# shoulder, turn to each other with a surprised smile, finish in mirrored open palms (safe gap, no contact)
mv("hana", LE(20) + 0.5, gb, "groove8", at=[-1.75, 1.0], yaw=-PI / 2, amp=0.45)
mv("shino", LE(20) + 0.5, gb, "groove8", at=[1.75, 1.0], yaw=PI / 2, amp=0.45, mirror=True)
both(gb, gb + 4 * BL, "backwalk", stride=0.32)
mv("hana", gb + 4 * BL, gb + 5 * BL, "lookback", face=[[0, "curious"], [0.3, "surprised"]])
mv("shino", gb + 4 * BL, gb + 5 * BL, "lookback", face=[[0, "curious"], [0.35, "surprised"]])
mv("hana", gb + 5 * BL, L(22), "freeze", pose="palm", yaw=PI / 2, side="R", look="shino", face=[[0, "surprised"], [0.55, "shy"]])
mv("shino", gb + 5 * BL, L(22), "freeze", pose="palm", yaw=-PI / 2, side="L", look="hana", face=[[0, "surprised"], [0.45, "laugh"], [1.3, "warm"]])
shot(LE(20) + 0.5, gb + 4.6 * BL, "city", cam([0, 1.1, 1.0], az=22, el=10, dist=6.6, fov=40, to={"az": 16}, shake=0.15))
shot(gb + 4.6 * BL, L(22), "city", cam("group:1.3", az=0, el=4, dist=2.6, fov=34, to={"dist": 2.4}, shake=0.12))
sci(gb, gb + 2.2, "backward"); sci(gb + 4 * BL, L(22) + 0.8, "forward")
# reborn: spin + victory
both(L(22), L(22) + 2 * BL, "spin", yaw=0)
pair(L(22) + 2 * BL, 73.8, "victory4", kh={"face": "excited"}, ks={"face": "laugh"})
shot(L(22), 73.8, "city", cam("group:1.3", az=-25, el=16, dist=5.6, fov=40, to={"az": 30, "el": 26, "dist": 6.4}))
mood(73.8, "pause", 0.15)
mv("hana", 73.8, 75.35, "freeze", pose="heart", yaw=0.6, look="shino", face="warm")
mv("shino", 73.8, 75.35, "freeze", pose="reachUp", yaw=-0.3, face=[[0, "cool"], [0.5, "playful"]])
shot(73.8, 75.35, "city", cam("group:1.3", az=8, el=4, dist=2.0, fov=30, to={"dist": 1.85}, shake=0.08))

# ====================== RAP: SHINO's training arena ======================
sing(list(range(23, 31)), "shino")
mood(75.35, "rap", 0.2)
flashes.append({"t": 75.35, "color": "#bff4ff", "amt": 0.4, "decay": 12})
mv("shino", 75.35, L(24), "teach", at=[0.4, 1.0], yaw=0, face="cool")
mv("hana", 75.35, L(24), "groove8", at=[-1.2, 0.4], yaw=0.3, look="shino", amp=0.5, face="curious")
insert(75.4, L(24) - 0.05, "lr")
shot(75.35, L(24), "city", TEACH("shino"), sub="br")
tag(L(23), LE(23) + 0.3, "LEARNING RATE", "학습률", "gold", "η = size of each update step")
# too fast: SHINO overshoots with giant leaps; HANA reacts
mv("shino", L(24), L(25), "leap", at=[1.6, -1.6], yaw=-PI / 2, stride=1.1, face="excited")
mv("hana", L(24), L(25), "flustered", at=[-1.6, 0.0], yaw=0.5, look="shino", face=[[0, "surprised"], [0.7, "flustered"], [1.5, "laugh"]])
shot(L(24), L(25), "city", cam([-0.8, 1.0, -1.0], az=0, el=6, dist=7.0, fov=44, to={"az": 10}, shake=0.4))
tag(L(24), LE(24) + 0.2, "TOO LARGE η", "학습률이 너무 큼", "magenta", "steps overshoot the minimum")
# too slow: both tiptoe
mv("shino", L(25), L(26), "tiptoe", yaw=0, face="pout")
mv("hana", L(25), L(26), "tiptoe", yaw=0, face=[[0, "pout"], [1.2, "shy"]])
shot(L(25), L(26), "city", TWO(az=-10, el=3, dist=4.2, fov=36, to={"dist": 3.4}))
tag(L(25), LE(25) + 0.2, "TOO SMALL η", "학습률이 너무 작음", "cyan", "tiny steps, slow progress")
# epochs: face each other, mirrored groove, fast orbit
e0 = L(26)
mv("hana", L(26), L(27), "groove8", yaw=PI / 2, look="shino", face="warm")
mv("shino", L(26), L(27), "groove8", yaw=-PI / 2, mirror=True, look="hana", face="playful")
sci(e0, e0 + 0.55, "forward"); sci(e0 + 0.55, e0 + 1.1, "backward"); sci(e0 + 1.1, e0 + 1.6, "update")
shot(L(26), L(27), "city", TWO(az=0, el=10, dist=4.0, fov=40, to={"az": 180}))
tag(L(26), LE(26) + 0.2, "EPOCH", "에포크", "cyan", "one full pass over the training data")
mv("shino", L(27), L(30), "teach", yaw=0, face="smile")
mv("hana", L(27), L(28), "groove8", yaw=0.3, look="shino", amp=0.4, groove=0.4)
mv("hana", L(28), L(29), "confused", look="shino")
mv("hana", L(29), L(30), "curious", look="shino", face=[[0, "thoughtful"], [0.9, "aha"]])
insert(L(27) - 0.1, LE(29) + 0.1, "overfit")
shot(L(27), L(30), "city", TEACH("shino"), sub="br")
tag(L(28), LE(28) + 0.2, "OVERFITTING", "과적합", "magenta", "memorizes training noise")
mv("hana", L(30), L(30) + 1.2, "amazed", yaw=0)
mv("hana", L(30) + 1.2, L(31), "victory4", yaw=0, face="excited")
mv("shino", L(30), L(31), "victory4", yaw=0, mirror=True, delay=0.06, face="proud")
holos.append({"id": "tv", "pos": [0, 3.4, -2.5], "rotY": 0, "width": 4.8, "track": [{"t0": r(L(30) - 0.2), "t1": r(L(31) + 0.3), "panel": "trainval"}]})
shot(L(30), L(31), "city", WIDE("group:2.2", az=20, el=-6, dist=7.0, fov=44, to={"az": -10, "el": 8}))
tag(L(30), LE(30), "GENERALIZATION", "일반화", "gold", "works on unseen data")

# ====================== BRIDGE: dawn on the loss landscape ======================
sing(31, "hana"); sing(32, "shino"); sing(33, "hana"); sing(34, ["hana", "shino"])
mood(L(31), "bridge", 1.5)
letterbox.append({"t0": r(L(31)), "t1": 104.6})
whips.append(r(L(31)))
mv("hana", L(31), L(32), "goto", ground=V, at=[-5.6, -67.0], yaw=2.0, to=[[-4.2, -68.2], [-3.0, -69.2]], stride=0.34, face="thoughtful")
mv("shino", L(31), (L(32) + L(33)) / 2, "freeze", ground=V, pose="wake", at=[-0.6, -70.6], yaw=-2.2, face=[[0, "worried"], [1.5, "thoughtful"]])
# silhouette walk against the dawn glow, then a soft side track
shot(L(31), (L(31) + L(32)) / 2, V, cam("hana:full", az=-35, el=-4, dist=3.6, fov=36, offset=[0, 0.3, 0], to={"az": -10}, shake=0.15, silhouette=True), sub="bc")
shot((L(31) + L(32)) / 2, L(32), V, cam("hana:full", az=60, el=16, dist=4.0, fov=36, to={"az": 85}, shake=0.15), sub="bc")
mv("hana", L(32), L(33), "goto", ground=V, to=[[-1.5, -70.1]], endYaw=1.7, stride=0.32, face="soft")
mv("shino", (L(32) + L(33)) / 2, L(33), "determined", ground=V)
shot(L(32), (L(32) + L(33)) / 2, V, CU("shino", az=-35, el=-6, dist=0.85, to={"az": -15}), sub="bc")
shot((L(32) + L(33)) / 2, L(33), V, cam("group:1.0", az=160, el=20, dist=4.5, fov=38, to={"az": 125}), sub="bc")
gd.append({"t0": r(L(33)), "t1": r(104.9), "k0": 9, "k1": 14})
mv("hana", L(33), L(34), "sway8", ground=V, yaw=1.6, look="shino", face=[[0, "warm"], [1.6, "shy"]])
mv("shino", L(33), L(34), "sway8", ground=V, at=[-0.4, -70.2], yaw=-1.6, mirror=True, delay=0.15, look="hana", face="warm")
shot(L(33), L(34), V, cam([-3, -9, -68], az=-20, el=62, dist=17, fov=42, to={"az": 10}, shake=0.15), sub="bc")
tag(L(33), LE(33), "ERROR → DIRECTION", "오차가 방향이 된다", "gold", "the gradient of the error points the way")
pair(L(34), 103.2, "sway8", ground=V, yaw=0, face="relieved")
pair(103.2, 105.05, "reach", ground=V, yaw=0, target=[-1, 4, -50], face="amazed")
shot(L(34), 105.05, V, cam("group:1.1", az=-35, el=10, dist=3.4, fov=38, to={"az": 35, "dist": 7.5, "el": 28}), sub="bc")

# ====================== FINAL CHORUS ======================
sing(35, ["hana", "shino"]); sing(36, "shino"); sing(37, "hana"); sing(38, ["hana", "shino"])
mood(105.05, "breakdown", 0.2)
mv("hana", 105.05, 108.74, "backprop8", at=[-0.75, 3.2], yaw=PI / 2, scale=0.4, look="shino", face="determined")
mv("shino", 105.05, 108.74, "backprop8", at=[0.75, 3.2], yaw=-PI / 2, scale=0.4, mirror=True, look="hana", face="cool")
t, kk = 105.05, 0
while t < 108.74 - 0.1:
    t2 = min(108.74, t + 2 * BL)
    who = "hana" if kk % 2 == 0 else "shino"
    shot(t, t2, "city", CU(who, az=(-40 if who == "hana" else 40), dist=0.75) if kk % 3 != 2 else TWO(az=0, el=4, dist=2.8))
    t, kk = t2, kk + 1
mood(108.74, "final", 0.2)
flashes.append({"t": 108.74, "color": "#fff0d0", "amt": 0.55, "decay": 9})
tEnd = backprop_pass(108.74, "hana", "shino", "  (epoch 3)", 2)
pair(tEnd, LE(36) + 0.4, "groove8", yaw=0, kh={"face": "laugh"}, ks={"face": "excited"})
shot(tEnd, LE(36) + 0.4, "city", cam("group:1.2", az=-70, el=4, dist=5.0, roll=6, to={"az": 70, "roll": -6}))
whips.append(r(L(37) - 0.1))
s2 = L(37) - 0.1
s2e = LE(37) + 0.6
pk2 = s2 + 1.2
mv("hana", s2, pk2, "peek", ground=V, k0=0, lane=-0.75, face="playful")
mv("shino", s2, pk2, "peek", ground=V, k0=0, lane=0.75, flip=True, face="cool")
mv("hana", pk2, s2e, "slide", ground=V, k0=0, k1=9, lane=-0.75, endYaw=0.5, face="laugh")
mv("shino", pk2, s2e, "slide", ground=V, k0=0, k1=9, lane=0.75, endYaw=-0.5, flip=True, face="excited")
gd.append({"t0": r(pk2), "t1": r(s2e), "k0": 0, "k1": 9, "mode": "slide"})
mood(s2, "valley", 0.2)
shot(s2, pk2, V, cam("group:1.0", az=-150, el=18, dist=4.0, fov=40, to={"az": -170}))
shot(pk2, s2e, V, cam([-6.0, -8.0, -67.0], az=-150, el=30, dist=13, fov=42, to={"az": -160, "dist": 11.5}, shake=0.25))
tag(s2, LE(37), "GRADIENT DESCENT", "경사 하강법", "gold", "near the minimum, steps shrink")
mv("hana", s2e, L(38) + 1.4, "determined", ground=V, keepExpr=True, face=[[0, "determined"], [1.6, "relieved"]])
mv("hana", L(38) + 1.4, L(38) + 1.6, "victory4", ground=V, look="shino", face="excited")
mv("shino", s2e, L(38) + 1.6, "victory4", ground=V, mirror=True, look="hana", face="proud")
pair(L(38) + 1.6, LE(38) + 0.6, "sway8", ground=V, yaw=0, kh={"face": "relieved"}, ks={"face": "warm"})
shot(s2e, L(38) + 1.6, V, CU("hana", az=-10, dist=0.75, to={"dist": 0.9}))
shot(L(38) + 1.6, LE(38) + 0.6, V, cam("group:1.0", az=0, el=10, dist=3, fov=40, to={"dist": 16, "el": 50}))
sci(L(38), LE(38), "update")
tag(L(38), LE(38), "UPDATE", "파라미터 업데이트", "gold", "w ← w − η·∂L/∂w")

# ====================== OUTRO ======================
sing([39, 40, 41, 42], ["hana", "shino"])
whips.append(r(LE(38) + 0.6))
mood(LE(38) + 0.6, "final", 0.3)
t = B(L(39))
pair(LE(38) + 0.6, t, "groove8", yaw=0)
CHO["hana"][-1].update(at=[-0.8, 2.0]); CHO["shino"][-1].update(at=[0.8, 2.0])
k = 0
while t < 130.6:  # weave: one steps back while the other steps forward, then swap
    a, b = ("hana", "shino") if k % 2 == 0 else ("shino", "hana")
    mv(a, t, t + 2 * BL, "backwalk", stride=0.32, look=b, face="playful" if a == "shino" else "laugh")
    mv(b, t, t + 2 * BL, "walk", stride=0.32, look=a, face="warm")
    sci(t, t + 2 * BL, "backward" if k % 2 == 0 else "forward")
    t += 2 * BL
    k += 1
shot(L(39) - 0.5, L(40), "city", cam([0, 1.1, 2.0], az=90, el=8, dist=6.5, fov=40, to={"az": 70}))
shot(L(40), 127.0, "city", TWO(az=-20, el=4, dist=3.6, to={"az": 20}))
shot(127.0, 130.82, "city", cam("group:0.9", az=-30, el=48, dist=6.5, fov=42, to={"az": 60}, shake=0.2))
mood(130.82, "final", 0.2)
flashes.append({"t": 130.82, "color": "#ffd0e8", "amt": 0.25, "decay": 10})
mv("shino", t, 133.6, "wave8", yaw=0)
mv("hana", t, 133.6, "wave8", yaw=0, delay=1)
pair(133.6, 136.35, "victory4", yaw=0, kh={"face": "excited"}, ks={"face": "laugh"})
rings.append({"t0": 130.82, "t1": 133.5})
# CLIMAX PAYOFF: one last backward pass + update, then the whole network settles GOLD (trained) under a hero crane
sci(130.82, 132.6, "backward"); sci(132.6, 133.6, "update"); sci(133.6, DUR + 1, "glow", amt=0.85)
shot(130.82, 133.6, "city", WIDE("group:1.4", az=-60, el=10, dist=6, to={"az": 40}))
shot(133.6, 136.35, "city", cam("group:1.2", az=-8, el=12, dist=5.0, fov=42, to={"el": 42, "dist": 15, "az": 8}, shake=0.15))
mood(136.35, "end", 0.8)
# ENDING: face-to-face heart on the band stop, then the ending fairy (each member to the lens), then the end card
mv("hana", 136.35, 137.75, "freeze", pose="heart", yaw=0.7, look="shino", face="warm")
mv("shino", 136.35, 138.95, "freeze", pose="heart", yaw=-0.7, look="hana", face="warm")
mv("hana", 137.75, DUR + 1, "freeze", pose="heart", yaw=0.15, face=[[0, "warm"], [0.45, "bright"]])
mv("shino", 138.95, DUR + 1, "freeze", pose="heart", yaw=-0.15, face=[[0, "cool"], [0.45, "playful"]])
shot(136.35, 137.75, "city", TWO(az=0, el=4, dist=2.3, fov=34, to={"dist": 2.6}))
shot(137.75, 138.95, "city", CU("hana", az=8, el=3, dist=0.8, fov=27, to={"dist": 0.72}, shake=0.06))
shot(138.95, 139.95, "city", CU("shino", az=-8, el=3, dist=0.8, fov=27, to={"dist": 0.72}, shake=0.06))
shot(139.95, DUR + 1, "city", WIDE("group:1.6", az=0, el=16, dist=7.5, fov=42, to={"dist": 9.5, "el": 22}, shake=0.08))
titles.append({"t0": 140.0, "t1": DUR + 1.3})
fades.append({"t0": DUR - 0.7, "t1": DUR + 0.05, "dir": "out"})

# ---------------- set rotation (multiple MV "sets"; latest direction) ----------------
SETS = [  # (t0, t1, set, anchor [x, z, yaw]) — everything else in the city zone is the neon network stage
    (0.0, 11.75, "black", None),            # whispered intro: black void, spotlight
    (LE(3) + 0.2, L(5), "classroom", [0.0, -10.0, 0.0]),   # SHINO teaches the neuron: floating classroom
    (L(10) - 0.2, L(11), "classroom", [-0.3, -3.2, 0.0]),  # loss function lesson at the chalkboard
    (L(11), L(12), "black", None),          # "틀려버린 답의 끝에서": alone in the dark, thinking
    (L(13) - 0.1, 45.45, "black", None),    # chain rule board + the full instrumental stop
    (45.45, L(17) - 0.05, "stage", [0.0, 0.0, 0.0]),  # chorus 1 on the spectacle stage (steps, arches, pillars)
    (L(19) - 0.1, LE(20) + 0.5, "pink", [0.0, 2.0, 0.0]),   # chorus part 2: candy room with giant blooms
    (LE(20) + 0.5, 73.8, "white", [0.0, 1.0, 0.0]),  # "going backward to move forward": white studio, memory frames
    (73.8, 75.35, "black", None),           # a cappella hold
    (75.35, L(30), "holo", [0.0, 0.0, 0.0]),  # rap: hologram lab with lab tables and pillars
    (L(30), L(31), "stage", [0.0, 0.0, 0.0]),  # generalization: the world opens up (tower activation wave)
    (105.05, 108.74, "black", None),        # breakdown
    (108.74, L(37) - 0.1, "stage", [0.0, 0.0, 0.0]),  # final drop: spectacle stage + fireworks
    (LE(38) + 0.6, 130.82, "garden", [0.0, 2.0, 0.0]),  # outro chant: golden-hour garden
    (130.82, DUR + 2, "stage", [0.0, 0.0, 0.0]),  # climax + ending: stage, biggest fireworks, gold network
]
OWN_PALETTE = {"black", "pink", "white", "holo", "classroom", "garden"}  # "stage" keeps the section moods


def set_at(t):
    for a_, b_, n_, an_ in SETS:
        if a_ - 1e-3 <= t < b_ - 1e-3: return n_, an_
    return "neon", None


for sh in shots:
    if sh["zone"] == "city":
        n_, an_ = set_at(sh["t0"] + 0.01)
        sh["set"] = n_
        if an_: sh["anchor"] = an_
orig_moods = list(moods)
kept = []
for m in moods:
    if set_at(m["t"] + 0.001)[0] in OWN_PALETTE: continue  # moods inside palette sets are replaced by the set palette
    kept.append(m)
for a_, b_, n_, an_ in SETS:
    if n_ not in OWN_PALETTE: continue
    kept.append({"t": r(a_), "fade": 0.12, "name": n_, **MOODS[n_]})
    if set_at(b_ + 0.001)[0] not in OWN_PALETTE:  # restore the mood that would be active after the set
        prev = [m for m in orig_moods if m["t"] <= b_]
        base = prev[-1] if prev else {"name": "verse", **MOODS["verse"]}
        kept.append({**base, "t": r(b_), "fade": 0.12})
moods[:] = sorted(kept, key=lambda m: m["t"])

# ---------------- spectacle escalation (v6) ----------------
# early: restrained (floor rings only) -> chorus 2: soft holographic blooms -> rap end: tower activation
# wave -> bridge build: constellations awaken + flowers bloom around the minimum -> final drop: towers +
# fireworks -> "I'm not who I was yesterday": gold willows over the valley -> climax: biggest volley with
# the gold network -> band stop: one heart shell -> ending: two slow gold willows, then calm.
import math


def cam_world(t):
    """approximate world camera azimuth/elevation/fov and target for the shot at t (for placing shells)"""
    sh = next((x for x in shots if x["t0"] <= t < x["t1"]), shots[-1])
    c = sh["cam"]; tg = c["target"]; to = c.get("to", {})
    u = min(1.0, max(0.0, (t - sh["t0"]) / max(0.01, sh["t1"] - sh["t0"]))); u = u * u * (3 - 2 * u)
    az = c.get("az", 0) + (to.get("az", c.get("az", 0)) - c.get("az", 0)) * u
    el = c.get("el", 5) + (to.get("el", c.get("el", 5)) - c.get("el", 5)) * u
    if isinstance(tg, str) and tg.split(":")[0] in CHO and c.get("rel", True):  # member-relative azimuth
        sg = next((x for x in CHO[tg.split(":")[0]] if x["t0"] <= t < x["t1"] and "yaw" in x), None)
        az += math.degrees(sg["yaw"]) if sg else 0.0
    if not (isinstance(tg, str) and tg.split(":")[-1] in ("face", "eyes", "head")): el = max(el, 10)
    if isinstance(tg, list): ctr = [tg[0], tg[2]]
    elif sh["zone"] == "valley": ctr = [-2.7, -70.0]
    else: ctr = [0.0, 2.0]
    return math.radians(az), el, c.get("fov", 35), ctr, sh["zone"]


def shell(t, kind="peony", color="gold", color2="white", side=0.0, dist=55, size=1.0, lift=1.0, **kw):
    az, el, fov, ctr, zone = cam_world(t)
    vx, vz = -math.sin(az), -math.cos(az)        # view direction (camera -> target), horizontal
    lx, lz = math.cos(az), -math.sin(az)         # screen-right
    up = math.tan(math.radians(max(2.0, (fov / 2 - el) * 0.55))) * dist * lift
    base_y = -11.2 if zone == "valley" else 0.0
    pos = [ctr[0] + vx * dist + lx * side * dist * 0.45, base_y + 3.0 + up, ctr[1] + vz * dist + lz * side * dist * 0.45]
    spectacle.append({"t": r(t), "type": "firework", "kind": kind, "color": color, "color2": color2, "pos": [r(p_) for p_ in pos], "size": round(size * dist / 55, 2), **kw})


# chorus 2 (pink): small pastel holo blooms on the hook accents
s19 = B(L(19) - 0.1)
for k_, (dt_, sd_, col_) in enumerate([(0, -0.5, "pink"), (2 * BL, 0.55, "white"), (4 * BL, -0.2, "pink")]):
    shell(s19 + dt_, "bloom", col_, "pink", side=sd_, dist=26, size=0.9, lift=0.8)
shell(L(20) + 0.2, "bloom", "gold", "white", side=0.3, dist=26, size=1.0, lift=0.8)  # the update (gold)
# generalization: the world opens up
spectacle.append({"type": "towers", "t0": r(L(30)), "t1": r(L(31)), "center": [0, 0]})
# bridge build: constellations awaken, flowers bloom outward from the minimum as GD converges
spectacle.append({"type": "awaken", "t0": 99.5, "t1": 105.05, "ramp": 3.0})
spectacle.append({"type": "bloom", "t0": r(L(33)), "t1": 104.6})
# final drop
spectacle.append({"type": "towers", "t0": 108.74, "t1": r(L(37) - 0.1), "center": [0, 0]})
for k_, (dt_, sd_, kd_, col_) in enumerate([(0.0, -0.55, "peony", "cyan"), (0.45, 0.6, "peony", "magenta"), (0.95, 0.0, "ring", "gold"), (2 * BL + 0.9, -0.3, "peony", "gold"), (4 * BL + 0.9, 0.45, "willow", "gold")]):
    shell(108.74 + dt_, kd_, col_, "white", side=sd_, size=0.9)
# growth moment over the dawn valley
for dt_, sd_ in [(1.4, -0.45), (1.75, 0.5), (2.3, 0.0)]:
    shell(L(38) + dt_, "willow", "gold", "white", side=sd_, dist=60, size=0.9)
# climax: biggest payoff, escalating density, gold network at 133.6
spectacle.append({"type": "towers", "t0": 130.82, "t1": DUR + 2, "center": [0, 0]})
cl = [(130.82, -0.5, "peony", "magenta"), (131.1, 0.55, "peony", "cyan"), (131.75, 0.0, "ring", "gold"), (132.2, -0.65, "peony", "gold"), (132.55, 0.35, "peony", "magenta"),
      (133.0, 0.7, "peony", "cyan"), (133.6, -0.3, "willow", "gold"), (133.6, 0.35, "willow", "gold"), (134.1, 0.0, "ring", "white"), (134.5, -0.6, "peony", "cyan"),
      (134.8, 0.6, "peony", "magenta"), (135.1, -0.15, "peony", "gold"), (135.4, 0.25, "peony", "white"), (135.7, -0.45, "willow", "gold"), (135.95, 0.5, "willow", "gold")]
for t_, sd_, kd_, col_ in cl: shell(t_, kd_, col_, "white" if col_ != "white" else "gold", side=sd_, size=0.85, amt=0.55 if t_ >= 133.5 else 0.85)  # softer once the network turns gold (no wash-out)
shell(136.4, "heart", "pink", "white", side=0.0, dist=40, size=0.75, lift=1.0, rise=0.6)  # band stop: one heart
shell(139.95, "willow", "gold", "white", side=-0.4, dist=70, size=0.8, life=4.0)
shell(140.5, "willow", "gold", "white", side=0.45, dist=70, size=0.8, life=4.0)

# ---------------- finalize ----------------
for sh in shots:  # respectful framing: body/group shots never look up from below
    c = sh["cam"]
    if not (isinstance(c["target"], str) and c["target"].split(":")[-1] in ("face", "eyes", "head")):
        if c.get("el", 5) < 10: c["el"] = 10
        if "to" in c and c["to"].get("el", 10) < 10: c["to"]["el"] = 10
# no pose pop on a cut: a held pose that starts exactly on a shot cut is led in 0.3 s earlier, so it
# has settled when the new shot begins (found by qa_video cut clusters at 5.8 s and 136.3 s in v3)
cut_times = [sh["t0"] for sh in shots]
for who, segs in CHO.items():
    for sg in segs:
        if sg["move"] == "freeze" and not sg.get("at") and any(abs(sg["t0"] - ct) < 0.03 for ct in cut_times) and sg["t0"] > 0.5:
            sg["t0"] = r(sg["t0"] - 0.3)
for who, segs in CHO.items():
    segs[:] = [s_ for s_ in segs if s_["t1"] > s_["t0"] + 1e-3]  # guard: a beat squeezed to zero length must not truncate its neighbours
    segs.sort(key=lambda s: s["t0"])
    out = []
    for s in segs:
        s = {k: v for k, v in s.items() if v is not None}
        if out and s["t0"] > out[-1]["t1"] + 1e-3:
            out.append({"t0": out[-1]["t1"], "t1": s["t0"], "move": "groove8", "amp": 0.5, **({"ground": out[-1]["ground"]} if out[-1].get("ground") else {})})
        if out and s["t0"] < out[-1]["t1"]:
            out[-1]["t1"] = s["t0"]
        out.append(s)
    CHO[who] = [s for s in out if s["t1"] > s["t0"] + 1e-3]
shots.sort(key=lambda s: s["t0"])
for a_, b_ in zip(shots, shots[1:]):
    a_["t1"] = b_["t0"]

sb = {
    "song": "01-backpropagation", "version": 3,
    "note": "Generated by src/storyboard/backpropagation.py (story in its docstring). Editable; re-running overwrites.",
    "duration": DUR, "start": {"hana": {"pos": [-0.7, 2.6], "yaw": 0}, "shino": {"pos": [0.7, 2.6], "yaw": 0}},
    "title": title, "titles": titles, "moods": moods, "shots": shots, "choreo": CHO, "science": sorted(science, key=lambda s: s["t0"]),
    "gd": gd, "inserts": inserts, "tags": tags, "flashes": flashes, "fades": fades, "rings": rings, "letterbox": letterbox,
    "holos": holos, "orbs": orbs, "whips": whips, "singers": singers, "spectacle": sorted(spectacle, key=lambda e: e.get("t", e.get("t0", 0))),
}
tmp = SONG / "storyboard.json.tmp"
tmp.write_text(json.dumps(sb, ensure_ascii=False, indent=1))
tmp.replace(SONG / "storyboard.json")
print(f"shots={len(shots)} inserts={len(inserts)} orbs={len(orbs)} hana={len(CHO['hana'])} shino={len(CHO['shino'])}")
