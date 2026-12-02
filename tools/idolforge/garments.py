"""Procedural garments for VRoid bodies.

Every garment is built from the character's own skin mesh (same skeleton, same skin weights), so it deforms
exactly like the body and cannot drift away from it:
  * shells (track top, pants, shorts, sneakers, strap bands): skin triangles of a region, pushed outward,
    smoothed, then clearance-enforced against the skin they came from
  * generated meshes (collar, skirt, hanging straps, hair tie): explicit geometry with weights copied from the
    nearest skin vertex or bound to dedicated spring-bone chains
Textures are baked procedurally in the body's UV layout (or a garment's own UVs) by evaluating a colour
function at the interpolated rest-pose 3D position of each texel, so stripes, zips and seams stay crisp.
VRoid VRM0 rest pose: T-pose, character faces -Z, J_Bip_L_* on -X.
"""
import copy
import numpy as np
from PIL import Image
from glb import GLB, prim_geometry
import ops

# ------------------------------------------------------------------ body info

class Body:
    def __init__(self, g):
        self.g = g; j = g.j
        self.mi = g.mesh_index('Body.baked')
        self.node = [n for n in j['nodes'] if n.get('mesh') == self.mi][0]
        self.skin = j['skins'][self.node['skin']]
        self.jn = [j['nodes'][k]['name'] for k in self.skin['joints']]
        prims = j['meshes'][self.mi]['primitives']
        skin_prims = [p for p in prims if 'SKIN' in j['materials'][p['material']]['name']]
        self.P, self.N, self.UV, self.J, self.W, _ = prim_geometry(g, skin_prims[0])
        self.T = np.concatenate([g.acc(p['indices']).astype(np.int64).reshape(-1, 3) for p in skin_prims])
        self.W = self.W / self.W.sum(1, keepdims=True)
        self.dom = np.array([self.jn[self.J[i, np.argmax(self.W[i])]] for i in range(len(self.P))])
        Wm = g.world_matrices()
        self.bw = {j['nodes'][i]['name']: Wm[i][:3, 3].copy() for i in range(len(j['nodes']))}
        self.skin_mat = g.j['materials'][skin_prims[0]['material']]['name']
        # position-merged vertex ids (UV seams split vertices)
        key = np.round(self.P * 2e4).astype(np.int64)
        _, self.mid = np.unique(key, axis=0, return_inverse=True)
        self.mid = self.mid.reshape(-1)

    def b(self, name): return self.bw[name]

    def joint_index(self, name):
        """index of a bone in the body skin's joint list (appending it if missing)"""
        if name in self.jn: return self.jn.index(name)
        ni = self.g.node_index(name)
        self.skin['joints'].append(ni); self.jn.append(name)
        # extend inverse bind matrices
        a = self.skin['inverseBindMatrices']; M = self.g.acc(a)
        X = np.eye(4); X[:3, 3] = -self.bw[name]
        self.g.set_acc(a, np.vstack([M, X.T.reshape(1, 16)]).astype(np.float32))
        return len(self.jn) - 1

    def has(self, v, *subs):
        d = self.dom[v]; return any(s in d for s in subs)


def side_names(prefix):
    return [prefix.replace('X', 'L'), prefix.replace('X', 'R')]


# ------------------------------------------------------------------ geometry helpers

def vertex_normals(P, I, merge_ids=None):
    N = np.zeros_like(P)
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
    for k in range(3): np.add.at(N, I[:, k], f)
    if merge_ids is not None:
        acc = np.zeros((merge_ids.max() + 1, 3)); np.add.at(acc, merge_ids, N); N = acc[merge_ids]
    n = np.linalg.norm(N, axis=1, keepdims=True)
    return np.where(n > 1e-12, N / np.maximum(n, 1e-12), [0, 1, 0])


def neighbors(I, n, merge_ids=None):
    """adjacency (CSR-ish lists) over merged ids"""
    m = merge_ids if merge_ids is not None else np.arange(n)
    E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    E = m[E]; E = np.concatenate([E, E[:, ::-1]])
    E = np.unique(E, axis=0)
    return E


def smooth_offset(P_skin, N_skin, P, I, merge_ids, iters, dmin, lam=0.5, pin=None):
    """Laplacian-smooth a shell, then enforce >= dmin clearance along the skin normal"""
    E = neighbors(I, len(P), merge_ids)
    nm = merge_ids.max() + 1
    Q = np.zeros((nm, 3)); cnt = np.zeros(nm)
    np.add.at(Q, merge_ids, P); np.add.at(cnt, merge_ids, 1); Q /= cnt[:, None]
    S0 = np.zeros((nm, 3)); np.add.at(S0, merge_ids, P_skin); S0 /= cnt[:, None]
    N0 = np.zeros((nm, 3)); np.add.at(N0, merge_ids, N_skin); N0 /= np.maximum(np.linalg.norm(N0, axis=1, keepdims=True), 1e-9)
    D = np.zeros(nm); np.add.at(D, merge_ids, dmin if np.ndim(dmin) else np.full(len(P), dmin)); D /= cnt
    deg = np.bincount(E[:, 0], minlength=nm).astype(float)
    pinm = None
    if pin is not None:
        pinm = np.zeros(nm, bool); pinm[merge_ids[pin]] = True
    for _ in range(iters):
        acc = np.zeros((nm, 3)); np.add.at(acc, E[:, 0], Q[E[:, 1]])
        avg = np.where(deg[:, None] > 0, acc / np.maximum(deg[:, None], 1), Q)
        Qn = Q * (1 - lam) + avg * lam
        if pinm is not None: Qn[pinm] = Q[pinm]
        h = np.einsum('ij,ij->i', Qn - S0, N0)
        Q = Qn + N0 * np.maximum(D - h, 0)[:, None]
    return Q[merge_ids]


def boundary_loops(I):
    """ordered boundary vertex loops of a triangle mesh (by vertex index)"""
    E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])
    key = np.sort(E, 1)
    u, inv, c = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    bd = E[c[inv.reshape(-1)] == 1]
    nxt = {}
    for a, b in bd: nxt.setdefault(a, []).append(b)
    loops, seen = [], set()
    for s in list(nxt):
        if s in seen: continue
        loop = [s]; seen.add(s); cur = s
        while True:
            cand = [x for x in nxt.get(cur, []) if x not in seen]
            if not cand: break
            cur = cand[0]; loop.append(cur); seen.add(cur)
        loops.append(loop)
    return loops


# ------------------------------------------------------------------ texture baking

def bake(UV, I, attrs, color_fn, size=2048, dilate=6, bg=(0, 0, 0, 0)):
    """rasterize triangles in UV space; attrs: dict name -> per-vertex array (n,) or (n,k);
    color_fn(dict name -> per-texel arrays) -> (m,3) floats 0..1 (optionally (m,4))."""
    img = np.zeros((size, size, 4), np.float32); img[...] = np.array(bg, np.float32) / 255.0
    filled = np.zeros((size, size), bool)
    uvp = np.stack([UV[:, 0] * size - 0.5, UV[:, 1] * size - 0.5], 1)    # glTF uv: v down, image row = v*size
    xs_all, ys_all, tri_all, bary_all = [], [], [], []
    for t, (a, b, c) in enumerate(I):
        pa, pb, pc = uvp[a], uvp[b], uvp[c]
        x0 = int(np.floor(min(pa[0], pb[0], pc[0]))) - 1; x1 = int(np.ceil(max(pa[0], pb[0], pc[0]))) + 1
        y0 = int(np.floor(min(pa[1], pb[1], pc[1]))) - 1; y1 = int(np.ceil(max(pa[1], pb[1], pc[1]))) + 1
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        xs = xs.ravel(); ys = ys.ravel()
        d = (pb[1] - pc[1]) * (pa[0] - pc[0]) + (pc[0] - pb[0]) * (pa[1] - pc[1])
        if abs(d) < 1e-12: continue
        l1 = ((pb[1] - pc[1]) * (xs - pc[0]) + (pc[0] - pb[0]) * (ys - pc[1])) / d
        l2 = ((pc[1] - pa[1]) * (xs - pc[0]) + (pa[0] - pc[0]) * (ys - pc[1])) / d
        l3 = 1 - l1 - l2
        eps = -0.6 / max(abs(d) ** 0.5, 1)
        m = (l1 >= eps) & (l2 >= eps) & (l3 >= eps)
        if not m.any(): continue
        xs_all.append(xs[m]); ys_all.append(ys[m]); tri_all.append(np.full(m.sum(), t))
        bary_all.append(np.stack([l1[m], l2[m], l3[m]], 1))
    xs = np.concatenate(xs_all); ys = np.concatenate(ys_all); tr = np.concatenate(tri_all); bc = np.clip(np.concatenate(bary_all), 0, 1)
    bc /= bc.sum(1, keepdims=True)
    tv = I[tr]
    texel = {}
    for k, A in attrs.items():
        A = np.asarray(A, np.float64)
        if A.ndim == 1: texel[k] = (A[tv] * bc).sum(1)
        else: texel[k] = (A[tv] * bc[:, :, None]).sum(1)
    col = np.asarray(color_fn(texel), np.float32)
    if col.shape[1] == 3: col = np.concatenate([col, np.ones((len(col), 1), np.float32)], 1)
    img[ys, xs] = col; filled[ys, xs] = True
    # dilate to hide seams
    for _ in range(dilate):
        nf = ~filled
        if not nf.any(): break
        acc = np.zeros_like(img); cnt = np.zeros(filled.shape, np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(filled, (dy, dx), (0, 1)); si = np.roll(img, (dy, dx), (0, 1))
            acc += si * sh[..., None]; cnt += sh
        grow = nf & (cnt > 0)
        img[grow] = acc[grow] / cnt[grow][:, None]; filled |= grow
    return Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')


def C(h):
    return ops.hex_rgb(h)


def mix(a, b, t):
    t = np.clip(t, 0, 1)[..., None] if np.ndim(t) else t
    return a * (1 - t) + b * t


def band(x, c, w, soft=0.0015):
    """1 inside |x-c|<w with a soft edge"""
    return np.clip((w - np.abs(x - c)) / soft + 0.5, 0, 1)


def fabric_noise(P, scale=900.0, amp=0.025):
    """cheap deterministic weave/grain so flat colours don't look plastic"""
    v = np.sin(P[:, 0] * scale) * np.sin(P[:, 1] * scale * 1.13) * np.sin(P[:, 2] * scale * 0.91)
    return 1 + amp * v


# ------------------------------------------------------------------ materials / primitives

def new_material(g, template_name, img, name, shade_mul=(0.8, 0.8, 0.86), cull_off=True, outline=0.06, outline_col=None, rim=None):
    ti = g.mat_index(template_name)
    gm = copy.deepcopy(g.j['materials'][ti]); vm = copy.deepcopy(g.j['extensions']['VRM']['materialProperties'][ti])
    tex = g.add_image(img, name)
    none_normal = next((k for k, t in enumerate(g.j['textures']) if g.j['images'][t['source']].get('name') == 'Shader_NoneNormal'), None)
    vm['textureProperties']['_MainTex'] = tex; vm['textureProperties']['_ShadeTexture'] = tex
    if none_normal is not None: vm['textureProperties']['_BumpMap'] = none_normal
    none_black = next((k for k, t in enumerate(g.j['textures']) if g.j['images'][t['source']].get('name') == 'Shader_NoneBlack'), None)
    if none_black is not None: vm['textureProperties']['_SphereAdd'] = none_black
    vm['keywordMap'].pop('_NORMALMAP', None)
    vm['vectorProperties']['_Color'] = [1, 1, 1, 1]
    vm['vectorProperties']['_ShadeColor'] = list(shade_mul) + [1]
    vm['vectorProperties']['_EmissionColor'] = [0, 0, 0, 1]
    if outline_col: vm['vectorProperties']['_OutlineColor'] = list(C(outline_col)) + [1]
    if rim: vm['vectorProperties']['_RimColor'] = list(C(rim)) + [1]
    vm['floatProperties']['_OutlineWidth'] = outline
    vm['floatProperties']['_CullMode'] = 0 if cull_off else 2
    vm['floatProperties']['_ShadeShift'] = -0.25; vm['floatProperties']['_ShadeToony'] = 0.75
    vm['tagMap'] = {'RenderType': 'Opaque'}; vm['keywordMap'].pop('_ALPHATEST_ON', None)
    vm['floatProperties']['_BlendMode'] = 0
    vm['renderQueue'] = 2000
    gm['pbrMetallicRoughness']['baseColorTexture'] = {'index': tex, 'texCoord': 0}
    gm['pbrMetallicRoughness']['baseColorFactor'] = [1, 1, 1, 1]
    gm.pop('normalTexture', None); gm['alphaMode'] = 'OPAQUE'; gm.pop('alphaCutoff', None)
    gm['doubleSided'] = bool(cull_off)
    gm['name'] = vm['name'] = name
    g.j['materials'].append(gm); g.j['extensions']['VRM']['materialProperties'].append(vm)
    return len(g.j['materials']) - 1


def add_body_prim(B, P, N, UV, J, W, I, mat):
    g = B.g
    W = np.asarray(W, np.float64); W = W / W.sum(1, keepdims=True)
    at = {'POSITION': g.add_acc(P.astype(np.float32), target=34962, minmax=True),
          'NORMAL': g.add_acc(ops.safe_normals(N), target=34962),
          'TEXCOORD_0': g.add_acc(UV.astype(np.float32), target=34962),
          'JOINTS_0': g.add_acc(J.astype(np.uint16), target=34962),
          'WEIGHTS_0': g.add_acc(W.astype(np.float32), target=34962)}
    g.j['meshes'][B.mi]['primitives'].append({'attributes': at, 'indices': g.add_acc(I.reshape(-1).astype(np.uint32), target=34963), 'material': mat, 'mode': 4})


def shell(B, vmask, offset, iters=8, extra=None, tri_rule='all'):
    """skin shell over the vertex mask. offset: per-vertex clearance array (len(B.P)) or float.
    extra(Psub, Nsub, idx) -> Psub' runs before smoothing (e.g. baggy leg widening)."""
    T = B.T
    keep = vmask[T].all(1) if tri_rule == 'all' else vmask[T].sum(1) >= 2
    Ts = T[keep]
    idx = np.unique(Ts); re = -np.ones(len(B.P), np.int64); re[idx] = np.arange(len(idx))
    I = re[Ts]
    Ps, Ns = B.P[idx], B.N[idx]
    d = offset[idx] if np.ndim(offset) else np.full(len(idx), offset)
    P0 = Ps + Ns * d[:, None]
    if extra is not None: P0 = extra(P0, Ns, idx)
    mid = np.unique(B.mid[idx], return_inverse=True)[1].reshape(-1)
    # open boundary = edges used once after merging UV-seam duplicates
    Em = mid[np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])]
    key = np.sort(Em, 1); u_, inv_, c_ = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    bverts_m = np.unique(key[c_[inv_.reshape(-1)] == 1])
    pin = np.where(np.isin(mid, bverts_m))[0]
    P1 = smooth_offset(Ps, Ns, P0, I, mid, iters, d, pin=pin) if iters else P0
    N1 = vertex_normals(P1, I, mid)
    return dict(P=P1, N=N1, UV=B.UV[idx], J=B.J[idx], W=B.W[idx], I=I, idx=idx, Pskin=Ps, mid=mid)


def nearest_skin_weights(B, Q, mask=None):
    """joints/weights of the nearest skin vertex (optionally restricted to a vertex mask)"""
    cand = np.where(mask)[0] if mask is not None else np.arange(len(B.P))
    Pc = B.P[cand]
    out = np.zeros(len(Q), np.int64)
    for s in range(0, len(Q), 512):
        d = ((Q[s:s + 512, None, :] - Pc[None]) ** 2).sum(-1)
        out[s:s + 512] = cand[np.argmin(d, 1)]
    return B.J[out].copy(), B.W[out].copy()


# ------------------------------------------------------------------ region masks

ARM = ('UpperArm', 'LowerArm', 'Shoulder')
TORSO = ('Spine', 'Chest', 'UpperChest', 'Bust')
LEG = ('UpperLeg', 'LowerLeg')


def arm_param(B, side):
    """per-vertex param along the arm: 0 at shoulder joint, 1 at upper/lower arm joint, 2 at wrist"""
    s = B.b(f'J_Bip_{side}_UpperArm'); e = B.b(f'J_Bip_{side}_LowerArm'); w = B.b(f'J_Bip_{side}_Hand')
    d1 = e - s; d2 = w - e
    t1 = ((B.P - s) @ d1) / (d1 @ d1); t2 = ((B.P - e) @ d2) / (d2 @ d2)
    return np.where(t1 < 1, t1, 1 + t2)


def leg_param(B, side):
    """0 at hip joint, 1 at ankle (foot bone), along the straight hip-ankle line; plus radial info"""
    h = B.b(f'J_Bip_{side}_UpperLeg'); f = B.b(f'J_Bip_{side}_Foot')
    d = f - h; L = np.linalg.norm(d); u = d / L
    s = ((B.P - h) @ u) / L
    axis = h + np.outer(s * L, u)
    return s, axis, u, L


# ------------------------------------------------------------------ track top

def track_top(B, st):
    """zip-up track top: body shell (torso + sleeves to the wrist) + stand collar. st: style dict"""
    g = B.g
    hips_y = B.b('J_Bip_C_Hips')[1]
    hem_y = hips_y + st.get('hem', 0.035)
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
    neck_all = neckm.copy()
    neckm = neckm & (B.P[:, 1] > neck[1] - 0.03)
    m = ((torso | hips) & (B.P[:, 1] > hem_y)) | arm | (neck_all & (B.P[:, 1] < collar_top))
    m &= ~hand & ~(headm & (B.P[:, 1] > collar_top))
    m &= ~((t_arm > st.get('cuff_t', 1.96)) & (np.abs(B.P[:, 0]) > 0.2))
    # mock-neck collar: the lower neck is part of the shell, standing ~1.3 cm off the skin
    off = np.where(np.abs(B.P[:, 0]) > 0.2, st.get('sleeve_off', 0.011), st.get('torso_off', 0.010))
    off = np.where(neckm, st.get('collar_off', 0.013), off)
    sh = shell(B, m, off, iters=10)
    P, I = sh['P'], sh['I']
    idx = sh['idx']
    collar_m = (B.P[idx, 1] > neck[1] - st.get('collar_drop', 0.012)).astype(float) * (np.abs(B.P[idx, 0]) < 0.09)
    # straight hem: snap the bottom boundary of the torso to one height
    Em = sh['mid'][np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])]
    key = np.sort(Em, 1); u_, inv_, c_ = np.unique(key, axis=0, return_inverse=True, return_counts=True)
    bm = np.unique(key[c_[inv_.reshape(-1)] == 1])
    bnd = np.isin(sh['mid'], bm) & (P[:, 1] < hem_y + 0.05) & (np.abs(B.P[idx, 0]) < 0.2)
    if bnd.any():
        P[bnd, 1] = np.median(P[bnd, 1]) - 0.004
        sh['N'] = vertex_normals(P, I, sh['mid'])

    tL_s, tR_s = tL[idx], tR[idx]
    t_s = np.where(B.P[idx, 0] < 0, tL_s, tR_s)
    # arm radial frame: stripe runs along the arm's top (+y in T-pose = outer side when arms are down)
    attrs = {'p': B.P[idx], 'n': B.N[idx], 't': t_s, 'arm': (np.abs(B.P[idx, 0]) > 0.17).astype(float), 'collar': collar_m}
    base = C(st['base']); trim = C(st['trim']); s1 = C(st['stripe1']); s2 = C(st['stripe2']); zipc = C(st['zip'])
    hem_band = st.get('hem_band', 0.035)
    em = st.get('emblem')

    def color(tx):
        p, nrm, t, armf = tx['p'], tx['n'], tx['t'], tx['arm']
        col = np.tile(base, (len(p), 1)) * fabric_noise(p)[:, None]
        # sleeves: twin stripes along the top of the arm (T-pose +y)
        onarm = armf > 0.5
        # angle around the arm axis: use (y, z) of the normal
        a = np.arctan2(-nrm[:, 2], nrm[:, 1])  # 0 = top of arm
        st1 = band(a, 0.0, st.get('stripe_w', 0.10), 0.02) * onarm * (t > 0.08)
        st2 = (band(a, 0.17, 0.035, 0.02) + band(a, -0.17, 0.035, 0.02)) * onarm * (t > 0.08)
        col = mix(col, s1, st1); col = mix(col, s2, np.clip(st2, 0, 1))
        # shoulder yoke stripe continues over the shoulder to the collar
        yoke = (~onarm) & (np.abs(p[:, 0]) > 0.075) & (nrm[:, 1] > 0.55) & (tx['collar'] < 0.5)
        col = mix(col, s1, band(np.arctan2(-nrm[:, 2], nrm[:, 1]), 0.0, st.get('stripe_w', 0.10), 0.03) * yoke)
        # side panels (underarm to hem) with a fine piping seam: clean technical panel lines
        if st.get('panel'):
            sidex = np.abs(nrm[:, 0])
            torso_side = (~onarm) & (p[:, 1] < st.get('panel_top', 9.0)) & (nrm[:, 2] > -0.55)
            col = mix(col, C(st['panel']) * fabric_noise(p)[:, None], np.clip((sidex - 0.72) / 0.03, 0, 1) * torso_side)
            col = mix(col, C(st.get('panel_pipe', st['stripe1'])), band(sidex, 0.705, 0.009, 0.004) * torso_side)
        # ribbed cuffs and hem
        cuff = onarm & (t > st.get('cuff_t', 1.96) - 0.13)
        rib = 0.92 + 0.08 * (np.sin(np.arctan2(nrm[:, 2], nrm[:, 1]) * 40) > 0)
        col = np.where(cuff[:, None], trim * rib[:, None], col)
        hem = (~onarm) & (p[:, 1] < hem_y + hem_band)
        rib2 = 0.92 + 0.08 * (np.sin(p[:, 0] * 420) > 0)
        col = np.where(hem[:, None], trim * rib2[:, None], col)
        # mock-neck collar in the trim colour with a signature-colour top edge
        cm = tx['collar'] > 0.5
        col = np.where(cm[:, None], trim, col)
        col = np.where((cm & (p[:, 1] > collar_top - 0.006))[:, None], s1, col)
        # centre-front zip with a contrasting placket
        front = (nrm[:, 2] < -0.2) & (~onarm)
        plk = band(p[:, 0], 0.0, 0.006, 0.0012) * front
        col = mix(col, trim, plk)
        zz = band(p[:, 0], 0.0, 0.0018, 0.0006) * front
        teeth = 0.85 + 0.15 * (np.sin(p[:, 1] * 2600) > 0)
        col = mix(col, zipc * teeth[:, None], zz)
        # zip pull at the chest
        pull = front & (np.abs(p[:, 0]) < 0.006) & (np.abs(p[:, 1] - st.get('zip_pull_y', B.b('J_Bip_C_UpperChest')[1] + 0.07)) < 0.012)
        col = np.where(pull[:, None], zipc, col)
        # chest emblem: a tiny "neural node" mark in the member colour (3 nodes + 2 links)
        if em:
            cx, cy = em['x'], em['y']
            fr = front | ((nrm[:, 2] < 0.1) & (~onarm))
            dx = p[:, 0] - cx; dy = p[:, 1] - cy
            mk = np.zeros(len(p))
            nodes = [(-0.009, -0.006), (0.009, -0.006), (0.0, 0.009)]
            for (nx, ny) in nodes: mk = np.maximum(mk, np.clip((0.0042 - np.hypot(dx - nx, dy - ny)) / 0.0008, 0, 1))
            for (a1, b1), (a2, b2) in [(nodes[0], nodes[2]), (nodes[1], nodes[2]), (nodes[0], nodes[1])]:
                vx, vy = a2 - a1, b2 - b1; L = np.hypot(vx, vy)
                tt = np.clip(((dx - a1) * vx + (dy - b1) * vy) / L ** 2, 0, 1)
                dd = np.hypot(dx - (a1 + tt * vx), dy - (b1 + tt * vy))
                mk = np.maximum(mk, np.clip((0.0011 - dd) / 0.0006, 0, 1))
            col = mix(col, C(em['color']), mk * fr * (nrm[:, 2] < 0))
        return col
    img = bake(sh['UV'], I, attrs, color, size=2048)
    mat = new_material(g, st['template'], img, st['name'], shade_mul=st.get('shade', (0.78, 0.78, 0.86)), outline_col=st.get('outline', '#1a1a24'))
    add_body_prim(B, P, sh['N'], sh['UV'], sh['J'], sh['W'], I, mat)
    sh['P'] = P
    return sh


# ------------------------------------------------------------------ pants / shorts

def leg_masks(B):
    legm = np.array([B.has(i, *LEG) for i in range(len(B.P))])
    hips = np.array([B.has(i, 'Hips') for i in range(len(B.P))])
    foot = np.array([B.has(i, 'Foot', 'Toe') for i in range(len(B.P))])
    return legm, hips, foot


def baggy_pants(B, st):
    g = B.g
    hips_y = B.b('J_Bip_C_Hips')[1]
    waist_y = hips_y + st.get('waist', 0.075)
    legm, hips, foot = leg_masks(B)
    sL, axL, uL, LL = leg_param(B, 'L'); sR, axR, uR, LR = leg_param(B, 'R')
    isL = B.P[:, 0] < 0
    s = np.where(isL, sL, sR)
    torso = np.array([B.has(i, 'Hips', 'Spine') for i in range(len(B.P))])
    m = (legm | (torso & (B.P[:, 1] < waist_y))) & ~foot & (s < st.get('ankle_s', 0.93))
    def widen(P0, Ns, idx):
        P = P0.copy()
        for side, sv, ax, L in (('L', sL, axL, LL), ('R', sR, axR, LR)):
            sel = (B.P[idx, 0] < 0) if side == 'L' else (B.P[idx, 0] >= 0)
            ss = sv[idx][sel]
            A = ax[idx][sel]
            r_vec = P[sel] - A
            r_vec[:, 1] = 0                     # widen horizontally (legs are near vertical)
            r = np.linalg.norm(r_vec, axis=1)
            Rt = np.interp(ss, [0.0, 0.12, 0.3, 0.55, 0.8, 1.0], st['radius'])
            w = np.clip((ss - 0.0) / 0.16, 0, 1) ** 1.2
            newr = r + (np.maximum(Rt, r + 0.008) - r) * w
            dirv = r_vec / np.maximum(r[:, None], 1e-6)
            Pn = P[sel].copy()
            Pn[:, [0, 2]] = A[:, [0, 2]] + dirv[:, [0, 2]] * newr[:, None]
            # inner thigh: never cross the centre line
            sg = np.sign(B.P[idx][sel][:, 0])
            Pn[:, 0] = np.where(Pn[:, 0] * sg < 0.004, sg * 0.004, Pn[:, 0])
            # break over the shoe: extend the hem downward
            Pn[:, 1] -= st.get('break', 0.045) * np.clip((ss - 0.82) / 0.11, 0, 1) ** 2
            P[sel] = Pn
        return P
    off = np.full(len(B.P), st.get('waist_off', 0.006))
    sh = shell(B, m, off, iters=6, extra=widen)
    idx = sh['idx']
    if st.get('taper_from'):
        P = sh['P']
        for side, sv, ax in (('L', sL, axL), ('R', sR, axR)):
            sel = np.where(((B.P[idx, 0] < 0) if side == 'L' else (B.P[idx, 0] >= 0)) & (sv[idx] > st['taper_from']))[0]
            ss = sv[idx][sel]; A = ax[idx][sel]
            rv = P[sel] - A; rv[:, 1] = 0; r = np.linalg.norm(rv, axis=1)
            Rt = np.interp(ss, [0.0, 0.12, 0.3, 0.55, 0.8, 1.0], st['radius'])
            rmin = np.linalg.norm((B.P[idx][sel] - A) * [1, 0, 1], axis=1) + 0.012
            wt = np.clip((ss - st['taper_from']) / 0.12, 0, 1)
            newr = r * (1 - wt) + np.maximum(Rt, rmin) * wt
            P[sel, 0] = A[:, 0] + rv[:, 0] / np.maximum(r, 1e-6) * newr
            P[sel, 2] = A[:, 2] + rv[:, 2] / np.maximum(r, 1e-6) * newr
        sh['N'] = vertex_normals(P, sh['I'], sh['mid'])
    s_s = s[idx]
    attrs = {'p': B.P[idx], 'q': sh['P'], 'n': B.N[idx], 's': s_s}
    base = C(st['base']); dark = C(st['dark']); seam = C(st['seam'])

    def color(tx):
        p, q, nrm, ss = tx['p'], tx['q'], tx['n'], tx['s']
        col = np.tile(base, (len(p), 1)) * fabric_noise(q, 700, 0.03)[:, None]
        outside = np.sign(p[:, 0]) * nrm[:, 0]  # >0 outer side of the leg
        # waistband
        wb = p[:, 1] > waist_y - st.get('band', 0.04)
        col = np.where(wb[:, None], dark, col)
        # side seam piping on the outer side
        a = np.arctan2(nrm[:, 2], np.sign(p[:, 0]) * nrm[:, 0])
        col = mix(col, seam, band(a, 0.0, 0.035, 0.015) * (ss > 0.05) * (~wb))
        # cargo pocket on the outer thigh (flap + body outline)
        pk = (ss > 0.33) & (ss < 0.55) & (np.abs(a) < 0.55) & bool(st.get('pocket', True))
        edge = pk & ((np.abs(np.abs(a) - 0.55) < 0.05) | (np.abs(ss - 0.33) < 0.006) | (np.abs(ss - 0.55) < 0.006))
        flap = pk & (ss < 0.37)
        col = np.where(pk[:, None], col * 0.93, col)
        col = np.where(flap[:, None], dark * 1.15, col)
        col = np.where(edge[:, None], dark, col)
        # knee darts
        kn = band(ss, 0.5, 0.004, 0.002) * (nrm[:, 2] < -0.3)
        col = mix(col, dark, kn * 0.6)
        if st.get('knee_panel'):
            # layered front knee panel: slightly darker inset with seams above and below
            kp = (ss > 0.44) & (ss < 0.62) & (nrm[:, 2] < -0.25) & (np.abs(a) > 0.35)
            col = np.where(kp[:, None], col * 0.95, col)
            col = mix(col, dark, (band(ss, 0.44, 0.0025, 0.0012) + band(ss, 0.62, 0.0025, 0.0012)) * (nrm[:, 2] < -0.25) * (np.abs(a) > 0.35))
        # hem cuff band (ribbed when tapered)
        cuffm = (ss > st.get('ankle_s', 0.93) - st.get('cuff_h', 0.035))
        rib = 0.9 + 0.1 * (np.sin(np.arctan2(nrm[:, 2], nrm[:, 0]) * 36) > 0) if st.get('rib_cuff') else 1.0
        col = np.where(cuffm[:, None], dark * (rib[:, None] if st.get('rib_cuff') else 1.0), col)
        return col
    img = bake(sh['UV'], sh['I'], attrs, color)
    mat = new_material(g, st['template'], img, st['name'], shade_mul=st.get('shade', (0.75, 0.75, 0.82)), outline_col=st.get('outline', '#141418'))
    add_body_prim(B, sh['P'], sh['N'], sh['UV'], sh['J'], sh['W'], sh['I'], mat)
    return sh


def safety_shorts(B, st):
    """opaque black dance shorts (mid-thigh), painted no matter what is above them"""
    g = B.g
    hips_y = B.b('J_Bip_C_Hips')[1]
    waist_y = hips_y + st.get('waist', 0.06)
    legm, hips, foot = leg_masks(B)
    sL, *_ = leg_param(B, 'L'); sR, *_ = leg_param(B, 'R')
    s = np.where(B.P[:, 0] < 0, sL, sR)
    torso = np.array([B.has(i, 'Hips', 'Spine') for i in range(len(B.P))])
    m = ((legm & (s < st.get('length_s', 0.2))) | (torso & (B.P[:, 1] < waist_y))) & ~foot
    sh = shell(B, m, st.get('off', 0.004), iters=6)
    idx = sh['idx']
    base = C(st['base']); trim = C(st.get('trim', st['base']))
    def color(tx):
        p, ss = tx['p'], tx['s']
        col = np.tile(base, (len(p), 1)) * fabric_noise(p, 1100, 0.02)[:, None]
        col = np.where((ss > st.get('length_s', 0.2) - 0.02)[:, None], trim, col)
        if st.get('piping'):
            nrm = tx['n']; a = np.arctan2(nrm[:, 2], np.sign(p[:, 0]) * nrm[:, 0])
            col = mix(col, C(st['piping']), band(a, 0.0, 0.03, 0.012) * (ss > 0.0))
            col = np.where((np.abs(ss - (st.get('length_s', 0.2) - 0.021)) < 0.0035)[:, None], C(st['piping']), col)
        return col
    img = bake(sh['UV'], sh['I'], {'p': B.P[idx], 's': s[idx], 'n': B.N[idx]}, color, size=1024)
    mat = new_material(g, st['template'], img, st['name'], shade_mul=(0.8, 0.8, 0.85))
    add_body_prim(B, sh['P'], sh['N'], sh['UV'], sh['J'], sh['W'], sh['I'], mat)
    return sh


# ------------------------------------------------------------------ sneakers

def sneakers(B, st):
    g = B.g
    legm, hips, foot = leg_masks(B)
    sL, *_ = leg_param(B, 'L'); sR, *_ = leg_param(B, 'R')
    s = np.where(B.P[:, 0] < 0, sL, sR)
    m = foot | (legm & (s > st.get('collar_s', 0.94)))
    floor = st.get('floor', 0.0)
    def sole(P0, Ns, idx):
        P = P0.copy()
        down = Ns[:, 1] < -0.35
        P[down, 1] = floor
        # rounder toe box, slightly wider
        return P
    sh = shell(B, m, st.get('off', 0.007), iters=6, extra=sole)
    # re-flatten the sole after smoothing (keeps contact plane exact)
    down = B.N[sh['idx'], 1] < -0.35
    sh['P'][down, 1] = floor
    sh['N'] = vertex_normals(sh['P'], sh['I'], sh['mid'])
    idx = sh['idx']
    sole_h = st.get('sole_h', 0.03)
    up = C(st['upper']); sl = C(st['sole']); ac = C(st['accent']); lace = C(st.get('lace', st['upper']))
    attrs = {'q': sh['P'], 'p': B.P[idx], 'n': B.N[idx]}
    def color(tx):
        q, p, nrm = tx['q'], tx['p'], tx['n']
        col = np.tile(up, (len(q), 1))
        sole_m = q[:, 1] < floor + sole_h
        col = np.where(sole_m[:, None], sl, col)
        col = np.where((np.abs(q[:, 1] - (floor + sole_h)) < 0.0025)[:, None], sl * 0.8, col)
        # side swoosh-free accent panel (a simple curved stripe on the outer side)
        outer = np.sign(p[:, 0]) * nrm[:, 0] > 0.4
        zc = p[:, 2]
        stripe = outer & (np.abs(q[:, 1] - (floor + sole_h + 0.018 + 0.12 * (zc - zc.mean() * 0))) < 0.006)
        col = np.where(stripe[:, None], ac, col)
        # lace area on top front
        top = (nrm[:, 1] > 0.5) & (np.abs(p[:, 0] - np.sign(p[:, 0]) * 0.0) >= 0)
        lc = top & (np.sin(p[:, 2] * 500) > 0.3)
        col = np.where(lc[:, None], lace, col)
        # heel tab in accent
        heel = (nrm[:, 2] > 0.6) & (q[:, 1] > floor + sole_h + 0.01)
        col = np.where(heel[:, None], ac, col)
        return col
    img = bake(sh['UV'], sh['I'], attrs, color, size=1024)
    mat = new_material(g, st['template'], img, st['name'], shade_mul=(0.82, 0.82, 0.88), outline=0.05)
    add_body_prim(B, sh['P'], sh['N'], sh['UV'], sh['J'], sh['W'], sh['I'], mat)
    return sh


# ------------------------------------------------------------------ straps (SEOL pants)

def pants_surface(B, pants, side, a, s):
    """point, normal, pants-vertex index on the pants surface at leg param s and angle a
    (a = 0 outer side of the leg, negative toward the front (-Z), positive toward the back)"""
    Pp, Np, idx = pants['P'], pants['N'], pants['idx']
    sv, ax, u, L = leg_param(B, side)
    sgn = -1 if side == 'L' else 1
    sel = np.where(np.sign(B.P[idx, 0]) == sgn)[0]
    ss = sv[idx][sel]; n = B.N[idx][sel]
    aa = np.arctan2(n[:, 2], sgn * n[:, 0])
    d = (ss - s) ** 2 * 40 + (np.angle(np.exp(1j * (aa - a)))) ** 2 * 0.02
    k = sel[np.argmin(d)]
    return Pp[k], Np[k], k


def strap_band(B, pants, st):
    """a strap ring around one thigh, lying on the pants surface, with a metal buckle"""
    g = B.g
    side = st['side']
    sv, ax, u, L = leg_param(B, side)
    nseg = 40
    angs = np.linspace(-np.pi, np.pi, nseg + 1)
    pts, nrms, ks = [], [], []
    for a in angs:
        p, n, k = pants_surface(B, pants, side, a, st['s']); pts.append(p); nrms.append(n); ks.append(k)
    pts = np.array(pts); nrms = np.array(nrms)
    # smooth the ring and lift it off the fabric
    for _ in range(3): pts[1:-1] = 0.5 * pts[1:-1] + 0.25 * (pts[:-2] + pts[2:])
    pts[-1] = pts[0]
    centre = pts[:-1].mean(0)
    radial = pts - centre; radial[:, 1] = 0; radial /= np.linalg.norm(radial, axis=1, keepdims=True)
    pts = pts + radial * st.get('lift', 0.005)
    side_dir = np.tile(-u, (len(pts), 1))
    P, UV, I = ribbon_path_mesh(pts, side_dir, st.get('width', 0.026))
    J = np.concatenate([pants['J'][ks]] * 2); W = np.concatenate([pants['W'][ks]] * 2)
    N = vertex_normals(P, I)
    S = 512
    uu = np.linspace(0, 1, S)[None, :].repeat(S, 0); vv = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    base = C(st['color']); metal = C(st['metal'])
    img = np.tile(base, (S, S, 1)) * (0.94 + 0.06 * (np.sin(vv * 700) > 0))[..., None]
    img[(uu < 0.1) | (uu > 0.9)] = base * 1.6                       # stitched edges
    ba = (st.get('buckle_a', -0.6) + np.pi) / (2 * np.pi)
    bk = np.abs(vv - ba) < 0.035
    img[bk] = metal
    img[bk & (np.abs(vv - ba) < 0.022) & (uu > 0.22) & (uu < 0.78)] = base * 0.5
    img = Image.fromarray((np.clip(np.concatenate([img, np.ones((S, S, 1))], -1), 0, 1) * 255).astype(np.uint8), 'RGBA')
    mat = new_material(g, st['template'], img, st['name'], shade_mul=(0.75, 0.75, 0.8), outline=0.03)
    add_body_prim(B, P, N, UV, J, W, I, mat)


def ribbon_path_mesh(path, side_dir, width, uv_v0=0.0, uv_v1=1.0):
    """double-sided flat ribbon along a polyline. side_dir: (n,3) unit vectors across the ribbon"""
    n = len(path)
    L = path - side_dir * width / 2; R = path + side_dir * width / 2
    P = np.concatenate([L, R]); u = np.concatenate([np.zeros(n), np.ones(n)])
    v = np.concatenate([np.linspace(uv_v0, uv_v1, n)] * 2)
    I = []
    for k in range(n - 1):
        I += [[k, n + k, k + 1], [k + 1, n + k, n + k + 1]]
    return P, np.stack([u, v], 1), np.array(I)


def hanging_straps(B, pants, st):
    """strap accents: U-loops that hang off the pants (skinned rigidly to the pants surface) and a dangling
    strap end on spring bones. st['loops']: list of dict(side, a, s0, s1, sag); st['tails']: list of dict(side, a, s, length)"""
    g = B.g
    Pp, Np, idx = pants['P'], pants['N'], pants['idx']
    surf = lambda side, a, s: pants_surface(B, pants, side, a, s)
    allP, allUV, allI, allJ, allW = [], [], [], [], []
    base = 0
    width = st.get('width', 0.022)
    for lp in st.get('loops', []):
        pa, na, ka = surf(lp['side'], lp['a'], lp['s0']); pb, nb, kb = surf(lp['side'], lp['a2'] if 'a2' in lp else lp['a'], lp['s1'])
        nseg = 14
        t = np.linspace(0, 1, nseg)
        path = pa[None] * (1 - t[:, None]) + pb[None] * t[:, None]
        nrm = na[None] * (1 - t[:, None]) + nb[None] * t[:, None]; nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
        path = path + nrm * (0.006 + lp.get('bulge', 0.02) * np.sin(np.pi * t))[:, None]
        path[:, 1] -= lp.get('sag', 0.05) * np.sin(np.pi * t)
        tang = np.gradient(path, axis=0); tang /= np.linalg.norm(tang, axis=1, keepdims=True)
        side_dir = np.cross(tang, nrm); side_dir /= np.linalg.norm(side_dir, axis=1, keepdims=True)
        P, UV, I = ribbon_path_mesh(path, side_dir, width)
        # weights: blend of the two anchor vertices' weights along the strap
        Ja, Wa = pants['J'][ka], pants['W'][ka]; Jb, Wb = pants['J'][kb], pants['W'][kb]
        J, W = [], []
        for tt in np.concatenate([t, t]):
            jj = np.concatenate([Ja, Jb]); ww = np.concatenate([Wa * (1 - tt), Wb * tt])
            uj = {}
            for a_, b_ in zip(jj, ww): uj[a_] = uj.get(a_, 0) + b_
            top = sorted(uj.items(), key=lambda x: -x[1])[:4]
            while len(top) < 4: top.append((top[0][0], 0.0))
            J.append([x[0] for x in top]); W.append([x[1] for x in top])
        allP.append(P); allUV.append(UV * [0.5, 1]); allI.append(I + base); allJ.append(np.array(J)); allW.append(np.array(W)); base += len(P)
    # dangling tails with spring chains
    sa = g.j['extensions']['VRM']['secondaryAnimation']
    for ti, tl in enumerate(st.get('tails', [])):
        pa, na, ka = surf(tl['side'], tl['a'], tl['s'])
        Lt = tl.get('length', 0.2); nseg = 10
        t = np.linspace(0, 1, nseg)
        path = pa[None] + na[None] * 0.007 + np.outer(t, [0, -Lt, 0])
        # keep the strap outside the widening pants below the anchor
        path[:, [0, 2]] += (na[None, [0, 2]] * 0.03 * t[:, None] ** 0.7)
        tang = np.array([0, -1.0, 0]); side_dir = np.cross(np.tile(tang, (nseg, 1)), np.tile(na, (nseg, 1)))
        side_dir /= np.linalg.norm(side_dir, axis=1, keepdims=True)
        P, UV, I = ribbon_path_mesh(path, side_dir, width * 0.9)
        # bones: anchor (child of the upper leg) + 3 chain joints
        parent = g.node_index(f'J_Bip_{tl["side"]}_UpperLeg')
        Wm = g.world_matrices()
        joints_pos = [path[0], path[3], path[6], path[9]]
        prev, prev_pos, names = parent, Wm[parent][:3, 3], []
        for k, jp in enumerate(joints_pos):
            nm = f'J_Sec_{tl["side"]}_PantsStrap{ti}_{k}'
            g.j['nodes'].append({'name': nm, 'translation': [float(x) for x in (jp - prev_pos)]})
            ni = len(g.j['nodes']) - 1
            g.j['nodes'][prev].setdefault('children', []).append(ni)
            B.bw[nm] = jp.copy(); names.append(nm)
            prev, prev_pos = ni, jp
        ji = [B.joint_index(nm) for nm in names]
        J, W = [], []
        for tt in np.concatenate([t, t]):
            f = tt * 3; k = min(int(f), 2); fr = f - k
            J.append([ji[k], ji[k + 1], ji[0], ji[0]]); W.append([1 - fr, fr, 0, 0])
        allP.append(P); allUV.append(UV * [0.5, 1] + [0.5, 0]); allI.append(I + base); allJ.append(np.array(J)); allW.append(np.array(W)); base += len(P)
        legcg = [i for i, cg in enumerate(sa['colliderGroups']) if g.j['nodes'][cg['node']]['name'] in (f'J_Bip_{tl["side"]}_UpperLeg', 'J_Bip_C_Hips', f'J_Bip_{tl["side"]}_LowerLeg')]
        sa['boneGroups'].append({'comment': 'PantsStrap', 'stiffiness': 0.6, 'gravityPower': 0.35, 'gravityDir': {'x': 0, 'y': -1, 'z': 0},
                                 'dragForce': 0.55, 'center': -1, 'hitRadius': 0.012, 'bones': [g.node_index(names[1])], 'colliderGroups': legcg})
    P = np.concatenate(allP); UV = np.concatenate(allUV); I = np.concatenate(allI); J = np.concatenate(allJ); W = np.concatenate(allW)
    N = vertex_normals(P, I)
    # strap texture: webbing with stitched edges + metal tips
    S = 512
    u = np.linspace(0, 1, S)[None, :].repeat(S, 0); v = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    base_c = C(st['color']); metal = C(st['metal'])
    img = np.tile(base_c, (S, S, 1)) * (0.94 + 0.06 * (np.sin(v * 900) > 0))[..., None]
    uu = (u * 2) % 1
    edge = (uu < 0.12) | (uu > 0.88)
    img[edge] = base_c * 1.5
    tip = (u >= 0.5) & (v > 0.9)
    img[tip] = metal
    img = Image.fromarray((np.clip(np.concatenate([img, np.ones((S, S, 1))], -1), 0, 1) * 255).astype(np.uint8), 'RGBA')
    mat = new_material(g, st['template'], img, st['name'], shade_mul=(0.75, 0.75, 0.8), outline=0.03)
    add_body_prim(B, P, N, UV, J, W, I, mat)


# ------------------------------------------------------------------ skirt

def skirt(B, st):
    """short A-line skirt (leather): ring mesh fitted around the hips/thighs envelope, weighted to 6 spring
    chains (front/back on the thighs, sides on the hips) named *Skirt* so the pipeline stiffens them."""
    g = B.g
    hips = B.b('J_Bip_C_Hips')
    y_top = hips[1] + st.get('waist', 0.065)
    y_hem = B.b('J_Bip_L_UpperLeg')[1] - st.get('length', 0.2)
    cz = hips[2] + 0.0
    nth, ny = 64, 9
    th = np.linspace(-np.pi, np.pi, nth, endpoint=False)
    legm, hipm, foot = leg_masks(B)
    torso_lo = np.array([B.has(i, 'Hips', 'Spine', 'UpperLeg') for i in range(len(B.P))])
    if st.get('fit') is not None:
        # fit to the garments underneath (top hem, safety shorts) + bare thighs below them: the raw skin
        # mesh carries stray interior/hand vertices at hip height that inflate the envelope
        Q = np.concatenate(st['fit'])
    else:
        Q = B.P[np.where(torso_lo)[0]]
    Q = Q[(Q[:, 1] < y_top + 0.03) & (Q[:, 1] > y_hem - 0.05) & (np.abs(Q[:, 0]) < 0.2)]
    a = np.arctan2(Q[:, 0], -(Q[:, 2] - cz)); r = np.hypot(Q[:, 0], Q[:, 2] - cz)
    ys = np.linspace(y_top, y_hem, ny)
    R = np.zeros((ny, nth))
    for i, y in enumerate(ys):
        for k, t in enumerate(th):
            d = np.angle(np.exp(1j * (a - t)))
            sel = (np.abs(d) < st.get('sector', 0.2)) & (Q[:, 1] <= y + 0.03) & (Q[:, 1] >= y - 0.03)
            R[i, k] = r[sel].max() if sel.any() else 0
    # envelope: monotone (A-line) + margin + flare; smooth around
    for i in range(1, ny): R[i] = np.maximum(R[i], R[i - 1])
    R = R + st.get('margin', 0.012) + np.linspace(0, st.get('flare', 0.045), ny)[:, None]
    ker = np.array([1, 2, 3, 2, 1], float); ker /= ker.sum()
    for i in range(ny):
        R[i] = np.convolve(np.concatenate([R[i, -2:], R[i], R[i, :2]]), ker, 'valid')
    R[0] = R[0] - st.get('margin', 0.012) + 0.007     # waistband hugs the body
    for _ in range(2): R[1:-1] = 0.25 * R[:-2] + 0.5 * R[1:-1] + 0.25 * R[2:]
    for i in range(1, ny): R[i] = np.maximum(R[i], R[i - 1])
    P = np.stack([np.sin(th)[None, :] * R, np.repeat(ys[:, None], nth, 1), cz - np.cos(th)[None, :] * R], -1).reshape(-1, 3)
    I = []
    for i in range(ny - 1):
        for k in range(nth):
            a0 = i * nth + k; b0 = i * nth + (k + 1) % nth; c0 = a0 + nth; d0 = b0 + nth
            I += [[a0, b0, c0], [b0, d0, c0]]
    I = np.array(I)
    # UVs: unwrap around (u) x height (v); seam at the back
    u = np.tile((th + np.pi) / (2 * np.pi), ny); v = np.repeat(np.linspace(0, 1, ny), nth)
    UV = np.stack([u, v], 1)
    # duplicate seam column so the texture wraps cleanly
    # (seam at th=-pi: the last quad interpolates u 0.98->0.0; acceptable with a uniform leather texture)
    # bones: 6 chains at angles (front L/R, side L/R, back L/R)
    chains = st.get('chains', [('L', 'Front', -0.45, 'Hips'), ('R', 'Front', 0.45, 'Hips'), ('L', 'Side', -1.57, 'Hips'),
                               ('R', 'Side', 1.57, 'Hips'), ('L', 'Back', -2.6, 'Hips'), ('R', 'Back', 2.6, 'Hips')])
    # note: J_Bip_L_* is on -X; th is measured with +X at +pi/2 -> L chains use negative angles
    Wm = g.world_matrices()
    chain_j, chain_th = [], []
    sa = g.j['extensions']['VRM']['secondaryAnimation']
    roots = []
    for (sd, nm, t, par) in chains:
        kk = int(np.argmin(np.abs(np.angle(np.exp(1j * (th - t))))))
        pts = [P[0 * nth + kk], P[(ny // 2) * nth + kk], P[(ny - 1) * nth + kk]]
        pidx = g.node_index('J_Bip_C_Hips' if par == 'Hips' else f'J_Bip_{sd}_{par}')
        prev, prev_pos, js = pidx, Wm[pidx][:3, 3], []
        for k2, (jp, suf) in enumerate(zip(pts, ['1', '2', '2_end'])):
            name = f'J_Sec_{sd}_LSkirt{nm}{suf}'
            g.j['nodes'].append({'name': name, 'translation': [float(x) for x in (jp - prev_pos)]})
            ni = len(g.j['nodes']) - 1; g.j['nodes'][prev].setdefault('children', []).append(ni)
            B.bw[name] = jp.copy(); js.append(B.joint_index(name))
            prev, prev_pos = ni, jp
            if k2 == 0: roots.append(ni)
        chain_j.append(js); chain_th.append(t)
    chain_th = np.array(chain_th)
    hj = B.joint_index('J_Bip_C_Hips')
    lj = {'L': B.joint_index('J_Bip_L_UpperLeg'), 'R': B.joint_index('J_Bip_R_UpperLeg')}
    J = np.zeros((len(P), 4), np.int64); W = np.zeros((len(P), 4))
    order = np.argsort(chain_th); cth = chain_th[order]
    for vi in range(len(P)):
        i = vi // nth; k = vi % nth; t = th[k]
        f = i / (ny - 1)          # 0 waist -> 1 hem
        # neighbouring chains around the circle
        d = np.angle(np.exp(1j * (cth - t)))
        lo = order[np.argmax(np.where(d <= 0, d, -9))]; hi = order[np.argmin(np.where(d > 0, d, 9))]
        dlo = abs(np.angle(np.exp(1j * (chain_th[lo] - t)))); dhi = abs(np.angle(np.exp(1j * (chain_th[hi] - t))))
        wa = dhi / (dlo + dhi + 1e-9); wb = 1 - wa
        seg = 0 if f < 0.5 else 1
        if f < 0.12:
            J[vi] = [hj, hj, hj, hj]; W[vi] = [1, 0, 0, 0]
        else:
            jl, jh = chain_j[lo][seg], chain_j[hi][seg]
            hipw = max(0.0, 0.35 - f) * 1.5
            # front/back panels partly follow the nearer thigh near the hem (no hinged 'kite' in squats,
            # but the skirt still makes room for a lifted knee); th<0 is the character's left (-X)
            legw = 0.3 * max(0.0, (f - 0.3) / 0.7) * (abs(np.sin(t)) < 0.8)
            sd = 'L' if t < 0 else 'R'
            J[vi] = [jl, jh, hj, lj[sd]]; W[vi] = [wa * (1 - hipw - legw), wb * (1 - hipw - legw), hipw, legw]
    N = vertex_normals(P, I)
    # leather texture: deep black with soft specular-ish highlight bands, top-stitched waistband and hem,
    # a front slit-free wrap seam and a small zip at the back
    S = 1024
    uu = np.linspace(0, 1, S)[None, :].repeat(S, 0); vv = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    base = C(st['color']); hl = C(st.get('highlight', '#3a3a44'))
    grain = 0.97 + 0.03 * np.sin(uu * 1300) * np.sin(vv * 1700 + uu * 300)
    img = np.tile(base, (S, S, 1)) * grain[..., None]
    sheen = np.clip(np.sin(uu * np.pi * 12) ** 8, 0, 1) * 0.35
    img = img * (1 - sheen[..., None]) + hl * sheen[..., None]
    wb = vv < 0.13
    img[wb] = base * 0.85
    stitch = ((np.abs(vv - 0.125) < 0.004) | (np.abs(vv - 0.95) < 0.004)) & (np.sin(uu * 900) > 0)
    img[stitch] = hl * 1.6
    zipm = (np.abs(uu - 0.0) < 0.004) | (np.abs(uu - 1.0) < 0.004)
    img[zipm & (vv < 0.5)] = C(st.get('metal', '#c9ccd6'))
    if st.get('seams'):
        # front princess seams (top-stitched) for a tailored leather look
        sm = ((np.abs(uu - 0.415) < 0.0022) | (np.abs(uu - 0.585) < 0.0022)) & (vv > 0.14)
        img[sm] = base * 0.6
        img[(((np.abs(uu - 0.405) < 0.0015) | (np.abs(uu - 0.595) < 0.0015)) & (vv > 0.14) & (np.sin(vv * 700) > 0))] = hl * 1.4
    # signature-colour piping along the waistband
    pip = np.abs(vv - 0.135) < 0.0045
    img[pip] = C(st.get('piping', st['color']))
    img = Image.fromarray((np.clip(np.concatenate([img, np.ones((S, S, 1))], -1), 0, 1) * 255).astype(np.uint8), 'RGBA')
    mat = new_material(g, st['template'], img, st['name'], shade_mul=(0.7, 0.7, 0.78), outline=0.05, rim=st.get('rim', '#4a4a5a'))
    vm = g.j['extensions']['VRM']['materialProperties'][mat]
    vm['floatProperties']['_ShadeToony'] = 0.6
    add_body_prim(B, P, N, UV, J, W, I, mat)
    cg = [i for i, c in enumerate(sa['colliderGroups']) if 'UpperLeg' in g.j['nodes'][c['node']]['name'] or 'Hips' in g.j['nodes'][c['node']]['name']]
    sa['boneGroups'].append({'comment': 'Skirt', 'stiffiness': st.get('stiffness', 1.6), 'gravityPower': 0.25, 'gravityDir': {'x': 0, 'y': -1, 'z': 0},
                             'dragForce': 0.7, 'center': -1, 'hitRadius': 0.03, 'bones': roots, 'colliderGroups': cg})
    return dict(P=P, roots=roots)


# ------------------------------------------------------------------ hair tie

def hair_tie(g, head_name, center, axis, radius, tube, color, template, name, bone_name=None):
    """torus scrunchie/hair tie around the ponytail root, rigid on the head (or a hair bone)."""
    nu, nv = 28, 10
    axis = axis / np.linalg.norm(axis)
    a0 = np.cross(axis, [1, 0, 0]); a0 /= np.linalg.norm(a0); a1 = np.cross(axis, a0)
    P, UV = [], []
    for i in range(nu + 1):
        u = 2 * np.pi * i / nu
        ring_c = center + radius * (np.cos(u) * a0 + np.sin(u) * a1)
        out = np.cos(u) * a0 + np.sin(u) * a1
        for k in range(nv + 1):
            v = 2 * np.pi * k / nv
            wob = 1 + 0.18 * np.sin(u * 7)        # scrunched
            P.append(ring_c + tube * wob * (np.cos(v) * out + np.sin(v) * axis)); UV.append([i / nu, k / nv])
    P = np.array(P); UV = np.array(UV)
    I = []
    for i in range(nu):
        for k in range(nv):
            a = i * (nv + 1) + k; b = a + nv + 1
            I += [[a, b, a + 1], [a + 1, b, b + 1]]
    I = np.array(I)
    N = vertex_normals(P, I)
    S = 256
    vv = np.linspace(0, 1, S)[:, None].repeat(S, 1); uu = np.linspace(0, 1, S)[None, :].repeat(S, 0)
    col = C(color)
    img = np.tile(col, (S, S, 1)) * (0.85 + 0.15 * np.sin(uu * np.pi * 14) ** 2)[..., None]
    img = Image.fromarray((np.clip(np.concatenate([img, np.ones((S, S, 1))], -1), 0, 1) * 255).astype(np.uint8), 'RGBA')
    mat = new_material(g, template, img, name, shade_mul=(0.8, 0.8, 0.85), outline=0.03)
    hn = g.node_index(bone_name or head_name)
    Wm = g.world_matrices()
    ibm = np.eye(4); ibm[:3, 3] = -Wm[hn][:3, 3]
    g.j['skins'].append({'joints': [hn], 'inverseBindMatrices': g.add_acc(ibm.T.reshape(1, 16).astype(np.float32), 'MAT4')})
    at = {'POSITION': g.add_acc(P.astype(np.float32), target=34962, minmax=True), 'NORMAL': g.add_acc(ops.safe_normals(N), target=34962),
          'TEXCOORD_0': g.add_acc(UV.astype(np.float32), target=34962),
          'JOINTS_0': g.add_acc(np.zeros((len(P), 4), np.uint16), target=34962),
          'WEIGHTS_0': g.add_acc(np.tile([1, 0, 0, 0], (len(P), 1)).astype(np.float32), target=34962)}
    g.j['meshes'].append({'name': name, 'primitives': [{'attributes': at, 'indices': g.add_acc(I.reshape(-1).astype(np.uint32), target=34963), 'material': mat, 'mode': 4}]})
    g.j['nodes'].append({'name': name, 'mesh': len(g.j['meshes']) - 1, 'skin': len(g.j['skins']) - 1})
    g.j['scenes'][0]['nodes'].append(len(g.j['nodes']) - 1)
    g.j['extensions']['VRM']['firstPerson']['meshAnnotations'].append({'mesh': len(g.j['meshes']) - 1, 'firstPersonFlag': 'Auto'})


# ------------------------------------------------------------------ skin repaint

def repaint_skin(B, vmask, color_fn, feather=None):
    """paint over the body skin texture on the triangles of a vertex mask (alpha from color_fn's 4th channel)"""
    g = B.g
    mi = g.mat_index(B.skin_mat)
    vm = g.j['extensions']['VRM']['materialProperties'][mi]
    ti = vm['textureProperties']['_MainTex']
    base = g.image(g.tex_image(ti))
    keep = vmask[B.T].any(1)
    attrs = {'p': B.P, 'n': B.N, 'm': vmask.astype(float)}
    if feather is not None: attrs['f'] = feather
    over = bake(B.UV, B.T[keep], attrs, color_fn, size=base.size[0], dilate=4)
    out = Image.alpha_composite(base, over)
    ops.recolor_texture_of(g, mi, '_MainTex', lambda im: out)


def sample_skin_color(B, vmask):
    """median skin texture colour over the triangles of a vertex mask"""
    g = B.g
    mi = g.mat_index(B.skin_mat)
    img = np.asarray(g.image(g.tex_image(g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']['_MainTex'])))
    v = np.where(vmask)[0]
    uv = B.UV[v]; S = img.shape[0]
    px = img[np.clip((uv[:, 1] * S).astype(int), 0, S - 1), np.clip((uv[:, 0] * S).astype(int), 0, S - 1), :3]
    return np.median(px, 0) / 255.0


# ------------------------------------------------------------------ hide covered skin

def hide_covered_skin(B, shells, keep_rings=2, keep_mask=None):
    """delete body-skin triangles fully covered by garment shells (prevents skin poking through at bent
    knees/elbows). A band of `keep_rings` vertex rings next to every garment opening is kept, plus keep_mask."""
    g = B.g
    cov = np.zeros(len(B.P), bool)
    for sh in shells:
        idx, I, mid = sh['idx'], sh['I'], sh['mid']
        Em = mid[np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])]
        key = np.sort(Em, 1); u_, inv_, c_ = np.unique(key, axis=0, return_inverse=True, return_counts=True)
        edge_m = np.unique(key[c_[inv_.reshape(-1)] == 1])
        near = np.isin(mid, edge_m)
        E = neighbors(I, len(idx), mid)
        nm = mid.max() + 1
        nb = np.zeros(nm, bool); nb[mid[near]] = True
        for _ in range(keep_rings):
            nb2 = nb.copy(); nb2[E[:, 1][nb[E[:, 0]]]] = True; nb = nb2
        c = ~nb[mid]
        cov[idx[c]] = True
    # covered by position (UV-seam duplicates share coverage)
    cm = np.zeros(B.mid.max() + 1, bool); np.logical_or.at(cm, B.mid, cov); cov = cm[B.mid]
    if keep_mask is not None: cov &= ~keep_mask
    removed = 0
    for p in g.j['meshes'][B.mi]['primitives']:
        if 'SKIN' not in g.j['materials'][p['material']]['name']: continue
        I = g.acc(p['indices']).astype(np.int64).reshape(-1, 3)
        k = ~cov[I].all(1); removed += (~k).sum()
        g.set_acc(p['indices'], I[k].reshape(-1).astype(np.uint32))
    print(f'  hidden skin triangles under garments: {removed}')


# ------------------------------------------------------------------ stage boots

def _img(arr):
    return Image.fromarray((np.clip(np.concatenate([arr, np.ones(arr.shape[:2] + (1,))], -1), 0, 1) * 255).astype(np.uint8), 'RGBA')


def boots(B, st):
    """black stage boots: shell over the foot + lower leg up to collar_s. Flat chunky sole on flat feet; on a
    heeled foot (heel=True) the forefoot sole sits on the floor and a separate block heel fills the gap under the
    heel cup. Details are baked: front laces with silver eyelets OR an inner zip + ankle strap/buckle, heel tab."""
    g = B.g
    legm, hips, foot = leg_masks(B)
    sL, axL, uL, _ = leg_param(B, 'L'); sR, axR, uR, _ = leg_param(B, 'R')
    isL = B.P[:, 0] < 0
    s = np.where(isL, sL, sR); ax = np.where(isL[:, None], axL, axR)
    cs = st.get('collar_s', 0.78)
    m = foot | (legm & (s > cs))
    floor = 0.0; sole_h = st.get('sole_h', 0.026); heel = st.get('heel', False)
    # per-side foot extent along z (front is -Z)
    fz = {}
    for sd, sel in (('L', foot & isL), ('R', foot & ~isL)):
        fz[sd] = (B.P[sel, 2].min(), B.P[sel, 2].max())
    def zrel_of(P, X):
        zr = np.zeros(len(P))
        for sd in 'LR':
            k = (X < 0) if sd == 'L' else (X >= 0)
            zr[k] = (P[k, 2] - fz[sd][0]) / (fz[sd][1] - fz[sd][0])
        return zr

    def shape(P0, Ns, idx):
        P = P0.copy()
        down = (Ns[:, 1] < -0.35) & (B.P[idx, 1] < 0.1)
        zr = zrel_of(B.P[idx], B.P[idx, 0])
        flat = down & ((zr < 0.55) if heel else np.ones(len(P), bool))
        P[flat, 1] = floor
        # shaft ease grows toward the collar so the top edge stands off the calf
        ls = s[idx]; shaft = legm[idx] & ~foot[idx]
        e = np.clip((ls - 1.0) / (cs - 1.0), 0, 1) * st.get('shaft_ease', 0.004)
        r = P - ax[idx]; r[:, 1] = 0; rn = np.linalg.norm(r, axis=1, keepdims=True) + 1e-9
        P[shaft] += (r / rn)[shaft] * e[shaft, None]
        # chunky sole: the bottom band flares out a little
        lowband = (P[:, 1] < floor + sole_h) & ((zr < 0.55) | (not heel))
        P[lowband, 0] += np.sign(B.P[idx][lowband, 0]) * 0.0 + (Ns[lowband, 0]) * st.get('sole_flare', 0.003)
        P[lowband, 2] += Ns[lowband, 2] * st.get('sole_flare', 0.003)
        return P
    sh = shell(B, m, st.get('off', 0.007), iters=6, extra=shape)
    idx = sh['idx']
    down = (B.N[idx, 1] < -0.35) & (B.P[idx, 1] < 0.1)
    zr = zrel_of(B.P[idx], B.P[idx, 0])
    # smooth toe box: VRoid feet have separate toes and the flattened sole turns each toe's underside into a
    # slat. Smooth the toe region as a point cloud (k-nearest neighbours bridge the gaps between toes), keep
    # the floor contact, then push back out to a minimum clearance from the foot skin.
    Pm = sh['P']; zt = st.get('toe_zr', 0.5); clr = st.get('off', 0.007)
    for sd in 'LR':
        side = (B.P[idx, 0] < 0) if sd == 'L' else (B.P[idx, 0] >= 0)
        kv = np.where(side & foot[idx] & (zr < zt + 0.12))[0]
        if len(kv) < 10: continue
        w = np.clip((zt + 0.12 - zr[kv]) / 0.12, 0, 1)
        sk = B.P[foot & ((B.P[:, 0] < 0) if sd == 'L' else (B.P[:, 0] >= 0))]
        sk = sk[zrel_of(sk, sk[:, 0]) < zt + 0.15]
        rad = st.get('toe_radius', 0.011)
        for it in range(st.get('toe_iters', 10)):
            Q = Pm[kv]
            D = ((Q[:, None, :] - Q[None]) ** 2).sum(-1)
            Wk = np.exp(-D / (rad * rad))
            avg = (Wk @ Q) / Wk.sum(1, keepdims=True)
            onfloor = Q[:, 1] <= floor + 1e-5
            avg[onfloor, 1] = floor
            Pm[kv] = Q + (avg - Q) * (0.6 * w)[:, None]
        # clearance: push away from the nearest skin points until clr is met
        for it in range(6):
            Q = Pm[kv]
            D = ((Q[:, None, :] - sk[None]) ** 2).sum(-1)
            nn = np.argmin(D, 1); d = np.sqrt(D[np.arange(len(kv)), nn])
            dirv = (Q - sk[nn]) / np.maximum(d, 1e-6)[:, None]
            lack = d < clr
            Pm[kv[lack]] += dirv[lack] * (clr - d[lack])[:, None]
        # light topological smoothing to remove facets (merged-vertex Laplacian), floor kept
        E = neighbors(sh['I'], len(idx), sh['mid']); nm_ = sh['mid'].max() + 1
        mask = np.zeros(len(idx), bool); mask[kv] = True
        for it in range(st.get('toe_lap', 6)):
            Pmid = np.zeros((nm_, 3)); c0 = np.zeros(nm_)
            np.add.at(Pmid, sh['mid'], Pm); np.add.at(c0, sh['mid'], 1); Pmid /= np.maximum(c0, 1)[:, None]
            acc = np.zeros((nm_, 3)); cnt = np.zeros(nm_)
            np.add.at(acc, E[:, 0], Pmid[E[:, 1]]); np.add.at(cnt, E[:, 0], 1)
            avg = acc[sh['mid']] / np.maximum(cnt[sh['mid']], 1)[:, None]
            fl = Pm[:, 1] <= floor + 1e-5
            avg[fl, 1] = floor
            Pm[mask] = 0.5 * Pm[mask] + 0.5 * avg[mask]
    Pm[:, 1] = np.maximum(Pm[:, 1], floor)
    sh['P'][down & ((zr < 0.55) if heel else True), 1] = floor
    sh['N'] = vertex_normals(sh['P'], sh['I'], sh['mid'])
    up = C(st['upper']); sl = C(st['sole']); edge = C(st.get('sole_edge', '#4a4c55'))
    ac = C(st['accent']); metal = C(st.get('metal', '#c9ccd6')); trim = C(st.get('trim', st['upper']))
    fx = {'L': B.b('J_Bip_L_Foot')[0], 'R': B.b('J_Bip_R_Foot')[0]}
    ank_y = B.b('J_Bip_L_Foot')[1]
    attrs = {'q': sh['P'], 'p': B.P[idx], 'n': B.N[idx], 's': s[idx], 'ax': ax[idx], 'zr': zr}

    def color(tx):
        q, p, nrm, ss, axp, z = tx['q'], tx['p'], tx['n'], tx['s'], tx['ax'], tx['zr']
        sg = np.sign(p[:, 0])
        col = np.tile(up, (len(q), 1)) * fabric_noise(q, 1400, 0.02)[:, None]
        # soft leather sheen on the shaft front/sides
        col = col * (1 + 0.10 * np.clip(-nrm[:, 2], 0, 1) ** 4)[:, None]
        # padded collar
        top = ss < cs + 0.025
        col = np.where(top[:, None], trim, col)
        if st.get('collar_line'):
            col = np.where((np.abs(ss - (cs + 0.026)) < 0.004)[:, None], C(st['collar_line']), col)
        # sole
        solem = (q[:, 1] < floor + sole_h) & ((z < 0.6) | (not heel)) | ((nrm[:, 1] < -0.35) & (p[:, 1] < 0.1))
        col = np.where(solem[:, None], sl, col)
        col = np.where(((np.abs(q[:, 1] - (floor + sole_h)) < 0.0022) & ((z < 0.6) | (not heel)))[:, None], edge, col)
        # heel tab (back of the collar) in the member colour
        tab = (nrm[:, 2] > 0.55) & (ss < cs + 0.06) & (np.abs(p[:, 0] - axp[:, 0]) < 0.008)
        col = np.where(tab[:, None], ac, col)
        if st.get('laces'):
            fxs = np.where(sg < 0, fx['L'], fx['R'])
            shaft_front = (nrm[:, 2] < -0.35) & (ss < 0.985) & (ss > cs + 0.03)
            dx = np.where(shaft_front, p[:, 0] - axp[:, 0], p[:, 0] - fxs)
            vamp = (nrm[:, 1] > 0.35) & (z < 0.55) & (z > 0.22) & (p[:, 1] > floor + sole_h + 0.01)
            zone = (shaft_front | vamp) & (np.abs(dx) < 0.012)
            col = np.where(zone[:, None], trim * 0.8, col)
            along = np.where(shaft_front, p[:, 1] * 160, p[:, 2] * 160)
            lace = zone & (np.abs(dx) < 0.009) & (np.abs(np.sin(along * np.pi) ) < 0.35)
            col = np.where(lace[:, None], C(st.get('lace', '#2a2b31')), col)
            eye = zone & (np.abs(np.abs(dx) - 0.0105) < 0.0018) & (np.abs(np.sin(along * np.pi)) < 0.3)
            col = np.where(eye[:, None], metal, col)
        if st.get('zip'):
            inner = (sg * nrm[:, 0] < -0.55) & (ss > cs + 0.03) & (p[:, 1] > ank_y - 0.01)
            zz = inner & (np.abs(p[:, 2] - axp[:, 2] - 0.004) < 0.0025)
            col = np.where(zz[:, None], metal * (0.85 + 0.15 * (np.sin(p[:, 1] * 2400) > 0))[:, None], col)
        if st.get('ankle_strap'):
            ay = ank_y + st['ankle_strap'].get('dy', 0.012)
            band_m = (np.abs(p[:, 1] - ay) < 0.0075) & (nrm[:, 1] > -0.3) & (z > 0.45)
            col = np.where(band_m[:, None], trim * 1.25, col)
            col = np.where((band_m & (np.abs(np.abs(p[:, 1] - ay) - 0.0068) < 0.0012))[:, None], trim * 0.7, col)
            bk = band_m & (sg * nrm[:, 0] > 0.75) & (np.abs(p[:, 2] - (fz['L'][1] - 0.035)) < 0.009)
            col = np.where(bk[:, None], metal, col)
            col = np.where((bk & (np.abs(p[:, 1] - ay) < 0.0035) & (np.abs(p[:, 2] - (fz['L'][1] - 0.035)) < 0.0055))[:, None], trim, col)
        return col
    img = bake(sh['UV'], sh['I'], attrs, color, size=1024)
    mat = new_material(g, st['template'], img, st['name'], shade_mul=(0.62, 0.62, 0.7), outline=0.04, rim=st.get('rim', '#5a5c68'))
    add_body_prim(B, sh['P'], sh['N'], sh['UV'], sh['J'], sh['W'], sh['I'], mat)
    if heel:
        Ps, Is, Js, Ws = [], [], [], []
        nseg = 20; base = 0
        for sd in 'LR':
            k = (B.P[idx, 0] < 0) if sd == 'L' else (B.P[idx, 0] >= 0)
            hv = k & down & (zr > 0.78)
            c = sh['P'][hv].mean(0); ytop = sh['P'][hv, 1].min() + 0.006
            ang = np.linspace(0, 2 * np.pi, nseg, endpoint=False)
            rx0, rz0 = st.get('heel_r', (0.021, 0.024)); taper = st.get('heel_taper', 0.85)
            ring = lambda y, f: np.stack([c[0] + np.cos(ang) * rx0 * f, np.full(nseg, y), c[2] + 0.004 + np.sin(ang) * rz0 * f], 1)
            P = np.concatenate([ring(ytop, 1.0), ring(floor + 0.004, taper), ring(floor, taper * 0.98), [[c[0], floor, c[2] + 0.004]]])
            I = []
            for r0 in (0, 1):
                for a in range(nseg):
                    b = (a + 1) % nseg; i0 = r0 * nseg
                    I += [[i0 + a, i0 + b, i0 + nseg + a], [i0 + b, i0 + nseg + b, i0 + nseg + a]]
            cidx = 3 * nseg
            for a in range(nseg): I.append([2 * nseg + a, 2 * nseg + (a + 1) % nseg, cidx])
            fj = B.joint_index(f'J_Bip_{sd}_Foot')
            Ps.append(P); Is.append(np.array(I) + base); base += len(P)
            Js.append(np.tile([fj, 0, 0, 0], (len(P), 1))); Ws.append(np.tile([1.0, 0, 0, 0], (len(P), 1)))
        P = np.concatenate(Ps); I = np.concatenate(Is); J = np.concatenate(Js); W = np.concatenate(Ws)
        UV = np.stack([np.zeros(len(P)) + 0.5, np.clip(P[:, 1] / 0.08, 0, 1)], 1)
        S = 64; v = np.linspace(0, 1, S)[:, None].repeat(S, 1)
        himg = np.tile(sl, (S, S, 1)) * (0.92 + 0.08 * v)[..., None]
        himg[v < 0.08] = edge
        hm = new_material(g, st['template'], _img(himg), st['name'] + 'Heel', shade_mul=(0.62, 0.62, 0.7), outline=0.03)
        add_body_prim(B, P, vertex_normals(P, I), UV, J, W, I, hm)
    return sh


# ------------------------------------------------------------------ fitted bands (bracelets, cuffs, choker)

def fitted_band(B, Q, QJ, QW, center, axis, st):
    """closed band of rectangular cross-section fitted around the points Q (with body-skin joints/weights)
    in the slab through `center` normal to `axis`. st: width, thick, off, style (metal|leather|velvet), color,
    accent, charm. Skinned to the nearest fitted point."""
    g = B.g
    u = axis / np.linalg.norm(axis)
    a0 = np.cross(u, [0, 0, 1.0]) if abs(u[2]) < 0.9 else np.cross(u, [1.0, 0, 0]); a0 /= np.linalg.norm(a0); a1 = np.cross(u, a0)
    w = st.get('width', 0.012); t = st.get('thick', 0.003); off = st.get('off', 0.002)
    d = (Q - center) @ u
    sel = np.abs(d) < max(w * 0.8, 0.008)
    Qs = Q[sel] - center; Js, Ws = QJ[sel], QW[sel]
    x, y = Qs @ a0, Qs @ a1
    # centre of the cross-section
    cx, cy = (x.max() + x.min()) / 2, (y.max() + y.min()) / 2
    th = np.arctan2(y - cy, x - cx); rr = np.hypot(x - cx, y - cy)
    n = st.get('nseg', 56); tt = np.linspace(-np.pi, np.pi, n, endpoint=False)
    R = np.array([(rr[m_].max() if m_.any() else np.nan) for m_ in (np.abs(np.angle(np.exp(1j * (th - a)))) < 0.22 for a in tt)])
    if np.isnan(R).any():   # sparse slab: fill empty sectors circularly
        ok = ~np.isnan(R); xs = np.concatenate([tt[ok] - 2 * np.pi, tt[ok], tt[ok] + 2 * np.pi])
        R = np.interp(tt, xs, np.tile(R[ok], 3))
    for _ in range(3): R = 0.25 * np.roll(R, 1) + 0.5 * R + 0.25 * np.roll(R, -1)
    R = np.maximum(R, R.max() * 0.82) if st.get('round', False) else R
    R = R + off
    c3 = center + cx * a0 + cy * a1
    dirs = np.cos(tt)[:, None] * a0 + np.sin(tt)[:, None] * a1
    # cross-section corners: (radial, axial)
    prof = [(0, -w / 2), (t, -w / 2), (t, w / 2), (0, w / 2)]
    P = np.concatenate([c3 + dirs * (R + pr)[:, None] + u * pa for pr, pa in prof])
    I = []
    for k in range(4):
        k2 = (k + 1) % 4
        for a in range(n):
            b = (a + 1) % n
            I += [[k * n + a, k * n + b, k2 * n + a], [k * n + b, k2 * n + b, k2 * n + a]]
    I = np.array(I)
    UV = np.stack([np.tile(np.arange(n) / n, 4), np.repeat([0.0, 0.33, 0.66, 1.0], n)], 1)
    # skinning: nearest fitted point of each ring position
    ring = c3 + dirs * R[:, None]
    nn = np.argmin(((ring[:, None, :] - (Qs + center)[None]) ** 2).sum(-1), 1)
    J = np.tile(Js[nn], (4, 1)); W = np.tile(Ws[nn], (4, 1))
    # texture by style (u around, v across the profile; outer face is v 0.33..0.66)
    S = 256
    uu = np.linspace(0, 1, S)[None, :].repeat(S, 0); vv = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    col = C(st['color']); style = st.get('style', 'metal')
    if style == 'beads':
        nb = st.get('beads', 30)
        bu = np.abs(((uu * nb) % 1) - 0.5) * 2; prof_v = np.clip((vv - 0.33) / 0.33, 0, 1)
        sh_ = np.sqrt(np.clip(1 - bu ** 2, 0, 1)) * np.sqrt(np.clip(1 - (prof_v * 2 - 1) ** 2, 0, 1))
        img = np.tile(col, (S, S, 1)) * (0.55 + 0.5 * sh_)[..., None]
    elif style == 'metal':
        prof_v = np.clip((vv - 0.33) / 0.33, 0, 1)
        img = np.tile(col, (S, S, 1)) * (0.72 + 0.45 * np.exp(-((prof_v - 0.35) / 0.18) ** 2))[..., None]
    else:
        img = np.tile(col, (S, S, 1)) * (0.94 + 0.06 * (np.sin(uu * 600) > 0) * (style == 'knit'))[..., None]
        if st.get('accent'):
            img[(np.abs(vv - 0.37) < 0.025) | (np.abs(vv - 0.62) < 0.025)] = C(st['accent'])
    if st.get('charm'):
        # small metal plate at the front (u where the band faces -Z)
        fu = (np.argmin(np.abs(np.angle(np.exp(1j * (tt - np.arctan2((-np.array([0, 0, 1.0]) @ a1), (-np.array([0, 0, 1.0]) @ a0)))))))) / n
        cm = (np.abs(((uu - fu + 0.5) % 1) - 0.5) < st['charm'].get('w', 0.03)) & (vv > 0.3) & (vv < 0.69)
        img[cm] = C(st['charm']['color']) * (0.85 + 0.3 * np.exp(-((vv[cm] - 0.45) / 0.08) ** 2))[:, None]
    mat = new_material(g, st['template'], _img(img), st['name'], shade_mul=st.get('shade', (0.75, 0.75, 0.8)), outline=st.get('outline', 0.02),
                       rim=st.get('rim'))
    add_body_prim(B, P, vertex_normals(P, I), UV, J, W, I, mat)
    return P


# ------------------------------------------------------------------ rigid head accessories

def _rigid_on_bone(g, P, UV, I, img, name, template, bone, shade=(0.8, 0.8, 0.85), outline=0.0, rim=None):
    N = vertex_normals(P, I)
    mat = new_material(g, template, img, name, shade_mul=shade, outline=outline, rim=rim)
    hn = g.node_index(bone)
    Wm = g.world_matrices()
    ibm = np.eye(4); ibm[:3, 3] = -Wm[hn][:3, 3]
    g.j['skins'].append({'joints': [hn], 'inverseBindMatrices': g.add_acc(ibm.T.reshape(1, 16).astype(np.float32), 'MAT4')})
    at = {'POSITION': g.add_acc(P.astype(np.float32), target=34962, minmax=True), 'NORMAL': g.add_acc(ops.safe_normals(N), target=34962),
          'TEXCOORD_0': g.add_acc(UV.astype(np.float32), target=34962),
          'JOINTS_0': g.add_acc(np.zeros((len(P), 4), np.uint16), target=34962),
          'WEIGHTS_0': g.add_acc(np.tile([1, 0, 0, 0], (len(P), 1)).astype(np.float32), target=34962)}
    g.j['meshes'].append({'name': name, 'primitives': [{'attributes': at, 'indices': g.add_acc(I.reshape(-1).astype(np.uint32), target=34963), 'material': mat, 'mode': 4}]})
    g.j['nodes'].append({'name': name, 'mesh': len(g.j['meshes']) - 1, 'skin': len(g.j['skins']) - 1})
    g.j['scenes'][0]['nodes'].append(len(g.j['nodes']) - 1)
    g.j['extensions']['VRM']['firstPerson']['meshAnnotations'].append({'mesh': len(g.j['meshes']) - 1, 'firstPersonFlag': 'ThirdPersonOnly'})


def torus_mesh(center, axis, R, r, nu=24, nv=8):
    axis = axis / np.linalg.norm(axis)
    a0 = np.cross(axis, [0, 1.0, 0]) if abs(axis[1]) < 0.9 else np.cross(axis, [1.0, 0, 0]); a0 /= np.linalg.norm(a0); a1 = np.cross(axis, a0)
    P, UV = [], []
    for i in range(nu + 1):
        uang = 2 * np.pi * i / nu; out = np.cos(uang) * a0 + np.sin(uang) * a1
        for k in range(nv + 1):
            v = 2 * np.pi * k / nv
            P.append(center + R * out + r * (np.cos(v) * out + np.sin(v) * axis)); UV.append([i / nu, k / nv])
    I = []
    for i in range(nu):
        for k in range(nv):
            a = i * (nv + 1) + k; b = a + nv + 1
            I += [[a, b, a + 1], [a + 1, b, b + 1]]
    return np.array(P), np.array(UV), np.array(I)


def sphere_mesh(center, r, nu=10, nv=6):
    P, UV = [], []
    for k in range(nv + 1):
        ph = np.pi * k / nv
        for i in range(nu + 1):
            th = 2 * np.pi * i / nu
            P.append(center + r * np.array([np.sin(ph) * np.cos(th), np.cos(ph), np.sin(ph) * np.sin(th)])); UV.append([i / nu, k / nv])
    I = []
    for k in range(nv):
        for i in range(nu):
            a = k * (nu + 1) + i; b = a + nu + 1
            I += [[a, b, a + 1], [a + 1, b, b + 1]]
    return np.array(P), np.array(UV), np.array(I)


def metal_img(hexcol, S=64):
    v = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    return _img(np.tile(C(hexcol), (S, S, 1)) * (0.7 + 0.5 * np.exp(-((v - 0.3) / 0.15) ** 2))[..., None])


def ear_lobes(g):
    """approximate left/right earlobe points (world, rest pose) from the face mesh"""
    p = g.j['meshes'][g.mesh_index('Face.baked')]['primitives'][0]
    P = g.acc(p['attributes']['POSITION']).astype(float)
    out = {}
    for sd, sg in (('L', -1), ('R', 1)):
        E = P[(sg * P[:, 0]) > (sg * P[:, 0]).max() - 0.016]
        lo = E[np.argmin(E[:, 1])]
        out[sd] = lo
    return out


def earrings(g, st):
    """small hoops (optionally with a bead) hanging from each earlobe, rigid on the head"""
    lobes = ear_lobes(g)
    Ps, UVs, Is, base = [], [], [], 0
    for sd, lo in lobes.items():
        sg = -1 if sd == 'L' else 1
        R = st.get('radius', 0.0065); r = st.get('tube', 0.0011)
        c = lo + np.array([sg * 0.002, -R + 0.0015, 0.002])
        P, UV, I = torus_mesh(c, np.array([1.0, 0, 0]), R, r)
        Ps.append(P); UVs.append(UV * [1, 0.5]); Is.append(I + base); base += len(P)
        if st.get('bead'):
            P, UV, I = sphere_mesh(c + np.array([0, -R, 0]), st.get('bead_r', 0.0022))
            Ps.append(P); UVs.append(UV * [1, 0.5] + [0, 0.5]); Is.append(I + base); base += len(P)
    S = 64; v = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    m = C(st['color'])
    img = np.tile(m, (S, S, 1)) * (0.7 + 0.5 * np.exp(-((((v * 2) % 1) - 0.3) / 0.15) ** 2))[..., None]
    if st.get('bead'): img[v > 0.5] = C(st['bead']) * (0.85 + 0.25 * np.exp(-(((v[v > 0.5] - 0.5) * 2 - 0.3) / 0.2) ** 2))[:, None]
    _rigid_on_bone(g, np.concatenate(Ps), np.concatenate(UVs), np.concatenate(Is), _img(img), st['name'], st['template'], 'J_Bip_C_Head', rim='#ffffff')


def hair_clip(g, pos, outward, along, st):
    """slim bar hair clip lying on the hair surface (rigid on the head): metal bar + enamel inlay"""
    n = outward / np.linalg.norm(outward); a = along - (along @ n) * n; a /= np.linalg.norm(a); b = np.cross(n, a)
    L, Wd, T = st.get('length', 0.034), st.get('width', 0.0065), st.get('thick', 0.0028)
    # rounded bar: elliptical cross-section swept along `a`, ends tapered
    nu, nv = 16, 10
    P, UV = [], []
    for i in range(nu + 1):
        s = i / nu; x = (s - 0.5) * L; taper = np.sqrt(max(1e-3, 1 - (2 * s - 1) ** 8))
        for k in range(nv + 1):
            ang = 2 * np.pi * k / nv
            P.append(pos + n * (T * 0.6) + a * x + b * np.cos(ang) * Wd / 2 * taper + n * np.sin(ang) * T / 2 * taper); UV.append([s, k / nv])
    I = []
    for i in range(nu):
        for k in range(nv):
            p0 = i * (nv + 1) + k; p1 = p0 + nv + 1
            I += [[p0, p1, p0 + 1], [p0 + 1, p1, p1 + 1]]
    S = 128; uu = np.linspace(0, 1, S)[None, :].repeat(S, 0); vv = np.linspace(0, 1, S)[:, None].repeat(S, 1)
    m = C(st['metal'])
    img = np.tile(m, (S, S, 1)) * (0.72 + 0.45 * np.exp(-((vv - 0.3) / 0.12) ** 2))[..., None]
    inlay = (np.abs(uu - 0.5) < 0.36) & (vv > 0.12) & (vv < 0.38)
    img[inlay] = C(st['enamel']) * (0.9 + 0.2 * np.exp(-((vv[inlay] - 0.25) / 0.08) ** 2))[:, None]
    _rigid_on_bone(g, np.array(P), np.array(UV), np.array(I), _img(img), st['name'], st['template'], 'J_Bip_C_Head', rim='#ffffff')
