"""Automatic motion repair. Works on a structured pose (torso frames, hinge limbs, wrists, feet, root), so most defects are
impossible by construction instead of being patched afterwards:

 1 left/right swap correction, glitch rejection, confidence-weighted smoothing and gap recovery on the landmarks
 2 gravity calibration (camera pitch/roll) from upright frames
 3 hinge elbows/knees (no hyperextension), anatomical limits
 4 self-collision push-out for arms and legs against capsules measured on the character
 5 ground fit with real airtime, contact detection, foot locking (root first, leg IK for the rest)
 6 quaternion sign continuity
"""
import json
from pathlib import Path
import numpy as np
from mathx import *
import solve as S
from solve import SIDES, FLIP, L

LIM = json.loads((Path(__file__).parent / 'limits.json').read_text())
MARGIN = 0.97     # repair aims slightly inside the limits so rounding and playback stay inside
PAIRS = [(a, a + 1) for a in range(7, 33, 2)] + [(1, 4), (2, 5), (3, 6)] + [(9, 10)][:0]


def swap_idx():
    m = np.arange(33)
    for a, b in PAIRS:
        m[a], m[b] = b, a
    return m


def fix_swaps(d):
    """two-state Viterbi: the body model sometimes exchanges left and right for a few frames"""
    m = swap_idx()
    P = np.nan_to_num(d['world'].astype(float))
    ok = np.isfinite(d['world'][:, 0, 0])
    Q = np.stack([P, P[:, m]], 1)
    n = len(P)
    c = np.zeros((n, 2))
    bk = np.zeros((n, 2), int)
    c[0] = [0, 1]
    core = [11, 12, 23, 24, 25, 26, 27, 28]
    for t in range(1, n):
        if not (ok[t] and ok[t - 1]):
            bk[t], c[t] = [0, 0], [c[t - 1].min(), c[t - 1].min() + 1]
            bk[t] = c[t - 1].argmin()
            continue
        e = np.linalg.norm(Q[t][:, None, core] - Q[t - 1][None, :, core], axis=-1).mean(-1)
        tot = c[t - 1][None] + e
        bk[t] = tot.argmin(1)
        c[t] = tot.min(1) + [0, 0.02]
    s = np.zeros(n, int)
    s[-1] = c[-1].argmin()
    for t in range(n - 1, 0, -1):
        s[t - 1] = bk[t, s[t]]
    sw = s == 1
    if sw.mean() > 0.4:      # an actual long back view is not a swap
        sw[:] = False
    d = {k: (v.copy() if isinstance(v, np.ndarray) else v) for k, v in d.items()}
    for k in ('world', 'img'):
        d[k][sw] = d[k][sw][:, m]
    d['vis'][sw] = d['vis'][sw][:, m]
    for k in ('hand', 'hand_score'):
        d[k][sw] = d[k][sw][:, ::-1]
    return d, int(sw.sum())


def clamp_rot(M, lim):
    """limit pitch/yaw/roll as rotation-vector components (continuous everywhere, unlike Euler angles near 90 degrees)"""
    b = np.radians(np.asarray(lim, float))
    return from_rotvec(np.clip(rotvec(M), -b, b))


def twist_range(k):
    """(lo, hi) degrees for the hinge twist of a limb. limits.json gives the left side; the right side is its mirror image.
    The arm range is one-sided because sleeves tear open at the front of the shoulder well before the joint's own limit."""
    lo, hi = np.array(LIM['hinge_twist_arm' if k.endswith('Arm') else 'hinge_twist_leg'], float) * MARGIN
    return (lo, hi) if k.startswith('left') else (-hi, -lo)


def clip_twist(k, psi, d1, s1):
    """keep the hinge twist in range. A nearly straight arm gets a tighter forward limit: its bend plane is hardly visible in
    the video and hardly moves the hand, but the twist would still pull the sleeve off the shoulder."""
    lo, hi = np.radians(twist_range(k))
    if k.endswith('Arm'):
        u = np.clip((np.degrees(np.arccos(np.clip(np.sum(d1 * s1, -1), -1, 1))) - 40) / 50, 0, 1)
        tight = np.radians(LIM['arm_twist_straight'] * MARGIN)
        if k.startswith('left'):
            hi = tight + (hi - tight) * u
        else:
            lo = -tight + (lo + tight) * u
    return np.clip(psi, lo, hi)


def limit_arm(d1, che, sg):
    v = ap(tr(che), d1)
    v[:, 2] = np.maximum(v[:, 2], -LIM['elbow_behind'] * 0.92)
    x = np.maximum(v[:, 0] * sg, -LIM['upper_arm_across'] * MARGIN)
    fixed = np.stack([x * sg, v[:, 1], v[:, 2]], 1)
    # keep the clamped components, rescale the rest
    n = np.linalg.norm(fixed, axis=1)
    zc = v[:, 2] <= -LIM['elbow_behind'] * 0.92 + 1e-9
    r = np.sqrt(np.maximum(1 - fixed[:, 2] ** 2, 0)) / np.maximum(np.linalg.norm(fixed[:, :2], axis=1), 1e-6)
    out = np.where(zc[:, None], np.stack([fixed[:, 0] * r, fixed[:, 1] * r, fixed[:, 2]], 1), fixed / n[:, None])
    return ap(che, unit(out))


def limit_leg(d1, pel, sg):
    v = ap(tr(pel), d1)
    a, b = np.radians(np.array(LIM['hip_flex']) * MARGIN), np.radians(np.array(LIM['hip_abduct']) * MARGIN)
    fl = np.arctan2(v[:, 2], -v[:, 1])
    ab = np.clip(np.arcsin(np.clip(v[:, 0] * sg, -1, 1)), *b)
    fl = np.where(fl < -np.pi / 2 - 0.6, fl + 2 * np.pi, fl)
    fl = np.clip(fl, *a)
    return ap(pel, np.stack([np.sin(ab) * sg, -np.cos(ab) * np.cos(fl), np.cos(ab) * np.sin(fl)], 1))


def hanging(d1, flex):
    """1 for an arm that hangs straight down, 0 once it is raised 45 degrees or bent 50"""
    down = np.degrees(np.arccos(np.clip(-d1[:, 1], -1, 1)))
    return np.clip((45 - down) / 25, 0, 1) * np.clip((50 - np.degrees(flex)) / 25, 0, 1)


WRIST_GAIN = 0.5        # share of a small wrist bend that is kept, see soften_wrist()


def soften_wrist(rv):
    """The hand and body models disagree on the forearm direction, so nearly straight wrists come out bent about twice as far as they
    look in the picture. Small bends are reduced; beyond 60 degrees (a hand pushing on the floor, a posed wrist) they are kept."""
    a = np.degrees(np.linalg.norm(rv, axis=1, keepdims=True))
    u = np.clip((a - 25) / 35, 0, 1)
    return rv * (WRIST_GAIN + (1 - WRIST_GAIN) * u * u * (3 - 2 * u))

class Pose:
    """structured pose for the whole clip"""

    def __init__(self, rig, n):
        self.rig, self.n = rig, n
        self.d, self.psi, self.fx = {}, {}, {}      # per limb key: 'leftArm', 'rightLeg', ...
        self.hand, self.foot, self.curl, self.thumb = {}, {}, {}, {}
        self.hips = np.zeros((n, 3))

    def locals(self):
        rig, loc = self.rig, {}
        loc['hips'] = self.pel
        rv = rotvec(tr(self.pel) @ self.che)
        ks = (('spine', .4), ('chest', .35), ('upperChest', .25)) if 'upperChest' in rig else (('spine', .5), ('chest', .5))
        for b, k in ks:
            loc[b] = from_rotvec(rv * k)
        hr = rotvec(tr(self.che) @ self.head)
        loc['neck'], loc['head'] = from_rotvec(hr * .4), from_rotvec(hr * .6)
        for i, s in enumerate(SIDES):
            sg = 1 if s == 'left' else -1
            k = s + 'Arm'
            # scapulohumeral rhythm: the shoulder girdle lifts as the arm goes overhead
            el = np.arcsin(np.clip(ap(tr(self.che), self.d[k])[:, 1], -1, 1))
            u = np.clip(el / np.radians(75), 0, 1)
            sh = axis_rot(Z, sg * np.radians(16) * u * u * (3 - 2 * u))
            loc[s + 'Shoulder'] = sh
            U, h = hinge_world(self, k)
            loc[s + 'UpperArm'] = tr(self.che @ sh) @ U
            low = axis_rot(self.rig.limb[k]['h'], self.fx[k])
            Rl = U @ low
            tw, sw = twist_swing(tr(Rl) @ self.hand[s])
            tw = np.unwrap(tw)                                                  # crossing 180 deg must not jump to the opposite limit
            tw = tw - 2 * np.pi * np.round(np.median(tw) / (2 * np.pi))
            tw = np.clip(tw, *(np.radians(LIM['forearm_twist'] * MARGIN) * np.array([-1, 1])))
            e = rotvec(sw)
            e[:, 0] = 0
            e[:, 1] = np.clip(e[:, 1], *(np.radians(LIM['wrist_dev'] * MARGIN) * np.array([-1, 1])))
            e[:, 2] = np.clip(e[:, 2], *(np.radians(LIM['wrist_flex'] * MARGIN) * np.array([-1, 1])))
            pro = axis_rot(self.rig.limb[s + 'Arm']['d2'] * sg, tw * 0.6)       # pronation about the real forearm axis: the wrist stays put
            loc[s + 'LowerArm'] = low @ pro
            loc[s + 'Hand'] = tr(pro) @ axis_rot(X, tw) @ from_rotvec(e)
            S.finger_locals(loc, self.curl[s], self.thumb[s], s, rig)
            k = s + 'Leg'
            U, h = hinge_world(self, k)
            loc[s + 'UpperLeg'] = tr(self.pel) @ U
            low = axis_rot(self.rig.limb[k]['h'], self.fx[k])
            loc[s + 'LowerLeg'] = low
            loc[s + 'Foot'] = clamp_foot(tr(U @ low) @ self.foot[s])
        return loc

    def fk(self):
        loc = self.locals()
        Rw, P = self.rig.fk(loc, self.hips)
        return loc, Rw, P


def clamp_foot(M):
    p = LIM['ankle_pitch']      # x rotation: positive = toes down
    lo = np.radians(np.array([-p[1], -LIM['ankle_yaw'], -LIM['ankle_roll']]) * MARGIN)
    hi = np.radians(np.array([-p[0], LIM['ankle_yaw'], LIM['ankle_roll']]) * MARGIN)
    return from_rotvec(np.clip(rotvec(M), lo, hi))


def twist_swing(M):
    """M = twist about x, then swing"""
    q = R.from_matrix(M).as_quat()
    tw = 2 * np.arctan2(q[:, 0], q[:, 3])
    tw = (tw + np.pi) % (2 * np.pi) - np.pi
    return tw, tr(axis_rot(X, tw)) @ M


def parent_of(p, k):
    return p.che if k.endswith('Arm') else p.pel


def hinge_world(p, k):
    return S.hinge_frame(parent_of(p, k), p.d[k], p.psi[k], p.rig.limb[k])


def limb_points(p, k):
    """upper and lower bone directions of the stored limb (exact inverse of set_limb, so iterating never drifts)"""
    _, h = hinge_world(p, k)
    d1 = p.d[k]
    a = p.fx[k] + p.rig.limb[k]['a0']
    return d1, d1 * np.cos(a)[:, None] + np.cross(h, d1) * np.sin(a)[:, None]


def set_limb(p, k, d1, s1):
    """store a new limb shape; the flexion plane follows the new geometry unless the limb is almost straight"""
    side = k[:-3]
    sg = 1 if side == 'left' else -1
    arm = k.endswith('Arm')
    PQ = parent_of(p, k)
    d1 = limit_arm(d1, PQ, sg) if arm else limit_leg(d1, PQ, sg)
    _, h0 = S.hinge_frame(PQ, d1, np.zeros(len(d1)), p.rig.limb[k])
    c = np.cross(d1, s1)
    sn = np.linalg.norm(c, axis=1)
    a = np.arctan2(np.sum(c * np.cross(d1, h0), -1), np.sum(c * h0, -1))
    u = np.clip((sn - 0.15) / 0.25, 0, 1)
    old = p.psi[k]
    da = (a - old + np.pi) % (2 * np.pi) - np.pi
    p.d[k], p.psi[k] = d1, clip_twist(k, old + u * da, d1, s1)
    _, h = hinge_world(p, k)
    p.fx[k] = np.clip(S.flexion(d1, s1, h) - p.rig.limb[k]['a0'], np.radians(0.5), np.radians(LIM['elbow'][1] * MARGIN))


def landmarks(d, fps, stats):
    """smoothed char-space landmarks P and per-landmark weights"""
    ok = np.isfinite(d['world'][:, 0, 0])
    P = d['world'].astype(float) * FLIP
    w = np.clip((np.where(ok[:, None], d['vis'], 0) - 0.15) / 0.6, 0, 1)
    fc = np.full(33, 6.0)
    fc[[11, 12, 23, 24]] = 4.0
    out = np.empty_like(P)
    g = np.empty_like(w)
    for f in np.unique(fc):
        j = np.where(fc == f)[0]
        a, ga = robust(P[:, j], w[:, j], fps, f, 0.05)
        b, _ = robust(P[:, j], w[:, j], fps, f * 0.6, 0.05)      # depth is by far the noisiest axis
        a[..., 2] = b[..., 2]
        out[:, j], g[:, j] = a, ga
    if not np.isfinite(out[:, [11, 12]]).all():
        raise SystemExit('the shoulders were never tracked: use a clip with at least the upper body in view')
    for j in range(33):          # never confidently seen: use whatever the model guessed
        if not np.isfinite(out[:, j]).all():
            out[:, j] = smooth(P[:, j], ok * 0.3 + 0.0, fps, 2.0)
            g[:, j] = 0
    stats['glitch_samples'] = int(((w > 0.3) & (g < 0.3 * w)).sum())
    return out, g


def gravity(P, w, stats):
    """camera pitch/roll: in frames where the person stands straight, ankles->shoulders must be vertical"""
    mid = lambda k: (P[:, L[k][0]] + P[:, L[k][1]]) / 2
    up, leg = mid('sh') - mid('hip'), mid('hip') - mid('an')
    a = np.degrees(np.arccos(np.clip(np.sum(unit(up) * unit(leg), -1), -1, 1)))
    kn = np.maximum(*[np.degrees(np.arccos(np.clip(np.sum(unit(P[:, L['kn'][i]] - P[:, L['hip'][i]]) * unit(P[:, L['an'][i]] - P[:, L['kn'][i]]), -1), -1, 1))) for i in (0, 1)])
    m = (a < 20) & (kn < 30) & (w[:, [11, 12, 23, 24, 27, 28]].min(1) > 0.4)
    ax = unit(up + leg)
    m &= ax[:, 1] > 0.8
    stats['upright_frames'] = int(m.sum())
    if m.sum() < 8:
        stats['gravity_tilt_deg'] = 0.0
        return np.eye(3)      # never standing straight: assume a level camera
    v = unit(np.median(ax[m], 0))
    ang = np.arccos(np.clip(v[1], -1, 1))
    stats['gravity_tilt_deg'] = round(float(np.degrees(ang)), 2)
    if ang < 1e-4:
        return np.eye(3)
    return axis_rot(unit(np.cross(v, Y)), np.array(min(ang, np.radians(25))))


def balance(P, w, stats):
    """single-camera depth tends to place the legs behind (or in front of) an upright body, which looks like falling over from
    the side. Over a clip, someone standing has their mass above their feet: shear the legs in depth by one constant."""
    P = P.copy()
    hip, sh = (P[:, 23] + P[:, 24]) / 2, (P[:, 11] + P[:, 12]) / 2
    foot = (P[:, 27:33] * w[:, 27:33, None]).sum(1) / np.maximum(w[:, 27:33].sum(1), 1e-6)[:, None]
    leg = np.nanmedian(np.linalg.norm(P[:, 23] - P[:, 25], axis=1) + np.linalg.norm(P[:, 25] - P[:, 27], axis=1))
    up = unit(sh - hip)[:, 1] > np.cos(np.radians(25))
    m = up & (hip[:, 1] - foot[:, 1] > 0.7 * leg) & (w[:, 23:29].min(1) > 0.5)
    stats['standing_frames'] = int(m.sum())
    stats['balance_shift_cm'] = 0.0
    if m.sum() < max(8, 0.25 * len(P)):
        return P
    e = float(np.median((0.6 * hip + 0.4 * sh - foot)[m, 2]))
    e = np.clip(e, -0.35 * leg, 0.35 * leg)
    h = float(np.median((hip - foot)[m, 1]))
    P[:, 25:33, 2] += e * np.clip((hip[:, None, 1] - P[:, 25:33, 1]) / h, 0, 1.1)
    stats['balance_shift_cm'] = round(100 * e, 1)
    return P


UNSEEN_SEC = 0.25       # a joint out of the picture for longer than this is not guessed


def unseen(d, W, H, fps):
    """per landmark: outside the picture (or doubtful right at its edge). The pose model still returns a position there, but it
    is invented. Short exits are left to the gap recovery."""
    x, y = d['img'][..., 0] / W, d['img'][..., 1] / H
    v = np.nan_to_num(d['vis'])
    edge = lambda m: (x < m) | (x > 1 - m) | (y < m) | (y > 1 - m)
    off = np.isfinite(x) & (edge(0) | (edge(0.03) & (v < 0.4)))
    off = np.stack([clean_mask(off[:, j], max(2, int(UNSEEN_SEC * fps)), int(0.3 * fps)) for j in range(33)], 1)
    return off | (off.mean(0) > 0.8)       # nearly always outside: a few doubtful frames must not make the body sit down and get up


def rest_unseen(P, w, off, d, W, H, fps, stats):
    """replace invented legs and hips by a calm pose that agrees with what is visible: an upright trunk under the shoulders, legs
    standing under the body. Eases in and out; joints that are seen are not touched. Arms keep the model's estimate."""
    P, w = P.copy(), w.copy()
    k = max(2, int(0.2 * fps))
    stats['unseen_pct'] = {}
    ln = lambda a, b: np.median(np.linalg.norm(P[:, a] - P[:, b], axis=1))

    def put(j, target, m):
        u = ramp(m, k)
        P[:, j] = P[:, j] * (1 - u)[:, None] + target * u[:, None]
        w[:, j] = np.maximum(w[:, j] * (1 - u), 0.6 * u)

    def note(name, m):
        if m.any():
            stats['unseen_pct'][name] = round(100 * float(m.mean()), 1)

    sh, hp = (P[:, 11] + P[:, 12]) / 2, (P[:, 23] + P[:, 24]) / 2
    m = off[:, 23] | off[:, 24]
    if m.any():                                      # hips cut off: an upright trunk under the shoulders
        note('hips', m)
        tl, hw = np.median(np.linalg.norm(sh - hp, axis=1)), ln(23, 24) / 2
        across = unit((P[:, 11] - P[:, 12]) * [1, 0, 1])
        old = P.copy()
        for j, sg in ((23, 1), (24, -1)):
            put(j, sh - Y * tl + across * hw * sg, m)
        for j in range(25, 33):                      # the legs move along
            P[:, j] += P[:, 23 + (j - 23) % 2] - old[:, 23 + (j - 23) % 2]
    across = unit((P[:, 23] - P[:, 24]) * [1, 0, 1])
    fwd = np.cross(across, Y)
    # a raised thigh whose lower leg is missing says nothing about what carries the body (a seat? the floor?): both legs stand
    lost = np.zeros((len(P), 2), bool)
    for i in (0, 1):
        for a, b in runs(off[:, L['an'][i]]):
            th = unit(P[a:b, L['kn'][i]] - P[a:b, L['hip'][i]])
            lost[a:b, i] = np.median(-th[:, 1]) < np.cos(np.radians(50))
    lost = clean_mask(lost.any(1) & off[:, L['an'][0]] & off[:, L['an'][1]], 1, int(0.5 * fps))
    for i, s in enumerate(SIDES):
        sg = 1 if i == 0 else -1
        h, kn, an, he, to = (L[q][i] for q in ('hip', 'kn', 'an', 'heel', 'toe'))
        lt, ls = ln(h, kn), ln(kn, an)
        mk = off[:, kn] | lost
        ma = off[:, an] | mk
        mf = ma | (off[:, he] & off[:, to])
        note(s + 'Leg', ma)
        put(kn, P[:, h] + unit(-Y + 0.05 * sg * across + 0.09 * fwd) * lt, mk)
        put(an, P[:, kn] + unit(-Y + 0.03 * sg * across - 0.09 * fwd) * ls, ma)
        fd = unit(fwd + 0.2 * sg * across)
        put(he, P[:, an] - Y * 0.05 - fd * 0.05, mf)
        put(to, P[:, an] - Y * 0.05 + fd * 0.15, mf)
        note(s + 'Arm', off[:, L['wr'][i]] | off[:, L['el'][i]])       # reported only: the model's guess beat every rest pose tried
    return P, w


CALM_ARM = np.array([[0.22, -0.95, 0.12], [-0.12, -0.72, 0.68]])      # a relaxed left arm, chest frame: upper arm, forearm


def bridge_arms(p, d, d1, s1, i, G, fps):
    """An arm behind the own body or a partner is invented by the tracker, and bridging it in room coordinates drags it through a body that
    spins meanwhile. While elbow and wrist are both unseen, the arm moves with the chest: from the pose it was last seen in to the pose it is
    seen in next, through a relaxed arm when that takes long. Returns the directions and the number of bridged frames."""
    v = np.nan_to_num(d['vis'][:, [L['el'][i], L['wr'][i]]])
    ok = np.isfinite(d['world'][:, 0, 0])
    hid = clean_mask((v.min(1) < 0.3) & (v.mean(1) < 0.45) | ~ok, max(2, int(0.1 * fps)), max(2, int(0.07 * fps)))
    if not hid.any():
        return d1, s1, 0
    sg = np.array([1 if i == 0 else -1, 1, 1])
    edge = np.zeros(p.n, bool)                        # the frames next to a gap are half invented already
    for a, b in runs(hid):
        edge[max(0, a - 2):b + 2] = True
    w = np.clip((v.mean(1) - 0.3) / 0.4, 0, 1) * ok * ~edge
    if w.max() < 0.3:
        return d1, s1, 0
    out = []
    for k, x in enumerate((d1, s1)):
        q = ap(tr(p.che), x)
        q = np.where((w > 0)[:, None], q, CALM_ARM[k] * sg)
        out.append(unit(smooth(q, w + 0.004, fps, 2.5)))
    m = (ramp(edge, max(2, int(0.1 * fps))) * np.clip((0.8 - v.min(1)) / 0.3, 0, 1))[:, None]       # what was seen stays as it was seen
    return unit(d1 + (ap(p.che, out[0]) - d1) * m), unit(s1 + (ap(p.che, out[1]) - s1) * m), int(edge.sum())


def build(d, rig, fps, W, H, f, stats, bridge=False):
    n = len(d['time'])
    p = Pose(rig, n)
    P, w = landmarks(d, fps, stats)
    G = gravity(P, w, stats)
    stats['gravity'] = np.round(G, 5).tolist()
    P = P @ G.T
    P = balance(P, w, stats)
    P, w = rest_unseen(P, w, unseen(d, W, H, fps), d, W, H, fps, stats)
    tw = w[:, [11, 12, 23, 24]].min(1)
    up, hx, sx = S.trunk(P)
    che = smooth_rot(S.frame_yx(up, sx), 0.05 + tw, fps, 5)
    # the pelvis takes part of the lean; the spine bends for the rest (at most 20 degrees)
    full = smooth_rot(S.frame_yx(up, hx), 0.05 + tw, fps, 5)
    ang = np.arccos(np.clip(up[:, 1], -1, 1))
    back = np.minimum(0.4 * ang, np.radians(20))
    ax = np.cross(up, Y)
    ax = np.where(np.linalg.norm(ax, axis=1, keepdims=True) > 1e-4, unit(ax), X)
    p.pel = axis_rot(ax, back) @ full
    p.che = p.pel @ clamp_rot(tr(p.pel) @ che, np.array(LIM['spine_total']) * MARGIN)
    # head
    hf = G @ S.head_frame(d)
    ears = S.pick(P, 'ear')
    ex = unit(ears[0] - ears[1])
    ef = ortho(P[:, 0] - (ears[0] + ears[1]) / 2, ex)
    eh = np.stack([ex, np.cross(ef, ex), ef], -1)
    fw = d['face_ok'].astype(float)
    both = fw > 0
    if both.sum() > 5:           # nose/ear frame has a constant pitch offset; learn it from frames that have a face fit
        off = R.from_matrix(tr(eh[both]) @ hf[both]).mean().as_matrix()
        eh = eh @ off
    else:
        eh = eh @ axis_rot(X, np.array(np.radians(-20.0)))
    ew = np.minimum(w[:, 0], np.maximum(w[:, 7], w[:, 8])) * 0.25
    hf = np.where(both[:, None, None], np.nan_to_num(hf), eh)
    # solved relative to the chest: impossible readings (more than 95 degrees) are dropped, and an unseen head follows the torso
    hr = rotvec(tr(p.che) @ hf)
    hw = np.maximum(fw, ew) * (np.linalg.norm(hr, axis=1) < np.radians(95))
    if (hw > 0.05).any():
        hr = smooth(np.where((hw > 0)[:, None], hr, 0), hw + 0.02, fps, 5)
    else:
        hr = np.zeros((n, 3))
    p.head = p.che @ clamp_rot(from_rotvec(hr), np.array(LIM['neck_total']) * MARGIN)
    conf = dict(body=w[:, 11:].mean(1), face=smooth(fw, np.ones(n), fps, 3))
    for i, s in enumerate(SIDES):
        k = s + 'Arm'
        a, b, c = P[:, L['sh'][i]], P[:, L['el'][i]], P[:, L['wr'][i]]
        d1, s1 = unit(b - a), unit(c - b)
        wa = np.minimum(w[:, L['el'][i]], w[:, L['wr'][i]])
        if bridge:
            d1, s1, m_ = bridge_arms(p, d, d1, s1, i, G, fps)
            stats.setdefault('bridged_arm_frames', []).append(m_)
        p.psi[k], _ = S.limb_params(p.che, d1, s1, wa, rig.limb[s + 'Arm'], fps, 5, twist_range(k))
        set_limb_keep(p, k, d1, s1)
        k = s + 'Leg'
        a, b, c = P[:, L['hip'][i]], P[:, L['kn'][i]], P[:, L['an'][i]]
        d1, s1 = unit(b - a), unit(c - b)
        wl = np.minimum(w[:, L['kn'][i]], w[:, L['an'][i]])
        fz = unit(P[:, L['toe'][i]] - P[:, L['heel'][i]])
        hint = unit(np.cross(-s1, fz))
        p.psi[k], _ = S.limb_params(p.pel, d1, s1, wl, rig.limb[k], fps, 4, twist_range(k), hint, 0.2 * np.minimum(w[:, L['toe'][i]], w[:, L['heel'][i]]) + 0.01)
        set_limb_keep(p, k, d1, s1)
        # foot: heel->toe direction, sole normal kept close to the shin/knee frame
        U, h = hinge_world(p, k)
        fy = np.cross(fz, h)
        fr = np.stack([unit(np.cross(unit(fy), fz)), unit(fy), fz], -1)
        shin = U @ axis_rot(rig.limb[k]['h'], p.fx[k])
        rv = rotvec(tr(shin) @ fr)                       # relative to the shin; impossible ankles are dropped and bridged
        fw_ = np.minimum(w[:, L['toe'][i]], w[:, L['heel'][i]]) * (np.linalg.norm(rv, axis=1) < np.radians(90))
        rv = smooth(np.where((fw_ > 0)[:, None], rv, 0), some(fw_ + 0.03), fps, 5)
        p.foot[s] = shin @ from_rotvec(rv)
        # hands
        sc = d['hand_score'][:, i].astype(float)
        hw = np.clip(sc / 0.6, 0, 1)
        conf['hand' + s[0].upper()] = smooth(hw, np.ones(n), fps, 3)
        U, h = hinge_world(p, s + 'Arm')
        fore = U @ axis_rot(rig.limb[s + 'Arm']['h'], p.fx[s + 'Arm'])
        if (hw > 0.3).any():
            hl = np.nan_to_num(d['hand'][:, i].astype(float)) * FLIP @ G.T
            rel = np.nan_to_num(tr(fore) @ S.palm(hl, s))
            # a hand folded back on the forearm is a wrong detection; single frames that jump away from their neighbours are too
            bend = np.degrees(np.arccos(np.clip(rel[:, 0, 0], -1, 1)))
            hw = hw * np.clip((100 - bend) / 25, 0, 1)
            _, g = robust(np.stack([rel[:, :, 0], rel[:, :, 2]], 1), np.stack([hw, hw], 1), fps, 4, 0.35)
            hw = np.minimum(hw, np.nan_to_num(g.min(1)))
        if (hw > 0.3).sum() >= 5:
            tw_, sw = twist_swing(np.where((hw > 0)[:, None, None], rel, np.eye(3)))
            cs = smooth(np.stack([np.cos(tw_), np.sin(tw_)], 1), hw, fps, 4)
            tw_ = S.steady_angle(cs, hw, fps, 4, LIM['forearm_twist'] * MARGIN)
            # small dark hands beside the thighs are often read palm-forward: a hanging straight arm leans towards palm-to-thigh
            tw_ = tw_ * (1 - 0.7 * hanging(p.d[s + 'Arm'], p.fx[s + 'Arm']))
            rv = soften_wrist(smooth(rotvec(sw), hw, fps, 5))
            near = np.clip(smooth(hw, np.ones(n), fps, 1.0) * 1.6, 0, 1)      # fade to the relaxed hand in long gaps
            rel = axis_rot(X, tw_ * near) @ from_rotvec(rv * near[:, None])
            c_, th = S.curls(hl, s)
            c_ = smooth(c_, hw, fps, 5).reshape(n, 4, 3)
            th = smooth(th, hw, fps, 4)
            c_ = c_ * near[:, None, None] + S.RELAX * (1 - near[:, None, None])
            th = th * near[:, None] + S.THUMB_RELAX * (1 - near[:, None])
        else:
            rel = np.broadcast_to(np.eye(3), (n, 3, 3)).copy()
            c_, th = np.broadcast_to(S.RELAX, (n, 4, 3)).copy(), np.broadcast_to(S.THUMB_RELAX, (n, 4)).copy()
        fl = np.array(LIM['finger'], float) * MARGIN
        p.curl[s] = np.clip(c_, fl[:, 0], fl[:, 1])
        p.thumb[s] = th
        p.hand[s] = fore @ rel
    # root path
    ok = np.isfinite(d['world'][:, 0, 0])
    if ok.sum() < 5:
        raise SystemExit('no person detected')
    img, wd = S.hold_last(d['img'], ok).astype(float), S.hold_last(d['world'], ok).astype(float)
    T = S.camera_translation(img, wd, d['vis'], W, H, f)
    bw = np.clip(np.nan_to_num(d['vis'][:, [11, 12, 23, 24, 27, 28]].min(1)), 0.02, 1) * ok
    tz = smooth(T[:, 2], some(bw), fps, 0.7)
    T = S.camera_translation(img, wd, d['vis'], W, H, f, tz)
    scale = rig.leg / S.leg_length(P, d['vis'])
    root = (T * FLIP) @ G.T * scale
    p.hips = smooth(root, some(bw), fps, 5)
    p.hips[:, [0, 2]] -= np.median(p.hips[:, [0, 2]], 0)
    conf['root'] = bw
    return p, conf


def set_limb_keep(p, k, d1, s1):
    """first assignment: psi already solved with confidence weighting"""
    sg = 1 if k.startswith('left') else -1
    d1 = limit_arm(d1, p.che, sg) if k.endswith('Arm') else limit_leg(d1, p.pel, sg)
    p.d[k], p.psi[k] = d1, clip_twist(k, p.psi[k], d1, s1)
    _, h = hinge_world(p, k)
    p.fx[k] = np.clip(S.flexion(d1, s1, h) - p.rig.limb[k]['a0'], np.radians(0.5), np.radians(LIM['elbow'][1] * MARGIN))


# ---------------- self collision ----------------
def capsules(rig, Rw, P):
    """named world capsules: {name: [(a, b, r)]}"""
    ix = rig.idx
    out = {'torso': [], 'head': []}
    for kind, b, a0, b0, r in rig.torso_caps:
        i = ix[b]
        out[kind].append((P[:, i] + Rw[:, i] @ a0, P[:, i] + Rw[:, i] @ b0, r * (0.78 if kind == 'torso' else 0.9)))
    for s in SIDES:
        q = lambda b: P[:, ix[s + b]]
        e = q('Hand') + ap(Rw[:, ix[s + 'Hand']], np.array([0.09 if s == 'left' else -0.09, 0, 0]))
        a = q('UpperArm')
        out[s + 'UpperArm'] = [(a + 0.6 * (q('LowerArm') - a), q('LowerArm'), rig.rad['upperArm'] * 0.5)]
        out[s + 'LowerArm'] = [(q('LowerArm'), q('LowerArm') + 0.8 * (q('Hand') - q('LowerArm')), rig.rad['lowerArm'] * 0.8)]      # the wrist is thin: the hand covers it
        out[s + 'Hand'] = [(q('Hand'), e, rig.rad['hand'], Rw[:, ix[s + 'Hand'], :, 1])]      # with the palm normal: a hand is flat
        k = q('UpperLeg')
        out[s + 'UpperLeg'] = [(k + 0.35 * (q('LowerLeg') - k), q('LowerLeg'), rig.rad['upperLeg'] * 0.8)]
        out[s + 'LowerLeg'] = [(q('LowerLeg'), q('Foot'), rig.rad['lowerLeg'] * 0.8)]
    return out


def arm_pairs(s):
    o = 'right' if s == 'left' else 'left'
    return [(s + a, b) for a in ('LowerArm', 'Hand') for b in ('torso', 'head', 'leftUpperLeg', 'rightUpperLeg', o + 'LowerArm', o + 'Hand')] + [(s + 'UpperArm', 'torso')]


LEG_PAIRS = [('leftUpperLeg', 'rightUpperLeg'), ('leftLowerLeg', 'rightLowerLeg'), ('leftUpperLeg', 'rightLowerLeg'), ('leftLowerLeg', 'rightUpperLeg')]


PALM = 0.014            # half thickness of a hand; its capsule radius is half its width


def flat_radius(c, v):
    """extent of a flat hand towards v: thin along the palm normal, so two palms can touch"""
    u = np.sum(unit(v) * c[3], -1) ** 2
    return np.sqrt(PALM ** 2 * u + c[2] ** 2 * (1 - u))


def depth(ca, cb):
    """deepest penetration between two capsule groups: depth (T,), push direction for a, parameter on a"""
    best = None
    for a in ca:
        for b in cb:
            v, s_, t_ = seg_seg(a[0], a[1], b[0], b[1])
            dist = np.linalg.norm(v, axis=1)
            pen = a[2] + b[2] - dist if len(a) < 4 or len(b) < 4 else flat_radius(a, v) + flat_radius(b, v) - dist
            if best is None:
                best = [pen, v, s_]
            else:
                m = pen > best[0]
                best = [np.where(m, pen, best[0]), np.where(m[:, None], v, best[1]), np.where(m, s_, best[2])]
    return best[0], unit(best[1]), best[2]


def envelope(v, fps, sec=0.06):
    """temporal spread of corrections, so a push eases in and out instead of popping"""
    k = max(1, int(round(sec * fps)))
    ker = np.hanning(2 * k + 3)[1:-1]
    m = np.linalg.norm(v, axis=1)
    pad = np.pad(m, k, mode='edge')
    mx = np.max(np.stack([pad[i:len(pad) - 2 * k + i] for i in range(2 * k + 1)]), 0)
    dirn = np.stack([np.convolve(v[:, i], ker, 'same') for i in range(3)], 1)
    amp = np.convolve(np.pad(mx, k, mode='edge'), ker / ker.sum(), 'valid')
    return unit(dirn) * amp[:, None] * (m.max() > 0)


def resolve_arms(p, fps, iters=14, touching=None):
    """touching: frames where the palms are meant to touch, so the hands are not pushed apart"""
    rig, ix = p.rig, p.rig.idx
    for it in range(iters):
        worst = 0
        for s in SIDES:
            loc, Rw, P = p.fk()
            C = capsules(rig, Rw, P)
            Sh = P[:, ix[s + 'UpperArm']]
            dE, dW = np.zeros_like(Sh), np.zeros_like(Sh)
            for a, b in arm_pairs(s):
                pen, n, t = depth(C[a], C[b])
                if touching is not None and a.endswith('Hand') and b.endswith('Hand'):
                    pen = np.where(touching, -1, pen)
                worst = max(worst, pen.max())
                m = np.maximum(0, pen + 0.008) * (pen > -0.004)       # aim for a little clearance, later smoothing eats some
                if b == 'torso' or b == 'head':       # leave through the front or the side, never through the back
                    fw = p.che[:, :, 2]
                    n = unit(n + 0.35 * fw)
                push = n * m[:, None]
                if b.endswith('Arm') or b.endswith('Hand'):
                    push = push * 0.55
                if a.endswith('UpperArm'):
                    dE += push
                elif a.endswith('LowerArm'):
                    dE += push * (1 - t)[:, None]
                    dW += push * t[:, None]
                else:
                    dW += push
            if max(np.abs(dE).max(), np.abs(dW).max()) < 1e-4:
                continue
            dE, dW = envelope(dE, fps), envelope(dW, fps)
            q = rig.limb[s + 'Arm']
            d1, s1 = limb_points(p, s + 'Arm')
            E = Sh + d1 * q['la']
            E2 = Sh + unit(E + dE - Sh) * q['la']
            W2 = E + s1 * q['lb'] + dW
            hand_world = Rw[:, ix[s + 'Hand']]
            set_limb(p, s + 'Arm', unit(E2 - Sh), unit(W2 - E2))
            p.hand[s] = hand_world
        if worst < 0.008:
            break
    return p


def resolve_legs(p, fps, iters=8):
    rig, ix = p.rig, p.rig.idx
    for it in range(iters):
        loc, Rw, P = p.fk()
        C = capsules(rig, Rw, P)
        dK = {s: np.zeros((p.n, 3)) for s in SIDES}
        dA = {s: np.zeros((p.n, 3)) for s in SIDES}
        worst = 0
        for a, b in LEG_PAIRS:
            for u, v in ((a, b), (b, a)):
                pen, n, t = depth(C[u], C[v])
                m = np.where(pen > 0.004, pen, 0) * 0.55
                worst = max(worst, m.max())
                # the anterior-posterior part of the push would swap which leg is in front; sideways is what a dancer does
                s = 'left' if u.startswith('left') else 'right'
                sd = p.pel[:, :, 0] * (1 if s == 'left' else -1)
                n = unit(n + 0.8 * sd)
                (dK if u.endswith('UpperLeg') else dA)[s][:] += n * m[:, None]
        if worst < 0.005:
            break
        for s in SIDES:
            q = rig.limb[s + 'Leg']
            H = P[:, ix[s + 'UpperLeg']]
            d1, s1 = limb_points(p, s + 'Leg')
            K = H + d1 * q['la']
            A = K + s1 * q['lb']
            k2 = envelope(dK[s], fps)
            a2 = envelope(dA[s], fps) + 0.6 * k2
            K2 = H + unit(K + k2 - H) * rig.len(s + 'LowerLeg')
            set_limb(p, s + 'Leg', unit(K2 - H), unit(A + a2 - K2))
    return p


# ---------------- hand contacts ----------------
def arm_ik(p, s, target):
    """put the wrist on target, keeping the elbow on its side of the shoulder-wrist line; the hand keeps its world direction"""
    rig, k = p.rig, s + 'Arm'
    q, ix = rig.limb[k], rig.idx
    goal = target
    for it in range(3):
        _, Rw, P = p.fk()
        Sh, hand = P[:, ix[s + 'UpperArm']], p.hand[s]
        if it:
            goal = goal + (target - P[:, ix[s + 'Hand']])
        v = goal - Sh
        ln = np.clip(np.linalg.norm(v, axis=1), 0.35 * (q['la'] + q['lb']), (q['la'] + q['lb']) * 0.995)
        dn = unit(v)
        side = ortho(limb_points(p, k)[0], dn)
        ca = np.clip((q['la'] ** 2 + ln ** 2 - q['lb'] ** 2) / (2 * q['la'] * ln), -1, 1)
        E = Sh + (dn * ca[:, None] + side * np.sqrt(1 - ca * ca)[:, None]) * q['la']
        set_limb(p, k, unit(E - Sh), unit(Sh + dn * ln[:, None] - E))
        p.hand[s] = hand


SINK = 0.12             # metres the body may sink to bring a supporting hand to the floor
FLOOR_EASE, PALM_EASE = 0.3, 0.08      # seconds a hand takes to reach or leave a contact


def image_scale(d):
    """metres per pixel at the body, from the torso"""
    im, w = d['img'].astype(float)[..., :2], d['world'].astype(float)
    f = lambda q: np.nanmedian(np.linalg.norm(q[:, 11] - q[:, 23], axis=1) + np.linalg.norm(q[:, 12] - q[:, 24], axis=1))
    return f(w) / max(f(im), 1.0)


def hysteresis(on, ext, fps, sec):
    m = np.zeros(len(on), bool)
    for a, b in runs(ext):
        if on[a:b].any():
            m[a:b] = True
    return clean_mask(m, max(3, int(sec * fps)), max(1, int(0.05 * fps)))


def floor_hands(p, d, fps):
    """A hand that keeps still in the picture at the height of the feet is carrying weight: bring it down to the floor. The arm
    stretches first, then the body sinks as far as the seat allows. Returns the (T,2) mask."""
    rig, ix = p.rig, p.rig.idx
    im, k, m = np.nan_to_num(d['img'].astype(float)), image_scale(d), np.zeros((p.n, 2), bool)
    v = np.nan_to_num(d['vis'])
    foot = smooth(im[:, 27:33, 1].max(1), np.ones(p.n), fps, 4)
    for i, s in enumerate(SIDES):
        q = smooth(im[:, L['wr'][i], :2], some(v[:, L['wr'][i]]), fps, 5)
        sp, up = np.linalg.norm(np.gradient(q, axis=0), axis=1) * fps * k, (foot - q[:, 1]) * k
        seen = v[:, L['wr'][i]] > 0.5
        m[:, i] = hysteresis(seen & (sp < 0.15) & (up < 0.12), seen & (sp < 0.35) & (up < 0.17), fps, 0.2)
    if not m.any():
        return m
    _, Rw, P = p.fk()
    feet = {s: P[:, ix[s + 'Foot']].copy() for s in SIDES}
    drop, goal, w = np.zeros(p.n), {}, {}
    for i, s in enumerate(SIDES):
        if not m[:, i].any():
            continue
        W, Sh = P[:, ix[s + 'Hand']], P[:, ix[s + 'UpperArm']]
        g = W.copy()
        for a, b in runs(m[:, i]):
            g[a:b] = np.median(W[a:b], 0)
        g = g[nearest(m[:, i])]
        g[:, 1] = 0.055
        reach = (rig.limb[s + 'Arm']['la'] + rig.limb[s + 'Arm']['lb']) * 0.985
        hz = np.minimum(np.linalg.norm((g - Sh)[:, [0, 2]], axis=1), reach * 0.8)
        need = Sh[:, 1] - g[:, 1] - np.sqrt(reach ** 2 - hz ** 2)
        w[s] = ramp(m[:, i], max(2, int(FLOOR_EASE * fps)))
        drop, goal[s] = np.maximum(drop, need * w[s]), g
    # sink only as far as the seat and comfortably bent knees allow, and never far: the legs were seen better than the floor contact
    room = np.minimum(P[:, 0, 1] - 0.15, SINK)
    for s in SIDES:
        a, b, v = rig.limb[s + 'Leg']['la'], rig.limb[s + 'Leg']['lb'], P[:, ix[s + 'UpperLeg']] - feet[s]
        lmin = np.sqrt(a * a + b * b - 2 * a * b * np.cos(np.radians(180 - 130)))
        room = np.minimum(room, v[:, 1] - np.sqrt(np.maximum(lmin ** 2 - v[:, 0] ** 2 - v[:, 2] ** 2, 0)))
    drop = np.clip(np.minimum(drop, room), 0, None)
    p.hips[:, 1] -= np.clip(smooth(rolling(drop, max(1, int(0.12 * fps)), 0), np.ones(p.n), fps, 3), 0, None)
    for s in SIDES:
        leg_ik(p, s, feet[s])
    sync_feet(p)
    for s, g in goal.items():
        _, Rw, P = p.fk()
        W = P[:, ix[s + 'Hand']]
        # palm towards the floor, fingers where they already point
        x = unit(p.hand[s][:, :, 0] * [1, 0, 1])
        flat = np.stack([x, np.broadcast_to(Y, x.shape), np.cross(x, np.broadcast_to(Y, x.shape))], -1)
        hand = p.hand[s] @ from_rotvec(rotvec(tr(p.hand[s]) @ flat) * w[s][:, None])
        arm_ik(p, s, W * (1 - w[s][:, None]) + g * w[s][:, None])
        p.hand[s] = hand
    return m


def press_palms(p, d, fps):
    """Hands that meet in the picture with the palms facing each other are pressed together. Crossed or stacked hands are left
    alone: which one is in front cannot be told from one camera. Returns the contact mask and the frames with flat palms."""
    ix, k = p.rig.idx, image_scale(d)
    c = lambda q, i: np.nan_to_num(q[:, [L[b][i] for b in ('wr', 'index', 'pinky')]].astype(float)).mean(1)
    d2 = np.linalg.norm((c(d['img'], 0) - c(d['img'], 1))[:, :2], axis=1) * k
    d3 = np.linalg.norm(c(d['world'], 0) - c(d['world'], 1), axis=1)
    nl, nr = p.hand['left'][:, :, 1], p.hand['right'][:, :, 1]
    seen = np.nan_to_num(d['vis'][:, [15, 16]].min(1)) > 0.5
    facing = smooth(np.sum(nl * nr, 1), np.ones(p.n), fps, 3)
    m = hysteresis(seen & (d2 < 0.10) & (d3 < 0.20) & (facing < -0.35), seen & (d2 < 0.15) & (d3 < 0.26) & (facing < -0.15), fps, 0.08)
    if not m.any():
        return m, m
    w = ramp(m, max(2, int(PALM_EASE * fps)))[:, None]
    _, Rw, P = p.fk()
    a = smooth(unit(nl - nr), np.ones(p.n), fps, 4)                # out of the back of the left hand
    a = unit(a)
    f = unit(ortho(p.hand['left'][:, :, 0] - p.hand['right'][:, :, 0], a))      # common finger direction (+x left, -x right)
    # flat palms are lined up; a loose clasp (palms at an angle) keeps the measured hand directions and is only brought together
    u = np.clip((-0.4 - facing) / 0.25, 0, 1)
    u = u * u * (3 - 2 * u)
    turn = w * u[:, None]
    gap = (PALM + 0.001 + (1 - u) * (p.rig.rad['hand'] - PALM))[:, None]
    pc, new = {}, {}
    for s, sg in (('left', 1), ('right', -1)):
        x, y = f * sg, a * sg
        T_ = np.stack([x, y, np.cross(x, y)], -1)
        new[s] = p.hand[s] @ from_rotvec(rotvec(tr(p.hand[s]) @ T_) * turn)
        pc[s] = P[:, ix[s + 'Hand']] + 0.07 * sg * p.hand[s][:, :, 0]
    mid = (pc['left'] + pc['right']) / 2
    for s, sg in (('left', 1), ('right', -1)):
        W = P[:, ix[s + 'Hand']]
        t = mid + a * sg * gap - 0.07 * sg * new[s][:, :, 0]
        arm_ik(p, s, W * (1 - w) + t * w)
        p.hand[s] = new[s]
    return m, m & (u > 0.9)


# ---------------- ground ----------------
def lowest(rig, Rw, P):
    ix = rig.idx
    so = rig.soles(Rw, P)[..., 1].reshape(len(P), -1)
    ex = [P[:, ix[s + 'LowerLeg'], 1] - rig.rad['lowerLeg'] for s in SIDES] + [P[:, ix[s + 'Hand'], 1] - 0.03 for s in SIDES] + [P[:, ix['hips'], 1] - 0.12, P[:, ix['head'], 1]]
    return np.minimum(so.min(1), np.min(np.stack(ex, 1), 1)), so


def image_heights(d, rig, fps):
    """heights of the lowest foot landmark and of the hips in the image, in character metres (unknown constant offsets)"""
    v = np.nan_to_num(d['vis'][:, 27:33])
    im, wd = d['img'].astype(float), d['world'].astype(float)
    y = -np.where(v > 0.25, im[:, 27:33, 1], np.nan)
    ok = np.isfinite(y).any(1)
    low = np.where(ok, np.min(np.where(np.isfinite(y), y, np.inf), 1), np.nan)
    size = lambda q, k: np.nanmedian(sum(np.linalg.norm(q[:, a, :k] - q[:, b, :k], axis=1) for a, b in ((11, 23), (12, 24))) / 2)
    k = size(wd, 3) / max(size(im, 2), 1.0) * rig.leg / S.leg_length(wd * FLIP, d['vis'])
    hw = np.nan_to_num(d['vis'][:, 23:25].min(1)) * np.isfinite(im[:, 23, 1])
    return np.nan_to_num(smooth(low * k, ok * 1.0, fps, 9)), np.nan_to_num(smooth(-im[:, 23:25, 1].mean(1) * k, hw, fps, 9))


def rolling(x, k, q):
    p_ = np.pad(x, k, mode='edge')
    return np.percentile(np.lib.stride_tricks.sliding_window_view(p_, 2 * k + 1), q, axis=1)


def ground(p, fps, stats, heights, feet_seen):
    """vertical root: feet on the floor unless the image path shows a real hop"""
    _, Rw, P = p.fk()
    low, so = lowest(p.rig, Rw, P)
    # airtime comes from the image: how far the lowest foot landmark AND the hips rise above their own recent lines (stepping
    # back also lifts the feet in the image, but not the hips; 3D height is useless here, it mixes in depth errors).
    # A body resting on hands, knees or seat is never airborne.
    ix = p.rig.idx
    other = np.min(np.stack([P[:, ix[s + b], 1] - 0.05 for s in SIDES for b in ('LowerLeg', 'Hand')] + [P[:, ix['hips'], 1] - 0.14], 1), 1)
    supported = other < so.min(1) + 0.12
    rise = [h - smooth(rolling(h, int(0.9 * fps), q), np.ones(p.n), fps, 0.6) for h, q in zip(heights, (15, 35))]
    seen = smooth(feet_seen, np.ones(p.n), fps, 3) > 0.5          # a guessed foot cannot prove a hop
    air = np.where(supported | ~seen, 0, np.maximum(0, np.minimum(rise[0], rise[1]) - 0.03))
    m = clean_mask(air > 0.012, max(3, int(0.08 * fps)), 1)
    for a, b in runs(m):
        if air[a:b].max() < 0.03 or b - a > 1.2 * fps:
            m[a:b] = False
    air = np.maximum(0, smooth(np.where(m, air + 0.02, 0), np.ones(p.n), fps, 9))
    stats['airborne_frames'] = int(m.sum())
    y = p.hips[:, 1] - low
    p.hips[:, 1] = smooth(y, np.ones(p.n), fps, 5) + air
    return m


def contacts(p, fps, air):
    _, Rw, P = p.fk()
    so = p.rig.soles(Rw, P)                 # T,2,2,3
    h = so[..., 1].min(2)
    c = np.zeros((p.n, 2), bool)
    for i in range(2):
        q = so[:, i].mean(1)[:, [0, 2]]
        v = np.linalg.norm(np.gradient(smooth(q, np.ones(p.n), fps, 5), axis=0), axis=1) * fps
        on = (h[:, i] < 0.045) & (v < 0.30) & ~air
        ext = (h[:, i] < 0.06) & (v < 0.45) & ~air        # hysteresis
        keep = np.zeros(p.n, bool)
        for a, b in runs(ext):
            if on[a:b].any():
                keep[a:b] = True
        c[:, i] = clean_mask(keep, max(3, int(0.12 * fps)), max(1, int(0.05 * fps)))
    return c


def leg_ik(p, s, target):
    """two-bone IK keeping the current knee direction; the second pass cancels the small rest-pose misalignment of the shin"""
    rig, ix, k = p.rig, p.rig.idx, s + 'Leg'
    a, b = rig.limb[k]['la'], rig.limb[k]['lb']
    lmin = np.sqrt(a * a + b * b - 2 * a * b * np.cos(np.radians(180 - LIM['knee'][1] * MARGIN)))
    goal = target
    for it in range(3):
        _, Rw, P = p.fk()
        H = P[:, ix[s + 'UpperLeg']]
        if it > 0:
            goal = goal + (target - P[:, ix[s + 'Foot']])
        v = goal - H
        ln = np.clip(np.linalg.norm(v, axis=1), lmin, (a + b) * 0.9995)
        dn = unit(v)
        _h, h = hinge_world(p, k)
        pn = -np.cross(ortho(h, dn), dn)
        ca = np.clip((a * a + ln * ln - b * b) / (2 * a * ln), -1, 1)
        d1 = unit(dn * ca[:, None] + pn * np.sqrt(1 - ca * ca)[:, None])
        set_limb(p, k, d1, unit(H + dn * ln[:, None] - (H + d1 * a)))


def sync_feet(p):
    """take over the foot orientation the ankle limits really allow, so ground targets match the final pose"""
    _, Rw, _ = p.fk()
    for s in SIDES:
        p.foot[s] = Rw[:, p.rig.idx[s + 'Foot']].copy()


def ramp(mask, k):
    """1 inside runs, easing to 0 over k frames outside"""
    d = np.full(len(mask), 1e9)
    i = np.where(mask)[0]
    if len(i) == 0:
        return np.zeros(len(mask))
    t = np.arange(len(mask))
    j = np.searchsorted(i, t)
    d = np.minimum(np.abs(t - i[np.clip(j, 0, len(i) - 1)]), np.abs(t - i[np.clip(j - 1, 0, len(i) - 1)]))
    u = np.clip(1 - d / (k + 1), 0, 1)
    return u * u * (3 - 2 * u)


def lock_feet(p, fps, air):
    rig, ix = p.rig, p.rig.idx
    c = contacts(p, fps, air)
    k = max(2, int(0.1 * fps))
    n = p.n
    # flatten feet that carry weight (a foot pitched far onto the toes stays a tiptoe)
    for i, s in enumerate(SIDES):
        fz = p.foot[s][:, :, 2]
        pitch = np.degrees(np.arcsin(np.clip(fz[:, 1], -1, 1)))
        flat_f = unit(fz * np.array([1, 0, 1]))
        flat = np.stack([np.cross(np.broadcast_to(Y, fz.shape), flat_f), np.broadcast_to(Y, fz.shape), flat_f], -1)
        for a, b in runs(c[:, i]):
            if np.median(np.abs(pitch[a:b])) > 38:
                flat[a:b] = p.foot[s][a:b]
            else:                                          # one yaw per plant: no pivoting on a locked foot
                m = unit(flat_f[a:b].mean(0))
                flat[a:b] = np.stack([np.cross(Y, m), Y, m], -1)
        w = ramp(c[:, i], k)
        near = np.clip(1 - np.abs(pitch) / 60, 0, 1)
        idx = nearest(c[:, i])
        tgt = flat[idx] if c[:, i].any() else flat
        rv = rotvec(tr(p.foot[s]) @ tgt)
        p.foot[s] = p.foot[s] @ from_rotvec(rv * w[:, None])
    # contact anchors
    anchor = {}
    for i, s in enumerate(SIDES):
        _, Rw, P = p.fk()
        q = P[:, ix[s + 'Foot']] + ap(p.foot[s], rig.sole.mean(0))
        t = q.copy()
        for a, b in runs(c[:, i]):
            t[a:b] = np.median(q[a:b], 0)
        anchor[s] = t
    for it in range(3):
        _, Rw, P = p.fk()
        # root first: move the whole body so planted feet stay put on average
        num, den = np.zeros((n, 2)), np.zeros(n)
        for i, s in enumerate(SIDES):
            q = P[:, ix[s + 'Foot']] + ap(p.foot[s], rig.sole.mean(0))
            num += (anchor[s] - q)[:, [0, 2]] * c[:, i, None]
            den += c[:, i]
        if den.any():
            corr = smooth(num / np.maximum(den, 1)[:, None], den * 1.0, fps, 3.0)
            p.hips[:, [0, 2]] += corr
        _, Rw, P = p.fk()
        tg = {}
        drop = np.zeros(n)
        for i, s in enumerate(SIDES):
            F = p.foot[s]
            cur = P[:, ix[s + 'Foot']]
            sole = np.einsum('tij,kj->tki', F, rig.sole)
            lockp = anchor[s][nearest(c[:, i])] if c[:, i].any() else anchor[s]
            w = ramp(c[:, i], k)[:, None]
            lk = lockp - ap(F, rig.sole.mean(0))
            lk[:, 1] = -sole[..., 1].min(1)
            t = cur * (1 - w) + lk * w
            t[:, 1] = np.maximum(t[:, 1], -sole[..., 1].min(1))
            tg[s] = t
            H = P[:, ix[s + 'UpperLeg']]
            reach = (rig.len(s + 'LowerLeg') + rig.len(s + 'Foot')) * 0.988     # soft knees: near full extension IK knees pop
            hz = np.linalg.norm((t - H)[:, [0, 2]], axis=1)
            need = (H[:, 1] - t[:, 1]) - np.sqrt(np.maximum(reach ** 2 - hz ** 2, 0.01))
            drop = np.maximum(drop, need * (w[:, 0] > 0.5))
        if drop.max() > 1e-4:      # knees soften instead of the foot lifting off
            p.hips[:, 1] -= np.linalg.norm(envelope(np.stack([np.zeros(n), drop, np.zeros(n)], 1), fps, 0.15), axis=1)
        for s in SIDES:
            leg_ik(p, s, tg[s])
        sync_feet(p)
    return c


def nearest(mask):
    i = np.where(mask)[0]
    t = np.arange(len(mask))
    if len(i) == 0:
        return t
    j = np.searchsorted(i, t)
    a, b = i[np.clip(j - 1, 0, len(i) - 1)], i[np.clip(j, 0, len(i) - 1)]
    return np.where(np.abs(t - a) <= np.abs(b - t), a, b)


def stand_at(p, fps, Q, w):
    """horizontal root from the floor positions of the feet; the lower foot counts most, because a lifted one is seen too far away"""
    p.hips[:, [0, 2]] = 0
    _, Rw, P = p.fk()
    so = p.rig.soles(Rw, P)
    h = so[..., 1].min(2)
    w = w * np.exp(-(h - h.min(1, keepdims=True)) / 0.05)
    x = np.nan_to_num(Q) - so.mean(2)[..., [0, 2]]
    x = (x * w[..., None]).sum(1) / np.maximum(w.sum(1), 1e-6)[:, None]
    x = np.stack([x[:, 0], np.zeros(p.n), x[:, 1]], 1)
    p.hips[:, [0, 2]] = robust(x[:, None], some(w.max(1))[:, None], fps, 2.5, 0.06)[0][:, 0][:, [0, 2]]


def repair(d, rig, fps, W, H, f, place=None, reach=()):
    """place: optional (floor position of each foot (T,2,2), weights (T,2)) in character metres; the body then stands there (group.py)
    reach: [(side, target wrist path (T,3), weight (T,))], hands that hold a partner's hand"""
    stats = {}
    d, stats['swap_frames_fixed'] = fix_swaps(d)
    p, conf = build(d, rig, fps, W, H, f, stats, bridge=place is not None)
    resolve_legs(p, fps)
    if place is not None:
        stand_at(p, fps, *place)
    air = ground(p, fps, stats, image_heights(d, rig, fps), np.nan_to_num(d['vis'][:, 27:29].min(1)))
    c = lock_feet(p, fps, air)
    hf = floor_hands(p, d, fps)
    resolve_arms(p, fps)
    hp, flat = press_palms(p, d, fps)
    if hp.any():
        resolve_arms(p, fps, 8, flat)
    stats['floor_hand_frames'], stats['palm_contact_frames'] = [int(x) for x in hf.sum(0)], int(hp.sum())
    loc, Rw, P = p.fk()
    lo, _ = lowest(rig, Rw, P)
    sink = np.maximum(0, -lo)       # hands/knees on the floor: lift gently
    if sink.max() > 0.002:
        p.hips[:, 1] += np.linalg.norm(envelope(np.stack([sink * 0, sink, sink * 0], 1), fps), axis=1)
        _, Rw, P = p.fk()
        for i, s in enumerate(SIDES):
            so, w = rig.soles(Rw, P)[:, i, :, 1].min(1), ramp(c[:, i], 2)
            leg_ik(p, s, P[:, rig.idx[s + 'Foot']] - Y * (np.minimum(so, 0.2) * w + np.minimum(so, 0) * (1 - w))[:, None])
    polish(p, fps, c)
    if place is not None:
        stats['calmed_arm_frames'] = calm_arms(p, fps)
    for s, goal, w in reach:
        W_ = p.fk()[2][:, rig.idx[s + 'Hand']]
        arm_ik(p, s, W_ + (goal - W_) * w[:, None])
    loc, Rw, P = p.fk()
    expr = expressions(d, fps, conf)
    return loc, p.hips, c, conf, expr, stats


def polish(p, fps, c):
    """light smoothing of the solved joints: collision pushes and contact blends must not leave frame-to-frame chatter"""
    one = np.ones(p.n)
    for s in SIDES:
        k = s + 'Arm'
        p.d[k] = unit(smooth(p.d[k], one, fps, 8))
        p.psi[k], p.fx[k] = smooth(p.psi[k], one, fps, 7), np.maximum(smooth(p.fx[k], one, fps, 8), np.radians(0.5))
        p.hand[s] = smooth_rot(p.hand[s], one, fps, 8)
    # legs: smooth the free phases only, planted feet stay exactly where they are; the hips path itself must be calm
    # because a nearly straight leg amplifies every hip tremor at the knee
    _, Rw, P = p.fk()
    p.hips = smooth(p.hips, one, fps, 5)
    for i, s in enumerate(SIDES):
        a = P[:, p.rig.idx[s + 'Foot']]
        w = ramp(c[:, i], 2)[:, None]
        p.psi[s + 'Leg'] = smooth(p.psi[s + 'Leg'], one, fps, 5)
        p.foot[s] = np.where(w[:, :, None] > 0.99, p.foot[s], smooth_rot(p.foot[s], one + 50 * w[:, 0], fps, 7))
        t = a * w + smooth(a, one + 50 * w[:, 0], fps, 7) * (1 - w)
        t[:, 1] = np.maximum(t[:, 1], -(p.foot[s] @ p.rig.sole.T)[:, 1].min(1))
        leg_ik(p, s, t)
    for it in range(2):                  # whatever still dips below the floor lifts the body, planted feet stay
        _, Rw, P = p.fk()
        sink = np.maximum(0, -rig_soles(p, Rw, P).min(1))
        if sink.max() < 0.003:
            break
        feet = {s: P[:, p.rig.idx[s + 'Foot']] + Y * np.maximum(0, -rig_soles(p, Rw, P)[:, i])[:, None] for i, s in enumerate(SIDES)}
        p.hips[:, 1] += 0.5 * np.linalg.norm(envelope(sink[:, None] * Y, fps), axis=1)
        for s in SIDES:
            leg_ik(p, s, feet[s])


def calm_arms(p, fps, rounds=8):
    """an arm that is hidden by a partner for a moment comes back with a jump. Only around joints that turn faster than the gate allows
    (with margin), or that still overlap the body, the arm is smoothed harder and pushed out again; everything else stays as it is."""
    touched = np.zeros((p.n, 2), bool)
    k = max(3, int(0.12 * fps))
    best = None
    for it in range(rounds + 1):
        loc, Rw, P = p.fk()
        C = capsules(p.rig, Rw, P)
        bad = np.zeros((p.n, 2), bool)
        for i, s in enumerate(SIDES):
            for b in ('UpperArm', 'LowerArm', 'Hand'):
                w = np.degrees(np.linalg.norm(rotvec(tr(loc[s + b][:-1]) @ loc[s + b][1:]), axis=1)) * fps
                bad[:-1, i] |= w > 1500
                bad[1:, i] |= w > 1500
            deep = np.max([depth(C[a], C[b])[0] for a, b in arm_pairs(s)], 0) > 0.022
            bad[:, i] |= deep
        if best is None or bad.sum() < best[0]:            # pushing out and smoothing can trade one fault for another: keep the best round
            best = (bad.sum(), [{q: v.copy() for q, v in x.items()} for x in (p.d, p.psi, p.fx, p.hand)])
        if not bad.any() or it == rounds:
            break
        touched |= bad
        one = np.ones(p.n)
        for i, s in enumerate(SIDES):
            if not bad[:, i].any():
                continue
            q, w = s + 'Arm', ramp(bad[:, i], k)
            fc = 3.5 if it < 3 else 2.2
            mix = lambda x, y: x + (y - x) * w.reshape((-1,) + (1,) * (x.ndim - 1))
            p.d[q] = unit(mix(p.d[q], unit(smooth(p.d[q], one, fps, fc))))
            p.psi[q] = mix(p.psi[q], smooth(p.psi[q], one, fps, fc))
            p.fx[q] = np.maximum(mix(p.fx[q], smooth(p.fx[q], one, fps, fc)), np.radians(0.5))
            h = rotvec(tr(p.hand[s]) @ smooth_rot(p.hand[s], one, fps, fc))
            p.hand[s] = p.hand[s] @ from_rotvec(h * w[:, None])
        resolve_arms(p, fps, 8)
    p.d, p.psi, p.fx, p.hand = best[1]
    return [int(x) for x in touched.sum(0)]


def rig_soles(p, Rw, P):
    return p.rig.soles(Rw, P)[..., 1].min(2)


def expressions(d, fps, conf):
    """blendshapes -> channels of the existing face rig (src/web/src/face.js)"""
    n = len(d['time'])
    names = [str(x) for x in d['names']]
    if not names or d['face_ok'].sum() < 5:
        return {}
    w = d['face_ok'].astype(float)
    g = {}
    for k, src in S.BLEND.items():
        v = np.mean([d['blend'][:, names.index(b)] for b in src if b in names], 0).astype(float)
        base = np.percentile(v[w > 0], 20)          # neutral face of this person
        base = min(base, 0.35)
        v = np.clip((v - base) / (1 - base), 0, 1)
        g[k] = np.clip(smooth(v, w, fps, 10 if k == 'blink' else 6), 0, 1)
    vis = np.clip(conf['face'] * 1.5, 0, 1)
    ch = dict(mthA=np.clip(g['aa'] * 1.3, 0, 1), mthOh=g['funnel'] * 0.8, mthU=g['pucker'] * 0.6, mthFun=g['smile'] * 0.8, mthSad=g['frown'] * 0.5,
              brwUp=g['browUp'] * 0.8, brwAngry=g['browDown'] * 0.4, eyeWide=g['wide'] * 0.5, blink=np.clip((g['blink'] - 0.15) * 1.6, 0, 1))
    return {k: np.clip(v, 0, 1) * vis for k, v in ch.items()}
