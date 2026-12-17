#!/usr/bin/env python3
"""HAEON redesign v2: eye-region geometry (tareme / puppy eyes), applied to a finished HAEON VRM.

Reuses tools/idolforge/face_sculpt.Face for landmarks and the boundary fade, and its morph rule
(new delta = F(P + D) - F(P)), so blink, eye-smile, surprise and every viseme are re-derived through the same map.
Vertex classes are deformed differently:

  skin, eye white, liner, lashes   a smooth spatial field around each eye (normalised by the eye-white size):
      droop        outer corner down (metres at the corner), fading toward the inner corner and away from the lids
      tail         extra droop of the outer third only (upper lash tail and liner wing follow the corner down)
      open         taller opening (scale of the lid band only; the brow level barely moves)
      lower_round  lower lid pushed down at its middle (rounder, softer lower lid)
      upper_round  upper lid lifted at its middle (a domed lid instead of an upswept outer flick)
      wide         horizontal scale
  iris, highlight, EyeExtra   rigid per eye: follow the field at the iris centre, then uniform `iris` scale (stays
      round; a non-uniform lid scale would make the iris oval); `iris_drop` lowers it onto the lower lid
  brows        own rule: `brow_lift` (all), `brow_outer_drop` (tail down, softer and kinder), `brow_flat` (less arch)

  .venv/bin/python experiments/haeon_v2/eye_shape.py IN.vrm OUT.vrm '{"droop":0.002,...}'
Deterministic.
"""
import json
import os
import sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../.."))
sys.path.insert(0, os.path.join(ROOT, "tools/idolforge"))
import face_sculpt  # noqa: E402
from face_sculpt import _sstep  # noqa: E402
from glb import GLB  # noqa: E402

RIGID = ("EyeIris", "EyeHighlight", "EyeExtra")


class EyeShape(face_sculpt.Face):
    def __init__(self, g):
        super().__init__(g)
        n = len(self.Q0)
        self.cls = np.zeros(n, np.int8)                      # 0 field, 1 rigid iris, 2 brow
        for k in RIGID:
            self.cls[self.vids(k)] = 1
        self.cls[self.vids("FaceBrow")] = 2
        ew = self.Q0[self.vids("EyeWhite")]
        ir = self.Q0[self.cls == 1]
        br = self.Q0[self.vids("FaceBrow")]
        self.E = {}
        for sd in (-1, 1):
            w = ew[np.sign(ew[:, 0]) == sd]
            i = ir[np.sign(ir[:, 0]) == sd]
            b = br[np.sign(br[:, 0]) == sd]
            c = (w.min(0) + w.max(0)) / 2
            self.E[sd] = dict(c=c, hw=(w[:, 0].max() - w[:, 0].min()) / 2, hh=(w[:, 1].max() - w[:, 1].min()) / 2,
                              ic=np.array([i[:, 0].mean(), c[1], i[:, 2].mean()]),
                              bx0=np.abs(b[:, 0]).min(), bx1=np.abs(b[:, 0]).max())
        self.fade = self._fade_open_eyes()

    def _fade_open_eyes(self):
        """face_sculpt's boundary fade treats the skin's eye openings as open mesh boundaries, which pins every edit
        to zero at the lids (eye whites and irises hardly moved). Here only the outer boundary (neck rim, ears)
        and the mouth opening count, as in group_refine.build._fade_mouth_interior."""
        g, P = self.g, self.Q0
        ps = [p for p in self.me["primitives"] if "Face_00_SKIN" in g.j["materials"][p["material"]]["name"]]
        I = np.concatenate([g.acc(p["indices"]).astype(np.int64).reshape(-1, 3) for p in ps])
        key = np.round(P * 2e4).astype(np.int64)
        _, mid = np.unique(key, axis=0, return_inverse=True)
        mid = mid.reshape(-1)
        E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
        u, cnt = np.unique(np.sort(mid[E], 1), axis=0, return_counts=True)
        bnd = np.unique(u[cnt == 1])
        first = {}
        for i, m in enumerate(mid):
            first.setdefault(m, i)
        Bp = P[[first[b] for b in bnd]]
        keep = np.ones(len(Bp), bool)
        for sd in (-1, 1):
            e = self.E[sd]
            keep &= ~((np.abs(Bp[:, 0] - e["c"][0]) < 2.2 * e["hw"]) & (np.abs(Bp[:, 1] - e["c"][1]) < 3.0 * e["hh"]))
        m = self.mouth
        keep &= ~((np.abs(Bp[:, 0] - m[0]) < 0.04 * self.s) & (np.abs(Bp[:, 1] - m[1]) < 0.02 * self.s))
        Bp = Bp[keep]
        d = np.full(len(P), 9.0)
        for k in range(0, len(Bp), 64):
            d = np.minimum(d, np.linalg.norm(P[:, None, :] - Bp[None, k:k + 64, :], axis=2).min(1))
        fade = _sstep(d / (0.022 * self.s)) * _sstep((-P[:, 2] - 0.005 * self.s) / (0.03 * self.s))
        return fade

    def eye_field(self, Q, R):
        """skin-class map (head-local points) for both eyes"""
        X = Q.copy()
        for sd in (-1, 1):
            e = self.E[sd]
            d = Q - e["c"]
            u = sd * d[:, 0] / e["hw"]                       # outward: 0 centre, 1 outer corner, -1 inner corner
            v = d[:, 1] / e["hh"]                            # up: 1 upper lid, -1 lower lid
            r = np.sqrt((u / 1.5) ** 2 + (v / 2.0) ** 2)
            w = _sstep((1.9 - r) / 0.9) * _sstep((0.03 * self.s - d[:, 2]) / (0.02 * self.s))   # front of the face only
            band = _sstep((3.2 - np.abs(v)) / 2.2)           # lid band (fades before the brow)
            hz = np.clip(1 - np.clip(u, -1.2, 1.2) ** 2 / 1.44, 0, 1)
            outer = _sstep((u + 0.2) / 1.2)
            dy = (R.get("open", 1.0) - 1) * e["hh"] * np.clip(v, -1.6, 1.6) * band
            dy -= R.get("droop", 0.0) * self.s * outer * band
            dy -= R.get("tail", 0.0) * self.s * _sstep((u - 0.45) / 0.9) * band      # outer third (lash tail)
            dy -= R.get("lower_round", 0.0) * self.s * hz * _sstep(-v / 0.9) * _sstep((3.0 + v) / 1.8)
            dy += R.get("upper_round", 0.0) * self.s * hz * _sstep(v / 0.9) * _sstep((3.0 - v) / 1.8)
            dx = (R.get("wide", 1.0) - 1) * d[:, 0] * band
            X[:, 0] += dx * w
            X[:, 1] += dy * w
        return X

    def map(self, Q, cls, R):
        out = self.eye_field(Q, R)
        for sd in (-1, 1):
            e = self.E[sd]
            m = (cls == 1) & (np.sign(Q[:, 0]) == sd)
            if m.any():
                c0 = e["ic"]
                c1 = self.eye_field(c0[None], R)[0]
                c1 = c1 - np.array([0, R.get("iris_drop", 0.0) * self.s, 0])   # iris rests on the lower lid
                out[m] = c1 + (Q[m] - c0) * np.array([R.get("iris", 1.0), R.get("iris", 1.0), 1.0])
            m = (cls == 2) & (np.sign(Q[:, 0]) == sd)
            if m.any():
                t = np.clip((np.abs(Q[m, 0]) - e["bx0"]) / (e["bx1"] - e["bx0"]), 0, 1)   # 0 inner end, 1 tail
                o = Q[m].copy()
                o[:, 1] += R.get("brow_lift", 0.0) * self.s
                o[:, 1] -= R.get("brow_outer_drop", 0.0) * self.s * _sstep((t - 0.35) / 0.65)
                o[:, 1] -= R.get("brow_flat", 0.0) * self.s * np.sin(np.pi * t)
                out[m] = o
        return out

    def apply(self, R, log=print):
        g = self.g
        F = self.fade[:, None]
        base, cls = self.Q0, self.cls
        new = base + F * (self.map(base, cls, R) - base)
        done = {}
        for p in self.me["primitives"]:
            for t in p.get("targets", []):
                a = t["POSITION"]
                if a in done:
                    continue
                D = g.acc(a).astype(float)
                nz = np.abs(D).sum(1) > 0
                Dn = D.copy()
                if nz.any():
                    moved = base[nz] + D[nz]
                    Dn[nz] = moved + F[nz] * (self.map(moved, cls[nz], R) - moved) - new[nz]
                done[a] = Dn
        for a, Dn in done.items():
            g.set_acc(a, Dn.astype(np.float32))
        g.set_acc(self.p0["attributes"]["POSITION"], (new + self.H).astype(np.float32))
        mv = np.linalg.norm(new - base, axis=1)
        msg = f"eye shape: max move {mv.max() * 1000:.2f} mm, {int((mv > 1e-4).sum())} verts, {len(done)} morphs re-derived"
        log(msg)
        return msg


def apply(in_path, out_path, R):
    g = GLB(in_path)
    msg = EyeShape(g).apply(R)
    g.save(out_path)
    return msg


if __name__ == "__main__":
    apply(sys.argv[1], sys.argv[2], json.loads(sys.argv[3]))
