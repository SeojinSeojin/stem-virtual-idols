"""Transfer another VRoid face (geometry, morphs, face textures) onto a model's own face topology.

Why: HAEON and YUL were both built on the CC0 HairSample_Male face, so sculpt offsets alone left them looking like
twins. YUL now takes the face of VRoid's Sakurada Fumiriya (assets/characters/ryu, modification allowed by its
VRoid Hub licence): a longer face, sharper chin and narrower eyes, i.e. a genuinely different base head.

How: every VRoid face shares one UV layout per material, so each vertex of the destination face is paired with the
source vertex at the same UV in the same material (the few unmatched seam vertices take the displacement of their
nearest matched neighbour). Positions are aligned at the head bone and scaled by face height so the hair and body
still fit. The destination keeps its own topology, vertex count and morph list, so the outfit head-swap
(wardrobe_men.py) and every renderer morph keep working: morphs the source also has take the source's deltas (its
own blink / visemes fit its own eye and mouth shape); the rest keep the destination's. Displacement fades to zero at
the neck rim and the open face boundary, so no seam opens. Deterministic.
"""
import numpy as np
from scipy.spatial import cKDTree
from glb import GLB, prim_geometry
import ops
from face_sculpt import Face


def _face(g):
    me = g.j['meshes'][g.mesh_index('Face.baked')]
    names = me['primitives'][0].get('extras', {}).get('targetNames') or me.get('extras', {}).get('targetNames', [])
    return me, names


def _skin_height(g, me, P):
    I = np.unique(np.concatenate([g.acc(p['indices']) for p in me['primitives']
                                  if 'Face_00_SKIN' in g.j['materials'][p['material']]['name']]))
    return float(P[I, 1].max() - P[I, 1].min())


def transfer(g, src_path, copy_textures=True, log=print, amount=1.0, texture_keys=None, same_topology=False):
    """amount < 1 blends between the destination and source face (geometry and morphs); texture_keys, if given,
    copies only the face materials whose name contains one of these keys (e.g. ['EyeIris', 'FaceEyelash']).
    same_topology=True pairs vertices by index when both faces have the same vertex order (off by default so
    existing production builds stay byte-identical)."""
    src = GLB(src_path)
    med, nd = _face(g); mes, ns = _face(src)
    Pd, Nd, UVd, *_ = prim_geometry(g, med['primitives'][0])
    Ps, Ns, UVs, *_ = prim_geometry(src, mes['primitives'][0])
    Hd = g.world_matrices()[g.node_index('J_Bip_C_Head')][:3, 3]
    Hs = src.world_matrices()[src.node_index('J_Bip_C_Head')][:3, 3]
    k = _skin_height(g, med, Pd) / _skin_height(src, mes, Ps)
    # --- UV correspondence, material by material
    mp = np.full(len(Pd), -1)
    for pd_, ps_ in zip(med['primitives'], mes['primitives']):
        assert g.j['materials'][pd_['material']]['name'].split('_00_')[-1] == src.j['materials'][ps_['material']]['name'].split('_00_')[-1]
        Ia = np.unique(g.acc(pd_['indices'])).astype(np.int64)
        Ib = np.unique(src.acc(ps_['indices'])).astype(np.int64)
        d, j = cKDTree(UVs[Ib]).query(UVd[Ia])
        ok = (d < 1e-4) & (mp[Ia] < 0)
        mp[Ia[ok]] = Ib[j[ok]]
    if same_topology and len(Pd) == len(Ps) and np.abs(UVd - UVs).max() < 1e-6:
        # identical vertex order (e.g. two M00 faces): pair by index. UV matching alone is ambiguous where UVs are
        # shared (160 of the 384 mouth vertices: upper/lower teeth) and scrambles the teeth into shards.
        mp = np.arange(len(Pd))
    hit = mp >= 0
    Pt = (Ps - Hs) * k + Hd                                        # source face in destination head space
    D = np.zeros_like(Pd)
    D[hit] = Pt[mp[hit]] - Pd[hit]
    if (~hit).any():
        _, j = cKDTree(Pd[hit]).query(Pd[~hit])
        D[~hit] = D[hit][j]
    # --- fade: 0 at the neck rim / open face boundary (keeps the seam to body and scalp closed)
    F = Face(g)
    skin = g.j['skins'][[n for n in g.j['nodes'] if n.get('mesh') == g.mesh_index('Face.baked')][0]['skin']]
    jn = [g.j['nodes'][q]['name'] for q in skin['joints']]
    _, _, _, J, W, _ = prim_geometry(g, med['primitives'][0])
    head_ids = np.array([('Head' in n) or ('Eye' in n) or ('Face' in n) for n in jn])
    wh = (W * head_ids[J]).sum(1) / np.maximum(W.sum(1), 1e-8)
    a = np.clip((wh - 0.5) / 0.5, 0, 1) ** 1.5
    bf = np.clip(F._boundary_fade_soft(), 0, 1)
    a = (a * bf * amount)[:, None]
    Pn = Pd + a * D
    Nn = Nd.copy(); Nn[hit] = Ns[mp[hit]]
    Nn = ops.safe_normals(Nd + a * (Nn - Nd))
    # --- morphs: source deltas where the source has the same morph, else keep the destination's
    sidx = {n.split('Fcl_')[-1]: q for q, n in enumerate(ns)}
    done, took = set(), []
    for pd_ in med['primitives']:
        for q, t in enumerate(pd_.get('targets', [])):
            if t['POSITION'] in done: continue
            done.add(t['POSITION'])
            nm = nd[q].split('Fcl_')[-1] if q < len(nd) else ''
            if nm in sidx:
                ts = mes['primitives'][0]['targets'][sidx[nm]]
                Ds = src.acc(ts['POSITION']).astype(float) * k
                Dn = np.zeros_like(Pd)
                Dn[hit] = Ds[mp[hit]]
                Dold = g.acc(t['POSITION']).astype(float)
                g.set_acc(t['POSITION'], (a * Dn + (1 - a) * Dold).astype(np.float32))
                if 'NORMAL' in t and 'NORMAL' in ts:
                    Nt = np.zeros_like(Pd); Nt[hit] = src.acc(ts['NORMAL'])[mp[hit]]
                    g.set_acc(t['NORMAL'], Nt.astype(np.float32))
                took.append(nm)
    g.set_acc(med['primitives'][0]['attributes']['POSITION'], Pn.astype(np.float32))
    g.set_acc(med['primitives'][0]['attributes']['NORMAL'], Nn.astype(np.float32))
    # --- face textures (eye line/lash/iris/brow/skin painting) from the source, same UVs
    if copy_textures:
        cache, tex = {}, {}
        for pd_, ps_ in zip(med['primitives'], mes['primitives']):
            mi = ps_['material']
            if texture_keys and not any(k in src.j['materials'][mi]['name'] for k in texture_keys):
                continue
            if mi not in cache: cache[mi] = ops.copy_material(g, src, mi, 'ID_', tex_cache=tex)
            pd_['material'] = cache[mi]
    log(f'  face transfer <- {src_path}: {int(hit.sum())}/{len(Pd)} verts by UV, scale {k:.3f}, '
        f'max move {np.linalg.norm(a * D, axis=1).max() * 1000:.1f} mm, {len(took)}/{len(nd)} morphs from source')
