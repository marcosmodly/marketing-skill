# Video

How `short-form-video` makes the actual video: with a connected
image/video tool, or rendered on your machine for free. The renderer is
the main path: templates for marketing and everyday posts, narrated
videos with captions synced to the voice (`compose.js`), YouTube videos
with chapters, a thumbnail, and an end screen, launch films nobody
speaks in (`film.js`), 3D and pixel-art animation narrated the same
way, your own filmed takes (`cut.js`), and the brand's look and sound on
every one.

- [What Claude asks before a video](#what-claude-asks-before-a-video)
- [Connecting a visual-generation tool](#connecting-a-visual-generation-tool)
- [Connecting a short-form video generation tool](#connecting-a-short-form-video-generation-tool)
- [Rendering a short-form video locally](#rendering-a-short-form-video-locally)
- [Making it not look like AI](#making-it-not-look-like-ai)
- [Realistic shots and avatars](#realistic-shots-and-avatars)

## What Claude asks before a video

**Every time: what your project is, and what this video is for.** Before
it writes a script or renders anything, Claude looks at your project's own
files (`scripts/project.py` reads the README, package manifest, landing
page, changelog, and latest commits, and finds your screenshots,
recordings, and logos), tells you what it understood and where it read it,
and asks you to confirm or correct it: what the project is, what this
video is for and the one thing viewers should take away, who it's for,
what real material and numbers you can share, and what to avoid. It waits
for your answer, unless your request already said all of it or you told it
to skip questions. It never makes up a feature, number, or customer, and it
can save the answers to the Project section of `references/brand-voice.md`,
so the next video just asks "still right?".

**The first time** you ask for a video (or in `/marketing-skill:marketing-setup`),
Claude also asks a few setup questions in the same message, so the video uses what you
already have. Each has a default, so "defaults" is a full answer, and the
answers are saved under Video Setup in `references/brand-voice.md` so
you're only asked once ([the full list](../references/video-setup.md)):

1. **Where it'll be posted:** TikTok, Reels, and Shorts get 9:16; YouTube,
   Reddit, LinkedIn, X, and websites get 16:9; or both from one script.
2. **Who presents it:** you on camera (film a phone take), your own 3D
   character (a rigged `.glb`), the plugin's robot mascot, a realistic AI
   avatar (from a paid tool such as HeyGen), or no presenter (your
   product's screens, or words over backgrounds).
3. **A video whose style to follow:** send the file; `reference.js` reads
   how it's edited and yours copies the editing, not the content.
4. **Paid tools you have:** video models (Higgsfield, Weave, Runway),
   avatars (HeyGen, Synthesia), voices (ElevenLabs), music (Epidemic
   Sound, Artlist), stock keys (Pexels, Pixabay). Nothing spends your
   credits without a yes for that video.
5. **Whose voice:** the free local AI voice, your own recordings, or a
   paid voice.

Everything else is free and runs on your machine. A video with a
realistic AI avatar or a cloned voice gets the platform's AI label when
it's posted.

## Connecting a visual-generation tool

`visual-brief-generator` checks your currently connected tools for an
image/video-generation MCP connector at runtime — it doesn't assume a
specific one. Higgsfield and **Runway** have official hosted MCP servers
(Runway's is `https://mcp.runwayml.com/mcp`, signed in with your Runway
account and spending that plan's credits), Figma Weave comes with the
Figma connector, and a **Canva** connector exists for visual asset work
(connect it in your Claude settings). Midjourney has no official one that
this plugin's research could find. None is assumed present. If none is connected, the
skill still produces the full written brief and prompts — just paste them
into whatever tool you use.

## Connecting a short-form video generation tool

`short-form-video` checks the same way, at runtime, for a connected
image/video-generation tool — it never assumes one is present, the same
rule `visual-brief-generator` follows above.

- **Higgsfield** is a real option if you have it connected: its hosted
  MCP server exposes 30+ image/video models (including Veo, Sora, Kling,
  and Seedance) through one connection, generating clips up to roughly 15
  seconds per generation from a text or image prompt. It isn't a default
  connector for every account, so if you have a Higgsfield account and
  want to use it here, add it yourself as a custom connector: in Claude,
  go to Customize → Connectors → Add custom connector, and give it a name
  plus Higgsfield's own MCP server URL from your Higgsfield account.
  Connecting the MCP server itself is free; **generating through it still
  spends Higgsfield's own credits** (published annual plans currently run
  from about $15/month for 200 credits up to $99/month for 3,000 — new
  accounts get some starter credits free). Being connected doesn't mean
  free generation, the same distinction this plugin's `email-outreach`
  skill already draws about a connected prospecting tool.
- **Figma Weave** is another option if you have the Figma connector: its
  `weave_*` tools can run named AI video models (Veo, for example). It
  spends your Weave credits — the skill shows you the quoted cost and
  waits for a yes before each run — and it only works once your Figma
  account is linked to Weave in Weave's own profile settings.
- **Canva** works here too, the same connector already documented above
  for `visual-brief-generator`.
- **Listed isn't the same as working.** A connector can appear in your
  session but still be waiting on authorization (Canva often is), or
  still need an account linked (Weave). The skill tells you which one and
  the exact fix, rather than just saying nothing is connected.
- **Once a clip is generated**, the skill downloads it to a local file
  right away, because generator links usually expire. That file is what
  `--platform youtube` uploads. For Instagram or TikTok, re-host it on a
  URL you control before posting: TikTok only fetches from a domain
  verified for your own app.
- **No connector at all?** The skill can still render the video itself
  on your machine, for free. See "Rendering a short-form video locally"
  below.
- **If none of these is connected**, the skill still produces the full script
  and per-platform package, and recommends current free tools to actually
  make the video yourself — **CapCut** is the most confident
  recommendation (genuinely free, no watermark on exports, built for
  vertical Shorts/Reels/TikTok-style editing specifically), with Canva's
  free tier as a second solid option. Plenty of other "free AI short-video
  generator" tools advertise themselves online; this plugin's research
  couldn't independently verify most of their actual quality or
  free-ness, so treat any of them beyond these two as something to vet
  yourself before trusting with real content.

## Rendering a short-form video locally

`scripts/video/render.js` turns an animated HTML page into a finished
vertical video, with no video-generation service involved. When you opt
in, `short-form-video` writes the page from its own script and renders
it. You can also run the renderer yourself.

**What it makes:** motion graphics (kinetic text, shapes, UI mockups) over
real backgrounds, graphics over your own footage (lower thirds, callouts,
kinetic type, HUD elements), or drawn 3D and pixel-art scenes (see "3D and pixel-art
animation" below), with music composed for your project, and a voiceover if
you record or generate one. It doesn't film your product or people, but it does finish
footage you film: `cut.js` takes a talking-head take from your phone, cuts
out the pauses, and makes the video from it with its own sound, captions,
your hook, music, and end card; `montage.js` edits several clips into a
montage (the `clip-montage` skill); and screen recordings play in the
how-to phone frame without being cropped. The output is 1080×1920
(9:16), 30fps H.264 with AAC audio mixed to about −14 LUFS, which is what
YouTube Shorts, Instagram Reels, and TikTok all expect.

**One-time setup:** you need Node 20+, ffmpeg (`brew install ffmpeg` or
`apt install ffmpeg`), and Playwright:

```
cd scripts/video
npm install                       # Playwright, and three.js for the 3D template
npx playwright install chromium   # skip if Google Chrome is installed; it's used as a fallback
npm install kokoro-js             # optional: free generated voiceovers (about 600 MB)
npm install @huggingface/transformers   # optional: 3D photo moves in montages (depth maps from huggingface.co; add --ignore-scripts if it stops on a GPU download)
```

For stock backgrounds, also get free API keys from
[Pexels](https://www.pexels.com/api/) and [Pixabay](https://pixabay.com/api/docs/)
and set them as `PEXELS_API_KEY` and `PIXABAY_API_KEY`. Without them, only
Openverse photos are available (no video clips).

**Usage:**

```
node render.js templates/promo.html out.mp4             # full render, in parallel: a minute or two for 24s
node render.js templates/promo.html out.mp4 --draft     # half size at 15fps, a few seconds, to check timing
node render.js --batch week/*.html --outdir renders     # a week of pages in one run, every hook variant included
node render.js templates/promo.html --check             # lint the layout over the whole timeline, in seconds
node render.js templates/promo.html --slides            # each scene's settled frame as a PNG (also a carousel)
node render.js templates/promo.html --stills 1.5,6,12   # preview frames at chosen times
node render.js page.html out.mp4 --part 8.5-12          # one stretch of it, with its sound, to work on a cut
node render.js templates/promo.html out.m4a --audio-only  # just the soundtrack, in seconds
node render.js page.html out.mp4 --handoff              # and for an editor: the cuts as an EDL, the sounds as JSON, music and effects as WAVs
node render.js --sample soul out.m4a --motif "1 3 5 3 | 6 5 3 -" --key D   # audition a sound
node render.js page.html out.mp4 --silent               # silent audio track instead of the soundtrack
node media.js search "cozy coffee shop morning" --out assets --count 3     # stock photos (+ --type video)
node media.js search "upbeat acoustic" --type music --out assets          # Creative Commons music, with tempo and credits
node check.js                                            # QA every template: layout, cues, fonts, loudness
node beats.js assets/track.mp3 --align 2 --duration 24   # a track's tempo and beats, started so its drop hits 2s
python3 onbeat.py page.html                              # put a page's cuts and sounds on its music's beat (--dry-run to see first)
node voice.js script.md --out assets --voice af_heart     # a free voiceover, one WAV per script line
node voice.js --audition samples "One line to try."       # the same line in four voices, to pick one
node compose.js script.md                                 # a narrated video page from a script: voice, backgrounds, synced captions
node compose.js script.md --style 3d                      # the same, drawn as 3D scenes (or --style pixel, as pixel art)
node compose.js script.md --retake 3                      # after an edit: the rest keeps its takes and pictures, line 3 is read again
node film.js shots.md                                     # a launch film's page from a shot list; --list prints the timeline first
node compose.js script.md --format youtube                # 16:9 for YouTube: chapters, an end screen, and a thumbnail
node thumbnail.js video.mp4@12.5 "One hour" thumb.jpg     # a YouTube thumbnail from a picture or a frame of a video
node montage.js inspect clips/ --slug maple              # copy a client's clips or photos in: metadata stripped, contact sheet
node montage.js frames assets/maple-02.mp4 --every 1     # a clip's frame every second with its time, and when its sound is loud
node montage.js state/videos/2026-10-21-maple.md         # a montage page from them: clip moments, moves, beat-synced cuts, labels, end card
node depth.js assets/maple-02.jpg                        # a photo's depth map (montage.js makes them itself, for 3D moves)
node render.js page.html --voice-lengths                  # each voice line's start, length, and room in its scene
node captions.js assets/voice-1.wav --text "the line"     # when each word of a line is said
node brand.js page.html                                   # the Visual Identity: colors, font, a logo end card
node render.js page.html out.mp4 --variants a,b --cover 0 # one video per hook variant, plus the cover frame
node cut.js take.mp4 --text "what's said" --page page.html # a filmed talking-head take: pauses cut, captioned, ready to render
node cut.js take.mp4 --text "what's said" --page page.html --broll "assets/app.mp4@invoice+2"  # ...cutting away to your screen recording at "invoice"
node cut.js take.mp4 --text "what's said" --page page.html --gfx 'lower "Maya Lopez" "Founder" @0.5' --gfx 'arrow 62%,40% "this" @button'  # ...with a lower third and an arrow
node graphics.js check 'text "10x *faster*" @faster anim=slam'   # check a graphic's line before using it
node card.js state/videos/2026-11-21-demo.md              # a widescreen video as a vertical short: a card, zooms, lines, graphics, an end card
node card.js where state/videos/2026-11-21-demo.md 4 1290 893   # a pixel of the video in beat 4's zoom, as x%,y% for a graphic
node hook.js "hook one" "hook two" "hook three"            # each hook's type, what to fix, and whether they're different types
node hook.js --script script.md                           # a script's hook in all three layers: on screen, spoken, and what moves
node slop.js script.md                                    # what reads as AI-made: a script, a page, a video, or --text for any copy
node slop.js out.mp4                                      # ...a finished video, and a sheet of frames to look at
node realism.js prompt shots.md                           # filmed-looking prompts from a shots file, and what to fix before paying
node realism.js finish shot-1.mp4 --room                  # a generated clip: grain, a hand's sway, softer highlights, room tone
node realism.js avatar take-1.mp4                         # an avatar take: loops, a still body, and the mouth against the sound
node fit.js assets/a.jpg assets/b.jpg                     # how well each works behind words: sharpness, exposure, subject, calm room for captions
```

Every page's hook is on screen from the first frame, which is also the
default cover, and `--check` fails a page whose first frame has no text or
whose text leaves before it can be read. Hook variants (`data-variant`)
render several versions of one video to test, and `--cover` writes the
cover frame, checked against the 3:4 crop the profile grids show.
`brand.js` applies the Visual Identity saved in `brand-voice.md` (colors,
a display font, and an end card with the logo and handle that lands on the
beat, with the music's last hit), the visual counterpart of the Sonic
Identity.

Where something on the page moves fast, its frames get real motion blur,
drawn the way a camera's shutter would catch it, so a whip or a slammed
word doesn't strobe. It's on by default, except in the 3D and pixel-art
styles; `--no-blur` turns it off.

Every render lints its layout as it goes: text outside the area the
platforms' buttons and captions leave clear, text spilling out of its box
or clipped, and text running into other text or a card all get reported
with the time they happen. `--check` also measures each text's contrast
against the actual picture behind it, and catches flashing (more than three
a second) and constant shaking. That's what catches rewritten copy that runs
long. `check.js` runs the same lint over every template (or the pages you
name), checks every sound cue, the music settings, the fonts, and the
loudness, and writes a report with a contact sheet per page to look over.

Fonts (Inter, and TikTok Sans for everyday posts) and color emoji come from
Google Fonts. The renderer fetches and caches them itself, so after the
first run it works offline, and behind proxies the browser doesn't trust.

### Backgrounds

Every scene in a template has an empty background slot already timed to
it. Put a photo or clip in it and it fills the frame, with:
- a slow zoom or pan
- a crossfade to the next scene
- a scrim that keeps text readable (bright images get darkened
  automatically)
- one shared color grade, so mixed sources look like one set

`blur` softens a busy image, and `tint` washes it in your accent color.
An empty slot shows the template's own ground instead: a flat color with
one big cropped shape, wiping in on the cut.

Where backgrounds come from:
- **Stock photos and video clips:** `scripts/video/media.js` searches
  Pexels, Pixabay, and Openverse for vertical media. It downloads into the
  page's `assets/` folder and writes `CREDITS.md`, with each file's license
  and the exact credit line to put in your caption when one is required
  (Pexels and CC BY photos need one). Openverse results are limited to
  licenses that allow commercial use and modification.
- **AI-generated images:** made with a connected image tool (Figma Weave
  once your Figma account is linked, or Higgsfield). The skill quotes the
  cost and waits for your yes before every image. If an AI image looks
  photorealistic, switch on the platform's AI-content label when posting;
  TikTok, YouTube, and Instagram all ask for it.

Stock and AI images set the scene only. They never stand in for your
customers, team, product, or results; those are always your own real
photos and screenshots.

### Sound

Every video gets music composed for it in your project's **sonic
identity**: one style, tempo, key, energy, and signature hook. It's saved
in `references/brand-voice.md` and used for every video, so your sound
becomes recognizable the way a jingle does.

Six styles are played on **recorded instruments**: `percussion` (stomps,
claps, sticks), `jazz` (an upright bass, a ride cymbal, finger snaps),
`soul` (an electric bass, a tight kit, a piano), `piano`, `strings`, and
`mallets` (marimba, plucked strings). Every note is a real recording in
several takes, so the same one never plays twice running, and they're all
public domain (CC0): nothing to license or credit. Twelve more are
synthesized, for when the genre is electronic to begin with: `pop`,
`house`, `hiphop`, `acoustic`, `cinematic`, `tech`, `lofi`, `calm`, three
for very online Gen Z and Gen Alpha feeds, `phonk`, `jersey` (jersey
club), and `funk` (Brazilian funk), and `chiptune`, an old game console's
sound, for pixel art.
The first time you render, the skill proposes two identities that fit your
audience and plays you a short preview of each.
[`references/sound-guide.md`](../references/sound-guide.md) explains the
styles and how they map to audiences, and has a library of hooks.

How a video's soundtrack is put together:
- **Written to the picture:** the recorded styles take the tempo that lands
  your cuts on a beat, build under the hook, hold their breath, and come in
  as it ends. Every template's cuts, pops, and stamps are on that beat to
  start with, and `onbeat.py` puts them back on it once you've changed the
  scenes. The music can thin out under one line or stop dead for the one that
  matters (`[quiet]` or `[hush]` on a script's line or a montage's shot),
  and hit with a word or a cut you mark (`data-accent`).
- **The hook:** your signature melody comes in once the beat has dropped,
  with chords chosen to fit it.
- **The ending:** a **sonic logo**, the hook's first notes, leads into the
  music's last hit, which lands on your end card and rings out.
- **Sound effects:** 34 of the 44 are recordings (mouse and keys, paper and
  cloth, air, wood, bells, drums), placed the way a sound editor places
  them: a click lands on its click, a riser ends on the reveal, and a whoosh
  is loudest where the thing on screen moves fastest and crosses the
  speakers with it. Everyday posts also get the meme cues (a record
  scratch, an air horn, a rimshot, a sad trombone, a drumroll, a buzzer) and
  pixel art the 8-bit ones.
- **The mix:** each effect is set just loud enough to be heard over the
  music at that moment, everything steps back under a voice, and the result
  lands at −14 LUFS with no peak over −1 dBTP, with its hits still standing
  up from the rest.
- **No licensing:** nothing in it needs a license or a credit, and it works
  when posting through an API, where in-app trending sounds can't be added.
- **Your own track instead:** add `data-music-src="assets/track.mp3"`.
  The renderer trims it, fades it, and dips it under the sound effects.
  `beats.js` finds the track's tempo, beats, bars, and its biggest lift
  (a drop or chorus), so the skill can start the track where the lift
  lands on your hook and cut scenes on the beat. It says how confident it
  is; on music without a steady beat, scenes follow the voice instead.
  `sound-guide.md` lists where to get licensed tracks; never use a
  popular song without a license.
- **Longer videos:** a recorded style holds up for about 100 seconds, a
  synthesized one for about 45. For anything longer use your own track. The
  renderer warns when a long video doesn't.
- **A voiceover:** record each line of the script on your phone, put the
  files in `assets/`, and add `data-voice="assets/voice-1.m4a"` to the
  element each line belongs to (or `<body data-voice-src>` for one
  continuous take). The renderer trims the silence before each line, cleans
  up a boomy or dull recording, evens out their levels, and lowers the music
  and effects under your voice.
- **A free generated voice instead:** `voice.js` reads the script with
  Kokoro, an open-source voice model (Apache-2.0) that runs on your own
  machine, so there's no account, API key, or cost. It writes one WAV per
  line in any of 28 stock voices. Install it once with `npm install
  kokoro-js`; the first run downloads the model (about 90 MB) and then
  works offline. If a platform asks whether a video uses AI-generated
  audio, say yes.
- **Your own voice, cloned, also free:** install
  [Voicebox](https://github.com/jamiepine/voicebox), a free open-source
  (MIT) desktop app that runs open voice models on your own machine, keep
  it open, and give Claude one recording of you talking for 10 to 20
  seconds. `voice.js --clone "Maya" --sample me.m4a --my-voice` makes the
  voice, and `voice: voicebox:Maya` in a script (or "use my voice") reads
  every line in it, in any of the 23 languages its models speak. No
  account, no key, no cost, and the recording stays on your computer.
  It needs Claude Code running on the same computer as the app, so not a
  cloud session. Clone only your own voice, or the voice of someone who
  agreed.
- **Or a new voice from a description:** no recording needed. Ask for "a
  warm, low, unhurried voice for the brand" and Claude writes the
  description and makes it in Voicebox (`voice.js --design "Juno"
  --describe "..."`), sends you a sample, and keeps the one you pick as
  your brand's voice. It belongs to nobody, so there's no one to ask.
- **Captions synced to the voice:** most people watch muted. A line in
  `<div class="say auto" data-voice="...">` is shown word by word in short
  chunks, the word being said highlighted, timed to the clip by
  `captions.js` with no service involved (about 50 ms from the true word
  starts on average, checked against synthesized speech). The render also
  writes an `.srt` caption file. `--whisper` uses Whisper's word timing
  instead, if `kokoro-js` is installed.
- **A narrated video in one step:** `compose.js` takes a script of numbered
  lines (each with an optional `[bg: search query]`), voices it or uses
  your takes, fetches a background per line, times every scene to its line
  with cuts on the beat, and writes the page with the hook on screen from
  the first frame.

### The look: style, color, pictures, and type

Before the edit comes the look: one coherent visual system for the whole
video, chosen for its job rather than for what's trending. `goal:` picks one
(`teach`, `trust`, `entertain`, `story`, `sell`, `suspense`, `inspire`,
`review`, `comedy`, `music`), or `look:` names it:

| `look:` | Feels like |
|---|---|
| `social` | Social-native short-form: big captions, punch-ins, one bold accent |
| `minimal`, `corporate` | A neutral base and one accent; captions on a clean panel |
| `explainer` | Educational: crisp, a step at a time, words building as they're said |
| `documentary` | Credible: natural color, clean cuts, sources on screen |
| `cinematic`, `luxury` | A brand film, or premium: serif titles, a deliberate grade, grain, a vignette |
| `editorial` | Magazine: a big serif headline, slides and wipes on the turns |
| `tech` | Futuristic: dark, a cyan accent, a faint grid, glitches only on the turns |
| `retro` | VHS: faded color, scanlines, a terminal headline |
| `suspense` | Dark, slow, held frames, no flashes |
| `cozy`, `handmade` | Lo-fi and calm, or tactile with a paper texture and handwriting |
| `playful` | Comedy: bright and punchy |

Each sets the headline font, the captions, the color grade, a texture, and
how much moves (`motion: low`, `medium`, or `high`; low is the calm option
for serious videos and motion-sensitive viewers). Your Visual Identity always
wins over it: add `Headline font:`, `Caution:`, and `Positive:` to it for a
second font and color roles.

The pictures get as much care:
- `[card: 9 days late]` shows a line's key phrase as a text card instead of a
  picture, and `[source: ...]` puts a source on screen under any number.
- `*key*` words light up in your accent; `~wrong~` words are struck through in
  your caution color, so meaning never rests on color alone.
- Stock is picked for calm room behind the words: three candidates per
  picture, the best kept (`fit.js`), and `compose.js` warns about any picture
  that's soft, dark, subject-less, or busy where the captions go.
  `[bg: assets/photo.jpg focus=30%,40%]` keeps your subject in frame however
  it's cropped.
- A long line changes picture where its idea turns (at a comma, an "and" or
  "but"), not on a timer.
- `--check` measures every caption's contrast against the real picture behind
  it, fails more than three flashes a second, and notes constant shaking.

[`references/visual-design.md`](../references/visual-design.md) is the full
guide: the one-page visual recipe, color directions by mood, the picture
hierarchy and a five-question test, shot types and how to get each, type,
motion, pacing, and 30 common styles mapped to settings.

### How it's cut: editing styles

A narrated video isn't only scenes in a row: how it's cut is most of what
makes it feel like a creator's video or an ad. One word in the script sets
the edit:

| `edit:` | Looks like | What it does |
|---|---|---|
| `ugc` | A creator's own edit | Hard cuts and punch-ins on the beat, a fast zoom on the hook, the camera punching in on each keyword, a new picture every few seconds, bouncing captions |
| `kinetic` | Typography-led, for apps and SaaS | Slides, iris masks, and wipes; the hook's words swelling in turn; captions building word by word as they're said |
| `fast` | High energy | Micro-cuts, whip pans, glitches, spins, and flashes on the beat, a burst of quick cuts in the hook, a riser into the drop |
| `cinematic` | A brand film | Blur dissolves, light leaks, a film burn, grain, a vignette, a warm grade, the voice leading each cut (J-cuts) |
| `meme` | Comedic timing | Hard cuts and exaggerated punch-ins that shake on the keywords |
| `clean` | Plain | Crossfades and slow zooms |

Without one, it picks from your sound (a driving identity such as
percussion or house gets `fast`, a quiet one such as piano, strings, or jazz
gets `cinematic`, the rest `ugc`) and says which. Mark the words that sell each line with asterisks (`lose *money* on
every late invoice`): they stay lit, pop bigger, and the camera punches in
on them. `hook-fx:` sets the visual hook, what moves in the first half
second (`zoom`, `shake`, `glitch`, `flash`, `bounce`, or `montage`),
`hook-audio: silence` lets your first line be heard alone before the music
lands on the cut, `[hush]` on a line stops the music dead while it's said
(`[quiet]` thins it out), `[sfx: ping]` plays a sound with it, and
`[cut: glitch]` sets how that one comes in. Your filmed takes get
the same treatment from `cut.js`: every jump cut changes the framing, the
keywords punch in, and `--broll` cuts away to your screen recording while
you keep talking.

### Graphics over the picture

Any video made here can have graphics over it: your filmed take, a
narrated video, or a montage of your clips or photos. Ask in plain words
("put my name up when I start talking", "point at the new button when I
say it", "slam the price on screen", "make it look like a HUD"), and Claude
writes each one as a line:

| You get | For example |
|---|---|
| A lower third: your name and title near the bottom, as a bar, a box, a line, or a tech panel | `lower "Maya Lopez" "Founder, Juniper" @0.5` |
| A callout: an arrow drawn in, a ring around something, a box around a region, a marker swipe, a spotlight, or a pin with a label | `arrow 62%,40% "the new button" @button` |
| Kinetic type: big words that slam, pop, rise, wave, stretch, glitch, type themselves in, or a number counting up | `text "10x *faster*" @faster anim=slam` |
| Motion graphics: an icon drawn on a badge (or any emoji), a burst, rings, speed lines, dots, confetti | `icon check 78%,30% @done` |
| HUD elements: a targeting reticle that locks on, a frame with a blinking REC, a data panel whose numbers count up, a scan line | `hud lock 50%,32% "TARGET ACQUIRED"` |
| Infographics: a dimension line whose number counts up, a price ticking from one value to another, facts popping in as chips, a checklist ticking item by item | `measure 12%,47% 54%,47% "88″ wide"`, `ticker "$1,599" "$1,679"` |
| UI moments: a cursor gliding in and tapping a button, a notification sliding down, a verdict stamped on | `cursor 30%,40%`, `notify "New quote request"`, `stamp "✓ Fits"` |

`@button` brings a graphic in as that word is said, so it lands on your
speech; `@2.5` is seconds. `62%,40%` is where in the frame: Claude looks at
a frame first to find what to point at, then checks the result. On a
filmed take each one is a `--gfx` to `cut.js`; in a narrated video or a
montage it's `[gfx: ...]` on the line or shot. Graphics are drawn in your
brand's accent (or `color=`), stay clear of the hook and the captions, and
the layout check flags any label that runs into other text. Two graphic
transitions go with them: `bars` (slanted bands in your colors sweep across
the cut) and `blocks` (tiles pop in and out). A graphic stays where it's
put, so on a clip where the subject moves, keep it short or point at what
holds still; tracking a moving subject isn't built.
[`references/editing-techniques.md`](../references/editing-techniques.md),
"Graphics", has every kind and option.

### A widescreen video, vertical

Got a 16:9 video, such as a product demo, a screen recording, or your
site's explainer? `card.js` makes it a vertical short without cropping its
picture away: it plays as a card in the middle of the frame, cut into
beats that each zoom into the part that matters (sharp, from the
full-resolution original), with each line set big above it in your font,
graphics over it (a cursor tapping the button, a price ticking, a verdict
stamped on), a background drifting in your colors, a progress bar under
your brand's chip, and an end card with your logo, tagline, and call to
action. Its own voice and music play throughout, and a silent screen
recording gets your brand's music. Hand Claude the file (or your site's
address, if the video is on your own site) and say what the short is for.

[`references/editing-techniques.md`](../references/editing-techniques.md)
lists every editing technique you might ask for by name (a whip pan, a
J-cut, a speed ramp, a light leak, kinetic typography) with the setting
that makes it, and says plainly which ones the renderer can't do.
[`references/hooks.md`](../references/hooks.md) covers the hook: fifteen
types, its three layers (on screen, spoken, and visual), and `hook.js`,
which checks hooks before anything renders.

### Templates by video type

`short-form-video` picks a type from
[`references/video-types.md`](../references/video-types.md), a catalog of 25
marketing video types with the beats for each, how it gets made, and what
background and sound suit it. It then starts from the matching template
in `scripts/video/templates/`:

| Template | Length | For | Default sound |
|---|---|---|---|
| `promo.html` | 24s | Ads, brand profile, explainer, educational lists (it's a promo for this plugin) | percussion |
| `how-to.html` | 20s | Tutorials, and product demos told as steps on a phone screen | mallets |
| `testimonial.html` | 20s | Customer testimonials, case studies with counted-up results, interview pull-quotes | piano |
| `faq.html` | 18s | FAQ replies to a comment, myth vs fact | mallets |
| `announcement.html` | 18s | Launches, plus event, webinar, and live-stream promos | strings |
| `team.html` | 18s | Meet the team, the people side of a company profile | soul |
| `ad-*-wide.html`, `ad-*-tall.html` | 6s, 15s, 25s | Ads told in pictures, each in 16:9 and 9:16: [six of them, below](#ads-in-169-and-916) | percussion, strings, mallets, jazz |
| `youtube.html` | 50s | A YouTube video, 16:9: a cold open on the result, chapters, an end screen with places for two videos and Subscribe, each scene a drawn picture | mallets |
| `youtube-tall.html` | 44s | The same video for Shorts, 9:16: no end screen, since Shorts have none, and it ends where it starts, so it loops | mallets |
| `narrated.html` | per script | A voiceover over one background per line, with captions synced to the voice: explainers, tips, text-led brand stories (built by `compose.js`) | the identity, energy −1 |
| `3d.html` | per script | The same, over 3D scenes in the brand's colors: explainers, launches, a product reveal with your screenshot (`compose.js`, `style: 3d`) | the identity, energy −1 |
| `pixel.html` | per script | The same, over pixel-art game scenes with a dialog box for captions: playful explainers, tips, brand stories (`compose.js`, `style: pixel`) | `chiptune` |
| `montage.html` | per script | A client's own clips or photos (a home, a product, a shop, an event), each clip at its best moment and each photo moving, cut on the beat, with labels, a clip's own sound or a voiceover, price and specs, and a contact end card (built by `montage.js`, for `clip-montage` and `montage-video`) | the client's identity |

The skill swaps each template's default sound for your sonic identity.

### Ads, in 16:9 and 9:16

Six ads, each laid out twice: `ad-NAME-wide.html` for YouTube, a website, or a
TV, and `ad-NAME-tall.html` for Shorts, TikTok, and Reels. The tall one has
its own framing, not a crop of the wide one.

![The six ad templates, each in 16:9 and 9:16](gallery/ads.jpg)

| Template | Length | What happens |
|---|---|---|
| `ad-proof` | 6s | A travel mug is tipped over a worried laptop, three times. Nothing comes out |
| `ad-app` | 15s | One tap on a phone, into the screen as a grey photo turns to sunset, and back out to a wall of them |
| `ad-range` | 15s | Five plants with their prices, then a small joke for each: left in the dark, met by a balloon, pushed by a cat |
| `ad-versus` | 25s | An e-bike against the drive to work: rush hour, rain (it loses that one), and what each costs, in coins |
| `ad-results` | 25s | A drawing course: the same cat drawn on day 1, on day 10, and on day 30, with the lesson beside it |
| `ad-delivery` | 25s | One parcel through the night, by claw, van, plane, and bike, with a clock running, to the door it started at |

All six have your logo and name on screen from the first frame, no more than a
few words over any picture, and a last card with one line and one button. The
logo and the product are drawn once near the top of the page, so you swap each
in one place. The brands and prices in them are made up; the skill replaces
them with yours, and shows only tests, prices, and results that are real.
[`references/video-ads.md`](../references/video-ads.md) says which to pick and
how long an ad can be in each place.

**What they're modeled on.** Fifteen videos from brands' own TikTok pages,
timed cut by cut. These are the ones with over a million plays, by TikTok's own
count in December 2026 (a count can include plays the brand paid for):

| Ad | Plays | Length | What it does |
|---|---|---|---|
| [Red Bull, one pro against 70 runners](https://www.tiktok.com/@redbull/video/7584761154879245590) | 52.6M | 49s, 11 cuts | A count on screen all the way through |
| [Sephora, a day in the store](https://www.tiktok.com/@sephora/video/7700954458234113294) | 20.0M | 54s, 22 cuts | A story with the name on everything in it |
| [Nothing, headphones put to an absurd test](https://www.tiktok.com/@nothing/video/7709112726123220226) | 19.5M | 45s, 10 cuts | No words at all |
| [Nothing, one plug, again and again](https://www.tiktok.com/@nothing/video/7546600788949404951) | 9.1M | 31s, 3 cuts | One test, repeated, the phone filling the first frame |
| [Target, last-minute gifts](https://www.tiktok.com/@target/video/7722180183331065102) | 8.8M | 30s, 12 cuts | Four things picked, prices said, all wrapped at the end |
| [DoorDash, chicken](https://www.tiktok.com/@doordash/video/7637317086674521374) | 7.9M | 9s, 6 cuts | Things pop up on the beat, then the food fills the frame |
| [Canva, let him cook](https://www.tiktok.com/@canva/video/7717676169948450068) | 5.7M | 11s, no cuts | One slow move from a room to the phone in it |
| [Canva, a perfume](https://www.tiktok.com/@canva/video/7717675031559441685) | 5.4M | 30s, 25 cuts | The tool's screen cut against the real thing |
| [Target, care packages](https://www.tiktok.com/@target/video/7721805129376140557) | 4.0M | 30s, 16 cuts | A new picture every two seconds |
| [Samsung, 100x zoom](https://www.tiktok.com/@samsungus/video/7688384724808584479) | 2.4M | 15s, 7 cuts | Phone, feature filling the frame, phone, a wall of pictures, the name |
| [Aldi, a price match as a boxing match](https://www.tiktok.com/@aldiuk/video/7717955599425752342) | 1.6M | 50s, 23 cuts | A comparison, staged as a fight |
| [Aldi, under £5](https://www.tiktok.com/@aldiuk/video/7724685006269877543) | 1.6M | 10s, no cuts | Everything on sale in one shot |
| [DoorDash, the forgotten gifts](https://www.tiktok.com/@doordash/video/7720715274135129375) | 1.1M | 64s, 38 cuts | A small story, with the red bags all through the second half |

What nearly all of them share: the product in the first frame, one idea for the whole ad,
words only over a picture, and an ending on the product and its name. Only how
they're built was copied, none of the footage, music, words, or characters.

### Templates for everyday posts

Most of a feed isn't ads. It's the memeable, comment-driven posts in
between: POVs, tier lists, text-message skits, storytimes. There are 22
templates for the formats that have lasted, each 10–18 seconds, written in
TikTok's own caption style (TikTok Sans, boxed captions, stickers, and
stamps):

| Group | Templates |
|---|---|
| Meme captions | `pov`, `nobody-me` (nobody: / me:), `expectation-reality`, `tell-me-without`, `makes-sense` (things that just make sense), `starter-pack` |
| Comment bait | `tier-list`, `this-or-that`, `hot-take` (with a poll), `flags` (green / red), `quiz` (guess it in 3 seconds), `rating` |
| UI skits | `text-chat`, `notifications` (a lock screen filling up), `post-card` (likes and replies), `loading` (a stalled bar and an error) |
| Story & everyday | `storytime` (word-by-word captions), `countdown` (top 5), `day-in-life`, `reveal` (wait for it), `before-after` (a wipe), `slideshow` (also a photo carousel) |

[`references/fyp-formats.md`](../references/fyp-formats.md) covers each one:
why it gets engagement, its beats, the sound, a line of copy at a playful
and a professional tone, and when not to use it. It also covers planning a
week of them: about 70% evergreen formats, 20% trends, and 10%
experiments, with no format repeated within a week. `content-calendar`
follows that rotation. The copy follows your brand voice: lowercase,
slang, and emoji only if `brand-voice.md` allows them.

Skits are always fiction: generic roles ("client", "a friend") with emoji
avatars, never a real person's name, post, or messages, never a real
app's look, and never a reply praising the product. There are no
copyrighted meme images, and the jokes are about situations and habits,
never about groups of people. Trending sounds are added in the app when
you post.
Types that need real footage (behind the scenes, vlogs, UGC, on-camera
testimonials) get a phone shot list and edit notes instead; the renderer
doesn't fake real people or events. The testimonial and team templates
ship with bracketed placeholders, which the skill replaces only with real,
permissioned material from you.

### 3D and pixel-art animation

Two templates draw their own frames instead of showing photos: `3d.html`
with WebGL (three.js) and `pixel.html` on a canvas. The 3D one stars your
brand's **mascot**: a robot in your colors that walks, waves, points at
your product, holds up your phone or laptop screen, cheers under confetti,
and lip-syncs to the voiceover, so a video without footage still has a
character to watch instead of floating text. Both are narrated like
`narrated.html`: a voiceover line by line, word-by-word captions synced to
the voice, the hook on screen from the first frame. The text stays on top
as ordinary page text, so the QA pass, sound cues, and captions work the
same as on every other template.

Behind each line is a **shot**, from a small library in each template:

| Style | Shots | Sound |
|---|---|---|
| `3d` | `mascot` (the mascot in a living room, on a stage with an LED wall, on a city rooftop at dusk, in a park, or in front of your own photo, doing `do=wave`, `talk`, `point`, `present`, `cheer`, `think`, `shrug`, `sad`, `walk`, `dance`, `thumbs`, or `wow`, holding `prop=phone`, `laptop`, or `sign`, or presenting `prop=screen`, all with your screenshot), `desk` (the mascot typing at a monitor showing your screen at night, spinning round to wave, then the camera flies into the screen), `title` (big 3D letters of your word dropping onto the floor), `icons` (app tiles of your features or skills dropping into a grid, the mascot waving among them), `notes` (handwritten sticky notes floating in the dark), `button` (a cursor clicking your call to action, "☆ Star" to "★ Starred"), and the abstract ones: `shapes`, `hero` (a phone with your screenshot), `cards`, `chart` (your real numbers), `coin` (your logo), `rings`, `globe` | Your sonic identity |
| `pixel` | `walk` (a robot walking through a scrolling landscape, by day, sunset, or night), `boss` (the robot beating a slime: the problem, defeated), `coins` (a chest bursting with coins), `levelup` (a burst of light), `city` (a night city), `space` (a rocket through the stars), `photo` (your image, pixelated) | `chiptune`, in your identity's key and hook |

Both take their colors from your Visual Identity: the 3D mascot and its
scenes wear your accent color, and so does the pixel robot. Both robots
are original characters; nothing is borrowed from a real game or studio.
The mascot's mouth takes the shape of each sound in the captions, which are
timed to the voice, so it lip-syncs to a generated voice or your own
recording. Its eyes glance away and back, and its hands and weight follow
its body a moment late.

The quickest way to make one is a script with a style:

```
---
title: late invoices
style: 3d                        # or pixel
hook: you're losing money on every late invoice
cta: one money habit a week
---
1. Most freelancers lose money on invoices they send late. [shot: mascot do=sad]
2. I built a tool for it at 2 a.m. [shot: desk src=assets/app.png]
3. One tap and the invoice is out. [shot: mascot do=point prop=screen src=assets/app.png]
4. Paid. [shot: title text="Paid"]
5. Follow for one money habit a week. [shot: mascot do=cheer]
```

`compose.js` voices it, gives every line a shot (the ones named, the rest
in turn: with `style: 3d` the mascot waves, talks, points, and cheers),
times everything to the voice, and writes the page.
`[shot: mascot do=talk prop=laptop src=assets/app.png]`,
`[shot: cards items="Plan,Film,Post"]`, `[shot: chart values=12,30,85]`,
and `[shot: walk time=night]` set a shot's details. Each template's
comment lists every shot and what it takes.

- **Your material only:** a screenshot on the mascot's phone, laptop,
  monitor, or screen, a logo on the coin or sign, numbers on the chart, and
  a pixelated photo must be the real ones. Without them, the screens show
  a generic interface and the chart a plain rising icon, never made-up
  data. The mascot is your brand's character, never a stand-in for a
  customer or a team member.
- **Render time:** pixel art renders as fast as any template. 3D is
  fastest on a computer with a graphics card; without one (most cloud
  machines) it's drawn in software: the mascot's scenes take about half a
  second a frame per core, so a 20-second video takes a few minutes on a
  4-core machine. `--draft` checks the motion in a fraction of that.
- **Your own character:** if your mascot or avatar exists as a rigged
  3D model, it stars instead of the robot: one `.glb` file (from Blender,
  Ready Player Me, or VRoid), a VRoid `.vrm`, or Mixamo's `.fbx` as it
  downloads. Put it in `assets/`,
  and add `character: assets/your-character.glb` to the script (or a
  `Character:` line to your Visual Identity, for every 3D video). It does
  every action and holds every prop the robot does: its own animation
  clips play when their names match (`Wave`, `Walking`, `Dance`,
  `ThumbsUp`, `Idle`), and otherwise its skeleton is posed like the
  robot's. It lip-syncs through its blend shapes, one per sound when the
  model has them (Oculus, ARKit, or VRoid names), or its jaw bone, and its
  eyes and fingers move too. No 3D model yet? Upload a character to
  [Mixamo](https://www.mixamo.com) (free) and it comes back rigged, with
  animations to pick from; download it as FBX ("With Skin") and use the
  file as it is, named after its move (`Waving.fbx`) so it plays for that
  action.
- **Other styles** (cartoon characters, anime, claymation, or your own
  mascot when it's only a drawing): those need a video model,
  through a connected tool such as Higgsfield or Figma Weave (see the
  start of this guide), with the style in the prompt. That spends the
  tool's credits.
- **A realistic talking avatar** (a lifelike presenter from HeyGen, Synthesia,
  D-ID, or Hedra, through a connected tool and its credits) comes back as a
  clip: `realism.js avatar` checks it and `cut.js` treats it like your own
  filmed take, with captions, the bold look, and music
  ([more](#realistic-shots-and-avatars)). It gets the platform's AI label
  when posted.

### Landscape for YouTube, Reddit, and LinkedIn

Every narrated video can also come out 16:9 (1920x1080): add
`format: landscape` to the script, or compose a second cut of the same
script with `node compose.js script.md --format landscape --out
<name>-landscape.html`. The captions sit low and centered, and the 3D
scenes open out to the wide frame: more of the room, the stage, the city,
or the park, and the mascot framed closer. The plugin's own explainer is
made this way, once vertical and once landscape, from one script.

### The launch film (no voiceover)

A teaser nobody speaks in, told in pictures: a 3D scene that carries the
story in one take, close-ups of your real product, and a few words, on the
beat. The [`launch-film`](../skills/launch-film/SKILL.md) skill writes a
shot list with you, and `film.js` turns it into a film:

```
---
title: Tidewater
format: landscape
music: percussion
bpm: 112.5
---
1. [3d: run ask="write this week's posts" src=assets/post.jpg,assets/email.jpg,assets/ad.jpg]
2. [screen: assets/calendar.png focus=30,30 zoom=1.6 tilt=8,-16,3] [4] [hit]
3. [screen: assets/calendar.png focus=48,42 zoom=2.6] [click: 52,40 @1] [3]
4. The newsletter. [screen: assets/editor.mp4 zoom=1.3] [5] [hit]
5. Nothing posts | until you say yes. [4] [small] [hush]
6. Your marketing, asked for. [end] [accent] [9] [hit: big] [url: tidewater.example]
```

```
node film.js state/videos/launch.md --list                # each shot's time, framing, and an editor's notes
node film.js state/videos/launch.md                       # the page, with its layout checked
node film.js state/videos/launch.md --format portrait     # the same film, framed for a phone
node render.js state/videos/launch.html launch.mp4 --part 8.5-12   # only that stretch, to work on one cut
node render.js state/videos/launch.html launch.mp4 --handoff       # and the cut list and sound for an editor
```

- **A whole story with no words** (`[3d: run ...]`). Jobs pile up. Your line
  gets typed. The cursor jumps out of the screen as a ball, and the camera
  follows it through the pile and into a machine, which turns out your own
  pictures. They fill the week, nothing moves until someone presses the
  button, and a field of phones lights up. It's drawn in your accent color,
  cues its own sound, and frames itself again for a phone. `stops=` picks the
  parts you want, and `count=` how many things come out.
- **Any other 3D scene** the same way: `[3d: hero src=assets/app.png]`.
- **Lengths are in beats,** so every cut lands on the music, and the tempo
  is nudged to one whose beats fall exactly on frames.
- **Words sit on their picture.** `The newsletter. [screen: ...]` puts the
  name in the corner of the shot. A line on its own is set as big as it
  fits, breaks where its words can be biggest, and is framed differently from
  the shot before it.
- **Your product up close:** a screenshot, a screen recording, or an HTML
  page, framed on the part that matters, tilted, with a slow camera move, a
  highlighter, or a pointer that clicks.
- **The music is written to the cut.** It hits every word before the drop,
  comes in when the thing starts working, stops dead for `[hush]`, and lands its
  last hit where the end card appears.
- **`--list` gives an editor's notes:** how much of the film is pictures
  and how much is words, too many words (more than a third of it, or three
  cards of them running), a line up too briefly to read,
  every shot the same length, two framings too alike, nothing that goes
  quiet, no ask.
- **Fast moves blur** the way a camera's do, on every video, not only
  these (`--no-blur` turns it off).
- **`--handoff`** hands the film to an editing program: `out.edl` (every
  cut, for Premiere, Resolve, or Avid), `out-timeline.json` (every cut,
  hit, and effect), and the music, effects, and voice as separate WAVs.

The plugin's own [launch film](../media/explainer/v6/) is made this way,
wide and vertical, from [one shot list](../media/explainer/v6/shots.md).
Every tag is explained at the top of `scripts/video/film.js`. For a video
someone narrates, use the product demo, next.

### A YouTube video

Send a script with `format: youtube` and it comes out 1920x1080 with what a
YouTube video has around it:

```
---
title: A month of posts in an hour
format: youtube
thumbnail: assets/calendar.png | *One* hour
cta: The same thing for email
end-screen: 10
---
1. This is a month of posts, and it took an hour. [chapter: The result] [bg: assets/calendar.mp4]
2. Start by getting every idea out of your head. [chapter: Collect] [bg: sticky notes on a wall]
3. Then sort them into three piles. [chapter: Sort] [bg: assets/sorting.mp4]
4. Give each one a day. [chapter: Schedule] [bg: assets/dragging.mp4]
5. That's it. Next, the same thing for email. [bg: assets/calendar.mp4]
```

- **The pictures carry it.** The subtitles are small, and nothing else the
  voice says is written on screen.
- **Chapters:** each name shows in the corner for a few seconds as it starts,
  and the list to paste into the description is written next to the page as
  `<page>.chapters.txt`. YouTube wants three or more, the first at 0:00, each
  at least 10 seconds long, and `compose.js` says when yours won't count.
- **An end screen** plays under the last line for 5 to 20 seconds, with places
  for two videos and the Subscribe button. You add those in YouTube Studio
  when you upload; a video file can't carry them.
- **A thumbnail** (1280x720): one picture and up to four words, big enough for a
  phone, with the corner where YouTube shows the length left clear.
  `thumbnail.js` makes more to choose from.

No script yet? `youtube.html` is a 50-second page to fill in, its scenes
drawn instead of photographed, and `youtube-tall.html` is the same video for
Shorts. How to plan one:
[`references/youtube.md`](../references/youtube.md).

### The product demo (a launch video's look)

The launch videos that get shared don't have a presenter in front of a
backdrop. They show the product working: the camera drifts into a dark
room and pushes into the monitor, the screen becomes the frame, a
terminal types the install command, the app does the job, and the camera
glides from one screen to the next without a cut, with small subtitles at
the bottom. Make one with `style: 3d`, `captions: subtitle`, and the
screen shots:

```
---
title: the launch
style: 3d
captions: subtitle
format: landscape
---
1. I built a plugin that does my marketing. [shot: desk mascot=no]
2. Two commands install it. [shot: terminal lines="$ claude plugin install you@you|✔ Successfully installed plugin: you@you"]
3. Ask it for a battlecard. [shot: agent ask="Research Acme" steps="Web Search(acme pricing)|⎿ Did 1 search in 2s" done="Battlecard ready." doc="# Acme brief|## Bottom line|## Sources"]
4. It made every one of these. [shot: wall items="assets/a.jpg,assets/b.jpg" labels="promo,quiz"]
5. What should it make next? [shot: comments text="What should it make next?" ask="a podcast clip maker"]
```

- `terminal` types `$ ` lines and prints the rest as their output; copy
  what your commands really print.
- `agent` is an AI agent's session: the request typed, the tool calls
  streaming in, and the document it wrote sliding in beside it.
- `wall` floats the real things you made past the camera; `player` plays
  your real video in a window (a clip of this same video's opening makes
  the "this video made itself" ending).
- Screens render several frames a second, much faster than the mascot.
- The plugin's own [narrated launch video](../media/explainer/v4/) is made
  this way.

### Copy a video you like

Send a video whose editing you like and say "make ours like this one".
The skill runs `reference.js` on it first:

```
node reference.js their-launch.mp4
```

It finds every cut and every transition, how long scenes hold and where
the quick montage bursts are, whether it's one moving camera or cut after
cut, how dark it is and its main colors, and how its sound is built: the
tempo, whether it cuts on the beat, where the music stops dead or thins out,
and how it ends. It writes a sheet with one labeled frame per scene, so
Claude can read the captions and framing too. Then it writes a plan to
match: the renderer's own settings for a narrated video, and for one nobody
speaks in, the same rhythm as a shot list for a launch film, shot for shot,
with blanks for your own words and screens. It copies how the video is
edited, never what's in it: none of its footage, music, characters, or
words.

### The bold look (a cover that stops the scroll)

The big creator ads open on a face, a product, and a few huge words:
`I BUILT AN AI THAT MAKES VIRAL VIDEO ADS`, white capitals boxed in
black, the selling words in yellow, a series tag in the corner. Add
`captions: bold` to any script for that look:

```
---
title: week 2
captions: bold
hook: I built an *AI* that makes *viral* video ads
series: week 2
brand: Your Name
---
1. I built an *AI* that makes *viral* video ads. [bg: assets/me-laptop.jpg screen=assets/app.png at=412,700,980,690,990,1100,405,1120]
2. ...
```

- A short line's whole caption is on screen at once, a longer one a few
  words at a time, each word popping as it's said, and the first line
  shows whole from frame 0, so the first frame is the cover. `*Words*` in
  asterisks stay yellow (they aren't spoken).
- `series:` and `brand:` put a tag in each top corner.
- `screen=` and `at=` put your screenshot on the laptop or phone in your
  own photo, from the screen's four corners in the photo's pixels
  (clockwise from the top left). Any photo of you holding the device
  works; the screen's content gets replaced.
- No photo of you? The mascot holds your product instead:
  `[shot: mascot do=talk prop=laptop src=assets/app.png]` with
  `style: 3d`.
- A filmed take gets the same look with `cut.js ... --bold`.

### A montage from your clips (the default)

The `clip-montage` skill edits the phone videos you or a client film (a
home or a room, a product, a shop or a restaurant, an event) into a
vertical montage, with your own music and voiceover if you have them.
It's free: everything renders locally, and nothing is generated. It's
the default for any montage. With only photos, it asks for a few clips
first and otherwise hands over to `montage-video` (below).

```
node montage.js inspect ~/Desktop/taco-night --slug taco-night
node montage.js frames state/videos/assets/taco-night-02.mp4 --every 1
node montage.js state/videos/2026-10-23-taco-night.md
```

- **inspect** copies every clip in with its picture and sound as they
  are and its metadata stripped (a phone's GPS location included), and
  prints each one's length, shape, and whether it has sound.
- **frames --every 1** lays out a frame every second with its time, and
  prints when the sound is loud, so the skill can pick each clip's best
  moment without playing it.
- **The script** gives each shot its stretch, `[from: 3.5] [to: 6.5]`,
  fitted to the beat. A long clip can give several shots. `[sound]` keeps
  a clip's own sound in sync (someone talking, the sizzle) with the music
  ducked under it (`[hush]` stops it altogether), and a `[say: ...]` on it
  captions the exact words.
  `[focus: 30%,50%]` keeps that point in frame when a landscape clip is
  cut to 9:16. A slow `push-in` on top of a clip works too.
- **Your music:** `music: assets/track.mp3` (its beat is read and the
  cuts land on it), the client's sound, or `none` to add a trending sound
  in the app.
- **Your voiceover:** `voiceover: assets/vo.m4a`, one recording (a voice
  memo is fine) under the whole video, with `voiceover-text:` (its words)
  for synced captions. The music ducks under it, and the shots stretch to
  cover it.
- **Long clips** render fast: only the stretch a shot plays is turned
  into frames, not the whole file.
- **Speed:** `[speed: 0.5]` plays a clip in slow motion, `[speed: 2]`
  fast, and `[ramp: 1.2:0.3,2.4:1]` ramps it (slow on the moment, then
  back to full speed); `[ramp: 1.5:0,2.3:1]` freezes a frame. Footage
  filmed at 60fps or more stays smooth in slow motion. A clip keeping its
  own sound plays at normal speed.
- **Transitions:** `transition:` (or `[transition: whip]` on one shot) is
  `fade`, `cut`, `punch`, `whip`, `slide`, `zoom`, `wipe`, `flash`,
  `glitch`, `spin`, `blur`, `mask`, `leak`, or `burn`.

### A montage from your photos (property and product)

The `montage-video` skill makes a vertical reel from a client's own photos
when there are no clips: a home for sale or rent, a single room, or a
product. `montage.js` does the work in two steps:

```
node montage.js inspect ~/Desktop/maple-photos --slug maple
node montage.js state/videos/2026-10-21-maple.md
```

- **inspect** copies every photo and clip into `state/videos/assets/`
  (`maple-01.jpg`, ...). Photos come out upright, sized for the frame,
  and with their metadata stripped, a phone photo's GPS location
  included. iPhone HEIC photos are converted when the machine has a
  converter. It prints each file's size, shape, and brightness, flags
  dark or low-resolution ones, and writes a numbered contact sheet and a
  starter script.
- **The script** lists one shot per line: the file, a label, and tags
  for the move (`pan-left`, `push-in focus=40%,55%`, ...), the fit
  (`contain` shows a whole photo, `card` sets a packshot on a soft
  backdrop), a voiceover line (`[say: ...]`), a hold, a transition, a
  "Virtually staged" badge, a callout, or a before/after wipe. The
  frontmatter sets the hook, a status sticker, the price, the specs, the
  CTA, the music (the client's sound, a genre, or a licensed track), the
  voice (none, a free local voice, or your recordings), and the pace or
  target length. Every option is listed at the top of
  `scripts/video/montage.js`.
- **The page** shows the photos bright, without the darkening other
  templates use behind text. Wide photos pan across the 9:16 frame so the
  whole room is seen.
- **3D moves:** with the depth model set up (`npm install
  @huggingface/transformers`, about 100 MB downloaded on first use),
  `depth.js` estimates how far each point of a photo is (Depth Anything V2
  Small, an open model that runs locally), and the page draws the photo
  from it with WebGL. Near things move more than far ones, so the camera
  seems to circle the room (`orbit`), move into it (`dolly-in`), or lift
  (`rise`) rather than slide over a flat picture. The moves stay small,
  since a photo shows one viewpoint: nothing behind the sofa or around a
  corner. A depth map from any other app works too (`[depth: file]`).
  Without the model, shots move flat. 3D shots render about three times
  slower on a machine without a graphics card. Every cut lands on the music's beat (a licensed
  track's beats are read with `beats.js`), or follows the voice. A shot is
  held longer when its label needs time to be read. It ends on an end
  card with the client's logo, handle, contact lines, and fine print.
  Render it like any page.
- **AI camera moves:** with a connected video model (Figma Weave's
  Seedance or Veo, or Higgsfield), each photo becomes a short clip where
  the camera really moves, orbiting or gliding into the room from new
  angles. Generating spends the user's credits on a paid plan (Weave runs
  video models only on paid Figma plans), so the skill offers it only
  when you say you have one, and quotes each run for your approval first.
  Filmed clips (`clip-montage`) give real camera moves for free. `montage.js frames <clip> --photo <photo>` puts the
  clip's frames beside the photo, so any clip that changed the room is
  caught and dropped. AI shots carry an "AI-animated" badge (`[ai]`).
- **Clients:** each one has a profile in `state/clients/<slug>.md` with
  their colors, font, logo, sound, contact details, and the preferences
  they've asked for (`state/clients/README.md`). A script picks one with
  `client: <slug>`. Profiles are kept out of git.
- **Editing:** change the script and run `montage.js` again. The timing is
  recomputed, so "faster", "kitchen first", or "different music" is a
  one-line edit. Render each round as a new version (`maple-v2.mp4`).

Both skills' shot order, filming tips, moves, music by mood, and the
wording rules for property ads (describe the home, never who should live
there) are in [`references/montage-guide.md`](../references/montage-guide.md).

### How a page works

A comment at the top of `promo.html` documents how a page works: CSS
animations timed with `animation-delay` (the renderer seeks every one
frame by frame, so output is frame-exact on any machine), the background
slots, the music settings on `<body>`, and `data-sfx` cues. A page that
draws its own frames defines `window.renderFrame(t)`, which the renderer
calls with each frame's time (see `3d.html` and `pixel.html`). The
templates are built from one shared base by `templates/build.py` (the
everyday ones are defined in `templates/fyp.py`, and the drawn ones in
`scene3d.py`, with the mascot in `mascot.py`, the product demo's screens
in `demo.py`, and the launch film's one-take world in `world.py`, and
`pixel.py`; the YouTube ones in `youtube.py`, and the ads in `ads.py`, with their
drawings in `ad_art.py`); edit those and run `python3 build.py`
rather than hand-editing 46 pages.

The skill saves its pages and renders under `state/videos/`, with media in
`state/videos/assets/`. Rendered MP4s and downloaded media are git-ignored;
`CREDITS.md` is kept.

## Making it not look like AI

`slop.js` looks for what makes people scroll past: stock phrases ("game
changer", "it's not just X, it's Y"), em dashes in captions, leftover
template copy, glowing orbs and gradient text, one entrance used for
everything, a single background, cuts like a metronome, flicker, silence,
the same whoosh on every cut. On the finished video it also counts flashes
that could set off a seizure, and measures the sound: a quiet opening,
music that never changes level, a mix with everything in the middle, peaks
that would crackle, an ending that's cut off. Its limits for sound come
from eight published videos, launch films and TikToks from companies and
motion designers. Run it on the script, then the page, then the finished
video:

```
node slop.js script.md
node slop.js page.html
node slop.js out.mp4            # also writes out-look.jpg, a sheet to look at
node slop.js --text caption.txt # a caption, a post, an email
```

What it marks **Fix** is a known tell, and it exits 1 until it's gone.
**Look** is often a tell and sometimes a choice. What can't be measured (a
sixth finger, whether anyone in your trade would recognise the scene) is a
short list to go through by eye. There's no score, because an honest one
isn't possible, and it isn't for hiding AI: realistic AI content still gets
the platform's label.

The skills run it themselves before they call a video done. The best fix is
yours to give, though: one real thing in the video. Your product, your
place, your voice, a number of your own.
[`references/ai-slop.md`](../references/ai-slop.md) has the full list.

## Realistic shots and avatars

For shots from a video model or a talking avatar, `realism.js` does the
free part around the paid one:

- **Before you pay:** write the shots in one file, with the person, the
  place, and the light at the top. `realism.js prompt` writes a first-frame
  prompt and a motion prompt per shot, the same person and light word for
  word in each, and points out what models get wrong (readable words,
  crowds, fingers doing fine work, two actions in one shot).
- **When a clip comes back:** `slop.js <clip> --clip` finds frozen or
  repeated frames, flicker, and detail lost towards the end, and writes a
  sheet for checking hands, faces, and lettering.
- **Before it's cut in:** `realism.js finish` trims it and adds grain, a
  hand's small sway, softer highlights, and room tone, so it sits next to
  phone footage. The file is marked as containing AI-generated footage.
- **For an avatar:** `realism.js avatar` finds a performance that loops or a
  face that moves on a still body, and puts the mouth at the loudest and
  quietest moments side by side, so you can see whether the sound has
  slipped.

Your product, your place, your team, and your customers are never
generated. [`references/realistic-video.md`](../references/realistic-video.md)
has the shots file, the avatar workflow, and the rules.
