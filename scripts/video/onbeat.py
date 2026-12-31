#!/usr/bin/env python3
"""Puts a page's times on the music's beat, the way an editor would cut it.

Write the times as they read best, then run this on the page. It moves each
one, by a fraction of a beat, to the nearest place in the music for what
happens there:
  - a scene change: on a beat;
  - a sound, a tap, a stamp, or one thing swapping for another: on a beat or
    halfway between two;
  - anything else coming in, and a run of quick ticks: on a quarter of a beat.
Whatever is tied to those moves along with them: exits, the words of a
caption, how long a timer runs, where the music thins out or stops.

The tempo is the page's own (data-bpm), or a synthesized style's, or for the
recorded styles the one in the style's range that moves the times least: with
no data-bpm on the page, the music finds that tempo again from the cuts and
the sounds (score.js, tempoOf).

Usage: python3 onbeat.py page.html [--bpm 108] [--out other.html] [--dry-run]
  Changes the page in place, unless --out says where else to write it. Run the
  layout check after it (render.js --check): a scene can come out a little shorter.
  --bpm      a tempo of your choice, which goes on the page as well; a licensed
             track needs it (beats.js prints it) if the page has no data-bpm
  --dry-run  say what would move, and change nothing

compose.js, montage.js, film.js, and cut.js already cut on the beat, and a page
with a voiceover follows the voice, so this is for the pages written by hand
from a template. templates/build.py puts the templates themselves on the beat
with it, and render.js --check says when a page's cuts miss it.
"""
import argparse
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# a moment in a page is a time on one of these (or on any other a sound is cued to); FOLLOWS, and the words
# of a caption, go along with the rest
EVENTS = ("tap", "tick", "press", "land", "flip", "cut", "hit", "like", "ka", "rim", "t1", "t2", "t3", "at", "end", "go")
ARRIVES = ("in", "cin")
FOLLOWS = ("out", "voice", "done")
# entrances that hit
LANDS = {"slam", "stamp", "flash", "swap", "say"}
# sounds that go on for a while, so their start is nothing to hear, but their length is
ROLLS = {"drumroll": 1.5, "ticks": 0.8}
# and ones that travel with what they're on, loudest where it's fastest
MOVES = {"whoosh", "swish", "paper", "cloth", "breath"}
SAME = 0.12  # seconds: closer than this is one moment
BEHIND = 0.3  # and a background or a color field changing this close to what's in front of it isn't a cut of its own
BURST = 0.4  # and cuts closer than this are a burst of them
FIRST = 0.15  # what's there from the first frame stays there
CLOSE = 0.011  # what a time written to the hundredth can be off by without having moved
BEAT, HALF, QUARTER = 4, 2, 1
WEIGHT = {BEAT: 4, HALF: 1.5, QUARTER: 0.5}

TIME = re.compile(r"--([\w-]+):(\s*)(-?[\d.]+)s\b")
CUES = re.compile(r'data-(?:gx-)?sfx="([^"]*)"')


def read(name):
    with open(os.path.join(HERE, name), encoding="utf-8") as f:
        return f.read()


def tempos():
    """The recorded styles, {name: (usual tempo, lowest, highest)}, from score.js, and the synthesized ones,
    {name: tempo}, from soundtrack.js."""
    recorded = re.findall(r"^  (\w+): \{ bpm: ([\d.]+), range: \[([\d.]+), ([\d.]+)\]", read("score.js"), re.M)
    synthesized = re.findall(r"^  (\w+): \{\n    bpm: ([\d.]+),", read("soundtrack.js"), re.M)
    return {n: tuple(map(float, x)) for n, *x in recorded}, {n: float(x) for n, x in synthesized}


# How long before its cut a background starts, by the class of its transition, and a color field, which wipes
# in: the cut the eye sees is partway through (edit.js, `lead` and SEEN_AFTER)
LEADS = {f"t-{n}": float(x) for n, x in re.findall(r"^  (\w+): \{ dur: [\d.]+, lead: ([\d.]+)", read("edit.js"), re.M)}
FADE_LEAD = LEADS["t-fade"]
FIELD_LEAD = float(re.search(r"SEEN_AFTER = \{ field: ([\d.]+)", read("edit.js")).group(1))


def cue(token):
    """A data-sfx token, "tick:t1" or "ticks:in:2.2", as (sound, variable, length)."""
    sound, var, length = (token.split(":") + ["", ""])[:3]
    return sound, var or "in", float(length) if length else None


def cues(tag):
    return [cue(t) for found in CUES.findall(tag) for t in found.split()]


def accents(tag):
    """The times the music is to hit with ("hard:tap soft" is --tap and --in)."""
    found = re.search(r'data-accent="([^"]*)"', tag)
    return {(token.split(":") + ["in"])[1] for token in found.group(1).split()} if found else set()


def classes(tag):
    cls = re.search(r'class="([^"]*)"', tag)
    return cls.group(1).split() if cls else []


def slot(tag):
    """How long before its cut a scene's color field or background starts, or None for anything else."""
    cls = classes(tag)
    if "field" in cls:
        return FIELD_LEAD
    if "bg" in cls:
        return next((LEADS[c] for c in cls if c in LEADS), FADE_LEAD)
    return None


def moments(body, cuts):
    """Every moment to place, as {seconds: how strict}, from the cuts and what happens between them."""
    found = {}
    layers = [[], [], [], []]  # the cuts, by what shows them, from the front: scenes, pictures, color fields, empty slots

    def add(time, strict):
        if time >= FIRST:
            found[time] = max(strict, found.get(time, 0))

    for time in cuts:
        add(time, BEAT)
    for name, tag, empty in re.findall(r"<(\w+)([^<>]*)>(\s*</)?", re.sub(r"<!--.*?-->", "", body, flags=re.S)):
        times = {k: float(v) for k, _, v in TIME.findall(tag)}
        if not times or "cc" in classes(tag) or name == "i" and "cue" not in classes(tag):
            continue  # nothing timed, or some words of a caption, which follow the line
        early = slot(tag)
        if early is not None:
            if times.get("in", 0) > 0:
                layers[2 if "field" in classes(tag) else 3 if empty else 1].append(round(times["in"] + early, 3))
            continue
        sounds = cues(tag)
        heard = {var: sound for sound, var, _ in sounds if sound not in ROLLS}
        rolls = {var for sound, var, _ in sounds if sound in ROLLS}
        hits = accents(tag)
        cls = set(classes(tag))
        for var, time in times.items():
            strikes = var in heard and heard[var] not in MOVES
            if var in rolls or not (var in EVENTS or var in ARRIVES or strikes or var in hits):
                continue  # a sound that builds, an exit, a length
            if cls & {"scene", "shot", "pic", "endcard"} and var == "in":
                layers[0].append(time)
            elif var in ARRIVES and var not in hits and (heard.get(var) == "tick" or var not in heard and not LANDS & cls):
                add(time, QUARTER)
            else:
                add(time, HALF)
    # of a picture and the color field behind it, the one in front is the cut (render.js, findShots)
    seen = []
    for layer in layers:
        seen += [time for time in layer if not any(abs(time - front) < BEHIND for front in seen)]
    for time in seen:
        add(time, BEAT)
    # cuts that come quicker than the beat land halfway between two as well
    beats = sorted(t for t, strict in found.items() if strict == BEAT)
    for a, b in zip(beats, beats[1:]):
        if SAME <= b - a < BURST:
            found[a] = found[b] = HALF
    return found


def place(found, drop, bpm):
    """The places for the moments at a tempo: ({seconds: seconds}, what the moves cost)."""
    quarter = 15 / bpm
    groups = []
    for time in sorted(found):
        if groups and time - groups[-1][0] < SAME:
            groups[-1].append(time)
        else:
            groups.append([time])
    options = []
    for group in groups:
        strict = max(found[t] for t in group)
        at = next(t for t in group if found[t] == strict)
        if any(abs(t - drop) < 0.03 for t in group):
            options.append([(0, 0.0)])
            continue
        near = (at - drop) / quarter / strict
        options.append([(k * strict, WEIGHT[strict] * ((k * strict * quarter + drop - at) / 0.1) ** 2)
                        for k in range(int(near) - 3, int(near) + 5) if k * strict * quarter + drop > FIRST])
    # the cheapest places that keep the order, no two on the same one
    best = [{k: (cost, None) for k, cost in options[0]}] if options else []
    for i in range(1, len(options)):
        row = {}
        for k, cost in options[i]:
            before = [(c, j) for j, (c, _) in best[-1].items() if j < k]
            if before:
                c, j = min(before)
                row[k] = (c + cost, j)
        if not row:
            return None, float("inf")
        best.append(row)
    if not best:
        return {}, 0.0
    k = min(best[-1], key=lambda x: best[-1][x][0])
    total = best[-1][k][0]
    places = {}
    for i in range(len(groups) - 1, -1, -1):
        for time in groups[i]:
            places[time] = k * quarter + drop
        k = best[i][k][1]
    return places, total


def show(seconds):
    return f"{seconds:.2f}".rstrip("0").rstrip(".") or "0"


def on_beat_at(bpm):
    """What the comment at the top of a template says, and this tool keeps true."""
    return f"On the beat at {bpm:g} BPM: a beat is {show(60 / bpm)}s."


def near(text, seconds):
    """A time as it's written, unless it has moved."""
    return text if seconds is None or abs(seconds - float(text)) <= CLOSE else show(seconds)


def attr(attrs, name, default=None):
    found = re.search(rf'\bdata-{name}="([^"]*)"', attrs)
    return found.group(1) if found else default


def on_the_beat(body, attrs, windows=(), bpm=None):
    """A page's body and its <body> attributes on the beat, with its scenes' windows where the page has no
    slots for them yet: (body, attrs, windows, the tempo, {seconds: where that moment went}). With no tempo to
    go by, everything comes back as it was, and the tempo is None."""
    recorded, synthesized = tempos()
    style = attr(attrs, "music", "soul")  # (render.js's own)
    bpm = bpm or float(attr(attrs, "bpm", 0)) or (None if attr(attrs, "music-src") else synthesized.get(style))
    if not bpm and (style not in recorded or attr(attrs, "music-src")):
        return body, attrs, windows, None, {}
    drop = float(attr(attrs, "drop", 0))
    duration = float(attr(attrs, "duration", 0))
    ending = [float(attr(attrs, "end"))] if attr(attrs, "end") else []
    found = moments(body, [a for a, _ in windows if a > 0] + ending)
    if bpm:
        tries = [(bpm, 0)]
    else:
        usual, lo, hi = recorded[style]
        tries = [(lo + k * 0.25, 2 * abs(lo + k * 0.25 - usual) / (hi - lo)) for k in range(int((hi - lo) * 4) + 1)]
    fits = []
    for tempo, strays in tries:
        places, cost = place(found, drop, tempo)
        if places is not None:
            fits.append((cost + strays, tempo, places))
    if not fits:
        return body, attrs, windows, None, {}
    _, tempo, places = min(fits, key=lambda f: f[:2])
    points = sorted({0.0: 0.0, duration: duration, **places}.items())

    def moved(time):
        """Where a time goes: with the moment it is, or in step with the ones on either side."""
        if time < FIRST or time >= duration:
            return time
        for (a, x), (b, y) in zip(points, points[1:]):
            if a <= time <= b:
                return x + (y - x) * (time - a) / (b - a)
        return time

    def retag(m):
        tag = m.group(0)
        times = {k: float(v) for k, _, v in TIME.findall(tag)}
        if not times:
            return tag
        start = times.get("in", 0)
        sounds = cues(tag)
        named = {*EVENTS, *ARRIVES, *FOLLOWS, *(var for _, var, _ in sounds), *accents(tag)}
        new = {k: moved(v) for k, v in times.items() if k in named}
        early = slot(tag)
        if early is not None:  # it starts ahead of its cut, and is gone just after the next one
            new = {"in": moved(start + early) - early if start > 0 else start}
            if "out" in times:
                new["out"] = moved(times["out"] + 0.1) - 0.1
            if "dur" in times:
                over = 0.3 if early == FIELD_LEAD else 0.45
                ends = start + times["dur"]
                last = ends >= duration
                new["dur"] = (ends if last else moved(ends - over) + over) - new["in"]
        elif "for" in times and "in" in times:  # a timer runs to where its end went
            new["for"] = moved(start + times["for"]) - moved(start)
        tag = TIME.sub(lambda t: f"--{t.group(1)}:{t.group(2)}{near(t.group(3), new.get(t.group(1)))}s", tag)

        def roll(s):
            tokens = []
            for token in s.group(2).split():
                name, on, length = cue(token)
                if name in ROLLS and on in times:
                    runs = moved(times[on] + (length or ROLLS[name])) - moved(times[on])
                    if abs(runs - (length or ROLLS[name])) > CLOSE:
                        token = f"{name}:{on}:{show(runs)}"
                tokens.append(token)
            return s.group(1) + " ".join(tokens) + '"'

        tag = re.sub(r'(data-(?:gx-)?sfx=")([^"]*)"', roll, tag)
        return re.sub(r'(data-cut=")([\d.]+)"', lambda c: f'{c.group(1)}{follow(c.group(2))}"', tag)

    def follow(text):
        return near(text, moved(float(text)))

    def comment(m):
        return f"{m.group(1)}{follow(m.group(2))}–{follow(m.group(3))}s"

    # scripts and styles aren't the page's own times
    parts = re.split(r"(<(?:script|style)\b.*?</(?:script|style)>)", body, flags=re.S)
    parts[::2] = [re.sub(r"(<!-- [^\n]*?)([\d.]+)–([\d.]+)s", comment, re.sub(r"<\w+[^<>]*>", retag, part)) for part in parts[::2]]
    attrs = re.sub(r'(data-(?:break|hush|slides|end|brand-base)=")([^"]*)', lambda m: m.group(1) + re.sub(r"[\d.]+", lambda t: follow(t.group(0)), m.group(2)), attrs)
    windows = [(round(moved(a), 3), round(moved(b), 3)) for a, b in windows]
    card = re.search(r'<div class="endcard[^"]*" style="--in:([\d.]+)s"', body)
    if card:  # the brand's end card (brand.js) stays up as long as it did
        attrs = re.sub(r'(data-duration=")[\d.]+', lambda m: m.group(1) + show(duration + moved(float(card.group(1))) - float(card.group(1))), attrs)
    return "".join(parts), attrs, windows, tempo, places


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("page")
    parser.add_argument("--bpm", type=float)
    parser.add_argument("--out")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    with open(args.page, encoding="utf-8") as f:
        page = f.read()
    tag = re.compile(r"<body\b([^>]*)>").search(page, max(0, page.find("</head>")))  # (the comment at the top may show one)
    if not tag:
        sys.exit(f"{args.page}: no <body> tag, so this isn't one of the plugin's video pages")
    attrs, body = tag.group(1), page[tag.end():]
    if not float(attr(attrs, "duration", 0)):
        sys.exit(f"{args.page}: no data-duration on <body>, so this isn't one of the plugin's video pages")
    writer = re.search(r"written by scripts/video/(\w+\.js)", page[:tag.start()])
    if writer:
        sys.exit(f"{args.page} was written by {writer.group(1)}, which writes over any change to it. Change the times in its script and run that again.")
    if re.search(r"<video[^<>]*\bdata-audio\b", body):
        sys.exit(f"{args.page} plays a clip with its own sound, and its cuts follow what's said there, so nothing was moved.")
    if re.search(r'<[^<>]*\bdata-voice="[^"]+"', body) or attr(attrs, "voice-src"):
        sys.exit(f"{args.page} follows a voiceover, and its captions with it, so nothing was moved. compose.js cuts a narrated page on the beat as it writes it.")
    if attr(attrs, "music") == "none" and not attr(attrs, "music-src"):
        sys.exit(f"{args.page} has no music, so there's no beat to land on.")
    timed, timed_attrs, _, tempo, places = on_the_beat(body, attrs, bpm=args.bpm)
    if not tempo:
        sys.exit(f"{args.page}: no tempo to go by. For a licensed track, add the one beats.js prints: --bpm 112")
    head = page[:tag.start(1)]
    far = sorted((time, to) for time, to in places.items() if abs(to - time) > 0.03)
    if far:
        body, attrs = timed, timed_attrs
        head = re.sub(r"On the beat at [\d.]+ BPM: a beat is [\d.]+s\.", on_beat_at(tempo), head)
    if args.bpm:
        attrs = re.sub(r' data-bpm="[^"]*"', "", attrs) + f' data-bpm="{args.bpm:g}"'
    print(f"{args.page}: on the beat at {tempo:g} BPM. "
          + (f"{'Would move' if args.dry_run else 'Moved'} {len(far)} of {len(places)} moments, by up to {max(abs(b - a) for a, b in far):.2f}s." if far else "Everything was on it already."))
    for time, to in far:
        if args.dry_run or abs(to - time) > 0.15:
            print(f"  {show(time)}s to {show(to)}s")
    if not args.dry_run:
        with open(args.out or args.page, "w", encoding="utf-8") as f:
            f.write(head + attrs + page[tag.end(1):tag.end()] + body)


if __name__ == "__main__":
    main()
