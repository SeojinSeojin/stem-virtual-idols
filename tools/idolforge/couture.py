"""Wardrobe v2 garment construction (collections): knitwear from transferred donor garments, flowing skirts with
real fold geometry, garment cuts, and small bone-anchored accessories.

Design rules learnt from the v3 costumes the owner rejected (docs/CHARACTERS.md history): no skin-tight painted
shells, no flat single-colour cloth. Tops come from professionally modelled VRoid garments (transfer.py keeps
their volume and fold shading); new pieces (skirts) get real geometric folds and gentle shading.
All builders are deterministic (no RNG without a fixed seed).
"""
import numpy as np
from PIL import Image
from glb import prim_geometry
import garments
import ops
import stage

C = garments.C


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ material recipes (MToon-compatible)
# Every recipe is plain MToon (VRM 0.x): base/shade textures, shade colour, rim, matcap (_SphereAdd), outline.
# No Blender-only nodes, so they render identically in three-vrm.
MATERIALS = {
    #            shade multiplier       rim colour / rim lift        matcap kind, strength       outline
    'knit':     dict(shade=(0.80, 0.78, 0.84), rim=0.22, cap=('satin', 0.18), outline=0.035, toony=0.55),
    'cotton':   dict(shade=(0.82, 0.82, 0.88), rim=0.12, cap=None, outline=0.04, toony=0.7),
    'wool':     dict(shade=(0.76, 0.76, 0.82), rim=0.15, cap=('satin', 0.1), outline=0.04, toony=0.6),
    'satin':    dict(shade=(0.78, 0.76, 0.84), rim=0.18, cap=('satin', 0.45), outline=0.035, toony=0.5),
    'chiffon':  dict(shade=(0.84, 0.82, 0.88), rim=0.25, cap=('satin', 0.25), outline=0.02, toony=0.45),
    'leather':  dict(shade=(0.62, 0.62, 0.70), rim=0.3, cap=('satin', 0.6), outline=0.04, toony=0.6),
    'velvet':   dict(shade=(0.55, 0.52, 0.62), rim=0.45, cap=('satin', 0.12), outline=0.04, toony=0.4),
    'denim':    dict(shade=(0.76, 0.78, 0.86), rim=0.1, cap=None, outline=0.04, toony=0.7),
}


def apply_material(g, mi, recipe, rim_hex=None, tint='#ffffff'):
    R = MATERIALS[recipe]
    vm = g.j['extensions']['VRM']['materialProperties'][mi]
    fp = vm.setdefault('floatProperties', {}); vp = vm.setdefault('vectorProperties', {})
    vp['_Color'] = [1, 1, 1, 1]
    vp['_ShadeColor'] = list(R['shade']) + [1]
    fp['_ShadeToony'] = R['toony']; fp['_ShadeShift'] = -0.2
    if rim_hex: vp['_RimColor'] = [float(x) * R['rim'] for x in C(rim_hex)] + [1]
    fp['_RimFresnelPower'] = 3.0; fp['_RimLift'] = 0.05
    fp['_OutlineWidth'] = R['outline']
    if R['cap']:
        kind, s = R['cap']
        vm['textureProperties']['_SphereAdd'] = g.add_image(stage.matcap(kind, tint=tint, strength=s), f'CAP_{recipe}_{tint}')
    vm['vectorProperties']['_EmissionColor'] = [0, 0, 0, 1]
    if not R.get('translucent'):
        vm['tagMap'] = {'RenderType': 'Opaque'}; vm.setdefault('keywordMap', {}).pop('_ALPHATEST_ON', None)
        vm['keywordMap'].pop('_ALPHABLEND_ON', None)
        fp['_BlendMode'] = 0; fp['_ZWrite'] = 1; fp['_SrcBlend'] = 1; fp['_DstBlend'] = 0
        vm['renderQueue'] = 2000
        gm = g.j['materials'][mi]; gm['alphaMode'] = 'OPAQUE'; gm.pop('alphaCutoff', None)


def set_texture(g, mi, img, name):
    ti = g.add_image(img, name)
    vm = g.j['extensions']['VRM']['materialProperties'][mi]
    vm['textureProperties']['_MainTex'] = ti; vm['textureProperties']['_ShadeTexture'] = ti
    g.j['materials'][mi]['pbrMetallicRoughness']['baseColorTexture'] = {'index': ti, 'texCoord': 0}
    g.j['materials'][mi]['name'] = vm['name'] = name
    return ti


# ------------------------------------------------------------------ knitwear

def knit_texture(g, piece, st, B):
    """re-design a transferred garment as knitwear. Colour = design(3D rest position) x the source texture's
    luminance (keeps the artist's folds, seams, cuffs). st keys:
      color, cuff (rib bands colour), rib (rib pitch m), rib_depth, cable (bool: front cable panels),
      placket (hex or None), buttons (hex or None), n_buttons, button_top/bottom (y offsets from neck),
      neckline_trim (hex), pattern_scale"""
    mi = piece['mat']
    tp = g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']
    orig = np.asarray(g.image(g.tex_image(tp['_MainTex'])).convert('RGBA')).astype(float) / 255
    lum = ops.luminance(orig)
    med = np.median(lum[orig[..., 3] > 0.5])
    P, I, UV = piece['P'], piece['I'], piece['UV']
    N = garments.vertex_normals(P, I, piece['mid'])
    neck = B.b('J_Bip_C_Neck'); hips = B.b('J_Bip_C_Hips')
    shoulder_x = abs(B.b('J_Bip_L_UpperArm')[0])
    u = np.unique(I); hem = P[u][np.abs(P[u, 0]) < shoulder_x * 0.8, 1].min()
    wrist = abs(B.b('J_Bip_L_Hand')[0])
    base = np.array(C(st['color'])); cuffc = np.array(C(st.get('cuff', st['color'])))
    pitch = st.get('rib', 0.0055); depth = st.get('rib_depth', 0.10)

    def fn(tx):
        q, n = tx['p'], tx['n']
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        ax = np.abs(x)
        arm = ax > shoulder_x * 0.92
        # rib direction: vertical wales on the body, wales along the arm on sleeves (stripes around the arm)
        ang_arm = np.arctan2(q[:, 2] - B.b('J_Bip_L_UpperArm')[2], q[:, 1] - B.b('J_Bip_L_UpperArm')[1])
        body_coord = np.where(np.abs(n[:, 0]) > 0.7, z, x)
        coord = np.where(arm, ang_arm * 0.05, body_coord)
        rib = 0.5 + 0.5 * np.cos(2 * np.pi * coord / pitch)
        shade = 1 - depth * rib ** 2
        col = base[None, :] * shade[:, None]
        if st.get('cable'):
            # two cable panels on the front: twisted rope = phase-shifted sine ladders
            front = (n[:, 2] < -0.3) & ~arm
            for cx in (-0.055, 0.055):
                dx = (x - cx) / 0.018
                tw = np.sin((y - neck[1]) / 0.022 * np.pi)
                rope = np.clip(1 - np.abs(dx - 0.45 * tw), 0, 1) ** 1.5 + np.clip(1 - np.abs(dx + 0.45 * tw), 0, 1) ** 1.5
                edge = np.clip(1 - np.abs(np.abs(dx) - 1.25) / 0.18, 0, 1)
                m = front & (np.abs(dx) < 1.5) & (y < neck[1] - 0.09)
                col = np.where(m[:, None], col * (0.95 + 0.07 * np.clip(rope, 0, 1))[:, None] * (1 - 0.06 * edge)[:, None], col)
        # ribbed bands (hem, cuffs) slightly deeper colour and finer rib
        band_m = ((~arm) & (y < hem + st.get('hem_band', 0.045))) | (arm & (ax > wrist - st.get('cuff_band', 0.06)))
        finer = 1 - 0.16 * (0.5 + 0.5 * np.cos(2 * np.pi * coord / (pitch * 0.6))) ** 2
        col = np.where(band_m[:, None], cuffc[None, :] * finer[:, None], col)
        front = (n[:, 2] < -0.15) & ~arm
        if st.get('placket'):
            pw = st.get('placket_w', 0.014)
            plk = front & (ax < pw) & (y < neck[1] - st.get('placket_top', 0.0))
            col = np.where(plk[:, None], np.array(C(st['placket']))[None, :] * (1 - 0.08 * (np.abs(ax - pw) < 0.0015))[:, None], col)
        if st.get('buttons'):
            ys = np.linspace(neck[1] - st.get('button_top', 0.11), hem + st.get('button_bottom', 0.07), st.get('n_buttons', 5))
            for by in ys:
                d = np.hypot(x, y - by)
                b = np.clip((st.get('button_r', 0.0062) - d) / 0.0011, 0, 1) * front
                hl = np.clip((0.0028 - np.hypot(x + 0.0018, y - by - 0.0018)) / 0.0012, 0, 1) * front
                col = garments.mix(col, np.array(C(st['buttons']))[None, :] * np.ones((len(q), 1)), b)
                col = garments.mix(col, np.ones((len(q), 3)), hl * 0.55)
        if st.get('neckline_trim'):
            nt = (~arm) & (y > neck[1] - st.get('trim_drop', 0.05)) & (ax < 0.085)
            col = np.where(nt[:, None], np.array(C(st['neckline_trim']))[None, :] * finer[:, None], col)
        col = col * garments.fabric_noise(q, scale=2400, amp=0.02)[:, None]
        return np.concatenate([np.clip(col, 0, 1), np.ones((len(q), 1))], 1)

    design = np.asarray(garments.bake(UV, I, {'p': P, 'n': N}, fn, size=orig.shape[0], dilate=6)).astype(float) / 255
    shade = np.clip(lum / max(med, 1e-3), 0.6, 1.12)[..., None] ** st.get('fold_gamma', 0.85)
    out = np.concatenate([np.clip(design[..., :3] * shade, 0, 1), orig[..., 3:4]], -1)
    set_texture(g, mi, Image.fromarray((out * 255 + 0.5).astype(np.uint8), 'RGBA'), st['name'])
    apply_material(g, mi, st.get('material', 'knit'), rim_hex=st.get('rim', st['color']), tint=st.get('sheen', '#ffffff'))


def v_neck_keep(B, depth, half_w, s=1.0):
    """triangle filter for transfer(): drops a front V opening (apex `depth` below the neck joint)"""
    neck = B.b('J_Bip_C_Neck')
    def keep(P, UV, I):
        T = P[I]; c = T.mean(1)
        front = c[:, 2] < neck[2] + 0.01
        top = neck[1] + 0.03
        frac = np.clip((c[:, 1] - (neck[1] - depth)) / (top - (neck[1] - depth)), 0, 1)
        inside = front & (c[:, 1] > neck[1] - depth) & (np.abs(c[:, 0]) < half_w * frac)
        return ~inside
    return keep


def crop_pre(B_src, y_keep, y_hem, below_to):
    """source-space crop: torso points below y_keep are compressed so the hem (y_hem) lands at below_to"""
    def pre(P):
        P = P.copy()
        k = (P[:, 1] < y_keep) & (np.abs(P[:, 0]) < abs(B_src.b('J_Bip_L_UpperArm')[0]) * 0.95)
        f = (y_keep - below_to) / max(y_keep - y_hem, 1e-6)
        P[k, 1] = y_keep - (y_keep - P[k, 1]) * f
        return P
    return pre


# ------------------------------------------------------------------ flowing skirt

def flowing_skirt(B, st):
    """long or midi skirt with real folds. Ring mesh from the waist to the hem, fitted to the hips/thigh
    envelope, flaring to the hem; radial folds grow toward the hem ('flute' soft godets or 'accordion' sharp
    pleats). Weights: hips at the waist, spring chains below (sway), plus a share of the nearer thigh on the
    front/back panels so walking and sitting move the hem with the legs. st keys:
      name, template, color, color2 (inner/fold shade), waistband, length (m below the hip joint),
      waist (m above hips joint), flare, folds, fold_amp, kind ('flute'|'accordion'), chains, stiffness,
      leg_front, leg_back, hem_trim, material"""
    g = B.g
    hips = B.b('J_Bip_C_Hips')
    y_top = hips[1] + st.get('waist', 0.07)
    y_hem = B.b('J_Bip_L_UpperLeg')[1] - st['length']
    cz = hips[2] + st.get('cz', 0.0)
    nth, ny = st.get('nth', 160), st.get('ny', 22)
    th = np.linspace(-np.pi, np.pi, nth, endpoint=False)
    torso_lo = np.array([B.has(i, 'Hips', 'Spine', 'UpperLeg', 'LowerLeg') for i in range(len(B.P))])
    used = np.zeros(len(B.P), bool); used[np.unique(B.T)] = True
    Q = B.P[torso_lo & used]
    if st.get('fit') is not None: Q = np.concatenate([Q, st['fit']])
    Q = Q[(Q[:, 1] < y_top + 0.03) & (np.abs(Q[:, 0]) < 0.22)]
    a = np.arctan2(Q[:, 0], -(Q[:, 2] - cz)); r = np.hypot(Q[:, 0], Q[:, 2] - cz)
    ys = y_top + (y_hem - y_top) * np.linspace(0, 1, ny) ** 1.15          # denser rows near the waist
    R = np.zeros((ny, nth))
    for i, y in enumerate(ys):
        for k, t in enumerate(th):
            d = np.angle(np.exp(1j * (a - t)))
            sel = (np.abs(d) < 0.22) & (np.abs(Q[:, 1] - y) < 0.03)
            R[i, k] = r[sel].max() if sel.any() else 0
    for i in range(1, ny): R[i] = np.maximum(R[i], R[i - 1])         # A-line: never narrower going down
    f = np.linspace(0, 1, ny)
    R = R + st.get('margin', 0.014) + st.get('flare', 0.10) * smoothstep(0.08, 1.0, f)[:, None] ** 1.2
    ker = np.array([1, 2, 3, 4, 3, 2, 1], float); ker /= ker.sum()
    for i in range(ny):
        R[i] = np.convolve(np.concatenate([R[i, -3:], R[i], R[i, :3]]), ker, 'valid')
    R[0] = R[0] - st.get('margin', 0.014) + 0.008
    for _ in range(3): R[1:-1] = 0.25 * R[:-2] + 0.5 * R[1:-1] + 0.25 * R[2:]
    for i in range(1, ny): R[i] = np.maximum(R[i], R[i - 1])
    # folds
    nf = st.get('folds', 14); amp = st.get('fold_amp', 0.02)
    grow = smoothstep(0.06, 0.9, f)[:, None]
    if st.get('kind', 'flute') == 'accordion':
        wave = 2 * np.abs(((th[None, :] * nf / (2 * np.pi)) % 1) - 0.5) * 2 - 1      # triangle wave: crisp pleats
        R = R + amp * (0.35 + 0.65 * grow) * wave
        phase = wave
    else:
        rng = np.random.default_rng(st.get('seed', 7))
        ph = rng.uniform(0, 2 * np.pi, 3)
        wave = (np.sin(th * nf + ph[0]) * 0.7 + np.sin(th * (nf * 0.5 + 1) + ph[1]) * 0.3)[None, :]
        R = R + amp * grow * wave * (0.6 + 0.4 * np.cos(th[None, :] * 2 + ph[2]) ** 2)
        phase = np.repeat(wave, ny, 0)
    hem_wave = st.get('hem_wave', 0.006) * np.sin(th * 3 + 0.7)                  # slightly uneven hem line
    Y = np.repeat(ys[:, None], nth, 1) + hem_wave[None, :] * f[:, None] ** 3
    P = np.stack([np.sin(th)[None, :] * R, Y, cz - np.cos(th)[None, :] * R], -1).reshape(-1, 3)
    # topology with a duplicated seam column (clean UV wrap)
    cols = nth + 1
    Pw = P.reshape(ny, nth, 3); Pw = np.concatenate([Pw, Pw[:, :1]], 1).reshape(-1, 3)
    I = []
    for i in range(ny - 1):
        for k in range(nth):
            a0 = i * cols + k; b0 = a0 + 1; c0 = a0 + cols; d0 = b0 + cols
            I += [[a0, b0, c0], [b0, d0, c0]]
    I = np.array(I)
    uu = np.tile(np.linspace(0, 1, cols), ny); vv = np.repeat(np.linspace(0, 1, ny), cols)
    UV = np.stack([uu, vv], 1)
    thw = np.concatenate([th, th[:1]])
    # spring chains
    nch = st.get('chains', 8)
    ch_th = np.linspace(-np.pi, np.pi, nch, endpoint=False) + np.pi / nch
    Wm = g.world_matrices()
    sa = g.j['extensions']['VRM']['secondaryAnimation']
    chain_j, roots = [], []
    hidx = g.node_index('J_Bip_C_Hips')
    for c, t in enumerate(ch_th):
        kk = int(np.argmin(np.abs(np.angle(np.exp(1j * (th - t))))))
        rows = [int(ny * 0.14), int(ny * 0.5), int(ny * 0.8), ny - 1]
        pts = [P[r_ * nth + kk] for r_ in rows]
        prev, prev_pos, js = hidx, Wm[hidx][:3, 3], []
        sd = 'L' if t < 0 else 'R'
        for k2, jp in enumerate(pts):
            nm = f'J_Sec_{sd}_{st["name"]}Skirt{c}_{k2}' + ('_end' if k2 == len(pts) - 1 else '')
            g.j['nodes'].append({'name': nm, 'translation': [float(x) for x in (jp - prev_pos)]})
            ni = len(g.j['nodes']) - 1; g.j['nodes'][prev].setdefault('children', []).append(ni)
            B.bw[nm] = jp.copy(); js.append(B.joint_index(nm))
            prev, prev_pos = ni, jp
            if k2 == 0: roots.append(ni)
        chain_j.append(js)
    seg_v = np.array([0.14, 0.5, 0.8, 1.0])
    hj = B.joint_index('J_Bip_C_Hips')
    lj = {'L': B.joint_index('J_Bip_L_UpperLeg'), 'R': B.joint_index('J_Bip_R_UpperLeg')}
    J = np.zeros((len(Pw), 4), np.int64); W = np.zeros((len(Pw), 4))
    order = np.argsort(ch_th)
    for vi in range(len(Pw)):
        i = vi // cols; t = thw[vi % cols]; fv = f[i]
        d = np.angle(np.exp(1j * (ch_th - t)))
        lo = order[np.argmax(np.where(d <= 0, d, -9))]; hi = order[np.argmin(np.where(d > 0, d, 9))]
        dlo = abs(d[lo]); dhi = abs(d[hi]); wa = dhi / (dlo + dhi + 1e-9)
        if fv < 0.1:
            J[vi] = [hj, hj, hj, hj]; W[vi] = [1, 0, 0, 0]; continue
        seg = int(np.clip(np.searchsorted(seg_v, fv) - 1, 0, 3))
        front = np.cos(t)                      # +1 front (th=0 is -Z = front), -1 back
        legmax = st.get('leg_front', 0.5) if front > 0 else st.get('leg_back', 0.3)
        legw = legmax * smoothstep(0.32, 0.92, fv) * abs(front) ** 0.7
        hipw = max(0.0, 0.3 - fv) * 1.8
        sd = 'L' if np.sin(t) < 0 else 'R'
        rest = max(1 - hipw - legw, 0.05)
        J[vi] = [chain_j[lo][seg], chain_j[hi][seg], hj, lj[sd]]
        W[vi] = [wa * rest, (1 - wa) * rest, hipw, legw]
    N = garments.vertex_normals(Pw, I)
    # texture: fold-aware shading (valleys a touch deeper), waistband, hem trim, fine weave
    S = 1024
    U = np.linspace(0, 1, S)[None, :].repeat(S, 0); V = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    th_img = U * 2 * np.pi - np.pi
    if st.get('kind', 'flute') == 'accordion':
        wv = 2 * np.abs(((th_img * nf / (2 * np.pi)) % 1) - 0.5) * 2 - 1
    else:
        rng = np.random.default_rng(st.get('seed', 7)); ph = rng.uniform(0, 2 * np.pi, 3)
        wv = np.sin(th_img * nf + ph[0]) * 0.7 + np.sin(th_img * (nf * 0.5 + 1) + ph[1]) * 0.3
    fimg = np.interp(V, np.linspace(0, 1, ny), f)
    c1 = np.array(C(st['color'])); c2 = np.array(C(st.get('color2', st['color'])))
    valley = np.clip(-wv, 0, 1) * smoothstep(0.06, 0.9, fimg)
    col = c1[None, None, :] * (1 - 0.18 * valley[..., None]) + (c2 - c1)[None, None, :] * (0.5 * valley[..., None])
    col *= (0.985 + 0.015 * np.sin(U * 2600) * np.sin(V * 2900))[..., None]
    wbv = st.get('waistband_v', 0.07)
    if st.get('waistband'):
        col = np.where((V < wbv)[..., None], np.array(C(st['waistband']))[None, None, :] * (1 - 0.05 * (np.abs(V - wbv) < 0.004))[..., None], col)
    if st.get('hem_trim'):
        col = np.where((V > 0.985)[..., None], np.array(C(st['hem_trim']))[None, None, :], col)
        stitch = (np.abs(V - 0.975) < 0.0018) & (np.sin(U * 1400) > 0)
        col = np.where(stitch[..., None], np.array(C(st['hem_trim']))[None, None, :] * 0.9, col)
    img = Image.fromarray((np.clip(np.concatenate([col, np.ones((S, S, 1))], -1), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    mat = garments.new_material(g, st['template'], img, st['name'] + '_Skirt_CLOTH', shade_mul=(0.8, 0.78, 0.86), outline=0.03,
                                outline_col=st.get('outline', '#20202a'))
    apply_material(g, mat, st.get('material', 'chiffon'), rim_hex=st.get('rim', st['color']), tint=st.get('sheen', '#ffffff'))
    garments.add_body_prim(B, Pw, N, UV, J, W, I, mat)
    cg = [i for i, c in enumerate(sa['colliderGroups']) if any(k in g.j['nodes'][c['node']]['name'] for k in ('UpperLeg', 'LowerLeg', 'Hips'))]
    sa['boneGroups'].append({'comment': st['name'] + ' skirt', 'stiffiness': st.get('stiffness', 1.4), 'gravityPower': st.get('gravity', 0.35),
                             'gravityDir': {'x': 0, 'y': -1, 'z': 0}, 'dragForce': st.get('drag', 0.6), 'center': -1, 'hitRadius': 0.035,
                             'bones': roots, 'colliderGroups': cg})
    top_rows = Pw.reshape(ny, cols, 3)[: max(3, ny // 3)].reshape(-1, 3)
    Ntop = N.reshape(ny, cols, 3)[: max(3, ny // 3)].reshape(-1, 3)
    return dict(P=Pw, N=N, I=I, top=(top_rows, Ntop), mat=mat, y_hem=y_hem, y_top=y_top, grid=(ny, cols), cz=cz)


def outside_skirt(sk, gap=0.007):
    """post hook for transfer(): a top worn OVER a skirt is pushed radially outside the skirt ring wherever
    they overlap in height (exact, from the skirt's own grid), so pleats never poke through the hem"""
    ny, cols = sk['grid']; G = sk['P'].reshape(ny, cols, 3)[:, :-1]
    gy = G[:, 0, 1]; cz = sk['cz']
    gth = np.arctan2(G[0, :, 0], -(G[0, :, 2] - cz)); gr = np.hypot(G[..., 0], G[..., 2] - cz)
    order = np.argsort(gth); gth = gth[order]; gr = gr[:, order]
    def post(Q, P):
        Q = Q.copy()
        m = (Q[:, 1] < gy[0] + 0.01) & (Q[:, 1] > gy[-1]) & (np.abs(Q[:, 0]) < 0.3)
        if not m.any(): return Q
        th = np.arctan2(Q[m, 0], -(Q[m, 2] - cz)); r = np.hypot(Q[m, 0], Q[m, 2] - cz)
        row = np.interp(-Q[m, 1], -gy, np.arange(ny))
        r0 = np.floor(row).astype(int).clip(0, ny - 1); r1 = (r0 + 1).clip(0, ny - 1); fr = row - r0
        rs = np.array([np.interp(t, gth, gr[a], period=2 * np.pi) * (1 - f) + np.interp(t, gth, gr[b], period=2 * np.pi) * f
                       for t, a, b, f in zip(th, r0, r1, fr)])
        need = np.maximum(rs + gap, r)
        Q[m, 0] = np.sin(th) * need; Q[m, 2] = cz - np.cos(th) * need
        return Q
    return post


# ------------------------------------------------------------------ small accessories (rigid on bones)

def pearl_mat_tex(S=64, base='#f4ece2'):
    v = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    img = np.tile(C(base), (S, S, 1)) * (0.92 + 0.08 * np.cos(v * 6.28))[..., None]
    return garments._img(img)


def pearl_buttons(g, B, ys, x, zfn, r, bone, name, color='#f6eee4'):
    parts = []
    for y in ys:
        P, UV, I = garments.sphere_mesh(np.array([x, y, zfn(x, y) - r * 0.55]), r)
        parts.append((P * [1, 1, 1], UV, I))
    Ps, UVs, Is, base = [], [], [], 0
    for P, UV, I in parts: Ps.append(P); UVs.append(UV); Is.append(I + base); base += len(P)
    tmpl = g.j['materials'][[i for i, m in enumerate(g.j['materials']) if 'Body_00_SKIN' in m['name']][0]]['name']
    garments._rigid_on_bone(g, np.concatenate(Ps), np.concatenate(UVs), np.concatenate(Is), pearl_mat_tex(base=color), name, tmpl, bone, rim='#ffffff')
    mi = g.mat_index(name)
    g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']['_SphereAdd'] = g.add_image(stage.matcap('pearl', tint='#ffffff', strength=0.7), name + '_cap')


def front_surface_z(points, s=1.0):
    """z of the front-most garment surface near (x, y), from a point cloud"""
    from scipy.spatial import cKDTree
    t = cKDTree(points[:, :2])
    def z(x, y):
        idx = t.query_ball_point([x, y], 0.012)
        if not idx: idx = [t.query([x, y])[1]]
        return points[idx, 2].min()
    return z


def fit_profile(torso_hem, torso_waist, torso_chest, arm, cuff, shoulder=0.010, waist_t=0.3):
    """clearance caps for transfer(fit=...). TORSO t: 0 = hip joint, 1 = neck; arms t: 0 = joint, 1 = next joint"""
    def fit(gname, t):
        if gname == 'TORSO':
            lo = np.interp(t, [-0.6, 0.0, waist_t, waist_t + 0.35, 1.0], [torso_hem, torso_hem, torso_waist, torso_chest, torso_chest * 0.8])
            return lo
        if gname.startswith('SHOULDER'): return np.full(len(t), shoulder)
        if gname.startswith('UPPERARM'): return np.full(len(t), arm)
        if gname.startswith('LOWERARM'): return np.interp(t, [0, 0.7, 1.2], [arm, arm, cuff])
        if gname == 'NECK': return np.full(len(t), 0.008)
        return None
    return fit


def crew_neck_keep(B, front_drop=0.012, back_rise=0.012, k0=None):
    """triangle filter: a clean crew neckline (drops hood-base flaps); combines with another keep filter"""
    neck = B.b('J_Bip_C_Neck')
    def keep(P, UV, I):
        c = P[I].mean(1)
        front = c[:, 2] < neck[2]
        lim = np.where(front, neck[1] - front_drop, neck[1] + back_rise)
        lim = np.where(np.abs(c[:, 0]) > 0.07, np.minimum(lim, neck[1] - 0.006), lim)     # sides: hood-base flaps
        k = ~((c[:, 1] > lim) & (np.abs(c[:, 0]) < 0.16))
        return k & (k0(P, UV, I) if k0 else True)
    return keep


def crop_all(B_src, y_from, y_hem, y_to):
    """source-space crop of the whole garment body (front, sides, back): heights below y_from are compressed so
    the hem lands at y_to; sleeves (|x| beyond the shoulder) untouched"""
    def pre(P):
        P = P.copy()
        k = P[:, 1] < y_from                    # T-pose: sleeves are above y_from, so only the body is cropped
        P[k, 1] = y_from - (y_from - P[k, 1]) * (y_from - y_to) / max(y_from - y_hem, 1e-6)
        return P
    return pre


def neckband(g, B, pieces, st):
    """ribbed knit neckband along the knit's neckline: the top boundary loop is resampled by angle around the
    neck, smoothed (removes ragged cut edges), and a band is built from 4 mm below the edge to `height` above
    it, leaning in to hug the neck. Skin weights come from the nearest body skin (neck / upper chest)."""
    neck = B.b('J_Bip_C_Neck')
    pts = []
    for q in pieces:
        for loop in garments.boundary_loops(q['mid'][q['I']]):
            L = np.array([q['P'][np.where(q['mid'] == m)[0][0]] for m in loop])
            if len(L) > 12 and np.abs(L[:, 0]).max() < 0.16 and L[:, 1].mean() > neck[1] - 0.12: pts.append(L)
    if not pts: print('  neckband: no neckline loop'); return
    L = max(pts, key=lambda a: a[:, 1].mean())
    c = np.array([neck[0], 0, neck[2]])
    ang = np.arctan2(L[:, 0] - c[0], -(L[:, 2] - c[2])); rad = np.hypot(L[:, 0] - c[0], L[:, 2] - c[2])
    n = 96; th = np.linspace(-np.pi, np.pi, n, endpoint=False)
    o = np.argsort(ang)
    R = np.interp(th, ang[o], rad[o], period=2 * np.pi); Y = np.interp(th, ang[o], L[o, 1], period=2 * np.pi)
    ker = np.ones(17) / 17
    for _ in range(2):
        R = np.convolve(np.concatenate([R[-8:], R, R[:8]]), ker, 'valid'); Y = np.convolve(np.concatenate([Y[-8:], Y, Y[:8]]), ker, 'valid')
    h = st.get('height', 0.016); lean = st.get('lean', 0.004); drop = st.get('drop', 0.02)
    # knit surface radius by (angle, height): the lower rows drape over it and cover any ragged cut edge
    KP = np.concatenate([q['P'] for q in pieces])
    KP = KP[(np.abs(KP[:, 0]) < 0.2) & (KP[:, 1] > Y.min() - drop - 0.03)]
    ka = np.arctan2(KP[:, 0] - c[0], -(KP[:, 2] - c[2])); kr = np.hypot(KP[:, 0] - c[0], KP[:, 2] - c[2])
    def surf_r(t, y, fallback):
        d = np.abs(np.angle(np.exp(1j * (ka - t))))
        m = (d < 0.12) & (np.abs(KP[:, 1] - y) < 0.008)
        return kr[m].max() if m.any() else fallback
    rows = [(-drop, None), (-drop * 0.5, None), (0.0, 0.0), (h * 0.5, -lean * 0.5), (h, -lean)]
    nr = len(rows)
    P, UV = [], []
    for k, (dy, dr) in enumerate(rows):
        for i in range(n + 1):
            t = th[i % n]; y = Y[i % n] + dy
            r = min(surf_r(t, y, R[i % n]), R[i % n] + 0.007) + 0.0025 if dr is None else R[i % n] + dr
            if dr is not None and k == 2: r = max(r, surf_r(t, y, r) + 0.002)
            P.append([c[0] + np.sin(t) * r, y, c[2] - np.cos(t) * r]); UV.append([i / n, k / (nr - 1)])
    P = np.array(P); UV = np.array(UV)
    I = []
    for k in range(nr - 1):
        for i in range(n):
            a = k * (n + 1) + i; b = a + 1; c2 = a + n + 1; d = c2 + 1
            I += [[a, c2, b], [b, c2, d]]
    I = np.array(I)
    m = np.array([B.has(i, 'Neck', 'UpperChest', 'Chest', 'Shoulder') for i in range(len(B.P))])
    J, W = garments.nearest_skin_weights(B, P, m)
    S = 256
    U = np.linspace(0, 1, S)[None, :].repeat(S, 0)
    rib = 1 - 0.14 * (0.5 + 0.5 * np.cos(U * 2 * np.pi * st.get('ribs', 110))) ** 2
    img = np.array(C(st['color']))[None, None, :] * rib[..., None]
    mat = garments.new_material(g, B.skin_mat, garments._img(img), st['name'], shade_mul=(0.8, 0.78, 0.84), outline=0.02,
                                outline_col=st.get('outline', '#202028'))
    apply_material(g, mat, 'knit', rim_hex=st['color'])
    N = garments.vertex_normals(P, I)
    garments.add_body_prim(B, P, N, UV, J, W, I, mat)
