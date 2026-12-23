# Realistic video

Getting generated shots and talking avatars to sit next to real footage, and
knowing when not to use them. `scripts/video/realism.js` writes the prompts,
finishes the clips, and checks avatars; `slop.js --clip` checks a shot.
[`ai-slop.md`](ai-slop.md) covers the rest of the video.

Generating anything here spends the user's credits on a connected tool
(Higgsfield, Runway, Figma Weave, HeyGen, and so on). Ask first, with the
quote, every time. The prompts, checks, and finishing are free and local.

## First: should it be generated at all?

| The shot | Use |
|---|---|
| The product, the shop, the app, the team, a customer, a result | **Never generated.** The user's photo, clip, or screen recording. A made-up version of the real thing is a false claim |
| Something they could film on a phone in five minutes | A phone. It's free, and it's the most realistic thing there is |
| A place, a mood, a small action nobody can film today | A generated shot, two to four seconds |
| Readable words, a screen, a logo | Real ones, laid over the shot (`[gfx: ...]`, compose.js captions) |
| A presenter, and the user won't be on camera | A talking avatar (below), or a voiceover over real pictures |
| A presenter who doesn't need to look real | The 3D mascot or the user's own character: free, and clearly animated |

## The shots file

One file for the whole sequence. The person, the place, and the light are
written once and repeated word for word in every prompt, which is what keeps
them the same from shot to shot:

```
---
subject: a baker in her fifties, grey curls tied back, navy apron, flour on her forearms
place: a narrow bakery kitchen, steel counter, bread racks behind her, one tray askew
light: a window on the left, one warm bulb over the counter
camera: phone
format: 9:16
---
1. She slides a tray of loaves out of the oven. [size: medium] [sec: 4]
2. Steam lifts off one loaf as she taps its base. [size: close] [sec: 3] [move: still]
3. She pulls the blind up in the window. [size: wide] [sec: 3] [place: a small shop front on a quiet street, a crate by the door] [light: grey early daylight] [from: assets/shop-front.jpg]
```

`camera:` is `phone`, `handheld`, `tripod`, `documentary`, or `film`.
`[size:]` is `wide`, `medium`, `close`, `detail`, or `over`. `[move:]` is
`still`, `push`, `pull`, `pan`, or `follow`. `[from:]` starts a shot from a
real photo. `[place:]`, `[light:]`, `[camera:]`, and `[subject:]` change the
shared one for a single shot.

```
node scripts/video/realism.js prompt state/videos/bakery-shots.md
```

prints two prompts a shot, and says what to change before paying for it.

### What makes the difference

- **A picture first, then motion.** Make the first frame as an image, pick
  the best of four, fix it, and animate that. It's cheaper than video, and
  the picture is where most of the realism is won or lost.
- **Start from a real photo when there is one** (`[from:]`): the user's
  counter, street, or hands. The model then has something true to hold on to.
- **Name where the light comes from.** Even light from everywhere is what
  people notice first.
- **Ask for a camera, not for quality.** "Cinematic, 8K, hyperrealistic,
  masterpiece" asks for the generated look, so the prompt drops those words.
  A lens, a height, and an auto exposure slightly off ask for a photograph.
- **Something out of order.** A tray askew, a creased sleeve, a mug from
  earlier.
- **One action a shot, two to four seconds.** Two actions is two shots.
- **Different sizes.** A wide, a medium, and a close cut together. Three
  mediums don't.
- **Leave out what models get wrong:** readable words, crowds, mirrors,
  fingers doing fine work.

## Check each clip before it's used

```
node scripts/video/slop.js shot-1.mp4 --clip
```

It fails a clip whose frames freeze, repeat (a low frame rate stretched), or
flicker, and points out a cut inside the take, a picture that goes soft
towards the end, a small frame size, and a shot held too long. It writes a
sheet; look at it for what can't be measured: fingers, teeth, lettering,
feet on the ground, people in the background, shadows that agree with the
light. Then watch the shots in a row: the same person in the same clothes in
the same room.

Keep the good part of a clip rather than the whole of it. Throw away a shot
that's wrong; a viewer who sees one bad hand stops believing the others.
Tell the user what was thrown away and what a new one costs.

## Finish it

Generated clips come back too clean, too smooth, and silent. So does a cut
between one of them and a phone clip.

```
node scripts/video/realism.js finish shot-1.mp4 --from 0.4 --to 3.6 --room
```

| Option | Does | Default |
|---|---|---|
| `--from`, `--to` | Cuts the ends, where shots drift most | the whole clip |
| `--grain` | A camera's grain | 5 |
| `--sway` | A hand's small movement; 0 for a tripod shot | 0.5 |
| `--glow` | Highlights that spread a little | 0.25 |
| `--tone` | `soft` lifts the blacks and calms the color, or `none` | soft |
| `--room` | Quiet room tone, for a clip with no sound | off |

It writes `<clip>-finished.mp4`, marked in the file as containing
AI-generated footage. Give every shot in a sequence the same settings, then
use them as any clip: `[bg: ...]` in a compose.js script, or shots in a
`montage.js` script with `[ai]` on them. If the user has a real sound for the
place (the oven door, the street), it beats room tone.

**It's a finish, not a repair.** Grain doesn't fix a sixth finger.

## A talking avatar

The avatar tool makes the talking clip; what makes it watchable is how little
of it is on screen.

1. **Who.** A stock avatar whose license allows ads, or the user's own, made
   with their consent. Never a real person who didn't agree, and never a
   made-up customer: an avatar doesn't give testimonials.
2. **The script,** in how people talk: contractions, one idea a sentence, a
   sentence that starts with "So". Run `slop.js --text` on it.
3. **The voice.** The user's own recording driving the avatar beats a
   generated voice. A dry studio voice in a kitchen is a tell: pick a room
   and a voice that match.
4. **Short takes.** One take a line or two, 5 to 8 seconds, instead of one
   long one: gestures loop on long takes, and a bad one costs less to make
   again. Vary the framing (a medium, then closer) and, where the tool has
   them, the gestures.
5. **Check each take:**

   ```
   node scripts/video/realism.js avatar take-1.mp4 --face 0.3,0.2,0.4,0.25
   ```

   It fails a take whose performance loops, where only the face moves, or
   that has no sound, and writes `take-1-mouth.jpg`: the mouth at the four
   loudest moments over the four quietest. The top row should be busier. The
   lip-sync itself is judged by eye: the lips meet on every m, b, and p.
6. **Cut it like a take.** `cut.js` for the captions, punch-ins, and b-roll.
   Change something every three to five seconds, and keep the avatar on
   screen for under half of the video: open on it, cut to the real product
   while it talks, come back for the CTA. The real pictures are what the
   viewer came for.

If it still looks wrong, say so and offer the alternatives: the user's voice
over real pictures, ten seconds of the user on their own phone, or the
animated character.

## The label

A realistic AI scene, voice, or person gets the platform's AI label when it's
posted. Always, whatever the finish does. TikTok, YouTube, and Instagram ask
for it. `publish_direct.py --ai-generated` sets it on all three; posting by
hand, the user switches it on in the app. Finishing or cutting a clip can drop the content
credentials the generator attached, so don't count on the platform to find
out by itself.

- No real person's face or voice without their consent.
- No generated customer, review, result, or product.
- No generated news, disaster, or public figure.
- The label isn't needed for motion graphics, pixel art, or the 3D mascot,
  which are plainly animated.
