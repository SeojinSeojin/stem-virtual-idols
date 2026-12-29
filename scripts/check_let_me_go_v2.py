"""Validate the five review encodes against the unmodified input."""
from pathlib import Path
import hashlib
import json
import subprocess
import numpy as np

source = Path('songs/03-memoryleak/audio.mp3')
out = Path('output/03-memoryleak/v2-machine')
digest = hashlib.sha256(source.read_bytes()).hexdigest()
assert digest == 'cc7984d4993ef1842ff9d5ee14c202269d67ff5a8f9bb641f4fcbb0d06e6f221'
print('Original', digest)


def samples(path):
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-xerror', '-i', path,
                                    '-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-'])
    return np.frombuffer(data, dtype='<f4')


original = samples(source)
for name, w, h, start, end in [
    ('A-memory', 960, 540, 180, 536),
    ('B-trace', 360, 640, 314, 758),
    ('C-farewell', 960, 540, 758, 1163),
    ('v2-landscape', 960, 540, 0, 1163),
    ('v2-portrait', 540, 960, 0, 1163),
]:
    path = out / (name + '.mp4')
    video, audio = json.loads(subprocess.check_output(
        ['ffprobe', '-v', 'error', '-show_streams', '-of', 'json', path]))['streams']
    assert (video['width'], video['height'], video['r_frame_rate']) == (w, h, '30/1')
    assert video['codec_name'] == 'h264' and video['color_space'] == 'bt709'
    assert int(video['nb_frames']) == end - start, (name, video['nb_frames'])
    assert audio['codec_name'] == 'aac'
    assert float(audio['start_time']) == float(video['start_time']) == 0
    assert abs(float(video['duration']) - float(audio['duration'])) < 1/30
    subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-i', path, '-f', 'null', '-'], check=True)
    ref = original[start*1600:end*1600]
    actual = samples(path)[:len(ref)]
    corr = np.corrcoef(ref, actual)[0, 1]
    print(name, w, h, end-start, 'frames, audio', audio['duration'], 'correlation', round(corr, 6))
    assert corr > .97
