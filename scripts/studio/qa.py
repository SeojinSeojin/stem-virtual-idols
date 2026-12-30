#!/usr/bin/env python3
"""Checks finished studio videos on the CPU and makes contact sheets for people (docs/STUDIO.md, "Video QA").
  qa.py [id ...] [--jobs 4]     -> output/studio/qa/report.md, report.json, sheets/<id>.jpg
Automatic: file format, size, length, black or blank pictures, frozen pictures, sound present, silence, clipping, loudness, near-duplicate
videos, and the text-layout results of `studio.sh audit`. NOT automatic: whether pictures look right (faces, hands, clothes, crops), whether
jokes work, whether timing feels natural. Those are listed as "needs a person" until someone writes them into studio/reviews.yaml."""
import os, sys, json, re, subprocess, pathlib
from concurrent.futures import ThreadPoolExecutor
import yaml
from PIL import Image, ImageDraw, ImageFont, ImageStat
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(os.environ.get('STUDIO_OUT', ROOT/'output/studio')); QA = OUT/'qa'
def sh(*a): return subprocess.run(['nice', '-n', '10', *map(str, a)], capture_output=True)
def videos(ids):
    L = []
    for j in sorted([*OUT.glob('episodes/*/*/episode.json'), *OUT.glob('edits/*/episode.json')]):
        e = json.loads(j.read_text()); v = [x for x in j.parent.glob(e['id'] + '-*.mp4') if '.part' not in x.name]
        if ids and not any(e['id'] == i or e['format'] == i for i in ids): continue
        e['video'] = v[0] if v else None; L.append(e)
    return L
def check(e):
    r = {'id': e['id'], 'errors': [], 'warnings': [], 'facts': {}}; E, W, F, v = r['errors'], r['warnings'], r['facts'], e['video']
    if not v: E.append('video file missing'); return r
    p = json.loads(sh('ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', v).stdout or '{}'); S = p.get('streams', []); V = next((s for s in S if s['codec_type'] == 'video'), None); A = next((s for s in S if s['codec_type'] == 'audio'), None)
    if not V: E.append('no picture stream'); return r
    F.update(size=[V['width'], V['height']], fps=V['r_frame_rate'], frames=int(V.get('nb_frames', 0)), seconds=round(float(p['format']['duration']), 3), mbit=round(int(p['format']['size']) * 8e-6 / float(p['format']['duration']), 1))
    if [V['width'], V['height']] != e['size']: E.append(f"size {F['size']}, expected {e['size']}")
    if V['width'] * 16 != V['height'] * 9: E.append('not 9:16')
    if V['width'] < 1080: E.append('smaller than 1080p')
    if V['r_frame_rate'] != '30/1': E.append(f"frame rate {V['r_frame_rate']}")
    if V.get('color_space') != 'bt709' or V.get('pix_fmt') != 'yuv420p': E.append('colour tags are not BT.709 4:2:0')
    if F['frames'] != e['frames']: E.append(f"{F['frames']} frames, expected {e['frames']}")
    if abs(F['seconds'] - e['duration']) > 0.08: E.append(f"length {F['seconds']} s, expected {e['duration']:.2f} s")
    if F['seconds'] > 180: E.append('longer than a Short may be')
    if not A: E.append('no sound stream')
    log = sh('ffmpeg', '-hide_banner', '-nostats', '-i', v, '-filter_complex', '[0:v]scale=270:480:flags=area,split[x][y];[x]blackdetect=d=0.12:pic_th=0.985:pix_th=0.06[bo];[y]freezedetect=n=-62dB:d=2.5[fo]' + (';[0:a]silencedetect=n=-55dB:d=1.2,astats=measure_perchannel=none,ebur128=peak=true[ao]' if A else ''), '-map', '[bo]', '-f', 'null', '-', '-map', '[fo]', '-f', 'null', '-', *(['-map', '[ao]', '-f', 'null', '-'] if A else [])).stderr.decode(errors='replace')
    if re.search(r'(corrupt|Invalid data|error while decoding)', log, re.I): E.append('the file has decoding errors')
    for a, b in re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', log): E.append(f'black picture {a} to {b} s')
    for a in re.findall(r'freeze_start: ([\d.]+)', log): W.append(f'picture stands still from {float(a):.1f} s')
    if A:
        for a in re.findall(r'silence_start: (-?[\d.]+)', log): (E if float(a) < 0.1 else W).append(f'silence from {max(0, float(a)):.1f} s')
        pk = re.findall(r'Peak level dB: (-?[\d.]+|-?inf)', log); tp = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', log); I = re.findall(r'I:\s+(-?[\d.]+) LUFS', log)
        if tp: F['true_peak_db'] = float(tp[-1]); (E if F['true_peak_db'] > 0.5 else W if F['true_peak_db'] > -0.3 else []).append(f"sound clips (true peak {F['true_peak_db']} dB)")
        if I: F['lufs'] = float(I[-1]); (W if not -20 <= F['lufs'] <= -9 else []).append(f"loudness {F['lufs']} LUFS")
    # subtitle file of a spoken/written episode: present, in order, inside the video
    if e['format'] != 'edit':
        srt = v.parent/'captions.ko.srt'; q = [[int(h) * 3600 + int(m) * 60 + int(x) + int(y) / 1000 for h, m, x, y in re.findall(r'(\d+):(\d+):(\d+),(\d+)', l)] for l in srt.read_text().splitlines() if '-->' in l] if srt.exists() else []
        if not q: E.append('no subtitle file')
        elif any(len(c) != 2 or c[1] <= c[0] for c in q) or any(a[0] > b[0] for a, b in zip(q, q[1:])) or q[-1][1] > e['duration'] + 0.05: E.append('subtitle times are wrong')
        F['subtitles'] = len(q)
    # pictures: contact sheet, blank frames, fingerprint
    D = F['seconds']; T = [0.05] + [D * (i + 0.5) / 11 for i in range(11)]; T = sorted(T + [min(D - 0.1, x + 0.5) for x in e.get('reveals', [])]); im = []
    raw = sh('ffmpeg', '-v', 'error', '-i', v, '-vf', 'fps=10,scale=216:384:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-').stdout; n = len(raw) // (216 * 384 * 3)
    at = lambda t: Image.frombytes('RGB', (216, 384), raw[(k := min(n - 1, int(t * 10))) * 248832:(k + 1) * 248832])
    im = [at(t) for t in T]
    for t, x in zip(T, im):
        if max(ImageStat.Stat(x).stddev) < 4: E.append(f'blank picture at {t:.1f} s')
    def h(x): g = list(x.convert('L').resize((9, 8), Image.BOX).getdata()); return sum((g[r * 9 + c] > g[r * 9 + c + 1]) << (r * 8 + c) for r in range(8) for c in range(8))
    r['hash'] = [h(at(D * (i + 0.5) / 12)) for i in range(12)]
    f = ImageFont.truetype(str(ROOT/'assets/fonts/Pretendard-Bold.otf'), 20); c = 8; R = -(-len(T) // c); S2 = Image.new('RGB', (c * 222, R * 416 + 34), '#111'); d = ImageDraw.Draw(S2); d.text((8, 6), f"{e['id']}   {D:.1f} s   {F['size'][0]}x{F['size'][1]}", font=f, fill='#fff')
    for i, (t, x) in enumerate(zip(T, im)): X, Y = i % c * 222 + 3, i // c * 416 + 34; S2.paste(x, (X, Y + 26)); rv = any(abs(t - q - 0.5) < 0.01 for q in e.get('reveals', [])); d.text((X + 2, Y), f'{t:.1f} s' + ('  ANSWER' if rv else ''), font=f, fill='#FFC93A' if rv else '#ddd')
    (QA/'sheets').mkdir(parents=True, exist_ok=True); S2.save(QA/'sheets'/f"{e['id']}.jpg", quality=86); return r
def main():
    a = sys.argv[1:]; jobs = int(a[a.index('--jobs') + 1]) if '--jobs' in a else 4; ids = [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] != '--jobs')]; L = videos(ids); QA.mkdir(parents=True, exist_ok=True)
    au = OUT/'layout_audit.json'; audit = json.loads(au.read_text()) if au.exists() else {}; rv = ROOT/'studio/reviews.yaml'; review = (yaml.safe_load(rv.read_text()) if rv.exists() else {}) or {}
    with ThreadPoolExecutor(jobs) as p: R = list(p.map(check, L))
    dup = []
    for i, x in enumerate(R):
        for y in R[i + 1:]:
            if 'hash' in x and 'hash' in y:
                m = sum(min(bin(q ^ w).count('1') for w in y['hash']) <= 4 for q in x['hash']); 
                if m >= 9: dup.append((x['id'], y['id'], m)); x['warnings'].append(f"{m} of 12 pictures also appear in {y['id']}")
    for r, e in zip(R, L):
        r.pop('hash', None); t = audit.get(r['id']); r['text'] = 'not a studio layout (text is burned into the source)' if e['format'] == 'edit' else 'audit missing: run studio.sh audit' if not t else 'pass' if not t['errors'] else '; '.join(t['errors'])
        if t and t['errors']: r['errors'].append('text layout: ' + r['text'])
        r['person'] = review.get(r['id'], 'not reviewed')
    old = json.loads((QA/'report.json').read_text()) if ids and (QA/'report.json').exists() else []; R = sorted([o for o in old if o['id'] not in {r['id'] for r in R}] + R, key=lambda r: r['id']); (QA/'report.json').write_text(json.dumps(R, ensure_ascii=False, indent=1))
    bad = [r for r in R if r['errors']]; md = ['# Studio video QA', '', f"{len(R)} videos, {len(R) - len(bad)} pass the automatic checks, {len(bad)} fail.", '', 'Automatic checks cover file format, length, black, blank and frozen pictures, sound, clipping, repeats and text layout. They do **not** judge faces, hands, clothing, crops, humour or pacing. The last column says whether a person (or an agent looking at frames) did.', '', '| Video | Seconds | Size | Loudness | True peak | Automatic | Text layout | Looked at |', '|---|---|---|---|---|---|---|---|']
    for r in R: f = r['facts']; md.append(f"| [{r['id']}](sheets/{r['id']}.jpg) | {f.get('seconds', '')} | {'x'.join(map(str, f.get('size', [])))} | {f.get('lufs', '')} | {f.get('true_peak_db', '')} | {'FAIL: ' + '; '.join(r['errors']) if r['errors'] else 'pass' + (' (' + '; '.join(r['warnings']) + ')' if r['warnings'] else '')} | {r['text']} | {r['person']} |")
    (QA/'report.md').write_text('\n'.join(md) + '\n')
    for r in R: print('FAIL' if r['errors'] else 'ok  ', r['id'], '; '.join(r['errors'] + ['(warning) ' + w for w in r['warnings']]))
    print(f"{len(R) - len(bad)}/{len(R)} pass; report: {QA/'report.md'}"); sys.exit(1 if bad else 0)
main()
