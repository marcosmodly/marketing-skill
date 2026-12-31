# One post, everywhere

A 27-second film: one line goes into a machine, and a LinkedIn post, an X
thread, and a newsletter come out. No voiceover. Made with the
[`launch-film`](../../../skills/launch-film/SKILL.md) skill, at 1920x1080.

- `one-post.mp4`: the film. `poster.jpg` and `preview.webp` (silent) are for
  the main README.
- `shots.md`: the whole edit, a line a shot. `shots.html` is the page
  `film.js` wrote from it: edit the list, not the page.
- `assets/`: the same three as pictures, for the machine to make.
- `shots/`: the close-ups. The LinkedIn post and the newsletter are the
  example in
  [`content-repurposer`](../../../skills/content-repurposer/SKILL.md). The
  thread was written for this film from the same facts, in that skill's
  format. The company is made up. (`source.html`, the announcement they all
  came from, isn't in this cut.)

The music is the `soul` style, played on recorded instruments that are all
CC0 ([credits](../../../scripts/video/sounds/CREDITS.md)). Fonts: Archivo and
JetBrains Mono (SIL Open Font License).

To make it again, from this folder:

```
node ../../../scripts/video/film.js shots.md
node ../../../scripts/video/render.js shots.html one-post.mp4
```
