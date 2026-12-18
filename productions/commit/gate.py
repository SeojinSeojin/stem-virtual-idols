"""Song-local checks on actual posed bones, supplemental to frame review."""
from pathlib import Path
import json, math, sys
board=json.load(open('songs/05-git-story/storyboard.json'))
report=json.load(open('work/poses.json'))
q=report['qa']
rows=report['rows']
assert len(rows)==1296==q['frames']
assert not any(q[k] for k in ('armLimited','shoulderBehind','camClamped'))
assert q['maxElbowFlexDeg']<150
foot=limb=0
for shot in board['shots']:
    section=rows[round(shot['t0']*30):round(shot['t1']*30)]
    for r in section:
        assert r['kind']==shot['kind'] and r['git']==shot['git']
        assert len(r['poses'])==len(shot['members'])
        for j,a in enumerate(r['poses']):
            for b in r['poses'][j+1:]:
                assert math.dist(a[0],b[0])>.25, r['f']
                assert min(math.dist(a[k],b[0]) for k in (1,2))>.15
    for prev,r in zip(section,section[1:]):
        for a,b in zip(prev['poses'],r['poses']):
            foot=max(foot,*[math.dist(a[k],b[k]) for k in (3,4)])
            limb=max(limb,*[math.dist(a[k],b[k]) for k in (0,1,2)])
assert foot<.01 and limb<.11,(foot,limb)
for f in (58,216,354,426):
    x,y,z=rows[f]['index']
    # Distal finger joint, not the skin. The mouse button spans 42 x 61 mm with a pressed top at 15 mm.
    assert abs(x+.088)<.021 and abs(z-.400)<.0305 and .015<y<.023
summary=dict(frames=len(rows),armLimits=q['armLimited'],shoulderBehind=q['shoulderBehind'],
             maxFlex=q['maxElbowFlexDeg'],maxFootStep=foot,maxHandOrHeadStep=limb,
             minPairHead=min(r['head'] for r in rows if 'head' in r),
             minPairFingers=min(r['hands'] for r in rows if 'hands' in r))
if '--poses-only' not in sys.argv:
    for orient in ('wide','tall'):
        scan=json.load(open('work/'+orient+'-scan.json'))
        assert scan['step']==1 and scan['range']==[0,43.2] and not scan['frames_with_shorts_visible']
        summary[orient]=scan
    Path('work/gate.json').write_text(json.dumps(summary,indent=2))
print(summary)
