# Uploading the quiz Shorts to YouTube: guide for the next agent

Written 2026-12-27. Everything is prepared. The only blocker is the **expired YouTube login**: Google answers
`OAuth refresh failed (400 invalid_grant)`. The token was last renewed on 2026-12-16 and every run since 2026-12-23 fails, which
matches the 7-day limit for Google OAuth apps left in "Testing".

The publisher runs in GitHub Actions, so you need only `gh` logged in to this repository. No GPU, renders or local videos are needed.

## What is ready
All files are 4K masters with thumbnails in the private release `quiz-lab-20261227` of `SeojinSeojin/stem-virtual-idols-artifacts`.
Titles, descriptions and checksums are on branch **`upload/quiz-20261227`** (`config/publishing/`).

| Video ID | What | Owner approval |
|---|---|---|
| `quiz-elevator-en`, `quiz-cameras-en`, `quiz-robots-en` | mystery quizzes, English | **approved for YouTube 2026-12-27** |
| `quiz-elevator-ko`, `quiz-cameras-ko`, `quiz-robots-ko` | the same in Korean | **approved for YouTube 2026-12-27** |
| `speed-general-en`, `speed-science-en`, `speed-geography-en` | speed quiz pilots | **approved for YouTube 2026-12-27** |

Entries that still need approval carry `"needs_owner_ok": true` in `releases.json`, and `publish-now` refuses them. After the owner says yes,
delete that line for the approved videos only, commit and push to the upload branch.

## Step 1: the owner renews the login (an agent cannot do this)
Never ask the owner to paste a token or client secret into the chat. Ask them to:
1. Open Google Cloud Console, Google Auth Platform, Audience. If the publishing status is "Testing", choose **Publish app** first.
   Otherwise the new token expires again after 7 days.
2. Open <https://developers.google.com/oauthplayground/>, gear icon, tick **Use your own OAuth credentials**, and enter the client ID and
   secret of the project's OAuth client.
3. Under "Input your own scopes" enter `https://www.googleapis.com/auth/youtube.force-ssl`, press **Authorize APIs**, and sign in with
   the account and channel of **STEM POP**.
4. Press **Exchange authorization code for tokens** and copy the **refresh token**.
5. Save it on GitHub: repository Settings, Secrets and variables, Actions, `YOUTUBE_REFRESH_TOKEN`, Update. Or, in their own terminal,
   `gh secret set YOUTUBE_REFRESH_TOKEN --repo SeojinSeojin/stem-virtual-idols` and paste at the hidden prompt.

If the client secret itself was changed, `YOUTUBE_CLIENT_SECRET` must be updated too. Background: `docs/YOUTUBE_PUBLISHING.md`.

## Step 2: check the login (changes nothing on YouTube)
```bash
B=upload/quiz-20261227
gh workflow run youtube-publish.yml --ref $B -f mode=check-auth
gh run list --workflow youtube-publish.yml --branch $B --limit 1
gh run watch RUN_ID --exit-status
```
Continue only on success. `invalid_grant` means step 1 did not take effect. The log is in `gh run view RUN_ID --log`; if that is empty, use
`gh api repos/SeojinSeojin/stem-virtual-idols/actions/jobs/JOB_ID/logs`.

## Step 3: publish, one video at a time
`publish-now` uploads privately, waits for processing, sets the thumbnail and then makes the video **public**.
```bash
gh workflow run youtube-publish.yml --ref $B -f mode=publish-now -f video_id=quiz-elevator-en
gh run list --workflow youtube-publish.yml --branch $B --limit 1
gh run watch RUN_ID --exit-status      # wait for success before starting the next
```
Then `quiz-cameras-en`, then `quiz-robots-en`.
- **Never start two runs together.** Runs share one queue, and GitHub drops an older waiting run.
- `-f mode=dry-run` with the same `video_id` checks file, checksum, thumbnail and text without touching YouTube.
- One upload costs about 1,600 of 10,000 daily quota units: at most 6 videos a day. On `quotaExceeded` or `uploadLimitExceeded`, wait a day.

## Step 4: confirm and report
```bash
gh api repos/SeojinSeojin/stem-virtual-idols-artifacts/contents/youtube-publishing/manifest.json --jq .content | base64 -d |
  python3 -c "import json,sys; [print(r['id'],r['upload_status'],r['video_url']) for r in json.load(sys.stdin)['videos'].values() if r['id'].startswith(('quiz-','speed-'))]"
```
Expect `public` and a link for each. Send the links to the owner, and record them in `docs/IMPLEMENTATION_STATUS.md`.

## If a run fails halfway
Run the same command again. The private manifest remembers the upload, and the rerun continues the same video instead of making a second one.
Do not delete manifest entries, upload by hand, or change a file under an existing ID. If it says the final upload outcome is unknown, let
the owner look in YouTube Studio first.

## Adding another quiz
1. Render it (`docs/QUIZ_LAB.md`), inspect frames, get the owner's approval.
2. Add `<name>-4k.mp4` and a 1080x1920 `<name>-thumb.jpg` (under 2 MB, eyes open, answer not visible) to a private release.
3. Copy an existing entry in `releases.json` and `metadata.json` on the upload branch: new `id` starting with `quiz-` or `speed-`, new
   checksums, and `window` equal to `[0, duration]`. Do not give the answer away in the title or description.
4. Dry-run, then step 3.

Music credit: PRISM was made with Suno. The descriptions say so; the owner should confirm that their Suno plan allows commercial use before
turning on monetisation.
