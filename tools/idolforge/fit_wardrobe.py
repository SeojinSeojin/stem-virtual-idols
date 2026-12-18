"""Fit the picked VRoid preset looks (docs/WARDROBE_V2_PRESETS.tsv) onto the approved member rigs.

Generalises fit_yul_pilot.py. Per look, nothing is shared between outfits:
  * cloth = every _CLOTH primitive of the export, mapped donor->member by an RBF over J_Bip landmarks;
  * clearance: cloth that lies within 4 cm of the member's skin is pushed out to >= 4 mm above it (smoothed),
    so a member's own bust/shoulder/hip shape never pokes through the donor-shaped garment;
  * coverage: the member's body skin triangles that sit under the fitted cloth are hidden (own mask per look);
  * skirt/coat spring chains are copied with their spring groups; donor bust bones bind to UpperChest;
  * the member's previous outfit pieces are removed; face, hair, eyes, head accessories and the female
    members' safety shorts (QUALITY_STANDARDS Q1) are kept untouched.
Usage: python fit_wardrobe.py [stem ...]   (default: every picked look except the approved soft_yul_a pilot)
Outputs (local, never committed): .tools/vroid/fitted/<stem>.vrm and coverage stats.
"""
import csv
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
from glb import GLB, prim_geometry
import ops

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / '.tools/vroid/fitted'
BASES = {  # approved production rigs (assets/cast.json, docs/CHARACTERS.md)
    'seol': '66ffc54a', 'bomi': '465eb3a4', 'haeon': 'e5300791', 'yul': 'a3536b3a'}
KEEP_NONSKIN = ('HairBack', 'SafetyShorts')
CHAIN_PARENTS = ['J_Bip_C_Hips', 'J_Bip_C_Spine', 'J_Bip_C_Chest', 'J_Bip_C_UpperChest', 'J_Bip_C_Neck',
                 'J_Bip_L_UpperLeg', 'J_Bip_R_UpperLeg', 'J_Bip_L_LowerLeg', 'J_Bip_R_LowerLeg',
                 'J_Bip_L_Shoulder', 'J_Bip_R_Shoulder', 'J_Bip_L_UpperArm', 'J_Bip_R_UpperArm',
                 'J_Bip_L_LowerArm', 'J_Bip_R_LowerArm']
ANCHORS = ['C_Hips', 'C_UpperChest', 'C_Neck', 'C_Head'] + [s + '_' + j for s in ('L', 'R') for j in
           ('UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'ToeBase')]
CLEAR, REACH = .004, .04


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def landmarks(g):
    w = g.world_matrices()
    return np.stack([w[g.node_index('J_Bip_' + n)][:3, 3] for n in ANCHORS])


def fit(stem, member, digest):
    base = ROOT / f'assets/characters/{member}/model.vrm'
    srcp = ROOT / f'.tools/vroid/review/{stem}.vrm'
    if not sha(base).startswith(BASES[member]): raise ValueError(f'{member} base model is not the approved one')
    if sha(srcp) != digest: raise ValueError(f'{stem} export differs from the recorded hash')
    dst, src = GLB(base), GLB(srcp)
    src.world_matrices()
    body = dst.j['meshes'][dst.mesh_index('Body.baked')]
    mname = lambda g, p: g.j['materials'][p['material']]['name']
    skin = [p for p in body['primitives'] if '_SKIN' in mname(dst, p)]
    kept = [p for p in body['primitives'] if any(k in mname(dst, p) for k in KEEP_NONSKIN)]
    assert len(skin) == 4, len(skin)

    # donor -> member landmark map
    x, y = landmarks(src), landmarks(dst)
    delta = RBFInterpolator(x, y - x, kernel='thin_plate_spline')

    # member skin surface (rest pose) for clearance and coverage
    SP, SN = [], []
    for p in skin:
        SP.append(dst.acc(p['attributes']['POSITION'])); SN.append(dst.acc(p['attributes']['NORMAL']))
    SP, SN = np.concatenate(SP), np.concatenate(SN)
    SN /= np.linalg.norm(SN, axis=1, keepdims=True) + 1e-9
    stree = cKDTree(SP)

    mesh = 'Body (merged).baked'
    pieces = src.j['meshes'][src.mesh_index(mesh)]['primitives']
    ids = [i for i, p in enumerate(pieces) if '_CLOTH' in mname(src, p)]
    assert ids, stem

    # Clearance field: computed once on all donor cloth vertices so layers move together.
    # merged VRoid meshes share one vertex buffer: use only the vertices each cloth primitive indexes
    def used(i):
        P, N, UV, J, W, I = prim_geometry(src, pieces[i]); return P[np.unique(I)]
    allP = np.unique(np.concatenate([used(i) for i in ids]), axis=0)
    fitted_all = allP + delta(allP)
    d, k = stree.query(fitted_all)
    s = np.einsum('ij,ij->i', fitted_all - SP[k], SN[k])
    need = np.where(d < REACH, np.clip(CLEAR - s, 0, .03), 0)
    push = SN[k] * need[:, None]
    ctree = cKDTree(fitted_all)
    M = ctree.sparse_distance_matrix(ctree, .02, output_type='coo_matrix')
    import scipy.sparse as sp
    w = sp.coo_matrix((np.exp(-(M.data / .01) ** 2), (M.row, M.col)), shape=M.shape).tocsr()
    w = w + sp.identity(len(fitted_all), format='csr')
    smooth = (w @ push) / np.asarray(w.sum(1))
    # never less than the raw need along the normal (smoothing must not reopen pokes)
    smooth = np.where((np.linalg.norm(push, axis=1) > np.linalg.norm(smooth, axis=1))[:, None], push, smooth)
    field = cKDTree(allP)

    def mapping(points, normals):
        if not len(points): return points, normals
        f = points + delta(points)
        _, j = field.query(points)
        return f + smooth[j], normals

    # Coverage: hide member skin triangles with fitted cloth directly above them (along the skin normal).
    cloth = fitted_all + smooth
    tris = []
    for i in ids:
        P, N, UV, J, W, I = prim_geometry(src, pieces[i])
        F = mapping(P, N)[0][I.reshape(-1, 3)]
        tris.append(F.mean(1)); tris.append(F.reshape(-1, 3))
    cpts = np.concatenate(tris)
    cl = cKDTree(cpts)
    body['primitives'] = []
    hidden = total = 0
    for p in skin:
        P = dst.acc(p['attributes']['POSITION']); N = dst.acc(p['attributes']['NORMAL'])
        faces = dst.acc(p['indices']).reshape(-1, 3)
        c = P[faces].mean(1); n = N[faces].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        cov = np.zeros(len(faces), bool)
        for t in (-.006, 0, .006, .013, .022, .032, .045):
            dd, _ = cl.query(c + n * t, distance_upper_bound=.011)
            cov |= np.isfinite(dd)
        keep = ~cov
        hidden += cov.sum(); total += len(faces)
        if keep.any():
            p['indices'] = dst.add_acc(faces[keep].ravel().astype(np.uint32), target=34963)
            body['primitives'].append(p)
    body['primitives'] += kept

    for node in src.j['nodes']:
        if '_Bust' in node.get('name', ''): node['name'] = 'J_Bip_C_UpperChest'
    info = ops.transplant(dst, src, mesh, ids, mapping, f'{member.upper()}_{stem}', prefix='Look_',
                          chain_parents=[n['name'] for n in src.j['nodes'] if n.get('name', '').startswith('J_Bip_')], log=lambda *a: None)
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f'{stem}.vrm'
    dst.save(path)
    # identity: original rig, face, hair, accessors and textures unchanged
    original, result = GLB(base), GLB(path)
    n0 = len(original.j['nodes'])
    for a, b in zip(original.j['nodes'], result.j['nodes'][:n0]):
        b = dict(b); extra = b.get('children', [])[len(a.get('children', [])):]
        assert all(c >= n0 for c in extra)  # only new spring chains appended
        if 'children' in b and 'children' not in a: b.pop('children')
        elif 'children' in b: b['children'] = b['children'][:len(a['children'])]
        assert a == b, a.get('name')
    for i, m in enumerate(original.j['meshes']):
        if m['name'] != 'Body.baked': assert m == result.j['meshes'][i]
    for i in range(len(original.j['accessors'])): assert np.array_equal(original.acc(i), result.acc(i))
    for i in range(len(original.j['images'])): assert original.image_bytes(i) == result.image_bytes(i)
    stat = dict(stem=stem, member=member, cloth_prims=len(ids), skin_hidden=round(hidden / total, 3),
                pushed_mm_max=round(float(np.linalg.norm(smooth, axis=1).max() * 1000), 1),
                pushed_frac=round(float((np.linalg.norm(smooth, axis=1) > 1e-4).mean()), 3),
                bones=len(info['nodes']), sha256=sha(path))
    print(json.dumps(stat))
    return stat


def main(stems):
    with (ROOT / 'docs/WARDROBE_V2_PRESETS.tsv').open() as f:
        rows = {r['stem']: r for r in csv.DictReader(f, delimiter='\t')}
    stems = stems or [s for s, r in rows.items() if r['local_vrm_sha256'] and s != 'soft_yul_a']
    stats = []
    for s in stems:
        try: stats.append(fit(s, s.split('_')[1], rows[s]['local_vrm_sha256']))
        except Exception as e: print('FAILED', s, repr(e))
    old = {}
    if (OUT / 'stats.json').exists(): old = {d['stem']: d for d in json.loads((OUT / 'stats.json').read_text())}
    old.update({d['stem']: d for d in stats})
    (OUT / 'stats.json').write_text(json.dumps(list(old.values()), indent=1))


if __name__ == '__main__':
    main(sys.argv[1:])
