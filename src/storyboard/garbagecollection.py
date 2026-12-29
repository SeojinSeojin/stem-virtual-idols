"""LET ME GO v2. Cuts reset marks on the floor. Between cuts, FootPlan owns travel."""
from pathlib import Path
import json
import sys
from idol_motion_demo import cam, moods

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root/'src'))
from captions.build import build

song = '03-memoryleak'
d = root/'songs'/song
build(d, root/'output'/song)
A, B = 'seol', 'bomi'
end = 38.76
shots, interactions = [], []
ch = {A: [], B: []}


def shot(t, focus, dist, az=0, arc=0, *, vertical=None, el=5, graph=False, push=.93):
    if shots:
        shots[-1]['t1'] = t
    pair = type(focus) != str
    target = f'group:{focus}' if pair else focus
    vd = vertical or (max(2.1, dist*1.15) if pair else dist*1.17)
    portrait = dict(dist=vd, fov=48 if pair else 40, to=dict(dist=vd*push, az=az+arc*.6))
    lens = cam(target, az=az, el=el, dist=dist, fov=33, shake=.06,
               rel=False, p=portrait, to=dict(az=az+arc, dist=dist*push))
    location = ('coast' if 6 <= t < 8 else 'promenade' if 8.86 <= t < 10.47 else
                'pier' if 15.52 <= t < 17.88 or 34.76 <= t < 35.87 else
                'archive' if t >= 31.34 else 'roof')
    shots.append(dict(t0=t, t1=end, set=location,
                      graph=graph, cam=lens, sub='bc'))


def diagram(t):
    shot(t, 1.1, 4, graph=True)


def cue(who, t, move, x, yaw, face, z=0, **opts):
    track = ch[who]
    if track:
        track[-1]['t1'] = t
    if move in ('plead','keepsake') or opts.get('arms') == 'welcome':
        opts['relaxedElbows'] = True
    track.append(dict(t0=t, t1=end, move=move, at=[x,z], yaw=yaw,
                      ground='stage', face=face, **opts))


def touch(kind, start, stop, attack=.5, release=.5, reverse=False, **opts):
    interactions.append(dict(type=kind, a=B if reverse else A, b=A if reverse else B,
                             t0=start, t1=stop, **{'in':attack,'out':release}, **opts))


def graph_block(t):
    # Neutral off-camera blocking prevents crossing the stage between unrelated shots.
    for who, x in [(A,-1.6),(B,1.6)]:
        cue(who,t,'react',x,0,'thoughtful')


def embrace(t, stop, happy):
    cue(A,t,'gather',-.16,0,[[0,'warm'],[.6,'laugh']] if happy else 'thoughtful',z=-.265)
    cue(B,t,'gather',0,0,[[0,'smile'],[.64,'shy']] if happy else 'worried')
    touch('backHug',t,stop,.48,.44,waistSpan=.118)


# Cold open. SEOL accelerates while BOMI trails a step behind.
shot(0,1.14,2.45,-23,21)
shot(.79,'seol:face',1.05,-30,11)
shot(1.39,'bomi:face',1.12,-18,8)
shot(1.94,1.04,1.64,8,-13,vertical=2.42,push=1.36)
cue(A,0,'walk',-.31,-.26,[[0,'thoughtful'],[1.25,'worried']],stride=.195)
cue(B,0,'walk',.31,-.12,'worried',stride=.15,look=A)
touch('holdHands',-.62,2.27,.5,1.17,forward=.217,reach=.91)
touch('reach',2.24,2.8,.28,.22,True,sideA='R')
diagram(2.8)
graph_block(2.8)

# The crystal passes from BOMI's right palm to SEOL's left palm.
shot(6,1.05,3.85,-12,21,vertical=4.5,push=.73)
shot(6.78,'bomi:face',1.1,-42,12)
shot(7.12,1.28,1.73,6,-9)
cue(A,6,'walk',-.92,1.28,'curious',stride=.215,look=B)
cue(B,6,'walk',.92,-1.28,[[0,'playful'],[.63,'laugh']],stride=.215,arms='offer',relaxOffer=True,look=A)
cue(A,7.12,'exchange',-.326,.58,'warm',receiver=True)
cue(B,7.12,'exchange',.326,-.58,'smile')
touch('eyeContact',7.12,7.95,.23,.2)
diagram(7.95)
graph_block(7.95)
shot(8.86,1.05,3.4,30,-47,vertical=3.24,push=.79)
shot(9.99,'seol:face',1.22,12,10)
cue(A,8.86,'walk',-.335,0,[[0,'smile'],[.84,'laugh']],stride=.218,look=B)
cue(B,8.86,'walk',.335,0,'playful',-.13,stride=.25,look=A)
touch('holdHands',8.86,10.47,.35,.31,forward=.218,reach=.91)
diagram(10.47)
graph_block(10.47)

# Coordinated open-arm turn into the mirrored step turn.
shot(15.52,1.1,3.45,14,-34,vertical=3.65,push=.73)
cue(A,15.52,'walk',-.95,1.18,'laugh',stride=.26,arms='welcome',look=B)
cue(B,15.52,'walk',.95,-1.18,'smile',stride=.26,arms='welcome',look=A)
shot(16.48,1.27,2.94,-12,26,vertical=3.6,push=.88)
cue(A,16.48,'walk',-.64,.38,'laugh',stride=.16,endYaw=1.2,arms='welcome',look=B)
cue(B,16.48,'walk',.64,-.38,'playful',stride=.16,endYaw=-1.2,arms='welcome',look=A)
diagram(17.88)
graph_block(17.88)

# A second attempt to stay together. Hold the retreat in one travelling two-shot.
shot(25.26,1.09,3.34,-26,21,vertical=3.97,push=.79)
cue(A,25.26,'walk',-.48,-.17,'thoughtful',stride=.11)
cue(B,25.26,'walk',.62,-.68,'worried',-.5,stride=.315,look=A)
shot(26.09,1.28,1.79,-39,-22,vertical=1.68)
embrace(26.09,27.25,False)
shot(27.25,1.15,2.38,2,8,vertical=2.83,push=1.4)
cue(A,27.25,'walk',-.29,-1.06,'thoughtful',stride=.285)
cue(B,27.25,'plead',.29,-.73,'worried',look=A)
diagram(28.36)
graph_block(28.36)
shot(30.27,'seol:face',1.55,-29,30,push=.76)
cue(A,30.27,'walk',-.85,-.8,'worried',stride=.207,arms='farewell')
cue(B,30.27,'plead',1.48,-.85,'thoughtful',look=A)

# The last shared image cuts directly to the empty place beside BOMI.
def alone(t):
    cue(A,t,'react',-5,0,'soft')
    cue(B,t,'keepsake',0,-.19,[[0,'soft'],[.58,'thoughtful'],[1.42,'worried'],[2.69,'shy']])

shot(31.34,'bomi:1.31',1.73,-34,30)
alone(31.34)
diagram(32.49)
graph_block(32.49)
shot(34.76,1.45,1.49,-12,24,vertical=1.82)
cue(A,34.76,'gather',-.35,1.02,[[0,'warm'],[.48,'laugh']],relaxedElbows=True)
cue(B,34.76,'gather',.35,-1.02,[[0,'shy'],[.45,'smile']],relaxedElbows=True)
touch('eyeContact',34.76,35.87,.24,.16)
shot(35.87,'bomi:1.29',1.95,18,-42,vertical=2.05,push=.78)
shot(37.39,'bomi:1.35',1.56,-21,8,vertical=1.72,push=.82)
alone(35.87)

night = dict(moods()[1], t=0, fade=.01, glow='#7974a0', glowAmt=.15, skyTop='#120f25',
             skyHorizon='#3e345a', fog='#392837', rimA='#b5bbea', rimB='#ffa6b0', bloom=.24, particles=.14)
day = dict(moods()[1], fogDensity=.05, fog='#ffd6c5',skyTop='#79b7eb',skyHorizon='#ffe1c0',bloom=.26)
sunset = dict(day,skyHorizon='#ffab73',skyTop='#804b78',fog='#ffb18b',rimA='#ffb47c')
light = [night]+[dict(m,t=t,fade=.025) for t,m in [(5.8,day),(15.3,sunset),(17.9,night),(34.65,sunset),(35.8,night)]]
sb = dict(song=song,version=2,duration=end,world='memory',motion=dict(fix=True),
          start={k:dict(pos=v[0]['at'],yaw=v[0]['yaw']) for k,v in ch.items()},
          moods=light,shots=shots,choreo=ch,interactions=interactions,
          singers={i:([A,B] if x=='d' else [A if x=='s' else B]) for i,x in enumerate('bsbdssbbdsbb')})
for k in 'science gd inserts tags flashes fades rings letterbox holos orbs whips spectacle'.split():
    sb[k]=[]
(d/'storyboard.json').write_text(json.dumps(sb,indent=1))
