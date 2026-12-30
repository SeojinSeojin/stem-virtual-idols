"""Prepare, preview and publish approved STEM POP videos."""
import argparse
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import sys
import time
from zoneinfo import ZoneInfo

from media import ROOT, captions, discover, download, thumbnail, verify_video
from youtube import APIError, Journal, YouTube

CONFIG = ROOT / "config/publishing"
ENV = ("GH_TOKEN", "YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET",
       "YOUTUBE_REFRESH_TOKEN", "YOUTUBE_CHANNEL_ID")
TRACKS = {"original": ("ko", "Original lyrics (Korean / English)"),
          "english": ("en", "English translation")}


def load(name):
    return json.loads((CONFIG / name).read_text(encoding="utf-8"))


def quiz_body(entry, metadata, marker):
    """Quiz Shorts: Education category, one language, all words on screen and no speech."""
    description = metadata["description"] + "\n\n" + " ".join(metadata["hashtags"])
    tags = metadata["keywords"] + [marker]
    if (not 0 < len(metadata["title"]) <= 100 or len(description.encode()) > 5000
            or any(c in metadata["title"] + description for c in "<>") or sum(len(t) + 3 for t in tags) > 500):
        raise ValueError(f"Metadata length or characters are invalid for {entry['id']}")
    return {"snippet": {"title": metadata["title"], "description": description, "tags": tags,
                        "categoryId": "27", "defaultLanguage": metadata["language"]},
            "status": {"privacyStatus": "private", "containsSyntheticMedia": True,
                       "selfDeclaredMadeForKids": metadata["made_for_kids"]}}


def video_body(entry, metadata, marker):
    if entry.get("format") == "mbti":
        body = quiz_body(entry, metadata, marker)
        body["snippet"].update(categoryId="23", defaultAudioLanguage="ko")
        return body
    if entry.get("format") == "quiz":
        return quiz_body(entry, metadata, marker)
    title = metadata["title"]
    description = (f"{metadata['description']}\n\nPerformers • {', '.join(metadata['members'])}\n"
                   "Music • STEM POP (AI-generated music, made with Suno)\n"
                   "Animation • STEM POP (Three.js / VRM; VRoid Project sample bases)\n"
                   "Project • https://github.com/SeojinSeojin/stem-virtual-idols\n\n"
                   + " ".join(metadata["hashtags"]))
    tags = metadata["keywords"] + [marker]
    if (not 0 < len(title) <= 100 or len(description.encode()) > 5000
            or any(c in title + description for c in "<>") or sum(len(t) + 3 for t in tags) > 500):
        raise ValueError(f"Metadata length or characters are invalid for {entry['id']}")
    body = {"snippet": {"title": title, "description": description, "tags": tags,
                        "categoryId": "10", "defaultLanguage": "en", "defaultAudioLanguage": "ko"},
            "status": {"privacyStatus": "private", "containsSyntheticMedia": True,
                       "selfDeclaredMadeForKids": metadata["made_for_kids"]}}
    if "ko" in metadata:
        localized = metadata["ko"]
        if (not 0 < len(localized["title"]) <= 100 or len(localized["description"].encode()) > 5000
                or any(c in localized["title"] + localized["description"] for c in "<>")):
            raise ValueError(f"Invalid Korean localization for {entry['id']}")
        body["localizations"] = {"ko": localized}
    return body



# One-time owner-approved search-first metadata migration. Keep other languages and
# video status intact; do not re-upload or alter scheduled publication times.
METADATA_REVISION = "2026-12-06-search-first-v1"


def sync_existing_metadata(yt, journal, entries, metadata):
    for entry in entries.values():
        record = journal.data["videos"].get(entry["sha256"])
        if (not record or not record.get("youtube_video_id")
                or record.get("upload_status") not in {"ready", "scheduled", "runner_scheduled", "public"}
                or record.get("metadata_revision") == METADATA_REVISION):
            continue
        vid = record["youtube_video_id"]
        marker = "stempop-sha256-" + entry["sha256"]
        items = yt.call("GET", "videos", id=vid, part="snippet,localizations").get("items", [])
        if len(items) != 1 or items[0]["snippet"]["channelId"] != yt.channel:
            raise ValueError("Cannot verify ownership for metadata migration")
        current = items[0]
        existing = current["snippet"]
        if marker not in existing.get("tags", []):
            raise ValueError("Cannot verify video checksum marker for metadata migration")
        desired = video_body(entry, metadata[entry["id"]], marker)
        snippet = desired["snippet"].copy()
        for key in ("categoryId", "defaultAudioLanguage"):
            if key in existing:
                snippet[key] = existing[key]
        localizations = dict(current.get("localizations", {}))
        localizations.update(desired.get("localizations", {}))
        if any(existing.get(k) != v for k, v in snippet.items()) or localizations != current.get("localizations", {}):
            yt.call("PUT", "videos", {"id": vid, "snippet": snippet, "localizations": localizations},
                    part="snippet,localizations", retry=False)
            verified = yt.call("GET", "videos", id=vid, part="snippet,localizations").get("items", [])
            if (len(verified) != 1
                    or verified[0]["snippet"]["channelId"] != yt.channel
                    or verified[0]["snippet"].get("title") != snippet["title"]
                    or verified[0]["snippet"].get("description") != snippet["description"]
                    or verified[0].get("localizations", {}).get("ko") != localizations.get("ko")):
                raise ValueError("Metadata update not confirmed; retry the same video")
        record["title"] = snippet["title"]
        record["metadata_revision"] = METADATA_REVISION
        journal.save()
        print(f"{entry['id']}: search-first metadata verified")


def calendar_slot(kind, schedule, records, now):
    zone = ZoneInfo(schedule["timezone"])
    slots = schedule["slots"][kind]
    cutoff = now + timedelta(hours=schedule["lead_hours"])
    used = {datetime.fromisoformat(item["publication_time"])
            for item in records if item.get("publication_time")}
    today = now.astimezone(zone).date()
    for offset in range(1 + schedule["horizon_days"]):
        day = today + timedelta(days=offset)
        for clock in sorted(set(slots.get(str(day.weekday()), []) + slots.get("daily", []))):
            hour, minute = map(int, clock.split(":"))
            candidate = datetime.combine(day, datetime.min.time(), tzinfo=zone).replace(hour=hour, minute=minute)
            utc = candidate.astimezone(timezone.utc)
            if utc > cutoff and utc not in used and utc.astimezone(zone).replace(fold=0) == candidate:
                return utc.isoformat()
    return None


def release_slot(entry, config, records, now):
    """Use the owner-approved launch window, then restore the normal calendar."""
    records = list(records)
    fixed = config.get("launch_slots", {}).get(entry["id"])
    reserved = {datetime.fromisoformat(r["publication_time"]) for r in records
                if r.get("publication_time")}
    if fixed:
        target = datetime.fromisoformat(fixed)
        if target > now + timedelta(minutes=15) and target not in reserved:
            return target.astimezone(timezone.utc).isoformat()
    # Do not consume a different video's launch reservation in the normal calendar.
    reserved_records = records + [{"publication_time": t} for t in config.get("launch_slots", {}).values()
                                  if datetime.fromisoformat(t) > now]
    return calendar_slot(entry["kind"], config["schedule"], reserved_records, now)


def calendar_publish(entry, metadata, args, config, yt, journal, now):
    """Upload one approved video privately and give it the next free slot of the channel calendar."""
    records = journal.data["videos"]
    record = records.get(entry["sha256"])
    if record and record["upload_status"] in {"runner_scheduled", "scheduled", "public"}:
        print(f"{entry['id']} is already {record['upload_status']}; nothing to upload")
        return
    if "@MV@" in json.dumps(metadata):
        raise ValueError("Add the music video link to the description first")
    if any(item["id"] == entry["id"] and item["sha256"] != entry["sha256"] for item in records.values()):
        raise ValueError(f"Another cut of {entry['id']} is already in the publishing manifest")
    if record is None and yt.recover_video("stempop-sha256-" + entry["sha256"]):
        raise ValueError("This master is already on the channel but not in the manifest; reconcile it first")
    earliest = now
    if "publish_after" in entry:
        times = [item.get("publication_time") for item in records.values() if item["id"] == entry["publish_after"]]
        if len(times) != 1 or not times[0]:
            raise ValueError(f"{entry['publish_after']} needs a publication time first")
        earliest = max(now, datetime.fromisoformat(times[0]) - timedelta(hours=config["schedule"]["lead_hours"]))
    slot = (record or {}).get("publication_time")
    if slot is None or datetime.fromisoformat(slot) <= now + timedelta(minutes=5):
        slot = release_slot(entry, config, records.values(), earliest)
    if not slot:
        raise ValueError("No calendar slot is available")
    publish(entry, metadata, args, yt, journal, slot)
    print(f"{entry['id']} reserved for {records[entry['sha256']]['publication_time']}")


def release_now(entry, yt, journal):
    """Owner request: make an already scheduled upload public now, without a new upload."""
    record = journal.data["videos"].get(entry["sha256"])
    if not record or record["upload_status"] not in {"scheduled", "public"}:
        raise ValueError(f"{entry['id']} is not a finished, scheduled upload")
    vid = record["youtube_video_id"]
    status = yt.video(vid)["status"]
    if status["privacyStatus"] == "private":
        yt.call("PUT", "videos", {"id": vid, "status": publication_status(status, "public")}, retry=False, part="status")
        # Poll the same video only; the write is never repeated here.
        for delay in (0, 3, 6, 12, 20):
            time.sleep(delay)
            status = yt.video(vid)["status"]
            if status["privacyStatus"] == "public":
                break
    if status["privacyStatus"] != "public":
        raise ValueError("YouTube did not confirm public visibility; rerun to check the same video")
    if record["upload_status"] != "public":
        record.update(upload_status="public", publication_time=datetime.now(timezone.utc).isoformat())
        journal.save()
    print(f"{entry['id']} is public")


def report_status(entry, yt, journal):
    """Read-only check of an uploaded video. The URL stays in the private manifest."""
    record = journal.data["videos"].get(entry["sha256"])
    if not record or not record.get("youtube_video_id"):
        raise ValueError(f"{entry['id']} has no upload in the manifest")
    vid = record["youtube_video_id"]
    item, = yt.call("GET", "videos", id=vid,
                    part="snippet,status,contentDetails,fileDetails,processingDetails,localizations")["items"]
    if item["snippet"]["channelId"] != yt.channel:
        raise ValueError("The video belongs to another channel")
    status, details = item["status"], item["contentDetails"]
    print(json.dumps({
        "id": entry["id"], "manifest": record["upload_status"], "publication_time": record["publication_time"],
        "privacy": status["privacyStatus"], "publishAt": status.get("publishAt"), "upload": status["uploadStatus"],
        "processing": item.get("processingDetails"), "definition": details.get("definition"),
        "duration": details.get("duration"),
        "source_video": [{k: v.get(k) for k in ("widthPixels", "heightPixels", "frameRateFps", "codec")}
                         for v in item.get("fileDetails", {}).get("videoStreams", [])],
        "thumbnail": record["thumbnail_status"], "thumbnail_sizes": sorted(item["snippet"].get("thumbnails", {})),
        "localizations": sorted(item.get("localizations", {})),
        "captions": [{k: t["snippet"].get(k) for k in ("language", "name", "status", "isDraft")}
                     for t in yt.caption_tracks(vid)]}, ensure_ascii=False, indent=2))


def reschedule_launch(yt, journal, record, old_slot, target_slot, now):
    """Move a known private scheduled upload without inserting a new video."""
    if record["upload_status"] != "scheduled":
        return
    old = datetime.fromisoformat(old_slot)
    target = datetime.fromisoformat(target_slot)
    if datetime.fromisoformat(record["publication_time"]) != old or target <= now + timedelta(minutes=15):
        return
    vid = record["youtube_video_id"]
    status = yt.video(vid)["status"]
    if status["privacyStatus"] == "public":
        record["upload_status"] = "public"
        journal.save()
        return
    if status["privacyStatus"] != "private" or not status.get("publishAt"):
        raise ValueError("Launch reschedule requires a verified private scheduled video")
    actual = datetime.fromisoformat(status["publishAt"].replace("Z", "+00:00"))
    if actual not in (old, target):
        raise ValueError("External publication change detected; refusing to overwrite")
    if actual == old:
        update = publication_status(status, "private")
        update["publishAt"] = target.astimezone(timezone.utc).isoformat()
        yt.call("PUT", "videos", {"id": vid, "status": update}, retry=False, part="status")
        for _ in range(5):
            state = yt.video(vid)["status"]
            confirmed = state.get("publishAt")
            if (state["privacyStatus"] == "private" and confirmed and
                    datetime.fromisoformat(confirmed.replace("Z", "+00:00")) == target):
                break
            time.sleep(5)
        else:
            raise ValueError("Launch reschedule is not confirmed; retry will reconcile the same video")
    record["publication_time"] = target.astimezone(timezone.utc).isoformat()
    journal.save()
    print(f"{record['id']} rescheduled for launch without a new upload")


def prepare(entry, metadata, work, cache):
    out = work / entry["id"]
    out.mkdir(parents=True, exist_ok=True)
    path = download(entry, cache)
    duration = verify_video(path, entry)
    if entry.get("format") == "mbti":
        spec = entry["korean"]
        srt = download({"asset": spec["name"], "release": entry["release"], "sha256": spec["sha256"]}, cache)
        (out / "korean.srt").write_bytes(srt.read_bytes())
        counts = "Korean"
    else:
        counts = "on screen" if entry.get("format") == "quiz" else captions(entry, duration, out)
    selected = thumbnail(path, entry, metadata, duration, out)
    body = video_body(entry, metadata, "stempop-sha256-" + entry["sha256"])
    (out / "metadata.json").write_text(json.dumps(body, ensure_ascii=False, indent=2) + "\n",
                                      encoding="utf-8")
    chosen = "approved asset" if selected is None else f"{selected:.3f}s"
    print(f"{entry['id']} v{entry['version']} verified, {duration:.3f}s, thumbnail {chosen}, captions {counts}")
    return path, out, body


def register_captions(yt, journal, record, out):
    video_id = record["youtube_video_id"]
    tracks = {"korean": ("ko", "한국어")} if (out / "korean.srt").exists() else TRACKS
    pending = [field for field in tracks if record["subtitle_status"].get(field, {}).get("status") != "serving"]
    repaired = set()
    for attempt in range(12):
        if not pending:
            return
        existing = yt.caption_tracks(video_id)
        for field in pending[:]:
            language, name = tracks[field]
            saved = record["subtitle_status"].get(field, {})
            matches = [item for item in existing if item["id"] == saved.get("id") or
                       (item["snippet"]["name"] == name and item["snippet"]["language"] == language)]
            if len(matches) > 1:
                raise ValueError(f"Ambiguous {field} caption registration")
            if not matches:
                if saved:
                    continue
                track_id = yt.upload_caption(video_id, language, name, out / f"{field}.srt")
                record["subtitle_status"][field] = {"id": track_id, "status": "syncing"}
                journal.save()
                continue
            track = matches[0]
            status = track["snippet"]["status"]
            state = {"id": track["id"], "status": status}
            if saved != state:
                record["subtitle_status"][field] = state
                journal.save()
            if status == "failed" and field not in repaired:
                track_id = yt.upload_caption(video_id, language, name, out / f"{field}.srt", track["id"])
                repaired.add(field)
                record["subtitle_status"][field] = {"id": track_id, "status": "syncing"}
                journal.save()
            if status == "serving":
                pending.remove(field)
        if pending and attempt < 11:
            time.sleep(10)
    if pending:
        raise ValueError("Caption registration is pending or rejected; inspect failed tracks and rerun")


def publication_status(status, privacy):
    writable = {"embeddable", "license", "publicStatsViewable", "selfDeclaredMadeForKids"}
    update = {key: status[key] for key in writable & status.keys()}
    update.update(privacyStatus=privacy, containsSyntheticMedia=True)
    return update


def configure_publication(yt, journal, record, slot, allow_republish=False):
    video_id = record["youtube_video_id"]
    status = yt.video(video_id)["status"]
    actual = status.get("publishAt")
    if status["privacyStatus"] == "public" or actual:
        if not record.get("publication_time"):
            raise ValueError("Video already has an external publication setting")
        if actual and datetime.fromisoformat(actual.replace("Z", "+00:00")) != datetime.fromisoformat(record["publication_time"]):
            raise ValueError("YouTube publication time differs from the publishing manifest")
    else:
        if status["privacyStatus"] != "private":
            raise ValueError("Expected a private video before scheduling")
        if not slot:
            return
        # Persist intent before the API write so a lost response can be reconciled.
        record["publication_time"] = slot
        journal.save()
        if datetime.fromisoformat(slot) <= datetime.now(timezone.utc) + timedelta(minutes=5):
            raise ValueError("Publication slot is too close; rerun for a new slot")
        update = publication_status(status, "private")
        update["publishAt"] = slot
        try:
            result = yt.call("PUT", "videos", {"id": video_id, "status": update}, retry=False, part="status")
        except APIError as error:
            if not allow_republish or error.reason != "invalidPublishAt":
                raise
            record["upload_status"] = "runner_scheduled"
            journal.save()
            return
        expected = datetime.fromisoformat(slot)
        for attempt in range(5):
            confirmed = result.get("status", {}) if attempt == 0 else yt.video(video_id)["status"]
            actual = confirmed.get("publishAt")
            if actual:
                if datetime.fromisoformat(actual.replace("Z", "+00:00")) != expected:
                    raise ValueError("YouTube returned a different publication time")
                break
            if confirmed.get("privacyStatus") == "public":
                raise ValueError("YouTube returned public status before the reserved publication time")
            time.sleep(5)
        else:
            # An accepted update may omit the schedule response. Reconcile again at the reserved slot.
            record["upload_status"] = "runner_scheduled"
            journal.save()
            print("YouTube accepted the update without a publication time. GitHub will verify it at the reserved slot.")
            return
    record["upload_status"] = "public" if status["privacyStatus"] == "public" else "scheduled"
    journal.save()


def publish_due_reissue(yt, journal, record, now):
    if datetime.fromisoformat(record["publication_time"]) > now:
        return
    video_id = record["youtube_video_id"]
    status = yt.video(video_id)["status"]
    if status["privacyStatus"] == "private":
        actual = status.get("publishAt")
        if actual:
            if datetime.fromisoformat(actual.replace("Z", "+00:00")) != datetime.fromisoformat(record["publication_time"]):
                raise ValueError("YouTube has a different publication time for this video")
            return
        update = publication_status(status, "public")
        yt.call("PUT", "videos", {"id": video_id, "status": update}, retry=False, part="status")
        # A successful privacy update can take a few seconds to appear in videos.list.
        # Only poll the same upload, never repeat the write in this loop.
        for delay in (0, 3, 6, 12, 20):
            if delay:
                time.sleep(delay)
            status = yt.video(video_id)["status"]
            if status["privacyStatus"] == "public":
                break
    if status["privacyStatus"] != "public":
        raise ValueError("YouTube did not confirm the planned public reissue")
    record["upload_status"] = "public"
    journal.save()


def publish(entry, metadata, args, yt, journal, slot, pilot=False):
    entries = journal.data["videos"]
    sha = entry["sha256"]
    record = entries.get(sha)
    if not entry.get("frames"):
        raise ValueError(f"Reviewed thumbnail frames are required for {entry['id']}")
    if not record or record["upload_status"] != "ready":
        path, out, body = prepare(entry, metadata, args.work, args.cache)
        marker = body["snippet"]["tags"][-1]
        if record is None:
            record = {
                "id": entry["id"], "song_id": entry["song"], "version": entry["version"],
                "source": entry["asset"], "release": entry["release"], "member": entry.get("member"),
                "sha256": sha, "youtube_video_id": None, "video_url": None,
                "title": body["snippet"]["title"], "publication_time": None,
                "upload_status": "finalizing", "thumbnail_status": "pending",
                "subtitle_status": {}, "playlist_status": "pending",
            }

            def checkpoint():
                entries[sha] = record
                if pilot:
                    journal.data["pilot_sha256"] = sha
                journal.save()

            video_id = yt.upload(path, body, checkpoint)
        elif not record["youtube_video_id"]:
            video_id = yt.recover_video(marker)
            if not video_id:
                raise ValueError("Final upload outcome is still unknown. The manifest is holding this upload to prevent duplicates.")
        else:
            video_id = record["youtube_video_id"]
        if not record["youtube_video_id"]:
            record.update(youtube_video_id=video_id, video_url=f"https://youtu.be/{video_id}",
                          upload_status="processing")
            journal.save()
        if record["upload_status"] == "processing":
            yt.verify_processing(video_id)
            record["upload_status"] = "processed"
            journal.save()
        if entry.get("format") != "quiz":  # no speech or lyrics to caption
            register_captions(yt, journal, record, out)
        if record["thumbnail_status"] != "set":
            yt.thumbnail(video_id, out / "thumbnail.jpg")
            record["thumbnail_status"] = "set"
            journal.save()
        playlist = os.getenv("YOUTUBE_SHORTS_PLAYLIST_ID" if entry["kind"] == "short"
                             else "YOUTUBE_MV_PLAYLIST_ID")
        if playlist and record["playlist_status"] != playlist:
            yt.playlist(video_id, playlist)
            record["playlist_status"] = playlist
        if record["playlist_status"] == "pending":
            record["playlist_status"] = "unconfigured"
        record["upload_status"] = "ready"
        journal.save()
    if not pilot and slot is not None:
        configure_publication(yt, journal, record, slot,
                              allow_republish=sha == journal.data["pilot_sha256"])
    print(f"{entry['id']} {record['upload_status']}. Video URL is in the private manifest.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("dry-run", "private-pilot", "publish-now", "publish-calendar", "release-now", "status", "scheduled", "check-auth", "resume-pilot"))
    parser.add_argument("--only", help="Select one video ID for dry-run or publish-now")
    parser.add_argument("--work", type=Path, default=ROOT / "work/youtube/prepared")
    parser.add_argument("--cache", type=Path, default=ROOT / "work/youtube/cache")
    args = parser.parse_args()
    single = {"publish-now", "publish-calendar", "release-now", "status"}
    if args.only and args.mode not in single | {"dry-run"}:
        parser.error("--only requires dry-run, publish-now, publish-calendar, release-now or status")
    if args.mode in single and not args.only:
        parser.error(f"{args.mode} requires --only")
    if args.mode in {"scheduled", "publish-calendar"} and (not load("releases.json")["publication_enabled"]
                                     or os.getenv("PUBLISH_ENABLED") != "true"):
        print("Automatic publishing is disabled")
        return
    if args.mode == "resume-pilot":
        expiry = os.getenv("PILOT_RETRY_UNTIL")
        if not expiry or datetime.fromisoformat(expiry) <= datetime.now(timezone.utc):
            print("Private pilot retry window is closed")
            return
    required = () if args.mode == "dry-run" else ENV[1:] if args.mode == "check-auth" else ENV
    missing = [name for name in required if not os.getenv(name)]
    if missing:
        raise ValueError("Missing environment variables " + ", ".join(missing))
    if args.mode == "check-auth":
        yt = YouTube()
        print(f"Verified channel and caption-management scope for {yt.channel}")
        return
    config = load("releases.json")
    metadata = load("metadata.json")
    approved = config["approved"]
    if args.mode != "dry-run" and any(entry.get("needs_owner_ok") for entry in approved if entry["id"] == args.only):
        raise ValueError(f"{args.only} still needs the owner's approval (docs/QUIZ_UPLOAD_GUIDE.md)")
    if args.mode == "scheduled":
        approved = [entry for entry in approved if entry.get("format") not in ("quiz", "mbti")]  # quizzes go out only by publish-now
    if args.only:
        approved = [entry for entry in approved if entry["id"] == args.only]
    entries = discover(approved)
    if len({entry["sha256"] for entry in entries.values()}) != len(entries):
        raise ValueError("Duplicate approved asset checksums under different video IDs")
    if args.mode == "dry-run":
        calendar = []
        now = datetime.now(timezone.utc)
        selected = [entries[args.only]] if args.only else entries.values()
        for entry in selected:
            prepare(entry, metadata[entry["id"]], args.work, args.cache)
            slot = release_slot(entry, config, calendar, now)
            calendar.append({"video": entry["id"], "publication_time": slot})
        (args.work / "calendar.json").write_text(json.dumps(calendar, indent=2) + "\n")
        return
    yt = YouTube()
    journal = Journal()
    if journal.data["channel_id"] not in (None, yt.channel):
        raise ValueError("The manifest belongs to another YouTube channel")
    journal.data["channel_id"] = yt.channel
    records = journal.data["videos"]
    pilot_sha = journal.data["pilot_sha256"]
    if args.mode == "status":
        report_status(entries[args.only], yt, journal)
        return
    if args.mode == "release-now":
        release_now(entries[args.only], yt, journal)
        return
    if args.mode == "publish-calendar":
        calendar_publish(entries[args.only], metadata[args.only], args, config, yt, journal, datetime.now(timezone.utc))
        return
    if args.mode == "publish-now":
        entry = entries[args.only]
        record = records.get(entry["sha256"])
        if record and record["upload_status"] == "public":
            if yt.video(record["youtube_video_id"])["status"]["privacyStatus"] != "public":
                raise ValueError("The prior publication is no longer public")
            print("Verified the existing public upload")
            return
        if record and record["upload_status"] in {"runner_scheduled", "scheduled"}:
            raise ValueError("The approved master already has a publication slot")
        publish(entry, metadata[args.only], args, yt, journal, slot=None)
        record = records[entry["sha256"]]
        now = datetime.now(timezone.utc)
        if not record.get("publication_time"):
            record["publication_time"] = now.isoformat()
            journal.save()
        publish_due_reissue(yt, journal, record, now)
        if record["upload_status"] != "public":
            raise ValueError("YouTube did not confirm public visibility")
        print("Verified public visibility for the processed upload")
        return
    if args.mode == "resume-pilot":
        record = records.get(pilot_sha, {})
        video_id = record.get("youtube_video_id")
        if not video_id or record["upload_status"] in {"ready", "runner_scheduled", "scheduled", "public"}:
            print("No unfinished private pilot to resume")
            return
        if yt.video(video_id)["status"]["privacyStatus"] != "private":
            raise ValueError("Pilot recovery requires the existing video to be private")
    if args.mode in {"private-pilot", "resume-pilot"}:
        entry = entries[config["pilot"]]
        if pilot_sha and pilot_sha != entry["sha256"]:
            raise ValueError("A private pilot already exists with a different checksum")
        if pilot_sha and records[pilot_sha]["upload_status"] in {"runner_scheduled", "scheduled", "public"}:
            raise ValueError("The pilot has already advanced to publication")
        try:
            publish(entry, metadata[entry["id"]], args, yt, journal, None, pilot=True)
        except APIError as error:
            if (args.mode != "resume-pilot" or error.status != 403
                    or not str(error).startswith("Set thumbnail ")):
                raise
            print("YouTube still denies the custom thumbnail. The private pilot will be retried.")
        return
    if not pilot_sha or records[pilot_sha]["upload_status"] not in {"ready", "runner_scheduled", "scheduled", "public"}:
        raise ValueError("The private pilot must complete before scheduled publishing")
    now = datetime.now(timezone.utc)
    for record in records.values():
        old_slot = config.get("launch_reschedule", {}).get(record["id"])
        target_slot = config.get("launch_slots", {}).get(record["id"])
        if old_slot and target_slot:
            reschedule_launch(yt, journal, record, old_slot, target_slot, now)
        if record["upload_status"] == "runner_scheduled":
            publish_due_reissue(yt, journal, record, now)
        if (record["upload_status"] == "scheduled"
                and datetime.fromisoformat(record["publication_time"]) <= now):
            if yt.video(record["youtube_video_id"])["status"]["privacyStatus"] == "public":
                record["upload_status"] = "public"
                journal.save()
    sync_existing_metadata(yt, journal, entries, metadata)
    for entry in entries.values():
        record = records.get(entry["sha256"], {})
        if record.get("upload_status") in {"runner_scheduled", "scheduled", "public"}:
            continue
        # A superseded cut with an uncertain upload must be resolved before its replacement.
        if any(item["id"] == entry["id"] and item["sha256"] != entry["sha256"]
               and item["upload_status"] == "finalizing" for item in records.values()):
            raise ValueError(f"Resolve the earlier pending upload for {entry['id']} first")
        slot = record.get("publication_time")
        if slot is None:
            slot = release_slot(entry, config, records.values(), now)
        elif datetime.fromisoformat(slot) <= now + timedelta(minutes=5):
            # First reconcile any earlier scheduling write. Otherwise reserve a fresh slot.
            state = yt.video(record["youtube_video_id"])["status"]
            if not state.get("publishAt") and state["privacyStatus"] == "private":
                slot = release_slot(entry, config, records.values(), now)
        if slot:
            publish(entry, metadata[entry["id"]], args, yt, journal, slot)
            return
    print("No approved videos have an available calendar slot")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, OSError) as exc:
        print(f"Publishing stopped. {exc}", file=sys.stderr)
        sys.exit(75 if isinstance(exc, APIError) and exc.reason in
                 {"quotaExceeded", "dailyLimitExceeded", "uploadLimitExceeded"} else 1)
