#!/usr/bin/env python3
"""Builds the self-contained template pages in this folder from one shared base.

Every template carries the same base styles (canvas, safe area, entrances,
type scale, count-ups, background layer, and the everyday/FYP kit), so edit
them here and run `python3 build.py` rather than hand-editing 33 copies.
The eight marketing templates are defined below; the 22 everyday ones are in
fyp.py; the YouTube one is in youtube.py; and the two that draw their own frames, 3D and pixel art, are in
scene3d.py and pixel.py, with what they share in drawn.py (the 3D mascot,
and the desk and title shots, are in mascot.py; the launch film's one-take
world is in world.py). Write times as they read
best: onbeat.py moves each one, by a fraction of a beat, onto the music.
Each page is still fully self-contained after building, so the skill can
copy any one of them.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from drawn import chunked  # noqa: E402
from onbeat import FADE_LEAD, FIELD_LEAD, on_beat_at, on_the_beat, show  # noqa: E402  (scripts/video/onbeat.py)

OUT = sys.argv[1] if len(sys.argv) > 1 else HERE

POINTER = """
  Page conventions (canvas, safe area, timing vars, backgrounds, data-sfx
  cues, music, assets): see the comment at the top of promo.html."""

TEMPO = """

  {beat} Recorded music takes its tempo from
  the cuts and the sounds, so after changing times run onbeat.py on the page: it
  puts everything back on the beat."""

HEAD = """<!doctype html>
<!--
{doc}
-->
<html>
<head>
<meta charset="utf-8">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&family=Inter:wght@500;600;700;800&family=JetBrains+Mono:wght@500&family=TikTok+Sans:wght@500..900&family=Noto+Color+Emoji&family=Caveat:wght@700&display=block">
<style>
  :root {{
{palette}
    --paper: #f5f6f7; --paper-ink: #121317;
    /* display type: the family, its width (Archivo runs 62%-125%), and a size factor that goes with that width */
    --font-disp: "Archivo"; --disp-w: {disp_w}; --disp-k: {disp_k}; --disp-lh: {disp_lh}; --disp-ls: {disp_ls};
    /* easing: a spring that overshoots and settles, a fast start with a long settle, and an exit that speeds up */
    --e-spring: linear({spring});
    --e-out: cubic-bezier(.16,1,.3,1);
    --e-exit: cubic-bezier(.6,0,.9,.35);
  }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{ width: 1080px; height: 1920px; overflow: hidden; background: var(--bg); }}
  body {{ font-family: "Inter", "Liberation Sans", "Noto Color Emoji", sans-serif; color: var(--text); position: relative;
          --accent0: var(--accent); --on0: var(--on-accent); }}

  /* grounds: one flat color field per scene, wiping in on the cut, with one big shape cropped by the
     frame in the bands the platforms' buttons and captions cover. A picture in any .bg slot turns
     them all to the plain base color. f-ink (the base), f-accent, f-paper (light), f-a and f-b (tones). */
  .field {{ position: absolute; inset: 0; overflow: hidden; background: var(--bg); --shape: var(--accent);
           animation: var(--wipe, fieldUp) .5s cubic-bezier(.76,0,.18,1) var(--in) both; }}
  .field.first {{ animation: none; }}
  .f-accent {{ background: var(--accent); --shape: var(--bg); }}
  .f-paper {{ background: var(--paper); --shape: var(--accent); }}
  .f-a {{ background: var(--tone-a); --shape: color-mix(in oklab, var(--tone-a) 84%, #fff); }}
  .f-b {{ background: var(--tone-b); --shape: color-mix(in oklab, var(--tone-b) 84%, #fff); }}
  .w-left {{ --wipe: fieldLeft; }} .w-right {{ --wipe: fieldRight; }} .w-iris {{ --wipe: fieldIris; }}
  @keyframes fieldUp    {{ from {{ clip-path: inset(100% 0 0 0); }} to {{ clip-path: inset(0); }} }}
  @keyframes fieldLeft  {{ from {{ clip-path: inset(0 0 0 100%); }} to {{ clip-path: inset(0); }} }}
  @keyframes fieldRight {{ from {{ clip-path: inset(0 100% 0 0); }} to {{ clip-path: inset(0); }} }}
  @keyframes fieldIris  {{ from {{ clip-path: circle(0 at 50% 46%); }} to {{ clip-path: circle(115% at 50% 46%); }} }}
  .field i {{ position: absolute; display: block; background: var(--shape);
             animation: shapeIn .9s var(--e-out) calc(var(--in) + .12s) both, shapeDrift var(--dur, 6s) linear var(--in) both; }}
  .field.first i {{ animation: shapeDrift var(--dur, 6s) linear 0s both; }}
  @keyframes shapeIn {{ from {{ translate: 0 420px; }} to {{ translate: 0 0; }} }}
  @keyframes shapeDrift {{ from {{ transform: none; }} to {{ transform: translateX(var(--drift, -70px)) rotate(var(--turn, 0deg)); }} }}
  .sh-disc i {{ width: 820px; height: 820px; border-radius: 50%; right: -190px; bottom: -430px; }}
  .sh-ring i {{ width: 980px; height: 980px; border-radius: 50%; left: -330px; bottom: -590px; background: none; border: 130px solid var(--shape); --drift: 80px; }}
  .sh-arches i {{ left: -160px; right: -300px; bottom: -40px; height: 300px; --drift: 90px;
                 background: radial-gradient(circle at 50% 100%, var(--shape) 0 232px, transparent 234px) 0 100% / 500px 300px repeat-x; }}
  .sh-corner i {{ width: 760px; height: 760px; border-radius: 50%; right: -380px; top: -400px; --drift: -50px; }}
  .field.sh-corner:not(.first) i {{ animation-name: cornerIn, shapeDrift; }}
  @keyframes cornerIn {{ from {{ translate: 380px -360px; }} to {{ translate: 0 0; }} }}
  .sh-band i {{ left: -200px; right: -200px; bottom: -120px; height: 420px; rotate: -7deg; --drift: 60px; }}
  .sh-none i {{ display: none; }}
  body:has(.bg-media) .field {{ background: var(--bg); }}
  body:has(.bg-media) .field i {{ display: none; }}
  /* the text colors that go with a scene's ground (build.py adds the class that matches the field) */
  body:not(:has(.bg-media)) .on-accent {{ --text: var(--on0); --muted: var(--on0); --accent: var(--on0); --on-accent: var(--accent0);
             --card: color-mix(in oklab, var(--accent0) 86%, var(--on0)); --line: color-mix(in oklab, var(--accent0) 62%, var(--on0)); color: var(--text); }}
  body:not(:has(.bg-media)) .on-paper {{ --text: var(--paper-ink); --muted: #575a63; --accent: var(--accent-ink); --on-accent: #fff; --card: #fff; --line: #d5d8de;
             --ok: #11713f; --bad: #b92b25; --warn: #8a5a00; color: var(--text); }}
  /* on the accent itself, the key words are set in a block of the opposite color */
  body:not(:has(.bg-media)) .on-accent > :is(.huge, .big, .mid, .quote).accent {{ align-self: flex-start; background: var(--on0); color: var(--accent0); padding: .02em .14em .06em; margin-left: -.14em; }}
  /* and on the light ground, in ink on a block of the accent */
  body:not(:has(.bg-media)) .on-paper > :is(.huge, .big, .quote).accent {{ align-self: flex-start; background: var(--accent0); color: var(--on0); padding: .02em .14em .06em; margin-left: -.14em; }}
  body:not(:has(.bg-media)) :is(.on-accent, .on-paper).center > :is(.huge, .big, .mid, .quote).accent {{ align-self: center; margin-left: 0; }}

  /* scenes: content kept inside the platform-UI safe zone */
  .scene {{ position: absolute; left: 90px; right: 150px; top: 330px; bottom: 470px;
           display: flex; flex-direction: column; justify-content: center;
           animation: var(--exit, sceneOut) .28s var(--e-exit) var(--out, 999s) forwards; }}
  .x-left {{ --exit: sceneLeft; }} .x-right {{ --exit: sceneRight; }} .x-cut {{ --exit: sceneCut; }}
  @keyframes sceneOut   {{ to {{ opacity: 0; transform: translateY(-90px); }} }}
  @keyframes sceneLeft  {{ to {{ opacity: 0; transform: translateX(-140px); }} }}
  @keyframes sceneRight {{ to {{ opacity: 0; transform: translateX(140px); }} }}
  @keyframes sceneCut   {{ 0%, 70% {{ opacity: 1; }} 71%, 100% {{ opacity: 0; }} }}

  /* entrances. Pick by what the thing is: .lift (a headline line rising out of its own baseline), .slam (one
     word that lands), .swell (a word growing from thin to heavy), .swipe (revealed left to right, as it's
     read), .pop (a small object: a badge, an icon), .rise, .slide, .fade. One scene, one or two of them.
     .gone also leaves at its own --out */
  .pop   {{ animation: popIn .6s var(--e-spring) var(--in) both; }}
  .rise  {{ animation: riseIn .6s var(--e-out) var(--in) both; }}
  .slide {{ animation: slideIn .55s var(--e-out) var(--in) both; }}
  .fade  {{ animation: fadeIn .4s ease-out var(--in) both; }}
  .lift  {{ animation: liftIn .62s var(--e-out) var(--in) both; }}
  .slam  {{ animation: slamIn .34s cubic-bezier(.2,.9,.25,1) var(--in) both; }}
  .swell {{ animation: swellIn .7s var(--e-out) var(--in) both; }}
  .swipe {{ animation: swipeIn .55s cubic-bezier(.65,0,.2,1) var(--in) both; }}
  .gone  {{ animation: fadeIn .35s ease-out var(--in) both, fadeOut .3s ease-in var(--out) forwards; }}
  @keyframes popIn   {{ from {{ opacity: 0; transform: scale(.72) translateY(26px); }} 30% {{ opacity: 1; }} to {{ opacity: 1; transform: none; }} }}
  @keyframes riseIn  {{ from {{ opacity: 0; transform: translateY(64px); }} 45% {{ opacity: 1; }} to {{ opacity: 1; transform: none; }} }}
  @keyframes slideIn {{ from {{ opacity: 0; transform: translateX(190px); }} 45% {{ opacity: 1; }} to {{ opacity: 1; transform: none; }} }}
  @keyframes liftIn  {{ from {{ opacity: 0; clip-path: inset(0 -20% 100% -20%); transform: translateY(100%); }} 1% {{ opacity: 1; }} to {{ opacity: 1; clip-path: inset(-20% -20% -20% -20%); transform: none; }} }}
  @keyframes slamIn  {{ from {{ opacity: 0; transform: scale(1.55); }} 40% {{ opacity: 1; }} to {{ opacity: 1; transform: none; }} }}
  @keyframes swellIn {{ from {{ opacity: 0; font-weight: 150; }} 30% {{ opacity: 1; }} to {{ opacity: 1; }} }}
  @keyframes swipeIn {{ from {{ opacity: 0; clip-path: inset(-20% 100% -20% -5%); }} 1% {{ opacity: 1; }} to {{ opacity: 1; clip-path: inset(-20% -5% -20% -5%); }} }}
  @keyframes fadeIn  {{ from {{ opacity: 0; }} to {{ opacity: 1; }} }}
  @keyframes fadeOut {{ to {{ opacity: 0; }} }}

  .huge {{ font-size: 132px; line-height: 1.02; letter-spacing: -4px; font-weight: 800; }}
  .big  {{ font-size: 104px; line-height: 1.04; letter-spacing: -3px; font-weight: 800; }}
  /* the display face, as big as its width allows; everyday posts (.fyp) keep the platforms' own font */
  body:not(.fyp) :is(.huge, .big, .disp) {{ font-family: var(--font-disp), "Inter", "Liberation Sans", "Noto Color Emoji", sans-serif; font-stretch: var(--disp-w); line-height: var(--disp-lh); letter-spacing: var(--disp-ls); word-spacing: .07em; }}
  body:not(.fyp) .huge {{ font-size: calc(132px * var(--disp-k)); }}
  body:not(.fyp) .big  {{ font-size: calc(104px * var(--disp-k)); }}
  .mid  {{ font-size: 64px;  font-weight: 700; line-height: 1.12; letter-spacing: -1.5px; }}
  .small{{ font-size: 42px;  font-weight: 500; line-height: 1.3; color: var(--muted); }}
  .label{{ font-size: 36px;  font-weight: 700; letter-spacing: 0; }}
  .accent {{ color: var(--accent); }}
  .center {{ text-align: center; align-items: center; }}

  /* counts up from 0 to --to, starting at --in: <span class="count" style="--in:3s; --to:40"></span>
     (--for and --ease change its pace; add class "pct" for a % sign) */
  @property --n {{ syntax: '<integer>'; inherits: false; initial-value: 0; }}
  .count {{ counter-reset: n var(--n); animation: countUp var(--for, 1.2s) var(--ease, cubic-bezier(.2,.8,.2,1)) var(--in) both; }}
  .pct::after {{ content: '%'; }}
  .count::before {{ content: counter(n); }}
  @keyframes countUp {{ from {{ --n: 0; }} to {{ --n: var(--to); }} }}

  /* background media: one photo or clip per scene, behind the text (see promo.html) */
  .bg {{ position: absolute; inset: 0; overflow: hidden; isolation: isolate; background: #000;
        animation: fadeIn .45s ease-out var(--in) both, fadeOut .45s ease-in var(--out, 999s) forwards, var(--leave, none); }}
  .bg.now {{ animation: fadeOut .45s ease-in var(--out, 999s) forwards, var(--leave, none); }}
  .bg:empty {{ display: none; }}
  .bg-media {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0;
              object-position: var(--ox, 50%) var(--oy, 50%); transform-origin: var(--fx, 50%) var(--fy, 50%);
              filter: var(--grade, saturate(.9) contrast(1.05) brightness(.9));
              animation: var(--kb, kbIn) var(--dur, 8s) linear var(--in) both; }}
  .bg.blur .bg-media {{ filter: var(--grade, saturate(.9) contrast(1.05) brightness(.9)) blur(var(--blur, 10px)); }}
  @keyframes kbIn    {{ from {{ transform: scale(1.02); }} to {{ transform: scale(1.14); }} }}
  @keyframes kbOut   {{ from {{ transform: scale(1.14); }} to {{ transform: scale(1.02); }} }}
  @keyframes kbLeft  {{ from {{ transform: scale(1.14) translateX(3%); }} to {{ transform: scale(1.14) translateX(-3%); }} }}
  @keyframes kbRight {{ from {{ transform: scale(1.14) translateX(-3%); }} to {{ transform: scale(1.14) translateX(3%); }} }}
  .bg.tint::before {{ content: ''; position: absolute; inset: 0; z-index: 1; background: var(--accent); mix-blend-mode: soft-light; opacity: .5; }}
  /* the user's screenshot on a screen in their photo: placed by compose.js from the screen's four corners,
     moving with the photo's own zoom */
  .bg-insert {{ position: absolute; inset: 0; z-index: 0; transform-origin: var(--fx, 50%) var(--fy, 50%); animation: var(--kb, kbIn) var(--dur, 8s) linear var(--in) both; }}
  .bg-insert img {{ position: absolute; left: 0; top: 0; transform-origin: 0 0; filter: var(--grade, saturate(.9) contrast(1.05) brightness(.9)); }}
  .bg::after {{ content: ''; position: absolute; inset: 0; z-index: 2;
               background: linear-gradient(to bottom, rgba(10,10,14,.72), rgba(10,10,14,.12) 30%, rgba(10,10,14,.22) 62%, rgba(10,10,14,.88)),
                           rgba(10,10,14,var(--shade, .35)); }}
  body:has(.bg-media) {{ --muted: #d2d1d8; }}
  body:has(.bg-media) .scene, body:has(.bg-media) .stage {{ text-shadow: 0 2px 6px rgba(0,0,0,.35), 0 4px 30px rgba(0,0,0,.55); }}
{kit}
{edit}
{looks}
{graphics}
{css}
</style>
{fx_script}{head_extra}</head>
<body {body_attrs}>
{fields}
{bg_slots}
{body}
</body>
</html>
"""

# Everyday / FYP pieces, shared by every page so any template can use any of them.
# Documented in promo.html's conventions comment; fyp.py's templates show each in use.
KIT = """
  /* on screen from the very first frame, with a small settle instead of an entrance: for the
     hook, since the first frame is the default cover and the moment a viewer decides to stay */
  .now { animation: nowIn .5s cubic-bezier(.2,.8,.2,1) 0s both, fadeOut .3s ease-in var(--out, 999s) forwards; }
  @keyframes nowIn { from { transform: scale(1.05); } to { transform: none; } }

  /* the end card brand.js adds: the logo and handle, landing with the music's last hit */
  .endcard { position: absolute; left: 90px; right: 150px; top: 330px; bottom: 470px; z-index: 5;
             display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 34px; text-align: center;
             animation: fadeIn .12s ease-out var(--in, 999s) both; }
  /* after footage (a filmed take, a montage) it sits on the brand's background, not over the last picture */
  .endcard.solid::before { content: ''; position: fixed; inset: 0; z-index: -1; background: var(--bg); }
  .endcard .logo { max-width: 380px; max-height: 300px; object-fit: contain; animation: popIn .55s cubic-bezier(.2,.9,.3,1.25) var(--in, 999s) both; }
  .endcard .handle { font-size: 60px; font-weight: 800; letter-spacing: -1px; animation: riseIn .45s cubic-bezier(.2,.8,.2,1) calc(var(--in, 999s) + .15s) both; }
  .endcard .line { font-size: 44px; font-weight: 700; line-height: 1.2; animation: riseIn .45s cubic-bezier(.2,.8,.2,1) calc(var(--in, 999s) + .3s) both; }
  .endcard .line + .line { margin-top: -22px; }
  .endcard .fine { max-width: 780px; font-size: 30px; font-weight: 600; line-height: 1.3; color: var(--muted); animation: fadeIn .4s ease-out calc(var(--in, 999s) + .4s) both; }

  /* ---- everyday / FYP kit ---- */
  body.fyp { font-family: "TikTok Sans", "Inter", "Liberation Sans", "Noto Color Emoji", sans-serif; text-wrap: pretty; }
  .fyp .huge, .fyp .big { letter-spacing: -2px; }
  .scene.top { justify-content: flex-start; }
  .scene.bottom { justify-content: flex-end; }
  .stack { display: grid; place-items: center; text-align: center; }
  .stack > * { grid-area: 1 / 1; }
  .swap { animation: popIn .45s cubic-bezier(.2,.9,.3,1.25) var(--in) both, fadeOut .25s ease-in var(--out, 999s) forwards; }
  body:has(.bg-media) :is(.cap, .sticker, .stamp, .say, .chat, .post, .reply, .notif, .popup, .cell, .tiers, .pane, .side) { text-shadow: none; }

  /* captions in the platforms' own style, each wrapped line boxed */
  .cap { font-size: 64px; font-weight: 700; line-height: 1.44; letter-spacing: -.5px; text-align: center; text-wrap: balance; }
  .cap > span { background: #fff; color: #121212; padding: .05em .32em; border-radius: .2em;
                -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  .cap.dark > span { background: rgba(0,0,0,.76); color: #fff; }
  .cap.hl > span { background: var(--accent); color: var(--on-accent); }
  .cap.out { font-size: 82px; font-weight: 900; line-height: 1.12; color: #fff; paint-order: stroke fill; -webkit-text-stroke: 14px #000; }
  .cap.out > span { background: none; color: inherit; padding: 0; }
  .cap.left { text-align: left; }

  /* word-by-word captions: each <i> pops at its own --in, highlighted while it's the newest */
  .say { font-size: 80px; font-weight: 900; line-height: 1.16; text-align: center; color: #fff; text-wrap: balance;
         paint-order: stroke fill; -webkit-text-stroke: 14px #000; }
  .say i { font-style: normal; display: inline-block; color: var(--hi, #ffd23f);
           animation: wordIn .22s cubic-bezier(.2,1.5,.4,1) var(--in) both, wordDone .12s linear calc(var(--in) + .4s) forwards; }
  @keyframes wordIn { from { opacity: 0; transform: scale(.4); } to { opacity: 1; transform: none; } }
  @keyframes wordDone { to { color: #fff; } }

  /* the bold look (compose.js "captions: bold"): heavy capitals boxed in black, the script's
     *keywords* in yellow, a whole line on screen at once with each word popping as it's said,
     and the first line on screen from frame 0 (class "now"), which makes the cover */
  .bold .hook, .bold .say.line { text-transform: uppercase; }
  .bold .hook { font-size: 62px; font-weight: 900; line-height: 1.34; }
  .bold .hook > span { background: #0b0b0d; color: #fff; }
  /* the words carry their own black boxes, so photos keep their light: no darkening, a natural grade */
  body.bold { --grade: saturate(1.04) contrast(1.03); }
  .bold .bg::after { background: linear-gradient(to bottom, rgba(10,10,14,.45), rgba(10,10,14,0) 22%, rgba(10,10,14,0) 72%, rgba(10,10,14,.4)); }
  .bold .say.line { display: block; min-height: 0; font-size: 72px; font-weight: 900; line-height: 1.3; letter-spacing: -.5px;
                    -webkit-text-stroke: 0; animation: lineIn .2s ease-out var(--voice, 0s) both; }
  .bold .say.line.now { animation: none; }
  .bold .say.line > .ln { background: #0b0b0d; color: #fff; padding: .02em .26em .07em; border-radius: .2em;
                          -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  .bold .say.line .cc { display: inline; animation: none; }
  .bold .say.line .cc i { color: #fff; animation: boldWord .3s ease-out var(--in) both; }
  .bold .kw, .bold .say.line .cc i.kw { color: var(--kw, #ffd23f); }
  /* a filmed take's captions (cut.js --bold) come a few words at a time, each chunk boxed the same way */
  .bold .say.auto:not(.line) { font-size: 70px; font-weight: 900; line-height: 1.24; text-transform: uppercase; -webkit-text-stroke: 0; }
  .bold .say.auto:not(.line) > .cc { width: fit-content; max-width: 100%; justify-self: center; background: #0b0b0d; color: #fff;
                                     padding: .04em .28em .08em; border-radius: .2em; }
  .bold .say.auto:not(.line) .cc i { color: #fff; animation: boldWord .3s ease-out var(--in) both; }
  .bold .say.auto:not(.line) .cc i.kw { color: var(--kw, #ffd23f); }
  @keyframes lineIn { from { opacity: 0; transform: translateY(24px) scale(.96); } to { opacity: 1; transform: none; } }
  @keyframes boldWord { 40% { transform: translateY(-6px) scale(1.1); } }
  /* the quiet look (compose.js "captions: subtitle"), for a product demo: small white
     sentence-case subtitles low in the frame, a phrase at a time, nothing highlighted, so the
     screens carry the video */
  .sub .say { font-size: 46px; font-weight: 600; line-height: 1.32; letter-spacing: 0; -webkit-text-stroke: 0;
              text-shadow: 0 2px 3px rgba(0,0,0,.55), 0 3px 22px rgba(0,0,0,.6); }
  .sub .narr .say, .sub .say { min-height: 0; }
  .sub .say.auto .cc i { color: #fff; animation: none; }
  .sub .say.auto > .cc { animation: subIn .18s ease-out var(--in) both, ccOut .01s linear var(--out, 999s) forwards; }
  .sub .say.now > .cc:first-child { animation: ccOut .01s linear var(--out, 999s) forwards; } /* the first words are the cover */
  /* over a light set (the 3D studio), a soft dark backing keeps white subtitles readable */
  body.sub[data-tone="light"] .say.auto > .cc { width: fit-content; justify-self: center; background: rgba(14,14,18,.62); border-radius: .4em; padding: .06em .55em .1em; }
  @keyframes subIn { from { opacity: 0; } to { opacity: 1; } }
  /* a brand name and a series tag in the top corners ("week 2"), there for the whole video */
  .corner { position: absolute; top: 254px; z-index: 6; font-size: 44px; font-weight: 900; line-height: 1.1; text-transform: uppercase;
            color: #fff; text-shadow: 0 2px 4px rgba(0,0,0,.5), 0 4px 22px rgba(0,0,0,.45); animation: fadeOut .3s ease-in var(--out, 999s) forwards; }
  .corner.brand { left: 90px; }
  .corner.series { right: 150px; }

  /* labels and reactions */
  .sticker { width: fit-content; background: var(--accent); color: var(--on-accent); font-size: 44px; font-weight: 800; line-height: 1.2;
             padding: 10px 28px 12px; border-radius: 16px; rotate: -3deg; box-shadow: 0 12px 34px rgba(0,0,0,.35); }
  .sticker.yellow { background: #ffd23f; color: #121212; }
  .sticker.light { background: #fff; color: #121212; }
  .sticker.dark { background: #121212; color: #fff; }
  .stamp { width: fit-content; color: var(--accent); border: 12px solid currentColor; border-radius: 30px; background: rgba(16,16,20,.9);
           font-size: 124px; font-weight: 900; line-height: 1.12; letter-spacing: -2px; padding: 4px 36px 10px; rotate: -7deg;
           animation: stampIn .32s cubic-bezier(.3,1.5,.5,1) var(--in) both; }
  .stamp.ok { color: var(--ok); }
  .stamp.bad { color: var(--bad); }
  @keyframes stampIn { from { opacity: 0; transform: scale(2.4); } 50% { opacity: 1; } to { opacity: 1; transform: none; } }
  .emoji { width: fit-content; font-size: 190px; line-height: 1.12;
           animation: emojiIn .55s cubic-bezier(.2,1.5,.4,1) var(--in) both, sway 1.6s ease-in-out calc(var(--in) + .55s) infinite; }
  @keyframes emojiIn { from { opacity: 0; transform: scale(.2) rotate(-25deg); } to { opacity: 1; transform: none; } }
  @keyframes sway { 0%, 100% { rotate: -5deg; } 50% { rotate: 5deg; } }

  /* timers: a 3-2-1 ring and a draining bar, both running --for (default 3s) from --in */
  @property --sweep { syntax: '<angle>'; inherits: false; initial-value: 360deg; }
  @property --left { syntax: '<integer>'; inherits: false; initial-value: 3; }
  .ring { width: 270px; height: 270px; border-radius: 50%; display: grid; place-items: center;
          background: radial-gradient(closest-side, var(--bg) 84%, transparent 85%), conic-gradient(var(--accent) var(--sweep), rgba(255,255,255,.18) 0);
          animation: popIn .4s cubic-bezier(.2,.9,.3,1.25) var(--in) both, sweep var(--for, 3s) linear var(--in) both; }
  .ring b { font-size: 130px; font-weight: 900; line-height: 1; counter-reset: left var(--left);
            animation: left var(--for, 3s) steps(3, jump-none) var(--in) both; }
  .ring b::before { content: counter(left); }
  @keyframes sweep { from { --sweep: 360deg; } to { --sweep: 0deg; } }
  @keyframes left { from { --left: 3; } to { --left: 1; } }
  .timerbar { height: 20px; border-radius: 10px; background: rgba(255,255,255,.18); overflow: hidden; animation: fadeIn .2s ease-out var(--in) both; }
  .timerbar::after { content: ''; display: block; height: 100%; border-radius: inherit; background: var(--accent); transform-origin: left;
                     animation: drain var(--for, 3s) linear var(--in) both; }
  @keyframes drain { from { transform: scaleX(1); } to { transform: scaleX(0); } }

  /* bars: poll options grow to --pct, a progress bar fills to --pct over --for */
  .poll { display: flex; flex-direction: column; gap: 22px; }
  .opt { position: relative; display: flex; justify-content: space-between; align-items: center; height: 124px; padding: 0 38px;
         border-radius: 28px; background: rgba(255,255,255,.13); overflow: hidden; font-size: 52px; font-weight: 800;
         animation: fadeIn .3s ease-out var(--in) both; }
  .opt::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: calc(var(--pct, 50) * 1%); background: color-mix(in oklab, var(--accent) 48%, #000);
                 animation: grow 1.2s cubic-bezier(.2,.8,.2,1) var(--in) both; }
  .opt.alt::before { background: #5c5b68; }
  .opt > * { position: relative; }
  @keyframes grow { from { width: 0; } }
  .progress { height: 70px; border-radius: 35px; background: rgba(255,255,255,.13); border: 3px solid rgba(255,255,255,.28); overflow: hidden;
              animation: fadeIn .3s ease-out var(--in) both; }
  .progress::before { content: ''; display: block; height: 100%; width: calc(var(--pct, 100) * 1%);
                      background: repeating-linear-gradient(-45deg, var(--accent) 0 26px, color-mix(in srgb, var(--accent) 78%, #fff) 26px 52px);
                      animation: grow var(--for, 3s) var(--ease, cubic-bezier(.15,.85,.25,1)) var(--in) both; }

  /* layouts: two stacked panes, a starter-pack grid, a tier list */
  .split { flex: 1; display: flex; flex-direction: column; gap: 24px; }
  .pane, .side { position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center;
                 gap: 14px; text-align: center; padding: 100px 40px 44px; background: var(--card); }
  .pane { flex: 1; border-radius: 36px; border: 2px solid var(--line); }
  :is(.pane, .side) > .sticker { position: absolute; left: 30px; top: 28px; z-index: 3; }
  :is(.pane, .side, .cell) > :not(.bg-media, .sticker) { position: relative; z-index: 2; }
  :is(.pane, .side):has(> .bg-media)::after { content: ''; position: absolute; inset: 0; z-index: 1;
                                              background: linear-gradient(rgba(0,0,0,.15), rgba(0,0,0,.55)); }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  .cell { position: relative; overflow: hidden; background: #fff; color: #121212; border-radius: 28px; padding: 22px 18px 24px; text-align: center;
          font-size: 38px; font-weight: 700; line-height: 1.15; box-shadow: 0 16px 40px rgba(0,0,0,.3); rotate: -1.5deg; }
  .cell:nth-child(even) { rotate: 1.5deg; }
  .cell .e { font-size: 104px; line-height: 1.2; }
  .cell, .popup b { text-wrap: balance; }
  .tiers { display: flex; flex-direction: column; gap: 10px; }
  .tier { display: flex; min-height: 128px; background: rgba(22,22,28,.9); border-radius: 18px; overflow: hidden; }
  .tier > b { flex: none; width: 124px; display: grid; place-items: center; font-size: 64px; font-weight: 900; color: #121212; background: var(--t); }
  .tier.s { --t: #ff7f7f; } .tier.a { --t: #ffbf7f; } .tier.b { --t: #ffdf7f; } .tier.c { --t: #bfff7f; } .tier.d { --t: #7fbfff; }
  .items { flex: 1; display: flex; flex-wrap: wrap; align-content: center; gap: 12px; padding: 14px 16px; }
  .item { background: #fff; color: #121212; border-radius: 16px; padding: 10px 20px; font-size: 40px; font-weight: 700; white-space: nowrap; }

  /* a fictional chat: .msg.them / .msg.me, each a .bub, with .typing dots between --in and --out */
  .chat { background: #f4f3ef; color: #121212; border-radius: 44px; overflow: hidden; box-shadow: 0 40px 120px rgba(0,0,0,.5); }
  .chat-head { display: flex; align-items: center; gap: 22px; padding: 26px 32px; background: #fff; border-bottom: 2px solid #dfe2e7; }
  .chat-head b, .post-head b { display: block; font-size: 40px; font-weight: 800; line-height: 1.2; }
  .chat-head small, .post-head small { display: block; font-size: 28px; font-weight: 600; color: #66656f; }
  .av { width: 84px; height: 84px; flex: none; border-radius: 50%; display: grid; place-items: center; font-size: 46px; font-style: normal;
        background: linear-gradient(135deg, var(--accent), #6b3b4b); }
  .chat-body { display: flex; flex-direction: column; gap: 16px; padding: 30px 30px 40px; }
  .msg { display: grid; }
  .msg > * { grid-area: 1 / 1; }
  .msg.me { justify-items: end; }
  .msg.them { justify-items: start; }
  .bub { max-width: 600px; padding: 20px 30px 22px; border-radius: 36px; font-size: 42px; font-weight: 600; line-height: 1.25;
         animation: bubIn .35s cubic-bezier(.2,.9,.3,1.3) var(--in) both; }
  .them .bub { background: #e4e2dc; border-bottom-left-radius: 10px; transform-origin: 0 100%; }
  .me .bub { background: var(--accent); color: var(--on-accent); border-bottom-right-radius: 10px; transform-origin: 100% 100%; }
  @keyframes bubIn { from { opacity: 0; transform: scale(.5); } to { opacity: 1; transform: none; } }
  .typing { display: flex; gap: 10px; padding: 28px 30px; border-radius: 36px; background: #e4e2dc; width: fit-content;
            animation: fadeIn .2s ease-out var(--in) both, fadeOut .15s linear var(--out) forwards; }
  .typing i { width: 16px; height: 16px; border-radius: 50%; background: #8a8994; animation: dot 1s ease-in-out infinite; }
  .typing i:nth-child(2) { animation-delay: .15s; }
  .typing i:nth-child(3) { animation-delay: .3s; }
  @keyframes dot { 30% { transform: translateY(-10px); opacity: .5; } }

  /* a lock screen: .notif cards slide in at --in, newest on top, pushing the rest down */
  .lock { display: flex; flex-direction: column; align-items: center; }
  .clock { font-size: 180px; font-weight: 700; letter-spacing: -6px; line-height: 1; }
  .date { font-size: 42px; font-weight: 600; margin: 8px 0 26px; }
  .notifs { align-self: stretch; display: flex; flex-direction: column-reverse; justify-content: flex-end; }
  .notif { display: flex; gap: 22px; align-items: flex-start; padding: 24px 28px; border-radius: 34px; overflow: hidden; text-align: left;
           background: rgba(246,245,241,.9); color: #121212; box-shadow: 0 16px 40px rgba(0,0,0,.25);
           animation: notifIn .5s cubic-bezier(.2,.9,.3,1.1) var(--in) both; }
  @keyframes notifIn { from { max-height: 0; padding-top: 0; padding-bottom: 0; margin-top: 0; opacity: 0; transform: scale(.9); }
                       to { max-height: 320px; margin-top: 18px; opacity: 1; transform: none; } }
  .app { width: 76px; height: 76px; flex: none; border-radius: 20px; display: grid; place-items: center; font-size: 44px; font-style: normal; background: #fff; }
  .notif > div { flex: 1; min-width: 0; }
  .n-head { display: flex; justify-content: space-between; font-size: 30px; font-weight: 800; }
  .n-head time { font-weight: 600; color: #54545e; }
  .notif p { font-size: 38px; font-weight: 600; line-height: 1.25; margin-top: 4px; }

  /* a generic social post (no real app's look) with a .heart that fills at --like, and .reply comments */
  .post { background: #fff; color: #121212; border-radius: 40px; padding: 34px 36px 26px; box-shadow: 0 40px 120px rgba(0,0,0,.45); }
  .post-head { display: flex; align-items: center; gap: 20px; margin-bottom: 22px; }
  .post-text { font-size: 52px; font-weight: 700; line-height: 1.2; }
  .post-bar { display: flex; gap: 44px; align-items: center; margin-top: 28px; padding-top: 22px; border-top: 2px solid #ecebe6;
              font-size: 34px; font-weight: 700; color: #6a6a74; }
  .post-bar > span { display: flex; align-items: center; gap: 12px; }
  .post-bar svg { width: 46px; height: 46px; }
  .heart { animation: beat .45s cubic-bezier(.2,1.6,.4,1) var(--like, 999s) both; }
  .heart path { fill: none; stroke: #6a6a74; stroke-width: 2.2; animation: liked .2s ease-out var(--like, 999s) forwards; }
  @keyframes beat { 40% { transform: scale(1.45); } }
  @keyframes liked { to { fill: #ff3b5c; stroke: #ff3b5c; } }
  .reply { display: flex; gap: 18px; align-items: flex-start; width: fit-content; max-width: 100%; margin-top: 18px; padding: 22px 28px;
           border-radius: 30px; background: rgba(255,255,255,.94); color: #121212; }
  .reply .av { width: 64px; height: 64px; font-size: 34px; }
  .reply b { display: block; font-size: 28px; color: #6a6a74; }
  .reply p { font-size: 38px; font-weight: 700; line-height: 1.22; }

  /* a generic system dialog */
  .popup { background: #f4f3ef; color: #121212; border-radius: 40px; padding: 40px 40px 32px; text-align: center; box-shadow: 0 40px 140px rgba(0,0,0,.6); }
  .popup .e { font-size: 100px; line-height: 1.15; }
  .popup b { display: block; font-size: 52px; font-weight: 800; line-height: 1.15; margin-top: 8px; }
  .popup p { font-size: 38px; font-weight: 600; color: #4a4a54; line-height: 1.3; margin-top: 12px; }
  .btns { display: flex; gap: 18px; margin-top: 30px; }
  .btns span { flex: 1; height: 96px; border-radius: 24px; display: grid; place-items: center; font-size: 36px; font-weight: 800; background: #e4e2dc; }
  .btns span:last-child { background: var(--accent); color: var(--on-accent); }

  /* before/after: the second .side wipes over the first at --at */
  .wipe { position: relative; flex: 1; border-radius: 40px; overflow: hidden; }
  .side { position: absolute; inset: 0; border-radius: inherit; }
  .side + .side { background: #2a2a34; clip-path: inset(0 100% 0 0);
                  animation: wipe .9s cubic-bezier(.7,0,.25,1) var(--at) both, show .01s linear var(--at) both; }
  .side:first-child { animation: fadeOut .01s linear calc(var(--at) + .9s) forwards; }
  .wipe::after { content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 10px; margin-left: -5px; z-index: 5; background: #fff;
                 box-shadow: 0 0 30px rgba(0,0,0,.5); opacity: 0; animation: seam .9s cubic-bezier(.7,0,.25,1) var(--at) both; }
  @keyframes wipe { to { clip-path: inset(0 0 0 0); } }
  @keyframes show { from { opacity: 0; } to { opacity: 1; } }
  @keyframes seam { from { left: 0; opacity: 0; } 3% { opacity: 1; } 97% { opacity: 1; } to { left: 100%; opacity: 0; } }

  /* hits: a white flash over the frame at --in; a zoom-and-shake on whatever .hit wraps, at --hit */
  .flash { position: absolute; inset: 0; z-index: 20; background: #fff; pointer-events: none; animation: flash .45s ease-out var(--in) both; }
  @keyframes flash { 0% { opacity: 0; } 12% { opacity: .9; } 100% { opacity: 0; } }
  .hit { display: flex; flex-direction: column; align-items: inherit; animation: hit .5s linear var(--hit) both; }
  @keyframes hit { 0% { transform: none; } 12% { transform: scale(1.12) translate(-10px, 6px); } 24% { transform: scale(1.1) translate(12px, -8px); }
                   36% { transform: scale(1.09) translate(-8px, -4px); } 48% { transform: scale(1.07) translate(6px, 6px); } 100% { transform: scale(1.05); } }
"""

# Editing, shared by every page: how one background hands over to the next, the camera layer
# (punch-ins, shakes, the visual hook), overlays dropped on a cut, and finishing (grain, a
# vignette). compose.js, cut.js, and montage.js write the classes (scripts/video/edit.js has the
# timing for each); references/editing-techniques.md maps every editing term to them.
EDIT = """
  /* ---- editing: transitions, the camera, hits, and finishing ---- */

  /* transitions: a class on the incoming .bg slot (a crossfade is the default). Under all but
     the crossfade, the outgoing slot stays until the incoming one covers it: give it an --out of
     at least the incoming --in plus the transition's length (edit.js slotTimes does). */
  .bg.t-cut   { animation: fadeIn .01s linear var(--in) both, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  .bg.t-slide { animation: slideBg .5s cubic-bezier(.7,0,.25,1) var(--in) both, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  .bg.t-zoom  { animation: zoomBg .5s cubic-bezier(.2,.8,.2,1) var(--in) both, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  .bg.t-wipe  { animation: wipeBg .6s cubic-bezier(.7,0,.25,1) var(--in) both, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  /* a whip pan: the camera turns from one picture to the next. Both slots move as one strip, so
     give the outgoing one class o-whip and --go, the incoming one's --in (edit.js leaving) */
  .bg.t-whip  { animation: whipBg .4s cubic-bezier(.86,0,.14,1) var(--in) both, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  /* a punch-in cut: a hard cut that lands zoomed in and snaps back */
  .bg.t-punch { animation: fadeIn .01s linear var(--in) both, punchBg .32s cubic-bezier(.2,.8,.2,1) var(--in) forwards, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  /* a glitch: the next picture tears in, in slices, its colors split (the RGB split filter is added by the script in <head>) */
  .bg.t-glitch { animation: fadeIn .01s linear var(--in) both, glitchBg .42s steps(1, end) var(--in) forwards, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  .bg.t-spin  { animation: fadeIn .01s linear var(--in) both, spinBg .36s cubic-bezier(.1,.5,.3,1) var(--in) forwards, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  .bg.t-blur  { animation: blurBg .5s ease-out var(--in) both, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  /* a mask: the next picture opens out of a circle at --mx/--my */
  .bg.t-mask  { animation: maskBg .55s cubic-bezier(.6,0,.3,1) var(--in) both, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  .bg.t-leak  { animation: fadeIn .5s ease-out var(--in) both, fadeOut .01s linear var(--out, 999s) forwards, var(--leave, none); }
  .bg.o-whip  { --leave: whipAway .4s cubic-bezier(.86,0,.14,1) var(--go) forwards; }
  .bg.o-spin  { --leave: spinAway .22s cubic-bezier(.6,0,.9,.6) var(--go) forwards; }
  @keyframes slideBg { from { transform: translateX(100%); } to { transform: none; } }
  @keyframes zoomBg  { from { opacity: 0; transform: scale(1.3); } to { opacity: 1; transform: none; } }
  @keyframes wipeBg  { from { clip-path: inset(0 0 0 100%); } to { clip-path: inset(0); } }
  @keyframes whipBg  { from { translate: 100% 0; } to { translate: 0 0; } }
  @keyframes whipAway { to { translate: -100% 0; } }
  @keyframes punchBg { from { scale: 1.24; } to { scale: 1; } }
  @keyframes glitchBg {
    0%   { filter: url(#fx-rgb); translate: -5% 0; clip-path: inset(8% 0 58% 0); }
    14%  { filter: url(#fx-rgb2); translate: 4% 0; clip-path: inset(46% 0 18% 0); }
    28%  { filter: url(#fx-rgb); translate: -2% 0; clip-path: inset(0); }
    42%  { filter: url(#fx-rgb2); translate: 3% 0; clip-path: inset(64% 0 6% 0); }
    56%  { filter: url(#fx-rgb); translate: -1% 0; clip-path: inset(0); }
    76%  { filter: url(#fx-rgb2); translate: .5% 0; clip-path: inset(0); }
    100% { filter: none; translate: 0 0; clip-path: inset(0); } }
  @keyframes spinBg  { from { rotate: -28deg; scale: 1.7; } to { rotate: 0deg; scale: 1; } }
  @keyframes spinAway { to { rotate: 24deg; scale: 1.6; } }
  @keyframes blurBg  { from { opacity: 0; filter: blur(36px); scale: 1.06; } to { opacity: 1; filter: none; scale: 1; } }
  @keyframes maskBg  { from { clip-path: circle(0% at var(--mx, 50%) var(--my, 45%)); } to { clip-path: circle(120% at var(--mx, 50%) var(--my, 45%)); } }

  /* overlays dropped on a cut, over everything for a moment: .flash (above), a light leak, a film burn */
  .leak, .burn { position: absolute; inset: -10%; z-index: 20; pointer-events: none; mix-blend-mode: screen; opacity: 0; }
  .leak { background: radial-gradient(38% 30% at 22% 40%, rgba(255,166,77,.95), transparent 72%),
                      radial-gradient(42% 36% at 76% 62%, rgba(255,72,120,.75), transparent 72%),
                      radial-gradient(30% 24% at 50% 12%, rgba(255,226,150,.7), transparent 70%);
          animation: leak 1s ease-out var(--in) both; }
  @keyframes leak { 0% { opacity: 0; translate: -18% 0; } 30% { opacity: .95; } 100% { opacity: 0; translate: 16% 0; } }
  .burn { background: radial-gradient(55% 45% at 50% 52%, #fff 0%, rgba(255,226,170,.98) 30%, rgba(255,120,40,.85) 55%, rgba(160,20,0,.4) 72%, transparent 82%);
          animation: burn .75s ease-in-out var(--in) both; }
  @keyframes burn { 0% { opacity: 0; scale: .4; } 38% { opacity: 1; scale: 1.5; } 100% { opacity: 0; scale: 2.2; } }
  /* graphic transitions: shapes in the brand's colors cover the frame and hide the cut under them.
     .bars: three slanted bands sweep across; .blocks: tiles pop in and out in a diagonal wave.
     Each is dropped before the cut (edit.js overlayAt) so it covers the frame as the cut happens. */
  .bars, .blocks { position: absolute; inset: 0; z-index: 20; pointer-events: none; overflow: hidden; }
  .bars i { position: absolute; left: -30%; width: 160%; height: 35%; top: calc(var(--k) * 33%); background: var(--accent); transform: skewX(-14deg);
            animation: barSweep .6s cubic-bezier(.7,0,.3,1) calc(var(--in) + var(--k) * .03s) both; }
  .bars i:nth-child(2) { background: color-mix(in srgb, var(--accent) 45%, #fff); }
  .bars i:nth-child(3) { background: var(--bg); }
  @keyframes barSweep { from { translate: -110% 0; } 40%, 60% { translate: 0 0; } to { translate: 110% 0; } }
  .blocks i { position: absolute; width: calc(100% / 6 + 1px); height: calc(100% / 10 + 1px); left: calc(var(--c) * 100% / 6); top: calc(var(--r) * 100% / 10);
              background: var(--accent); animation: blockPop .8s cubic-bezier(.5,0,.5,1) calc(var(--in) + (var(--c) + var(--r)) * .02s) both; }
  body[data-size="1920x1080"] .blocks i { width: calc(100% / 10 + 1px); height: calc(100% / 6 + 1px); left: calc(var(--lc) * 10%); top: calc(var(--lr) * 100% / 6);
                                          animation-delay: calc(var(--in) + (var(--lc) + var(--lr)) * .02s); }
  .blocks i:nth-child(even) { background: color-mix(in srgb, var(--accent) 78%, #000); }
  @keyframes blockPop { from { scale: 0; rotate: 45deg; } 30%, 70% { scale: 1.04; rotate: 0deg; } to { scale: 0; rotate: -45deg; } }

  /* Ken Burns moves on a still, beside kbIn/kbOut/kbLeft/kbRight: kbDyn zooms with changing speed
     (slow, fast, slow), kbDynOut the reverse, kbUp and kbDown tilt */
  @keyframes kbDyn    { from { transform: scale(1.02); animation-timing-function: cubic-bezier(.7,0,.3,1); } to { transform: scale(1.2); } }
  @keyframes kbDynOut { from { transform: scale(1.2); animation-timing-function: cubic-bezier(.7,0,.3,1); } to { transform: scale(1.02); } }
  @keyframes kbUp     { from { transform: scale(1.14) translateY(3%); } to { transform: scale(1.14) translateY(-3%); } }
  @keyframes kbDown   { from { transform: scale(1.14) translateY(-3%); } to { transform: scale(1.14) translateY(3%); } }

  /* the camera: a layer around every background (<div class="cam">), so a punch-in or a shake
     moves the picture and never the words. Its animations (edit.js cameraAnimation, and the
     keyword punch-ins render.js adds once the words are timed) each start and end at rest. */
  .cam { position: absolute; inset: 0; overflow: hidden; isolation: isolate; transform-origin: var(--cam-x, 50%) var(--cam-y, 42%); }
  @keyframes camPunch { from { scale: var(--punch, 1.1); } to { scale: 1; } }
  @keyframes camKw { 0% { scale: 1; } 14% { scale: var(--punch, 1.08); } 72% { scale: var(--punch, 1.08); } 100% { scale: 1; } }
  /* a shake zooms in 4% while it moves, so the frame's edges never show; listed before a punch, so the punch's zoom wins */
  @keyframes camShake { 0% { translate: 0 0; rotate: 0deg; scale: 1.04; } 10% { translate: -14px 8px; rotate: -.6deg; } 22% { translate: 12px -10px; rotate: .5deg; }
                        34% { translate: -9px -6px; rotate: -.4deg; } 46% { translate: 7px 7px; rotate: .3deg; } 60% { translate: -4px 3px; rotate: -.15deg; scale: 1.03; }
                        78% { translate: 2px -2px; rotate: 0deg; } 100% { translate: 0 0; rotate: 0deg; scale: 1; } }
  @keyframes camGlitch { 0% { filter: url(#fx-rgb); translate: -2% 0; } 16% { filter: url(#fx-rgb2); translate: 2% 0; } 32% { filter: none; translate: 0 0; }
                         48% { filter: url(#fx-rgb); translate: -1% 0; } 64% { filter: url(#fx-rgb2); translate: .6% 0; } 80%, 100% { filter: none; translate: 0 0; } }

  /* the visual hook, in the first half second; frame 0 stays clean, since it's the cover:
     hk-zoom (a fast zoom toward the subject) on the first slot; hk-glitch, hk-shake, and
     hk-bounce (the hook's words swelling one after another) on the hook's text */
  .bg.now.hk-zoom { animation: hkZoom .42s cubic-bezier(.2,.9,.3,1) .02s both, fadeOut .45s ease-in var(--out, 999s) forwards; }
  @keyframes hkZoom { from { scale: 1; } to { scale: 1.16; } }
  .hook.hk-glitch > span { animation: hkGlitch .5s steps(1, end) .08s both; }
  @keyframes hkGlitch { 0% { text-shadow: none; translate: 0 0; } 1% { text-shadow: -6px 0 #ff2a6d, 6px 0 #05d9e8; translate: 4px 0; }
                        20% { text-shadow: 5px 0 #ff2a6d, -5px 0 #05d9e8; translate: -5px 0; } 40% { text-shadow: none; translate: 0 0; }
                        60% { text-shadow: -3px 0 #ff2a6d, 3px 0 #05d9e8; translate: 2px 0; } 80%, 100% { text-shadow: none; translate: 0 0; } }
  .hook.hk-shake { animation: hkJolt .5s linear .04s both; }
  @keyframes hkJolt { 0%, 100% { translate: 0 0; rotate: 0deg; } 12% { translate: -10px 4px; rotate: -1.5deg; } 26% { translate: 9px -5px; rotate: 1.2deg; }
                      40% { translate: -6px 2px; rotate: -.8deg; } 56% { translate: 4px -2px; rotate: .4deg; } 74% { translate: -2px 1px; rotate: 0deg; } }
  .hook.hk-bounce i { font-style: normal; display: inline-block; margin-inline: .05em; transform-origin: 50% 100%;
                      animation: hkWave .44s cubic-bezier(.3,1.3,.5,1) calc(.1s + var(--k, 0) * .07s) both; }
  @keyframes hkWave { 0% { scale: 1; translate: 0 0; } 45% { scale: 1.05; translate: 0 -16px; } 100% { scale: 1; translate: 0 0; } }

  /* finishing: film grain over the whole frame, a vignette over the pictures, and a color grade (--grade on the body element) */
  body.fx-grain::after { content: ''; position: absolute; inset: -60px; z-index: 30; pointer-events: none; opacity: .13; mix-blend-mode: overlay;
                         background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
                         animation: grain .5s steps(5) 0s infinite; }
  @keyframes grain { 0% { translate: 0 0; } 20% { translate: -30px 20px; } 40% { translate: 20px -40px; } 60% { translate: -40px -10px; } 80% { translate: 30px 30px; } 100% { translate: 0 0; } }
  .fx-vignette .cam::after { content: ''; position: absolute; inset: 0; z-index: 3; pointer-events: none;
                             background: radial-gradient(ellipse 78% 64% at 50% 46%, transparent 52%, rgba(0,0,0,.6) 100%); }
"""

LOOKS = """
  /* ---- visual design: looks, text cards, sources, and color roles ---- */

  /* the headline font (a look's, or the Visual Identity's Headline font) on the hook and text cards */
  .has-head .hook > span, .has-head .bg-card b { font-family: var(--font-head); font-weight: var(--head-weight, 800); font-stretch: normal; --card-k: 1; }

  /* looks (look.js, body class look-<name>): how the hook is set; the captions, grade, and textures come with them */
  :is(.look-documentary, .look-corporate) .hook > span { background: rgba(12,12,16,.8); color: #fff; }
  :is(.look-cinematic, .look-luxury, .look-suspense, .look-editorial, .look-retro, .look-handmade) .hook > span {
    background: none; color: #fff; padding: 0; text-shadow: 0 2px 6px rgba(0,0,0,.55), 0 6px 40px rgba(0,0,0,.6); }
  .look-cinematic .hook { font-size: 78px; line-height: 1.14; }
  .look-editorial .hook { font-size: 96px; line-height: 1.02; letter-spacing: -2px; text-align: left; }
  .look-luxury .hook { font-size: 46px; line-height: 1.7; letter-spacing: .2em; text-transform: uppercase; }
  .look-suspense .hook { font-size: 64px; line-height: 1.25; letter-spacing: .06em; text-transform: uppercase; }
  .look-tech .hook > span { background: rgba(8,14,20,.78); color: #e8fbff; box-shadow: inset 0 0 0 3px var(--accent), 0 0 26px color-mix(in srgb, var(--accent) 40%, transparent); }
  .look-retro .hook { font-size: 92px; line-height: 1.06; }
  .look-retro .hook > span { text-shadow: 3px 0 #ff2a6d, -3px 0 #05d9e8, 0 4px 20px rgba(0,0,0,.6); }
  .look-cozy .hook > span { background: #f6eedf; color: #3a2a1e; }
  .look-handmade .hook { font-size: 96px; line-height: 1.08; }
  .look-playful .hook > span { background: #ffd23f; color: #121212; }
  /* one accent, used consistently: in these looks the word being said and the *keywords* take the look's accent, not a second color */
  :is(.look-minimal, .look-editorial, .look-luxury, .look-tech, .look-retro, .look-cozy, .look-handmade) { --hi: var(--accent); --kw: var(--accent); }

  /* textures over the frame: VHS scanlines with a rolling tracking band, a faint grid at the edges, paper */
  body.tx-scanlines::before { content: ''; position: absolute; inset: 0; z-index: 29; pointer-events: none; mix-blend-mode: multiply;
                               background: repeating-linear-gradient(to bottom, rgba(0,0,0,.24) 0 2px, transparent 2px 5px); }
  .tx-scanlines .cam::before { content: ''; position: absolute; left: 0; right: 0; top: -12%; height: 9%; z-index: 4; pointer-events: none; mix-blend-mode: screen;
                                background: linear-gradient(transparent, rgba(255,255,255,.1), transparent); animation: tracking 7s linear 0s infinite; }
  @keyframes tracking { to { top: 110%; } }
  .tx-grid .cam::before { content: ''; position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: .22;
                           background-image: linear-gradient(color-mix(in srgb, var(--accent) 75%, transparent) 2px, transparent 2px),
                                             linear-gradient(90deg, color-mix(in srgb, var(--accent) 75%, transparent) 2px, transparent 2px);
                           background-size: 90px 90px;
                           -webkit-mask-image: radial-gradient(ellipse 78% 66% at 50% 45%, transparent 40%, #000 100%);
                           mask-image: radial-gradient(ellipse 78% 66% at 50% 45%, transparent 40%, #000 100%); }
  .tx-paper .cam::before { content: ''; position: absolute; inset: 0; z-index: 3; pointer-events: none; mix-blend-mode: multiply; opacity: .5;
                            background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400'><filter id='p'><feTurbulence type='fractalNoise' baseFrequency='.035' numOctaves='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .96 0 0 0 0 .92 0 0 0 0 .84 0 0 0 -.9 1.25'/></filter><rect width='100%' height='100%' filter='url(%23p)'/></svg>"); }

  /* a text card ([card: ...] in compose.js): the line's key phrase, huge, on the brand's base color,
     in place of a picture; kept above the captions' band */
  .bg.card { background: var(--bg); }
  .bg.card.c-accent { background: var(--accent); }
  .bg.card.c-paper { background: var(--paper); }
  .bg.card.c-accent .bg-card b { color: var(--on-accent); }
  .bg.card.c-paper .bg-card b { color: var(--paper-ink); }
  .bg.card.c-accent .bg-card b.kw { background: var(--on-accent); color: var(--accent); padding: 0 .1em; }
  .bg.card.c-paper .bg-card b.kw { background: var(--accent); color: var(--on-accent); padding: 0 .1em; }
  .bg.card::after { display: none; }
  .bg-card { position: absolute; left: 90px; right: 150px; top: 330px; bottom: 820px; display: flex; align-items: center; justify-content: center; text-align: center; }
  .bg.now .bg-card, .bg.low .bg-card { top: 560px; } /* the hook, or the last line's call to action, is above it */
  .bg-card b { font-family: var(--font-disp), "Inter", "Liberation Sans", sans-serif; font-stretch: var(--disp-w); font-weight: var(--head-weight, 850); font-size: calc(var(--card-size, 132px) * var(--card-k, var(--disp-k, 1))); line-height: 1; letter-spacing: -.02em; color: var(--text); text-wrap: balance;
                animation: cardIn .6s var(--e-spring) var(--in) both; }
  .bg-card .kw { font-size: inherit; color: var(--accent); animation: none; }
  @keyframes cardIn { from { opacity: 0; translate: 0 40px; scale: .94; } to { opacity: 1; translate: 0 0; scale: 1; } }

  /* a source or caveat for a line's claim ([source: ...]): small but readable, up for the whole line */
  .source { align-self: flex-start; max-width: 100%; margin-bottom: auto; padding: 8px 20px 10px; border-radius: 12px; background: rgba(12,12,16,.74); color: #ecebf0;
             font-family: "Inter", "Liberation Sans", sans-serif; font-size: 36px; font-weight: 600; line-height: 1.25; text-align: left; text-shadow: none; }
  .narr > .hook:has(+ .source) { margin-bottom: 0; }
  .narr > .hook + .source { margin-top: 20px; }

  /* color roles: *keywords* (the key, the accent) and ~wrong~ (the wrong way, struck through in the caution color, so it doesn't rest on color alone) */
  .no { color: var(--bad); text-decoration: line-through .08em var(--bad); }
  .hook .no { text-decoration-thickness: .07em; }
"""

# Graphics over the picture, shared by every page: lower thirds, callouts, motion graphics,
# kinetic type, and HUD elements. scripts/video/graphics.js writes the markup (from cut.js --gfx
# and [gfx: ...] in compose.js and montage.js); references/editing-techniques.md, "Graphics".
GRAPHICS = """
  /* ---- graphics over the picture (graphics.js): one layer above the backgrounds and below the
     captions. Each .gx shows from its --in and fades at its --out, placed in the frame's pixels;
     --gc is its color (the accent unless color= says otherwise). ---- */
  .gx-layer { position: absolute; inset: 0; pointer-events: none; }
  .gx { position: absolute; --gc: var(--accent); text-shadow: none;
        animation: gxShow .01s linear var(--in, 0s) both, gxOut .3s ease-in var(--out, 999s) forwards; }
  @keyframes gxShow { from { visibility: hidden; } to { visibility: visible; } }
  @keyframes gxOut { to { opacity: 0; } }
  @keyframes gxFade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes gxPop { from { opacity: 0; scale: .5; } 70% { opacity: 1; scale: 1.06; } to { opacity: 1; scale: 1; } }
  @keyframes gxDraw { to { stroke-dashoffset: 0; } }
  @keyframes gxGrowX { from { scale: 0 1; } to { scale: 1 1; } }
  @keyframes gxGrowY { from { scale: 1 0; } to { scale: 1 1; } }
  @keyframes gxWipe { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
  @keyframes gxRise { from { opacity: 0; translate: 0 30px; } to { opacity: 1; translate: 0 0; } }
  @keyframes gxSpin { to { rotate: 360deg; } }
  @keyframes gxBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
  .gx svg { position: absolute; overflow: visible; filter: drop-shadow(0 4px 10px rgba(0,0,0,.45)); }
  /* a stroke that draws itself (pathLength="1" on the shape) */
  .gx-draw { fill: none; stroke: var(--gc); stroke-width: 12; stroke-linecap: round; stroke-linejoin: round;
             stroke-dasharray: 1 1; stroke-dashoffset: 1; animation: gxDraw .45s cubic-bezier(.6,0,.3,1) var(--in) both; }
  .gx-hi { color: var(--gc); }
  /* a callout's label: white, bold, popping in once its mark is drawn */
  .gx-tag { position: absolute; white-space: nowrap; padding: 12px 26px 14px; border-radius: 18px; background: #fff; color: #121212;
            font-size: 42px; font-weight: 800; line-height: 1.15; box-shadow: 0 14px 40px rgba(0,0,0,.3);
            animation: gxPop .4s cubic-bezier(.2,.9,.3,1.25) calc(var(--in) + .4s) both; }
  /* a *keyword* in a label: a marker stroke in the graphic's color under dark ink, readable whatever the color */
  .gx-tag .gx-hi { color: inherit; background: linear-gradient(transparent 60%, color-mix(in srgb, var(--gc) 60%, transparent) 60%); }
  .gx-tag.gx-up { translate: -50% calc(-100% - 14px); }
  .gx-tag.gx-down { translate: -50% 14px; }
  .gx-tag.gx-side { translate: 0 -50%; }
  .gx-tag.gx-side.gx-flip { translate: -100% -50%; }
  .gx-tag.gx-tab { translate: 0 calc(-100% - 14px); }
  .gx-tag.gx-tab.gx-below { translate: 0 14px; }

  /* lower third: a name and a title near the bottom of the picture, above the captions.
     bar (default): an accent bar and a dark panel; box: the name on the accent, the title on white;
     line: no panel, a rule drawn under the name; tech: a HUD panel with a monospace title */
  .gx-lower { left: 90px; bottom: 790px; display: flex; align-items: stretch; max-width: 820px; }
  .gx-lower.ls-right { left: auto; right: 150px; flex-direction: row-reverse; text-align: right; }
  body[data-size="1920x1080"] .gx-lower { left: 110px; bottom: 230px; max-width: 1100px; }
  body[data-size="1920x1080"] .gx-lower.ls-right { left: auto; right: 110px; }
  .gx-bar { flex: none; width: 14px; border-radius: 7px; background: var(--gc); transform-origin: 50% 100%;
            animation: gxGrowY .32s cubic-bezier(.2,.8,.2,1) var(--in) both; }
  .gx-lt { margin-left: 12px; padding: 16px 34px 20px 26px; border-radius: 0 20px 20px 0; background: rgba(12,12,16,.74);
           animation: gxWipe .5s cubic-bezier(.7,0,.25,1) calc(var(--in) + .12s) both; }
  .ls-right .gx-lt { margin: 0 12px 0 0; border-radius: 20px 0 0 20px; }
  .gx-lt b { display: block; font-size: 60px; font-weight: 800; line-height: 1.12; letter-spacing: -1px; color: #fff; }
  .gx-lt small { display: block; margin-top: 6px; font-size: 36px; font-weight: 600; line-height: 1.25; color: #e2e1e8;
                 animation: gxRise .4s cubic-bezier(.2,.8,.2,1) calc(var(--in) + .4s) both; }
  .ls-box .gx-bar, .ls-line .gx-bar, .ls-tech .gx-bar { display: none; }
  .ls-box .gx-lt { margin: 0; padding: 0; border-radius: 0; background: none; animation: none; display: flex; flex-direction: column; align-items: flex-start; }
  .ls-box.ls-right .gx-lt { align-items: flex-end; }
  .ls-box .gx-lt b { padding: 10px 26px 14px; background: var(--gc); color: var(--on-accent); animation: gxWipe .45s cubic-bezier(.7,0,.25,1) var(--in) both; }
  .ls-box .gx-lt b .gx-hi { color: inherit; }
  .ls-box .gx-lt small { margin-top: 0; padding: 8px 26px 10px; background: #fff; color: #121212; animation: gxWipe .45s cubic-bezier(.7,0,.25,1) calc(var(--in) + .18s) both; }
  .ls-line .gx-lt { margin: 0; padding: 0; border-radius: 0; background: none; text-shadow: 0 2px 6px rgba(0,0,0,.5), 0 6px 30px rgba(0,0,0,.5);
                    animation: gxFade .5s ease-out var(--in) both; }
  .ls-line .gx-lt b::after { content: ''; display: block; height: 6px; margin-top: 14px; border-radius: 3px; background: var(--gc); transform-origin: 0 50%;
                             animation: gxGrowX .6s cubic-bezier(.7,0,.25,1) calc(var(--in) + .1s) both; }
  .ls-line.ls-right .gx-lt b::after { transform-origin: 100% 50%; }
  .ls-tech .gx-lt { margin: 0; padding: 18px 34px 20px; border-radius: 4px; background: rgba(6,14,20,.82);
                    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--gc) 60%, transparent), 0 0 30px color-mix(in srgb, var(--gc) 30%, transparent); }
  .ls-tech .gx-lt b { color: #eafcff; }
  .ls-tech .gx-lt small { font-family: "JetBrains Mono", "Liberation Mono", monospace; font-size: 30px; font-weight: 500; letter-spacing: .12em;
                          text-transform: uppercase; color: #bfe3ea; }

  /* callouts: an arrow drawn in to a point, a ring around it, a box around a region, a marker
     swipe, a spotlight, a pin. Their marks sit on a zero-size box at the point. */
  .gx-arrow, .gx-circle, .gx-pin, .gx-icon, .gx-shapes, .hv-lock { width: 0; height: 0; }
  .gx-arrow svg { transform-origin: 26px 200px; }
  .gx-arrow svg.a-ul { scale: -1 1; }
  .gx-arrow svg.a-dr { scale: 1 -1; }
  .gx-arrow svg.a-dl { scale: -1 -1; }
  .gx-arrow .gx-head { animation-duration: .16s; animation-delay: calc(var(--in) + .36s); }
  .gx-circle .gx-draw { stroke-width: 10; animation-duration: .6s; }
  .gx-box .gx-draw { stroke-width: 9; animation-duration: .6s; }
  .gx-highlight { --gc: #ffd84d; }
  .gx-mark { position: absolute; inset: 0; border-radius: 10px; background: color-mix(in srgb, var(--gc) 42%, transparent);
             box-shadow: 0 0 0 3px color-mix(in srgb, var(--gc) 70%, transparent); transform-origin: 0 50%;
             animation: gxGrowX .45s cubic-bezier(.6,0,.3,1) var(--in) both; }
  @property --sr { syntax: '<length>'; inherits: false; initial-value: 0px; }
  .gx-dim { position: absolute; inset: 0; --sr: var(--r);
            background: radial-gradient(circle at var(--px) var(--py), transparent calc(var(--sr) - 2px), rgba(4,4,8,.66) var(--sr));
            animation: gxSpot .6s cubic-bezier(.6,0,.3,1) var(--in) both; }
  @keyframes gxSpot { from { --sr: 1800px; opacity: 0; } 30% { opacity: 1; } to { --sr: var(--r); opacity: 1; } }
  .gx-dot { position: absolute; left: -20px; top: -20px; width: 40px; height: 40px; border-radius: 50%; background: #fff; border: 10px solid var(--gc);
            animation: gxPop .35s cubic-bezier(.2,.9,.3,1.3) var(--in) both; }
  .gx-dot::after { content: ''; position: absolute; inset: -24px; border-radius: 50%; border: 6px solid #fff; opacity: 0;
                   animation: gxPing 1.1s ease-out calc(var(--in) + .2s) 2; }
  @keyframes gxPing { from { opacity: .9; scale: .5; } to { opacity: 0; scale: 1.6; } }
  .gx-tag.gx-pintag { left: 40px; top: -100px; }
  .gx-tag.gx-pintag.gx-flip { left: auto; right: 40px; }
  .gx-tag.gx-pintag.gx-below { top: 40px; }

  /* motion graphics: an icon on a badge with a burst, and accents (a burst, rings, speed lines, dots, confetti) */
  .gx-badge { position: absolute; display: grid; place-items: center; border-radius: 50%; background: var(--gc); box-shadow: 0 16px 44px rgba(0,0,0,.35);
              animation: gxPop .45s cubic-bezier(.2,.9,.3,1.3) var(--in) both; }
  .gx .gx-badge svg { position: static; width: 58%; height: 58%; filter: none; }
  .gx-badge .gx-draw { stroke: var(--on-accent); stroke-width: 4.5; animation-duration: .4s; animation-delay: calc(var(--in) + .2s); }
  .gx-glyph { line-height: 1; font-family: "Noto Color Emoji", "Inter", sans-serif; font-weight: 800; color: var(--on-accent); }
  .ic-plain .gx-badge { background: none; box-shadow: none; }
  .gx.ic-plain .gx-badge svg { filter: drop-shadow(0 4px 12px rgba(0,0,0,.5)); }
  .ic-plain .gx-badge .gx-draw { stroke: #fff; stroke-width: 5.5; }
  .ic-plain .gx-glyph { color: #fff; }
  .gx-rays line { fill: none; stroke: var(--gc); stroke-width: 9; stroke-linecap: round; stroke-dasharray: 1 1; stroke-dashoffset: 1;
                  animation: gxRay .55s cubic-bezier(.2,.8,.2,1) calc(var(--in) + var(--ray-at, 0s)) both; }
  @keyframes gxRay { from { stroke-dashoffset: 1; } 45% { stroke-dashoffset: 0; } to { stroke-dashoffset: -1; } }
  .gx-ring { position: absolute; border-radius: 50%; border: 7px solid var(--gc);
             animation: gxRingOut .9s cubic-bezier(.2,.8,.2,1) calc(var(--in) + var(--k) * .14s) both; }
  @keyframes gxRingOut { from { opacity: 0; scale: .1; } 8% { opacity: 1; } 70% { opacity: .8; } to { opacity: 0; scale: 1; } }
  .sh-lines, .sh-confetti { overflow: hidden; }
  .sh-lines i { position: absolute; left: 0; width: 70%; height: var(--t, 10px); border-radius: 99px; rotate: -12deg;
                background: linear-gradient(90deg, transparent, var(--gc) 35%, #fff 70%, transparent);
                animation: gxSweep .55s cubic-bezier(.5,0,.3,1) calc(var(--in) + var(--d)) both; }
  @keyframes gxSweep { from { translate: -110% 0; opacity: 0; } 15% { opacity: 1; } to { translate: 160% 0; opacity: 0; } }
  .sh-dots i { position: absolute; width: 20px; height: 20px; margin: -10px; border-radius: 50%; background: var(--gc);
               animation: gxDot .9s cubic-bezier(.2,.9,.3,1.3) calc(var(--in) + var(--d)) both; }
  @keyframes gxDot { from { opacity: 0; scale: 0; } 25% { opacity: 1; scale: 1.2; } 70% { opacity: 1; scale: 1; } to { opacity: 0; scale: 0; } }
  .sh-confetti i { position: absolute; top: -50px; width: var(--w); height: calc(var(--w) * .45); border-radius: 3px; background: var(--c);
                   animation: gxFall var(--t, 1.8s) cubic-bezier(.3,.1,.6,1) calc(var(--in) + var(--d)) both; }
  @keyframes gxFall { from { translate: 0 0; rotate: 0deg; } to { translate: var(--dx) var(--fall); rotate: var(--rot); } }

  /* kinetic type: big words animated in, in sync with the video. ta-<anim> sets how they come in,
     ts-<size> how big; gt-box sets each word on a white box, gt-outline in outline */
  .gx-text { translate: -50% -50%; text-align: center; }
  .gx-tx { font-weight: var(--head-weight, 900); line-height: 1.06; letter-spacing: -.02em; color: #fff; text-wrap: balance;
           text-shadow: 0 3px 8px rgba(0,0,0,.45), 0 10px 50px rgba(0,0,0,.55); }
  .has-head .gx-tx { font-family: var(--font-head); }
  .ts-s .gx-tx { font-size: 72px; }
  .ts-m .gx-tx { font-size: 100px; }
  .ts-l .gx-tx { font-size: 132px; }
  .ts-xl .gx-tx { font-size: 172px; }
  body[data-size="1920x1080"] .ts-l .gx-tx { font-size: 116px; }
  body[data-size="1920x1080"] .ts-xl .gx-tx { font-size: 150px; }
  .gx-w { display: inline-block; white-space: nowrap; margin: .02em .1em; }
  .gt-box .gx-w { padding: .02em .16em .08em; border-radius: .12em; background: #fff; color: #121212; text-shadow: none; }
  .gt-box .gx-w.gx-hi { background: var(--gc); color: var(--on-accent); }
  .gt-outline { color: transparent; -webkit-text-stroke: .035em #fff; text-shadow: none; }
  .gt-outline .gx-hi { color: transparent; -webkit-text-stroke-color: var(--gc); }
  .ta-pop .gx-w { animation: gxPop .4s cubic-bezier(.2,.9,.3,1.3) calc(var(--in) + var(--k) * .12s) both; }
  .ta-slam .gx-w { animation: gxSlam .3s cubic-bezier(.3,.7,.3,1) calc(var(--in) + var(--k) * .14s) both; }
  @keyframes gxSlam { from { opacity: 0; scale: 2.8; filter: blur(8px); } 65% { opacity: 1; scale: .95; filter: blur(0); } to { opacity: 1; scale: 1; filter: none; } }
  .ta-slam .gx-tx { animation: hkJolt .4s linear calc(var(--in) + .24s) both; }
  .ta-type .gx-c { animation: gxFade .01s linear calc(var(--in) + var(--c) * .045s) both; }
  .ta-rise .gx-w { overflow: hidden; padding: 0 .02em .1em; vertical-align: top; }
  .ta-rise .gx-c { display: inline-block; animation: gxUp .5s cubic-bezier(.2,.8,.2,1) calc(var(--in) + var(--c) * .028s) both; }
  @keyframes gxUp { from { translate: 0 110%; opacity: 0; } 30% { opacity: 1; } to { translate: 0 0; opacity: 1; } }
  .ta-wave .gx-c { display: inline-block; animation: gxWave .5s cubic-bezier(.3,1.4,.5,1) calc(var(--in) + var(--c) * .035s) both; }
  @keyframes gxWave { from { opacity: 0; translate: 0 60px; scale: .6; } to { opacity: 1; translate: 0 0; scale: 1; } }
  .ta-stretch .gx-tx { animation: gxStretch .6s cubic-bezier(.2,.9,.3,1.15) var(--in) both; }
  @keyframes gxStretch { from { opacity: 0; scale: .15 1.5; letter-spacing: .5em; } to { opacity: 1; scale: 1 1; letter-spacing: -.02em; } }
  .ta-glitch .gx-tx { animation: gxFade .01s linear var(--in) both, hkGlitch .5s steps(1, end) var(--in) both; }
  .ta-count .gx-tx { animation: gxPop .4s cubic-bezier(.2,.9,.3,1.3) var(--in) both; }
  /* a number counting up (graphics.js countHtml): the count, then the figure as written, commas and all */
  .gx-num { display: inline-grid; font-variant-numeric: tabular-nums; }
  .gx-num > * { grid-area: 1 / 1; text-align: left; }
  .gx-num .count { animation: countUp var(--for, 1.2s) cubic-bezier(.2,.8,.2,1) calc(var(--in) + var(--d, 0s)) both,
                               fadeOut .01s linear calc(var(--in) + var(--d, 0s) + var(--for, 1.2s)) forwards; }
  .gx-num .gx-final { animation: gxFade .01s linear calc(var(--in) + var(--d, 0s) + var(--for, 1.2s)) both; }

  /* HUD: a targeting reticle locking on (hv-lock), a frame around the picture (hv-frame), a data
     panel (hv-data), and a scan over a region (hv-scan), in light monospace with accent lines */
  .gx-hud { color: #eafcff; font-family: "JetBrains Mono", "Liberation Mono", monospace; }
  .gx-hb { position: absolute; width: 46px; height: 46px; border: 0 solid var(--gc);
           animation: gxClose .5s cubic-bezier(.2,.8,.2,1) var(--in) both; }
  .gx-hb.c-tl { border-width: 7px 0 0 7px; }
  .gx-hb.c-tr { border-width: 7px 7px 0 0; }
  .gx-hb.c-bl { border-width: 0 0 7px 7px; }
  .gx-hb.c-br { border-width: 0 7px 7px 0; }
  @keyframes gxClose { from { opacity: 0; translate: calc(var(--sx) * 110px) calc(var(--sy) * 110px); } 50% { opacity: 1; } to { opacity: 1; translate: 0 0; } }
  .gx-orbit { animation: gxFade .3s ease-out calc(var(--in) + .3s) both, gxSpin 7s linear var(--in) infinite; }
  .gx-orbit circle { fill: none; stroke: var(--gc); stroke-width: 4; stroke-dasharray: 18 12; opacity: .85; }
  .gx-cross { animation: gxFade .2s linear calc(var(--in) + .45s) both; }
  .gx-cross line { stroke: var(--gc); stroke-width: 4; stroke-linecap: round; }
  .gx-pip { position: absolute; left: -7px; top: -7px; width: 14px; height: 14px; border-radius: 50%; background: var(--gc);
            animation: gxFade .01s linear calc(var(--in) + .45s) both, gxBlink .7s steps(1) calc(var(--in) + .45s) infinite; }
  .gx-read { position: absolute; white-space: nowrap; padding: 10px 20px 12px; background: rgba(6,12,18,.74); border-left: 6px solid var(--gc);
             animation: gxWipe .4s steps(12, end) calc(var(--in) + .5s) both; }
  .gx-read.gx-flip { border-left: 0; border-right: 6px solid var(--gc); text-align: right; }
  .gx-read b { display: block; font-size: 34px; font-weight: 500; letter-spacing: .1em; text-transform: uppercase; }
  .gx-read small { display: block; margin-top: 4px; font-size: 24px; letter-spacing: .14em; color: #a9c4cc; }
  .gx-deco { position: absolute; inset: 0; }
  .hv-frame .gx-hb, .hv-scan .gx-hb { width: 90px; height: 90px; }
  .hv-scan .gx-hb { width: 60px; height: 60px; }
  .hv-frame .gx-hb.c-tl, .hv-scan .gx-hb.c-tl { left: 0; top: 0; }
  .hv-frame .gx-hb.c-tr, .hv-scan .gx-hb.c-tr { right: 0; top: 0; }
  .hv-frame .gx-hb.c-bl, .hv-scan .gx-hb.c-bl { left: 0; bottom: 0; }
  .hv-frame .gx-hb.c-br, .hv-scan .gx-hb.c-br { right: 0; bottom: 0; }
  .gx-ruler { position: absolute; left: 26px; top: 22%; bottom: 22%; width: 26px; opacity: .8;
              background: repeating-linear-gradient(to bottom, var(--gc) 0 3px, transparent 3px 30px);
              -webkit-mask-image: linear-gradient(transparent, #000 15%, #000 85%, transparent); mask-image: linear-gradient(transparent, #000 15%, #000 85%, transparent);
              animation: gxFade .5s ease-out calc(var(--in) + .3s) both; }
  .gx-sweep { position: absolute; left: 0; right: 0; top: 0; height: 4px; background: var(--gc); opacity: 0;
              box-shadow: 0 0 24px 6px color-mix(in srgb, var(--gc) 60%, transparent);
              animation: gxScan 1.2s cubic-bezier(.4,0,.6,1) calc(var(--in) + .1s) both; }
  @keyframes gxScan { from { top: 0%; opacity: 0; } 10%, 90% { opacity: 1; } to { top: 100%; opacity: 0; } }
  .gx-htop { position: absolute; left: 30px; top: 26px; display: flex; align-items: center; gap: 16px;
             font-size: 32px; letter-spacing: .14em; text-transform: uppercase; text-shadow: 0 2px 8px rgba(0,0,0,.6);
             animation: gxWipe .5s steps(14, end) calc(var(--in) + .3s) both; }
  .gx-htop b { font-weight: 500; }
  .gx-rec { width: 22px; height: 22px; border-radius: 50%; background: #ff3b3b; animation: gxBlink 1s steps(1) var(--in) infinite; }
  .hv-data { min-width: 440px; max-width: 760px; padding: 26px 32px 28px; border-radius: 6px; background: rgba(6,12,18,.78);
             box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--gc) 50%, transparent), 0 20px 50px rgba(0,0,0,.35);
             animation: gxShow .01s linear var(--in) both, gxPanel .4s cubic-bezier(.2,.8,.2,1) var(--in) both, gxOut .3s ease-in var(--out, 999s) forwards; }
  @keyframes gxPanel { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0 0 0 0); } }
  .hv-data h6 { margin-bottom: 14px; font-size: 26px; font-weight: 500; letter-spacing: .16em; text-transform: uppercase; color: #bfe3ea; }
  .gx-row { animation: gxRise .4s cubic-bezier(.2,.8,.2,1) calc(var(--in) + .25s + var(--k) * .22s) both; }
  .gx-row + .gx-row { margin-top: 18px; }
  .gx-k { display: block; font-size: 26px; letter-spacing: .14em; text-transform: uppercase; color: #a9c4cc; }
  .gx-v { display: block; font-family: "Inter", "Liberation Sans", sans-serif; font-size: 64px; font-weight: 800; line-height: 1.08; color: #fff; }
  .gx-meter { display: block; height: 12px; margin-top: 10px; border-radius: 6px; background: rgba(255,255,255,.14); overflow: hidden; }
  .gx-meter i { display: block; width: var(--pct); height: 100%; background: var(--gc); transform-origin: 0 50%;
                animation: gxGrowX .9s cubic-bezier(.2,.8,.2,1) calc(var(--in) + .35s + var(--k) * .22s) both; }
  .hv-scan { overflow: hidden; }
  .gx-grid { position: absolute; inset: 0; opacity: .45;
             background-image: linear-gradient(color-mix(in srgb, var(--gc) 60%, transparent) 2px, transparent 2px),
                               linear-gradient(90deg, color-mix(in srgb, var(--gc) 60%, transparent) 2px, transparent 2px);
             background-size: 60px 60px;
             animation: gxReveal 1.2s cubic-bezier(.4,0,.6,1) calc(var(--in) + .1s) both, fadeOut .6s ease-in calc(var(--in) + 1.4s) forwards; }
  @keyframes gxReveal { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0 0 0 0); } }
  .gx-read.gx-inset { left: 24px; top: 24px; }

  /* measure: a dimension line from one point to another (rotated to it), its ends ticked, and its
     label above the middle, kept upright, its number counting up */
  .gx-measure { height: 0; transform-origin: 0 0; rotate: var(--ang, 0deg); }
  .gx-ml { position: absolute; left: 0; right: 0; top: -4px; height: 8px; border-radius: 4px; background: var(--gc);
           box-shadow: 0 3px 10px color-mix(in srgb, var(--gc) 45%, transparent); animation: gxGrowX .6s cubic-bezier(.6,0,.3,1) var(--in) both; }
  .gx-mt { position: absolute; top: -22px; width: 8px; height: 44px; border-radius: 4px; background: var(--gc); animation: gxGrowY .3s ease-out var(--in) both; }
  .gx-mt.a { left: -4px; }
  .gx-mt.b { right: -4px; }
  .gx-mlab { position: absolute; left: 50%; top: -88px; translate: -50% 0; rotate: calc(-1 * var(--ang, 0deg)); white-space: nowrap; padding: 8px 22px 10px;
             border-radius: 999px; background: var(--gc); color: var(--on-accent); font-size: 40px; font-weight: 800; font-variant-numeric: tabular-nums;
             box-shadow: 0 10px 26px rgba(0,0,0,.25); animation: gxPop .4s cubic-bezier(.2,.9,.3,1.25) calc(var(--in) + .35s) both; }
  .gx-mlab .gx-num .count, .gx-mlab .gx-num .gx-final { --for: .75s; }

  /* cursor: a pointer gliding in from --dx/--dy and tapping its point, a ring spreading from the tap */
  .gx-cursor { width: 0; height: 0; z-index: 3;
               animation: gxShow .01s linear var(--in) both, gxGlide .6s cubic-bezier(.3,.7,.2,1) var(--in) both, gxOut .25s ease-in var(--out, 999s) forwards; }
  @keyframes gxGlide { from { translate: var(--dx) var(--dy); } to { translate: 0 0; } }
  .gx-cursor svg { left: -2px; top: -2px; transform-origin: 2px 2px; filter: drop-shadow(0 6px 10px rgba(0,0,0,.35));
                   animation: gxPress .22s ease-in-out calc(var(--in) + .62s) both; }
  .gx-ptr { fill: #fff; stroke: #171411; stroke-width: 3; stroke-linejoin: round; }
  @keyframes gxPress { 50% { scale: .82; } }
  .gx-tap { position: absolute; left: -34px; top: -34px; width: 68px; height: 68px; border-radius: 50%; border: 6px solid var(--gc); opacity: 0;
            animation: gxTapRing .6s ease-out calc(var(--in) + .67s) both; }
  @keyframes gxTapRing { from { opacity: 1; scale: .3; } to { opacity: 0; scale: 1.6; } }

  /* stamp: a verdict slammed on at an angle (green unless color= says otherwise) */
  .gx-stamp { width: 0; height: 0; --gc: #1f9d55; }
  .gx-st { position: absolute; left: 0; top: 0; transform: translate(-50%, -50%) rotate(-7deg); white-space: nowrap; padding: 14px 34px 18px; border-radius: 18px;
           border: 7px solid var(--gc); color: var(--gc); background: rgba(255,255,255,.95); font-size: 64px; font-weight: 900;
           letter-spacing: .02em; text-transform: uppercase; box-shadow: 0 18px 50px rgba(0,0,0,.25); animation: gxStamp .35s cubic-bezier(.3,.7,.3,1) var(--in) both; }
  .gx-st .gx-hi { color: inherit; }
  @keyframes gxStamp { from { opacity: 0; scale: 2.4; filter: blur(6px); } 70% { opacity: 1; scale: .94; filter: none; } to { opacity: 1; scale: 1; } }

  /* notify: a notification card sliding down into place, then up and away */
  .gx-notify { translate: -50% 0; display: flex; align-items: center; gap: 22px; padding: 22px 28px; border-radius: 30px; background: rgba(255,255,255,.97);
               color: #171411; box-shadow: 0 24px 60px rgba(20,30,80,.3); z-index: 2;
               animation: gxShow .01s linear var(--in) both, gxDrop .5s cubic-bezier(.2,.9,.3,1.15) var(--in) both, gxLift .35s ease-in var(--out, 999s) forwards; }
  @keyframes gxDrop { from { opacity: 0; translate: -50% -70px; } to { opacity: 1; translate: -50% 0; } }
  @keyframes gxLift { to { opacity: 0; translate: -50% -50px; } }
  .gx-nimg { width: 78px; height: 78px; object-fit: contain; flex: none; }
  .gx-nicon { display: grid; place-items: center; flex: none; width: 78px; height: 78px; border-radius: 22px; background: var(--gc); }
  .gx .gx-nicon svg { position: static; width: 60%; height: 60%; filter: none; }
  .gx-nicon .gx-draw { stroke: var(--on-accent); stroke-width: 4; }
  .gx-ntext small { display: block; font-size: 26px; font-weight: 600; color: #7a7268; }
  .gx-ntext b { display: block; font-size: 34px; font-weight: 800; line-height: 1.2; }
  .gx-ntext span { display: block; margin-top: 2px; font-size: 28px; font-weight: 600; color: #4b443c; }

  /* chips: a row of pills popping in one after another; gx-checks puts a green check on each */
  .gx-chips { translate: -50% -50%; display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; }
  .gx-chip { display: flex; align-items: center; gap: 10px; padding: 12px 24px 14px; border-radius: 999px; background: #fff; color: #171411;
             font-size: 38px; font-weight: 800; box-shadow: 0 8px 22px rgba(0,0,0,.14); animation: gxPop .4s cubic-bezier(.2,.9,.3,1.3) calc(var(--in) + var(--k) * .28s) both; }
  .gx-checks .gx-chip { padding-left: 12px; font-size: 34px; }
  .gx-chip i { display: grid; place-items: center; width: 46px; height: 46px; border-radius: 50%; background: #1f9d55; color: #fff; font-style: normal; font-size: 28px; }

  /* ticker: a number counting from --from to --to (the last three digits, zero-padded, when the
     thousands stay put; otherwise the plain number, then the figure as written) */
  @property --gxt { syntax: '<integer>'; inherits: false; initial-value: 0; }
  @counter-style gx-pad3 { system: extends decimal; pad: 3 "0"; }
  .gx-ticker { translate: -50% -50%; }
  .gx-tk { display: inline-block; white-space: nowrap; padding: 10px 28px 12px; border-radius: 18px; background: #171411; color: #fff; font-size: 56px; font-weight: 800;
           font-variant-numeric: tabular-nums; box-shadow: 0 12px 30px rgba(0,0,0,.25); animation: gxPop .4s cubic-bezier(.2,.9,.3,1.3) var(--in) both; }
  .gx-tn { counter-reset: gxt var(--gxt); animation: gxTick var(--for, 2.2s) cubic-bezier(.4,0,.2,1) calc(var(--in) + .45s) both; }
  .gx-tn::before { content: counter(gxt); }
  .gx-tn.pad::before { content: counter(gxt, gx-pad3); }
  @keyframes gxTick { from { --gxt: var(--from); } to { --gxt: var(--to); } }
  .gx-tswap { display: inline-grid; }
  .gx-tswap > * { grid-area: 1 / 1; text-align: left; }
  .gx-tswap .gx-tn { animation: gxTick var(--for, 2.2s) cubic-bezier(.4,0,.2,1) calc(var(--in) + .45s) both, fadeOut .01s linear calc(var(--in) + .45s + var(--for, 2.2s)) forwards; }
  .gx-tfin { animation: gxFade .01s linear calc(var(--in) + .45s + var(--for, 2.2s)) both; }
"""

# The SVG filters behind the RGB split (the glitch transition, the glitch hook): a CSS filter can
# only point at an SVG filter in the same page, so a little script adds them once the page loads.
FX_SCRIPT = """<script>
  addEventListener('DOMContentLoaded', () => {
    const split = (id, d) => '<filter id="' + id + '" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">'
      + '<feColorMatrix in="SourceGraphic" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/><feOffset in="r" dx="' + d + '" result="r2"/>'
      + '<feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>'
      + '<feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/><feOffset in="b" dx="' + (-d) + '" result="b2"/>'
      + '<feBlend in="r2" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b2" mode="screen"/></filter>';
    document.body.insertAdjacentHTML('beforeend', '<svg class="fx-defs" width="0" height="0" style="position:absolute" aria-hidden="true">' + split('fx-rgb', 14) + split('fx-rgb2', -22) + '</svg>');
  });
</script>
"""

AVATAR_SVG = ('<svg viewBox="0 0 100 100"><circle cx="50" cy="38" r="18" fill="#ffffff55"/>'
              '<path d="M18 92c4-20 18-30 32-30s28 10 32 30z" fill="#ffffff55"/></svg>')

TEMPLATES = {}

# ---------------------------------------------------------------- how-to
TEMPLATES["how-to.html"] = dict(
    bgs=[(0, 2.5), (2.5, 16), (16, 20)],
    pal=dict(bg="#0f3d33", accent="#ffbdd3"), disp="condensed", fields=["accent", "paper", "ink"],
    doc="""  Template: tutorial / how-to, or a product demo told as steps (see
  references/video-types.md). 20 seconds: a hook, three steps on a phone
  screen with a tap on each, and a CTA.

  Replace the hook, each step's title, and each phone screen. The screens
  are placeholder UI drawn in CSS; for a real product, swap a screen's
  contents for a screenshot (portrait, ideally 1170x2532 or similar):
    <img class="shot" src="assets/step-1.png" alt="">
  or a screen recording of the step, which render.js cuts to the screen's
  own shape so nothing is lost off the top or bottom:
    <video class="shot" src="assets/step-1.mp4" data-loop="false"></video>
  and move its .tap ring onto the thing the viewer should tap. To add or
  drop a step, copy or remove a .step-title / .screen pair and shift the
  later --in / --out / --tap times.""",
    body_attrs='data-duration="20" data-drop="2.5" data-music="mallets" data-energy="3"',
    css="""
  .stage { position: absolute; left: 90px; right: 150px; top: 330px; bottom: 470px; }
  .titles { position: relative; height: 200px; }
  .step-title { position: absolute; left: 0; top: 0; right: 0; }
  .step-title .label { color: var(--accent); margin-bottom: 10px; }
  .step-title .disp { font-size: calc(80px * var(--disp-k)); font-weight: 800; }
  .phone { position: absolute; left: 195px; top: 230px; width: 450px; height: 890px;
           border-radius: 64px; background: #050507; border: 3px solid #34343f; padding: 18px;
           box-shadow: 0 26px 60px #0004;
           animation: riseIn .8s var(--e-out) var(--in) both, sceneOut .28s var(--e-exit) var(--out) forwards; }
  .notch { position: absolute; left: 50%; top: 30px; width: 120px; height: 30px; margin-left: -60px; border-radius: 15px; background: #000; z-index: 3; }
  .screen { position: absolute; inset: 18px; border-radius: 48px; overflow: hidden; background: #f1f2f4; color: #17171c; }
  .shot { width: 100%; height: 100%; object-fit: cover; display: block; }
  .ui-bar { height: 150px; padding: 78px 34px 0; font-size: 34px; font-weight: 800; }
  .ui-row { margin: 0 28px 18px; height: 86px; border-radius: 20px; background: #fff; display: flex; align-items: center; padding: 0 24px; gap: 18px; font-size: 26px; font-weight: 600; color: #3a3a44; }
  .ui-row i { width: 44px; height: 44px; border-radius: 12px; background: #dfe2e7; display: block; flex: none; }
  .ui-row b { flex: 1; height: 16px; border-radius: 8px; background: #dfe2e7; display: block; }
  .ui-chip { display: inline-block; padding: 16px 24px; border-radius: 20px; background: #fff; border: 3px solid #dfe2e7; font-size: 26px; font-weight: 700; color: #3a3a44; margin-right: 10px; }
  .ui-chip.on { border-color: var(--accent); background: var(--accent); color: var(--on-accent); }
  .ui-chips { display: flex; gap: 8px; padding: 16px 28px; }
  .ui-chips .ui-chip { flex: 1; margin: 0; padding: 16px 0; font-size: 24px; text-align: center; }
  .ui-btn { position: absolute; left: 28px; right: 28px; bottom: 48px; height: 96px; border-radius: 26px; background: var(--accent); color: var(--on-accent); display: grid; place-items: center; font-size: 32px; font-weight: 800; }
  .ui-fab { position: absolute; right: 34px; bottom: 54px; width: 116px; height: 116px; border-radius: 50%; background: var(--accent); color: var(--on-accent); display: grid; place-items: center; font-size: 64px; font-weight: 500; }
  .tap { position: absolute; width: 150px; height: 150px; margin: -75px 0 0 -75px; border-radius: 50%; border: 8px solid var(--accent);
         animation: tapRing .7s ease-out var(--tap) both; opacity: 0; }
  @keyframes tapRing { 0% { opacity: 0; transform: scale(.3); } 25% { opacity: 1; } 100% { opacity: 0; transform: scale(1.4); } }
""",
    body="""
  <!-- 0–2.5s: hook -->
  <div class="scene" style="--out:2.3s">
    <div class="huge now" style="--in:.05s">How to set up</div>
    <div class="huge lift" style="--in:.35s">recurring</div>
    <div class="huge lift" style="--in:.5s">invoices</div>
    <div class="huge slam accent" style="--in:1s" data-sfx="pop">in 3 steps.</div>
  </div>

  <!-- 2.5–16s: three steps, 4.5s each -->
  <div class="stage on-paper">
    <div class="titles">
      <div class="step-title gone" style="--in:2.55s; --out:6.9s">
        <div class="label">Step 1 of 3</div><div class="disp">Open Invoices, tap +</div></div>
      <div class="step-title gone" style="--in:7.1s; --out:11.4s">
        <div class="label">Step 2 of 3</div><div class="disp">Pick "Monthly"</div></div>
      <div class="step-title gone" style="--in:11.6s; --out:15.8s">
        <div class="label">Step 3 of 3</div><div class="disp">Hit Save</div></div>
    </div>
    <div class="phone" style="--in:2.6s; --out:15.8s" data-sfx="whoosh">
      <div class="notch"></div>
      <div class="screen gone" style="--in:2.6s; --out:6.9s">
        <div class="ui-bar">Invoices</div>
        <div class="ui-row"><i></i><b></b></div>
        <div class="ui-row"><i></i><b></b></div>
        <div class="ui-row"><i></i><b></b></div>
        <div class="ui-fab">+</div>
        <div class="tap" style="--tap:5.0s; left:316px; top:736px" data-sfx="tap:tap"></div>
      </div>
      <div class="screen gone" style="--in:7.1s; --out:11.4s">
        <div class="ui-bar">New invoice</div>
        <div class="ui-row">Client<b></b></div>
        <div class="ui-row">Amount<b></b></div>
        <div style="padding: 20px 28px 0; font-size: 26px; font-weight: 700; color: #3a3a44;">Repeat</div>
        <div class="ui-chips"><span class="ui-chip">Weekly</span><span class="ui-chip on">Monthly</span><span class="ui-chip">Yearly</span></div>
        <div class="tap" style="--tap:9.4s; left:204px; top:459px" data-sfx="tap:tap"></div>
      </div>
      <div class="screen gone" style="--in:11.6s; --out:15.8s">
        <div class="ui-bar">Review</div>
        <div class="ui-row">Monthly, on the 1st</div>
        <div class="ui-row">Reminder after 3 days</div>
        <div class="ui-btn">Save</div>
        <div class="tap" style="--tap:13.9s; left:204px; top:752px" data-sfx="tap:tap"></div>
      </div>
    </div>
  </div>

  <!-- 16–20s: payoff + CTA -->
  <div class="scene">
    <div class="huge slam accent" style="--in:16.1s; font-size: calc(270px * var(--disp-k))" data-sfx="chime">Done.</div>
    <div class="mid rise" style="--in:16.6s; margin-top: 24px">Your invoices now send themselves.</div>
    <div class="small fade" style="--in:17.4s; margin-top: 40px">Save this for later. Follow for more.</div>
  </div>
""")

# ---------------------------------------------------------------- testimonial
TEMPLATES["testimonial.html"] = dict(
    bgs=[(0, 3.2), (3.2, 8), (8, 13.5), (13.5, 17.5), (17.5, 20)],
    pal=dict(bg="#22323e", accent="#9fdcff"), disp="normal", fields=["ink", "paper", "ink", "accent", "ink"],
    doc="""  Template: customer testimonial or case study, also a pull-quote from an
  interview (see references/video-types.md). 20 seconds: the result in the
  customer's words, who they are, before and after, the numbers, and a CTA.

  Every bracketed placeholder must be replaced with the customer's real
  words, name, role, and numbers, used with their permission. Never invent
  or polish a quote, and never fill in a number you can't source. Replace
  the avatar with their photo:
    <img class="avatar" src="assets/customer.jpg" alt="">
  Stars are optional; keep them only if they reflect a real rating.""",
    body_attrs='data-duration="20" data-drop="3.2" data-music="piano" data-energy="2"',
    css="""
  .quote-mark { font-family: var(--font-disp), "Inter", sans-serif; font-size: 300px; font-weight: 900; line-height: .7; color: var(--accent); height: 110px; }
  .quote { font-family: var(--font-disp), "Inter", "Liberation Sans", sans-serif; font-stretch: var(--disp-w); font-size: calc(114px * var(--disp-k)); font-weight: 700; line-height: 1.04; letter-spacing: var(--disp-ls); }
  .avatar { width: 240px; height: 240px; border-radius: 50%; object-fit: cover; display: grid; place-items: center;
            background: var(--bg); overflow: hidden; }
  .avatar svg { width: 100%; height: 100%; }
  .stars { display: flex; gap: 14px; margin-top: 36px; }
  .stars span { font-size: 76px; color: var(--text); }
  .ba { padding: 0 0 0 40px; border-left: 14px solid var(--bad); }
  .ba.good { border-color: var(--ok); }
  .ba .label { margin-bottom: 14px; }
  .ba .mid { font-size: 76px; line-height: 1.08; }
    .stat { display: flex; align-items: baseline; gap: 10px; }
  .stat .num { font-family: var(--font-disp), "Inter", sans-serif; font-size: calc(346px * var(--disp-k)); font-weight: 800; letter-spacing: -.05em; line-height: .86; color: var(--accent); }
  .stat .unit { font-size: 110px; font-weight: 800; color: var(--accent); }
""",
    body=f"""
  <!-- 0–3.2s: the result, in their words -->
  <div class="scene" style="--out:3.0s">
    <div class="quote-mark now" style="--in:.05s" data-lint="off">“</div>
    <div class="quote now" style="--in:.15s">[The result,</div>
    <div class="quote swipe" style="--in:.55s">in their own</div>
    <div class="quote swipe accent" style="--in:1.05s">words.]”</div>
  </div>

  <!-- 3.2–8s: who they are -->
  <div class="scene" style="--out:7.8s">
    <div class="avatar pop" style="--in:3.3s">{AVATAR_SVG}</div>
    <div class="big rise" style="--in:3.7s; margin-top: 44px">[Customer name]</div>
    <div class="small fade" style="--in:4.0s; margin-top: 16px">[Role], [Company]</div>
    <div class="stars">
      <span class="pop" style="--in:4.6s" data-sfx="tick">★</span>
      <span class="pop" style="--in:4.8s" data-sfx="tick">★</span>
      <span class="pop" style="--in:5s" data-sfx="tick">★</span>
      <span class="pop" style="--in:5.2s" data-sfx="tick">★</span>
      <span class="pop" style="--in:5.4s" data-sfx="tick">★</span>
    </div>
  </div>

  <!-- 8–13.5s: before and after -->
  <div class="scene" style="--out:13.3s" data-sfx="whoosh:out">
    <div class="ba swipe" style="--in:8.2s">
      <div class="label" style="color: var(--bad)">Before</div>
      <div class="mid">[What it was like before]</div>
    </div>
    <div class="ba good swipe" style="--in:10.0s; margin-top: 90px" data-sfx="swish">
      <div class="label" style="color: var(--ok)">After</div>
      <div class="mid">[What changed]</div>
    </div>
  </div>

  <!-- 13.5–17.5s: the numbers -->
  <div class="scene" style="--out:17.3s">
    <div class="rise" style="--in:13.6s">
      <div class="stat"><span class="num count" style="--in:13.7s; --to:6; --land:14.9s" data-sfx="pop:land"></span><span class="unit">hrs</span></div>
      <div class="small" style="margin-top: 14px">[saved every week]</div>
    </div>
    <div class="rise" style="--in:14.6s; margin-top: 50px">
      <div class="stat"><span class="num count" style="--in:14.7s; --to:40; --land:15.9s" data-sfx="pop:land"></span><span class="unit">%</span></div>
      <div class="small" style="margin-top: 14px">[fewer late payments]</div>
    </div>
  </div>

  <!-- 17.5–20s: CTA -->
  <div class="scene">
    <div class="huge lift" style="--in:17.55s">Read the full story</div>
    <div class="mid rise accent" style="--in:17.9s; margin-top: 34px">Link in bio</div>
  </div>
""")

# ---------------------------------------------------------------- faq
TEMPLATES["faq.html"] = dict(
    bgs=[(0, 2.5), (2.5, 8.5), (8.5, 14.5), (14.5, 18)],
    pal=dict(bg="#7d1a40", accent="#ffd84d"), disp="narrow", fields=["ink", "accent", "paper", "ink"],
    doc="""  Template: FAQ, myth vs fact, or an educational answer (see
  references/video-types.md). 18 seconds: a viewer's question as a comment
  bubble, the short answer with three supporting points, a myth struck
  through and the fact, and a CTA.

  Use real questions customers actually ask, and answers that are true
  for the product today. Replace @username only with a real commenter's
  handle if you're replying to them (with the platform's reply feature,
  ideally); otherwise drop the handle line.""",
    body_attrs='data-duration="18" data-drop="2.5" data-music="mallets" data-energy="3"',
    css="""
  .bubble { background: #fff; color: #17171c; border-radius: 44px 44px 44px 8px; padding: 44px 48px 54px; }
  .handle { display: flex; align-items: center; gap: 16px; font-size: 36px; font-weight: 700; color: #5f6068; margin-bottom: 22px; }
  .handle i { width: 56px; height: 56px; border-radius: 50%; background: var(--accent); display: block; }
  .bubble .q { font-size: 96px; font-weight: 800; line-height: 1.04; letter-spacing: -3px; }
  .point { font-size: 54px; font-weight: 700; letter-spacing: -1px; padding: 26px 0; border-top: 5px solid var(--text); }
  .point.first { margin-top: 40px; }
  [data-big] { font-size: 88px; line-height: 1.06; letter-spacing: -2.5px; }
  /* strikes through every wrapped line of the myth at --cut */
  .myth-text { background: linear-gradient(var(--bad), var(--bad)) no-repeat 0 58% / 0% 10px;
               -webkit-box-decoration-break: clone; box-decoration-break: clone;
               animation: strike .45s cubic-bezier(.6,0,.2,1) var(--cut) both, dimDown .4s ease-out var(--cut) forwards; }
  @keyframes strike { to { background-size: 100% 10px; } }
  @keyframes dimDown { to { color: var(--muted); } }
""",
    body="""
  <!-- 0–2.5s: the question -->
  <div class="scene" style="--out:2.35s">
    <div class="bubble now" style="--in:.1s" data-sfx="ping">
      <div class="handle"><i></i>Reply to @username</div>
      <div class="q">Do I need a card to start the free trial?</div>
    </div>
  </div>

  <!-- 2.5–8.5s: the answer -->
  <div class="scene" style="--out:8.3s">
    <div class="small rise" style="--in:2.6s">Short answer:</div>
    <div class="huge slam" style="--in:2.9s; font-size: calc(420px * var(--disp-k)); line-height: .8; margin-left: -.05em" data-sfx="impact">No.</div>
    <div class="point first swipe" style="--in:4.2s" data-sfx="swish">Sign up with just an email</div>
    <div class="point swipe" style="--in:5.0s">Every feature, for 14 days</div>
    <div class="point swipe" style="--in:5.8s">Add a card only if you stay</div>
  </div>

  <!-- 8.5–14.5s: myth vs fact -->
  <div class="scene" style="--out:14.3s">
    <div class="label rise" style="--in:8.6s; color: var(--bad)">Myth</div>
    <div class="rise" style="--in:8.8s; margin-top: 14px">
      <span class="mid myth-text" data-big style="--cut:10.3s" data-sfx="pencil:cut:.45">You get charged when the trial ends.</span>
    </div>
    <div class="label rise" style="--in:11.2s; color: var(--ok); margin-top: 60px">Fact</div>
    <div class="mid lift" data-big style="--in:11.4s; margin-top: 14px" data-sfx="ding">Nothing is charged unless you pick a plan.</div>
  </div>

  <!-- 14.5–18s: CTA -->
  <div class="scene">
    <div class="huge lift" style="--in:14.55s">Got a question?</div>
    <div class="mid rise accent" style="--in:14.9s; margin-top: 34px">Drop it in the comments.</div>
    <div class="small fade" style="--in:15.6s; margin-top: 30px">We answer every one.</div>
  </div>
""")

# ---------------------------------------------------------------- announcement
TEMPLATES["announcement.html"] = dict(
    bgs=[(0, 3.5), (3.5, 7.5), (7.5, 12), (12, 15.5), (15.5, 18)],
    pal=dict(bg="#151515", accent="#ff4d35"), disp="wide", fields=["ink", "accent", "paper", "accent", "ink"],
    doc="""  Template: announcement or launch, and promos for an event, webinar, or
  live stream (see references/video-types.md). 18 seconds: a tease that
  builds into the drop, the reveal, what's in it, the date, and a CTA.

  Replace the name, tagline, the three items, and the date block. For an
  event or webinar, the three items become what attendees get (speakers,
  topics) and the CTA becomes "Register" or "Set a reminder". Drop the
  date scene for something that's already live.""",
    body_attrs='data-duration="18" data-drop="3.5" data-music="strings" data-energy="4"',
    css="""
  /* the tease: a bar that fills right up to the drop */
  .fuse { width: 100%; height: 26px; margin-top: 70px; background: var(--card); overflow: hidden; }
  .fuse b { display: block; height: 100%; background: var(--accent); transform-origin: 0 50%; animation: fuse var(--for) cubic-bezier(.5,0,.9,.6) var(--in) both; }
  @keyframes fuse { from { transform: scaleX(0); } to { transform: none; } }
  .reveal { position: relative; }
  .burst { position: absolute; left: 50%; top: 50%; width: 700px; height: 700px; margin: -350px 0 0 -350px; border-radius: 50%;
           border: 26px solid var(--text); animation: burst .9s ease-out var(--in) both; opacity: 0; }
  @keyframes burst { 0% { opacity: 0; transform: scale(.2); } 8% { opacity: .9; } 100% { opacity: 0; transform: scale(1.3); } }
  .name { font-family: var(--font-disp), "Inter", "Liberation Sans", sans-serif; font-stretch: 100%; font-size: 178px; font-weight: 900; letter-spacing: -.045em; line-height: 1; white-space: nowrap; }
  .feature { display: flex; align-items: center; gap: 34px; padding: 40px 0; border-top: 5px solid var(--text); font-size: 62px; font-weight: 800; letter-spacing: -2px; }
  .feature svg { width: 92px; height: 92px; flex: none; fill: none; stroke: var(--accent); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  /* the date, as big as the frame allows */
  .bigdate { font-family: var(--font-disp), "Inter", sans-serif; font-weight: 900; line-height: .8; text-align: center; }
  .bigdate .mon { font-size: 150px; font-stretch: 122%; letter-spacing: -.03em; }
  .bigdate .day { font-size: 620px; font-stretch: 88%; letter-spacing: -.06em; margin-top: 30px; }
""",
    body="""
  <!-- 0–3.5s: tease, building into the drop -->
  <div class="scene center" style="--out:3.3s">
    <div class="huge now" style="--in:.2s">Something new</div>
    <div class="huge swell" style="--in:.75s">is coming.</div>
    <div class="fuse fade" style="--in:1.1s" data-sfx="ticks:in:2.2"><b style="--in:1.1s; --for:2.2s"></b></div>
  </div>

  <!-- 3.5–7.5s: the reveal -->
  <div class="scene center" style="--out:7.3s">
    <div class="small fade" style="--in:3.55s">Introducing</div>
    <div class="reveal">
      <div class="burst" style="--in:3.55s" data-lint="off"></div>
      <div class="name slam" style="--in:3.55s" data-sfx="impact">Autopilot</div>
    </div>
    <div class="mid rise" style="--in:4.4s; margin-top: 30px">Invoices that send themselves.</div>
  </div>

  <!-- 7.5–12s: what's in it -->
  <div class="scene" style="--out:11.8s" data-sfx="whoosh:out">
    <div class="big lift" style="--in:7.6s; margin-bottom: 44px">What's new</div>
    <div class="feature swipe" style="--in:7.9s" data-sfx="swish"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5"/></svg>Recurring invoices</div>
    <div class="feature swipe" style="--in:8.5s"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"/></svg>Automatic reminders</div>
    <div class="feature swipe" style="--in:9.1s"><svg viewBox="0 0 24 24"><path d="M3 7h18v11H3zM3 11h18M7 15h4"/></svg>One-tap payouts</div>
  </div>

  <!-- 12–15.5s: the date -->
  <div class="scene center" style="--out:15.3s">
    <div class="bigdate"><div class="mon lift" style="--in:12.05s">OCT</div><div class="day slam" style="--in:12.3s" data-sfx="impact">14</div></div>
    <div class="mid rise" style="--in:12.8s; margin-top: 60px">Launch day</div>
    <div class="small fade" style="--in:13.1s">Tuesday, 10am PT</div>
  </div>

  <!-- 15.5–18s: CTA -->
  <div class="scene center">
    <div class="huge lift" style="--in:15.55s" data-sfx="chime">Get early access</div>
    <div class="mid rise accent" style="--in:15.9s; margin-top: 34px">Link in bio</div>
  </div>
""")

# ---------------------------------------------------------------- team
person = lambda n, t0, t1: f"""
  <!-- {t0}–{t1}s: person {n} -->
  <div class="scene" style="--out:{t1 - 0.2:.1f}s">
    <div class="avatar face swipe" style="--in:{t0 + 0.05:.2f}s"{' data-sfx="swish"' if n == 1 else ''}>{AVATAR_SVG}</div>
    <div class="big lift" style="--in:{t0 + 0.4:.2f}s; margin-top: 36px">[Name]</div>
    <div class="small fade" style="--in:{t0 + 0.7:.2f}s; margin-top: 12px">[Role]</div>
    <div class="mid rise" style="--in:{t0 + 1.2:.2f}s; margin-top: 30px">“[One human detail, in their words]”</div>
  </div>"""

TEMPLATES["team.html"] = dict(
    bgs=[(0, 2.6), (2.6, 5.6), (5.6, 8.6), (8.6, 11.6), (11.6, 15.2), (15.2, 18)],
    pal=dict(bg="#0d4350", accent="#ffb68f"), disp="normal", fields=["ink", "paper", "accent", "ink", "paper", "ink"],
    doc="""  Template: meet the team, or the people side of a company profile (see
  references/video-types.md). 18 seconds: a hook, three people one at a
  time, the group, and a CTA.

  Replace each bracketed placeholder with the person's real name, role,
  and a line they actually said or approved, and each avatar with their
  photo (with their permission):
    <img class="avatar" src="assets/name.jpg" alt="">
  To feature more people, copy a person scene and shift the later times.""",
    body_attrs='data-duration="18" data-drop="2.6" data-music="soul" data-energy="2"',
    css="""
  .avatar { width: 300px; height: 300px; object-fit: cover; display: grid; place-items: center; overflow: hidden;
            background: var(--bg); }
  .scene:not([class*="on-"]) .avatar { background: var(--accent); }
  .face { width: 520px; height: 600px; border-radius: 0; }
  .avatar svg { width: 100%; height: 100%; }
  .row { display: flex; gap: 0; margin-top: 50px; }
  .row .avatar { width: 280px; height: 400px; }
  .row .avatar:nth-child(2) { background: var(--accent0); }
  .row .avatar:nth-child(3) { background: color-mix(in oklab, var(--bg) 72%, #fff); }
""",
    body=f"""
  <!-- 0–2.6s: hook -->
  <div class="scene" style="--out:2.4s">
    <div class="huge now" style="--in:.1s">The people</div>
    <div class="huge lift accent" style="--in:.55s">behind [Brand]</div>
  </div>
{person(1, 2.6, 5.6)}
{person(2, 5.6, 8.6)}
{person(3, 8.6, 11.6)}

  <!-- 11.6–15.2s: the group -->
  <div class="scene" style="--out:15.0s">
    <div class="huge lift" style="--in:11.7s">One team.</div>
    <div class="row">
      <div class="avatar rise" style="--in:12.1s" data-sfx="tick">{AVATAR_SVG}</div>
      <div class="avatar rise" style="--in:12.4s" data-sfx="tick">{AVATAR_SVG}</div>
      <div class="avatar rise" style="--in:12.7s" data-sfx="tick">{AVATAR_SVG}</div>
    </div>
    <div class="mid rise" style="--in:13.3s; margin-top: 44px">[N] people, [City].</div>
  </div>

  <!-- 15.2–18s: CTA -->
  <div class="scene">
    <div class="huge slam" style="--in:15.25s" data-sfx="chime">We're hiring.</div>
    <div class="mid rise accent" style="--in:15.6s; margin-top: 34px">Open roles: link in bio</div>
  </div>
""")


# ---------------------------------------------------------------- promo
TEMPLATES["promo.html"] = dict(
    bgs=[(0, 3), (3, 12.5), (12.5, 17.5), (17.5, 20.7), (20.7, 24)],
    pal=dict(bg="#1440a8", accent="#ffd23e"), disp="condensed", fields=["accent", "ink", "paper", "accent", "ink"],
    doc='  Template: promo, ad, brand profile, explainer, or educational list (see\n  references/video-types.md). This one is the 24-second marketing-skill\n  promo. Copy it as the starting point for a new video and rewrite the\n  scenes.\n\n  How every template page works (render.js reads all of this):\n  - The canvas is 1080x1920 (9:16). Keep text inside the .scene box: TikTok,\n    Reels, and Shorts cover the bottom ~25% and the right edge with their UI.\n  - Animate with CSS animations only. render.js pauses and seeks every\n    animation frame by frame, so time each one with animation-delay. Here the\n    delays come from per-element custom properties like style="--in:3.4s".\n    (3d.html and pixel.html draw their backgrounds with a script instead,\n    through window.renderFrame(t); their own comments explain how.)\n  - Backgrounds: every scene has an empty <div class="bg"> slot already timed\n    to it. Put one photo or clip inside and it fills the frame with a slow\n    zoom, a scrim that keeps text readable, and one shared color grade:\n      <img class="bg-media" src="assets/office-1.jpg" alt="">\n      <video class="bg-media" src="assets/city-1.mp4" data-offset="2"></video>\n    data-offset starts a clip that many seconds in; clips loop unless\n    data-loop="false". On the slot, --kb picks the motion (kbIn, kbOut,\n    kbLeft, kbRight, or none), --shade the darkness (default .35), class\n    "blur" softens a busy image, and class "tint" washes it in the accent\n    color. An empty slot shows the ground of its scene instead: <div class="field">, a\n    flat color with one cropped shape, wiping in on the cut. f-ink, f-accent,\n    and f-paper pick its color; give the scene over it the matching class,\n    on-accent or on-paper, so its text reads. Keep the last one f-ink: the\n    end card sits on it. scripts/video/\n    media.js finds stock photos and clips and writes their credits.\n  - Music comes from <body data-*>, and is written to this page\'s cuts.\n    data-music is a style played on recorded instruments (percussion, jazz,\n    soul, piano, strings, mallets), a synthesized genre (pop, house, hiphop,\n    acoustic, cinematic, tech, lofi, calm, phonk, jersey, funk, chiptune),\n    or none. data-energy (1-5) is how much plays. data-motif is the\n    project\'s signature hook in scale degrees, e.g. "1 3 5 6 | 5 3 2 -"\n    (references/sound-guide.md), and data-key (C, F#, ...), data-mode (major\n    or minor), and data-bpm set the rest; without a data-bpm, a recorded\n    style picks the tempo that puts its beats on the cuts.\n    data-drop is when the beat comes in; data-break="8.5-13.5" thins it\n    out under quieter scenes; data-end is the last hit, and what follows it\n    rings out. data-accent="hard:in" on an element has the music hit with it\n    (soft, hard, or big).\n    data-music-src="assets/track.mp3" (with data-music-start, in seconds)\n    uses a licensed track instead; data-music-at brings it in later than 0s.\n    data-duration sets the length.\n  - data-voice="assets/voice-1.m4a" on any element adds a voiceover line at\n    that element\'s --voice time (or --in); <body data-voice-src="..."\n    data-voice-start="..."> takes one continuous take instead. The music and\n    effects duck under the voice (references/sound-guide.md).\n  - data-sfx="sound:var" plays a sound effect at the time in that element\'s\n    --var (default --in). Several can be listed: data-sfx="swish:in tick:tick".\n    They\'re recordings, each set just loud enough over the music and played\n    from where the element is on screen. Things touching: click, tap, tick,\n    key, ticks (a dial), pop, snap, clink, pencil, knock, thud, clap, stomp.\n    Things moving: whoosh, swish, cloth, paper, breath; each peaks as its\n    element (or the wipe behind it) moves fastest. Signals: ping, ding,\n    chime. The edit\'s: impact, boom, hit, bass, rumble, and riser, swell,\n    and reverse, which build into the time they\'re cued on. Scenes: typing,\n    shutter, cash, rimshot, drumroll (1.5s, so cue it 1.5s before the hit).\n    Synthesized, for a joke: scratch, horn, fail, buzzer, glitch, and for\n    pixel art coin, jump, powerup, blip, hurt. A third part is how long it\n    lasts, data-sfx="typing:in:1.6"; data-sfx-level="-4" makes an\n    element\'s sounds quieter.\n  - Everyday / FYP pieces (every page has them; the templates in\n    references/fyp-formats.md show each one in use). <body class="fyp">\n    switches to TikTok Sans, the platform\'s own caption font.\n      .cap: a caption in the platform\'s style, each wrapped line boxed:\n        <div class="cap pop" style="--in:1s"><span>pov: ...</span></div>\n        Variants: .dark, .hl (accent), .out (white, black outline), .left.\n      .say: word-by-word captions, one <i style="--in:2.1s"> per word.\n      .sticker: a tilted label (.yellow, .light, .dark). .stamp: a score\n        slammed on at --in (.ok, .bad). .emoji: a big emoji that bounces\n        in and sways.\n      .ring: a 3-2-1 countdown, <div class="ring"><b></b></div>. .timerbar\n        drains and .progress fills (to --pct), both over --for.\n      .poll with .opt bars growing to --pct (show real poll numbers only).\n      .stack piles its children in one spot; .swap pops one in at --in and\n        out at --out, so items replace each other in place.\n      .split with two .pane (expectation / reality); .grid of .cell\n        (starter pack); .tiers of .tier.s/.a/.b/.c/.d holding .item chips.\n      Generic, clearly fictional mockups: .chat (.msg.them / .msg.me, each\n        with a .bub; .typing dots show between --in and --out), a .lock\n        screen with .notif cards stacking in, a .post with a .heart that\n        fills at --like and .reply comments, and a .popup dialog.\n      .wipe: its second .side wipes over the first at --at (before/after).\n      .flash whites out the frame at --in; .hit zooms and shakes what it\n        wraps at --hit.\n  - Editing (scripts/video/edit.js writes these; references/\n    editing-techniques.md maps each to its name): a class on a .bg slot\n    sets how it comes in (t-cut, t-punch, t-whip, t-slide, t-zoom, t-wipe,\n    t-glitch, t-spin, t-blur, t-mask, t-leak); .flash, .leak, and .burn\n    are overlays dropped on a cut, and .bars and .blocks are graphic\n    transitions that cover the frame as the cut happens (edit.js overlayAt); --kb also takes kbDyn, kbDynOut, kbUp,\n    and kbDown. <div class="cam"> around the backgrounds is the camera:\n    data-punch="1.08" punches in on each *keyword* (render.js), and its\n    animations shake (camShake), punch (camPunch), or glitch (camGlitch).\n    hk-zoom on the first slot, and hk-glitch, hk-shake, or hk-bounce on\n    the hook, are the visual hook. <body class="fx-grain fx-vignette">\n    adds film grain and a vignette; cap-bounce, cap-kinetic, and cap-fade\n    animate the synced captions.\n    A photo or clip can go in a .pane, .side, or .cell too, as\n    <img class="bg-media" src="...">.\n  - Graphics over the picture (scripts/video/graphics.js writes them, one\n    line each: lower thirds, arrows, circles, boxes, highlights, spotlights,\n    pins, icons, bursts, kinetic type, and HUD elements): a <div\n    class="gx-layer"> after the camera holds one .gx per graphic, timed by\n    its --in and --out and placed in the frame\'s pixels. data-word="..."\n    on one has render.js move it to when that word is said, once the\n    captions are timed.\n  - The hook: give the first thing on screen class "now" instead of an\n    entrance (pop, rise, ...), so it shows on frame 0, which is the default\n    cover and the moment a viewer decides to stay. render.js --check warns\n    when the first frame has no text.\n  - Hook variants: data-variant="a" (or "b", "c") on the elements that\n    differ; render.js --variants a,b,c renders one video per variant.\n  - Captions synced to a voice line: <div class="say auto"\n    data-voice="assets/voice-2.wav" style="--voice:3.4s">The line.</div>\n    (render.js times them to the clip; see captions.js).\n  - Filmed clips with their own sound: <video class="bg-media" id="take"\n    src="assets/take.mp4" data-audio> plays the clip\'s sound in sync with\n    it, and <div class="say auto" data-clip="take">what\'s said</div>\n    captions it. scripts/video/cut.js cuts the pauses out of a take and\n    writes a page like this. A clip in a smaller box (a screen recording in\n    a phone frame) is cut to that box\'s shape.\n  - .endcard: the logo and handle at the end, added by brand.js from the\n    Visual Identity in references/brand-voice.md.\n  - Images (screenshots, photos, logos) go in an assets/ folder next to the\n    page and load with a relative src. People, products, and results must be\n    real ones the user supplied; stock and AI images are only for settings\n    and mood.',
    body_attrs='data-duration="24" data-drop="3" data-music="percussion" data-energy="3"',
    css='  /* scene 2/3: the to-do list */\n  .listhead { position: relative; height: 180px; margin-bottom: 28px; }\n  .listhead > div { position: absolute; left: 0; bottom: 0; }\n  .chips { display: flex; flex-direction: column; gap: 18px; }\n  .chip { display: flex; align-items: center; gap: 26px; align-self: flex-start;\n          background: var(--card); border: 2px solid var(--line); border-radius: 22px;\n          padding: 20px 34px 20px 24px; font-size: 46px; font-weight: 600;\n          animation: slideIn .55s var(--e-out) var(--in) both,\n                     dim .3s ease-out var(--tick) forwards; }\n  .chip:nth-child(even) { margin-left: 34px; }\n  @keyframes dim { to { color: var(--muted); border-color: transparent; } }\n  .box { width: 52px; height: 52px; border-radius: 12px; border: 4px solid var(--muted); flex: none;\n         display: grid; place-items: center;\n         animation: tick .25s ease-out var(--tick) forwards; }\n  @keyframes tick { to { background: var(--accent); border-color: var(--accent); } }\n  .box { color: var(--on-accent); }\n  .box svg { width: 34px; height: 34px; animation: checkIn .3s cubic-bezier(.2,.9,.3,1.4) var(--tick) both; }\n  @keyframes checkIn { from { opacity: 0; transform: scale(0); } to { opacity: 1; transform: none; } }\n  .tag { display: inline-block; font-size: 40px; font-weight: 600; color: var(--muted); margin-top: 10px; }\n\n  /* scene 4: approval card */\n  .card { background: var(--card); border: 2px solid var(--line); border-radius: 32px; padding: 40px; margin-top: 56px; position: relative; }\n  .cardtop { display: flex; justify-content: space-between; align-items: center; font-size: 36px; color: var(--muted); font-weight: 600; }\n  .pill { position: relative; height: 62px; width: 330px; }\n  .pill span { position: absolute; right: 0; top: 0; height: 62px; padding: 0 26px; border-radius: 31px;\n               display: flex; align-items: center; font-size: 32px; font-weight: 700; white-space: nowrap; }\n  .p1 { background: color-mix(in oklab, var(--warn) 16%, var(--card)); color: color-mix(in oklab, var(--warn) 78%, var(--text)); animation: fadeOut .2s linear var(--flip) forwards; }\n  .p2 { background: color-mix(in oklab, var(--ok) 16%, var(--card)); color: color-mix(in oklab, var(--ok) 78%, var(--text)); animation: popIn .4s cubic-bezier(.2,.9,.3,1.3) var(--flip) both; }\n  .posttext { font-size: 44px; font-weight: 600; line-height: 1.3; margin: 34px 0 26px; }\n  .bar { height: 26px; border-radius: 13px; background: var(--line); margin-bottom: 18px; }\n  .btn { margin-top: 26px; height: 108px; border-radius: 24px; background: var(--accent); color: var(--on-accent);\n         display: grid; place-items: center; font-size: 46px; font-weight: 800;\n         animation: press .3s ease-in-out var(--press) both, btnDone .3s ease-out var(--flip) forwards; }\n  @keyframes press { 0% { transform: none; } 40% { transform: scale(.94); } 100% { transform: none; } }\n  @keyframes btnDone { to { background: var(--line); color: var(--muted); } }\n  .cursor { position: absolute; width: 90px; height: 90px; left: 520px; top: 440px;\n            animation: fadeIn .2s ease-out var(--cin) both, cursorMove .6s cubic-bezier(.3,.7,.2,1) var(--cin) both; }\n  @keyframes cursorMove { from { transform: translate(260px, 380px); } to { transform: none; } }\n\n  /* scene 6: terminal */\n  .term { margin-top: 56px; background: #08080b; border: 2px solid var(--line); border-radius: 28px; overflow: hidden; }\n  .termbar { height: 58px; background: #16161c; display: flex; align-items: center; gap: 14px; padding-left: 26px; }\n  .termbar i { width: 20px; height: 20px; border-radius: 50%; background: #3a3a44; display: block; }\n  .termbody { padding: 30px 34px 34px; font-family: "JetBrains Mono", "DejaVu Sans Mono", monospace; font-size: 36px; line-height: 1.5; color: #d9d8d2; }\n  .termbody .dollar { color: var(--accent); }\n  .caret { display: inline-block; width: 20px; height: 40px; background: #d9d8d2; vertical-align: -6px; animation: blink 1s steps(1) 0s infinite; }\n  @keyframes blink { 50% { opacity: 0; } }\n',
    body='  <!-- Scene 1 (0–3s): hook, readable sound-off -->\n  <div class="scene" style="--out:2.75s">\n    <div class="huge now" style="--in:.05s">Stop writing</div>\n    <div class="huge lift" style="--in:.4s">marketing</div>\n    <div class="huge lift" style="--in:.55s">posts</div>\n    <div class="huge slam accent" style="--in:1.1s" data-sfx="impact">by hand.</div>\n  </div>\n\n  <!-- Scenes 2+3 (3–12.5s): the week\'s list, then it gets done -->\n  <div class="scene" style="--out:12.25s">\n    <div class="listhead">\n      <div class="big gone" style="--in:3.05s; --out:7.0s">Your week:</div>\n      <div style="bottom:0">\n        <div class="mid rise" style="--in:7.3s">One plugin. <span class="accent">15 skills.</span></div>\n        <div class="tag fade" style="--in:7.7s">marketing-skill for Claude Code</div>\n      </div>\n    </div>\n    <div class="chips">\n      <div class="chip" style="--in:3.40s;  --tick:8.30s" data-sfx="swish:in tick:tick"><div class="box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>Competitor research</div>\n      <div class="chip" style="--in:3.68s; --tick:8.58s" data-sfx="tick:tick"><div class="box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>LinkedIn post</div>\n      <div class="chip" style="--in:3.96s;  --tick:8.86s" data-sfx="tick:tick"><div class="box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>X thread</div>\n      <div class="chip" style="--in:4.24s; --tick:9.14s" data-sfx="tick:tick"><div class="box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>SEO brief</div>\n      <div class="chip" style="--in:4.52s;  --tick:9.42s" data-sfx="tick:tick"><div class="box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>Ad copy variants</div>\n      <div class="chip" style="--in:4.80s; --tick:9.70s" data-sfx="tick:tick"><div class="box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>Cold emails</div>\n      <div class="chip" style="--in:5.08s;  --tick:9.98s" data-sfx="tick:tick"><div class="box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>TikTok script</div>\n      <div class="chip" style="--in:5.36s; --tick:10.26s" data-sfx="tick:tick"><div class="box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>Reddit post</div>\n    </div>\n  </div>\n\n  <!-- Scene 4 (12.5–17.5s): nothing ships without approval -->\n  <div class="scene" style="--out:17.35s" data-sfx="whoosh:out">\n    <div class="big lift" style="--in:12.55s">Nothing posts</div>\n    <div class="big lift accent" style="--in:12.75s">until you say so.</div>\n    <div class="card rise" style="--in:13.3s">\n      <div class="cardtop">\n        <div>LinkedIn · Tue 9:00</div>\n        <div class="pill" style="--flip:15.1s" data-sfx="chime:flip"><span class="p1">Ready for approval</span><span class="p2">Approved ✓</span></div>\n      </div>\n      <div class="posttext">We cut onboarding from 14 days to 3. Here\'s what we stopped doing:</div>\n      <div class="bar" style="width:92%"></div>\n      <div class="bar" style="width:78%"></div>\n      <div class="btn" style="--press:14.85s; --flip:15.1s" data-sfx="click:press">Approve</div>\n      <svg class="cursor" style="--cin:14.1s" viewBox="0 0 24 24"><path d="M4 2.5l15 9.2-6.6 1.4 3.9 7.3-2.7 1.4-3.9-7.3L4.6 19z" fill="#fff" stroke="#0f0f13" stroke-width="1.3" stroke-linejoin="round"/></svg>\n    </div>\n  </div>\n\n  <!-- Scene 5 (17.5–20.7s): free, open, editable -->\n  <div class="scene" style="--out:20.55s">\n    <div class="huge slam" style="--in:17.6s" data-sfx="impact">Free and</div>\n    <div class="huge slam" style="--in:17.95s">open source.</div>\n    <div class="huge lift accent" style="--in:18.7s">Edit it all.</div>\n    <div class="small fade" style="--in:19.1s; margin-top:40px">Each skill is a plain SKILL.md file.</div>\n  </div>\n\n  <!-- Scene 6 (20.7–24s): CTA -->\n  <div class="scene">\n    <div class="big lift" style="--in:20.75s">Get it on GitHub</div>\n    <div class="mid rise accent" style="--in:21.05s; margin-top:18px">marcosmodly/<br>marketing-skill</div>\n    <div class="term rise" style="--in:21.5s">\n      <div class="termbar"><i></i><i></i><i></i></div>\n      <div class="termbody"><span class="dollar">$</span> claude plugin install<br>&nbsp;&nbsp;marketing-skill@marketing-skill<span class="caret"></span></div>\n    </div>\n  </div>\n')


# ---------------------------------------------------------------- narrated
NARRATED_LINES = [
    (0.2, "Most freelancers lose money on invoices they send late."),
    (3.4, "Clients pay fastest when the invoice lands the day the work ends."),
    (6.9, "So send it before you close the laptop, not on Friday."),
    (10.0, "Follow for one money habit a week."),
]

TEMPLATES["narrated.html"] = dict(
    bgs=[(0, 3.3), (3.3, 6.8), (6.8, 9.9), (9.9, 12.5)],
    fields=["ink", "a", "b", "ink"],
    doc="""  Template: narrated (references/video-types.md: explainer, educational,
  text-led brand story; and a storytime variant in fyp-formats.md). 12.5
  seconds: a voiceover over one full-bleed background per line, with
  word-by-word captions synced to the voice, and the hook on screen from
  the very first frame.

  Usually made by scripts/video/compose.js, not by hand: it voices a script
  line by line (or uses the user's recordings), fetches a background per
  line, times every scene to its line, and writes this page. By hand: each
  line is a scene holding
    <div class="say auto" data-voice="assets/voice-2.wav" style="--voice:3.4s">The line, as spoken.</div>
  and render.js times the captions to the clip (render.js --voice-lengths
  shows each line's length and its room in the scene). Without a voice clip,
  the captions here run at a steady reading pace, as a preview.

  The hook (.hook) has no entrance animation on purpose: the first frame is
  the cover and the moment a viewer decides to stay.""",
    body_attrs='class="fyp" data-duration="12.5" data-drop="3.3" data-music="soul" data-energy="2"',
    css="""
  /* a line per scene: the hook (first scene only) at the top, captions low in the safe area */
  .scene.narr { justify-content: flex-end; padding-bottom: 30px; }
  .narr > .hook { margin-bottom: auto; }
  .hook { font-size: 70px; line-height: 1.4; }
  .narr .say { min-height: 220px; }
  .narr > .end { margin: auto 0; display: flex; flex-direction: column; align-items: center; gap: 24px; }
  .narr > .end.top { margin: 0 0 auto; } /* over a text card, which fills the middle */
""",
    body="""
  <!-- 0–3.3s: the hook, on screen from frame 0, and the first line -->
  <div class="scene narr center" style="--out:3.15s">
    <div class="cap hook"><span>you're losing money on every late invoice</span></div>
    <div class="say auto">""" + chunked(NARRATED_LINES[0][1], NARRATED_LINES[0][0]) + """</div>
  </div>

  <!-- 3.3–6.8s -->
  <div class="scene narr center" style="--out:6.65s">
    <div class="say auto">""" + chunked(NARRATED_LINES[1][1], NARRATED_LINES[1][0]) + """</div>
  </div>

  <!-- 6.8–9.9s -->
  <div class="scene narr center" style="--out:9.75s">
    <div class="say auto">""" + chunked(NARRATED_LINES[2][1], NARRATED_LINES[2][0]) + """</div>
  </div>

  <!-- 9.9–12.5s: the CTA, spoken and on screen -->
  <div class="scene narr center">
    <div class="end">
      <div class="cap hl pop" style="--in:10.0s" data-sfx="chime"><span>one money habit a week</span></div>
    </div>
    <div class="say auto">""" + chunked(NARRATED_LINES[3][1], NARRATED_LINES[3][0]) + """</div>
  </div>
""")


# ---------------------------------------------------------------- montage
TEMPLATES["montage.html"] = dict(
    bgs=[(0, 2.5), (2.5, 5), (5, 7.5), (7.5, 10), (10, 12.5), (12.5, 15)],
    fields=["ink", "a", "b", "ink", "a", "b"],
    doc="""  Template: montage (references/video-types.md: property tour / listing
  video, product showcase). 15 seconds: the user's own photos (or phone
  clips), one per shot, cut on the music's bar, each moving (a pan across a
  wide room, a push in on a detail), with a label low on each shot, the hook
  on the first, and the price, specs, and CTA on the last. A voiceover with
  synced captions is optional.

  Usually made by scripts/video/montage.js, not by hand: `montage.js
  inspect <folder>` copies the photos in and writes a starter script, and
  `montage.js <script.md>` writes this page from it, timed to the music or the
  voice, in a client's look (state/clients/<slug>.md). By hand, put each photo
  in its shot's slot and set the slot's style:
    <div class="bg" style="--in:2.25s; --out:4.8s; --dur:3.2s; --kb:panX; --x0:30%; --x1:62%; --oy:50%">
      <img class="bg-media" src="assets/maple-02.jpg" alt=""></div>
  The photos show bright and whole: a shade only in the top band (the hook)
  and the bottom band (the labels), and no darkening (--shade:0 skips the
  renderer's automatic shade).
  - Moves (--kb on the slot): panX, object-position from --x0 to --x1, so a
    3:2 photo scans across the 9:16 frame rather than showing only its middle;
    shiftX and shiftY, zoomed in to --zoom (default 1.2) and moved from --t0
    to --t1 (a percentage, up to about 8% at 1.2), for photos with no room to
    pan and for tilting up or down a tall space; pushIn and pullOut, to --zoom
    (default 1.16) around --fx/--fy; drift; none; and the shared kbIn, kbOut,
    kbLeft, kbRight. --ox/--oy is the object-position (which part of the
    photo a still or zoomed shot shows).
  - Fits (class on the slot): cover (the default, fills the frame); "fit",
    the whole photo over a blurred copy of itself (<img class="bg-media
    backdrop"> then <img class="bg-media whole">); "card", a product
    packshot on a soft backdrop in the accent color, where a white background
    melts away (<img class="bg-media whole">).
  - Transitions (class on the slot; a fade is the default): t-cut, t-slide,
    t-zoom, t-wipe, and t-flash (a cut, plus <div class="flash"
    style="--in:..."> at the cut). An outgoing slot under a cut, slide, or
    wipe stays until the incoming one covers it.
  - Before/after: the slot holds the before photo, then <img class="bg-media
    after"> and <div class="seam"></div>; the after photo wipes in at --at.
  - 3D moves (a slot with --kb:none holding <canvas class="bg-media depth"
    width="1080" height="1920" data-src="assets/maple-02.jpg"
    data-depth="assets/maple-02.depth.png" data-move="orbit-right">): the
    photo moved by its depth map (white near, from scripts/video/depth.js),
    near parts more than far ones, so the camera seems to move through the
    room. data-move is orbit-left or orbit-right (around data-focus, the
    point of the photo that stays put, "x,y" from 0 to 1, with data-pan
    "x0,x1" to travel across a wide photo), dolly-in, dolly-out, or rise;
    data-pos is the object-position ("x,y"), data-zoom (default 1.08) the
    margin that hides the edges, data-amount (default 1) the strength. The
    script at the top of this page draws them; without WebGL they're flat.
  - Overlays, in each shot's .scene.shot: .lt (the label: <b>Chef's
    kitchen</b><small>quartz island</small>), .staged (the "Virtually staged"
    badge every virtually staged photo needs), .facts with .price and .specs
    chips, .callout (a dot at left/top px on a still shot, with its label), and
    the hook (.cap.left.hook.now) in the first shot's .top with any status
    .sticker.
  - Clips: <video class="bg-media" src="assets/maple-05.mp4" data-loop="false"
    data-offset="3.5" data-length="3.2"> plays from data-offset; the renderer
    cuts just that stretch (data-length seconds), cropped to 9:16 around
    data-focus="x,y" (0 to 1) when it's set. data-audio id="clip-5" keeps the
    clip's own sound in sync (the music ducks under it), and <div class="say
    auto" data-clip="clip-5">the words said</div> in its shot captions it.
  - A voiceover under every shot: <div class="scene shot voiceover"><div
    class="say auto" data-voice="assets/maple-vo.m4a" style="--voice:.3s">its
    words</div></div> after the shots, and class "vo" on <body> to lift the
    labels above its captions.
  Every photo, clip, product, price, and spec is the user's own. Never ship the
  sample text below.""",
    body_attrs='class="montage" data-duration="15" data-drop="2.5" data-music="piano" data-energy="2"',
    css="""
  :where(.montage) .hook > span, :where(.montage) .price { font-family: var(--font-disp), "Inter", "Liberation Sans", "Noto Color Emoji", sans-serif; }
  /* a montage of the user's own photos: bright and whole, shaded only in the top band (the hook)
     and the bottom band (labels), with moves that pan a wide photo across the frame */
  .montage .bg-media { filter: var(--grade, saturate(1.06) contrast(1.04) brightness(1.03));
                       object-position: var(--ox, 50%) var(--oy, 50%); transform-origin: var(--fx, 50%) var(--fy, 50%); }
  .montage .bg::after { background: linear-gradient(to bottom, rgba(8,8,12,.5), rgba(8,8,12,0) 22%, rgba(8,8,12,0) 56%, rgba(8,8,12,.62)); }
  @keyframes panX    { from { object-position: var(--x0, 30%) var(--oy, 50%); } to { object-position: var(--x1, 70%) var(--oy, 50%); } }
  @keyframes shiftX  { from { transform: scale(var(--zoom, 1.2)) translateX(var(--t0, 7%)); } to { transform: scale(var(--zoom, 1.2)) translateX(var(--t1, -7%)); } }
  @keyframes shiftY  { from { transform: scale(var(--zoom, 1.2)) translateY(var(--t0, -7%)); } to { transform: scale(var(--zoom, 1.2)) translateY(var(--t1, 7%)); } }
  @keyframes pushIn  { from { transform: scale(1); } to { transform: scale(var(--zoom, 1.16)); } }
  @keyframes pullOut { from { transform: scale(var(--zoom, 1.16)); } to { transform: scale(1); } }
  @keyframes drift   { from { transform: scale(1.08) translate(-1%, .5%); } to { transform: scale(1.08) translate(1%, -.5%); } }

  /* fits: the whole photo over a blurred copy of itself, or a packshot on a soft backdrop */
  .montage .bg.fit .backdrop { filter: blur(48px) saturate(1.1) brightness(.8); transform: scale(1.2); animation: none; }
  .montage .bg.fit .whole { object-fit: contain; }
  .montage .bg.card { background: radial-gradient(ellipse at 50% 40%, #fff 0%, color-mix(in srgb, var(--accent) 16%, #f2f0ea) 72%); }
  .montage .bg.card .whole { left: 90px; top: 250px; width: 900px; height: 1000px; object-fit: contain; mix-blend-mode: multiply; }
  .montage .bg.card::after { background: linear-gradient(to bottom, rgba(8,8,12,.3), rgba(8,8,12,0) 16%, rgba(8,8,12,0) 72%, rgba(8,8,12,.35)); }

  /* before/after: the shot's own photo wipes in over the before photo at --at, behind a seam */
  .montage .bg .bg-media.after { animation: var(--kb, kbIn) var(--dur, 8s) linear var(--in) both, wipeBg .9s cubic-bezier(.7,0,.25,1) var(--at, 999s) both; }
  .montage .bg .seam { position: absolute; top: 0; bottom: 0; left: 100%; width: 10px; margin-left: -5px; z-index: 3; background: #fff;
                       box-shadow: 0 0 30px rgba(0,0,0,.5); animation: seamBg .9s cubic-bezier(.7,0,.25,1) var(--at, 999s) both; }
  @keyframes seamBg { from { left: 100%; opacity: 1; } 96% { opacity: 1; } to { left: 0%; opacity: 0; } }

  /* how a shot comes in: the shared transitions (t-cut, t-slide, t-zoom, t-wipe, t-whip, ...) in every page's editing block */

  /* a shot's text: the hook up top on the first shot, the label low in a lower-third box */
  .scene.shot { justify-content: flex-end; gap: 22px; }
  .shot > .top { margin-bottom: auto; display: flex; flex-direction: column; align-items: flex-start; gap: 24px; }
  .hook { font-size: 70px; line-height: 1.4; }
  .lt { align-self: flex-start; max-width: 100%; padding: 20px 34px 24px 30px; border-left: 12px solid var(--accent);
        border-radius: 0 24px 24px 0; background: rgba(12,12,16,.66); }
  .lt b { display: block; font-size: 62px; font-weight: 800; line-height: 1.12; letter-spacing: -1px; }
  .lt small { display: block; font-size: 38px; font-weight: 600; line-height: 1.25; color: #e4e3ea; margin-top: 8px; }
  .staged { align-self: flex-start; padding: 8px 20px 10px; border-radius: 14px; background: rgba(12,12,16,.66); color: #fff;
            font-size: 32px; font-weight: 700; letter-spacing: .5px; }
  .facts { margin: auto 0; display: flex; flex-direction: column; align-items: center; gap: 30px; text-align: center; }
  .facts.low { margin: auto 0 0; }
  .price { text-shadow: none; width: fit-content; padding: 6px 38px 14px; border-radius: 28px; background: var(--accent); color: var(--on-accent);
           font-size: 112px; font-weight: 900; line-height: 1.1; letter-spacing: -3px; box-shadow: 0 20px 60px rgba(0,0,0,.35); }
  .specs { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; }
  .specs span { padding: 12px 28px 14px; border-radius: 999px; background: #fff; color: #121212; font-size: 44px; font-weight: 800; white-space: nowrap; }
  .shot .say { min-height: 200px; }
  /* a voiceover under the whole video: its captions sit low over every shot (.scene.shot.voiceover),
     so on a page with them (body.vo) each shot's label moves up out of their way */
  .vo .scene.shot:not(.voiceover) { padding-bottom: 222px; }
  .ba { align-self: flex-start; place-items: start; }

  /* a callout on a still shot: a dot at its left/top (px, in the scene box) and a label beside it */
  .callout { position: absolute; width: 0; height: 0; z-index: 3; }
  .callout i { position: absolute; left: -22px; top: -22px; width: 44px; height: 44px; border-radius: 50%; background: #fff;
               border: 10px solid var(--accent); box-shadow: 0 0 0 12px rgba(255,255,255,.35); }
  .callout span { position: absolute; left: 44px; top: -112px; white-space: nowrap; padding: 12px 26px 14px; border-radius: 18px;
                  background: #fff; color: #121212; font-size: 42px; font-weight: 800; box-shadow: 0 14px 40px rgba(0,0,0,.3); }
  .callout.left span { left: auto; right: 44px; }
  .callout.below span { top: 44px; }
""",
    head_extra="""<script>
/* 3D photo moves: a slot holding <canvas class="bg-media depth" data-src="the photo"
   data-depth="its depth map" data-move="orbit-right"> (montage.js writes these) is drawn from the
   photo moved by its depth map, the near parts more than the far ones, so the camera seems to move
   through the space instead of over a flat picture. render.js calls window.renderFrame(t) on every
   frame. Without WebGL the shot is drawn flat, with the same framing. */
(() => {
  const W = 1080, H = 1920;
  const VERT = 'attribute vec2 p; varying vec2 uv; void main() { uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  // each pixel of the frame looks for the nearest point of the photo that moves onto it: it steps
  // from near to far, and the first point whose depth reaches the step is the surface it sees, so
  // near things cover what's behind them (parallax occlusion mapping)
  const FRAG = `precision highp float;
    varying vec2 uv;
    uniform sampler2D img, dep;
    uniform vec2 origin, size, shift, center;
    uniform float push, focus;
    const int STEPS = 24;
    void main() {
      vec2 q = origin + uv * size;
      vec2 dir = shift + (q - center) * push;
      float z = 1.0;
      float h = texture2D(dep, q - dir * (z - focus)).r;
      float zPrev = z, gapPrev = h - z;
      for (int i = 0; i < STEPS; i++) {
        if (h >= z) break;
        zPrev = z;
        gapPrev = h - z;
        z -= 1.0 / float(STEPS);
        h = texture2D(dep, q - dir * (z - focus)).r;
      }
      float gap = h - z;
      float t = gapPrev < 0.0 ? gapPrev / (gapPrev - gap) : 1.0;
      gl_FragColor = texture2D(img, q - dir * (mix(zPrev, z, t) - focus));
    }`;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pair = (v, d) => { const p = String(v || '').split(',').map(Number); return p.length === 2 && p.every(Number.isFinite) ? p : d; };
  const seconds = (el, name, d) => {
    const v = getComputedStyle(el).getPropertyValue(name).trim();
    const n = v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v);
    return Number.isFinite(n) ? n : d;
  };
  const load = (src) => new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`a 3D shot couldn't load ${src}`));
    im.src = src;
  });
  let gl = null, glCanvas, loc;

  function setup() {
    glCanvas = document.createElement('canvas');
    glCanvas.width = W;
    glCanvas.height = H;
    gl = glCanvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
    if (!gl) return;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    loc = {};
    for (const n of ['img', 'dep', 'origin', 'size', 'shift', 'center', 'push', 'focus']) loc[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(loc.img, 0);
    gl.uniform1i(loc.dep, 1);
    gl.viewport(0, 0, W, H);
  }

  function texture(source) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }

  // the photo at about the size it's shown, and its depth map, softened a touch against jagged edges
  async function prepare(c) {
    const [photo, depth] = await Promise.all([load(c.dataset.src), load(c.dataset.depth)]);
    const w = photo.naturalWidth, h = photo.naturalHeight;
    const k = Math.min(1, 4096 / Math.max(w, h), 1.3 * Math.max(W / w, H / h));
    const pc = document.createElement('canvas');
    pc.width = Math.round(w * k);
    pc.height = Math.round(h * k);
    pc.getContext('2d').drawImage(photo, 0, 0, pc.width, pc.height);
    const dc = document.createElement('canvas');
    dc.width = Math.max(64, Math.round(pc.width / 3));
    dc.height = Math.max(64, Math.round(pc.height / 3));
    const dctx = dc.getContext('2d', { willReadFrequently: true });
    dctx.filter = `blur(${Math.max(1, Math.round(dc.width / 600))}px)`;
    dctx.drawImage(depth, 0, 0, dc.width, dc.height);
    const focus = pair(c.dataset.focus, [0.5, 0.5]);
    const s = Math.max(W / w, H / h);
    const slot = c.closest('.bg') || c;
    return {
      ctx: c.getContext('2d'), photo: pc, img: gl && texture(pc), dep: gl && texture(dc),
      move: c.dataset.move || 'orbit-right', amount: parseFloat(c.dataset.amount) || 1, zoom: parseFloat(c.dataset.zoom) || 1.08,
      // the share of the photo the frame shows, filling it
      size: [W / s / w, H / s / h], pos: pair(c.dataset.pos, [0.5, 0.5]), pan: pair(c.dataset.pan, null),
      // the focus stays put; nearer things move one way, farther ones the other
      focus, fz: dctx.getImageData(Math.round(focus[0] * (dc.width - 1)), Math.round(focus[1] * (dc.height - 1)), 1, 1).data[0] / 255,
      in: seconds(slot, '--in', 0), dur: seconds(slot, '--dur', 4), out: seconds(slot, '--out', Infinity),
    };
  }

  function draw(sh, t) {
    const p = clamp((t - sh.in) / sh.dur, 0, 1);
    const k = sh.amount;
    let zoom = sh.zoom, shift = [0, 0], push = 0, pos = sh.pos;
    if (sh.move === 'orbit-left' || sh.move === 'orbit-right') {
      // the camera slides around the focus: going right, near things slide left
      shift = [(sh.move === 'orbit-right' ? -1 : 1) * 0.1 * k * (p - 0.5), 0];
      if (sh.pan) pos = [sh.pan[0] + (sh.pan[1] - sh.pan[0]) * p, pos[1]];
    } else if (sh.move === 'dolly-in' || sh.move === 'dolly-out') {
      // the camera moves in: near things grow faster than far ones
      const e = sh.move === 'dolly-in' ? p : 1 - p;
      push = 0.3 * k * e;
      zoom *= 1 + 0.05 * k * e;
    } else if (sh.move === 'rise') {
      // the camera lifts: near things drop away faster
      shift = [0, 0.16 * k * (p - 0.5)];
    }
    // the frame's window on the photo, zoomed around the focus where it sits in the frame
    const size = [sh.size[0] / zoom, sh.size[1] / zoom];
    const base = [pos[0] * (1 - sh.size[0]), pos[1] * (1 - sh.size[1])];
    const at = [0, 1].map((i) => clamp((sh.focus[i] - base[i]) / sh.size[i], 0, 1));
    const origin = [0, 1].map((i) => clamp(base[i] + at[i] * (sh.size[i] - size[i]), 0, 1 - size[i]));
    if (!gl) {
      sh.ctx.drawImage(sh.photo, origin[0] * sh.photo.width, origin[1] * sh.photo.height, size[0] * sh.photo.width, size[1] * sh.photo.height, 0, 0, W, H);
      return;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sh.img);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, sh.dep);
    gl.uniform2f(loc.origin, origin[0], origin[1]);
    gl.uniform2f(loc.size, size[0], size[1]);
    gl.uniform2f(loc.shift, shift[0] * size[0], shift[1] * size[1]);
    gl.uniform2f(loc.center, sh.focus[0], sh.focus[1]);
    gl.uniform1f(loc.push, push);
    gl.uniform1f(loc.focus, sh.fz);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    sh.ctx.drawImage(glCanvas, 0, 0);
  }

  // this script runs in <head>, so it waits for the shots further down the page
  let shots = [];
  const parsed = new Promise((resolve) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', resolve) : resolve()));
  window.renderReady = parsed.then(async () => {
    const canvases = [...document.querySelectorAll('canvas.depth[data-src]')];
    if (!canvases.length) return;
    try {
      setup();
    } catch (e) {
      gl = null;
      console.warn(`3D moves drawn flat: ${e.message}`);
    }
    shots = await Promise.all(canvases.map(prepare));
    for (const sh of shots) draw(sh, sh.in);
  });
  window.renderFrame = async (t) => {
    try {
      await window.renderReady;
    } catch {
      return; // render.js reports why it failed
    }
    // only the shots on screen (a slot fades out over .45s after its --out)
    for (const sh of shots) if (t >= sh.in - 0.05 && t <= sh.out + 0.5) draw(sh, t);
  };
})();
</script>
""",
    body="""
  <!-- shot 1, 0–2.5s: the hook, on screen from frame 0, and a status sticker -->
  <div class="scene shot" style="--out:2.35s">
    <div class="top">
      <div class="cap left hook now"><span>just listed in maple grove</span></div>
      <div class="sticker yellow pop" style="--in:.35s" data-sfx="pop">open house sat 1–4</div>
    </div>
    <div class="lt pop" style="--in:.6s"><b>Welcome home</b></div>
  </div>

  <!-- shot 2, 2.5–5s -->
  <div class="scene shot" style="--out:4.85s">
    <div class="lt pop" style="--in:2.7s"><b>Sun-filled living room</b><small>vaulted ceilings</small></div>
  </div>

  <!-- shot 3, 5–7.5s -->
  <div class="scene shot" style="--out:7.35s">
    <div class="lt pop" style="--in:5.2s"><b>Chef's kitchen</b><small>quartz island · gas range</small></div>
  </div>

  <!-- shot 4, 7.5–10s: a virtually staged photo carries the badge -->
  <div class="scene shot" style="--out:9.85s">
    <div class="staged fade" style="--in:7.6s">Virtually staged</div>
    <div class="lt pop" style="--in:7.7s"><b>Main suite</b><small>walk-in closet</small></div>
  </div>

  <!-- shot 5, 10–12.5s -->
  <div class="scene shot" style="--out:12.35s">
    <div class="lt pop" style="--in:10.2s"><b>Private backyard</b></div>
  </div>

  <!-- shot 6, 12.5–15s: the price, the specs, and the CTA -->
  <div class="scene shot">
    <div class="facts">
      <div class="price pop" style="--in:12.6s" data-sfx="chime">$689,000</div>
      <div class="specs rise" style="--in:12.9s"><span>4 bd</span><span>3 ba</span><span>2,450 sq ft</span></div>
      <div class="cap hl pop" style="--in:13.3s"><span>book a showing<br>link in bio</span></div>
    </div>
  </div>
""")

def bg_slots(windows):
    """One empty background slot per scene window, crossfading so that the cut the eye sees, halfway
    through, is on the scene's own (edit.js, `lead`)."""
    lines = []
    for i, (a, b) in enumerate(windows):
        last = i == len(windows) - 1
        start = 0 if i == 0 else round(a - FADE_LEAD, 2)
        end = None if last else round(b - 0.1, 2)
        dur = round((b + 0.45 if not last else b) - start, 2)
        cls = "bg now" if i == 0 else "bg"
        style = f"--in:{start}s; " + (f"--out:{end}s; " if end is not None else "") + f"--dur:{dur}s"
        lines.append(f'  <!-- background, {show(a)}–{show(b)}s -->\n  <div class="{cls}" style="{style}"></div>')
    return "\n".join(lines)


# ---------------------------------------------------------------- grounds and palettes
def _rgb(h):
    return [int(h[i:i + 2], 16) for i in (1, 3, 5)]


def _mix(a, b, t):
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(_rgb(a), _rgb(b)))


def _lum(h):
    r, g, b = (c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in (v / 255 for v in _rgb(h)))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def _contrast(a, b):
    hi, lo = sorted((_lum(a), _lum(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def _until(color, toward, ground, need=4.6):
    """`color`, moved toward `toward` just far enough to read on `ground`."""
    for i in range(21):
        c = _mix(color, toward, i / 20)
        if _contrast(c, ground) >= need:
            return c
    return toward


def _ink(color, ground="#f5f6f7", need=4.6):
    """The accent as ink on the light ground: the same hue and saturation, only darker."""
    import colorsys
    h, l, sat = colorsys.rgb_to_hls(*(v / 255 for v in _rgb(color)))
    while l > 0:
        c = "#" + "".join(f"{round(v * 255):02x}" for v in colorsys.hls_to_rgb(h, l, sat))
        if _contrast(c, ground) >= need:
            return c
        l -= 0.01
    return "#000000"


def palette(bg="#14213a", accent="#ffc531", text="#f6f6f4", tone_a=None, tone_b=None):
    """The :root colors of one template. Every template has its own; brand.js and the looks replace them."""
    card = _mix(bg, "#ffffff", 0.08)
    muted = _mix(text, bg, 0.42)
    for ground in [bg, card] + [t for t in (tone_a, tone_b) if t]:
        muted = _until(muted, text, ground)
    on = "#ffffff" if _contrast("#ffffff", accent) >= _contrast("#121212", accent) else "#121212"
    rows = [
        ("bg", bg), ("card", card), ("line", _mix(bg, "#ffffff", 0.18)), ("text", text), ("muted", muted),
        ("accent", accent), ("on-accent", on), ("accent-ink", _ink(accent)),
        ("tone-a", tone_a or "#1f4a86"), ("tone-b", tone_b or "#0d5a5e"),
        ("ok", _until("#3fbf7f", "#ffffff", bg)), ("bad", _until("#e0605a", "#ffffff", bg)), ("warn", _until("#e8b04a", "#ffffff", bg)),
    ]
    notes = {"on-accent": "text on the accent: whichever of white or near-black reads better on it", "accent-ink": "the accent, dark enough to read on the light ground"}
    return "\n".join(f"    --{k}: {v};" + (f"   /* {notes[k]} */" if k in notes else "") for k, v in rows)


def spring(damping=0.52, cycles=1.35, n=28):
    """A CSS linear() easing: a damped spring that overshoots once and settles."""
    import math
    w = 2 * math.pi * cycles
    pts = []
    for i in range(n + 1):
        t = i / n
        x = 1 - math.exp(-damping * w * t) * (math.cos(w * math.sqrt(1 - damping ** 2) * t) + damping / math.sqrt(1 - damping ** 2) * math.sin(w * math.sqrt(1 - damping ** 2) * t))
        pts.append(f"{x:.3f}".rstrip("0").rstrip("."))
    pts[0], pts[-1] = "0", "1"
    return ", ".join(pts)


SHAPES = ["disc", "arches", "ring", "corner", "band"]
WIPES = ["up", "left", "iris", "right"]
EXITS = {"up": "", "left": " x-left", "right": " x-right", "iris": " x-cut"}


def fields(windows, kinds, seed):
    """One color field per scene window, halfway through its wipe on the cut. Returns (html, wipes)."""
    lines, wipes = [], []
    for i, (a, b) in enumerate(windows):
        wipe = WIPES[(seed + i) % len(WIPES)]
        shape = SHAPES[(seed * 2 + i) % len(SHAPES)]
        start = 0 if i == 0 else round(a - FIELD_LEAD, 2)
        lines.append(f'  <div class="field f-{kinds[i]} sh-{shape} {"first" if i == 0 else "w-" + wipe}" data-lint="off" style="--in:{start}s; --dur:{round(b - start + 0.3, 2)}s"><i></i></div>')
        wipes.append(wipe)
    return "\n".join(lines), wipes


def ground_classes(body, windows, kinds, wipes):
    """Adds each scene's on-<ground> class, and an exit that moves the way the next field wipes."""
    import re

    def add(m):
        out = re.search(r"--out:\s*([\d.]+)s", m.group(0))
        i = len(windows) - 1
        if out:
            i = min(range(len(windows)), key=lambda k: abs(windows[k][1] - float(out.group(1))))
        cls = {"accent": " on-accent", "paper": " on-paper"}.get(kinds[i], "")
        if out and i + 1 < len(windows):
            cls += EXITS[wipes[i + 1]]
        return m.group(0).replace('class="scene', f'class="scene{cls}', 1)

    return re.sub(r'<div class="scene[^>]*>', add, body)


# display type: the width of the face, and how much bigger than the base sizes it's set
DISPLAY = {
    "condensed": dict(disp_w="62%", disp_k=1.4, disp_lh=0.94, disp_ls="-.012em"),
    "narrow": dict(disp_w="78%", disp_k=1.24, disp_lh=0.97, disp_ls="-.025em"),
    "normal": dict(disp_w="100%", disp_k=1.04, disp_lh=1.0, disp_ls="-.035em"),
    "wide": dict(disp_w="122%", disp_k=0.86, disp_lh=1.02, disp_ls="-.035em"),
}

from fyp import FYP_TEMPLATES  # noqa: E402  (the everyday / FYP formats live in their own file)
from scene3d import SCENE3D_TEMPLATES  # noqa: E402  (3D animation, drawn with WebGL)
from pixel import PIXEL_TEMPLATES  # noqa: E402  (pixel art, drawn on a canvas)
from youtube import YOUTUBE_TEMPLATES  # noqa: E402  (16:9, told in pictures, with chapters and an end screen)
from ads import AD_TEMPLATES  # noqa: E402  (ads told in pictures, each in 16:9 and 9:16)

MARKETING = {"how-to.html", "testimonial.html", "faq.html", "announcement.html", "team.html", "promo.html"}

TEMPLATES.update(FYP_TEMPLATES)
TEMPLATES.update(SCENE3D_TEMPLATES)
TEMPLATES.update(PIXEL_TEMPLATES)
TEMPLATES.update(YOUTUBE_TEMPLATES)
TEMPLATES.update(AD_TEMPLATES)

for seed, (name, t) in enumerate(TEMPLATES.items()):
    t = dict(t)
    windows, bpm = t["bgs"], t.pop("bpm", None)
    if windows or bpm:
        t["body"], t["body_attrs"], windows, bpm, _ = on_the_beat(t["body"], t["body_attrs"], windows, bpm)
        t["doc"] += TEMPO.format(beat=on_beat_at(bpm)) + ("" if name == "promo.html" else "\n")
    pal = dict(t.pop("pal", {}))
    g1, g2 = t.pop("g1", None), t.pop("g2", None)
    if g1 and g1 != "#000":
        # an everyday post's two flat tones, deep enough for white text
        pal.update(tone_a=_until(g1, "#000000", "#ffffff", 6), tone_b=_until(g2, "#000000", "#ffffff", 6))
    kinds = t.pop("fields", None) or ["ab"[i % 2] for i in range(len(windows))]
    t["fields"], wipes = fields(windows, kinds, seed)
    if name in MARKETING:
        t["body"] = ground_classes(t["body"], windows, kinds, wipes)
    t["palette"] = palette(**pal)
    t.update(DISPLAY[t.pop("disp", "narrow")])
    t["spring"] = spring()
    t["kit"] = KIT
    t["edit"] = EDIT
    t["looks"] = LOOKS
    t["graphics"] = GRAPHICS
    t["fx_script"] = FX_SCRIPT
    t.setdefault("head_extra", "")
    t["doc"] = t["doc"] + ("" if name == "promo.html" else POINTER)
    t["bg_slots"] = bg_slots(windows)
    with open(os.path.join(OUT, name), "w") as f:
        f.write(HEAD.format(**t))
    print("wrote", name)
