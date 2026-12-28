"""Bone-relative garment transfer between VRoid bodies (e.g. a male donor's hoodie onto a female body).

VRoid male and female skins do not share a UV layout on the torso/arms, so garments cannot be moved by UV
correspondence. Instead every garment vertex is expressed, for each bone group it is skinned to, as
  (t = position along the group's axis / axis length, angle around the axis, clearance above the source skin)
and rebuilt on the target body at the same t and angle, at the same clearance above the TARGET skin. The
per-group results are blended by the vertex's own skin weights (smooth across shoulders, elbows, hips). The
displacement field is then smoothed over the garment mesh (removes sampling noise but keeps the artist's folds,
which live in the source geometry and texture), and a final pass enforces a minimum clearance over the target
skin. Skin weights carry over by bone name, so the garment deforms with the target skeleton like the body does.

All functions work in each model's rest pose (VRoid VRM0 T-pose, faces -Z, J_Bip_L_* on -X). Deterministic.
"""
import numpy as np
from scipy.spatial import cKDTree
from glb import prim_geometry
import garments
import ops

# bone group -> (axis start bone, axis end bone, member bone substrings)
def _groups():
    G = {'TORSO': ('J_Bip_C_Hips', 'J_Bip_C_Neck', ('C_Hips', 'C_Spine', 'C_Chest', 'C_UpperChest', 'Bust')),
         'NECK': ('J_Bip_C_Neck', 'J_Bip_C_Head', ('C_Neck',)),
         'HEAD': ('J_Bip_C_Head', None, ('C_Head',))}
    for s in 'LR':
        G[f'SHOULDER_{s}'] = (f'J_Bip_{s}_Shoulder', f'J_Bip_{s}_UpperArm', (f'{s}_Shoulder',))
        G[f'UPPERARM_{s}'] = (f'J_Bip_{s}_UpperArm', f'J_Bip_{s}_LowerArm', (f'{s}_UpperArm',))
        G[f'LOWERARM_{s}'] = (f'J_Bip_{s}_LowerArm', f'J_Bip_{s}_Hand', (f'{s}_LowerArm',))
        G[f'HAND_{s}'] = (f'J_Bip_{s}_Hand', f'J_Bip_{s}_Middle1', (f'{s}_Hand', f'{s}_Thumb', f'{s}_Index', f'{s}_Middle', f'{s}_Ring', f'{s}_Little'))
        G[f'UPPERLEG_{s}'] = (f'J_Bip_{s}_UpperLeg', f'J_Bip_{s}_LowerLeg', (f'{s}_UpperLeg',))
        G[f'LOWERLEG_{s}'] = (f'J_Bip_{s}_LowerLeg', f'J_Bip_{s}_Foot', (f'{s}_LowerLeg',))
        G[f'FOOT_{s}'] = (f'J_Bip_{s}_Foot', f'J_Bip_{s}_ToeBase', (f'{s}_Foot', f'{s}_ToeBase'))
    return G


GROUPS = _groups()


def group_of_bone(g, name):
    """bone group for a joint name; non-humanoid bones (hood, skirt chains) use their nearest J_Bip ancestor"""
    n = name
    par = {c: i for i, nd in enumerate(g.j['nodes']) for c in nd.get('children', [])}
    k = g.node_index(n)
    while k is not None:
        n = g.j['nodes'][k]['name']
        if n.startswith('J_Bip_'):
            for gname, (_, _, subs) in GROUPS.items():
                if any(s in n for s in subs): return gname, n
        k = par.get(k)
    return 'TORSO', 'J_Bip_C_Hips'


class Frames:
    """per-group axis frames + a skin clearance field (radius as a function of t and angle)"""

    def __init__(self, B):
        self.B = B
        used = np.zeros(len(B.P), bool); used[np.unique(B.T)] = True
        self.used = np.where(used)[0]
        self.F = {}
        jgroup = np.array([self._gname(n) for n in B.jn])
        for gname, (a, b, _) in GROUPS.items():
            if a not in B.bw: continue
            o = B.bw[a]
            if b is not None and b in B.bw: tip = B.bw[b]
            else: tip = o + np.array([0, 0.12, 0])                     # head: vertical
            ax = tip - o; L = np.linalg.norm(ax); ax = ax / L
            ref = np.array([0, 0, 1.0]) if abs(ax[2]) < 0.9 else np.array([0, 1.0, 0])
            e1 = ref - (ref @ ax) * ax; e1 /= np.linalg.norm(e1); e2 = np.cross(ax, e1)
            # skin samples: used skin verts with >= 0.25 weight in this group
            wg = (B.W * (jgroup[B.J] == gname)).sum(1)
            sm = self.used[wg[self.used] >= 0.25]
            fr = dict(o=o, ax=ax, L=L, e1=e1, e2=e2)
            if len(sm) >= 8:
                t, ang, r = self.param(fr, B.P[sm])
                Rm = max(np.median(r), 0.01)
                pts = np.stack([t * L, ang * Rm], 1)
                pts = np.concatenate([pts, pts + [0, 2 * np.pi * Rm], pts - [0, 2 * np.pi * Rm]])
                fr.update(tree=cKDTree(pts), r=np.tile(r, 3), Rm=Rm)
            self.F[gname] = fr

    def _gname(self, n):
        for gname, (_, _, subs) in GROUPS.items():
            if n.startswith('J_Bip_') and any(s in n for s in subs): return gname
        return 'TORSO'

    @staticmethod
    def param(fr, P):
        d = P - fr['o']
        t = (d @ fr['ax']) / fr['L']
        rad = d - np.outer(d @ fr['ax'], fr['ax'])
        r = np.linalg.norm(rad, axis=1)
        ang = np.arctan2(rad @ fr['e2'], rad @ fr['e1'])
        return t, ang, r

    def skin_r(self, gname, t, ang, k=6):
        fr = self.F[gname]
        if 'tree' not in fr: return np.zeros(len(t))
        d, i = fr['tree'].query(np.stack([t * fr['L'], ang * fr['Rm']], 1), k=k)
        w = 1.0 / np.maximum(d, 1e-4)
        return (fr['r'][i] * w).sum(1) / w.sum(1)

    def point(self, gname, t, ang, r):
        fr = self.F[gname]
        return fr['o'] + np.outer(t * fr['L'], fr['ax']) + (np.cos(ang)[:, None] * fr['e1'] + np.sin(ang)[:, None] * fr['e2']) * r[:, None]


def soft_cap(c, cap):
    """compress clearance c toward <= cap smoothly (keeps the relative fold variation, removes the bulk)"""
    return cap * np.tanh(np.maximum(c, 0) / np.maximum(cap, 1e-6))


def map_points(Fs, Ft, P, Gw, ease=1.0, min_clear=0.0, fit=None):
    """P: source rest positions; Gw: dict group -> per-vertex weight (sums to 1). Returns target positions.
    fit(gname, t) -> clearance cap in metres (or None): slims an oversized source garment (e.g. a hoodie)."""
    out = np.zeros_like(P)
    for gname, w in Gw.items():
        m = w > 1e-4
        if not m.any(): continue
        if gname not in Fs.F or gname not in Ft.F:
            out[m] += w[m, None] * P[m]; continue
        t, ang, r = Frames.param(Fs.F[gname], P[m])
        rs = Fs.skin_r(gname, t, ang)
        rt = Ft.skin_r(gname, t, ang)
        c = np.maximum((r - rs) * ease, min_clear) if 'tree' in Fs.F[gname] else r
        if fit is not None and 'tree' in Fs.F[gname]:
            cap = fit(gname, t)
            if cap is not None: c = np.maximum(soft_cap(c, cap), min_clear)
        Q = Ft.point(gname, t, ang, (rt + c) if 'tree' in Ft.F[gname] else r)
        out[m] += w[m, None] * Q
    return out


def _push(Q, SP, SN, dmin, iters, near=0.08):
    tree = cKDTree(SP)
    for _ in range(iters):
        d, i = tree.query(Q, k=4)
        S = SP[i]; N = SN[i]
        h = np.einsum('nkj,nkj->nk', Q[:, None, :] - S, N)
        w = 1.0 / np.maximum(d, 1e-4); w /= w.sum(1, keepdims=True)
        hh = (h * w).sum(1); nn = (N * w[..., None]).sum(1)
        nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9)
        push = np.where(d[:, 0] < near, np.maximum(dmin - hh, 0), 0)
        Q = Q + nn * push[:, None]
    return Q


def enforce_clearance(Bt, Q, dmin, iters=3, under=None):
    """push garment points out along the nearest target-skin normal until >= dmin above the skin, then above
    each garment worn beneath (under: list of (P, N), or one (P, N)), one layer at a time"""
    used = np.unique(Bt.T)
    Q = _push(Q, Bt.P[used], garments.vertex_normals(Bt.P, Bt.T, Bt.mid)[used], dmin, iters)
    if under is not None:
        layers = [under] if isinstance(under, tuple) else under
        for (UP, UN) in layers:
            Q = _push(Q, UP, ops.safe_normals(UN), dmin, iters + 1, near=0.04)
    return Q


def smooth_field(D, I, mid, iters=6, lam=0.5):
    E = garments.neighbors(I, len(D), mid)
    nm = mid.max() + 1
    acc0 = np.zeros((nm, 3)); cnt = np.bincount(mid, minlength=nm).astype(float)
    np.add.at(acc0, mid, D); X = acc0 / cnt[:, None]
    deg = np.bincount(E[:, 0], minlength=nm).astype(float)
    for _ in range(iters):
        acc = np.zeros_like(X); np.add.at(acc, E[:, 0], X[E[:, 1]])
        X = X * (1 - lam) + np.where(deg[:, None] > 0, acc / np.maximum(deg[:, None], 1), X) * lam
    return X[mid]


def transfer(dst, src, key, name, keep=None, recolor=None, ease=1.0, dmin=0.004, smooth=6, mesh='Body.baked',
             Fs=None, Ft=None, pre=None, post=None, under=None, fit=None, normal_keep=0.5, log=print):
    """copy the cloth primitives of `src` whose material name contains `key` onto dst's body mesh.
    keep(P, UV, I) -> bool per triangle (optional cut). pre(P) -> P reshapes the garment in source space (crop,
    lengthen); post(Q, P) -> Q reshapes it on the target (e.g. widen); under = (P, N) of garments beneath. Returns a list of dicts (P, I, mid, mat) per primitive."""
    Bd, Bs = garments.Body(dst), garments.Body(src)
    Fs = Fs or Frames(Bs); Ft = Ft or Frames(Bd)
    gcache = {}
    out = []
    for p in [q for q in src.j['meshes'][src.mesh_index(mesh)]['primitives'] if key in src.j['materials'][q['material']]['name']]:
        P, N, UV, J, W, _ = prim_geometry(src, p)
        I = src.acc(p['indices']).astype(np.int64).reshape(-1, 3)
        if keep is not None:
            k = keep(P, UV, I)
            if not k.any(): continue
            I = I[k]
        u = np.unique(I); re = -np.ones(len(P), np.int64); re[u] = np.arange(len(u))
        P, N, UV, J, W, I = P[u], N[u], UV[u], J[u], W[u], re[I]
        W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
        # joints by name (non-humanoid bones fall back to their humanoid ancestor in the target)
        names = [Bs.jn[j] for j in range(len(Bs.jn))]
        Jn = np.zeros_like(J); Gw = {}
        for a in range(4):
            for v in range(len(P)):
                nm = names[J[v, a]]
                if nm not in gcache: gcache[nm] = group_of_bone(src, nm)
                gname, hum = gcache[nm]
                tgt = nm if dst.node_index(nm) is not None and nm.startswith('J_Bip_') else hum
                Jn[v, a] = Bd.joint_index(tgt)
                Gw.setdefault(gname, np.zeros(len(P)))[v] += W[v, a]
        P0 = P
        if pre is not None: P = pre(P)
        Q = map_points(Fs, Ft, P, Gw, ease=ease, fit=fit)
        mid = np.unique(np.round(P0 * 2e4).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)
        if smooth:
            Q = P + smooth_field(Q - P, I, mid, iters=smooth)
        if post is not None: Q = post(Q, P)
        Q = enforce_clearance(Bd, Q, dmin, under=under)
        Nn = garments.vertex_normals(Q, I, mid)
        # keep the artist's shading normals where the surface did not rotate much
        Nn = ops.safe_normals(Nn * (1 - normal_keep) + ops.safe_normals(N) * normal_keep)
        mi = ops.copy_material(dst, src, p['material'], name + '_', recolor=recolor)
        garments.add_body_prim(Bd, Q, Nn, UV, Jn, W, I, mi)
        out.append(dict(P=Q, N=Nn, I=I, mid=mid, mat=mi, UV=UV, J=Jn, W=W, P_src=P0))
        log(f'  transferred {key} -> {name}: {len(Q)} verts, {len(I)} tris')
    return out


def hide_skin_under(dst, pieces, margin=0.035, keep_mask=None, key='SKIN', reach=0.06):
    """remove triangles (body skin by default; any body-mesh primitive whose material contains `key`) covered by
    garments: a vertex is covered when a garment surface point lies outward over it (within `reach`) and it is
    farther than `margin` from any garment opening, so wrists, necklines and hems keep their overlap."""
    B = garments.Body(dst)
    allP = np.concatenate([q['P'] for q in pieces])
    bnd = []
    for q in pieces:
        Em = q['mid'][np.concatenate([q['I'][:, [0, 1]], q['I'][:, [1, 2]], q['I'][:, [2, 0]]])]
        k_ = np.sort(Em, 1); u_, inv_, c_ = np.unique(k_, axis=0, return_inverse=True, return_counts=True)
        bm = np.unique(k_[c_[inv_.reshape(-1)] == 1])
        bnd.append(q['P'][np.isin(q['mid'], bm)])
    bnd = np.concatenate(bnd)
    tg, tb = cKDTree(allP), cKDTree(bnd)
    removed = 0
    for p in dst.j['meshes'][B.mi]['primitives']:
        if key not in dst.j['materials'][p['material']]['name']: continue
        P = dst.acc(p['attributes']['POSITION'])
        I = dst.acc(p['indices']).astype(np.int64).reshape(-1, 3)
        u = np.unique(I)
        mid = np.unique(np.round(P * 2e4).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)
        Nv = garments.vertex_normals(P, I, mid)
        d, gi = tg.query(P[u]); db, _ = tb.query(P[u])
        v = allP[gi] - P[u]
        over = np.einsum('ij,ij->i', v, Nv[u]) > 0.6 * np.linalg.norm(v, axis=1)
        cov = np.zeros(len(P), bool)
        cov[u] = (d < reach) & (db > margin) & over
        cm = np.zeros(mid.max() + 1, bool); np.logical_or.at(cm, mid, cov); cov = cm[mid]
        if keep_mask is not None and key == 'SKIN': cov &= ~keep_mask
        k = ~cov[I].all(1); removed += int((~k).sum())
        dst.set_acc(p['indices'], I[k].reshape(-1).astype(np.uint32))
    print(f'  hidden {key} triangles under garments: {removed}')
    return removed
