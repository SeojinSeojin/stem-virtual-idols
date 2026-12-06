# STEM POP YouTube publishing

The CPU-only workflow prepares approved GitHub Release assets and uploads them through YouTube Data API v3. Its first live operation is **one private Next Token MV**. Automatic publication was enabled after the channel owner approved the release queue.

## One-time setup

1. Enable **YouTube Data API v3** in your Google Cloud project. In Google Auth Platform, configure the consent screen and add the Google account that owns the STEM POP channel as a test user if the app is in Testing. External apps left in Testing generally receive refresh tokens that expire after seven days. Configure the consent screen for ongoing use before relying on scheduled runs. [Google OAuth token expiration](https://developers.google.com/identity/protocols/oauth2#expiration)
2. Create a Web application OAuth client. Add `https://developers.google.com/oauthplayground` as an authorized redirect URI. Open OAuth 2.0 Playground, enable **Use your own OAuth credentials** in settings, and enter that client ID and secret. Authorize `https://www.googleapis.com/auth/youtube.force-ssl` while signed in as the intended STEM POP channel. Exchange the authorization code for tokens and save the **refresh token** in GitHub Actions Secrets. Existing tokens need reauthorization if they lack this scope. `youtube.upload` alone cannot manage captions. [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/) · [Caption authorization](https://developers.google.com/youtube/data/reference/rest/v3/captions/insert#authorization-scopes)
3. Copy the channel's **UC…** ID from YouTube Account Advanced Settings. In the main GitHub repository, open **Settings → Secrets and variables → Actions** and create the following repository secrets. The workflow checks the authenticated channel ID against `channels.list(mine=true)` before a write.

   | Secret | Value |
   |---|---|
   | `YOUTUBE_CLIENT_ID` | Google OAuth client ID |
   | `YOUTUBE_CLIENT_SECRET` | Google OAuth client secret |
   | `YOUTUBE_REFRESH_TOKEN` | Owner's refresh token with `youtube.force-ssl` |
   | `YOUTUBE_CHANNEL_ID` | Expected STEM POP channel ID |
   | `GH_TOKEN` | Fine-grained GitHub token limited to the private artifact repository, with **Contents: Read and write** for release downloads and manifest checkpoints |

4. Optionally create playlists on the STEM POP channel and set Actions variables `YOUTUBE_MV_PLAYLIST_ID` and `YOUTUBE_SHORTS_PLAYLIST_ID`. Leave both publication gates off. Check that YouTube Studio → Settings → Channel → Feature eligibility shows Intermediate features enabled. Phone verification unlocks custom thumbnails. [YouTube feature eligibility](https://support.google.com/youtube/answer/9890437) The API supports custom 9:16 thumbnails for Shorts after processing succeeds. [YouTube thumbnail API](https://developers.google.com/youtube/data/reference/rest/v3/thumbnails/set)
5. The private repository already has `youtube-publishing/manifest.json`. For a fresh setup, create that file once on its default branch from `config/publishing/manifest.initial.json`. Preserve the manifest and its history across runner or credential changes.

## Run commands

Run these from the main checkout with `gh` authenticated for the main repository. The workflow uses its own secrets on the runner.

```bash
gh workflow run youtube-publish.yml --ref main -f mode=check-auth
gh workflow run youtube-publish.yml --ref main -f mode=dry-run -f video_id=next-token-mv
gh workflow run youtube-publish.yml --ref main -f mode=private-pilot
gh run list --workflow youtube-publish.yml --limit 5
# Substitute the private-pilot run ID shown above
gh run watch RUN_ID --exit-status
```

After the pilot completes, find the watch URL in the [private publishing manifest](https://github.com/SeojinSeojin/stem-virtual-idols-artifacts/blob/main/youtube-publishing/manifest.json). On the authenticated channel, check playback, thumbnail, both caption tracks, and Korean metadata. Re-run `private-pilot` to recover an incomplete step on the same upload.

For an existing private pilot with a thumbnail awaiting channel verification, set the repository variable `PILOT_RETRY_UNTIL` to an ISO 8601 UTC deadline. While scheduled publishing is off, GitHub checks the pilot at its regular six-hour cadence. The recovery mode only operates on an existing private video ID and exits without changing anything once the pilot is ready or the deadline passes. Remove the variable after review if you want to skip the scheduled job entirely.

For a local dry run, install Python 3.12, FFmpeg with ffprobe, and GitHub CLI. Authenticate GitHub for private release reads. Dry runs read GitHub and write local review files.

```bash
python3.12 -m venv .venv/publishing
source .venv/publishing/bin/activate
python -m pip install -r config/publishing/requirements.txt
python scripts/publishing/publish.py dry-run --only next-token-mv
python scripts/publishing/publish.py dry-run
python -m unittest discover -s scripts/publishing -v
```

Review `work/youtube/prepared/<video-id>/` for the three candidate thumbnails, selected JPEG, separate SRTs, and upload metadata. `calendar.json` previews slots relative to today with an empty schedule. GitHub Actions reports preparation results in its logs and keeps private media off the public repository's artifacts.

## Enable the calendar after reviewing the pilot

Set `publication_enabled` to `true` in `config/publishing/releases.json` on `main`, and set the repository Actions variable `PUBLISH_ENABLED` to `true`. Both switches must be on. The scheduled workflow runs four times per day, plus checks around daily Shorts and Tuesday/Friday MV slots, and handles one new video per invocation. YouTube rejected native scheduling on the Next Token pilot because the video had previously been public. Actions will make that same video public at the first eligible run after its reserved slot. Other videos use native YouTube scheduling when YouTube confirms the time. If an accepted update omits the time, Actions checks it again at the reserved slot.

```bash
gh variable set PUBLISH_ENABLED --body true
gh workflow run youtube-publish.yml --ref main -f mode=scheduled
```

The default calendar uses New York time. Shorts can take a noon slot daily, and MVs can take Tuesday and Friday at 6 p.m. The queue starts with Next Token, Gradient Descent, Backpropagation, Attention, and Reinforcement Learning, with educational, hook, and duo performance Shorts. Edit the time zone, slots, lead time, lookahead, and queue order in `releases.json`. Weekday keys run from `0` (Monday) to `6` (Sunday). Existing reserved slots are taken into account. Changing the switches stops future operations. Already scheduled videos retain their YouTube publication times.

## Approve and discover new renders

The publishing catalog is the producer's approval record. Each run checks the private release for its highest approved integer version per stable video ID. Add a record at final promotion with the release tag, exact asset name, SHA-256, song ID, kind, and caption input hash. Supply three or more frame timestamps reviewed against the exact master for coverage, anatomy, expression, and composition. The thumbnail selector combines the supplied composition scores with measured contrast and detail. Add or edit song-specific copy in `metadata.json`. Release filenames alone carry no publishing approval.

For archive members, pin both the archive hash and the member hash. For Shorts, record the exact source window and its highlight ID from the song's `highlights.json`. Preserve a stable video ID when replacing a cut. Use a distinct ID for a different performance or highlight. To compute the caption fingerprint from the repository root:

```bash
PYTHONPATH=scripts/publishing python -c 'from media import caption_input_hash; print(caption_input_hash({"song": "00-nexttoken"}))'
sha256sum /path/to/final.mp4
```

The seeded catalog uses the main release manifest for Next Token, Gradient Descent, and Attention. It uses the final Reinforcement Learning records and inspection notes from the production branch, and the archived Backpropagation v6 full master. The owner subsequently approved the archived Backpropagation Short, tracked as `backpropagation-hook`. The other loose previews, older masters, experimental cuts, and duplicate Shorts aliases stay out of the queue. No approved solo fancam was found. Current metadata includes the original performers, educational terms, project and production credits, and Korean localizations for selected MVs.

## Recovery

The private manifest records each exact video checksum, source, version, YouTube ID and URL, title, publication time, upload phase, thumbnail, caption tracks, and playlist status. GitHub Actions serializes runs. GitHub's compare-and-swap Contents API checkpoints the manifest before the last upload bytes can be sent. The resumable session is kept in memory. A rerun reconciles an ambiguous upload by its deterministic YouTube tag using the channel's uploads playlist. If YouTube still returns no match, the upload stays on hold. Keep the tag and manifest entry until resolved. Clear a pending entry only after the channel owner confirms no video was created.

The runner verifies YouTube processing, waits for both caption tracks to reach `serving`, sets the thumbnail, and then schedules. A post-upload error resumes at the outstanding step. An exhausted API quota stops the run. Retry after the quota reset or the channel upload limit clears. The local upload command uses the same private state, so use the serialized GitHub workflow for live operations. [YouTube resumable uploads](https://developers.google.com/youtube/data/guides/using_resumable_upload_protocol) · [Quota calculator](https://developers.google.com/youtube/data/determine_quota_cost)

## Verification

- The local dry-run covered 15 real release files, six full videos and nine Shorts. It verified SHA-256, decoded both streams with FFmpeg, generated three frame candidates and two validated subtitle tracks per video, and produced a release calendar.
- Three audio excerpts from each of the nine Shorts matched the corresponding full master window at 1 ms sampling resolution.
- A fresh-cache Next Token run downloaded the pilot from the private release and produced 17 cues per language. The asset's duration was 59.167 seconds.
- The seven regression tests exercise resumable transfer, manifest checkpoint ordering, thumbnail-only recovery, ambiguous uploads, caption reconciliation, and the release calendar.
- The live pilot verified the channel and OAuth scope, processed Next Token, and registered both caption tracks as serving. The recovery run set the custom thumbnail on the original upload after YouTube enabled thumbnail access.

## December 4–5, 2026 launch

The owner requested a two-day launch for the 15 approved assets. `launch_slots` in `releases.json` pins individual publication times (New York, UTC−05:00); the temporary Actions cron checks hourly during the launch window, in addition to the regular calendar checks. The original Next Token MV and opening Short reservations remain intact. The already uploaded Gradient Descent MV is moved from December 8 only if its existing private reservation is verified (or the new reservation is already present). No new upload is created for it. A missed slot falls back to the normal calendar; quota, upload limits, processing and runner delays can prevent a two-day completion. The ordinary recurring release calendar remains unchanged for future songs. The fast cron has a year guard. Tests run before live publishing.

## Search-first metadata (December 6, 2026)

The catalog uses concept-first English titles and Korean localizations for all 15 videos. The scheduled publisher performs a one-time migration of existing catalog videos, checking the channel and checksum marker before updating only snippet and localizations. It verifies the resulting title, description and Korean localization, checkpoints the revision in the private journal, and never changes video ID, status, captions or publication time. Other language localizations are preserved. Thumbnail text settings apply to new preparation; existing thumbnails are not replaced by this migration. This is an SEO hypothesis, not a guarantee of search ranking.
