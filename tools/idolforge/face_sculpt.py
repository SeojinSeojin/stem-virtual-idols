"""Face identity sculpting for VRoid VRM0 faces (STEM POP male idols HAEON / YUL).

Why: HAEON and YUL share the VRoid male base face, so they read as one person with two hair colours. A face recipe
(dict, see men.py IDOLS[...]['face']) changes the actual geometry and textures:

  geometry   face length, jaw width, chin width/length, cheekbones, nose bridge/tip, eye size/tilt/opening, lips
  morphs     every expression/viseme morph is re-derived through the same deformation (new delta = f(P + d) - f(P)),
             so blinking, lip sync and expressions still land correctly on the new shape; optional per-idol smile
             character (YUL: asymmetric smirk baked into his own MTH_Fun/MTH_Joy; HAEON: softer eye-smile)
  textures   skin undertone (face + body atlas), lip tint, eyeliner weight

Landmarks are measured on each model (eye whites, nose tip, chin, mouth), and all offsets are in metres for the
stock male head (scaled by the model's face height). Displacement fades to zero at the face mesh boundary (neck rim,
ears, back of the head), so no seam can open. Deterministic.
"""
import numpy as np
from PIL import Image
from glb import prim_geometry
import ops
import garments


def _sstep(x):
    x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


def gauss(Q, c, r):
    d = (Q - np.asarray(c)) / np.asarray(r)
    return np.exp(-(d * d).sum(-1))


class Face:
    def __init__(self, g):
        self.g = g
        self.me = g.j['meshes'][g.mesh_index('Face.baked')]
        self.p0 = self.me['primitives'][0]
        self.H = g.world_matrices()[g.node_index('J_Bip_C_Head')][:3, 3].copy()
        P = g.acc(self.p0['attributes']['POSITION']).astype(float)
        self.Q0 = P - self.H
        self.prims = {}
        for p in self.me['primitives']:
            nm = g.j['materials'][p['material']]['name']
            self.prims.setdefault(nm.split('_00_')[-1] if '_00_' in nm else nm, []).append(p)
        skin = self.vids('Face_00_SKIN')
        F = self.Q0[skin]
        self.s = (F[:, 1].max() - F[:, 1].min()) / 0.253          # 1.0 for the stock male face
        ew = self.Q0[self.vids('EyeWhite')]
        self.eye = {sd: ew[np.sign(ew[:, 0]) == sd].mean(0) for sd in (-1, 1)}
        mid = F[np.abs(F[:, 0]) < 0.004 * self.s]
        self.nose = mid[np.argmin(mid[:, 2])]
        self.chin = mid[np.argmin(mid[:, 1])]
        self.mouth = self.Q0[self.vids('FaceMouth')].mean(0)
        self.fade = self._boundary_fade()

    def vids(self, key):
        ps = [p for p in self.me['primitives'] if key in self.g.j['materials'][p['material']]['name']]
        return np.unique(np.concatenate([self.g.acc(p['indices']) for p in ps])).astype(np.int64)

    def _boundary_fade(self):
        """0 on the open boundary of the face skin (neck rim, where the face meets the head/ears), 1 inside"""
        g, P = self.g, self.Q0
        ps = [p for p in self.me['primitives'] if 'Face_00_SKIN' in g.j['materials'][p['material']]['name']]
        I = np.concatenate([g.acc(p['indices']).astype(np.int64).reshape(-1, 3) for p in ps])
        key = np.round(P * 2e4).astype(np.int64); _, mid = np.unique(key, axis=0, return_inverse=True); mid = mid.reshape(-1)
        E = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); Em = np.sort(mid[E], 1)
        u, cnt = np.unique(Em, axis=0, return_counts=True)
        bnd = np.unique(u[cnt == 1])
        first = {}
        for i, m in enumerate(mid):
            first.setdefault(m, i)
        Bp = P[[first[b] for b in bnd]]
        d = np.full(len(P), 9.0)
        for k in range(0, len(Bp), 64):
            d = np.minimum(d, np.linalg.norm(P[:, None, :] - Bp[None, k:k + 64, :], axis=2).min(1))
        self.bdist = d
        fade = _sstep(d / (0.022 * self.s))
        # the ear primitive and anything behind the face plane stays put
        fade *= _sstep((-P[:, 2] - 0.005 * self.s) / (0.03 * self.s))
        return fade

    def _boundary_fade_soft(self, width=0.014):
        """0 on the open face-skin boundary only (no face-plane cut), for whole-face transfer"""
        return _sstep(self.bdist / (width * self.s))

    # ------------------------------------------------------------------ the deformation field
    def field(self, Q, R):
        """map head-local points Q (n,3) through the recipe R; returns new points (unfaded)"""
        s = self.s; Q = Q.copy()
        X = Q
        # --- eyes: rotate (tilt; + = outer corners up), scale, around each eye centre
        for sd in (-1, 1):
            c = self.eye[sd]
            d = Q - c
            e = np.sqrt((d[:, 0] / (0.036 * s)) ** 2 + (d[:, 1] / (0.026 * s)) ** 2)
            w = _sstep((1.9 - e) / 0.9) * _sstep((0.035 * s - d[:, 2]) / (0.02 * s))
            phi = np.radians(R.get('eye_tilt', 0.0)) * sd * w
            sx = 1 + (R.get('eye_w', 1.0) - 1) * w; sy = 1 + (R.get('eye_h', 1.0) - 1) * w
            dx, dy = d[:, 0] * sx, d[:, 1] * sy
            # outer-corner droop/lift independent of tilt: + lifts the outer half
            outer = np.clip(sd * d[:, 0] / (0.03 * s), 0, 1)
            dy = dy + R.get('eye_outer_lift', 0.0) * s * outer * w
            X[:, 0] = c[0] + dx * np.cos(phi) - dy * np.sin(phi)
            X[:, 1] = c[1] + dx * np.sin(phi) + dy * np.cos(phi)
            Q = X.copy()
        # --- lower face length: everything below the cheekbones moves down (chin most)
        y0 = 0.03 * s; yc = self.chin[1]
        low = _sstep((y0 - Q[:, 1]) / (y0 - yc))
        Q[:, 1] -= R.get('face_len', 0.0) * s * low
        # --- jaw width (lower face), strongest around the jaw angle
        jw = _sstep((0.02 * s - Q[:, 1]) / (0.05 * s))
        Q[:, 0] *= 1 + R.get('jaw', 0.0) * jw
        # --- chin: width (rounded vs pointed) and extra length/projection
        cw = gauss(Q, (0, self.chin[1] + 0.008 * s, self.chin[2]), (0.032 * s, 0.024 * s, 0.05 * s))
        Q[:, 0] *= 1 - R.get('chin_narrow', 0.0) * cw
        Q[:, 1] -= R.get('chin_len', 0.0) * s * cw
        Q[:, 2] -= R.get('chin_fwd', 0.0) * s * cw
        # --- cheekbones (+ out, forward, up) and the hollow below them
        for sd in (-1, 1):
            w = gauss(Q, (sd * 0.066 * s, 0.032 * s, -0.072 * s), (0.022 * s, 0.017 * s, 0.035 * s))
            Q[:, 0] += sd * R.get('cheek_out', 0.0) * s * w
            Q[:, 2] -= R.get('cheek_fwd', 0.0) * s * w
            Q[:, 1] += R.get('cheek_up', 0.0) * s * w
            h = gauss(Q, (sd * 0.058 * s, 0.0, -0.075 * s), (0.016 * s, 0.016 * s, 0.035 * s))
            Q[:, 0] -= sd * R.get('cheek_hollow', 0.0) * s * h
        # --- nose: bridge height (between the eyes down to the tip), tip projection/width
        nb = gauss(Q, (0, 0.045 * s, self.nose[2] + 0.014 * s), (0.011 * s, 0.022 * s, 0.03 * s))
        Q[:, 2] -= R.get('nose_bridge', 0.0) * s * nb
        nt = gauss(Q, self.nose, (0.012 * s, 0.011 * s, 0.025 * s))
        Q[:, 2] -= R.get('nose_tip', 0.0) * s * nt
        Q[:, 0] *= 1 + R.get('nose_tip_w', 0.0) * nt
        # --- lips: fuller lower lip (forward/down), mouth width
        ll = gauss(Q, (0, self.mouth[1] - 0.007 * s, self.mouth[2]), (0.02 * s, 0.006 * s, 0.03 * s))
        Q[:, 2] -= R.get('lower_lip', 0.0) * s * ll
        Q[:, 1] -= 0.5 * R.get('lower_lip', 0.0) * s * ll
        ul = gauss(Q, (0, self.mouth[1] + 0.006 * s, self.mouth[2]), (0.016 * s, 0.005 * s, 0.03 * s))
        Q[:, 2] -= R.get('upper_lip', 0.0) * s * ul
        mw = gauss(Q, self.mouth, (0.03 * s, 0.014 * s, 0.04 * s))
        Q[:, 0] *= 1 + R.get('mouth_w', 0.0) * mw
        return Q

    def apply(self, R, log=print):
        g = self.g
        F = self.fade[:, None]
        base = self.Q0
        new = base + F * (self.field(base, R) - base)
        # morph targets: re-derive each delta through the deformation (shared accessors, done once each)
        names = self.p0.get('extras', {}).get('targetNames', [])
        done = {}
        for p in self.me['primitives']:
            for k, t in enumerate(p.get('targets', [])):
                a = t['POSITION']
                if a in done: continue
                D = g.acc(a).astype(float)
                nz = np.abs(D).sum(1) > 0
                Dn = D.copy()
                if nz.any():
                    moved = base[nz] + D[nz]
                    Dn[nz] = (moved + F[nz] * (self.field(moved, R) - moved)) - new[nz]
                nm = names[k] if k < len(names) else ''
                Dn = self._character(nm, Dn, base, R)
                done[a] = Dn
        for a, Dn in done.items(): g.set_acc(a, Dn.astype(np.float32))
        g.set_acc(self.p0['attributes']['POSITION'], (new + self.H).astype(np.float32))
        mv = np.linalg.norm(new - base, axis=1)
        log(f'  face sculpt: max move {mv.max() * 1000:.1f} mm, {int((mv > 2e-4).sum())} verts, {len(done)} morphs re-derived')

    def _character(self, nm, D, base, R):
        """per-idol expression character baked into his own morphs"""
        s = self.s
        if R.get('smirk') and ('Fcl_MTH_Fun' in nm or 'Fcl_MTH_Joy' in nm):
            a = R['smirk']                                          # + : the character's left corner lifts more
            side = np.tanh(base[:, 0] / (0.012 * s))
            D = D * (1 + a * side)[:, None]
            corner = gauss(base, (0.024 * s, self.mouth[1], self.mouth[2]), (0.008 * s, 0.006 * s, 0.02 * s))
            D[:, 1] += a * 0.0025 * s * corner * (np.abs(D).sum(1) > 0)
        if 'Fcl_EYE_Joy' in nm and R.get('eye_smile'):
            D = D * R['eye_smile']                                  # softer/stronger smiling eye arcs
        return D

    # ------------------------------------------------------------------ textures
    def skin_tone(self, gain, sat=1.0):
        """tint the face and body skin atlases (skin-like pixels only, so lips/brows/lines keep their colour)"""
        g = self.g; gain = np.asarray(gain, float)
        def tint(im):
            a = np.asarray(im.convert('RGBA')).astype(float) / 255.0
            rgb = a[..., :3]; mx, mn = rgb.max(-1), rgb.min(-1)
            hue_ok = (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 1] >= rgb[..., 2] - 0.02)
            st = (mx - mn) / np.maximum(mx, 1e-3)
            m = _sstep((0.5 - st) / 0.1) * _sstep((mx - 0.4) / 0.1) * hue_ok
            L = rgb.mean(-1, keepdims=True)
            t = np.clip((L + (rgb - L) * sat) * gain, 0, 1)
            out = rgb * (1 - m[..., None]) + t * m[..., None]
            return Image.fromarray((np.concatenate([out, a[..., 3:]], -1) * 255).round().astype(np.uint8), 'RGBA')
        mats = set()
        for mesh in ('Face.baked', 'Body.baked'):
            for p in g.j['meshes'][g.mesh_index(mesh)]['primitives']:
                if '_SKIN' in g.j['materials'][p['material']]['name']: mats.add(p['material'])
        cache = {}
        for mi in sorted(mats):
            for prop in ('_MainTex', '_ShadeTexture'):
                if prop in g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']:
                    ops.recolor_texture_of(g, mi, prop, tint, cache)

    def lip_tint(self, color, alpha=0.35, bow=0.0):
        """soft lip colour baked on the face skin atlas around the (sculpted) mouth; bow > 0 sharpens the upper
        lip outline toward a cupid's bow"""
        g = self.g; s = self.s
        col = np.array(ops.hex_rgb(color))
        P = g.acc(self.p0['attributes']['POSITION']).astype(float) - self.H
        mv = self.vids('FaceMouth'); m = P[mv].mean(0)                  # the mouth after sculpting
        def fn(tx):
            Q = tx['p'] - self.H
            dx = Q[:, 0] / (0.021 * s)
            up = Q[:, 1] - m[1]
            yy = np.where(up > 0, up / ((0.0065 - bow * 0.002 * np.abs(np.sin(np.pi * np.clip(dx, -1, 1)))) * s), -up / (0.0085 * s))
            r = np.sqrt(dx ** 2 + yy ** 2)
            a = alpha * _sstep((1.15 - r) / 0.35) * (Q[:, 2] < m[2] + 0.01 * s)
            return np.concatenate([np.tile(col, (len(Q), 1)), a[:, None]], 1)
        ps = [p for p in self.me['primitives'] if 'Face_00_SKIN' in g.j['materials'][p['material']]['name']]
        _, _, UV, *_ = prim_geometry(g, ps[0])
        I = g.acc(ps[0]['indices']).astype(np.int64).reshape(-1, 3)
        mi = ps[0]['material']
        tp = g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']
        size = g.image(g.tex_image(tp['_MainTex'])).size[0]
        over = garments.bake(UV, I, {'p': P + self.H}, fn, size=size, dilate=2)
        cache = {}
        for prop in ('_MainTex', '_ShadeTexture'):
            if prop not in tp: continue
            def comp(im, prop=prop):
                o = over if im.size == over.size else over.resize(im.size)
                return Image.alpha_composite(im.convert('RGBA'), o)
            ops.recolor_texture_of(g, mi, prop, comp, cache)

    def eye_makeup(self, shadow, alpha=0.3, height=1.0, outer=0.0, outer_color=None, lower=0.0, lower_color=None,
                   lift=0.0):
        """eye makeup baked on the face skin atlas around each (sculpted) eye.
        shadow: lid colour, alpha its strength, height its reach toward the brow (1 = lid crease);
        outer: extra darkness toward the outer corner (smoky V, in outer_color); lift: the outer end sweeps up
        (degrees-ish, cat eye); lower: soft lower-lash-line definition (in lower_color)."""
        g = self.g; s = self.s
        P = g.acc(self.p0['attributes']['POSITION']).astype(float) - self.H
        ew = P[self.vids('EyeWhite')]
        eyes = {sd: (ew[np.sign(ew[:, 0]) == sd].mean(0), np.ptp(ew[np.sign(ew[:, 0]) == sd][:, 0]),
                     np.ptp(ew[np.sign(ew[:, 0]) == sd][:, 1])) for sd in (-1, 1)}
        c1 = np.array(ops.hex_rgb(shadow)); c2 = np.array(ops.hex_rgb(outer_color or shadow))
        c3 = np.array(ops.hex_rgb(lower_color or shadow))
        def fn(tx):
            Q = tx['p'] - self.H
            rgb = np.zeros((len(Q), 3)); al = np.zeros(len(Q))
            for sd, (c, w, h) in eyes.items():
                u = sd * (Q[:, 0] - c[0]) / (0.5 * w)                    # -1 inner corner .. +1 outer corner
                v = (Q[:, 1] - c[1]) / (0.5 * h)                         # -1 bottom .. +1 top of the eye white
                v = v - np.radians(lift) * 2.2 * np.clip(u, 0, None) ** 1.5
                front = _sstep((c[2] + 0.02 * s - Q[:, 2]) / (0.015 * s))
                # lid: a soft ellipse hugging the upper lash line, fading toward the crease and both corners
                lid = np.exp(-(u / 1.05) ** 4) * np.exp(-(np.clip(v - 0.85, 0, None) / (0.55 * height)) ** 2) * _sstep((v - 0.45) / 0.4)
                # outer V: a soft wedge at the outer corner, upper and lower
                vee = np.exp(-((u - 0.95) / 0.38) ** 2) * np.exp(-((v - 0.4) / (0.85 * height)) ** 2)
                # lower lash line: thin band just under the eye, stronger outward
                low = np.exp(-(u / 1.0) ** 4) * np.exp(-((v + 0.98) / 0.13) ** 2) * (0.3 + 0.7 * _sstep((u + 0.3) / 0.9))
                a_l, a_o, a_w = alpha * lid, alpha * outer * vee, lower * low
                tot = a_l + a_o + a_w
                col = (a_l[:, None] * c1 + a_o[:, None] * c2 + a_w[:, None] * c3) / np.maximum(tot, 1e-6)[:, None]
                a = np.clip(tot, 0, 0.85) * front
                m = a > al
                rgb[m] = col[m]; al[m] = a[m]
            return np.concatenate([rgb, al[:, None]], 1)
        ps = [p for p in self.me['primitives'] if 'Face_00_SKIN' in g.j['materials'][p['material']]['name']]
        _, _, UV, *_ = prim_geometry(g, ps[0])
        I = np.concatenate([g.acc(p['indices']).astype(np.int64).reshape(-1, 3) for p in ps])
        mi = ps[0]['material']
        tp = g.j['extensions']['VRM']['materialProperties'][mi]['textureProperties']
        size = g.image(g.tex_image(tp['_MainTex'])).size[0]
        over = garments.bake(UV, I, {'p': P + self.H}, fn, size=size, dilate=2)
        cache = {}
        for prop in ('_MainTex', '_ShadeTexture'):
            if prop not in tp: continue
            def comp(im, prop=prop):
                o = over if im.size == over.size else over.resize(im.size)
                return Image.alpha_composite(im.convert('RGBA'), o)
            ops.recolor_texture_of(g, mi, prop, comp, cache)


def eyeliner(g, thicken=0, color=None, wing=0):
    """eyeline texture weight: thicken (alpha dilation, px) and an outer-corner wing (+ extends the outer ends)"""
    from PIL import ImageFilter
    mis = sorted({p['material'] for p in g.j['meshes'][g.mesh_index('Face.baked')]['primitives']
                  if 'FaceEyeline' in g.j['materials'][p['material']]['name']})
    def fn(im):
        im = im.convert('RGBA'); a = np.asarray(im).astype(float)
        al = Image.fromarray(a[..., 3].astype(np.uint8))
        for _ in range(thicken): al = al.filter(ImageFilter.MaxFilter(3))
        A = np.maximum(np.asarray(al).astype(float) * 0.9, a[..., 3])
        if wing:                                   # smear the outer thirds of the texture sideways (the liner tails)
            W = A.shape[1]; out = A.copy()
            for k in range(1, 4 * wing + 1):
                sh = np.roll(A, k, axis=1); sh[:, :W // 2] = 0
                sh2 = np.roll(A, -k, axis=1); sh2[:, W // 2:] = 0
                out = np.maximum(out, np.maximum(sh, sh2) * (1 - k / (4 * wing + 2)))
            A = out
        rgb = a[..., :3]
        return Image.fromarray(np.concatenate([rgb, A[..., None]], -1).astype(np.uint8), 'RGBA')
    for mi in mis:
        if thicken or wing: ops.recolor_texture_of(g, mi, '_MainTex', fn)
        if color: ops.set_mtoon(g, mi, color=color, shade=color)


def apply(g, R, log=print):
    """sculpt geometry + morphs, then textures. R: the idol's face recipe."""
    f = Face(g)
    f.apply(R, log)
    if R.get('skin_gain'): f.skin_tone(R['skin_gain'], R.get('skin_sat', 1.0))
    if R.get('lip'): f.lip_tint(*R['lip'])
    if R.get('liner'): eyeliner(g, **R['liner'])
    if R.get('makeup'): f.eye_makeup(**R['makeup'])
    return f
