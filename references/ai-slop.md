# Not AI slop

What makes people scroll past a video (or a post) because it looks like a
machine made it and nobody checked, and what to do instead.
`scripts/video/slop.js` measures what can be measured; the rest is a short
list to go through by eye. Every video skill runs it before a video is shown
as finished, and the writing skills run its `--text` check on copy.

**What it is and isn't.** The tells below come from looking at the videos
this plugin made, at generated clips, and at what editors and viewers
commonly point to. They aren't a measured score, and a clean run doesn't
promise that nobody will notice. It also isn't for hiding that something is
AI: a realistic AI scene, voice, or person still gets the platform's AI
label ([`realistic-video.md`](realistic-video.md), "The label").

## The one rule

**Put one real thing in it.** The user's product on screen, their place,
their face, their voice, a number from their own records, something a
customer said. It's the one thing a generator can't know, and it does more
than every fix below put together. If a video has none, ask for one before
polishing anything.

## Running it

```
node scripts/video/slop.js state/videos/my-video.md        the script, before it's voiced
node scripts/video/slop.js state/videos/my-video.html      the page, before it's rendered
node scripts/video/slop.js state/videos/my-video.mp4       the render, and a sheet to look at
node scripts/video/slop.js shot.mp4 --clip                 one generated shot
node scripts/video/slop.js --text caption.txt              a caption, a post, an email
```

- **Fix** is a known tell. The check exits 1 until it's gone.
- **Look** is often a tell and sometimes a choice. Keep it only when you can
  say why, in a few words, to the user.
- **By eye** is what no script can judge. Read the sheet it writes
  (`<name>-look.jpg`) and answer each line honestly. "I didn't check" is an
  answer; "fine" without looking isn't.

Run it on the script first. A stock phrase costs nothing to change there,
and a new voiceover and a new render after.

## The words

| Tell | Instead |
|---|---|
| Stock phrases: "game-changer", "unlock the power", "in today's fast-paced world", "say goodbye to", "take your X to the next level", "seamless" | What it does, for whom, in the words that person uses |
| "It's not just X, it's Y" | Y |
| A question answered at once: "The result?", "The best part?" | The answer |
| Three clipped fragments: "Fast. Simple. Powerful." | The one that matters, as a sentence |
| Em dashes in captions and posts | A period or a comma |
| An emoji at the start of every line | Plain lines |
| Every line the same length | One of three words, one that runs on |
| Benefits anyone could claim: "save time and money" | How much, or what exactly |
| "Whether you're a founder or a freelancer" | The one it's for |
| Nothing specific from start to end | A name, a price, a day, a place |

Read it aloud once. A line you'd be embarrassed to say to a customer across
a counter is a line to rewrite.

## The look

| Tell | Instead |
|---|---|
| Blurred glowing orbs, purple-to-blue gradients, gradient-filled words, frosted glass | A flat ground, a real picture, or a texture. The templates' grounds (`.field` with `f-accent`, `f-ink`, `f-paper`) are built for this |
| Small type floating in an empty frame | Type that fills the width (`huge`), or a picture of the thing |
| Every scene centered | Hang it off the left edge, and center the one that deserves it |
| One background from start to end | Change the ground where the argument turns |
| The template's own colors, font, or sample copy | `brand.js` with the Visual Identity, or a look (`look.js`) |
| The font every tool defaults to | The brand's, or a display face with a voice |
| Stock pictures of ideas: handshakes, "technology background", smiling teams | The actual thing in the line, searched for with a place and a time of day |

## The motion

| Tell | Instead |
|---|---|
| Everything fades up the same way | A move that fits the word: `lift` for a headline, `slam` for the one that lands, `swell` for a number, `swipe` for a list. And let some things simply be there |
| Scenes all the same length | Hold the one that matters, clip the rest |
| Cuts like a metronome | On the music is good; on every bar is a slideshow |
| Something always wobbling | Still, then one move that means something |
| Moves that stop dead or float forever | A fast start and a soft landing (`--e-out`, `--e-spring`) |

## The voice and sound

- **The default narrator** (`af_heart`) is one of the most-heard AI voices
  there is. The user's own recording beats every generated voice, even from
  a phone; next best is another voice, a little slower or faster, chosen by
  ear.
- **Silence between lines** that drops to nothing. No real room is that
  quiet: keep music or room tone under it.
- **Names and numbers** said wrong. Write them the way they sound.
- **Music that never changes.** Let it drop out for the line that matters.

## Generated footage and avatars

These have their own tells (hands, lettering, a face that drifts, a gesture
that loops) and their own guide: [`realistic-video.md`](realistic-video.md).

## The last look

Before calling a video done:

1. Mute it. Does the first second say what it is and who it's for?
2. Pause on each scene. Could any brand post this one? Then it isn't
   finished.
3. Find the real thing in it. Name it to the user.
4. Listen once without looking.
5. Say what's left: any "Look" you kept and why, and anything you couldn't
   check (you can't hear it; the user has to).
