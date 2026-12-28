#!/usr/bin/env python3
"""Cuts existing music videos into new Shorts on the CPU (docs/STUDIO.md, "Music video edits").
  edits.py list | check [id ...] | render [id ...] [--draft] [--jobs 2]
An edit is studio/edits/<id>.yaml: clips from the masters in work/masters, text plates, and one of two sound rules:
  sound: clips        every clip keeps its own sound, in sync (used whenever a mouth moves to the lyrics)
  sound: {src, in}    one continuous stretch of a song under a montage of shots
Nothing is ever enlarged: size 4k needs whole 2160x3840 frames, size 1080 allows crops at least 1080 wide."""
import sys, json, hashlib, subprocess, pathlib, tempfile, os
from concurrent.futures import ThreadPoolExecutor
import yaml
from PIL import Image, ImageDraw, ImageFont
ROOT = pathlib.Path(__file__).resolve().parents[2]; SRC = ROOT/'work/masters'; OUT = ROOT/'output/studio/edits'; FPS = 30
FONT = {'han': 'BlackHanSans-Regular.ttf', 'do': 'DoHyeon-Regular.ttf', 'pre': 'Pretendard-Bold.otf', 'ser': 'GowunBatang-Bold.ttf'}
fr = lambda t: round(t * FPS)
probe = {}
def info(src):
    if src not in probe:
        j = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', str(SRC/f'{src}.mp4')])); v = next(s for s in j['streams'] if s['codec_type'] == 'video'); probe[src] = (v['width'], v['height'], float(j['format']['duration']))
    return probe[src]
def load(ids):
    L = [yaml.safe_load(f.read_text()) | {'file': f} for f in sorted((ROOT/'studio/edits').glob('*.yaml'))]; return [e for e in L if not ids or e['id'] in ids]
def length(c): return fr(c['dur']) if 'card' in c else fr(c['out']) - fr(c['in'])
def problems(e):
    er = []; W = 2160 if e['size'] == '4k' else 1080
    if e['id'] != e['file'].stem: er.append('file name and id differ')
    for i, c in enumerate(e['clips']):
        if 'card' in c: continue
        if not (SRC/f"{c['src']}.mp4").exists(): er.append(f"master missing: {c['src']}"); continue
        w, h, d = info(c['src'])
        if c['out'] > d + 0.02 or c['in'] >= c['out']: er.append(f'clip {i}: times')
        x, y, cw = c.get('crop', [0, 0, w]); ch = cw * 16 / 9
        if cw < W: er.append(f'clip {i}: {cw} px wide would be enlarged to {W}')
        if x + cw > w or y + ch > h + 1: er.append(f'clip {i}: crop leaves the picture')
        if w > h: er.append(f'clip {i}: use the vertical master')
    n = sum(map(length, e['clips'])) / FPS
    if not 5 <= n <= 60: er.append(f'length {n:.1f} s')
    for t in e.get('text', []):
        if t['t1'] > n + 0.05: er.append(f"text after the end: {t['text']}")
        need = 0.3 + len(''.join(t['text'].split())) / 16 + len(''.join(t.get('sub', '').split())) / 18
        if t['t1'] - t['t0'] < min(3.5, need): er.append(f"\"{t['text']}\" needs {need:.1f} s")
    for k in ('title', 'description', 'tags', 'hook'):
        if not e['meta'].get(k): er.append(f'meta.{k}')
    return er
def font(name, s): return ImageFont.truetype(str(ROOT/'assets/fonts'/FONT[name]), int(s))
def wrap(d, s, f, w):
    out = []
    for para in s.split('\n'):
        line = ''
        for word in para.split(' '):
            t = (line + ' ' + word).strip()
            if line and d.textlength(t, font=f) > w: out.append(line); line = word
            else: line = t
        out.append(line)
    return out
def plate(t, k, path):
    """a transparent full-frame text plate; styles: hook (big, top), strip (term and meaning, under the lyrics), tag (small name label)"""
    im = Image.new('RGBA', (int(1080*k), int(1920*k))); d = ImageDraw.Draw(im); st = t.get('style', 'hook'); bg = t.get('bg', '#F7D428'); ink = t.get('ink', '#121212')
    if st == 'hook':
        s = t.get('size', 104); f = font('han', s*k); L = wrap(d, t['text'], f, 940*k); y = t.get('y', 180)*k
        for l in L:
            w = d.textlength(l, font=f); x = (1080*k - w)/2; d.rectangle([x-26*k, y, x+w+26*k, y+s*1.22*k], fill=bg); d.text((x, y+s*0.61*k), l, font=f, fill=ink, anchor='lm'); y += s*1.22*k
    elif st == 'strip':
        f = font('do', 66*k); g = font('pre', 42*k); y = t.get('y', 1480)*k; sub = wrap(d, t.get('sub', ''), g, 900*k); h = (96 + 56*len(sub))*k; d.rectangle([50*k, y, 1030*k, y+h], fill=bg); d.rectangle([50*k, y, 66*k, y+h], fill=ink); d.text((96*k, y+50*k), t['text'], font=f, fill=ink, anchor='lm')
        for i, l in enumerate(sub): d.text((96*k, y+(108+56*i)*k), l, font=g, fill=ink, anchor='lm')
    elif st == 'tag':
        f = font('do', 58*k); w = d.textlength(t['text'], font=f); y = t.get('y', 150)*k; d.rectangle([50*k, y, 50*k+w+56*k, y+88*k], fill=bg); d.text((78*k, y+44*k), t['text'], font=f, fill=ink, anchor='lm')
    im.save(path)
def card(c, k, path):
    """full-frame colour card with huge type"""
    im = Image.new('RGB', (int(1080*k), int(1920*k)), c['bg']); d = ImageDraw.Draw(im); L = c['card']; H = sum(x.get('size', 150)*1.2 for x in L); y = (960 - H/2)*k
    for x in L:
        s = x.get('size', 150); f = font(x.get('font', 'han'), s*k)
        while d.textlength(x['text'], font=f) > 960*k: s -= 4; f = font(x.get('font', 'han'), s*k)
        h = x.get('size', 150)*1.2*k; d.text((540*k, y+h/2), x['text'], font=f, fill=x.get('ink', '#FFFFFF'), anchor='mm'); y += h
    im.save(path)
def render(e, draft):
    k = (2 if e['size'] == '4k' else 1) * (0.25 if draft and e['size'] == '4k' else 0.5 if draft else 1); W, H = int(1080*k), int(1920*k); d = OUT/e['id']; d.mkdir(parents=True, exist_ok=True); out = d/('draft.mp4' if draft else f"{e['id']}-{'4k' if e['size'] == '4k' else '1080p'}.mp4")
    key = hashlib.sha256((e['file'].read_text() + pathlib.Path(__file__).read_text() + str(k)).encode()).hexdigest()[:16]; stamp = pathlib.Path(str(out) + '.key')
    if out.exists() and stamp.exists() and stamp.read_text() == key: return f"{e['id']}: up to date"
    with tempfile.TemporaryDirectory(prefix='edits-', dir=ROOT/'work') as td:
        a, f, n, v, at = [], [], 0, [], 0; total = sum(map(length, e['clips'])); own = e['sound'] == 'clips'; al = []
        for i, c in enumerate(e['clips']):
            L = length(c)
            if 'card' in c: p = f'{td}/c{i}.png'; card(c, k, p); a += ['-loop', '1', '-framerate', str(FPS), '-t', f'{L/FPS:.5f}', '-i', p]; f.append(f'[{n}:v]trim=end_frame={L},setpts=PTS-STARTPTS,format=yuv420p,setsar=1[v{i}]')
            else:
                x, y, cw = c.get('crop', [0, 0, info(c['src'])[0]]); a += ['-ss', f"{fr(c['in'])/FPS:.5f}", '-t', f'{L/FPS + 0.2:.5f}', '-i', str(SRC/f"{c['src']}.mp4")]
                f.append(f"[{n}:v]trim=end_frame={L},setpts=PTS-STARTPTS," + (f'crop={cw}:{int(cw*16/9)}:{x}:{y},' if 'crop' in c else '') + (f'scale={W}:{H}:flags=lanczos,' if cw != W else '') + f'format=yuv420p,setsar=1[v{i}]')
                if own: f.append(f"[{n}:a]atrim=end={L/FPS:.5f},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:d=0.02,afade=t=out:st={L/FPS-0.03:.4f}:d=0.03[a{i}]"); al.append(f'[a{i}]')
            v.append(f'[v{i}]'); n += 1
        f.append(''.join(v) + f'concat=n={len(v)}:v=1:a=0[b0]'); last = 'b0'
        for j, t in enumerate(e.get('text', [])):
            p = f'{td}/t{j}.png'; plate(t, k, p); a += ['-loop', '1', '-framerate', str(FPS), '-t', f'{total/FPS:.4f}', '-i', p]; f.append(f"[{n}:v]format=yuva420p,fade=t=in:st={t['t0']}:d=0.12:alpha=1,fade=t=out:st={t['t1']-0.12:.3f}:d=0.12:alpha=1[p{j}];[{last}][p{j}]overlay=enable='between(t,{t['t0']},{t['t1']})':shortest=0:format=yuv420[b{j+1}]"); last = f'b{j+1}'; n += 1
        T = total/FPS
        if own: f.append(''.join(al) + f'concat=n={len(al)}:v=0:a=1,afade=t=out:st={T-0.35:.3f}:d=0.35[a]')
        else: a += ['-ss', str(e['sound']['in']), '-t', f'{T:.4f}', '-i', str(SRC/f"{e['sound']['src']}.mp4")]; f.append(f"[{n}:a]asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:d=0.05,afade=t=out:st={T-0.5:.3f}:d=0.5[a]")
        tmp = str(out) + '.part.mp4'
        r = subprocess.run(['nice', '-n', '10', 'ffmpeg', '-v', 'error', '-y', *a, '-filter_complex', ';'.join(f), '-map', f'[{last}]', '-map', '[a]', '-frames:v', str(total), '-r', str(FPS), '-c:v', 'libx264', '-preset', 'veryfast' if draft else 'slow', '-crf', '22' if draft else '14', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', tmp], capture_output=True, text=True)
        if r.returncode: raise RuntimeError(e['id'] + ': ' + r.stderr[-900:])
    os.replace(tmp, out); stamp.write_text(key)
    if not draft: (d/'episode.json').write_text(json.dumps({'id': e['id'], 'format': 'edit', 'kind': e['kind'], 'duration': total/FPS, 'frames': total, 'size': [W, H], 'cast': e['cast'], 'sources': sorted({c['src'] for c in e['clips'] if 'src' in c}), 'reveals': [], 'meta': e['meta']}, ensure_ascii=False, indent=1))
    return f"{e['id']}: {total/FPS:.1f} s -> {out.relative_to(ROOT)}"
def main():
    a = sys.argv[1:]; cmd = a[0] if a else 'list'; draft = '--draft' in a; jobs = int(a[a.index('--jobs')+1]) if '--jobs' in a else 2; ids = [x for i, x in enumerate(a[1:], 1) if not x.startswith('--') and a[i-1] != '--jobs']; L = load(ids); bad = 0
    for e in L:
        er = problems(e); bad += bool(er); print('FAIL' if er else 'ok  ', e['id'], f"{sum(map(length, e['clips']))/FPS:5.1f} s", e['size'], e['meta']['title']); [print('     ', x) for x in er]
    if cmd == 'render' and not bad:
        with ThreadPoolExecutor(jobs) as p: [print(x, flush=True) for x in p.map(lambda e: render(e, draft), L)]
    sys.exit(1 if bad else 0)
main()
