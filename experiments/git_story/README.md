# Git Story · finale blocking test

Separate preview ID. Use the pinned project Node, Python environment, approved character files including HAEON V2, original audio and web dependencies. From the repository root run

```bash
.venv/bin/python src/captions/build.py songs/05-git-story output/05-git-story
.venv/bin/python -m experiments.git_story.preview
(cd src/web && node build.mjs)
node scripts/render.mjs --song 05-git-preview --w 960 --h 540 --start 33.3 --end 43.2 --fps 30 --out work/finale.mp4
ffmpeg -i work/finale.mp4 -ss 33.3 -i songs/05-git-story/audio.mp3 -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -movflags +faststart output/05-git-preview/Git-Story.mp4
```

Only the last 9.9 seconds are staged. The stock stage, dress and academy combinations, solo and pair cuts, appended dot and static marks test composition. Keep this separate from the planned 33 shots. Do not publish.

## Collaboration excerpt

Use the same prerequisites and generated song cues. Run the following from the worktree root. The separate review ID uses the production handTo, curious, shy, idle and headTo poses, a split-height workstation, two alternating pairs and finger-tracked HUD. Only the 16:9 excerpt is staged.

```bash
.venv/bin/python -m experiments.git_story.review
(cd src/web && node build.mjs)
node scripts/render.mjs --song 05-git-review --w 960 --h 540 --start 9.633333 --end 21.933333 --fps 30 --out work/review.mp4
ffmpeg -i work/review.mp4 -ss 9.633333 -i songs/05-git-story/audio.mp3 -t 12.3 -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -movflags +faststart output/05-git-review/Review.mp4
```

Current limitations include proxy academy fits, schematic screen graphics, no physical key strikes, and a lighting change in place of a separate lounge and bridge. Check the two moments of mutual gaze at song times 13.34 and 18.62. Inspect the amber remote-tracking tip versus cyan local advance during 14.94–16.93 and the two-parent join at 21.36.
