"""Minimal GLB / VRM 0.x reader-writer with numpy accessors (no third-party deps beyond numpy + Pillow).

Used by tools/idolforge to customize VRoid sample avatars: recolor textures, remove/add mesh primitives,
add skinned garments, transplant hair. Writes a single-buffer GLB with every bufferView repacked.
"""
import json, struct, io, copy
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
CT_INV = {np.dtype(v).name: k for k, v in CT.items()}


class GLB:
    def __init__(self, path):
        b = open(path, 'rb').read()
        assert b[:4] == b'glTF'
        off = 12
        self.json, self.bin = None, b''
        while off < len(b):
            ln, typ = struct.unpack('<II', b[off:off + 8])
            chunk = b[off + 8:off + 8 + ln]
            if typ == 0x4E4F534A: self.json = json.loads(chunk)
            elif typ == 0x004E4942: self.bin = chunk
            off += 8 + ln
        self.j = self.json
        # materialize every bufferView as its own bytes blob, so we can append / replace freely
        self.views = []
        for bv in self.j['bufferViews']:
            o = bv.get('byteOffset', 0)
            self.views.append(bytearray(self.bin[o:o + bv['byteLength']]))

    # ---------- accessors ----------
    def acc(self, i):
        a = self.j['accessors'][i]
        dt = CT[a['componentType']]; n = NC[a['type']]
        if 'bufferView' not in a:
            arr = np.zeros((a['count'], n), dt)
        else:
            bv = self.j['bufferViews'][a['bufferView']]
            raw = self.views[a['bufferView']]
            stride = bv.get('byteStride', 0)
            isz = np.dtype(dt).itemsize * n
            o = a.get('byteOffset', 0)
            if stride and stride != isz:
                arr = np.stack([np.frombuffer(raw, dt, n, o + k * stride) for k in range(a['count'])])
            else:
                arr = np.frombuffer(bytes(raw[o:o + a['count'] * isz]), dt).reshape(a['count'], n).copy()
        if 'sparse' in a:
            s = a['sparse']
            idx = np.frombuffer(self.views[s['indices']['bufferView']], CT[s['indices']['componentType']], s['count'], s['indices'].get('byteOffset', 0))
            val = np.frombuffer(self.views[s['values']['bufferView']], dt, s['count'] * n, s['values'].get('byteOffset', 0)).reshape(-1, n)
            arr = arr.copy(); arr[idx] = val
        return arr if n > 1 else arr[:, 0]

    def add_view(self, data, target=None):
        self.views.append(bytearray(data))
        bv = {'buffer': 0, 'byteLength': len(data)}
        if target: bv['target'] = target
        self.j['bufferViews'].append(bv)
        return len(self.j['bufferViews']) - 1

    def add_acc(self, arr, typ=None, target=None, minmax=False):
        arr = np.ascontiguousarray(arr)
        if typ is None: typ = 'SCALAR' if arr.ndim == 1 else {2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}[arr.shape[1]]
        bvi = self.add_view(arr.tobytes(), target)
        a = {'bufferView': bvi, 'componentType': CT_INV[arr.dtype.name], 'count': int(arr.shape[0]), 'type': typ}
        if minmax:
            a['min'] = np.atleast_1d(arr.min(0)).astype(float).tolist(); a['max'] = np.atleast_1d(arr.max(0)).astype(float).tolist()
        self.j['accessors'].append(a)
        return len(self.j['accessors']) - 1

    def set_acc(self, i, arr):
        """replace accessor data in place (new bufferView)"""
        arr = np.ascontiguousarray(arr)
        a = self.j['accessors'][i]
        tgt = self.j['bufferViews'][a['bufferView']].get('target') if 'bufferView' in a else None
        a['bufferView'] = self.add_view(arr.tobytes(), tgt); a['byteOffset'] = 0; a.pop('sparse', None)
        a['count'] = int(arr.shape[0])
        if 'min' in a:
            a['min'] = np.atleast_1d(arr.min(0)).astype(float).tolist(); a['max'] = np.atleast_1d(arr.max(0)).astype(float).tolist()

    # ---------- images ----------
    def image_bytes(self, i):
        return bytes(self.views[self.j['images'][i]['bufferView']])

    def image(self, i):
        from PIL import Image
        return Image.open(io.BytesIO(self.image_bytes(i))).convert('RGBA')

    def set_image(self, i, pil):
        buf = io.BytesIO(); pil.save(buf, 'PNG', optimize=False)
        self.j['images'][i]['bufferView'] = self.add_view(buf.getvalue())
        self.j['images'][i]['mimeType'] = 'image/png'

    def add_image(self, pil, name):
        buf = io.BytesIO(); pil.save(buf, 'PNG')
        self.j['images'].append({'name': name, 'bufferView': self.add_view(buf.getvalue()), 'mimeType': 'image/png'})
        ii = len(self.j['images']) - 1
        self.j['textures'].append({'sampler': 0, 'source': ii})
        return len(self.j['textures']) - 1

    def tex_image(self, tex_index):
        return self.j['textures'][tex_index]['source']

    # ---------- helpers ----------
    def node_index(self, name):
        for i, n in enumerate(self.j['nodes']):
            if n.get('name') == name: return i
        return None

    def mesh_index(self, name):
        for i, m in enumerate(self.j['meshes']):
            if m['name'] == name: return i

    def mat_index(self, name):
        for i, m in enumerate(self.j['materials']):
            if m['name'] == name: return i

    def vrm_mat(self, name):
        for m in self.j['extensions']['VRM']['materialProperties']:
            if m['name'] == name: return m

    def world_matrices(self):
        """rest-pose world matrix of every node"""
        N = len(self.j['nodes']); W = [None] * N
        parent = [-1] * N
        for i, n in enumerate(self.j['nodes']):
            for c in n.get('children', []): parent[c] = i
        def local(n):
            if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
            t = np.array(n.get('translation', [0, 0, 0]), float)
            q = n.get('rotation', [0, 0, 0, 1]); s = np.array(n.get('scale', [1, 1, 1]), float)
            x, y, z, w = q
            R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                          [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                          [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t
            return M
        def get(i):
            if W[i] is None:
                L = local(self.j['nodes'][i])
                W[i] = L if parent[i] < 0 else get(parent[i]) @ L
            return W[i]
        for i in range(N): get(i)
        self.parent = parent
        return W

    def save(self, path):
        # repack only referenced bufferViews
        j = self.j
        used = set()
        for a in j['accessors']:
            if 'bufferView' in a: used.add(a['bufferView'])
            if 'sparse' in a: used |= {a['sparse']['indices']['bufferView'], a['sparse']['values']['bufferView']}
        for im in j.get('images', []):
            if 'bufferView' in im: used.add(im['bufferView'])
        order = sorted(used); remap = {o: k for k, o in enumerate(order)}
        out = bytearray(); bvs = []
        for o in order:
            bv = dict(j['bufferViews'][o]); data = self.views[o]
            while len(out) % 4: out.append(0)
            bv['byteOffset'] = len(out); bv['byteLength'] = len(data); bv['buffer'] = 0
            out += data; bvs.append(bv)
        while len(out) % 4: out.append(0)
        jj = copy.deepcopy(j)
        jj['bufferViews'] = bvs
        for a in jj['accessors']:
            if 'bufferView' in a: a['bufferView'] = remap[a['bufferView']]
            if 'sparse' in a:
                a['sparse']['indices']['bufferView'] = remap[a['sparse']['indices']['bufferView']]
                a['sparse']['values']['bufferView'] = remap[a['sparse']['values']['bufferView']]
        for im in jj.get('images', []):
            if 'bufferView' in im: im['bufferView'] = remap[im['bufferView']]
        jj['buffers'] = [{'byteLength': len(out)}]
        js = json.dumps(jj, ensure_ascii=False, separators=(',', ':')).encode('utf8')
        while len(js) % 4: js += b' '
        total = 12 + 8 + len(js) + 8 + len(out)
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, total))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            f.write(struct.pack('<II', len(out), 0x004E4942)); f.write(out)


def prim_geometry(g, prim):
    """positions, normals, uvs, joints, weights, indices of a primitive (numpy)"""
    at = prim['attributes']
    P = g.acc(at['POSITION']).astype(np.float64)
    N = g.acc(at['NORMAL']).astype(np.float64) if 'NORMAL' in at else None
    UV = g.acc(at['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in at else None
    J = g.acc(at['JOINTS_0']).astype(np.int64) if 'JOINTS_0' in at else None
    Wt = g.acc(at['WEIGHTS_0']).astype(np.float64) if 'WEIGHTS_0' in at else None
    I = g.acc(prim['indices']).astype(np.int64).reshape(-1, 3)
    return P, N, UV, J, Wt, I
