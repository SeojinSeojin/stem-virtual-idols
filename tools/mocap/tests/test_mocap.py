"""Synthetic tests with known answers (scripts/mocap.sh test). No video, models or GPU needed; the browser parity test needs node_modules."""
import json, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from rig import Rig, ROOT
from mathx import R, X, Y, Z, axis_rot, unit, smooth, seg_seg, rotvec, tr
import solve as S, repair as RP, validate as V, cli

RIG = Rig(ROOT / 'assets/characters/yul/model.vrm')
W, H, F, FPS = 1000, 1000, 1000.0, 30.0


def motion(n=90):
    """standing dance-like motion with exact hinges; returns local rotations and hips"""
    t = np.arange(n) / FPS
    loc = {b: np.tile(np.eye(3), (n, 1, 1)) for b in ['hips', 'spine', 'chest', 'neck', 'head'] + [s + b for s in RP.SIDES for b in ('UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot')]}
    for s, sg in (('left', 1), ('right', -1)):
        up = np.radians(-40 + 30 * np.sin(2 * np.pi * 0.5 * t + (0 if sg > 0 else 1)))
        loc[s + 'UpperArm'] = axis_rot(Z, up * sg)
        loc[s + 'LowerArm'] = axis_rot(RIG.limb[s + 'Arm']['h'], np.radians(50 + 35 * np.sin(2 * np.pi * 0.7 * t)))
    return loc, np.tile(RIG.rest[0], (n, 1))


def landmarks(loc, hips, noise=0.0, seed=0):
    n = len(hips)
    Rw, P = RIG.fk(loc, hips)
    q = lambda b: P[:, RIG.idx[b]]
    M = np.zeros((n, 33, 3))
    for i, s in enumerate(('left', 'right')):
        for k, b in (('sh', 'UpperArm'), ('el', 'LowerArm'), ('wr', 'Hand'), ('hip', 'UpperLeg'), ('kn', 'LowerLeg'), ('an', 'Foot')):
            M[:, S.L[k][i]] = q(s + b)
        so = RIG.soles(Rw, P)[:, i]
        M[:, S.L['heel'][i]], M[:, S.L['toe'][i]] = so[:, 0], so[:, 1]
        M[:, S.L['ear'][i]] = q('head') + [0.07 * (1 - 2 * i), 0.08, 0]
        for k in ('pinky', 'index'):
            M[:, S.L[k][i]] = q(s + 'Hand')
    M[:, 0] = q('head') + [0, 0.05, 0.1]
    M += np.random.default_rng(seed).normal(0, noise, M.shape)
    c = (M[:, 23] + M[:, 24]) / 2
    cam = M * S.FLIP + [0, 1.0, 5.0]          # camera 5 m away, 1 m high, level
    img = np.stack([F * cam[..., 0] / cam[..., 2] + W / 2, F * cam[..., 1] / cam[..., 2] + H / 2, cam[..., 2] * 0], -1)
    return dict(time=np.arange(n) / FPS, img=img, world=(M - c[:, None]) * S.FLIP, vis=np.ones((n, 33)), hand=np.full((n, 2, 21, 3), np.nan), hand_score=np.zeros((n, 2)),
                face_mat=np.full((n, 4, 4), np.nan), face_ok=np.zeros(n), blend=np.zeros((n, 52)), cam=np.zeros((n, 5)), names=np.array([]))


def run(d):
    loc, hips, c, conf, expr, st = RP.repair(d, RIG, FPS, W, H, F)
    return loc, hips, c, conf, st, V.measure(loc, hips, RIG, FPS, c)


class Repair(unittest.TestCase):
    def setUp(self):
        self.loc, self.hips = motion()
        self.Pt = RIG.fk(self.loc, self.hips)[1]

    def err(self, loc, hips, bones, frames=slice(None)):
        P = RIG.fk(loc, hips)[1]
        i = [RIG.idx[b] for b in bones]
        return 100 * np.linalg.norm((P[:, i] - P[:, :1]) - (self.Pt[:, i] - self.Pt[:, :1]), axis=-1)[frames].mean()

    def test_clean_input_is_preserved(self):
        loc, hips, c, conf, st, m = run(landmarks(self.loc, self.hips))
        self.assertLess(self.err(loc, hips, ['leftHand', 'rightHand', 'leftLowerArm', 'rightLowerArm']), 3.5)
        self.assertEqual(V.gate(dict(m, misread_frames_pct=0, low_confidence_span_s=0), conf['body']), [])
        self.assertEqual(st['airborne_frames'], 0)

    def test_noise_is_reduced_and_feet_stay_planted(self):
        d = landmarks(self.loc, self.hips, noise=0.012)
        raw = S.raw_motion(d, RIG, W, H, F)
        loc, hips, c, conf, st, m = run(d)
        r = V.measure(*raw, RIG, FPS, c)
        self.assertLess(m['jitter_m_s2'], 0.2 * r['jitter_m_s2'])
        self.assertGreater(c.mean(), 0.9)
        self.assertLess(m['foot_slide_cm_s'], 1.0)
        self.assertLess(m['ground_penetration_cm'], 0.5)

    def test_missing_wrist_is_bridged(self):
        d = landmarks(self.loc, self.hips, noise=0.004)
        d['vis'][40:50, 15] = 0.05
        d['world'][40:50, 15] += [0.3, -0.4, 0.2]            # nonsense guess with low confidence
        loc, hips, *_ = run(d)
        self.assertLess(self.err(loc, hips, ['leftHand'], slice(40, 50)), 9)

    def test_lost_person_frames_are_bridged(self):
        d = landmarks(self.loc, self.hips)
        for k in ('world', 'img'):
            d[k][30:38] = np.nan
        d['vis'][30:38] = 0
        loc, hips, c, conf, st, m = run(d)
        self.assertTrue(all(np.isfinite(v).all() for v in loc.values()) and np.isfinite(hips).all())
        self.assertLess(conf['body'][34], 0.1)
        self.assertEqual(m['pops'], 0)

    def test_glitch_is_rejected(self):
        d = landmarks(self.loc, self.hips)
        d['world'][45, 13] += [0.5, 0.5, 0]                   # confident one-frame outlier
        loc, hips, *_ = run(d)
        self.assertLess(self.err(loc, hips, ['leftLowerArm'], slice(43, 48)), 5)

    def test_left_right_swap_is_undone(self):
        d = landmarks(self.loc, self.hips)
        m = RP.swap_idx()
        for k in ('world', 'img', 'vis'):
            d[k][20:27] = d[k][20:27][:, m]
        fixed, n = RP.fix_swaps(d)
        self.assertEqual(n, 7)

    def test_hyperextension_is_impossible(self):
        loc, hips = motion()
        for s in ('left', 'right'):                          # elbows and knees bent 35 degrees the wrong way
            loc[s + 'LowerArm'] = axis_rot(RIG.limb[s + 'Arm']['h'], np.full(90, np.radians(-35.)))
            loc[s + 'LowerLeg'] = axis_rot(RIG.limb[s + 'Leg']['h'], np.full(90, np.radians(-35.)))
        bad = V.measure(loc, hips, RIG, FPS, np.zeros((90, 2), bool))
        self.assertEqual(bad['hyperextension_frames'], 90)     # the validator must see it ...
        *_, m = run(landmarks(loc, hips))
        self.assertEqual(m['hyperextension_frames'], 0)        # ... and the repair must not produce it
        self.assertEqual(m['elbow_behind_frames'], 0)

    def test_arm_twist_stays_in_the_sleeve_range(self):
        """the hoodies tear open at the shoulder when the upper arm twists too far forward; both sides must be mirrored"""
        n = 60
        for s in RP.SIDES:
            sg = 1 if s == 'left' else -1
            k, d1 = s + 'Arm', np.tile(unit(np.array([0.25 * sg, -1, 0.1])), (n, 1))
            for flex, hi in ((15, RP.LIM['arm_twist_straight']), (110, RP.LIM['hinge_twist_arm'][1])):
                s1 = np.tile(axis_rot(unit(np.cross(d1[0], Z)), np.radians(flex)) @ d1[0], (n, 1))
                out = sg * np.degrees(RP.clip_twist(k, np.radians(np.linspace(-170, 170, n)), d1, s1))
                self.assertLessEqual(out.max(), hi)
                self.assertGreaterEqual(out.min(), RP.LIM['hinge_twist_arm'][0])
                self.assertGreater(out.max(), hi * 0.95)

    def test_small_wrist_bends_shrink_and_large_ones_stay(self):
        a = np.degrees(np.linalg.norm(RP.soften_wrist(np.radians([[0, 0, 20.], [0, 0, 40.], [0, 0, 65.]])), axis=1))
        self.assertAlmostEqual(a[0], 10, delta=0.1)
        self.assertTrue(20 < a[1] < 40)
        self.assertAlmostEqual(a[2], 65, delta=0.1)

    def pose(self):
        d = landmarks(self.loc, self.hips)
        p, _ = RP.build(d, RIG, FPS, W, H, F, {})
        RP.ground(p, FPS, {}, RP.image_heights(d, RIG, FPS), np.ones(p.n))
        return p, d

    def test_palms_that_meet_are_pressed_together(self):
        p, d = self.pose()
        k = slice(30, 60)
        # hands in front of the chest, a few centimetres apart, palms facing, fingers forward
        for s, sg in (('left', 1), ('right', -1)):
            t = p.fk()[2][:, RIG.idx['leftUpperArm']] * [0, 1, 1] + [0.06 * sg, -0.1, 0.25]
            RP.arm_ik(p, s, t)
            x, y = np.array([0, 0, 1.]) * sg, np.array([1., 0, 0])* sg
            p.hand[s] = np.tile(np.stack([x, y, np.cross(x, y)], -1), (p.n, 1, 1))
        for key in ('img', 'world'):
            for b in ('wr', 'index', 'pinky'):
                l, r = RP.L[b]
                d[key][k, r] = d[key][k, l]
        m, flat = RP.press_palms(p, d, FPS)
        self.assertTrue(flat[35:55].all())
        self.assertTrue(m[35:55].all() and not m[:25].any())
        _, Rw, P = p.fk()
        gap = np.linalg.norm(P[:, RIG.idx['leftHand']] - P[:, RIG.idx['rightHand']], axis=1)
        self.assertLess(abs(gap[35:55] - 0.03).max(), 0.01)
        self.assertGreater(gap[:20].min(), 0.09)

    def test_still_hand_at_foot_height_goes_to_the_floor(self):
        p, d = self.pose()
        ix = RIG.idx
        before = p.fk()[2]
        d['img'][:, 15, 1] = d['img'][:, 27:33, 1].max(1) - 2
        d['img'][:, 15, 0] = d['img'][0, 15, 0]
        m = RP.floor_hands(p, d, FPS)
        self.assertTrue(m[:, 0].all() and not m[:, 1].any())
        P = p.fk()[2]
        self.assertGreater((before - P)[:, ix['leftHand'], 1].min(), 0.05)
        sink = (before - P)[:, 0, 1]
        self.assertTrue(-1e-6 <= sink.min() and sink.max() <= RP.SINK + 1e-6)
        for s in RP.SIDES:
            self.assertLess(np.linalg.norm((P - before)[:, ix[s + 'Foot']], axis=1).max(), 0.01)

    def test_legs_out_of_the_picture_stand_instead_of_following_the_guess(self):
        d = landmarks(self.loc, self.hips)
        leg = list(range(25, 33))
        d['img'][:, leg, 1] = H * 1.1
        d['vis'][:, leg] = 0.02
        d['world'][:, 27:33] += np.array([0.5, -0.6, -0.3])        # an invented kick
        st = {}
        p, _ = RP.build(d, RIG, FPS, W, H, F, st)
        P = p.fk()[2]
        self.assertEqual(st['unseen_pct']['leftLeg'], 100.0)
        for s in RP.SIDES:
            v = unit(P[:, RIG.idx[s + 'Foot']] - P[:, RIG.idx[s + 'UpperLeg']])
            self.assertGreater(-v[:, 1].max(), np.cos(np.radians(15)))

    def test_short_exit_and_visible_joints_are_left_alone(self):
        d = landmarks(self.loc, self.hips)
        self.assertFalse(RP.unseen(d, W, H, FPS).any())
        d['img'][40:43, 27, 1] = H * 1.1
        self.assertFalse(RP.unseen(d, W, H, FPS).any())

    def test_flat_hand_is_thin_along_the_palm_normal(self):
        c = (0, 0, 0.03, np.array([[0, 1., 0]]))
        self.assertAlmostEqual(RP.flat_radius(c, np.array([[0, 1., 0]]))[0], RP.PALM, places=6)
        self.assertAlmostEqual(RP.flat_radius(c, np.array([[1., 0, 0]]))[0], 0.03, places=6)

    def test_hanging_arm_weight(self):
        w = RP.hanging(np.array([[0, -1., 0], [0, -1., 0], [1., 0, 0]]), np.radians([5., 80, 5]))
        self.assertEqual(w.tolist(), [1, 0, 0])

    def test_feet_never_visible(self):
        d = landmarks(self.loc, self.hips)
        d['vis'][:, 25:] = 0.01                                      # seated or cropped shot
        loc = run(d)[0]
        self.assertTrue(all(np.isfinite(v).all() for v in loc.values()))

    def test_hand_label_is_the_real_side(self):
        import extract as X
        self.assertTrue(X.hand_side_ok('Left', 0) and X.hand_side_ok('Right', 1))
        self.assertFalse(X.hand_side_ok('Right', 0) or X.hand_side_ok('Left', 1))

    def test_thumb_closes_towards_the_fingers(self):
        for s in RP.SIDES:
            gap = []
            for a in (45, 25, 10):
                loc = {b: np.eye(3)[None] for b in RIG.bones}
                S.finger_locals(loc, np.zeros((1, 4, 3)), np.array([[a, a, a, 0.]]), s, RIG)
                P = RIG.fk(loc, RIG.rest[:1])[1][0]
                gap.append(np.linalg.norm(P[RIG.idx[s + 'ThumbDistal']] - P[RIG.idx[s + 'IndexIntermediate']]))
                d = P[RIG.idx[s + 'ThumbIntermediate']] - P[RIG.idx[s + 'ThumbProximal']]
                self.assertAlmostEqual(np.degrees(np.arctan2(d[2], abs(d[0]))), a, delta=2)
            self.assertTrue(gap[0] > gap[1] > gap[2], gap)

    def test_folded_back_hand_is_ignored(self):
        d = landmarks(self.loc, self.hips)
        Rw, P = RIG.fk(self.loc, self.hips)
        flat = np.zeros((21, 3))                                     # palm-down left hand along +x, thumb side +z
        for k, z in ((5, .03), (9, .01), (13, -.01), (17, -.03)):
            for j in range(4):
                flat[k + j] = [.09 + .025 * j, 0, z]
        flat[1:5] = [[.02, 0, .03], [.045, 0, .05], [.065, 0, .065], [.08, 0, .08]]
        F = Rw[:, RIG.idx['leftLowerArm']]
        d['hand'][:, 0] = np.einsum('tij,kj->tki', F, flat) * S.FLIP
        d['hand_score'][:, 0] = 0.9
        good = run(d)[0]['leftHand']
        d['hand'][40:46, 0] *= -1                                    # six frames of a hand folded back on the forearm
        bad = run(d)[0]['leftHand']
        e = np.degrees(np.linalg.norm(S.rotvec(np.swapaxes(good, 1, 2) @ bad), axis=1))
        self.assertLess(e.max(), 12)

    def test_hand_through_torso_is_pushed_out(self):
        loc, hips = motion()
        for s, sg in (('left', 1), ('right', -1)):
            loc[s + 'UpperArm'] = np.repeat((axis_rot(Y, np.array([-sg * 0.8])) @ axis_rot(Z, np.array([-sg * 1.3]))), 90, 0)
            loc[s + 'LowerArm'] = axis_rot(RIG.limb[s + 'Arm']['h'], np.full(90, np.radians(115.)))
        bad = V.measure(loc, hips, RIG, FPS, np.zeros((90, 2), bool))
        *_, m = run(landmarks(loc, hips))
        self.assertGreater(bad['collision_max_cm'], 3)
        self.assertLess(m['collision_max_cm'], 1.5)

    def test_depth_bias_does_not_tip_the_body(self):
        d = landmarks(self.loc, self.hips)
        y = d['world'][:, 25:33, 1]                           # image-down: legs drift away from the camera with depth
        d['world'][:, 25:33, 2] += 0.3 * y
        loc, hips, c, conf, st, m = run(d)
        raw = V.measure(*S.raw_motion(d, RIG, W, H, F), RIG, FPS, c)
        self.assertGreater(raw['off_balance_cm'], 15)         # gravity calibration and balance() share the correction
        self.assertLess(m['off_balance_cm'], 6)

    def test_hop_leaves_the_ground(self):
        loc, hips = motion()
        t = np.clip((np.arange(90) - 40) / 14, 0, 1)
        hips = hips + np.outer(4 * t * (1 - t) * 0.3, Y)
        _, out, c, _, st, m = run(landmarks(loc, hips))
        self.assertGreater(st['airborne_frames'], 8)
        self.assertGreater(np.ptp(out[:, 1]), 0.15)
        self.assertFalse(c[45:49].any())


class Validator(unittest.TestCase):
    def test_flags_sliding_sinking_and_pops(self):
        loc, hips = motion()
        hips[:, 0] += np.arange(90) * 0.01
        hips[:, 1] -= 0.05
        loc['leftUpperArm'][50] = loc['leftUpperArm'][50] @ axis_rot(X, np.array(2.0))
        m = V.measure(loc, hips, RIG, FPS, np.ones((90, 2), bool))
        self.assertAlmostEqual(m['foot_slide_cm_s'], 30, delta=1)
        self.assertAlmostEqual(m['ground_penetration_cm'], 5, delta=0.5)
        self.assertGreaterEqual(m['pops'], 1)

    def test_raised_thigh_is_flagged_on_skirts_only(self):
        skirt = Rig(ROOT / 'assets/characters/seol/model.vrm')
        n = 30
        for rig, deg, hit in ((skirt, 80, True), (skirt, 20, False), (RIG, 80, False)):
            a = np.where(np.arange(n) >= 15, np.radians(-deg), 0.0)
            loc = {**{b: np.tile(np.eye(3), (n, 1, 1)) for b in rig.bones}, 'leftUpperLeg': axis_rot(X, a)}
            r = V.skirt_review(loc, np.tile(rig.rest[0], (n, 1)), rig, FPS)
            self.assertEqual(bool(r), hit)
            if hit:
                self.assertEqual(r['spans_s'], [[0.5, 1.0]])

    def test_camera_cut_and_pan(self):
        c = np.zeros((60, 5)); c[:, 0] = 0.01; c[30, 3] = 1
        r = V.camera_report(c, FPS)
        self.assertEqual(r['cuts'], [1.0])
        self.assertAlmostEqual(r['pan_pct_per_s'], 30, delta=0.5)


class Maths(unittest.TestCase):
    def test_quaternion_continuity(self):
        q = R.from_rotvec(np.outer(np.linspace(0, 4 * np.pi, 80), Z)).as_quat()
        q[::3] *= -1
        c = V.continuous(q)
        self.assertGreater((c[1:] * c[:-1]).sum(1).min(), 0)

    def test_smoother_is_zero_phase_and_fps_independent(self):
        for fps in (30, 60):
            t = np.arange(4 * fps) / fps
            y = np.sin(2 * np.pi * 1.0 * t)
            self.assertLess(np.abs(smooth(y, np.ones(len(t)), fps, 6) - y)[fps // 2:-fps // 2].max(), 0.02)


class Group(unittest.TestCase):
    """several people: known camera, known floor positions"""

    def scene(self, paths, pitch=0.12, h=1.6, f=1100.0):
        import group as G
        cam = G.Floor(f, pitch, h, W, H)
        loc, hips = motion(len(paths[0]))
        out = []
        for xz in paths:
            hp = hips.copy()
            hp[:, [0, 2]] = xz
            d = landmarks(loc, hp)
            P = (d['world'] * S.FLIP) + ((RIG.fk(loc, hp)[1][:, RIG.idx['leftUpperLeg']] + RIG.fk(loc, hp)[1][:, RIG.idx['rightUpperLeg']]) / 2)[:, None]
            u, v = cam.project(P[..., 0], P[..., 1], 6.0 - P[..., 2])
            d['img'] = np.stack([u, v, u * 0], -1)
            out.append(d)
        return G, cam, out

    def paths(self, n=90):
        s = np.linspace(0, 1, n)
        s = s * s * (3 - 2 * s)
        return [np.stack([-1.2 + 2.4 * s, 0.8 * np.sin(np.pi * s)], 1), np.stack([1.2 - 2.4 * s, -0.8 * np.sin(np.pi * s)], 1), np.stack([0 * s, -2.0 + 0 * s], 1)]

    def test_floor_and_swapping_positions_are_recovered(self):
        G, cam, D = self.scene(self.paths())
        c, st, info = G.fit_floor(D, W, H, stature=float(RIG.rest[RIG.idx['leftUpperArm'], 1] - RIG.rest[RIG.idx['leftFoot'], 1]))
        self.assertLess(abs(np.degrees(c.pitch - cam.pitch)), 3)
        self.assertLess(abs(c.h - cam.h), 0.25)
        for d, xz in zip(D, self.paths()):
            Q, w = G.foot_places(d, cam, 1.0, (0.0, 6.0))
            hips = RP.repair(d, RIG, FPS, W, H, cam.f, (Q, w))[1]
            self.assertLess(np.median(np.linalg.norm(hips[:, [0, 2]] - xz, axis=1)), 0.12)

    def test_overlapping_partners_are_separated(self):
        import group as G
        n = 60
        G_, cam, D = self.scene([np.zeros((n, 2)) + [-0.09, 0], np.zeros((n, 2)) + [0.09, 0]])
        pl = [G.foot_places(d, cam, 1.0, (0.0, 6.0)) for d in D]
        rs, nudge, first = G.solve_all(D, ['assets/characters/yul/model.vrm'] * 2, FPS, W, H, cam.f, pl, log=lambda *a: None)
        self.assertGreater(first, 0.05)
        self.assertLess(G.partner_depth(rs[0][1], rs[1][1])[0].max(), 0.03)

    def test_hidden_arm_turns_with_the_body(self):
        """one full turn; the left arm is invented (wild) while it is behind the body"""
        n = 90
        loc, hips = motion(n)
        a = 2 * np.pi * np.clip((np.arange(n) - 30) / 30, 0, 1)
        loc = dict(loc, hips=axis_rot(np.array([0.0, 1.0, 0.0]), a) @ loc['hips'])
        d = landmarks(loc, hips)
        good = {k: v.copy() for k, v in d.items() if isinstance(v, np.ndarray)}
        rng = np.random.default_rng(3)
        for q in ('world', 'img'):
            d[q] = d[q].copy()
        d['vis'] = d['vis'].copy()
        h = slice(38, 54)
        d['world'][h, 13] = d['world'][h, 11] + rng.normal(0, 0.25, (16, 3)); d['world'][h, 15] = d['world'][h, 13] + rng.normal(0, 0.25, (16, 3))
        d['vis'][h][:, [13, 15]] = 0.05
        d['vis'][38:54, 13] = d['vis'][38:54, 15] = 0.05
        Q = np.stack([np.stack([good['world'][:, 27 + i, 0], -good['world'][:, 27 + i, 2]], 1) for i in (0, 1)], 1)
        out = RP.repair(d, RIG, FPS, W, H, 1100.0, (Q, np.ones((n, 2))))[0]
        w = np.degrees(np.linalg.norm(rotvec(tr(out['leftUpperArm'][:-1]) @ out['leftUpperArm'][1:]), axis=1)) * FPS
        self.assertLess(w.max(), 1500, 'the hidden arm jerks')

    def test_held_hands_stay_together(self):
        import group as G
        n = 60
        G_, cam, D = self.scene([np.zeros((n, 2)) + [-0.42, 0], np.zeros((n, 2)) + [0.42, 0]])
        pl = [G.foot_places(d, cam, 1.0, (0.0, 6.0)) for d in D]
        mid = (D[0]['img'][:, 15] + D[1]['img'][:, 16]) / 2                    # dancer 0's left hand meets dancer 1's right hand
        for d, j in ((D[0], 15), (D[1], 16)):
            d['img'][:, j] = mid
        hold = G.hand_contacts(D, pl, FPS)
        self.assertEqual([(h[1], h[3]) for h in hold], [('right', 'left')])
        hold = [(*h[:4], h[4]) for h in hold]
        free, _, _ = G.solve_all(D, ['assets/characters/yul/model.vrm'] * 2, FPS, W, H, cam.f, pl, log=lambda *a: None)
        rs, _, _ = G.solve_all(D, ['assets/characters/yul/model.vrm'] * 2, FPS, W, H, cam.f, pl, log=lambda *a: None, hold=hold)
        gap = lambda r: float(np.median(np.linalg.norm(r[1][1]['rightHand'][0][0] - r[0][1]['leftHand'][0][0], axis=1)))
        self.assertLess(gap(rs), 0.25)
        self.assertLess(gap(rs), gap(free))

    def test_identities_survive_a_crossing(self):
        import cv2, people as Q
        n, cols = 60, [((40, 40, 220), (90, 60, 20)), ((60, 200, 60), (230, 230, 230)), ((230, 230, 230), (120, 40, 40))]
        s = np.linspace(0, 1, n)
        xs = [100 + 440 * s, 540 - 440 * s, 320 + 0 * s]
        with tempfile.TemporaryDirectory() as t:
            v = cv2.VideoWriter(t + '/a.mp4', cv2.VideoWriter_fourcc(*'mp4v'), 30, (640, 360))
            boxes = []
            for i in range(n):
                im, b = np.full((360, 640, 3), 128, np.uint8), []
                for k in (2, 1, 0):                  # dancer 0 is in front
                    x, y0, h = int(xs[k][i]), (90, 70, 40)[k], (220, 200, 180)[k]
                    cv2.rectangle(im, (x - 28, y0), (x + 28, y0 + h // 2), cols[k][0], -1)
                    cv2.rectangle(im, (x - 28, y0 + h // 2), (x + 28, y0 + h), cols[k][1], -1)
                    if not any(abs(xs[k][i] - xs[j][i]) < 25 for j in range(k)):      # hidden dancers are not detected
                        b.append([x - 30, y0, x + 30, y0 + h, 0.9])
                v.write(im)
                boxes.append([b[j] for j in np.random.default_rng(i).permutation(len(b))])
            v.release()
            T, st, _ = Q.identify(t + '/a.mp4', boxes, 3, 30.0, 360, log=lambda *a: None)
        cx = (T[:, :, 0] + T[:, :, 2]) / 2
        for k in range(3):
            ok = np.isfinite(cx[k])
            e = [np.abs(cx[k][ok] - x[ok]).max() for x in xs]
            self.assertLess(min(e), 5, 'one track jumped between dancers')
            self.assertGreater(ok.mean(), 0.75)

    def test_viewing_ray_turns_a_dancer_at_the_edge(self):
        import group as G
        loc, hips = motion(30)
        d = landmarks(loc, hips)
        d['img'][..., 0] += 1000 * np.tan(np.radians(20)) - (d['img'][:, 23:25, 0].mean() - W / 2)
        P = G.face_the_camera_ray(d, 1000.0, W)['world'] * S.FLIP
        x = unit(P[:, 23] - P[:, 24])
        self.assertAlmostEqual(float(np.degrees(np.arctan2(x[15, 2], x[15, 0]))), 20, delta=1.5)      # turned towards the camera, i.e. to its own right


@unittest.skipUnless((ROOT / 'src/web/node_modules/puppeteer').exists() and shutil.which('node'), 'needs src/web dependencies')
class BrowserParity(unittest.TestCase):
    """the skeleton three-vrm renders must equal the skeleton Python validated, otherwise the gate means nothing"""

    def test_joint_positions_match(self):
        loc, hips = motion(12)
        info = dict(fps=FPS)
        work = ROOT / 'work' / 'mocap'
        work.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=work) as d:
            d = Path(d)
            c = cli.to_clip(loc, hips + [0.2, 0, 0.3], RIG, info, np.zeros((12, 2), bool), {}, {}, vrm='assets/characters/yul/model.vrm', character='yul', name='t', qa=dict(passed=True))
            (d / 't.json').write_text(json.dumps(c))
            r = subprocess.run(['node', str(ROOT / 'scripts/mocap_render.mjs'), '--clips', str(d / 't.json'), '--joints', str(d / 'j.json')], capture_output=True, text=True, timeout=100)
            self.assertEqual(r.returncode, 0, r.stderr)
            j = json.loads((d / 'j.json').read_text())['frames']
        P = RIG.fk(loc, hips + [0.2, 0, 0.3])[1]
        e = max(np.linalg.norm(np.array(j[t][0][b]) - P[t, RIG.idx[b]]) for t in range(12) for b in j[t][0])
        self.assertLess(e, 1e-3)

    def test_failed_clip_is_refused(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / 'bad.json'
            p.write_text(json.dumps(dict(format='stem-motion-clip', fps=30, duration=1, vrm='x', character='yul', qa=dict(passed=False, failed=['pops: 3 > 0']))))
            r = subprocess.run(['node', str(ROOT / 'scripts/mocap_render.mjs'), '--clips', str(p), '--frames', '0'], capture_output=True, text=True, timeout=60)
            self.assertEqual(r.returncode, 3)


class StillCamera(unittest.TestCase):
    """--calibrate may only borrow the floor from the same framing"""

    def test_same_framing_passes_and_a_reframed_shot_does_not(self):
        import cv2
        import group
        im = cv2.GaussianBlur(np.random.default_rng(3).integers(0, 255, (640, 360, 3), np.uint8), (0, 0), 3)
        im = cv2.normalize(im, None, 0, 255, cv2.NORM_MINMAX)
        other = im.copy()
        other[250:500, 100:220] = 40                                            # somebody stands somewhere else
        move, n = group.still_camera(im, other, 360, 640)
        self.assertLess(move, 0.4)
        self.assertGreater(n, 80)
        zoom = cv2.warpAffine(im, np.float32([[1.06, 0, -10], [0, 1.06, -20]]), (360, 640))
        self.assertGreater(group.still_camera(im, zoom, 360, 640)[0], 2)


if __name__ == '__main__':
    unittest.main()
