#!/usr/bin/env python3
"""STEM POP wardrobe v2: coordinated fashion collections for SEOL, BOMI, HAEON and YUL.

  .venv/bin/python tools/idolforge/wardrobe_v2.py --collection soft_romance [--only seol] [--prefinal-only]

Pipeline per (member, collection), deterministic:
  1. donor body + professional garments (licensed VRoid samples, assets/manifest.tsv) scaled to the idol's height;
  2. the idol's pre-final identity (assets/characters/<id>/identity_base.vrm) head-swapped in (wardrobe.py /
     wardrobe_men.py functions: face with every expression morph, hair, skin tone);
  3. garments: donor pieces kept/recoloured, pieces moved between donors by transfer.py (bone-relative, keeps
     the artist's volume and folds), new pieces from couture.py (skirts with fold geometry, knit design);
  4. accessories as separate bone-rigid meshes named ACC_<slot>_* (runtime-selectable, see the catalog);
  5. written PRE-FINAL to work/wardrobe_v2/prefinal/<id>/<outfit>.vrm, then the member's approved final look
     (face/eyes/makeup/hair recipe) is applied by IDENTITY below -> assets/characters/<id>/outfits/<outfit>.vrm.
Clothing never depends on the final identity: a new approved identity (e.g. the HAEON redesign) only needs its
recipe in IDENTITY and `--refinalize`, which re-applies it to the kept pre-final files without rebuilding clothes.

Catalog: assets/wardrobe_catalog.json (compact; what directors/agents read). Collections: COLLECTIONS below.
"""
import sys, os, argparse, json, hashlib, copy, time
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import GLB, prim_geometry
import ops, garments, groom, face_sculpt, men, stage
import wardrobe, wardrobe_men
import transfer, couture

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
A = lambda p: os.path.join(ROOT, p)
PREFINAL = 'work/wardrobe_v2/prefinal'

SHINO = 'assets/characters/shino/model.vrm'             # VRoid Sendagaya Shino (VRoid Hub license): shirt, loafers, bow
HOODIE = 'assets/sources/hairsample_male.vrm'           # VRoid HairSample_Male (CC0): hoodie (knit base), slacks, shoes
UNIFORM = 'assets/characters/kai/model.vrm'             # VRoid Base_Male (CC0): shirt collar, tie, slacks, loafers

# ------------------------------------------------------------------ identities (final look adapters)
IDENTITY = {
    'seol': dict(base='assets/characters/seol/identity_base.vrm', hair=['Hair001.baked', 'Ponytail', 'SEOL_EarHoops'],
                 final='group_refine:seol_L024g', version='seol-final-2026-12-09 (HairSet 024, green jewel eyes)'),
    'bomi': dict(base='assets/characters/bomi/identity_base.vrm', hair=['Bob'],
                 final='bomi_hair:V4+HairSet023', version='bomi-final-2026-12-08 (V4 face, HairSet 023)'),
    'haeon': dict(base='assets/characters/haeon/identity_base.vrm', hair=['Hair001.baked', 'Groom'], scalp='#0d0d10',
                  final='group_refine:haeon_final', version='haeon-final-2026-12-09 (HairSet 020); redesign v2 pending'),
    'yul': dict(base='assets/characters/yul/identity_base.vrm', hair=['Hair001.baked', 'Groom'], scalp='#c99a48',
                final='group_refine:yul_final', version='yul-final-2026-12-09 (HairSet 027)'),
}


def apply_final_identity(cid, src, dst):
    kind = IDENTITY[cid]['final'].split(':')[0]
    if kind == 'group_refine':
        sys.path.insert(0, A('experiments/group_refine'))
        import finalize_group
        return finalize_group.finalize_file(cid, src, dst)
    if kind == 'bomi_hair':
        sys.path.insert(0, A('experiments/bomi_hair'))
        import finalize_bomi, tempfile, shutil
        with tempfile.TemporaryDirectory() as tmp:
            tmp_out = os.path.join(tmp, 'out.vrm')
            finalize_bomi.make(src, tmp_out, False, tmp, 'wardrobe_v2')
            shutil.move(tmp_out, dst)
        return {'recipe': 'V4 + HairSet 023'}
    raise ValueError(kind)


# ------------------------------------------------------------------ collections

COLLECTIONS = {
    'soft_romance': dict(
        label='Soft Romance', phase=1,
        purpose='lyrical songs, emotional duets, intimate conversations, staircases, cafes, gentle romantic acting',
        scenes=['cafe', 'staircase', 'window', 'library', 'garden', 'night_street', 'duet_close'],
        interactions=['hand_hold', 'shoulder_lean', 'side_hug', 'face_to_face', 'seated_close'],
    ),
}

# per member looks. Colours from the owner's fashion identities (wardrobe brief 2026-12-17).
LOOKS = {
    'soft_romance': {
        'seol': dict(
            label='Charcoal rib cardigan, white shirt, ice-blue accordion midi',
            donor=SHINO,
            knit=dict(name='SR_SEOL_Cardigan_CLOTH', color='#5a5c66', cuff='#4c4e57', rib=0.0034, rib_depth=0.05, crop_to=0.075, n_buttons=4, button_bottom=0.04, fold_gamma=0.25, fit=(0.016, 0.011, 0.014, 0.011, 0.015),
                      placket='#41434b', buttons='#cfd5df', button_top=0.135, button_r=0.0058,
                      rim='#9fb4d8', sheen='#dfe6f2', ease=1.0, v_neck=(0.15, 0.075)),
            shirt=dict(stops=[(0, '#c9ceda'), (0.5, '#eef0f5'), (1, '#ffffff')]),
            bow=None,
            skirt=dict(name='SR_SEOL', color='#b9cbe6', color2='#93a9cc', waistband='#9fb4d8', length=0.52, flare=0.055, margin=0.009, waist=0.10, waistband_v=0.1,
                       folds=44, fold_amp=0.008, kind='accordion', stiffness=1.6, leg_front=0.55, leg_back=0.35, material='satin',
                       rim='#e6eefb', sheen='#eef4ff', outline='#5a6a88'),
            legs=dict(kind='tights', color='#22232a', alpha=0.9),
            shoes=[(0, '#08080a'), (0.6, '#17181c'), (1, '#4a4d58')],
            jewel=dict(metal='#dfe3ea', earrings='stud', necklace=True, pendant='#bcd0ec'),
            mood='cool, quiet tenderness: the aloof member with a delicate side',
        ),
        'bomi': dict(
            label='Cropped ivory ribbon cardigan, ivory blouse, rose flute midi',
            donor=SHINO,
            knit=dict(name='SR_BOMI_Cardigan_CLOTH', color='#f3e9df', cuff='#efd9cf', rib=0.0032, rib_depth=0.045, fold_gamma=0.25, fit=(0.010, 0.008, 0.012, 0.010, 0.016),
                      placket='#f1e4d9', buttons=None, n_buttons=4, rim='#ffd9df', sheen='#fff3ec', ease=0.9,
                      tucked=True, neckline_trim='#e8b8bd', trim_drop=0.0, v_neck=None, pearls=True),
            shirt=dict(stops=[(0, '#d9cbbf'), (0.5, '#f6efe8'), (1, '#fffdfa')]),
            bow=dict(stops=[(0, '#7c3a48'), (0.5, '#c4707f'), (1, '#f2c4cb')]),
            skirt=dict(name='SR_BOMI', color='#dfa8b1', color2='#c98089', waistband='#d999a3', length=0.40, flare=0.075, margin=0.009, waist=0.10,
                       waistband_v=0.12,
                       folds=12, fold_amp=0.015, kind='flute', stiffness=1.3, leg_front=0.5, leg_back=0.32, material='chiffon',
                       hem_trim='#f2d3d6', rim='#fff0f2', sheen='#fff3f5', outline='#8a5560', seed=5),
            legs=dict(kind='skin'),
            shoes=[(0, '#2e1d16'), (0.55, '#6b4532'), (1, '#c79a7a')],
            jewel=dict(metal='#efe3d4', earrings='pearl', necklace=False),
            mood='warm, shy, romantic: soft knit and a swinging midi',
        ),
        'haeon': dict(
            label='Cream cable-knit sweater, dusty-pink shirt collar, charcoal slacks',
            donor=HOODIE,
            knit=dict(name='SR_HAEON_Sweater_CLOTH', color='#efe6d8', cuff='#e6dccd', rib=0.0040, rib_depth=0.07, cable=False, fold_gamma=0.3, fit=(0.03, 0.024, 0.022, 0.017, 0.02),
                      rim='#f3d6d8', sheen='#fff4ea', collar_h=-0.02),
            collar='#d9a7ad',
            slacks=[(0, '#1c1d22'), (0.6, '#33353d'), (1, '#6a6d78')],
            shoes=[(0, '#140f0d'), (0.6, '#2e221c'), (1, '#6c5648')],
            jewel=dict(metal='#dfe2e8', pendant='#e7b3bd', necklace=True),
            mood='gentle, approachable, quietly handsome',
        ),
        'yul': dict(
            label='Burgundy rib mock-neck knit, deep-brown trousers, leather watch',
            donor=HOODIE,
            knit=dict(name='SR_YUL_Knit_CLOTH', color='#5b1626', cuff='#4a111f', rib=0.0042, rib_depth=0.14, fold_gamma=0.3, fit=(0.016, 0.014, 0.016, 0.013, 0.012),
                      rim='#c98a6a', sheen='#f0d2b8', collar_h=-0.01, neckline_trim='#4a111f', band_h=0.03),
            slacks=[(0, '#140d0a'), (0.6, '#2c1e17'), (1, '#6a5244')],
            shoes=[(0, '#0a0707'), (0.6, '#1d1514'), (1, '#5a4646')],
            jewel=dict(metal='#d9b871', watch=True, ring=True),
            mood='mature, warm confidence; understated luxury',
        ),
    },
}


# ------------------------------------------------------------------ helpers

def prim_of(g, key, mesh='Body.baked'):
    return [p for p in g.j['meshes'][g.mesh_index(mesh)]['primitives'] if key in g.j['materials'][p['material']]['name']]


def cut_prim(g, key, keep_tri):
    """keep only the triangles of key-material body primitives for which keep_tri(T[n,3,3]) is True"""
    for p in prim_of(g, key):
        P = g.acc(p['attributes']['POSITION']); I = g.acc(p['indices']).astype(np.int64).reshape(-1, 3)
        k = keep_tri(P[I])
        g.set_acc(p['indices'], I[k].reshape(-1).astype(np.uint32))


def gradient_key(g, key, stops):
    wardrobe_men.gradient_cloth(g, key, stops)


def native_piece(g, key):
    """a garment primitive of g as a piece dict (P, I, UV, mid, mat) for couture.knit_texture"""
    p = prim_of(g, key)[0]
    P, N, UV, J, W, _ = prim_geometry(g, p)
    I = np.concatenate([g.acc(q['indices']).astype(np.int64).reshape(-1, 3) for q in prim_of(g, key)])
    u = np.unique(I); re = -np.ones(len(P), np.int64); re[u] = np.arange(len(u))
    mid = np.unique(np.round(P[u] * 2e4).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)
    return dict(P=P[u], I=re[I], UV=UV[u], mid=mid, mat=p['material'], _prims=prim_of(g, key), _u=u)


def paint_legs_skin(g):
    """female donors with painted socks (Shino): repaint the lower legs in the idol's own leg skin colour"""
    B = garments.Body(g)
    hip = B.b('J_Bip_C_Hips')[1]
    lower = np.array([B.has(i, 'LowerLeg', 'Foot') for i in range(len(B.P))])
    thigh = np.array([B.has(i, 'UpperLeg') for i in range(len(B.P))]) & (B.P[:, 1] < hip - 0.15)
    col = garments.sample_skin_color(B, thigh)
    def fn(tx):
        n = len(tx['p']); sh = 1 + 0.04 * np.clip(-tx['n'][:, 2], 0, 1)[:, None]
        return np.concatenate([np.clip(np.tile(col, (n, 1)) * sh, 0, 1), np.ones((n, 1))], 1)
    wardrobe.paint_skin_layer(B, lower & ~np.array([B.has(i, 'Toe') for i in range(len(B.P))]), fn)


def accessories_female(g, B, st, s):
    J = st
    if J.get('earrings'):
        lobes = garments.ear_lobes(g)
        parts = []
        for sd, lo in lobes.items():
            sg = -1 if sd == 'L' else 1
            if J['earrings'] == 'pearl':
                parts.append(wardrobe_men.sphere(lo + np.array([sg * 0.0015, -0.0035, 0.0012]), 0.0034 * s, gem=True))
            else:
                parts.append(wardrobe_men.sphere(lo + np.array([sg * 0.0018, 0.0005, 0.0012]), 0.0022 * s, gem=False))
        gem = '#f6eee4' if J['earrings'] == 'pearl' else None
        wardrobe_men.jewel(g, 'J_Bip_C_Head', parts, 'ACC_earrings', J['metal'], gem)
    if J.get('necklace'):
        wardrobe_men.neck_chain(g, dict(metal=J['metal'], pendant=J.get('pendant')), s)
        rename_mesh(g, 'JEWEL_Necklace', 'ACC_necklace')


def rename_mesh(g, old, new):
    for m in g.j['meshes']:
        if m['name'] == old: m['name'] = new
    for n in g.j['nodes']:
        if n.get('name') == old: n['name'] = new
    for m in g.j['materials']:
        if m['name'] == old: m['name'] = new
    for vm in g.j['extensions']['VRM']['materialProperties']:
        if vm['name'] == old: vm['name'] = new


def watch(g, s, metal='#d9b871', strap='#3a2418', face='#f4efe6'):
    """slim leather-strap watch on the left wrist (rigid on the hand bone, just above the wrist joint)"""
    hand, lower = wardrobe_men.bones(g, 'J_Bip_L_Hand', 'J_Bip_L_LowerArm')
    ax = hand - lower; ax /= np.linalg.norm(ax)
    c = hand - ax * 0.03 * s
    # strap: flattened torus around the forearm
    P, UV, I = garments.torus_mesh(c, ax, 0.026 * s, 0.0035 * s, nu=36, nv=8)
    P = c + (P - c) * np.array([1, 1, 1])
    UV = UV * [1, 0.5] + [0, 0.5]                     # gem half of the jewel texture = strap colour
    # case: short cylinder on top (+Y in T-pose = outer wrist when arms hang)
    up = np.array([0, 1.0, 0])
    cc = c + up * 0.027 * s
    Pc, UVc, Ic = garments.torus_mesh(cc, up, 0.0075 * s, 0.0022 * s, nu=24, nv=6)
    UVc = UVc * [1, 0.5]
    Pd, UVd, Id = garments.sphere_mesh(cc + up * 0.0005, 0.0072 * s)
    Pd[:, 1] = cc[1] + (Pd[:, 1] - cc[1]) * 0.18
    UVd = np.full_like(UVd, [0.5, 0.25])
    wardrobe_men.jewel(g, 'J_Bip_L_Hand', [(P, UV, I), (Pc, UVc, Ic), (Pd, UVd, Id)], 'ACC_watch', metal, strap)


# ------------------------------------------------------------------ builders

def start(cid, donor):
    g = GLB(A(donor))
    src = GLB(A(IDENTITY[cid]['base']))
    s = wardrobe.head_pos(src)[1] / wardrobe.head_pos(g)[1]
    ops.scale_model(g, s)
    return g, src, s


def build_female(cid, L, s_log):
    g, src, s = start(cid, L['donor'])
    wardrobe.swap_face(g, src)
    wardrobe.swap_hair(g, src, IDENTITY[cid]['hair'])
    wardrobe.match_skin_tone(g, src)
    st = L['knit']
    # donor clean-up: the short pleated skirt goes; the shirt stays as the inner layer
    ops.remove_prims(g, 'Body.baked', lambda i, p, m: 'Bottoms' in m)
    if L.get('bow') is None:
        ops.remove_prims(g, 'Body.baked', lambda i, p, m: 'Accessory' in m)
    else:
        gradient_key(g, 'Accessory', L['bow']['stops'])
    gradient_key(g, 'Tops', L['shirt']['stops'])         # navy vest + shirt -> one soft inner blouse tone
    gradient_key(g, 'Shoes', L['shoes'])
    if L['legs']['kind'] == 'tights':
        wardrobe.cover_tights(g, L['legs']['color'], L['legs'].get('alpha', 0.92))
    else:
        paint_legs_skin(g)
    B = garments.Body(g)
    tucked = st.get('tucked', False)
    sk = None if tucked else couture.flowing_skirt(B, dict(L['skirt'], template=B.skin_mat))
    # knit from the HairSample hoodie
    hs = GLB(A(HOODIE)); ops.scale_model(hs, wardrobe.head_pos(g)[1] / wardrobe.head_pos(hs)[1])
    wardrobe_men.drop_hood(hs, -0.02)
    Bs = garments.Body(hs)
    keep = couture.v_neck_keep(Bs, *st['v_neck']) if st.get('v_neck') else couture.crew_neck_keep(Bs)
    pre = None
    if st.get('crop_to') is not None:      # cropped knit: hem lands crop_to above the hip joint (over the skirt waistband)
        tp = prim_of(hs, 'Tops')[0]; Pt = prim_geometry(hs, tp)[0][np.unique(hs.acc(tp['indices']))]
        hem = Pt[np.abs(Pt[:, 0]) < 0.12, 1].min()
        hy = Bs.b('J_Bip_C_Hips')[1]
        pre = couture.crop_all(Bs, Bs.b('J_Bip_C_Spine')[1], hem, hy + st['crop_to'] * hy / B.b('J_Bip_C_Hips')[1])
    if tucked:   # tucked into a high-waisted skirt: everything below the waistband is cut (hidden by the skirt)
        cut_y = Bs.b('J_Bip_C_Hips')[1] + L['skirt'].get('waist', 0.07) * Bs.b('J_Bip_C_Hips')[1] / B.b('J_Bip_C_Hips')[1] - 0.035
        sh_x = abs(Bs.b('J_Bip_L_UpperArm')[0]) * 0.95
        k0 = keep
        def keep(P, UV, I, k0=k0):
            c = P[I].mean(1)
            k = ~((c[:, 1] < cut_y) & (np.abs(c[:, 0]) < sh_x))
            return k & (k0(P, UV, I) if k0 else True)
    # inner shirt: only the collar and the front strip that shows in the neckline stay (no sleeves to poke through)
    neck_y = B.b('J_Bip_C_Neck')[1]
    cut_prim(g, 'Tops', lambda T: (np.abs(T.mean(1)[:, 0]) < 0.085 * s) & (T.mean(1)[:, 1] > neck_y - 0.22 * s)
             | ((T.mean(1)[:, 1] > neck_y - 0.045 * s) & (np.abs(T.mean(1)[:, 0]) < 0.075 * s)))
    shirt = prim_of(g, 'Tops')
    shirtP = np.concatenate([prim_geometry(g, p)[0][np.unique(g.acc(p['indices']))] for p in shirt])
    shirtN = np.concatenate([prim_geometry(g, p)[1][np.unique(g.acc(p['indices']))] for p in shirt])
    under = [(shirtP, shirtN)] + ([] if tucked else [sk['top']])
    pcs = transfer.transfer(g, hs, 'Tops', 'SR_' + cid.upper() + '_Knit', keep=keep, ease=st.get('ease', 1.0),
                            dmin=0.005, under=under, pre=pre, fit=couture.fit_profile(*st['fit']), normal_keep=0.15, post=None if tucked else couture.outside_skirt(sk, gap=0.016))
    transfer.hide_skin_under(g, pcs)
    if tucked:
        B = garments.Body(g)
        sk = couture.flowing_skirt(B, dict(L['skirt'], template=B.skin_mat, fit=np.concatenate([pc['P'] for pc in pcs])))
    for pc in pcs: couture.knit_texture(g, pc, st, garments.Body(g))
    B = garments.Body(g)
    if not st.get('v_neck'):
        couture.neckband(g, B, pcs, dict(name=st['name'].replace('_CLOTH', '_Neckband_CLOTH'), color=st.get('neckline_trim', st['cuff']), height=0.008))
        B = garments.Body(g)
    if st.get('pearls'):
        allP = np.concatenate([pc['P'] for pc in pcs])
        neck = B.b('J_Bip_C_Neck')[1]
        hem = allP[np.abs(allP[:, 0]) < 0.12, 1].min()
        ys = np.linspace(neck - 0.11, hem + 0.04, st.get('n_buttons', 4))
        couture.pearl_buttons(g, B, ys, 0.0, couture.front_surface_z(allP), 0.0052 * s, 'J_Bip_C_Chest', 'ACC_pearl_buttons')
    accessories_female(g, B, L['jewel'], s)
    return g


def build_male(cid, L, s_log):
    g, src, s = start(cid, L['donor'])
    R = men.IDOLS[cid].get('face') or {}
    if R.get('skin_gain'): face_sculpt.Face(g).skin_tone(R['skin_gain'], R.get('skin_sat', 1.0))
    wardrobe.swap_face(g, src)
    wardrobe_men.swap_hair_male(g, src, IDENTITY[cid]['hair'])
    groom.paint_scalp(g, groom.Head(g), IDENTITY[cid]['scalp'])
    st = L['knit']
    hs = GLB(A(L['donor'])); ops.scale_model(hs, s)
    wardrobe_men.drop_hood(hs, st.get('collar_h', 0.0) * s)
    ops.remove_prims(g, 'Body.baked', lambda i, p, m: 'Tops' in m)
    pcs = transfer.transfer(g, hs, 'Tops', 'SR_' + cid.upper() + '_Knit', dmin=0.006, keep=couture.crew_neck_keep(garments.Body(hs)), fit=couture.fit_profile(*st['fit']),
                            normal_keep=0.15, smooth=4)
    transfer.hide_skin_under(g, pcs)
    for pc in pcs: couture.knit_texture(g, pc, st, garments.Body(g))
    couture.neckband(g, garments.Body(g), pcs, dict(name=st['name'].replace('_CLOTH', '_Neckband_CLOTH'), color=st.get('neckline_trim', st['cuff']),
                                                     height=st.get('band_h', 0.014)))
    if L.get('collar'):
        uni = GLB(A(UNIFORM)); ops.scale_model(uni, s)
        neck = uni.world_matrices()[uni.node_index('J_Bip_C_Neck')][1, 3]
        tp = uni.j['extensions']['VRM']['materialProperties'][prim_of(uni, 'Tops')[0]['material']]['textureProperties']
        tex = np.asarray(uni.image(uni.tex_image(tp['_MainTex'])).convert('RGB')).astype(float) / 255
        def shirt_top(P, UV, I):
            c = UV[I].mean(1); H, W = tex.shape[:2]
            px = tex[np.clip((c[:, 1] * H).astype(int), 0, H - 1), np.clip((c[:, 0] * W).astype(int), 0, W - 1)]
            T = P[I]
            return (px.mean(1) > 0.55) & (T[:, :, 1].min(1) > neck - 0.05 * s) & (np.abs(T[:, :, 0]).max(1) < 0.085 * s)
        col = L['collar']
        def rc(prop, im):
            if prop not in ('_MainTex', '_ShadeTexture'): return None
            a = np.asarray(im.convert('RGBA')).astype(float) / 255
            Lm = ops.luminance(a); Lm = np.clip(Lm / max(np.percentile(Lm, 99), 1e-3), 0, 1) ** 1.1
            rgb = np.clip(np.array(garments.C(col))[None, None, :] * (0.55 + 0.45 * Lm[..., None]), 0, 1)
            return Image.fromarray((np.concatenate([rgb, a[..., 3:]], -1) * 255 + 0.5).astype(np.uint8), 'RGBA')
        wardrobe_men.copy_cloth_parts(g, uni, 'Tops', shirt_top, 'SR_Collar', recolor=rc)
    gradient_key(g, 'Bottoms', L['slacks'])
    gradient_key(g, 'Shoes', L['shoes'])
    for mi in wardrobe_men.mat_with(g, 'Bottoms'):
        couture.apply_material(g, mi, 'wool', rim_hex='#8a8a96')
    J = L['jewel']
    if J.get('necklace'):
        wardrobe_men.neck_chain(g, dict(metal=J['metal'], pendant=J.get('pendant')), s)
        rename_mesh(g, 'JEWEL_Necklace', 'ACC_necklace')
    if J.get('watch'):
        watch(g, s, metal=J['metal'])
    if J.get('ring'):
        b1, b2 = wardrobe_men.bones(g, 'J_Bip_R_Ring1', 'J_Bip_R_Ring2')
        fax = b2 - b1; Lf = np.linalg.norm(fax); fax /= Lf
        wardrobe_men.jewel(g, 'J_Bip_R_Ring1', [wardrobe_men.torus(b1 + fax * 0.45 * Lf, fax, 0.0085 * s, 0.0016 * s)], 'ACC_ring', J['metal'])
    return g


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()


def build(cid, coll, refinalize=False, prefinal_only=False):
    L = LOOKS[coll][cid]
    pre = A(f'{PREFINAL}/{cid}/{coll}.vrm')
    out = A(f'assets/characters/{cid}/outfits/{coll}.vrm')
    t0 = time.time()
    if not refinalize:
        print(f'{cid.upper()} / {coll} <- {L["donor"]}')
        g = (build_female if cid in ('seol', 'bomi') else build_male)(cid, L, print)
        g.j['extensions']['VRM']['meta']['title'] = f'{cid.upper()} / {COLLECTIONS[coll]["label"]} (STEM POP)'
        ops.prune_spring_groups(g)
        os.makedirs(os.path.dirname(pre), exist_ok=True)
        g.save(pre)
        print(f'  pre-final {os.path.relpath(pre, ROOT)} {os.path.getsize(pre) / 1e6:.1f} MB ({time.time() - t0:.0f} s)')
    if prefinal_only: return pre
    os.makedirs(os.path.dirname(out), exist_ok=True)
    info = apply_final_identity(cid, pre, out)
    print(f'  final {os.path.relpath(out, ROOT)} {os.path.getsize(out) / 1e6:.1f} MB ({time.time() - t0:.0f} s) {json.dumps(info)[:160]}')
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--collection', required=True); ap.add_argument('--only')
    ap.add_argument('--prefinal-only', action='store_true'); ap.add_argument('--refinalize', action='store_true')
    a = ap.parse_args()
    for cid in LOOKS[a.collection]:
        if a.only and cid not in a.only.split(','): continue
        build(cid, a.collection, a.refinalize, a.prefinal_only)
