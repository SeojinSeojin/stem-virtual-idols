# Git Story · shooting board

[Direction](GIT_STORY_DIRECTION.md) · [Implementation](GIT_STORY_BUILD.md) · [Frame data](../songs/05-git-story/shots.json)

The original MP3 reports 43.224 s. FFmpeg decodes 43.200 s, giving 1,296 frames at 30 fps with exclusive end 1296. Source SHA-256 `4c8399dde78d658b91b032c264cbf67f94c98b67dbdd417406afa79b5d9777ab`. The supplied text is unchanged.

Demucs htdemucs vocals and original mix → src.audio.analyze → 152 BPM, 106 tracked pulses from 1.184 to 42.655 s. Use the actual beats.json array. Approximate quarter 395 ms, four beats 1.58 s. The estimated downbeat at 2.392 has weak phase evidence (z 1.15). Rap lines generally occupy four pulses, melodic lines eight. Do not quantize the vocals to bar starts.

## Vocal evidence

Raw stable-ts large-v3 forced spans on the vocal stem. Confidence is mean token-based word probability, independent of timing accuracy. src.audio.qc_alignment found no unlisted region ≥1.5 s. Free transcription was incomplete. A second vocabulary-prompted Whisper decode supports 25.14 for 다시 and 26.20 for hash. The initial medium full-mix alignment collapsed line 12, so discard that pass. Screen roles are creative assignments.

Check the opening consonants, Add (weakest confidence), Push and the sustained final word by ear before lip or subtitle lock. Line 5 starts at 13.20 in forced alignment, 13.68 in prompted decoding and 14.24 on the mix. Vocal energy is weak until roughly 14.2. Cut to anticipation at 13.68 and launch around 14.24, ahead of 올려 at 14.46. Keep the final portrait through vocal energy falling near 40.0. These are editorial choices.

|Line|Lyric|Forced seconds|Confidence|
|---|---|---|---|

|1|Git은 내 코드의 history|1.50–2.88|0.460|
|2|GitHub, 함께 만드는 story|3.54–6.12|0.652|
|3|Clone으로 복제, branch로 나눠|6.80–9.64|0.713|
|4|Add로 stage, commit은 snapshot|9.64–12.48|0.378|
|5|Push로 올려, fetch로 받아|13.20–15.52|0.757|
|6|Pull은 받아 내 브랜치에 합쳐|15.66–17.16|0.629|
|7|Pull request, 리뷰를 받고|17.28–18.68|0.554|
|8|Conflict는 풀고 main으로|18.84–20.22|0.539|
|9|Merge commit, 두 이력을 이어|20.46–21.82|0.440|
|10|Squash, 여러 커밋을 하나로|21.92–23.46|0.876|
|11|Rebase, main 위에 다시 쌓아|23.50–25.04|0.805|
|12|다시 쓴 커밋은 새로운 hash|25.12–26.60|0.708|
|13|Issue로 할 일, Actions로 test|26.62–29.68|0.545|
|14|Worktree로 작업 공간을 나눠|29.90–33.06|0.896|
|15|Revert, 취소도 새 commit으로|33.28–36.10|0.553|
|16|GitHub, 함께 완성하는 story|36.46–39.12|0.574|

## Shooting order

S SEOL · Y YUL · B BOMI · H HAEON. C face, M bust or waist, W paired or ensemble, I detail. Cast column includes hands and reflections. Lines here start at 1, JSON line IDs at 0. Times are edit decisions rounded to 30 fps. Carry action, graph state and transitions across both formats. Portrait column replaces the landscape composition.

|Shot|Seconds|Line|Set|Lens class|Cast|16:9 action and graph|9:16 layout|Exit|
|---|---|---|---|---|---|---|---|---|
|1|0.00–1.20|–|Studio|W|S Y B H|Slide past four isolated desks and dark stage models. S rests a hand on Enter.|Four stacked panes, one face each|Cut on cobalt pin|
|2|1.20–2.57|1|Studio|C|S|Slow three-quarter push. Eyes follow the local history from root to tip.|Timeline ascends along cheek margin|Match eye light|
|3|2.57–3.53|1|Studio|C|Y|Reverse profile. He notices S online beside the same project and almost smiles.|Dot above shoulder|Look left|
|4|3.53–4.57|2|Studio|C|B|Frontal, warm screen bounce. Spot H on the shared GitHub repo.|Repo badge above fringe|Follow gaze|
|5|4.57–5.70|2|Studio|C|H|Turn from his own screen toward her invitation. Shared remote tip pulses.|Glass edge down right|Match glow|
|6|5.70–6.80|2|Studio|C|S Y|Split profiles across glass. His cursor joins hers on the model preview.|Opposed upper and lower profiles|Expand pane|
|7|6.80–8.07|3|Studio|M|B|Over shoulder. B clones the remote. Identical node IDs settle locally.|Origin above local|Track tip|
|8|8.07–9.63|3|Studio|W|B H|Dolly sideways as H joins B. Two refs coincide, preview lane forks.|Stagger faces in depth with fork below|Cut on her nod|
|9|9.63–11.03|4|Studio|M|B H|Over H to B typing. Select flash change for index. Leave notes unstaged.|Keyboard lower middle, index above|Follow hand|
|10|11.03–12.47|4|Studio|I|B|Oblique macro. Finger depresses key. Index becomes snapshot at 11.84. Tip advances.|Key below snapshot|Flash on key release|
|11|12.47–13.67|4|Studio|W|B H|Side two-shot. H offers send, both hesitate, he withdraws. Committed node waits.|Paired diagonal with small hand gap|Cut on breath|
|12|13.67–14.90|5|Studio|C|B|She anticipates the click with a grin. Send local tip to origin.|Upward packet beside temple|Match packet|
|13|14.90–15.67|5|Studio|C|H|Receive the tip in reflection. Only origin/feature moves.|Downward arrow stops above HEAD|Hold axis|
|14|15.67–17.27|6|Studio|M|H|High shoulder. Pull refreshes tracking then fast-forwards current feature on 합쳐.|Stack two labels beside rail|Tracking line becomes card|
|15|17.27–18.83|7|Lounge|W|S Y|Eye-level slide. Y presents feature → main. S reads, comments, looks up. Y looks down.|Offset profiles either side of narrow diff|Snap to same line|
|16|18.83–19.73|8|Lounge|C|S|Her gaze stops. Two tint values clash. Select gradient at 풀고.|Strip below chin above captions|Follow amber cursor|
|17|19.73–20.47|8|Lounge|C|Y|Release jaw, nod. Staged resolution clears block. Target main stays pending.|Resolved tick over shoulder|Panel edge becomes rail|
|18|20.47–21.93|9|Bridge|W|S Y|Locked side view, one tread apart, eyes meet. Two lit rails terminate at M.|Stack eyes diagonally, M between|Freeze fork in glass|
|19|21.93–23.50|10|Bridge|M|B|Three-quarter. B pinches air once. Squash preview folds three patches into Q.|Originals above one new node|Reset fork|
|20|23.50–25.13|11|Bridge|C|H|Profile track up. H follows replay of three changes onto main with his eyes.|Vertical base and rising copies|Punch into IDs|
|21|25.13–26.63|12|Bridge|I|H|Hand edge falls away. Align old and new short IDs. Hold through hash.|Three large paired rows|Glass border opens|
|22|26.63–27.83|13|Stage|C|B|Warm close. B sends issue about excessive flash to Y.|Issue above shoulder|Eyeline right|
|23|27.83–28.43|13|Stage|C|Y|Tilt from card to eyes. Accept task and trigger a test run on push.|Run icon below face|Pass moving light|
|24|28.43–29.90|13|Stage|M|S H|Over S to H. He follows Actions jobs. Both see test pass at 29.38.|Faces staggered behind single check|Split on tick|
|25|29.90–31.30|14|Stage|W|S Y B H|Crane gently down to eye height. Two pairs flank linked desks, demo and fix worktrees.|Upper and lower desk views linked by one repo|Follow S|
|26|31.30–32.30|14|Stage|C|S|Turn from clean demo to H. Working files stay independent.|Demo badge by ear|Match turn|
|27|32.30–33.27|14|Stage|C|H|Return her nod as fix directory changes alone. Step inward.|Fix badge opposite|White bloom recedes|
|28|33.27–34.77|15|Stage|M|Y|Shoulder view. Y selects earlier flash commit for revert on main.|Keep target ring over wrist|Cut along rail|
|29|34.77–36.47|15|Stage|C|B|Catch warm light as inverse node appends. Old flash node stays visible.|Two nodes beside face|Smile across group|
|30|36.47–37.47|16|Stage|C|Y|Quarter turn to B. Updated main arrives on GitHub.|Remote pin high right|Pan with gaze|
|31|37.47–38.83|16|Stage|M|S Y B H|Both pairs take last half-step inward, shoulders clear. Four presence lights surround main.|Two offset rows, no hidden chins|Settle on story|
|32|38.83–40.00|16|Stage|W|S Y B H|Level hero push. Four look to lens. Stage repeats the model gradient, graph intact.|Compact diamond, top rail above heads|Hold through vocal decay|
|33|40.00–43.20|–|Stage|M|S Y B H|Pull through model glass to four reflections, shared exhale. Dim to one steady tip.|Reflections in two rows around miniature|Fade to black|

Across 33 shots, 16 close-ups, 8 medium shots, 7 paired or ensemble views and 2 inserts occupy roughly 40%, 31%, 22% and 7% of screen time. SEOL's first close-up anticipates the first lyric. The last group hold extends beyond line 16.
