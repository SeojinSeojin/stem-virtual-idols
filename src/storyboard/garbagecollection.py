"""LET ME GO v2.6. Cuts reset marks on the floor. Between cuts, FootPlan owns travel."""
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
    arc *= .35  # nearly locked cameras: the performers move, not the lens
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
ROOT = [-2.05, -.12]


def scene(t, gc=None, *, board=True, target=None, dist=4.8, el=8, az=0, push=.97, ptarget=None, pdist=4.75, pel=9, sweepAz=2):
    """One shot with the collector or the links. gc = (landscape block, portrait overrides)."""
    if shots:
        shots[-1]['t1'] = t
    portrait = dict(target=ptarget or [-1.05,1.72,0], dist=pdist, fov=48, el=pel, to=dict(dist=pdist*push))
    lens = cam(target or [.28,.8,0], az=az, el=el, dist=dist, fov=33, shake=.04, rel=False, p=portrait,
               to=dict(az=az+sweepAz, dist=dist*push))
    loc = 'coast' if 6 <= t < 8.86 else 'pier' if 15.52 <= t < 17.88 else 'archive' if t >= 31.34 else 'roof'
    shots.append(dict(t0=t, t1=end, set=loc, graph=board, cam=lens, sub='bc'))
    if gc:
        shots[-1]['gc'] = dict(gc[0], p=gc[1])


def machine(path, ppath, scale=.95, pscale=.8, land={}, port={}, **both):
    """Collector path per format, plus fields for both (tie, wind) or one format (land, port)."""
    return dict(both, path=path, scale=scale, **land), dict(path=ppath, scale=pscale, **port)


def tie(a, b, **opts):
    """The performers are the objects: name above the head, cords for the references."""
    return dict(dict(who={A:a, B:b}, root=ROOT), **opts)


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
# Cold open. Locked frames: the cord between their wrists, two tight faces, then the cord tightens and snaps.
shot(0,.92,2.35,0,0,vertical=3.0,push=1)
shot(.95,'seol:eyes',.66,-14,0,vertical=.72,el=2,push=1)
shot(1.55,'bomi:eyes',.66,14,0,vertical=.72,el=2,push=1)
shot(2.12,.8,1.6,0,0,vertical=2.75,push=1)
cue(A,0,'stroll',-.4,.04,[[0,'thoughtful'],[1.0,'worried']],stride=.31,phase=.35,swing=.12)
cue(B,0,'stroll',.4,-.04,[[0,'soft'],[1.55,'worried']],stride=.31,phase=.35,lead='R',swing=.12)
cue(A,2.12,'stroll',-.42,-.25,'worried',.02,stride=.4,phase=.35,swing=.08)
cue(B,2.12,'stroll',.42,-.1,'surprised',-.02,stride=.16,stop=.4,phase=.35,lead='R',swing=.08)

# The collector rolls in and takes P and Q, which nothing references any more. The couple backs away from it.
floating = dict(pads=[[0,-.28,.15,.78],[1,.14,.15,.78]],gem=2.1), dict(pads=[[0,-.55,.3,.98],[1,-.2,.3,.98]],gem=1.8)
arrive = machine([[2.8,2.35,-.4,-1.2],[3.7,.86,.0,-1.2]],[[2.8,.5,.25,-1.1],[3.7,.1,.45,-1.0]],land=floating[0],port=floating[1])
scene(2.8,arrive,board=False,target=[-.1,.8,0],dist=4.1,el=8,push=.96,ptarget=[-.85,1.2,.2],pdist=4.2)
cue(A,2.8,'stroll',-1.52,.5,[[0,'curious'],[.22,'surprised']],-.02,stride=-.24,go=.24,stop=.25,startle=.2,lookAt=[.9,.8,-.1])
cue(B,2.8,'stroll',-.9,.45,[[0,'curious'],[.16,'surprised']],.04,stride=-.3,go=.18,stop=.25,startle=.14,lookAt=[.9,.8,-.1])
scene(3.56,arrive,ptarget=[-.95,1.72,0])
cue(A,3.56,'attend',-1.72,.3,[[0,'worried'],[.44,'surprised'],[1.7,'thoughtful']],-.02,turn=.6,down=0,startle=.46,away=.5,lookAt=[.2,.8,.3])
cue(B,3.56,'attend',-1.08,.2,[[0,'worried'],[.44,'surprised'],[1.6,'worried']],.04,turn=.6,down=0,startle=.42,away=1,lookAt=[.2,.8,.3])

# The heap is a real place between them. A free slot lights up, chips gather, and object A grows out of it:
# sprouting on '태어나는' (6.84), complete at 7.86, then it floats up between them on 'heap' (8.28).
nest = (dict(heap=[0,.12]), {})
def birth(t, target, dist, el, az, push, ptarget, pdist, pel):
    scene(t,nest,board=False,target=target,dist=dist,el=el,az=az,push=push,ptarget=ptarget,pdist=pdist)
    shots[-1]['cam']['p']['el'] = pel
birth(6,[0,.6,0],3.9,8,-4,.95,[0,.85,0],5.3,8)
birth(6.84,[0,.3,.14],2.05,20,-8,.94,[0,.3,.14],2.7,20)
birth(7.62,[0,.82,.05],3.2,7,3,.97,[0,.85,0],4.3,8)
cue(A,6,'stroll',-1.16,HP-.12,'curious',stride=.38,stop=.45,phase=.4,look=B)
cue(B,6,'stroll',1.16,-HP+.12,'curious',stride=.38,stop=.45,phase=.1,look=A)
cue(A,6.84,'attend',-.8,1.08,[[0,'curious'],[.75,'amazed'],[1.4,'smile']],turn=-.12,down=.2,gesture='present',delay=.45,lookAt=[0,.7,.18])
cue(B,6.84,'attend',.8,-1.08,[[0,'curious'],[.7,'amazed'],[1.3,'laugh']],turn=.12,down=.2,gesture='present',delay=.6,lookAt=[0,.7,.18])
shot(8.86,1.05,3.5,24,-34,vertical=3.5,push=.84)
shot(9.99,'seol:face',1.22,12,10)
cue(A,8.86,'stroll',-.34,0,[[0,'smile'],[.84,'laugh']],stride=.33,phase=.2,look=B)
cue(B,8.86,'stroll',.34,0,'playful',-.05,stride=.33,phase=.2,lead='R',look=A)
touch('holdHands',8.86,10.9,.02,.31,forward=.1,reach=.95)

# Mark. SEOL is A and BOMI is B. The light runs Root -> SEOL (13.03) -> BOMI (14.21) along the cords.
MA, MB = -1.42, -.58
marked = tie('A','B')
def pair(t, fa, fb, a=None, b=None):
    cue(A,t,'attend',MA,.1,fa,-.02,**dict(dict(turn=.45,down=.02),**(a or {})))
    cue(B,t,'attend',MB,.0,fb,.02,**dict(dict(turn=.45,down=.02),**(b or {})))
view = dict(ptarget=[-1.12,2.0,0],pdist=5.2)
scene(10.47,machine([[10.47,2.3,-.2,-.9],[11.9,1.05,.05,-1.15]],[[10.47,.2,.6,-.9]],tie=marked),**view)
pair(10.47,'curious','thoughtful',b=dict(gesture='present',delay=.25))
scene(12,machine([[12,1.05,.05,-1.15]],[[12,-.3,.75,-1.3],[15.52,-.2,.75,-1.2]],tie=marked),board=False,
     target=[-.62,1.0,0],dist=3.7,el=5,push=.94,ptarget=[-1.0,1.18,0],pdist=4.4,pel=7)
pair(12,[[0,'curious'],[1.03,'amazed'],[2.2,'smile']],[[0,'worried'],[2.2,'amazed'],[2.7,'laugh']],a=dict(turn=-.35),b=dict(turn=-.45,gesture='hold',delay=1.4))
scene(14.36,machine([[14.36,1.05,.05,-1.15]],[[14.36,-.2,.75,-1.2]],tie=marked),**view)
pair(14.36,'smile',[[0,'laugh'],[.6,'soft']],b=dict(gesture='hold',delay=-1))

# Reachable survives. The draught drags BOMI towards the intake; SEOL, tied to Root, holds on. The light reaches BOMI on
# '살아남아' (16.98) and she is pulled back in.
saved = tie('A','B',save=16.98,root=[-1.75,-.25])
def pull(**o): return machine([[15.52,2.05,.0,-HP],[16.9,2.05,.0,-HP],[17.88,2.5,-.2,-HP]],[[15.52,1.15,.35,-HP+.1],[16.9,1.15,.35,-HP+.1],[17.88,1.6,.2,-HP]],tie=saved,wind=15.52,windEnd=17.0,scraps=True,**o)
scene(15.52,pull(),board=False,target=[.3,.95,0],dist=4.0,el=5,push=.93,ptarget=[-.1,1.1,0],pdist=4.5,pel=7)
cue(A,15.52,'stroll',-.72,1.0,[[0,'surprised'],[.5,'determined']],stride=.12,pace=.46,stop=.3,phase=.3,look=B)
cue(B,15.52,'stroll',.12,-1.0,[[0,'surprised'],[.5,'anguished']],stride=-.13,pace=.46,stop=.3,phase=.5,look=A)
touch('holdHands',15.52,17.88,.02,.02,forward=.12,reach=.97)
scene(16.48,pull(),board=False,target=[-.1,1.3,0],dist=2.35,el=3,push=.9,ptarget=[-.13,1.3,0],pdist=3.1,pel=4)
cue(A,16.48,'stroll',-.56,1.0,[[0,'determined'],[.62,'warm']],stride=.06,stop=.8,phase=.3,look=B)
cue(B,16.48,'stroll',.42,-1.0,[[0,'anguished'],[.5,'amazed'],[.95,'laugh']],stride=.2,go=.1,stop=.5,phase=.3,look=A)

# Cycle. They are X and Y and point at each other. Root lets go on '끊기면' (20.42) and both lights go out.
cycle = tie('X','Y',point=True)
far = [[17.88,2.3,-.4,-1.0]], [[17.88,.6,.4,-1.0]]
scene(17.88,(dict(tie=cycle),{}),board=False,target=[-1.0,1.12,0],dist=3.1,el=4,push=.94,ptarget=[-1.02,1.16,0],pdist=4.0,pel=5)
PX, PY = -1.6, -.34
def point(t, fa, fb, **o):
    cue(A,t,'pointer',PX,1.22,fa,hand='L',look=B,**o)
    cue(B,t,'pointer',PY,-1.22,fb,hand='R',look=A,**o)
point(17.88,[[0,'curious'],[.7,'playful']],[[0,'smile'],[.7,'proud']])
scene(19.38,(dict(tie=cycle),{}),**view)
point(19.38,[[0,'soft'],[1.04,'surprised']],[[0,'soft'],[1.04,'surprised'],[1.5,'worried']])
alonePair = tie('X','Y')
scene(21.3,(dict(tie=alonePair),{}),board=False,target=[-1.0,1.38,0],dist=1.95,el=3,push=.93,ptarget=[-1.0,1.4,0],pdist=2.6,pel=3)
cue(A,21.3,'attend',-1.28,.25,[[0,'worried'],[.75,'surprised']],turn=.5,startle=.8,away=.3,lookAt=[1.6,.9,.6])
cue(B,21.3,'attend',-.72,.05,[[0,'worried'],[.7,'surprised']],turn=.5,startle=.76,away=.6,lookAt=[1.6,.9,.6])

# Sweep. The machine comes for them; the markers are torn away at 23.56 while they back off and run.
hunt = machine([[22.4,2.3,-.1,-1.4],[23.2,1.02,.05,-1.4]],[[22.4,.6,.55,-1.1],[23.2,.1,.6,-1.1]],scale=1.05,pscale=.85,tie=alonePair,wind=22.75,windEnd=24.25)
scene(22.4,hunt,board=False,target=[-.25,.98,0],dist=3.9,el=6,push=.95,ptarget=[-.75,1.15,.1],pdist=4.0,pel=7)
cue(A,22.4,'stroll',-1.1,.85,[[0,'worried'],[.3,'surprised'],[1.1,'anguished']],.1,stride=-.3,go=.42,stop=.3,rest=.1,startle=.12,lookAt=[1,.9,.2])
cue(B,22.4,'stroll',-.35,.95,[[0,'surprised'],[.8,'anguished']],-.18,stride=-.36,pace=.46,go=.3,stop=.3,rest=.1,startle=.05,lookAt=[1,.9,.2])
scene(24.14,machine([[24.14,1.02,.05,-1.4],[25.26,1.6,-.2,-1.1]],[[24.14,.1,.6,-1.1]],scale=1.05,pscale=.85))
cue(A,24.14,'attend',-1.62,.35,[[0,'surprised'],[.5,'worried']],.1,turn=.6,startle=-.5,away=.4,lookAt=[1,.7,.3])
cue(B,24.14,'attend',-1.0,.12,[[0,'anguished']],-.1,turn=.6,startle=-.5,away=.3,lookAt=[1,.7,.3])

# The farewell, all from the front and close. BOMI holds SEOL from behind; SEOL slips out and walks towards us.
def front(t, focus, dist, vertical, az=0, drift=0, el=3, push=.92, pfocus=None):
    shot(t,focus,dist,az,drift,vertical=vertical,el=el,push=push)
    if type(focus) != str or focus.startswith('group'): shots[-1]['cam']['fov'] = 30
front(25.26,'seol:face',1.5,1.45,-10,10)
cue(A,25.26,'stroll',.02,0,[[0,'worried'],[.4,'anguished']],.25,stride=.26,pace=.62,stop=.4)
cue(B,25.26,'yearn',-.36,.3,'anguished',-.5,delay=-.4,look=A)
front(26.09,1.38,1.3,1.6,-14,8,push=.88)
cue(B,26.09,'gather',-.17,0,[[0,'anguished']],-.265)
cue(A,26.09,'gather',0,0,[[0,'worried'],[.6,'anguished']])
for k in (A,B): ch[k][-1]['relaxedElbows'] = False
touch('backHug',26.09,27.46,.3,.02,reverse=True,waistSpan=.18)
front(26.86,'bomi:eyes',.8,.92,-14,6,push=.9)
front(27.44,1.26,2.1,2.5,-6,8,push=.86)
cue(A,27.44,'stroll',.16,.1,'anguished',.12,stride=.3,pace=.58)
cue(B,27.44,'yearn',-.28,.28,'anguished',-.4,delay=-.12,look=A)
front(27.9,'seol:eyes',.74,.82,8,-6,push=.94)

# Nobody calls free; the space comes back and gets reused. A captured dance (tools/mocap), two new objects on the beat.
slots = dict(pads=[[2,-1.35,-.25,1.25],[3,1.35,-.25,1.25]],gem=2.3), dict(pads=[[2,-.62,-.5,2.05],[3,.62,-.5,2.05]],gem=2.1)
scene(28.36,slots,board=False,target=[0,.88,0],dist=3.75,el=4,push=.95,ptarget=[0,1.05,0],pdist=4.3,pel=5)
dance = dict(clipStart=0,clipRate=.86,clipOpen=[[28.45,29.4,9]])  # rate and start put the captured accents on the song's beats
cue(A,28.36,'attend',-.57,0,[[0,'smile'],[1.5,'bright']],clip='songs/03-memoryleak/motion/dance_seol.json',**dance)
cue(B,28.36,'attend',.57,0,[[0,'bright'],[1.5,'laugh']],clip='songs/03-memoryleak/motion/dance_bomi.json',**dance)
scene(29.85,slots,board=False,target=[0,1.02,0],dist=3.0,el=3,push=.94,ptarget=[0,1.12,0],pdist=3.7,pel=4)

# The last shared image cuts directly to the empty place beside BOMI.
def alone(t, x=0, yaw=-.19, **opts):
    cue(A,t,'attend',-6,0,'soft')
    cue(B,t,'keepsake',x,yaw,[[0,'soft'],[.58,'thoughtful'],[1.42,'worried'],[2.69,'anguished']],**opts)

shot(31.34,'bomi:1.3',1.6,-14,16)
alone(31.34)
# The machine reads her crystal, follows the reference back to Root, and has to leave it with her.
scene(32.49,(dict(path=[[32.49,.25,.42,-HP-.1],[33.2,-.42,.36,-HP-.12]],scan='gem'),
             dict(path=[[32.49,-.1,.5,-HP+.2],[33.2,-.5,.46,-HP+.2]],scale=.9)))
alone(32.49,-1.25,.42,lookAt=[-.3,.6,.4])
shot(34.76,1.42,1.2,-6,12,vertical=1.5)
cue(A,34.76,'attend',-.21,1.02,[[0,'warm'],[.48,'laugh']])
cue(B,34.76,'attend',.21,-1.02,[[0,'shy'],[.45,'smile']])
touch('eyeContact',34.76,35.87,.24,.16)
touch('holdHands',34.76,35.895,.02,.02)
# "The you I could not release", cut back and forth on the beat: BOMI, held by every reference that was never dropped, and
# SEOL, on her back on a dark floor, still reaching up with the cord from the opening on her wrist.
GC_LAST = (dict(path=[[35.87,1.25,-.55,HP-.5],[38.76,2.5,-1.0,HP+.25]]),
           dict(path=[[35.87,.6,-.6,HP-.5],[38.76,1.4,-1.5,HP+.4]],scale=.8))


def bound(t, **view):
    scene(t,GC_LAST,board=False,**view)
    shots[-1]['bind'] = B


def fallen(t, fov, pfov, **view):
    scene(t,board=False,**view)
    shots[-1]['cam']['fov'] = fov; shots[-1]['cam']['p']['fov'] = pfov  # longer lens: the camera may not come closer
    shots[-1].update(set='roof',fallen=A)


# Both hold their action through the cross-cut (5 m apart, never in the same frame), so hair and cloth never jump.
LX = -5
cue(A,35.87,'skyward',LX+.85,1.5708,'heartbroken',recline=.125,held=-.5,lookAt=[LX+4,1.55,0])
cue(B,35.87,'keepsake',0,0,[[0,'anguished'],[1.6,'heartbroken']],held=.5,lift=.1,tug=1)
bound(35.87,target=[0,1.0,-.2],dist=2.5,el=6,az=-8,push=.93,ptarget=[0,1.06,-.2],pdist=2.9,pel=6,sweepAz=3)
fallen(36.48,31,48,target=[LX-.55,.36,-.04],dist=1.12,el=56,az=14,push=.95,ptarget=[LX-.5,.36,-.02],pdist=1.08,pel=56,sweepAz=2)
bound(37.07,target=[0,1.16,0],dist=1.45,el=3,az=9,push=.95,ptarget=[0,1.2,0],pdist=1.6,pel=3,sweepAz=-2)
fallen(37.47,21,36,target=[LX-.63,.25,-.03],dist=.6,el=66,az=62,push=.93,ptarget=[LX-.6,.27,-.07],pdist=.66,pel=66,sweepAz=2)
# The last image is her face: she looks up at us, lips closed.
bound(37.86,target='bomi:eyes',dist=.62,el=1,az=2,push=.9,ptarget='bomi:eyes',pdist=.56,pel=1,sweepAz=3)
shots[-1]['cam']['offset'] = [0,-.035,0]; shots[-1]['cam']['p']['offset'] = [0,-.03,0]
shots[-1]['hush'] = True

night = dict(moods()[1], t=0, fade=.01, glow='#8a8f96', glowAmt=.06, skyTop='#000000',
             skyHorizon='#0b0c0e', fog='#060607', rimA='#dfe8f2', rimB='#ffe2b8', bloom=.24, particles=.1)
day = dict(moods()[1], fogDensity=.05, fog='#eadfce',skyTop='#79b7eb',skyHorizon='#ffeed6',rimB='#fff3e0',bloom=.26)
sunset = dict(day,skyHorizon='#ffb35c',skyTop='#14161b',fog='#3a2a18',rimA='#ffc27a',rimB='#ffd9a0')
light = [night]+[dict(m,t=t,fade=.025) for t,m in [(5.98,day),(10.45,night),(15.5,sunset),(17.86,night),(34.74,sunset),(35.85,night)]]
sb = dict(song=song,version=2,duration=end,world='memory',exactCuts=True,soleFit=True,closeSkin=True,shadowTint='#000000',
          insetLegs=dict(seol=['v2_street_a'],bomi=['v2_street_b']),
          insetFeet=dict(seol=['v2_street_a','v2_street_b'],bomi=['v2_academy_b','v2_street_b']),motion=dict(fix=True),
          start={k:dict(pos=v[0]['at'],yaw=v[0]['yaw']) for k,v in ch.items()},
          moods=light,shots=shots,choreo=ch,interactions=interactions,
          singers={i:([A,B] if x=='d' else [A if x=='s' else B]) for i,x in enumerate('bsbdssbbdsbb')})
for k in 'science gd inserts tags flashes fades rings letterbox holos orbs whips spectacle'.split():
    sb[k]=[]
(d/'storyboard.json').write_text(json.dumps(sb,indent=1))
