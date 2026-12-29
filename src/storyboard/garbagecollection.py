"""LET ME GO v2.3. Cuts reset marks on the floor. Between cuts, FootPlan owns travel."""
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


def cue(who, t, move, x, yaw, face, z=0, **opts):
    track = ch[who]
    if track:
        track[-1]['t1'] = t
    # calm: no beat bounce for either performer (owner direction, v2.3)
    track.append(dict(t0=t, t1=end, move=move, at=[x,z], yaw=yaw, ground='stage', face=face,
                      calm=True, relaxedElbows=True, **opts))


def touch(kind, start, stop, attack=.5, release=.5, reverse=False, **opts):
    interactions.append(dict(type=kind, a=B if reverse else A, b=A if reverse else B,
                             t0=start, t1=stop, **{'in':attack,'out':release}, **opts))


# ---- Collector scenes. The couple stands on the left, the machine works on the floor to their right,
# and the board hangs above it (portrait: board on top, machine and crystals in front of the couple).
AX, BX = -1.78, -1.12
ROW = [-.42, -.06, .3, .66, 1.02, 1.38]
PROW = [-1.86, -1.61, -1.36, -1.11, -.86, -.61]


def pads(slots):
    return dict(pads=[[i, ROW[i], .2] for i in slots]), dict(pads=[[i, PROW[i], .5] for i in slots], scale=.66)


def scene(t, gc=None, *, board=True, target=None, dist=4.3, el=7, az=0, push=.97, ptarget=None, pdist=4.75):
    """One shot with the collector. gc = (landscape block, portrait overrides)."""
    if shots:
        shots[-1]['t1'] = t
    portrait = dict(target=ptarget or [-1.05,1.72,0], dist=pdist, fov=48, el=9, to=dict(dist=pdist*push))
    lens = cam(target or [0,.74,0], az=az, el=el, dist=dist, fov=33, shake=.04, rel=False, p=portrait,
               to=dict(az=az+2, dist=dist*push))
    loc = 'coast' if 7.9 < t < 8.86 else 'archive' if t >= 31.34 else 'roof'
    shots.append(dict(t0=t, t1=end, set=loc, graph=board, cam=lens, sub='bc'))
    if gc:
        shots[-1]['gc'] = dict(gc[0], p=gc[1])


def machine(slots, path, ppath, **opts):
    land, port = pads(slots)
    return dict(land, path=path, scale=.9, **opts), dict(port, path=ppath)


def watch(t, fa, fb, *, a=None, b=None, turn=.62, down=.1):
    """Both watch the work. Weight and gaze shift; hands stay low."""
    cue(A,t,'attend',AX,.16,fa,-.06,turn=turn,down=down,lookAt=[.6,.7,.5],**(a or {}))
    cue(B,t,'attend',BX,.02,fb,.04,turn=turn,down=down,lookAt=[.6,.7,.5],**(b or {}))


def embrace(t, stop):
    cue(A,t,'gather',-.16,0,'thoughtful',z=-.265)
    cue(B,t,'gather',0,0,'worried')
    ch[A][-1]['relaxedElbows'] = False
    ch[B][-1]['relaxedElbows'] = False
    touch('backHug',t,stop,.48,.44,waistSpan=.136)


HP = 1.5708
# Cold open. An unhurried walk, hands joined low between them, BOMI half a step behind.
shot(0,1.08,2.75,-23,16)
shot(.79,'seol:face',1.05,-30,11)
shot(1.39,'bomi:face',1.12,-18,8)
shot(1.94,1.04,1.9,8,-10,vertical=2.6,push=1.3)
cue(A,0,'stroll',-.34,-.1,[[0,'thoughtful'],[1.25,'worried']],stride=.33,phase=.35)
cue(B,0,'stroll',.34,-.1,'worried',-.02,stride=.32,phase=.35,lead='R',look=A)
touch('holdHands',-.62,2.27,.5,.8,forward=.17,reach=.95)
touch('reach',2.3,2.8,.3,.2,True,sideA='R')

# The collector rolls in and takes P and Q, which nothing references any more.
arrive = machine([0,1],[[2.8,1.9,-.42,-1.15],[3.75,.48,-.36,-.6]],[[2.8,.35,.2,-1.1],[3.75,-1.12,.62,-1.2]])
scene(2.8,arrive,board=False,target=[-.3,.66,0],dist=4.1,el=10,push=.93,ptarget=[-1.05,1.32,.2],pdist=4.2)
scene(3.56,arrive)
watch(2.8,[[0,'curious'],[1.25,'surprised'],[1.9,'soft']],[[0,'surprised'],[1.3,'amazed'],[2.2,'warm']],b=dict(gesture='hold'))

# They walk toward each other. The crystal passes at waist height.
shot(6,1.05,3.85,-12,18,vertical=4.5,push=.76)
shot(6.78,'bomi:face',1.1,-42,12)
shot(7.12,1.16,1.95,4,-7,vertical=2.45)
cue(A,6,'stroll',-1.0,HP-.2,'curious',stride=.31,phase=.4,look=B)
cue(B,6,'stroll',1.0,-HP+.2,[[0,'playful'],[.63,'laugh']],stride=.31,phase=.1,arms='carry',look=A)
cue(A,7.12,'exchange',-.35,1.02,'warm',receiver=True,look=B)
cue(B,7.12,'exchange',.35,-1.02,'smile',look=A)
touch('eyeContact',7.12,7.95,.23,.2)
nap = machine([0],[[7.95,1.75,-.55,-.5]],[[7.95,-.1,-.15,-.5]],asleep=True)
scene(7.95,nap)
watch(7.95,'warm','smile',a=dict(gesture='present'))
shot(8.86,1.05,3.5,24,-34,vertical=3.5,push=.84)
shot(9.99,'seol:face',1.22,12,10)
cue(A,8.86,'stroll',-.34,0,[[0,'smile'],[.84,'laugh']],stride=.33,phase=.2,look=B)
cue(B,8.86,'stroll',.34,0,'playful',-.05,stride=.33,phase=.2,lead='R',look=A)
touch('holdHands',8.2,10.9,.35,.31,forward=.1,reach=.95)

# Mark. The machine passes along the row; its beam follows the same visit order as the board.
everything = range(6)
scene(10.47,machine(everything,[[10.47,1.98,-.55,-.4]],[[10.47,-.3,.3,-.5]]))
watch(10.47,'curious','thoughtful',b=dict(gesture='present',delay=.25))
scene(12,machine(everything,[[12,-.3,-.45,HP],[15.52,1.3,-.45,HP]],[[12,-.3,.3,-.75],[15.52,-.3,.3,-.6]]),push=.95)
watch(12,[[0,'curious'],[1.6,'amazed']],[[0,'curious'],[.9,'smile']],a=dict(gesture='present',delay=.9))

# Sunset. They walk up to each other with quiet, open hands, slow down and stop.
shot(15.52,1.1,3.45,14,-26,vertical=4.9,push=.78)
cue(A,15.52,'stroll',-1.0,HP-.16,'smile',stride=.34,phase=.5,arms='welcome',look=B)
cue(B,15.52,'stroll',1.0,-HP+.16,'smile',stride=.34,phase=.2,arms='welcome',look=A)
shot(16.48,1.2,2.6,-10,18,vertical=3.3,push=.86)
cue(A,16.48,'stroll',-.66,1.0,'warm',stride=.2,endYaw=1.2,stop=.7,phase=.3,arms='welcome',look=B)
cue(B,16.48,'stroll',.66,-1.0,'playful',stride=.2,endYaw=-1.2,stop=.7,phase=.6,arms='welcome',look=A)
touch('eyeContact',16.6,17.88,.4,.2)

# Cycle. X and Y still point at each other, but the machine finds no way in from Root.
middle = [2,3]
scene(17.88,machine(middle,[[17.88,1.6,-.4,-.8]],[[17.88,-.36,.35,-.8]]))
watch(17.88,'thoughtful',[[0,'curious'],[1.5,'worried']],b=dict(gesture='hold',delay=.6))
work = machine(everything,[[20.4,1.95,-.5,-.5],[22.9,.48,-.46,0]],[[20.4,-.3,.3,-.6]])
scene(20.4,work)
watch(20.4,[[0,'thoughtful'],[1.7,'worried']],'worried',a=dict(gesture='present',delay=.3),b=dict(gesture='hold',delay=-1))
closeup = (work[0], dict(pads=[[i,-2.2+.46*i,.98] for i in everything], scale=.74, path=[[23.1,-1.05,.34,.0]]))
scene(23.1,closeup,board=False,target=[-.15,.68,0],dist=3.75,el=10,push=.93,ptarget=[-1.05,1.2,.3],pdist=3.9)
scene(24.3,work)
watch(23.1,[[0,'worried'],[.6,'surprised'],[1.4,'thoughtful']],[[0,'worried'],[.5,'surprised'],[1.5,'soft']],b=dict(gesture='hold',delay=-1))

# A second attempt to stay together, the one embrace, and the separation.
shot(25.26,1.09,3.34,-26,16,vertical=3.97,push=.82)
cue(A,25.26,'stroll',-.48,-.1,'thoughtful',stride=.2,stop=.6,phase=.3)
cue(B,25.26,'stroll',.52,-.42,'worried',-.55,stride=.36,phase=.4,look=A)
shot(26.09,1.22,1.9,-34,-14,vertical=1.9)
embrace(26.09,27.25)
shot(27.25,1.1,2.5,2,6,vertical=2.95,push=1.3)
cue(A,27.25,'stroll',-.34,-1.06,'thoughtful',stride=.34,phase=.3)
cue(B,27.25,'plead',.3,-.8,'worried',look=A)

reuse = machine(everything,[[28.36,1.98,-.55,-.45]],[[28.36,-.3,.3,-.5]])
scene(28.36,reuse)
watch(28.36,'thoughtful',[[0,'curious'],[1,'soft']])
shot(30.27,'seol:face',1.55,-29,24,push=.8)
cue(A,30.27,'stroll',-.85,-.8,'worried',stride=.32,arms='farewell')
cue(B,30.27,'plead',1.48,-.85,'thoughtful',look=A)

# The last shared image cuts directly to the empty place beside BOMI.
def alone(t, x=0, yaw=-.19, **opts):
    cue(A,t,'attend',-6,0,'soft')
    cue(B,t,'keepsake',x,yaw,[[0,'soft'],[.58,'thoughtful'],[1.42,'worried'],[2.69,'shy']],**opts)

shot(31.34,'bomi:1.25',1.85,-30,22)
alone(31.34)
# The machine reads her crystal, follows the reference back to Root, and has to leave it with her.
scene(32.49,(dict(path=[[32.49,.25,.42,-HP-.1],[33.2,-.42,.36,-HP-.12]],scan='gem'),
             dict(path=[[32.49,-.1,.5,-HP+.2],[33.2,-.5,.46,-HP+.2]],scale=.9)))
alone(32.49,-1.25,.42,lookAt=[-.3,.6,.4])
shot(34.76,1.38,1.6,-10,18,vertical=1.95)
cue(A,34.76,'gather',-.35,1.02,[[0,'warm'],[.48,'laugh']])
cue(B,34.76,'gather',.35,-1.02,[[0,'shy'],[.45,'smile']])
touch('eyeContact',34.76,35.87,.24,.16)
leave = (dict(path=[[35.87,.95,-.75,HP-.3],[38.76,2.5,-1.35,HP+.25]]),
         dict(path=[[35.87,.6,-.85,HP-.5],[38.76,1.35,-1.9,HP+.4]]))
shot(35.87,'bomi:1.2',2.35,18,-26,vertical=2.5,push=.82)
shots[-1]['gc'] = dict(leave[0],p=leave[1])
shot(37.39,'bomi:1.3',1.65,-16,8,vertical=1.8,push=.84)
shots[-1]['gc'] = dict(leave[0],p=leave[1])
alone(35.87)

night = dict(moods()[1], t=0, fade=.01, glow='#7974a0', glowAmt=.15, skyTop='#120f25',
             skyHorizon='#3e345a', fog='#392837', rimA='#b5bbea', rimB='#ffa6b0', bloom=.24, particles=.14)
day = dict(moods()[1], fogDensity=.05, fog='#ffd6c5',skyTop='#79b7eb',skyHorizon='#ffe1c0',bloom=.26)
sunset = dict(day,skyHorizon='#ffab73',skyTop='#804b78',fog='#ffb18b',rimA='#ffb47c')
light = [night]+[dict(m,t=t,fade=.025) for t,m in [(5.98,day),(10.45,night),(15.5,sunset),(17.86,night),(34.74,sunset),(35.85,night)]]
sb = dict(song=song,version=2,duration=end,world='memory',exactCuts=True,motion=dict(fix=True),
          start={k:dict(pos=v[0]['at'],yaw=v[0]['yaw']) for k,v in ch.items()},
          moods=light,shots=shots,choreo=ch,interactions=interactions,
          singers={i:([A,B] if x=='d' else [A if x=='s' else B]) for i,x in enumerate('bsbdssbbdsbb')})
for k in 'science gd inserts tags flashes fades rings letterbox holos orbs whips spectacle'.split():
    sb[k]=[]
(d/'storyboard.json').write_text(json.dumps(sb,indent=1))
