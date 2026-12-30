"""Regression tests for ambiguous upload recovery and publication gates."""
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

from publish import (TRACKS, calendar_publish, calendar_slot, configure_publication, load, publish,
                     publish_due_reissue, register_captions, release_now, release_slot, reschedule_launch)
from youtube import APIError, YouTube

from publish import sync_existing_metadata, METADATA_REVISION, video_body


class PublishingTests(unittest.TestCase):
    def test_resumable_final_response_loss_probes_same_session(self):
        yt = YouTube.__new__(YouTube)
        checkpoint = Mock()
        location = "https://youtube.googleapis.com/upload/session"
        yt.request = Mock(side_effect=[
            SimpleNamespace(headers={"Location": location}),
            APIError("Transfer"), SimpleNamespace(status_code=201, json=lambda: {"id": "done"}),
        ])
        with TemporaryDirectory() as temporary, patch("youtube.time.sleep"):
            path = Path(temporary) / "video.mp4"
            path.write_bytes(b"video")
            self.assertEqual(yt.upload(path, {"snippet": {}}, checkpoint), "done")
        checkpoint.assert_called_once()
        calls = yt.request.call_args_list
        self.assertEqual(sum(call.args[0] == "POST" for call in calls), 1)
        self.assertEqual(calls[-1].args[1], location)
        self.assertEqual(calls[-1].kwargs["headers"]["Content-Range"], "bytes */5")

    def test_resumable_does_not_send_final_bytes_without_journal(self):
        yt = YouTube.__new__(YouTube)
        yt.request = Mock(return_value=SimpleNamespace(headers={
            "Location": "https://youtube.googleapis.com/upload/session"}))
        with TemporaryDirectory() as temporary:
            path = Path(temporary) / "video.mp4"
            path.write_bytes(b"video")
            with self.assertRaisesRegex(ValueError, "checkpoint"):
                yt.upload(path, {"snippet": {}}, Mock(side_effect=ValueError("checkpoint")))
        self.assertEqual([call.args[0] for call in yt.request.call_args_list], ["POST"])

    def test_thumbnail_retry_reuses_uploaded_id(self):
        entry = load("releases.json")["approved"][0]
        sha = entry["sha256"]
        record = {"youtube_video_id": "existing", "video_url": "test", "upload_status": "processed",
                  "thumbnail_status": "pending", "subtitle_status": {}, "playlist_status": "unconfigured"}
        journal = Mock(data={"videos": {sha: record}})
        yt = Mock()
        with (patch("publish.prepare", return_value=(Path("video"), Path("."), {"snippet": {"tags": ["marker"]}})),
              patch("publish.register_captions") as captions):
            publish(entry, {}, SimpleNamespace(work=Path("."), cache=Path(".")), yt, journal, None, pilot=True)
        yt.upload.assert_not_called()
        yt.verify_processing.assert_not_called()
        yt.thumbnail.assert_called_once_with("existing", Path("thumbnail.jpg"))
        captions.assert_called_once()
        self.assertEqual(record["upload_status"], "ready")
        register = Mock()
        yt.thumbnail.side_effect = APIError("Set thumbnail")
        record.update(upload_status="processed", thumbnail_status="pending")
        with (patch("publish.prepare", return_value=(Path("video"), Path("."), {"snippet": {"tags": ["marker"]}})),
              patch("publish.register_captions", register), self.assertRaises(APIError)):
            publish(entry, {}, SimpleNamespace(work=Path("."), cache=Path(".")), yt, journal, None, pilot=True)
        register.assert_called_once()
        self.assertEqual(record["thumbnail_status"], "pending")

    def test_unresolved_final_upload_is_never_reinserted(self):
        entry = load("releases.json")["approved"][0]
        record = {"youtube_video_id": None, "upload_status": "finalizing"}
        journal = Mock(data={"videos": {entry["sha256"]: record}})
        yt = Mock()
        yt.recover_video.return_value = None
        with patch("publish.prepare", return_value=(Path("video"), Path("."), {"snippet": {"tags": ["marker"]}})):
            with self.assertRaisesRegex(ValueError, "unknown"):
                publish(entry, {}, SimpleNamespace(work=Path("."), cache=Path(".")), yt, journal, None, pilot=True)
        yt.upload.assert_not_called()

    def test_mbti_korean_track_and_category(self):
        yt = Mock()
        yt.caption_tracks.return_value = [
            {"id": "ko", "snippet": {"name": "한국어", "language": "ko", "status": "serving"}}
        ]
        record = {"youtube_video_id": "existing", "subtitle_status": {}}
        with TemporaryDirectory() as folder:
            (Path(folder) / "korean.srt").touch()
            register_captions(yt, Mock(), record, Path(folder))
        yt.upload_caption.assert_not_called()
        self.assertEqual(set(record["subtitle_status"]), {"korean"})
        body = video_body({"format": "mbti"}, load("metadata.json")["mbti-001"], "test")
        self.assertEqual(body["snippet"]["categoryId"], "23")
        self.assertTrue(body["status"]["containsSyntheticMedia"])
        self.assertEqual(body["status"]["privacyStatus"], "private")

    def test_serving_captions_are_reconciled_without_reinserting(self):
        yt = Mock()
        yt.caption_tracks.return_value = [
            {"id": field, "snippet": {"name": name, "language": language, "status": "serving"}}
            for field, (language, name) in TRACKS.items()
        ]
        record = {"youtube_video_id": "existing", "subtitle_status": {}}
        register_captions(yt, Mock(), record, Path("."))
        yt.upload_caption.assert_not_called()
        self.assertEqual(set(record["subtitle_status"]), set(TRACKS))

    def test_pilot_reissue_waits_for_reserved_time(self):
        yt = Mock()
        journal = Mock()
        yt.video.return_value = {"status": {"privacyStatus": "private"}}
        rejection = APIError("videos")
        rejection.reason = "invalidPublishAt"
        yt.call.side_effect = rejection
        slot = "2099-12-04T23:00:00+00:00"
        record = {"youtube_video_id": "pilot", "publication_time": None, "upload_status": "ready"}
        configure_publication(yt, journal, record, slot, allow_republish=True)
        self.assertEqual(record["upload_status"], "runner_scheduled")
        yt.call.reset_mock(side_effect=True)
        publish_due_reissue(yt, journal, record, datetime(2099, 12, 4, 22, tzinfo=timezone.utc))
        yt.call.assert_not_called()
        yt.video.side_effect = [{"status": {"privacyStatus": value}} for value in ("private", "public")]
        publish_due_reissue(yt, journal, record, datetime(2099, 12, 4, 23, tzinfo=timezone.utc))
        self.assertEqual(yt.call.call_args.args[2]["status"]["privacyStatus"], "public")
        self.assertEqual(record["upload_status"], "public")

    def test_calendar_respects_dst_and_prior_reservation(self):
        now = datetime(2026, 10, 31, 14, tzinfo=timezone.utc)
        schedule = load("releases.json")["schedule"]
        first = calendar_slot("short", schedule, [], now)
        self.assertEqual(first, "2026-11-01T17:00:00+00:00")
        second = calendar_slot("short", schedule, [{"publication_time": first}], now)
        self.assertEqual(second, "2026-11-02T17:00:00+00:00")

    def test_launch_slot_uses_fixed_date_then_falls_back(self):
        config = load("releases.json")
        entry = next(e for e in config["approved"] if e["id"] == "gradient-descent-valley")
        now = datetime(2026, 12, 4, 6, tzinfo=timezone.utc)
        self.assertEqual(release_slot(entry, config, [], now), "2026-12-04T15:00:00+00:00")
        self.assertNotEqual(release_slot(entry, config, [], datetime(2026, 12, 6, tzinfo=timezone.utc)),
                            "2026-12-04T15:00:00+00:00")

    def test_launch_reschedule_reuses_existing_video(self):
        yt, journal = Mock(), Mock()
        old, new = "2026-12-08T23:00:00+00:00", "2026-12-04T18:00:00+00:00"
        record = {"id": "gradient-descent-mv", "youtube_video_id": "existing",
                  "upload_status": "scheduled", "publication_time": old}
        yt.video.side_effect = [{"status": {"privacyStatus": "private", "publishAt": slot}}
                                for slot in (old, new)]
        reschedule_launch(yt, journal, record, old, new, datetime(2026, 12, 4, 6, tzinfo=timezone.utc))
        yt.upload.assert_not_called()
        self.assertEqual(yt.call.call_args.args[2]["id"], "existing")
        self.assertEqual(record["publication_time"], new)
        journal.save.assert_called_once()

    def test_launch_reschedule_reconciles_lost_response(self):
        yt, journal = Mock(), Mock()
        old, new = "2026-12-08T23:00:00+00:00", "2026-12-04T18:00:00+00:00"
        record = {"id": "gradient-descent-mv", "youtube_video_id": "existing",
                  "upload_status": "scheduled", "publication_time": old}
        yt.video.return_value = {"status": {"privacyStatus": "private", "publishAt": new}}
        reschedule_launch(yt, journal, record, old, new, datetime(2026, 12, 4, 6, tzinfo=timezone.utc))
        yt.call.assert_not_called()
        self.assertEqual(record["publication_time"], new)

    def test_metadata_migration_preserves_video_and_other_languages(self):
        entry = load("releases.json")["approved"][0]
        metadata = load("metadata.json")
        marker = "stempop-sha256-" + entry["sha256"]
        desired = video_body(entry, metadata[entry["id"]], marker)
        record = {"youtube_video_id": "existing", "upload_status": "scheduled",
                  "publication_time": "2099-01-01T00:00:00+00:00", "title": "old"}
        journal = Mock(data={"videos": {entry["sha256"]: record}})
        yt = Mock(channel="channel")
        old = {"snippet": dict(desired["snippet"], channelId="channel", title="old"),
               "localizations": {"es": {"title": "es", "description": "es"}}}
        new = {"snippet": dict(desired["snippet"], channelId="channel"),
               "localizations": dict(old["localizations"], **desired["localizations"])}
        yt.call.side_effect = [{"items": [old]}, {}, {"items": [new]}]
        sync_existing_metadata(yt, journal, {entry["id"]: entry}, metadata)
        write = yt.call.call_args_list[1]
        self.assertEqual(write.args[0], "PUT")
        self.assertNotIn("status", write.args[2])
        self.assertEqual(write.args[2]["localizations"]["es"], old["localizations"]["es"])
        self.assertEqual(record["metadata_revision"], METADATA_REVISION)
        self.assertEqual(record["publication_time"], "2099-01-01T00:00:00+00:00")
        yt.upload.assert_not_called()
        yt.call.reset_mock()
        sync_existing_metadata(yt, journal, {entry["id"]: entry}, metadata)
        yt.call.assert_not_called()

    def test_calendar_publish_puts_the_short_after_its_mv(self):
        config, metadata = load("releases.json"), {"description": "ready"}
        entries = {e["id"]: e for e in config["approved"]}
        mv, short = entries["beyond-the-maze-mv"], entries["beyond-the-maze-full"]
        now = datetime(2026, 12, 28, 15, 30, tzinfo=timezone.utc)
        journal, yt = Mock(data={"videos": {}}), Mock()
        yt.recover_video.return_value = None

        def reserve(entry, _metadata, _args, _yt, journal, slot):
            journal.data["videos"][entry["sha256"]] = {"id": entry["id"], "sha256": entry["sha256"],
                                                       "upload_status": "scheduled", "publication_time": slot}

        with patch("publish.publish", side_effect=reserve) as write:
            with self.assertRaisesRegex(ValueError, "publication time first"):
                calendar_publish(short, metadata, None, config, yt, journal, now)
            calendar_publish(mv, metadata, None, config, yt, journal, now)
            calendar_publish(short, metadata, None, config, yt, journal, now)
            calendar_publish(mv, metadata, None, config, yt, journal, now)
            self.assertEqual(write.call_count, 2)
        records = journal.data["videos"]
        self.assertEqual(records[mv["sha256"]]["publication_time"], "2026-12-29T23:00:00+00:00")
        self.assertEqual(records[short["sha256"]]["publication_time"], "2026-12-30T17:00:00+00:00")

    def test_release_now_reuses_the_scheduled_video(self):
        entry = {"id": "x", "sha256": "sha"}
        record = {"youtube_video_id": "existing", "upload_status": "scheduled",
                  "publication_time": "2099-01-01T00:00:00+00:00"}
        journal, yt = Mock(data={"videos": {"sha": record}}), Mock()
        yt.video.side_effect = [{"status": {"privacyStatus": "private", "publishAt": "2099-01-01T00:00:00Z"}},
                                {"status": {"privacyStatus": "public"}}]
        release_now(entry, yt, journal)
        body = yt.call.call_args.args[2]
        self.assertEqual((body["id"], body["status"]["privacyStatus"]), ("existing", "public"))
        self.assertNotIn("publishAt", body["status"])
        yt.upload.assert_not_called()
        self.assertEqual(record["upload_status"], "public")
        self.assertLess(record["publication_time"], "2099")

    def test_calendar_publish_refuses_a_master_already_on_the_channel(self):
        config = load("releases.json")
        entry = next(e for e in config["approved"] if e["id"] == "beyond-the-maze-mv")
        yt = Mock()
        yt.recover_video.return_value = "existing"
        with patch("publish.publish") as write, self.assertRaisesRegex(ValueError, "already on the channel"):
            calendar_publish(entry, {}, None, config, yt, Mock(data={"videos": {}}),
                             datetime(2026, 12, 28, tzinfo=timezone.utc))
        write.assert_not_called()


if __name__ == "__main__":
    unittest.main()


class MasterResolutionTests(unittest.TestCase):
    """1080p (already published), 1440p and 2160p (production from 2026-12-09) masters verify; others are refused."""

    def make(self, folder, w, h):
        import subprocess
        path = Path(folder) / f"{w}x{h}.mp4"
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=gray:s={w}x{h}:r=30:d=1",
                        "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "1", "-c:v", "libx264", "-preset",
                        "ultrafast", "-c:a", "aac", "-shortest", str(path)], check=True)
        return path

    def test_accepts_1080p_and_1440p_rejects_other_sizes(self):
        from media import verify_video
        with TemporaryDirectory() as folder:
            for kind, ok, bad in (("mv", [(1920, 1080), (2560, 1440), (3840, 2160)], [(960, 540), (1280, 720)]),
                                  ("short", [(1080, 1920), (1440, 2560), (2160, 3840)], [(540, 960), (1920, 1080)])):
                entry = {"id": f"t-{kind}", "kind": kind}
                for w, h in ok:
                    self.assertGreater(verify_video(self.make(folder, w, h), entry), 0)
                for w, h in bad:
                    with self.assertRaises(ValueError):
                        verify_video(self.make(folder, w, h), entry)
            pinned = {"id": "pinned", "kind": "mv", "resolution": [1920, 1080]}
            with self.assertRaises(ValueError):
                verify_video(self.make(folder, 2560, 1440), pinned)
