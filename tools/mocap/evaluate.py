#!/usr/bin/env python3
"""Evaluation table from output/mocap/*/report.json, and joint error against filmed authored choreography.
  scripts/mocap.sh evaluate [NAME ...] [--truth NAME=joints.json]     (joints from mocap_render.mjs --choreo ... --joints)"""
import argparse, json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
from rig import Rig, ROOT
from mathx import R

O = ROOT / 'output' / 'mocap'


def clip_fk(c, rig):
    n = c['frames']
    loc = {b: R.from_quat(np.array(q).reshape(n, 4)).as_matrix() for b, q in c['rotations'].items()}
    return rig.fk(loc, np.array(c['hips']).reshape(n, 3))


def truth_error(name, path):
    t = json.loads(Path(path).read_text())['frames']
    out = {}
    for kind, f in (('raw', f'{name}.raw.json'), ('repaired', f'{name}.json')):
        c = json.loads((O / name / f).read_text())
        rig = Rig(ROOT / c['vrm'])
        _, P = clip_fk(c, rig)
        n = min(len(t), len(P))
        e = {}
        for b in [x for x in t[0][0] if x != 'hips']:
            g = np.array([t[k][0][b] for k in range(n)]) - np.array([t[k][0]['hips'] for k in range(n)])
            e[b] = 100 * np.linalg.norm(P[:n, rig.idx[b]] - P[:n, 0] - g, axis=1)
        hip = 100 * np.abs(P[:n, 0, 1] - np.array([t[k][0]['hips'][1] for k in range(n)]))
        grp = lambda *k: round(float(np.mean([e[b].mean() for b in e if any(x in b for x in k)])), 1)
        out[kind] = dict(mean_cm=round(float(np.mean([v.mean() for v in e.values()])), 1), hands_cm=grp('Hand'), elbows_cm=grp('LowerArm'), knees_cm=grp('LowerLeg'), feet_cm=grp('Foot'), head_cm=grp('head'), hips_height_cm=round(float(hip.mean()), 1))
    return out


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('names', nargs='*')
    a.add_argument('--truth', action='append', default=[])
    a = a.parse_args()
    rows = [('limit violations (% frames)', 'limit_violation_frames_pct'), ('elbow/knee bent the wrong way (frames)', 'hyperextension_frames'), ('elbow behind torso (frames)', 'elbow_behind_frames'),
            ('one-frame pops', 'pops'), ('jitter > 7 Hz (m/s2)', 'jitter_m_s2'), ('planted-foot slide (cm/s)', 'foot_slide_cm_s'), ('ground penetration (cm)', 'ground_penetration_cm'),
            ('self-collision (% frames)', 'collision_frames_pct'), ('self-collision (max cm)', 'collision_max_cm'), ('standing off balance (cm)', 'off_balance_cm'), ('misread (% frames)', 'misread_frames_pct')]
    names = a.names or sorted(p.parent.name for p in O.glob('*/report.json'))
    reps = {n: json.loads((O / n / 'report.json').read_text()) for n in names}
    print('| raw -> repaired | ' + ' | '.join(names) + ' |\n|---' * 1 + '|---' * len(names) + '|')
    for t, k in rows:
        print(f'| {t} | ' + ' | '.join(f"{r['raw'][k]:g} -> {r['repaired'][k]:g}" for r in reps.values()) + ' |')
    print('| gate | ' + ' | '.join('PASS' if r['passed'] else 'FAIL: ' + '; '.join(r['failed']) for r in reps.values()) + ' |')
    print('| inspect by eye | ' + ' | '.join('; '.join(f"{x['check']} at {x['spans_s']} s" for x in r.get('review') or []) or '-' for r in reps.values()) + ' |')
    print('| extraction (s, device) | ' + ' | '.join(f"{r['timing']['extract_s']} {r['timing']['extract_device']}" for r in reps.values()) + ' |')
    print('| solve + repair + validate (s) | ' + ' | '.join(str(r['timing']['solve_repair_validate_s']) for r in reps.values()) + ' |')
    print('| peak GPU memory, whole device (MB) | ' + ' | '.join(str((r['gpu'] or {}).get('device_mem_peak_mb', '-')) for r in reps.values()) + ' |')
    for x in a.truth:
        n, p = x.split('=')
        for k, v in truth_error(n, p).items():
            print(f'truth {n} {k}: {v}')
