"""Make a review-only mouse down/up layer. Never write to the approved track."""
import json,sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt

rate,song=wavfile.read(sys.argv[1])
assert song.dtype==np.int16 and rate==48000 and song.shape==(2073600,2)
board=json.loads(Path('songs/05-git-story/storyboard.json').read_text())
seg=next(s for s in board['choreo']['bomi'] if s['move']=='gitType')
start=round(seg['press'][0]*rate)
rng=np.random.default_rng(6)
t=np.arange(round(rate*.045))/rate
fx=np.zeros(len(song))
for lag,gain,freq in [(0,.46,2670),(.084,.32,3430)]:
    noise=sosfilt(butter(2,[1500,8500],btype='bandpass',fs=rate,output='sos'),rng.normal(size=len(t)))
    tick=noise*np.exp(-t/.004)+.85*np.cos(2*np.pi*freq*t)*np.exp(-t/.003)
    tick+=.58*np.sin(2*np.pi*890*t)*np.exp(-t/.006)
    tick+=.35*np.roll(tick,round(rate*.002))
    pos=start+round(rate*lag)
    fx[pos:pos+len(t)]=gain*tick/max(abs(tick))
mix=song.astype(np.int32)+np.rint(fx[:,None]*32767).astype(np.int32)
assert mix.min()>=-32768 and mix.max()<=32767
assert np.array_equal(mix[fx==0],song[fx==0])
wavfile.write('work/commit-click.wav',rate,mix.astype(np.int16))
print('Mouse down, release and peak',start/rate,pos/rate,abs(mix).max()/32768)
