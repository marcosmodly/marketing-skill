#!/usr/bin/env python3
"""Checks scripts/carry_over.py on made-up installs, laid out as Claude Code lays them out and run
with the very commands in hooks/hooks.json: a person's settings, logs, clients, and videos have to
be there after an update, and nothing they filled in or deleted may be undone.

Run from anywhere: python3 scripts/ci/smoke_carry.py
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
sys.dont_write_bytecode = True
import carry_over  # noqa: E402

BRAND, STRATEGY = "references/brand-voice.md", "references/outreach-strategy.md"
VIDEOS, POSTS, OUTREACH = "state/video-log.md", "state/post-log.md", "state/outreach-log.md"
HOOKS = json.load(open(os.path.join(ROOT, "hooks", "hooks.json"), encoding="utf-8"))["hooks"]
COMMAND = {"start": HOOKS["SessionStart"][0]["hooks"][0]["command"], "end": HOOKS["SessionEnd"][0]["hooks"][0]["command"]}
failed = []


def ok(name, good, detail=""):
    print(("ok: " if good else "FAIL: ") + name + ("" if good else f"\n    {detail}"))
    if not good:
        failed.append(name)


class Computer:
    """One person's ~/.claude/plugins, in a temporary folder."""

    def __init__(self, tmp, name):
        self.home = os.path.join(tmp, name)
        self.plugins = os.path.join(self.home, ".claude", "plugins")
        self.data = os.path.join(self.plugins, "data", "marketing-skill-marketing-skill")

    def path(self, version, rel=""):
        return os.path.join(self.plugins, "cache", "marketing-skill", "marketing-skill", version, *filter(None, rel.split("/")))

    def install(self, version, script=True):
        """What an update does: a fresh folder with the shipped files, and a mark on the ones before it."""
        parent = os.path.dirname(self.path(version))
        for old in os.listdir(parent) if os.path.isdir(parent) else []:
            open(os.path.join(parent, old, ".orphaned_at"), "w").close()
        for rel in [*carry_over.BLANKS, "state/clients/README.md", *(["scripts/carry_over.py"] if script else [])]:
            os.makedirs(os.path.dirname(self.path(version, rel)), exist_ok=True)
            shutil.copyfile(os.path.join(ROOT, *rel.split("/")), self.path(version, rel))
        self.write(version, ".claude-plugin/plugin.json", json.dumps({"name": "marketing-skill", "version": version}))

    def write(self, version, rel, text, when=None):
        os.makedirs(os.path.dirname(self.path(version, rel)), exist_ok=True)
        with open(self.path(version, rel), "w", encoding="utf-8") as f:
            f.write(text)
        if when:
            os.utime(self.path(version, rel), (when, when))

    def add_row(self, version, rel, row, when=None):
        self.write(version, rel, self.read(version, rel).rstrip("\n") + f"\n{row}\n", when)

    def read(self, version, rel):
        try:
            with open(self.path(version, rel), encoding="utf-8") as f:
                return f.read()
        except OSError:
            return ""

    def has(self, version, rel):
        return os.path.exists(self.path(version, rel))

    def session(self, version, when="start"):
        env = {**os.environ, "CLAUDE_PLUGIN_ROOT": self.path(version), "CLAUDE_PLUGIN_DATA": self.data, "PYTHONDONTWRITEBYTECODE": "1"}
        os.makedirs(self.data, exist_ok=True)
        run = subprocess.run(["bash", "-c", COMMAND[when]], env=env, capture_output=True, text=True, timeout=60)
        if run.returncode or "Traceback" in run.stderr:
            ok(f"the {when} hook runs", False, run.stderr)
        return run.stdout


def configured(name):
    return f"<!-- MARKETING-SKILL:CONFIGURED (last updated: 2026-12-31) -->\n# Brand Voice\n\n## Project\n- Name: {name}\n"


def main(tmp):
    for rel, known in carry_over.BLANKS.items():
        now = carry_over.fingerprint(os.path.join(ROOT, *rel.split("/")))
        ok(f"{rel} ships as a known blank", now in known.split(),
           f"its text changed: add {now} to its line in BLANKS (scripts/carry_over.py), and keep the ones already there")

    # An update from a version that had none of this: 0.14.0 and before
    pc = Computer(tmp, "first")
    pc.install("0.14.0", script=False)
    logo = pc.path("0.14.0", "state/videos/assets/logo.png")
    pc.write("0.14.0", BRAND, configured("Tidewater") + f"- Logo: {logo}\n", when=1_790_000_000)
    pc.write("0.14.0", STRATEGY, "<!-- MARKETING-SKILL:OUTREACH-STRATEGY (last refreshed: 2026-12-20) -->\n")
    pc.add_row("0.14.0", OUTREACH, "| 2026-12-20 | dana@fernbank.example | Dana, Fernbank | A | Unsubscribed | 1 | | | |")
    pc.write("0.14.0", "state/clients/acme.md", "# Acme\n")
    pc.write("0.14.0", "state/clients/zeta.md", "# Zeta\n")
    pc.write("0.14.0", "state/posts/2026-12-20-launch.md", "Launch post\n")
    pc.write("0.14.0", logo[len(pc.path("0.14.0")):].lstrip(os.sep).replace(os.sep, "/"), "a logo")
    pc.write("0.14.0", "state/videos/ad.html", f'<img src="file://{logo}"><img src="assets/logo.png">')
    pc.write("0.14.0", "state/videos/ad-v1.mp4", "v" * 1_500_000)
    pc.write("0.14.0", VIDEOS, "<!-- an old version's own blank log -->\n")
    before = {rel: pc.read("0.14.0", rel) for rel in (BRAND, OUTREACH, "state/videos/ad.html")}
    pc.install("0.15.0")
    said = pc.session("0.15.0")
    ok("the brand settings come along", "Tidewater" in pc.read("0.15.0", BRAND), said)
    ok("so do the outreach strategy and the opt-outs in its log",
       "2026-12-20" in pc.read("0.15.0", STRATEGY) and "Unsubscribed" in pc.read("0.15.0", OUTREACH))
    ok("and the clients, posts, and videos", all(pc.has("0.15.0", r) for r in (
        "state/clients/acme.md", "state/posts/2026-12-20-launch.md", "state/videos/assets/logo.png", "state/videos/ad-v1.mp4")))
    ok("full paths point at the new folder", pc.path("0.15.0", "state/videos/assets/logo.png") in pc.read("0.15.0", BRAND)
       and "0.14.0" not in pc.read("0.15.0", "state/videos/ad.html"), pc.read("0.15.0", "state/videos/ad.html"))
    ok("files keep their dates", int(os.path.getmtime(pc.path("0.15.0", BRAND))) == 1_790_000_000)
    ok("the old folder is only read", all(pc.read("0.14.0", rel) == text for rel, text in before.items()))
    ok("it says what it brought, and that setup is done", "0.14.0: brand settings, outreach strategy" in said
       and "2 client profiles" in said and "no setup to do again" in said, said)
    ok("an untouched log is left as the new version ships it", pc.read("0.15.0", POSTS).startswith("<!-- MARKETING-SKILL:POST-LOG"))

    # Day to day
    ok("the next session says nothing", pc.session("0.15.0") == "")
    os.remove(pc.path("0.15.0", "state/clients/acme.md"))
    pc.write("0.15.0", BRAND, configured("Tidewater 2"))
    pc.session("0.15.0", "end")
    ok("a deleted client is deleted from the copy too", not os.path.exists(os.path.join(pc.data, "saved", "state", "clients", "acme.md")))
    pc.install("0.16.0")
    said = pc.session("0.16.0")
    ok("the next update brings the latest settings", "Tidewater 2" in pc.read("0.16.0", BRAND), said)
    ok("and doesn't bring back what was deleted", not pc.has("0.16.0", "state/clients/acme.md") and pc.has("0.16.0", "state/clients/zeta.md"))

    # A session still open on the old version, when the new one has taken over
    pc.write("0.16.0", BRAND, configured("Tidewater 3"))
    pc.session("0.16.0", "end")
    copy = os.path.join(pc.data, "saved", *BRAND.split("/"))
    ok("an edit of the same length is saved too", "Tidewater 3" in open(copy, encoding="utf-8").read())
    pc.session("0.15.0", "end")
    ok("an old session closing late doesn't undo it", "Tidewater 3" in open(copy, encoding="utf-8").read())

    # Back after the 14 days: the old folders are gone
    for old in ("0.14.0", "0.15.0", "0.16.0"):
        shutil.rmtree(pc.path(old))
    pc.install("0.17.0")
    said = pc.session("0.17.0")
    ok("settings survive the old folders being deleted",
       "Tidewater 3" in pc.read("0.17.0", BRAND), said or "nothing brought over")
    ok("the videos do too", os.path.getsize(pc.path("0.17.0", "state/videos/ad-v1.mp4")) == 1_500_000)

    # Set up again already, and a log in each of two old versions
    pc = Computer(tmp, "second")
    pc.install("0.12.0", script=False)
    pc.write("0.12.0", BRAND, configured("Oldest"), when=1_780_000_000)
    pc.add_row("0.12.0", OUTREACH, "| 2026-12-01 | lee@quarry.example | Lee, Quarry | A | Unsubscribed | 1 | | | |", when=1_780_000_000)
    pc.install("0.13.0", script=False)
    pc.write("0.13.0", BRAND, configured("Older"), when=1_785_000_000)
    pc.add_row("0.13.0", OUTREACH, "| 2026-12-10 | dana@fernbank.example | Dana, Fernbank | A | Sent | 1 | | | |", when=1_785_000_000)
    pc.install("0.15.0")
    pc.write("0.15.0", BRAND, configured("Newest"))
    said = pc.session("0.15.0")
    ok("settings already filled in are never replaced", "Newest" in pc.read("0.15.0", BRAND))
    ok("the newer of two logs carries on", "fernbank" in pc.read("0.15.0", OUTREACH) and "quarry" not in pc.read("0.15.0", OUTREACH))
    ok("the older one is kept beside it, and said", "quarry" in pc.read("0.15.0", "state/older/0.12.0-outreach-log.md") and "older/0.12.0-outreach-log.md" in said, said)

    # Nothing to bring, and something that can't be
    pc = Computer(tmp, "third")
    pc.install("0.15.0")
    ok("a first install says nothing and saves nothing", pc.session("0.15.0") == "" and not os.path.isdir(os.path.join(pc.data, "saved", "state")))
    pc.write("0.15.0", BRAND, configured("Tidewater"))
    pc.write("0.15.0", "state/posts/a.md", "A post\n")
    pc.install("0.16.0")
    pc.write("0.16.0", "state/posts", "in the way")
    said = pc.session("0.16.0")
    ok("a file that can't be brought over is named", "couldn't bring over 1" in said and "posts" in said, said)
    ok("the rest still are", "Tidewater" in pc.read("0.16.0", BRAND))
    os.remove(pc.path("0.16.0", "state/posts"))
    pc.session("0.16.0")
    ok("and the next session tries again", pc.read("0.16.0", "state/posts/a.md") == "A post\n")

    # By hand, with no hooks and no data folder (Codex)
    pc = Computer(tmp, "fourth")
    pc.install("0.14.0", script=False)
    pc.write("0.14.0", BRAND, configured("Tidewater"))
    pc.install("0.15.0")
    env = {k: v for k, v in os.environ.items() if k != "CLAUDE_PLUGIN_DATA"}
    run = [sys.executable, pc.path("0.15.0", "scripts/carry_over.py")]
    said = subprocess.run(run, env=env, capture_output=True, text=True, timeout=60).stdout
    ok("by hand it works without the data folder", "Tidewater" in pc.read("0.15.0", BRAND) and "brand settings" in said, said)
    said = subprocess.run(run, env=env, capture_output=True, text=True, timeout=60).stdout
    ok("and a second time says there's nothing left", "Nothing to bring over" in said, said)

    # A clone (this repo, a contributor's) is never touched
    clone = os.path.join(tmp, "clone")
    shutil.copytree(os.path.join(ROOT, "references"), os.path.join(clone, "references"))
    os.makedirs(os.path.join(clone, "scripts"))
    os.makedirs(os.path.join(clone, ".git"))
    shutil.copyfile(os.path.join(ROOT, "scripts", "carry_over.py"), os.path.join(clone, "scripts", "carry_over.py"))
    subprocess.run(["bash", "-c", COMMAND["start"]], env={**os.environ, "CLAUDE_PLUGIN_ROOT": clone, "CLAUDE_PLUGIN_DATA": os.path.join(tmp, "d")}, check=True)
    ok("a clone is left alone", not os.path.exists(os.path.join(clone, "state")) and not os.path.exists(os.path.join(tmp, "d")))


if __name__ == "__main__":
    folder = tempfile.mkdtemp()
    try:
        main(folder)
    finally:
        shutil.rmtree(folder, ignore_errors=True)
    print(f"{len(failed)} failed" if failed else "All carry-over checks passed")
    sys.exit(1 if failed else 0)
