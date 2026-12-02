"""v3 concert costumes for SEOL and BOMI (one group concept: jewelled stage couture, starry embroidery,
metallic trims, crystals that catch the light; each member in her own colour story).

SEOL  "Midnight Crystal": cobalt starry jacket-bodice with a lavender embroidered front panel and crystal
      buttons, slight puff sleeves, lavender cuffs; cobalt knife-pleated skirt over an iridescent lavender
      organza layer, cobalt coat-tails at the back; smoky navy tights, navy mid-calf boots with silver laces;
      silver jewellery with crystals, lavender ribbon bow + crystal cuff on the ponytail.
BOMI  "Rose Champagne": rose bodice with tonal florals, an ivory embroidered front panel with pearl buttons,
      ivory Peter Pan collar with a rose bow, puff sleeves with peach lower sleeves and ivory ruffle cuffs;
      three-tier skirt (shimmering rose / peach / ivory ruffle), big rose bow with tails at the back;
      ivory boots with rose laces and bows, champagne-gold jewellery, rose bow hairpin.
Both wear opaque safety shorts under the skirts.
"""
import numpy as np
import garments
import stage as S
from garments import C, mix, band, fabric_noise

# ------------------------------------------------------------------ palettes
SEOL = dict(cobalt='#2442a0', cobalt_dk='#15276a', cobalt_lt='#4a6bd0', lav='#b9a8ea', lav_lt='#d8cdf6', lav_dk='#8a79cc',
            silver='#e1e5f0', navy='#151a33', crystal='#e8eeff', crystal_b='#9fb6ff', accent='#3f63c8')
BOMI = dict(rose='#e9879f', rose_dk='#c9667f', rose_lt='#f7bccb', peach='#f9c9b1', ivory='#fff5ea', champ='#ecd3a0',
            gold='#d8ae63', gold_lt='#f4e0ae', mauve='#6e3447', crystal='#ffd0dc', accent='#e9879f')


def set_cap(g, name, cap, sequins=None):
    for mi, m in enumerate(g.j['materials']):
        if m['name'] == name:
            vm = g.j['extensions']['VRM']['materialProperties'][mi]
            vm['textureProperties']['_SphereAdd'] = g.add_image(cap, name + '_matcap')
            if sequins is not None:
                ti = g.add_image(sequins, name + '_seq'); vm['textureProperties']['_BumpMap'] = ti; vm['keywordMap']['_NORMALMAP'] = True
                m['normalTexture'] = {'index': ti, 'texCoord': 0}


def surf_point(src, target, front=None):
    """nearest garment vertex to a target point (optionally restricted by a normal test)"""
    P, N = src['P'], src['N']
    d = np.linalg.norm(P - target, axis=1)
    if front is not None: d = np.where(front(N), d, 9)
    k = int(np.argmin(d)); return P[k], N[k], src['J'][k], src['W'][k]


def place_gems(B, src, targets, r, mat, shape='ico', squash=(1, 1, 0.65), lift=0.002, front=None):
    pieces = []
    for tgt in targets:
        p, n, j, w = surf_point(src, np.array(tgt), front)
        z = n / np.linalg.norm(n); x = np.cross([0, 1.0, 0], z); x = x / (np.linalg.norm(x) + 1e-9) if np.linalg.norm(x) > 1e-6 else np.array([1.0, 0, 0])
        y = np.cross(z, x)
        V, F = S.gem_geom(p + z * (lift + r * 0.4), r, shape, squash, frame=np.stack([x, y, z]))
        pieces.append((V, F, j, w))
    S.body_pieces(B, pieces, mat)


def rigid_pieces(B, bone, meshes, mat):
    j = B.joint_index(bone)
    S.body_pieces(B, [(P, I, np.array([j, 0, 0, 0]), np.array([1.0, 0, 0, 0])) for P, I in meshes], mat)


def hair_surface_point(g, mesh_name, centre, d, cone=8):
    mi = g.mesh_index(mesh_name)
    P = np.concatenate([g.acc(p['attributes']['POSITION']) for p in g.j['meshes'][mi]['primitives']]).astype(float)
    d = np.array(d, float); d /= np.linalg.norm(d)
    V = P - centre; r = np.linalg.norm(V, axis=1); c = (V @ d) / r
    cand = c > np.cos(np.radians(cone))
    k = np.where(cand)[0][np.argmax(r[cand])]
    return P[k], V[k] / r[k]


def tights(B, color, mix_skin=0.35, s0=0.1):
    legm, hipm, footm = garments.leg_masks(B)
    sL, *_ = garments.leg_param(B, 'L'); sR, *_ = garments.leg_param(B, 'R')
    s = np.where(B.P[:, 0] < 0, sL, sR)
    skin = garments.sample_skin_color(B, legm & (s > 0.3) & (s < 0.5))
    col = skin * mix_skin + C(color) * (1 - mix_skin)
    def fn(tx):
        p, n = tx['p'], tx['n']
        sheen = np.clip(-n[:, 2], 0, 1) ** 3 * 0.12          # sheer tights read lighter on the shin/knee front
        c = col * (1 - sheen[:, None]) + skin * sheen[:, None]
        return np.concatenate([c, np.ones((len(p), 1))], 1)
    garments.repaint_skin(B, (legm & (s > s0)) | footm, fn)


def ear_dangles(B, g, name, metal_mat, drop_mesh, length=0.02):
    lobes = garments.ear_lobes(g)
    for sd, lo in lobes.items():
        sg = -1 if sd == 'L' else 1
        S.dangle(B, f'{name}{sd}', 'J_Bip_C_Head', lo + np.array([sg * 0.0025, -0.002, 0.002]), np.array([0, -1.0, 0]), length, 0.0016,
                 metal_mat, n_joints=2, normal=np.array([sg * 1.0, 0, 0]), end_gem=drop_mesh, stiffness=0.25, gravity=0.6, drag=0.4, hit=0.002)


# ------------------------------------------------------------------ SEOL
def dress_seol(g, B, tie_w):
    p = SEOL
    cob, cdk, clt, lav, llt, ldk, sil = (C(p[k]) for k in ('cobalt', 'cobalt_dk', 'cobalt_lt', 'lav', 'lav_lt', 'lav_dk', 'silver'))
    T_TOP = 'F00_001_01_Tops_01_CLOTH'; T_BOT = 'F00_001_01_Bottoms_01_CLOTH'; T_SH = 'F00_001_01_Shoes_01_CLOTH'

    def top_color(tx, ctx):
        q, n, t, armf = tx['p'], tx['n'], tx['t'], tx['arm'] > 0.5
        col = np.tile(cob, (len(q), 1)) * fabric_noise(q, 1000, 0.02)[:, None]
        u, v = S.planar(q, n)
        col = mix(col, cdk, S.diamond_lattice(u, v, 0.045, 0.0011) * 0.55)
        col = mix(col, sil, S.star4(u, v + 0.0225, 0.09, 0.0065) * 0.9)
        col = mix(col, clt, S.dots(u + 0.045, v, 0.09, 0.0016) * 0.8)
        # lavender embroidered front panel, widening toward the waist, edged in silver
        front = (n[:, 2] < -0.25) & ~armf & (q[:, 1] < ctx['collar_top'] - 0.012)
        w = 0.024 + 0.03 * np.clip((ctx['chest'][1] + 0.04 - q[:, 1]) / 0.3, 0, 1)
        ax = np.abs(q[:, 0])
        pan = front & (ax < w)
        pc = np.tile(lav, (len(q), 1)) * fabric_noise(q, 1400, 0.02)[:, None]
        pc = mix(pc, sil, S.star4(q[:, 0], q[:, 1], 0.026, 0.0055) * 0.95)
        pc = mix(pc, llt, S.diamond_lattice(q[:, 0], q[:, 1], 0.026, 0.0009) * 0.6)
        col = np.where(pan[:, None], pc, col)
        col = mix(col, sil, band(ax, w, 0.0022, 0.0008) * front)
        col = mix(col, ldk, band(ax, w + 0.0055, 0.0011, 0.0006) * front)
        # silver frog closures (braided cords) across the panel at each crystal button
        for yb_ in ctx['buttons']:
            cord = band(q[:, 1], yb_, 0.0016, 0.0007) * (ax < w + 0.013) * front
            col = mix(col, sil, cord)
            col = mix(col, sil, S.dots(np.abs(q[:, 0]) - (w + 0.013), q[:, 1] - yb_, 1.0, 0.0028) * front)
        # sleeves: silver piping along the top of the arm, lavender cuffs with silver edges and stars
        a = np.arctan2(-n[:, 2], n[:, 1])
        col = mix(col, sil, band(a, 0.0, 0.03, 0.015) * armf * (t > 0.5) * (t < 1.8))
        cuff = armf & (t > 1.8)
        cc = np.tile(lav, (len(q), 1)); cc = mix(cc, sil, S.star4(t * 0.27, a * 0.03, 0.02, 0.005))
        col = np.where(cuff[:, None], cc, col)
        col = mix(col, sil, (band(t, 1.8, 0.008, 0.003) + band(t, 1.955, 0.006, 0.003)) * armf)
        # silver braid at the shoulder seam (where the puff gathers)
        col = mix(col, sil, band(t, 0.03, 0.01, 0.004) * armf)
        # stand collar: cobalt with a silver top edge and a lavender inner band
        cm = tx['collar'] > 0.5
        col = np.where((cm & (q[:, 1] > ctx['collar_top'] - 0.005))[:, None], sil, col)
        col = np.where((cm & (q[:, 1] < ctx['collar_top'] - 0.008) & (q[:, 1] > ctx['collar_top'] - 0.013))[:, None], lav, col)
        # hem: lavender band with a silver edge
        hem = ~armf & (q[:, 1] < ctx['hem_y'] + 0.016)
        col = np.where(hem[:, None], lav, col)
        col = mix(col, sil, band(q[:, 1], ctx['hem_y'] + 0.016, 0.0018, 0.0008) * ~armf)
        return col

    chest = B.b('J_Bip_C_Chest'); hips_y = B.b('J_Bip_C_Hips')[1]; neck = B.b('J_Bip_C_Neck')
    ys = np.linspace(chest[1] + 0.07, hips_y + 0.06, 5)
    top_color_b = lambda tx, ctx: top_color(tx, dict(ctx, buttons=ys))
    top = S.bodice(B, dict(template=T_TOP, name='SEOL_StarJacket', hem=0.03, collar_h=0.035, color=top_color_b,
                           puff=dict(t0=0.0, t1=0.55, amp=0.014), cuff_t=1.96, cap=S.matcap('satin', '#8ea6ff', 0.3),
                           shade=(0.72, 0.74, 0.88), outline_col='#0e1640', rim='#7f95e0'))
    shorts = garments.safety_shorts(B, dict(base=p['navy'], template=T_BOT, name='SEOL_SafetyShorts', length_s=0.2, waist=0.06))
    tights(B, '#1b2150', 0.18)
    thighs = B.P[np.array([B.has(i, 'UpperLeg') for i in range(len(B.P))])]

    def organza(uu, vv):
        img = np.tile(C(p['lav_lt']), uu.shape + (1,)) * (0.94 + 0.06 * (np.sin(uu * 900) > 0))[..., None]
        img = img * (0.9 + 0.1 * np.abs(((uu * 40) % 1) - 0.5)[..., None] * 2)
        lace = vv > 0.93
        sc = (np.abs(((uu * 120) % 1) - 0.5) * 2) ** 2 * 0.03 + 0.94
        img[lace & (vv > sc)] = sil
        img[np.abs(vv - 0.925) < 0.004] = sil
        return img

    def pleat(uu, vv):
        ph = np.abs(((uu * 24) % 1) - 0.5) * 2
        img = np.tile(cob, uu.shape + (1,)) * (0.86 + 0.14 * ph)[..., None]
        st = S.star4(uu * 2.2, vv * 0.5, 0.06, 0.006)
        img = img * (1 - st[..., None] * 0.9) + sil * st[..., None] * 0.9
        img[vv < 0.07] = cdk; img[np.abs(vv - 0.07) < 0.004] = sil
        border = (vv > 0.86) & (vv < 0.95)
        img[border] = lav
        bst = S.star4(uu * 2.2, vv * 0.5, 0.025, 0.006) > 0.5
        img[border & bst] = sil
        img[(np.abs(vv - 0.86) < 0.004) | (np.abs(vv - 0.95) < 0.004)] = sil
        img[vv > 0.95] = cob * 0.9
        return img

    def tail(uu, vv):
        img = np.tile(cob, uu.shape + (1,)) * (0.95 + 0.05 * np.sin(vv * 40))[..., None]
        st = S.star4(uu * 0.8, vv * 0.8, 0.06, 0.006)
        img = img * (1 - st[..., None] * 0.9) + sil * st[..., None] * 0.9
        edge = (uu < 0.04) | (uu > 0.96) | (vv > 0.95)
        img[edge] = lav
        img[((np.abs(uu - 0.04) < 0.006) | (np.abs(uu - 0.96) < 0.006) | (np.abs(vv - 0.95) < 0.004)) & (vv > 0.08)] = sil
        img[vv < 0.07] = cdk
        return img

    sk = S.skirt_layers(B, dict(waist=0.075, fit=[top['P'], shorts['P'], thighs], margin=0.008, sector=0.12, prefix='',
        layers=[dict(name='SEOL_SkirtOrganza', template=T_BOT, length=0.205, off=0.0, flare=0.03, pleats=(48, 0.005), tex=organza,
                     cap=S.matcap('iridescent', '#ffffff', 1.0), outline=0.02, outline_col='#6a5fb0', shade=(0.82, 0.8, 0.9)),
                dict(name='SEOL_SkirtPleat', template=T_BOT, length=0.165, off=0.007, flare=0.035, pleats=(24, 0.016), tex=pleat,
                     cap=S.matcap('satin', '#8ea6ff', 0.5), outline_col='#0e1640', shade=(0.72, 0.74, 0.88))]))
    boots = garments.boots(B, dict(upper='#1b2142', trim='#2b3466', sole='#14182c', sole_edge='#9aa6cc', accent=p['lav'], metal=p['silver'],
                                   laces=True, lace=p['silver'], collar_s=0.66, collar_line=p['lav'], sole_h=0.026, sole_flare=0.003,
                                   toe_iters=6, toe_zr=0.5, off=0.008, template=T_SH, name='SEOL_CrystalBoots'))
    set_cap(g, 'SEOL_CrystalBoots', S.matcap('satin', '#c9d4ff', 0.6))

    # ---- jewellery & trims
    crystal = S.gem_material(g, T_TOP, 'SEOL_Crystal', p['crystal'], 'crystal', emit=0.12)
    crystal_b = S.gem_material(g, T_TOP, 'SEOL_CrystalBlue', p['crystal_b'], 'crystal', emit=0.1)
    silver = S.fx_material(g, T_TOP, S.solid_img(p['silver']), 'SEOL_Silver', cap=S.matcap('silver', '#ffffff', 0.9), outline=0.0,
                           shade_mul=(0.75, 0.77, 0.85), rim='#ffffff')
    chain = S.fx_material(g, T_TOP, garments._img(S.chain_tex(p['silver'])), 'SEOL_Chain', cap=S.matcap('silver', '#ffffff', 0.9), outline=0.0)
    # crystal buttons down the front panel, brooch at the collar
    place_gems(B, top, [[0, y, -0.3] for y in ys], 0.0048, crystal, front=lambda N: N[:, 2] < -0.5)
    place_gems(B, top, [[0, neck[1] + 0.012, -0.3]], 0.011, crystal_b, shape='star', squash=(1, 1, 1), front=lambda N: N[:, 2] < -0.5)
    uc = B.b('J_Bip_C_UpperChest')
    a_ = np.array([-0.125, uc[1] + 0.045, -0.3]); b_ = np.array([-0.03, ys[0], -0.3])
    surface_swag(B, top, a_, b_, 0.035, 0.0032, chain)
    surface_swag(B, top, a_, b_ + np.array([0, -0.035, 0]), 0.055, 0.0032, chain)
    # cuff crystals: a small row on each lavender cuff (top of the arm)
    for sd in 'LR':
        e = B.b(f'J_Bip_{sd}_LowerArm'); w = B.b(f'J_Bip_{sd}_Hand')
        tg = [e + (w - e) * f + np.array([0, 0.05, 0]) for f in (0.86, 0.9, 0.94)]
        place_gems(B, top, tg, 0.0032, crystal, front=lambda N: N[:, 1] > 0.5)
    # bracelets: silver crystal band on both wrists (over the cuff edge), star charm on the left
    for k, sd in enumerate('LR'):
        e = B.b(f'J_Bip_{sd}_LowerArm'); w = B.b(f'J_Bip_{sd}_Hand'); c = e + (w - e) * 0.985
        garments.fitted_band(B, top['P'], top['J'], top['W'], c, w - e, dict(style='beads', beads=36, color=p['crystal'], width=0.006,
                             thick=0.0032, round=True, template=T_TOP, name=f'SEOL_Bracelet{sd}', rim='#ffffff', outline=0.0))
        set_cap(g, f'SEOL_Bracelet{sd}', S.matcap('crystal', '#ffffff', 1.0))
    e = B.b('J_Bip_L_LowerArm'); w = B.b('J_Bip_L_Hand'); c = e + (w - e) * 0.985
    sv, sf = S.gem_geom(np.zeros(3), 0.0055, 'star', (1, 1, 1))
    S.dangle(B, 'SEOL_WristCharm', 'J_Bip_L_LowerArm', c + np.array([0, -0.045, -0.006]), np.array([0, -1.0, 0]), 0.014, 0.0016, chain,
             n_joints=2, end_gem=(sv, sf), stiffness=0.3, gravity=0.5, hit=0.003)
    # silver chain belt at the skirt waist + two short crystal drops at the left hip
    yb = sk['y_top'] - 0.014
    outer = sk['layers'][1]
    garments.fitted_band(B, outer, *_jw_of(B, outer), np.array([0, yb, sk['cz']]), np.array([0, 1.0, 0]),
                         dict(style='metal', color=p['silver'], width=0.007, thick=0.0028, off=0.003, template=T_TOP, name='SEOL_ChainBelt',
                              rim='#ffffff', outline=0.0))
    set_cap(g, 'SEOL_ChainBelt', S.matcap('silver', '#ffffff', 0.9))
    envb = sk['env'](yb)
    for k, (ang, ln) in enumerate(((-1.25, 0.07), (-1.0, 0.05))):
        kk = int((ang + np.pi) / (2 * np.pi) * len(envb)) % len(envb)
        rr = envb[kk] + 0.026
        anc = np.array([np.sin(ang) * rr, yb - 0.004, sk['cz'] - np.cos(ang) * rr])
        gv, gf = S.gem_geom(np.zeros(3), 0.005, 'ico', (0.8, 1.3, 0.8))
        S.dangle(B, f'SEOL_BeltDrop{k}', 'J_Bip_C_Hips', anc, np.array([0, -1.0, 0]), ln, 0.0022, chain, n_joints=3,
                 normal=np.array([np.sin(ang), 0, -np.cos(ang)]), end_gem=(gv, gf), stiffness=0.35, gravity=0.5,
                 colliders=('J_Bip_L_UpperLeg', 'J_Bip_C_Hips'), hit=0.004)
    # crystal on the outer ankle of each boot
    for sd in 'LR':
        f = B.b(f'J_Bip_{sd}_Foot'); sg = -1 if sd == 'L' else 1
        place_gems(B, boots, [f + np.array([sg * 0.06, 0.03, 0.0])], 0.006, crystal_b, front=lambda N, s_=sg: s_ * N[:, 0] > 0.6)
    # ---- ponytail: silver crystal cuff + lavender ribbon bow with tails that swing with the hair
    axis = np.array([0, -0.55, 0.85]); axis /= np.linalg.norm(axis)
    cen = tie_w + np.array([0, -0.004, 0.012])
    tp, tu, ti = garments.torus_mesh(cen, axis, 0.0165, 0.0042)
    rigid_pieces(B, 'J_Bip_C_Head', [(tp, ti)], silver)
    a0 = np.cross(axis, [1.0, 0, 0]); a0 /= np.linalg.norm(a0); a1 = np.cross(axis, a0)
    gems = []
    for k in range(10):
        ang = 2 * np.pi * k / 10; dr = np.cos(ang) * a0 + np.sin(ang) * a1
        gv, gf = S.gem_geom(cen + dr * 0.0205, 0.0028, 'ico', (1, 1, 0.7), frame=_frame(dr))
        gems.append((gv, gf))
    rigid_pieces(B, 'J_Bip_C_Head', gems, crystal)
    ribbon = S.fx_material(g, T_TOP, garments._img(S.ribbon_tex(p['lav'], p['silver'])), 'SEOL_Ribbon', cap=S.matcap('satin', '#ffffff', 0.5),
                           outline=0.02, outline_col='#5b4fa0', shade_mul=(0.8, 0.78, 0.9))
    bp, bu, bi = S.bow_geom(cen + np.array([0, 0.016, 0.012]), np.array([1.0, 0, 0]), np.array([0, 1.0, 0.25]), 0.055)
    j = B.joint_index('J_Bip_C_Head')
    garments.add_body_prim(B, bp, garments.vertex_normals(bp, bi), bu, np.tile([j, 0, 0, 0], (len(bp), 1)),
                           np.tile([1.0, 0, 0, 0], (len(bp), 1)), bi, ribbon)
    pony = next(g.j['nodes'][c]['name'] for c in g.j['nodes'][g.node_index('J_Bip_C_Head')]['children'] if g.j['nodes'][c]['name'].startswith('PT_'))
    for sg in (-1, 1):
        S.dangle(B, f'SEOL_PonyRibbon{"L" if sg < 0 else "R"}', pony, cen + np.array([sg * 0.006, 0.006, 0.02]),
                 np.array([sg * 0.12, -1.0, 0.18]), 0.2, 0.017, ribbon, n_joints=3, normal=np.array([0, 0, 1.0]),
                 stiffness=0.55, gravity=0.3, drag=0.45, hit=0.006, taper=0.8)
    # ---- jewelled star pins in the bangs (character's left) and crystal drop earrings
    Hc = B.b('J_Bip_C_Head') + np.array([0, 0.075, 0])
    pins = []
    for k, (d, r) in enumerate((((-0.72, 0.5, -0.5), 0.0085), ((-0.78, 0.36, -0.5), 0.0062), ((-0.66, 0.6, -0.42), 0.0055))):
        pos, out = hair_surface_point(g, 'Hair001.baked', Hc, d)
        gv, gf = S.gem_geom(pos + out * 0.004, r, 'star', (1, 1, 1), frame=_frame(out))
        pins.append((gv, gf))
    rigid_pieces(B, 'J_Bip_C_Head', pins, crystal_b)
    dv, df = S.gem_geom(np.zeros(3), 0.0042, 'ico', (0.75, 1.35, 0.75))
    dv[:, 1] -= 0.003
    ear_dangles(B, g, 'SEOL_Earring', chain, (dv, df), 0.018)
    garments.earrings(g, dict(color=p['silver'], radius=0.0042, tube=0.0010, name='SEOL_EarHoops', template=T_TOP))
    return [top, shorts, boots]


def surface_swag(B, src, a, b, sag, width, mat, n=28):
    """a cord lying on a garment surface between two points (nearest front vertices), sagging downward"""
    from garments import ribbon_path_mesh, add_body_prim, vertex_normals
    front = lambda N: N[:, 2] < -0.3
    pa, na, _, _ = surf_point(src, a, front); pb, nb, _, _ = surf_point(src, b, front)
    t = np.linspace(0, 1, n)
    path = pa[None] * (1 - t[:, None]) + pb[None] * t[:, None]
    path[:, 1] -= sag * np.sin(np.pi * t)
    P = src['P']; sel = np.where(front(src['N']))[0]
    D = ((path[:, None, :2] - P[sel][None, :, :2]) ** 2).sum(-1); k = sel[np.argmin(D, 1)]
    nrm = src['N'][k]
    path[:, 2] = P[k][:, 2]
    for _ in range(2): path[1:-1] = 0.25 * path[:-2] + 0.5 * path[1:-1] + 0.25 * path[2:]
    path = path + nrm * 0.004
    tang = np.gradient(path, axis=0); tang /= np.linalg.norm(tang, axis=1, keepdims=True)
    side = np.cross(tang, nrm); side /= np.linalg.norm(side, axis=1, keepdims=True)
    Pm, UV, I = ribbon_path_mesh(path, side, width)
    J = np.concatenate([src['J'][k]] * 2); W = np.concatenate([src['W'][k]] * 2)
    add_body_prim(B, Pm, vertex_normals(Pm, I), UV, J, W, I, mat)


def _frame(z):
    z = z / np.linalg.norm(z); x = np.cross([0, 1.0, 0], z)
    if np.linalg.norm(x) < 1e-6: x = np.array([1.0, 0, 0])
    x /= np.linalg.norm(x); y = np.cross(z, x)
    return np.stack([x, y, z])


def _jw_of(B, P):
    """body-skin joints/weights for arbitrary points: nearest body skin vertex"""
    J, W = garments.nearest_skin_weights(B, P)
    return J, W


# ------------------------------------------------------------------ BOMI
def dress_bomi(g, B):
    p = BOMI
    rose, rdk, rlt, peach, ivory, champ, gold, glt = (C(p[k]) for k in ('rose', 'rose_dk', 'rose_lt', 'peach', 'ivory', 'champ', 'gold', 'gold_lt'))
    T = 'F00_002_01_Onepice_01_CLOTH'; T_SH = 'F00_002_01_Shoes_01_CLOTH'

    def top_color(tx, ctx):
        q, n, t, armf = tx['p'], tx['n'], tx['t'], tx['arm'] > 0.5
        col = np.tile(rose, (len(q), 1)) * fabric_noise(q, 1000, 0.02)[:, None]
        u, v = S.planar(q, n)
        pet, cen = S.flower5(u, v, 0.05, 0.011)
        col = mix(col, rlt, pet * 0.45); col = mix(col, glt, cen)
        col = mix(col, champ, S.dots(u + 0.025, v + 0.025, 0.05, 0.0015))
        # ivory front panel with gold floral embroidery and piping
        front = (n[:, 2] < -0.25) & ~armf & (q[:, 1] < ctx['collar_top'])
        ax = np.abs(q[:, 0]); w = 0.03
        pan = front & (ax < w)
        pc = np.tile(ivory, (len(q), 1)) * fabric_noise(q, 1400, 0.015)[:, None]
        pp, pcn = S.flower5(q[:, 0] + 0.012, q[:, 1], 0.024, 0.0075)
        pc = mix(pc, gold, pp * 0.85); pc = mix(pc, rose, pcn)
        col = np.where(pan[:, None], pc, col)
        col = mix(col, gold, band(ax, w, 0.0022, 0.0008) * front)
        # puff sleeves (rose) gathered by a gold band; peach lower sleeves with ivory dots; gold cuff band
        lower = armf & (t > 0.6)
        lc = np.tile(ivory, (len(q), 1)) * fabric_noise(q, 1200, 0.015)[:, None]
        a = np.arctan2(-n[:, 2], n[:, 1])
        lc = mix(lc, rlt, S.dots(t * 0.25, a * 0.03, 0.018, 0.0019))
        col = np.where(lower[:, None], lc, col)
        col = mix(col, gold, band(t, 0.6, 0.012, 0.004) * armf)
        col = mix(col, gold, band(t, 1.93, 0.02, 0.004) * armf)
        cm = tx['collar'] > 0.5
        col = np.where(cm[:, None], ivory, col)
        hem = ~armf & (q[:, 1] < ctx['hem_y'] + 0.012)
        col = np.where(hem[:, None], gold, col)
        return col

    top = S.bodice(B, dict(template=T, name='BOMI_RoseBodice', hem=0.04, collar_h=0.012, collar_drop=0.0, color=top_color,
                           puff=dict(t0=0.0, t1=0.6, amp=0.026, pow=0.7), cuff_t=1.96, cap=S.matcap('satin', '#ffd6e0', 0.3),
                           shade=(0.88, 0.76, 0.82), outline_col='#8a4258', rim='#ffd0dc'))
    shorts = garments.safety_shorts(B, dict(base=p['mauve'], template=T, name='BOMI_SafetyShorts', length_s=0.2, waist=0.06))
    thighs = B.P[np.array([B.has(i, 'UpperLeg') for i in range(len(B.P))])]

    def scallop_edge(uu, vv, n, v0, depth):
        sc = v0 + depth * (1 - (np.abs(((uu * n) % 1) - 0.5) * 2) ** 2)
        return vv > sc

    def tulle(uu, vv):
        img = np.tile(ivory, uu.shape + (1,)) * (0.95 + 0.05 * (np.sin(uu * 1100) > 0))[..., None]
        lace = (vv > 0.8)
        lp, lc = S.flower5(uu * 4, vv, 0.03, 0.009)
        img[lace & (lp > 0.5)] = champ
        img[scallop_edge(uu, vv, 60, 0.95, 0.03)] = glt
        return img

    def peach_tier(uu, vv):
        img = np.tile(peach, uu.shape + (1,)) * (0.94 + 0.06 * np.abs(np.sin(uu * np.pi * 18))[..., None])
        dm = S.dots(uu * 3, vv, 0.04, 0.004) > 0.5
        img[dm] = ivory
        img[(vv > 0.9) & (vv < 0.93)] = gold
        return img

    def rose_tier(uu, vv):
        img = np.tile(rose, uu.shape + (1,)) * (0.95 + 0.05 * (np.sin(vv * 300) > 0))[..., None]
        border = (vv > 0.74) & (vv < 0.94)
        fp, fc = S.flower5(uu * 4.5, vv, 0.06, 0.02)
        img[border & (fp > 0.5)] = champ
        img[border & (fc > 0.5)] = glt
        img[(np.abs(vv - 0.74) < 0.004) | (np.abs(vv - 0.94) < 0.004)] = gold
        img[scallop_edge(uu, vv, 36, 0.955, 0.03)] = gold * 1.05
        img[vv < 0.08] = rdk
        img[np.abs(vv - 0.08) < 0.004] = gold
        return img

    sk = S.skirt_layers(B, dict(waist=0.07, fit=[top['P'], shorts['P'], thighs], margin=0.008, sector=0.12, prefix='',
        layers=[dict(name='BOMI_SkirtTulle', template=T, length=0.2, off=0.0, flare=0.04, ruffle=(26, 0.007), tex=tulle,
                     cap=S.matcap('pearl', '#ffffff', 0.6), outline=0.02, outline_col='#b48a6a', shade=(0.9, 0.86, 0.88)),
                dict(name='BOMI_SkirtPeach', template=T, length=0.168, off=0.006, flare=0.05, ruffle=(20, 0.009), tex=peach_tier,
                     cap=S.matcap('satin', '#ffe2c8', 0.5), outline_col='#b0705a', shade=(0.9, 0.8, 0.82)),
                dict(name='BOMI_SkirtRose', template=T, length=0.135, off=0.013, flare=0.055, tex=rose_tier,
                     cap=S.matcap('satin', '#ffe0b0', 0.85), sequins=S.sequin_normal_map(2048, 512, cell=9, cell_y=13, tilt=0.45), outline_col='#8a4258', shade=(0.88, 0.76, 0.82))]))
    boots = garments.boots(B, dict(upper='#f7ede3', trim='#efdccb', sole=p['champ'], sole_edge=p['gold'], accent=p['rose'], metal=p['gold'],
                                   laces=True, lace=p['rose'], heel=True, collar_s=0.7, collar_line=p['gold'], sole_h=0.014, sole_flare=0.002,
                                   shaft_ease=0.003, toe_iters=9, toe_radius=0.014, toe_lap=10, toe_zr=0.55, off=0.008, template=T_SH,
                                   name='BOMI_RibbonBoots', rim='#ffffff'))
    set_cap(g, 'BOMI_RibbonBoots', S.matcap('satin', '#ffffff', 0.45))
    set_cap(g, 'BOMI_RibbonBootsHeel', S.matcap('gold', '#f4d9a0', 0.9))
    # peter pan collar + bow
    def collar_tex(uu, vv):
        img = np.tile(ivory, uu.shape + (1,))
        fp, fc = S.flower5(uu * 9, vv, 0.25, 0.07)
        img[(fp > 0.5) & (vv > 0.25) & (vv < 0.75)] = champ
        img[vv > 0.86] = gold
        img[(vv > 0.8) & (vv < 0.86) & (np.sin(uu * 900) > 0)] = glt
        return img
    S.peter_pan_collar(B, top, dict(template=T, name='BOMI_Collar', tex=collar_tex, width=0.05, drop=0.03, cap=S.matcap('pearl', '#ffffff', 0.4),
                                    outline_col='#b48a6a'))
    ribbon = S.fx_material(g, T, garments._img(S.ribbon_tex(p['rose'], p['gold'])), 'BOMI_Ribbon', cap=S.matcap('satin', '#ffffff', 0.55),
                           outline=0.02, outline_col='#8a4258', shade_mul=(0.88, 0.76, 0.82))
    neck = B.b('J_Bip_C_Neck')
    cp, cn, cj, cw = surf_point(top, np.array([0, neck[1] - 0.03, -0.2]), lambda N: N[:, 2] < -0.5)
    bp, bu, bi = S.bow_geom(cp + cn * 0.012, np.array([1.0, 0, 0]), np.array([0, 1.0, 0.1]), 0.05, tails=0.022)
    bp = bp - np.array([0, 0, 0]); bp[:, 2] = np.minimum(bp[:, 2], cp[2] - 0.004)
    garments.add_body_prim(B, bp, garments.vertex_normals(bp, bi), bu, np.tile(cj, (len(bp), 1)), np.tile(cw, (len(bp), 1)), bi, ribbon)
    # ---- jewellery
    pearl = S.fx_material(g, T, S.solid_img('#fff8f0', grad=0.2), 'BOMI_Pearl', cap=S.matcap('pearl', '#ffffff', 1.0), outline=0.0,
                          shade_mul=(0.92, 0.88, 0.9), rim='#ffffff', toony=0.9, shade_shift=0.1)
    gold_m = S.fx_material(g, T, S.solid_img(p['gold']), 'BOMI_Gold', cap=S.matcap('gold', '#ffe7b0', 0.9), outline=0.0,
                           shade_mul=(0.8, 0.72, 0.6), rim='#fff0c8')
    chain = S.fx_material(g, T, garments._img(S.chain_tex(p['gold'])), 'BOMI_Chain', cap=S.matcap('gold', '#ffe7b0', 0.9), outline=0.0)
    crystal = S.gem_material(g, T, 'BOMI_Crystal', p['crystal'], 'crystal', emit=0.12)
    chest = B.b('J_Bip_C_Chest'); hips_y = B.b('J_Bip_C_Hips')[1]
    # pearl buttons down the ivory panel
    pieces = []
    for y in np.linspace(chest[1] + 0.03, hips_y + 0.09, 5):
        pp_, pn, pj, pw = surf_point(top, np.array([0, y, -0.3]), lambda N: N[:, 2] < -0.5)
        sv, _uv, sf = garments.sphere_mesh(pp_ + pn * 0.006, 0.0052)
        pieces.append((sv, sf, pj, pw))
    S.body_pieces(B, pieces, pearl)
    # champagne-gold waist band with a rose crystal at the front
    yb = sk['y_top'] - 0.012; outer = sk['layers'][2]
    garments.fitted_band(B, outer, *_jw_of(B, outer), np.array([0, yb, sk['cz']]), np.array([0, 1.0, 0]),
                         dict(style='metal', color=p['gold'], width=0.011, thick=0.0028, off=0.003, template=T, name='BOMI_WaistBand',
                              rim='#fff0c8', outline=0.0))
    set_cap(g, 'BOMI_WaistBand', S.matcap('gold', '#ffe7b0', 0.9))
    envb = sk['env'](yb); kk = len(envb) // 2
    place_gems(B, dict(P=np.array([[0, yb, sk['cz'] - envb[kk] - 0.02]]), N=np.array([[0, 0, -1.0]]), J=_jw_of(B, np.array([[0, yb, sk['cz'] - envb[kk]]]))[0],
                       W=_jw_of(B, np.array([[0, yb, sk['cz'] - envb[kk]]]))[1]), [[0, yb, -1]], 0.008, crystal, squash=(1.2, 1, 0.6))
    # big rose bow at the back waist with long tails on springs
    back_r = envb[0] + 0.024
    bc = np.array([0, yb + 0.004, sk['cz'] + back_r])
    hj = B.joint_index('J_Bip_C_Hips')
    bp, bu, bi = S.bow_geom(bc, np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), 0.1, st_depth=0.38, tilt=10)
    garments.add_body_prim(B, bp, garments.vertex_normals(bp, bi), bu, np.tile([hj, 0, 0, 0], (len(bp), 1)), np.tile([1.0, 0, 0, 0], (len(bp), 1)), bi, ribbon)
    for sg in (-1, 1):
        S.dangle(B, f'BOMI_BowTail{"L" if sg < 0 else "R"}', 'J_Bip_C_Hips', bc + np.array([sg * 0.008, -0.004, 0.01]),
                 np.array([sg * 0.28, -1.0, 0.22]), 0.25, 0.03, ribbon, n_joints=3, normal=np.array([0, 0, 1.0]), stiffness=0.6,
                 gravity=0.35, drag=0.5, colliders=('J_Bip_C_Hips', 'J_Bip_L_UpperLeg', 'J_Bip_R_UpperLeg'), hit=0.012, taper=0.85)
    # bracelets: pearl strand + gold bangle (right), gold bangle + pearl strand (left)
    for sd in 'LR':
        e = B.b(f'J_Bip_{sd}_LowerArm'); w = B.b(f'J_Bip_{sd}_Hand')
        garments.fitted_band(B, top['P'], top['J'], top['W'], e + (w - e) * 0.965, w - e, dict(style='beads', beads=30, color='#fff8f0',
                             width=0.0065, thick=0.0034, round=True, template=T, name=f'BOMI_Pearls{sd}', rim='#ffffff', outline=0.0))
        set_cap(g, f'BOMI_Pearls{sd}', S.matcap('pearl', '#ffffff', 1.0))
        garments.fitted_band(B, top['P'], top['J'], top['W'], e + (w - e) * 0.995, w - e, dict(style='metal', color=p['gold'], width=0.0042,
                             thick=0.0026, round=True, off=0.004, template=T, name=f'BOMI_Bangle{sd}', rim='#fff0c8', outline=0.0))
        set_cap(g, f'BOMI_Bangle{sd}', S.matcap('gold', '#ffe7b0', 0.9))
    # wrist ruffles (ivory, gold edge)
    def ruffle_tex(uu, vv):
        img = np.tile(ivory, uu.shape + (1,)); img[vv > 0.85] = glt; return img
    for sd in 'LR':
        e = B.b(f'J_Bip_{sd}_LowerArm'); w = B.b(f'J_Bip_{sd}_Hand'); ax = w - e
        S.flared_ring(B, top['P'], top['J'], top['W'], e + ax * 0.93, ax, dict(template=T, name=f'BOMI_Ruffle{sd}', tex=ruffle_tex, length=0.026,
                      flare=0.016, wave=0.004, waves=11, off=0.004, cap=S.matcap('pearl', '#ffffff', 0.4), outline_col='#b48a6a'))
    # choker: rose velvet with a dangling rose crystal heart-drop
    nm = np.array([B.has(i, 'Neck') for i in range(len(B.P))])
    garments.fitted_band(B, B.P[nm], B.J[nm], B.W[nm], np.array([0, neck[1] + 0.036, neck[2]]), np.array([0, 1.0, 0.12]),
                         dict(style='velvet', color=p['rose_dk'], accent=p['gold'], width=0.009, thick=0.0018, off=0.0015, outline=0.0,
                              template=T, name='BOMI_Choker'))
    gv, gf = S.gem_geom(np.zeros(3), 0.0045, 'ico', (1, 1.25, 0.7)); gv[:, 1] -= 0.004
    nk = B.P[nm]; front_z = nk[np.abs(nk[:, 1] - (neck[1] + 0.033)) < 0.01][:, 2].min()
    S.dangle(B, 'BOMI_ChokerDrop', 'J_Bip_C_Neck', np.array([0, neck[1] + 0.031, front_z - 0.005]), np.array([0, -1.0, -0.15]), 0.01, 0.0018,
             chain, n_joints=2, end_gem=(gv, gf), stiffness=0.4, gravity=0.5, hit=0.003)
    # boot bows at the front top of each boot
    for sd in 'LR':
        ll = B.b(f'J_Bip_{sd}_LowerLeg'); f = B.b(f'J_Bip_{sd}_Foot')
        tgt = ll + (f - ll) * 0.42 + np.array([0, 0, -0.2])
        q, n, j, w = surf_point(boots, tgt, lambda N: N[:, 2] < -0.6)
        bp, bu, bi = S.bow_geom(q + n * 0.006, np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), 0.034, tails=0.016)
        garments.add_body_prim(B, bp, garments.vertex_normals(bp, bi), bu, np.tile(j, (len(bp), 1)), np.tile(w, (len(bp), 1)), bi, ribbon)
    # rose bow hairpin with two gold stars (character's left), rose crystal drop earrings
    Hc = B.b('J_Bip_C_Head') + np.array([0, 0.075, 0])
    pos, out = hair_surface_point(g, 'Bob', Hc, (-0.72, 0.45, -0.52))
    up = np.array([0, 1.0, 0]); right = np.cross(up, out); right /= np.linalg.norm(right)
    bp, bu, bi = S.bow_geom(pos + out * 0.012, right, np.cross(out, right), 0.05, tails=0.02, tilt=12)
    hj2 = B.joint_index('J_Bip_C_Head')
    garments.add_body_prim(B, bp, garments.vertex_normals(bp, bi), bu, np.tile([hj2, 0, 0, 0], (len(bp), 1)), np.tile([1.0, 0, 0, 0], (len(bp), 1)), bi, ribbon)
    stars = []
    for d, r in (((-0.62, 0.62, -0.48), 0.0065), ((-0.8, 0.28, -0.52), 0.0055)):
        ps, os_ = hair_surface_point(g, 'Bob', Hc, d)
        gv2, gf2 = S.gem_geom(ps + os_ * 0.004, r, 'star', (1, 1, 1), frame=_frame(os_)); stars.append((gv2, gf2))
    rigid_pieces(B, 'J_Bip_C_Head', stars, gold_m)
    dv, df = S.gem_geom(np.zeros(3), 0.0038, 'ico', (0.8, 1.3, 0.8)); dv[:, 1] -= 0.003
    ear_dangles(B, g, 'BOMI_Earring', chain, (dv, df), 0.014)
    return [top, shorts, boots]
