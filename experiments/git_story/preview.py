"""Generate a disposable finale camera test with the production storyboard schema."""
import json,pathlib,shutil
from src.storyboard.common import MOODS,CU,cam
s=pathlib.Path('songs/05-git-story')
p=s.with_name('05-git-preview')
p.mkdir(exist_ok=True)
o=pathlib.Path('output/05-git-preview')
o.mkdir(exist_ok=True)
shutil.copy('output/05-git-story/cues.json',o)
shutil.copy(s/'beats.json',p)
def save(k,v):(p/(k+'.json')).write_text(json.dumps(v,indent=1))
cast=json.loads((s/'cast.json').read_text())
ids=cast['members']
cast['wardrobe']['default']={m:'stage_dress' if m in ['seol','bomi'] else 'academy' for m in ids}
cast.update(song=p.name)
cast['wardrobe'].pop('note', None)
save('cast',cast)
save('events',dict(events=[]))
b=json.load(open('songs/04-differenciate/storyboard.json'))
for k in b:
 if type(b[k])==list:b[k]=[]
b.update(song=p.name,titleText=dict(en='Git Story',ko=''),title=dict(t0=50,t1=51),duration=43.2,start={},choreo={},moods=[dict(MOODS['chorus'],t=0,fade=.01,name='chorus')],singers={'14':['seol','bomi'],'15':ids},fades=[dict(t0=42.5,t1=43.2,dir='out')])
for i,m in enumerate(ids):
 x=[-.34,-1.02,.34,1.02][i]
 pos=[x,.14 if abs(x)<.5 else -.03]
 yaw=-x*.24
 b['start'][m]=dict(pos=pos,yaw=yaw)
 b['choreo'][m]=[dict(t0=0,t1=44,move='idle',at=pos,yaw=yaw,face=[[0,'breath'],[37+i*.2,'playful'],[39+i*.2,'bright']])]
def shot(a,z,c):b['shots'].append(dict(t0=a,t1=z,zone='city',set='stage',cam=c,sub='bc',kind='cu'))
shot(0,35.35,CU('bomi',az=3,dist=.73))
shot(35.35,36.46,CU('seol',az=-3,dist=.73))
shot(36.46,37.48,cam([-.68,1.54,.05],az=-4,dist=1.36,fov=34,rel=False))
shot(37.48,38.82,cam([.68,1.54,.05],az=4,dist=1.36,fov=34,rel=False))
shot(38.82,44,cam([0,1.37,0],dist=2.94,fov=33,rel=False,to=dict(dist=2.54)))
b.update(note='Finale framing test only', shotMix={})
save('storyboard',b)
