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


_SKIN_CACHE = {}


def restore_skin(dst, member):
    """Female members' approved rigs had their skin faces cut under their earlier costumes (the vertices remain).
    Rebuild the missing faces from the full-body VRoid Fem exports (same body UV layout): match each source skin
    vertex to a member vertex by UV (2e-4) and landmark-mapped position (< 3 cm); skip faces already present.
    Returns extra triangles (indices into the member skin vertex buffer). Male rigs are complete."""
    if member in _SKIN_CACHE: return _SKIN_CACHE[member]
    body = dst.j['meshes'][dst.mesh_index('Body.baked')]
    sk = [q for q in body['primitives'] if '_SKIN' in dst.j['materials'][q['material']]['name']]
    P = dst.acc(sk[0]['attributes']['POSITION']); UV = dst.acc(sk[0]['attributes']['TEXCOORD_0'])
    haveT = np.concatenate([dst.acc(q['indices']).reshape(-1, 3) for q in sk[:3] if q['attributes']['POSITION'] == sk[0]['attributes']['POSITION']])
    have = set(map(tuple, np.sort(haveT, 1)))
    ctree = cKDTree(P[haveT].mean(1)); uvt = cKDTree(UV); y = landmarks(dst)
    new, added = {}, []
    rows = csv.DictReader((ROOT / 'docs/WARDROBE_V2_PRESETS.tsv').open(), delimiter='\t')
    srcs = [ROOT / f".tools/vroid/review/{r['stem']}.vrm" for r in rows if r['base'] == 'Fem' and r['local_vrm_sha256']]
    others = [ROOT / f'assets/characters/{o}/model.vrm' for o in ('bomi', 'seol') if o != member]
    ptree = cKDTree(P)

    def gather(uvtol, ptol, files, by_pos=False):
        for f in files:
            g = GLB(f); mi = g.mesh_index('Body (merged).baked')
            if mi is None: mi = next((i for i, me in enumerate(g.j['meshes']) if 'Body' in me['name']), None)
            if mi is None: continue
            delta = RBFInterpolator(landmarks(g), y - landmarks(g), kernel='thin_plate_spline')
            for p in g.j['meshes'][mi]['primitives']:
                if 'Body_00_SKIN' not in g.j['materials'][p['material']]['name']: continue
                Ps, N, UVs, J, W, I = prim_geometry(g, p)
                u = np.unique(I); mp = np.full(len(Ps), -1); Pm = Ps[u] + delta(Ps[u])
                cands = ptree.query_ball_point(Pm, ptol) if by_pos else uvt.query_ball_point(UVs[u], uvtol)
                for a, (vi, cs) in enumerate(zip(u, cands)):
                    if not cs: continue
                    cs = np.array(cs)
                    if by_pos:  # same spot, pick the seam duplicate with the closest UV
                        du = np.linalg.norm(UV[cs] - UVs[vi], axis=1)
                        if du.min() < uvtol: mp[vi] = cs[du.argmin()]
                        continue
                    dd = np.linalg.norm(P[cs] - Pm[a], axis=1)
                    if dd.min() < ptol: mp[vi] = cs[dd.argmin()]
                T = mp[I.reshape(-1, 3)]
                for t in T[(T >= 0).all(1)]:
                    k = tuple(np.sort(t))
                    if k in have or k in new: continue
                    c = P[t].mean(0)
                    if np.isfinite(ctree.query(c, distance_upper_bound=.002)[0]): continue
                    if any(np.linalg.norm(cc - c) < .002 for cc in added[-50:]): continue
                    new[k] = tuple(t); added.append(c)
    files = others + [x for x in srcs if x.exists()] + [ROOT / 'assets/sources/avatarsample_e.vrm']
    gather(2e-4, .03, files)
    # second pass where the UVs differ between VRoid body versions (SEOL F00_001 vs BOMI F00_002): the vertices
    # coincide (< 1 mm after the landmark map), so match by position (3 mm) and only fill where no face exists yet
    ctree = cKDTree(np.concatenate([P[haveT].mean(1), np.array(added).reshape(-1, 3)]))
    gather(.05, .003, others, by_pos=True)
    T = np.array(list(new.values()), np.int64).reshape(-1, 3)
    # source and member vertex orders differ, so fix each face's winding against the member's vertex normals
    # (a reversed face is culled and MToon's outline shell shows through as a dark-red patch)
    Nm = dst.acc(sk[0]['attributes']['NORMAL'])
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    flip = np.einsum('ij,ij->i', fn, Nm[T].sum(1)) < 0
    T[flip] = T[flip][:, [0, 2, 1]]
    _SKIN_CACHE[member] = T.astype(np.uint32)
    return _SKIN_CACHE[member]


def clean_seol_skin(dst):
    """SEOL's body texture has her earlier costume painted on (brown top, black shoulders, purple tights). The v2 looks
    show skin there, so add a cleaned copy (original image untouched): costume texels are replaced with BOMI's clean
    skin texel (same VRoid body UV layout), colour-matched to SEOL's own skin. Painted underwear stays (always under
    cloth or safety shorts)."""
    from PIL import Image, ImageFilter
    mat = next(m for m in dst.j['materials'] if 'Body_00_SKIN' in m['name'])
    t = mat['pbrMetallicRoughness']['baseColorTexture']['index']
    A = np.asarray(dst.image(dst.tex_image(t))).astype(np.float32)
    b = GLB(ROOT / 'assets/characters/bomi/model.vrm')
    bm = next(m for m in b.j['materials'] if 'Body_00_SKIN' in m['name'])
    B = np.asarray(b.image(b.tex_image(bm['pbrMetallicRoughness']['baseColorTexture']['index'])).resize(A.shape[1::-1])).astype(np.float32)
    r, g, bl = A[..., 0], A[..., 1], A[..., 2]
    costume = (r < 175) | (bl > r - 5) | (np.abs(A[..., :3] - B[..., :3]).sum(-1) > 150)
    holes = (A[..., 3] < 128) & (B[..., 3] >= 128)   # cut-out texels under the old costume (alpha-tested away)
    costume = (costume & (A[..., 3] > 0)) | holes
    m = Image.fromarray((costume * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3))
    m = np.asarray(m).astype(np.float32)[..., None] / 255
    clean = ~costume & (A[..., 3] >= 128)
    scale = np.median(A[clean][:, :3], 0) / np.median(B[clean][:, :3], 0)
    Bm = np.clip(B[..., :3] * scale, 0, 255)
    out = A.copy(); out[..., :3] = A[..., :3] * (1 - m) + Bm * m
    out[..., 3] = np.where(holes, B[..., 3], A[..., 3])
    ti = dst.add_image(Image.fromarray(out.astype(np.uint8), 'RGBA'), 'SEOL_Body_v2_clean')
    for mm in dst.j['materials']:
        if mm['name'] == mat['name']:
            mm['pbrMetallicRoughness']['baseColorTexture'] = dict(mm['pbrMetallicRoughness']['baseColorTexture'], index=ti)
    for vm in dst.j['extensions']['VRM']['materialProperties']:
        if vm['name'] == mat['name']: vm['textureProperties']['_MainTex'] = ti; vm['textureProperties']['_ShadeTexture'] = ti
    return float(costume.mean())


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
    if member == 'seol': clean_seol_skin(dst)
    if member in ('seol', 'bomi'):
        extra = restore_skin(dst, member)
        full = np.concatenate([dst.acc(skin[0]['indices']).reshape(-1, 3), extra]).astype(np.uint32)
        skin[0]['indices'] = dst.add_acc(full.ravel(), target=34963)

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
    # Push per member-skin vertex, shared by every cloth layer above it, so stacked layers (shirt under jacket,
    # bodysuit under trousers) keep their original spacing instead of being flattened onto one surface (z-fighting).
    d, k = stree.query(fitted_all)
    s_ = np.einsum('ij,ij->i', fitted_all - SP[k], SN[k])
    near = d < REACH
    need_k = np.zeros(len(SP))
    np.maximum.at(need_k, k[near], np.clip(CLEAR - s_[near], 0, .03))
    import scipy.sparse as sp
    M = stree.sparse_distance_matrix(stree, .02, output_type='coo_matrix')
    w = sp.coo_matrix((np.exp(-(M.data / .01) ** 2), (M.row, M.col)), shape=M.shape).tocsr() + sp.identity(len(SP), format='csr')
    need_s = np.maximum(need_k, (w @ need_k) / np.asarray(w.sum(1)).ravel())
    fade = np.clip((REACH * 1.5 - d) / (REACH * .5), 0, 1)
    smooth = SN[k] * (need_s[k] * fade)[:, None]
    field = cKDTree(allP)

    def mapping(points, normals):
        if not len(points): return points, normals
        f = points + delta(points)
        _, j = field.query(points)
        return f + smooth[j], normals

    # Coverage: hide member skin triangles with fitted cloth directly above them (along the skin normal).
    cloth = fitted_all + smooth
    # Only opaque cloth covers skin: the presets are MToon cutout (alpha < 0.5 is a hole: lace, sheer sleeves, legwear gaps).
    # Skin near an open cloth edge (cuffs, hems, necklines) is never hidden, so no gap shows at the edge.
    tris, edges, bands = [], [], []
    for i in ids:
        P, N, UV, J, W, I = prim_geometry(src, pieces[i])
        T = I.reshape(-1, 3)
        F = mapping(P, N)[0]
        mat = src.j['materials'][pieces[i]['material']]
        tex = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture', {}).get('index')
        opaque = np.ones(len(T), bool)
        if tex is not None:
            A = np.asarray(src.image(src.tex_image(tex)))[:, :, 3]
            h, wd = A.shape
            for bary in ((1/3, 1/3, 1/3), (.6, .2, .2), (.2, .6, .2), (.2, .2, .6)):
                uv = np.einsum('k,tkc->tc', np.array(bary), UV[T])
                x = np.clip((uv[:, 0] % 1) * wd, 0, wd - 1).astype(int); y = np.clip((uv[:, 1] % 1) * h, 0, h - 1).astype(int)
                opaque &= A[y, x] >= 128
        Fo = F[T[opaque]]
        for bary in ((1/3, 1/3, 1/3), (.6, .2, .2), (.2, .6, .2), (.2, .2, .6), (.5, .5, 0), (0, .5, .5), (.5, 0, .5)):
            tris.append(np.einsum('k,tkc->tc', np.array(bary), Fo))
        # open boundary: edges used by exactly one opaque triangle
        Tt = T[opaque]
        e = np.sort(np.concatenate([Tt[:, [0, 1]], Tt[:, [1, 2]], Tt[:, [2, 0]]]), axis=1)
        ue, cnt = np.unique(e, axis=0, return_counts=True)
        bv = np.unique(ue[cnt == 1])
        # floating pieces smaller than 10 cm (wrist frills, straps, garters) are "bands": keep the skin under them
        from scipy.sparse import coo_matrix
        from scipy.sparse.csgraph import connected_components
        nV = len(F); g_ = coo_matrix((np.ones(len(ue)), (ue[:, 0], ue[:, 1])), shape=(nV, nV))
        _, lab = connected_components(g_, directed=False)
        small = np.zeros(nV, bool)
        for L in np.unique(lab[np.unique(Tt)]):
            vs = np.where(lab == L)[0]
            if np.ptp(F[vs], 0).max() < .10: small[vs] = True
        edges.append(F[bv[~small[bv]]]); bands.append(F[np.unique(Tt[small[Tt].all(1)])])
    cpts = np.concatenate(tris)
    cl = cKDTree(cpts)
    etree = cKDTree(np.concatenate(edges))
    bandP = np.concatenate(bands)
    btree = cKDTree(bandP) if len(bandP) else None
    body['primitives'] = []
    hidden = total = 0
    for p in skin:
        P = dst.acc(p['attributes']['POSITION']); N = dst.acc(p['attributes']['NORMAL'])
        faces = dst.acc(p['indices']).reshape(-1, 3)
        c = P[faces].mean(1); n = N[faces].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        cov = np.zeros(len(faces), bool)
        for t in (-.006, 0, .006, .013, .022, .032, .045):
            dd, _ = cl.query(c + n * t, distance_upper_bound=.008)
            cov |= np.isfinite(dd)
        de, _ = etree.query(c, distance_upper_bound=.025)   # open hems, cuffs, necklines
        cov &= ~np.isfinite(de)
        # forearms and hands never hide: sleeve ends, frills and bracelets sit there, and a hidden patch reads as a hole
        sk_ = dst.j['skins'][next(n['skin'] for n in dst.j['nodes'] if n.get('mesh') == dst.mesh_index('Body.baked'))]
        Jv = dst.acc(p['attributes']['JOINTS_0']); Wv = dst.acc(p['attributes']['WEIGHTS_0'])
        top = Jv[np.arange(len(Jv)), Wv.argmax(1)]
        arm = np.array([any(k in dst.j['nodes'][sk_['joints'][int(j)]].get('name', '') for k in ('LowerArm', 'Hand', 'Thumb', 'Index', 'Middle', 'Ring', 'Little')) for j in range(len(sk_['joints']))])
        cov &= ~arm[top[faces]].any(1)
        if btree is not None:  # skin under a small floating band stays (hiding it leaves a hole inside the band)
            db, _ = btree.query(c, distance_upper_bound=.03)
            cov &= ~np.isfinite(db)
        keep = ~cov
        hidden += cov.sum(); total += len(faces)
        if keep.any():
            p['indices'] = dst.add_acc(faces[keep].ravel().astype(np.uint32), target=34963)
            body['primitives'].append(p)
    for p in kept:
        if 'SafetyShorts' not in mname(dst, p): body['primitives'].append(p); continue
        P = dst.acc(p['attributes']['POSITION']); faces = dst.acc(p['indices']).reshape(-1, 3)
        N = dst.acc(p['attributes']['NORMAL']) if 'NORMAL' in p['attributes'] else None
        c = P[faces].mean(1)
        if N is None:
            n = c - c.mean(0); n[:, 1] = 0
        else:
            n = N[faces].mean(1)
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        tight = np.zeros(len(faces), bool)
        for t in (-.004, 0, .004, .009, .015):
            tight |= np.isfinite(cl.query(c + n * t, distance_upper_bound=.008)[0])
        # shorts poke through trousers: drop the ones a tight layer covers (skirts sit far off the body, so they keep theirs)
        if (~tight).any():
            p['indices'] = dst.add_acc(faces[~tight].ravel().astype(np.uint32), target=34963)
            body['primitives'].append(p)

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
