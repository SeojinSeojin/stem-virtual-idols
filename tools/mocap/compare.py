#!/usr/bin/env python3
"""reference | raw | repaired side-by-side review video:  scripts/mocap.sh compare NAME VIDEO [--az 90]"""
import argparse, json, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
a = argparse.ArgumentParser()
a.add_argument('name'); a.add_argument('video'); a.add_argument('--az', type=float, default=0); a.add_argument('--h', type=int, default=960)
a.add_argument('--jobs', type=int, default=4)
a = a.parse_args()
d = ROOT / 'output' / 'mocap' / a.name
c = json.loads((d / f'{a.name}.json').read_text())
h, w = a.h // 2 * 2, a.h * 3 // 8 * 2      # even sizes, as yuv420p needs
tag = f'_az{a.az:g}' if a.az else ''
av = d / f'avatars{tag}.mp4'
# independent time segments in parallel (rendering is CPU/readback bound); each warms its springs up for one second first
n = max(1, min(a.jobs, c['frames'] // 60))
cuts = [round(c['frames'] * i / n) / c['fps'] for i in range(n + 1)]
seg = [d / f'.avatars{tag}.{i}.mp4' for i in range(n)]
ps = [subprocess.Popen(['node', str(ROOT / 'scripts/mocap_render.mjs'), '--clips', f"{d / (a.name + '.raw.json')},{d / (a.name + '.json')}", '--out', str(f), '--w', str(w), '--h', str(h),
                        '--az', str(a.az), '--start', str(cuts[i]), '--end', str(cuts[i + 1]), '--review']) for i, f in enumerate(seg)]
if any([p.wait() for p in ps]):
    sys.exit('rendering failed')
lst = d / f'.avatars{tag}.txt'
lst.write_text(''.join(f"file '{f.name}'\n" for f in seg))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', str(av)], check=True)
for f in seg + [lst]:
    f.unlink()
font = ROOT / 'assets/fonts/Pretendard-SemiBold.otf'
lab = lambda t, x: f"drawtext=fontfile={font}:text='{t}':x={x}+20:y=18:fontsize={h // 30}:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=8"
gate = ('PASS' if c['qa']['passed'] else 'GATE FAILED') + (', CHECK SKIRT' if c['qa'].get('review') else '')
s = c['source']
flt = (f"[0:v]fps={c['fps']},scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:color=0x20242e,setsar=1[r];[1:v]setsar=1[v];[r][v]hstack=2,"
       + ','.join([lab('Reference', 0), lab('Raw extracted', w), lab(f'Repaired ({gate})', 2 * w)]) + ',format=yuv420p[o]')
out = d / f'compare{tag}.mp4'
sys.exit(subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(s['start']), '-t', str(c['duration']), '-i', a.video, '-i', str(av), '-filter_complex', flt, '-map', '[o]', '-an',
                         '-c:v', 'libx264', '-crf', '18', '-preset', 'fast', '-movflags', '+faststart', str(out)]).returncode or print('wrote', out))
