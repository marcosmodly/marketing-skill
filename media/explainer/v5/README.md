# Explainer v5: the launch film in words

[v6](../v6/README.md) has taken this one's place: the same idea, told in
pictures.

The plugin in 42 seconds, with nobody talking: a few big words at a time,
cut on the beat against close-ups of what the skills really write. It's
made with the [`launch-film`](../../../skills/launch-film/SKILL.md) skill,
at 1920x1080 and again at 1080x1920.

- `marketing-skill-v5-landscape.mp4`: for YouTube, LinkedIn, X, and a
  website. `marketing-skill-v5-portrait.mp4`: for TikTok, Reels, and
  Shorts, reframed shot by shot instead of cropped. Same soundtrack.
- `shots.md`: the whole edit. Each line is a shot: its words, how many
  beats it holds, its color, its framing, and what the music does there.
- `shots.html`, `shots-portrait.html`: the pages `film.js` wrote from it.
  Edit the list and build them again rather than editing these.
- `shots/`: the close-ups. The research, the post, and the newsletter are
  the ones in [EXAMPLE.md](../../../EXAMPLE.md), and the wall is 30 real
  moments of the plugin's templates. Northwind Cloud is a made-up company.
- `carousel.md`, `assets/slides/`: the same post as a five-slide carousel,
  made with the same tool.
- `assets/score.js`: the film's own soundtrack, note by note, as `render.js
  --handoff` lists it. The "Score." shot draws it, so the lines you see are
  the notes you're hearing.

## How it's edited

The cut lengths, the levels, and the use of silence follow eight published
videos, launch films and TikToks from companies and motion designers,
measured with `reference.js`. Nothing from them is in it.

- **One idea a shot,** in a few words, then the thing itself.
- **The size changes on nearly every cut:** a word that fills the frame, a
  small line in an empty one, a page close enough to read.
- **It speeds up, then stops.** Eight jobs go by in three seconds; "Or just
  ask." sits alone. The music drops out twice, for the two things somebody
  types, and comes back on Enter.
- **30 plain cuts, one push.** The only whoosh in the film is on the push,
  because that's the only cut where something flies past.
- **Motion blur** on everything fast, as a camera would have it.
- **The longest hold is the ask:** five seconds on two commands.

## Sound

Every note and every click is a recording of something real: stomps, group
claps, sticks, toms, a bass, a keyboard, a pencil, paper. `score.js` wrote
the part for this cut, so the hits land on the words. The recordings are all
CC0 ([credits](../../../scripts/video/sounds/CREDITS.md)), so there's
nothing to credit when you post it. No AI voice, no licensed track.

Fonts: Archivo and JetBrains Mono, both under the SIL Open Font License.

## Making it again

From this folder:

```
node wall.js
node ../../../scripts/video/film.js carousel.md --out assets/carousel.html
node ../../../scripts/video/render.js assets/carousel.html --slides --outdir assets/slides
node ../../../scripts/video/film.js shots.md
node ../../../scripts/video/film.js shots.md --format portrait
node ../../../scripts/video/render.js shots.html marketing-skill-v5-landscape.mp4
node ../../../scripts/video/render.js shots-portrait.html marketing-skill-v5-portrait.mp4
```

`wall.js` films the 30 template moments (they're not in the repo; about three
minutes the first time), and later only the ones whose template has changed.
After changing the timing in `shots.md`, refresh the notes the "Score." shot
draws before the last two:

```
node ../../../scripts/video/render.js shots.html assets/sound.m4a --audio-only --handoff
node -e "const fs = require('fs'); fs.writeFileSync('assets/score.js', 'window.SCORE = ' + fs.readFileSync('assets/sound-timeline.json', 'utf8') + ';\n')"
```

Each film takes about six minutes on a 4-core machine.
