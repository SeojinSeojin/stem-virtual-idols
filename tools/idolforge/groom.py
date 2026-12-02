"""Parametric anime hair groom for VRoid VRM0 heads (STEM POP male idols).

Why: the CC0 VRoid male samples only ship messy spiky hair; the male idols need a neat side-parted cut and a curly
pompadour. Instead of bending the stock locks, we generate VRoid-style hair locks: each lock is a closed
crescent ribbon (cupped top, thin underside, pointed tip) swept along a guide curve that follows the scalp at a
chosen height, textured with the VRoid hair strand texture and rendered with the stock MToon hair material, so
it shades and outlines exactly like VRoid hair. Guide curves are written in head-centred spherical
coordinates (az: 0 = front/-Z, +90 = character's right/+X; el: 0 = brow height, 90 = top), so a style is a
small readable recipe. Everything is deterministic (seeded jitter only).

Locks are rigid on the head bone (short male cuts barely move; no spring clipping). A hair-coloured scalp is
painted on the skin atlases under the groom so no skin shows between locks.
"""
import numpy as np
from glb import prim_geometry
import ops
import garments

D2R = np.pi / 180


def dirv(az, el):
    az, el = np.asarray(az) * D2R, np.asarray(el) * D2R
    return np.stack([np.sin(az) * np.cos(el), np.sin(el), -np.cos(az) * np.cos(el)], -1)


class Head:
    """head surface model: radius from a head-centred point as a function of direction (ears excluded)."""

    def __init__(self, g, center_off=(0.0, 0.085, 0.012)):
        self.g = g
        W = g.world_matrices()
        self.H = W[g.node_index('J_Bip_C_Head')][:3, 3].copy()
        fm = g.j['meshes'][g.mesh_index('Face.baked')]['primitives']
        pts = []
        for p in fm:
            if 'SKIN' not in g.j['materials'][p['material']]['name']: continue
            P, *_ = prim_geometry(g, p); pts.append(P[np.unique(g.acc(p['indices']))])
        F = np.concatenate(pts) - self.H
        s = self.scale = max(F[:, 1].max() / 0.195, 0.5)          # 1.0 for the stock male head
        ear = (np.abs(F[:, 0]) > 0.083 * s) & (F[:, 2] > -0.045 * s) & (F[:, 1] < 0.115 * s)
        self.ear_pts = F[ear]
        B = garments.Body(g)
        Q = B.P[np.unique(B.T)] - self.H                      # skin vertices only (the buffer also holds clothes)
        back = (Q[:, 1] > 0.004 * s) & (np.abs(Q[:, 0]) < 0.105 * s) & (Q[:, 2] > -0.06 * s)
        pts = np.concatenate([F[~ear], Q[back]])
        self.C = np.array(center_off) * s
        R = pts - self.C
        r = np.linalg.norm(R, axis=1); d = R / r[:, None]
        self.az = np.arange(-180, 182, 2.0); self.el = np.arange(-70, 92, 2.0)
        A, E = np.meshgrid(self.az, self.el, indexing='ij')
        G = dirv(A, E).reshape(-1, 3)
        cosr = np.cos(7 * D2R)
        out = np.zeros(len(G))
        for i in range(0, len(G), 2048):
            dots = G[i:i + 2048] @ d.T
            out[i:i + 2048] = np.where(dots > cosr, r[None, :], 0).max(1)
        out = out.reshape(A.shape)
        # fill holes (directions with no surface, e.g. the open neck) with the nearest valid ring value
        for k in range(out.shape[1]):
            col = out[:, k]
            if (col == 0).all(): out[:, k] = out[:, k - 1] if k else 0.08 * s
            else: col[col == 0] = col[col > 0].min()
        self.R = out

    def r(self, az, el):
        az = (np.asarray(az, float) + 180) % 360 - 180; el = np.clip(el, -70, 90)
        fa = (az + 180) / 2.0; fe = (el + 70) / 2.0
        a0 = np.clip(np.floor(fa).astype(int), 0, len(self.az) - 2); e0 = np.clip(np.floor(fe).astype(int), 0, len(self.el) - 2)
        ta, te = fa - a0, fe - e0
        R = self.R
        return (R[a0, e0] * (1 - ta) * (1 - te) + R[a0 + 1, e0] * ta * (1 - te) + R[a0, e0 + 1] * (1 - ta) * te + R[a0 + 1, e0 + 1] * ta * te)

    def surf(self, az, el, off):
        """head-local point (relative to the head bone) at direction (az, el), `off` metres above the surface"""
        return self.C + dirv(az, el) * (self.r(az, el) + np.asarray(off) * self.scale)[..., None]

    def clear(self, P, dmin):
        """push head-local points out so they stay >= dmin above the head surface (and the ears)"""
        R = P - self.C; r = np.linalg.norm(R, axis=1); d = R / r[:, None]
        az = np.degrees(np.arctan2(d[:, 0], -d[:, 2])); el = np.degrees(np.arcsin(np.clip(d[:, 1], -1, 1)))
        need = self.r(az, el) + dmin * self.scale
        P = np.where((r < need)[:, None], self.C + d * need[:, None], P)
        if len(self.ear_pts):
            for _ in range(2):
                dd = P[:, None, :] - self.ear_pts[None, ::3, :]
                dist = np.linalg.norm(dd, axis=2); k = dist.argmin(1); m = dist[np.arange(len(P)), k] < (0.006 + dmin) * self.scale
                if not m.any(): break
                n = P - self.C; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)   # radial push only
                P[m] += n[m] * (0.006 + dmin) * self.scale * 0.5
        return P


# ------------------------------------------------------------------ lock mesh

def lock_mesh(C, Nref, w, th, cup=0.18, M=7, u0=0.0, uw=0.5, twist=None):
    """closed crescent ribbon along centreline C (n,3); Nref (n,3) outward reference; w, th (n,) width/thickness.
    Returns P, UV, I (local indices). Root at C[0] (v=0), tip at C[-1] (v=1)."""
    n = len(C)
    T = np.gradient(C, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    Nn = Nref - (Nref * T).sum(1, keepdims=True) * T; Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
    Bn = np.cross(T, Nn)
    if twist is not None:                                   # rotate the ribbon about its centreline
        c, s = np.cos(twist)[:, None], np.sin(twist)[:, None]
        Bn, Nn = Bn * c + Nn * s, Nn * c - Bn * s
    u = np.linspace(-1, 1, M)
    ring = []
    for k in range(M):                                      # top arc (outer surface, cupped: edges toward the head)
        ring.append((u[k], 1))
    for k in range(M - 2, 0, -1):                           # underside, back across
        ring.append((u[k], -1))
    L = len(ring)
    P = np.zeros((n, L, 3)); UV = np.zeros((n, L, 2))
    for j, (uk, side) in enumerate(ring):
        sag = cup * w * uk * uk
        hw = w * 0.5 * (1.0 if side > 0 else 0.9) * (1 - 0.18 * (1 - abs(uk)) * 0)
        rnd = np.sqrt(np.clip(1 - uk * uk, 0, 1))              # rounded (lens) profile, thickest in the middle
        P[:, j] = C + Bn * (uk * hw)[:, None] + Nn * ((side * th * 0.5 * (0.25 + 0.75 * rnd)) - sag)[:, None]
        UV[:, j, 0] = u0 + (uk + 1) * 0.5 * uw
    v = np.linspace(0.02, 0.97, n)
    UV[:, :, 1] = v[:, None]
    I = []
    for i in range(n - 1):
        for j in range(L):
            a, b = i * L + j, i * L + (j + 1) % L
            c2, d2 = a + L, b + L
            I += [[a, b, c2], [b, d2, c2]]
    return P.reshape(-1, 3), UV.reshape(-1, 2), np.array(I)


def taper(s, root=0.75, tip_pow=0.85, belly=0.3):
    """width profile 0..1: slightly narrower root, full belly, pointed tip"""
    return (root + (1 - root) * np.clip(s / max(belly, 1e-3), 0, 1)) * np.clip(1 - s, 0, 1) ** tip_pow


class Groom:
    def __init__(self, head, seed=7):
        self.h = head; self.rng = np.random.default_rng(seed)
        self.P, self.UV, self.I = [], [], []; self.n = 0; self.count = 0

    def add(self, az, el, off, width, th=0.004, cup=0.2, extra=None, u0=None, n=None, prof=None, twist=None, dmin=0.0015):
        """az/el/off: arrays over the lock samples (root -> tip). extra: (n,3) head-local displacement added after
        the surface mapping (curls, lifts). width: metres at the belly. Returns the centreline."""
        az, el, off = map(lambda x: np.asarray(x, float), (az, el, off))
        s = np.linspace(0, 1, len(az))
        C = self.h.surf(az, el, off)
        Nref = dirv(az, el)
        if extra is not None: C = C + extra
        C = self.h.clear(C, dmin + th * 0.5)
        w = width * self.h.scale * (prof(s) if prof else taper(s))
        thk = 2.2 * th * self.h.scale * (0.3 + 0.7 * np.clip(1 - s, 0, 1) ** 0.6)
        if u0 is None: u0 = float(self.rng.choice([0.0, 0.0, 0.43]))
        P, UV, I = lock_mesh(C, Nref, w, thk, cup=cup * 0.6, u0=u0, uw=0.55, twist=twist)
        # keep the ribbon's edges off the scalp too
        P = self.h.clear(P, dmin)
        self.P.append(P); self.UV.append(UV); self.I.append(I + self.n); self.n += len(P); self.count += 1
        return C

    def build(self):
        return np.concatenate(self.P), np.concatenate(self.UV), np.concatenate(self.I)


def resample(knots, n=16):
    """piecewise-linear knots (k, m) -> smooth (Catmull-Rom) n samples per column"""
    K = np.asarray(knots, float)
    t = np.linspace(0, len(K) - 1, n)
    i = np.clip(np.floor(t).astype(int), 0, len(K) - 2); u = (t - i)[:, None]
    p0 = K[np.clip(i - 1, 0, len(K) - 1)]; p1 = K[i]; p2 = K[i + 1]; p3 = K[np.clip(i + 2, 0, len(K) - 1)]
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u ** 2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3)


def path(knots, n=16):
    """knots [(az, el, off), ...] -> az, el, off arrays"""
    R = resample(knots, n)
    return R[:, 0], R[:, 1], R[:, 2]


# ------------------------------------------------------------------ styles
# Each style adds locks to a Groom. Sides are mirrored where noted; `jit` adds small deterministic variety so it
# never looks cloned.

def style_side_part(G, part_az=-28.0):
    """classic heartthrob: soft, slightly voluminous, neatly side-parted (part on the character's left).
    The long side lifts off the part and sweeps across the forehead toward the right temple, leaving the brows
    and eyes clear. Neat tapered nape, sides tucked above the ears."""
    rng = G.rng; j = lambda a: a * (rng.random() * 2 - 1)
    pa = part_az
    # --- back + crown: layered, tapering into a neat nape
    for k in range(22):
        az0 = -180 + (k + 0.5) * (360 / 22) + j(3)
        if abs(az0) < 72: continue
        el_end = -18 + j(3) if abs(az0) > 138 else 6 + j(2)
        G.add(*path([(az0 * 0.6, 84, 0.022), (az0, 50, 0.03), (az0, 15, 0.022), (az0, el_end, 0.008)]),
              width=0.085, th=0.006, cup=0.12)
    for k in range(14):                                              # under-layer at the nape
        az0 = 140 + k * (80 / 13) + j(2); az0 = (az0 + 180) % 360 - 180
        G.add(*path([(az0, 30, 0.012), (az0, 0, 0.011), (az0, -22 + j(3), 0.004)]), width=0.07, th=0.005, cup=0.1, prof=lambda s: taper(s, tip_pow=0.6))
    # --- sides (tucked above the ears; short sideburn in front of the ear)
    for sd in (-1, 1):
        for k in range(6):
            az0 = sd * (64 + k * 10 + j(2))
            el_end = 8 + j(2) if 78 < abs(az0) < 136 else -10 + j(3)
            G.add(*path([(az0 * 0.7, 74, 0.026), (az0, 42, 0.024), (az0 * 1.02, el_end, 0.007)]), width=0.07, th=0.0055, cup=0.12)
    # --- short side of the part: combed down toward the left temple
    for k in range(5):
        el0 = 74 - k * 5
        G.add(*path([(pa - 3, el0, 0.02), (pa - 20 - k * 4, el0 - 16, 0.028), (pa - 40 - k * 6, 24 + j(3), 0.016), (pa - 50 - k * 6, 12 + j(3), 0.008)]),
              width=0.07, th=0.0055, cup=0.12)
    # --- top: from the part line across the crown toward the right side, lifted (volume)
    for k in range(8):
        el0 = 80 - k * 3.5
        G.add(*path([(pa + 2, el0, 0.022), (pa + 32, el0 - 4, 0.038), (pa + 72 + k * 3, el0 - 20, 0.032), (pa + 100 + k * 5, 24 + j(3), 0.012)]),
              width=0.09, th=0.0065, cup=0.12)
    # --- fringe: lifts off the part, falls forward and sweeps across the forehead toward the right temple.
    # Broad locks with soft, slightly rounded tips (neat, not spiky); brows and eyes stay clear.
    for k in range(7):
        t = k / 6
        az_r = pa + 2 + t * 22 + j(1.5)
        el_r = 66 - t * 14
        az_e = -12 + t * 64 + j(2)
        el_e = 18 - t * 7 + j(1.5)
        G.add(*path([(az_r, el_r, 0.026), (az_r + 6, el_r - 8, 0.044), (0.5 * (az_r + az_e), 40, 0.034), (az_e - 4, 27, 0.015), (az_e, el_e, 0.008)], 18),
              width=0.088 - 0.01 * t, th=0.0065, cup=0.12, prof=lambda s: taper(s, root=0.85, tip_pow=0.55, belly=0.4))
    # a few finer strands for texture
    for k in range(3):
        az_r = pa + 8 + k * 8; az_e = -6 + k * 22 + j(3)
        G.add(*path([(az_r, 58 - k * 3, 0.028), (az_r + 8, 48, 0.042), (az_e - 4, 32, 0.018), (az_e, 13 + j(2), 0.008)], 16),
              width=0.042, th=0.0045, cup=0.1, prof=lambda s: taper(s, root=0.8, tip_pow=0.8, belly=0.3))


def style_pompadour(G, quiff_only=False):
    """charismatic blonde: voluminous wavy pompadour swept up and back, defined curls, short swept-back sides.
    quiff_only: just the front (volume layer, pompadour locks, curls), to sit on stock back/side hair."""
    rng = G.rng; j = lambda a: a * (rng.random() * 2 - 1)
    n = 18
    s = np.linspace(0, 1, n)
    if quiff_only: return quiff(G)
    # --- back + crown: wavy, falling to the nape
    for k in range(20):
        az0 = -180 + (k + 0.5) * (360 / 20) + j(3)
        if abs(az0) < 80: continue
        el_end = -18 + j(3) if abs(az0) > 138 else 6 + j(2)
        a, e, o = path([(az0 * 0.8, 78, 0.026), (az0, 46, 0.032), (az0, 12, 0.022), (az0, el_end, 0.009)], n)
        curl = np.stack([np.zeros(n), np.clip(s - 0.75, 0, 1) * 0.05, np.zeros(n)], 1) * (1 if abs(az0) > 138 else 0.5)
        G.add(a + 9 * np.sin(s * np.pi * 2.4 + k) * s, e, o + 0.006 * np.sin(s * np.pi * 3 + k) * s, width=0.09, th=0.006, cup=0.14)
    for k in range(13):
        az0 = 140 + k * (80 / 12) + j(2); az0 = (az0 + 180) % 360 - 180
        G.add(*path([(az0, 26, 0.012), (az0, -4, 0.011), (az0, -22 + j(3), 0.004)]), width=0.07, th=0.005, cup=0.1, prof=lambda s: taper(s, tip_pow=0.6))
    # --- sides: swept back above the ears, gentle wave
    for sd in (-1, 1):
        for k in range(7):
            el0 = 54 - k * 6.5
            a, e, o = path([(sd * 56, el0, 0.014), (sd * 84, el0 - 4, 0.02), (sd * 116, el0 - 10, 0.02), (sd * (146 + k * 2), max(el0 - 22, -16), 0.01)], n)
            G.add(a, e + 5.0 * np.sin(s * np.pi * 2.5 + k * 0.7), o + 0.005 * np.sin(s * np.pi * 3.5 + k) * s, width=0.068, th=0.0055, cup=0.13)
    quiff(G)


def quiff(G, height=0.054):
    """pompadour front: from the hairline the hair rises up and slightly forward to a rounded crest above the
    forehead, then lies back over the top toward the crown in soft waves (meets the back hair there)."""
    rng = G.rng; j = lambda a: a * (rng.random() * 2 - 1)
    # --- inner volume layer (fills the crest so no gaps show between the outer locks)
    for k in range(9):
        az0 = -46 + k * 11.5
        G.add(*path([(az0, 34, 0.002), (az0 * 0.95, 45, height * 0.75), (az0 * 0.8, 60, height * 0.8), (az0 * 0.55, 78, height * 0.45)], 14),
              width=0.1, th=0.008, cup=0.08, prof=lambda s: taper(s, root=0.35, tip_pow=0.8, belly=0.3))
    # --- outer pompadour locks
    m = 22; sm = np.linspace(0, 1, m)
    for k in range(11):
        t = k / 10
        az0 = -50 + t * 100 + j(2)
        hgt = height * (1 - 0.45 * abs(2 * t - 1) ** 1.8)            # tallest in the centre, rounded
        el0 = 28 + 4 * abs(np.sin(k * 2.3)) + j(1.0)                   # staggered roots: no straight hairline edge
        a, e, o = path([(az0, el0, 0.002), (az0, el0 + 7, hgt * 0.62), (az0 * 0.95, 47, hgt), (az0 * 0.82, 60, hgt * 0.95),
                        (az0 * 0.62, 73, hgt * 0.7), (az0 * 0.42, 86, 0.02)], m)
        crest = np.exp(-((sm - 0.3) / 0.14) ** 2) * 0.012 * (1 - 0.4 * abs(2 * t - 1))   # crest leans slightly forward
        fwd = np.stack([np.zeros(m), crest * 0.3, -crest], 1)
        wave = np.sin(sm * np.pi * 2.6 + k * 1.7) * 0.004 * sm
        G.add(a + 5 * np.sin(sm * np.pi * 2.2 + k * 1.1) * sm, e, o + wave, extra=fwd, width=0.1 - 0.016 * abs(2 * t - 1),
              th=0.0075, cup=0.12, prof=lambda s: taper(s, root=0.3, tip_pow=0.75, belly=0.32))
    # --- one soft curl falling from the crest onto the forehead (off-centre)
    mm = 20; sc = np.linspace(0, 1, mm)
    a, e, o = path([(-12, 46, height * 0.9), (-16, 38, height * 0.6), (-13, 30, 0.014), (-6, 23, 0.009)], mm)
    curl = np.stack([np.sin(sc * np.pi * 1.6) * 0.006 * sc, np.zeros(mm), -np.cos(sc * np.pi * 1.6) * 0.004 * sc + 0.004 * sc], 1)
    G.add(a, e, o, width=0.05, th=0.005, cup=0.12, extra=curl, prof=lambda s: taper(s, root=0.8, tip_pow=0.7, belly=0.35))


def style_curtain_front(G, part_az=-14.0, eye_el=-9.0, length=1.0):
    """HAEON v2 (owner request 2026-12-02): long, soft, layered Korean idol bangs. Front only: it sits on the
    stock back/sides (front locks dropped). A soft off-centre part on the character's left; the bangs fall from
    the part in gently S-curved, slightly layered locks to brow-to-eye level (eye_el), parted into loose clumps so
    the eyes stay visible; longer curved strands frame the face at the temples down to the cheekbones; a lifted
    crown layer gives natural volume (no helmet: staggered roots, varied lengths, soft rounded tips)."""
    rng = G.rng; j = lambda a: a * (rng.random() * 2 - 1)
    pa = part_az
    soft = lambda s: taper(s, root=0.85, tip_pow=0.5, belly=0.38)       # broad belly, soft tip
    fine = lambda s: taper(s, root=0.8, tip_pow=0.7, belly=0.3)
    n = 22; sn = np.linspace(0, 1, n)

    def curve(amp, ph=0.0):                                               # gentle S-curve in azimuth along the lock
        return amp * np.sin(np.pi * (sn * 1.25 + ph)) * sn ** 0.9

    # --- crown volume: fans out from the part, lifted (off), rounded over the top, tucks under the stock crown
    for k in range(9):
        t = k / 8
        side = 1 if t >= 0.35 else -1                                  # split at the part: a soft visible parting line
        az_r = pa + side * 3 + (t - 0.35) * 30 + j(1.5)
        az_e = pa + side * 8 + (t - 0.35) * 150 + j(4)
        G.add(*path([(az_r, 86, 0.024), (0.5 * (az_r + az_e), 72, 0.03 * length), (az_e, 54, 0.026), (az_e * 1.02, 38, 0.016)], 16),
              width=0.09, th=0.007, cup=0.12, prof=lambda s: taper(s, root=0.6, tip_pow=0.6, belly=0.35))
    # --- main bangs, wide side (toward the character's right): from the part, over a soft lift, falling across the
    #     forehead to brow / eye level, tips curling slightly inward (toward the face centre)
    for k in range(6):
        t = k / 5
        az_r = pa + 4 + t * 22 + j(1.5)
        el_r = 74 - t * 10 + j(1.5)
        az_e = pa - 2 + t * 84 + j(2.5)                                  # tips spread from mid-forehead to the right temple
        el_e = eye_el + 7 * abs(np.sin(k * 2.1)) - 3 * t + j(1.0)        # layered: clumps end at different heights
        a, e, o = path([(az_r, el_r, 0.024), (az_r + 6, el_r - 12, 0.036 * length), (0.45 * az_r + 0.55 * az_e, 34, 0.03),
                        (az_e - 6, 14, 0.022), (az_e - 2, el_e + 6, 0.016), (az_e, el_e, 0.014)], n)
        G.add(a + curve(7 + j(1.5), 0.1 * k), e, o, width=0.06 - 0.008 * t, th=0.006, cup=0.16, prof=soft)
    # --- short side of the part (character's left): shorter, swept toward the left temple, ends just above the eye
    for k in range(4):
        t = k / 3
        az_r = pa - 4 - t * 12 + j(1.5)
        az_e = pa - 12 - t * 42 + j(2)
        el_e = eye_el + 5 + 3 * t + j(1.5)
        a, e, o = path([(az_r, 72 - t * 6, 0.024), (az_r - 5, 58, 0.034 * length), (0.5 * (az_r + az_e), 32, 0.036),
                        (az_e + 4, 12, 0.02), (az_e, el_e, 0.014)], n)
        G.add(a - curve(3 + j(1.0), 0.2 * k), e, o, width=0.056 - 0.006 * t, th=0.006, cup=0.16, prof=soft)
    # --- finer strands between the clumps (texture, see-through gaps over the brows)
    for k in range(3):
        az_r = pa + 6 + k * 9 + j(2)
        az_e = pa - 6 + k * 16 + j(3)
        el_e = eye_el + 3 + j(2.5)
        a, e, o = path([(az_r, 64, 0.03), (az_r + 3, 50, 0.034 * length), (az_e, 24, 0.026), (az_e, el_e, 0.013)], 18)
        G.add(a + 3 * np.sin(np.linspace(0, np.pi, 18)) * np.linspace(0, 1, 18), e, o, width=0.036, th=0.0045, cup=0.1, prof=fine)
    # --- face-framing temple strands: longer, curving forward along the cheek to cheekbone height, tip curls inward
    for sd in (-1, 1):
        for k in range(3):
            az_r = sd * (40 + k * 9) + j(1.5)
            az_e = sd * (62 + k * 7) + j(2)
            el_e = -22 - k * 7 + j(2)
            a, e, o = path([(az_r * 0.7, 62, 0.026), (az_r, 38, 0.034), (az_e - sd * 4, 6, 0.024), (az_e, -10, 0.018), (az_e - sd * 5, el_e, 0.016)], n)
            G.add(a, e, o, width=0.062 - 0.008 * k, th=0.0055, cup=0.16, prof=soft)


def style_airy_front(G, part_az=-9.0, eye_el=-9.0, length=1.0):
    """HAEON v3 (owner, 2026-12-02, second hair request): airy, fluffy, layered black bangs instead of the heavy
    clumps of v2. Many narrow wispy locks (2-4 cm, thin lens profile, soft pointed tips) with real gaps between them;
    a loose 6:4 part; crown lift; bangs layered from brow to eye level, kept shorter over the eyes so they never
    hide them; tips curl softly inward; finer see-through strands; face-framing temple pieces; a few delicate
    flyaways standing off the surface. Deterministic (seeded jitter)."""
    rng = G.rng; j = lambda a: a * (rng.random() * 2 - 1)
    pa = part_az
    wisp = lambda s: taper(s, root=0.7, tip_pow=1.1, belly=0.3)         # narrow root, belly, fine soft point
    fine = lambda s: taper(s, root=0.6, tip_pow=1.3, belly=0.25)
    n = 22; sn = np.linspace(0, 1, n)
    tipcurl = lambda amp, to: to * amp * np.clip((sn - 0.72) / 0.28, 0, 1) ** 2     # azimuth hook at the tip
    eyes = (-30.0, 30.0)                                                  # eye azimuths: bangs end higher over them
    def tip_el(az, base):
        over = max(np.exp(-((az - e) / 11.0) ** 2) for e in eyes)
        return base + 6.5 * over
    # --- crown: lifted, fanning from the part over the top (volume, no helmet: staggered, varied widths)
    for k in range(14):
        t = k / 13
        side = 1 if t >= 0.4 else -1
        az_r = pa + side * 2.5 + (t - 0.4) * 34 + j(1.5)
        az_e = pa + side * 7 + (t - 0.4) * 160 + j(5)
        lift = 0.032 + 0.006 * np.sin(k * 1.7)
        G.add(*path([(az_r, 86, 0.024), (0.5 * (az_r + az_e), 72, lift * length), (az_e, 54, 0.027), (az_e * 1.02, 38, 0.016)], 16),
              width=0.062 + j(0.008), th=0.0055, cup=0.14, prof=lambda s: taper(s, root=0.55, tip_pow=0.8, belly=0.35))
    # --- long side of the part (toward the character's right): curtain bangs sweeping away from the part, layered
    #     brow -> eye level; the locks next to the part end highest, so the part opens into a soft inverted V
    for k in range(12):
        t = k / 11
        az_r = pa + 3 + t * 22 + j(1.5)
        el_r = 77 - t * 12 + j(2)
        az_e = pa + 9 + t * 74 + j(2.5)
        el_e = tip_el(az_e, eye_el + 9 * (1 - t) ** 2 + 1.5 + 4 * abs(np.sin(k * 2.3)) + j(1.2))
        a, e, o = path([(az_r, el_r, 0.024), (az_r + 4, el_r - 12, (0.037 + j(0.003)) * length), (0.6 * az_r + 0.4 * az_e, 36, 0.032),
                        (az_e - 9, 16, 0.024), (az_e - 3, el_e + 7, 0.018), (az_e, el_e, 0.016)], n)
        a = a + 4 * np.sin(np.pi * (sn * 1.2 + 0.13 * k)) * sn ** 0.9 + tipcurl(5 + j(1.5), 1)
        G.add(a, e, o, width=0.047 - 0.012 * t + j(0.004), th=0.0045, cup=0.22, prof=wisp)
    # --- short side (character's left): swept toward the temple, ending just above the eye
    for k in range(8):
        t = k / 7
        az_r = pa - 3 - t * 14 + j(1.5)
        az_e = pa - 10 - t * 48 + j(2.5)
        el_e = tip_el(az_e, eye_el + 8 * (1 - t) ** 2 + 2.5 + 2.5 * abs(np.sin(k * 1.9)) + j(1.2))
        a, e, o = path([(az_r, 74 - t * 6, 0.024), (az_r - 4, 59, 0.035 * length), (0.6 * az_r + 0.4 * az_e, 32, 0.034),
                        (az_e + 6, 13, 0.022), (az_e, el_e, 0.016)], n)
        a = a - 2.5 * np.sin(np.pi * (sn * 1.2 + 0.2 * k)) * sn ** 0.9 + tipcurl(4 + j(1.0), -1)
        G.add(a, e, o, width=0.044 - 0.008 * t + j(0.004), th=0.0045, cup=0.22, prof=wisp)
    # --- fine see-through strands laid between the bang locks (separation, texture); none across the part
    for k in range(9):
        side = 1 if k < 6 else -1
        az_e = pa + side * (14 + (k % 6) * 12) + j(3)
        az_r = pa + side * 3 + (az_e - pa) * 0.3 + j(2)
        el_e = tip_el(az_e, eye_el + 3 + j(2.5))
        a, e, o = path([(az_r, 68, 0.031), (az_r + 0.2 * (az_e - az_r), 52, 0.037 * length), (az_e - side * 5, 22, 0.029), (az_e, el_e, 0.017)], 18)
        G.add(a, e, o, width=0.02 + j(0.003), th=0.003, cup=0.1, prof=fine)
    # --- face-framing temple pieces: forward-curving, cheekbone length, separated into 4 per side
    for sd in (-1, 1):
        for k in range(4):
            az_r = sd * (38 + k * 7) + j(1.5)
            az_e = sd * (60 + k * 6) + j(2)
            el_e = -18 - k * 6 + j(2)
            a, e, o = path([(az_r * 0.7, 62, 0.027), (az_r, 38, 0.034), (az_e - sd * 4, 6, 0.025), (az_e, -8, 0.019), (az_e - sd * 6, el_e, 0.017)], n)
            G.add(a, e, o, width=0.042 - 0.005 * k + j(0.004), th=0.0045, cup=0.18, prof=wisp)
    # --- a few delicate flyaways: short, thin arcs lifting just off the crown (not wires)
    for k in range(3):
        az = pa + (-22, 8, 34)[k] + j(3)
        el0 = (70, 64, 58)[k] + j(2)
        a, e, o = path([(az, el0, 0.03), (az + 3, el0 - 7, 0.038), (az + 6, el0 - 14, 0.037)], 10)
        G.add(a, e, o, width=0.012, th=0.002, cup=0.0, prof=fine, dmin=0.003)


STYLES = {'airy_front': style_airy_front, 'curtain_front': style_curtain_front, 'side_part': style_side_part, 'pompadour': style_pompadour, 'quiff': lambda G: style_pompadour(G, quiff_only=True)}


# ------------------------------------------------------------------ apply to a model

def hair_template(g):
    """an existing VRoid hair material to clone (MToon hair shading + outline)"""
    for i, m in enumerate(g.j['materials']):
        if '_HAIR' in m['name'] and 'HairBack' not in m['name']: return m['name']
    for i, m in enumerate(g.j['materials']):
        if 'HAIR' in m['name']: return m['name']
    return None


def strand_texture(stops, S=(512, 1024), seed=3):
    """VRoid-like strand texture: fine vertical strands, darker root, soft 'angel ring' highlight band"""
    from PIL import Image
    W, H = S
    rng = np.random.default_rng(seed)
    x = np.arange(W); y = np.linspace(0, 1, H)[:, None]
    strands = np.zeros(W)
    for f, a in ((3, 0.06), (7, 0.045), (13, 0.035), (29, 0.025), (61, 0.015)):
        strands += a * np.sin(2 * np.pi * (x / W * f + rng.random()))
    strands = strands[None, :] + 0.012 * rng.standard_normal((1, W))
    root = np.clip(y / 0.18, 0, 1) ** 0.7
    ring = 0.32 * np.exp(-((y - 0.34) / 0.07) ** 2) * (0.6 + 0.4 * np.sin(2 * np.pi * x / W * 9)[None, :] ** 2)
    tipd = 1 - 0.12 * np.clip((y - 0.8) / 0.2, 0, 1)
    lum = np.clip(0.18 + 0.52 * root * tipd + strands + ring, 0, 1)
    stops = [(p, np.array(ops.hex_rgb(c))) for p, c in stops]
    rgb = np.zeros((H, W, 3))
    for (p0, c0), (p1, c1) in zip(stops[:-1], stops[1:]):
        m = (lum >= p0) & (lum <= p1)
        t = ((lum - p0) / max(p1 - p0, 1e-6))[..., None]
        rgb = np.where(m[..., None], c0 * (1 - t) + c1 * t, rgb)
    return Image.fromarray((np.concatenate([rgb, np.ones((H, W, 1))], -1) * 255 + 0.5).astype(np.uint8), 'RGBA')


def stock_texture(g, tmpl, stops):
    """the VRoid hair strand texture of the template material, gradient-mapped to the palette"""
    vm = g.j['extensions']['VRM']['materialProperties'][g.mat_index(tmpl)]
    ti = vm['textureProperties'].get('_MainTex')
    if ti is None: return None
    im = g.image(g.tex_image(ti)).convert('RGBA')
    return ops.gradient_map(im, stops)


def apply(g, style, palette, name='Groom'):
    """generate the groom on model g (rest pose) and paint the scalp. palette: dict(hair=[(lum, hex)...],
    shade, outline, rim, scalp)."""
    h = Head(g)
    G = Groom(h, seed=palette.get('seed', 7))
    STYLES[style](G)
    P, UV, I = G.build()
    tmpl = hair_template(g)
    img = stock_texture(g, tmpl, palette['hair']) if tmpl else None
    if img is None: img = strand_texture(palette['hair'], seed=palette.get('seed', 7))
    garments._rigid_on_bone(g, P + h.H, UV, I, img, name, tmpl, 'J_Bip_C_Head',
                            shade=tuple(ops.hex_rgb(palette['shade'])), outline=palette.get('outline_w', 0.0), rim=palette.get('rim'))
    mi = g.mat_index(name)
    vm = g.j['extensions']['VRM']['materialProperties'][mi]
    vm['floatProperties']['_CullMode'] = 2                      # closed locks: back-face culling like VRoid hair
    g.j['materials'][mi]['doubleSided'] = False
    vm['vectorProperties']['_OutlineColor'] = list(ops.hex_rgb(palette['outline'])) + [1]
    vm['floatProperties']['_OutlineWidthMode'] = 1
    vm['floatProperties']['_OutlineColorMode'] = 1
    vm['floatProperties']['_OutlineLightingMix'] = 1
    vm['floatProperties']['_ShadeShift'] = -0.1; vm['floatProperties']['_ShadeToony'] = 0.85
    vm['floatProperties']['_RimFresnelPower'] = 4.0; vm['floatProperties']['_RimLift'] = 0.05
    paint_scalp(g, h, palette['scalp'], palette.get('hairline'))
    print(f'  groom "{style}": {G.count} locks, {len(P)} verts, {len(I)} tris')
    return h


def paint_scalp(g, h, color, hairline=None):
    """hair-coloured scalp above the hairline on the face and body skin atlases (soft hairline edge).
    hairline(az) -> el of the hairline at that azimuth (degrees)."""
    hairline = hairline or (lambda az: 36 - 0.3 * np.clip(np.abs(az) - 25, 0, 70))
    col = np.array(ops.hex_rgb(color))

    def fn(tx):
        P = tx['p'] - h.H - h.C
        r = np.linalg.norm(P, axis=1); d = P / r[:, None]
        az = np.degrees(np.arctan2(d[:, 0], -d[:, 2])); el = np.degrees(np.arcsin(np.clip(d[:, 1], -1, 1)))
        a = np.clip((el - hairline(az)) / 3.0 + 0.5, 0, 1)
        n = len(P)
        return np.concatenate([np.tile(col, (n, 1)), a[:, None]], 1)

    for mesh, matkey in (('Face.baked', 'Face_00_SKIN'), ('Body.baked', 'Body_00_SKIN')):
        prims = [p for p in g.j['meshes'][g.mesh_index(mesh)]['primitives'] if matkey in g.j['materials'][p['material']]['name']]
        if not prims: continue
        P, N, UV, *_ = prim_geometry(g, prims[0])
        I = np.concatenate([g.acc(p['indices']).astype(np.int64).reshape(-1, 3) for p in prims])
        keep = (P[I].mean(1)[:, 1] > h.H[1] - 0.01)
        mi = prims[0]['material']
        tp = g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']
        size = g.image(g.tex_image(tp['_MainTex'])).size[0]
        over = garments.bake(UV, I[keep], {'p': P}, fn, size=size, dilate=3)
        from PIL import Image
        cache = {}
        seen = set()
        for prop in ('_MainTex', '_ShadeTexture'):
            if prop not in tp or tp[prop] in seen: continue
            seen.add(tp[prop])
            def comp(im, prop=prop):
                o = over if im.size == over.size else over.resize(im.size)
                if prop == '_ShadeTexture':
                    arr = np.asarray(o).astype(float); arr[..., :3] *= 0.75; o = Image.fromarray(arr.astype(np.uint8), 'RGBA')
                return Image.alpha_composite(im.convert('RGBA'), o)
            ops.recolor_texture_of(g, mi, prop, comp, cache)


# ------------------------------------------------------------------ re-groom artist-made VRoid hair
# For a style close to an existing VRoid cut we keep the artist-made locks (shape, UVs, texture) and only move
# them: each selected lock is rotated about its root (and optionally shortened along its own axis) so its tip
# lands at a target direction, then everything is pushed clear of the head. Locks become rigid on the head
# (the original spring joints no longer match the moved geometry).

def rot_align(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    v = np.cross(a, b); c = float(a @ b)
    if np.linalg.norm(v) < 1e-9: return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K * (1 / (1 + c))


def hair_locks(g, h, mesh='Hair001.baked'):
    """per primitive: vertex ids, root and tip (head-local), tip direction (az, el)"""
    me = g.j['meshes'][g.mesh_index(mesh)]
    P, N, UV, J, W, _ = prim_geometry(g, me['primitives'][0])
    Q = P - h.H; out = []
    for i, p in enumerate(me['primitives']):
        I = np.unique(g.acc(p['indices'])); v = UV[I, 1]
        root = Q[I][v < v.min() + 0.04].mean(0); tip = Q[I][v > v.max() - 0.04].mean(0)
        R = tip - h.C; d = R / np.linalg.norm(R)
        out.append(dict(i=i, I=I, root=root, tip=tip, az=float(np.degrees(np.arctan2(d[0], -d[2]))), el=float(np.degrees(np.arcsin(d[1])))))
    return me, P, N, UV, J, W, out


def regroom(g, plan, mesh='Hair001.baked', clear=0.002, log=print):
    """plan(locks) -> target; target(lock) -> None (leave) or (az, el, lift): where the lock's tip should go.
    The lock is combed in head-centred spherical coordinates: every vertex is shifted in azimuth/elevation by
    the tip's shift times w(s) (s = 0 at the root, 1 at the tip), radius kept (+ lift * w), so it bends along
    the head surface like combed hair while keeping its length, width and artist-made shape."""
    h = Head(g)
    me, P, N, UV, J, W, locks = hair_locks(g, h, mesh)
    Q = P - h.H; Nn = N.copy(); moved = 0
    target = plan(locks)
    drop = []
    for L in locks:
        t = target(L)
        if t is None: continue
        if isinstance(t, str): drop.append(L['i']); continue
        I = L['I']; v = UV[I, 1]
        sv = np.clip((v - v.min()) / max(v.max() - v.min(), 1e-6), 0, 1)
        w = sv ** 1.0
        daz = (t[0] - L['az'] + 180) % 360 - 180; delv = t[1] - L['el']
        R = Q[I] - h.C; r = np.linalg.norm(R, axis=1); d = R / r[:, None]
        az = np.degrees(np.arctan2(d[:, 0], -d[:, 2])) + daz * w
        el = np.clip(np.degrees(np.arcsin(np.clip(d[:, 1], -1, 1))) + delv * w, -85, 85)
        Q[I] = h.C + dirv(az, el) * (r + t[2] * h.scale * np.sin(np.pi * np.clip(sv, 0, 1)) ** 0.7)[:, None]
        # normals: rotate by the local spherical shift (approximate with the tip rotation, blended by w)
        Rm = rot_align(dirv(L['az'], L['el']), dirv(t[0], t[1]))
        Nn[I] = N[I] * (1 - w[:, None]) + (N[I] @ Rm.T) * w[:, None]
        moved += 1
    used = np.unique(np.concatenate([g.acc(p['indices']) for p in me['primitives']]))
    Q[used] = h.clear(Q[used], clear)
    p0 = me['primitives'][0]
    g.set_acc(p0['attributes']['POSITION'], (Q + h.H).astype(np.float32))
    g.set_acc(p0['attributes']['NORMAL'], ops.safe_normals(Nn))
    rigid_on_head(g, mesh)
    if drop: ops.remove_prims(g, mesh, lambda i, p, m: i in set(drop))
    log(f'  re-groomed {moved}/{len(locks)} locks of {mesh}, dropped {len(drop)} (rigid on the head)')
    return h


def rigid_on_head(g, mesh):
    """bind every vertex of a (re-groomed) hair mesh to the head bone and drop its hair spring groups"""
    me = g.j['meshes'][g.mesh_index(mesh)]; p0 = me['primitives'][0]
    node = [n for n in g.j['nodes'] if n.get('mesh') == g.mesh_index(mesh)][0]
    skin = g.j['skins'][node['skin']]; joints = skin['joints']
    hn = g.node_index('J_Bip_C_Head')
    if hn not in joints:
        joints.append(hn)
        M = g.acc(skin['inverseBindMatrices']).reshape(-1, 16)
        X = np.eye(4); X[:3, 3] = -g.world_matrices()[hn][:3, 3]
        skin['inverseBindMatrices'] = g.add_acc(np.vstack([M, X.T.reshape(1, 16)]).astype(np.float32), 'MAT4')
    hj = joints.index(hn)
    J = g.acc(p0['attributes']['JOINTS_0']); W = g.acc(p0['attributes']['WEIGHTS_0'])
    J2 = np.zeros_like(J); J2[:, 0] = hj; W2 = np.zeros(W.shape, np.float32); W2[:, 0] = 1
    g.set_acc(p0['attributes']['JOINTS_0'], J2); g.set_acc(p0['attributes']['WEIGHTS_0'], W2)
    names = {g.j['nodes'][k]['name'] for k in joints}
    sa = g.j['extensions']['VRM']['secondaryAnimation']
    sa['boneGroups'] = [bg for bg in sa['boneGroups'] if not any(g.j['nodes'][x]['name'] in names and 'J_Bip' not in g.j['nodes'][x]['name']
                                                                  and 'Hood' not in g.j['nodes'][x]['name'] for x in bg['bones'])]


def side_part_target(locks, part_x=-0.028, long_span=(-22, 70), short_span=(-78, -42), el_long=(5, 15), el_short=(16, 24)):
    """HairSample_Male bangs -> neat side part on the character's left.
    * long crown-rooted bangs (> 16 cm): ranked by azimuth; the long side's tips are spread evenly across the
      forehead toward the right temple just above the brows (the sweep), the short side's toward the left temple
    * the short forehead fringe (rooted near the top, ending mid-forehead) is dropped: it read as jagged teeth
    * short temple locks are opened slightly outward so the face stays framed but clear"""
    def ln(L): return float(np.linalg.norm(L['tip'] - L['root']))
    front = [L for L in locks if abs(L['az']) < 80 and (L['el'] > -25 or (abs(L['az']) < 45 and L['el'] > -50))]
    bangs = [L for L in front if ln(L) > 0.16]
    short = [L for L in front if ln(L) <= 0.16]
    lng = sorted([L for L in bangs if L['tip'][0] > part_x], key=lambda L: L['az'])
    sht = sorted([L for L in bangs if L['tip'][0] <= part_x], key=lambda L: L['az'])
    tgt = {}
    for k, L in enumerate(lng):
        u = k / max(len(lng) - 1, 1)
        az2 = long_span[0] + u * (long_span[1] - long_span[0])
        el2 = el_long[0] + (el_long[1] - el_long[0]) * min((abs(az2 - 20) / 50) ** 1.5, 1.0)   # lowest mid-forehead
        tgt[L['i']] = (az2, el2, 0.008)
    for k, L in enumerate(sht):
        u = k / max(len(sht) - 1, 1)
        tgt[L['i']] = (short_span[0] + u * (short_span[1] - short_span[0]), el_short[0] + u * (el_short[1] - el_short[0]), 0.006)
    for L in short:
        if L['tip'][1] > 0.2 * L.get('scale', 1) or L['el'] > 50: tgt[L['i']] = 'drop'      # ahoge (antenna strand)
        elif L['el'] > 19 and abs(L['az']) < 32: tgt[L['i']] = 'drop'                        # forehead teeth
        elif abs(L['az']) > 28: tgt[L['i']] = (L['az'] + 12 * np.sign(L['az']), min(L['el'] + 8, 30), 0.004)
    return lambda L: tgt.get(L['i'])


def recolor_stock_hair(g, mesh, stops, shade):
    mats = sorted({p['material'] for p in g.j['meshes'][g.mesh_index(mesh)]['primitives']})
    cache = {}
    for mi in mats:
        ops.recolor_texture_of(g, mi, '_MainTex', lambda im: ops.gradient_map(im, stops), cache)
        ops.set_mtoon(g, mi, color='#ffffff', shade=shade)


def wave_comb(g, mesh='Hair001.baked', amp_az=7.0, amp_r=0.004, periods=2.2, seed=5, select=None):
    """natural wave: every lock gets a sinusoidal azimuth sway and radial bounce along its length (zero at the
    root), phase-shifted per lock so neighbouring locks form soft curl clumps rather than parallel ripples"""
    h = Head(g); rng = np.random.default_rng(seed)
    me, P, N, UV, J, W, locks = hair_locks(g, h, mesh)
    Q = P - h.H
    for L in locks:
        if select and not select(L): continue
        I = L['I']; v = UV[I, 1]
        sv = np.clip((v - v.min()) / max(v.max() - v.min(), 1e-6), 0, 1)
        ph = rng.random() * 2 * np.pi
        R = Q[I] - h.C; r = np.linalg.norm(R, axis=1); d = R / r[:, None]
        az = np.degrees(np.arctan2(d[:, 0], -d[:, 2])); el = np.degrees(np.arcsin(np.clip(d[:, 1], -1, 1)))
        wv = np.sin(2 * np.pi * periods * sv + ph) * sv ** 0.8
        az = az + amp_az * wv / np.maximum(np.cos(np.radians(el)), 0.35)
        r = r + amp_r * h.scale * np.cos(2 * np.pi * periods * sv + ph) * sv
        Q[I] = h.C + dirv(az, el) * r[:, None]
    used = np.unique(np.concatenate([g.acc(p['indices']) for p in me['primitives']]))
    Q[used] = h.clear(Q[used], 0.002)
    g.set_acc(me['primitives'][0]['attributes']['POSITION'], (Q + h.H).astype(np.float32))


def front_bangs_drop(max_az=64, rear_spikes=False):
    """plan: drop every lock whose tip hangs in front of the face/forehead (for slicked or quiffed styles).
    rear_spikes: comb crown locks whose tips stick up/back (above the crown line) down flat, so they don't read as spikes"""
    def plan(locks):
        def f(L):
            if abs(L['az']) < max_az and L['el'] > -45: return 'drop'
            if rear_spikes and abs(L['az']) >= 100 and L['el'] > 28: return (L['az'], L['el'] - 30, 0.0)   # comb down flat
            return None
        return f
    return plan


def consolidate(g, mesh):
    """make every primitive of a mesh share one vertex buffer (as VRoid exports do); transplanted meshes have
    per-primitive buffers"""
    me = g.j['meshes'][g.mesh_index(mesh)]
    keys = ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')
    if len({p['attributes']['POSITION'] for p in me['primitives']}) == 1: return
    cols = {k: [] for k in keys}; base = 0; idx = []
    for p in me['primitives']:
        n = None
        for k in keys:
            a = g.acc(p['attributes'][k]); cols[k].append(a); n = len(a)
        idx.append(g.acc(p['indices']).astype(np.uint32) + base); base += n
    acc = {}
    for k in keys:
        arr = np.concatenate(cols[k])
        acc[k] = g.add_acc(arr.astype(np.uint16) if k == 'JOINTS_0' else arr.astype(np.float32), target=34962, minmax=(k == 'POSITION'))
    for p, I in zip(me['primitives'], idx):
        p['attributes'] = dict(acc); p['indices'] = g.add_acc(I.reshape(-1), target=34963)


def sweep_back_sides(locks, push=28, lift=6):
    """plan: comb the side locks (beside/above the ears) back toward the nape"""
    tgt = {}
    for L in locks:
        if 55 < abs(L['az']) < 135 and L['el'] > -40:
            tgt[L['i']] = (L['az'] + push * np.sign(L['az']), min(L['el'] + lift, 40), 0.004)
    return lambda L: tgt.get(L['i'])
