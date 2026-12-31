# Pick a template

A 31-second vertical film (1080x1920) for TikTok, Reels, and Shorts: one line
goes into a machine, and an ad, a how-to, a skit, a quiz, and a game come out.
Then each one plays, a real moment of a template in
[`scripts/video/templates/`](../../../scripts/video/templates/). No voiceover.
Made with the [`launch-film`](../../../skills/launch-film/SKILL.md) skill.

- `templates.mp4`: the film. `poster.jpg` and `preview.webp` (silent) are for
  the main README.
- `shots.md`: the whole edit, a line a shot. `shots.html` is the page
  `film.js` wrote from it: edit the list, not the page.
- `pictures/`: a frame of each clip, for the machine to make.
- `clips.js`: films the template moments into `assets/` (they're not in the
  repo). `shots/shelf.html` also plays the ones `../v5/wall.js` films.

What the templates say (the invoices, the client) is their placeholder text.
The music is the `mallets` style, played on recorded instruments that are all
CC0 ([credits](../../../scripts/video/sounds/CREDITS.md)). Fonts: Archivo and
JetBrains Mono (SIL Open Font License).

To make it again, from this folder:

```
node ../v5/wall.js
node clips.js
node ../../../scripts/video/film.js shots.md
node ../../../scripts/video/render.js shots.html templates.mp4
```
