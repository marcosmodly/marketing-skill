#!/usr/bin/env python3
"""
Counts the copy that has to fit: ad fields, posts on X, page titles and
descriptions, video titles and captions. A count made by eye is often off by
a few characters, and the ad manager or X refuses the line that's one over.

  python3 scripts/copy_check.py ads.md             what a skill wrote: every field that has a limit
  python3 scripts/copy_check.py --as x post.txt    the whole file is one post
  python3 scripts/copy_check.py --json ads.md      the same, for a skill to read

It reads the Markdown the skills write. Under a platform's heading it finds:

  | Headline 1 | "Stop Exporting By Hand" (22) |     a table of ad copy, a row or a column per field
  1/ Most teams lose an afternoon a month...          the posts of an X thread
  Title (49 chars): "Export Reports Automatically"    a page's or a video's title, description, or caption

and lists each one with its length as that platform counts it: X counts a
link as 23 and an emoji as 2, Google counts a Chinese, Japanese, or Korean
character as 2. A FAIL is something to rewrite: too long, a written count
that's wrong, a search ad with too few headlines to submit, a banned word. A
note is a judgment call, such as a line that's cut off after a "See more".

What isn't in the list wasn't read, so look for the field you expected.

The limits are the platforms' own as published in December 2026, and they
move: confirm them in the ad manager before a campaign that matters.
Standard library only; reads local files, never the network.
"""
import argparse
import json
import re
import sys
import unicodedata

import email_check

# platform: field: (note past this, fail past this, what happens then)
CUT = "cut off in search results"
LIMITS = {
    "Google": {"headline": (None, 30, "refused"), "description": (None, 90, "refused"), "path": (None, 15, "refused")},
    "Meta": {"primary text": (125, None, "the rest hides behind \"See more\""),
             "headline": (40, None, "cut off on most placements, and from 27 on the narrowest")},
    "LinkedIn ad": {"intro text": (150, 3000, "the rest hides behind \"see more\""),
                    "headline": (70, 200, "cut off"), "description": (100, 300, "cut off")},
    "Search": {"title": (None, 60, CUT), "description": (None, 155, CUT)},
    "YouTube": {"title": (None, 100, "refused"), "description": (None, 5000, "refused")},
    "Instagram": {"caption": (None, 2200, "refused")},
    "TikTok": {"caption": (None, 2200, "refused")},
    "X": {"post": (None, 280, "refused, unless the account has Premium")},
    "LinkedIn": {"post": (None, 3000, "refused")},
    "Hacker News": {"title": (None, 80, "refused")},
    "Reddit": {"title": (None, 300, "refused")},
    "Product Hunt": {"tagline": (None, 60, "refused")},
    "Discord": {"post": (None, 2000, "refused")},
    "Slack": {"post": (4000, 40000, "the rest hides behind \"See more\"")},
    "Telegram": {"post": (None, 4096, "refused")},
}
WHOLE = {"x": "X", "linkedin": "LinkedIn", "instagram": "Instagram", "tiktok": "TikTok",
         "discord": "Discord", "slack": "Slack", "telegram": "Telegram"}
HEADLINES, DESCRIPTIONS = (3, 15), (2, 4)          # what one Google search ad has to have, and can
TAGS = {"Instagram": (5, "Instagram, which has capped a post at 5 since December 2025, drops or refuses the rest"),
        "YouTube": (15, "YouTube then ignores every one")}

# which platform a heading starts; the first that matches wins ("Meta Title" isn't about Meta)
PLATFORMS = [
    (r"\bmeta (?:title|description|tags?)\b|\btitle (?:&|and) (?:meta )?description\b", "Search"),
    (r"\bgoogle\b", "Google"),
    (r"\bmeta\b|\bfacebook\b", "Meta"),
    (r"\blinkedin\b.*\bads?\b|\bads?\b.*\blinkedin\b", "LinkedIn ad"),
    (r"\blinkedin\b", "LinkedIn"),
    (r"\btwitter\b|\bx\b.*\b(?:thread|posts?)\b|^x$", "X"),
    (r"\byoutube\b", "YouTube"), (r"\binstagram\b", "Instagram"), (r"\btiktok\b", "TikTok"),
    (r"\bhacker news\b|\bshow hn\b", "Hacker News"), (r"\breddit\b|\br/\w", "Reddit"), (r"\bproduct hunt\b", "Product Hunt"),
]
NAMES = [(r"^(?:body ?/ ?)?(?:primary text|body|main text|intro(?:ductory)? text|intro)", {"Meta": "primary text", "LinkedIn ad": "intro text"}),
         (r"^(?:short |long )?headline", "headline"), (r"^(?:meta )?description", "description"),
         (r"^(?:display )?path", "path"), (r"^(?:alt(?:ernate)? )?subject", "subject"), (r"^(?:meta |page |seo )?title", "title"), (r"^caption", "caption"), (r"^tagline", "tagline")]

# A line that names a field: "Title (50 chars): ...", "**Caption (118 chars):** ...", "- **Meta title:** ..."
LABEL = re.compile(r"^\s*(?:[-*+]\s+)?(?P<bold>\*\*)?(?P<label>[A-Za-z][\w /&'-]{1,40}?)(?:\*\*)?\s*"
                   r"(?:\((?P<n>[\d,]+)\s*(?:/\s*[\d,]+\s*)?(?:chars?|characters)\b[^)]*\))?\s*(?::\s*\*\*|\*\*\s*:|:)\s*(?P<text>.*)$")
PLAIN = re.compile(r"^(?:meta |page |seo )?(?:title|description)$|^(?:caption|tagline|hashtags|tags|slug|url|link|format|flair|cta)$", re.I)
SEVERAL = ("headline", "description")              # a table cell may hold a few of these, one per <br>; any other cell is one text

# Domain endings X turns into links: every country's, and the common others. A rarer one is counted as its letters.
TLD = ("ac ad ae af ag ai al am an ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf "
       "cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et eu fi fj fk fm fo fr ga gb gd ge gf gg gh gi "
       "gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la "
       "lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr "
       "nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st su sv sx "
       "sy sz tc td tf tg th tj tk tl tm tn to tp tr tt tv tw tz ua ug uk um us uy uz va vc ve vg vi vn vu wf ws ye yt za zm zw "
       "com net org info biz dev app xyz shop store online site tech blog cloud digital agency studio design live news media space website "
       "page link world today life work works solutions services group team marketing email tools software systems video photography photos "
       "social events health care fitness food coffee cafe restaurant bar travel tours homes house estate properties realty rentals luxury "
       "fashion beauty art gallery band games game academy school education university training coach consulting finance money bank capital "
       "fund law legal attorney jobs careers company inc llc ltd global international network business express direct delivery market deals "
       "sale discount promo pro name edu gov mil int click guide guru expert center community club family wedding yoga garden farm green "
       "eco energy solar auto cars bike church foundation charity gives help support chat codes build run zone city london nyc wiki review "
       "reviews report show film movie audio vip gold plus one top best cool fun new next").split()
LINK = re.compile(r"(?:(?<![A-Za-z0-9@＠$#＃])https?://|(?<![A-Za-z0-9@＠$#＃_./-]))(?:[a-z0-9](?:[\w-]*[a-z0-9])?\.)+(?:%s)(?![\w@-])"
                  r"(?::\d+)?(?:/[^\s\"“”<>]*)?(?:\?[^\s\"“”<>]*)?" % "|".join(sorted(TLD, key=len, reverse=True)), re.I | re.A)
PICTURE = ("[\u203c\u2049\u2139\u2194-\u2199\u21a9\u21aa\u231a\u231b\u2328\u23cf\u23e9-\u23f3\u23f8-\u23fa\u24c2\u25aa\u25ab\u25b6\u25c0"
           "\u25fb-\u25fe\u2600-\u27bf\u2934\u2935\u2b05-\u2b07\u2b1b\u2b1c\u2b50\u2b55\u3030\u303d\u3297\u3299\U0001f000-\U0001faff]")
TONE = "(?:\ufe0f|[\U0001f3fb-\U0001f3ff])?"
EMOJI = re.compile("[\U0001f1e6-\U0001f1ff]{2}|[0-9#*]\ufe0f?\u20e3|[\u00a9\u00ae\u2122]\ufe0f"
                   f"|{PICTURE}{TONE}(?:\u200d{PICTURE}{TONE})*(?:[\U000e0020-\U000e007f]+)?")


def x_length(text):
    """How long X says a post is: 23 for a link, 2 for an emoji, 1 for a Latin letter, 2 for most other scripts."""
    links = 0

    def shorten(m):  # what ends a sentence isn't part of its link: "(see acme.com/pricing)."
        nonlocal links
        links += 1
        link = m.group(0)
        while link[-1] in ".,!?;:'…" or (link[-1] in ")]}" and link.count(link[-1]) > link.count("([{"[")]}".index(link[-1])])):
            link = link[:-1]
        return "\ue000" + m.group(0)[len(link):]

    text = LINK.sub(shorten, unicodedata.normalize("NFC", text)).replace("\ue000", "")
    text, emoji = EMOJI.subn("", text)
    letters = sum(1 if ord(c) <= 4351 or 8192 <= ord(c) <= 8205 or 8208 <= ord(c) <= 8223 or 8242 <= ord(c) <= 8247 else 2 for c in text)
    return letters + 23 * links + 2 * emoji


def length(platform, text):
    """The text's length as its platform counts it."""
    if platform == "X":
        return x_length(text)
    if platform == "Google":  # {KeyWord:Export Reports} is its default words, and a wide character is two
        text = re.sub(r"\{(?:keyword|customizer\.[^:}]+|location\([^)]*\)):([^}]*)\}", r"\1", text, flags=re.I)
        return sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in text)
    if platform == "TikTok":
        return len(text.encode("utf-16-le")) // 2
    return len(text)


def field_name(label, platform):
    for pattern, name in NAMES:
        if re.search(pattern, label.strip(), re.I):
            return name.get(platform) if isinstance(name, dict) else name
    return None


def unquote(text):
    text = re.sub(r"^\*\*(.+)\*\*$", r"\1", text.strip()).strip().replace("\\|", "|")
    m = re.match(r'^["“](.*)["”]$', text, re.S)
    return m.group(1) if m else text


def cell(text, counted, what):
    """A table cell as (text, the count written after it): '"Stop Exporting By Hand" (22)'."""
    found = []
    parts = re.split(r"\s*<br\s*/?>\s*", text, flags=re.I)
    for part in parts if what in SEVERAL else ["\n".join(parts)]:
        m = re.match(r"^\s*(?:\d+[.)]\s+)?(.*?)\s*\((\d[\d,]*)(?:\s*/\s*\d+)?\s*(?:chars?|characters)?\)\s*$", part, re.S)
        if m and (counted or re.search(r'["”]\s*$', m.group(1))):
            found.append((unquote(m.group(1)), int(m.group(2).replace(",", ""))))
        elif part.strip(" -–—"):
            found.append((unquote(re.sub(r"^\s*\d+[.)]\s+", "", part)), None))
    return [(t, n) for t, n in found if t and t.lower() not in ("n/a", "none")]


def read_table(rows, platform, name):
    """An ad table, one row per variant (a column per field) or one row per asset (Headline 1, Headline 2, ...)."""
    split = [[c.strip() for c in re.split(r"(?<!\\)\|", r.strip().strip("|"))] for r in rows]
    head, body = split[0], [r for r in split[1:] if not all(re.fullmatch(r":?-+:?", c or "-") for c in r)]
    ads = []
    if body and sum(bool(field_name(r[0], platform)) for r in body) >= len(body) / 2:
        ad = {"name": name, "fields": [], "angle": "", "cta": ""}
        for r in body:
            what = field_name(r[0], platform)
            if what and len(r) > 1:
                ad["fields"] += [(what, r[0] if re.search(r"\d", r[0]) else what, t, n) for t, n in cell(r[1], "char" in head[1].lower(), what)]
            elif re.match(r"cta|call to action", r[0], re.I) and len(r) > 1:
                ad["cta"] = unquote(r[1])
        return [ad]
    for r in body:
        ad = {"name": f"{name} {r[0]}".strip() if re.match(r"variant|ad\b|version", head[0], re.I) else name or r[0], "fields": [], "angle": "", "cta": ""}
        for title, text in zip(head, r):
            what = field_name(title, platform)
            if what:
                got = cell(text, "char" in title.lower(), what)
                ad["fields"] += [(what, f"{what} {i + 1}" if len(got) > 1 else what, t, n) for i, (t, n) in enumerate(got)]
            elif re.search(r"\b(?:hook|angle)\b", title, re.I):
                ad["angle"] = unquote(text)
            elif re.match(r"cta|call to action", title, re.I):
                ad["cta"] = unquote(text)
        ads.append(ad)
    return ads


def read_copy(text):
    """Every field with a limit in a Markdown document: [(platform, ad or section, field, label, text, written count)], and its ads."""
    fields, ads = [], []
    platform, level, name = None, 0, ""
    lines, i = text.split("\n"), 0
    while i < len(lines):
        line = lines[i]
        heading = re.match(r"^(#{1,6})\s+(.+?)\s*#*$", line)
        bold = re.match(r"^\*\*([^*]+?):?\*\*:?\s*$", line)
        if heading or bold:
            title = (heading.group(2) if heading else bold.group(1)).strip("* ")
            found = next((p for pattern, p in PLATFORMS if re.search(pattern, title, re.I)), None)
            depth = len(heading.group(1)) if heading else 7
            if found and (heading or not platform):
                platform, level, name = found, depth, ""
            elif heading and depth <= level:
                platform, level, name = None, 0, title
            else:
                name = title
            i += 1
            continue
        if line.lstrip().startswith("|") and platform in ("Google", "Meta", "LinkedIn ad", "LinkedIn"):
            rows = []
            while i < len(lines) and lines[i].lstrip().startswith("|"):
                rows.append(lines[i])
                i += 1
            on = "LinkedIn ad" if platform == "LinkedIn" else platform
            for ad in read_table(rows, on, name) if len(rows) > 2 else []:
                if ad["fields"]:
                    ads.append((on, ad))
                    fields += [(on, ad["name"], what, label, t, n) for what, label, t, n in ad["fields"]]
            continue
        post = re.match(r"^\s*(?:\*\*)?(\d+)/(?:\d+)?(?:\*\*)?\s+\S", line) if platform == "X" else None
        label = LABEL.match(line)
        label = label if label and (label.group("bold") or label.group("n") or PLAIN.match(label.group("label"))) else None
        if not post and not label:
            i += 1
            continue
        taken = [line if post else label.group("text")]
        i += 1
        while i < len(lines):
            after, stop = lines[i], LABEL.match(lines[i])
            if (re.match(r"^\s*(?:#{1,6}\s|\||---+\s*$|```)", after) or re.match(r"^\*\*[^*]+\*\*:?\s*$", after)
                    or (stop and (stop.group("bold") or stop.group("n") or PLAIN.match(stop.group("label"))))
                    or (post and re.match(r"^\s*(?:\*\*)?\d+/(?:\d+)?(?:\*\*)?\s+\S", after))):
                break
            taken.append(after)
            i += 1
        body = "\n".join(t.rstrip() for t in taken).strip()
        if post:
            count = re.search(r"\s*\((\d+)(?:\s*/\s*280)?\s*(?:chars?|characters)?\)$", body)
            body = body[:count.start()] if count else body
            fields.append(("X", name, "post", f"post {post.group(1)}", body.replace("**", ""), int(count.group(1)) if count else None))
            continue
        what, on, body = field_name(label.group("label"), platform), platform, unquote(body)
        if what == "title" and re.match(r"(?:show|ask|tell|launch) hn\b", body, re.I):
            on = "Hacker News"
        elif what == "tagline":
            on = "Product Hunt"
        elif re.match(r"meta (?:title|description)$", label.group("label"), re.I):
            on = "Search"
        count = int(label.group("n").replace(",", "")) if label.group("n") else None
        if body and what and (what in LIMITS.get(on, {}) or count is not None):
            fields.append((on, name, what, label.group("label").lower(), body, count))
    return fields, ads


def twice(texts):
    """The ones that come up again, ignoring capitals and punctuation; each once."""
    first, again = {}, {}
    for t in texts:
        key = "".join(c for c in t.lower() if c.isalnum())
        if first.setdefault(key, t) is not t:
            again.setdefault(key, t)
    return list(again.values())


def check(text, banned, whole=None):
    """[(where, length or None, limit or None, verdict, message, text)] for one document."""
    fields, ads = ([(whole, "", "caption" if whole in ("Instagram", "TikTok") else "post", "post", text.strip(), None)], []) if whole else read_copy(text)
    out = []
    for platform, name, what, label, words, stated in fields:
        where = ", ".join(p for p in (platform or "", name, label.lower()) if p)
        note, fail, then = LIMITS.get(platform, {}).get(what, (None, None, ""))
        n = length(platform, words)
        problems, notes = [], []
        if fail and n > fail:
            problems.append(f"{n - fail} over the {fail}: {then}")
        elif note and n > note:
            notes.append(f"past about {note}: {then}")
        if platform == "YouTube" and what == "description" and len(words.encode()) > 5000:
            problems.append(f"{len(words.encode())} bytes; YouTube refuses a description over 5000")
        if stated is not None and stated != n:
            problems.append(f"written as {stated}, it's {n}")
        if platform == "Google" and what == "headline" and "!" in words:
            problems.append("an exclamation mark, which Google's ad policy doesn't allow in a headline")
        tags = len(re.findall(r"(?<!\w)#\w+", words))
        if platform in TAGS and tags > TAGS[platform][0]:
            (problems if platform == "YouTube" else notes).append(f"{tags} hashtags; past {TAGS[platform][0]}, {TAGS[platform][1]}")
        problems += [f"banned in brand-voice.md: \"{w}\"" for w in banned
                     if re.search(r"(?<!\w)" + re.escape(w) + r"(?!\w)", email_check.straight(words), re.I)]
        out.append((where, n, note or fail, "FAIL" if problems else "note" if notes else "ok", "; ".join(problems + notes), words))
    for platform, ad in ads:
        if platform != "Google":
            continue
        where = ", ".join(p for p in ("Google", ad["name"]) if p)
        for what, (least, most) in (("headline", HEADLINES), ("description", DESCRIPTIONS)):
            texts = [t for w, _, t, _ in ad["fields"] if w == what]
            if not least <= len(texts) <= most:
                out.append((where, None, None, "FAIL", f"{len(texts)} {what}{'' if len(texts) == 1 else 's'}; a search ad needs {least} to {most}", ""))
            for t in twice(texts):
                out.append((where, None, None, "FAIL", f"the same {what} twice: \"{t}\"", ""))
    for platform in dict.fromkeys(p for p, _ in ads):
        mine = [ad for p, ad in ads if p == platform]
        for angle in twice([ad["angle"] for ad in mine if ad["angle"]]):
            out.append((platform, None, None, "FAIL", f"two variants on the same angle (\"{angle}\"), so testing them says nothing", ""))
        if len({ad["cta"].lower() for ad in mine if ad["cta"]}) > 1:
            out.append((platform, None, None, "note", "the CTA differs between variants; keep it the same unless that's what you're testing", ""))
    return out


def main():
    parser = argparse.ArgumentParser(description="Count ad copy, posts, titles, and captions against their platforms' limits.")
    parser.add_argument("files", nargs="+", help="Markdown a skill wrote, or with --as, a file holding one post.")
    parser.add_argument("--as", dest="whole", choices=sorted(WHOLE), help="Each file is one post or caption for this platform, and nothing else.")
    parser.add_argument("--plugin-root", default=email_check.PLUGIN_ROOT, help="Where references/brand-voice.md lives.")
    parser.add_argument("--json", action="store_true", help="Print the result as JSON.")
    args = parser.parse_args()

    banned = email_check.banned_words(args.plugin_root)
    results = [(f, check(email_check.read(f), banned, WHOLE.get(args.whole)) if email_check.read(f).strip() else []) for f in args.files]
    failed = sum(r[3] == "FAIL" for _, rows in results for r in rows)
    empty = [f for f, rows in results if not rows]
    if args.json:
        keys = ("where", "length", "limit", "verdict", "message", "text")
        print(json.dumps({"failed": failed, "files": [{"file": f, "checked": [dict(zip(keys, r)) for r in rows]} for f, rows in results]}, indent=2, ensure_ascii=False))
    else:
        for f, rows in results:
            print(f"{f}: " + (f"{sum(r[1] is not None for r in rows)} counted, {sum(r[3] == 'FAIL' for r in rows)} to fix" if rows else
                              "empty, can't be read, or no field with a limit in it (see --help for the shapes it reads)"))
            for where, n, limit, verdict, message, words in rows:
                size = f": {n} of {limit}" if limit else f": {n}" if n is not None else ""
                said = " ".join(words.split())
                print(f"  {verdict:<5} {where}{size}" + (f"  \"{said[:60]}{'...' if len(said) > 60 else ''}\"" if said else "") + (f"\n        {message}" if message else ""))
    sys.exit(1 if failed else 2 if empty else 0)


if __name__ == "__main__":
    main()
