"""Build LET ME GO from the checked-in vocal timing and caption inputs."""
from pathlib import Path
import json, sys
from idol_motion_demo import cam, moods
root = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'src'))
from captions.build import build

song='03-memoryleak'
d=root/'songs'/song
build(d,root/'output'/song)
A,B='seol','bomi'
def save(name,data):
    (d/(name+'.json')).write_text(json.dumps(data,indent=1))
save('cast',dict(song=song,mode='female_duo',members=[A,B],center=A,parts=dict(default=B),
                 wardrobe=dict(default={A:'v2_soft_b',B:'v2_soft_a'})))
end=38.76
shots=[]
def cut(t,subject,y,dist,angle=0,arc=5,graph=False):
    target=f'{subject}:{y}'
    pair=subject=='group'
    off=[-.47,0,0] if graph else [0,0,0]
    p=dict(fov=49 if pair else 42,dist=max(dist,2.16 if pair else 1.15),
           offset=[0,-.24 if graph else -.05,0])
    if graph: p.update(dist=2.55,fov=53)
    p["to"] = dict(dist=p["dist"]*.96,az=angle+arc)
    if shots: shots[-1]['t1']=t
    shots.append(dict(t0=t,t1=end,set='conservatory',graph=graph,
        cam=cam(target,az=angle,dist=dist,fov=32,rel=False,offset=off,p=p,
                to=dict(az=angle+arc,dist=dist*.94)),))
def archive(t): cut(t,'group',1.23,2.44,0,0,True)
cut(0,'group',.87,.98,4)
cut(1.1,B,'face',1.01,-16)
cut(1.96,A,'face',1.02,16,-6)
cut(2.34,'group',.88,1.16,-5)
archive(2.8)
cut(4.68,A,'eyes',.83,29,-9)
cut(6,'group',1.29,1.85,12,-15)
archive(7.46)
cut(8.66,'group',1.02,2.63,-18,22)
archive(9.83)
archive(12)
cut(15.3,'group',1.39,1.54,-12,18)
archive(17.88)
cut(19.92,'group',1.34,1.68,12,-14)
archive(21.52)
cut(24.52,B,'face',.94,-22)
cut(25.26,'group',1.18,2.28,19,-22)
cut(26.65,'group',1.34,1.65,-6,12)
archive(28.36)
cut(30.18,A,'face',1.14,-12,11)
cut(31.34,B,1.32,1.61,-8)
cut(32.48,B,1.27,2.36,0,0,True)
cut(34.6,A,'face',.94,18)
cut(35.24,'group',1.4,1.6,-9,13)
cut(36.26,B,1.32,2.25,0,0,True)
ch={A:[],B:[]}
def act(t,a,b,x=.31,yaw=.4,walk=None,palm=None):
    for who,side,face in [(A,-1,a),(B,1,b)]:
        shift={0:('soft','thoughtful'),6:('warm','playful'),15.3:('smile','relieved'),19.92:('worried','thoughtful'),25.26:('soft','worried'),31.34:('soft','worried'),36.26:('soft','thoughtful')}.get(t)
        if shift: face=[[0,face],[1.05,shift[who==B]]]
        if ch[who]: ch[who][-1]['t1']=t
        s=dict(t0=t,t1=end,move='idle',ground='stage',face=face,at=[side*x,0],yaw=-side*yaw)
        if walk and (t<30 or who==A):
            s.update(move='walk',stride=walk)
        if who==palm: s.update(move='freeze',pose='cradle' if t in (15.3,34.6) else 'palm',side='L' if who==A else 'R')
        ch[who].append(s)
act(0,'thoughtful','worried')
act(2.8,'thoughtful','shy')
act(6,'curious','smile',palm=B)
act(8.66,'warm','smile',yaw=0,walk=.12)
act(9.83,'smile','warm')
act(12,'determined','soft',palm=A)
act(15.3,'warm','shy',.252,0,palm=B)
act(17.88,'thoughtful','curious')
act(19.92,'thoughtful','worried',.33,1.35)
act(21.52,'thoughtful','worried')
act(25.26,'worried','thoughtful',.32,1.45)
act(26.65,'soft','worried',.32,1.45)
act(28.36,'thoughtful','worried')
act(30.18,'relieved','worried',x=1.13,yaw=-.32,walk=.12)
act(31.34,'soft','thoughtful',1.13,.1,palm=B)
act(34.6,'smile','warm',.252,0,palm=B)
act(36.26,'soft','worried',1.13,.1,palm=B)
act(37.86,'soft','relieved',1.13,.1)
inter=[]
def contact(kind,start,stop,attack=.5,release=.5,reverse=False):

    inter.append(dict(type=kind,nearHands=False,a=B if reverse else A,b=A if reverse else B,t0=start,t1=stop,**{'in':attack,'out':release}))
contact('holdHands',-.6,3.17,.5,1.6)
contact('eyeContact',0,2.8)
contact('reach',6.2,7.85)
contact('eyeContact',6,8.55)
contact('holdHands',8.66,11.6)
contact('shoulderLean',15.3,17.88,.77,.55,True)
contact('eyeContact',19.92,21.52)
contact('fingertipTouch',19.92,21.52)
contact('fingertipTouch',25.26,26.65,.58,.48)
contact('eyeContact',26.65,28.36)
contact('fingertipTouch',26.65,28.36)
contact('shoulderLean',34.6,36.26,.55,.5,True)
night=dict(moods()[1],t=0,fade=.01,glow='#9986c9',glowAmt=.21,skyTop='#241831',skyHorizon='#725371',fog='#493551',
           rimA='#a9b8ca',rimB='#e4b5af',bloom=.27,particles=.23)
sb=dict(song=song,version=1,duration=end,world='memory',motion=dict(fix=True),
        start={k:dict(pos=v[0]['at'],yaw=v[0]['yaw']) for k,v in ch.items()},
        moods=[night,dict(moods()[1],t=36.27,fade=2.35,skyTop='#b9828b',bloom=.27)],
        shots=shots,choreo=ch,interactions=inter,
        singers={i:([A,B] if x=='d' else [A if x=='s' else B]) for i,x in enumerate('bsbdssbbdsbb')})
for k in 'science gd inserts tags flashes fades rings letterbox holos orbs whips spectacle'.split(): sb[k]=[]
save('storyboard',sb)
