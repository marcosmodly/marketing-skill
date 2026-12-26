#!/usr/bin/env python3
"""
Sends for real, to a stand-in: publish_webhook.py and publish_direct.py post to
a server on this machine that answers the way each platform's documentation
says it does, and the test reads what arrived. Nothing leaves the machine and
no credential here is real. (smoke_publish.sh checks the previews.)
"""
import contextlib
import http.server
import io
import json
import os
import sys
import tempfile
import threading
import urllib.parse
from unittest import mock

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
os.environ["no_proxy"] = os.environ["NO_PROXY"] = "127.0.0.1,localhost"
import http_send  # noqa: E402
import publish_direct  # noqa: E402
import publish_webhook  # noqa: E402

FAKE = "fake-credential-0123456789abcdef"
answers, arrived = {}, []


class StandIn(http.server.BaseHTTPRequestHandler):
    def answer(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        path, _, query = self.path.partition("?")
        arrived.append({"method": self.command, "path": path, "query": query, "headers": self.headers, "body": body})
        found = answers.get((self.command, path), (404, {}, "no such page"))
        status, headers, text = found.pop(0) if isinstance(found, list) else found
        text = (text if isinstance(text, str) else json.dumps(text)).encode()
        self.send_response(status)
        for name, value in {"Content-Length": str(len(text)), **headers}.items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(text)
    do_GET = do_POST = do_PUT = answer

    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), StandIn)
threading.Thread(target=server.serve_forever, daemon=True).start()
HERE = f"http://127.0.0.1:{server.server_port}"
real_open = http_send._opener.open


def reroute(request, timeout):
    """https://api.x.com/2/tweets goes to the stand-in as /api.x.com/2/tweets."""
    url = urllib.parse.urlsplit(request.full_url)
    if url.scheme == "https":
        request.full_url = f"{HERE}/{url.netloc}{url.path}" + (f"?{url.query}" if url.query else "")
    return real_open(request, timeout=timeout)


def run(script, *args, stdin="", **env):
    """Runs one of the scripts and returns its exit code and everything it printed."""
    arrived.clear()
    said = io.StringIO()
    with mock.patch.object(sys, "argv", ["script", *args]), mock.patch.object(sys, "stdin", io.StringIO(stdin)), \
            mock.patch.dict(os.environ, env), mock.patch.object(http_send._opener, "open", reroute), \
            mock.patch("time.sleep"), contextlib.redirect_stdout(said), contextlib.redirect_stderr(said):
        try:
            script.main()
            code = 0
        except SystemExit as e:
            code = e.code or 0
    if FAKE in said.getvalue():
        raise SystemExit(f"FAIL: a credential was printed\n{said.getvalue()}")
    return code, said.getvalue()


def check(name, ok, *shown):
    if not ok:
        print(f"FAIL: {name}", *shown, sep="\n")
        for a in arrived:
            print(a["method"], a["path"], a["query"], a["body"][:300])
        sys.exit(1)
    print(f"ok: {name}")


def form(body):
    return {k: v[0] for k, v in urllib.parse.parse_qs(body.decode()).items()}


# --- the webhook ---------------------------------------------------------------------------------
hook, payload = f"{HERE}/hook", '{"post": "hello"}'
answers[("POST", "/hook")] = (200, {}, {"ok": True})
code, said = run(publish_webhook, "--url", hook, "--header", f"X-Api-Key: {FAKE}", "--confirmed", stdin=payload)
a = arrived[0]
check("a webhook gets the payload, the header, and the plugin's name",
      code == 0 and "Sent to" in said and json.loads(a["body"]) == {"post": "hello"} and a["headers"]["X-Api-Key"] == FAKE
      and a["headers"]["User-Agent"].startswith("marketing-skill/"), said)
code, said = run(publish_webhook, "--url", hook, "--header", f"Authorization: Bearer {FAKE}", "--header", "X-Source: blog",
                 "--header", "user-agent: mine", "--dry-run", stdin=payload)
check("a preview sends nothing, hides the credential, and shows the rest",
      code == 0 and not arrived and "Authorization: Bearer <redacted>" in said and "X-Source: blog" in said
      and "user-agent: mine" in said and "marketing-skill/" not in said, said)
answers[("POST", "/old")] = (301, {"Location": "/hook"}, "")
code, said = run(publish_webhook, "--url", f"{HERE}/old", "--confirmed", stdin=payload)
check("a webhook that moved is a failure, says where to, and isn't followed",
      code == 4 and "Sent to" not in said and f"moved to {HERE}/hook" in said and len(arrived) == 1, said)
answers[("POST", "/old")] = (302, {"Location": "/hook"}, "")
code, said = run(publish_webhook, "--url", f"{HERE}/old", "--confirmed", stdin=payload)
check("a redirect that could mean either says to look first", code == 4 and "check there whether it arrived" in said and len(arrived) == 1, said)
# Google Apps Script answers a post it has taken with a redirect to a one-time address on another host
answers[("POST", "/script")] = (302, {"Location": f"http://localhost:{server.server_port}/answer"}, "")
answers[("GET", "/answer")] = (200, {}, "done")
with mock.patch.object(http_send, "ANSWERS_ELSEWHERE", {"localhost"}):
    code, said = run(publish_webhook, "--url", f"{HERE}/script", "--header", f"Authorization: Bearer {FAKE}", "--confirmed", stdin=payload)
check("a Google Apps Script webhook still works, and its answer is fetched without the credential",
      code == 0 and "Response: done" in said and len(arrived) == 2 and "Authorization" not in arrived[1]["headers"], said)
answers[("POST", "/off")] = (500, {}, {"error": "workflow disabled"})
code, said = run(publish_webhook, "--url", f"{HERE}/off", "--confirmed", stdin=payload)
check("a webhook that fails is a failure", code == 4 and "workflow disabled" in said, said)
code, said = run(publish_webhook, "--url", "http://127.0.0.1:9/hook", "--confirmed", stdin=payload)
check("so is one that isn't there", code == 3 and "Failed to reach" in said, said)

# --- posts ---------------------------------------------------------------------------------------
d = publish_direct
answers[("POST", "/api.x.com/2/tweets")] = (201, {}, {"data": {"id": "1700", "text": "hi"}})
code, said = run(d, "--platform", "x", "--text", "hi", "--confirmed", X_ACCESS_TOKEN=FAKE)
a = arrived[0]
check("x", code == 0 and "Posted: 1700 https://x.com/i/web/status/1700" in said and json.loads(a["body"]) == {"text": "hi"}
      and a["headers"]["Authorization"] == f"Bearer {FAKE}", said)
answers[("POST", "/api.linkedin.com/v2/ugcPosts")] = (201, {"X-RestLi-Id": "urn:li:share:7"}, "")
code, said = run(d, "--platform", "linkedin", "--text", "hi", "--confirmed", LINKEDIN_ACCESS_TOKEN=FAKE, LINKEDIN_AUTHOR_URN="urn:li:person:1")
check("linkedin, whose new post is named in a header", code == 0 and "Posted: urn:li:share:7 https://www.linkedin.com/feed/update/urn:li:share:7/" in said
      and json.loads(arrived[0]["body"])["author"] == "urn:li:person:1", said)
answers[("POST", f"/graph.facebook.com/{d.META_GRAPH_API_VERSION}/5/feed")] = (200, {}, {"id": "5_9"})
code, said = run(d, "--platform", "meta", "--text", "hi & bye", "--confirmed", META_PAGE_ACCESS_TOKEN=FAKE, META_PAGE_ID="5")
check("meta", code == 0 and "Posted: 5_9 https://www.facebook.com/5_9" in said and form(arrived[0]["body"]) == {"message": "hi & bye", "access_token": FAKE}, said)
reddit = {"REDDIT_ACCESS_TOKEN": FAKE, "REDDIT_USER_AGENT": "script:mine:1.0 (by /u/me)"}
answers[("POST", "/oauth.reddit.com/api/submit")] = (200, {}, {"json": {"errors": [], "data": {"id": "abc", "url": "https://www.reddit.com/r/test/comments/abc/hi/"}}})
code, said = run(d, "--platform", "reddit", "--subreddit", "test", "--title", "hi", "--text", "body", "--confirmed", **reddit)
check("reddit, under the user's own agent name", code == 0 and "Posted: abc https://www.reddit.com/r/test/comments/abc/hi/" in said
      and form(arrived[0]["body"])["sr"] == "test" and arrived[0]["headers"]["User-Agent"] == reddit["REDDIT_USER_AGENT"], said)
answers[("POST", "/oauth.reddit.com/api/submit")] = (200, {}, {"json": {"errors": [["SUBMIT_VALIDATION_FLAIR_REQUIRED", "flair", "flair"]]}})
code, said = run(d, "--platform", "reddit", "--subreddit", "test", "--title", "hi", "--text", "body", "--confirmed", **reddit)
check("a post Reddit refused inside a 200 is a failure", code == 4 and "FLAIR_REQUIRED" in said and "Posted" not in said, said)
discord = {"DISCORD_WEBHOOK_URL": f"https://discord.com/api/webhooks/1/{FAKE}"}
answers[("POST", f"/discord.com/api/webhooks/1/{FAKE}")] = (204, {}, "")
code, said = run(d, "--platform", "discord", "--text", "hi", "--confirmed", **discord)
check("discord, under a name in its own format", code == 0 and "Posted to discord" in said and json.loads(arrived[0]["body"]) == {"content": "hi"}
      and arrived[0]["headers"]["User-Agent"].startswith("DiscordBot (https://"), said)
answers[("POST", f"/discord.com/api/webhooks/1/{FAKE}")] = (301, {"Location": f"https://discord.example/api/webhooks/1/{FAKE}"}, "")
code, said = run(d, "--platform", "discord", "--text", "hi", "--confirmed", **discord)
check("a channel's webhook that moved is a failure, and its new address isn't printed whole",
      code == 4 and "moved to https://discord.example." in said and "Posted" not in said and len(arrived) == 1, said)
answers[("POST", f"/hooks.slack.com/services/{FAKE}")] = (200, {}, "ok")
code, said = run(d, "--platform", "slack", "--text", "*hi*", "--confirmed", SLACK_WEBHOOK_URL=f"https://hooks.slack.com/services/{FAKE}")
check("slack", code == 0 and json.loads(arrived[0]["body"]) == {"text": "*hi*"}, said)
answers[("POST", f"/api.telegram.org/bot1:{FAKE}/sendMessage")] = (200, {}, {"ok": True, "result": {"message_id": 8, "chat": {"username": "mine"}}})
code, said = run(d, "--platform", "telegram", "--chat-id", "@mine", "--text", "hi", "--confirmed", TELEGRAM_BOT_TOKEN=f"1:{FAKE}")
check("telegram", code == 0 and "Posted: 8 https://t.me/mine/8" in said and json.loads(arrived[0]["body"])["chat_id"] == "@mine", said)
answers[("POST", "/dev.to/api/articles")] = (201, {}, {"id": 3, "url": "https://dev.to/me/hi-1"})
code, said = run(d, "--platform", "devto", "--title", "hi", "--tags", "showdev, saas", "--text", "body", "--confirmed", DEVTO_API_KEY=FAKE)
check("dev.to", code == 0 and "Posted: 3 https://dev.to/me/hi-1" in said and arrived[0]["headers"]["api-key"] == FAKE
      and json.loads(arrived[0]["body"])["article"]["tags"] == ["showdev", "saas"], said)

# --- videos --------------------------------------------------------------------------------------
tmp = tempfile.TemporaryDirectory()
video = os.path.join(tmp.name, "video.mp4")
with open(video, "wb") as f:
    f.write(b"not really a video")
upload = "/www.googleapis.com/upload/youtube/v3/videos"
answers[("POST", upload)] = (200, {"Location": f"https://www.googleapis.com/upload/session/{FAKE}"}, "")
answers[("PUT", f"/www.googleapis.com/upload/session/{FAKE}")] = (200, {}, {"id": "vid12345678"})
youtube = ["--platform", "youtube", "--title", "hi", "--text", "about", "--video-path", video, "--made-for-kids", "false"]
code, said = run(d, *youtube, "--confirmed", YOUTUBE_ACCESS_TOKEN=FAKE)
check("youtube: opens an upload, then sends the file's bytes", code == 0 and "Posted: vid12345678 https://youtu.be/vid12345678" in said
      and [a["method"] for a in arrived] == ["POST", "PUT"] and arrived[1]["body"] == b"not really a video"
      and json.loads(arrived[0]["body"])["status"]["privacyStatus"] == "private", said)
answers[("POST", upload)] = (401, {}, {"error": {"message": "Invalid Credentials"}})
code, said = run(d, *youtube, "--confirmed", YOUTUBE_ACCESS_TOKEN=FAKE)
check("youtube says why it was turned down, and uploads nothing", code == 4 and "Invalid Credentials" in said and len(arrived) == 1, said)
graph = f"/graph.facebook.com/{d.META_GRAPH_API_VERSION}"
instagram = {"META_PAGE_ACCESS_TOKEN": FAKE, "IG_USER_ID": "5"}
reel = ["--platform", "instagram", "--text", "caption #tag", "--video-url", "https://example.com/v.mp4", "--confirmed"]
answers[("POST", f"{graph}/5/media")] = (200, {}, {"id": "c1"})
answers[("GET", f"{graph}/c1")] = [(200, {}, {"status_code": "IN_PROGRESS"}), (200, {}, {"status_code": "FINISHED"})]
answers[("POST", f"{graph}/5/media_publish")] = (200, {}, {"id": "ig1"})
code, said = run(d, *reel, **instagram)
check("instagram: makes the reel, waits until it's processed, then publishes it", code == 0 and "Posted: ig1" in said
      and [a["path"].rsplit("/", 1)[1] for a in arrived] == ["media", "c1", "c1", "media_publish"]
      and form(arrived[3]["body"])["creation_id"] == "c1", said)
answers[("GET", f"{graph}/c1")] = (200, {}, {"status_code": "ERROR"})
code, said = run(d, *reel, **instagram)
check("a reel Instagram can't process is never published", code == 4 and not any(a["path"].endswith("media_publish") for a in arrived), said)
api = "/open.tiktokapis.com/v2/post/publish"
answers[("POST", f"{api}/creator_info/query/")] = (200, {}, {"data": {"privacy_level_options": ["SELF_ONLY"], "duet_disabled": True}, "error": {"code": "ok"}})
answers[("POST", f"{api}/video/init/")] = (200, {}, {"data": {"publish_id": "p1"}, "error": {"code": "ok"}})
tiktok = ["--platform", "tiktok", "--text", "caption", "--video-url", "https://example.com/v.mp4", "--confirmed"]
code, said = run(d, *tiktok, TIKTOK_ACCESS_TOKEN=FAKE)
check("tiktok: asks what the creator allows, and keeps to it", code == 0 and "Publish ID: p1" in said
      and json.loads(arrived[1]["body"])["post_info"]["disable_duet"] is True, said)
code, said = run(d, *tiktok, "--privacy-level", "PUBLIC_TO_EVERYONE", TIKTOK_ACCESS_TOKEN=FAKE)
check("tiktok: a privacy level the creator doesn't offer posts nothing", code == 2 and len(arrived) == 1 and "Nothing was posted" in said, said)

# --- how it did ----------------------------------------------------------------------------------
logs = os.path.join(ROOT, "state")
row = {"post-log.md": "| 2026-11-10 | {0} | here | a post | manual |  | {1} |  |  |  |  |  |  |",
       "video-log.md": "| 2026-11-10 | {0} | a video | take | hook |  |  | 20s | {1} |  |  |  |  |  |  |  |  |"}


def metrics(platform, post, **env):
    """Reads a post's numbers into a copy of the log, and returns the row it wrote."""
    name = d.METRICS_LOGS[platform]
    path = os.path.join(tmp.name, name)
    with open(os.path.join(logs, name), encoding="utf-8") as f, open(path, "w", encoding="utf-8") as out:
        out.write(f.read().rstrip("\n") + "\n" + row[name].format(platform, post) + "\n")
    code, said = run(d, "--platform", platform, "--metrics", "--post-id", post, "--log", "--log-file", path, **env)
    with open(path, encoding="utf-8") as f:
        lines = f.read().rstrip("\n").split("\n")
    table = next(i for i, line in enumerate(lines) if line.startswith("| Posted |"))
    return code, said, dict(zip(d.split_row(lines[table]), d.split_row(lines[-1])))


answers[("GET", "/api.x.com/2/tweets/1700")] = (200, {}, {"data": {"id": "1700", "text": "hi", "public_metrics": {
    "retweet_count": 4, "reply_count": 3, "like_count": 41, "quote_count": 1, "bookmark_count": 2, "impression_count": 5432}}})
code, said, r = metrics("x", "https://x.com/me/status/1700?s=20", X_ACCESS_TOKEN=FAKE)
check("x numbers, from a post's link", code == 0 and (r["Score"], r["Comments"], r["Views"]) == ("41", "3", "5432")
      and arrived[0]["query"] == "tweet.fields=public_metrics", said, r)
answers[("GET", "/api.x.com/2/tweets/1701")] = (200, {}, {"errors": [{"title": "Not Found Error"}]})
code, said, r = metrics("x", "1701", X_ACCESS_TOKEN=FAKE)
check("an x post that's gone changes nothing in the log", code == 1 and "X has no post 1701" in said and not r["Updated"], said)
insights = f"{graph}/ig1/insights"
main_numbers = (200, {}, {"data": [{"name": n, "values": [{"value": v}]} for n, v in (
    ("views", 900), ("reach", 800), ("likes", 50), ("comments", 4), ("shares", 6), ("saved", 7), ("ig_reels_avg_watch_time", 8450))]})
answers[("GET", insights)] = [main_numbers, (200, {}, {"data": [{"name": "reels_skip_rate", "values": [{"value": 38.4}]}]})]
code, said, r = metrics("instagram", "ig1", META_PAGE_ACCESS_TOKEN=FAKE)
check("instagram numbers, with the 3-second hold from its skip rate",
      code == 0 and (r["Views"], r["Avg watch"], r["3s hold"], r["Likes"], r["Saves"]) == ("900", "8.4s", "62%", "50", "7"), said, r)
answers[("GET", insights)] = [main_numbers, (400, {}, {"error": {"code": 100}})]
code, said, r = metrics("instagram", "ig1", META_PAGE_ACCESS_TOKEN=FAKE)
check("and without it where Instagram has none", code == 0 and r["Views"] == "900" and r["3s hold"] == "", said, r)
answers[("GET", "/www.googleapis.com/youtube/v3/videos")] = (200, {}, {"items": [{"statistics": {"viewCount": "1200", "likeCount": "90", "commentCount": "8"}}]})
answers[("GET", "/youtubeanalytics.googleapis.com/v2/reports")] = (200, {}, {
    "columnHeaders": [{"name": n} for n in ("views", "averageViewDuration", "averageViewPercentage", "shares")], "rows": [[1200, 14, 71.6, 12]]})
code, said, r = metrics("youtube", "https://youtube.com/shorts/vid12345678", YOUTUBE_ACCESS_TOKEN=FAKE)
check("youtube numbers", code == 0 and (r["Views"], r["Avg watch"], r["Shares"]) == ("1200", "72%", "12"), said, r)
answers[("POST", "/open.tiktokapis.com/v2/video/query/")] = (200, {}, {"data": {"videos": [{"id": "7123456789", "view_count": 300, "like_count": 20, "comment_count": 2, "share_count": 1}]}})
code, said, r = metrics("tiktok", "https://www.tiktok.com/@me/video/7123456789", TIKTOK_ACCESS_TOKEN=FAKE)
check("tiktok numbers", code == 0 and (r["Views"], r["Likes"]) == ("300", "20"), said, r)
answers[("GET", "/oauth.reddit.com/by_id/t3_abc")] = (200, {}, {"data": {"children": [{"data": {
    "score": 17, "upvote_ratio": 0.92, "num_comments": 5, "removed_by_category": "automod_filtered", "permalink": "/r/test/comments/abc/hi/"}}]}})
code, said, r = metrics("reddit", "https://www.reddit.com/r/test/comments/abc/hi/", **reddit)
check("reddit numbers, and who removed it", code == 0 and (r["Score"], r["Ratio"], r["Comments"], r["Removed"]) == ("17", "0.92", "5", "automod"), said, r)
answers[("GET", "/dev.to/api/articles/me/all")] = (200, {}, [{"id": 3, "url": "https://dev.to/me/hi-1", "public_reactions_count": 12, "comments_count": 1, "page_views_count": 640}])
code, said, r = metrics("devto", "https://dev.to/me/hi-1", DEVTO_API_KEY=FAKE)
check("dev.to numbers", code == 0 and (r["Score"], r["Comments"], r["Views"]) == ("12", "1", "640"), said, r)
# a read carries the token, so it isn't followed to another host
answers[("GET", "/dev.to/api/articles/me/all")] = (302, {"Location": f"http://localhost:{server.server_port}/answer"}, "")
code, said, r = metrics("devto", "https://dev.to/me/hi-1", DEVTO_API_KEY=FAKE)
check("a token never follows a redirect to another host", code == 1 and len(arrived) == 1, said)
tmp.cleanup()
