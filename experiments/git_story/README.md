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
