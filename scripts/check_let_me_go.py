"""Release checks for LET ME GO. Decode every master frame, check timing and source sync."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SONG = ROOT / 'songs/03-memoryleak'
OUT = ROOT / 'output/03-memoryleak'
SOURCE = SONG / 'audio.mp3'


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def probe(path, *args):
    command = ['ffprobe', '-v', 'error', '-of', 'json', *args, str(path)]
    return json.loads(subprocess.check_output(command))


def samples(path):
    command = ['ffmpeg', '-v', 'error', '-i', str(path), '-map', '0:a:0',
               '-ar', '16000', '-ac', '1', '-f', 'f32le', '-']
    return np.frombuffer(subprocess.check_output(command), dtype='<f4')


def verify(name, size, reference):
    path = OUT / name
    streams = probe(path, '-show_streams')['streams']
    assert len(streams) == 2
    v, a = streams
    assert (v['width'], v['height']) == size
    assert v['codec_name'] == 'h264' and v['r_frame_rate'] == '30/1'
    assert all(v[k] == 'bt709' for k in ('color_space','color_transfer','color_primaries'))
    assert a['codec_name'] == 'aac' and abs(float(a['duration'])-38.76) < 1/30
    frames = probe(path, '-select_streams', 'v', '-show_entries', 'packet=pts_time')['packets']
    pts = sorted(float(f['pts_time']) for f in frames)
    assert len(pts) == 1163 and max(abs(t-i/30) for i,t in enumerate(pts)) < .001
    decoded = samples(path)
    length = min(len(reference),len(decoded))
    correlation = float(np.corrcoef(reference[:length],decoded[:length])[0,1])
    assert correlation > .98, correlation
    subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(path),'-f','null','-'],check=True)
    return dict(size=size, frames=len(pts), fps=30, audio_seconds=a['duration'],
                source_correlation=correlation, color='bt709', sha256=digest(path))


if __name__ == '__main__':
    assert digest(SOURCE) == 'cc7984d4993ef1842ff9d5ee14c202269d67ff5a8f9bb641f4fcbb0d06e6f221'
    ref = samples(SOURCE)
    assert len(ref) == 620160
    sizes = {'preview768.mp4':(768,432),'preview432.mp4':(432,768)}
    if '--preview' not in sys.argv:
        sizes.update({'full.mp4':(3840,2160),'portrait.mp4':(2160,3840)})
    print(json.dumps({name:verify(name,size,ref) for name,size in sizes.items()},indent=2))
