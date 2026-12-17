"""Probe masters end to end, compare decoded audio against source and build a private manifest."""
import json, subprocess as sp, hashlib, sys
from pathlib import Path
import numpy as np
from scipy.signal import correlate, correlation_lags
s=Path('songs/05-git-story')
out=Path('output/05-git-story')
cache=Path(Path('work/native-dir').read_text().strip())
repo='SeojinSeojin/stem-virtual-idols-artifacts'
tag='commit-to-you-20261217'
def digest(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def decode(path):
    data=sp.check_output(['ffmpeg','-v','error','-i',str(path),'-vn','-ar','16000','-ac','1','-f','f32le','-'])
    return np.frombuffer(data,dtype='<f4')
def remote():
    data=json.loads(sp.check_output(['gh','api',f'repos/{repo}/releases/tags/{tag}']))
    return {x['name']:dict(bytes=x['size'],sha256=x['digest'].split(':')[1],url=x['browser_download_url']) for x in data['assets'] if x['state']=='uploaded'}
def inspect(path,w,h):
    probe=json.loads(sp.check_output(['ffprobe','-v','error','-count_packets','-show_entries','stream=codec_name,width,height,r_frame_rate,nb_read_packets,duration,color_space,color_primaries,color_transfer,pix_fmt,sample_rate','-of','json',str(path)]))
    video,audio=probe['streams']
    assert (video['width'],video['height'],video['nb_read_packets'],video['r_frame_rate'])==(w,h,'1296','30/1')
    assert video['codec_name']=='h264' and video['pix_fmt']=='yuv420p'
    assert all(video[k]=='bt709' for k in ('color_space','color_primaries','color_transfer'))
    assert float(video['duration'])==float(audio['duration'])==43.2
    y=decode(path)[:len(ref)]
    assert len(y)==len(ref)
    lag=int(correlation_lags(len(y),len(ref))[np.argmax(correlate(y,ref,method='fft'))])
    corr=float(np.corrcoef(y,ref)[0,1])
    assert abs(lag)<=1 and corr>.995,(lag,corr)
    probe.update(audioLagSamplesAt16k=lag,decodedMonoCorrelation=corr,sha256=digest(path))
    return probe
ref=decode(s/'audio.mp3')
assert len(ref)==691200
result={}
for side,w,h in [('landscape',3840,2160),('portrait',2160,3840)]:
    for name,width,height in [(side+'-preview.mp4',w//4,h//4),('commit-to-you-'+side+'-4k.mp4',w,h)]:
        p=out/name
        if not p.exists() and '--preview' in sys.argv:continue
        result[name]=inspect(p,width,height)
        print(name,result[name]['audioLagSamplesAt16k'],result[name]['decodedMonoCorrelation'])
if '--preview' in sys.argv:sys.exit()
chunks=sorted(cache.glob('*.mp4'))
assert len(chunks)==16
for p in chunks:
    log=Path(str(p)+'.log')
    if log.exists():
        qa=json.loads(log.read_text().split('QA: ')[-1])
        assert not any(qa[k] for k in ['armLimited','camClamped','shoulderBehind'])
remote_files=remote()
files=[out/k for k in result]+chunks+list(out.glob('[ABC]-*.jpg'))+list(out.glob('commit-*.srt'))+[s/'audio.mp3',s/'git.json',s/'models.sha256']
if Path('work/models.tar').exists():files.append(Path('work/models.tar'))
for f in files: assert digest(f)==remote_files[f.name]['sha256'], f
inputs=[*s.glob('*.json'),s/'lyrics.txt',s/'source.sha256',s/'models.sha256',out/'cues.json',Path('assets/cast.json'),Path('src/web/dist/bundle.js'),*Path('assets/fonts').glob('*.otf')]
manifest=dict(title='COMMIT TO YOU (Git & GitHub)',branch='production/git-commit-to-you',
              renderCommit=sp.check_output(['git','rev-parse','bd189ab'],text=True).strip(),
              cache=cache.name,source=digest(s/'audio.mp3'),inputs={str(p):digest(p) for p in inputs},
              command='JOBS=4 bash productions/commit/master.sh render',
              gate=json.load(open('work/gate.json')),media=result,
              privateAssets={f.name:remote_files[f.name] for f in files})
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
(out/'SHA256SUMS').write_text(''.join(remote_files[f.name]['sha256']+'  '+f.name+'\n' for f in files))
