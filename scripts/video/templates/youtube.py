"""The YouTube template (youtube.html): a 16:9 video told in pictures, with chapters and an end screen.

build.py imports YOUTUBE_TEMPLATES. compose.js "format: youtube" uses the block of YT_CSS between the
two youtube: marks for the chapter names and the end screen of a narrated video, so there's one copy.
The pictures in the page are stand-ins drawn in CSS from the page's own colors: one note is followed
from the pile, to a column, to the calendar, to a phone.
"""

YT_CSS = """
  /* youtube:start (compose.js copies this block into a narrated video) */
  html, body { width: 1920px; height: 1080px; }
  /* a chapter's name, small in the corner for its first seconds: the picture is what's on */
  .chap { position: absolute; left: 64px; top: 56px; z-index: 6; display: flex; align-items: center; gap: 18px; padding: 12px 30px 12px 12px; border-radius: 99px;
          background: #fff; color: #121212; font-size: 38px; font-weight: 700; line-height: 1.2; box-shadow: 0 10px 30px rgba(10,10,20,.22);
          animation: ytIn .5s var(--e-out) var(--in) both, ytOut .3s var(--e-exit) var(--out) forwards; }
  .chap b { display: grid; place-items: center; width: 54px; height: 54px; border-radius: 50%; background: var(--accent); color: var(--on-accent); font-size: 32px; font-weight: 800; }
  .corner ~ .chap, .has-corner .chap { top: 112px; }
  @keyframes ytIn { from { opacity: 0; transform: translateX(-60px); } to { opacity: 1; transform: none; } }
  @keyframes ytOut { to { opacity: 0; transform: translateX(-60px); } }
  /* the end screen: YouTube puts the real videos and the Subscribe button on top of these places in its
     editor (Studio, End screen), for the video's last 5 to 20 seconds. Nothing else goes under them */
  .ends { position: absolute; inset: 0; z-index: 4; background: var(--bg); animation: ytOn .01s linear var(--in) both, ytWipe .5s cubic-bezier(.76,0,.18,1) var(--in) both; }
  .ends .slot { position: absolute; top: 322px; width: 736px; height: 414px; border-radius: 22px; background: color-mix(in oklab, var(--bg) 82%, #fff);
                display: grid; place-items: center; animation: ytSlot .6s var(--e-spring) calc(var(--in) + var(--wait, .25s)) both; }
  .ends .slot.l { left: 184px; } .ends .slot.r { right: 184px; --wait: .4s; }
  .ends .slot::after { content: ''; width: 0; height: 0; margin-left: 14px; border: solid transparent; border-width: 40px 0 40px 66px; border-left-color: color-mix(in oklab, var(--bg) 55%, #fff); }
  .ends .who { position: absolute; left: 50%; top: 84px; width: 190px; height: 190px; margin-left: -95px; border-radius: 50%; background: var(--accent);
               display: grid; place-items: center; overflow: hidden; animation: ytSlot .6s var(--e-spring) calc(var(--in) + .1s) both; }
  .ends .who img { width: 74%; height: 74%; object-fit: contain; }
  .ends .who::before { content: ''; position: absolute; inset: 14px; border-radius: 50%; border: 6px solid color-mix(in oklab, var(--accent) 70%, #fff); }
  .ends-ask { position: absolute; z-index: 5; left: 0; right: 0; bottom: 176px; text-align: center; font-size: 54px; font-weight: 800; line-height: 1.2; animation: ytIn .5s var(--e-out) calc(var(--in) + .5s) both; }
  @keyframes ytOn { from { visibility: hidden; } to { visibility: visible; } }
  @keyframes ytWipe { from { clip-path: inset(0 0 0 100%); } to { clip-path: inset(0); } }
  @keyframes ytSlot { from { opacity: 0; transform: scale(.7); } 30% { opacity: 1; } to { opacity: 1; transform: none; } }
  /* youtube:end */
"""

PIC_CSS = """
  /* a picture fills the frame from its --in to its --out, moving the whole time (--mv: push, pull, pan) */
  .pic { position: absolute; inset: 0; overflow: hidden; background: var(--g, var(--bg)); animation: ytOn .01s linear var(--in) both, ytOff .01s linear var(--out) forwards; }
  .pic.up { animation: ytOn .01s linear var(--in) both, ytUp .45s cubic-bezier(.76,0,.18,1) var(--in) both, ytOff .01s linear var(--out) forwards; }
  .pic > .mv, .pic > .bg-media { position: absolute; inset: 0; animation: var(--mv, ytPush) calc(var(--out) - var(--in)) cubic-bezier(.3,.1,.3,1) var(--in) both; filter: none; }
  .pic > .mv { transform-origin: var(--at, 50% 50%); }
  .g1 { --g: color-mix(in oklab, var(--tone-a) 30%, #fff); } .g2 { --g: color-mix(in oklab, var(--accent) 34%, #fff); } .g3 { --g: color-mix(in oklab, var(--tone-b) 30%, #fff); }
  @keyframes ytOff { to { visibility: hidden; } }
  @keyframes ytUp { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(0); } }
  @keyframes ytPush { from { transform: scale(1); } to { transform: scale(var(--to, 1.1)); } }
  @keyframes ytPull { from { transform: scale(var(--to, 2.4)); } to { transform: scale(1); } }
  @keyframes ytPan { from { transform: scale(1.1) translateX(3.5%); } to { transform: scale(1.1) translateX(-3.5%); } }

  /* the hook sits on the picture, low on the left, from the first frame */
  .hook { position: absolute; left: 84px; bottom: 84px; max-width: 1180px; font-size: 84px; font-weight: 800; line-height: 1.3; text-align: left; }
  .hook > span { box-shadow: 0 16px 40px rgba(10,10,20,.18); }

  /* the stand-in pictures */
  .note { position: absolute; width: var(--s, 170px); height: var(--s, 170px); border-radius: calc(var(--s, 170px) * .12); background: var(--c, #fff); color: var(--k, #17181d);
          display: grid; place-items: center; rotate: var(--r, 0deg); box-shadow: 0 calc(var(--s, 170px) * .06) calc(var(--s, 170px) * .16) rgba(20,20,40,.2); }
  .note svg { width: 62%; height: 62%; fill: none; stroke: currentColor; stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; }
  .c0 { --c: var(--accent); --k: var(--on-accent); } .c1 { --c: #fff; } .c2 { --c: var(--tone-a); --k: #fff; } .c3 { --c: var(--tone-b); --k: #fff; } .c4 { --c: #ffe7a3; }
  /* it's down at --land, where its sound is */
  .drop { animation: ytDrop calc(var(--land) - var(--in)) cubic-bezier(.3,0,.6,1) var(--in) both, ytLand .3s ease-out var(--land) both; }
  .set { animation: ytSet .42s var(--e-spring) var(--in) both; }
  .fly { animation: ytFly .8s cubic-bezier(.5,0,.15,1) var(--in) both; }
  @keyframes ytDrop { from { translate: 0 -1250px; rotate: calc(var(--r, 0deg) - 40deg); } to { translate: 0 0; } }
  @keyframes ytLand { 40% { scale: 1.08 .9; } 100% { scale: 1; } }
  @keyframes ytSet { from { opacity: 0; scale: 1.7; } 25% { opacity: 1; } to { opacity: 1; scale: 1; } }
  @keyframes ytFly { from { translate: var(--dx) var(--dy); rotate: var(--r0, 0deg); } to { translate: 0 0; } }
  .sheet { position: absolute; left: 210px; top: 90px; width: 1500px; height: 900px; border-radius: 40px; background: #fff; box-shadow: 0 40px 90px rgba(20,20,40,.2); overflow: hidden; }
  .sheet::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 100px; background: var(--tone-a); }
  .sheet i { position: absolute; width: 186px; height: 172px; border-radius: 20px; background: #eef0f4; }
  .tray { position: absolute; left: 460px; top: 700px; width: 1000px; height: 250px; border-radius: 30px 30px 70px 70px; background: var(--tone-b); box-shadow: 0 34px 60px rgba(20,20,40,.24); }
  .tray::before { content: ''; position: absolute; left: -36px; right: -36px; top: -22px; height: 64px; border-radius: 32px; background: color-mix(in oklab, var(--tone-b) 78%, #fff); }
  .col { position: absolute; top: 120px; width: 500px; height: 1100px; border-radius: 44px 44px 0 0; background: rgba(255,255,255,.62); }
  .col::before { content: ''; position: absolute; left: 50%; top: 40px; width: 150px; height: 26px; margin-left: -75px; border-radius: 13px; background: var(--h); }
  .dial { position: absolute; left: 520px; top: 100px; width: 880px; height: 880px; border-radius: 50%; background: #fff; box-shadow: 0 40px 90px rgba(20,20,40,.2), inset 0 0 0 34px var(--tone-a); }
  .dial .gone-by { position: absolute; inset: 34px; border-radius: 50%; background: conic-gradient(var(--accent) var(--hour), transparent 0); opacity: .9; animation: ytHour 4s cubic-bezier(.45,0,.3,1) var(--in) both; }
  .dial .hand { position: absolute; left: 50%; top: 50%; width: 26px; height: 350px; margin: -350px 0 0 -13px; border-radius: 13px; background: #17181d; transform-origin: 50% 100%; animation: ytTurn 4s cubic-bezier(.45,0,.3,1) var(--in) both; }
  .dial .hub { position: absolute; left: 50%; top: 50%; width: 76px; height: 76px; margin: -38px; border-radius: 50%; background: #17181d; }
  @property --hour { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
  @keyframes ytHour { from { --hour: 0deg; } to { --hour: 360deg; } }
  @keyframes ytTurn { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .ink { stroke-dasharray: 1; stroke-dashoffset: 1; animation: ytInk var(--for, .8s) ease-in-out var(--in) both; }
  @keyframes ytInk { to { stroke-dashoffset: 0; } }
  .hand2 { position: absolute; width: 150px; filter: drop-shadow(0 12px 14px rgba(20,20,40,.3)); animation: ytFly .8s cubic-bezier(.5,0,.15,1) var(--in) both; }
  .phone { position: absolute; left: 700px; top: 70px; width: 520px; height: 1060px; border-radius: 84px; background: #17181d; padding: 26px; box-shadow: 0 50px 100px rgba(20,20,40,.32); }
  .phone > div { position: relative; width: 100%; height: 100%; border-radius: 62px; background: #f3f4f7; overflow: hidden; }
  .live { position: absolute; left: 34px; right: 34px; top: 120px; height: 560px; border-radius: 40px; background: var(--accent); color: var(--on-accent); display: grid; place-items: center; animation: ytSet .5s var(--e-spring) var(--in) both; }
  .live svg { width: 58%; fill: none; stroke: currentColor; stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; }
  .bar { position: absolute; left: 34px; height: 30px; border-radius: 15px; background: #d9dce3; }
  .love { position: absolute; width: 90px; animation: ytHeart 2.2s ease-out var(--in) both; }
  @keyframes ytHeart { from { opacity: 0; transform: translateY(0) scale(.4); } 15% { opacity: 1; transform: translateY(-60px) scale(1.1); } 70% { opacity: 1; } to { opacity: 0; transform: translateY(var(--up, -560px)) scale(.9); } }
"""

# what's on a note, drawn in a 100x100 box
ICONS = {
    "photo": '<rect x="8" y="16" width="84" height="68" rx="10"/><path d="M12 74 36 48l18 18 14-14 22 22"/><circle cx="68" cy="35" r="7"/>',
    "play": '<path d="M28 18v64l54-32z"/>',
    "text": '<path d="M12 26h76M12 50h76M12 74h46"/>',
    "chat": '<path d="M12 18h76v50H46L28 86V68H12z"/>',
    "idea": '<path d="M36 74c0-14-14-18-14-38a28 28 0 0 1 56 0c0 20-14 24-14 38zM40 90h20"/>',
    "star": '<path d="m50 12 12 26 28 3-21 19 6 28-25-14-25 14 6-28-21-19 28-3z"/>',
}
KINDS = list(ICONS)
HEART = '<svg viewBox="0 0 100 90"><path fill="var(--accent)" d="M50 88C10 58 4 40 4 26a23 23 0 0 1 46-6 23 23 0 0 1 46 6c0 14-6 32-46 62z"/></svg>'
CURSOR = '<svg viewBox="0 0 100 120"><path d="M10 6 92 70H54L34 108z" fill="#fff" stroke="#17181d" stroke-width="9" stroke-linejoin="round"/></svg>'


def note(kind, color, x, y, cls="", size=170, r=0, extra="", sfx=""):
    return (f'<div class="note c{color}{" " + cls if cls else ""}" style="left:{x}px; top:{y}px; --s:{size}px; --r:{r}deg{"; " + extra if extra else ""}"'
            f'{f" data-sfx={chr(34)}{sfx}{chr(34)}" if sfx else ""}><svg viewBox="0 0 100 100">{ICONS[kind]}</svg></div>')


def cells():
    return "".join(f'<i style="left:{45 + c * 206}px; top:{124 + r * 190}px"></i>' for r in range(4) for c in range(7))


# a full month: which cell gets which note, the followed one (color 0, "idea") in the middle
MONTH = [(0, "photo", 1), (2, "play", 2), (4, "text", 4), (5, "chat", 3), (7, "star", 4), (9, "photo", 2), (10, "idea", 0), (12, "play", 1), (13, "text", 3),
         (15, "chat", 1), (16, "star", 2), (18, "photo", 4), (20, "play", 3), (21, "text", 2), (23, "photo", 3), (24, "chat", 4), (26, "star", 1)]


def month(start, step):  # a sound on every fourth, so they're on the beat
    out = []
    for i, (cell, kind, color) in enumerate(MONTH):
        x, y = 45 + (cell % 7) * 206 + 18, 124 + (cell // 7) * 190 + 11
        out.append(note(kind, color, x, y, "set", 150, 0, f"--in:{start + i * step:.3f}s", "pop" if i % 4 == 0 else ""))
    return "".join(out)


PILE = [("photo", 1, 520, 560, -9), ("play", 2, 690, 540, 6), ("text", 4, 860, 566, -4), ("chat", 3, 1030, 545, 9), ("star", 1, 1200, 560, -7),
        ("text", 2, 600, 408, 8), ("photo", 4, 778, 392, -6), ("chat", 1, 950, 404, 5), ("play", 3, 1122, 396, -8)]
COLUMNS = [(k, c, 250 + col * 615, 220 + row * 240) for row in range(3) for col, (k, c) in enumerate(((("photo", 1), ("play", 2), ("text", 4)), (("photo", 4), ("play", 3), ("text", 1)), (("photo", 3), ("play", 1), ("text", 2)))[row])]

ROUND = [("photo", 1, 1480, 150, 8), ("play", 2, 1600, 450, -6), ("text", 4, 1460, 750, 9), ("chat", 3, 1700, 760, -10), ("star", 1, 270, 760, -8), ("text", 2, 90, 520, 7), ("photo", 4, 280, 330, -9), ("play", 3, 110, 130, 6)]

BODY = f"""
  <!-- 0:00 the result first: the finished thing, close, then all of it -->
  <div class="pic g1" data-lint="off" style="--in:0s; --out:5s; --mv:ytPull; --to:2.7; --at:55% 47%">
    <div class="mv"><div class="sheet">{cells()}{month(-2, 0.25)}</div></div>
  </div>
  <div class="cap hook now" style="--out:4.7s"><span>a month of posts, one hour</span></div>
  <div class="pic g2" data-lint="off" style="--in:5s; --out:10s">
    <div class="mv">{"".join(note(k, c, x, y, "set", 170, r, f"--in:{5.7 + i * 0.4:.2f}s", "pop" if i % 2 else "") for i, (k, c, x, y, r) in enumerate(ROUND))}
      <div class="dial" style="--in:5.3s"><div class="gone-by" data-sfx="ticks"></div><div class="hand"></div><div class="hub"></div></div></div>
  </div>

  <!-- 0:10 chapter 2 -->
  <div class="pic up g3" data-lint="off" style="--in:10s; --out:15s; --at:50% 30%">
    <div class="mv">{"".join(note(k, c, x, y, "drop", 170, r, f"--in:{10.4 + i * 0.25:.2f}s; --land:{10.95 + i * 0.25:.2f}s", "paper:land" if i % 2 == 0 else "") for i, (k, c, x, y, r) in enumerate(PILE))}
      <div class="tray"></div>{note("idea", 0, 864, 226, "drop", 190, 7, "--in:13s; --land:13.55s", "thud:land")}</div>
  </div>
  <div class="chap" style="--in:10.3s; --out:14s"><b>1</b>Collect</div>
  <div class="pic g2" data-lint="off" style="--in:15s; --out:20s; --to:1.16">
    <div class="mv"><div class="note c0" style="left:560px; top:140px; --s:800px; --r:-3deg"><svg viewBox="0 0 100 100" style="stroke-width:4">
      <path class="ink" pathLength="1" style="--in:15.5s; --for:1s" data-sfx="pencil" d="M42 62c0-9-9-12-9-25a17 17 0 0 1 34 0c0 13-9 16-9 25zM44 70h12"/>
      <path class="ink" pathLength="1" style="--in:17s; --for:.6s" d="M12 84h76"/><path class="ink" pathLength="1" style="--in:17.8s; --for:.5s" data-sfx="pencil" d="M12 95h48"/></svg></div></div>
  </div>

  <!-- 0:20 chapter 3 -->
  <div class="pic up g1" data-lint="off" style="--in:20s; --out:25s">
    <div class="mv">{"".join(f'<div class="col" style="left:{x}px; --h:var({h})"></div>' for x, h in ((95, "--tone-a"), (710, "--accent"), (1325, "--tone-b")))}
      {"".join(note(k, c, x, y, "fly", 190, 0, f"--in:{20.5 + i * 0.35:.2f}s; --dx:{850 - x}px; --dy:{1000 - y}px; --r0:{(-1) ** i * 50}deg", "swish") for i, (k, c, x, y) in enumerate(COLUMNS))}</div>
  </div>
  <div class="chap" style="--in:20.3s; --out:24s"><b>2</b>Sort</div>
  <div class="pic g3" data-lint="off" style="--in:25s; --out:30s; --mv:ytPan">
    <div class="mv"><div class="col" style="left:1080px; top:90px; width:640px; --h:var(--accent)"></div>{note("star", 4, 1255, 230, "", 290)}{note("play", 2, 1255, 830, "", 290)}
      {note("text", 3, 130, 780, "", 290, 11)}{note("photo", 1, 430, 760, "", 290, -8)}
      {note("idea", 0, 1255, 530, "fly", 290, 0, "--in:26s; --dx:-960px; --dy:90px; --r0:-14deg", "cloth")}
      <div class="hand2" style="left:1450px; top:720px; --in:26s; --dx:-960px; --dy:90px" data-sfx="click">{CURSOR}</div></div>
  </div>

  <!-- 0:30 chapter 4 -->
  <div class="pic up g2" data-lint="off" style="--in:30s; --out:35s">
    <div class="mv"><div class="sheet">{cells()}{month(30.75, 0.125)}</div></div>
  </div>
  <div class="chap" style="--in:30.3s; --out:34s"><b>3</b>Schedule</div>
  <div class="pic g1" data-lint="off" style="--in:35s; --out:41s; --to:1.2; --at:50% 38%">
    <div class="mv"><div class="phone"><div><div class="live" style="--in:35.6s" data-sfx="ding"><svg viewBox="0 0 100 100">{ICONS["idea"]}</svg></div>
      <div class="bar" style="top:722px; width:380px"></div><div class="bar" style="top:774px; width:250px"></div></div></div>
      {"".join(f'<div class="love" style="left:{x}px; top:{y}px; --in:{36.4 + i * 0.35:.2f}s; --up:{up}px"' + (' data-sfx="pop"' if i % 2 == 0 else "") + f'>{HEART}</div>' for i, (x, y, up) in enumerate([(1250, 820, -560), (560, 860, -640), (1340, 700, -520), (480, 720, -500), (1280, 900, -700), (600, 780, -600)]))}</div>
  </div>

  <!-- 0:40 the end screen, for the last ten seconds -->
  <div class="ends" data-lint="off" style="--in:40s" data-sfx="whoosh"><div class="who"></div><div class="slot l"></div><div class="slot r"></div></div>
  <div class="ends-ask" style="--in:40s">Plan yours next</div>
"""

YOUTUBE_TEMPLATES = {
    "youtube.html": dict(
        bgs=[], bpm=120, disp="narrow", pal=dict(bg="#1d2b53", accent="#ff8552", tone_a="#3f6fb5", tone_b="#1f8a80"),
        doc="""  Template: a YouTube video, 16:9 (1920x1080), told in pictures. 50 seconds:
  the result first (0:00), three chapters, each with two pictures that fill
  the frame, and an end screen for the last ten seconds.

  Usually made by scripts/video/compose.js, which voices a script and writes
  the page ("format: youtube" in the script; the rules are in its comment).
  By hand:
  - Each .pic is one picture, on from its --in to its --out. The ones here are
    stand-ins drawn in CSS: put your own in, a screenshot, a photo, or a clip:
      <div class="pic" style="--in:10s; --out:15s"><img class="bg-media" src="assets/desk.jpg" alt=""></div>
      <div class="pic" style="--in:15s; --out:20s"><video class="bg-media" src="assets/me.mp4"></video></div>
    --mv is how it moves (ytPush, ytPull, ytPan), --at where it heads. A
    picture every three to five seconds; longer only for a clip that moves.
  - Words stay few: the hook over the first picture, a chapter's name for its
    first seconds, and nothing that repeats what's said. To add a voiceover,
    put a line in each picture's stretch:
      <div class="scene narr center"><div class="say auto" data-voice="assets/voice-1.wav" style="--voice:.2s">The line.</div></div>
  - Chapters: each needs ten seconds or more, there have to be three at least,
    and the first is at 0:00. Put the times in the video's description
    ("0:00 The result", "0:10 Collect"...) and YouTube cuts its bar at them.
  - The end screen (.ends) runs for the last 5 to 20 seconds. Leave the two
    places and the circle as they are: YouTube puts your videos and the
    Subscribe button over them, in Studio's End screen editor.""",
        body_attrs='class="fyp yt" data-size="1920x1080" data-duration="50" data-drop="10" data-music="mallets" data-bpm="120" data-energy="3"',
        css=YT_CSS + PIC_CSS,
        body=BODY,
    ),
}
