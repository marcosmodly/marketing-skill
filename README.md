<p align="center">
  <img src="media/brand/icon.png" width="144" height="144" alt="The plugin's mascot: an orange robot with a screen for a face, waving">
</p>

<h1 align="center">Marketing Skills</h1>

<p align="center">
  <b>The open-source AI marketing studio for Claude Code.</b><br>
  Research rivals. Write the posts, ads, and emails. Make the videos. Publish when you say so.<br>
  15 skills in one plugin, and nothing posts or sends without your approval.
</p>

<p align="center">
  <a href="https://github.com/marcosmodly/marketing-skill/releases"><img src="https://img.shields.io/github/v/release/marcosmodly/marketing-skill?label=release&color=D97757" alt="Latest release"></a>
  <a href="https://github.com/marcosmodly/marketing-skill/stargazers"><img src="https://img.shields.io/github/stars/marcosmodly/marketing-skill?label=stars&color=555" alt="GitHub stars"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT"></a>
  <a href="https://github.com/marcosmodly/marketing-skill/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/marcosmodly/marketing-skill/ci.yml?branch=main&label=CI" alt="CI"></a>
  <a href="#install"><img src="https://img.shields.io/badge/Claude%20Code-plugin-D97757.svg" alt="Claude Code plugin"></a>
  <a href="skills/"><img src="https://img.shields.io/badge/Agent%20Skills-SKILL.md-555.svg" alt="Agent Skills"></a>
</p>

<p align="center">
  <a href="#see-it"><img src="media/brand/made-its-own-video.svg" width="340" alt="Made by this plugin: its own 42-second launch film"></a>
</p>

<p align="center">
  <a href="#install">Install</a> •
  <a href="#skills">Skills</a> •
  <a href="#making-videos">Videos</a> •
  <a href="EXAMPLE.md">Example run</a> •
  <a href="docs/">Docs</a> •
  <a href="CHANGELOG.md">Changelog</a> •
  <a href="https://github.com/marcosmodly/marketing-skill/discussions">Discussions</a>
</p>

<p align="center">
  <a href="#see-it"><img src="media/explainer/v6/poster.jpg" width="820" alt="A frame of the plugin's 29-second launch film, drawn in 3D"></a>
</p>

Competitor research, social media content calendars, LinkedIn and X posts,
SEO content briefs, ad copy, email sequences, personalized cold email
outreach, TikTok / Reels / YouTube Shorts scripts and rendered videos,
launch films cut on the beat, montages edited from your own videos or
photos, Reddit and Hacker News posts, and approval-gated publishing to
n8n, Make, or platform APIs.

```
claude plugin marketplace add marcosmodly/marketing-skill
claude plugin install marketing-skill@marketing-skill
```

Every skill is a standard `SKILL.md` in [`skills/`](skills/), shares one
brand-voice config, and works on its own or chained together. Using
OpenAI Codex? See [Using with Codex](#using-with-codex).

If it saves you time, a star on the repo helps other people find it.
Made something with it? [Share it in Show and tell](https://github.com/marcosmodly/marketing-skill/discussions/categories/show-and-tell).

## See it

These play here without sound, because GitHub doesn't play video files from
a repository. The links download each one with its sound.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/explainer/v6/poster.jpg">
    <img src="media/explainer/v6/preview.webp" width="820" alt="The plugin's launch film, playing: marketing jobs pile up, a line is typed, a red ball smashes through the pile into a machine that makes posts and videos, they fill the seven days of the week, a cursor presses a button, and a field of phones lights up">
  </picture>
</p>

**The 29-second launch film.** [Download it with sound](media/explainer/v6/marketing-skill-v6-landscape.mp4?raw=true)
([vertical](media/explainer/v6/marketing-skill-v6-portrait.mp4?raw=true)):
a week of marketing from one typed line, told in one take with nobody
talking and almost nothing to read. The music is played on recorded
instruments, written to fit what happens on screen, and it stops for the
line that gets typed and the button only you can press. The plugin made it
from [two lines](media/explainer/v6/shots.md), with its `launch-film` skill.

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/explainer/one-post/poster.jpg">
    <img src="media/explainer/one-post/preview.webp" width="820" alt="One post, everywhere, playing: a line is typed, a ball drops into a machine, and a LinkedIn post, an X thread, and a newsletter come out, then each one up close, and all three side by side">
  </picture>
</p>

**One post, everywhere.** [Download it with sound](media/explainer/one-post/one-post.mp4?raw=true)
(27 seconds): one announcement becomes a LinkedIn post, a thread, and a
newsletter, each written for the place it's read. Made from
[this shot list](media/explainer/one-post/shots.md).

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/explainer/templates/poster.jpg">
    <img src="media/explainer/templates/preview.webp" width="300" alt="Pick a template, playing: a vertical film where a line is typed, a machine turns out five videos, and each one plays: an ad, a how-to, a text chat, a quiz, and pixel art, then a 3D robot">
  </picture>
</p>

**Pick a template.** [Download it with sound](media/explainer/templates/templates.mp4?raw=true)
(31 seconds, 9:16 for TikTok, Reels, and Shorts): an ad, a how-to, a skit, a
quiz, a game. Every clip in it is one of the templates below. Made from
[this shot list](media/explainer/templates/shots.md).

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="media/explainer/presenter/poster.jpg">
    <img src="media/explainer/presenter/preview.webp" width="820" alt="Your presenter, playing: a 3D robot shrugs, walks onto a rooftop, waves, points at a screen, holds up a phone, and dances, then a different robot waves in a park">
  </picture>
</p>

**Your presenter.** [Download it with sound](media/explainer/presenter/presenter.mp4?raw=true)
(28 seconds): if you'd rather not be on camera, a 3D robot presents for you. It
waves, points at your product, holds up your app, and dances. Or bring your
own character as a rigged 3D model (`.glb`). Made from
[this shot list](media/explainer/presenter/shots.md).

39 video templates, rendered on your machine with music written in your
brand's own sound. Each frame below is one template, mid-video:

**Ads**, each made twice: 16:9 for YouTube, and 9:16 for Shorts, TikTok, and
Reels. Your logo from the first frame, one idea told in pictures, and one
button at the end, in 6, 15, or 25 seconds. Built the way
[brand ads with millions of plays](docs/video.md#ads-in-169-and-916) are.

![The six ad templates, each in 16:9 and 9:16](docs/gallery/ads.jpg)

**Marketing videos** (ads, demos, narrated explainers, testimonials, FAQs, launches, team)

![Marketing templates](docs/gallery/marketing.jpg)

**YouTube**: 16:9 with a cold open on the result, chapters, and an end
screen, and a 9:16 one for Shorts that loops

![The YouTube templates, 16:9 and 9:16](docs/gallery/youtube.jpg)

**Everyday posts**: meme captions, comment bait, skits, and stories

![Meme caption templates](docs/gallery/meme-captions.jpg)
![Comment bait templates](docs/gallery/comment-bait.jpg)
![Skit and story templates](docs/gallery/skits-and-stories.jpg)

**3D and pixel-art animation**, narrated, with captions synced to the voice.
The 3D videos star your brand's mascot: it walks, waves, holds up your
product, points at your screen, cheers, and lip-syncs to the voice.

![3D and pixel-art templates](docs/gallery/animation.jpg)

The [earlier landscape explainer](media/explainer/marketing-skill-explainer.mp4?raw=true)
was made with the same renderer.

## What you can do with it

- **Competitor analysis:** research a rival and get a SWOT, messaging
  breakdown, and sales battlecard with cited sources.
- **Social media content calendar:** batch-write a week or month of dated
  posts for LinkedIn, Twitter/X, newsletters, Reddit, and short-form
  video, without repeating recent topics.
- **Content repurposing:** turn one blog post or announcement into a
  LinkedIn post, an X thread, and a newsletter blurb.
- **SEO content briefs:** target keyword, search intent, related keywords,
  outline, and meta title and description, with no made-up search volumes.
- **Ad copy:** A/B-testable variants for Facebook and Instagram (Meta),
  Google Search (RSA), and LinkedIn Ads, sized to each platform's limits.
- **Email marketing:** drip, nurture, and welcome sequences with timing,
  subject lines, and preview text.
- **Cold email outreach:** a daily batch of researched, 1:1 personalized
  prospecting emails, written short with one ask and checked by
  `scripts/email_check.py` before they're queued, deduplicated against a
  permanent contact log that syncs replies, bounces, and unsubscribes
  from Gmail.
- **Short-form video:** it starts by checking your project's own files
  and asking you to confirm what the project is and what the video is
  for, then writes hook-first scripts plus caption, hashtags, and
  best time to post for TikTok, Instagram Reels, and YouTube Shorts,
  shaped to the right type of marketing video (how-to, testimonial,
  launch, FAQ, and more) or to an everyday FYP format (POV, tier list,
  text-message skit, storytime, hot take, and 17 more). Also the finished
  vertical video itself, rendered on your machine: animated text over
  stock or AI backgrounds, a narrated 3D animation starring your brand's
  mascot (it moves, gestures, holds up your product, and lip-syncs), or
  pixel art, with a voiceover, music composed in your brand's own sound,
  and meme sound effects, cut in an editing style (UGC, kinetic
  typography, fast-paced, cinematic, or meme): a visual hook in the first
  half second, punch-ins on the words that sell it, whip pans, glitches,
  light leaks, and b-roll every few seconds. Hooks start from the video's
  job (the types that suit it, with templates) and are checked before
  anything renders: their type, all three layers (on screen, what's heard
  first, and what moves), whether three to test are really different, and
  which line keeps the hook's promise. A look sets one
  coherent visual style for the video's job (documentary, cinematic,
  editorial, tech, retro, and more), stock is picked for calm room behind
  the captions, and the check before rendering measures text contrast
  against the real picture. The bold look gives it a cover that stops the
  scroll: huge boxed captions with the selling words in yellow over your
  face (your app on the laptop in your photo) or the mascot.
- **Launch films:** 15 to 45 seconds with no voiceover, cut the way an
  editor cuts one: words as big as the frame, close-ups of your real
  product, all cut to the beat, one hard stop before the line that
  matters. The music is played on recorded instruments and written to the
  cuts. One shot list makes it wide, vertical, and square, and an editor
  can pick it up in Premiere or Resolve from there.
- **Montages from your own videos:** hand over the phone clips you or a
  client filmed (a home, a product, a shop, an event), plus your own
  music or voiceover if you have them, and get a finished vertical reel
  for free: the best moment of each clip, cuts on the beat, a clip's own
  sound where someone talks, synced captions, labels, and the client's
  logo and contact details on the end card. Only photos? Each photo moves
  like a camera through the room (in 3D, near things moving more than far
  ones), or, on a paid video-model plan you approve, gets AI camera moves.
  Then keep editing it ("use the part where she laughs", "kitchen first",
  "calmer music") version by version, with a saved profile per client.
- **Graphics over any video:** lower thirds with your name and title,
  arrows, circles, boxes, highlights, spotlights, and pins that point at
  what you're talking about, kinetic type that slams or types itself on
  screen, icons, bursts and confetti, and HUD elements (a reticle locking
  on, a REC frame, a data panel whose numbers count up), each timed to the
  word you say, plus infographics (a dimension line, a ticking price, a
  checklist) and UI moments (a cursor tapping, a notification, a stamped
  verdict). They go on your filmed take, a narrated video, or a montage,
  plus two graphic transitions in your brand's colors.
- **Widescreen videos made vertical:** a product demo, a screen recording,
  or your site's explainer becomes a short without cropping its picture
  away: a floating card that zooms into each moment, your lines big above
  it, graphics over it, and an end card with your call to action.
- **An AI-slop check:** every script, page, and finished video is checked
  for what makes people scroll past (stock phrases, leftover template
  copy, one entrance for everything, cuts like a metronome, a whoosh on
  every cut, music that never changes level, near-mono sound, flashing),
  with a sheet of frames to go through by eye. The same check runs on
  posts, ads, and emails.
- **Realistic shots and avatars:** prompts for a video model that ask for
  a camera instead of "cinematic 8K", with the same person and light in
  every shot; checks on each clip and avatar take before it's used; and a
  finish (grain, a hand's sway, room tone) so it sits next to phone
  footage. Your product, place, and customers are never generated, and
  realistic AI content always gets the platform's label.
- **Community posts:** Reddit, Product Hunt, Hacker News (Show HN), Indie
  Hackers, dev.to, Discord, Slack, and Telegram posts written to each
  community's actual rules, with a Go/No-Go before drafting.
- **Visual briefs:** shot lists, per-scene image/video prompts, and aspect
  ratios for any AI image or video generator.
- **Publishing:** hand finished content to n8n, Make, or any webhook, or
  post directly to LinkedIn, X, Facebook, Reddit, Discord, Slack,
  Telegram, dev.to, YouTube, Instagram, or TikTok with your own API
  credentials.

**[See a full worked run →](EXAMPLE.md)** — one continuous
`full-pipeline` call from research to the approval checkpoint before
anything actually publishes.

## Skills

| Skill | Triggers on | Does |
|---|---|---|
| `competitor-research` | "research a competitor," "analyze a rival," "build a battlecard" | Full analytical competitor brief: overview, recent moves, messaging analysis, SWOT, recommendations, sources |
| `content-calendar` | "content calendar," "a week of posts," "plan a month of content" | Batch-generates several dated, platform-tagged posts in one pass, checked against `state/content-calendar.md` so it doesn't repeat a recent topic; queues everything for approval, never sends |
| `content-repurposer` | "repurpose this," "turn this into a LinkedIn post/thread/newsletter" | One source → a LinkedIn post, a Twitter/X thread, and a newsletter blurb, in one pass |
| `seo-brief` | "SEO brief," "keyword research," "optimize this for search" | Target/secondary keywords, search intent, suggested outline, meta title/description — never fabricates search-volume numbers |
| `ad-copy-generator` | "ad copy," "Meta/Google/LinkedIn ad variants," "A/B test copy" | Multiple ad variants per platform, each a distinct hook angle, counted against that platform's character limits; for Google Search, one ad with the full set of headlines and descriptions it asks for |
| `email-sequence` | "email sequence," "drip campaign," "welcome series" | A multi-email sequence with send timing, subject lines, and a real narrative arc across emails |
| `email-outreach` | "cold outreach," "prospecting emails," "daily sales outreach," "personalized cold email to [name]" | Researches real prospects against a defined ICP (public-web research by default; a connected prospecting tool only if you ask for verified contact details), checks each one against a permanent contact log so nobody's contacted twice — or ever again once unsubscribed/replied — drafts a short, genuinely personalized email per prospect (one hook from their own research, one ask, follow-ups that say something new), checks every draft with `scripts/email_check.py`, never guesses an email address, re-confirms strategy monthly, and queues everything for approval (or drafts directly in Gmail if connected); sends nothing by default, or — if you choose a sending mode — the emails you approved, or all that pass the checks, at their send times |
| `visual-brief-generator` | "visual brief," "video brief," "shot list," "image prompts for X" | A structured shot list, per-scene prompts, aspect ratios, and style guide; generates the actual asset only if a visual-gen tool is connected |
| `short-form-video` | "TikTok video," "Instagram Reel script," "YouTube Short," "a YouTube video about...," "short-form/vertical video for..." | A hook-first script/shot list plus a ready-to-post package per platform (YouTube Shorts/Instagram Reels/TikTok) — title/caption, sized hashtags, and a best-time-to-post window, shaped to one of 25 marketing video types (testimonial, how-to, announcement, and so on) or 22 everyday FYP formats (POV, tier list, text-message skit, storytime, and so on); if you opt in, makes the actual video too, either with a connected tool (Higgsfield, Figma Weave, Canva, or similar) or by rendering it locally (`scripts/video/`): animated text over stock or AI backgrounds, or a narrated animation starring the brand's 3D mascot, or pixel art, with music in the project's own saved sound, and for YouTube 16:9 with chapters, a thumbnail, and an end screen; otherwise points to current free tools |
| `launch-film` | "make a launch film for our app," "a teaser, no voiceover, just visuals and music," "a sizzle reel for the site" | A 15 to 45 second film nobody speaks in, from a shot list you approve, told in pictures: a 3D scene in your colors that carries the story in one take, close-ups of the real product, a few words, cuts on the beat, and a score played on recorded instruments that stops before the moment that has to land. Reads a reference film's editing if you have one, renders wide, vertical, and square, and hands the cut over to Premiere, Resolve, or Avid (EDL, stems, cue list) |
| `clip-montage` | "make a montage of these videos," "edit these clips into a reel," "recap video from today," "make a montage" | The default for montages, and free: brings in the user's own clips (location data stripped), looks at each one frame by frame to pick its best moment, and renders a 9:16 montage cut on the beat of their own music (or a generated track, or none for an in-app sound), with a clip's own sound where someone talks, their voiceover with synced captions, labels, and the client's contact end card; then edits it on request, saving each version. With only photos it asks for clips first, then hands over to `montage-video` |
| `montage-video` | "make a video from these listing photos," "turn these product photos into a reel," "property tour from these pictures" | Brings in the client's photos and clips (upright, sized, location data stripped), looks at each one to order the shots, and renders a 9:16 montage with moves, beat-synced cuts, labels, price and specs, music or a voiceover with synced captions, and the client's branded contact end card; then edits it on request, saving each version and what each client prefers |
| `community-post-generator` | "post this to r/[subreddit]," "help me post on Product Hunt," "write a Show HN/Show IH for this," "post this on dev.to," "post this in our Discord/Slack/Telegram" | Live-researches that specific subreddit's, Product Hunt's, Hacker News's, Indie Hackers', dev.to's, or a public Telegram channel's/group's actual rules and typical post style first (verifying each source is actually about that target, not a similarly-named one); for Discord, Slack, and private Telegram targets, asks you for the rules instead, since it can't research those. Gives a plain Go/No-Go either way, and only drafts a post (shaped for that platform — title+body, title+URL+first comment for Show HN, dev.to's title+body+tags, or a single chat message in Discord's, Slack's, or Telegram's own formatting for the chat platforms) if it's actually welcome there, written to read like a person wrote it |
| `publish-pipeline` | "publish this," "send to n8n/Make," "fire the webhook," "send the queued post for [date]" | Packages finished content/assets into JSON and hands off to your automation via webhook (or, optionally, straight to a platform API) after showing you the exact payload |
| `full-pipeline` | "run the full pipeline," "research X and publish it," "do the whole thing end to end" | Chains research, repurposing, visual brief, and publish into one run, with a mandatory pause before anything actually publishes |

Plus one setup command: `/marketing-skill:marketing-setup`.

## Using your own project as source material

`competitor-research`, `content-calendar`, `content-repurposer`,
`seo-brief`, `ad-copy-generator`, `email-sequence`, `email-outreach`,
`visual-brief-generator`, `short-form-video`, `launch-film`, and
`community-post-generator` can pull from the project they're installed in instead of requiring you to
paste content every time. If you reference
"our product," "our feature," "our changelog," etc. without providing the
text, they'll check `README*`, `CHANGELOG*`, `docs/**/*.md`, and
`package.json`/`pyproject.toml` at the project root first, and ask you
directly only if nothing relevant turns up. They only read
documentation-oriented files this way — never arbitrary source code — so
install this in your product's own repo to get the most out of it.

## Install

**Plugin method (recommended):**

```
claude plugin marketplace add marcosmodly/marketing-skill
claude plugin install marketing-skill@marketing-skill
```

To try a branch before it's merged, clone the repo and point at your copy
instead:

```
git clone https://github.com/marcosmodly/marketing-skill.git
cd marketing-skill && git checkout <branch-name>
claude plugin marketplace add ./
claude plugin install marketing-skill@marketing-skill
```

**Manual fallback:** no confirmed minimum Claude Code version exists for
the plugin system — if `claude plugin` isn't available on your install
(check with `claude plugin --help`), copy the skills in by hand instead:

```
cp -r skills/* ~/.claude/skills/        # personal, all projects
# or
cp -r skills/* /your/project/.claude/skills/   # project-scoped
```

The manual copy skips the setup command (see "Configure" below for the
equivalent manual step) and `${CLAUDE_PLUGIN_ROOT}` path substitution.
Copied skills can't find `references/`, `state/`, or `scripts/` on their
own, so set `CLAUDE_PLUGIN_ROOT` to your clone of this repo before
starting Claude Code (`export CLAUDE_PLUGIN_ROOT=/path/to/marketing-skill`);
otherwise each skill asks you where the plugin lives.

## Using with Codex

OpenAI's Codex reads Claude Code's plugin files (`.claude-plugin/`), so
the same repo installs there too:

```
codex plugin marketplace add marcosmodly/marketing-skill
codex plugin add marketing-skill@marketing-skill
```

To try a branch, add `--ref <branch-name>` to the first command, or pass
the path to a local clone instead of `marcosmodly/marketing-skill`.

All 15 skills load as-is; Codex ignores the `allowed-tools` line. A few
things differ from Claude Code:

- **Setup command:** Codex turns `/marketing-skill:marketing-setup` into
  a skill, so ask Codex to "run the marketing setup" instead of typing
  the slash command. Codex only converts commands under 4 KB, so keep
  `commands/marketing-setup.md` short when editing it.
- **Plugin folder:** Codex doesn't fill in `${CLAUDE_PLUGIN_ROOT}`. Each
  skill works out the plugin folder itself (from the `CLAUDE_PLUGIN_ROOT`
  environment variable, or by finding the folder that holds
  `references/brand-voice.md`). Setting the variable is the reliable
  option, and it keeps your brand voice and queued posts in a folder you
  control rather than in Codex's installed copy:

  ```
  export CLAUDE_PLUGIN_ROOT=/path/to/marketing-skill   # your clone
  codex
  ```
- **Sandbox:** in its usual `workspace-write` mode, Codex only writes
  inside the folder you started it in and blocks network access from
  shell commands. If the plugin folder is somewhere else, add it to
  `writable_roots` (or approve the writes when asked). Publishing
  (`publish_webhook.py`, `publish_direct.py`) needs network access. Both
  settings go in `~/.codex/config.toml`:

  ```toml
  [sandbox_workspace_write]
  writable_roots = ["/path/to/marketing-skill"]
  network_access = true
  ```
- **After an update:** if your brand settings are blank, run
  `python3 scripts/carry_over.py` from the new version's folder. It brings
  them, your logs, and your videos over from the version before.
- **Live research:** `competitor-research`, `seo-brief`,
  `community-post-generator`, `content-calendar`, `email-outreach`,
  `short-form-video`, `launch-film`, and `full-pipeline` research the web as
  they run.
  Set `web_search = "live"` in `~/.codex/config.toml` so results are
  current rather than cached.
- **Connected tools:** Gmail drafts, prospecting tools, and video tools
  (Higgsfield, Figma Weave, Canva) work once the matching MCP server is
  set up in Codex. Without one, each skill falls back the same way it
  does in Claude Code.

## Configure

Every skill reads `references/brand-voice.md` before producing output —
your task priority, content types (short-form video, long-form video,
text posts, email, images), target audience, tone, output format, banned
words, and formatting constraints, defined once and reused everywhere.

- **Guided setup:** run `/marketing-skill:marketing-setup` any time
  (first-run or to update your answers). If you make videos, it also asks
  where you post them, who presents them (you, your own 3D character, the
  robot mascot, a realistic AI avatar, or no one), a video whose style to
  follow, which paid tools you have, and whose voice
  ([what Claude asks before a video](docs/video.md#what-claude-asks-before-a-video)).
- **Automatic:** if you skip setup, the first skill you actually use will
  ask the same 4 questions itself before proceeding, and save your answers
  for next time.
- **Manual:** edit `references/brand-voice.md` directly — keep its
  section headings intact so every skill can still find them.

**Updates keep your files.** Your settings, logs, client profiles, and
videos live in the plugin's folder, and Claude Code gives each version a
folder of its own. When a new version first runs, a small script
(`scripts/carry_over.py`, started by `hooks/hooks.json`) brings your files
over, and it keeps a copy where updates don't reach. It never replaces
something you've filled in, and nothing leaves your computer. Uninstalling
the plugin deletes them: add `--keep-data` to `claude plugin uninstall` to
keep the copy.

`email-outreach` additionally reads its own
`references/outreach-strategy.md` — ICP/target segment(s), value
proposition and angle per segment, offer and primary CTA, the proof it
may cite, sender identity, regions, daily volume, follow-up cadence, and
suppression window. It's configured the same way:
guided setup the first time `email-outreach` runs, or hand-edit directly.
Unlike `brand-voice.md`, it also re-opens itself automatically — the
skill checks its "last refreshed" date on every run and walks you through
a strategy-refresh conversation once 30 days have passed, using
`state/outreach-log.md`'s accumulated send/reply/bounce counts to inform
it.

## Making videos

`short-form-video` writes the script, captions, hashtags, and posting
times for TikTok, Reels, and Shorts, and, if you want, makes the video:

- **An ad:** six templates, each in 16:9 and 9:16: a test, an app at work, a
  range with prices, yours against the old way, day 1 to day 30, and one
  order followed to the door.
- **From a template:** marketing videos and 22 everyday formats (above),
  rewritten for your product and brand voice, over stock or AI
  backgrounds.
- **Narrated:** a script of numbered lines becomes a voiceover (a free
  local voice, or your own takes) over a background per line, with
  word-by-word captions synced to the voice (`compose.js`).
- **Animated, in 3D or pixel art:** the same narrated script, drawn as 3D
  scenes starring your brand's mascot, a robot in your colors that walks
  in, waves, types at a desk with your app on the monitor, points at your
  screen, holds up your laptop, cheers, and lip-syncs to the voice, moving
  through a living room, a launch stage, a city rooftop, and a park (or
  standing in your own photo). Have your own mascot or avatar as a rigged
  3D model (`.glb`)? It takes the robot's place, with every action and
  prop; or as
  a pixel-art game with chiptune music (`style: 3d` or `style: pixel`).
- **The bold look:** `captions: bold` gives any narrated video the cover
  of the big creator ads: huge capitals boxed in black with the selling
  words in yellow, the first line on screen from frame 0, a series tag
  ("week 2") in the corner, and your screenshot on the laptop or phone in
  your own photo.
- **A YouTube video** (`format: youtube`): 16:9, with a picture for every line
  and small subtitles instead of words all over it, chapters with the list to
  paste into the description, an end screen with places for two videos and
  Subscribe, and a thumbnail (`thumbnail.js`). Narrated from a script, or
  filled in from the `youtube.html` template (`youtube-tall.html` for Shorts).
- **A launch film** (`launch-film`): no voiceover, told in pictures. A 3D
  scene in your colors carries the story in one take and makes your own
  pictures, then your product up close, on the beat, with a few words, from
  a shot list of numbered lines (`film.js`). It says how much of the film is
  words, and when that's too much. It comes out wide, vertical, and square.
- **The product demo:** a narrated launch video for software: the camera
  drifts into a dark room and pushes into the monitor, a terminal types
  your real install commands, an AI agent's session does the job, the
  things you made float past, and the camera moves from screen to screen
  without a cut, under small subtitles (`captions: subtitle`).
- **Copy a video you like:** send a reference video and say "make ours
  like this". `reference.js` reads how it's edited (every cut and
  transition, how long scenes hold, the montage bursts, its palette, its
  tempo, whether it cuts on the beat, where the music stops) and plans
  yours to match, as script settings or as a shot list, copying the
  editing, never the content.
- **Your own footage:** a talking-head take from your phone gets its
  pauses cut and captions added (`cut.js`); screen recordings play in a
  phone frame.
- **Graphics on it:** lower thirds, callouts (arrows, circles, boxes,
  highlights, spotlights, pins), kinetic type, icons and bursts, HUD
  elements, infographics (a dimension line, a ticking price, a checklist),
  and UI moments (a cursor tap, a notification, a stamp) over any of
  these, each one line timed to a spoken word (`graphics.js`: `--gfx` on a
  take, `[gfx: ...]` in a script).
- **A widescreen video, vertical** (`card.js`): a demo, a screen
  recording, or an explainer plays as a card in the frame, cut into beats
  that zoom into what matters, with its lines above it and an end card.
- **A montage of your clips** (`clip-montage`, the default and free): the
  phone videos you film, each at its best moment, cut on the beat of your
  own music, with a clip's own sound, your voiceover and synced captions,
  labels, and a client's own look and contact end card (`montage.js`).
- **A montage of your photos** (`montage-video`): a home's or a product's
  photos, each moving: free local 3D moves and pans, or, on a paid plan
  you approve, real camera moves and new angles generated by a connected
  AI video model (Figma Weave, Higgsfield) and checked against each
  photo.

Every video gets your **sonic identity** (one style, key, and hook, so
your sound becomes recognizable) and **visual identity** (colors, font,
and a logo end card that lands with the sonic logo), the hook on screen
from the first frame, and a QA pass for text the platforms' buttons
would cover or that leaves too fast to read. The sound effects are
recordings of real things, and six of the music styles are played on
recorded instruments and arranged to the cuts, all of it free to use
anywhere. Hook variants render several openings to test, and a video log
steers the next videos by how yours actually did. Setup is free: Node,
Playwright, and ffmpeg.

```
cd scripts/video && npm install
node compose.js script.md                    # a narrated video page from a script
node film.js shots.md                        # a launch film's page from a shot list
node montage.js inspect clips/ --slug maple  # bring in a client's clips or photos; then montage.js <script.md>
node render.js page.html out.mp4 --cover 0   # the video, its captions (.srt), and its cover
```

**A mascot video or the bold cover, step by step.** Ask Claude in plain
words, for example "make a 3D mascot video about our new invoicing app,
here's a screenshot" (add "with our own mascot, here's the .glb" to put
your character in the robot's place), or "make a TikTok with the big bold captions,
here's a photo of me holding my laptop and a screenshot of the app". It
writes a script like this one, voices it, and renders it:

```
---
style: 3d              # the mascot; leave it out for photo backgrounds
character: assets/our-mascot.glb   # optional: your own rigged 3D character instead of the robot
captions: bold         # big boxed captions; *words* in asterisks turn yellow
hook: we made invoicing *one tap*
series: week 2         # a tag in the top corner
---
1. We made invoicing *one tap*. [shot: mascot do=talk prop=laptop src=assets/app.png]
2. It took a year of late nights. [shot: desk src=assets/app.png]
3. Here's the new app. [shot: mascot do=point prop=screen src=assets/app.png]
4. Try it *free* this week. [shot: mascot do=cheer]
```

To make it by hand, put your screenshot in `state/videos/assets/`, save
the script as `script.md`, and run the commands above. Every action,
prop, and scene the mascot has:
[3D and pixel-art animation](docs/video.md#3d-and-pixel-art-animation).
The bold look, and putting your app on the screen in a photo of you:
[The bold look](docs/video.md#the-bold-look-a-cover-that-stops-the-scroll).
A launch film with no voiceover ("make a 30 second launch film for our
app, here are three screenshots"):
[The launch film](docs/video.md#the-launch-film-no-voiceover).
An ad ("make a 15 second YouTube ad for our app, and a vertical one"):
[Ads, in 16:9 and 9:16](docs/video.md#ads-in-169-and-916).
A YouTube video ("make a two minute YouTube video on how to plan a month of
posts"): [A YouTube video](docs/video.md#a-youtube-video).
A narrated launch video of your app or tool, its screens instead of a
presenter ("make a launch video for my CLI, here are the install commands"):
[The product demo](docs/video.md#the-product-demo-a-launch-videos-look).
A video edited like one you like ("make ours like this one", with the
video attached): [Copy a video you like](docs/video.md#copy-a-video-you-like).

Everything else, from backgrounds and sound to templates and connected
video tools: **[docs/video.md](docs/video.md)**.

## Content calendar & approval model

`content-calendar` batch-generates posts and queues them in
`state/content-calendar.md` — a plain Markdown table that's both the
forward calendar and the permanent send history (rows accumulate; nothing
gets cleared out). It's safe to hand-edit directly. The table itself is
just an index: each row's Notes column points at the file under
`state/posts/` that actually holds that post's full content —
`publish-pipeline` reads the file, not the table, when it sends.

The file enforces a separation of duties that every skill in this plugin
respects: **generation and approval are always two different steps.**
`content-calendar` (and anything else that drafts content) can only write
`Planned`, `Drafted`, or `Ready for Approval` to a row's Status — never
`Approved`. Only `publish-pipeline` writes `Approved`, and only
immediately after showing the real content to a human in a live
conversation and getting an actual reply back — silence, a timeout, or
the request having been phrased as blanket authorization ("just post
these") never counts as that reply. `publish-pipeline` then flips the row
to `Sent` right after a successful send.

When more than one row is ready at once, `publish-pipeline` lists them
together as a numbered batch (each with its Account/Destination/
Attachments/Final Text spelled out) instead of asking "send this?" one
row at a time — a reply has to name specific numbers to approve them,
since an unqualified "send them all" invites rubber-stamping a list
nobody actually read. It also flags any row more than 14 days old as
Stale right in that listing, and `content-calendar` separately reports
how many rows across the whole calendar have crossed that age every time
it runs — a queue that's easy to lose track of is exactly what turns a
careful approval step into a bulk-approved backlog later.

This matters most the moment you try to run this plugin unattended — see
"Running this on a schedule" below.

## Running this on a schedule

Nothing in this plugin runs on a timer by itself — a skill only executes
when a session invokes it. To get daily/weekly output, schedule the
*session*, not the plugin: Claude Cowork's scheduled tasks (or Claude
Code's own Routines/triggers) can fire a session on a cadence that runs
`content-calendar` or `full-pipeline`.

That solves "run it every day." It does **not** turn this into unattended
auto-posting, on purpose: `content-calendar` only ever queues rows as
`Drafted`/`Ready for Approval`, and `publish-pipeline` only sends a row
already `Approved` by an actual human reply in that conversation — a
scheduled trigger firing with nobody there to reply just leaves content
queued for you to review later, which is the intended behavior, not a
bug to work around. If you deliberately want unattended sending, you'd
need to change that approval step yourself — this plugin doesn't ship a
way to do that, on the theory that a live company account posting
unsupervised is a decision only you should make explicitly, not one a
scheduling tool should make for you by default.

`email-outreach` follows the exact same model, just applied to cold email
instead of social posts: schedule a daily session to get a consistent
daily batch (its own "consistent daily outreach" requirement), and it
queues every draft as `Drafted`/`Ready for Approval` — never `Sent` —
exactly like `content-calendar` does, for the same reason. That's the
default. If you want the daily run to send too, set a sending mode in
`references/outreach-strategy.md`: `approve` sends the emails you
approved by name when their send times come, and `auto` sends without
anyone reading them, within a daily cap and a set of checks
(`scripts/outreach_queue.py`; see [Cold outreach](docs/outreach.md)). Its monthly
strategy refresh doesn't need a separate schedule at all: the skill
checks `references/outreach-strategy.md`'s own last-refreshed date on
every run and walks through the refresh conversation itself once 30 days
have passed, so the one daily trigger alone covers both cadences.

## Publishing, community posts, and outreach

- **[Publishing](docs/publishing.md):** hand finished content to n8n,
  Make, or any webhook (`scripts/publish_webhook.py`), or post straight
  to LinkedIn, X, Facebook, Reddit, Discord, Slack, Telegram, dev.to,
  YouTube, Instagram, or TikTok with your own credentials
  (`scripts/publish_direct.py`). Both refuse to run without `--dry-run`
  or `--confirmed`. The page covers what each platform's access really
  takes, including TikTok's private-only rule until your app is audited.
- **[Community posts](docs/community-posting.md):** how
  `community-post-generator` researches each subreddit's, Product Hunt's,
  Hacker News's, Indie Hackers', dev.to's, or a Telegram channel's actual
  rules before drafting, and asks you for Discord's and Slack's.
- **[Cold outreach](docs/outreach.md):** how the emails are written and
  checked, the contact log that keeps
  anyone who replied, bounced, or unsubscribed from ever being emailed
  again, and how Gmail and prospecting tools plug in.

## FAQ

### What are Claude Code skills?

A skill is a folder with a `SKILL.md` file that teaches Claude a
repeatable task. Claude reads each skill's description and uses it
automatically when your request matches ("write an SEO brief for…",
"give me a week of LinkedIn posts"), or you can call one by name, such as
`/marketing-skill:seo-brief`.

### Do I need API keys or paid tools?

No. Research uses Claude's built-in web search and fetch, and every skill
produces its full written output with no connector or API key. Gmail, a
prospecting tool, Higgsfield, Canva, and platform API credentials are
optional extras, and paid ones are used only when you ask. Rendering a
video locally needs only free tools (Node, Playwright, and ffmpeg), plus
free Pexels and Pixabay keys if you want stock backgrounds.
Actually sending content needs your own webhook or credentials.

### Will it post or send emails automatically?

No. Drafts are queued in `state/`, and only `publish-pipeline` sends,
after you approve specific items in a live conversation.
`email-outreach` creates drafts and sends nothing unless you choose a
sending mode: `approve` (it sends the emails you approved, at their send
times) or `auto` (it sends without review, within limits). See
[Cold outreach](docs/outreach.md) and
[Content calendar & approval model](#content-calendar--approval-model).

### Can I use just one skill?

Yes. Ask for what you need and only the matching skill runs. To skip the
plugin system, copy the skill folders in by hand (see [Install](#install)).

### Is it validated by numbers?

Partly, and [docs/results.md](docs/results.md) has what there is.

- **Plugin vs plain Claude:** the checks in `evals/`, scored with and
  without the plugin by `claude plugin eval`. They test the things a skill
  promises: a No-Go when a subreddit bans self-promotion, no made-up search
  volumes, no invented facts about a competitor. In the latest run, of
  seven checks, the plugin clearly beat plain Claude on one (asking for a
  Discord server's rules instead of drafting blind), led by a run on two,
  tied on three, and lost one (its battlecard stated an absence the source
  didn't, which the skill now rules out). All of it is published, the loss
  included. Two newer checks haven't had a run yet.
- **Real results:** not yet beyond the launch posts. Each skill logs what
  went out, and `python3 scripts/results.py` turns your logs into
  removal rates, medians, and reply rates, with "too few to tell" until
  there's enough to go on.
- **Untested:** the advice built into the skills (hook patterns, posting
  times, outreach cadence) is common practice. Nothing here has tested it.

## Repo layout

```
.claude-plugin/
  plugin.json         # plugin metadata
  marketplace.json     # lets this repo install itself via `marketplace add` (Claude Code and Codex)
  icon.png             # the mascot, for plugin directories
skills/                 # the 15 skills, one SKILL.md each
commands/
  marketing-setup.md    # the /marketing-skill:marketing-setup command
hooks/hooks.json        # runs scripts/carry_over.py when a session starts and ends
references/
  brand-voice.md         # shared config every skill reads (hand-edited)
  outreach-strategy.md   # email-outreach's own config: ICP, angle, offer, proof, regions, cadence (hand-edited or guided setup)
  cold-email.md          # how a cold email is written: the four parts, length, subject lines, follow-ups, deliverability, opt-out
  community-research.md  # how community-post-generator researches each platform's rules, and community-post-examples.md, its worked examples
  ai-slop.md             # what makes copy or a video read as machine-made, and what to do instead (slop.js measures it)
  video-setup.md         # what to ask before making videos: where they go, who's in them, which tools and voice
  video-types.md         # 25 marketing video types: goal, short-form beats, and how each gets made (hand-editable)
  sound-guide.md         # music styles, sound effects, how to pick a project's sonic identity, a hook library, licensed tracks
  hooks.md               # hook patterns by goal, written to work with the sound off, and how to test them
  visual-design.md       # how a video's look is chosen: style, color, pictures, type, motion, and pace
  editing-techniques.md  # every editing term by name (whip pan, J-cut, speed ramp) and the setting that makes it
  video-rendering.md     # the local render procedure short-form-video follows
  realistic-video.md     # generated shots and avatars that sit next to real footage, and when not to use them
  fyp-formats.md         # 22 everyday / FYP formats: why each works, beats, copy at two tones, weekly mix and rotation
  montage-guide.md       # clip-montage's and montage-video's shot order, filming tips, moves, music by mood, and wording rules
  video-ads.md           # video ads: which template, lengths by place, what ads with millions of plays share, and what has to be true
  youtube.md             # a YouTube video: its shape, chapters, end screen, thumbnail, and what to hand over
  short-form-video-example.md  # a worked example of short-form-video's output
docs/                    # the longer guides: video, publishing, community posts, outreach, the template gallery, and results.md (the plugin's own numbers)
evals/                   # claude plugin eval cases: each runs with and without the plugin, and the difference is scored
trigger-evals/           # requests that should (and shouldn't) fire each skill
media/explainer/         # the plugin's own videos, with the scripts that made them; v6 is the launch film
state/
  content-calendar.md    # calendar/history index (generated + appended to, hand-editable)
  posts/                  # one file per queued post's full content, linked from the index above
  outreach-log.md         # outreach queue/history + permanent suppression list (generated + appended to, hand-editable)
  outreach/               # one file per drafted email's full content, linked from the log above
  video-log.md            # every posted video with its format, hook, and numbers; steers the next ones
  post-log.md             # every posted Reddit/HN/dev.to/text post: the verdict it went out under, removed or not, and its numbers
  clients/                # one profile per client (look, sound, contact details, notes); kept out of git
scripts/
  carry_over.py          # stdlib-only: brings your settings, logs, and videos along when the plugin updates
  publish_webhook.py     # stdlib-only webhook sender (see --help)
  http_send.py           # how both publish scripts reach the network: a redirect is a failed send, and credentials stay out of previews
  publish_direct.py      # stdlib-only direct-to-platform scaffold (LinkedIn/X/Meta/Reddit/Discord/Slack/Telegram/dev.to/YouTube/Instagram/TikTok), needs your own API credentials (see --help); --metrics reads a post's numbers back
  copy_check.py          # stdlib-only: counts ad copy, X posts, page titles, and captions as their platforms do, against their limits
  email_check.py         # stdlib-only: checks drafted cold emails (length, subject, filler openers, placeholders, opt-out, address) and email sequences before they're queued
  outreach_queue.py      # stdlib-only: which queued cold emails may be sent now under your sending mode (drafts / approve / auto), and why the rest wait
  project.py             # stdlib-only: reads a project's README, manifest, changelog, and commits, so a video starts from what's true
  results.py             # stdlib-only: what the logs add up to (removal rates, medians, reply rates, an A/B significance test), or an eval result's table
  video/
    render.js            # animated HTML page -> MP4 with an original soundtrack (needs Node, Playwright, ffmpeg); --part, --handoff
    shutter.js           # motion blur: a fast frame is several exposures averaged in linear light, as a camera's shutter does
    soundtrack.js        # puts a video's music and effects together, and the synthesized styles and sounds
    score.js             # music on recorded instruments, arranged to a video's own cuts (six styles)
    foley.js             # recorded sound effects, each timed, placed, and leveled against the music
    mix.js               # the mixing desk: compression, ducking under the voice, a limiter, -14 LUFS
    kit.js               # plays the recordings in sounds/: several takes of everything, never the same one twice running
    sounds/              # the recordings (all CC0), their credits, and build.py, which rebuilds them from the sources
    media.js             # finds stock photos and clips (Pexels, Pixabay, Openverse) and writes their credits
    check.js             # QA pass over templates or your pages: layout lint, cues, fonts, loudness, contact sheets
    voice.js             # free local voiceover: a script -> one WAV per line, in a Kokoro stock voice or your own voice cloned by the Voicebox app
    captions.js          # word timing for a voice line, caption chunks, and .srt files
    film.js              # a launch film's page from a shot list: 3D scenes, framing, moves, and the music's cues
    thumbnail.js         # a YouTube thumbnail from a picture or a frame of a video, with a few words over it
    compose.js           # a narrated video page from a script: voice, backgrounds (photos, the 3D mascot, or pixel art), synced captions, the bold look
    montage.js           # a montage page from a client's clips or photos: intake, clip moments and sound, moves, beat-synced cuts, labels, contact end card
    depth.js             # a photo's depth map (free local model), for the montage's 3D camera moves
    brand.js             # applies the Visual Identity to a page: colors, font, logo end card
    cut.js               # a filmed talking-head take: pauses cut, captions, and a page to render it
    graphics.js          # graphics over the picture: lower thirds, callouts, kinetic type, icons, HUD, infographics, UI moments
    edit.js              # the editing styles, transitions, and camera moves the builders share
    look.js              # the visual styles: palette, type, captions, texture, and how much moves
    hook.js              # what type each hook is, what would lose the viewer, and whether three to test really differ
    fit.js               # how well a picture works behind words: sharpness, exposure, subject, calm room
    slop.js              # the AI-slop check: a script, a page, a finished video (picture and sound), or any copy
    realism.js           # prompts, checks, and a finish for generated shots and avatars
    footage.js           # reads a finished video as numbers: cuts, stills, flashes, detail, and sound
    card.js              # a widescreen video as a vertical short: a card cut into zoomed beats, lines, graphics, an end card
    beats.js             # a music track's tempo, beats, bars, and drops, to cut a video on its beat
    onbeat.py            # puts a page's cuts and sounds on its music's beat, after you've changed its scenes
    reference.js         # how a reference video is edited (cuts, pacing, palette, tempo, stops), and a plan or a shot list to match it
    gallery.js           # rebuilds the template gallery in docs/gallery
    templates/           # 8 marketing + 6 ads + 22 everyday + YouTube + 3D (the mascot: templates/mascot.py; the product demo's screens: templates/demo.py; the launch film's one take: templates/world.py; the ads: templates/ads.py) and pixel-art starting pages, built by templates/build.py
```

## Share what you made

Made a content calendar, a cold email batch, a video, or a launch post
with these skills? Post it in
[Show and tell](https://github.com/marcosmodly/marketing-skill/discussions/categories/show-and-tell),
along with which skills you ran and anything that didn't work the way you
expected. Questions go in
[Q&A](https://github.com/marcosmodly/marketing-skill/discussions/categories/q-a),
and bugs in [Issues](https://github.com/marcosmodly/marketing-skill/issues).

## Contributors

Fixes, new skills, and docs are welcome. [CONTRIBUTING.md](CONTRIBUTING.md)
covers how to send a pull request and run the checks first.

- [marcosmodly](https://github.com/marcosmodly)
