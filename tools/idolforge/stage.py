"""Stage-costume building blocks for the STEM POP idols (v3 "concert" costumes).

Built on garments.py (skin shells, baking, boots, bands). Adds:
  * fx materials: MToon with an additive matcap (_SphereAdd) for metal / satin / iridescent / crystal looks,
    optional sequin normal map and emission map. three-vrm maps these to matcapTexture / normalMap / emissiveMap.
  * bodice(): fitted top with puff sleeves and a free colour function (embroidery, panels, buttons),
  * skirt_layers(): several skirt layers (pleats, ruffles, partial coat-tail panels) sharing ONE set of
    *Skirt* spring chains so layers move together and never cross,
  * peter_pan_collar(), flared_ring() (ruffle cuffs), ribbon bows, faceted gems / pearls on the body,
    dangles (ribbon tails, chains with charms) on their own spring chains.
Everything is deterministic (seeded patterns only).
"""
import numpy as np
from PIL import Image
import ops
from garments import (C, mix, band, fabric_noise, bake, new_material, add_body_prim, shell, vertex_normals, neighbors,
                      arm_param, leg_param, TORSO, ARM, _img)


# ------------------------------------------------------------------ fx materials

def _tex(g, pil, name):
    return g.add_image(pil, name)


def matcap(kind, tint='#ffffff', strength=1.0, S=256):
    """additive matcap images (black = no change). kinds: silver, gold, satin, iridescent, crystal, pearl"""
    y, x = np.mgrid[0:S, 0:S] / (S - 1) * 2 - 1
    r = np.sqrt(x * x + y * y); inside = (r <= 1).astype(float)
    nz = np.sqrt(np.clip(1 - r * r, 0, 1))
    t = C(tint)
    if kind in ('silver', 'gold'):
        key = np.exp(-(((x + 0.35) ** 2 + (y + 0.45) ** 2) / 0.05)) * 1.0      # top-left hot spot (image y down)
        horizon = np.exp(-((y - 0.05) / 0.12) ** 2) * 0.45 * (1 - r ** 4)
        rim = np.clip(r - 0.75, 0, 1) * 1.2
        v = key + horizon + rim
        img = np.clip(v[..., None] * t, 0, 1)
    elif kind == 'satin':
        v = np.exp(-(((x + 0.2) ** 2) / 0.08 + ((y + 0.25) ** 2) / 0.35)) * 0.5 + np.clip(r - 0.8, 0, 1) * 0.6
        img = v[..., None] * t
    elif kind == 'iridescent':
        ang = np.arctan2(y, x)
        hue = (ang / (2 * np.pi) + r * 0.6) % 1.0
        rgb = np.stack([0.5 + 0.5 * np.cos(2 * np.pi * (hue + k / 3)) for k in range(3)], -1)
        v = (0.25 + 0.75 * r ** 2)
        img = rgb * v[..., None] * 0.55 * t
    elif kind == 'crystal':
        rng = np.random.RandomState(7)
        v = np.zeros_like(x)
        for _ in range(26):
            cx, cy = rng.uniform(-0.9, 0.9, 2); s = rng.uniform(0.002, 0.012)
            v += np.exp(-((x - cx) ** 2 + (y - cy) ** 2) / s) * rng.uniform(0.6, 1.4)
        v += np.clip(r - 0.7, 0, 1) * 1.5
        ang = np.arctan2(y, x)
        disp = np.stack([0.5 + 0.5 * np.cos(ang * 3 + k * 2.1) for k in range(3)], -1)
        img = np.clip(v[..., None] * (0.7 * t + 0.3 * disp), 0, 1)
    elif kind == 'pearl':
        key = np.exp(-(((x + 0.3) ** 2 + (y + 0.4) ** 2) / 0.08)) * 0.8
        ang = np.arctan2(y, x)
        rgb = np.stack([0.5 + 0.5 * np.cos(ang * 2 + k * 2.1) for k in range(3)], -1)
        img = key[..., None] * t + rgb * (r ** 3)[..., None] * 0.25
    else:
        raise ValueError(kind)
    img = np.clip(img * strength, 0, 1) * inside[..., None]
    return _img(img)


def sequin_normal_map(W=512, H=None, cell=10, cell_y=None, tilt=0.55, seed=3):
    """hex-packed discs, each tilted a random way: catches the matcap differently as the fabric moves.
    W x H pixels; cell (x) / cell_y (y) in pixels so sequins stay round on stretched UVs"""
    H = H or W; cy_ = cell_y or cell
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    yy_n = yy * cell / cy_                       # work in an isotropic space
    row = np.floor(yy_n / (cell * 0.866)); xs = xx + (row % 2) * cell / 2
    col = np.floor(xs / cell)
    cx = (col + 0.5) * cell - (row % 2) * cell / 2; cy = (row + 0.5) * cell * 0.866
    d = np.hypot(xx - cx, yy_n - cy) / (cell * 0.48)
    h = (col * 7919 + row * 104729) % 9973
    rng_t = np.random.RandomState(seed); table = rng_t.uniform(-1, 1, (9973, 2)) * tilt
    tx, ty = table[h.astype(int), 0], table[h.astype(int), 1]
    disc = d < 1
    nx = np.where(disc, tx, 0); ny = np.where(disc, ty, 0)
    nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0.05, 1))
    img = np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, nz], -1)
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), 'RGB').convert('RGBA')


def fx_material(g, template, img, name, cap=None, sequins=None, emission=None, emission_color='#000000',
                shade_mul=(0.8, 0.8, 0.86), outline=0.04, outline_col=None, rim=None, toony=0.75, shade_shift=-0.25):
    mi = new_material(g, template, img, name, shade_mul=shade_mul, outline=outline, outline_col=outline_col, rim=rim)
    vm = g.j['extensions']['VRM']['materialProperties'][mi]; gm = g.j['materials'][mi]
    vm['floatProperties']['_ShadeToony'] = toony; vm['floatProperties']['_ShadeShift'] = shade_shift
    if cap is not None:
        vm['textureProperties']['_SphereAdd'] = _tex(g, cap, name + '_matcap')
    if sequins is not None:
        ti = _tex(g, sequins, name + '_sequins')
        vm['textureProperties']['_BumpMap'] = ti; vm['keywordMap']['_NORMALMAP'] = True
        vm['floatProperties']['_BumpScale'] = 1.0
        gm['normalTexture'] = {'index': ti, 'texCoord': 0}
    if emission is not None:
        ti = _tex(g, emission, name + '_emit')
        vm['textureProperties']['_EmissionMap'] = ti
        vm['vectorProperties']['_EmissionColor'] = list(C(emission_color)) + [1]
        gm['emissiveTexture'] = {'index': ti, 'texCoord': 0}; gm['emissiveFactor'] = list(C(emission_color))
    return mi


def solid_img(hexcol, S=16, grad=0.0):
    v = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    return _img(np.tile(C(hexcol), (S, S, 1)) * (1 - grad + grad * v)[..., None])


# ------------------------------------------------------------------ 2D patterns (operate on arrays of coords)

def star4(u, v, cell, r, sharp=0.5):
    """4-point stars on a staggered grid; returns 0..1 mask"""
    row = np.floor(v / cell)
    uu = u + (row % 2) * cell / 2
    du = (uu / cell - np.floor(uu / cell) - 0.5) * cell; dv = (v / cell - np.floor(v / cell) - 0.5) * cell
    q = np.abs(du / r) ** sharp + np.abs(dv / r) ** sharp
    return np.clip((1 - q) / 0.15, 0, 1)


def diamond_lattice(u, v, cell, w):
    a = (u + v) / cell; b = (u - v) / cell
    da = np.abs(a - np.round(a)) * cell; db = np.abs(b - np.round(b)) * cell
    return np.clip((w - np.minimum(da, db)) / (w * 0.5), 0, 1)


def flower5(u, v, cell, r, stagger=True):
    row = np.floor(v / cell)
    uu = u + ((row % 2) * cell / 2 if stagger else 0)
    du = (uu / cell - np.floor(uu / cell) - 0.5) * cell; dv = (v / cell - np.floor(v / cell) - 0.5) * cell
    rr = np.hypot(du, dv); th = np.arctan2(dv, du)
    petal = rr < r * (0.55 + 0.45 * np.abs(np.cos(2.5 * th)))
    centre = rr < r * 0.28
    return petal.astype(float), centre.astype(float)


def dots(u, v, cell, r):
    row = np.floor(v / cell); uu = u + (row % 2) * cell / 2
    du = (uu / cell - np.floor(uu / cell) - 0.5) * cell; dv = (v / cell - np.floor(v / cell) - 0.5) * cell
    return np.clip((r - np.hypot(du, dv)) / (r * 0.3), 0, 1)


def planar(p, n):
    """2D coords for body-space patterns: front/back use (x, y), sides (z, y), tops (x, z)"""
    ax = np.argmax(np.abs(n), 1)
    u = np.where(ax == 0, p[:, 2], p[:, 0]); v = np.where(ax == 1, p[:, 2], p[:, 1])
    return u, v


# ------------------------------------------------------------------ bodice

def bodice(B, st):
    """fitted performance top / dress bodice: torso + full sleeves + optional stand collar, with puff sleeves
    (extra clearance on the upper arm) and a caller-supplied colour function color(tx, ctx)."""
    g = B.g
    hips_y = B.b('J_Bip_C_Hips')[1]
    hem_y = hips_y + st.get('hem', 0.04)
    neck = B.b('J_Bip_C_Neck')
    tL = arm_param(B, 'L'); tR = arm_param(B, 'R')
    isL = B.P[:, 0] < 0
    t_arm = np.where(isL, tL, tR)
    torso = np.array([B.has(i, *TORSO) for i in range(len(B.P))])
    arm = np.array([B.has(i, *ARM) for i in range(len(B.P))])
    hand = np.array([B.has(i, 'Hand', 'Thumb', 'Index', 'Middle', 'Ring', 'Little') for i in range(len(B.P))])
    hips = np.array([B.has(i, 'Hips') for i in range(len(B.P))])
    neckm = np.array([B.has(i, 'Neck') for i in range(len(B.P))])
    headm = np.array([B.has(i, 'Head') for i in range(len(B.P))])
    collar_top = neck[1] + st.get('collar_h', 0.035)
    m = ((torso | hips) & (B.P[:, 1] > hem_y)) | arm | (neckm & (B.P[:, 1] < collar_top))
    m &= ~hand & ~(headm & (B.P[:, 1] > collar_top))
    m &= ~((t_arm > st.get('cuff_t', 1.96)) & (np.abs(B.P[:, 0]) > 0.2))
    onarm = np.abs(B.P[:, 0]) > 0.17
    off = np.where(onarm, st.get('sleeve_off', 0.011), st.get('torso_off', 0.010))
    if st.get('puff'):
        pf = st['puff']
        tt = np.clip((t_arm - pf['t0']) / (pf['t1'] - pf['t0']), 0, 1)
        bump = np.sin(np.pi * tt) ** pf.get('pow', 0.8) * ((t_arm > pf['t0']) & (t_arm < pf['t1']))
        # fuller on the outside/top of the arm than under it (T-pose +y is the top of the arm)
        top = 0.55 + 0.45 * np.clip(B.N[:, 1] * 0.8 + 0.4, 0, 1)
        off = np.where(onarm | (np.abs(B.P[:, 0]) > 0.13), off + pf['amp'] * bump * top, off)
    off = np.where(neckm & (B.P[:, 1] > neck[1] - 0.03), st.get('collar_off', 0.013), off)
    sh = shell(B, m, off, iters=st.get('iters', 10))
    P, I, idx = sh['P'], sh['I'], sh['idx']
    # straight hem
    Em = sh['mid'][np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])]
    key = np.sort(Em, 1); u_, inv_, c_ = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    bm = np.unique(key[c_[inv_.reshape(-1)] == 1])
    bnd = np.isin(sh['mid'], bm) & (P[:, 1] < hem_y + 0.05) & (np.abs(B.P[idx, 0]) < 0.2)
    if bnd.any():
        P[bnd, 1] = np.median(P[bnd, 1]) - 0.004
        sh['N'] = vertex_normals(P, I, sh['mid'])
    t_s = t_arm[idx]
    collar_m = ((B.P[idx, 1] > neck[1] - st.get('collar_drop', 0.012)) & (np.abs(B.P[idx, 0]) < 0.09)).astype(float)
    attrs = {'p': B.P[idx], 'n': B.N[idx], 't': t_s, 'arm': onarm[idx].astype(float), 'collar': collar_m, 'q': P}
    ctx = dict(hem_y=hem_y, neck=neck, collar_top=collar_top, chest=B.b('J_Bip_C_Chest'), uc=B.b('J_Bip_C_UpperChest'),
               hips_y=hips_y)
    img = bake(sh['UV'], I, attrs, lambda tx: st['color'](tx, ctx), size=st.get('tex', 2048))
    mat = fx_material(g, st['template'], img, st['name'], cap=st.get('cap'), sequins=st.get('sequins'),
                      shade_mul=st.get('shade', (0.8, 0.78, 0.86)), outline=st.get('outline', 0.05), outline_col=st.get('outline_col'),
                      rim=st.get('rim'))
    add_body_prim(B, P, sh['N'], sh['UV'], sh['J'], sh['W'], I, mat)
    sh['P'] = P
    return sh


# ------------------------------------------------------------------ layered skirts

def skirt_layers(B, st):
    """several ring layers around the hips sharing one set of 6 *Skirt* spring chains.
    st: waist, fit (point arrays), margin, sector, prefix, stiffness, layers=[dict(name, template, length, off, flare,
    pleats=(n, depth), ruffle=(n, amp), arc=(lo, hi) for partial panels, tex(uu, vv)->img array, cap, sequins, outline)]
    Layers are listed inner -> outer; give inner layers smaller `off` (radius add)."""
    g = B.g
    hips = B.b('J_Bip_C_Hips'); ul = B.b('J_Bip_L_UpperLeg')
    y_top = hips[1] + st.get('waist', 0.065)
    Lmax = max(l['length'] for l in st['layers'])
    y_bot = ul[1] - Lmax
    cz = hips[2]
    nth = st.get('nth', 96)
    th = np.linspace(-np.pi, np.pi, nth, endpoint=False)
    Q = np.concatenate(st['fit'])
    Q = Q[(Q[:, 1] < y_top + 0.03) & (Q[:, 1] > y_bot - 0.05) & (np.abs(Q[:, 0]) < 0.2)]
    a = np.arctan2(Q[:, 0], -(Q[:, 2] - cz)); r = np.hypot(Q[:, 0], Q[:, 2] - cz)
    NY = 25
    ys = np.linspace(y_top, y_bot, NY)
    R = np.zeros((NY, nth))
    for i, y in enumerate(ys):
        sel_y = (Q[:, 1] <= y + 0.03) & (Q[:, 1] >= y - 0.03)
        for k, t in enumerate(th):
            d = np.angle(np.exp(1j * (a - t)))
            sel = sel_y & (np.abs(d) < st.get('sector', 0.12))
            R[i, k] = r[sel].max() if sel.any() else 0
    for i in range(1, NY): R[i] = np.maximum(R[i], R[i - 1])
    ker = np.array([1, 2, 3, 2, 1], float); ker /= ker.sum()
    for i in range(NY): R[i] = np.convolve(np.concatenate([R[i, -2:], R[i], R[i, :2]]), ker, 'valid')
    for _ in range(3): R[1:-1] = 0.25 * R[:-2] + 0.5 * R[1:-1] + 0.25 * R[2:]
    for i in range(1, NY): R[i] = np.maximum(R[i], R[i - 1])
    R += st.get('margin', 0.008)
    R[0] -= st.get('margin', 0.008) - 0.006
    env = lambda y: np.array([np.interp(-y, -ys, R[:, k]) for k in range(nth)])
    # shared chains on the outer-layer envelope
    pre = st.get('prefix', '')
    chains = [('L', 'Front', -0.45), ('R', 'Front', 0.45), ('L', 'Side', -1.57), ('R', 'Side', 1.57), ('L', 'Back', -2.6), ('R', 'Back', 2.6)]
    Wm = g.world_matrices(); sa = g.j['extensions']['VRM']['secondaryAnimation']
    chain_j, chain_th, roots = [], [], []
    hidx = g.node_index('J_Bip_C_Hips')
    for (sd, nm, t) in chains:
        kk = int(np.argmin(np.abs(np.angle(np.exp(1j * (th - t))))))
        pts = []
        for f in (0.0, 0.5, 1.0):
            y = y_top + (y_bot - y_top) * f; rr = env(y)[kk] + 0.01
            pts.append(np.array([np.sin(th[kk]) * rr, y, cz - np.cos(th[kk]) * rr]))
        prev, prev_pos, js = hidx, Wm[hidx][:3, 3], []
        for k2, (jp, suf) in enumerate(zip(pts, ['1', '2', '2_end'])):
            name = f'J_Sec_{sd}_{pre}LSkirt{nm}{suf}'
            g.j['nodes'].append({'name': name, 'translation': [float(x) for x in (jp - prev_pos)]})
            ni = len(g.j['nodes']) - 1; g.j['nodes'][prev].setdefault('children', []).append(ni)
            B.bw[name] = jp.copy(); js.append(B.joint_index(name))
            prev, prev_pos = ni, jp
            if k2 == 0: roots.append(ni)
        chain_j.append(js); chain_th.append(t)
    chain_th = np.array(chain_th); order = np.argsort(chain_th)
    hj = B.joint_index('J_Bip_C_Hips')
    lj = {'L': B.joint_index('J_Bip_L_UpperLeg'), 'R': B.joint_index('J_Bip_R_UpperLeg')}

    def weights(t, f):
        d = np.angle(np.exp(1j * (chain_th[order] - t)))
        lo = order[np.argmax(np.where(d <= 0, d, -9))]; hi = order[np.argmin(np.where(d > 0, d, 9))]
        dlo = abs(np.angle(np.exp(1j * (chain_th[lo] - t)))); dhi = abs(np.angle(np.exp(1j * (chain_th[hi] - t))))
        wa = dhi / (dlo + dhi + 1e-9); wb = 1 - wa
        if f < 0.1: return [hj, hj, hj, hj], [1, 0, 0, 0]
        seg = 0 if f < 0.5 else 1
        hipw = max(0.0, 0.3 - f) * 1.6
        legw = 0.3 * max(0.0, (f - 0.3) / 0.7) * (abs(np.sin(t)) < 0.8)
        sd = 'L' if t < 0 else 'R'
        return [chain_j[lo][seg], chain_j[hi][seg], hj, lj[sd]], [wa * (1 - hipw - legw), wb * (1 - hipw - legw), hipw, legw]

    out = []
    for L in st['layers']:
        y_hem = ul[1] - L['length']
        ny = L.get('ny', 14)
        yl = np.linspace(y_top - L.get('top_drop', 0.0), y_hem, ny)
        arc = L.get('arc')
        if arc:
            lo, hi = arc; cols = np.linspace(lo, hi, L.get('ncol', 40))
            closed = False
        else:
            cols = th; closed = True
        nc = len(cols)
        rows = []
        for i, y in enumerate(yl):
            f = (y_top - y) / (y_top - y_bot)
            fl = (i / (ny - 1))
            base = env(y)
            rb = np.interp(cols, np.concatenate([th - 2 * np.pi, th, th + 2 * np.pi]), np.tile(base, 3))
            rr = rb + L.get('off', 0.0) + L.get('flare', 0.0) * fl ** 1.3
            if L.get('pleats'):
                n, dep = L['pleats']; ph = (cols * n / (2 * np.pi)) % 1.0
                saw = np.abs(ph - 0.5) * 2                                          # triangle wave: knife-ish pleats
                rr = rr + dep * (saw - 0.5) * np.clip(fl * 1.6 - 0.15, 0, 1)
            if L.get('ruffle'):
                n, amp = L['ruffle']
                rr = rr + amp * np.sin(cols * n) * np.clip((fl - 0.25) / 0.75, 0, 1) ** 1.5
            rows.append(np.stack([np.sin(cols) * rr, np.full(nc, y), cz - np.cos(cols) * rr], 1))
        P = np.concatenate(rows)
        I = []
        for i in range(ny - 1):
            for k in range(nc if closed else nc - 1):
                a0 = i * nc + k; b0 = i * nc + (k + 1) % nc; c0 = a0 + nc; d0 = b0 + nc
                I += [[a0, b0, c0], [b0, d0, c0]]
        I = np.array(I)
        uu = np.tile((cols - cols.min()) / (cols.max() - cols.min() + (2 * np.pi / nc if closed else 0)), ny)
        vv = np.repeat(np.linspace(0, 1, ny), nc)
        UV = np.stack([uu, vv], 1)
        J = np.zeros((len(P), 4), np.int64); Wt = np.zeros((len(P), 4))
        for vi in range(len(P)):
            f = (y_top - P[vi, 1]) / (y_top - y_bot)
            jj, ww = weights(cols[vi % nc], f); J[vi] = jj; Wt[vi] = ww
        N = vertex_normals(P, I)
        S = L.get('tex_size', 1024)
        uu_i = np.linspace(0, 1, S)[None, :].repeat(S, 0); vv_i = np.linspace(0, 1, S)[:, None].repeat(S, 1)
        img = _img(np.clip(L['tex'](uu_i, vv_i), 0, 1))
        mat = fx_material(g, L['template'], img, L['name'], cap=L.get('cap'), sequins=L.get('sequins'),
                          shade_mul=L.get('shade', (0.75, 0.72, 0.82)), outline=L.get('outline', 0.04), outline_col=L.get('outline_col'),
                          rim=L.get('rim'), toony=0.6)
        add_body_prim(B, P, N, UV, J, Wt, I, mat)
        out.append(P)
    cg = [i for i, c in enumerate(sa['colliderGroups']) if 'UpperLeg' in g.j['nodes'][c['node']]['name'] or 'Hips' in g.j['nodes'][c['node']]['name']]
    sa['boneGroups'].append({'comment': 'Skirt', 'stiffiness': st.get('stiffness', 1.6), 'gravityPower': 0.25, 'gravityDir': {'x': 0, 'y': -1, 'z': 0},
                             'dragForce': 0.7, 'center': -1, 'hitRadius': 0.03, 'bones': roots, 'colliderGroups': cg})
    return dict(layers=out, y_top=y_top, env=env, cz=cz)


# ------------------------------------------------------------------ collar / ruffles

def _knn_surface(Pq, Ps, Ns, k=8):
    """inverse-distance blend of the k nearest shell vertices: (position, normal, index of nearest)"""
    D = ((Pq[:, None, :] - Ps[None]) ** 2).sum(-1)
    nn = np.argsort(D, 1)[:, :k]
    d = np.sqrt(np.take_along_axis(D, nn, 1)) + 1e-5
    w = 1 / d; w /= w.sum(1, keepdims=True)
    P = (Ps[nn] * w[..., None]).sum(1); N = (Ns[nn] * w[..., None]).sum(1)
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    return P, N, nn[:, 0]


def peter_pan_collar(B, top, st):
    """two rounded flat collar lobes lying on the bodice around the neck (gap at centre front)"""
    g = B.g
    neck = B.b('J_Bip_C_Neck')
    y0 = neck[1] + st.get('y', -0.012)
    c = np.array([0.0, y0, neck[2] + st.get('dz', 0.012)])
    Rn = st.get('neck_r', 0.052); Wmax = st.get('width', 0.05); drop = st.get('drop', 0.035)
    phi0, phir = st.get('gap', 0.07), st.get('round', 0.55)
    nphi, nr = 72, 8
    phis = np.concatenate([np.linspace(phi0, np.pi, nphi // 2), np.linspace(-np.pi, -phi0, nphi // 2)])
    Ps, Ns = top['P'], top['N']
    near = np.linalg.norm(Ps - c, axis=1) < 0.25
    Ps_n, Ns_n, ids = Ps[near], Ns[near], np.where(near)[0]
    grid = []
    for ph in phis:
        a = abs(ph)
        W = Wmax if a > phi0 + phir else Wmax * np.sqrt(max(0.0, 1 - ((phi0 + phir - a) / phir) ** 2))
        W = max(W, 0.004)
        for j in range(nr):
            rr = j / (nr - 1)
            dirv = np.array([np.sin(ph), 0, -np.cos(ph)])        # phi=0 -> front (-z)
            p = c + dirv * (Rn + rr * W * 1.25) + np.array([0, -rr * drop * (0.6 + 0.4 * np.cos(ph) ** 2), 0])
            grid.append(p)
    grid = np.array(grid)
    Pp, Np_, nn = _knn_surface(grid, Ps_n, Ns_n)
    Pp = Pp + Np_ * (st.get('lift', 0.004) + 0.003 * np.tile(np.linspace(0, 1, nr), len(phis)))[:, None]
    nphi_t = len(phis)
    G = Pp.reshape(nphi_t, nr, 3)
    for _ in range(3):
        G[1:-1] = 0.25 * G[:-2] + 0.5 * G[1:-1] + 0.25 * G[2:]
    Pp = G.reshape(-1, 3)
    I = []
    half = nphi_t // 2
    for i in range(nphi_t - 1):
        if i == half - 1: continue                                   # split between the lobes (back seam stays joined)
        for j in range(nr - 1):
            a0 = i * nr + j; b0 = a0 + nr
            I += [[a0, b0, a0 + 1], [a0 + 1, b0, b0 + 1]]
    # join the two lobes at the back (phi = +pi and -pi are the same place)
    for j in range(nr - 1):
        a0 = (half - 1) * nr + j; b0 = half * nr + j
        I += [[a0, b0, a0 + 1], [a0 + 1, b0, b0 + 1]]
    I = np.array(I)
    UV = np.stack([np.repeat(np.linspace(0, 1, nphi_t), nr), np.tile(np.linspace(0, 1, nr), nphi_t)], 1)
    J = top['J'][ids[nn]]; W = top['W'][ids[nn]]
    S = 512
    uu = np.linspace(0, 1, S)[None, :].repeat(S, 0); vv = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    img = st['tex'](uu, vv)
    mat = fx_material(g, st['template'], _img(np.clip(img, 0, 1)), st['name'], cap=st.get('cap'), outline=0.03,
                      outline_col=st.get('outline_col'), shade_mul=(0.85, 0.82, 0.86))
    add_body_prim(B, Pp, vertex_normals(Pp, I), UV, J, W, I, mat)
    return Pp


def flared_ring(B, Q, QJ, QW, center, axis, st):
    """ruffle: a cone-shaped ring fitted around points Q at `center`, opening along `axis` by `flare`
    with `waves` gathers. Used for wrist ruffles."""
    g = B.g
    u = axis / np.linalg.norm(axis)
    a0 = np.cross(u, [0, 0, 1.0]) if abs(u[2]) < 0.9 else np.cross(u, [1.0, 0, 0]); a0 /= np.linalg.norm(a0); a1 = np.cross(u, a0)
    d = (Q - center) @ u
    sel = np.abs(d) < 0.012
    Qs = Q[sel] - center; Js, Ws = QJ[sel], QW[sel]
    x, y = Qs @ a0, Qs @ a1; cx, cy = (x.max() + x.min()) / 2, (y.max() + y.min()) / 2
    th0 = np.arctan2(y - cy, x - cx); rr = np.hypot(x - cx, y - cy)
    n = 72; tt = np.linspace(-np.pi, np.pi, n, endpoint=False)
    R = np.array([(rr[m_].max() if m_.any() else np.nan) for m_ in (np.abs(np.angle(np.exp(1j * (th0 - a)))) < 0.25 for a in tt)])
    ok = ~np.isnan(R); xs = np.concatenate([tt[ok] - 2 * np.pi, tt[ok], tt[ok] + 2 * np.pi]); R = np.interp(tt, xs, np.tile(R[ok], 3))
    for _ in range(3): R = 0.25 * np.roll(R, 1) + 0.5 * R + 0.25 * np.roll(R, -1)
    c3 = center + cx * a0 + cy * a1
    dirs = np.cos(tt)[:, None] * a0 + np.sin(tt)[:, None] * a1
    L = st.get('length', 0.03); nl = 6
    rows = []
    for k in range(nl):
        f = k / (nl - 1)
        rad = R + st.get('off', 0.003) + st.get('flare', 0.02) * f ** 1.4 + st.get('wave', 0.006) * np.sin(tt * st.get('waves', 9)) * f ** 1.2
        rows.append(c3 + dirs * rad[:, None] + u * (L * f + st.get('shift', 0.0)))
    P = np.concatenate(rows)
    I = []
    for k in range(nl - 1):
        for a in range(n):
            b = (a + 1) % n; i0 = k * n
            I += [[i0 + a, i0 + b, i0 + n + a], [i0 + b, i0 + n + b, i0 + n + a]]
    I = np.array(I)
    UV = np.stack([np.tile(np.arange(n) / n, nl), np.repeat(np.linspace(0, 1, nl), n)], 1)
    ring = c3 + dirs * R[:, None]
    nn = np.argmin(((ring[:, None, :] - (Qs + center)[None]) ** 2).sum(-1), 1)
    J = np.tile(Js[nn], (nl, 1)); W = np.tile(Ws[nn], (nl, 1))
    S = 256
    uu = np.linspace(0, 1, S)[None, :].repeat(S, 0); vv = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    mat = fx_material(g, st['template'], _img(np.clip(st['tex'](uu, vv), 0, 1)), st['name'], cap=st.get('cap'), outline=0.02,
                      outline_col=st.get('outline_col'), shade_mul=(0.85, 0.82, 0.86))
    add_body_prim(B, P, vertex_normals(P, I), UV, J, W, I, mat)


# ------------------------------------------------------------------ gems, pearls, bows

def ico(r=1.0):
    t = (1 + 5 ** 0.5) / 2
    V = np.array([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
                  [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]], float)
    V /= np.linalg.norm(V, axis=1, keepdims=True)
    F = np.array([[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
                  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]])
    return V * r, F


def gem_geom(center, r, shape='ico', squash=(1, 1, 1), frame=None):
    """flat-shaded faceted gem (unshared vertices so every facet flashes on its own)"""
    if shape == 'star':
        # 4-point star (two crossed squashed diamonds) + raised centre: a jewel star
        pts = []
        F = []
        k = 8
        for i in range(k):
            a = 2 * np.pi * i / k; rad = r if i % 2 == 0 else r * 0.38
            pts.append([np.cos(a) * rad, np.sin(a) * rad, 0])
        pts = np.array(pts); top = np.array([0, 0, r * 0.45]); bot = np.array([0, 0, -r * 0.2])
        V = []
        for i in range(k):
            a, b = pts[i], pts[(i + 1) % k]
            V += [top, a, b, bot, b, a]
        V = np.array(V); F = np.arange(len(V)).reshape(-1, 3)
    else:
        V0, F0 = ico(r)
        V = V0[F0].reshape(-1, 3); F = np.arange(len(V)).reshape(-1, 3)
    V = V * np.array(squash)
    if frame is not None:
        V = V @ np.array(frame)          # rows: x, y, z axes
    return V + center, F


def body_pieces(B, pieces, mat, uv=(0.5, 0.5)):
    """add several small meshes [(P, I, J, W)] as one body primitive with one material"""
    Ps, Is, Js, Ws, base = [], [], [], [], 0
    for P, I, J, W in pieces:
        Ps.append(P); Is.append(I + base); base += len(P)
        Js.append(np.tile(J, (len(P), 1)) if np.ndim(J) == 1 else J); Ws.append(np.tile(W, (len(P), 1)) if np.ndim(W) == 1 else W)
    P = np.concatenate(Ps); I = np.concatenate(Is)
    UV = np.tile(uv, (len(P), 1))
    add_body_prim(B, P, vertex_normals(P, I), UV, np.concatenate(Js), np.concatenate(Ws), I, mat)


def nearest_jw(Q, src):
    """joints/weights of the nearest vertex of a garment dict (P, J, W)"""
    D = ((Q[:, None, :] - src['P'][None]) ** 2).sum(-1); k = np.argmin(D, 1)
    return src['J'][k], src['W'][k], src['P'][k], src['N'][k] if 'N' in src else None


def gem_material(g, template, name, color, kind='crystal', emit=0.0, shade=(0.9, 0.9, 0.95)):
    cap = matcap(kind, '#ffffff' if kind == 'crystal' else color, 1.0)
    em = solid_img(color) if emit > 0 else None
    ec = '#%02x%02x%02x' % tuple(int(c * 255 * emit) for c in C(color)) if emit > 0 else '#000000'
    return fx_material(g, template, solid_img(color, grad=0.25), name, cap=cap, emission=em, emission_color=ec,
                       shade_mul=shade, outline=0.0, rim='#ffffff', toony=0.9, shade_shift=0.1)


def bow_geom(center, right, up, size, loop_w=None, tails=0.0, tilt=14.0, st_depth=0.22):
    """ribbon bow: two loops (ribbon width vertical, loop bulging toward +fwd), a knot, optional short tails.
    Returns P, UV, I in world space."""
    right = right / np.linalg.norm(right); up = up - (up @ right) * right; up /= np.linalg.norm(up)
    fwd = np.cross(right, up)
    s = size; w = loop_w or s * 0.42
    Ps, UVs, Is, base = [], [], [], 0

    def strip(path, wid, side, v0, v1):
        nonlocal base
        n = len(path)
        L = path - side * wid[:, None] / 2; R = path + side * wid[:, None] / 2
        P = np.concatenate([L, R]); uv = np.stack([np.concatenate([np.zeros(n), np.ones(n)]), np.tile(np.linspace(v0, v1, n), 2)], 1)
        I = []
        for k in range(n - 1): I += [[k, n + k, k + 1], [k + 1, n + k, n + k + 1]]
        Ps.append(P); UVs.append(uv); Is.append(np.array(I) + base); base += len(P)

    for sgn in (-1, 1):
        ss = np.linspace(0, 1, 28)
        x = s * 0.5 * (1 - np.cos(2 * np.pi * ss)) * sgn
        z = s * st_depth * np.sin(2 * np.pi * ss)
        ang = np.radians(tilt) * sgn
        y = x * np.tan(ang)
        path = center + np.outer(x, right) + np.outer(y, up) + np.outer(z, fwd)
        wid = w * (0.45 + 0.55 * np.sin(np.pi * ss) ** 0.7)
        side = np.tile(up, (len(ss), 1))
        strip(path, wid, side, 0.0, 0.8)
    # knot: short wide band wrapped around the centre
    kt = np.linspace(0, 2 * np.pi, 20)
    kpath = center + np.outer(np.cos(kt) * s * 0.11, right) + np.outer(np.sin(kt) * s * 0.09, fwd) + fwd * s * 0.02
    strip(kpath, np.full(20, w * 0.75), np.tile(up, (20, 1)), 0.8, 1.0)
    if tails > 0:
        for sgn in (-1, 1):
            tt = np.linspace(0, 1, 10)
            path = center + np.outer(sgn * (0.04 + 0.35 * tt) * s, right) + np.outer(-tt * tails, up) + fwd * s * 0.03
            dv = sgn * 0.35 * s * right - tails * up; dv /= np.linalg.norm(dv)
            sd = np.cross(fwd, dv); sd /= np.linalg.norm(sd)
            strip(path, np.full(10, w * 0.6), np.tile(sd, (10, 1)), 0.0, 0.8)
    return np.concatenate(Ps), np.concatenate(UVs), np.concatenate(Is)


def ribbon_tex(base, edge=None, pattern=None, S=128):
    uu = np.linspace(0, 1, S)[None, :].repeat(S, 0); vv = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    img = np.tile(C(base), (S, S, 1)) * (0.92 + 0.08 * np.sin(uu * np.pi)[..., None])
    if edge:
        e = (uu < 0.09) | (uu > 0.91)
        img[e] = C(edge)
    if pattern == 'dots':
        dm = dots(uu * 8, vv * 32, 1.0, 0.18) > 0.5
        img[dm] = C(edge or '#ffffff')
    return img


# ------------------------------------------------------------------ dangles on spring chains

def dangle(B, name, parent_bone, anchor, dirv, length, width, mat, n_joints=3, normal=None, end_gem=None,
           stiffness=0.5, gravity=0.4, drag=0.5, colliders=(), hit=0.01, taper=1.0):
    """a ribbon/chain that hangs from `anchor` along `dirv`, skinned to its own spring chain (child of parent_bone).
    end_gem: (P, I) mesh placed at the tip, skinned to the last joint (added to the same primitive)."""
    g = B.g
    dirv = dirv / np.linalg.norm(dirv)
    nrm = normal if normal is not None else np.array([0, 0, -1.0])
    nrm = nrm - (nrm @ dirv) * dirv; nrm /= np.linalg.norm(nrm)
    side = np.cross(dirv, nrm)
    nseg = 4 * n_joints + 1
    t = np.linspace(0, 1, nseg)
    path = anchor + np.outer(t * length, dirv)
    wid = width * (1 - (1 - taper) * t)
    L = path - side * wid[:, None] / 2; R = path + side * wid[:, None] / 2
    P = np.concatenate([L, R]); UV = np.stack([np.concatenate([np.zeros(nseg), np.ones(nseg)]), np.tile(t, 2)], 1)
    I = []
    for k in range(nseg - 1): I += [[k, nseg + k, k + 1], [k + 1, nseg + k, nseg + k + 1]]
    I = np.array(I)
    parent = g.node_index(parent_bone); Wm = g.world_matrices()
    jpos = [anchor + dirv * length * k / n_joints for k in range(n_joints + 1)]
    prev, prev_pos, names = parent, Wm[parent][:3, 3], []
    for k, jp in enumerate(jpos):
        nm = f'J_Sec_{name}_{k}'
        g.j['nodes'].append({'name': nm, 'translation': [float(x) for x in (jp - prev_pos)]})
        ni = len(g.j['nodes']) - 1; g.j['nodes'][prev].setdefault('children', []).append(ni)
        B.bw[nm] = jp.copy(); names.append(nm); prev, prev_pos = ni, jp
    ji = [B.joint_index(nm) for nm in names]
    J, W = [], []
    for tt in np.concatenate([t, t]):
        f = tt * n_joints; k = min(int(f), n_joints - 1); fr = f - k
        J.append([ji[k], ji[k + 1], ji[0], ji[0]]); W.append([1 - fr, fr, 0, 0])
    J = np.array(J); W = np.array(W, float)
    if end_gem is not None:
        gp, gi = end_gem
        gp = gp + path[-1]
        I = np.concatenate([I, gi + len(P)]); P = np.concatenate([P, gp])
        UV = np.concatenate([UV, np.tile([0.5, 0.98], (len(gp), 1))])
        J = np.concatenate([J, np.tile([ji[-1], 0, 0, 0], (len(gp), 1))]); W = np.concatenate([W, np.tile([1.0, 0, 0, 0], (len(gp), 1))])
    add_body_prim(B, P, vertex_normals(P, I), UV, J, W, I, mat)
    sa = g.j['extensions']['VRM']['secondaryAnimation']
    cg = [i for i, c in enumerate(sa['colliderGroups']) if g.j['nodes'][c['node']]['name'] in colliders]
    sa['boneGroups'].append({'comment': name, 'stiffiness': stiffness, 'gravityPower': gravity, 'gravityDir': {'x': 0, 'y': -1, 'z': 0},
                             'dragForce': drag, 'center': -1, 'hitRadius': hit, 'bones': [g.node_index(names[1])], 'colliderGroups': cg})
    return path


def chain_tex(metal, S=64):
    """tiny chain links along v"""
    uu = np.linspace(0, 1, S)[None, :].repeat(S, 0); vv = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    link = (np.abs(((vv * 40) % 1) - 0.5) < 0.32) & (np.abs(uu - 0.5) < 0.42)
    img = np.tile(C(metal) * 0.45, (S, S, 1)); img[link] = C(metal)
    return img
