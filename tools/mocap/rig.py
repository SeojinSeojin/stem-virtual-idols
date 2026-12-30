"""Character rig for motion solving: normalized VRM humanoid rest pose, FK and body capsules.

Convention everywhere in tools/mocap ("char space", = the VRM 1.0 normalized rig = root space in character.js):
+x = the character's left, +y = up, +z = forward (towards the camera). T-pose rest, every rest rotation is identity.
VRM 0.x files face the other way; rest offsets are turned here and rotations are turned back at playback
(Idol.applyMotion in src/web/src/character.js), the same x/z sign flip that Idol.setBoneEuler uses.
"""
import sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'idolforge'))
from glb import GLB  # noqa: E402  (existing repo GLB reader)

FINGERS = ['Index', 'Middle', 'Ring', 'Little']
PARENT = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'upperChest': 'chest', 'neck': 'upperChest', 'head': 'neck'}
for _s in ('left', 'right'):
    PARENT.update({_s + 'Shoulder': 'upperChest', _s + 'UpperArm': _s + 'Shoulder', _s + 'LowerArm': _s + 'UpperArm', _s + 'Hand': _s + 'LowerArm',
                   _s + 'UpperLeg': 'hips', _s + 'LowerLeg': _s + 'UpperLeg', _s + 'Foot': _s + 'LowerLeg', _s + 'Toes': _s + 'Foot'})
    for _f in FINGERS + ['Thumb']:
        p = _s + 'Hand'
        for _g in ('Proximal', 'Intermediate', 'Distal'):
            PARENT[_s + _f + _g] = p
            p = _s + _f + _g
BONES = list(PARENT)


def _world(j):
    from scipy.spatial.transform import Rotation as R
    nodes, par = j['nodes'], {}
    for i, n in enumerate(nodes):
        for c in n.get('children', []):
            par[c] = i
    memo = {}

    def w(i):
        if i not in memo:
            n = nodes[i]
            if 'matrix' in n:
                m = np.array(n['matrix'], float).reshape(4, 4).T
            else:
                m = np.eye(4)
                m[:3, :3] = R.from_quat(n.get('rotation', [0, 0, 0, 1])).as_matrix() * np.array(n.get('scale', [1, 1, 1]))
                m[:3, 3] = n.get('translation', [0, 0, 0])
            memo[i] = w(par[i]) @ m if i in par else m
        return memo[i]
    return [w(i) for i in range(len(nodes))]


class Rig:
    def __init__(self, path):
        g = GLB(str(path))
        ext = g.j.get('extensions', {})
        if 'VRM' in ext:
            self.version = '0'
            hb = {b['bone']: b['node'] for b in ext['VRM']['humanoid']['humanBones']}
        else:
            self.version = '1'
            hb = {k: v['node'] for k, v in ext['VRMC_vrm']['humanoid']['humanBones'].items()}
            # VRM 1.0 renamed the thumb chain; clips keep the 0.x names (three-vrm maps them for 0.x models)
            if 'leftThumbMetacarpal' in hb:
                for s in ('left', 'right'):
                    hb[s + 'ThumbIntermediate'] = hb.pop(s + 'ThumbProximal')
                    hb[s + 'ThumbProximal'] = hb.pop(s + 'ThumbMetacarpal')
        flip = np.array([-1, 1, -1.]) if self.version == '0' else np.ones(3)
        W = _world(g.j)
        self.bones = [b for b in BONES if b in hb]
        self.idx = {b: i for i, b in enumerate(self.bones)}
        self.rest = np.array([W[hb[b]][:3, 3] * flip for b in self.bones])
        self.parent = []
        for b in self.bones:
            p = PARENT[b]
            while p is not None and p not in self.idx:
                p = PARENT[p]
            self.parent.append(-1 if p is None else self.idx[p])
        self.off = np.array([self.rest[i] - (self.rest[p] if p >= 0 else 0) for i, p in enumerate(self.parent)])
        assert self.rest[self.idx['leftUpperArm']][0] > 0, 'left must be +x in char space'
        self.hips_h = float(self.rest[0][1])
        self.leg = self.len('leftLowerLeg') + self.len('leftFoot')
        self.ankle_h = float(self.rest[self.idx['leftFoot']][1])
        # hinge data per limb, like Idol.hingeData: actual rest direction of the upper bone, hinge axis, and the angle the
        # lower bone already has at rest (models are never perfectly straight or axis-aligned)
        self.limb = {}
        for s in ('left', 'right'):
            for k, lo, en, flex in (('Arm', 'LowerArm', 'Hand', [0, 0, 1.]), ('Leg', 'LowerLeg', 'Foot', [0, 0, -1.])):
                dl, d2 = (self.off[self.idx[s + b]] / self.len(s + b) for b in (lo, en))
                hl = np.cross(dl, flex)
                hl /= np.linalg.norm(hl)
                f = np.cross(hl, dl)
                self.limb[s + k] = dict(d=dl, h=hl, d2=d2, a0=float(np.arctan2(d2 @ f, d2 @ dl)), la=self.len(s + lo), lb=self.len(s + en))
        # skirt or dress: the model has skirt chains on the hips or thighs (same test as src/web/src/skirtSeat.js)
        worn = not any(m.get('name', '').startswith('Basic_') for m in g.j.get('materials', []))      # fit_basic.py: trousers, only the unused chains are left
        self.skirt = worn and any('skirt' in g.j['nodes'][c].get('name', '').lower() for b in ('hips', 'leftUpperLeg', 'rightUpperLeg') for c in g.j['nodes'][hb[b]].get('children', []))
        self._capsules(g, hb, W, flip)

    def __contains__(self, b):
        return b in self.idx

    def len(self, b):
        return float(np.linalg.norm(self.off[self.idx[b]]))

    # Body proportions from the mesh itself: skin + clothing vertices by dominant bone (hair and spring chains such as
    # skirts belong to non-humanoid joints and drop out by themselves).
    def _capsules(self, g, hb, W, flip):
        node_bone = {n: b for b, n in hb.items()}
        pts = {b: [] for b in self.bones}
        for ni, n in enumerate(g.j['nodes']):
            if 'mesh' not in n or 'skin' not in n:
                continue
            joints = g.j['skins'][n['skin']]['joints']
            ibm = g.acc(g.j['skins'][n['skin']]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
            for pr in g.j['meshes'][n['mesh']]['primitives']:
                mat = g.j['materials'][pr['material']]['name'] if 'material' in pr else ''
                if 'hair' in mat.lower() or 'JOINTS_0' not in pr['attributes']:
                    continue
                a = pr['attributes']
                used = np.unique(g.acc(pr['indices'])) if 'indices' in pr else slice(None)
                P, J, Q = g.acc(a['POSITION'])[used], g.acc(a['JOINTS_0'])[used], g.acc(a['WEIGHTS_0'])[used].astype(float)
                dom = J[np.arange(len(J)), Q.argmax(1)]
                for k in np.unique(dom):
                    b = node_bone.get(joints[k])
                    if b in self.idx:
                        M = W[joints[k]] @ ibm[k]
                        pts[b].append((P[dom == k] @ M[:3, :3].T + M[:3, 3]) * flip)
        pts = {b: np.concatenate(v) if v else np.zeros((0, 3)) for b, v in pts.items()}
        r = self.rest
        ix = self.idx

        def radius(b, end, q=60, dflt=0.04):
            p, a0, e = pts[b], r[ix[b]], r[ix[end]]
            if len(p) < 8:
                return dflt
            ax = (e - a0) / np.linalg.norm(e - a0)
            t = (p - a0) @ ax
            m = (t > 0.15 * np.linalg.norm(e - a0)) & (t < 0.85 * np.linalg.norm(e - a0))
            if m.sum() < 8:
                return dflt
            return float(np.percentile(np.linalg.norm((p - a0)[m] - t[m, None] * ax, axis=1), q))
        self.rad = {'upperArm': radius('leftUpperArm', 'leftLowerArm'), 'lowerArm': radius('leftLowerArm', 'leftHand'),
                    'upperLeg': radius('leftUpperLeg', 'leftLowerLeg', dflt=0.07), 'lowerLeg': radius('leftLowerLeg', 'leftFoot', dflt=0.05), 'hand': 0.03}
        # capsule list: (name, bone, local point a, local point b, radius). The torso is wider than deep: two parallel columns.
        caps = []
        tor = {}
        # slice the pooled torso by height: per-bone vertex sets are patchy (a jacket can own only the back of the chest)
        pool = np.concatenate([pts[b] for b in ('hips', 'spine', 'chest', 'upperChest') if b in pts])
        for b, top in (('hips', 'spine'), ('spine', 'chest'), ('chest', 'upperChest'), ('upperChest', 'neck')):
            if b not in ix:
                continue
            c = r[ix[b]]
            e = r[ix[top if top in ix else 'neck']]
            p = pool[(pool[:, 1] > c[1] - 0.02) & (pool[:, 1] < e[1] + 0.02)]
            if len(p) < 20:
                continue
            hw = float(np.percentile(np.abs(p[:, 0]), 90))
            z0, z1 = np.percentile(p[:, 2], [8, 92])
            tor[b] = (hw, z0 - c[2], z1 - c[2], np.linalg.norm(e - c))
        for b, (hw, z0, z1, L) in tor.items():
            rad = float(np.clip((z1 - z0) / 2, 0.05, 0.13))
            dx = max(0.0, min(hw, 0.17) - rad)
            zc = (z0 + z1) / 2
            for sx in (-1, 1):
                caps.append(('torso', b, np.array([sx * dx, 0.0, zc]), np.array([sx * dx, L, zc]), rad))
        hc = r[ix['head']]
        hp = pts['head']
        if len(hp) > 20:
            lo, hi = np.percentile(hp, [3, 97], axis=0)
            rad = float(np.clip((hi[0] - lo[0]) / 2, 0.06, 0.11))
            zc = (lo[2] + hi[2]) / 2 - hc[2]
            caps.append(('head', 'head', np.array([0, lo[1] - hc[1] + rad, zc]), np.array([0, max(hi[1] - hc[1] - rad, 0.08), zc]), rad))
        self.torso_caps = caps
        # sole contact points in the foot bone's frame
        fp = np.concatenate([pts['leftFoot'], pts.get('leftToes', np.zeros((0, 3)))]) if len(pts['leftFoot']) else np.zeros((0, 3))
        a = r[ix['leftFoot']]
        if len(fp) > 20:
            low = fp[fp[:, 1] < fp[:, 1].min() + 0.03]
            z0, z1, y0 = low[:, 2].min(), low[:, 2].max(), fp[:, 1].min()
        else:
            z0, z1, y0 = a[2] - 0.04, a[2] + 0.17, 0.0
        self.sole = np.array([[0, y0 - a[1], z0 - a[2]], [0, y0 - a[1], z1 - a[2]]])  # heel, toe tip
        self.sole_y = float(y0)

    # ---- forward kinematics: local rotations {bone: (T,3,3)}, hips position (T,3) -> world rot / pos arrays (T,B,..)
    def fk(self, local, hips):
        T = len(hips)
        Rw = np.empty((T, len(self.bones), 3, 3))
        P = np.empty((T, len(self.bones), 3))
        eye = np.broadcast_to(np.eye(3), (T, 3, 3))
        for i, b in enumerate(self.bones):
            L = local.get(b, eye)
            p = self.parent[i]
            if p < 0:
                Rw[:, i], P[:, i] = L, hips
            else:
                Rw[:, i] = Rw[:, p] @ L
                P[:, i] = P[:, p] + Rw[:, p] @ self.off[i]
        return Rw, P

    def soles(self, Rw, P):
        """(T, 2 feet, 2 points heel/toe, 3)"""
        out = []
        for s in ('left', 'right'):
            i = self.idx[s + 'Foot']
            out.append(P[:, i, None] + np.einsum('tij,kj->tki', Rw[:, i], self.sole))
        return np.stack(out, 1)
