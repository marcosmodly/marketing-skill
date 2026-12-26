#!/usr/bin/env bash
# Checks scripts/copy_check.py: that it counts as the platforms do, that each
# rule fires (and stays quiet on copy that's fine), and that the examples the
# skills give have the lengths they claim.
set -euo pipefail
cd "$(dirname "$0")/../.."

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
check() {  # check <expected exit> <args>: runs it, keeps what it printed in $out
  local want=$1 got=0
  shift
  out=$(python3 scripts/copy_check.py "$@" 2>&1) || got=$?
  [[ $got == "$want" ]] || { echo "FAIL: copy_check.py $* exited $got, not $want"; echo "$out"; exit 1; }
}
expect() {
  grep -qF -- "$2" <<<"$out" || { echo "FAIL: $1 (expected: $2)"; echo "$out"; exit 1; }
  echo "ok: $1"
}
refuse() {
  if grep -qF -- "$2" <<<"$out"; then echo "FAIL: $1 (didn't expect: $2)"; echo "$out"; exit 1; fi
  echo "ok: $1"
}

# X's count: every answer here is what X's own library (twitter-text 3.1.0) gives
python3 - <<'EOF'
import sys
import time

sys.path.insert(0, "scripts")
import copy_check

THEIRS = {
    "Hello, world! 👋": 16, "👨‍👩‍👧‍👦": 2, "🏳️‍🌈": 2, "👍🏽": 2, "❤️": 2, "1️⃣ one": 6, "🇵🇭 flag": 7,
    "café": 4, "日本語": 6, "a…b": 4, "“quote” — dash": 14, "→ arrow": 8, "✓ tick": 7, "#tag @user": 10,
    "https://example.com/very/long/path ok": 26, "see example.com now": 31, "(see acme.io/pricing).": 30,
    "https://example.com/a_(b)": 23, "https://example.com, and more": 33, "modlyai.tech rocks": 29,
    "cafe\u0301": 4, "foo.py is a file": 33, "e.g. this": 9, "user@example.com": 16, "v2.0 is out": 11, "Node.js": 7, "": 0,
}
wrong = {t: (copy_check.x_length(t), n) for t, n in THEIRS.items() if copy_check.x_length(t) != n}
if wrong:
    sys.exit(f"FAIL: X counts (text: mine, X's) {wrong}")
print(f"ok: {len(THEIRS)} posts counted as X does")
start = time.time()
copy_check.x_length("a." * 50000 + "-a" * 50000 + "word " * 20000)
if time.time() - start > 5:
    sys.exit("FAIL: x_length takes too long on odd text")
print("ok: no text makes it hang")
EOF

cat > "$tmp/ads.md" <<'EOF'
# Ad Copy: Tidewater

## Google Search (RSA)

**Ad A: pain point**

| Asset | Text (chars) |
|---|---|
| Headline 1 | "Stop Exporting By Hand" (22) |
| Headline 2 | "Stop exporting, by hand" (23) |
| Headline 3 | "Export Every Report In One Click!" (33) |
| Description 1 | "Pick a report, pick a format, done. No templates to rebuild." (59) |
| Path 1 | reports-and-exports |

**Ad B: benefit**

| Asset | Text (chars) |
|---|---|
| Headline 1 | {KeyWord:Export Any Report In Seconds} |
| Headline 2 | "レポートを簡単に書き出す方法" (28) |
| Headline 3 | "Live On Every Plan" (18) |
| Description 1 | "Pick a report and a format." (27) |
| Description 2 | "Nothing to set up." (18) |

### Meta (Facebook/Instagram)

| Variant | Hook Angle | Headline (chars) | Primary Text (chars) | CTA |
|---|---|---|---|---|
| A | Pain point | "Stop Exporting By Hand" (22) | "One line.<br>Another line." (23) | Learn More |
| B | Pain Point | "Export Reports In One Click, Every Single Time" (46) | "A game-changer for reports." (27) | Sign Up |

### LinkedIn

| Variant | Hook Angle | Headline (chars) | Intro Text (chars) | Description (chars) | CTA |
|---|---|---|---|---|---|
| A | Benefit | "Export any report" (17) | "Exports used to eat an afternoon." (33) | n/a | Learn More |
EOF
check 1 "$tmp/ads.md"
expect "a headline over 30" "3 over the 30: refused"
expect "an exclamation mark in a headline" "an exclamation mark, which Google's ad policy doesn't allow"
expect "a wrong count" "written as 59, it's 60"
expect "a display path over 15" "4 over the 15: refused"
expect "the same headline twice" 'the same headline twice: "Stop exporting, by hand"'
expect "too few descriptions to submit" "1 description; a search ad needs 2 to 4"
expect "an inserted keyword counts as its default" "Google, Ad B: benefit, headline 1: 28 of 30"
expect "wide characters count as two" "Google, Ad B: benefit, headline 2: 28 of 30"
expect "the second ad has enough of each" "ok    Google, Ad B: benefit, description 2: 18 of 90"
refuse "nothing is wrong with the second ad" "FAIL  Google, Ad B"
expect "two variants on one angle" 'two variants on the same angle ("Pain Point")'
expect "two CTAs" "the CTA differs between variants"
expect "a long Meta headline is a note" "past about 40: cut off on most placements"
expect "a banned word" 'banned in brand-voice.md: "game-changer"'
expect "a cell with a line break is one text" "ok    Meta, A, primary text: 23 of 125"
expect "LinkedIn's intro text" "ok    LinkedIn ad, A, intro text: 33 of 150"
expect "how many to fix" "16 counted, 7 to fix"

cat > "$tmp/posts.md" <<EOF
## LinkedIn Post
Title: not a field that has a limit here

## Twitter/X Thread

1/ Most teams lose an afternoon a month to exports. https://example.com/a/very/long/link/that/goes/on/and/on/and/on

2/ $(printf 'on and %.0s' {1..45})on.

**Hashtags:** none

## YouTube Shorts
**Title (24 chars):** One Click Killed My Pain
**Description (30 chars):** Two lines of
text in this one.

## Instagram Reels
**Caption:** first line hooks

second paragraph #a #b #c #d #e #f

## Meta Title & Description
Title (62 chars): "Export Reports Automatically, With No Templates Needed At All!"
Meta description: Stop rebuilding templates.

## Drafted Post
**Title:** Show HN: A tool that counts characters so that nobody has to count them by hand again
**Tagline:** Counts what has to fit
EOF
check 1 "$tmp/posts.md"
expect "a link in a thread counts 23" "ok    X, post 1: 75 of 280"
expect "a post over 280" "41 over the 280: refused, unless the account has Premium"
expect "a video title" "ok    YouTube, title: 24 of 100"
expect "a description over two lines" "ok    YouTube, description: 30 of 5000"
expect "six hashtags" "6 hashtags; past 5"
expect "a page title over 60" "2 over the 60: cut off in search results"
expect "a page description" "ok    Search, meta description: 26 of 155"
expect "a Show HN title over 80" "5 over the 80: refused"
expect "a Product Hunt tagline" "ok    Product Hunt, Drafted Post, tagline: 22 of 60"
refuse "a line with no limit isn't listed" "not a field"
expect "every field was read" "9 counted, 3 to fix"

# a whole file as one post
printf 'Hello, world! 👋 https://example.com/x\n' > "$tmp/one.txt"
check 0 --as x "$tmp/one.txt"
expect "one post on X" "ok    X, post: 40 of 280"
python3 -c "print('x' * 2001)" > "$tmp/chat.txt"
check 1 --as discord "$tmp/chat.txt"
expect "a Discord message over 2000" "1 over the 2000: refused"
check 0 --as telegram "$tmp/chat.txt"
python3 -c "print('x' * 4097)" > "$tmp/chat.txt"
check 1 --as telegram "$tmp/chat.txt"
expect "a Telegram message over 4096" "1 over the 4096: refused"
check 0 --as slack "$tmp/chat.txt"
expect "a long Slack message is a note" "note  Slack, post: 4097 of 4000"
check 1 --json "$tmp/ads.md"
python3 -c "import json, sys; d = json.load(sys.stdin); assert d['failed'] == 7 and d['files'][0]['checked'][0]['length'] == 22" <<<"$out"
echo "ok: --json"

# a banned phrase is the same phrase with a real apostrophe
mkdir -p "$tmp/plugin/references"
printf '## Banned Words & Phrases\n- "don'"'"'t miss out"\n' > "$tmp/plugin/references/brand-voice.md"
printf 'Don’t miss out on it.\n' > "$tmp/late.txt"
check 1 --as x "$tmp/late.txt" --plugin-root "$tmp/plugin"
expect "a banned phrase, however its apostrophe is written" "banned in brand-voice.md: \"don't miss out\""

# nothing to count is said, not passed
check 2 README.md
expect "a file with no fields" "no field with a limit in it"
check 2 "$tmp/missing.md"
echo "ok: a file that isn't there"

# the examples the skills give: every count they state is right, and every line fits
python3 - "$tmp" <<'EOF'
import re
import sys
from pathlib import Path

for name, path in (("ads", "skills/ad-copy-generator/SKILL.md"), ("seo", "skills/seo-brief/SKILL.md"),
                   ("short", "references/short-form-video-example.md"), ("community", "references/community-post-examples.md")):
    text = re.sub(r"^> ?", "", Path(path).read_text(encoding="utf-8"), flags=re.M)
    Path(sys.argv[1], f"example-{name}.md").write_text("\n".join(re.findall(r"^```markdown\n(.*?)^```", text, re.S | re.M)), encoding="utf-8")
EOF
check 0 "$tmp"/example-{ads,seo,short,community}.md
expect "the ad example has a Google ad that can be submitted" "Google, headline 8"
expect "the SEO example" "Search, title: 49 of 60"
expect "the short-video example" "TikTok, caption: 103 of 2200"
expect "the Show HN example" "Hacker News"
