"""Studio to review test. Generate only the range 9.63–21.93."""
import json
from pathlib import Path
from shutil import copy
from src.storyboard.common import MOODS, cam, CU

source = Path('songs/05-git-story')
dest = source.with_name('05-git-review')
out = Path('output') / dest.name
dest.mkdir(exist_ok=True)
out.mkdir(exist_ok=True)
copy('output/05-git-story/cues.json', out)
copy(source / 'beats.json', dest)

def save(name, data):
    (dest / (name + '.json')).write_text(json.dumps(data, indent=2))

cast = json.loads((source / 'cast.json').read_text())
cast['song'] = dest.name
save('cast', cast)
save('events', {'events': []})
board = dict(song=dest.name, world='deriv', duration=43.2, start={}, choreo={},
             title={'t0':50,'t1':51}, titleText={'en':'Git Story','ko':''},
             moods=[dict(MOODS[name], name=name, t=t, fade=.35)
                    for name,t in [('verse',0),('pre',17.25),('bridge',20.45)]],
             singers={str(i+3):[m] for i,m in enumerate(
                 ['bomi','bomi','haeon','yul','seol','yul'])}, shots=[])
for k in 'titles science gd inserts tags flashes fades rings letterbox holos orbs whips tokens spectacle words fixtures swev mcards'.split():
    board[k]=[]
board.update(pick={},swconf={})

def actor(name, other, sign, beats):
    pos = [-sign*.31,0]
    yaw = sign*.48
    board['start'][name]=dict(pos=pos,yaw=yaw)
    track=board['choreo'][name]=[]
    for t, end, move, face, gaze, keys in beats:
        aim = other if gaze else [0,1.33,.5]
        target=[-sign*.10,1.26 if sign==1 else 1.30,.36]
        track.append(dict(t0=t,t1=end,move=move,at=pos,yaw=yaw,ground='reviewStep',
                          headTo=aim,headAmt=.94,face=face,side='L' if sign==1 else 'R',
                          target=target,hs='point',keys=keys,lean=.7,
                          **({'look':other} if gaze else {'lookAt':aim})))

actor('bomi','haeon',1,[
    (0,12.52,'handTo',[[0,'thoughtful'],[10.6,'smile'],[11.8,'aha']],False,
     [[0,0],[9.6,.28],[10.22,1],[10.65,.74],[11.32,.78],[11.8,1],[12.25,.52]]),
    (12.52,13.77,'shy',[[0,'bashful'],[.65,'giggle']],True,None),
    (13.77,15,'handTo',[[0,'playful']],False,[[0,0],[.47,1],[.85,.86],[1.17,.22]]),
    (15,44,'shy',[[0,'warm']],True,None)])
actor('haeon','bomi',-1,[
    (0,12.27,'curious',[[0,'curious'],[11.8,'amazed']],False,None),
    (12.27,14.65,'curious',[[0,'tender'],[.8,'smile']],True,None),
    (14.65,17.29,'handTo',[[0,'curious'],[1.8,'proud']],False,[[0,0],[.57,.8],[1,.38],[1.9,1],[2.5,.49]]),
    (17.29,44,'idle',[[0,'warm']],False,None)])
actor('seol','yul',1,[
    (0,18.1,'idle',[[0,'thoughtful']],False,None),
    (18.1,18.86,'idle',[[0,'flirt']],True,None),
    (18.86,20.25,'handTo',[[0,'worried'],[.76,'determined']],False,[[0,0],[.5,1],[.89,.95],[1.34,.15]]),
    (20.25,44,'shy',[[0,'soft'],[.65,'flirt']],True,None)])
actor('yul','seol',-1,[
    (0,18,'handTo',[[0,'cool']],False,[[0,0],[17,.23],[17.6,1],[17.97,.65]]),
    (18,18.97,'idle',[[0,'playful']],True,None),
    (18.97,20.05,'idle',[[0,'thoughtful']],False,None),
    (20.05,44,'idle',[[0,'relieved'],[.55,'warm']],True,None)])

def cut(a,z,x,y,az,d,end):
    board['shots'].append(dict(t0=a,t1=z,zone='city',set='black',sub='bc',kind='pair',
        cam=cam([x,y,.12],az=az,el=4,dist=d,fov=34,rel=False,to=dict(dist=end,az=az+5))))
cut(0,11.03,-.09,1.43,6,1.86,1.74)
cut(11.03,12.5,-.05,1.27,-7,1.06,.91)
cut(12.5,13.78,0,1.58,4,1.34,1.24)
cut(13.78,15.65,0,1.43,-4,1.88,1.7)
cut(15.65,17.28,.04,1.46,-8,1.65,1.82)
cut(17.28,18.1,0,1.45,7,1.96,1.8)
cut(18.1,18.86,0,1.58,-5,1.29,1.17)
cut(18.86,20.45,0,1.43,0,1.85,1.68)
cut(20.45,44,0,1.57,-8,1.46,1.23)
save('storyboard',board)
