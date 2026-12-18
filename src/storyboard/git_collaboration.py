"""COMMIT TO YOU · production score, times from alignment, accents and stem QC."""
import json
from pathlib import Path
from .common import MOODS,cam

song=Path('songs/05-git-story')
def save(name,value):
    (song/(name+'.json')).write_text(json.dumps(value,ensure_ascii=False,indent=1)+'\n')
names=dict(S='seol',Y='yul',B='bomi',H='haeon')
def ids(chars): return [names[x] for x in chars]
all4='YSBH'
def frame(t): return round(t*30)
def q(t): return frame(t)/30
# start, GIT number, framing, visible cast, intent
cuts=[
(0,1,'face','S','monitor glow to confident lens'),
(1.5,1,'keys','S','Mouse click · history'),
(2.58,1,'bust','S','history lights'),
(3.54,2,'room',all4,'four desks, one remote'),
(4.58,2,'face','B','recognition'),
(5.12,2,'face','H','shy answer'),
(5.7,2,'face','Y','turn to origin'),
(6.8,3,'keys','Y','clone and preserve source'),
(7.52,3,'bust','Y','inspect local history'),
(8.06,4,'split','SY','two refs, then divergence'),
(9.64,5,'face','B','choose flash, omit notes'),
(10.28,5,'bust','B','file enters index'),
(11.04,6,'keys','B','commit staged tree'),
(12.12,6,'face','B','snapshot glint'),
(13.2,7,'keys','S','send feature'),
(14.24,7,'face','S','follow packet'),
(14.90,8,'face','Y','fetch, eyes lift'),
(15.40,8,'pair','SY','held look'),
(15.86,9,'pair','BH','lean by shared screen'),
(17.28,10,'review','SY','YUL comments on tint and fade on the wall display'),
(18.63,10,'pair','SY','she holds his gaze'),
(18.84,11,'bust','S','tint conflict'),
(19.36,11,'bust','Y','stage rose and test'),
(20.23,12,'group',all4,'rail reveal'),
(20.63,13,'pair','SY','two branch tips light one two-parent merge between their hands'),
(21.92,14,'pair','BH','gather patches'),
(23.50,15,'face','H','follow replay'),
(24.24,15,'face','Y','next base'),
(25.12,16,'pair','SB','same flash patch, changed parent and hash surprise BOMI and SEOL'),
(26.62,17,'room',all4,'assign tasks'),
(27.82,17,'face','B','accept the issue'),
(28.42,18,'group',all4,'watch one screen, gasp at green, laugh'),
(29.90,19,'split',all4,'four desks fan out from Repository then cut to individual faces'),
(32.3,19,'bust','H','isolate fix'),
(33.28,20,'face','Y','recoil from flash'),
(34.22,20,'bust','S','palm covers flare, preserve original'),
(35.18,20,'face','B','warmth restored'),
(36.46,21,'pair','SY','mutual challenge'),
(37.80,21,'pair','BH','HAEON holds BOMI close as the four contributions form lights.js'),
(39.03,21,'group',all4,'share the lens'),
(40.29,22,'face','H','soft smile'),
(40.68,22,'face','S','cool glance'),
(41.08,22,'face','Y','knowing smile'),
(41.47,22,'face','B','laugh'),
(41.87,22,'group',all4,'title and four-part Git recap')]
cast=dict(song=song.name,title='COMMIT TO YOU (Git & GitHub)',mode='mixed_group',
          members=ids('SYBH'),center='seol',parts={'default':ids(all4)})
night=dict(seol='stage_dress',bomi='stage_dress',haeon='academy',yul='academy')
cast['wardrobe']=dict(default='academy',changes=[dict(t=q(t),outfit=o) for t,o in
                    [(20.23,night),(26.62,'academy'),(36.46,night)]])
save('cast',cast)
save('events',{'events':[dict(t=t,type='accent') for t in [3.97,7.13,16.60,19.76,24.50,26.08]]+
     [dict(t=40.29,end=43.2,type='outro')]})
save('highlights',{'highlights':[dict(label='commit',start=0,end=43.2)]})
board=dict(song=song.name,world='git',duration=43.2,start={},choreo={v:[] for v in names.values()},
           title={'t0':50,'t1':51},titleText={'en':cast['title'],'ko':''},pick={},swconf={},
           moods=[dict(MOODS[m],name=m,t=q(t),fade=.3) for m,t in
               [('verse',0),('pre',17.28),('error',18.84),('chorus',20.23),('verse',26.62),('chorus',36.46)]],
           singers={str(i):ids(v) for i,v in enumerate(['S','B','S','B','Y','H','Y','Y','Y','H','HY','H','B','SB','SB','SB'])},
           shots=[], fades=[dict(t0=42.87,t1=43.2,dir='out')])
for k in 'titles science gd inserts tags flashes rings letterbox holos orbs whips tokens spectacle words fixtures swev mcards'.split():
    board[k]=[]
press={'S':[1.93,14.19],'Y':[7.19],'B':[11.79],'H':[]}
mix={}; time={v:0 for v in names.values()}
for n,(a,num,kind,who,intent) in enumerate(cuts):
    z=cuts[n+1][0] if n+1<len(cuts) else 43.2
    a,z=q(a),q(z)
    room='stage' if 12<=num<=16 or num>=21 else 'lounge' if 10<=num<=11 else 'studio'
    sign=1 if n%2 else -1
    close=kind=='face'
    pair=kind in ['pair','review']
    group=kind in ['room','group']
    keyboard=kind=='keys'
    typing=keyboard or (n in [0,6,11])
    girl=who[0] in 'SB'
    if keyboard:
        camera=cam([-.126,1.09 if girl else 1.25,.46],az=-37,el=38,dist=.57,fov=34,rel=False,
                   to=dict(az=-26,dist=.52),p=dict(el=46,dist=.75,fov=47,to=dict(dist=.7)))
    elif num==18:
        camera=cam([0,1.39,0],az=0,el=4,dist=1.93,fov=33,rel=False,to=dict(dist=1.79),
                   p=dict(target=[0,1.31,0],dist=3.48,az=0,el=5,fov=48,to=dict(dist=3.02)))
    elif group:
        d=5.7 if kind=='room' else 3.05
        camera=cam([0,1.32,0],az=sign*12,el=7,dist=d,fov=33,rel=False,to=dict(az=-sign*5,dist=d*.89),
                   p=dict(target=[0,1.05,0],dist=7.94 if kind=="room" else 5.49,az=3,el=9,fov=49,to=dict(az=-3,dist=7.6 if kind=="room" else 5.18)))
    elif kind=='review':
        camera=cam([0,1.51,0],az=0,el=0,dist=1.80,fov=30,rel=False,to=dict(dist=1.66),
                   p=dict(target=[0,1.55,0],az=0,el=0,dist=3.12,fov=48,to=dict(dist=3.02)))
    elif num==14:
        camera=cam([-.06,1.39,0],az=0,el=5,dist=1.59,fov=34,rel=False,to=dict(dist=1.46),
                   p=dict(target=[-.12,1.32,0],az=0,el=5,dist=2.18,fov=44,to=dict(dist=2.04)))
    elif num==16:
        camera=cam([0,1.294,0],az=2,el=4,dist=1.17,fov=33,rel=False,to=dict(dist=1.07,az=-2),
                   p=dict(target=[0,1.216,0],az=0,el=4,dist=1.96,fov=46,to=dict(dist=1.83)))
    elif num==21 and who=='BH':
        camera=cam([0,1.448,0],az=-6,el=5,dist=1.38,fov=34,rel=False,to=dict(az=2,dist=1.26),
                   p=dict(target=[0,1.362,0],az=0,el=5,dist=1.96,fov=46,to=dict(dist=1.83)))
    elif num==21 and pair:
        camera=cam([0,1.56,0],az=sign*9,el=3,dist=.81,fov=32,rel=False,to=dict(az=-sign*3,dist=.645),
                   p=dict(target=[0,1.485,0],az=sign*7,el=3,dist=1.32,fov=45,to=dict(az=-sign*3,dist=1.12)))
    elif pair:
        d=1.88 if kind=='review' else 1.09 if num in [8,10,21] else 1.63
        camera=cam([0,1.34 if 13<=num<=16 else 1.46,0],az=sign*8,el=4,dist=d,fov=34,rel=False,to=dict(az=sign*2,dist=d*.91),
                   p=dict(target=[0,1.24,0],az=sign*12,el=6,dist=2.14,fov=48,to=dict(dist=2.08)))
    else:
        d=.89 if close else 1.49
        camera=cam(names[who[0]]+':face',az=sign*(19 if n else 9),el=3,dist=d,fov=31,
                   offset=[0,-.058 if close else -.145,0],to=dict(az=sign*6,dist=d*.91),
                   p=dict(az=sign*13,dist=d*1.22,fov=43,offset=[0,-.157 if close else -.245,0],to=dict(dist=d*1.14)))
    shot=dict(t0=a,t1=z,zone='city',set='black',cam=camera,kind=kind,sub='bc',members=ids(who),
              sidePanel=n==6 or kind in ["face","bust"] and num in [1,3,5,6,7,8,11,15,17,18,19,20] and n!=0,git=num,room=room,intent=intent,typing=typing)
    board['shots'].append(shot)
    mix[kind]=mix.get(kind,0)+frame(z)-frame(a)
    for i,m in enumerate(names):
        key=names[m]
        if m in who: time[key]+=frame(z)-frame(a)
        slot=who.find(m)
        x=yaw=depth=0
        if slot<0: x=6+i
        elif num==14:
            x=.29 if slot else -.16
            depth=-.23 if slot else 0
            yaw=-.6 if slot else .03
        elif num==18:
            x=[-.62,-.211,.211,.62][slot]
            depth=.09 if slot in (1,2) else -.18
            yaw=-x*.72
        elif group:
            x=(slot-1.5)*(1.07 if kind=='room' else .61)
            depth=.095 if slot in (1,2) else -.13
            yaw=-x*.21
        elif kind=='split': x=slot*2
        elif num==21 and who=='BH':
            x=.171 if slot else -.157
            depth=-.14 if slot else .062
            yaw=-.49 if slot else .17
        elif kind=='review':
            x=.557 if slot else -.557
            yaw=-1.42 if slot else 1.21
        elif pair:
            x=(-1 if slot==0 else 1)*(.267 if num in [9,14,16] else .21 if num in [8,10,21] else .30)
            yaw=(-1 if slot else 1)*(.79 if num in [8,10,13,21] else .44)
        pos=[round(x,4),depth]
        if not n: board['start'][key]=dict(pos=pos,yaw=yaw)
        move='idle'
        extras={}
        face=['cool','playful','warm','soft'][i]
        if num==18:
            move='gitGasp'
            hit=.94+[.045,.075,0,.03][i]
            extras=dict(lookAt=[0,1.32,.74],headTo=[0,1.32,.74],headAmt=.83,hit=hit)
            face=[[0,'thoughtful'],[hit+.17,'surprised'],[hit+.43,['smile','bright','giggle','warm'][i]]]
        elif group:
            face=[[0,face],[.47+i*.07,['flirt','smile','bright','tender'][i]]]
            move=['idle','react','shy','idle'][i]
        elif pair and slot>=0:
            other=names[who[1-slot]]
            if kind=='review':
                extras=dict(lookAt=[0,1.58,-.43],headTo=[0,1.58,-.43],headAmt=.82)
                move='handTo' if slot else 'idle'
                if slot:
                    extras.update(side='R',target=[.24,1.64,-.265],hs='point',keys=[[0,.35],[.28,1],[1.14,1],[1.33,.68]],
                                  reviewDrop=[[0,0],[.50,0],[.83,.202],[1.34,.202]],
                                  headKeys=[[0,.67],[.54,.85],[.8,.73],[1.15,.96],[1.32,.61]])
                face=[[0,'thoughtful'],[1.16,'curious' if slot else 'smile']]
            else:
                soft=who=='BH'
                extras=dict(look=other,headTo=other,headAmt=.98,headKeys=[[0,.22 if num in [9,13,14] else .8],[.33+.18*slot,1],[max(.6,z-a-.18),.84 if m=='B' else 1]])
                face=[[0,'surprised' if soft and slot else 'curious' if soft else 'cool'],
                      [.38+.15*slot,'tender' if slot else 'bashful' if soft else 'flirt'],
                      [.92,'smile' if slot else 'giggle' if soft else 'soft']]
                move='shy' if m=='B' else 'idle'
                if num==21:
                    move='gitLean'
                    extras.update(delay=.11*slot,softPair=soft,headKeys=[[0,.86],[.47,1],[1.29,1]])
                if num==21 and soft:
                    move='gitShoulder' if slot else 'gitNest'
                    extras=dict(look=other,headTo=other,headAmt=.97,
                                headKeys=[[0,.64 if slot else .05],[.37,1 if slot else .14],[.85,1 if slot else .73],[1.24,.95 if slot else .76]])
                    face=[[0,'soft' if slot else 'thoughtful'],[.48,'tender' if slot else 'bashful'],[.9,'warm' if slot else 'giggle']]
                if num==14:
                    move='idle' if slot else 'gitGather'
                    extras=dict(lookAt=[-.16,1.32,.40],headTo=[-.16,1.32,.40],headAmt=.63)
                    face=[[0,'curious'],[1.2,'warm' if slot else 'bright']]
                if num==16:
                    move='gitGasp'
                    hit=.48 if slot else .59
                    extras=dict(look=other,headTo=other,headAmt=.91,hit=hit,
                                headKeys=[[0,0],[.83,0],[1.19,1],[1.5,1]])
                    face=[[0,'thoughtful'],[hit+.18,'surprised'],[hit+.5,'amazed'],[1.41,'smile' if slot else 'aha']]
                if num in [9,13]:
                    move='gitOffer'
                    extras.update(offer=1 if not slot else -1,delay=slot*.16,softPair=soft)
        elif slot>=0:
            if typing:
                move='gitType'
                extras.update(press=press[m],lookAt=[0,1.3,.67],headTo=[0,1.26,.72],headAmt=.57)
            elif num<21:
                extras.update(headTo=[sign*.3,1.25,.7],headKeys=[[0,.94],[min(.65,(z-a)*.8),.08]])
                move='idle' if close else 'react'
            if num==5 and not close:
                move='handTo'
                extras.update(target=[.15,1.21,.34],side='L',hs='point',keys=[[0,.25],[.39,1],[.74,.45]])
            face=[[0,'worried' if num in [11,20] else 'thoughtful' if num<21 else face],
                  [min(.46,(z-a)*.6),['flirt','proud','bright','warm'][i]]]
        if num==19 and kind=='split':
            move='gitWork'
            extras=dict(worker=slot,lookAt=[x,1.34,.71])
            face=[[0,'thoughtful'],[1.12+.23*slot,['proud','cool','bright','warm'][slot]]]
        if slot>=0 and num==20 and m!='B':
            move='gitRecoil' if m=='Y' else 'gitCover'
            face=[[0,'thoughtful'],[.29,'surprised' if m=='Y' else 'worried'],[.89,'worried' if m=='Y' else 'soft']]
        seg=dict(t0=a,t1=z,at=pos,yaw=yaw,move=move,face=face,cutPose=True,**extras)
        if pair and m in 'SB' and who!='SB': seg['ground']='gitPlatform'
        board['choreo'][key].append(seg)
save('storyboard',board)
save('coverage',dict(unit='frames on camera, nonexclusive',members=time,shots=mix))
print(time,mix)
