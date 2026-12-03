"""YouTube API client and private, compare-and-swap publishing journal."""
import base64
import json
import os
import re
import time
import uuid
from urllib.parse import urlsplit

import requests

from media import ARTIFACT_REPO

ROOT = "https://youtube.googleapis.com"
API = ROOT + "/youtube/v3/"
UPLOAD = ROOT + "/upload/youtube/v3/"
SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl"
TRANSIENT = {429, 500, 502, 503, 504}
QUOTA = {"quotaExceeded", "dailyLimitExceeded", "uploadLimitExceeded"}


class APIError(ValueError):
    def __init__(self, label, response=None):
        self.status = response.status_code if response is not None else 0
        self.reason = ""
        if response is not None:
            try:
                error = response.json().get("error", {})
                reason = error if isinstance(error, str) else next(
                    (item.get("reason", "") for item in error.get("errors", [])), "")
                if re.fullmatch(r"[A-Za-z_]{1,60}", reason):
                    self.reason = reason
            except (ValueError, TypeError, AttributeError):
                pass
        hint = " Quota exhausted; retry after the quota resets." if self.reason in QUOTA else ""
        super().__init__(f"{label} failed ({self.status or 'network error'} {self.reason}).{hint}")


def send(session, method, url, label, *, retry=True, accepted=(), **kwargs):
    for attempt in range(5 if retry else 1):
        try:
            response = session.request(method, url, timeout=(15, 100), allow_redirects=False, **kwargs)
        except requests.RequestException:
            error = APIError(label)
            wait = 2 ** attempt
        else:
            if 200 <= response.status_code < 300 or response.status_code in accepted:
                return response
            error = APIError(label, response)
            if response.status_code not in TRANSIENT and error.reason != "rateLimitExceeded":
                raise error
            retry_after = response.headers.get("Retry-After", "")
            wait = max(2 ** attempt, min(int(retry_after), 120)) if retry_after.isdigit() else 2 ** attempt
        if not retry or attempt == 4:
            raise error
        time.sleep(wait)


class Journal:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update(Authorization=f"Bearer {os.environ['GH_TOKEN']}",
                                    Accept="application/vnd.github+json")
        repo = f"https://api.github.com/repos/{ARTIFACT_REPO}"
        details = send(self.session, "GET", repo, "Verify private state repository").json()
        if not details["private"]:
            raise ValueError("Publishing state requires a private repository")
        self.url = repo + "/contents/youtube-publishing/manifest.json"
        self.branch = details["default_branch"]
        reply = send(self.session, "GET", self.url, "Load publishing manifest",
                     params={"ref": self.branch})
        data = reply.json()
        self.sha = data["sha"]
        self.data = json.loads(base64.b64decode(data["content"]))
        if self.data["schema"] != 1:
            raise ValueError("Unknown publishing manifest schema")

    def save(self):
        content = json.dumps(self.data, ensure_ascii=False, indent=2) + "\n"
        response = send(self.session, "PUT", self.url, "Checkpoint publishing manifest",
                        retry=False, json={"message": "Checkpoint YouTube publishing",
                                           "branch": self.branch, "sha": self.sha,
                                           "content": base64.b64encode(content.encode()).decode()})
        self.sha = response.json()["content"]["sha"]


class YouTube:
    def __init__(self):
        expected = os.environ["YOUTUBE_CHANNEL_ID"]
        self.session = requests.Session()
        self.auth = {
            "client_id": os.environ["YOUTUBE_CLIENT_ID"],
            "client_secret": os.environ["YOUTUBE_CLIENT_SECRET"],
            "refresh_token": os.environ["YOUTUBE_REFRESH_TOKEN"],
            "grant_type": "refresh_token",
        }
        self.refresh()
        reply = self.call("GET", "channels", part="id,contentDetails", mine="true")
        channels = reply.get("items", [])
        if len(channels) != 1 or channels[0]["id"] != expected:
            raise ValueError("OAuth channel does not match YOUTUBE_CHANNEL_ID")
        self.channel = expected
        self.uploads = channels[0]["contentDetails"]["relatedPlaylists"]["uploads"]

    def refresh(self):
        token = send(requests.Session(), "POST", "https://oauth2.googleapis.com/token",
                     "OAuth refresh", data=self.auth).json()
        scope = token.get("scope")
        if scope is None:
            scope = send(requests.Session(), "GET", "https://oauth2.googleapis.com/tokeninfo",
                         "OAuth scope inspection", params={"access_token": token["access_token"]}).json()["scope"]
        if SCOPE not in scope.split():
            raise ValueError("Reauthorize OAuth with youtube.force-ssl for caption management")
        self.session.headers["Authorization"] = f"Bearer {token['access_token']}"
        self.expires = time.monotonic() + int(token["expires_in"]) - 90

    def request(self, method, url, label, **kwargs):
        if time.monotonic() > self.expires:
            self.refresh()
        return send(self.session, method, url, label, **kwargs)

    def call(self, method, resource, body=None, *, retry=True, **params):
        return self.request(method, API + resource, resource, params=params,
                            json=body, retry=retry).json()

    def pages(self, resource, **params):
        while True:
            page = self.call("GET", resource, **params)
            yield page.get("items", [])
            if "nextPageToken" not in page:
                return
            params["pageToken"] = page["nextPageToken"]

    def recover_video(self, marker):
        matches = []
        for page in self.pages("playlistItems", playlistId=self.uploads,
                               part="contentDetails", maxResults=50):
            ids = [item["contentDetails"]["videoId"] for item in page]
            if not ids:
                continue
            videos = self.call("GET", "videos", id=",".join(ids), part="snippet").get("items", [])
            matches.extend(video["id"] for video in videos
                           if marker in video["snippet"].get("tags", []))
        if len(matches) > 1:
            raise ValueError("Multiple videos match the pending upload marker")
        return next(iter(matches), None)

    def upload(self, path, body, before_final):
        size = path.stat().st_size
        response = self.request("POST", UPLOAD + "videos", "Start resumable video upload",
                                params={"part": ",".join(body), "uploadType": "resumable"},
                                headers={"X-Upload-Content-Type": "video/mp4",
                                         "X-Upload-Content-Length": str(size)}, json=body, retry=False)
        location = response.headers.get("Location", "")
        url = urlsplit(location)
        if (url.scheme != "https" or url.netloc not in
                {"www.googleapis.com", "youtube.googleapis.com", "www.youtube.com"}):
            raise ValueError("Unexpected YouTube resumable upload endpoint")
        offset = 0
        failures = 0
        checkpointed = False
        probe = False
        with path.open("rb") as file:
            while offset < size:
                file.seek(offset)
                chunk = b"" if probe else file.read(8 * 1024 * 1024)
                if offset + len(chunk) == size and not checkpointed:
                    before_final()
                    checkpointed = True
                content_range = f"bytes */{size}" if probe else f"bytes {offset}-{offset + len(chunk) - 1}/{size}"
                try:
                    reply = self.request("PUT", location, "Transfer resumable video",
                                         accepted=(308,), retry=False, data=chunk,
                                         headers={"Content-Range": content_range, "Content-Type": "video/mp4"})
                except APIError as error:
                    if error.status not in TRANSIENT | {0} or failures >= 5:
                        raise
                    time.sleep(2 ** failures)
                    failures += 1
                    probe = True
                    continue
                if reply.status_code != 308:
                    return reply.json()["id"]
                acknowledged = reply.headers.get("Range", "")
                match = re.fullmatch(r"bytes=0-(\d+)", acknowledged)
                if acknowledged and not match:
                    raise ValueError("Invalid resumable upload byte range")
                next_offset = int(match[1]) + 1 if match else 0
                if not 0 <= next_offset < size:
                    raise ValueError("Unexpected resumable upload byte offset")
                if next_offset <= offset and not probe:
                    failures += 1
                    if failures >= 5:
                        raise ValueError("Resumable upload stopped making progress")
                    time.sleep(2 ** failures)
                if next_offset > offset:
                    failures = 0
                offset = next_offset
                probe = False
        raise ValueError("YouTube did not return the uploaded video ID")

    def video(self, video_id):
        videos = self.call("GET", "videos", id=video_id,
                           part="snippet,status,processingDetails").get("items", [])
        if len(videos) != 1 or videos[0]["snippet"]["channelId"] != self.channel:
            raise ValueError("Cannot verify the uploaded video on the authenticated channel")
        return videos[0]

    def verify_processing(self, video_id):
        for _ in range(24):
            video = self.video(video_id)
            status = video["status"]["uploadStatus"]
            processing = video.get("processingDetails", {}).get("processingStatus")
            if status == "processed" and processing == "succeeded":
                return
            if status in {"failed", "rejected", "deleted"} or processing in {"failed", "terminated"}:
                raise ValueError("YouTube rejected the video or processing failed; inspect its Studio status")
            time.sleep(15)
        raise ValueError("YouTube processing is still pending; rerun to continue")

    def thumbnail(self, video_id, path):
        self.request("POST", UPLOAD + "thumbnails/set", "Set thumbnail",
                     params={"videoId": video_id, "uploadType": "media"},
                     headers={"Content-Type": "image/jpeg"}, data=path.read_bytes())

    def caption_tracks(self, video_id):
        return self.call("GET", "captions", videoId=video_id, part="snippet").get("items", [])

    def upload_caption(self, video_id, language, name, path, track_id=None):
        boundary = uuid.uuid4().hex
        snippet = {"videoId": video_id, "language": language, "name": name, "isDraft": False}
        body = {"snippet": snippet}
        if track_id:
            body = {"id": track_id}
        data = (f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"
                + json.dumps(body)
                + f"\r\n--{boundary}\r\nContent-Type: application/octet-stream\r\n\r\n").encode()
        data += path.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
        return self.request("PUT" if track_id else "POST", UPLOAD + "captions", "Upload caption track",
                            params={"part": "snippet", "uploadType": "multipart"}, retry=False,
                            headers={"Content-Type": f"multipart/related; boundary={boundary}"},
                            data=data).json()["id"]

    def playlist(self, video_id, playlist_id):
        pages = self.pages("playlistItems", playlistId=playlist_id, videoId=video_id,
                           part="id", maxResults=5)
        if not any(pages):
            self.call("POST", "playlistItems", {"snippet": {
                "playlistId": playlist_id, "resourceId": {"kind": "youtube#video", "videoId": video_id}}},
                      part="snippet", retry=False)
