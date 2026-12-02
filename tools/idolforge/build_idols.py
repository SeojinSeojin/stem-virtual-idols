#!/usr/bin/env python3
"""Build the STEM POP female idols SEOL and BOMI from license-cleared VRoid sample avatars.

  .venv/bin/python tools/idolforge/build_idols.py [--only seol|bomi] [--stage hair|full]

Inputs (assets/manifest.tsv, fetched by scripts/download_assets.sh):
  assets/characters/shino/model.vrm      Sendagaya Shino (VRoid Project)  -> SEOL face/body/bangs
  assets/characters/hana/model.vrm       AvatarSample_G  (VRoid Project)  -> BOMI face/body, SEOL ponytail
  assets/sources/avatarsample_e.vrm      AvatarSample_E  (VRoid Project)  -> BOMI bob hair
Outputs: assets/characters/seol/model.vrm, assets/characters/bomi/model.vrm (deterministic).
"""
import sys, os, argparse
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import GLB, prim_geometry
import ops
import garments
import costumes

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
A = lambda p: os.path.join(ROOT, p)

# ------------------------------------------------------------------ palettes (single source of truth)
SEOL = dict(
    hair=[(0, '#050506'), (0.5, '#0f0f12'), (0.85, '#242429'), (1, '#4d4d55')],   # true black, neutral sheen
    hair_shade='#8f8f95', hair_emission='#000000', hair_outline='#08080c', hair_rim='#3c3c42',
    brow=[(0, '#0c0c10'), (1, '#3a3b46')],
    iris_hue='#2f6fd6',                                                            # clear sapphire blue
    accent='#4a72b4',                                                              # signature muted cobalt
    top=dict(base='#18191e', trim='#101115', stripe1='#4a72b4', stripe2='#e6e8ee', zip='#cfd3dc', stripe_w=0.09,
             panel='#2b2d34', panel_pipe='#8d94a3', shade=(0.72, 0.74, 0.84), outline='#0a0a10'),
    # dark stage trousers: roomy through thigh/knee, tapered into a ribbed ankle cuff that sits over the boot
    pants=dict(base='#2b2c32', dark='#17181c', seam='#5d616c', radius=[0.075, 0.093, 0.099, 0.095, 0.066, 0.052],
               waist=0.075, ankle_s=0.845, brk=0.0, pocket=False, knee_panel=False, rib_cuff=True, cuff_h=0.045, taper_from=0.6,
               shade=(0.74, 0.75, 0.84)),
    straps=dict(color='#121317', metal='#d4d8e2'),
    boots=dict(upper='#141519', trim='#1e1f24', sole='#1b1c20', sole_edge='#5a5e68', accent='#4a72b4', metal='#d4d8e2',
               laces=True, lace='#2a2b31', collar_s=0.78, sole_h=0.028, sole_flare=0.003, toe_iters=6, toe_zr=0.5, off=0.008),
    metal='#d4d8e2',
)
BOMI = dict(
    hair=[(0, '#4a2c1c'), (0.35, '#8a5a3b'), (0.75, '#c8946a'), (1, '#efcfa8')],   # milk-tea light brown
    hair_shade='#d9b9b0', hair_emission='#000000', hair_outline='#5c3a26', hair_rim='#7a5a44',
    brow=[(0, '#4e301d'), (1, '#b07f58')], highlight='#fff6ec',
    iris_hue='#7a4a26',                                                            # warm chestnut brown
    accent='#c98089',                                                              # signature dusty rose
    top=dict(base='#f4efe7', trim='#1c1c21', stripe1='#c98089', stripe2='#1c1c21', zip='#cfd3dc', stripe_w=0.09,
             panel='#e3d5c4', panel_pipe='#c98089', shade=(0.86, 0.8, 0.82), outline='#5a4440'),
    skirt=dict(color='#121216', highlight='#4a4a58', piping='#c98089', metal='#cfd3dc', seams=True),
    shorts=dict(base='#0c0c0f', piping='#c98089'),
    boots=dict(upper='#16161a', trim='#202026', sole='#19191d', sole_edge='#55555e', accent='#c98089', metal='#d8d4d0',
               zip=True, ankle_strap=dict(dy=0.012), heel=True, collar_s=0.71, sole_h=0.014, sole_flare=0.002, shaft_ease=0.003, toe_iters=9, toe_radius=0.014, toe_lap=10, toe_zr=0.55, off=0.008),
    metal='#d8d4d0',
)


def head_pos(g):
    W = g.world_matrices(); return W[g.node_index('J_Bip_C_Head')][:3, 3].copy()


def face_extent(g):
    p = g.j['meshes'][g.mesh_index('Face.baked')]['primitives'][0]
    P = g.acc(p['attributes']['POSITION'])
    return P.max(0) - P.min(0)


def recolor_hair_materials(g, mesh_name, stops, shade, emission, gamma=1.0):
    """recolor every HAIR material used by a mesh (texture gradient map + MToon colors)"""
    mats = sorted({p['material'] for p in g.j['meshes'][g.mesh_index(mesh_name)]['primitives']})
    cache = {}
    for mi in mats:
        if 'HAIR' not in g.j['materials'][mi]['name']: continue
        ops.recolor_texture_of(g, mi, '_MainTex', lambda im: ops.gradient_map(im, stops, gamma), cache)
        ops.set_mtoon(g, mi, color='#ffffff', shade=shade, emission=emission)
    return mats


def recolor_scalp(g, stops, shade, emission, gamma=1.0):
    mi = g.mat_index('F00_000_HairBack_00_HAIR')
    ops.recolor_texture_of(g, mi, '_MainTex', lambda im: ops.gradient_map(im, stops, gamma))
    ops.set_mtoon(g, mi, color='#ffffff', shade=shade, emission=emission)


def recolor_iris(g, hue, sat=1.0, val=1.0):
    mi = g.mat_index('F00_000_00_EyeIris_00_EYE')
    ops.recolor_texture_of(g, mi, '_MainTex', lambda im: ops.hue_shift_to(
        im, hue, mask_fn=lambda a: (a[..., :3].max(-1) - a[..., :3].min(-1)) > 0.06, sat_scale=sat, val_scale=val))


def ry(deg):
    t = np.radians(deg); c, s = np.cos(t), np.sin(t)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rx(deg):
    t = np.radians(deg); c, s = np.cos(t), np.sin(t)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


# ------------------------------------------------------------------ SEOL
def build_seol(stage):
    print('SEOL <- Sendagaya Shino + AvatarSample_G ponytail')
    g = GLB(A('assets/characters/shino/model.vrm'))
    hana = GLB(A('assets/characters/hana/model.vrm'))
    # hair: keep full bangs (0-11) and face-framing locks (12-18); remove long back layers, top strands, hairpin
    ops.remove_prims(g, 'Hair001.baked', lambda i, p, m: i >= 19)
    recolor_hair_materials(g, 'Hair001.baked', SEOL['hair'], SEOL['hair_shade'], SEOL['hair_emission'])
    recolor_scalp(g, SEOL['hair'], SEOL['hair_shade'], SEOL['hair_emission'])
    # ponytail: AvatarSample_G side ponytail rotated to the centre back, raised and lengthened
    Hs, Hd = head_pos(hana), head_pos(g)
    R = ry(90)
    tie_src = np.array([-0.135, 0.10, -0.01])          # side-pony root relative to G's head bone
    tie = R @ tie_src                                    # where the root lands after rotation (back of head)
    tie_dst = np.array([0.0, 0.125, 0.1])              # high-mid ponytail on the back of SEOL's head
    stretch = 2.2                                        # longer, sleeker tail

    def fmap(P, N):
        Q = (P - Hs) @ R.T - tie
        up = Q[:, 1] > 0
        Q[up] *= 0.6                                      # gather the crown section tightly toward the tie
        dn = ~up
        L = 0.17 * stretch                                # tail length below the tie
        y = Q[dn, 1] * stretch
        u = np.clip(-y / L, 0, 1)
        z = Q[dn, 2] * 0.45 + 0.035 * np.sin(np.pi * u) * (1 - 0.4 * u)   # gentle outward arc off the nape
        x = Q[dn, 0] * 1.05
        Q[dn] = np.stack([x, y, z], 1)
        Q = Q + tie_dst
        yy = Q[:, 1]
        clear = np.interp(yy, [-0.5, -0.3, -0.15, -0.05, 0.05, 0.12], [0.125, 0.115, 0.095, 0.085, 0.09, 0.09])
        Q[:, 2] = np.maximum(Q[:, 2], clear)
        return Q + Hd, N @ R.T

    pony = [42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 58, 59]
    ops.transplant(g, hana, 'Hair001.baked', pony, fmap, 'Ponytail', prefix='PT_',
                   recolor=lambda prop, im: ops.gradient_map(im, SEOL['hair']))
    # ponytail physics: the root joints sit inside the head collider sphere (r~0.10 m), which would shove the
    # tail out horizontally. Exclude only the head collider (stiffness keeps it off the skull), keep neck /
    # chest / arm colliders, add a little gravity so it hangs and sways.
    sa = g.j['extensions']['VRM']['secondaryAnimation']
    head_cg = [i for i, cg in enumerate(sa['colliderGroups']) if g.j['nodes'][cg['node']]['name'] == 'J_Bip_C_Head']
    pg = sa['boneGroups'][-1]
    pg.update(hitRadius=0.018, gravityPower=0.12, stiffiness=0.9, dragForce=0.45, comment='Ponytail')
    pg['colliderGroups'] = [c for c in pg['colliderGroups'] if c not in head_cg]
    for mi in range(len(g.j['materials'])):
        if g.j['materials'][mi]['name'].startswith('PT_') and 'HAIR' in g.j['materials'][mi]['name']:
            ops.set_mtoon(g, mi, color='#ffffff', shade=SEOL['hair_shade'], emission=SEOL['hair_emission'])
    recolor_iris(g, SEOL['iris_hue'], sat=1.1, val=1.0)
    # hair tie in the signature colour at the ponytail root
    tie_w = tie_dst + Hd
    g._tie = tie_w
    if False: garments.hair_tie(g, 'J_Bip_C_Head', tie_w + np.array([0, -0.004, 0.012]), np.array([0, -0.55, 0.85]), 0.0165, 0.0055,
                      SEOL['accent'], 'F00_001_01_Tops_01_CLOTH', 'SEOL_HairTie')
    style_face_and_hair(g, SEOL)
    if stage == 'full':
        dress_seol(g)
    g.j['extensions']['VRM']['meta']['title'] = 'SEOL (STEM POP)'
    return g


def dress_seol(g):
    ops.remove_prims(g, 'Body.baked', lambda i, p, m: any(k in m for k in ('Tops', 'Accessory', 'Bottoms', 'Shoes')))
    B = garments.Body(g)
    uc = B.b('J_Bip_C_UpperChest')
    # Shino's skin atlas has her uniform's dark red collar painted around the neck/upper chest; it showed in the
    # gap behind the mock neck. Repaint that area with her own neck skin tone.
    neck = B.b('J_Bip_C_Neck')
    nm = np.array([B.has(i, 'Neck', 'UpperChest', 'Chest') for i in range(len(B.P))])
    skin = garments.sample_skin_color(B, nm & (B.P[:, 1] > neck[1] + 0.03) & (B.P[:, 2] < neck[2]))
    garments.repaint_skin(B, nm & (B.P[:, 1] < neck[1] + 0.03), lambda tx: np.concatenate([np.tile(skin, (len(tx['p']), 1)), np.ones((len(tx['p']), 1))], 1))
    shells = costumes.dress_seol(g, B, g._tie)
    garments.hide_covered_skin(B, shells)


def dress_bomi(g):
    ops.remove_prims(g, 'Body.baked', lambda i, p, m: any(k in m for k in ('Onepice', 'Shoes')))
    B = garments.Body(g)
    # AvatarSample_G has white thigh-high stockings painted on the skin atlas: repaint the legs and feet bare
    legm, hipm, footm = garments.leg_masks(B)
    sL, *_ = garments.leg_param(B, 'L'); sR, *_ = garments.leg_param(B, 'R')
    s = np.where(B.P[:, 0] < 0, sL, sR)
    clean = legm & (s > 0.04) & (s < 0.14)
    skin = garments.sample_skin_color(B, clean)
    print('  bare-leg skin colour', (skin * 255).astype(int))
    fe = np.clip((s - 0.16) / 0.06, 0, 1)
    paint = (legm & (s > 0.15)) | footm
    def legcol(tx):
        a = np.clip(np.maximum(tx['f'], tx['m'] * (tx['f'] > 0.99)), 0, 1)
        a = np.where(tx['m'] > 0.5, np.maximum(tx['f'], 0), 0)
        # soft knee/ankle blush keeps the legs from looking flat
        blush = np.exp(-((tx['p'][:, 1] - B.b('J_Bip_L_LowerLeg')[1]) / 0.03) ** 2) * (tx['n'][:, 2] < 0) * 0.06
        col = skin * (1 - blush[:, None]) + np.array([0.98, 0.72, 0.7]) * blush[:, None]
        return np.concatenate([col, a[:, None]], 1)
    garments.repaint_skin(B, paint, legcol, feather=np.where(footm, 1.0, fe))
    shells = costumes.dress_bomi(g, B)
    garments.hide_covered_skin(B, shells)


# ------------------------------------------------------------------ BOMI
def build_bomi(stage):
    print('BOMI <- AvatarSample_G body/face + AvatarSample_E bob')
    g = GLB(A('assets/characters/hana/model.vrm'))
    e = GLB(A('assets/sources/avatarsample_e.vrm'))
    ops.scale_model(g, 0.93)                               # ~1.58 m: a little shorter than SEOL
    ops.remove_prims(g, 'Hair001.baked', lambda i, p, m: True)
    Hs, Hd = head_pos(e), head_pos(g)
    fs, fd = face_extent(e), face_extent(g)
    s = float(np.mean([fd[0] / fs[0], fd[1] / fs[1]]))
    print(f'  head scale E->G {s:.3f}')
    off = np.array([0, 0.0, 0.0])

    def fmap(P, N):
        return Hd + (P - Hs) * s + off, N

    # C-curl curtain bangs with a centre (5:5) part: sweep each bang strand around the head (cylindrical
    # coordinates about the head axis) away from the centre line, more toward the tips, lengthen slightly
    # and lift the roots for volume. Strand side is decided per primitive so strands never tear.
    C = Hd + np.array([0, 0.075, 0.0])
    def bang(side, strength):
        def f(P, N):
            Q = P - C
            top, tip = Q[:, 1].max(), Q[:, 1].min()
            t = np.clip((top - Q[:, 1]) / max(top - tip, 1e-6), 0, 1)
            rho = np.hypot(Q[:, 0], Q[:, 2]); phi = np.arctan2(Q[:, 0], -Q[:, 2])   # 0 = straight ahead (-z)
            dphi = side * np.radians(strength) * (0.35 + 0.65 * t ** 1.3)
            curl = np.radians(9) * side * np.clip((t - 0.7) / 0.3, 0, 1) ** 2        # tips turn back in (C shape)
            phi2 = phi + dphi - curl
            rho2 = rho + 0.006 * (1 - t) + 0.004 * np.sin(np.pi * t)
            y2 = top - (top - Q[:, 1]) * 1.18
            Q2 = np.stack([rho2 * np.sin(phi2), y2, -rho2 * np.cos(phi2)], 1)
            a = phi2 - phi
            N2 = np.stack([N[:, 0] * np.cos(a) - N[:, 2] * np.sin(a), N[:, 1], N[:, 0] * np.sin(a) + N[:, 2] * np.cos(a)], 1)
            return Q2 + C, N2
        return f
    bangs = {}
    for pid in range(38, 49):
        P0, *_ = prim_geometry(e, e.j['meshes'][e.mesh_index('Hair001.baked')]['primitives'][pid])
        cx = (P0[np.unique(e.acc(e.j['meshes'][e.mesh_index('Hair001.baked')]['primitives'][pid]['indices']))][:, 0] - Hs[0]).mean()
        side = 1.0 if cx > 0 else -1.0
        strength = np.interp(abs(cx), [0.0, 0.05], [30, 12])
        bangs[pid] = bang(side, strength)

    keep = list(range(0, 20)) + list(range(20, 33)) + [33, 34, 35, 36, 37, 49, 72, 73, 74, 75, 76, 77] + list(range(38, 49))
    ops.transplant(g, e, 'Hair001.baked', keep, fmap, 'Bob', prefix='BOB_', prim_fmap=bangs,
                   recolor=lambda prop, im: ops.gradient_map(im, BOMI['hair']))
    for mi in range(len(g.j['materials'])):
        if g.j['materials'][mi]['name'].startswith('BOB_') and 'HAIR' in g.j['materials'][mi]['name']:
            ops.set_mtoon(g, mi, color='#ffffff', shade=BOMI['hair_shade'], emission=BOMI['hair_emission'])
    recolor_scalp(g, BOMI['hair'], BOMI['hair_shade'], BOMI['hair_emission'])
    recolor_iris(g, BOMI['iris_hue'], sat=0.9, val=0.85)
    style_face_and_hair(g, BOMI)
    if stage == 'full':
        dress_bomi(g)
    g.j['extensions']['VRM']['meta']['title'] = 'BOMI (STEM POP)'
    return g


def accessories(g, B, top, pal, template, prefix, bands):
    """wrist bands/cuffs fitted over the sleeve cuffs of the track top (skinned like the sleeve)"""
    for k, bd in enumerate(bands):
        sd = bd['side']
        e = B.b(f'J_Bip_{sd}_LowerArm'); w = B.b(f'J_Bip_{sd}_Hand')
        c = e + (bd['t'] - 1.0) * (w - e)
        st = dict(bd, template=template, name=f'{prefix}_Wrist{sd}{k}', rim='#ffffff' if bd['style'] == 'metal' else None)
        garments.fitted_band(B, top['P'], top['J'], top['W'], c, w - e, st)


def bob_clip(g):
    """slim silver bar clip with a dusty-rose inlay on BOMI's left side, near the crown (rigid hair region)"""
    Hd = head_pos(g); Cc = Hd + np.array([0, 0.075, 0.0])
    mi = g.mesh_index('Bob')
    P = np.concatenate([g.acc(p['attributes']['POSITION']) for p in g.j['meshes'][mi]['primitives']]).astype(float)
    d = np.array([-0.72, 0.42, -0.55]); d /= np.linalg.norm(d)
    V = P - Cc; r = np.linalg.norm(V, axis=1); cosang = (V @ d) / r
    cand = cosang > np.cos(np.radians(8))
    k = np.where(cand)[0][np.argmax(r[cand])]
    pos = P[k]; out = V[k] / r[k]
    garments.hair_clip(g, pos, out, np.array([0.15, 0.5, -1.0]), dict(metal=BOMI['metal'], enamel=BOMI['accent'],
                       template='F00_002_01_Onepice_01_CLOTH', name='BOMI_HairClip'))


def style_face_and_hair(g, pal):
    """neutral outlines/rims on every hair material, brows matched to the hair, optional eye highlight tint"""
    for mi, m in enumerate(g.j['materials']):
        if 'HAIR' in m['name']:
            ops.set_mtoon(g, mi, outline=pal['hair_outline'], rim=pal['hair_rim'])
    bi = g.mat_index('F00_000_00_FaceBrow_00_FACE')
    ops.recolor_texture_of(g, bi, '_MainTex', lambda im: ops.gradient_map(im, pal['brow']))
    if pal.get('highlight'):
        hi = g.mat_index('F00_000_00_EyeHighlight_00_EYE')
        ops.recolor_texture_of(g, hi, '_MainTex', lambda im: ops.gradient_map(im, [(0, '#c9b8a8'), (1, pal['highlight'])], lum_range=(0, 1)))


def finish(g, out):
    ops.prune_spring_groups(g)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    g.save(out); print('  wrote', out, f'{os.path.getsize(out) / 1e6:.1f} MB')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only'); ap.add_argument('--stage', default='full'); ap.add_argument('--out', default=A('assets/characters'))
    a = ap.parse_args()
    if a.only in (None, 'seol'): finish(build_seol(a.stage), os.path.join(a.out, 'seol', 'model.vrm'))
    if a.only in (None, 'bomi'): finish(build_bomi(a.stage), os.path.join(a.out, 'bomi', 'model.vrm'))
