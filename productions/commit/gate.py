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
    # Character left is desk +X. Check three distal joints over the keyboard.
    for lx,ly,lz in rows[f]["leftKeys"]:
        assert .01<lx<.349 and .317<lz<.493 and .001<ly<.025, (f,lx,ly,lz)
    # Compare the distal joint to the pressed curved crown in mouse coordinates.
    a=.018*math.exp(-((f/30-{58:1.93,216:7.19,354:11.79,426:14.19}[f])/.074)**2)
    z0=((z-.307)*math.cos(a)-(y+.014)*math.sin(a)-.062)/.064
    y0=(y+.014)*math.cos(a)+(z-.307)*math.sin(a)
    x0=(x+.101)/(.038*(1-.065*z0))
    assert 0<x0<1 and 0<z0<1
    surface=.036*(1-.19*z0)*(1-x0**(2/.68)-z0**(2/.68))**.34
    assert 0<y0-surface<.010,(f,y0-surface)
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
