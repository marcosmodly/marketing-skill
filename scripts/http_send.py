#!/usr/bin/env python3
"""
How publish_webhook.py and publish_direct.py reach the network.

Python's own urlopen does two things that are wrong for posting:

- It answers a redirect by asking the new address for a page, without the
  post. The post is lost, and the page it lands on says 200, which reads
  like a success. Here a redirect ends the send, and moved() says where the
  address pointed.
- It calls itself "Python-urllib". Discord asks programs to name themselves
  in its own format and may turn away one that doesn't.

Standard library only. Imported by the two scripts; it does nothing alone.
"""
import json
import os
import re
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REDIRECTS = (301, 302, 303, 307, 308)
# Google Apps Script takes a post, then hands its answer over at a one-time address here
ANSWERS_ELSEWHERE = {"script.googleusercontent.com"}
CREDENTIAL = re.compile(r"auth(?!or\b)|token|key|secret|cookie|pass|signature|credential", re.I)


def host(url):
    return (urllib.parse.urlsplit(url).hostname or "").lower()


def agent(url):
    """The name to send as: this plugin and its version, in Discord's format when that's where it goes."""
    try:
        with open(os.path.join(ROOT, ".claude-plugin", "plugin.json"), encoding="utf-8") as f:
            plugin = json.load(f)
    except (OSError, ValueError):
        plugin = {}
    version, home = plugin.get("version", "0"), plugin.get("homepage", "")
    if re.search(r"(^|\.)discord(app)?\.com$", host(url)):
        return f"DiscordBot ({home}, {version})"
    return f"marketing-skill/{version} (+{home})"


class _Redirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if req.get_method() in ("GET", "HEAD"):
            # the request may carry a token, so it follows a redirect only within the same host
            return super().redirect_request(req, fp, code, msg, headers, newurl) if host(newurl) == host(req.full_url) else None
        if code in (302, 303) and host(newurl) in ANSWERS_ELSEWHERE:
            return urllib.request.Request(newurl, headers={"User-Agent": agent(newurl)})
        return None  # urllib then raises the redirect as an HTTPError


_opener = urllib.request.build_opener(_Redirects)


def send(request, timeout):
    """urlopen with those two habits fixed. Takes a Request or a URL; returns the response, or raises
    HTTPError for a refusal or a redirect and URLError when nobody answers."""
    if isinstance(request, str):
        request = urllib.request.Request(request)
    if not request.has_header("User-agent"):
        request.add_header("User-Agent", agent(request.full_url))
    return _opener.open(request, timeout=timeout)


def moved(error, show_path=False):
    """What to tell the user when a post was answered with a redirect; '' for any other error. The new
    address can hold a credential (a Discord webhook's does), so only its host is named by default."""
    target = error.headers.get("Location") if error.code in REDIRECTS and error.headers else None
    if not target:
        return ""
    target = urllib.parse.urljoin(error.url, target)
    if not show_path:
        parts = urllib.parse.urlsplit(target)
        target = f"{parts.scheme}://{parts.netloc}"
    if error.code in (302, 303):
        return (f"The address answered with a redirect to {target}, which was not followed. Some services do this after "
                "taking a post and others because the address has moved, so check there whether it arrived before sending again.")
    return (f"The address has moved to {target}. The post was not sent on, so nothing was posted. If the new address is right, "
            "the user approves it as the destination before anything is sent there.")


def hide_credential(name, value):
    """A header's value for a preview: credentials hidden, everything else as it is."""
    if not CREDENTIAL.search(name):
        return value
    scheme, _, rest = value.partition(" ")
    return f"{scheme} <redacted>" if rest and name.lower().endswith("authorization") else "<redacted>"
