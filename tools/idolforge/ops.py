"""Asset operations on VRoid VRM 0.x files (see glb.py): prune, recolor, transplant, scale."""
import copy
import numpy as np
from PIL import Image
from glb import GLB, prim_geometry

# ------------------------------------------------------------------ helpers

def hex_rgb(h):
    h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255.0


def mesh_nodes(g):
    return [(i, n) for i, n in enumerate(g.j['nodes']) if 'mesh' in n]


def bone_usage(g):
    """set of node indices that carry skin weight in any primitive"""
    used = set()
    for _, n in mesh_nodes(g):
        if 'skin' not in n: continue
        joints = g.j['skins'][n['skin']]['joints']
        for p in g.j['meshes'][n['mesh']]['primitives']:
            at = p['attributes']
            if 'JOINTS_0' not in at: continue
            I = np.unique(g.acc(p['indices']))
            J = g.acc(at['JOINTS_0'])[I]; W = g.acc(at['WEIGHTS_0'])[I]
            for k in np.unique(J[W > 1e-4]): used.add(joints[int(k)])
    return used


def children_map(g):
    ch = {}
    for i, n in enumerate(g.j['nodes']):
        for c in n.get('children', []): ch.setdefault(i, []).append(c)
    return ch


def subtree(g, root, ch=None):
    ch = ch or children_map(g); out = [root]; k = 0
    while k < len(out):
        out += ch.get(out[k], []); k += 1
    return out


def prune_spring_groups(g, log=print):
    """drop spring bone groups whose chains no longer carry any skin weight"""
    used = bone_usage(g); ch = children_map(g)
    sa = g.j['extensions']['VRM']['secondaryAnimation']
    keep = []
    for bg in sa['boneGroups']:
        bones = [b for b in bg['bones'] if used & set(subtree(g, b, ch))]
        if bones:
            bg['bones'] = bones; keep.append(bg)
    log(f'  spring groups {len(sa["boneGroups"])} -> {len(keep)}')
    sa['boneGroups'] = keep


def remove_prims(g, mesh_name, drop):
    """drop(i, prim, material_name) -> True to remove"""
    m = g.j['meshes'][g.mesh_index(mesh_name)]
    m['primitives'] = [p for i, p in enumerate(m['primitives']) if not drop(i, p, g.j['materials'][p['material']]['name'])]


# ------------------------------------------------------------------ color

def luminance(a):
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def gradient_map(img, stops, gamma=1.0, lum_range=None, keep_mask=None):
    """recolor by luminance through a list of (t, '#hex') stops; alpha kept.
    lum_range=(lo,hi) normalizes source luminance first (auto from opaque pixels when None)."""
    a = np.asarray(img.convert('RGBA')).astype(np.float64) / 255.0
    L = luminance(a)
    op = a[..., 3] > 0.05
    if lum_range is None:
        lo, hi = np.percentile(L[op], 1), np.percentile(L[op], 99.5) if op.any() else (0, 1)
    else:
        lo, hi = lum_range
    t = np.clip((L - lo) / max(hi - lo, 1e-6), 0, 1) ** gamma
    ts = np.array([s[0] for s in stops]); cs = np.array([hex_rgb(s[1]) for s in stops])
    out = np.stack([np.interp(t, ts, cs[:, c]) for c in range(3)], -1)
    if keep_mask is not None: out = np.where(keep_mask[..., None], a[..., :3], out)
    res = np.concatenate([out, a[..., 3:4]], -1)
    return Image.fromarray((np.clip(res, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')


def hue_shift_to(img, target_hex, mask_fn=None, sat_scale=1.0, val_scale=1.0):
    """recolor chromatic pixels to the target hue keeping value/saturation structure"""
    import colorsys
    a = np.asarray(img.convert('RGBA')).astype(np.float64) / 255.0
    rgb = a[..., :3]
    mx = rgb.max(-1); mn = rgb.min(-1); v = mx; s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    th, ts_, tv = colorsys.rgb_to_hsv(*hex_rgb(target_hex))
    s2 = np.clip(s * sat_scale, 0, 1); v2 = np.clip(v * val_scale, 0, 1)
    # hsv -> rgb with constant hue
    i = int(th * 6) % 6; f = th * 6 - int(th * 6)
    p = v2 * (1 - s2); q = v2 * (1 - f * s2); t = v2 * (1 - (1 - f) * s2)
    table = [(v2, t, p), (q, v2, p), (p, v2, t), (p, q, v2), (t, p, v2), (v2, p, q)][i]
    out = np.stack(table, -1)
    m = mask_fn(a) if mask_fn else np.ones(mx.shape, bool)
    rgb2 = np.where(m[..., None], out, rgb)
    res = np.concatenate([rgb2, a[..., 3:4]], -1)
    return Image.fromarray((np.clip(res, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')


def material_textures(g, mat_index):
    vm = g.j['extensions']['VRM']['materialProperties'][mat_index]
    return vm['textureProperties']


def set_mtoon(g, mat_index, color=None, shade=None, emission=None, outline=None, floats=None, rim=None):
    vm = g.j['extensions']['VRM']['materialProperties'][mat_index]
    gm = g.j['materials'][mat_index]
    if color is not None:
        c = list(hex_rgb(color)) + [1.0]; vm['vectorProperties']['_Color'] = c
        gm['pbrMetallicRoughness']['baseColorFactor'] = c
    if shade is not None: vm['vectorProperties']['_ShadeColor'] = list(hex_rgb(shade)) + [1.0]
    if emission is not None:
        vm['vectorProperties']['_EmissionColor'] = list(hex_rgb(emission)) + [1.0]
        if 'emissiveFactor' in gm: gm['emissiveFactor'] = list(hex_rgb(emission))
    if outline is not None: vm['vectorProperties']['_OutlineColor'] = list(hex_rgb(outline)) + [1.0]
    if rim is not None: vm['vectorProperties']['_RimColor'] = list(hex_rgb(rim)) + [1.0]
    for k, v in (floats or {}).items(): vm['floatProperties'][k] = v


def recolor_texture_of(g, mat_index, prop, fn, cache=None):
    """apply fn(PIL)->PIL to the image behind a material texture property, giving the material its own copy"""
    vm = g.j['extensions']['VRM']['materialProperties'][mat_index]
    ti = vm['textureProperties'][prop]
    cache = {} if cache is None else cache
    if ti not in cache:
        img = fn(g.image(g.tex_image(ti)))
        cache[ti] = g.add_image(img, g.j['images'][g.tex_image(ti)].get('name', 'tex') + '_recolor')
    nt = cache[ti]
    for k, v in list(vm['textureProperties'].items()):
        if v == ti and k in ('_MainTex', '_ShadeTexture'): vm['textureProperties'][k] = nt
    gm = g.j['materials'][mat_index]
    if gm['pbrMetallicRoughness'].get('baseColorTexture', {}).get('index') == ti: gm['pbrMetallicRoughness']['baseColorTexture']['index'] = nt
    return cache


# ------------------------------------------------------------------ scale

def scale_model(g, s):
    """uniformly scale a VRoid VRM0 (all node transforms are translation-only)."""
    j = g.j
    for n in j['nodes']:
        if 'translation' in n: n['translation'] = [x * s for x in n['translation']]
        assert 'matrix' not in n and n.get('rotation', [0, 0, 0, 1]) == [0, 0, 0, 1]
    done = set()
    for m in j['meshes']:
        for p in m['primitives']:
            for a in [p['attributes']['POSITION']] + [t['POSITION'] for t in p.get('targets', []) if 'POSITION' in t]:
                if a in done: continue
                done.add(a); g.set_acc(a, (g.acc(a) * s).astype(np.float32))
    for sk in j['skins']:
        a = sk['inverseBindMatrices']
        if a in done: continue
        done.add(a); M = g.acc(a).reshape(-1, 4, 4).copy()  # column-major: translation at [12:15]
        M[:, 3, :3] *= s
        g.set_acc(a, M.reshape(-1, 16).astype(np.float32))
    v = j['extensions']['VRM']
    sa = v['secondaryAnimation']
    for bg in sa['boneGroups']: bg['hitRadius'] *= s
    for cg in sa['colliderGroups']:
        for c in cg['colliders']:
            c['radius'] *= s; c['offset'] = {k: x * s for k, x in c['offset'].items()}
    fp = v['firstPerson']; fp['firstPersonBoneOffset'] = {k: x * s for k, x in fp['firstPersonBoneOffset'].items()}
    for mp in v['materialProperties']:
        # world-space outline widths are in cm in UniVRM MToon
        if mp['floatProperties'].get('_OutlineWidthMode') == 1: mp['floatProperties']['_OutlineWidth'] *= s


# ------------------------------------------------------------------ transplant

def safe_normals(N):
    n = np.linalg.norm(N, axis=1, keepdims=True)
    out = np.where(n > 1e-8, N / np.maximum(n, 1e-8), np.array([0, 1.0, 0]))
    return out.astype(np.float32)


def copy_material(dst, src, mi, prefix, recolor=None, tex_cache=None):
    """copy glTF material + VRM materialProperties (index-aligned) and its textures from src into dst.
    recolor(prop, PIL) -> PIL|None lets the caller recolor main/shade textures on the way."""
    tex_cache = {} if tex_cache is None else tex_cache
    gm = copy.deepcopy(src.j['materials'][mi]); vm = copy.deepcopy(src.j['extensions']['VRM']['materialProperties'][mi])

    def ctex(ti, prop):
        key = (ti, prop if prop in ('_MainTex', '_ShadeTexture') else 'other')
        if key[1] != 'other' and recolor is None: key = (ti, 'other')
        if key not in tex_cache:
            img = src.image(src.tex_image(ti))
            if key[1] != 'other' and recolor is not None:
                r = recolor(prop, img)
                if r is not None: img = r
            tex_cache[key] = dst.add_image(img, prefix + src.j['images'][src.tex_image(ti)].get('name', 'tex'))
        return tex_cache[key]

    for k, ti in vm['textureProperties'].items(): vm['textureProperties'][k] = ctex(ti, k)
    main = vm['textureProperties'].get('_MainTex')
    if 'baseColorTexture' in gm.get('pbrMetallicRoughness', {}): gm['pbrMetallicRoughness']['baseColorTexture']['index'] = main
    if 'normalTexture' in gm: gm['normalTexture']['index'] = vm['textureProperties'].get('_BumpMap', gm['normalTexture']['index'])
    if 'emissiveTexture' in gm: gm['emissiveTexture']['index'] = vm['textureProperties'].get('_EmissionMap', main)
    gm['name'] = vm['name'] = prefix + gm['name']
    dst.j['materials'].append(gm); dst.j['extensions']['VRM']['materialProperties'].append(vm)
    return len(dst.j['materials']) - 1


def transplant(dst, src, src_mesh, prim_ids, fmap, mesh_name, prefix='X_', recolor=None, head='J_Bip_C_Head',
               prim_fmap=None, log=print, copy_chain=None, chain_parents=()):
    """Copy hair-like primitives (skinned to `head` and to their own spring-bone chains) from src into dst.
    fmap(P[n,3], N[n,3]) -> (P', N') maps src rest world space to dst rest world space.
    prim_fmap: optional {prim_id: fn(P,N)->(P,N)} applied after fmap (per-primitive deformation; bones follow
    only the global fmap, so use it for shape tweaks near the scalp, e.g. bang styling).
    copy_chain: optional fn(node_name) -> True for head children whose subtree is copied as hair chains (default: names
    not starting with 'J_'; VRoid 2.x exports name them J_Sec_Hair*, so pass e.g. lambda n: n.startswith('J_Sec_')))."""
    sj = src.j; dj = dst.j
    Ws = src.world_matrices(); Wd = dst.world_matrices()
    smi = src.mesh_index(src_mesh)
    snode = [n for _, n in mesh_nodes(src) if n['mesh'] == smi][0]
    sskin = sj['skins'][snode['skin']]
    prims = [sj['meshes'][smi]['primitives'][i] for i in prim_ids]
    # joints used
    used = set()
    for p in prims:
        P, N, UV, J, W, I = prim_geometry(src, p)
        u = np.unique(I)
        for k in np.unique(J[u][W[u] > 1e-4]): used.add(sskin['joints'][int(k)])
    shead = src.node_index(head); dhead = dst.node_index(head)
    ch = children_map(src)
    # hair chains: subtree of every head child that contains a used joint
    copy_nodes = []
    for c in ch.get(shead, []):
        st = subtree(src, c, ch)
        is_chain = copy_chain(sj['nodes'][c]['name']) if copy_chain else not sj['nodes'][c]['name'].startswith('J_')
        if used & set(st) and is_chain: copy_nodes += st
    # cloth spring chains (skirts, coat tails): J_Sec_ children of the named body joints, parented by name in dst
    for pn in chain_parents:
        pi_ = src.node_index(pn)
        if pi_ is None: continue
        for c in ch.get(pi_, []):
            if not sj['nodes'][c]['name'].startswith('J_Sec_') or dst.node_index(sj['nodes'][c]['name']) is not None: continue
            st = subtree(src, c, ch)
            if used & set(st): copy_nodes += st
    copy_set = set(copy_nodes)
    # map other used joints by name
    name_map = {}
    for u in used:
        if u in copy_set: continue
        nm = sj['nodes'][u]['name']; di = dst.node_index(nm)
        assert di is not None, f'joint {nm} missing in dst'
        name_map[u] = di
    # new nodes
    spos = np.array([Ws[k][:3, 3] for k in copy_nodes]) if copy_nodes else np.zeros((0, 3))
    dpos, _ = fmap(spos, np.zeros_like(spos))
    new_index = {}
    for k, p in zip(copy_nodes, dpos):
        nn = {'name': prefix + sj['nodes'][k]['name'], 'translation': [0, 0, 0]}
        dj['nodes'].append(nn); new_index[k] = len(dj['nodes']) - 1
    wpos = {}
    for k, p in zip(copy_nodes, dpos): wpos[new_index[k]] = p
    wpos[dhead] = Wd[dhead][:3, 3]
    par = {}
    for k in copy_nodes:
        pk = src.parent[k] if hasattr(src, 'parent') else None
        par[k] = pk
    for k in copy_nodes:
        ni = new_index[k]; pk = par[k]
        pi = new_index[pk] if pk in new_index else (dst.node_index(sj['nodes'][pk]['name']) if chain_parents and pk is not None and dst.node_index(sj['nodes'][pk]['name']) is not None else dhead)
        dj['nodes'][ni]['translation'] = [float(x) for x in (wpos[ni] - (wpos[pi] if pi in wpos else Wd[pi][:3, 3]))]
        dj['nodes'][pi].setdefault('children', []).append(ni)
    # skin
    joints = sorted(set(new_index.values()) | set(name_map.values()))
    jidx = {n: i for i, n in enumerate(joints)}
    def dworld(n):
        return wpos[n] if n in wpos else Wd[n][:3, 3]
    ibm = np.zeros((len(joints), 16), np.float32)
    for i, n in enumerate(joints):
        M = np.eye(4); M[:3, 3] = -dworld(n); ibm[i] = M.T.reshape(-1)
    root = dj['skins'][0].get('skeleton')
    dj['skins'].append({'joints': joints, 'inverseBindMatrices': dst.add_acc(ibm, 'MAT4'), **({'skeleton': root} if root is not None else {})})
    skin_i = len(dj['skins']) - 1
    remap_joint = lambda sk_local: jidx[new_index.get(sskin['joints'][sk_local], name_map.get(sskin['joints'][sk_local]))]
    # primitives
    mat_cache, tex_cache = {}, {}
    new_prims = []
    for pid, p in zip(prim_ids, prims):
        P, N, UV, J, W, I = prim_geometry(src, p)
        u = np.unique(I); re = -np.ones(len(P), np.int64); re[u] = np.arange(len(u))
        P2, N2 = fmap(P[u], N[u])
        if prim_fmap and pid in prim_fmap: P2, N2 = prim_fmap[pid](P2, N2)
        Jl = J[u].copy(); Wl = W[u].copy()
        Wl[Wl < 1e-4] = 0
        Jn = np.zeros_like(Jl)
        for a in range(Jl.shape[0]):
            for b in range(4):
                Jn[a, b] = remap_joint(int(Jl[a, b])) if Wl[a, b] > 0 else 0
        Wl /= Wl.sum(1, keepdims=True)
        mi = p['material']
        if mi not in mat_cache: mat_cache[mi] = copy_material(dst, src, mi, prefix, recolor, tex_cache)
        at = {'POSITION': dst.add_acc(P2.astype(np.float32), target=34962, minmax=True),
              'NORMAL': dst.add_acc(safe_normals(N2), target=34962),
              'TEXCOORD_0': dst.add_acc(UV[u].astype(np.float32), target=34962),
              'JOINTS_0': dst.add_acc(Jn.astype(np.uint16), target=34962),
              'WEIGHTS_0': dst.add_acc(Wl.astype(np.float32), target=34962)}
        new_prims.append({'attributes': at, 'indices': dst.add_acc(re[I].reshape(-1).astype(np.uint32), target=34963), 'material': mat_cache[mi], 'mode': 4})
    dj['meshes'].append({'name': mesh_name, 'primitives': new_prims})
    dj['nodes'].append({'name': mesh_name, 'mesh': len(dj['meshes']) - 1, 'skin': skin_i})
    dj['scenes'][0]['nodes'].append(len(dj['nodes']) - 1)
    dj['extensions']['VRM']['firstPerson']['meshAnnotations'].append({'mesh': len(dj['meshes']) - 1, 'firstPersonFlag': 'Auto'})
    # spring groups
    ssa = sj['extensions']['VRM']['secondaryAnimation']; dsa = dj['extensions']['VRM']['secondaryAnimation']
    cg_map = {}
    for ci, cg in enumerate(ssa['colliderGroups']):
        nm = sj['nodes'][cg['node']]['name']
        for di, dcg in enumerate(dsa['colliderGroups']):
            if dj['nodes'][dcg['node']]['name'] == nm: cg_map[ci] = di
    added = 0
    for bg in ssa['boneGroups']:
        bones = [b for b in bg['bones'] if b in copy_set]
        if not bones: continue
        nb = copy.deepcopy(bg); nb['bones'] = [new_index[b] for b in bones]
        nb['colliderGroups'] = sorted({cg_map[c] for c in bg['colliderGroups'] if c in cg_map})
        dsa['boneGroups'].append(nb); added += 1
    log(f'  transplanted {len(prims)} prims, {len(copy_nodes)} bones, {added} spring groups -> {mesh_name}')
    return {'mesh': len(dj['meshes']) - 1, 'nodes': new_index, 'materials': mat_cache}
