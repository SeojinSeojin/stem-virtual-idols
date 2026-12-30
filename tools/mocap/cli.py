#!/usr/bin/env python3
"""Offline video -> VRM motion clip. See docs/MOTION_CAPTURE.md.

  scripts/mocap.sh solve VIDEO --name NAME [--character haeon] [--device auto|gpu|cpu] [--start S --end S]
Outputs (output/mocap/NAME/): NAME.raw.json, NAME.json (repaired clip), report.json. Exit code 3 = quality gate failed.
"""
import argparse, json, sys, time
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
from rig import Rig, ROOT
from mathx import R
import extract as X, solve as S, repair as RP, validate as V

CODE = '1'


def to_clip(loc, hips, rig, info, contact, conf, expr, **extra):
    rot = {}
    for b in rig.bones:
        if b in loc:
            q = V.continuous(R.from_matrix(np.broadcast_to(loc[b], (len(hips), 3, 3))).as_quat())
            rot[b] = np.round(q, 5).reshape(-1).tolist()
    t = np.round(np.arange(len(hips)) / info['fps'], 5)
    return dict(format='stem-motion-clip', version=1, convention='VRM1 normalized local quaternions xyzw; hips = position in metres, +z towards the reference camera',
                fps=round(info['fps'], 5), frames=len(hips), duration=float(t[-1] + 1 / info['fps']), timestamps=t.tolist(), rotations=rot, hips=np.round(hips, 5).reshape(-1).tolist(),
                expressions={k: np.round(v, 3).tolist() for k, v in expr.items()}, contacts=dict(left=contact[:, 0].astype(int).tolist(), right=contact[:, 1].astype(int).tolist()),
                confidence={k: np.round(np.clip(v, 0, 1), 3).tolist() for k, v in conf.items()}, **extra)


def device(want, log=print):
    """GPU only when a real NVIDIA device answers; the delegate is then verified by using it"""
    if want == 'cpu':
        return 'cpu'
    import subprocess
    try:
        ok = subprocess.run(['nvidia-smi', '-L'], capture_output=True, timeout=20).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        ok = False
    if ok:
        return 'gpu'
    if want == 'gpu':
        raise SystemExit('--device gpu: no usable NVIDIA GPU (nvidia-smi failed)')
    log('no usable GPU: running on the CPU')
    return 'cpu'


class GpuWatch:
    """samples this process's own GPU memory and the device utilization, so "ran on GPU" is measured, not assumed"""

    def __enter__(self):
        import os, subprocess, threading
        self.mem, self.util, self.stop = [], [], False

        def run():
            pid = str(os.getpid())
            while not self.stop:
                try:
                    u = subprocess.run(['nvidia-smi', '--query-gpu=utilization.gpu,memory.used', '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=5).stdout.split('\n')[0]
                    a, b = u.split(',')
                    self.util.append(int(a)); self.mem.append(int(b))
                except Exception:
                    pass
                time.sleep(0.25)
        self.t = threading.Thread(target=run, daemon=True)
        self.t.start()
        time.sleep(0.4)
        return self

    def __exit__(self, *a):
        self.stop = True
        self.t.join(6)

    def summary(self):
        if not self.util:
            return None
        return dict(peak_util_pct=max(self.util), mean_util_pct=round(float(np.mean(self.util)), 1), device_mem_before_mb=self.mem[0], device_mem_peak_mb=max(self.mem), job_mem_mb=max(self.mem) - self.mem[0])


def solve(a):
    t0 = time.time()
    out = Path(a.out or ROOT / 'output' / 'mocap' / a.name)
    out.mkdir(parents=True, exist_ok=True)
    work = ROOT / 'work' / 'mocap'
    cast = json.loads((ROOT / 'assets' / 'cast.json').read_text())['members']
    if a.character not in cast:
        raise SystemExit(f'unknown character {a.character}')
    outfit = a.outfit or cast[a.character].get('new_work_outfit')      # a retired default costume is never picked silently
    vrm = cast[a.character]['outfits'][outfit] if outfit else cast[a.character]['vrm']
    dev = device(a.device)
    watch = None
    if dev == 'gpu':
        with GpuWatch() as watch:
            d, info = X.extract(a.video, work, a.start, a.end, dev, a.body, a.stop_after)
    else:
        d, info = X.extract(a.video, work, a.start, a.end, dev, a.body, a.stop_after)
    t1 = time.time()
    rig = Rig(ROOT / vrm)
    f = a.focal * max(info['width'], info['height'])
    fps = info['fps']
    raw_loc, raw_hips = S.raw_motion(d, rig, info['width'], info['height'], f)
    loc, hips, con, conf, expr, stats = RP.repair(d, rig, fps, info['width'], info['height'], f)
    raw_m, m = V.measure(raw_loc, raw_hips, rig, fps, con), V.measure(loc, hips, rig, fps, con)
    raw_m['deviation_from_landmarks_deg'], m['deviation_from_landmarks_deg'] = V.fidelity(raw_loc, raw_hips, rig, d), V.fidelity(loc, hips, rig, d, stats['gravity'])
    for q in (raw_m, m):
        q['misread_frames_pct'] = q['deviation_from_landmarks_deg'].pop('misread_frames_pct')
        q['low_confidence_span_s'], q['low_confidence_spans'] = V.low_confidence(d, fps)
    V.gate(raw_m, conf['body'])
    fails = V.gate(m, conf['body'])
    cam = V.camera_report(d['cam'], fps)
    if cam['cuts']:
        fails.append(f"camera cuts at {cam['cuts']} s: solve each shot separately with --start/--end")
    if cam['pan_pct_per_s'] > V.LIM['camera_pan_pct_per_s'] or cam['zoom_total_pct'] > V.LIM['camera_zoom_pct']:
        fails.append(f'camera is moving ({cam}): only fixed cameras are supported (Phase 4)')
    review = [x for x in [V.skirt_review(loc, hips, rig, fps)] if x]
    m['recovered_landmark_pct'] = round(100 * float((d['vis'][:, 11:] < 0.3).mean()), 1)
    src = dict(file=info['file'], sha256=info['sha256'], width=info['width'], height=info['height'], fps=fps, start=info['start'], license=a.license, url=a.url, author=a.author)
    pipe = dict(code=CODE, extract_version=X.VERSION, body_model=info['body_model'], models={k: v['sha256'][:12] for k, v in X.MODELS.items()}, focal_factor=a.focal, repair=stats, camera=cam)
    common = dict(name=a.name, source=src, character=a.character, vrm=vrm, proportions=dict(hips_height=round(rig.hips_h, 5), leg=round(rig.leg, 5)), pipeline=pipe)
    (out / f'{a.name}.json').write_text(json.dumps(to_clip(loc, hips, rig, info, con, conf, expr, kind='repaired', qa=dict(passed=not fails, failed=fails, review=review, metrics=m), **common)))
    (out / f'{a.name}.raw.json').write_text(json.dumps(to_clip(raw_loc, raw_hips, rig, info, con, conf, {}, kind='raw', qa=dict(passed=False, failed=['raw clip: never gated'], metrics=raw_m), **common)))
    rep = dict(name=a.name, character=a.character, passed=not fails, failed=fails, review=review, raw=raw_m, repaired=m, repair=stats,
               timing=dict(extract_device=info['extract_device'], extract_s=info['extract_seconds'], extract_fps=round(info['extract_frames'] / max(info['extract_seconds'], 1e-6), 1),
                           solve_repair_validate_s=round(time.time() - t1, 2), total_s_this_run=round(time.time() - t0, 2)), gpu=watch.summary() if watch else None)
    prev = out / 'report.json'
    if prev.exists() and info['extract_frames'] and watch and t1 - t0 < 3:      # landmarks came from the cache: keep the measured GPU figures
        rep['gpu'] = json.loads(prev.read_text()).get('gpu')
    prev.write_text(json.dumps(rep, indent=1))
    keys = ['limit_violation_frames_pct', 'hyperextension_frames', 'elbow_behind_frames', 'pops', 'jitter_m_s2', 'foot_slide_cm_s', 'ground_penetration_cm', 'collision_frames_pct', 'collision_max_cm']
    print(f'{a.name}: {len(hips)} frames  ' + ('PASS' if not fails else 'FAIL ' + '; '.join(fails)))
    for x in review:
        print(f"  REVIEW {x['check']}: thigh up to {x['max_thigh_deg']} deg, inspect {x['spans_s']} s at 1:1")
    for k in keys:
        print(f'  {k:32s} raw {raw_m[k]:>9}   repaired {m[k]:>9}')
    print('  deviation', raw_m['deviation_from_landmarks_deg'], m['deviation_from_landmarks_deg'], m['limit_violations_by_joint'], m['collision_pairs'], m['jitter_worst'], m['pops_at'], 'misread', m['misread_frames_pct'], 'lowconf', m['low_confidence_spans'], cam, stats, rep['timing'], rep['gpu'])
    return 0 if not fails else 3


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('solve')
    s.add_argument('video')
    s.add_argument('--name', required=True)
    s.add_argument('--character', default='haeon')
    s.add_argument('--outfit')
    s.add_argument('--device', default='auto', choices=['auto', 'gpu', 'cpu'])
    s.add_argument('--start', type=float, default=0.0)
    s.add_argument('--end', type=float)
    s.add_argument('--body', default='pose_landmarker_heavy', choices=['pose_landmarker_heavy', 'pose_landmarker_full'])
    s.add_argument('--focal', type=float, default=1.0, help='focal length / longer image side (phones ~0.8, tele shots 2+)')
    s.add_argument('--license', default='', help='licence of the reference video (stored in the clip)')
    s.add_argument('--url', default='')
    s.add_argument('--author', default='')
    s.add_argument('--out')
    s.add_argument('--stop-after', type=int, help=argparse.SUPPRESS)
    g = sub.add_parser('group', help='several people on one floor')
    g.add_argument('video')
    g.add_argument('--name', required=True)
    g.add_argument('--people', type=int, required=True)
    g.add_argument('--cast', required=True, help='members, left to right at the start')
    g.add_argument('--start', type=float, default=0.0)
    g.add_argument('--outfit', default='basic', help='outfit of every member that has it; basic = T-shirt, trousers, sneakers; or per member: bomi=KEY,haeon=KEY')
    g.add_argument('--end', type=float, required=True)
    g.add_argument('--no-stabilise', action='store_true', help='the camera stands on a tripod')
    g.add_argument('--calibrate', help='S:E[,S:E] other moments of the same locked-off video where they stand straight: used only to find the floor')
    for k in ('license', 'url', 'author'):
        g.add_argument('--' + k, default='')
    g.add_argument('--out')
    a = ap.parse_args()
    if not Path(a.video).is_file():
        raise SystemExit(f'no such file: {a.video}')
    if a.cmd == 'group':
        import group
        sys.exit(group.run(a, CODE, to_clip))
    sys.exit(solve(a))


if __name__ == '__main__':
    main()
