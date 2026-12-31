# Changelog

What changed in each version of the plugin (`.claude-plugin/plugin.json`).
Skills that read "our changelog" for source material read this file too.

## 0.14.1 (2026-12-31)

- **Updating keeps your settings and saved work.** Each update used to start
  with blank brand settings, and your logs, client profiles, and videos
  stayed in the old version's folder, which Claude Code deletes 14 days
  later. The first time a new version runs, it now brings them all over from
  the version before, and it keeps a copy where updates don't reach.
  Nothing you've filled in is replaced. If an earlier update left you with
  blank settings in the last 14 days, this one brings them back. In Codex, run
  `python3 scripts/carry_over.py` from the plugin's folder after an update.

## 0.14.0 (2026-12-31)

- **Launch films are told in pictures.** They leaned on big words: about
  two-thirds of our own film was text. We timed short videos with about one to
  ninety million views each, and words with no picture behind them take up
  none to 17% of those. `launch-film` now plans what viewers see first and uses
  a few words to name it, and `film.js --list` says how much of your film is
  pictures and how much is words, and when it's too many.
- **A whole story in one 3D take.** Add `[3d: run ...]` to a shot list: jobs
  pile up, your line gets typed, and the camera follows the cursor, now a
  ball, through the pile and into a machine that makes your own pictures.
  They fill the week, a button waits for someone to press it, and a field of
  phones lights up. It's drawn in your brand's color, needs no 3D software or
  paid tool, brings its own sound, and works wide and vertical. Pick the
  parts you want, or cut to any other scene of the 3D template the same way.
- **Six video ads, each in 16:9 and 9:16.** A product put to the test (6
  seconds), an app at work and a range with its prices (15 seconds), yours
  against the old way, day 1 to day 30, and one order followed to the door
  (25 seconds). We timed brands' own videos with up to 53 million plays first
  and built these the same way: your logo from the first frame, one idea told in
  pictures, and one button at the end. Each shape has its own framing, so the
  tall one isn't a crop. Ask for "a 15 second YouTube ad for our app, and a
  vertical one". Which to pick, and how long an ad can be in each place, is in
  `references/video-ads.md`.
- **YouTube videos, 16:9.** Start from a new template (`youtube.html`), or send
  a script with `format: youtube`, and get a picture for every line with small
  subtitles you can read over any of them, chapters with the list to paste into
  the description, an end screen with places for two videos and Subscribe, and a
  thumbnail.
  `compose.js` says when YouTube wouldn't accept the chapters. How to plan
  one is in `references/youtube.md`. `youtube-tall.html` is the same video for
  Shorts, and it loops.
- **`thumbnail.js`** makes a YouTube thumbnail from a picture or from a frame of
  a video, with up to four words on it.
- **Our own launch film is new**, 29 seconds in pictures, wide and vertical
  (`media/explainer/v6/`).
- `render.js --check` says when a video's first picture isn't on its first
  frame, which is the cover people see before they press play.
- **The free voice speaks to the end again.** With the current version of its
  library, `voice.js` stopped before a line's last sentence, made no files, and
  didn't say so. It also says what to do when the voice can't be downloaded
  behind a proxy.
- Motion blur works on the 3D scenes, so a fast camera move looks filmed.
- The videos under "See it" in the README play on the page, without sound.
  GitHub doesn't play video files from a repository, so each used to open a
  page that said the file was too big. A link downloads each with its sound.
- Three new videos there, told in pictures like the launch film, with no voiceover:
  one announcement turned into three posts, the video templates (vertical), and
  the 3D robot as your presenter. The older narrated ones are still in
  `media/explainer/`.

## 0.13.0 (2026-12-26)

- **Launch films.** A new skill, `launch-film`, makes the kind of video a
  product launches with: nobody speaks, a few words at a time fill the
  frame, your real screens come in close, and it's all cut to the beat. You
  agree on a shot list, and `scripts/video/film.js` works out the framing,
  the camera moves, and the moments the music is written to, in landscape,
  vertical, and square from the one list. The plugin's own 42-second film
  was made with it; its shot list and pages are in `media/explainer/v5/`.
- **Music played on real instruments.** Six new styles (`percussion`,
  `jazz`, `soul`, `piano`, `strings`, `mallets`) are played from recordings
  that come with the plugin: drums, stomps and claps, two basses, a piano,
  strings, a marimba. All of them are CC0, so there's nothing to license or
  credit. Each piece is written to your video: its tempo fits the cuts, an
  intro builds into the moment you pick, the players hit the moments you
  mark, and the last hit lands on the cut to your end card. The twelve
  synthesized styles are still there, for electronic music. A page that
  doesn't name a style now gets `soul`; it used to get `lofi`.
- **Real sound effects, and a proper mix.** 34 of the 44 effects are now
  recordings: fingers, keys, cloth, paper, air, wood, bells, and drums. A
  whoosh lasts as long as the move it goes with and is loudest where the
  move is fastest. The voice, music, and effects are balanced against each
  other, at −14 LUFS with no peak over −1 dBTP, instead of being squashed
  flat to get loud.
- **Every cut on the beat, where you see it.** Each transition now starts
  early enough that the picture changes on the beat. In all 32 templates
  every cut is on a beat, and every pop, tap, tick, and stamp is on one, a
  half, or a quarter. `scripts/video/onbeat.py` does the same for a page you
  wrote or changed by hand, and `render.js --check` names each cut that
  misses the beat and says where the beat is.
- **Motion blur** on the frames where something moves fast, as a camera
  would show it. A whip or a spin now moves both pictures, not only the new
  one. `--no-blur` leaves it out.
- **Silence where you want it.** `[hush]` on a line of a narrated script or
  a shot of a montage stops the music dead, `[quiet]` thins it out, and it
  comes back whole on the next cut. Both work on a licensed track too.
- **Change one line, and only that line changes.** Building a narrated
  video or a montage again keeps the voice takes and the stock pictures of
  every line you didn't touch. `--retake 3` reads line 3 again, and
  `compose.js --new-media` looks for other pictures.
- **For working on one cut, and for an editor.** `render.js --part 12-15.5`
  renders only that stretch, with its sound. `--stems` writes the music, the
  effects, and the voice as separate files, and `--handoff` adds an edit
  list (`.edl`) with every shot by name, to finish the video in a program
  like Premiere or DaVinci Resolve.
- **Reference videos read properly.** `reference.js` finds the quick cuts
  it used to miss, hears where the music stops, thins out, and lifts, and
  writes the rhythm down as a shot list `film.js` can build.
- **Checks for the sound and for flashing.** `slop.js` now notices a
  finished video whose sound is at one level from start to end, nearly mono,
  distorted, or cut off at the end, and a page that plays the same whoosh on
  every cut. It also counts flashes: more than three in a second can set off
  a seizure, so those are marked to fix. A tier list's emoji are no longer
  taken for bullets.
- **Copy counted by the rules of where it's going.** `scripts/copy_check.py`
  counts ad copy, X posts, page titles and descriptions, and captions the
  way each platform does. It fails a line that's too long, a count that's
  written wrong, and a word your brand voice bans; the ad, SEO, post, and
  video skills run it. `ad-copy-generator` now writes a Google search ad
  with a full set of headlines and descriptions. It used to write one of
  each per variant, which Google doesn't accept.
- **A lost post is never reported as sent.** When a webhook or a channel's
  address has moved, the publishing scripts say so, and where to, instead of
  "Sent". `publish_webhook.py --dry-run` hides the keys in its headers.
  `publish_direct.py` refuses a LinkedIn post or a Reddit title that's too
  long and a whole X thread sent as one post, and uses X's current address.
  With `--metrics` it brings back an X post's numbers, and the share of
  viewers a Reel kept past 3 seconds.
- **One first email per person.** `outreach_queue.py` no longer clears an
  email to an address that another row has emailed within your re-contact
  window, or is emailing in the same run. A setting left empty in the
  strategy file is now empty: an empty daily cap could read the number on
  the line under it and go to the maximum. `email_check.py` catches an
  email in a sequence whose subject was left empty.
- The hook, copy, and email checks now read ’ and “ ” like the ' and " on a
  keyboard. Phones, documents, and Claude write them that way, so "I’m
  reaching out" used to pass, and "I won’t write again" wasn't taken for an
  opt-out line.
- Every video ends on the beat, and every style plays your brand's hook into
  its last hit. A filmed take ends on your card, or dims while that hit
  rings, instead of freezing on its last frame, and the last note is no
  longer cut off.
- In a filmed take, a cutaway appears on the word you tie it to. A silent
  screen recording made vertical has its music come in on the first zoom.
- A graphic's sounds play as it moves. A cursor used to click before it
  arrived, and a checklist made one sound for all its items.
- Colors in the video match the page. Footage could shift with some versions
  of ffmpeg, and an iPhone's HDR clips came out in the wrong colors. Clips
  and photos from a phone held upright are upright in every tool.
- A landscape video looks for wide stock pictures instead of enlarging tall
  ones, and `voice.js` no longer reads `[bg: ...]` tags aloud.
- A licensed track no longer runs out before the video does when its biggest
  lift is near its end.
- Rendering a page with a video clip in it could give up after 30 seconds.
  A missing output folder is made at the start instead of failing after
  every frame, and a render you stop halfway leaves the video that was there
  before instead of a broken one.
- Two effects, `riser` and `impact`, hadn't sounded as written since 0.8.0:
  each was in the code twice, and the second one won.
- In the pixel style, "first" no longer reads "Arst". The font joins an "f"
  and an "i" into a shape that looks like an A, so that's now switched off.
  The dialog box keeps a line's last words until the next line, instead of
  standing there empty.
- A closing line like "book a table · link in bio" that needs two lines
  breaks at its dot, which used to start the second line.
- The robot in the 3D videos has a clean, round dial on its chest. Its belly
  used to show through the panel. The plugin has an icon now too, the same
  robot, for plugin directories.
- `check.js` keeps a wide page's shape on its contact sheet, and the sheets
  are made even when ffmpeg can't write text on them. A square or a 4:5 page
  is checked against its own margins, not a vertical video's.
- `project.py` no longer takes a code comment for your project's name, cuts
  its description at an apostrophe, or calls a feature that isn't released
  yet the news.
- A field left empty in the brand voice file or a client's profile is empty.
  An empty `Logo:`, `Hook:`, or `Phone:` used to take the line under it.
- The guides are up to date on how long a Reel can be and still be
  recommended (3 minutes), and on Instagram's cap of five hashtags.
- Making videos needs Node 20 or newer. The docs said 18, which stopped
  being enough when Playwright, the browser library the renderer installs,
  dropped it.
- Pages you already made still render, with their own look, music style, and
  timing; rendering one again gives it the new mix and motion blur.

## 0.12.0 (2026-12-23)

- **An AI-slop check.** `scripts/video/slop.js` reads a script, a page, or
  a finished video and says what makes it look machine-made: stock phrases,
  "it's not X, it's Y", leftover sample copy, glowing orbs and gradient
  text, one entrance for everything, a single background, cuts like a
  metronome, flicker, frozen frames, silence. "Fix" is a known tell; "Look"
  is often one and sometimes a choice. It writes a sheet of frames and a
  short by-eye list for what can't be measured. The video skills run it
  before they call a video done, and the post, ad, and email skills run
  `slop.js --text` on their copy. It gives no score, and it isn't for
  hiding AI. `references/ai-slop.md` has each tell
  and what to do instead.
- **Every template redesigned.** The blurred glows and gradients are gone.
  Each template has its own flat color grounds with one cropped shape,
  display type that fills the frame, and backgrounds that change where the
  argument turns. Headline lines rise, land, thicken, or wipe in, instead
  of everything popping. Your Visual Identity still sets the colors and
  font. A page you already made keeps its look until you build it again
  from its script.
- **Realistic generated shots.** `scripts/video/realism.js prompt` turns one
  shots file into a first-frame prompt and a motion prompt per shot, with
  the person, place, and light the same in each, and says what a model will
  get wrong before you pay for it. `slop.js --clip` checks a clip for
  frozen or repeated frames, flicker, and detail lost towards the end.
  `realism.js finish` trims it and adds grain, a hand's sway, softer
  highlights, and room tone, and marks the file as containing AI-generated
  footage. `references/realistic-video.md`
  covers it, and what should never be generated.
- **Realistic avatars.** `realism.js avatar` finds a take whose gestures
  loop or where only the face moves, and lays the mouth at the loudest and
  quietest moments side by side, so you can see whether the sound slipped.
  The new workflow is short takes, different framings, and real pictures
  over more than half the video.
- **Livelier 3D characters.** The robot's mouth now takes the shape of each
  sound instead of only opening and closing, its eyes glance away and back,
  and its hands and weight follow a moment late. Your own character gets
  the same: a different mouth shape per sound when the model has them
  (Oculus, ARKit, or VRoid names), moving eyes, and relaxed fingers. VRoid
  and Ready Player Me characters no longer hold stiff or twisted arms.
- **AI labels on TikTok and Instagram.** `publish_direct.py --ai-generated`
  now sets the platform's AI label on TikTok and Instagram as well as
  YouTube, instead of stopping and asking you to do it in the app.
- A narrated video whose last line has a text card no longer puts the call
  to action on top of it: the call to action sits above the card.
- `publish_direct.py --metrics --post-id` takes a YouTube or TikTok link as
  well as an ID, and says so when the platform returns no video for it,
  instead of filling in only the date.
- The publishing guide names the right Instagram permission for a Facebook
  login (`instagram_content_publish`), and the video guide lists Runway's
  official connector.
- `scripts/project.py` no longer fails on a `package.json` whose keywords
  are `null`, and the setup command, `content-calendar`, and
  `community-post-generator` list the shell among their tools, so they
  don't stop for permission to run the plugin's own scripts.
- A `--draft` render of a page whose half size is odd, like LinkedIn's
  4:5 (`<body data-size="1080x1350">`, a 540x675 draft), no longer fails
  in ffmpeg: the draft comes out at 540x674, one row short. A page with an
  odd `data-size` itself, like 1081x1350, now stops before rendering and
  says which even size to use, instead of failing midway.

## 0.11.1 (2026-11-21)

- **Widescreen videos made vertical.** A product demo, a screen recording,
  or your site's explainer becomes a vertical short without cropping its
  picture away. A new script, `scripts/video/card.js`, plays the video as
  a floating card in the middle of the frame and cuts it into beats you
  write one per line: each zooms into the part that matters (cut sharp
  from the full-resolution original, with a punch-in and a flash), sets
  its line big above the card in your headline font with a marker swiping
  under the key words, and carries its own graphics. Around it, a
  background drifts in your accent, a progress bar fills under your
  brand's chip, and an end card brings in your logo, your tagline word by
  word, and a pulsing call to action with a cursor tapping it. The video's
  own voice and music play throughout, with a later stretch of it under
  the end card; a silent screen recording gets your brand's music instead.
  `node card.js where` turns a point of the video into the spot a graphic
  takes. Light or dark, in your colors.
- **Six new graphics** for any video, each one line like the rest:
  - `measure`: a dimension line drawn between two points, its number
    counting up ("88″ wide").
  - `cursor`: a pointer gliding in and tapping a button, with a ring and a
    click.
  - `stamp`: a verdict slammed on at an angle ("✓ Fits your wall").
  - `notify`: a notification card sliding down, with your logo and a ping.
  - `chips`: facts popping in as pills, or with `style=check` a checklist
    that ticks item by item.
  - `ticker`: a number counting from one value to another, commas held
    ("$1,599" to "$1,679").
- Kinetic type keeps punctuation on a highlighted word: `text "Right on
  your *product page*."` now reads "product page." instead of "product
  page ." with a stray space.
- A graphic's option can take a quoted value with spaces
  (`app="ModlyAI · now"`), which it couldn't before.

## 0.11.0 (2026-11-21)

- **Graphics over your videos.** Your filmed take, a narrated video, or a
  montage of your clips or photos can now carry graphics, each written as
  one plain line and timed to the word you say:
  - **Lower thirds:** your name and title near the bottom of the picture,
    above the captions, as an accent bar, a box, a line, or a tech panel
    (`lower "Maya Lopez" "Founder, Juniper" @0.5`).
  - **Callouts:** an arrow drawn in to what you're talking about, a ring
    drawn around it by hand, a box around a region, a marker swipe over a
    line of text, a spotlight that dims everything else, or a pin with a
    label (`arrow 62%,40% "the new button" @button`).
  - **Kinetic type:** big words that slam, pop, rise, wave, stretch,
    glitch, or type themselves on screen, or a number counting up
    (`text "10x *faster*" @faster anim=slam`).
  - **Motion graphics:** an icon drawn on a badge (check, star, bolt, and
    a dozen more, or any emoji), a burst, rings, speed lines, dots, and
    confetti.
  - **HUD elements:** a targeting reticle that locks on with a readout, a
    frame with a blinking REC dot, a data panel whose numbers count up and
    whose percentages fill as bars, and a scan line sweeping a region.

  On a filmed take each is a `--gfx` to `cut.js` (or a `--graphics` file
  with one per line); in a narrated video or a montage it's `[gfx: ...]`
  on the line or shot. Ask in plain words ("put my name up", "point at the
  button when I say it") and Claude writes them, looking at a frame first
  to find what to point at. They're drawn in your brand's accent, and the
  layout check flags a label that runs into the hook or the captions.
  Only the "hits" (kinetic type, icons, bursts) bring a sound, so the
  callouts don't crowd your voice.
- **Two graphic transitions:** `bars` (slanted bands in your brand's
  colors sweep across the cut) and `blocks` (tiles in your accent pop in
  and out in a wave), as `[cut: bars]` on a line or `[transition: blocks]`
  on a montage shot.

## 0.10.1 (2026-11-14)

- **Videos in your own voice, cloned for free on your computer.** The
  voiceover could already be a free stock voice (Kokoro) or your own
  recordings. Now it can also be your own voice without recording every
  line: install [Voicebox](https://github.com/jamiepine/voicebox), a free
  open-source desktop app that runs open voice models on your machine,
  keep it open, and give Claude one recording of you talking for 10 to 20
  seconds. `scripts/video/voice.js --clone "Maya" --sample me.m4a
  --my-voice` makes the voice, and `voicebox:Maya` then works anywhere a
  voice name does (`--voice`, `voice:` in a narrated video or montage
  script, the Voice line of Video Setup), with captions synced to it as
  before. No account, no API key, no per-use cost, and the recording
  stays on your computer.
- **A brand voice made from a description.** No recording at all: say
  how the voice should sound, Claude writes the description, and
  `voice.js --design "Juno" --describe "..."` makes a new voice in
  Voicebox that is nobody's. You hear a sample, ask for changes, and the
  one you pick is saved as your brand's voice. `--presets` and `--preset`
  do the same with the app's ready-made voices.
- **Videos stop defaulting to the same stock voice.** Until now a
  narrated video got `af_heart` unless you said otherwise, so they all
  sounded alike. Claude now chooses the voice with you before the first
  one (your own, a designed one, or a shortlist of stock voices that fit
  the brand, with samples to hear), saves it as `- Voice:` under Video
  Setup, and `compose.js` and `montage.js` use the saved voice on their
  own, with a note when none was chosen.
- **A free voice in other languages.** Kokoro's voices here are English.
  Through Voicebox the voiceover can be in any of the 23 languages its
  models speak, in your cloned voice or one of the app's preset voices.
- Voicebox has to run on the same computer as Claude Code, so this
  doesn't work in a cloud session; Kokoro and your own recordings work as
  before. A cloned voice is only for your own voice or someone who
  agreed: `--clone` stops until `--my-voice` says so. Setup is in
  `docs/video.md` under "Sound".

## 0.10.0 (2026-11-13)

- **You choose who presses send.** A new Sending section in
  `outreach-strategy.md` sets the mode: `drafts` (the default, nothing is
  sent for you), `approve` (you name the emails to send and later runs
  send each at its send time), or `auto` (emails that pass every check go
  out at their send time with nobody reading them). So a daily scheduled
  run can now find prospects, write to them, and send. A new script,
  `scripts/outreach_queue.py`, decides what may go, and the skill sends
  only what it lists: a real, non-role address, a draft that passes
  `email_check.py`, your mailing address in it, the send time reached, and
  a daily cap (default 10). `auto` also needs the sending domain confirmed,
  asks for a clear yes before it's switched on, can't be switched on by a
  scheduled run, and pauses itself when 2 of the last 20 sends bounced or
  2 unsubscribed.
  There's no schedule-send tool, so an email goes out on the first run
  after its send time; add a second, light run during your send window if
  timing matters. If you filled in `outreach-strategy.md` before this
  version, add its new Sending section and the `- Sending domain checked:`
  line from the template. More in `docs/outreach.md`.

## 0.9.0 (2026-11-13)

- **Cold emails written to get a reply.** `email-outreach` now writes each
  email from a new guide, `references/cold-email.md`: four parts (why this
  person and why now, what that usually means, what you do about it, one
  ask), 50 to 120 words, plain text, and a subject of two to five words
  that reads like a colleague's. The A/B subject pair now differs in one
  thing, so a difference in replies means something. The guide also covers
  the first line, proof, deliverability (SPF, DKIM, DMARC, bounces,
  complaints), and opt-out rules by region.
- **A checker for every draft: `scripts/email_check.py`.** Before a batch
  is queued it fails a draft that's too long, has a subject that shouts or
  fakes a "Re:", opens with "I hope this finds you well", has a leftover
  `[First Name]`, uses spam wording or a word banned in `brand-voice.md`,
  carries more than one link, has no opt-out line, is missing your mailing
  address, or opens with the same sentence as another draft. A draft that
  fails isn't marked `Ready for Approval`. Run it on your own drafts too:
  `python3 scripts/email_check.py state/outreach/`.
- **Follow-ups that say something.** A follow-up is now a reply in the
  first email's thread, shorter, with one new thing in it, never "just
  checking in"; the last one says it's the last. Each is saved as its own
  file and updates the prospect's row instead of adding one.
- **No guessed email addresses.** `email-outreach` uses an address only
  when it's published, verified, or given by you. A prospect without one
  is still drafted, logged by LinkedIn or name + company, and reported as
  needing an address, instead of a first.last@ guess that bounces.
- **Only proof you gave it.** A new Proof section in
  `outreach-strategy.md` lists the customers and results an email may
  cite. With none on file, emails explain how the product works and cite
  nobody.
- **Regions and sending domain.** `outreach-strategy.md` gains Regions
  (default: United States; a prospect elsewhere is reported, not drafted)
  and a sending-domain line; every run reminds you until a mailing address
  is on file and SPF, DKIM, and DMARC are confirmed.
- **Outreach setup starts from your project.** First-time setup reads the
  Project section of `brand-voice.md` or runs `scripts/project.py`, says
  what it understood, and proposes a first segment and angle for you to
  correct, instead of a blank list of questions.
- **Email sequences: an arc per goal, preview text, and a check.**
  `email-sequence` picks its arc and spacing by goal (welcome, trial to
  paid, nurture, launch, win-back), asks what starts the sequence and what
  ends it early, writes preview text for every email, never invents a
  deadline, and runs `email_check.py --sequence` on the result (missing or
  repeated subjects, preview text that repeats the subject, a missing
  CTA).
- **Fix: battlecards no longer turn silence into "No".**
  `competitor-research` marks a feature absent only when the source says
  so; anything a page doesn't mention is "Not listed", including the lower
  plans when a page says the top plan adds something. This is the check
  its battlecards failed in the last eval run (`docs/results.md`).
- **The written skills start from your confirmed project.** Ad copy,
  repurposed posts, SEO briefs, sequences, community posts, the calendar,
  and visual briefs now use the Project section of `brand-voice.md` when
  it's filled in, and say in one line what they took the product to be and
  where they read it.
- A new eval, `evals/cold-email-short-honest`, checks that a cold email is
  short with one ask, invents nothing, has an opt-out line, and flags a
  missing mailing address. Not run yet.

## 0.8.0 (2026-11-10)

- **Hooks picked for the video's job.** `hook.js --goal sell` lists the hook
  types that suit the video (teach, trust, sell, story, comedy, transform,
  opinion, discuss, and more) with templates to write from, and
  `--goal sell "one" "two" "three"` says which of three drafts fit.
  `hooks.md` adds that table, templates for every type, story shapes
  (confession, read receipt, progression...), pairs of types that work
  together, more visual hooks (an unusual close-up, a freeze frame, a match
  cut, the result first), and a worksheet for the promise a hook makes and
  the line that keeps it. `hook.js` now reads the guide's own templates as
  their types, fails generic questions ("do you like this?"), and on a
  script reports what's heard first, the pair of types the layers make,
  whether they suit `goal:`, and asks which line answers a question hook.
- **Audio hooks.** `hook-audio: silence` plays the first line alone and lands
  the music all at once on the drop (a licensed track too, its lift still on
  the drop); `[sfx: ping]` on a script line plays a sound as it starts, for a
  notification, a tap, or a sale under the hook.
- **Fix: the visual hook now renders.** A camera shake or glitch in the first
  half second finished in real time while the page loaded, so it never
  appeared in the video. The renderer now holds every animation still until
  it seeks to each frame.
- **Fix: a silent voice recording no longer hangs the render.** A take with
  nothing audible in it (a muted mic, the wrong input) left the render waiting
  forever; `render.js`, `compose.js`, and `montage.js` now stop at once with
  "assets/line-2.wav has no audible voice; re-record it", naming every silent
  take. The video scripts also end on SIGTERM and SIGHUP (`timeout`, `kill`,
  a closed terminal), which they used to ignore.
- **Pixel art stays crisp when the camera moves.** Punch-ins, the hook zoom,
  and the drop zoom by whole pixels (12.5%: every art pixel exactly 9 screen
  pixels, never a mix of 8 and 9), jump instead of glide, and shake without
  tilting; `motion: low` leaves them out.
- **Visual direction before visuals.** `visual-design.md` starts from one
  sentence ("the viewer should understand or feel ___"), maps eight feelings
  to settings, adds 60/30/10 proportions and five starting palettes with
  measured contrast, style recipes with timed sequences (cinematic photo
  montage, motion graphics, pixel art, minimalist ad, 3D, and mixed styles),
  a motion plan per scene, and how to prompt AI pictures. `visual-brief-generator`
  writes every prompt that way: one shared visual spec, room left for the
  words, and never a generated interface, logo, or line of text.
- **Every video starts with the project.** Before a format, a script, or a
  render, `short-form-video` (and `clip-montage` and `montage-video` for the
  user's own business) checks the project's own files with the new
  `scripts/project.py` (the README, package manifest, landing page,
  changelog, latest commits, and the screenshots, recordings, and logos in
  the folder; it notices when it's been run in the plugin's own folder),
  tells the user what it understood and where it read it, and asks them to
  confirm it, what this video is for and the one thing a viewer should take
  away, who it's for, what real material and numbers they can share, and
  what to avoid, in one message with any open setup questions. It waits for
  the answer unless the request already said it all or the user asked to
  skip questions, and never fills a gap with an invented feature or number.
  Confirmed answers can be saved to a new **Project** section of
  `brand-voice.md`, which `/marketing-skill:marketing-setup` now fills too.
  A new eval (`evals/video-asks-project`) checks it.
- **Looks: one coherent visual style per video.** `look:` sets the hook's
  type and treatment, a headline font, the captions, a color grade, a
  texture, an accent, the editing style, and how much moves, together:
  `social`, `minimal`, `explainer`, `documentary`, `corporate`, `cinematic`,
  `editorial`, `luxury`, `tech`, `retro` (scanlines and a tracking band),
  `suspense`, `cozy`, `handmade` (paper texture), or `playful`. `goal:`
  picks one for the video's job (`teach`, `trust`, `story`, `sell`...). The
  brand's Visual Identity wins over a look's colors and font.
- **Motion intensity.** `motion: low`, `medium`, or `high` (`--motion` on
  `cut.js`). Low drops shakes, flashes, glitches, spins, and whips, softens
  punch-ins and captions, and holds pictures longer: the calm option for
  serious and premium videos and for motion-sensitive viewers.
- **Transitions with intention.** Each editing style now keeps one clean base
  cut and saves its conspicuous transitions for the drop, the payoff, and a
  turn every few cuts, instead of a different transition on every cut.
- **Visual QA in `--check` and `check.js`**: every text's contrast measured
  against the pixels actually behind it (4.5:1 small, 3:1 large, at phone
  size); more than three flashes in a second fails; constant shaking, every
  picture moving the same way, and a different transition on every cut are
  noted.
- **Text cards, sources, and color roles.** `[card: 9 days late]` shows a
  line's key phrase on the brand's base color instead of a picture;
  `[source: ...]` puts a source under a claim for the whole line (and
  `hook.js --script` asks for one on every number); `~wrong~` words are struck
  through in the caution color, beside `*key*` words in the accent. Panel
  captions (`captions-fx: panel`) set each phrase on a solid dark panel; soft
  captions get a dark halo. Text on the accent (stickers, chips, buttons,
  highlighted captions) is whichever of white or near-black reads better on
  it: near-black on the default coral, which is now a shade deeper.
- **Pictures picked and checked.** `fit.js` measures how well a picture works
  behind words (sharpness at the frame's size, exposure, a clear subject,
  calm room where the captions and hook sit); `media.js --pick-from` keeps the
  best of several stock results, `compose.js` fetches three per picture and
  warns about the user's own photos, and `focus=` on a background keeps its
  subject in frame in any crop. A long line now changes picture where its
  idea turns (a clause), on the beat when one is close, instead of on a timer.
- The Visual Identity takes `Headline font:` (a second family for the hook and
  text cards), `Caution:`, and `Positive:`.
- **`references/visual-design.md`**: the one-page visual recipe, styles matched
  to the video's job, palette roles and color directions by mood, the picture
  hierarchy and five-question test, shot types and how to get each, type,
  motion intensity, pacing, a visual map per line with its decision steps,
  and 30 common styles mapped to settings (or "not built").
- **Editing styles: how a video is cut, in one word.** `edit:` in a
  narrated script picks `ugc` (hard cuts and punch-ins on the beat, a fast
  zoom on the hook, bouncing captions), `kinetic` (slides, iris masks, and
  wipes, captions building word by word), `fast` (micro-cuts, whips,
  glitches, spins, and flashes, a rapid-montage hook, a riser into the
  drop), `cinematic` (blur dissolves, light leaks, a film burn, grain, a
  vignette, a warm grade, J-cuts), `meme` (exaggerated punch-ins that shake
  on the keywords), or `clean` (the old crossfades). Without one it picks
  by the sound. Each part can be set on its own (`hook-fx:`, `transitions:`,
  `drop:`, `punch:`, `captions-fx:`, `grain:`, `vignette:`, `max-hold:`,
  `j-cut:`), and `[cut: glitch]` sets how one line comes in.
- **Punch-ins on the keywords.** Every picture now sits in one camera
  layer, so the camera punches in on each `*keyword*` as it's said (in
  every caption style, not just the bold look), shakes on a hit, and moves
  on the hook and the drop, while the words stay put. `*Keywords*` stay lit
  and pop bigger in every caption style.
- **Visual hooks.** `hook-fx:` sets what moves in the first half second: a
  fast zoom, a glitch with split colors, a camera shake, a flash, the
  hook's words swelling one after another, or a burst of quick cuts (a
  rapid montage). Frame 0 stays clean, since it's the cover.
- **Fourteen transitions, shared by every page**: `fade`, `cut`, `flash`,
  `slide`, `whip` (motion-blurred), `zoom`, `punch`, `wipe`, `glitch` (an
  RGB-split tear), `spin`, `blur`, `mask` (an iris), `leak` (a light leak),
  and `burn` (a film burn), in narrated videos (`[cut: ...]`) and montages
  (`[transition: ...]`), each with the sound that sells it.
- **B-roll on long lines.** A line held longer than the style's `max-hold`
  gets more than one picture, cut on the beat: a search fetches as many as
  it needs, `[bg: a | b | c]` lists them, and one file is reframed so the
  cut still reads.
- **Talking-head edits** (`cut.js`): every jump cut changes the framing
  (wide, punched in, wide, closer) toward the face (`--focus`), keywords
  punch in, the hook gets a visual hook, and `--broll "file@word+2"` cuts
  away to the user's screen recording or photo at a word while they keep
  talking.
- **Speed ramps, slow motion, and freeze frames** for clips: `[speed: 0.5]`,
  `[speed: 2]`, `[ramp: 1.2:0.3,2.4:1]`, and `[ramp: 1.5:0,2.3:1]` (a freeze)
  in a montage, or `data-speed` and `data-ramp` on any clip. Slowed clips
  are pulled at up to 120 frames a second, so 60fps footage stays smooth.
- Three sounds for the edit: `riser` and `reverse` (they build into the
  moment they're cued on) and `impact` (a short, tight hit).
- **Hooks, by type, in three layers.** `references/hooks.md` now has fifteen
  hook types (pattern interrupt, problem-solution, curiosity, before and
  after, POV, contrarian, warning, demonstration, storytelling, statistic,
  social proof, question, listicle, reaction, offer, plus callout), the three
  layers a hook works on (the words on screen, the first spoken line, what
  moves), and the visual hooks. `scripts/video/hook.js` checks hooks before
  anything renders: each one's type, what would lose the viewer (too long,
  throat-clearing, generic, clickbait, a banned word), whether three to test
  are three different types, every number or offer to confirm, and in a
  script, all three layers, the payoff, one call to action, and a re-hook.
- **`references/editing-techniques.md`**: every short-form editing technique
  a user might name (82 of them, from jump cuts and J-cuts to light leaks,
  speed ramps, and risers) with the setting that makes it, or a plain "not
  built" and the closest thing, the editing styles, and a 15-second ad cut
  by the book. `reference.js` now suggests the editing style closest to a
  reference video.
- **A 3D mascot that moves, for videos with no footage.** `style: 3d` now
  stars the brand's mascot, a robot in the Visual Identity's colors, built
  and rigged in `templates/mascot.py`. It blinks, breathes, gestures on
  the words, and lip-syncs to the voice (from the caption timing), with
  an antenna that wobbles after every move. `[shot: mascot do=...]` picks
  the action: `wave`, `talk`, `point`, `present`, `cheer` (a jump and
  confetti), `think`, `shrug`, `sad` (under a rain cloud), `walk`,
  `dance` (on the music's beat), `thumbs`, or `wow`. `prop=phone`,
  `laptop`, or `sign` puts the user's screenshot or words in its hands,
  and `prop=screen` floats the screenshot beside it to point at. It
  stands in a light seamless studio with soft shadows, or `set=night`
  under a spotlight. With no shots named, the mascot waves, talks, points,
  and cheers through the script.
- Two cinematic 3D shots: `desk`, the mascot typing at a monitor showing
  the user's screen in a cozy room at night, spinning round to wave
  before the camera flies into the screen; and `title`, big 3D letters
  dropping onto the studio floor while the mascot cheers.
- **The bold look, for a cover that stops the scroll.** `captions: bold`
  in a script shows each line's whole caption at once in heavy capitals
  boxed in black, each word popping as it's said, with `*keywords*` in
  yellow and the first line on screen from frame 0. `series: week 2` and
  `brand:` put a tag in each top corner. Photos keep their light under
  it. `cut.js --bold` gives a filmed take the same look.
- A screen in the user's own photo: `[bg: assets/me.jpg
  screen=assets/app.png at=...]` puts their screenshot on the laptop or
  phone they're holding, from the screen's four corners, moving with the
  photo's zoom.
- **Video setup questions for new users**: `/marketing-skill:marketing-setup`
  (when content types include video) and `short-form-video` (for whatever
  isn't answered yet) ask where videos get posted (9:16 or 16:9), who
  presents them (you on camera, your own 3D character, the robot, a
  realistic AI avatar, or no presenter), a video whose style to follow,
  which paid tools the user has, and whose voice, in one message with
  defaults, and save the answers under a new Video Setup section in
  `brand-voice.md` (`references/video-setup.md` has the questions, what
  each costs, and what to check before using an answer). `clip-montage`
  and `montage-video` take a style reference too.
- A character straight from Mixamo: `character: assets/Waving.fbx` loads
  Mixamo's `.fbx` download as it is (no Blender step), and a clip with a
  tool's default name ("mixamo.com", "Take 001") takes the file's name, so
  `Waving.fbx` plays for `wave` and `Samba Dancing.fbx` for `dance`.
- `short-form-video` now makes 16:9 videos for YouTube, Reddit, LinkedIn,
  X, and websites instead of handing them to `visual-brief-generator`
  (which only writes briefs), and triggers on launch videos, "make it
  like this video", and "use our own character".
- `publish_direct.py --ai-generated`: a video with realistic AI-made
  content (an AI avatar, a cloned voice) sets YouTube's synthetic-content
  disclosure, and stops for TikTok and Instagram, whose AI label the API
  can't set, so it's posted from the app with the label on.
- **Copy a reference video's editing**: `scripts/video/reference.js
  <video>` reads how a video is edited: every hard cut and transition
  (a dissolve, a push through, flying into a screen), how long scenes
  hold, bursts of quick cuts, one moving camera or cut after cut, the hook's
  length, how dark it is and its main colors, its tempo and whether it cuts
  on the beat, and its loudness. It writes `reference.md` with a plan in
  compose.js's own settings to match, and sheets of one labeled frame per
  scene for reading the captions and framing. The `short-form-video` skill
  runs it when the user sends a video and says "make it like this". It
  copies the editing, never the footage, music, characters, or words.
- Realistic avatars: a talking clip from a connected AI avatar tool
  (HeyGen, Synthesia, D-ID, Hedra) goes through `cut.js` like a filmed
  take, labeled as AI when posted; a realistic rigged `.glb` works as the
  mascot.
- **Your own character in the mascot's place**: `character:
  assets/hero.glb` in a script (or `Character:` in the Visual Identity, or
  `character=` on one shot) puts the user's own rigged 3D character in
  every shot the robot appears in, from `templates/character.py`. It
  loads any rigged glTF (`.glb`, or a VRoid `.vrm`; Draco and meshopt
  compression work), matches its bones by name (Mixamo, Blender `.L`/`.R`,
  VRoid, Ready Player Me), and stands it at the robot's height, facing the
  camera. Its own clips play when their names match an action (`Wave`,
  `Walking`, `Dance`, `ThumbsUp`, `Jump`, `Idle`); otherwise two-bone IK
  poses its arms and legs from the robot's poses, at its own proportions.
  Props come down below its chin with its hands on them, and it lip-syncs
  through its blend shapes (`jawOpen`, `viseme_aa`, `A`), its jaw bone, or
  a nod on the words. A model without a skeleton moves as a whole.
- **The product demo, a launch video's look**: five screen shots for
  showing a product working instead of a presenter, in `templates/demo.py`.
  `terminal` types the product's real commands and prints their output,
  `agent` plays an AI agent's session (the request typed, its tool calls
  streaming in, the document it wrote sliding in beside it), `wall` floats
  the real things it made past the camera, `player` plays the user's video
  in a window, and `comments` ends on a handwritten question over a
  comment box. The camera moves over each screen and pushes through into
  the next instead of cutting, and a `desk` right before one shows it live
  on the monitor and pushes in until the screen is the frame.
  `captions: subtitle` keeps the words small, white, and a phrase at a
  time. Screens render several frames a second. The plugin's own
  launch-video cut is in `media/explainer/v4/`.
- **Landscape videos**: `format: landscape` in a script (or `compose.js
  --format landscape`) renders the same video 1920x1080 for YouTube,
  Reddit, and LinkedIn. `render.js` reads the frame size from the page
  (`<body data-size="1920x1080">`), the captions sit low and centered,
  and the 3D shots open out to the wider frame.
- **Places for the mascot**: a living room by day, a launch stage with an
  LED wall and light beams, a city rooftop at dusk, and a park, each in
  the brand's colors. Shots take them in turn (`set=` names one), so a
  video moves through places instead of standing on one plain backdrop,
  and `bg=assets/photo.jpg` stands the mascot in front of the user's own
  photo, softly blurred.
- Three more 3D shots, after the big launch videos: `icons` (app tiles
  of features or skills dropping into a grid, the mascot waving in the
  last cell), `notes` (handwritten sticky notes floating in the dark),
  and `button` (a cursor clicking the call to action, "☆ Star" to
  "★ Starred", under confetti).
- `compose.js` cuts on a licensed track's beat: with `music:
  assets/track.mp3`, it starts the track so its biggest lift lands as the
  hook ends, moves every scene change onto a beat, and sets the page's
  tempo to the track's (when `beats.js` is confident in the beat). In the
  bold look, lines over 8 words show a few words at a time.
- The plugin's v3 explainer (`media/explainer/v3/`): a narrated tour of
  all fourteen skills and the new video features, made with `compose.js`
  from one script.
- The 3D studio's light is baked into the set, so a mascot frame renders
  in about half the time it would with the floor lit live.

- **Montages from your own videos: `clip-montage`, a fourteenth skill, and
  the default for montages.** Send the phone clips you or a client filmed
  (a home, a product, a shop, an event), plus your own music or voiceover
  if you have them, and get a finished vertical montage, free: it renders
  locally, with no credits, and nothing is generated. The skill:
  - looks at every clip frame by frame and picks each one's best moment
    (`[from:]` to `[to:]`), two or three from a long clip;
  - cuts on the beat of your own track (or the client's generated sound,
    or none, for a trending sound added in the app);
  - keeps a clip's own sound where someone talks, with the music ducked
    under it and the exact words captioned;
  - lays your voiceover under the whole video with synced captions;
  - with only photos, asks for clips first and hands over to
    `montage-video`.
  `montage-video` now offers AI camera moves only when the user says they
  have a paid video-model plan, and quotes each run first. Figma Weave
  runs video models only on paid Figma plans.
- `scripts/video/montage.js` for clips:
  - `[to: 6]` ends a clip's stretch.
  - `[sound]` keeps a clip's own sound in sync, and a `[say: ...]` on it
    captions what's said.
  - `[focus: 30%,50%]` keeps that point in frame when a landscape clip is
    cut to 9:16.
  - `voiceover:`, `voiceover-text:`, and `voiceover-at:` put one recording
    under every shot, with captions, the shots stretching to cover it.
  - `frames <clip> --every 1` lays out a frame every second with its time,
    and prints when the clip's sound is loud.
  - `inspect` strips a clip's metadata (a phone's location) while keeping
    its picture, sound, and rotation, and says whether each clip has sound.
  - A pan on a clip now slides the zoomed clip. Before, it did nothing,
    since a clip is cut to the frame first.
- `scripts/video/render.js` turns only the stretch a clip plays into
  frames (`data-length`), not the whole file, so long phone clips render
  quickly. It crops a clip to 9:16 around `data-focus`.

- **Montages from a client's own photos: `montage-video`, a thirteenth
  skill.** Hand over photos or phone clips of a home, a room, or a
  product, and get a finished vertical reel:
  - each photo moving with purpose (a pan across a wide room, so a 3:2
    photo is seen whole in a 9:16 frame; a push in on a detail; a pull
    out to reveal), each move the other way from the one before;
  - cuts on the music's beat, or timed to a voiceover;
  - a label on every shot, the hook on the first, and a status sticker
    ("just listed", "20% off");
  - the price, specs, and CTA;
  - a "Virtually staged" badge, callouts on a product's details, and
    before/after wipes;
  - the client's logo, contact lines, and fine print on the end card.

  The skill looks at every photo to choose and order the shots, then keeps
  editing the video on request ("faster", "kitchen first", "calmer
  music"), saving each version. `references/montage-guide.md` holds its
  shot order, moves, music by mood, and the wording rules for property
  ads (describe the home, never who should live there).
- `scripts/video/montage.js`:
  - `inspect <folder>` copies the photos in, upright and sized for the
    frame, with their metadata (GPS location included) stripped, and
    converts iPhone HEIC photos where the machine can. It writes a
    numbered contact sheet and a starter script.
  - `montage.js <script.md>` writes the page from a script of one shot
    per photo. It reads a licensed track's beats with `beats.js` and cuts
    on its bars. It holds a shot longer when its text needs the time to
    be read.
  - The new `montage.html` template shows photos bright, without the
    darkening behind text. It adds `panX`, `shiftX`, `shiftY`, `pushIn`,
    `pullOut`, and `drift` moves, `contain` and `card` fits, and cut,
    slide, zoom, wipe, and flash transitions.
- **3D camera moves in montages.** `scripts/video/depth.js` estimates each
  photo's depth with Depth Anything V2 Small (Apache-2.0, runs locally;
  `npm install @huggingface/transformers` once). The montage page draws
  the photo from it with WebGL, using parallax occlusion mapping so near
  things cover what's behind them. That gives `orbit` (the camera circles
  the focus while traveling across a wide room), `dolly-in` / `dolly-out`
  (near things grow faster than the far wall), and `rise`. They're the
  default moves when a depth map is available, made as needed and kept
  next to each photo, with `amount=` for strength, `[depth: file]` for a
  depth map from elsewhere, and `depth: off` for flat moves. Without the
  model, every shot moves flat, as before.
- **AI camera moves in montages.** With a connected video model (Figma
  Weave's Seedance or Veo, or Higgsfield), `montage-video` turns each photo
  into a short clip where the camera really moves (an orbit, a dolly in, a
  glide through a doorway) and edits the clips on the beat, two angles per
  clip where it can. The skill:
  - quotes every run and asks before spending credits;
  - checks each clip against its photo with the new `montage.js frames`
    (the photo beside the clip's first, middle, and last frames), and drops
    any clip that changed the room;
  - labels AI shots with an `[ai]` "AI-animated" badge.

  `references/montage-guide.md` has a prompt library for the moves and
  notes on the models.
- **Client profiles** in `state/clients/<slug>.md` (format in its
  README). Each holds a client's colors, font, logo, sound, contact
  details, and the preferences they've asked for. They're kept out of
  git. A client's video never falls back to your own brand.
- `brand.js` end cards take contact lines, fine print, and a length.
  `compose.js`'s `sonicIdentity()` reads a client's profile. `beats.js`
  exports its track alignment (`alignTrack`). A frontmatter value can hold
  a `#` ("lot #12"), since a comment now starts at ` # `.
- The renderer warns that a background will look soft when the frame
  enlarges it more than 1.25x, filling the frame or shown whole, rather
  than whenever it's under 1080x1920. Blurred backdrops are skipped.

- **3D and pixel-art animation, with voice.** Two templates that draw their
  own frames: `3d.html` (three.js, lit in the brand's colors: floating
  shapes, a phone with your screenshot, feature cards, a bar chart, a coin
  with your logo, a ring tunnel, a globe) and `pixel.html` (an original
  robot hero walking, fighting a boss, opening a chest of coins, leveling
  up, in a 16-color palette, with captions in a game dialog box). Each is
  narrated with word-by-word captions synced to the voice. `compose.js`
  makes either from a script with `style: 3d` or `style: pixel`, one shot
  per line (`[shot: hero src=assets/screen.png]` picks one).
- The renderer seeks pages that draw with WebGL or a canvas frame by frame
  (`window.renderFrame(t)`), serves three.js from `scripts/video/node_modules`
  (now a dependency) so renders work offline, and reports page script
  errors. A shot change counts as a change on screen in the pacing check.
- **Chiptune**, a twelfth genre: a pulse-wave lead, an arpeggio for chords,
  a triangle bass, and noise-channel drums. And five 8-bit sound effects:
  `coin`, `jump`, `powerup`, `blip`, `hurt`.
- `gallery.js` builds a strip of the drawn templates' shots, and can build
  just the strips you name.
- **Narrated videos with synced captions.** `scripts/video/compose.js`
  turns a script of numbered lines into a finished page: a voiceover
  (Kokoro or your own takes), a background per line, scenes timed to the
  voice with cuts on the beat, the hook on screen from the first frame, and
  word-by-word captions synced to the voice. New `narrated.html` template.
- `scripts/video/captions.js`: when each word of a voice line is said,
  from the clip's pauses and the words' lengths (no service; about 50 ms
  from the true word starts on average against synthesized speech), with
  Whisper as an option. `<div class="say auto" data-voice>` gets captions
  in any template, and renders with captions write an `.srt`.
- The renderer prepares voice clips before capturing frames: silence is
  trimmed from both ends, `--voice-lengths` lists each line's start, length,
  and room in its scene, and a line running past its scene is reported.
- `voice.js` writes each line's sentence timings next to its WAV.
- **The hook is on screen from the first frame** in every template (a new
  `now` class), since that frame is the default cover and the swipe
  decision. `--check` and `check.js` now fail a page with a blank first
  frame or first second, or with text that leaves before it can be read,
  and note stretches over 3 seconds where nothing changes.
- **Visual Identity**: colors, a display font, a logo, and a handle saved in
  `brand-voice.md` (asked for in setup), applied by `scripts/video/brand.js`
  (and by `compose.js`), with an end card after the last scene that lands
  with the sonic logo, and contrast warnings.
- **Hook variants**: `data-variant` on a page, and `render.js --variants
  a,b,c` renders one video per hook; `--check` and `check.js` check each.
  `references/hooks.md` has hook patterns by goal.
- **Covers**: `render.js --cover <t>` writes the cover frame and checks it
  against the 3:4 profile-grid crop; `publish_direct.py --cover-ms` sets it
  on TikTok and Instagram, and `--cover-url` gives Instagram a cover image.
- **Your own footage.** `scripts/video/cut.js` turns a talking-head take
  filmed on a phone into a finished video: it cuts out the pauses, times
  captions to the cut, and writes a page with the clip full-frame and its
  own sound, the hook, the music, and the end card. In any page,
  `<video data-audio>` plays a clip's own sound in sync with it, and
  `.say auto[data-clip]` captions it. Screen recordings in the how-to phone
  frame are cut to the screen's shape instead of being cropped to 9:16
  first.
- **Faster renders**: frames render in parallel across browsers (the
  explainer's approach, now shared), with faster screenshots; a 12-second
  template went from 76s to 25s on a 4-core machine. `--draft` makes a
  half-size 15fps check in seconds, and `--batch` renders a week of pages,
  every variant included.
- **Licensed music**: `media.js search --type music` finds Creative
  Commons tracks on Openverse that allow commercial use, records their
  credits, and reports each one's tempo and beat confidence.
- **Learning what works**: `state/video-log.md` records every posted
  video, and `publish_direct.py --metrics` reads its numbers from YouTube,
  Instagram, or TikTok. With about ten posts logged, `short-form-video`
  and `content-calendar` steer formats, hooks, and posting times by the
  account's own results.
- **A shorter README** that leads with a gallery of the templates
  (`docs/gallery/`, rebuilt by `scripts/video/gallery.js`) and a summary
  of making videos, with the long platform and tool sections moved,
  word for word, to `docs/video.md`, `docs/publishing.md`,
  `docs/community-posting.md`, and `docs/outreach.md`. CI now checks
  every link and anchor in the README, docs, and references.
- `short-form-video`'s local-render steps moved to
  `references/video-rendering.md`, and its worked example to
  `references/short-form-video-example.md`, so script-only runs load less.
  `community-post-generator`'s per-platform research moved to
  `references/community-research.md` and its examples to
  `references/community-post-examples.md`.
- `/marketing-skill:marketing-setup` is under 4 KB again, so Codex turns
  it into a skill.
- CI: repo checks (skill frontmatter, command size, paths the skills point
  at), dry-run smoke tests for both publish scripts, templates in sync
  with `build.py`, and `check.js` over every template.
- **Numbers instead of eyeballing**: `scripts/results.py` reads the logs
  and prints what they add up to: posts and removals by community and by
  Go/No-Go verdict, median views, average watch, and 3-second hold by
  video format and hook pattern, and cold email reply rates with a
  two-proportion z-test on the subject-line A/B. Groups under 5 are "too
  few to tell", and the A/B isn't called under 30 sends a side.
  `short-form-video`, `content-calendar`, and `email-outreach` steer by
  its output instead of reading the tables themselves.
- **A post log**: `state/post-log.md` records Reddit, Hacker News,
  dev.to, and other text posts with the verdict they went out under and
  whether they were removed. `community-post-generator` checks it for an
  earlier removal in the same community, and for the same link going to
  several communities at once, before its Go/No-Go, and logs the post
  once it's live.
- `publish_direct.py --metrics` reads Reddit (score, upvote ratio,
  comments, and whether it was removed and by whom) and dev.to
  (reactions, comments, views); `--log` writes the numbers into the
  post's row; `--post-id` takes over from `--video-id`, which still
  works. Every send prints a `Posted:` line with the new post's ID and
  link, and `publish-pipeline` keeps it. A Reddit post refused inside a
  200 response (a rate limit, a missing flair) now fails instead of
  reporting "Posted".
- **An eval against plain Claude**: `evals/` holds seven cases for
  `claude plugin eval`, which runs each with the plugin and without it
  and scores the difference: a No-Go when a subreddit bans
  self-promotion, a post that fits r/saasbuild's rules, the disclosure
  r/buildinpublic asks for, a Show HN that asks for no votes, asking for
  a Discord server's rules, an SEO brief with no made-up search volumes,
  and a battlecard with no invented facts. The latest numbers are in
  `docs/results.md`.
- Every skill's setup step now continues with the placeholder defaults
  when the user has already said to skip setup, instead of asking the 4
  setup questions anyway.
- **Skills fire when they should**: Claude was answering on its own
  when a request looked easy (the subreddit's rules already pasted, only
  a pricing page to go on). Every description now leads with when to use
  it, says why even when it looks easy, and is half as long, so it isn't
  the one dropped when many plugins share Claude Code's skill-listing
  budget. On `trigger-evals/`, the right skill fired in 54 of 54 runs, up
  from 42, and the 5 near misses still fired none. CI holds descriptions
  to 400 characters with the trigger in the first 200.

## 0.7.0 (2026-10-03)

- 22 everyday FYP templates (POV, tier list, text-message skit, storytime,
  and more), meme sound effects, and `check.js`, the QA pass.
- Codex support.
- Voiceover support in the renderer, free local voices with Kokoro
  (`voice.js`), and beat analysis for licensed tracks (`beats.js`).
- A 16:9 explainer video of the plugin (`media/explainer/`).

## 0.6.0 (2026-10-02)

- Real backgrounds (stock photos and clips via `media.js`, or AI images)
  and a per-project sonic identity for rendered videos.

## 0.5.0 (2026-10-02)

- A local video renderer with an original soundtrack (`scripts/video/`).

## 0.4.1 (2026-10-02)

- Better discoverability in skill search and plugin directories.

## 0.4.0 (2026-09-26)

- `short-form-video` for YouTube Shorts, Instagram Reels, and TikTok.

## 0.3.0 (2026-09-26)

- `email-outreach`: personalized daily cold outreach with prospect
  research and deduplication.

## 0.2.0 (2026-09-25)

- Content calendar, three more content skills, and the approval-gated
  publish step.
- `community-post-generator` for Reddit, Product Hunt, Hacker News, Indie
  Hackers, Discord, Slack, Telegram, and dev.to.

## 0.1.0 (2026-09-25)

- The first five marketing skills as a Claude Code plugin.
