# Explainer v6: the launch film, in pictures

The plugin in 29 seconds, with nobody talking and almost nothing to read. A
week's marketing jobs pile up, one line gets typed, and the camera follows
the cursor, now a ball, through all of it: past the jobs, into a machine that
turns out real posts and videos, into the seven days of the week, to a button
nothing gets past until someone presses it, and out to a field of phones.
It's made with the [`launch-film`](../../../skills/launch-film/SKILL.md)
skill, at 1920x1080 and again at 1080x1920.

- `marketing-skill-v6-landscape.mp4`: for YouTube, LinkedIn, X, and a
  website. `marketing-skill-v6-portrait.mp4`: for TikTok, Reels, and Shorts.
  The same scene filmed again for a tall frame, not cropped.
- `poster.jpg` and `preview.webp` (silent) are for the main README.
- `shots.md`: the whole edit, in two lines: the 3D scene (`[3d: run ...]`),
  and the end card.
- `shots.html`, `shots-portrait.html`: the pages `film.js` wrote from it.
  Edit the list and build them again rather than editing these.
- `assets/`: the twelve pictures the machine makes and the phones show.
  Each is a frame of one of the plugin's own templates.

## Why it has so few words

[v5](../v5/README.md) said it in big words: about two-thirds of its running
time was text on a plain ground. The short videos we timed, with about one to
ninety million views each, have between none and 17%. This one has 18%, and
that's the end card. [`visual-design.md`](../../../references/visual-design.md)
has the numbers and what they do and don't show. How those videos are paced
is all that was used: nothing from them is in it.

- **One moving thing to follow** from the first second to the last.
- **One camera, no cuts,** until the end card. It ends inside a phone, on the
  color the end card starts with.
- **It stops twice:** for the line somebody types, and for the button only a
  person presses. The music stops with it.
- **Real pictures.** Everything the machine makes is something the plugin
  made.

## Sound

Every note and effect is a recording of something real, and the drop, the
silences, and the hits come from the scene's own moments. All of it is CC0
([credits](../../../scripts/video/sounds/CREDITS.md)). No AI voice, no
licensed track. Fonts: Archivo and JetBrains Mono, both under the SIL Open
Font License.

## Making it again

From this folder:

```
node ../../../scripts/video/film.js shots.md
node ../../../scripts/video/film.js shots.md --format portrait --out shots-portrait.html
node ../../../scripts/video/render.js shots.html marketing-skill-v6-landscape.mp4
node ../../../scripts/video/render.js shots-portrait.html marketing-skill-v6-portrait.mp4
```

Each takes about eight minutes on a 4-core machine without a graphics card.
To make one for your product, change the line that's typed, the pictures, and
the accent color.
