#!/usr/bin/env python3
"""Keeps your own files when the plugin updates.

Your brand settings, outreach strategy, logs, client profiles, and videos are
saved inside the plugin's folder. Claude Code installs every version of a
plugin into a new folder and deletes the old one 14 days later, so without
this an update starts blank and the old files are lost.

It runs by itself (hooks/hooks.json):
- When a session starts: the first time a version runs, it brings your files
  over from the versions before it. Then it keeps a copy of them in the
  plugin's data folder, which updates don't touch.
- When a session ends: it brings that copy up to date.

A file you've filled in is never replaced, and the old folder is only read.
Nothing leaves your computer.

By hand, if your settings are blank after an update (hooks turned off, or
Codex, which may not run them):
  python3 scripts/carry_over.py

Standard library only.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MARKER = "state/.carried-over"

# The files that ship as empty templates, with the fingerprint of every version of each that
# has shipped, so an untouched one is never mistaken for yours. Changed a template? Add its
# new fingerprint: scripts/ci/smoke_carry.py prints it.
BLANKS = {
    "references/brand-voice.md": """
        8c3bd7dbc74e 02d9a0c3277d f8d42a15c96b 8c575b49ab5e a784483b32d3 46622412e394
        84f30fbc23e8 5d15063c1d5d d97ce4ecdcb4 0a6c3bcc44e3 65305049b757""",
    "references/outreach-strategy.md": "d1ea09c105e2 aa565ffc6071 55a80fe42006 aa72afc24187 2cebb8fb1bc9",
    "state/content-calendar.md": "3a49a4ade2b4 dfd5df33121f",
    "state/outreach-log.md": "cee601811342 609145c64b18 41669ca76834 26d06c15cc98",
    "state/post-log.md": "f334e7468d7c 085f4ad15c6e",
    "state/video-log.md": "a8b52f348a97 9969fad54d1c b0bf6f2e5ace 63a7de17e9a0",
}
LOGS = {
    "state/content-calendar.md": "content calendar",
    "state/outreach-log.md": "outreach log",
    "state/post-log.md": "post log",
    "state/video-log.md": "video log",
}
NOT_YOURS = {MARKER, "state/clients/README.md"}
JUNK = {".DS_Store", "Thumbs.db", ".gitkeep"}
# Text that can name a file by its full path, which has the plugin's version in it
TEXT = (".md", ".html", ".json", ".css", ".js", ".svg", ".txt", ".csv", ".srt", ".vtt")
BIG = 1_000_000  # from here on a file is linked, not copied, so a second copy takes no space


def fingerprint(path):
    with open(path, "rb") as f:
        return hashlib.sha256(f.read().replace(b"\r\n", b"\n")).hexdigest()[:12]


def is_blank(root, rel):
    return rel in BLANKS and fingerprint(os.path.join(root, *rel.split("/"))) in BLANKS[rel].split()


def yours(root):
    """The person's own files under `root`: {path with forward slashes: full path}."""
    found = {}
    for rel in BLANKS:
        path = os.path.join(root, *rel.split("/"))
        if rel.startswith("references/") and os.path.isfile(path):
            found[rel] = path
    for folder, dirs, files in os.walk(os.path.join(root, "state")):
        linked = [d for d in dirs if os.path.islink(os.path.join(folder, d))]
        for name in files + linked:
            path = os.path.join(folder, name)
            rel = os.path.relpath(path, root).replace(os.sep, "/")
            if rel not in NOT_YOURS and name not in JUNK and ".carrying-" not in name and os.path.exists(path):
                found[rel] = path
    return {rel: path for rel, path in found.items() if not is_blank(root, rel)}


def version_of(root):
    try:
        with open(os.path.join(root, ".claude-plugin", "plugin.json"), encoding="utf-8") as f:
            data = json.load(f)
        return data.get("name"), str(data.get("version"))
    except (OSError, ValueError):
        return None, None


def installed():
    """(marketplace, plugin) when this is an installed copy: .../cache/<marketplace>/<plugin>/<version>."""
    parts = ROOT.replace("\\", "/").split("/")
    return (parts[-3], parts[-2]) if parts[-4:-3] == ["cache"] else None


def repath(data):
    """Points full paths into another version's folder at this one."""
    market, plugin = (re.escape(p.encode()) for p in installed())
    old = re.compile(rb"(cache[/\\]+" + market + rb"[/\\]+" + plugin + rb"[/\\]+)[^/\\\s\"'`<>]+(?=[/\\])")
    return old.sub(lambda m: m.group(1) + os.path.basename(ROOT).encode(), data)


def put(src, dst, moving=False):
    """Copies one file, whole or not at all, keeping its date."""
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    tmp = f"{dst}.carrying-{os.getpid()}"
    try:
        size = os.path.getsize(src)
        if os.path.islink(src):
            os.symlink(os.path.realpath(src), tmp)
        elif moving and installed() and src.lower().endswith(TEXT):
            with open(src, "rb") as f:
                data = f.read()
            with open(tmp, "wb") as f:
                f.write(repath(data))
            shutil.copystat(src, tmp)
        elif size >= BIG:
            try:
                os.link(src, tmp)
            except OSError:
                shutil.copy2(src, tmp)
        else:
            shutil.copy2(src, tmp)
        os.replace(tmp, dst)
    finally:
        if os.path.lexists(tmp):
            os.remove(tmp)


def same(a, b):
    if not os.path.exists(b):
        return False
    x, y = os.stat(a), os.stat(b)
    return os.path.samefile(a, b) or (x.st_size == y.st_size and abs(x.st_mtime - y.st_mtime) < 0.001)


def saved_in(data):
    """The copy in the data folder: (its folder, the version it was saved by)."""
    try:
        with open(os.path.join(data, "saved.json"), encoding="utf-8") as f:
            return os.path.join(data, "saved"), json.load(f).get("version")
    except (OSError, ValueError, AttributeError):
        return os.path.join(data, "saved"), None


def sources(data):
    """Where earlier files can be, most recently used first: [(version, {path: full path})].

    A version that ran this script already holds everything from the ones before it, less what
    was deleted since, so nothing older than that is looked at.
    """
    found = []
    if installed():
        for name in sorted(os.listdir(os.path.dirname(ROOT))):
            folder = os.path.join(os.path.dirname(ROOT), name)
            if folder != ROOT and version_of(folder)[0] == version_of(ROOT)[0]:
                found.append((name, yours(folder), os.path.exists(os.path.join(folder, *MARKER.split("/")))))
    if data:
        folder, version = saved_in(data)
        if version:
            found.append((version, yours(folder), True))
    found = [s for s in found if s[1]]
    found.sort(key=lambda s: max(os.path.getmtime(p) for p in s[1].values()), reverse=True)
    last = next((i for i, s in enumerate(found) if s[2]), len(found))
    return [(version, files) for version, files, _ in found[:last + 1]]


def configured():
    with open(os.path.join(ROOT, "references", "brand-voice.md"), encoding="utf-8", errors="replace") as f:
        return "UNCONFIGURED" not in f.readline()


def lines_of(path):
    with open(path, encoding="utf-8", errors="replace") as f:
        return {line.strip() for line in f if line.startswith("|")}


def carry(data):
    """Brings the files over. Returns (versions they came from, paths, older logs, what failed)."""
    here, earlier = yours(ROOT), sources(data)
    newest = {}
    for version, files in earlier:
        for rel, path in files.items():
            if rel not in newest or os.path.getmtime(path) > os.path.getmtime(newest[rel][1]):
                newest[rel] = (version, path)
    jobs = [(rel, path, version) for rel, (version, path) in newest.items() if rel not in here]
    # Two old versions can each have a log of their own. The newer one carries on, and the other
    # is kept beside it: adding its rows by script could put an email back in the queue to send.
    older = []
    for version, files in earlier:
        for rel in LOGS:
            current = here.get(rel) or newest.get(rel, (None, None))[1]
            if rel in files and files[rel] != current and lines_of(files[rel]) - lines_of(current):
                keep = f"state/older/{version}-{os.path.basename(rel)}"
                if keep not in here and keep not in newest:
                    older.append(keep)
                    jobs.append((keep, files[rel], version))
    done, failed, versions = [], [], []
    for rel, path, version in sorted(jobs, key=lambda job: os.path.getsize(job[1])):
        try:
            put(path, os.path.join(ROOT, *rel.split("/")), moving=True)
            done.append(rel)
            if version not in versions:
                versions.append(version)
        except OSError as e:
            failed.append((path, e.strerror or str(e)))
    if not failed:
        os.makedirs(os.path.join(ROOT, "state"), exist_ok=True)
        with open(os.path.join(ROOT, *MARKER.split("/")), "w", encoding="utf-8") as f:
            json.dump({"from": versions, "files": len(done)}, f)
    return versions, done, older, failed


def save(data):
    """Makes the copy in the data folder match this version's files, deletions included."""
    if not os.path.exists(os.path.join(ROOT, *MARKER.split("/"))):
        return  # nothing has been brought over yet, so the copy knows more than this folder does
    folder, by = saved_in(data)
    version = version_of(ROOT)[1]
    if by not in (None, version) and os.path.exists(os.path.join(ROOT, ".orphaned_at")):
        return  # a session still open on the old version, after the new one has taken over
    files = yours(ROOT)
    os.makedirs(folder, exist_ok=True)
    for rel, path in files.items():
        copy = os.path.join(folder, *rel.split("/"))
        if not same(path, copy):
            put(path, copy)
    for rel, copy in yours(folder).items():
        if rel not in files:
            os.remove(copy)
    for sub, _, _ in os.walk(folder, topdown=False):
        if sub != folder and not os.listdir(sub):
            os.rmdir(sub)
    note = os.path.join(data, "saved.json")
    with open(f"{note}.{os.getpid()}", "w", encoding="utf-8") as f:
        json.dump({"version": version}, f)
    os.replace(f"{note}.{os.getpid()}", note)


def describe(paths):
    """'brand settings, outreach log, 2 client profiles, 14 video files'"""
    names = {"references/brand-voice.md": "brand settings", "references/outreach-strategy.md": "outreach strategy", **LOGS}
    out = [name for rel, name in names.items() if rel in paths]
    kinds = [("client profile", lambda r: re.match(r"state/clients/[^/]+\.md$", r)),
             ("saved post", lambda r: r.startswith("state/posts/")),
             ("email draft", lambda r: r.startswith("state/outreach/")),
             ("video file", lambda r: r.startswith("state/videos/"))]
    left = [r for r in paths if r not in names and not r.startswith("state/older/")]
    for name, test in kinds:
        n = sum(1 for r in left if test(r))
        left = [r for r in left if not test(r)]
        if n:
            out.append(f"{n} {name}{'s' if n > 1 else ''}")
    if left:
        out.append(f"{len(left)} other file{'s' if len(left) > 1 else ''}")
    return ", ".join(out)


def main():
    p = argparse.ArgumentParser(description="Keeps your own files when the plugin updates.")
    p.add_argument("--hook", choices=["start", "end"], help="how hooks/hooks.json runs it: silent unless something was brought over")
    args = p.parse_args()
    data = os.environ.get("CLAUDE_PLUGIN_DATA") or None

    if not installed() and os.path.exists(os.path.join(ROOT, ".git")):
        if not args.hook:
            print("This is a clone, not an installed copy: git pull updates it in place, so there's nothing to bring over.")
        return 0
    if args.hook and not os.access(ROOT, os.W_OK):
        return 0  # a shared, read-only install: nobody's settings are saved in it
    if args.hook == "end":
        if data:
            save(data)
        return 0

    first = not os.path.exists(os.path.join(ROOT, *MARKER.split("/")))
    if first or not args.hook:
        versions, done, older, failed = carry(data)
        name, version = version_of(ROOT)
        if done:
            what = describe(done)
            if what:
                ready = "references/brand-voice.md" in done and configured()
                print(f"{name} {version}: the user's own files were brought over from {' and '.join(versions)}: {what}."
                      + (" The settings are in place, so there's no setup to do again." if ready else ""))
        for keep in older:
            print(f"An older log with rows the current one doesn't have is kept as {os.path.join(ROOT, *keep.split('/'))}. "
                  "Ask the user before adding any of its rows to the current log; for an outreach log, tell them its opt-outs aren't being applied yet.")
        if failed:
            print(f"{name} {version} couldn't bring over {len(failed)} of the user's own files from the version before, and will try again next session. "
                  "Tell the user: Claude Code deletes the old folder 14 days after an update, so they may want to copy these themselves:")
            for path, why in failed[:10]:
                print(f"- {path} ({why})")
            return 0 if args.hook else 1
        if not done and not args.hook:
            print("Nothing to bring over: no earlier version on this computer has files that this one is missing.")
    if data:
        save(data)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except OSError as problem:
        # Never in the way of a session starting, and never silent about files that may be lost
        print(f"marketing-skill couldn't check for files from the version before this one: {problem}. "
              "If the user's settings are blank, they're still in the older version's folder beside "
              f"{ROOT}, for 14 days after the update.")
        sys.exit(0 if "--hook" in sys.argv else 1)
