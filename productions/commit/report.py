"""Emit the release index and checksums from measured evidence."""
from pathlib import Path
import json
out=Path('output/05-git-story')
m=json.loads((out/'manifest.json').read_text())
f=m['privateAssets']
def link(file,title):
    return '['+title+']('+f[file]['url']+')'
with open('docs/COMMIT_TO_YOU_DELIVERY.md','w') as w:
    def write(x): print(x,file=w)
    write('''# COMMIT TO YOU (Git & GitHub)

[Production branch](https://github.com/SeojinSeojin/stem-virtual-idols/tree/production/git-commit-to-you) · [Treatment](COMMIT_TO_YOU.md) · [Conformed board](COMMIT_TO_YOU_BOARD.md) · [Restore or resume](../productions/commit/README.md) · [Private release](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/releases/tag/commit-to-you-20261217)

The release requires access to the private artifact repository. No channel changes were made. The 4K files are review masters. Artistic acceptance remains with the owner.
''')
    write(f"Picture and render scripts pinned at `{m['renderCommit']}`. Cache `{m['cache']}`. Source MP3 SHA-256 `{m['source']}`.")
    write('''
## Rendered and remotely verified

|Private download|Pixels|Frames|Decoded mono correlation|SHA-256|
|---|---|---:|---:|---|''')
    for k,v in m['media'].items():
        s=v['streams'][0]
        write(f"|{link(k,k)}|{s['width']}×{s['height']}|{s['nb_read_packets']}|{v['decodedMonoCorrelation']:.6f}|`{v['sha256']}`|")
    write('')
    write(' · '.join(link(k,t) for k,t in [('commit-ko.srt','Original SRT'),('commit-en.srt','English SRT'),('A-chemistry.jpg','A · chemistry'),('B-comeback.jpg','B · group'),('C-git.jpg','C · Git comparison')]))
    write('''
## Implemented

The four cast tracks, 46 editorial cuts, individual portrait cameras, keyboard presses, fingertip approaches and paired gaze cues use STEM POP's existing VRM and Three.js pipeline. The studio, lounge, stage, worktree tiles and teaching graphics use song-specific components. The source MP3 is unchanged. Each master uses native 30 fps, HQ MSAA 8, hair and fabric alpha coverage, anisotropic filtering, BT.709, x264 CRF 14 slow animation and a stream-copy video join. Audio uses the production 320 kbps AAC mux from the decoded mix.

## Tested

The temporary Git repositories reproduced the fixture twice, with explicit parent, tree, ref, rebase, revert and linked-directory checks. All 1,296 random-access states and 2,592 orientation-specific HUD command sequences matched forward playback. The posed-bone audit recorded zero camera clamps, arm-limit interventions or shoulder-behind flags. Coverage scans at 640×360 and 360×640 checked every frame after the wardrobe change and found zero visible diagnostic shorts pixels. These are proxy tests. They cannot certify every hair, garment or finger intersection.

Both native outputs and both previews decode to 43.200 seconds, with no measured audio offset at 16 kHz. The original MP3 checksum was confirmed before and after backup. The distributed MP4 audio is not bit-identical to the MP3. All 16 complete video chunks were verified against remote digests. Interruptions after 12 and 14 completed chunks tested resume from cache. No unfinished files entered the final join.
''')
    for side in ['landscape','portrait']:
        a=json.loads((out/(side+'-frames.json')).read_text())
        write(f"- {side.title()} master vs preview, 1,296 downsampled luma frames. Mean absolute difference {a['meanLumaError']:.3f}/255, largest frame difference {a['maxLumaError']:.3f}/255 at frame {a['worstFrame']}. Dark frames {a['blackFrames']}.")
    write('''
## Visual review and limitations

The review sampled both full previews across the edit and stepped through keyboard, transfer, review, merge, replay and pair reactions. Audio windows covered the complete song. Native checks included SEOL's eyes, the lounge profiles, the portrait packet, the rap graphs, the worktree grid and the closing formation. Full real-time audiovisual sign-off by a human is pending. Camera tests do not replace that review.

We used existing vest-and-tie looks and tinted dresses. Romantic contact was simplified to mutual turns, hand proximity and eye contact. No actual clasp, shoulder hug, kiss, seated typing, cast redesign or PR #6 merge. The teaching panels compress some actions into changes of state. The workflow and review on screen are fictional, backed by a local Git fixture and local shell test. No hosted CI job or PR was opened. Singer assignments are inferred from the mixed track. Mouth movement follows vocal energy and timing without individual singer stems or exact phoneme capture.
''')
