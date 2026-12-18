# COMMIT TO YOU · production board

This supersedes the preproduction 33-shot plan. [Treatment and asset decisions](COMMIT_TO_YOU.md) · [Render score](../songs/05-git-story/storyboard.json) · [Generator](../src/storyboard/git_collaboration.py)

## Audio decisions

Original 43.224 s MP3 container, 43.200 s decoded. The 152 BPM tracker found 106 pulses. Use beats.json, with the first pulse at 1.184 s and last at 42.655 s. The 4-beat phase estimate is weak (z 1.15). Some lyrics start before a beat. Instrumental entrances at 3.97, 7.13, 16.60, 19.76, 24.50 and 26.08 s come from the repository stem event detector. At 40.29 s the bass and vocal subside. Let the bright synth notes carry four individual portraits into the group title at 41.87 s.

These are guided large-v3 alignments on the htdemucs vocal. Starts reflect approved-mix listening where a caption override exists. The first automatic Push start of 13.20 included the preceding repeated vowel. 14.19 follows the echo. The Add consonant and first word are lower-confidence. Retain the original words even where pronunciation is stylized. The caption hold on story runs to 40.00. F0 is the median voiced pitch in the original guided interval, measured by pYIN at 10 ms hops. Pitch is corroborating evidence only.

The first hook has a high, feminine melodic lead with doubling. The first rap drops into a lower masculine voice. The brighter, higher second rap still sounds masculine. The last hook has a high feminine lead and layered backing, especially on the sustained story. The mix does not reliably separate individual singers, exact doubling or the number of harmonizers. The member mapping is performance casting. For cutaways a member may be heard off camera. The renderer follows word positions and vocal energy, with approximate vowel morphs.

|Line|Sung span, seconds|Original|Hz|Interpretation|Lip-sync roles|
|---|---|---|---:|---|---|
|1|1.50–2.88|Git은 내 코드의 history|314|female lead|seol|
|2|3.54–6.12|GitHub, 함께 만드는 story|351|female lead|bomi|
|3|6.80–9.64|Clone으로 복제, branch로 나눠|376|female lead|seol|
|4|9.64–12.48|Add로 stage, commit은 snapshot|415|female lead|bomi|
|5|14.19–15.52|Push로 올려, fetch로 받아|311|male rap|yul|
|6|15.66–17.16|Pull은 받아 내 브랜치에 합쳐|155|male rap|haeon|
|7|17.28–18.68|Pull request, 리뷰를 받고|154|male rap|yul|
|8|18.84–20.22|Conflict는 풀고 main으로|156|male rap|yul|
|9|20.46–21.82|Merge commit, 두 이력을 이어|233|higher male rap|yul|
|10|21.92–23.46|Squash, 여러 커밋을 하나로|233|higher male rap|haeon|
|11|23.50–25.04|Rebase, main 위에 다시 쌓아|231|higher male rap|haeon, yul|
|12|25.12–26.60|다시 쓴 커밋은 새로운 hash|224|higher male rap|haeon|
|13|26.62–29.68|Issue로 할 일, Actions로 test|314|female lead + layers|bomi|
|14|29.90–33.06|Worktree로 작업 공간을 나눠|265|female lead + layers|seol, bomi|
|15|33.28–36.10|Revert, 취소도 새 commit으로|314|female lead + layers|seol, bomi|
|16|36.46–39.12|GitHub, 함께 완성하는 story|404|female lead + layers|seol, bomi|

## Conformed cut list

Intervals are inclusive at entry and exclusive at exit. Camera columns show initial distance and vertical field of view. Split shots render separate face cameras into two or four panes. In portrait, branches stack, worktree labels surround the shared repository and transfer lanes run vertically. An editorial shot may anticipate speech. Hands and reaction inserts count toward time on screen.

|Shot|GIT|Frames|Seconds|Lyric|Set|Cast|Action / transition|16:9|9:16|
|---|---|---|---|---|---|---|---|---|---|
|1|01|0–45|0.000–1.500|1|studio|seol|monitor glow to confident lens|face · 0.89 m · 31°|face · 1.09 m · 43°|
|2|01|45–77|1.500–2.567|1|studio|seol|Mouse click · history|keys · 0.57 m · 34°|keys · 0.75 m · 47°|
|3|01|77–106|2.567–3.533|1|studio|seol|history lights|bust · 1.49 m · 31°|bust · 1.82 m · 43°|
|4|02|106–137|3.533–4.567|2|studio|yul, seol, bomi, haeon|four desks, one remote|room · 5.70 m · 33°|room · 7.94 m · 49°|
|5|02|137–154|4.567–5.133|2|studio|bomi|recognition|face · 0.89 m · 31°|face · 1.09 m · 43°|
|6|02|154–171|5.133–5.700|2|studio|haeon|shy answer|face · 0.89 m · 31°|face · 1.09 m · 43°|
|7|02|171–204|5.700–6.800|2|studio|yul|turn to origin|face · 0.89 m · 31°|face · 1.09 m · 43°|
|8|03|204–226|6.800–7.533|3|studio|yul|clone and preserve source|keys · 0.57 m · 34°|keys · 0.75 m · 47°|
|9|03|226–242|7.533–8.067|3|studio|yul|inspect local history|bust · 1.49 m · 31°|bust · 1.82 m · 43°|
|10|04|242–289|8.067–9.633|3|studio|seol, yul|two refs, then divergence|columns|stacked|
|11|05|289–308|9.633–10.267|4|studio|bomi|choose flash, omit notes|face · 0.89 m · 31°|face · 1.09 m · 43°|
|12|05|308–331|10.267–11.033|4|studio|bomi|file enters index|bust · 1.49 m · 31°|bust · 1.82 m · 43°|
|13|06|331–364|11.033–12.133|4|studio|bomi|commit staged tree|keys · 0.57 m · 34°|keys · 0.75 m · 47°|
|14|06|364–396|12.133–13.200|4|studio|bomi|snapshot glint|face · 0.89 m · 31°|face · 1.09 m · 43°|
|15|07|396–427|13.200–14.233|5|studio|seol|send feature|keys · 0.57 m · 34°|keys · 0.75 m · 47°|
|16|07|427–447|14.233–14.900|5|studio|seol|follow packet|face · 0.89 m · 31°|face · 1.09 m · 43°|
|17|08|447–462|14.900–15.400|5|studio|yul|fetch, eyes lift|face · 0.89 m · 31°|face · 1.09 m · 43°|
|18|08|462–476|15.400–15.867|5|studio|seol, yul|held look|pair · 1.09 m · 34°|pair · 2.14 m · 48°|
|19|09|476–518|15.867–17.267|6|studio|bomi, haeon|lean by shared screen|pair · 1.63 m · 34°|pair · 2.14 m · 48°|
|20|10|518–559|17.267–18.633|7|lounge|seol, yul|YUL comments on tint and fade on the wall display|review · 1.80 m · 30°|review · 3.12 m · 48°|
|21|10|559–565|18.633–18.833|7|lounge|seol, yul|she holds his gaze|pair · 1.09 m · 34°|pair · 2.14 m · 48°|
|22|11|565–581|18.833–19.367|8|lounge|seol|tint conflict|bust · 1.49 m · 31°|bust · 1.82 m · 43°|
|23|11|581–607|19.367–20.233|8|lounge|yul|stage rose and test|bust · 1.49 m · 31°|bust · 1.82 m · 43°|
|24|12|607–619|20.233–20.633|9|stage|yul, seol, bomi, haeon|rail reveal|group · 3.05 m · 33°|group · 5.49 m · 49°|
|25|13|619–658|20.633–21.933|9|stage|seol, yul|two branch tips light one two-parent merge between their hands|pair · 1.63 m · 34°|pair · 2.14 m · 48°|
|26|14|658–705|21.933–23.500|10|stage|bomi, haeon|gather patches|pair · 1.59 m · 34°|pair · 2.18 m · 44°|
|27|15|705–727|23.500–24.233|11|stage|haeon|follow replay|face · 0.89 m · 31°|face · 1.09 m · 43°|
|28|15|727–754|24.233–25.133|11|stage|yul|next base|face · 0.89 m · 31°|face · 1.09 m · 43°|
|29|16|754–799|25.133–26.633|12|stage|seol, bomi|same flash patch, changed parent and hash surprise BOMI and SEOL|pair · 1.17 m · 33°|pair · 1.96 m · 46°|
|30|17|799–835|26.633–27.833|13|studio|yul, seol, bomi, haeon|assign tasks|room · 5.70 m · 33°|room · 7.94 m · 49°|
|31|17|835–853|27.833–28.433|13|studio|bomi|accept the issue|face · 0.89 m · 31°|face · 1.09 m · 43°|
|32|18|853–897|28.433–29.900|13|studio|yul, seol, bomi, haeon|watch one screen, gasp at green, laugh|group · 1.93 m · 33°|group · 3.48 m · 48°|
|33|19|897–969|29.900–32.300|14|studio|yul, seol, bomi, haeon|four desks fan out from Repository then cut to individual faces|2×2|2×2 compact|
|34|19|969–998|32.300–33.267|14|studio|haeon|isolate fix|bust · 1.49 m · 31°|bust · 1.82 m · 43°|
|35|20|998–1027|33.267–34.233|15|studio|yul|recoil from flash|face · 0.89 m · 31°|face · 1.09 m · 43°|
|36|20|1027–1055|34.233–35.167|15|studio|seol|palm covers flare, preserve original|bust · 1.49 m · 31°|bust · 1.82 m · 43°|
|37|20|1055–1094|35.167–36.467|15|studio|bomi|warmth restored|face · 0.89 m · 31°|face · 1.09 m · 43°|
|38|21|1094–1134|36.467–37.800|16|stage|seol, yul|mutual challenge|pair · 0.81 m · 32°|pair · 1.32 m · 45°|
|39|21|1134–1171|37.800–39.033|16|stage|bomi, haeon|HAEON holds BOMI close as the four contributions form lights.js|pair · 1.38 m · 34°|pair · 1.96 m · 46°|
|40|21|1171–1209|39.033–40.300|16|stage|yul, seol, bomi, haeon|share the lens|group · 3.05 m · 33°|group · 5.49 m · 49°|
|41|22|1209–1220|40.300–40.667|tail|stage|haeon|soft smile|face · 0.89 m · 31°|face · 1.09 m · 43°|
|42|22|1220–1232|40.667–41.067|tail|stage|seol|cool glance|face · 0.89 m · 31°|face · 1.09 m · 43°|
|43|22|1232–1244|41.067–41.467|tail|stage|yul|knowing smile|face · 0.89 m · 31°|face · 1.09 m · 43°|
|44|22|1244–1256|41.467–41.867|tail|stage|bomi|laugh|face · 0.89 m · 31°|face · 1.09 m · 43°|
|45|22|1256–1296|41.867–43.200|tail|stage|yul, seol, bomi, haeon|title and four-part Git recap|group · 3.05 m · 33°|group · 5.49 m · 49°|

## Actual edit allocation

- SEOL appears for 23.93 s across assigned shots, including 3 solo face shots.
- YUL appears for 21.33 s across assigned shots, including 5 solo face shots.
- BOMI appears for 21.23 s across assigned shots, including 6 solo face shots.
- HAEON appears for 15.93 s across assigned shots, including 3 solo face shots.

- face occupies 12.67 s (29.3%).
- keys occupies 3.93 s (9.1%).
- bust occupies 5.57 s (12.9%).
- room occupies 2.23 s (5.2%).
- split occupies 3.97 s (9.2%).
- pair occupies 9.00 s (20.8%).
- review occupies 1.37 s (3.2%).
- group occupies 4.47 s (10.3%).

The edit gives more time to shared views than the starting targets. Split portraits contribute another 9.2% beyond the 30.6% solo close-ups. Counting shot membership measures editorial allocation, not face detection or visibility of every landmark.
