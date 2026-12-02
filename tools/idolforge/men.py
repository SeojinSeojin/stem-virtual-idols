#!/usr/bin/env python3
"""Build the STEM POP male idols HAEON and YUL (identity models) from CC0 VRoid male samples.

  .venv/bin/python tools/idolforge/men.py [--only haeon|yul] [--candidates DIR]

Identity = face (VRoid male face mesh with all expression morphs, so src/web/src/face.js works unchanged) +
eye colour + brows + generated hair groom (tools/idolforge/groom.py) + height. Outfits are added by
tools/idolforge/wardrobe_men.py, which head-swaps these identities onto preset outfit donors.

Inputs (assets/manifest.tsv, scripts/download_assets.sh):
  assets/sources/hairsample_male.vrm   VRoid HairSample_Male (CC0): body, face, casual hoodie outfit
  assets/characters/kai/model.vrm      VRoid Base_Male (CC0): school uniform donor (wardrobe)
Outputs: assets/characters/{haeon,yul}/model.vrm (deterministic).
--candidates DIR writes the design candidates compared during casting (same recipe, alternative choices).
"""
import sys, os, argparse, copy
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import GLB
import ops
import groom
import face_sculpt
import face_transfer

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
A = lambda p: os.path.join(ROOT, p)
BASE = 'assets/sources/hairsample_male.vrm'

REGROOMS = {'regroom_side_part': groom.side_part_target}

# ------------------------------------------------------------------ the two idols (single source of truth)
IDOLS = {
    'haeon': dict(
        name='HAEON',
        read='classic heartthrob: warm, composed, dependable, charming',
        height=1.035,                                   # x the CC0 male base (~1.80 m to the top of the head)
        groom='curtain',                                # v2 (owner, 2026-12-02): long soft layered bangs to brow/eye level, soft off-centre
                                                        # part, face-framing strands (groom.style_curtain_front) on the stock back
        front_style='airy_front',                       # v3 (owner, 2026-12-02): airy, wispy, layered; replaces the heavy v2 clumps
        hair=dict(hair=[(0, '#0a0a0e'), (0.3, '#17171d'), (0.58, '#2a2a33'), (0.82, '#454652'), (1, '#6c6e7c')],
                  shade='#b2b0bf', outline='#08080b', rim='#2e2e38', scalp='#121216', seed=7),  # soft satin black (no wet shine)
        brow='#211b1c', brow_thicken=6, brow_tilt=0,            # natural, moderately thick, straight
        lash='#1e1718',
        iris='#5a3320', iris_val=0.82,                  # warm dark brown
        jaw=0.0, chin=0.0,
        # v3 face (owner, 2026-12-02, second request: 'they still look like twins'): soft, youthful Korean idol.
        # Different base head: Sakurada Fumiriya's face (rounder, fuller lower face) transferred onto the base topology,
        # then: softer oval, fuller cheeks, rounded jaw, smaller rounded chin, larger almond eyes with lowered outer
        # corners (puppy eyes), refined softer nose, gentle lips. Makeup: brown tightline (no black wing), soft
        # warm-brown shadow, subtle lower-lash definition.
        face_from='assets/characters/ryu/model.vrm',
        face=dict(face_len=-0.004, jaw=0.025, chin_narrow=-0.20, chin_len=-0.003, chin_fwd=-0.001,
                  eye_w=1.10, eye_h=1.16, eye_tilt=-6.0, eye_outer_lift=-0.0018,
                  cheek_out=0.0025, cheek_fwd=0.0015, cheek_up=-0.001, cheek_hollow=-0.0025,
                  nose_bridge=-0.001, nose_tip=-0.0012, nose_tip_w=0.08, lower_lip=0.0012, mouth_w=-0.04,
                  skin_gain=(1.02, 1.01, 1.005), skin_sat=0.93, lip=('#e0959a', 0.16, 0.0), eye_smile=1.15,
                  liner=dict(thicken=0, color='#4a3026'),
                  makeup=dict(shadow='#b88068', alpha=0.20, height=0.7, outer=0.15, outer_color='#94604a',
                              lower=0.10, lower_color='#9a6a58', lift=0)),
        accent='#2f5ea8',                               # sapphire
    ),
    'yul': dict(
        name='YUL',
        read='charismatic blonde: sophisticated, playful, confident',
        height=1.03,
        groom='hybrid',                                 # stock locks (back waved, sides swept back) + generated quiff
        hair=dict(hair=[(0, '#b07c30'), (0.25, '#e0b458'), (0.55, '#f6d888'), (0.8, '#fdeab4'), (1, '#fffaea')],
                  shade='#dcc29a', outline='#7a5422', rim='#8a6a3a', scalp='#c99a48', seed=11),
        brow='#6e4e26', brow_thicken=4, brow_tilt=9,            # darker gold-brown; sharper, subtly arched outer ends
        lash='#3a2a1c',
        iris='#b9822e', iris_val=1.05,                  # amber / hazel
        jaw=0.0, chin=0.0,
        # v3 face (owner, 2026-12-02, second request): mature, alluring, cat-like. Stays on the CC0 base head (its
        # pointed chin), pushed hard the other way: longer, narrower face, angular jaw, defined high cheekbones,
        # sharper chin; narrow elongated eyes with clearly upturned outer corners; higher refined nose bridge;
        # defined lips with a cupid's bow. Makeup: elongated liner with an upward wing, bronze/champagne lid,
        # darker outer V (subtle smoke), refined lower lash line.
        # chin v3.1 (owner, 2026-12-02): wider, blunter tip, smoother jaw-to-chin line (was chin_narrow=0.15, chin_len=0.004, jaw=-0.02)
        face=dict(face_len=0.010, jaw=-0.008, chin_narrow=-0.24, chin_len=0.0008, chin_fwd=0.0025,
                  eye_w=1.12, eye_h=0.78, eye_tilt=11.0, eye_outer_lift=0.003,
                  nose_bridge=0.008, nose_tip=0.003, nose_tip_w=-0.10,
                  cheek_out=0.0045, cheek_up=0.0015, cheek_fwd=0.0008, cheek_hollow=0.004,   # small fwd bump: no toon-shade band under the eyes
                  upper_lip=0.0015, lower_lip=0.001, mouth_w=0.04,
                  skin_gain=(1.012, 0.995, 0.955), skin_sat=1.0, lip=('#c97f76', 0.17, 1.0), smirk=0.45, eye_smile=0.8,
                  liner=dict(thicken=2, color='#14100e', wing=2),
                  makeup=dict(shadow='#c9a06a', alpha=0.32, height=0.8, outer=0.8, outer_color='#5a3626',
                              lower=0.22, lower_color='#4a3024', lift=10)),
        accent='#8c1f3c',                               # burgundy
    ),
}


# design candidates compared on rendered previews before choosing (python men.py --candidates DIR)
CANDIDATES = {
    'haeon': {'A_regroomed_side_part': {'groom': 'regroom_side_part'}, 'B_generated_side_part': {'groom': 'side_part'}, 'C_curtain_bangs': {}},
    'yul': {'A_generated_pompadour': {'groom': 'pompadour'},
            'B_stock_waved_quiff': {'groom': 'hybrid'},
            'C_layered_waved_quiff': {'groom': 'hybrid', 'hair_from': 'assets/characters/ryu/model.vrm'}},
}


def mat_by_suffix(g, suffix):
    for p in g.j['meshes'][g.mesh_index('Face.baked')]['primitives']:     # the face material actually in use
        if g.j['materials'][p['material']]['name'].endswith(suffix): return p['material']
    for i, m in enumerate(g.j['materials']):
        if m['name'].endswith(suffix) and not m['name'].startswith('ID_'): return i
    raise KeyError(suffix)


def recolor_iris(g, hue, val=1.0):
    mi = mat_by_suffix(g, '_EyeIris_00_EYE')
    ops.recolor_texture_of(g, mi, '_MainTex', lambda im: ops.hue_shift_to(
        im, hue, mask_fn=lambda a: (a[..., :3].max(-1) - a[..., :3].min(-1)) > 0.06, sat_scale=0.95, val_scale=val))


def style_brows(g, color, thicken=2, tilt=0):
    """natural male brows: slightly thicker strokes (alpha dilated vertically), optional arch (outer ends up)"""
    mi = mat_by_suffix(g, '_FaceBrow_00_FACE')

    def fn(im):
        im = im.convert('RGBA'); a = np.asarray(im).astype(float)
        al = Image.fromarray(a[..., 3].astype(np.uint8))
        for _ in range(thicken): al = al.filter(ImageFilter.MaxFilter(3))
        A_ = np.asarray(al).astype(float)
        A_ = np.maximum(A_ * 0.92, a[..., 3])                 # keep the original stroke core crisp
        if tilt:
            H, W = A_.shape; out = np.zeros_like(A_)
            for x in range(W):                                  # each brow occupies one half; outer end = image edge
                u = abs(x - W / 2) / (W / 2)                    # 0 at the inner (centre) ends, 1 at the outer ends
                dy = int(round(-tilt * max(u - 0.45, 0) / 0.55 * (1 - max(u - 0.8, 0) * 2.5)))
                out[:, x] = np.roll(A_[:, x], dy)
            A_ = out
        rgb = np.ones(A_.shape + (3,)) * 255
        return Image.fromarray(np.concatenate([rgb, A_[..., None]], -1).astype(np.uint8), 'RGBA')
    ops.recolor_texture_of(g, mi, '_MainTex', fn)
    ops.set_mtoon(g, mi, color=color, shade=color)


def face_height(g):
    p = g.j['meshes'][g.mesh_index('Face.baked')]['primitives'][0]
    P = g.acc(p['attributes']['POSITION']); return float(P[:, 1].max() - P[:, 1].min())


def transplant_hair(g, src_path, name='ID_Hair'):
    """bring another VRoid model's hair onto this head (aligned at the head bone, scaled by face height)"""
    src = GLB(A(src_path))
    Hs = src.world_matrices()[src.node_index('J_Bip_C_Head')][:3, 3]
    Hd = g.world_matrices()[g.node_index('J_Bip_C_Head')][:3, 3]
    k = face_height(g) / face_height(src)
    n = len(src.j['meshes'][src.mesh_index('Hair001.baked')]['primitives'])
    ops.transplant(g, src, 'Hair001.baked', list(range(n)), lambda P, N: ((P - Hs) * k + Hd, N), name, prefix='IDH_')
    ops.remove_prims(g, 'Hair001.baked', lambda i, p, m: True)
    groom.consolidate(g, name)
    return name


def make_hair(g, c):
    """the hair recipe: a generated groom, re-groomed stock hair, or stock/transplanted hair + generated quiff"""
    kind = c['groom']; pal = c['hair']
    if kind in groom.STYLES:                              # fully generated groom (replaces the stock hair)
        ops.remove_prims(g, 'Hair001.baked', lambda i, p, m: True)
        groom.apply(g, kind, pal); return
    if kind in REGROOMS:                                  # artist-made stock locks, re-groomed
        h = groom.regroom(g, REGROOMS[kind])
        groom.recolor_stock_hair(g, 'Hair001.baked', pal['hair'], pal['shade'])
        groom.paint_scalp(g, h, pal['scalp'], c.get('hairline')); return
    if kind == 'curtain':                                 # HAEON v2: stock back/crown + generated long soft bangs
        groom.regroom(g, groom.front_bangs_drop(c.get('drop_az', 70), rear_spikes=True))
        groom.wave_comb(g, 'Hair001.baked', amp_az=2.5, amp_r=0.0015, seed=4)     # soften the stock back locks slightly
        groom.recolor_stock_hair(g, 'Hair001.baked', pal['hair'], pal['shade'])
        groom.apply(g, c.get('front_style', 'curtain_front'), pal); return
    if kind.startswith('hybrid'):                         # stock back/sides (waved) + generated quiff in front
        mesh = transplant_hair(g, c['hair_from']) if c.get('hair_from') else 'Hair001.baked'
        groom.regroom(g, groom.front_bangs_drop(), mesh=mesh)
        groom.regroom(g, groom.sweep_back_sides, mesh=mesh)
        groom.wave_comb(g, mesh, amp_az=c.get('wave_az', 7.0), amp_r=c.get('wave_r', 0.004), select=lambda L: abs(L['az']) >= 120)
        groom.wave_comb(g, mesh, amp_az=3.0, amp_r=0.002, select=lambda L: abs(L['az']) < 120, seed=9)
        groom.recolor_stock_hair(g, mesh, pal['hair'], pal['shade'])
        groom.apply(g, 'quiff', pal); return
    raise ValueError(kind)


def shape_face(g, jaw=0.0, chin=0.0):
    """subtle face shaping on the base geometry (expression morphs are deltas, so they stay valid).
    jaw: relative lower-face width change (+ fuller, - slimmer); chin: metres of extra chin length.
    Fades to zero near the face mesh boundary (neck seam, ears) so no seam can open."""
    if not jaw and not chin: return
    me = g.j['meshes'][g.mesh_index('Face.baked')]
    p0 = me['primitives'][0]
    P = g.acc(p0['attributes']['POSITION']).astype(float)
    H = g.world_matrices()[g.node_index('J_Bip_C_Head')][:3, 3]
    k = face_height(g) / 0.244                             # stock male face height ~0.244 m
    skin = [p for p in me['primitives'] if 'Face_00_SKIN' in g.j['materials'][p['material']]['name']]
    I = np.concatenate([g.acc(p['indices']).astype(np.int64).reshape(-1, 3) for p in skin])
    key = np.round(P * 2e4).astype(np.int64); _, mid = np.unique(key, axis=0, return_inverse=True); mid = mid.reshape(-1)
    E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); Em = np.sort(mid[E], 1)
    u, inv, cnt = np.unique(Em, axis=0, return_inverse=True, return_counts=True)
    bnd = np.unique(u[cnt == 1]); Bp = np.array([P[mid == b][0] for b in bnd])
    used = np.unique(I)
    Q = P[used] - H
    d = np.min(np.linalg.norm(Q[:, None, :] - (Bp - H)[None, ::2, :], axis=2), 1)
    fade = np.clip(d / (0.025 * k), 0, 1) ** 2
    wl = np.clip((0.03 * k - Q[:, 1]) / (0.05 * k), 0, 1)            # lower face (below the cheekbones)
    front = np.clip((-Q[:, 2] + 0.01 * k) / (0.04 * k), 0, 1) * np.clip((0.085 * k - np.abs(Q[:, 0])) / (0.02 * k), 0, 1)
    w = wl * front * fade
    Q[:, 0] *= 1 + jaw * w
    chin_w = w * np.clip(1 - np.abs(Q[:, 0]) / (0.05 * k), 0, 1)
    Q[:, 1] -= chin * chin_w
    P[used] = Q + H
    g.set_acc(p0['attributes']['POSITION'], P.astype(np.float32))
    print(f'  face shaped: jaw {jaw:+.3f}, chin {chin * 1000:+.1f} mm on {int((w > 0.01).sum())} verts')


def build_identity(cid, base=BASE, overrides=None, out=None):
    c = copy.deepcopy(IDOLS[cid]); c.update(overrides or {})
    print(f'{c["name"]} <- {base}')
    g = GLB(A(base))
    ops.scale_model(g, c['height'])
    if c.get('face_from'): face_transfer.transfer(g, A(c['face_from']))   # different base head (geometry, morphs, textures)
    if c.get('face'): face_sculpt.apply(g, c['face'])          # sculpt before the groom so the hair fits the new face
    make_hair(g, c)
    shape_face(g, c.get('jaw', 0.0), c.get('chin', 0.0))
    recolor_iris(g, c['iris'], c.get('iris_val', 1.0))
    style_brows(g, c['brow'], c.get('brow_thicken', 2), c.get('brow_tilt', 0))
    liner = (c.get('face') or {}).get('liner', {}).get('color')
    for suf in ('_FaceEyelash_00_FACE',) + (() if liner else ('_FaceEyeline_00_FACE',)):
        mi = mat_by_suffix(g, suf); ops.set_mtoon(g, mi, color=c['lash'], shade=c['lash'])
    g.j['extensions']['VRM']['meta']['title'] = f'{c["name"]} (STEM POP)'
    ops.prune_spring_groups(g)
    out = out or A(f'assets/characters/{cid}/model.vrm')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    g.save(out); print('  wrote', os.path.relpath(out, ROOT), f'{os.path.getsize(out) / 1e6:.1f} MB')
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only'); ap.add_argument('--candidates')
    a = ap.parse_args()
    for cid in IDOLS:
        if a.only and cid != a.only: continue
        if a.candidates:
            for tag, ov in CANDIDATES[cid].items():
                build_identity(cid, overrides=ov, out=os.path.join(a.candidates, f'{cid}_{tag}.vrm'))
            continue
        build_identity(cid)
