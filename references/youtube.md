# A YouTube video (16:9)

For a video people sit and watch: a how-to, a build, an explainer, a demo.
One to three minutes is what the renderer is good at; past that, film it and
use this for the parts between. Shorts are vertical and follow
`short-form-video`'s usual steps. An ad that runs before other people's videos
is [`video-ads.md`](video-ads.md).

## Pictures first

The voice says it, so the screen shouldn't say it again. Every line gets a
picture of the thing the line is about: the screen, the object, the result,
hands doing it.

- **One picture per idea, and a new one every three to five seconds.** Give a
  long line two or three (`[bg: a | b | c]`); `max-hold: 3` does it for you.
- **On screen as text:** the subtitles, small, on a dark panel that can be read
  over any picture, and a chapter's name for a few seconds as it starts. Not a
  title over every shot, not the script in big letters.
- **A clip plays whole, once,** and holds its last frame if its line is longer;
  `compose.js` says when. Only a still picture gets a slow zoom.
- **A number, a name, or a command the viewer has to copy** may be written
  out, once, as a graphic (`[gfx: ...]`), while it's being said.
- **Your own material before stock.** A real screen recording beats a stock
  photo of someone at a laptop, every time.

## The shape

| Part | What it does | Rough share |
|---|---|---|
| The result | The finished thing, on screen in the first second, and one line saying what it took | 5 to 10% |
| Chapters | Three to five steps. Each opens on a new kind of picture and ends on something finished | 70 to 80% |
| A look ahead | Before the slowest part, one line on what's coming | one line |
| The answer | The result again, now the viewer knows how | 5% |
| End screen | What to watch next, while the last line is said | 5 to 20 seconds |

Leave out: a logo opening, "hi guys, welcome back", the table of contents
read aloud, and asking for a subscribe before anything has been shown.

## Make it

Start from `templates/youtube.html` (a page to fill in, its scenes drawn, no
voice needed; `youtube-tall.html` is the same video laid out for Shorts) or from a script, which is quicker and narrated:

```
---
title: A month of posts in an hour
format: youtube
voice: am_michael
thumbnail: assets/calendar.png | *One* hour
cta: The same thing for email
end-screen: 10
---
1. This is a month of posts, and it took an hour. [chapter: The result] [bg: assets/calendar.mp4]
2. Start by getting every idea out of your head, good or bad. [chapter: Collect] [bg: sticky notes on a wall | hand writing notebook]
3. Then sort them into three piles. [chapter: Sort] [bg: assets/sorting.mp4]
4. Give each one a day, and stop when the month is full. [chapter: Schedule] [bg: assets/dragging.mp4]
5. That's it. Next, the same thing for email.
```

`node VIDEO/compose.js script.md` writes the page (1920x1080), and next to it:

- `<page>.chapters.txt`, to paste into the description. YouTube shows chapters
  only when there are three or more, in order, the first at 0:00, each at
  least 10 seconds long. `compose.js` says when a list won't count.
- `<page>-thumbnail.jpg`, 1280x720.

`style: 3d` works too, with the brand's mascot presenting.

## The end screen

The last line plays over it, for 5 to 20 seconds (10 by default), so that line
needs no picture: show what matters before it. The end screen has places for two
videos and the Subscribe button, and nothing in them: the videos and the button
themselves are added in YouTube Studio, under End screen, where they can be
dragged onto the places drawn for them. Tell the user to do that when they
upload; it can't be done from the file.

## The thumbnail and the title

Decide both before the script: they're the promise the first five seconds
have to keep.

- **The picture carries the thumbnail:** one subject, close, on a plain
  background, that reads at the size of a thumb. Three words, four at most, and none
  is fine.
- **The words don't repeat the title.** Title: "How I plan a month of posts".
  Thumbnail: "One hour".
- Keep the bottom right corner clear, where YouTube puts the video's length.
  `thumbnail.js` does.
- Offer the user two or three that are really different pictures, not one
  picture with different words: `node VIDEO/thumbnail.js video.mp4@12.5 "One hour" thumb-b.jpg --side right`.
- It shows what's in the video. Never a face, a number, or a result the video
  doesn't have.

## Hand over

The MP4, the thumbnail, the title (three options), a description whose first
two lines say what the video shows, the chapters under it, and the captions
file (`.srt`), which is worth uploading: it's the real words, where automatic
captions guess names wrong.
