#!/usr/bin/env python3
"""Shot lists for scripts/character_preview.mjs.  shots.py <set> <out.json> [vrm_dir] [ids]
ids: comma-separated member ids (default seol,bomi), e.g. haeon,yul"""
import json, sys
SET, OUT = sys.argv[1], sys.argv[2]
D = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3] else '/assets/characters'
ids = sys.argv[4].split(',') if len(sys.argv) > 4 else ['seol', 'bomi']
u = lambda i: f'{D}/{i}/model.vrm'
shots = []
if SET == 'quick':
    for i in ids:
        for yaw in [0, 35, 90, 180]:
            shots.append({'name': f'{i}_head_{yaw}', 'chars': [{'url': u(i)}], 'cam': {'target': 'face', 'yaw': yaw, 'zoom': 1.5}, 'w': 360, 'h': 360})
        for yaw in [0, 90, 180]:
            shots.append({'name': f'{i}_full_{yaw}', 'chars': [{'url': u(i)}], 'cam': {'target': 'full', 'yaw': yaw, 'zoom': 0.62}, 'w': 360, 'h': 540})
FACESET = [('neutral', {}), ('soft_smile', {'face': 'soft'}), ('bright_smile', {'face': 'smile'}), ('laugh', {'face': 'laugh'}),
           ('determined', {'face': 'determined'}), ('surprised', {'face': 'surprised'}), ('thoughtful', {'face': 'thoughtful'}),
           ('embarrassed_recovery', {'face': 'flustered'}), ('shy_smile', {'face': 'shy'}), ('playful_wink_safe', {'face': 'playful'}),
           ('blink', {'expr': {'blink': 1}}), ('blink_while_smiling', {'face': 'smile', 'expr': {'blink': 1}}),
           ('wink_request_left', {'expr': {'blinkLeft': 1}}), ('singing_aa', {'face': 'soft', 'expr': {'aa': 0.7}})]
if SET == 'faces':
    for i in ids:
        for nm, c in FACESET:
            shots.append({'name': f'{i}_face_{nm}', 'chars': [{'url': u(i), **c}], 'cam': {'target': 'face', 'yaw': 8, 'zoom': 0.85}, 'w': 420, 'h': 420})
if SET == 'poses':
    for i in ids:
        for pose in ['step', 'kick', 'squat']:
            for yaw, pitch in [(20, 2), (110, 2), (200, 2), (0, -9)]:
                shots.append({'name': f'{i}_{pose}_{yaw}_{pitch}', 'chars': [{'url': u(i), 'pose': pose}], 'cam': {'target': 'full', 'yaw': yaw, 'pitch': pitch, 'zoom': 0.62}, 'w': 320, 'h': 480})
if SET == 'previews':
    bg = '#ece9f2'
    for i in ids:
        for nm, yaw, tgt, z, face in [('front', 0, 'bust', 1.0, 'soft'), ('three_quarter', 35, 'bust', 1.0, 'soft'), ('side', 90, 'bust', 1.0, None),
                                      ('back', 180, 'bust', 1.0, None), ('closeup', 12, 'face', 0.9, 'smile')]:
            c = {'url': u(i)}
            if face: c['face'] = face
            shots.append({'name': f'{i}_{nm}', 'bg': bg, 'chars': [c], 'cam': {'target': tgt, 'yaw': yaw, 'zoom': z}, 'w': 1000, 'h': 1000})
        for nm, yaw in [('full_front', 0), ('full_three_quarter', 35), ('full_side', 90), ('full_back', 180)]:
            shots.append({'name': f'{i}_{nm}', 'bg': bg, 'chars': [{'url': u(i), 'face': 'soft'}], 'cam': {'target': 'full', 'yaw': yaw, 'zoom': 0.72}, 'w': 800, 'h': 1200})
        shots.append({'name': f'{i}_full_dance', 'bg': bg, 'chars': [{'url': u(i), 'pose': 'step', 'face': 'smile'}], 'cam': {'target': 'full', 'yaw': 25, 'zoom': 0.8}, 'w': 800, 'h': 1200})
    shots.append({'name': 'pair_full', 'bg': bg, 'chars': [{'url': u('seol'), 'x': 0.38, 'yaw': -8, 'face': 'cool'}, {'url': u('bomi'), 'x': -0.38, 'yaw': 8, 'face': 'smile'}],
                  'cam': {'target': 'pair', 'yaw': 0, 'zoom': 0.62}, 'w': 1600, 'h': 1200})
    shots.append({'name': 'pair_bust', 'bg': bg, 'chars': [{'url': u('seol'), 'x': 0.27, 'yaw': -12, 'face': 'soft'}, {'url': u('bomi'), 'x': -0.27, 'yaw': 12, 'face': 'smile'}],
                  'cam': {'target': 'bust', 'yaw': 0, 'zoom': 1.25}, 'w': 1600, 'h': 1000})
    shots.append({'name': 'pair_three_quarter', 'bg': bg, 'chars': [{'url': u('seol'), 'x': 0.4, 'yaw': 25, 'pose': 'wave', 'face': 'smile'}, {'url': u('bomi'), 'x': -0.4, 'yaw': 25, 'pose': 'step', 'face': 'excited'}],
                  'cam': {'target': 'pair', 'yaw': 30, 'zoom': 0.62}, 'w': 1600, 'h': 1200})
json.dump(shots, open(OUT, 'w'), indent=0)
