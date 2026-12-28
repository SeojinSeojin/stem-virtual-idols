"""Vectorized rotation helpers and the confidence-weighted smoother."""
import numpy as np
from scipy.linalg import solveh_banded
from scipy.spatial.transform import Rotation as R

X, Y, Z = np.eye(3)


def unit(v, eps=1e-9):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), eps)


def dot(a, b):
    return np.sum(a * b, -1, keepdims=True)


def ortho(v, d):
    """component of v perpendicular to unit d, normalized"""
    return unit(v - dot(v, d) * d)


def basis(x, y):
    """columns x, y (already orthonormal), x cross y"""
    return np.stack([x, y, np.cross(x, y)], -1)


def frame_xy(x, y):
    """orthonormal frame keeping x exactly, y as close as possible"""
    x = unit(x)
    y = ortho(y, x)
    return basis(x, y)


def axis_rot(axis, ang):
    return R.from_rotvec(np.asarray(axis) * np.asarray(ang)[..., None]).as_matrix()


def tr(m):
    return np.swapaxes(m, -1, -2)


def ap(m, v):
    return np.einsum('...ij,...j->...i', m, v)


def swing(d0, d1):
    """minimal rotation taking unit d0 (3,) to unit d1 (T,3)"""
    c = np.cross(np.broadcast_to(d0, d1.shape), d1)
    s = np.linalg.norm(c, axis=-1)
    a = np.arctan2(s, d1 @ d0)
    ax = np.where(s[:, None] > 1e-6, c / np.maximum(s, 1e-9)[:, None], ortho(np.array([0.3, 0.5, 0.8]), d0))
    return axis_rot(ax, a)


def smooth(y, w, fps, fc, d=2, prior=0.01):
    """Weighted Whittaker smoother: min sum w (x-y)^2 + lam |D^d x|^2. Zero phase; fc is the -6 dB cutoff in Hz.
    Low-confidence samples barely count, so gaps are bridged by the smoothest path between confident samples;
    a weak pull to linear interpolation keeps long gaps from ballooning. y: (T,...), w: (T,) or (T,1..)."""
    T = len(y)
    if T < d + 2:
        return np.nan_to_num(y)
    shape = y.shape
    y = y.reshape(T, -1).astype(float)
    w = np.broadcast_to(np.asarray(w, float).reshape(T, -1), (T, y.shape[1])) if np.ndim(w) > 1 and np.asarray(w).reshape(T, -1).shape[1] in (1, y.shape[1]) else np.repeat(np.asarray(w, float).reshape(T, 1), y.shape[1], 1)
    lam = (2 * np.sin(np.pi * min(fc, fps * 0.45) / fps)) ** (-2.0 * d)
    c = np.array([1.0])
    for _ in range(d):
        c = np.convolve(c, [1, -1])
    pen = np.zeros((d + 1, T))
    for i in range(T - d):
        for a in range(d + 1):
            for b in range(a, d + 1):
                pen[d - (b - a), i + b] += c[a] * c[b]
    out = np.empty_like(y)
    t = np.arange(T)
    cache = {}
    for k in range(y.shape[1]):
        wk = np.where(np.isfinite(y[:, k]), np.clip(w[:, k], 0, None), 0)
        good = wk > 0.05
        if not good.any():
            out[:, k] = np.nan
            continue
        fill = np.interp(t, t[good], y[good, k])
        yk = np.where(np.isfinite(y[:, k]), y[:, k], fill)
        A = lam * pen
        A = A.copy()
        A[d] += wk + prior
        out[:, k] = solveh_banded(A, wk * yk + prior * fill)
    return out.reshape(shape)


def some(w):
    """weights for smooth(), which drops anything below 0.05: a track that was never seen counts evenly instead of vanishing (NaN)"""
    return w if (w > 0.05).any() else w + 0.06


def robust(y, w, fps, fc, floor, d=2):
    """smooth(), then down-weight samples far from the fit (landmark glitches) and refit. y: (T,J,3), w: (T,J)"""
    # start from a running median, so that a confident one- or two-frame glitch cannot drag the first fit towards itself
    k = max(2, int(round(0.08 * fps)))
    v = np.where(w[..., None] > 0.05, y, np.nan)
    v = np.concatenate([np.full((k,) + y.shape[1:], np.nan), v, np.full((k,) + y.shape[1:], np.nan)])
    v = np.stack([v[i:i + len(y)] for i in range(2 * k + 1)])
    ok = np.isfinite(v).any(0)
    med = np.nanmedian(np.where(ok, v, 0), axis=0)
    x = smooth(med.reshape(len(y), -1), np.where(ok, np.maximum(w[..., None], 0.05), 0).reshape(len(y), -1), fps, fc * 0.6, d).reshape(y.shape)
    for _ in range(3):
        r = np.linalg.norm(np.nan_to_num(y) - x, axis=-1)
        s = np.maximum(3.0 * np.nanmedian(np.where(w > 0.05, r, np.nan), axis=0), floor)
        g = np.minimum(1, (s / np.maximum(r, 1e-6)) ** 2)
        x = smooth(y.reshape(len(y), -1), np.repeat((w * g)[..., None], 3, -1).reshape(len(y), -1), fps, fc, d).reshape(y.shape)
    return x, w * g


def smooth_rot(M, w, fps, fc):
    """smooth a (T,3,3) rotation track through its first two columns"""
    x = smooth(np.concatenate([M[:, :, 0], M[:, :, 1]], 1), w, fps, fc)
    return frame_xy(x[:, :3], x[:, 3:])


def rotvec(M):
    return R.from_matrix(M).as_rotvec()


def from_rotvec(v):
    return R.from_rotvec(v).as_matrix()


def runs(mask):
    """[(start, end_exclusive)] of True runs"""
    m = np.concatenate([[0], np.asarray(mask, int), [0]])
    e = np.diff(m)
    return list(zip(np.where(e == 1)[0], np.where(e == -1)[0]))


def clean_mask(m, min_on, max_gap):
    m = np.asarray(m, bool).copy()
    for a, b in runs(~m):
        if b - a <= max_gap and a > 0 and b < len(m):
            m[a:b] = True
    for a, b in runs(m):
        if b - a < min_on:
            m[a:b] = False
    return m


def seg_seg(p1, q1, p2, q2):
    """closest points between segments (batched): distance vector p-q, parameters s, t"""
    d1, d2, r = q1 - p1, q2 - p2, p1 - p2
    a, e, f = np.sum(d1 * d1, -1), np.sum(d2 * d2, -1), np.sum(d2 * r, -1)
    b, c = np.sum(d1 * d2, -1), np.sum(d1 * r, -1)
    a, e = np.maximum(a, 1e-9), np.maximum(e, 1e-9)
    den = a * e - b * b
    s = np.where(den > 1e-9, np.clip((b * f - c * e) / np.maximum(den, 1e-9), 0, 1), 0)
    t = (b * s + f) / e
    s = np.where(t < 0, np.clip(-c / a, 0, 1), np.where(t > 1, np.clip((b - c) / a, 0, 1), s))
    t = np.clip(t, 0, 1)
    return (p1 + d1 * s[..., None]) - (p2 + d2 * t[..., None]), s, t
