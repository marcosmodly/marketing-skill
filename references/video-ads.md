# Video ads (16:9 and 9:16)

For a video someone pays to show, or a post built like one. Every ad comes
in two shapes, from one page each: `ad-NAME-wide.html` (16:9: YouTube before
a video, a website, a TV) and `ad-NAME-tall.html` (9:16: Shorts, TikTok,
Reels). Make both unless the user names one place. They're laid out
separately, so change the words and the pictures in each; never crop one
into the other.

## Which one

| Template | Length | The idea | Use it when |
|---|---|---|---|
| `ad-proof` | 6s | One test, done in front of you, and the product passes | There's one claim you can show and people can check |
| `ad-app` | 15s | One tap: go into the screen, see what it does, come back out | The product is software, or lives on a phone |
| `ad-range` | 15s | Everything on sale at once with its price, then one small story each | A shop, a menu, a set of products or plans |
| `ad-versus` | 25s | Yours against the old way, in three rounds, and it loses one | People need a reason to switch |
| `ad-results` | 25s | Day 1 to day 30, with the day counting in the corner | It works over time: a course, a habit, a treatment |
| `ad-delivery` | 25s | Follow one thing from order to doorstep | A service nobody sees the work of |

None fits? Start from the nearest one and keep its frame: the logo in the
corner, one picture after another, the last card.

## What the ads people watch have in common

From timing fifteen videos on brands' own TikTok pages, with 300,000 to 53
million plays each (the ones over a million are listed in `docs/video.md`):

- **The product is there from the first frame,** in nearly all of them. Not a
  logo opening: the thing, in use or in trouble.
- **One idea carries the whole ad.** One test repeated, one count going up,
  one thing being passed along. If the idea takes two sentences to say, it's
  two ads.
- **Pictures do the telling.** Words are two to five at a time, always on a
  picture. The only frame with nothing but words is the last one.
- **Either cut often or don't cut.** The fast ones change picture every one to
  two seconds; the others hold one shot where something keeps happening.
- **It ends on the product, its name, and one thing to do.** Hold it for three
  seconds or more, five in a 25-second ad.

## Lengths and places

Check the current limits in the ad account before the user spends money; the
YouTube ones are Google's as of December 2026.

| Where | Shape | Length |
|---|---|---|
| YouTube bumper (can't be skipped) | 16:9 | up to 6s |
| YouTube, can't be skipped | 16:9 | 7 to 15s, up to 30s on a TV |
| YouTube, can be skipped after 5s | 16:9 | any; make the point before 0:05 |
| Shorts | 9:16 | the first 60s play; Google suggests 10 to 30s when you want a click |
| TikTok and Reels | 9:16 | the ones timed for this guide ran 9 to 64s; start at 15s |

- **Before 0:05** a skippable ad has to have shown the product, its name, and
  what it's for, because that's all most people will see.
- **Where words can go.** On 16:9, YouTube puts its own button bottom left and
  Skip bottom right: keep both corners clear. On 9:16, stay between y 150 and
  1450 and off the right-hand 120 pixels.
- Some people will see it muted. Watch it once without sound: it should still
  say what the product does.

## Fill it in

1. Agree on the idea in one sentence: "someone who watches this will ___".
   Then which template, the offer, the button, and where it links.
2. Ask for the logo (SVG or a transparent PNG) and the product itself: photos
   cut out from their background, or real screens. Near the top of each page a
   `<symbol id="logo">` and, where there is one, a `<symbol id="product">` hold
   them, and every shot uses those, so each is swapped once.
3. Copy both shapes to `state/videos/` and rewrite them to the user's product.
   The drawings are stand-ins. A shot can hold a real photo or clip instead:
   `<img class="bg-media" src="assets/...">` inside a `.pic`.
4. Three to five words over the first picture, the name in the corner, the
   last card's line and button. Nothing else, unless a number is the point.
5. After moving anything: `python3 scripts/video/onbeat.py <page>`, then
   `node scripts/video/render.js <page> --check`, then look at `--stills`.

## What has to be true

- **A test is a real test.** Don't show the product surviving something it
  wouldn't.
- **Compare with a habit or an old way of doing it**, not a named rival,
  unless the user has proof for every claim. Give the other side a round it
  really wins.
- **Results are a real customer's,** used with permission, and usual. If
  theirs beat most people's, say so on screen.
- **Prices, delivery times, and "free"** match the page the button opens.
- Copy how an ad you like is built, never its footage, music, words, or
  characters.
