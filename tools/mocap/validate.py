"""Motion quality metrics and the pass/fail gate, computed from the final local rotations only (never from solver state)."""
import numpy as np
from mathx import *
from repair import LIM, SIDES, capsules, arm_pairs, LEG_PAIRS, depth, lowest, twist_swing


def hinge(rig, k):
    q = rig.limb[k]
    return q['d'], q['h'], q['d2'], q['a0']


def limb_angles(loc, rig):
    """per frame: signed elbow/knee flexion, off-axis bend, wrist, ankle, hip, spine, neck angles in degrees"""
    o = {}
    e = lambda M: np.degrees(rotvec(M))
    for s in SIDES:
        sg = 1 if s == 'left' else -1
        for k, b, (dl, hl, d2, a0) in (('elbow', 'LowerArm', hinge(rig, s + 'Arm')), ('knee', 'LowerLeg', hinge(rig, s + 'Leg'))):
            v = loc[s + b] @ d2                              # lower bone direction in the upper bone's frame
            f = np.cross(hl, dl)
            o[f'{s}_{k}'] = np.degrees(np.arctan2(v @ f, v @ dl) - a0)
            o[f'{s}_{k}_side'] = np.degrees(np.arcsin(np.clip(v @ hl, -1, 1)) - np.arcsin(d2 @ hl))
        U, da = loc[s + 'UpperArm'], rig.limb[s + 'Arm']['d']
        o[s + '_armtwist'] = sg * np.degrees(rotvec(tr(swing(da, U @ da)) @ U) @ da)      # sleeve twist, mirrored to the left side
        v = twist_swing(loc[s + 'Hand'])[1] @ np.array([sg, 0, 0])      # bend relative to the (pronated) forearm
        o[s + '_wristflex'] = np.degrees(np.arctan2(v[:, 1], v[:, 0] * sg))
        o[s + '_wristdev'] = np.degrees(np.arcsin(np.clip(v[:, 2], -1, 1)))
        v = loc[s + 'UpperLeg'] @ -Y
        fl = np.arctan2(v[:, 2], -v[:, 1])
        o[s + '_hipflex'] = np.degrees(np.where(fl < -np.pi / 2 - 0.6, fl + 2 * np.pi, fl))
        o[s + '_hipabd'] = np.degrees(np.arcsin(np.clip(v[:, 0] * sg, -1, 1)))
        a = e(loc[s + 'Foot'])
        o[s + '_ankle'], o[s + '_ankleyaw'] = -a[:, 0], a[:, 1]
        for i, f in enumerate(('Index', 'Middle', 'Ring', 'Little')):
            for j, g in enumerate(('Proximal', 'Intermediate', 'Distal')):
                if s + f + g in loc:
                    o[f'{s}_{f}{g}'] = -sg * np.degrees(rotvec(loc[s + f + g])[:, 2])
    sp = loc['spine'] @ loc['chest'] @ (loc['upperChest'] if 'upperChest' in loc else np.eye(3))
    nk = loc['neck'] @ loc['head']
    for k, M in (('spine', sp), ('neck', nk)):
        a = e(M)
        o[k + '_pitch'], o[k + '_yaw'], o[k + '_roll'] = a.T
    return o


def limits_table():
    t = {}
    for s in SIDES:
        t.update({f'{s}_elbow': LIM['elbow'], f'{s}_knee': LIM['knee'], f'{s}_elbow_side': [-3, 3], f'{s}_knee_side': [-3, 3], s + '_armtwist': [LIM['hinge_twist_arm'][0] - 5, LIM['hinge_twist_arm'][1] + 5],
                  s + '_wristflex': [-LIM['wrist_flex'] - 5, LIM['wrist_flex'] + 5], s + '_wristdev': [-LIM['wrist_dev'] - 5, LIM['wrist_dev'] + 5],
                  s + '_hipflex': LIM['hip_flex'], s + '_hipabd': LIM['hip_abduct'], s + '_ankle': LIM['ankle_pitch'], s + '_ankleyaw': [-LIM['ankle_yaw'], LIM['ankle_yaw']]})
        for f in ('Index', 'Middle', 'Ring', 'Little'):
            for g, r in zip(('Proximal', 'Intermediate', 'Distal'), LIM['finger']):
                t[f'{s}_{f}{g}'] = r
    for k, v in (('spine', LIM['spine_total']), ('neck', LIM['neck_total'])):
        t[k + '_pitch'], t[k + '_yaw'], t[k + '_roll'] = [[-x, x] for x in v]
    return t


BODY = ['hips', 'spine', 'chest', 'head'] + [s + b for s in SIDES for b in ('UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot')]


def measure(loc, hips, rig, fps, contact, gate_only=False):
    """contact: (T,2) planted-foot mask from the repaired clip, used for every variant so slide numbers are comparable"""
    n = len(hips)
    loc = {**{b: np.tile(np.eye(3), (n, 1, 1)) for b in BODY + ['neck']}, **loc}      # a bone without a track stays at rest
    Rw, P = rig.fk(loc, hips)
    ix = rig.idx
    m = {'frames': n}
    ang = limb_angles(loc, rig)
    tol = LIM['tolerance_deg']
    bad, by = np.zeros(n, bool), {}
    for k, (a, b) in limits_table().items():
        if k in ang:
            v = (ang[k] < a - tol) | (ang[k] > b + tol)
            if v.any():
                by[k] = int(v.sum())
            if 'Proximal' not in k and 'Intermediate' not in k and 'Distal' not in k:
                bad |= v
    m['limit_violation_joint_frames'] = int(sum(by.values()))
    m['limit_violation_frames_pct'] = round(100 * bad.mean(), 2)
    m['limit_violations_by_joint'] = dict(sorted(by.items(), key=lambda x: -x[1])[:8])
    hyper = [ang[f'{s}_{k}'] < -tol for s in SIDES for k in ('elbow', 'knee')] + [np.abs(ang[f'{s}_{k}_side']) > 15 for s in SIDES for k in ('elbow', 'knee')]
    m['hyperextension_frames'] = int(np.any(hyper, 0).sum())
    # same rule as Idol.qaElbowBehind (Q2): upper arm more than 0.5 behind the torso plane
    beh = np.zeros(n, bool)
    che = Rw[:, ix['upperChest' if 'upperChest' in rig else 'chest']]
    for s in SIDES:
        e = unit(P[:, ix[s + 'LowerArm']] - P[:, ix[s + 'UpperArm']])
        beh |= -np.sum(e * che[:, :, 2], -1) > LIM['elbow_behind']
    m['elbow_behind_frames'] = int(beh.sum())
    # rotation continuity: stored quaternions keep their sign; a "pop" is a joint turning faster than 1800 deg/s for one frame
    flips = pops = 0
    popb = {}
    for b in BODY:
        q = R.from_matrix(loc[b]).as_quat()
        q = continuous(q)
        flips += int((np.sum(q[1:] * q[:-1], 1) < 0).sum())
        w = np.degrees(np.linalg.norm(rotvec(tr(loc[b][:-1]) @ loc[b][1:]), axis=1)) * fps
        pops += int((w > 1800).sum())
        if (w > 1800).any():
            popb[b] = [round(float(x) / fps, 2) for x in np.where(w > 1800)[0][:4]]
    m['quaternion_flips'], m['pops'], m['pops_at'] = flips, pops, popb
    # jitter: RMS acceleration above 7 Hz of the main joints (deliberate dance motion lies below)
    J = P[:, [ix[b] for b in BODY]].reshape(n, -1)
    if n > 12:
        hi = J - smooth(J, np.ones(n), fps, min(7, fps * 0.4))
        acc = np.diff(hi, 2, axis=0) * fps * fps
        aj = np.sqrt((acc.reshape(n - 2, -1, 3) ** 2).sum(-1).mean(0))
        m['jitter_worst'] = {BODY[i]: round(float(aj[i]), 1) for i in np.argsort(-aj)[:4]}
        m['jitter_m_s2'] = round(float(np.sqrt((acc.reshape(n - 2, -1, 3) ** 2).sum(-1).mean())), 2)
    # feet
    so = rig.soles(Rw, P)
    mid = so.mean(2)
    v = np.linalg.norm(np.diff(mid[:, :, [0, 2]], axis=0), axis=-1) * fps * 100
    c = contact[1:] & contact[:-1]
    m['foot_slide_cm_s'] = round(float(v[c].mean()), 2) if c.any() else 0.0
    m['foot_slide_p95_cm_s'] = round(float(np.percentile(v[c], 95)), 2) if c.any() else 0.0
    m['contact_frames'] = [int(x) for x in contact.sum(0)]
    low, _ = lowest(rig, Rw, P)
    m['ground_penetration_cm'] = round(float(max(0, -so[..., 1].min())) * 100, 2)
    m['ground_penetration_frames'] = int((so[..., 1].min((1, 2)) < -0.01).sum())
    h = np.where(contact, so[..., 1].min(2), 0)
    m['planted_foot_float_cm'] = round(float(np.abs(h).max()) * 100, 2)
    # balance: while standing upright, how far the body's mass is off its feet (median offset over the clip; invisible from the front)
    hip, sh = P[:, 0], (P[:, ix['leftUpperArm']] + P[:, ix['rightUpperArm']]) / 2
    st = (unit(sh - hip)[:, 1] > 0.9) & (hip[:, 1] - so[..., 1].min((1, 2)) > 0.7 * rig.leg)
    off = (0.6 * hip + 0.4 * sh - mid.mean(1))[:, [0, 2]]
    m['off_balance_cm'] = round(100 * float(np.linalg.norm(np.median(off[st], 0))), 1) if st.sum() > max(8, 0.25 * n) else 0.0
    # self collision
    C = capsules(rig, Rw, P)
    pairs = sorted({tuple(sorted(x)) for s in SIDES for x in arm_pairs(s)}) + LEG_PAIRS
    D = np.stack([depth(C[a], C[b])[0] for a, b in pairs], 1)
    m['collision_frames_pct'] = round(100 * float((D.max(1) > 0.015).mean()), 2)
    m['collision_max_cm'] = round(float(max(0, D.max())) * 100, 2)
    m['collision_pairs'] = {'/'.join(pairs[i]): int((D[:, i] > 0.015).sum()) for i in np.argsort(-(D > 0.015).sum(0))[:4] if (D[:, i] > 0.015).any()}
    return m


def continuous(q):
    q = q.copy()
    s = np.sign(np.sum(q[1:] * q[:-1], 1))
    s[s == 0] = 1
    q[1:] *= np.cumprod(s)[:, None]
    return q


def fidelity(loc, hips, rig, d, G=None):
    """how far limb directions moved away from what was actually seen (confident frames only), degrees"""
    from solve import L, FLIP
    Rw, P = rig.fk(loc, hips)
    ix, o = rig.idx, {}
    W = np.nan_to_num(d['world'].astype(float)) * FLIP
    if G is not None:
        W = W @ np.asarray(G).T
    off = np.zeros(len(hips), bool)
    for part, chain in (('arms', (('sh', 'el', 'UpperArm', 'LowerArm'), ('el', 'wr', 'LowerArm', 'Hand'))), ('legs', (('hip', 'kn', 'UpperLeg', 'LowerLeg'), ('kn', 'an', 'LowerLeg', 'Foot')))):
        e = []
        for i, s in enumerate(SIDES):
            for a, b, u, v in chain:
                ok = (d['vis'][:, L[a][i]] > 0.7) & (d['vis'][:, L[b][i]] > 0.7)
                x = unit(W[:, L[b][i]] - W[:, L[a][i]])
                y = unit(P[:, ix[s + v]] - P[:, ix[s + u]])
                q = np.degrees(np.arccos(np.clip(np.sum(x * y, -1), -1, 1)))
                off |= ok & (q > 40)
                e.append(q[ok])
        e = np.concatenate(e)
        o[part] = round(float(np.median(e)), 1) if len(e) else None
    o['misread_frames_pct'] = round(100 * float(off.mean()), 1)       # a clearly seen limb ends up more than 40 degrees away
    return o


def low_confidence(d, fps):
    """longest time both legs, or an arm, were mostly guessed: (seconds, [[start, end], ...] longer than 0.3 s)"""
    v = np.nan_to_num(d['vis'])
    legs = v[:, [25, 26, 27, 28]].mean(1) < 0.4
    arms = np.minimum(v[:, [13, 15]].mean(1), v[:, [14, 16]].mean(1)) < 0.3
    r = runs(clean_mask(legs | arms, 1, int(0.15 * fps)))
    return round(float(max([(b - a) / fps for a, b in r], default=0.0)), 2), [[round(float(a) / fps, 2), round(float(b) / fps, 2)] for a, b in r if b - a > 0.3 * fps]


def skirt_review(loc, hips, rig, fps):
    """times to inspect by eye on skirt/dress models: a thigh lifted past the angle where skirtSeat.js starts draping, so
    it may come through the cloth. A review note, not a gate failure: skirts may sit, kneel and squat (PRODUCTION_BIBLE 4.1a)."""
    if not rig.skirt:
        return None
    _, P = rig.fk(loc, hips)
    a = np.max([np.degrees(np.arccos(np.clip(-unit(P[:, rig.idx[s + 'LowerLeg']] - P[:, rig.idx[s + 'UpperLeg']])[:, 1], -1, 1))) for s in SIDES], 0)
    m = a > LIM['skirt_review_deg']
    if not m.any():
        return None
    spans = [[round(float(x) / fps, 2), round(float(y) / fps, 2)] for x, y in runs(clean_mask(m, 1, int(0.2 * fps)))]
    return dict(check='thigh through skirt', max_thigh_deg=round(float(a.max())), frames_pct=round(100 * float(m.mean()), 1), spans_s=spans)


def camera_report(cam, fps):
    """fixed-camera assumption: hard cuts and background drift (the solver would read both as body motion)"""
    p = np.cumsum(cam[:, :3], 0)
    k = max(1, int(round(fps)))
    drift = np.linalg.norm(p[k:, :2] - p[:-k, :2], axis=1).max() if len(p) > k else 0.0
    return dict(cuts=[round(float(i) / fps, 2) for i in np.where(cam[:, 3] > 0)[0]], pan_pct_per_s=round(100 * float(drift), 1), zoom_total_pct=round(100 * float(np.ptp(p[:, 2])), 1), checked_frames_pct=round(100 * float(cam[1:, 4].mean()), 1))


def gate(m, conf_body):
    """list of failed checks (empty = the clip may be rendered)"""
    m['untracked_pct'] = round(100 * float((conf_body < 0.3).mean()), 1)
    return [f'{k}: {m[k]} > {v}' for k, v in LIM['gate'].items() if m.get(k, 0) > v]
