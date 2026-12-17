"""Readable score derived from the shots actually fed to render.mjs."""
import json
from pathlib import Path
from collections import Counter
s=Path('songs/05-git-story')
def read(k): return json.loads((s/(k+'.json')).read_text())
sb=read('storyboard')
cast=read('cast')
lines=read('alignment')['lines']
line_index=[0,0,1,2,2,3,3,4,4,5,6,7,8,8,9,10,11,12,12,13,14,15,None]
def describe(k,c):
    return f"{k} · {c['dist']:.2f} m · {c['fov']}°"
with open('docs/COMMIT_TO_YOU_BOARD.md','w') as out:
    def write(a): print(a,file=out)
    write("""# COMMIT TO YOU · production board

This supersedes the preproduction 33-shot plan. [Treatment and asset decisions](COMMIT_TO_YOU.md) · [Render score](../songs/05-git-story/storyboard.json) · [Generator](../src/storyboard/git_collaboration.py)

## Audio decisions

Original 43.224 s MP3 container, 43.200 s decoded. The 152 BPM tracker found 106 pulses. Use beats.json, with the first pulse at 1.184 s and last at 42.655 s. The 4-beat phase estimate is weak (z 1.15). Some lyrics start before a beat. Instrumental entrances at 3.97, 7.13, 16.60, 19.76, 24.50 and 26.08 s come from the repository stem event detector. At 40.29 s the bass and vocal subside. Let the bright synth notes carry four individual portraits into the group title at 41.87 s.

These are guided large-v3 alignments on the htdemucs vocal. Starts reflect approved-mix listening where a caption override exists. The first automatic Push start of 13.20 included the preceding repeated vowel. 14.19 follows the echo. The Add consonant and first word are lower-confidence. Retain the original words even where pronunciation is stylized. The caption hold on story runs to 40.00. F0 is the median voiced pitch in the original guided interval, measured by pYIN at 10 ms hops. Pitch is corroborating evidence only.

The first hook has a high, feminine melodic lead with doubling. The first rap drops into a lower masculine voice. The brighter, higher second rap still sounds masculine. The last hook has a high feminine lead and layered backing, especially on the sustained story. The mix does not reliably separate individual singers, exact doubling or the number of harmonizers. The member mapping is performance casting. For cutaways a member may be heard off camera. The renderer follows word positions and vocal energy, with approximate vowel morphs.

|Line|Sung span, seconds|Original|Hz|Interpretation|Lip-sync roles|
|---|---|---|---:|---|---|""")
    hz=[314,351,376,415,311,155,154,156,233,233,231,224,314,265,314,404]
    for i,l in enumerate(lines):
        a=14.19 if i==4 else l['start']
        lead=['female lead','male rap','higher male rap','female lead + layers'][i//4]
        write(f"|{i+1}|{a:.2f}–{l['end']:.2f}|{l['original']}|{hz[i]}|{lead}|{', '.join(sb['singers'][str(i)])}|")
    write("""
## Conformed cut list

Intervals are inclusive at entry and exclusive at exit. Camera columns show initial distance and vertical field of view. Split shots render separate face cameras into two or four panes. In portrait, branches stack, worktree labels surround the shared repository and transfer lanes run vertically. An editorial shot may anticipate speech. Hands and reaction inserts count toward time on screen.

|Shot|GIT|Frames|Seconds|Lyric|Set|Cast|Action / transition|16:9|9:16|
|---|---|---|---|---|---|---|---|---|---|""")
    for i,a in enumerate(sb['shots']):
        t,z=a['t0'],a['t1']
        c=a['cam']; k=a['kind']; n=a['git']
        l=line_index[n]
        w,p=(describe(k,c),describe(k,c['p'])) if k!='split' else ('columns' if n==4 else '2×2','stacked' if n==4 else '2×2 compact')
        write(f"|{i+1}|{n:02}|{round(t*30)}–{round(z*30)}|{t:.3f}–{z:.3f}|{l+1 if l is not None else 'tail'}|{a['room']}|{', '.join(a['members'])}|{a['intent']}|{w}|{p}|")
    write('\n## Actual edit allocation\n')
    for k,v in read('coverage')['members'].items():
        n=sum(a['kind']=='face' and k in a['members'] for a in sb['shots'])
        write(f'- {k.upper()} appears for {v/30:.2f} s across assigned shots, including {n} solo face shots.')
    write('')
    for k,v in read('coverage')['shots'].items():
        write(f'- {k} occupies {v/30:.2f} s ({100*v/1296:.1f}%).')
    write('\nThe edit gives more time to shared views than the starting targets. Split portraits contribute another 9.2% beyond the 30.6% solo close-ups. Counting shot membership measures editorial allocation, not face detection or visibility of every landmark.')
