#!/usr/bin/env python3
"""STEM POP male wardrobe: HAEON and YUL in preset outfits (stage / academy / casual).

  .venv/bin/python tools/idolforge/wardrobe_men.py [--only haeon|yul] [--outfit stage|academy|casual]

Like tools/idolforge/wardrobe.py (female members), every outfit starts from a stock VRoid outfit designed by
VRoid artists, and the idol's identity (face with all expression morphs, eye/brow textures, hair) is
head-swapped onto the donor. VRoid male avatars share face topology and body topology/skeleton, so face.js
and the choreography work unchanged.

  stage    "embroidered stage blouson": the HairSample_Male hoodie without its hood, redesigned as a satin
           blouson jacket (per-member brocade/damask, contrast placket with buttons, embroidery, trims, sparkle;
           the artist-drawn fold shading of the original texture is kept), the Base_Male uniform shirt collar
           and tie transplanted under it, tailored trousers with a side stripe, leather shoes, jewellery.
  academy  Base_Male school uniform (shirt, sweater vest, tie, slacks) in the member's colourway.
  casual   HairSample_Male hoodie + slacks in the member's colourway, a simple necklace.

Coverage is modest by construction (long sleeves/trousers, closed necklines). Males get no safety shorts.
Outputs: assets/characters/<id>/outfits/<outfit>.vrm (gitignored, deterministic; listed in assets/cast.json).
"""
import sys, os, argparse, copy
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import GLB, prim_geometry
import ops
import garments
import groom
import face_sculpt
import men
import stage
import wardrobe

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
A = lambda p: os.path.join(ROOT, p)
HOODIE = 'assets/sources/hairsample_male.vrm'          # VRoid HairSample_Male (CC0): hoodie + slacks + shoes
UNIFORM = 'assets/characters/kai/model.vrm'             # VRoid Base_Male (CC0): shirt, vest, tie, slacks, loafers

OUTFITS = {
    'stage': dict(donor=HOODIE, label='Embroidered stage blouson',
                  mood='performance: choruses, dance breaks, concert sets'),
    'academy': dict(donor=UNIFORM, label='Academy uniform',
                    mood='neat, student-like, presentable: teaching / board / explanation shots'),
    'casual': dict(donor=HOODIE, label='Casual hoodie',
                   mood='relaxed narrative scenes, behind-the-scenes, walking and talking'),
}

# per member, per outfit. Colours are design choices from the owner's brief (docs/CHARACTERS.md).
LOOKS = {
    'haeon': dict(
        identity='assets/characters/haeon/identity_base.vrm', hair=['Hair001.baked', 'Groom'], scalp='#0d0d10',
        stage=dict(base='#bcd2ee', damask='#a6c0e4', placket='#1d2a4f', trim='#e9ecf2', thread='#f4f1e8',
                   gem='#2f5ea8', buttons='#dfe4ec', cuff='#1d2a4f', sparkle='#7f9cc8',
                   collar='#f7f8fb', tie='#2f5ea8', tie_pattern='#c9d0dc',
                   trousers='#1b2340', stripe='#c9d0dc', shoes=[(0, '#0c0d12'), (0.6, '#1b1d26'), (1, '#4a4f60')],
                   metal='#d9dde6', pendant='#2f5ea8'),
        academy=dict(vest=[(0, '#0d1428'), (0.55, '#1a2748'), (1, '#3a4c7a')], tie=[(0, '#163a78'), (0.6, '#2f5ea8'), (1, '#9ab8ee')],
                     slacks=[(0, '#0c0f18'), (0.6, '#1a1f2e'), (1, '#3c4356')]),
        casual=dict(hoodie=[(0, '#7f93b8'), (0.5, '#b8c8e6'), (0.85, '#dfe8f8'), (1, '#f4f8ff')],
                    slacks=[(0, '#20283a'), (0.6, '#39445e'), (1, '#6a7894')], metal='#d9dde6', pendant='#2f5ea8'),
    ),
    'yul': dict(
        identity='assets/characters/yul/identity_base.vrm', hair=['Hair001.baked', 'Groom'], scalp='#c99a48',
        stage=dict(base='#6e1730', damask='#8e2742', placket='#121014', trim='#e2c37c', thread='#e2c37c',
                   gem='#1f8a5c', buttons='#e8cf8e', cuff='#121014', sparkle='#8a6a3a',
                   collar='#141216', tie='#4a2a6e', tie_pattern='#e2c37c',
                   trousers='#111014', stripe='#e2c37c', shoes=[(0, '#070607'), (0.6, '#141215'), (1, '#4c4650')],
                   metal='#e6c77e', pendant='#1f8a5c', chains=True),
        academy=dict(vest=[(0, '#2a0812'), (0.55, '#5a1428'), (1, '#8e3a52')], tie=[(0, '#6a5420'), (0.6, '#c9a85a'), (1, '#f3e2b0')],
                     slacks=[(0, '#0e0c0e'), (0.6, '#1e1a1e'), (1, '#4a424a')]),
        casual=dict(hoodie=[(0, '#1a1418'), (0.5, '#2c2328'), (0.85, '#4a3c42'), (1, '#6a5a60')],
                    slacks=[(0, '#3a3024'), (0.6, '#6a5a44'), (1, '#a8957a')], metal='#e6c77e', pendant='#1f8a5c'),
    ),
}


# ------------------------------------------------------------------ identity transfer

def swap_hair_male(g, src, meshes):
    """drop the donor's hair (meshes + VRoid scalp shell) and transplant the identity's hair meshes"""
    if g.mesh_index('Hair001.baked') is not None: ops.remove_prims(g, 'Hair001.baked', lambda i, p, m: True)
    ops.remove_prims(g, 'Body.baked', lambda i, p, m: 'HairBack' in m)
    Hs, Hd = wardrobe.head_pos(src), wardrobe.head_pos(g)
    for k, name in enumerate(meshes):
        if src.mesh_index(name) is None: continue
        n = len(src.j['meshes'][src.mesh_index(name)]['primitives'])
        if n == 0: continue
        ops.transplant(g, src, name, list(range(n)), lambda P, N: (P - Hs + Hd, N), f'ID_{name}', prefix=f'ID{k}_')


def mat_with(g, key):
    return [i for i, m in enumerate(g.j['materials']) if key in m['name'] and not m['name'].startswith('ID')]


def prim_of(g, key, mesh='Body.baked'):
    return [p for p in g.j['meshes'][g.mesh_index(mesh)]['primitives'] if key in g.j['materials'][p['material']]['name']]


def gradient_cloth(g, key, stops, gamma=1.0):
    """recolour a stock cloth texture by luminance (keeps every fold, seam and knit detail)"""
    for mi in mat_with(g, key):
        ops.recolor_texture_of(g, mi, '_MainTex', lambda im: ops.gradient_map(im, stops, gamma))
        vm = g.j['extensions']['VRM']['materialProperties'][mi]
        if '_ShadeTexture' in vm['textureProperties']:
            vm['textureProperties']['_ShadeTexture'] = vm['textureProperties']['_MainTex']
        ops.set_mtoon(g, mi, color='#ffffff', shade='#c8c8d4')


# ------------------------------------------------------------------ stage blouson

def uv_islands(I, n):
    """connected components over shared vertex indices (UV seams split islands)"""
    par = np.arange(n)
    def find(a):
        while par[a] != a:
            par[a] = par[par[a]]; a = par[a]
        return a
    for a, b, c in I:
        for x, y in ((a, b), (b, c)):
            rx, ry = find(x), find(y)
            if rx != ry: par[rx] = ry
    return np.array([find(i) for i in range(n)])


def drop_hood(g, collar_h=0.0):
    """remove the hood and its drawstrings: the UV islands whose vertices are (on average) hood-weighted"""
    B = garments.Body(g)
    hood = np.array([('Hood' in n) for n in B.jn])
    for p in prim_of(g, 'Tops'):
        I = g.acc(p['indices']).reshape(-1, 3)
        J = g.acc(p['attributes']['JOINTS_0']); W = g.acc(p['attributes']['WEIGHTS_0'])
        wh = (W * hood[J]).sum(1)
        comp = uv_islands(I, len(J)); tc = comp[I[:, 0]]
        P = g.acc(p['attributes']['POSITION'])
        neck = g.world_matrices()[g.node_index('J_Bip_C_Neck')][1, 3]
        drop = np.zeros(len(I), bool)
        for c in np.unique(tc):
            v = np.unique(I[tc == c])
            if wh[v].mean() < 0.1: continue
            if len(v) < 60: drop |= tc == c                          # drawstrings: whole islands
            else: drop |= (tc == c) & (P[I][:, :, 1].max(1) > neck + collar_h)   # hood: keep its base ring as a collar
        p['indices'] = g.add_acc(I[~drop].reshape(-1).astype(np.uint32), target=34963)
        print(f'  hood + drawstrings removed: {int(drop.sum())} of {len(I)} triangles')
    sa = g.j['extensions']['VRM']['secondaryAnimation']
    sa['boneGroups'] = [b for b in sa['boneGroups'] if not any('Hood' in g.j['nodes'][x]['name'] for x in b['bones'])]


def blouson_texture(g, st, s):
    """redesign the hoodie texture as an embroidered satin blouson. Colour is a function of the rest-pose 3D
    position (placket, buttons, embroidery, trims), multiplied by the original texture's shading so the
    artist-drawn folds and seams stay."""
    p = prim_of(g, 'Tops')[0]
    P, N, UV, J, W, _ = prim_geometry(g, p)
    I = np.concatenate([g.acc(q['indices']).astype(np.int64).reshape(-1, 3) for q in prim_of(g, 'Tops')])
    mi = p['material']
    tp = g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']
    orig = np.asarray(g.image(g.tex_image(tp['_MainTex'])).convert('RGBA')).astype(float) / 255
    size = orig.shape[0]
    lum = ops.luminance(orig)
    med = np.median(lum[orig[..., 3] > 0.5])
    u = np.unique(I); Pu = P[u]
    torso = np.abs(Pu[:, 0]) < 0.2 * s
    hem = Pu[torso, 1].min(); neck = Pu[torso, 1].max()
    wrist = np.abs(Pu[:, 0]).max()
    C = garments.C

    def fn(tx):
        q, n = tx['p'], tx['n']
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        ax = np.abs(x)
        arm = ax > 0.2 * s
        front = (n[:, 2] < -0.2) & ~arm
        col = np.tile(C(st['base']), (len(q), 1))
        # damask: tone-on-tone flowers + lattice in body space
        pu, pv = stage.planar(q / s, n)
        petal, centre = stage.flower5(pu, pv, 0.036, 0.011)
        lat = stage.diamond_lattice(pu, pv, 0.036, 0.0016)
        dm = np.clip(petal * 0.8 + lat * 0.7, 0, 1)
        col = garments.mix(col, np.tile(C(st['damask']), (len(q), 1)), dm * 0.7)
        # embroidery on the shoulders / upper chest and back yoke (fades out downward)
        yoke = np.clip((y - (neck - 0.13 * s)) / (0.03 * s), 0, 1) * ~arm
        e1 = stage.diamond_lattice(pu, pv, 0.028, 0.0018)
        st4 = stage.star4(pu, pv, 0.028, 0.006)
        emb = np.clip(e1 + st4, 0, 1) * yoke
        col = garments.mix(col, np.tile(C(st['thread']), (len(q), 1)), emb)
        # shoulder line trim
        col = garments.mix(col, np.tile(C(st['trim']), (len(q), 1)), garments.band(y, neck - 0.135 * s, 0.003 * s, 0.001) * ~arm)
        # sleeve embroidery band above the cuff, cuffs and hem in the contrast colour with a metallic edge
        cuff = ax > wrist - 0.075 * s
        cband = garments.band(ax, wrist - 0.1 * s, 0.012 * s, 0.002) * arm
        col = garments.mix(col, np.tile(C(st['thread']), (len(q), 1)), cband * np.clip(st4 * 0 + stage.diamond_lattice(pu, pv, 0.02, 0.003) + 0.35, 0, 1))
        col = np.where(cuff[:, None], np.tile(C(st['cuff']), (len(q), 1)), col)
        col = garments.mix(col, np.tile(C(st['trim']), (len(q), 1)), garments.band(ax, wrist - 0.075 * s, 0.0025 * s, 0.001) * arm)
        hemz = (y < hem + 0.055 * s) & ~arm
        col = np.where(hemz[:, None], np.tile(C(st['cuff']), (len(q), 1)), col)
        col = garments.mix(col, np.tile(C(st['trim']), (len(q), 1)), garments.band(y, hem + 0.055 * s, 0.0025 * s, 0.001) * ~arm)
        # centre-front placket with metallic edges and buttons
        pw = 0.02 * s
        plk = front & (ax < pw)
        col = np.where(plk[:, None], np.tile(C(st['placket']), (len(q), 1)), col)
        col = garments.mix(col, np.tile(C(st['trim']), (len(q), 1)), garments.band(ax, pw, 0.0022 * s, 0.0008) * front)
        for by in np.linspace(neck - 0.06 * s, hem + 0.1 * s, 5):
            d = np.hypot(x, (y - by)) / s
            b = np.clip((0.0075 - d) / 0.0012, 0, 1) * front
            ring = np.clip((0.0012 - np.abs(d - 0.0058)) / 0.0006, 0, 1) * front
            col = garments.mix(col, np.tile(C(st['buttons']), (len(q), 1)), b)
            col = garments.mix(col, np.tile(C(st['gem']), (len(q), 1)), np.clip((0.0035 - d) / 0.001, 0, 1) * front * 0.9)
            col = garments.mix(col, col * 0.6, ring * 0.5)
        # pocket welts painted as slim trims (replace the kangaroo-pocket fold reading)
        for sd in (-1, 1):
            pk = front & (np.abs(x - sd * 0.085 * s) < 0.035 * s) & (np.abs(y - (hem + 0.12 * s)) < 0.0035 * s)
            col = np.where(pk[:, None], np.tile(C(st['trim']), (len(q), 1)), col)
        return np.concatenate([col, np.ones((len(q), 1))], 1)

    design = garments.bake(UV, I, {'p': P, 'n': N}, fn, size=size, dilate=6)
    d = np.asarray(design).astype(float) / 255
    shade = np.clip(lum / max(med, 1e-3), 0.55, 1.15)[..., None]
    out = np.concatenate([np.clip(d[..., :3] * shade, 0, 1), orig[..., 3:4]], -1)
    img = Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA')
    ti = g.add_image(img, 'STAGE_blouson')
    vm = g.j['extensions']['VRM']['materialProperties'][mi]
    vm['textureProperties']['_MainTex'] = ti; vm['textureProperties']['_ShadeTexture'] = ti
    g.j['materials'][mi]['pbrMetallicRoughness']['baseColorTexture'] = {'index': ti, 'texCoord': 0}
    ops.set_mtoon(g, mi, color='#ffffff', shade='#c9c6d6')
    g.j['materials'][mi]['name'] = vm['name'] = 'STAGE_Blouson_CLOTH'
    return mi


def copy_cloth_parts(g, src, key, tri_keep, name, recolor=None):
    """copy triangles of a cloth primitive of src (same VRoid male skeleton) into g's body mesh"""
    Bd = garments.Body(g); Bs = garments.Body(src)
    out = []
    for p in prim_of(src, key):
        P, N, UV, J, W, _ = prim_geometry(src, p)
        I = src.acc(p['indices']).astype(np.int64).reshape(-1, 3)
        keep = tri_keep(P, UV, I)
        if not keep.any(): continue
        I = I[keep]; u = np.unique(I); re = -np.ones(len(P), np.int64); re[u] = np.arange(len(u))
        Jn = np.zeros((len(u), 4), np.int64)
        for a in range(4):
            Jn[:, a] = [Bd.joint_index(Bs.jn[j]) for j in J[u, a]]
        mi = ops.copy_material(g, src, p['material'], name + '_', recolor=recolor)
        garments.add_body_prim(Bd, P[u], N[u], UV[u], Jn, W[u], re[I], mi)
        out.append(mi)
    return out


def shirt_collar_and_tie(g, st, s):
    """the Base_Male uniform's shirt collar (+ the top of its placket) and its tie, under the blouson"""
    src = GLB(A(UNIFORM)); ops.scale_model(src, s)
    neck = src.world_matrices()[src.node_index('J_Bip_C_Neck')][1, 3]
    tp = src.j['extensions']['VRM']['materialProperties'][prim_of(src, 'Tops')[0]['material']]['textureProperties']
    tex = np.asarray(src.image(src.tex_image(tp['_MainTex'])).convert('RGB')).astype(float) / 255

    def shirt_top(P, UV, I):
        c = UV[I].mean(1); H, W = tex.shape[:2]
        px = tex[np.clip((c[:, 1] * H).astype(int), 0, H - 1), np.clip((c[:, 0] * W).astype(int), 0, W - 1)]
        light = px.mean(1) > 0.55                               # white shirt, not the navy vest
        T = P[I]
        collar = light & (T[:, :, 1].min(1) > neck - 0.07 * s) & (np.abs(T[:, :, 0]).max(1) < 0.085 * s)
        return collar

    def rc(hexcol):
        # multiply: the member colour times the cloth's own shading (keeps folds; works for white shirts too)
        def f(prop, im):
            if prop not in ('_MainTex', '_ShadeTexture'): return None
            a = np.asarray(im.convert('RGBA')).astype(float) / 255
            L = ops.luminance(a); L = np.clip(L / max(np.percentile(L, 99), 1e-3), 0, 1) ** 1.2
            c = np.array(garments.C(hexcol))
            lift = 0.18 if c.mean() < 0.25 else 0.0              # very dark colours keep a visible sheen
            rgb = np.clip(c[None, None, :] * L[..., None] + lift * L[..., None] ** 6, 0, 1)
            return Image.fromarray((np.concatenate([rgb, a[..., 3:]], -1) * 255 + 0.5).astype(np.uint8), 'RGBA')
        return f
    copy_cloth_parts(g, src, 'Tops', shirt_top, 'STAGE_Collar', recolor=rc(st['collar']))
    copy_cloth_parts(g, src, 'Accessory_Tie', lambda P, UV, I: np.ones(len(I), bool), 'STAGE_Tie', recolor=rc(st['tie']))


def garments_hex_dark(h, k=0.45):
    c = np.array(garments.C(h)) * k
    return '#%02x%02x%02x' % tuple(int(v * 255) for v in c)


def trouser_stripe(g, st, s):
    """tailored trousers: member colour + a slim metallic side stripe (subtle sparkle comes from add_sparkle)"""
    p = prim_of(g, 'Bottoms')[0]
    P, N, UV, J, W, _ = prim_geometry(g, p)
    I = g.acc(p['indices']).astype(np.int64).reshape(-1, 3)
    mi = p['material']
    tp = g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']
    orig = np.asarray(g.image(g.tex_image(tp['_MainTex'])).convert('RGBA')).astype(float) / 255
    lum = ops.luminance(orig); med = np.median(lum[orig[..., 3] > 0.5])
    C = garments.C
    hips = g.world_matrices()[g.node_index('J_Bip_L_UpperLeg')][:3, 3]
    knee = g.world_matrices()[g.node_index('J_Bip_L_LowerLeg')][:3, 3]

    def fn(tx):
        q, n = tx['p'], tx['n']
        col = np.tile(C(st['trousers']), (len(q), 1))
        out = np.abs(q[:, 0]) - (np.abs(hips[0]) + (np.abs(knee[0]) - np.abs(hips[0])) * np.clip((hips[1] - q[:, 1]) / (hips[1] - knee[1]), 0, 1.6))
        side = (np.abs(n[:, 0]) > 0.75) & (out > 0)
        stripe = garments.band(q[:, 2] - 0.006 * s, 0.0, 0.0035 * s, 0.0008) * side * (q[:, 1] < hips[1] + 0.05 * s)
        col = garments.mix(col, np.tile(C(st['stripe']), (len(q), 1)), stripe)
        return np.concatenate([col, np.ones((len(q), 1))], 1)

    design = np.asarray(garments.bake(UV, I, {'p': P, 'n': N}, fn, size=orig.shape[0], dilate=6)).astype(float) / 255
    shade = np.clip(lum / max(med, 1e-3), 0.55, 1.25)[..., None]
    out = np.concatenate([np.clip(design[..., :3] * shade, 0, 1), orig[..., 3:4]], -1)
    ti = g.add_image(Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA'), 'STAGE_trousers')
    vm = g.j['extensions']['VRM']['materialProperties'][mi]
    vm['textureProperties']['_MainTex'] = ti; vm['textureProperties']['_ShadeTexture'] = ti
    g.j['materials'][mi]['pbrMetallicRoughness']['baseColorTexture'] = {'index': ti, 'texCoord': 0}
    ops.set_mtoon(g, mi, color='#ffffff', shade='#c4c4d0')


def stage_sheen(g, tint):
    """satin sheen on the stage cloth (soft additive matcap, no hot spots) + fine sequin glints on the blouson
    only; trousers/shoes get the satin sheen alone"""
    satin = g.add_image(stage.matcap('satin', tint=tint, strength=0.55), 'STAGE_satin_matcap')
    seq = g.add_image(stage.sequin_normal_map(W=1024, cell=7, tilt=0.3, seed=11), 'STAGE_sequins')
    for mi, m in enumerate(g.j['materials']):
        nm = m['name']
        if 'CLOTH' not in nm or nm.startswith('ID'): continue
        vm = g.j['extensions']['VRM']['materialProperties'][mi]
        vm['textureProperties']['_SphereAdd'] = satin
        if 'Blouson' in nm:
            vm['textureProperties']['_BumpMap'] = seq
            vm.setdefault('keywordMap', {})['_NORMALMAP'] = True
            vm.setdefault('floatProperties', {})['_BumpScale'] = 0.35
            m['normalTexture'] = {'index': seq, 'texCoord': 0}


# ------------------------------------------------------------------ jewellery (rigid on bones; tiny, no springs)

def _metal_tex(hexcol, gem=None, S=64):
    v = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    img = np.tile(garments.C(hexcol), (S, S, 1)) * (0.7 + 0.5 * np.exp(-((((v * 2) % 1) - 0.3) / 0.15) ** 2))[..., None]
    if gem: img[v > 0.5] = garments.C(gem) * (0.8 + 0.4 * np.exp(-(((v[v > 0.5] - 0.5) * 2 - 0.3) / 0.2) ** 2))[:, None]
    return garments._img(img)


def jewel(g, bone, parts, name, metal, gem=None, tmpl=None):
    """parts: list of (P, UV, I) in rest world space; UV v<0.5 = metal, v>=0.5 = gem"""
    Ps, UVs, Is, base = [], [], [], 0
    for P, UV, I in parts:
        Ps.append(P); UVs.append(UV); Is.append(I + base); base += len(P)
    tmpl = tmpl or mat_with(g, 'Body_00_SKIN') and g.j['materials'][mat_with(g, 'Body_00_SKIN')[0]]['name']
    garments._rigid_on_bone(g, np.concatenate(Ps), np.concatenate(UVs), np.concatenate(Is), _metal_tex(metal, gem), name, tmpl, bone, rim='#ffffff')
    mi = g.mat_index(name)
    g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']['_SphereAdd'] = g.add_image(stage.matcap('silver', tint=metal, strength=0.8), name + '_cap')


def torus(center, axis, R, r, gem=False, nu=28, nv=8):
    P, UV, I = garments.torus_mesh(center, axis, R, r, nu, nv)
    return P, UV * [1, 0.5] + ([0, 0.5] if gem else [0, 0]), I


def sphere(center, r, gem=True):
    P, UV, I = garments.sphere_mesh(center, r)
    return P, UV * [1, 0.5] + ([0, 0.5] if gem else [0, 0]), I


def bones(g, *names):
    W = g.world_matrices(); return [W[g.node_index(n)][:3, 3].copy() for n in names]


def neck_chain(g, st, s, strands=1):
    """delicate chain(s) around the base of the neck, resting on the collar line, with a small pendant"""
    neck, uc = bones(g, 'J_Bip_C_Neck', 'J_Bip_C_UpperChest')
    parts = []
    for k in range(strands):
        nu = 48; t = np.linspace(0, 2 * np.pi, nu + 1)
        Rx, Rz = (0.062 + 0.012 * k) * s, (0.058 + 0.01 * k) * s
        drop = (0.03 + 0.03 * k) * s
        c = neck + np.array([0, -0.02 * s, 0.006 * s])
        path = np.stack([np.sin(t) * Rx, -drop * np.clip(-np.cos(t), 0, 1) ** 1.5, -np.cos(t) * Rz], 1) + c
        P, UV, I = tube(path, 0.0013 * s)
        parts.append((P, UV, I))
        if k == 0:
            tip = path[nu // 2]
            parts.append(sphere(tip + np.array([0, -0.006 * s, -0.003 * s]), 0.0045 * s))
    jewel(g, 'J_Bip_C_UpperChest', parts, 'JEWEL_Necklace', st['metal'], st.get('pendant'))


def tube(path, r, nv=6):
    n = len(path); T = np.gradient(path, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    a0 = np.cross(T, [0, 1.0, 0]); bad = np.linalg.norm(a0, axis=1) < 1e-3; a0[bad] = np.cross(T[bad], [1.0, 0, 0])
    a0 /= np.linalg.norm(a0, axis=1, keepdims=True); a1 = np.cross(T, a0)
    P, UV = [], []
    for i in range(n):
        for k in range(nv + 1):
            ang = 2 * np.pi * k / nv
            P.append(path[i] + r * (np.cos(ang) * a0[i] + np.sin(ang) * a1[i])); UV.append([i / (n - 1), 0.25 + 0.2 * k / nv])
    I = []
    for i in range(n - 1):
        for k in range(nv):
            a = i * (nv + 1) + k; b = a + nv + 1
            I += [[a, b, a + 1], [a + 1, b, b + 1]]
    return np.array(P), np.array(UV), np.array(I)


def bracelets_and_rings(g, st, s, layered=False):
    for sd in ('L', 'R'):
        hand, lower, idx1, ring1 = bones(g, f'J_Bip_{sd}_Hand', f'J_Bip_{sd}_LowerArm', f'J_Bip_{sd}_Index1', f'J_Bip_{sd}_Ring1')
        ax = hand - lower; ax /= np.linalg.norm(ax)
        parts = [torus(hand - ax * 0.012 * s, ax, 0.032 * s, 0.0022 * s)]
        if layered: parts += [torus(hand - ax * 0.022 * s, ax, 0.033 * s, 0.0016 * s), torus(hand - ax * 0.005 * s, ax, 0.031 * s, 0.0014 * s, gem=True)]
        jewel(g, f'J_Bip_{sd}_Hand', parts, f'JEWEL_Bracelet_{sd}', st['metal'], st.get('gem'))
        # rings: index finger (and ring finger for YUL) on the proximal phalanx
        fingers = [('Index', idx1)] + ([('Ring', ring1)] if layered else [])
        for fname, b in fingers:
            b2 = bones(g, f'J_Bip_{sd}_{fname}2')[0]
            fax = b2 - b; L = np.linalg.norm(fax); fax /= L
            jewel(g, f'J_Bip_{sd}_{fname}1', [torus(b + fax * 0.45 * L, fax, 0.0085 * s, 0.0014 * s)], f'JEWEL_Ring_{sd}_{fname}', st['metal'])


def earrings_m(g, st, s, hoop=False):
    lobes = garments.ear_lobes(g)
    parts = []
    for sd, lo in lobes.items():
        sg = -1 if sd == 'L' else 1
        if hoop:
            R = 0.0055 * s
            parts.append(torus(lo + np.array([sg * 0.0015, -R + 0.001, 0.0015]), np.array([1.0, 0, 0]), R, 0.0011 * s))
            parts.append(sphere(lo + np.array([sg * 0.0015, -2 * R + 0.001, 0.0015]), 0.0018 * s))
        else:
            parts.append(sphere(lo + np.array([sg * 0.002, 0.001, 0.0015]), 0.0022 * s))
    jewel(g, 'J_Bip_C_Head', parts, 'JEWEL_Earrings', st['metal'], st.get('pendant') or st.get('gem'))


def chest_chains(g, st, s):
    """YUL: two draped gold chains across the blouson front (shoulder-pin to shoulder-pin) with gem pins"""
    uc, neck = bones(g, 'J_Bip_C_UpperChest', 'J_Bip_C_Neck')
    tops = prim_of(g, 'Tops')[0]
    P, *_ = prim_geometry(g, tops); u = np.unique(g.acc(tops['indices'])); Pt = P[u]
    parts = []
    def front_z(x, y):
        m = (np.abs(Pt[:, 0] - x) < 0.012 * s) & (np.abs(Pt[:, 1] - y) < 0.012 * s) & (Pt[:, 2] < uc[2])
        return Pt[m, 2].min() if m.any() else uc[2] - 0.12 * s
    for k, (sag, yoff) in enumerate([(0.05, 0.0), (0.085, -0.01)]):
        n = 40; t = np.linspace(-1, 1, n)
        x = t * 0.105 * s; y = neck[1] - (0.075 + yoff) * s - sag * s * (1 - t ** 2)
        z = np.array([front_z(xx, yy) for xx, yy in zip(x, y)]) - 0.006 * s
        P_, UV_, I_ = tube(np.stack([x, y, z], 1), 0.0016 * s)
        parts.append((P_, UV_, I_))
    for sd in (-1, 1):
        x = sd * 0.105 * s; y = neck[1] - 0.075 * s
        parts.append(sphere(np.array([x, y, front_z(x, y) - 0.007 * s]), 0.0065 * s))
    jewel(g, 'J_Bip_C_UpperChest', parts, 'JEWEL_ChestChains', st['metal'], st['gem'])


# ------------------------------------------------------------------ build

def build(cid, outfit):
    look, of = LOOKS[cid], OUTFITS[outfit]
    st = look[outfit]
    print(f'{cid.upper()} in {outfit} <- donor {of["donor"]}')
    g = GLB(A(of['donor']))
    src = GLB(A(look['identity']))
    s = wardrobe.head_pos(src)[1] / wardrobe.head_pos(g)[1]
    ops.scale_model(g, s); print(f'  donor scaled x{s:.3f}')
    R = men.IDOLS[cid].get('face') or {}                   # body skin gets the idol's own undertone recipe (same tint as his face)
    if R.get('skin_gain'): face_sculpt.Face(g).skin_tone(R['skin_gain'], R.get('skin_sat', 1.0))
    wardrobe.swap_face(g, src)
    swap_hair_male(g, src, look['hair'])
    groom.paint_scalp(g, groom.Head(g), look['scalp'])
    if outfit == 'stage':
        drop_hood(g, st.get("collar_h", 0.03) * s)
        blouson_texture(g, st, s)
        shirt_collar_and_tie(g, st, s)
        trouser_stripe(g, st, s)
        gradient_cloth(g, 'Shoes', st['shoes'])
        stage_sheen(g, st['sparkle'])
        neck_chain(g, st, s, strands=2 if st.get('chains') else 1)
        bracelets_and_rings(g, st, s, layered=bool(st.get('chains')))
        earrings_m(g, st, s, hoop=bool(st.get('chains')))
        if st.get('chains'): chest_chains(g, st, s)
    elif outfit == 'academy':
        recolor_uniform(g, st)
    elif outfit == 'casual':
        gradient_cloth(g, 'Tops', st['hoodie'])
        gradient_cloth(g, 'Bottoms', st['slacks'])
        neck_chain(g, st, s)
    g.j['extensions']['VRM']['meta']['title'] = f'{cid.upper()} / {of["label"]} (STEM POP)'
    ops.prune_spring_groups(g)
    out = A(f'assets/characters/{cid}/outfits/{outfit}.vrm')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    g.save(out); print('  wrote', os.path.relpath(out, ROOT), f'{os.path.getsize(out) / 1e6:.1f} MB')
    return out


def recolor_uniform(g, st):
    """Base_Male uniform: white shirt kept, navy vest -> member vest colour, orange tie -> member tie colour"""
    for mi in mat_with(g, 'Tops'):
        def fn(im):
            a = np.asarray(im.convert('RGBA')).astype(float) / 255
            rgb = a[..., :3]; L = ops.luminance(a)
            H = a.shape[0]; rows = np.arange(H)[:, None] / H
            vest = (rows > 0.355) & (L < 0.5)                                 # knit vest: lower UV block, not the white placket
            t = np.clip(L / max(np.percentile(L[vest], 99), 1e-3), 0, 1)
            stops = st['vest']; ts = np.array([q[0] for q in stops]); cs = np.array([garments.C(q[1]) for q in stops])
            mapped = np.stack([np.interp(t, ts, cs[:, c]) for c in range(3)], -1)
            out = np.where(vest[..., None], mapped, rgb)
            return Image.fromarray((np.concatenate([out, a[..., 3:]], -1) * 255 + 0.5).astype(np.uint8), 'RGBA')
        ops.recolor_texture_of(g, mi, '_MainTex', fn)
        vm = g.j['extensions']['VRM']['materialProperties'][mi]
        if '_ShadeTexture' in vm['textureProperties']: vm['textureProperties']['_ShadeTexture'] = vm['textureProperties']['_MainTex']
    gradient_cloth(g, 'Accessory_Tie', st['tie'])
    gradient_cloth(g, 'Bottoms', st['slacks'])


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only'); ap.add_argument('--outfit')
    a = ap.parse_args()
    for cid in LOOKS:
        if a.only and cid != a.only: continue
        for outfit in OUTFITS:
            if a.outfit and outfit != a.outfit: continue
            build(cid, outfit)
