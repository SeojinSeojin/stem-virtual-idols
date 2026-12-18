"""One private pilot. Transfer the selected VRoid suit onto the approved YUL rig."""
import csv
import hashlib
import json
from pathlib import Path

import numpy as np
from scipy.interpolate import RBFInterpolator
from glb import GLB
import ops

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / '.tools/vroid/pilot'
STEM = 'soft_yul_a'
BASE = ROOT / 'assets/characters/yul/model.vrm'
SOURCE = ROOT / f'.tools/vroid/review/{STEM}.vrm'


def fit():
    with (ROOT / 'docs/WARDROBE_V2_PRESETS.tsv').open() as f:
        entry = next(r for r in csv.DictReader(f, delimiter='\t') if r['stem'] == STEM)
    for path, digest in [(BASE, 'a3536b3a7342b06fb4b633dfba4088cec15294f3d92a9612c283313409c8bae4'),
                         (SOURCE, entry['local_vrm_sha256'])]:
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f'Input changed, check fit before using: {path}')
    dst, src = GLB(BASE), GLB(SOURCE)
    body = dst.j['meshes'][dst.mesh_index('Body.baked')]
    # Retain the member's skin and head. Mask only triangles covered by this suit.
    skin = [p for p in body['primitives'] if '_SKIN' in dst.j['materials'][p['material']]['name']]
    assert len(skin) == 4
    body['primitives'] = []
    for p in skin:
        xyz = dst.acc(p['attributes']['POSITION'])
        faces = dst.acc(p['indices']).reshape(-1, 3)
        points = xyz[faces]
        keep = (points[:, :, 1].max(1) > 1.514) | (abs(points[:, :, 0]).max(1) > .61)
        if keep.any():
            p['indices'] = dst.add_acc(faces[keep].ravel(), target=34963)
            body['primitives'].append(p)

    # Interpolate small differences in T-pose joint positions, ignoring the
    # two rigs' different intermediate spine divisions.
    anchors = ['C_Hips', 'C_UpperChest', 'C_Neck', 'C_Head']
    anchors += [side + '_' + joint for side in ('L','R') for joint in
                ('UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot','ToeBase')]

    def landmarks(g):
        world = g.world_matrices()
        return np.stack([world[g.node_index('J_Bip_' + name)][:3, 3] for name in anchors])

    x, y = landmarks(src), landmarks(dst)
    delta = RBFInterpolator(x, y - x, kernel='thin_plate_spline')

    def mapping(points, normals):
        if not len(points):
            return points, normals
        fitted = points + delta(points)
        # Ease the existing collar forward at the two neck contact points.
        radius = ((np.abs(fitted[:, 0]) - .02) / .029) ** 2
        radius += ((fitted[:, 1] - 1.525) / .037) ** 2
        radius += ((fitted[:, 2] + .034) / .032) ** 2
        fitted[:, 2] -= .009 * np.exp(-radius)
        # Add a few millimetres of clearance around both wrists.
        cuff = np.clip((np.abs(fitted[:, 0]) - .54) / .08, 0, 1)
        fitted[:, 1:] += (fitted[:, 1:] - [1.436, -.027]) * (.15 * cuff[:, None])
        return fitted, normals

    # Bind the donor's secondary chest influences to the existing chest.
    for node in src.j['nodes']:
        if '_Bust' in node.get('name', ''):
            node['name'] = 'J_Bip_C_UpperChest'
    mesh = 'Body (merged).baked'
    pieces = src.j['meshes'][src.mesh_index(mesh)]['primitives']
    ids = [i for i,p in enumerate(pieces) if '_CLOTH' in src.j['materials'][p['material']]['name']]
    # Studio exports may order primitives differently (2026-12-17: [1,3,4,5,6];
    # 2026-12-18 re-export: [1,2,3,5,6]). Check the five suit layers by name.
    names = sorted(src.j['materials'][pieces[i]['material']]['name'].split(' ')[0] for i in ids)
    assert names == ['N00_001_02_Bottoms_01_CLOTH', 'N00_007_01_Tops_01_CLOTH_01', 'N00_007_01_Tops_01_CLOTH_02',
                     'N00_007_01_Tops_01_CLOTH_03', 'N00_008_01_Shoes_01_CLOTH'], names
    ops.transplant(dst, src, mesh, ids, mapping, 'YUL_Soft_A', prefix='Suit_')
    OUT.mkdir(exist_ok=True)
    path = OUT / 'pilot.vrm'
    dst.save(path)
    original, result = GLB(BASE), GLB(path)
    assert original.j['nodes'] == result.j['nodes'][:len(original.j['nodes'])]
    for i, m in enumerate(original.j['meshes']):
        if m['name'] != 'Body.baked':
            assert m == result.j['meshes'][i]
    for i in range(len(original.j['accessors'])):
        assert np.array_equal(original.acc(i), result.acc(i))
    for i in range(len(original.j['images'])):
        assert original.image_bytes(i) == result.image_bytes(i)
    print('Verified original rig, face, hair, accessors and textures', path)
    shots = []
    for name, pose, yaw, target in [('front','stand',-8,'full'), ('side','stand',72,'full'),
                                    ('bust','stand',12,'bust'), ('wave','wave',-58,'full'),
                                    ('reach','reachL',10,'full'), ('sit','sit',35,'full')]:
        shots.append(dict(name=name, w=2160, h=3840, bg='#f0eef4',
                          chars=[dict(url='/.tools/vroid/pilot/pilot.vrm', pose=pose)],
                          cam=dict(target=target, yaw=yaw, pitch=7, zoom=1.12 if pose in ('reachL','wave') else (1 if target=='full' else 1.25))))
    shots[-1]['chars'][0]['y'] = -0.38
    shots[-1]['seats'] = [[0, 0, 0.545]]
    shots[-1]['cam'].update(target='at', at=[0, 0.71, 0], dist=3.35)
    (OUT / 'shots.json').write_text(json.dumps(shots, indent=2))


if __name__ == '__main__':
    fit()
