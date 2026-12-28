# Content studio (CPU only)

Makes finished vertical Shorts, music video edits, the asset catalog, the website and its browser quizzes without a GPU or a paid service.
Everything is driven by data: one YAML file per episode, one command line, `scripts/studio.sh`.

```bash
scripts/studio.sh list                       # every episode and its state
scripts/studio.sh validate [id|format]       # structure, answers (executed or computed), repeats, missing pictures
scripts/studio.sh audit    [id|format]       # text size, margins, overflow, reading time, reveal time
scripts/studio.sh preview  [id|format]       # contact sheet in work/studio/preview/
scripts/studio.sh render   [id|format] [--draft] [--jobs 4]   # 2160x3840 video; resumable and cached
scripts/studio.sh edits check|render [id]    # Shorts cut from finished music videos
scripts/studio.sh qa       [id|format]       # checks the finished files, makes sheets and a report
scripts/studio.sh assets 당황 --member yul   # find a picture, sound or background by meaning
scripts/studio.sh catalog | site | report | masters | test
```

## Setup

1. `scripts/setup.sh` (pinned Node and packages), `scripts/restore_release.sh` (character models), ffmpeg 6, Python 3.12 with `pyyaml pillow fonttools brotli`.
2. `scripts/studio.sh sprites --jobs 4`: renders the character stills on the CPU. Interrupted runs continue where they stopped.
   They are also in the private release `content-studio-20261228`: `scripts/restore_release.sh --all` restores them, `--media` the finished videos.
3. `scripts/studio.sh masters` if you want edits: downloads the finished music videos and checks their hashes.

## How a video is made

`studio/episodes/<format>/<id>.yaml` → `studio/formats/<format>.js` `compile()` turns it into a timeline (reading time decides the pace) →
`studio/engine/` draws any moment of it on a canvas in headless Chrome → frames go to ffmpeg in chunks of 150, each stored under a key made
from the episode, the code and the pictures it uses → chunks are joined without re-encoding and the soundtrack is added. Changing one episode
re-renders only that one. Changing a file in `studio/formats/` re-renders
that format; changing `studio/engine/` re-renders everything. Don't edit drawing code while a render runs: it is read live.

- **Pictures of the members** (`studio/sprites.mjs`): 17 poses from the approved Quiz Lab presets, three outfits, 2880x3600 with transparency,
  each with open, blinking and talking versions. The crop always ends above a skirt's hem.
- **Sound**: effects from the Quiz Lab synthesizer, five original quiet beds (`studio/lib/beds.mjs`), or PRISM for the versus format. Beds are
  brought to about -16 LUFS through a limiter. The song itself only gets plain gain: no tempo, pitch or tone change.
- **Output**: `output/studio/episodes/<format>/<id>/`: `<id>-4k.mp4`, `captions.ko.srt`, `thumb.jpg`, `episode.json` (title, description, tags, hook).

## The formats

| Format | Files | Look | Rules the validator enforces |
|---|---|---|---|
| `chat` | 6 | phone messenger, someone's own screen | message length, typing time before a message |
| `comedy` | 6 | colour comic, big type | panels, speakers, poses that exist |
| `mystery` | 5 | black and white comic with one accent | the puzzle is solved by brute force and has exactly one answer |
| `code` | 7 | dark print poster with a code sheet | the code is executed and must print the answer; git questions run in a scratch repository |
| `science` | 7 | textbook paper with moving diagrams | the number is computed; a source is required |
| `observe` | 5 | loud flat poster | seeded puzzle with exactly one answer, elimination does not solve it |
| `versus` | 6 | retro TV quiz show | arithmetic is evaluated; no member always wins or always loses |
| `balance` | 6 | split poster | both sides are chosen by someone, no begging for comments |

**New episode:** copy a file of the same format, change the id, then `validate`, `audit`, `preview`, look at the sheet, `render`, `qa`. The fields are the
ones used in the existing files. Write dialogue with `docs/CHARACTER_WRITING.md` open. `**word**` highlights; `music:` is a bed name, `prism` or `none`.

**New format:** a module in `studio/formats/` with `validate(e)`, `compile(e)`, `draw(pen, t, ep)`, added to `index.js`.

## Music video edits

`studio/edits/<id>.yaml` lists shots of the masters and the text on them. A shot whose mouth moves keeps its own sound; only PRISM, which has no lip
sync, may carry a montage. In the introductions of HAEON and YUL a few half-second close-ups from other songs still show a moving mouth. Size `4k` uses whole 2160x3840 frames. Size `1080` allows a crop of at least 1080 pixels and is labelled 1080p in its file name.
Nothing is enlarged. Because text is drawn over finished pictures, an edit is a second encode (CRF 14): the one exception to "one lossy encode only".

## Video QA

`scripts/studio.sh qa` writes `output/studio/qa/report.md`, `report.json` and a contact sheet per video with the answer moment marked.

| Automatic | Needs a person |
|---|---|
| size, frame rate, length, colour tags, decoding errors | faces, hands, clothing, crops |
| black, blank and frozen pictures | whether a joke works |
| missing sound, silence, clipping, loudness | whether timing feels right with sound |
| subtitle file present and in time; no word cut at a line end | whether the Korean sounds natural |
| near-duplicate videos (12 picture fingerprints each) | whether two edits feel the same |
| text size, margins, overflow, reading time, reveal time (from the real layout, `audit`) | taste |

Results of looking at frames go in `studio/reviews.yaml` and appear in the last column. An empty entry means nobody looked. A pass never means "looks good".

## Asset catalog

`scripts/studio.sh catalog` writes `output/studio/catalog/index.html`; open it from disk. It searches in English and Korean, plays sounds, and shows for each
asset the members, size, length, transparency, use, and whether it works directly on the CPU or needs a 3D render. `assets` is the same search in the terminal.

## Website

Sources in `site/src` and `site/content.yaml`; `scripts/studio.sh site` builds `site/public`, which is committed (about 2 MB, no video). The build validates every
question again and refuses to export one that fails. Look at it with `scripts/studio.sh site --serve`. Videos load from YouTube only when tapped.
Memory games are generated in the browser with the studio's puzzle generator and its checker.

**Going online** (not done): Settings > Pages > Source "GitHub Actions", then run the workflow "STEM POP website" by hand.

## Analytics

`scripts/studio.sh report` reads the public feed (views of the 15 newest videos). It reads only and cannot upload.

- With `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` in the environment it reads all videos. The publishing token has the scope
  `youtube.force-ssl`, which gives views only. Average view duration, retention and subscribers need a token that also has `yt-analytics.readonly`.
- Impressions, click-through rate and "viewed vs swiped away" come from a YouTube Studio export: `scripts/studio.sh report --import "Table data.csv"`.
- After publishing something: `scripts/studio.sh report --publish chat-001-one-line-fix <youtube id>` adds format, hook, style, length and members to `studio/experiments.yaml`.
- Groups with fewer than 5 videos or 500 views are not compared, and the report says so.

**Trying things out:** change one thing at a time, for example two hooks for the same format. Publish both at the same hour, and read them after the same number of days.

## Tests

`scripts/studio.sh test` runs, side by side: the engine and puzzle tests, a browser that plays every quiz mode to the end on two screen sizes, the QA tool against
deliberately broken videos, the analytics parser, and a check that every Korean letter exists in the display fonts.
