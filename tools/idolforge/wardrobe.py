#!/usr/bin/env python3
"""STEM POP wardrobe: put a character (face + hair) into a stock VRoid stage outfit.

  .venv/bin/python tools/idolforge/wardrobe.py [--only seol|bomi] [--outfit stage_dress|cyber_suit]

Characters: SEOL and BOMI (identity = their saved models assets/characters/{seol,bomi}/model.vrm, built by
build_idols.py and restored from the private release). Only the outfit changes; HANA/SHINO are not touched.

Why: hand-built procedural costumes looked awkward. The stock VRoid sample outfits were designed by
professional artists and already look like idol stage wear, so we reuse them as presets. VRoid female
avatars share face topology (same vertices, UVs and 41 morph targets) and body topology/UVs, so instead of
moving clothes onto a body (which loses the parts of an outfit painted on the skin atlas, e.g. stockings)
we "head swap": keep the DONOR's body + outfit exactly as designed and bring in the IDENTITY's face geometry,
expression morphs, face/eye textures and hair. face.js expressions work unchanged.

Outputs: assets/characters/<id>/outfits/<outfit>.vrm (gitignored, deterministic; listed in assets/cast.json).
Inputs: the stock VRMs from assets/manifest.tsv (donors) + the SEOL/BOMI identity models (checksums in
assets/checksums.sha256). The donor body is scaled so each idol keeps her own height.

Coverage (P0, docs/QUALITY_STANDARDS.md Q1): each outfit declares extra opaque layers that are painted on
the donor skin atlas at build time (bodysuit under-layer, leggings). The renderer additionally paints its
opaque dance safety shorts (character.js addSafetyShorts) on every female model, so every skirt has shorts.
"""
import sys, os, argparse, json
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import GLB, prim_geometry
import ops
import garments

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
A = lambda p: os.path.join(ROOT, p)

# ------------------------------------------------------------------ the wardrobe (single source of truth)
# donor: stock VRM whose outfit is the preset. coverage: opaque layers added on top of the preset.
OUTFITS = {
    'stage_dress': dict(
        donor='assets/characters/hana/model.vrm',          # VRoid AvatarSample_G idol dress
        label='Pastel stage dress',
        mood='bright, sweet, hopeful: intro, chorus, pink/white/garden sets, ending',
        coverage=[],                                        # knee-length skirt + renderer safety shorts
    ),
    'cyber_suit': dict(
        donor='assets/characters/vita/model.vrm',          # VRoid AvatarSample_F futuristic stage suit
        label='Cyber stage suit',
        mood='cool, powerful, futuristic: rap, drops, neon/black/holo sets',
        coverage=['bodysuit'],                              # opaque under-layer fills the chest/side/midriff cut-outs
    ),
    'academy': dict(
        donor='assets/characters/shino/model.vrm',         # VRoid Sendagaya Shino school uniform (VRoid Hub license)
        label='Academy uniform',
        mood='neat, studious: presenter scenes beside boards, classroom/library sets',
        coverage=['tights'],                                # short pleated skirt: opaque dark tights + runtime shorts
    ),
    'casual': dict(
        donor='assets/sources/avatarsample_e.vrm',          # VRoid AvatarSample_E cottage one-piece (VRoid Hub license)
        label='Casual cottage dress',
        mood='soft, everyday: narrative scenes (library, garden, street, window)',
        coverage=[],
    ),
}

# Per character: identity source + one colourway per outfit (hue maps keep each member's signature colour).
# recolor: list of (hue_from_deg, hue_to_deg, width_deg) applied to the outfit textures (clothes, shoes, and
# outfit parts painted on the donor skin atlas). Skin tones are protected by a hue/saturation guard.
# hair: identity meshes carried over (hair with its spring chains, earrings); everything else comes from the donor.
CHARACTERS = {
    'seol': dict(
        identity='assets/characters/seol/identity_base.vrm',  # pre-final identity (black high ponytail, sapphire eyes); final look applied by experiments/group_refine/finalize_group.py
        hair=['Hair001.baked', 'Ponytail', 'SEOL_EarHoops'],
        accent='#4a72b4',                                    # signature cobalt
        looks={
            'stage_dress': dict(recolor=[(325, 222, 40), (270, 232, 25)], sparkle='#bcd0ff'),   # pink -> cobalt/sky, lilac -> periwinkle
            'cyber_suit': dict(recolor=[(190, 218, 30)], sparkle='#a9c4ff'),                    # cyan -> cobalt blue
            'academy': dict(recolor=[(195, 222, 30)], sparkle=None),                          # sky bow -> cobalt; navy vest kept
            'casual': dict(recolor=[(95, 226, 45)], sparkle=None),                            # spring green -> sky/cobalt
        }),
    'bomi': dict(
        identity='assets/characters/bomi/identity_base.vrm',  # pre-final identity; the final look (V4 face + hair A) is applied afterwards by experiments/bomi_hair/finalize_bomi.py
        hair=['Bob'],
        accent='#c98089',                                    # signature dusty rose
        looks={
            'stage_dress': dict(recolor=[], sparkle='#ffd6e4'),                                 # the preset's own rose/cream
            'cyber_suit': dict(recolor=[(200, 335, 45)], sparkle='#ffc4dc'),                   # cyan/blue -> rose pink
            'academy': dict(recolor=[(228, 345, 50), (195, 335, 30)], sparkle=None),          # navy vest -> wine rose, bow -> pink
            'casual': dict(recolor=[(95, 345, 45)], sparkle=None),                            # spring green -> rose
        }),
}


# ------------------------------------------------------------------ helpers
def head_pos(g):
    return g.world_matrices()[g.node_index('J_Bip_C_Head')][:3, 3].copy()


def mesh_prims(g, name):
    return g.j['meshes'][g.mesh_index(name)]['primitives']


def swap_face(dst, src):
    """replace dst's face geometry + morphs with src's (same topology), aligned at the head bone; the neck
    rim keeps dst's positions so it still meets dst's body. Materials (eyes, brows, skin) come from src."""
    Hs, Hd = head_pos(src), head_pos(dst)
    ps, pd = mesh_prims(src, 'Face.baked'), mesh_prims(dst, 'Face.baked')
    assert len(ps) == len(pd)
    Pd, Nd, UVd, Jd, Wd, _ = prim_geometry(dst, pd[0])
    Ps, Ns, UVs, *_ = prim_geometry(src, ps[0])
    assert len(Ps) == len(Pd) and np.abs(UVs - UVd).max() < 1e-5, 'face topology differs'
    # weight on the head bone (vs neck): 1 = rigid head region, 0 = neck rim that joins the body
    skin = dst.j['skins'][[n for n in dst.j['nodes'] if n.get('mesh') == dst.mesh_index('Face.baked')][0]['skin']]
    jn = [dst.j['nodes'][k]['name'] for k in skin['joints']]
    head_ids = np.array([('Head' in n) or ('Eye' in n) or ('Face' in n) for n in jn])
    wh = (Wd * head_ids[Jd]).sum(1) / np.maximum(Wd.sum(1), 1e-8)
    a = np.clip((wh - 0.5) / 0.5, 0, 1) ** 1.5
    Pn = Pd + a[:, None] * ((Ps - Hs + Hd) - Pd)
    Nn = ops.safe_normals(Nd + a[:, None] * (Ns - Nd))
    done = set()
    def put(acc, arr):
        if acc in done: return
        done.add(acc); dst.set_acc(acc, arr.astype(np.float32))
    put(pd[0]['attributes']['POSITION'], Pn)
    put(pd[0]['attributes']['NORMAL'], Nn)
    for t_s, t_d in zip(ps[0].get('targets', []), pd[0].get('targets', [])):
        for k in ('POSITION', 'NORMAL'):
            if k in t_d and k in t_s:
                put(t_d[k], src.acc(t_s[k]) * (a[:, None] if k == 'POSITION' else 1))
    # materials: copy each src face material and point dst prims at it
    cache, tex = {}, {}
    for p_s, p_d in zip(ps, pd):
        mi = p_s['material']
        if mi not in cache: cache[mi] = ops.copy_material(dst, src, mi, 'ID_', tex_cache=tex)
        p_d['material'] = cache[mi]
    print(f'  face: {len(Pd)} verts, {len(pd[0].get("targets", []))} morphs, neck rim kept on {int((a < 0.99).sum())} verts')


def swap_hair(dst, src, meshes):
    """drop dst hair, transplant src's hair meshes (with their spring chains) and its HairBack scalp texture"""
    ops.remove_prims(dst, 'Hair001.baked', lambda i, p, m: True)
    Hs, Hd = head_pos(src), head_pos(dst)
    for k, name in enumerate(meshes):
        n = len(mesh_prims(src, name))
        if n == 0: continue
        ops.transplant(dst, src, name, list(range(n)), lambda P, N: (P - Hs + Hd, N), f'ID_{name}', prefix=f'ID{k}_')
    # scalp shell lives in Body.baked (same geometry in every VRoid female); swap its material
    src_hb = [p for p in mesh_prims(src, 'Body.baked') if 'HairBack' in src.j['materials'][p['material']]['name']]
    if src_hb:
        mi = ops.copy_material(dst, src, src_hb[0]['material'], 'ID_')
        for p in mesh_prims(dst, 'Body.baked'):
            if 'HairBack' in dst.j['materials'][p['material']]['name']: p['material'] = mi


def match_skin_tone(dst, src):
    """tint the donor body skin atlas toward the identity's face skin so the neck seam is invisible"""
    B = garments.Body(dst)
    def face_skin(g):
        mi = [p['material'] for p in mesh_prims(g, 'Face.baked') if 'Face_00_SKIN' in g.j['materials'][p['material']]['name']][0]
        img = np.asarray(g.image(g.tex_image(g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']['_MainTex']))).astype(float)
        P, N, UV, *_ = prim_geometry(g, mesh_prims(g, 'Face.baked')[0])
        I = g.acc([p for p in mesh_prims(g, 'Face.baked') if 'Face_00_SKIN' in g.j['materials'][p['material']]['name']][0]['indices'])
        S = img.shape[0]; uv = UV[np.unique(I)]
        px = img[np.clip((uv[:, 1] * S).astype(int), 0, S - 1), np.clip((uv[:, 0] * S).astype(int), 0, S - 1), :3]
        return np.median(px, 0) / 255.0
    want = face_skin(src); have = face_skin(dst)
    gain = want / np.maximum(have, 1e-3)
    if np.abs(gain - 1).max() < 0.02:
        print('  skin tone already matches'); return
    print('  skin gain', gain.round(3))
    mi = dst.mat_index(B.skin_mat)
    def tint(im):
        a = np.asarray(im).astype(float) / 255.0
        rgb = a[..., :3]
        mx, mn = rgb.max(-1), rgb.min(-1)
        hue_ok = (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 1] >= rgb[..., 2] - 0.02)   # warm skin-like pixels only
        sat = (mx - mn) / np.maximum(mx, 1e-3)
        m = (hue_ok & (sat < 0.45) & (mx > 0.45)).astype(float)[..., None]
        rgb = rgb * (1 - m) + np.clip(rgb * gain, 0, 1) * m
        return Image.fromarray((np.concatenate([rgb, a[..., 3:]], -1) * 255).round().astype(np.uint8), 'RGBA')
    for prop in ('_MainTex', '_ShadeTexture'):
        ops.recolor_texture_of(dst, mi, prop, tint)


def hue_remap(im, maps, protect_skin=False):
    """rotate hues around each (from, to, width) centre; saturation-weighted so whites/blacks stay put"""
    a = np.asarray(im).astype(float) / 255.0
    rgb = a[..., :3]
    hsv = np.asarray(Image.fromarray((rgb * 255).astype(np.uint8), 'RGB').convert('HSV')).astype(float) / 255.0
    h, s, v = hsv[..., 0] * 360, hsv[..., 1], hsv[..., 2]
    h2 = h.copy()
    for hf, ht, w in maps:
        d = (h - hf + 180) % 360 - 180
        m = np.clip(1 - np.abs(d) / w, 0, 1) ** 0.5 * np.clip(s / 0.12, 0, 1)
        if protect_skin:
            m *= ~((h > 5) & (h < 45) & (s < 0.55))            # leave skin tones alone
        h2 = np.where(m > 0, (h + m * ((ht - hf + 180) % 360 - 180)) % 360, h2)
    out = np.stack([h2 / 360, s, v], -1)
    rgb2 = np.asarray(Image.fromarray((out * 255).round().astype(np.uint8), 'HSV').convert('RGB')).astype(float) / 255
    return Image.fromarray((np.concatenate([rgb2, a[..., 3:]], -1) * 255).round().astype(np.uint8), 'RGBA')


def unique_props(g, mi, props):
    """texture properties of a material that point at distinct textures (recolor_texture_of retargets
    every property sharing a texture, so recolouring a shared one twice would apply the change twice)"""
    tp = g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']
    seen, out = set(), []
    for p in props:
        if p in tp and tp[p] not in seen: seen.add(tp[p]); out.append(p)
    return out


def add_sparkle(g, tint):
    """stage sparkle on every outfit fabric: additive crystal matcap (glints that move with the view) + a
    sequin normal map, so the stock costume catches light like a real stage outfit"""
    if not tint: return
    import stage
    cap = g.add_image(stage.matcap('crystal', tint=tint, strength=0.55), 'WARDROBE_sparkle_matcap')
    seq = g.add_image(stage.sequin_normal_map(W=1024, cell=9, tilt=0.45, seed=11), 'WARDROBE_sequins')
    n = 0
    for mi, m in enumerate(g.j['materials']):
        nm = m['name']
        if 'CLOTH' not in nm or nm.startswith('ID'): continue
        vm = g.j['extensions']['VRM']['materialProperties'][mi]
        vm['textureProperties']['_SphereAdd'] = cap
        if '_BumpMap' not in vm['textureProperties']:      # keep a preset's own normal map
            vm['textureProperties']['_BumpMap'] = seq
            vm.setdefault('keywordMap', {})['_NORMALMAP'] = True
            vm.setdefault('floatProperties', {})['_BumpScale'] = 0.6
            m['normalTexture'] = {'index': seq, 'texCoord': 0}
        n += 1
    print(f'  sparkle on {n} outfit materials')


def recolor_outfit(g, maps):
    if not maps: return
    cache = {}
    for mi, m in enumerate(g.j['materials']):
        nm = m['name']
        if nm.startswith('ID_') or 'HAIR' in nm or 'FACE' in nm or 'EYE' in nm: continue
        if 'CLOTH' in nm:
            for prop in unique_props(g, mi, ('_MainTex', '_ShadeTexture')):
                ops.recolor_texture_of(g, mi, prop, lambda im: hue_remap(im, maps), cache)
            vm = g.j['extensions']['VRM']['materialProperties'][mi]
            for k in ('_Color', '_ShadeColor', '_EmissionColor', '_RimColor'):
                if k in vm.get('vectorProperties', {}):
                    c = vm['vectorProperties'][k]
                    px = Image.fromarray((np.clip(np.array([[c[:3]]]), 0, 1) * 255).astype(np.uint8), 'RGB').convert('RGBA')
                    c2 = np.asarray(hue_remap(px, maps))[0, 0, :3] / 255.0
                    vm['vectorProperties'][k] = [float(x) for x in c2] + list(c[3:])
        elif 'SKIN' in nm and 'Body' in nm:                 # outfit parts painted on the skin atlas
            for prop in unique_props(g, mi, ('_MainTex', '_ShadeTexture')):
                ops.recolor_texture_of(g, mi, prop, lambda im: hue_remap(im, maps, protect_skin=True), cache)


def cover_bodysuit(g, color='#141a2e'):
    """opaque under-layer: paint every torso skin texel from the hips to just under the collarbone, plus the
    upper arms' inner side, in a dark stage-bodysuit colour. Fills cut-outs of revealing presets."""
    B = garments.Body(g)
    hip = B.b('J_Bip_C_Hips')[1]; uc = B.b('J_Bip_C_UpperChest')[1]; neck = B.b('J_Bip_C_Neck')[1]
    top = uc + 0.55 * (neck - uc)
    torso = np.array([B.has(i, 'Hips', 'Spine', 'Chest', 'UpperChest', 'Bust') for i in range(len(B.P))])
    m = torso & (B.P[:, 1] < top) & (B.P[:, 1] > hip - 0.12)
    col = ops.hex_rgb(color)
    def fn(tx):
        n = len(tx['p'])
        sheen = 0.06 * np.clip(tx['n'][:, 1], 0, 1)[:, None]
        return np.concatenate([np.clip(np.tile(col, (n, 1)) + sheen, 0, 1), np.ones((n, 1))], 1)
    paint_skin_layer(B, m, fn)
    print(f'  bodysuit under-layer on {int(m.sum())} torso verts')


def paint_skin_layer(B, vmask, color_fn):
    """composite an opaque layer onto the body skin atlas in both the base and MToon shade textures"""
    g = B.g
    mi = g.mat_index(B.skin_mat)
    tp = g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']
    keep = vmask[B.T].any(1)
    size = g.image(g.tex_image(tp['_MainTex'])).size[0]
    over = garments.bake(B.UV, B.T[keep], {'p': B.P, 'n': B.N, 'm': vmask.astype(float)}, color_fn, size=size, dilate=4)
    cache = {}
    for prop in unique_props(g, mi, ('_MainTex', '_ShadeTexture')):
        def comp(im, prop=prop):
            o = over if im.size == over.size else over.resize(im.size)
            if prop == '_ShadeTexture':             # darker in shadow
                arr = np.asarray(o).astype(float); arr[..., :3] *= 0.7; o = Image.fromarray(arr.astype(np.uint8), 'RGBA')
            return Image.alpha_composite(im, o)
        ops.recolor_texture_of(g, mi, prop, comp, cache)


def cover_tights(g, color='#1b1a24', alpha=0.94):
    """opaque school tights: every leg/hip skin texel from just above the hip joint down to the ankle, in a dark
    knit colour with a soft sheen along the shin/thigh fronts (keeps the leg shape readable). Covers the short
    uniform skirt's whole under-area in addition to the renderer's safety shorts."""
    B = garments.Body(g)
    hip = B.b('J_Bip_C_Hips')[1]
    legs = np.array([B.has(i, 'UpperLeg', 'LowerLeg', 'Foot', 'Hips') for i in range(len(B.P))])
    m = legs & (B.P[:, 1] < hip + 0.03)
    col = np.array(ops.hex_rgb(color))
    def fn(tx):
        n = len(tx['p'])
        front = np.clip(-tx['n'][:, 2], 0, 1) ** 2                      # sheen on surfaces facing forward
        rgb = np.clip(col[None, :] + 0.07 * front[:, None], 0, 1)
        return np.concatenate([rgb, np.full((n, 1), alpha)], 1)
    paint_skin_layer(B, m, fn)
    print(f'  tights on {int(m.sum())} leg verts')


COVERAGE = {'bodysuit': cover_bodysuit, 'tights': cover_tights}


def build(cid, outfit):
    ch, of = CHARACTERS[cid], OUTFITS[outfit]
    look = ch['looks'][outfit]
    print(f'{cid.upper()} in {outfit} <- donor {of["donor"]}')
    g = GLB(A(of['donor']))
    src = GLB(A(ch['identity']))
    s = head_pos(src)[1] / head_pos(g)[1]                 # keep the idol's own height
    ops.scale_model(g, s); print(f'  donor scaled x{s:.3f}')
    swap_face(g, src)
    swap_hair(g, src, ch['hair'])
    match_skin_tone(g, src)
    recolor_outfit(g, look.get('recolor', []))
    add_sparkle(g, look.get('sparkle'))
    for c in of['coverage']: COVERAGE[c](g)
    g.j['extensions']['VRM']['meta']['title'] = f'{cid.upper()} / {of["label"]} (STEM POP)'
    ops.prune_spring_groups(g)
    out = A(f'assets/characters/{cid}/outfits/{outfit}.vrm')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    g.save(out); print('  wrote', os.path.relpath(out, ROOT), f'{os.path.getsize(out) / 1e6:.1f} MB')
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--only'); ap.add_argument('--outfit')
    a = ap.parse_args()
    for cid in CHARACTERS:
        if a.only and cid != a.only: continue
        for outfit in CHARACTERS[cid]['looks']:
            if a.outfit and outfit != a.outfit: continue
            build(cid, outfit)
