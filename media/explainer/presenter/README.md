# Your presenter

A 37-second film for anyone who'd rather not be on camera: the plugin's 3D
robot walks in, waves, points at a screen, holds up an app, and dances, then
another character takes its place. No voiceover. Made with the
[`launch-film`](../../../skills/launch-film/SKILL.md) skill and the
[3D template](../../../scripts/video/templates/3d.html), at 1920x1080.

- `presenter.mp4`: the film. `poster.jpg` and `preview.webp` (silent) are for
  the main README.
- `shots.md`: the whole edit, a line a shot. `shots.html` is the page
  `film.js` wrote from it: edit the list, not the page.
- `clips.js`: writes `stage.html`, the eight 3D shots, and films each into
  `assets/` (the clips aren't in the repo).

The second character is RobotExpressive by Tomás Laulhé, with changes by Don
McCurdy (CC0). It isn't in the repo either: put `RobotExpressive.glb` from
three.js's
[examples](https://github.com/mrdoob/three.js/tree/r186/examples/models/gltf/RobotExpressive)
in `assets/`, or your own character (`docs/video.md` says what works).

The music is the `jazz` style, played on recorded instruments that are all
CC0 ([credits](../../../scripts/video/sounds/CREDITS.md)). Fonts: Archivo and
JetBrains Mono (SIL Open Font License).

To make it again, from this folder:

```
node clips.js
node ../../../scripts/video/film.js shots.md
node ../../../scripts/video/render.js shots.html presenter.mp4
```
