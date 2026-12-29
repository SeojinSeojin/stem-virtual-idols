"""Several dancers from one video -> one clip per member on a shared floor.

  scripts/mocap.sh group VIDEO --name NAME --people 4 --cast yul,seol,bomi,haeon --start S --end S
Cast order = left to right at the start of the span. Outputs output/mocap/NAME/: NAME.json (group), NAME.<member>.json (clips), report.json.
Exit code 3 = quality gate failed.
"""
import json, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares
from mathx import *
from rig import Rig, ROOT
import extract as X_, people as PP, repair as RP, solve as S, validate as V

ANKLE, FOOT = 0.09, 0.04


# ---------------------------------------------------------------- one camera above one floor
class Floor:
    """pinhole camera, no roll: focal (px), downward pitch, height above the floor in metres. World: x image-right, y up, D = distance from the camera."""

    def __init__(self, f, pitch, h, W, H):
        self.f, self.pitch, self.h, self.W, self.H = f, pitch, h, W, H

    def ground(self, u, v, y):
        rx, ry = (u - self.W / 2) / self.f, (v - self.H / 2) / self.f
        dn = ry * np.cos(self.pitch) + np.sin(self.pitch)
        t = (self.h - y) / np.maximum(dn, 0.02)
        return t * rx, t * (np.cos(self.pitch) - ry * np.sin(self.pitch))

    def project(self, x, y, D):
        z = (self.h - y) * np.sin(self.pitch) + D * np.cos(self.pitch)
        return self.W / 2 + self.f * x / z, self.H / 2 + self.f * ((self.h - y) * np.cos(self.pitch) - D * np.sin(self.pitch)) / z


def upright(d):
    P, v = np.nan_to_num(d['world'].astype(float)) * S.FLIP, np.nan_to_num(d['vis'])
    up = unit((P[:, 11] + P[:, 12]) / 2 - (P[:, 23] + P[:, 24]) / 2)
    ok = np.isfinite(d['world'][:, 0, 0]) & (v[:, [11, 12, 23, 24, 25, 26, 27, 28]].min(1) > 0.6) & (up[:, 1] > 0.94)
    for a, b, c in ((23, 25, 27), (24, 26, 28)):
        ok &= np.sum(unit(P[:, b] - P[:, a]) * unit(P[:, c] - P[:, b]), -1) > 0.92
    return ok


def fit_floor(D, W, H, stature=1.27):
    """camera pitch, height and focal length from everybody who stands straight at different distances: their ankles must lie on one
    floor and their shoulders one body height above it. stature: ankle-to-shoulder height of an adult (sets the overall scale)."""
    I, A, B = [], [], []
    for k, d in enumerate(D):
        m = upright(d)
        im = d['img'][m].astype(float)
        I.append(np.full(m.sum(), k)); A.append(im[:, 27:29, :2].mean(1)); B.append(im[:, 11:13, :2].mean(1))
    I, A, B = np.concatenate(I), np.concatenate(A), np.concatenate(B)
    if len(I) < 30:
        raise SystemExit(f'only {len(I)} frames show somebody standing straight with visible feet: the floor cannot be found')
    n = np.sqrt(max(1, len(I) / 60))

    def res(p):
        c = Floor(np.exp(p[0]) * W, p[1], p[2], W, H)
        x, z = c.ground(A[:, 0], A[:, 1], ANKLE)
        u, v = c.project(x, ANKLE + p[3 + I], z)
        size = np.maximum(20, np.linalg.norm(A - B, axis=1))
        return np.concatenate([(v - B[:, 1]) / size / 0.03 / n, [p[0] / 0.25, (p[1] - 0.05) / 0.2, (p[2] - 1.4) / 0.6], (p[3:] - stature) / 0.05])
    q = least_squares(res, np.r_[0.0, 0.05, 1.4, np.full(len(D), stature)], loss='soft_l1', bounds=(np.r_[-0.7, -0.35, 0.3, np.full(len(D), 1.0)], np.r_[1.1, 0.8, 5, np.full(len(D), 1.55)]))
    p = q.x
    e = res(p)[:len(I)] * 0.03 * n
    return Floor(np.exp(p[0]) * W, p[1], p[2], W, H), p[3:], dict(focal_factor=round(float(np.exp(p[0])), 2), pitch_deg=round(float(np.degrees(p[1])), 1), camera_height_m=round(float(p[2]), 2),
                                                             shoulder_height_m=np.round(p[3:] + ANKLE, 2).tolist(), standing_frames=len(I), height_error_pct=round(100 * float(np.median(np.abs(e))), 1))


def face_the_camera_ray(d, f, W):
    """each crop is seen along its own viewing ray: somebody at the edge who looks frontal is really turned towards the camera"""
    from mathx import smooth
    ok = np.isfinite(d['img'][:, 0, 0])
    u = np.where(ok, np.nan_to_num(d['img'][:, 23:25, 0]).mean(1), W / 2)
    t = np.arange(len(u))
    a = smooth(np.arctan((np.interp(t, t[ok], u[ok]) - W / 2) / f), np.ones(len(u)), 30, 2)
    c, s = np.cos(a), np.sin(a)
    M = np.zeros((len(a), 3, 3))
    M[:, 0, 0], M[:, 0, 2], M[:, 1, 1], M[:, 2, 0], M[:, 2, 2] = c, s, 1, -s, c
    d = dict(d)
    d['world'] = np.einsum('tij,tkj->tki', M, d['world'].astype(float))
    d['hand'] = np.einsum('tij,tskj->tski', M, d['hand'].astype(float))
    F = np.diag(S.FLIP)
    m = d['face_mat'].astype(float).copy()
    m[:, :3, :3] = F @ M @ F @ m[:, :3, :3]           # the face matrix is already y-up, z towards the camera
    d['face_mat'] = m
    return d


def foot_places(d, cam, k, mid):
    """floor position of both feet in character metres (+x image right = the dancer's left when facing the camera, +z towards the camera)"""
    n = len(d['time'])
    Q, w = np.zeros((n, 2, 2)), np.zeros((n, 2))
    for i in (0, 1):
        j = [27 + i, 29 + i, 31 + i]
        im, v = np.nan_to_num(d['img'][:, j, :2].astype(float)).mean(1), np.nan_to_num(d['vis'][:, j]).min(1)
        x, z = cam.ground(im[:, 0], im[:, 1], FOOT)
        Q[:, i] = np.stack([(x - mid[0]) * k, (mid[1] - z) * k], 1)
        w[:, i] = np.clip((v - 0.3) / 0.4, 0, 1) * np.isfinite(d['img'][:, 0, 0])
    return Q, w


# ---------------------------------------------------------------- partners
def flat(C):
    return [c for v in C.values() for c in v]


def partner_depth(Ca, Cb):
    """deepest overlap of two bodies per frame, with the horizontal direction that separates them (pushes a)"""
    near = np.linalg.norm(Ca['torso'][0][0] - Cb['torso'][0][0], axis=1) < 2.0
    n = len(near)
    dp, dr = np.zeros(n), np.zeros((n, 3))
    if near.any():
        cut = lambda C: [tuple(x[near] if np.ndim(x) else x for x in c) for c in flat(C)]
        a, v, _ = RP.depth(cut(Ca), cut(Cb))
        dp[near], dr[near] = a, v
    return dp, dr


def _solve(job):
    d, vrm, fps, W, H, f, Q, w, nudge = job
    rig = Rig(ROOT / vrm)
    r = RP.repair(d, rig, fps, W, H, f, (Q + nudge[:, None], w))
    Rw, P = rig.fk(r[0], r[1])
    return r, RP.capsules(rig, Rw, P)


def solve_all(D, vrms, fps, W, H, f, places, log=print, rounds=8):
    """solve everybody, then move overlapping partners apart along the floor and solve again until nobody touches"""
    K, n = len(D), len(D[0]['time'])
    nudge = np.zeros((K, n, 2))
    first = None
    with ProcessPoolExecutor(min(K, PP.JOBS)) as ex:
        for it in range(rounds + 1):
            rs = list(ex.map(_solve, [(D[k], vrms[k], fps, W, H, f, *places[k], nudge[k]) for k in range(K)]))
            worst, push = 0.0, np.zeros((K, n, 3))
            for a in range(K):
                for b in range(a):
                    dp, v = partner_depth(rs[a][1], rs[b][1])
                    worst = max(worst, dp.max())
                    away = rs[a][0][1] - rs[b][0][1]
                    v = np.where((np.linalg.norm(v[:, [0, 2]], axis=1) > 0.5)[:, None] & (np.sum(v * away, 1) > 0)[:, None], v, away) * [1, 0, 1]
                    x = unit(v) * np.where(dp > 0.005, dp + 0.012, 0)[:, None]
                    push[a] += x / 2
                    push[b] -= x / 2
            first = worst if first is None else first
            log(f'partners: round {it}, deepest overlap {100 * worst:.1f} cm')
            if worst < 0.01 or it == rounds:
                break
            for k in range(K):
                nudge[k] += 1.5 * RP.envelope(push[k], fps, 0.3)[:, [0, 2]]
    return rs, nudge, first


# ---------------------------------------------------------------- checks on the final clips
def group_metrics(rs, D, cam, k_, mid, T, fps, idst):
    K, n = len(rs), len(D[0]['time'])
    m, worst = {}, np.zeros(n)
    pairs = {}
    for a in range(K):
        for b in range(a):
            dp, _ = partner_depth(rs[a][1], rs[b][1])
            worst = np.maximum(worst, dp)
            if (dp > 0.015).any():
                pairs[f'{b}-{a}'] = int((dp > 0.015).sum())
    m['partner_collision_frames_pct'], m['partner_collision_max_cm'], m['partner_collision_pairs'] = round(100 * float((worst > 0.015).mean()), 2), round(100 * float(max(0, worst.max())), 2), pairs
    # where the avatars' hips land in the picture against where the hips were seen, in % of body height; and the left-right order
    U, seen, err = np.zeros((K, n)), np.zeros((K, n)), []
    for a in range(K):
        h = rs[a][0][1] / k_
        U[a], _ = cam.project(h[:, 0] + mid[0], h[:, 1], mid[1] - h[:, 2])
        v = np.nan_to_num(D[a]['vis'][:, 23:25].min(1)) > 0.6
        seen[a] = np.where(v, np.nan_to_num(D[a]['img'][:, 23:25, 0]).mean(1), np.nan)
        err.append(np.abs(U[a] - seen[a]) / (T[a, :, 3] - T[a, :, 1]))
    err = np.stack(err)
    m['placement_error_pct'] = round(100 * float(np.nanmedian(err)), 1)
    m['placement_error_p95_pct'] = round(100 * float(np.nanpercentile(err, 95)), 1)
    bad = tot = swaps = 0
    for a in range(K):
        for b in range(a):
            s = seen[a] - seen[b]
            ok = np.abs(s) > 0.15 * np.nanmedian(T[:, :, 3] - T[:, :, 1])
            tot += ok.sum(); bad += (ok & (np.sign(s) != np.sign(U[a] - U[b]))).sum()
            for ax in (0, 2):
                g = rs[a][0][1][:, ax] - rs[b][0][1][:, ax]
                q = np.sign(g[np.abs(g) > 0.25])
                swaps += int((np.diff(q) != 0).sum())
    m['order_mismatch_pct'] = round(100 * float(bad) / max(1, tot), 2)
    m['position_swaps'] = swaps
    m['root_speed_m_s'] = round(max(float(np.percentile(np.linalg.norm(np.diff(smooth(r[0][1][:, [0, 2]], np.ones(n), fps, 4), axis=0), axis=1), 99.9)) * fps for r in rs), 2)
    m['identity_disagreement_pct'] = round(100 * idst['direction_disagreements'] / (K * n), 2)
    return m


def run(a, code, to_clip):
    t0 = time.time()
    out = Path(a.out or ROOT / 'output' / 'mocap' / a.name)
    out.mkdir(parents=True, exist_ok=True)
    cast = json.loads((ROOT / 'assets' / 'cast.json').read_text())['members']
    ids = a.cast.split(',')
    if len(ids) != a.people or len(set(ids)) != len(ids) or any(c not in cast for c in ids):
        raise SystemExit(f'--cast needs {a.people} different members of {sorted(cast)}')
    vrms = []
    for c in ids:
        o = cast[c].get('new_work_outfit')
        vrms.append(cast[c]['outfits'][o] if o else cast[c]['vrm'])
    d, f, boxes, stab, info = PP.prepare(a.video, ROOT / 'work' / 'mocap', a.start, a.end, not a.no_stabilise)
    W, H, fps = info['width'], info['height'], info['fps']
    T, idst, proto = PP.identify(f, boxes, a.people, fps, H)
    D = PP.landmarks(f, d, T, proto, fps)
    T = PP.fill(T, fps)
    order = np.argsort((T[:, :int(fps), 0] + T[:, :int(fps), 2]).mean(1))       # left to right at the start
    D, T = [D[k] for k in order], T[order]
    idst['undecided_pct'] = [idst['undecided_pct'][k] for k in order]
    t1 = time.time()
    cam, st, fs = fit_floor(D, W, H)
    print('floor:', fs)
    D = [face_the_camera_ray(q, cam.f, W) for q in D]
    rigs = [Rig(ROOT / v) for v in vrms]
    sh = [r.rest[r.idx['leftUpperArm'], 1] - ANKLE for r in rigs]
    k_ = float(np.mean(sh) / np.mean(st))                                      # one scale for the whole formation
    raw = [foot_places(q, cam, 1.0, (0, 0)) for q in D]
    pts = np.concatenate([q[w > 0.5] for q, w in raw])
    mid = (float(np.median(pts[:, 0])), float(-np.median(pts[:, 1])))
    places = [foot_places(q, cam, k_, mid) for q in D]
    rs, nudge, first = solve_all(D, vrms, fps, W, H, cam.f, places)
    gm = group_metrics(rs, D, cam, k_, mid, T, fps, idst)
    gm['partner_overlap_before_cm'], gm['partner_push_max_cm'] = round(100 * float(first), 1), round(100 * float(np.linalg.norm(nudge, axis=2).max()), 1)
    fails = [f'{k}: {gm[k]} > {v}' for k, v in V.LIM['group_gate'].items() if gm[k] > v]
    camr = V.camera_report(D[0]['cam'], fps)
    if camr['cuts']:
        fails.append(f"camera cuts at {camr['cuts']} s of the span: solve each shot separately")
    if camr['pan_pct_per_s'] > V.LIM['camera_pan_pct_per_s'] or camr['zoom_total_pct'] > V.LIM['camera_zoom_pct']:
        fails.append(f'the picture still moves after stabilising ({camr})')
    src = dict(file=Path(a.video).name, sha256=X_.sha256(a.video), width=W, height=H, fps=fps, start=a.start, license=a.license, url=a.url, author=a.author)
    pipe = dict(code=code, extract_version=X_.VERSION, people_version=PP.VERSION, models={k: v['sha256'][:12] for k, v in X_.MODELS.items()}, camera=camr, stabilise=stab, floor=fs)
    members, rep = [], []
    for k, c in enumerate(ids):
        (loc, hips, con, conf, expr, stats), rig, dk = rs[k][0], rigs[k], D[k]
        m = V.measure(loc, hips, rig, fps, con)
        m['deviation_from_landmarks_deg'] = V.fidelity(loc, hips, rig, dk, stats['gravity'])
        m['misread_frames_pct'] = m['deviation_from_landmarks_deg'].pop('misread_frames_pct')
        m['low_confidence_span_s'], m['low_confidence_spans'] = V.low_confidence(dk, fps)
        mf = V.gate(m, conf['body'])
        rv = [x for x in [V.skirt_review(loc, hips, rig, fps)] if x]
        fails += [f'{c}: {x}' for x in mf]
        clip = to_clip(loc, hips, rig, info, con, conf, expr, kind='repaired', name=f'{a.name}.{c}', group=a.name, source=src, character=c, vrm=vrms[k], qa=dict(passed=not mf, failed=mf, review=rv, metrics=m),
                       proportions=dict(hips_height=round(rig.hips_h, 5), leg=round(rig.leg, 5)), pipeline=dict(pipe, repair=stats))
        (out / f'{a.name}.{c}.json').write_text(json.dumps(clip))
        members.append(dict(character=c, vrm=vrms[k], clip=f'{a.name}.{c}.json', passed=not mf))
        rep.append(dict(character=c, passed=not mf, failed=mf, review=rv, metrics=m, repair=stats))
        print(f"  {c:6s} {'PASS' if not mf else 'FAIL ' + '; '.join(mf)}   misread {m['misread_frames_pct']} lowconf {m['low_confidence_spans']} slide {m['foot_slide_cm_s']} jitter {m['jitter_m_s2']} off-balance {m['off_balance_cm']} pops {m['pops_at']} limits {m['limit_violations_by_joint']} self {m['collision_max_cm']}")
    g = dict(format='stem-motion-group', version=1, name=a.name, fps=round(fps, 5), frames=len(D[0]['time']), duration=len(D[0]['time']) / fps, source=src, members=members,
             view=dict(focal=cam.f / W, pitch=cam.pitch, x=round(-mid[0] * k_, 4), y=round(cam.h * k_, 4), z=round(mid[1] * k_, 4), aspect=W / H), qa=dict(passed=not fails, failed=fails, metrics=gm))
    (out / f'{a.name}.json').write_text(json.dumps(g))
    (out / 'report.json').write_text(json.dumps(dict(name=a.name, passed=not fails, failed=fails, group=gm, identities=idst, pipeline=pipe, members=rep, seconds=round(time.time() - t0, 1), solve_seconds=round(time.time() - t1, 1)), indent=1))
    boxes_ = [{c: np.round(T[k, i] / [W, H, W, H], 4).tolist() for k, c in enumerate(ids)} for i in range(0, T.shape[1])]
    (out / 'boxes.json').write_text(json.dumps(boxes_))
    (out / 'stable.path').write_text(str(f))
    print(f"{a.name}: {g['frames']} frames, {a.people} people  " + ('PASS' if not fails else 'FAIL\n  - ' + '\n  - '.join(fails)))
    print('  group', gm, camr)
    return 0 if not fails else 3
