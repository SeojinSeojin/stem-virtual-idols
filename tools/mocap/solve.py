"""Landmarks -> local joint rotations of the normalized VRM humanoid.

raw_motion():   direct per-frame retarget (no filtering, limits or contacts): the baseline "raw extracted" clip.
Skeleton:       the structured parameters repair.py works on (torso frames, hinge limbs, wrists, feet), and pose().

Arms and legs use the hinge model of Idol.solve2 (src/web/src/character.js): the upper bone maps (rest direction, rest
hinge axis) to (limb direction, flexion-plane normal) and the lower bone only turns about that hinge.
"""
import numpy as np
from mathx import *

FLIP = np.array([1, -1, -1.])     # MediaPipe world: x image-right, y down, z away from camera -> char space
SIDES = ('left', 'right')
L = dict(sh=(11, 12), el=(13, 14), wr=(15, 16), hip=(23, 24), kn=(25, 26), an=(27, 28), heel=(29, 30), toe=(31, 32), pinky=(17, 18), index=(19, 20), ear=(7, 8))
RELAX = np.array([[17, 19, 22], [22, 25, 28], [26, 29, 33], [31, 35, 39]], float)  # existing HS.relax curls, degrees
THUMB_RELAX = np.array([32., 24, 10, 22])                # thumb of a relaxed hand, in the terms of curls()
THUMB = [(-8, 35), (-5, 45), (-5, 60), (-5, 45)]         # closing range of the three thumb joints and of the base in front of the palm
BLEND = dict(aa=('jawOpen',), smile=('mouthSmileLeft', 'mouthSmileRight'), frown=('mouthFrownLeft', 'mouthFrownRight'), pucker=('mouthPucker',), funnel=('mouthFunnel',),
             browUp=('browInnerUp', 'browOuterUpLeft', 'browOuterUpRight'), browDown=('browDownLeft', 'browDownRight'), wide=('eyeWideLeft', 'eyeWideRight'), blink=('eyeBlinkLeft', 'eyeBlinkRight'))


def pick(P, k):
    return P[:, L[k][0]], P[:, L[k][1]]


def trunk(P):
    lh, rh = pick(P, 'hip')
    ls, rs = pick(P, 'sh')
    return unit((ls + rs) / 2 - (lh + rh) / 2), unit(lh - rh), unit(ls - rs)


def frame_yx(y, x):
    """orthonormal frame with y exact and x as close as possible; columns x,y,z"""
    y = unit(y)
    x = ortho(x, y)
    return np.stack([x, y, np.cross(x, y)], -1)


def palm(h, s):
    """world hand landmarks (T,21,3, char space) -> hand frame relative to a palm-down T-pose hand"""
    f = unit(h[:, 9] - h[:, 0])
    across = h[:, 5] - h[:, 17]
    x = f if s == 'left' else -f
    z = ortho(across, x)
    return np.stack([x, np.cross(z, x), z], -1)


def curls(h, s):
    """(T,4,3) finger flexion and (T,4) thumb pose, degrees. Thumb: angle to the fingers in the palm plane of its three
    segments (base, middle, tip), and how far it stands in front of the palm"""
    F = palm(h, s)
    f = F[:, :, 0] * (1 if s == 'left' else -1)
    n = F[:, :, 1]
    out = np.zeros((len(h), 4, 3))
    for i, b in enumerate((5, 9, 13, 17)):
        d = [unit(h[:, b + k + 1] - h[:, b + k]) for k in range(3)]
        out[:, i, 0] = np.arctan2(-np.sum(d[0] * n, -1), np.sum(d[0] * f, -1))
        for k in (1, 2):
            out[:, i, k] = np.arccos(np.clip(np.sum(d[k - 1] * d[k], -1), -1, 1))
    z = F[:, :, 2]
    t = [unit(h[:, k + 1] - h[:, k]) for k in range(1, 4)]
    thumb = [np.arctan2(np.sum(v * z, -1), np.sum(v * f, -1)) for v in t] + [np.arcsin(np.clip(-np.sum(unit(h[:, 3] - h[:, 1]) * n, -1), -1, 1))]
    return np.degrees(out), np.degrees(np.stack(thumb, -1))


def finger_locals(local, c, th, s, rig):
    sg = 1 if s == 'left' else -1
    for i, f in enumerate(('Index', 'Middle', 'Ring', 'Little')):
        for k, g in enumerate(('Proximal', 'Intermediate', 'Distal')):
            b = s + f + g
            if b in rig:
                local[b] = axis_rot(Z, np.radians(-sg * c[:, i, k]))
    if s + 'ThumbDistal' not in rig or s + 'ThumbIntermediate' not in rig:
        return
    # the rest thumb stands about 45 degrees off the fingers; +y (left hand) closes it towards them
    d = rig.off[rig.idx[s + 'ThumbIntermediate']]
    a0 = np.degrees(np.arctan2(d[2], d[0] * sg))
    r1 = np.clip(a0 - th[:, 0], *THUMB[0])
    r2 = np.clip(a0 - r1 - th[:, 1], *THUMB[1])
    r3 = np.clip(a0 - r1 - r2 - th[:, 2], *THUMB[2])
    turn = lambda a: axis_rot(Y, np.radians(sg * a))
    front = axis_rot(unit(np.cross(d * [1, 0, 1], [0, -1, 0])), np.radians(np.clip(th[:, 3], *THUMB[3])))
    local[s + 'ThumbProximal'] = turn(r1) @ front
    local[s + 'ThumbIntermediate'], local[s + 'ThumbDistal'] = turn(r2), turn(r3)


def head_frame(d):
    M = d['face_mat'][:, :3, :3].astype(float)
    return M / np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9)


def camera_translation(img, world, vis, W, H, f, tz=None):
    """per-frame translation T that projects world landmarks (MediaPipe axes) onto their image positions; pinhole, focal f px"""
    idx = [11, 12, 23, 24, 25, 26, 27, 28]
    u = img[:, idx, 0] - W / 2
    v = img[:, idx, 1] - H / 2
    p = world[:, idx]
    w = np.clip(np.nan_to_num(vis[:, idx]), 0.01, 1)
    n = len(img)
    A = np.zeros((n, 2 * len(idx), 3))
    b = np.zeros((n, 2 * len(idx)))
    A[:, ::2, 0] = f
    A[:, ::2, 2] = -u
    b[:, ::2] = u * p[..., 2] - f * p[..., 0]
    A[:, 1::2, 1] = f
    A[:, 1::2, 2] = -v
    b[:, 1::2] = v * p[..., 2] - f * p[..., 1]
    ww = np.repeat(w, 2, 1)
    A, b = np.nan_to_num(A * ww[..., None]), np.nan_to_num(b * ww)
    if tz is not None:
        b = b - A[:, :, 2] * tz[:, None]
        A = A[:, :, :2]
    AtA = tr(A) @ A + 1e-6 * np.eye(A.shape[-1])
    x = np.linalg.solve(AtA, np.einsum('nji,nj->ni', A, b)[..., None])[..., 0]
    return x if tz is None else np.concatenate([x, tz[:, None]], 1)


def direct_limb(PQ, d1, s1, limb):
    """naive two-bone retarget: each bone swings minimally from its parent's frame (any bend direction)"""
    l1 = swing(limb['d'], unit(ap(tr(PQ), d1)))
    W1 = PQ @ l1
    l2 = swing(limb['d2'], unit(ap(tr(W1), s1)))
    return l1, l2, W1 @ l2


def hold_last(a, ok):
    i = np.where(ok, np.arange(len(a)), -1)
    i = np.maximum.accumulate(i)
    first = np.argmax(ok) if ok.any() else 0
    return a[np.where(i < 0, first, i)]


def raw_motion(d, rig, W, H, f):
    ok = np.isfinite(d['world'][:, 0, 0])
    w0 = hold_last(d['world'], ok).astype(float)
    P = w0 * FLIP
    up, hx, sx = trunk(P)
    pel, che = frame_yx(up, hx), frame_yx(up, sx)
    loc = {'hips': pel}
    rel = rotvec(tr(pel) @ che)
    n = len(P)
    for b, k in (('spine', .4), ('chest', .35), ('upperChest', .25)):
        loc[b] = from_rotvec(rel * k)
    fok = d['face_ok'] > 0
    hd = hold_last(np.nan_to_num(head_frame(d)), fok) if fok.any() else che
    hr = rotvec(tr(che) @ hd)
    loc['neck'], loc['head'] = from_rotvec(hr * .4), from_rotvec(hr * .6)
    for i, s in enumerate(SIDES):
        S, E, Wr = P[:, L['sh'][i]], P[:, L['el'][i]], P[:, L['wr'][i]]
        loc[s + 'UpperArm'], loc[s + 'LowerArm'], FA = direct_limb(che, unit(E - S), unit(Wr - E), rig.limb[s + 'Arm'])
        hk = d['hand_score'][:, i] > 0
        if hk.any():
            h = hold_last(np.nan_to_num(d['hand'][:, i]), hk).astype(float) * FLIP
            loc[s + 'Hand'] = tr(FA) @ palm(h, s)
            c, th = curls(h, s)
            finger_locals(loc, c, th, s, rig)
        Hp, K, A = P[:, L['hip'][i]], P[:, L['kn'][i]], P[:, L['an'][i]]
        loc[s + 'UpperLeg'], loc[s + 'LowerLeg'], SH = direct_limb(pel, unit(K - Hp), unit(A - K), rig.limb[s + 'Leg'])
        fz = unit(P[:, L['toe'][i]] - P[:, L['heel'][i]])
        y = ortho(-unit(A - K), fz)
        loc[s + 'Foot'] = tr(SH) @ np.stack([np.cross(y, fz), y, fz], -1)
    img = hold_last(d['img'], ok).astype(float)
    T = camera_translation(img, w0, d['vis'], W, H, f)
    k = rig.leg / leg_length(P, d['vis'])
    hips = T * FLIP * k
    hips[:, [0, 2]] -= np.median(hips[:, [0, 2]], 0)
    Rw, Pw = rig.fk(loc, hips * 1.0)
    low = rig.soles(Rw, Pw)[..., 1].min((1, 2))
    hips[:, 1] -= np.median(low)       # one constant offset: median lowest foot on the floor
    return loc, hips


def leg_length(P, vis):
    v = np.nan_to_num(vis)
    o = []
    for i in (0, 1):
        a, b, c = L['hip'][i], L['kn'][i], L['an'][i]
        l = np.linalg.norm(P[:, a] - P[:, b], axis=-1) + np.linalg.norm(P[:, b] - P[:, c], axis=-1)
        g = np.minimum(np.minimum(v[:, a], v[:, b]), v[:, c]) > 0.5
        if g.sum() > 5:
            o.append(np.median(l[g]))
    return float(np.mean(o)) if o else 0.8


def steady_angle(cs, w, fps, fc, lim=None):
    """angle of a smoothed (cos, sin) track; a second pass on the unwrapped angle removes whips where the vector passes near zero"""
    a = np.unwrap(np.arctan2(cs[:, 1], cs[:, 0]))
    a -= 2 * np.pi * np.round(np.median(a) / (2 * np.pi))
    if lim is not None:
        lo, hi = np.radians(lim if np.ndim(lim) else (-lim, lim))
        a = np.clip(a, lo, hi)
    return smooth(a, np.clip(w, 0, 1) * np.clip(np.hypot(cs[:, 0], cs[:, 1]), 0, 1) ** 2 + 0.06, fps, fc)


def limb_params(PQ, d1, s1, w, rest, fps, fc, twist_lim, hint=None, hint_w=0.0):
    """measured directions -> (d1, psi, flex): direction, hinge twist relative to the natural hinge, signed flexion.
    The flexion plane is unreliable when the limb is nearly straight, so psi is weighted by sin^2(flexion)."""
    dl, hl = rest['d'], rest['h']
    h0 = ap(PQ @ swing(dl, unit(ap(tr(PQ), d1))), hl)       # natural hinge: minimal swing from rest
    e2 = np.cross(d1, h0)
    c = np.cross(d1, s1)
    sn = np.linalg.norm(c, axis=-1)
    a = np.arctan2(np.sum(c * e2, -1), np.sum(c * h0, -1))
    wt = np.clip(w, 0, 1) * np.clip((sn - 0.17) / 0.5, 0, 1) ** 2
    cs = np.stack([np.cos(a), np.sin(a)], -1) * wt[:, None] + np.array([1.0, 0]) * 0.03
    tot = wt + 0.03
    if hint is not None:
        b = np.arctan2(np.sum(hint * e2, -1), np.sum(hint * h0, -1))
        cs = cs + np.stack([np.cos(b), np.sin(b)], -1) * hint_w[:, None]
        tot = tot + hint_w
    tot = some(tot)
    cs = smooth(cs / tot[:, None], tot, fps, fc)
    psi = steady_angle(cs, tot, fps, fc, twist_lim)
    return psi, h0


def hinge_frame(PQ, d1, psi, rest):
    """world frame of the upper bone for direction d1 and twist psi; also its hinge axis"""
    dl, hl = rest['d'], rest['h']
    h0 = ap(PQ @ swing(dl, unit(ap(tr(PQ), d1))), hl)
    h0 = ortho(h0, d1)
    h = h0 * np.cos(psi)[:, None] + np.cross(d1, h0) * np.sin(psi)[:, None]
    return basis(d1, h) @ basis(dl, hl).T, h


def flexion(d1, s1, h):
    """signed hinge angle from the upper direction to the lower one (negative = hyperextension)"""
    f = np.cross(h, d1)
    return np.arctan2(np.sum(s1 * f, -1), np.sum(s1 * d1, -1))
