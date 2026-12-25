# Sound guide

How a project gets its sound in videos rendered by `scripts/video/render.js`.
`short-form-video`, `launch-film`, the montage skills, and
`/marketing-skill:marketing-setup` read this file to propose a **sonic
identity**: one style, tempo, key, energy, and signature hook, saved in
`references/brand-voice.md` and used for every video. Hearing the same hook
and sound video after video is what makes it recognizable, the way a jingle
works.

## The styles

The renderer writes original music for each video in one of eighteen styles
(`<body data-music>`). None of it is a loop from a library, and there's
nothing to license.

### Played on recorded instruments

Start with these six. They're played on real instruments, recorded note by
note in several takes each (`scripts/video/sounds/`, all released as CC0):
a drum kit, stomps and claps, an upright and an electric bass, an old
upright piano, a string section, marimba and vibraphone. No two hits are
the same take, players come in slightly early or late the way people do,
and every template but the pixel-art one uses one of them.

| Style | What plays | Tempo (default) | Mode | Fits |
|---|---|---|---|---|
| `percussion` | Stomps, group claps, sticks and toms over a bass riff | 96–124 (108) | minor | Launches, hype, type-led films, bold offers |
| `jazz` | Walking upright bass, ride cymbal, finger snaps, piano | 112–144 (126) | minor | Wit, food and drink, confident brands, comedy that isn't loud |
| `soul` | Electric bass, a tight kit, tambourine, piano chops | 94–116 (104) | major | Upbeat, friendly, retail, apps for everyone |
| `piano` | A soft upright piano, cello and violins | 66–88 (76) | major | Founder stories, testimonials, health, care |
| `strings` | Short bows over concert drums | 112–140 (126) | minor | Reveals, big claims, drama |
| `mallets` | Marimba, plucked strings, snaps and a shaker | 98–122 (108) | major | How-tos, explainers, playful products |

They're written to the picture, the way a composer works from a finished
cut:

- **The tempo** is the one, within the style's range, that lands the most
  cuts on a beat (set `data-bpm` to choose it yourself).
- **The drop** (`data-drop`): an intro and a build lead to it, everything
  holds its breath just before, and the beat comes in on the cut.
- **`data-break="8-14"`** thins the music out under a quieter stretch.
  **`data-hush="20-22"`** stops it dead, hands on the strings, and brings it
  all back after.
- **`data-accent="hard"`** on an element has the players hit with it, at the
  element's `--in` (`soft`, `hard`, or `big`; `hard:go` for another of its
  times), while the groove makes way.
- **The end:** the last hit lands on `data-end`, or on the best beat near
  the end, and rings out.

One piece holds up for about 100 seconds. Past that the renderer suggests a
licensed track.

### Synthesized

Twelve are made from scratch in code. They're right where the genre is
electronic to begin with; for a band, a piano, or strings, use a recorded
style instead of `acoustic`, `calm`, or `cinematic`. They repeat the same
few bars, so keep them to videos under about 45 seconds.

| Genre | What it sounds like | Tempo (default) | Mode | Fits |
|---|---|---|---|---|
| `pop` | Bright plucked synth chords, punchy kick and clap, a plucked lead | 110–124 (118) | major | Consumer apps, DTC brands, lifestyle, broad audiences |
| `house` | Four-on-the-floor kick, offbeat open hats, organ stabs, offbeat bass | 120–126 (124) | minor | Fitness, fashion, nightlife, launches, energetic 18–34 audiences |
| `hiphop` | Half-time trap groove, 808 bass, hi-hat rolls, a bell lead | 130–150 (140) | minor | Gen Z, streetwear, gaming, creators, music |
| `acoustic` | Strummed guitar, shaker, snaps, a harp-like lead | 90–110 (100) | major | Food and drink, local business, wellness, travel, handmade |
| `cinematic` | String swells, low impacts, toms, a slow build | 70–100 (90) | minor | Big launches, brand stories, nonprofits, fundraising |
| `tech` | Clean arpeggios, steady kick, an electric-piano lead | 105–120 (112) | major | B2B SaaS, developer tools, fintech, productivity, explainers |
| `lofi` | Dusty electric piano, swung boom-bap drums, vinyl crackle | 75–90 (84) | minor | Study and productivity, creators, coffee and cozy brands |
| `calm` | Soft keys and pad, a held bass, light shaker, a bell lead | 80–96 (88) | major | Testimonials, healthcare, finance, team intros, sensitive topics |
| `phonk` | Cowbell hook, distorted 808 slides, hard hats with rolls, dark strings | 130–150 (140) | minor | Gen Z and Gen Alpha feeds, gaming, cars, fitness, meme edits |
| `jersey` | Jersey club's bouncing kick, chopped synth stabs, tom fills | 135–145 (140) | minor | Dance and trend formats, fashion, beauty, nightlife, Gen Z |
| `funk` | Brazilian funk's tamborzão groove, booming 808, synth stabs, cowbell | 125–135 (130) | minor | High-energy trend formats, sports, streetwear, Gen Z and Alpha |
| `chiptune` | An old game console: a pulse-wave lead, a fast arpeggio for chords, a bouncing triangle bass, noise drums | 130–160 (150) | major | Pixel-art videos (`pixel.html`), gaming, apps and indie products with a playful voice |

`data-music="none"` keeps only the sound effects.

## Picking a sonic identity from the project

Read the project's audience, tone, and product (from `brand-voice.md` and
the project's README) and match them:

| Signal in the project | Leans toward |
|---|---|
| Broad consumer audience, playful or upbeat tone | `soul` or `mallets`, energy 3; `pop` for a brighter, synth sound |
| Professional or technical buyers, "confident, plain-spoken" tone | `percussion` or `jazz`, energy 3; `tech` for a software sound |
| Warm, human, local, or handmade | `soul` or `mallets`, energy 2–3 |
| Trust-first (health, money, care) or a reassuring tone | `piano`, energy 2 |
| Food, drink, hospitality, or a dry sense of humor | `jazz`, energy 2–3 |
| Bold, sporty, or launch-driven | `percussion`, energy 4 |
| Mission-driven, or a big moment | `strings`, energy 3 |
| Young, trend-driven audience (Gen Z, gaming, streetwear) | `hiphop` or `house`, energy 4 |
| Very online Gen Z or Gen Alpha audience, memes welcome in the voice | `phonk`, `jersey`, or `funk`, energy 4 |
| Relaxed, cozy, or creator-focused | `lofi`, energy 2, or `jazz`, energy 1 |
| Gaming, retro, or a playful product whose look is already pixel art | `chiptune`, energy 3 |

- **Mode:** major reads upbeat and warm; minor reads serious, driven, or
  edgy. Use the style's default unless the tone clearly says otherwise.
- **Energy (1–5):** how much plays. 1–2 is sparse, sitting under
  talking-head-style text; 3 is the default; 4–5 brings in every player,
  with more fills and crashes. A single video can move energy up or down one step for its
  type, e.g. +1 for an announcement. The rest of the identity stays fixed.
- **Key:** any; pick one and keep it. Changing key between videos weakens
  recognition more than any other setting.
- **Testimonials and sensitive topics** use `piano` (or `calm`) whatever
  the identity says, so the music never undercuts what someone said. Keep
  the project's key and hook.

Propose two identities, each with one line on why it fits. Render a
preview of each so the user can listen before choosing:

```
node scripts/video/render.js --sample soul preview-a.m4a --motif "1 3 5 3 | 6 5 3 -" --key C --energy 3
node scripts/video/render.js --sample mallets preview-b.m4a --motif "1 2 3 5 | 3 2 1 -" --key G --energy 2
```

Each preview takes a few seconds. Claude can't hear audio, so the user's
ear decides; never call a hook "catchy" on Claude's say-so.

## The hook (`data-motif`)

Two bars of scale degrees. Each bar's notes share it equally, so four
notes are quarter notes and eight are eighths. `'` raises a note an octave,
`,` lowers it, `-` holds the previous note, and `.` is a rest. Bars are
separated by `|`.

The hook is the melody after the drop, and it closes every video as a sonic
logo: its first three notes, then home on the final beat. The synthesized
genres play it on their lead sound; the recorded styles play it on the
vibraphone, the piano, or the violins, once the groove has settled
(`percussion` has no tune, so it plays the sonic logo alone). What makes a
hook stick:
- Short (two bars), and heard more than once.
- Mostly steps, with one leap for character.
- A rhythm you could clap: a rest or held note helps.
- It ends on a stable note (1, 3, or 5), or on 2 if it should feel
  unresolved until the logo.

A library to start from (each synthesized genre's default is marked):

| Hook | Character |
|---|---|
| `1 3 5 3 \| 6 5 3 -` | Bright, rising, friendly (`pop` default) |
| `1 . 3 5 \| 4 3 1 -` | Driving, club (`house` default) |
| `5 . 3 1 \| 2 . 1 -` | Dark, laid back (`hiphop` default) |
| `1 2 3 5 \| 3 2 1 -` | Warm, simple, folk (`acoustic` default) |
| `1 - 5 4 \| 3 - 2 -` | Epic, open-ended (`cinematic` default) |
| `1 5 3 5 \| 6 5 3 2` | Busy, optimistic (`tech` default) |
| `3 . 1 5, \| 1 - . .` | Lazy, nostalgic (`lofi` default) |
| `5 3 2 1 \| 2 - 1 -` | Gentle, reassuring (`calm` default) |
| `1 1 3 1 \| 4 3 1 5,` | Menacing, chant-like (`phonk` default) |
| `1 . 1 3 \| 5 . 4 3` | Bouncy, call-and-response (`jersey` default) |
| `1 3 1 . \| 5, 1 3 .` | Punchy, stop-start (`funk` default) |
| `1 5 3 5 \| 4 6 5 -` | Upbeat, adventurous, game-like (`chiptune` default) |
| `1 1 5 5 \| 6 6 5 -` | Playful, sing-song (kids, games) |
| `5 6 5 3 \| 2 3 1 -` | Confident, jingle-like (retail, food) |
| `3 5 6 1' \| 6 5 3 -` | Soaring, aspirational (education, travel) |
| `1 3 2 4 \| 3 5 4 -` | Curious, stepwise (explainers, science) |

Write your own if none fits. The renderer warns, and carries on without it,
if a hook can't be read.

## Everyday and FYP posts

The everyday formats in `fyp-formats.md` (POV, tier lists, text skits) each
suggest a style that suits the format: `jazz` under a "nobody: / me:"
reveal or a text-message skit, `percussion` under a tier list. They can
borrow that style, but keep the identity's **key and hook**, so the sonic
logo at the end still sounds like the brand. Stay inside what the brand
voice allows: a trust-first brand keeps `piano`, `mallets`, or `lofi` even
on a meme format, and `phonk`, `jersey`, and `funk` only suit a voice that
already welcomes memes.

Pixel-art videos (`pixel.html`, or `compose.js` with `style: pixel`) take
`chiptune` the same way, in the identity's key and hook, so even an
8-bit video ends on the brand's sonic logo. A 3D video keeps the identity
as it is.

### Under the hook

The music's beat drops on the cut out of the hook (`data-drop`), and by
default its intro builds under the hook into it: a few players, a swell or
a riser, and a hit on the drop. `hook-audio: silence` in a
script plays the hook over nothing but the voice and lands the music all at
once on the drop, which makes a serious line, a confession, or a reveal
feel like it matters. Use it for one video in a few, not every one: silence
works by contrast.

## Sound effects

`data-sfx` cues place these on the page's own timing. All are synthesized
originals, so there's nothing to license.

| Sound | What it is | Use it for |
|---|---|---|
| `pop` | A short note that climbs the chord when cues land close together | Words or items appearing |
| `swish` | A quick airy sweep | A card or caption sliding in |
| `whoosh` | A longer sweep | Scene changes, a wipe |
| `tick` | A tick that climbs a scale across a run | Checklists, timers counting down |
| `click` | A UI click | A tap or button press |
| `chime` | Two bell notes in the project's key | A done moment, a soft CTA |
| `ding` | A clean bell | A right answer, a green flag, an S-tier pick |
| `buzzer` | A game-show buzzer | A wrong answer, a red flag, a D-tier pick |
| `boom` | A deep impact with a reverb tail | The punchline, a reveal, a 10/10 |
| `bass` | A sub drop | Under a big moment, with or instead of `boom` |
| `scratch` | A record scratch | The turn in expectation vs reality, "wait, what?" |
| `horn` | An air horn | A hot take, a hype moment; use sparingly |
| `rimshot` | Ba-dum-tss | The joke's last line |
| `fail` | A sad-trombone slide down four notes (about 2s) | A plan going wrong |
| `drumroll` | A 1.5s snare roll | Before a reveal: cue it 1.5s before the hit |
| `ping` | A message notification | Chat bubbles, notifications, comments |
| `typing` | A few keyboard taps | Text being typed, renamed, or edited |
| `shutter` | A camera shutter | Timestamps in a day-in-the-life, photo dumps |
| `cash` | A ka-ching | Getting paid, a sale, a price |
| `glitch` | A digital stutter | An error, a crash, a "system overload" bit |
| `coin` | Two quick 8-bit notes | A pixel-art payoff: coins, a saving, a sale |
| `jump` | A rising 8-bit sweep | The pixel robot jumping, something launching |
| `powerup` | The chord racing up two octaves, 8-bit, in the music's key | Leveling up, an upgrade, a result |
| `blip` | A tiny 8-bit tick | Text appearing in a dialog box, a menu choice; quiet, so a run of them works |
| `hurt` | An 8-bit hit sliding down through noise | The pixel boss taking a hit: the problem being beaten |

One or two meme cues per video is plenty; the rest should be the quiet
ones (`pop`, `swish`, `tick`). Under a voiceover, use fewer still: scene
changes and one or two key moments, about one every 3 seconds at most. Every cue is mixed under the music, and the
whole mix lands at about -14 LUFS, so a cue never jumps out of a feed.

## Licensed tracks instead

The generated music is written for 10 to 30 second videos: it repeats the
same few bars, which works in a short and wears thin past about 45
seconds. For anything longer, use a licensed track; the renderer warns
when a long video doesn't.

For real produced music, put the file in the page's `assets/` folder and
set `<body data-music-src="assets/track.mp3" data-music-start="12">`
(seconds into the track). `data-music-at="4"` brings the music in 4
seconds into the video instead of at the start: for an opening line that
plays alone, or a track shorter than the video, so it can still end with
it. The renderer trims it to the video, fades it in
and out, dips it a few dB under each sound effect, and mixes it to the same
loudness as everything else.

### Cutting to the track's beat

`scripts/video/beats.js` reads a track's rhythm with ffmpeg, locally:

```
node scripts/video/beats.js assets/track.mp3 --align 2.2 --duration 24
```

It prints the tempo, a confidence from 0 to 1, the biggest lifts (a
drop, a chorus, the beat coming in), the `data-music-start` that lands the
biggest lift at `--align` seconds into the video, and every beat and bar in
video time. Use it like this:

- **Confidence 0.5 or more:** set `data-music-start` from it, align the
  lift with the end of the hook, and put scene changes (`--out`) and key
  cues (`--in`) on the printed bar times, or on beats when it says the bars
  are a guess.
- **Under 0.5:** the track has no steady beat (ambient, cinematic, free
  tempo). Don't snap anything to it; time scenes to the voiceover or to
  reading pace.

It was checked against this plugin's own music in eight genres (exact
tempo and beats within a few milliseconds in seven, and a low confidence on
the eighth), plus noise and a sustained pad. You can't hear the result, so
send the user an `--audio-only` render or a short preview to check the
sync.

Only use a track the user has a license for, and record where it came
from, so the credits stay with the video:

```
node scripts/video/media.js credit assets/track.mp3 --source "Pixabay Music" --license "Pixabay Content License" --link "<track page>"
```

Places to get one (check each track's own terms; they vary):
- **Openverse, from here:** `node scripts/video/media.js search "<mood>"
  --type music --out <assets>` finds Creative Commons tracks that allow
  commercial use and changes, saves each one's credit line, and reports
  its tempo and beat confidence, ready for `beats.js`.
- **YouTube Audio Library:** free, in YouTube Studio. Some tracks require a
  credit line, and the license is meant for YouTube.
- **Pixabay Music:** free under the Pixabay Content License, including
  commercial use.
- **Paid libraries** (Epidemic Sound, Artlist, Musicbed): a subscription
  covers social posting for the subscribed accounts.
- **AI music services** (Suno, Udio, ElevenLabs Music): commercial use
  depends on the plan; free tiers often exclude it.
- **Creative Commons** (ccMixter, Free Music Archive, Openverse): needs a
  credit line, and avoid NC (non-commercial) licenses for a business
  account.

Never use a popular song without a license. Platforms mute or claim the
video, even if the clip is short.

**Trending sounds** only exist inside each app. If the user would rather
post with one, they add it in the app and turn the video's own audio down.
Posting through an API can't add one.

## Voiceover

A voice goes on top of the music and effects. Only use the user's own
recording, or a voice they generate with a service they have their own
key for. Never imitate a real person's voice without their permission, and
if the voice is AI-generated, check whether the platform asks for an
AI-content label.

- **One line per file:** record each line of the script separately
  (`voice-1.m4a`, `voice-2.m4a`, ...), put them in `assets/`, and add
  `data-voice="assets/voice-1.m4a"` to the element the line belongs to.
  It plays at that element's `--voice` time, or `--in`. A flubbed line is
  then one quick re-record, and each scene can be timed to its line.
- **One continuous take:** `<body data-voice-src="assets/voice.m4a"
  data-voice-start="0.5">`.
- **What the renderer does:** trims the silence at both ends of each line
  (it starts on its cue, and its length is the speech itself), filters low
  rumble, compresses lightly, and levels every line to the same loudness. The music and effects sit about 7 dB
  under the voice and duck about 10 dB more while someone is speaking.
  The whole mix still lands at -14 LUFS.
- **Recording:** a quiet room (a closet full of clothes works well), the
  phone about 20 cm away and a little off to the side, and the phone's
  voice memo app. Any format ffmpeg reads is fine.
- **Timing:** `render.js <page> --voice-lengths` lists each line's start,
  length, and the room its scene leaves; give each scene its line plus a
  beat. The renderer warns when lines overlap, run past their scene, or run
  past the end. `compose.js` does all of this for a narrated video.
- **Captions:** most people watch muted, so every voiced line should be
  captioned. `<div class="say auto" data-voice="...">` shows the line word
  by word, timed to the clip (see `video-rendering.md`), and the render
  writes an `.srt` file for the platforms' own caption tracks.

### Choosing the voice (never just the default)

`af_heart` is what a video gets when nobody chose, so every video made
that way sounds the same, and like everyone else's. Don't use it because
it's the default. Before the first narrated video, and whenever Video
Setup has no `- Voice:` line, choose with the user:

1. **Say the options in one line:** their own voice (recorded line by
   line, or cloned once through Voicebox), a brand voice designed from a
   description (Voicebox), or a stock voice.
2. **Shortlist to fit the brand**, not the top of the list: who the
   audience is, who presents (a man's voice for a male founder or
   character, a British voice for a UK brand), and the tone in
   `brand-voice.md` (calm and low for finance, bright and quick for a
   consumer app). `voice.js --voices` lists all 28 stock voices, men's
   and British ones included.
3. **Audition three or four that differ** on the video's own first line,
   at the pace it'll run (`--speed 1.05` to `1.15` suits short-form),
   send the files, and let the user pick. You can't hear them.
4. **Save the pick** as `- Voice:` under Video Setup in `brand-voice.md`.
   `compose.js` and `montage.js` read it, so every later video uses it
   without `voice:` in the script. Both print a note when they fall back
   to `af_heart`; treat that note as a step you skipped.

If the user says the voice sounds generic, robotic, or like every other
video, that's this step: offer their own voice or a designed one first,
then a different stock voice.

### A free generated voice

When the user would rather not record, `scripts/video/voice.js` reads the
script with Kokoro, an open-source model (Apache-2.0) that runs locally:
no account, no API key, no cost. One-time setup is `npm install
kokoro-js` in `scripts/video` (about 600 MB), and the first run downloads
the model (about 90 MB) from Hugging Face; after that it works offline.

```
node scripts/video/voice.js --audition samples "The first line of the script."   # four voices, same line
node scripts/video/voice.js script.md --out assets --voice af_heart               # voice-1.wav, voice-2.wav, ...
```

The script file takes numbered lines (`1. ...`) or one paragraph per line.
`--voices` lists all 28 voices with a quality grade; the best are
`af_heart` and `af_bella` (American, female), then `am_michael` and
`am_fenrir` (American, male) and `bf_emma` (British, female). `--speed`
sets the pace (1 is normal). You can't hear the result, so send the
audition files to the user and let them pick. These are synthetic stock
voices, so if a platform asks whether a video uses AI-generated audio, the
answer is yes.

### The user's own voice, cloned, also free

Kokoro's voices are stock voices in English. When the user wants the
video in their own voice without recording every line, or in another
language, `voice.js` can speak through
[Voicebox](https://github.com/jamiepine/voicebox) (MIT), a free desktop
app that runs open voice models (Qwen3-TTS, Chatterbox, LuxTTS, and
others, 23 languages) on the user's own machine and clones a voice from a
few seconds of speech. No account, no API key, no per-use cost, and the
recording never leaves their computer. Claude does the rest through the
app's local address (`http://127.0.0.1:17493`), so the user only installs
it and records one sample.

It works when Voicebox runs on the machine these commands run on: Claude
Code on the user's computer, not a cloud session (there, or without the
app, use Kokoro or their recordings). Check first, and offer it rather
than assume it:

```
node scripts/video/voice.js --voices voicebox      # is it running, and the voice profiles in it
```

If it isn't answering, and the user wants it: they download the app from
the project's GitHub releases (macOS and Windows; Linux builds from
source or runs its Docker image, which answers on port 17600, so set
`VOICEBOX_URL=http://127.0.0.1:17600`), open it, and download one voice
model in its Models tab. The app has to stay open while voices are made.

**Making their voice.** Ask for one clean recording of them talking, 2 to
30 seconds (10 to 20 is best), in a quiet room, no music, in the language
the videos are in; a phone voice memo is fine. Ask whose voice it is: a
clone is only ever of the user, or of someone who told them yes, and
`--my-voice` is how the command records that they said so. Never clone a
voice from a clip of someone else (a celebrity, a competitor, a customer's
testimonial).

```
node scripts/video/voice.js --clone "Maya" --sample me.m4a --my-voice --transcript "What the recording says, word for word."
node scripts/video/voice.js --audition samples "The first line of the script." --voices "voicebox:Maya,af_heart"
node scripts/video/voice.js script.md --out assets --voice "voicebox:Maya"
```

Without `--transcript`, Voicebox transcribes the recording itself; show
the user what it heard. A second `--clone` with the same name adds
another sample to the profile. `--language` takes the language's
two-letter code (`es`, `fr`, `de`, `pt`, `ja`, ...) when it isn't English.

**Creating a voice instead.** When the user has no recording to give, or
wants a brand voice that is nobody's, make one from a description. You
write the description: read `brand-voice.md` (tone, audience, the
presenter) and describe who is speaking, their age, pitch, pace, mood,
and accent, in a sentence or two. It makes a new synthetic voice, so
describe a kind of voice, never a real person ("sounds like" a named
actor or creator is imitation).

```
node scripts/video/voice.js --design "Juno" --describe "a warm woman in her thirties, low and unhurried, a slight smile, neutral American accent"
node scripts/video/voice.js --audition samples "The first line of the script." --voices "voicebox:Juno"
```

Send the audition; if the user wants it different, design another under a
new name with a changed description, and keep the one they pick. It
speaks with the Qwen VoiceDesign model, which the user downloads once in
the app's Models tab (10 languages). The app also has ready-made voices:
`--presets kokoro` or `--presets qwen_custom_voice` lists them, and
`--preset "Aiden" --from qwen_custom_voice:Aiden` makes one a profile.

**Using it.** `voicebox:<profile name>` works anywhere a voice name does:
`--voice` here, `voice:` in a `compose.js` or `montage.js` script, and
the Voice line of Video Setup. A profile the user made in the app
themselves works the same way, including its preset and designed voices.
`--model chatterbox` (or `qwen`, `luxtts`, `kokoro`, ...) picks another
of the app's engines for a profile, and `--instructions "calm, a little
slower"` is a delivery note for the engines that take one (Qwen). Each
sentence is one request, so the captions get exact sentence times as they
do with Kokoro. On a computer with no GPU a line can take a minute; say so
before a long script.

You still can't hear it: send the audition file and let the user judge
whether it sounds like them. A cloned voice is AI-generated audio, so the
platform's AI-content label applies to it as well.
