"""Basic practice outfit for every member: plain T-shirt, long trousers, sneakers (owner 2026-12-28: "the most basic and normal ones,
which show their dance well"). Used by the motion-capture reviews; each member has a shirt colour of their own.

  python tools/idolforge/fit_basic.py [member ...]      -> assets/characters/<member>/outfits/basic.vrm (local, never committed)

Shirt and sneakers come from the stock VRoid avatars in assets/sources (hair donors), the trousers from HAEON's v2_academy_b.
Same method as fit_wardrobe.py: landmark RBF, clearance above the skin, skin hidden only under opaque cloth. Garments are fitted from the
inside out, so the shirt also stays above the trousers. The original rig, face, hair and textures are not changed.
"""
import hashlib, json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
from glb import GLB, prim_geometry
import ops
from fit_wardrobe import ANCHORS, ROOT, landmarks, clean_seol_skin

FEM, MASC = 'assets/sources/seol_hair_vroid024.vrm', 'assets/sources/haeon_hair_vroid020.vrm'
TROUSERS = 'assets/characters/haeon/outfits/v2_academy_b.vrm'
LOOK = dict(bomi=(FEM, '#f3a3ba'), seol=(FEM, '#8ad2da'), haeon=(MASC, '#8c9be2'), yul=(MASC, '#f0c862'))
PANTS = '#676d7c'
BARY = ((1/3, 1/3, 1/3), (.6, .2, .2), (.2, .6, .2), (.2, .2, .6), (.5, .5, 0), (0, .5, .5), (.5, 0, .5))


def tint(color):
    c = ops.hex_rgb(color)

    def f(prop, img):
        a = np.asarray(img.convert('RGBA')).astype(float) / 255
        m = np.median(a[a[..., 3] > .5][:, :3], 0)
        a[..., :3] = np.clip(a[..., :3] / np.maximum(m, .05) * c, 0, 1)
        return Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGBA')
    return f


def samples(F, T):
    return np.concatenate([np.einsum('k,tkc->tc', np.array(b), F[T]) for b in BARY])


def open_edge(T, F):
    # weld by position: texture seams are not cloth edges
    _, w = np.unique(np.round(F, 5), axis=0, return_inverse=True)
    w = w.ravel()[T]
    e, n = np.unique(np.sort(np.concatenate([w[:, [0, 1]], w[:, [1, 2]], w[:, [2, 0]]]), 1), axis=0, return_counts=True)
    first = np.zeros(w.max() + 1, int); first[w.ravel()] = T.ravel()
    return F[first[np.unique(e[n == 1])]]


def full_skin(dst, member, skin):
    """every outfit of a member hides other skin faces but keeps the vertices: the union of all of them is the whole body"""
    P0 = [dst.acc(p['attributes']['POSITION']) for p in skin]
    faces = [set() for _ in skin]
    order = [{} for _ in skin]
    for f in [ROOT / f'assets/characters/{member}/model.vrm'] + sorted((ROOT / f'assets/characters/{member}/outfits').glob('v2_*.vrm')):
        g = GLB(f)
        for p in g.j['meshes'][g.mesh_index('Body.baked')]['primitives']:
            if '_SKIN' not in g.j['materials'][p['material']]['name']:
                continue
            for k, q in enumerate(skin):
                if p['attributes']['POSITION'] == q['attributes']['POSITION'] and p['material'] == q['material']:
                    T = g.acc(p['indices']).reshape(-1, 3)
                    if len(T) and T.max() < len(P0[k]):
                        for t in T:
                            order[k].setdefault(tuple(sorted(t)), tuple(t))
                    break
    seen = set()
    out = []
    for k in range(len(skin)):                       # several primitives share one vertex buffer: each face once
        key = skin[k]['attributes']['POSITION']
        keep = [t for s, t in order[k].items() if (key, s) not in seen]
        seen |= {(key, s) for s in order[k]}
        out.append(np.array(keep, np.int64).reshape(-1, 3))
    return out


def fit(member):
    base = ROOT / f'assets/characters/{member}/model.vrm'
    dst = GLB(base)
    name = lambda g, p: g.j['materials'][p['material']]['name']
    body = dst.j['meshes'][dst.mesh_index('Body.baked')]
    skin = [p for p in body['primitives'] if '_SKIN' in name(dst, p)]
    if member == 'seol':
        clean_seol_skin(dst)
    faces = full_skin(dst, member, skin)
    SP = np.concatenate([dst.acc(p['attributes']['POSITION']) for p in skin]); SN = np.concatenate([dst.acc(p['attributes']['NORMAL']) for p in skin])
    SN = SN / (np.linalg.norm(SN, axis=1, keepdims=True) + 1e-9)
    stock, color = LOOK[member]
    y = landmarks(dst)
    layers = []                                      # inside out
    for path, key, col, clear in ((TROUSERS, 'Bottoms', PANTS, .005), (stock, 'Shoes', None, .003), (stock, 'Tops', color, .010)):
        g = GLB(ROOT / path); g.world_matrices()
        mi, ids = next((m['name'], [i for i, p in enumerate(m['primitives']) if key in name(g, p) and 'CLOTH' in name(g, p)]) for m in g.j['meshes'] if any(key in name(g, p) and 'CLOTH' in name(g, p) for p in m['primitives']))
        x = landmarks(g)
        layers.append(dict(g=g, mesh=mi, ids=ids, key=key, color=col, clear=clear, cap=.026 if key == 'Bottoms' else .018, d=RBFInterpolator(x, y - x, kernel='thin_plate_spline')))
    sh = y[ANCHORS.index('L_UpperArm')]
    is_arm = lambda q: (np.abs(q[:, 0]) > abs(sh[0]) + .01) & (np.abs(q[:, 1] - sh[1]) < .16)
    trunk = ~is_arm(SP)        # sleeves are loose: only the trunk and legs push cloth, and arm skin is never hidden
    surfP, surfN = SP[trunk], SN[trunk]                            # what the next layer has to stay above
    stats = dict(member=member)
    for L in layers:
        g = L['g']
        geo = [prim_geometry(g, g.j['meshes'][g.mesh_index(L['mesh'])]['primitives'][i]) for i in L['ids']]
        V = np.concatenate([q[0][np.unique(q[5])] for q in geo]); VN = np.concatenate([q[1][np.unique(q[5])] for q in geo])
        V, first = np.unique(V, axis=0, return_index=True); VN = ops.safe_normals(VN[first])
        F = V + L['d'](V)
        push = np.zeros_like(F)
        if L['key'] == 'Tops' and stock == FEM:         # the stock shirt is boxy: a closer cut shows the movement, and hands can rest on the body
            t = np.clip((sh[1] - .06 - F[:, 1]) / .08, 0, 1) * ~is_arm(F)
            zc = np.median(SP[trunk & (np.abs(SP[:, 1] - sh[1] + .25) < .1), 2])
            push = -(F - [0, 0, zc]) * [1, 0, 1] * (.16 * t)[:, None]
        base_push = push.copy()
        tree, nb = cKDTree(surfP), cKDTree(F)
        near = nb.query_ball_point(F, .03)
        for _ in range(12):
            G = F + push
            d, k = tree.query(G, k=6)
            same = np.abs(np.einsum('ijk,ik->ij', surfN[k], VN)) > .35          # a sleeve is not pushed by the chest beside it
            s = np.einsum('ijk,ijk->ij', G[:, None] - surfP[k], surfN[k])
            need = np.where((d < .035) & same, np.clip(L['clear'] - s, 0, .02), 0)
            j = need.argmax(1); a = np.arange(len(F))
            step = surfN[k[a, j]] * need[a, j][:, None]
            if need.max() < 5e-4:
                break
            smooth = np.stack([step[q].mean(0) for q in near])                  # spread, but never less than needed
            push += .4 * step + .6 * smooth
            e_ = push - base_push
            push = base_push + e_ * np.minimum(1, (L['cap'] + np.linalg.norm(base_push, axis=1)) / np.maximum(np.linalg.norm(e_, axis=1), 1e-9))[:, None]
        if L['key'] == 'Tops':                          # room for the arm: widen the sleeves around the arm axis
            for sg in 'LR':
                a, b = (y[ANCHORS.index(f'{sg}_{q}')] for q in ('UpperArm', 'LowerArm'))
                G = F + push
                out = np.clip((np.abs(G[:, 0]) - abs(a[0]) + .02) / .06, 0, 1) * (np.sign(G[:, 0]) == np.sign(a[0])) * np.clip((.17 - np.abs(G[:, 1] - a[1])) / .03, 0, 1)
                ax = a + (b - a) * np.clip((G[:, :1] - a[0]) / (b[0] - a[0]), 0, 1)
                push += (G - ax) * [0, 1, 1] * (.3 * out)[:, None]
        field = cKDTree(V)
        L['map'] = lambda P, N, d=L['d'], t=field, u=push: (P + d(P) + u[t.query(P)[1]], N) if len(P) else (P, N)
        T, FF, NN, o = [], [], [], 0
        for P, N, UV, J, W, I in geo:
            T.append(I.reshape(-1, 3) + o); FF.append(L['map'](P, N)[0]); NN.append(N); o += len(P)
        L['T'], L['F'], L['N'] = np.concatenate(T), np.concatenate(FF), np.concatenate(NN)
        stats[L['key'] + '_push_mm'] = round(1000 * float(np.linalg.norm(push, axis=1).max()), 1)
        u = np.unique(L['T'])
        if L['key'] == 'Bottoms':
            surfP, surfN = np.concatenate([surfP, L['F'][u]]), np.concatenate([surfN, ops.safe_normals(L['N'][u])])
    # hide skin below cloth, and trousers below the shirt; never within reach of an open hem
    cover = lambda c, n, C, E, ts, hem: (np.any([np.isfinite(C.query(c + n * t, distance_upper_bound=.009)[0]) for t in ts], 0)) & ~np.isfinite(E.query(c, distance_upper_bound=hem)[0])
    C = cKDTree(np.concatenate([samples(L['F'], L['T']) for L in layers])); E = cKDTree(np.concatenate([open_edge(L['T'], L['F']) for L in layers if L['key'] != 'Bottoms'] + [open_edge(layers[0]['T'], layers[0]['F'])]))
    body['primitives'] = []
    hid = tot = 0
    for p, T in zip(skin, faces):
        if not len(T):
            continue
        P, N = dst.acc(p['attributes']['POSITION']), dst.acc(p['attributes']['NORMAL'])
        n = N[T].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        cov = cover(P[T].mean(1), n, C, E, (-.004, .002, .008, .015, .024, .034, .046, .06, .075), .03)
        # long trousers and a closed shirt: no trunk or leg skin is left underneath, so nothing can poke through or be exposed
        c = P[T].mean(1); used = lambda L: L['F'][np.unique(L['T'])]; ends = np.abs(used(layers[2])[:, 0]).max()
        body_ = ~is_arm(c)
        cov = np.where(body_, (cov & (c[:, 1] < sh[1] - .02)) | ((c[:, 1] > used(layers[0])[:, 1].min() + .04) & (c[:, 1] < sh[1] - (.05 if stock == FEM else -.012))), np.abs(c[:, 0]) < ends - .085)
        hid += cov.sum(); tot += len(T)
        if (~cov).any():
            p['indices'] = dst.add_acc(T[~cov].ravel().astype(np.uint32), target=34963); body['primitives'].append(p)
    stats['skin_hidden'] = round(hid / tot, 3)
    for L in layers:
        g = L['g']
        for node in g.j['nodes']:
            if '_Bust' in node.get('name', ''):
                node['name'] = 'J_Bip_C_UpperChest'
        up = {c: i for i, q in enumerate(g.j['nodes']) for c in q.get('children', [])}
        for i, node in enumerate(g.j['nodes']):          # springs folded the short sleeves into the arm: cloth follows the body bone it hangs on
            if node.get('name', '').startswith('J_Sec_'):
                k = i
                while k in up and not g.j['nodes'][k].get('name', '').startswith('J_Bip_'):
                    k = up[k]
                node['name'] = g.j['nodes'][k]['name']
        info = ops.transplant(dst, g, L['mesh'], L['ids'], L['map'], f"{member.upper()}_basic_{L['key']}", prefix='Basic_', recolor=tint(L['color']) if L['color'] else None, log=lambda *a: None)
        if L['key'] == 'Bottoms':
            top = layers[2]; e = open_edge(top['T'], top['F'])                   # waistband and belt loops would poke through the shirt
            e = e[(e[:, 1] < e[:, 1].min() + .12)]; ang = lambda q: np.stack([q[:, 0], q[:, 2]], 1) / (np.linalg.norm(q[:, [0, 2]], axis=1, keepdims=True) + 1e-9)
            ring = cKDTree(ang(e))
            for p in dst.j['meshes'][info['mesh']]['primitives']:
                P, T = dst.acc(p['attributes']['POSITION']), dst.acc(p['indices']).reshape(-1, 3)
                c = P[T].mean(1); cov = c[:, 1] > np.min(e[ring.query(ang(c), k=8)[1], 1], 1) + .035
                p['indices'] = dst.add_acc(T[~cov].ravel().astype(np.uint32), target=34963)
                stats['trousers_hidden'] = round(float(cov.mean()), 3)
    out = ROOT / f'assets/characters/{member}/outfits/basic.vrm'
    dst.save(out)
    a, b = GLB(base), GLB(out)
    for i, m in enumerate(a.j['meshes']):
        if m['name'] != 'Body.baked': assert m == b.j['meshes'][i]
    for i in range(len(a.j['accessors'])): assert np.array_equal(a.acc(i), b.acc(i))
    for i in range(len(a.j['images'])): assert a.image_bytes(i) == b.image_bytes(i)
    stats['sha256'] = hashlib.sha256(out.read_bytes()).hexdigest()
    print(json.dumps(stats))


if __name__ == '__main__':
    for m in sys.argv[1:] or LOOK:
        fit(m)
