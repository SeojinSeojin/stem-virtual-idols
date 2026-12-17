"""Cross-resolution all-frame check for dropped pictures, timing shifts and black renders."""
import numpy as np
from pathlib import Path
import subprocess,json,sys
out=Path('output/05-git-story')
def read(path,side):
    dims='160:90' if side=='landscape' else '90:160'
    cmd=['ffmpeg','-xerror','-v','error','-threads','3','-i',str(path),'-an','-vf','scale='+dims+':flags=area,format=gray','-fps_mode','passthrough','-f','rawvideo','-']
    return np.frombuffer(subprocess.check_output(cmd),dtype='uint8').reshape(-1,90*160)
cuts=[0,242,476,607,799,897,998,1171,1296]
for side in ['landscape','portrait']:
    preview=read(out/(side+'-preview.mp4'),side)
    if '--chunks' in sys.argv:
        d=Path(Path('work/native-dir').read_text().strip())
        for p in sorted(d.glob('*-'+side+'-?.mp4')):
            i=int(p.stem[-1])
            f=read(p,side)
            assert len(f)==cuts[i+1]-cuts[i],p
            e=np.mean(abs(f.astype(np.int16)-preview[cuts[i]:cuts[i+1]]),axis=1)
            print(p.name,len(f),round(e.max(),2),int(np.argmax(e))+cuts[i])
        continue
    final=read(out/('commit-to-you-'+side+'-4k.mp4'),side)
    assert len(final)==len(preview)==1296
    errors=np.mean(abs(final.astype(np.int16)-preview),axis=1)
    black=np.flatnonzero(final.max(axis=1)<12).tolist()
    suspect=np.flatnonzero(errors>12).tolist()
    report=dict(frames=len(final),meanLumaError=float(errors.mean()),maxLumaError=float(errors.max()),
        worstFrame=int(errors.argmax()),blackFrames=black,framesAbove12=suspect,
        chunkEntries={str(i):float(errors[i]) for i in cuts[:-1]})
    print(side,report)
    (out/(side+'-frames.json')).write_text(json.dumps(report,indent=2))
    assert not [n for n in black if n<1287],black
