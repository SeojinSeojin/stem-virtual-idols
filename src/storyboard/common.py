"""Shared storyboard vocabulary (moods / palettes and camera helpers) for every song generator.
Extracted from backpropagation.py (v6) so new songs reuse the same look language."""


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


