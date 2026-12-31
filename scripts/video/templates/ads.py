"""Ad templates, each in two shapes: 16:9 for YouTube and the web (ad-NAME-wide.html) and 9:16 for Shorts,
TikTok and Reels (ad-NAME-tall.html). A test (ad-proof), an app at work (ad-app), a range (ad-range), a
comparison (ad-versus), results over time (ad-results), and a delivery (ad-delivery).

How they're built comes from brands' own ads with a million plays or more (docs/video.md has the list and
what was measured): the product is on screen in the first frame, one idea carries the whole thing, words sit
on a picture and never on their own, and the last seconds are the product, its name, and one thing to do.

One set of drawings makes both shapes. v(wide, tall) picks a value for the shape being built, and cam() frames
the same world with a different camera, so the vertical one is composed for a phone and not cropped.
"""
from ad_art import (CAT, CLOUD, CRUDE, HEAD_LINE, LINES, MOON, PEN, PLANE, SKIN, SUN, bike, cactus, car, confetti,
                    crude, house, lines, monstera, parcel, person, photo, pothos, rain, shelves, skyline, snake, stars,
                    tabby, tree, van, zz)
from youtube import CURSOR, PIC_CSS, YT_CSS

TALL = False


def v(wide, tall):
    return tall if TALL else wide


# the parts of the YouTube template's CSS these use: a picture that fills the frame, and its slow move
KIT_CSS = PIC_CSS[:PIC_CSS.index("  /* the hook sits on the picture")] + """
  @keyframes ytOn { from { visibility: hidden; } to { visibility: visible; } }
  .pic.now { animation: ytOff .01s linear var(--out) forwards; }  /* there from the first frame, which is the cover */
  .cam { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .pic u, .snd { position: absolute; width: 1px; height: 1px; }  /* a sound with nothing of its own to see */
  /* one move of the camera, or of a thing: from where it is to --x/--y, --z times the size, turned by --a */
  .go { transform-origin: var(--at, 50% 50%); animation: ytGo var(--for, 1s) var(--ease, cubic-bezier(.65,0,.2,1)) var(--in) both; }
  div.go { position: absolute; inset: 0; }
  @keyframes ytGo { from { transform: none; } to { transform: translate(var(--x, 0px), var(--y, 0px)) rotate(var(--a, 0deg)) scale(var(--z, 1)); } }
  .from { transform-origin: var(--at, 50% 50%); animation: adFrom var(--for, 1s) var(--ease, cubic-bezier(.2,.7,.2,1)) var(--in) both; }
  @keyframes adFrom { from { transform: translate(var(--x, 0px), var(--y, 0px)) rotate(var(--a, 0deg)) scale(var(--z, 1)); } to { transform: none; } }
  .on { animation: ytOn .01s linear var(--in) both; } .off { animation: ytOff .01s linear var(--in) forwards; }
  .fadein { animation: adFade var(--for, .75s) ease-out var(--in) both; } @keyframes adFade { from { opacity: 0; } to { opacity: 1; } }
  .grow { animation: ytGrow var(--for, .7s) var(--e-spring) var(--in) both; } @keyframes ytGrow { from { transform: scale(0); } to { transform: none; } }
  .set { animation: ytSet .42s var(--e-spring) var(--in) both; } @keyframes ytSet { from { opacity: 0; scale: 1.7; } 25% { opacity: 1; } to { opacity: 1; scale: 1; } }
  .drop { animation: ytDrop calc(var(--land) - var(--in)) cubic-bezier(.5,0,.85,.6) var(--in) both, ytLand .3s ease-out var(--land) both; }
  @keyframes ytDrop { from { translate: 0 var(--from, -1250px); } to { translate: 0 0; } }
  @keyframes ytLand { 40% { translate: 0 var(--dip, 12px); } 100% { translate: 0 0; } }
  .ink { stroke-dasharray: 1 2; stroke-dashoffset: 1.02; animation: ytInk var(--for, .8s) ease-in-out var(--in) both; }
  @keyframes ytInk { from { stroke-dashoffset: 1.02; } to { stroke-dashoffset: 0; } }
  .turning { animation: ytTurning var(--every, 1s) linear infinite; } @keyframes ytTurning { to { transform: rotate(360deg); } }
  .bob { animation: ytBob .5s ease-in-out infinite alternate; } @keyframes ytBob { to { translate: 0 -7px; } }
  /* the name, small, from the first frame until the last card says it big */
  .brand { position: absolute; z-index: 6; left: 64px; top: 56px; display: flex; align-items: center; gap: 16px; padding: 12px 30px 12px 14px; border-radius: 99px; background: #fff; color: #17181d;
           font-size: 40px; font-weight: 800; line-height: 1.2; box-shadow: 0 10px 30px rgba(10,10,20,.18); animation: ytOff .01s linear var(--out) forwards; }
  .brand svg, .deal .name svg { width: 1.5em; height: 1.5em; flex: none; }
  .tall .brand { left: 60px; top: 160px; font-size: 44px; }
  .hook { position: absolute; z-index: 5; left: var(--l, 84px); top: var(--t, 180px); width: max-content; max-width: 1300px; font-size: 84px; font-weight: 800; line-height: 1.32; text-align: left; }
  .tall .hook { max-width: 900px; } .tall .hook.small { font-size: 70px; max-width: 470px; }
  .hook.set { animation: ytSet .42s var(--e-spring) var(--in) both, ytOff .01s linear var(--out) forwards; }
  .hook > span { box-shadow: 0 16px 40px rgba(10,10,20,.18); }
  /* the last card: the thing itself, its name, the offer, one button. YouTube's own buttons go in the
     two bottom corners of a 16:9 ad, so nothing to read is down there */
  .deal { position: absolute; z-index: 5; left: 150px; top: 262px; width: 900px; color: var(--deal-ink, #17181d); }
  .tall .deal { left: 60px; width: 900px; top: 200px; text-align: center; }
  .deal > * { animation: adDeal .5s var(--e-out) calc(var(--in) + var(--wait, 0s)) both; } @keyframes adDeal { from { opacity: 0; translate: 0 50px; } to { opacity: 1; translate: 0 0; } }
  .deal .name { display: flex; align-items: center; gap: 22px; font-size: 62px; font-weight: 800; line-height: 1.2; } .tall .deal .name { justify-content: center; }
  .deal .line { margin: 26px 0 44px; font: 900 128px/1.02 "Archivo", sans-serif; letter-spacing: -.03em; text-wrap: balance; } .tall .deal .line { font-size: 122px; margin: 30px 0 46px; }
  .deal .btn { position: relative; display: inline-block; padding: 26px 58px 28px; border-radius: 99px; background: var(--btn, #17181d); color: var(--btn-ink, #fff); font-size: 58px; font-weight: 800; line-height: 1.2; --wait: .25s; }
  .deal .btn > span { display: block; } .deal .btn::before { content: ''; position: absolute; inset: 0; border-radius: 99px; background: inherit; z-index: -1; animation: adRing 1s ease-out calc(var(--press) + .1s) both; }
  @keyframes adRing { from { transform: none; opacity: .5; } to { transform: scale(1.18, 1.6); opacity: 0; } }
  .deal .btn { animation: adDeal .5s var(--e-out) calc(var(--in) + .25s) both, adPress .3s ease-out var(--press); } @keyframes adPress { 40% { scale: .93; } }
  .deal .ptr { position: absolute; right: -26px; bottom: -66px; width: 92px; animation: adPtr .5s cubic-bezier(.3,.7,.3,1) calc(var(--press) - .5s) both; } @keyframes adPtr { from { opacity: 0; translate: 190px 210px; } 30% { opacity: 1; } to { translate: 0 0; } }
"""


def cam(inner, wide, tall, cls="", style=""):
    """A world drawn in SVG, and where the camera stands in it for each shape: x, y, width, height."""
    x, y, w, h = v(wide, tall)
    return (f'<svg class="cam{" " + cls if cls else ""}"{f" style={chr(34)}{style}{chr(34)}" if style else ""} viewBox="{x} {y} {w} {h}" preserveAspectRatio="xMidYMid slice">{inner}</svg>')


def at(x, y, s, inner, turn=0):
    return f'<g transform="translate({x} {y}) rotate({turn}) scale({s})">{inner}</g>'


def act(cls, style, inner, sfx=""):
    return f'<g class="{cls}" style="{style}"{f" data-sfx={chr(34)}{sfx}{chr(34)}" if sfx else ""}>{inner}</g>'


def go(inner, start, x=0, y=0, z=1, turn=0, long=1, at="", ease="", sfx="", cls="go"):
    """The next move of the camera, or of a thing, inside a cam()."""
    return act(cls, f'--in:{start}s; --for:{long}s; --x:{x}px; --y:{y}px; --z:{z}; --a:{turn}deg{f"; --at:{at}" if at else ""}{f"; --ease:{ease}" if ease else ""}', inner, sfx)


def snd(t, name):
    return f'<u style="--in:{t}s" data-sfx="{name}"></u>'


def pic(start, end, inner, ground, cls="", extra=""):
    cls = cls or ("now" if start == 0 else "")
    return (f'  <div class="pic{" " + cls if cls else ""}" data-lint="off" style="--in:{start}s; --out:{end}s; --g:{ground}{"; " + extra if extra else ""}">\n'
            f'    <div class="mv">{inner}</div>\n  </div>\n')


def hook(text, end, wide=(84, 180), tall=(60, 300), start=None):
    x, y = v(wide, tall)
    return f'  <div class="cap hook {"now" if start is None else "set"}" style="{f"--in:{start}s; " if start is not None else ""}--out:{end}s; --l:{x}px; --t:{y}px"><span>{text}</span></div>\n'


def brand(name, end):
    return f'  <div class="brand" data-lint="off" style="--out:{end}s"><svg viewBox="0 0 100 100"><use href="#logo"/></svg>{name}</div>\n'


def deal(start, end, thing, ground, name, line, button, press, ink="", btn=""):
    look = "".join(f"; {k}:{c}" for k, c in (("--deal-ink", ink), ("--btn", btn)) if c)
    return ("\n  <!-- the last card: the product, its name, one line, one button. Hold it for three seconds or more -->\n"
            + pic(start, end, thing, ground, "up", "--to:1.03")
            + f'  <div class="deal" style="--in:{start + .25}s; --press:{press}s{look}">\n    <div class="name"><svg viewBox="0 0 100 100"><use href="#logo"/></svg>{name}</div>\n    <div class="line" style="--wait:.1s">{line}</div>\n'
            f'    <div class="btn"><span>{button}</span><svg class="ptr" viewBox="0 0 100 120">{CURSOR.split(">", 1)[1][:-6]}</svg></div><u class="snd" style="--in:{press}s" data-sfx="click"></u>\n  </div>\n')


def symbols(logo, product="", box="0 0 100 100"):
    """The two things to swap first. Every shot that shows them points here."""
    return ('  <!-- YOUR LOGO and YOUR PRODUCT: every shot takes them from here, so change them once. For a picture, put\n       <image href="assets/logo.png" width="100" height="100"/> in place of the drawing (a cut-out PNG for the product) -->\n'
            f'  <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>\n    <symbol id="logo" viewBox="0 0 100 100">{logo}</symbol>\n'
            + (f'    <symbol id="product" viewBox="{box}">{product}</symbol>\n' if product else "") + "  </defs></svg>\n")


def use(x, y, w, h, which="product"):
    return f'<use href="#{which}" x="{x}" y="{y}" width="{w}" height="{h}"/>'


# ---------------------------------------------------------------- ad-proof: 6 seconds, one test
MUG = ('<path d="M34 60h232l-26 372a26 26 0 0 1-26 24H86a26 26 0 0 1-26-24z" fill="#ff6b3d"/><path d="M34 60h66l14 396H86a26 26 0 0 1-26-24z" fill="#fff" opacity=".22"/><path d="M52 318h196l-8 114a26 26 0 0 1-26 24H86a26 26 0 0 1-26-24z" fill="#17181d" opacity=".16"/>'
       '<rect x="20" y="20" width="260" height="56" rx="22" fill="#2a2c36"/><rect x="62" y="0" width="84" height="34" rx="12" fill="#2a2c36"/><rect x="20" y="20" width="80" height="56" rx="22" fill="#fff" opacity=".12"/><use href="#logo" x="96" y="104" width="108" height="108"/>')
STEADY = '<circle cx="50" cy="50" r="48" fill="#fff"/><path d="M50 20c16 21 24 32 24 43a24 24 0 0 1-48 0c0-11 8-22 24-43z" fill="#17181d"/><path d="M20 82L80 18" stroke="#ff6b3d" stroke-width="11" stroke-linecap="round"/>'


def laptop(calm):
    """Facing us, 820 wide, with a face on it that has seen the mug. calm: when it breathes out."""
    keys = "".join(f'<path d="M{-10 - r * 26} {556 + r * 27}H{830 + r * 26}" stroke="#3b3f4d" stroke-width="17" stroke-dasharray="{44 + r * 3} 10"/>' for r in range(4))
    eye = lambda x: f'<circle cx="{x}" cy="220" r="64" fill="#fff"/><circle cx="{x + 24}" cy="198" r="30" fill="#17181d"/><circle cx="{x + 34}" cy="186" r="9" fill="#fff"/>'  # noqa: E731
    worried = eye(230) + eye(420) + '<path d="M168 122l70-26M482 122l-70-26" stroke="#17181d" stroke-width="16" stroke-linecap="round"/><ellipse cx="325" cy="378" rx="34" ry="46" fill="#17181d"/><path d="M540 250q-20 34 0 48 20-14 0-48" fill="#fff"/>'
    fine = '<path d="M176 226q54-60 108 0M366 226q54-60 108 0" fill="none" stroke="#17181d" stroke-width="18" stroke-linecap="round"/><path d="M250 340q75 80 150 0z" fill="#17181d"/>'
    return (f'<rect width="820" height="530" rx="34" fill="#2a2c36"/><rect x="26" y="26" width="768" height="470" rx="14" fill="#8fd3ff"/>{act("off", f"--in:{calm}s", worried)}{act("on", f"--in:{calm}s", fine)}'
            f'<path d="M0 526h820l150 176H-150z" fill="#c9ced8"/><path d="M-150 702h1120v22a16 16 0 0 1-16 16H-134a16 16 0 0 1-16-16z" fill="#9aa1b1"/>{keys}<path d="M300 668h220" stroke="#b4bac7" stroke-width="22" stroke-linecap="round"/>')


def proof():
    # the hand: the arm behind, the fingers in front. The mug turns over inside it
    arm = f'<path d="M1500 420L250 300" stroke="#3f6fd8" stroke-width="170" stroke-linecap="round"/><path d="M330 312L190 290" stroke="{SKIN}" stroke-width="150" stroke-linecap="round"/>'
    fingers = "".join(f'<rect x="{44 + i * 3}" y="{212 + i * 46}" width="{196 - i * 10}" height="52" rx="26" fill="{SKIN}"/><path d="M{66 + i * 3} {262 + i * 46}h{140 - i * 10}" stroke="#b8743f" stroke-width="4" stroke-linecap="round" opacity=".6"/>' for i in range(4))
    turn = go(use(0, 0, 300, 460), .5, turn=-172, long=.375, at="150px 300px", ease="cubic-bezier(.5,0,.3,1.3)")
    held = act("shake", "--in:1s", arm + turn + fingers)
    whizz = act("shake2", "--in:1s", '<path d="M-60 130v120M-110 170v70M360 110v110" stroke="#fff" stroke-width="14" stroke-linecap="round"/>')
    mx, my = v((1010, 120), (890, -190))
    table = '<rect x="-2000" y="930" width="6000" height="1600" fill="#f0a63c"/><rect x="-2000" y="930" width="6000" height="26" fill="#ffc46b"/>'
    test = (cam(table + at(270, 300, 1, laptop(2.5)) + at(mx, my, 1, whizz + held), (0, 0, 1920, 1080), (240, -600, 1000, 1778))
            + snd(.5, "whoosh") + snd(1, "swish") + snd(1.5, "swish") + snd(2, "swish") + snd(2.5, "pop"))
    steam = '<path class="steam" d="M130-20q-34-44 0-88M176-20q34-44 0-88" stroke="#fff" stroke-width="15" stroke-linecap="round" fill="none"/>'
    last = (cam('<rect x="-2000" y="900" width="6000" height="1600" fill="#f0a63c"/><rect x="-2000" y="900" width="6000" height="24" fill="#ffd9a0"/>'
                + at(*v((1290, 262), (800, 262)), 1.4, act(*v(("drop", "--in:3.125s; --land:3.5s; --from:-900px"), ("from", "--in:3.125s; --for:.375s; --x:700px; --a:14deg; --at:150px 456px")), use(0, 0, 300, 460) + steam)), (0, 0, 1920, 1080), (508, -640, 1004, 1785)) + snd(3.5, "thud"))
    return (symbols(STEADY, MUG, "0 0 300 460") + brand("Steady", 3)
            + "\n  <!-- 0:00 the product, already in trouble. Then the test, three times over -->\n" + pic(0, 3.5, test, "#ffd23f", extra="--to:1.04; --at:60% 50%")
            + hook("go on, tip it", 2.75, (84, 172), (60, 290))
            + deal(3, 6, last, "#ffd23f", "Steady", "Doesn't spill.", "Get yours", 5))


PROOF_CSS = """
  .shake { animation: adShake .5s cubic-bezier(.3,0,.3,1) var(--in) 3 both; } @keyframes adShake { 0%, 60%, 100% { translate: 0 0; } 18% { translate: 0 84px; } 38% { translate: 0 -22px; } }
  .shake2 { animation: adWhizz .5s linear var(--in) 3 both; } @keyframes adWhizz { 0%, 8%, 55%, 100% { opacity: 0; } 16%, 40% { opacity: 1; } }
  .steam { animation: ytSteam 1.5s ease-in-out infinite; } @keyframes ytSteam { 0%, 100% { opacity: 0; transform: translateY(14px); } 50% { opacity: .9; transform: translateY(-10px); } }
"""

# ---------------------------------------------------------------- ad-app: 15 seconds, from inside the screen
GLOW = '<circle cx="50" cy="50" r="48" fill="#ff7a45"/><circle cx="50" cy="50" r="17" fill="#fff"/><path d="M50 14v11M50 75v11M14 50h11M75 50h11M25 25l8 8M67 67l8 8M25 75l8-8M67 33l8-8" stroke="#fff" stroke-width="8" stroke-linecap="round"/>'
DULL, LIT = "brightness(.62) saturate(.5)", "brightness(1.05) saturate(1.1)"


def lake(look, box, extra=""):
    """The photo in a box of its own: look is None (as shot), or True (after)."""
    x, y, w, h = box
    return f'<svg {extra} viewBox="{x} {y} {w} {h}" preserveAspectRatio="xMidYMid slice">{photo(look)}</svg>'


def phone(screen, tap=None, before=""):
    """In a hand, 460 by 940. screen: what's on it. tap: when the thumb comes down on the button, and what was on it before that."""
    button = f'<circle cx="230" cy="812" r="62" fill="#fff"/>{use(178, 760, 104, 104, "logo")}'
    was = act("off", f"--in:{tap}s", before) if tap else ""
    ring = act("ripple", f"--in:{tap}s", '<circle cx="230" cy="812" r="62" fill="none" stroke="#fff" stroke-width="12"/>') if tap else ""
    thumb = f'<path d="M520 1180C520 1040 470 960 {v(392, 392)} 900" fill="none" stroke="{SKIN}" stroke-width="104" stroke-linecap="round"/><path d="M372 866q34-14 56 14" fill="none" stroke="#f3c9a8" stroke-width="26" stroke-linecap="round"/>'
    thumb = act("thumb", f"--in:{tap}s", thumb) if tap else thumb
    fingers = "".join(f'<rect x="-34" y="{470 + i * 92}" width="78" height="82" rx="38" fill="{SKIN}"/>' for i in range(4))
    return (f'<path d="M60 760C40 1000 90 1100 90 1300v900h470V1240c60-160 40-420-40-560z" fill="#c4834f"/><rect width="460" height="940" rx="76" fill="#17181d"/><g clip-path="url(#screen)">{screen}{was}{ring}</g>'
            f'<g clip-path="url(#screen)"><path d="M22 716h416v230H22z" fill="#17181d" opacity=".55"/>{button}</g><rect x="170" y="38" width="120" height="30" rx="15" fill="#17181d"/>{fingers}{thumb}')


def album():
    """What else is on a phone: fifteen little pictures, each 360 by 360."""
    fit = lambda box, inner: f'<svg width="360" height="360" viewBox="{box}" preserveAspectRatio="xMidYMid slice">{inner}</svg>'  # noqa: E731
    wall = lambda c, inner, box="-80 -40 860 860": fit(box, f'<rect x="-900" y="-900" width="3000" height="3000" fill="{c}"/>{inner}')  # noqa: E731
    street = '<rect x="-200" y="-400" width="2000" height="2000" fill="#cdeee2"/>' + skyline(1100, 540, ["#7fd0b6", "#63bda1", "#98dcc6"], 3, low=100, high=260) + '<rect x="-200" y="536" width="2000" height="500" fill="#4b5063"/>'
    dusk = '<rect x="-200" y="-400" width="2000" height="2000" fill="#f7a072"/>' + at(330, 40, 2.4, SUN) + skyline(1100, 540, ["#d9776a", "#c9656a", "#e88f74"], 14, "#ffe9b0", 100, 260) + '<rect x="-200" y="536" width="2000" height="500" fill="#4b4666"/>'
    night = '<rect x="-200" y="-400" width="2000" height="2000" fill="#1b2152"/>' + stars(900, 500, 40, 3) + at(420, 60, 1.8, MOON) + skyline(1100, 700, ["#2a3570", "#232c5e", "#33407f"], 21, "#ffd77a", 160, 360)
    return [fit("300 40 620 620", photo(True)), wall("#f3b9a5", tabby(), "-60 -20 720 720"), wall("#ffd77a", cactus(), "20 40 660 860"), fit("80 40 560 560", street + at(80, 60, .92, bike(0))), wall("#ff8d6b", monstera(), "-20 20 740 860"),
            fit("600 160 720 720", house()), fit("0 60 640 640", night), wall("#8fc7c2", pothos(), "-20 300 740 740"), fit("60 60 640 560", dusk + at(70, 262, .95, car(0))), fit("760 60 640 640", photo(True)),
            wall("#ffc531", person(False, False), "-80 0 660 660"), wall("#a9c3f0", snake(), "0 -40 700 900"), fit("880 380 420 420", photo(True)), wall("#cfe0f5", CAT, "-120 0 640 460"), fit("-60 -40 720 720", '<rect x="-200" y="-200" width="1200" height="1200" fill="#9ad8ff"/><rect x="-200" y="560" width="1200" height="600" fill="#58b368"/>' + tree(300, 590, 3))]


def app_ad():
    clip = '<svg width="0" height="0" style="position:absolute"><clipPath id="screen"><rect x="22" y="22" width="416" height="896" rx="56"/></clipPath></svg>'
    tilted = '<g transform="rotate(-7 640 460)">' + photo(None) + "</g>"
    dull = lambda box, inner=photo(None): f'<svg x="22" y="22" width="416" height="896" viewBox="{box}" preserveAspectRatio="xMidYMid slice" style="filter:{DULL}">{inner}</svg>'  # noqa: E731
    bright = '<svg x="22" y="22" width="416" height="896" viewBox="420 -120 520 1120" preserveAspectRatio="xMidYMid slice">' + photo(True) + "</svg>"
    world = f'<svg class="cam" viewBox="{v("100 40 1300 731", "300 -260 700 1244")}" preserveAspectRatio="xMidYMid slice" style="filter:{DULL}">{photo(None)}</svg>'
    px, py = 730, 80
    frame = ((0, 0, 1920, 1080), (560, -250, 800, 1422))
    middle = "960px 480px"
    # the thumb comes down, and we go in after it
    inn = world + cam(go(at(px, py, 1, phone(dull("420 -120 520 1120", tilted), 1.5)), 2, z=3.6, long=.5, at=middle, ease="cubic-bezier(.6,0,.9,.5)"), *frame) + snd(1.5, "tap") + snd(2, "whoosh")
    # inside: the picture straightens, then the light goes across it
    box = v((60, 30, 1380, 776), (400, -170, 640, 1138))
    inside = (f'<div class="straight" style="--in:3s">{lake(None, box, f"class={chr(34)}cam{chr(34)} style={chr(34)}filter:{DULL}{chr(34)}")}</div>'
              f'<div class="light" style="--in:4s">{lake(True, box, "class=" + chr(34) + "cam" + chr(34))}</div><div class="edge" style="--in:4s"></div>' + snd(3, "swish") + snd(4, "riser:in:1.25") + snd(5.5, "chime"))
    # and out again: it's in the hand, held up against the real thing
    out = world + cam(act("from", f"--in:6s; --for:.75s; --z:3.6; --at:{middle}", at(px, py, 1, phone(bright))), *frame) + snd(6, "whoosh")
    # one after another, all of them
    cols = v(5, 3)
    tiles = "".join(f'<g transform="translate({c * 384} {r * 384})"><g class="tile" style="--in:{9 + (r + c) * .25}s"><g clip-path="url(#tile)">{inner}</g></g></g>'
                    for i, inner in enumerate(album()) for r, c in (divmod(i, cols),))
    wall = ('<svg width="0" height="0" style="position:absolute"><clipPath id="tile"><rect width="360" height="360" rx="34"/></clipPath></svg>' + cam(tiles, (-12, 12, 1920, 1080), (18, -20, 1092, 1941))
            + "".join(snd(9 + i * .25, "pop") for i in range(0, v(7, 7), 2)))
    last = cam('<path d="M-3000 -3000h9000v9000h-9000z" fill="#ffe3cf"/>' + at(*v((1240, 110), (770, 420)), v(1.1, .86), act("from", "--in:11.75s; --for:.75s; --y:900px; --a:12deg", phone(bright))), (0, 0, 1920, 1080), (508, -360, 916, 1629))
    return (symbols(GLOW) + clip + brand("Glow", 11.5)
            + "\n  <!-- 0:00 the app in a hand, and one tap -->\n" + pic(0, 2.5, inn, "#3a4350", extra="--mv:none") + hook("one tap", 2, (84, 172), (60, 290))
            + "\n  <!-- 0:02 inside it, full frame: the thing it does, happening -->\n" + pic(2.5, 6, inside, "#3a4350", "cut", "--to:1.06")
            + "\n  <!-- 0:06 back out: the same thing, in a hand, next to the real one -->\n" + pic(6, 8, out, "#3a4350", "cut", "--mv:none") + hook("same lake", 7.75, (84, 172), (60, 290), start=6.5)
            + "\n  <!-- 0:08 and all the rest -->\n" + pic(8, 11.75, wall, "#17181d", "up", "--mv:ytPull; --to:1.7; --at:30% 30%")
            + deal(11.5, 15, last, "#ffe3cf", "Glow", "Every photo,<br>fixed.", "Try it free", 13.5))


APP_CSS = """
  .pic.cut { animation: ytOn .01s linear var(--in) both, ytOff .01s linear var(--out) forwards; }
  .thumb { transform-origin: 520px 1100px; animation: adThumb .5s ease-in-out calc(var(--in) - .25s) both; } @keyframes adThumb { 0%, 100% { transform: translate(70px, 70px); } 50% { transform: translate(-90px, -36px); } }
  .ripple { transform-origin: 230px 812px; animation: adRipple .6s ease-out var(--in) both; } @keyframes adRipple { 0% { opacity: 0; transform: none; } 5% { opacity: 1; } to { opacity: 0; transform: scale(3); } }
  .straight { position: absolute; inset: 0; animation: adStraight .75s cubic-bezier(.5,0,.2,1.2) var(--in) both; } @keyframes adStraight { from { transform: rotate(-7deg) scale(var(--big, 1.24)); } to { transform: none; } } .tall .straight { --big: 1.16; }
  .light { position: absolute; inset: 0; animation: adLight 1.5s cubic-bezier(.5,0,.2,1) var(--in) both; } @keyframes adLight { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
  .edge { position: absolute; top: -80px; bottom: -80px; width: 12px; margin-left: -6px; background: #fff; box-shadow: 0 0 60px 16px rgba(255,236,190,.85); animation: ytOn .01s linear var(--in) both, adEdge 1.5s cubic-bezier(.5,0,.2,1) var(--in) both; } @keyframes adEdge { from { left: -2%; } to { left: 103%; } }
  .tile { filter: brightness(.55) saturate(.25); animation: adTile .5s ease-out var(--in) both; } @keyframes adTile { from { filter: brightness(.55) saturate(.25); } to { filter: none; } }
"""

# ---------------------------------------------------------------- ad-range: 15 seconds, a shelf of things to buy
SPRIG = '<circle cx="50" cy="50" r="48" fill="#2f7d4f"/><path d="M50 82V44" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M50 52C26 52 20 34 20 22c20 0 30 10 30 30zM50 44c0-20 10-28 28-28 0 18-8 28-28 28z" fill="#fff"/>'
# what's on the shelf: the drawing, the color it stands in front of, its price
RANGE = [("Pothos", pothos, "#f3b9a5", 12), ("ZZ plant", zz, "#8fc7c2", 18), ("Cactus", cactus, "#ffd77a", 9), ("Snake plant", snake, "#a9c3f0", 16), ("Monstera", monstera, "#ff8d6b", 24)]


def tag(price, start=None):
    """A price on a string, over a pot's rim (700x900, like the plants)."""
    label = (f'<path d="M440 626q34 26 36 64" stroke="#17181d" stroke-width="6" fill="none"/><g transform="rotate(-6 476 690)"><path d="M396 736l80-58 80 58v110a20 20 0 0 1-20 20H416a20 20 0 0 1-20-20z" fill="#fff" stroke="#17181d" stroke-width="7" stroke-linejoin="round"/><circle cx="476" cy="712" r="9" fill="#17181d"/>'
             f'<text x="476" y="826" font-family="Archivo" font-weight="900" font-size="84" text-anchor="middle" fill="#17181d">${price}</text></g>')
    return label if start is None else act("sway", f"--in:{start}s", label)


def shelf_at(y, wide=6000):
    return f'<rect x="-2000" y="{y}" width="{wide}" height="40" fill="#8a5a3c"/><rect x="-2000" y="{y}" width="{wide}" height="11" fill="#fff" opacity=".2"/><rect x="-2000" y="{y + 40}" width="{wide}" height="26" fill="#140e0a" opacity=".1"/>'


def range_ad():
    stand = lambda x, y, s, inner: at(x, y - 900 * s, s, inner)  # a plant with its pot's foot at y  # noqa: E731
    # all of them at once, in the first frame, each hopping on its beat
    cells = []
    for i, (_, draw, wall, price) in enumerate(RANGE):
        x, y, w, h = v((i * 384, 0, 384, 1080), ((i + 1) % 2 * 540, (i + 1) // 2 * 640, 540, 640))  # (the first place is the name's, in the tall one)
        s = v(.55, .5)
        cells.append(f'<div class="cell2" style="left:{x}px; top:{y}px; width:{w}px; height:{h}px; background:{wall}"><svg class="cam" viewBox="0 0 {w} {h}">{shelf_at(h - v(230, 90))}'
                     + act("hop", f"--in:{.5 + i * .25}s", stand(w / 2 - 350 * s, h - v(230, 90), s, draw() + tag(price))) + "</svg></div>")
    sixth = "" if not TALL else f'<div class="cell2" style="left:0; top:0; width:540px; height:640px; background:#2f7d4f"></div>'
    every = "".join(cells) + sixth + "".join(snd(.5 + i * .25, "pop") for i in range(0, 5, 2))
    world = ((0, 0, 1920, 1080), (690, -470, 950, 1689))
    # and now somebody else's living room. One: the lamp goes out, and it grows anyway
    lamp = '<path d="M1180-1500V60" stroke="#2a2430" stroke-width="10"/><path d="M1050 180a130 130 0 0 1 260 0z" fill="#2a2430"/><circle cx="1180" cy="186" r="40" fill="#fff3c4"/>'
    dark = act("off", "--in:3s", '<path d="M1060 180L700 1400h960L1300 180z" fill="#fff3c4" opacity=".4"/>')
    one = cam(shelf_at(905) + stand(v(720, 900), 905, v(.92, .8), pothos(None, 3.25) + tag(12)) + at(v(-138, 0), v(-60, 0), 1, dark + lamp) + act("on", "--in:3s", '<rect x="-2000" y="-2000" width="6000" height="6000" fill="#4a4fa0" opacity=".9" style="mix-blend-mode:multiply"/>'), *world) + snd(3, "click") + snd(3.25, "cloth")
    # two: a balloon, and it finds out
    balloon = ('<path d="M100 236c-60-14-92-70-92-124a92 92 0 0 1 184 0c0 54-32 110-92 124z" fill="#ff4f6d"/><ellipse cx="66" cy="78" rx="16" ry="28" fill="#fff" opacity=".5" transform="rotate(24 66 78)"/><path d="m100 232-16 24h32z" fill="#d92f50"/><path d="M100 256c-30 60 26 110-6 190" stroke="#fff" stroke-width="5" fill="none"/>')
    bits = "".join(f'<path class="bit" style="--in:5.75s; --a:{a}deg" d="M100 112l26-12 4 24-20 10z" fill="{c}"/>' for a, c in zip(range(0, 360, 36), ["#ff4f6d", "#d92f50"] * 5))
    two = cam(shelf_at(905) + stand(v(720, 900), 905, v(.92, .8), cactus() + tag(9)) + go(at(1910, 40, 1.15, act("off", "--in:5.75s", balloon) + bits), 4.5, x=v(-720, -610), y=v(110, 150), long=1.25, ease="cubic-bezier(.3,.2,.7,1)"), *world) + snd(5.75, "snap")
    # three: the cat has a go
    paw = '<path class="paw" style="--in:7.5s" d="M270 330C330 340 380 320 430 280"/>'
    three = cam(shelf_at(905) + act("wobble", "--in:7.75s", stand(1010, 905, .8, snake() + tag(16))) + act("leap", "--in:6.5s; --land:7.25s", at(v(560, 660), 462, 1, CAT + paw)), world[0], (560, -600, 1120, 1991)) + snd(7.25, "thud")
    # four: this one doesn't stop
    four = cam(shelf_at(905) + go(stand(v(720, 900), 905, v(.92, .8), monstera(8.5) + tag(24)), 9.75, z=3.4, long=1.5, at=v("1042px 380px", "1180px 420px"), ease="cubic-bezier(.6,0,.3,1)", sfx="riser:in:1"), *world)
    # the last card: the whole shelf
    if TALL:
        shelf = "".join(shelf_at(y) for y in (1290, 1810)) + "".join(act("hop", f"--in:{12 + i * .25}s", stand(x, y, .5, RANGE[i][1]() + tag(RANGE[i][3]))) for i, (x, y) in enumerate(((20, 1290), (365, 1290), (710, 1290), (170, 1810), (560, 1810))))
        last = f'<svg class="cam" viewBox="0 0 1080 1920">{shelf}</svg>'
    else:
        shelf = "".join(shelf_at(y) for y in (500, 930)) + "".join(act("hop", f"--in:{12 + i * .25}s", stand(x, y, .42, RANGE[i][1]() + tag(RANGE[i][3]))) for i, (x, y) in enumerate(((1090, 500), (1410, 500), (985, 930), (1240, 930), (1515, 930))))
        last = f'<svg class="cam" viewBox="0 0 1920 1080"><svg x="1080" y="-100" width="1200" height="1300" viewBox="1080 -100 1200 1300">{shelf}</svg></svg>'
    return (symbols(SPRIG) + brand("Sprig", 11)
            + "\n  <!-- 0:00 everything on sale, with its price, in the first frame -->\n" + pic(0, 3, every, "#fff", extra="--to:1.04") + hook("plants that forgive you", 2.25, (84, 172), (60, 290)).replace("cap hook", "cap hook small")
            + "\n  <!-- 0:02 one at a time, full frame, and something happens to each -->\n" + pic(2.5, 4.5, one, RANGE[0][2], "slide") + pic(4.5, 6.5, two, RANGE[2][2], "slide") + pic(6.5, 8.5, three, RANGE[3][2], "slide") + pic(8.5, 11.5, four, RANGE[4][2], "slide", "--mv:none")
            + deal(11, 15, last, "#fbe3c8", "Sprig", "From $9,<br>pot included.", "Shop the five", 13.5, btn="#2f7d4f") + "".join(snd(12 + i * .5, "pop") for i in range(3)))


RANGE_CSS = """
  .cell2 { position: absolute; overflow: hidden; }
  .hop { animation: adHop .5s cubic-bezier(.3,0,.4,1) var(--in) both; } @keyframes adHop { 0%, 100% { translate: 0 0; } 40% { translate: 0 -46px; } }
  .sway { transform-origin: 440px 626px; animation: adSway 1.5s ease-out var(--in) both; } @keyframes adSway { from { transform: rotate(16deg); } 30% { transform: rotate(-10deg); } 60% { transform: rotate(6deg); } to { transform: none; } }
  /* the next one slides in from the right over the last */
  .pic.slide { animation: ytOn .01s linear var(--in) both, adSlide .5s cubic-bezier(.76,0,.18,1) var(--in) both, ytOff .01s linear calc(var(--out) + .5s) forwards; }
  @keyframes adSlide { from { clip-path: inset(0 0 0 100%); } to { clip-path: inset(0); } }
  .bit { transform-origin: 100px 112px; animation: ytOn .01s linear var(--in) both, ytBit .7s cubic-bezier(.1,.8,.4,1) var(--in) both; }
  @keyframes ytBit { from { transform: rotate(var(--a)) translate(0, 0) scale(1.2); opacity: 1; } 60% { opacity: 1; } to { transform: rotate(var(--a)) translate(150px, 0) scale(.6); opacity: 0; } }
  .leap { animation: adLeap calc(var(--land) - var(--in)) cubic-bezier(.4,0,.8,1) var(--in) both; } @keyframes adLeap { from { translate: -1100px 0; } 40% { translate: -500px -420px; } to { translate: 0 0; } }
  .paw { fill: none; stroke: #2a2430; stroke-width: 44; stroke-linecap: round; transform-origin: 270px 330px; animation: ytPaw 1s ease-in-out var(--in) both; } @keyframes ytPaw { 0%, 100% { transform: rotate(60deg) scale(.4); } 25%, 60% { transform: none; } }
  .wobble { transform-origin: 1290px 905px; animation: ytWobble 1.6s ease-out var(--in) both; } @keyframes ytWobble { 0%, 100% { transform: none; } 14% { transform: rotate(13deg); } 32% { transform: rotate(-9deg); } 50% { transform: rotate(6deg); } 68% { transform: rotate(-3deg); } 84% { transform: rotate(1.5deg); } }
"""

# ---------------------------------------------------------------- ad-versus: 25 seconds, yours against the old way
BOLT = '<circle cx="50" cy="50" r="48" fill="#ffd23f"/><path d="M58 12L26 56h20l-6 32 34-46H53z" fill="#17181d"/>'
SKY, GREENS, ORANGES = "#cdeee2", ["#7fd0b6", "#63bda1", "#98dcc6"], ["#f7b27a", "#f19c63", "#ffc795"]


def coins(x, base, n, start, step, color="#ffc531", edge="#c98a00"):
    return "".join(f'<g class="coin" style="--in:{start + i * step:.4f}s"><rect x="{x - 130}" y="{base - (i + 1) * 46}" width="260" height="42" rx="21" fill="{color}" stroke="{edge}" stroke-width="6"/>'
                   f'<path d="M{x - 80} {base - (i + 1) * 46 + 21}h160" stroke="{edge}" stroke-width="6" stroke-dasharray="4 20" stroke-linecap="round"/></g>' for i in range(n))


def half(second, sky, inner):
    return f'<div class="half{" two" if second else ""}" style="background:{sky}">{inner}</div>'


def versus_ad():
    line, road = "linear", lambda w, y, dash: f'<rect y="{y}" width="{w}" height="700" fill="#4b5063"/><rect y="{y}" width="{w}" height="14" fill="#e9edf2"/><path d="M0 {y + dash}h{w}" stroke="#fff" stroke-width="9" stroke-dasharray="80 70"/>'  # noqa: E731
    # the two of them, before the start
    big, small = v((130, 318, 1.16), (170, 400, 1.15)), v((1110, 599, 1.16), (170, 1390, 1.16))
    duel = (f'<div class="duel a"><svg class="cam" viewBox="0 0 {v(1920, 1080)} {v(1080, 1920)}">{act("from", "--in:0s; --for:.5s; --x:-120px", at(*big, bike(.7)))}</svg></div>'
            f'<div class="duel b"><svg class="cam" viewBox="0 0 {v(1920, 1080)} {v(1080, 1920)}">{act("from", "--in:0s; --for:.5s; --x:120px", f"<g transform={chr(34)}translate({small[0] + 640 * small[2]} {small[1]}) scale(-{small[2]} {small[2]}){chr(34)}>{car(.7)}</g>")}</svg></div><div class="slash"></div><div class="vs grow" style="--in:.5s" data-sfx="thud">vs</div>')
    # round one, both at once: one of them moves
    lane = ((0, 0, 1920, 540), (390, -136, 760, 676))
    flag = '<g transform="translate(4880 0)"><path d="M0 440V180" stroke="#17181d" stroke-width="16" stroke-linecap="round"/><g transform="translate(0 122)"><path d="M8 66h190v130H8z" fill="#fff"/><path d="M8 66h48v44H8zM104 66h48v44h-48zM56 110h48v43H56zM152 110h46v43h-46zM8 153h48v43H8zM104 153h48v43h-48z" fill="#17181d"/></g></g>'
    fast = go(skyline(7400, 430, GREENS, 3, low=100, high=230) + "".join(tree(300 + i * 620, 436, .8 + (i % 3) * .14) for i in range(12)) + road(7400, 430, 66) + flag, 3.75, x=-4000, long=4.25, ease=line)
    jam = go(skyline(5200, 430, ORANGES, 8, lit="#fff3d6", low=120, high=300) + road(5200, 430, 90) + "".join(at(3640 + i * 560, 254, .828, car(0, c, False, True)) for i, c in enumerate(("#3f6fd8", "#ffffff", "#2fb58a", "#ffc531"))), 3.75, x=-2560, long=1.75, ease="cubic-bezier(.3,.3,.4,1)")
    puffs = "".join(f'<circle class="puff" cx="500" cy="490" r="24" fill="#8a8f9f" style="--in:{6 + i * .5}s"/>' for i in range(6))
    race = half(0, SKY, cam(fast + act("bob", "", at(v(440, 520), 23, .82, bike(.5))), *lane)) + half(1, "#ffe0bd", cam(jam + act("nod", "--in:5.5s", at(500, 254, .828, car(0))) + puffs, *lane))
    # round two, side by side: the one it loses
    wet = cam(at(120, 20, 1, f'<g transform="scale(2.4 1.5)">{CLOUD.format(c="#3d4a70")}</g>') + act("shiver", "", at(190, 330, 1.2, person(True, True))) + rain(1200, 1080, 60, 4), (0, 0, 960, 1080), (-60, -60, 1080, 960))
    mug = '<g transform="translate(590 780)"><path d="M150 40c70-10 70 110 0 100" fill="none" stroke="#fff" stroke-width="24"/><rect width="160" height="180" rx="22" fill="#fff"/><path class="steam" d="M50-24q-30-40 0-76M104-24q30-40 0-76" stroke="#fff" stroke-width="13" stroke-linecap="round" fill="none"/></g>'
    wiper = lambda x: f'<g class="wipe" style="transform-origin:{x}px 860px"><path d="M{x} 860L{x - 110} 330" stroke="#17181d" stroke-width="20" stroke-linecap="round"/></g>'  # noqa: E731
    dry = cam('<clipPath id="pane"><rect x="86" y="86" width="820" height="790" rx="110"/></clipPath><g clip-path="url(#pane)"><rect width="960" height="1080" fill="#ffd9a8"/>' + at(170, 130, 1.2, person(False, False)) + rain(980, 800, 34, 9, "#ffffff") + wiper(340) + wiper(740)
              + '</g><rect x="73" y="73" width="846" height="816" rx="120" fill="none" stroke="#a52617" stroke-width="26"/><path d="M-300 860h1600v900H-300z" fill="#2a2430"/>' + mug, (0, 0, 960, 1080), (-60, 60, 1080, 960))
    weather = f'<div class="view" style="background:#5b6b95">{wet}</div><div class="view two" style="background:#e8432e">{dry}</div>'
    # round three: what each one costs, in one kind of coin. Set the two numbers from your own
    a, b, few, many = *v((560, 1330), (470, 1010)), 3, 22
    ride = lambda x, n, inner: act("lift", f"--in:13.5s; --n:{n}; --for:{n * .125:.3f}s", inner)  # noqa: E731
    money = '<rect y="930" x="-3000" width="8000" height="3000" fill="#1f8a80"/>' + coins(a, 930, few, 13.5, .125) + coins(b, 930, many, 13.5, .125) + ride(a, few, at(a - 150, 634, .536, bike(0))) + ride(b, many, at(b - 165, 778, .516, car(0)))
    money = cam(go(money, 14, y=70, z=.66, at="960px 950px", long=2.25, ease="cubic-bezier(.4,0,.4,1)") if not TALL else money, (0, 0, 1920, 1080), (200, -700, 1080, 1920))
    # the winner
    street = skyline(5200, 860, GREENS, 5, low=200, high=520) + "".join(tree(200 + i * 760, 872, 1.7) for i in range(7)) + '<rect y="860" width="5200" height="1300" fill="#4b5063"/><rect y="860" width="5200" height="20" fill="#e9edf2"/><path d="M0 990h5200" stroke="#fff" stroke-width="14" stroke-dasharray="130 110"/>'
    win = cam(at(1300, v(90, -330), 2.6, SUN) + go(street, 18, x=-2600, long=4, ease=line) + go(at(-640, 270, 1.25, act("wheelie", "--in:18.5s; --land:20s", bike(.45))), 18, x=1280, long=.75, ease="cubic-bezier(.2,.7,.3,1)"), (0, 0, 1920, 1080), (450, -620, 1080, 1920))
    pips = lambda wins: "".join(f'<i>{f"<b class={chr(34)}grow{chr(34)} style={chr(34)}--in:{t}s{chr(34)} data-sfx={chr(34)}ding{chr(34)}></b>" if t else ""}</i>' for t in wins)  # noqa: E731
    rounds = "".join(f'<em style="--in:{a}s; --out:{b}s">{name}</em>' for name, a, b in (("Rush hour", 3.75, 9), ("Rain", 9, 13), ("Cost", 13, 18)))
    score = (f'  <div class="score" data-lint="off" style="--in:3.75s; --out:18s"><svg viewBox="0 0 560 560">{bike(0)}</svg><span>{pips((8, 17, 0))}</span><div>{rounds}</div><span class="r">{pips((12, 0, 0))}</span><svg viewBox="0 0 640 300" style="width:122px">{car(0)}</svg></div>\n')
    last = cam('<rect x="-2000" y="900" width="6000" height="1600" fill="#63bda1"/><rect x="-2000" y="900" width="6000" height="20" fill="#e6fff5"/>' + act("from", "--in:21.25s; --for:.75s; --x:-1500px", at(*v((1060, 118), (630, 118)), 1.45, bike(.6))), (0, 0, 1920, 1080), (540, -680, 990, 1760))
    party = f'  <div class="party" data-lint="off">{confetti(20, 46, 2, *v((1920, 1080), (1080, 1920)))}{snd(20, "chime")}</div>\n'
    return (symbols(BOLT) + brand("Zip", 21)
            + "\n  <!-- 0:00 the two of them, face to face -->\n" + pic(0, 3.5, duel, "#8fdcc4", extra="--to:1.05") + hook("3 miles, 5 pm", 3.25, (84, 172), (60, 290))
            + "\n  <!-- 0:03 round one, both at once -->\n" + pic(3.5, 9, race, "#4b5063", "up", "--to:1.03") + "\n  <!-- 0:09 round two, the one it loses -->\n" + pic(9, 13, weather, "#5b6b95", "up", "--to:1.04")
            + "\n  <!-- 0:13 round three: the stack is the number -->\n" + pic(13, 18, money, "#bfe6df", "up", "--to:1.02") + "\n  <!-- the score, over all three -->\n" + score
            + "\n  <!-- 0:18 the winner gets the whole frame -->\n" + pic(18, 21.5, win, SKY, "up", "--to:1.04") + party
            + deal(21, 25, last, "#8fdcc4", "Zip", "Beat the<br>5 pm jam.", "Book a test ride", 23.5))


VERSUS_CSS = """
  .duel { position: absolute; inset: 0; background: #8fdcc4; } .duel.b { background: #ff9d6b; clip-path: polygon(56% 0, 100% 0, 100% 100%, 44% 100%); } .tall .duel.b { clip-path: polygon(0 64%, 100% 56%, 100% 100%, 0 100%); }
  .slash { position: absolute; inset: 0; background: #fff; clip-path: polygon(55.5% 0, 56.5% 0, 44.5% 100%, 43.5% 100%); } .tall .slash { clip-path: polygon(0 63.6%, 100% 55.6%, 100% 56.4%, 0 64.4%); }
  .vs { position: absolute; left: 50%; top: 50%; width: 210px; height: 210px; margin: -105px; border-radius: 50%; background: #17181d; color: #fff; display: grid; place-items: center; font: 900 104px/1 "Archivo", sans-serif; padding-bottom: 14px; } .tall .vs { top: 60%; }
  .half, .view { position: absolute; overflow: hidden; } .half { left: 0; right: 0; top: 0; height: 50%; } .half.two { top: 50%; box-shadow: inset 0 14px 0 #fff; } .half.two::after, .view.two::after { content: ''; position: absolute; left: 0; top: 0; background: #fff; width: 100%; height: 14px; }
  .view { left: 0; top: 0; width: 50%; height: 100%; } .view.two { left: 50%; } .view.two::after { width: 14px; height: 100%; } .tall .view { width: 100%; height: 50%; } .tall .view.two { left: 0; top: 50%; } .tall .view.two::after { width: 100%; height: 14px; }
  .nod { transform-origin: 760px 500px; animation: ytNod .7s ease-out var(--in) both; } @keyframes ytNod { 30% { transform: rotate(1.6deg) translateX(10px); } }
  .puff { transform-origin: 500px 490px; animation: ytPuff 1.1s ease-out var(--in) both; } @keyframes ytPuff { from { opacity: 0; transform: scale(.2); } 25% { opacity: .75; } to { opacity: 0; transform: translate(-150px, -90px) scale(2); } }
  .wet { animation: ytWet var(--every) linear var(--t) infinite; } @keyframes ytWet { to { transform: translate(-60px, var(--h)); } }
  .drip { animation: ytDrip var(--every) ease-in var(--t) infinite; } @keyframes ytDrip { from { transform: translateY(0); opacity: 1; } 80% { opacity: 1; } to { transform: translateY(150px); opacity: 0; } }
  .shiver { animation: ytShiver .16s linear infinite alternate; } @keyframes ytShiver { from { translate: -3px 0; } to { translate: 3px 0; } }
  .wipe { animation: ytWiper 1s ease-in-out infinite alternate; } @keyframes ytWiper { from { transform: rotate(-26deg); } to { transform: rotate(58deg); } }
  .steam { animation: ytSteam 1.5s ease-in-out infinite; } @keyframes ytSteam { 0%, 100% { opacity: 0; transform: translateY(14px); } 50% { opacity: .9; transform: translateY(-10px); } }
  .coin { animation: ytCoin .14s ease-out var(--in) both; } @keyframes ytCoin { from { opacity: 0; transform: translateY(-46px); } to { opacity: 1; transform: none; } }
  .lift { animation: ytLift var(--for) linear var(--in) both; } @keyframes ytLift { to { translate: 0 calc(var(--n) * -46px); } }
  .wheelie { transform-origin: 126px 540px; animation: ytWheelie calc(var(--land) - var(--in)) cubic-bezier(.4,0,.6,1) var(--in) both; } @keyframes ytWheelie { 0%, 100% { transform: none; } 45%, 65% { transform: rotate(-34deg); } }
  .conf { position: absolute; top: -40px; width: 20px; height: 34px; border-radius: 4px; animation: ytConf 2.4s cubic-bezier(.3,.2,.7,1) calc(var(--in) + var(--wait)) both; } @keyframes ytConf { from { visibility: visible; transform: none; } to { visibility: hidden; transform: translate(var(--x), 1.15 * var(--fall, 1080px)) rotate(var(--turn)); } }
  .party { position: absolute; inset: 0; z-index: 3; animation: ytOff .01s linear 21.5s forwards; } .tall .party { --fall: 1920px; }
  /* who's ahead, a dot for each round won, and what this round is about */
  .score { position: absolute; z-index: 5; right: 64px; top: 48px; width: 1010px; height: 116px; border-radius: 58px; padding: 0 30px; background: #fff; box-shadow: 0 12px 34px rgba(10,10,20,.25); display: flex; align-items: center; gap: 24px; animation: ytOn .01s linear var(--in) both, ytSet .42s var(--e-spring) var(--in) both, ytOff .01s linear var(--out) forwards; }
  /* (in the tall one it sits on the line between the two, then goes up out of the way of the coins) */
  .tall .score { left: 60px; right: auto; top: 902px; width: 960px; animation: ytOn .01s linear var(--in) both, ytSet .42s var(--e-spring) var(--in) both, adScoreUp .01s linear 13s forwards, ytOff .01s linear var(--out) forwards; } @keyframes adScoreUp { to { top: 268px; } }
  .score > svg { width: 98px; flex: none; } .score span { display: flex; gap: 12px; } .score span i { width: 42px; height: 42px; border-radius: 50%; background: #e2e5eb; } .score span b { display: block; width: 42px; height: 42px; border-radius: 50%; background: #2fb58a; } .score span.r b { background: #ff7a45; }
  .score > div { position: relative; flex: 1; height: 100%; } .score em { position: absolute; inset: 0; display: grid; place-items: center; font: 800 46px/1.2 "Inter", sans-serif; color: #17181d; animation: ytOn .01s linear var(--in) both, ytOff .01s linear var(--out) forwards; }
"""

# ---------------------------------------------------------------- ad-results: 25 seconds, day 1 to day 30
PAWS = '<circle cx="50" cy="50" r="48" fill="#ff5d5d"/><g fill="#fff"><path d="M50 50c16 0 28 14 26 26-3 12-16 7-26 7s-23 5-26-7c-2-12 10-26 26-26z"/><ellipse cx="25" cy="46" rx="8" ry="11" transform="rotate(-24 25 46)"/><ellipse cx="42" cy="30" rx="8" ry="12"/><ellipse cx="60" cy="30" rx="8" ry="12"/><ellipse cx="76" cy="46" rx="8" ry="11" transform="rotate(24 76 46)"/></g>'


def pad(w):
    return round(w * .05, 1)


def sheet(x, y, w, h, inner, turn=0, box=(600, 700), cls="", style="", over=""):
    return (f'<div class="page2{" " + cls if cls else ""}" style="left:{x}px; top:{y}px; width:{w}px; height:{h}px; --p:{pad(w)}px; --r:{turn}deg{"; " + style if style else ""}">'
            f'<svg viewBox="0 0 {box[0]} {box[1]}">{inner}</svg>{over}</div>')


def pencil(paths, start, step, w, h, box=(600, 700)):
    """A pencil whose point follows each stroke while it's drawn, in a sheet w by h."""
    w, h = w - 2 * pad(w), h - 2 * pad(w)
    k = min(w / box[0], h / box[1])
    pens = "".join(f'<div class="pen{" last" if i == len(paths) - 1 else ""}" style="offset-path:path({chr(39)}{d}{chr(39)}); --in:{start + i * step:.3f}s; --for:{step}s">{PEN}</div>' for i, d in enumerate(paths))
    return f'<div class="track" style="left:{(w - box[0] * k) / 2:.1f}px; top:{(h - box[1] * k) / 2:.1f}px; scale:{k:.4f}">{pens}</div>'


def tablet(x, y, w, day, lesson, turn=4):
    """The product at work: today's lesson, and how far along it is."""
    dots = "".join(f'<circle cx="{52 + i % 10 * 41}" cy="{526 + i // 10 * 34}" r="11" fill="{"#ff5d5d" if i < day else "#e3dccf"}"/>' for i in range(30))
    return (f'<svg class="tab" style="left:{x}px; top:{y}px; width:{w}px; height:{w * 1.36:.0f}px; rotate:{turn}deg" viewBox="0 0 480 653"><rect width="480" height="653" rx="44" fill="#2a2430"/><rect x="24" y="24" width="432" height="605" rx="24" fill="#fff9ee"/>{use(44, 42, 74, 74, "logo")}'
            f'<g transform="translate(120 116) scale(.4 .5)">{lesson}</g>{dots}</svg>')


def days(changes, start, end):
    pages = "".join(f'<b class="tear" style="--in:{t}s; --z:{40 - i}">{d}</b>' if i + 1 < len(changes) else f'<b>{d}</b>' for i, (d, t) in enumerate(changes))
    return f'  <div class="daycal" data-lint="off" style="--in:{start}s; --out:{end}s"><i></i>{pages}</div>\n'


def results_ad():
    desk = '<div class="desk"></div>'
    first = lambda d, i: f'<path d="{d}" fill="none" stroke="#ff5d5d" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>'  # noqa: E731
    lesson = lambda n: "".join(first(d, i) for i, d in enumerate(LINES[:n]))  # noqa: E731
    paper, screen = v((560, 60, 800, 933), (110, 730, 800, 933)), v((1430, 240, 410), (590, 160, 370))
    one = desk + tablet(*screen, 1, first(HEAD_LINE, 0)) + sheet(*paper, crude(3.25, .25), -2, over=pencil(CRUDE, 3.25, .25, paper[2], paper[3])) + snd(3.25, "pencil:in:2.5")
    ten = desk + tablet(*screen, 10, lesson(3)) + sheet(*paper, lines(7.25, .375), 2, over=pencil(LINES, 7.25, .375, paper[2], paper[3])) + snd(7.25, "pencil:in:2.4")
    cols, w, h = v((10, 158, 318), (5, 196, 224))
    small = "".join(sheet(*v((312 + d % cols * w, 70 + d // cols * h, 142, 250), (66 + d % cols * w, 570 + d // cols * h, 164, 206)), crude(None, width=18) if d < 6 else lines(None, width=20 if d < 14 else 12) if d < 19 else tabby(), (-1) ** d * (1 + d * 7 % 3), cls="set", style=f"--in:{11 + d // 2 * .125:.3f}s", over="<em></em>") for d in range(30))
    wall = small + "".join(snd(11 + i * .5, "tick" if i % 2 else "paper") for i in range(4))
    arm = lambda x, y, t: f'<svg class="art2 swipe" style="--in:{t}s; left:{x}px; top:{y}px; width:900px; height:400px" viewBox="0 0 900 400"><path d="M900 160H260" stroke="#f59b3f" stroke-width="150" stroke-linecap="round"/><path d="M640 92v136M500 88v144" stroke="#c4621a" stroke-width="26" stroke-linecap="round"/><circle cx="250" cy="160" r="84" fill="#fff3e0"/><path d="M182 130h40M172 162h44M184 194h40" stroke="#e6cfae" stroke-width="10" stroke-linecap="round"/></svg>'  # noqa: E731
    final = v((500, 30, 900, 1050), (80, 700, 860, 1003))
    print_at = (final[0] + final[2] - 190, final[1] + 90)
    stamp = f'<svg class="art2 grow" style="--in:19.75s; --for:.3s; left:{print_at[0]}px; top:{print_at[1]}px; width:150px; height:150px; transform-origin:50% 50%" viewBox="0 0 100 100">{use(0, 0, 100, 100, "logo")}</svg>' + snd(19.75, "tap")
    last_day = desk + tablet(*screen, 30, lesson(7)) + sheet(*final, lines(14.75, .25) + tabby(16.5), -1.5) + snd(14.75, "pencil:in:1.75") + "".join(snd(16.5 + i * .5, "pop") for i in range(5)) + stamp + arm(print_at[0] - 95, print_at[1] - 90, 19)
    room = lambda y: f'<div class="wallpaper2"></div><div class="floor" style="top:{y}px"></div>'  # noqa: E731
    cat = lambda x, y, w, look: f'<svg class="art2" style="left:{x}px; top:{y}px; width:{w}px; height:{w * 7 / 6:.0f}px" viewBox="0 0 600 700">{tabby(None, look)}</svg>'  # noqa: E731
    hello = room(v(900, 1500)) + tablet(*v((330, 400, 390), (90, 1130, 330)), 1, first(HEAD_LINE, 0), -4) + sheet(*v((820, 60, 640, 747), (150, 430, 580, 677)), crude(), -3, over="<em></em>") + cat(*v((1300, 330, 560), (480, 1020, 560)), -15)
    hearts = "".join(f'<div class="love2" style="left:{x}px; top:{y}px; --in:{t}s" data-sfx="pop"><svg viewBox="0 0 100 90"><path fill="#ff4f6d" d="M50 88C10 58 4 40 4 26a23 23 0 0 1 46-6 23 23 0 0 1 46 6c0 14-6 32-46 62z"/></svg></div>' for x, y, t in v(((1420, 420, 22), (1520, 330, 22.25), (1450, 230, 22.5)), ((360, 1000, 22), (440, 900, 22.25), (350, 830, 22.5))))
    last = room(v(930, 1660)) + sheet(*v((1080, 120, 420, 490), (90, 830, 420, 490)), tabby(), -2, over="<em></em>") + cat(*v((1400, 440, 460), (470, 1090, 520)), -15) + hearts
    count = [(1, 7), (10, 10.5)] + [(12 + i * 3, 11 + i * .5) for i in range(5)] + [(27, 14.5)] + [(30, 99)]
    return (symbols(PAWS) + brand("Sketchy", 21)
            + "\n  <!-- 0:00 the first try, and what it's of -->\n" + pic(0, 3, hello, "#cfe0f5", extra="--to:1.06; --at:60% 50%") + hook("day 1", 2.75, (84, 172), (60, 290))
            + "\n  <!-- 0:03 day 1 and day 10, each drawn as you watch, the lesson beside it -->\n" + pic(3, 7, one, "#b98a5e", "up", "--to:1.06; --at:55% 45%") + pic(7, 10.5, ten, "#b98a5e", "up", "--to:1.05; --at:50% 40%")
            + "\n  <!-- 0:10 every day of it -->\n" + pic(10.5, 14.5, f'<div class="wallpaper2"></div>{wall}', "#cfe0f5", "up", "--mv:ytPull; --to:1.7; --at:20% 20%")
            + "\n  <!-- 0:14 day 30 -->\n" + pic(14.5, 21.5, last_day, "#b98a5e", "up", "--to:1.05; --at:50% 40%")
            + "\n  <!-- the day, all the way through -->\n" + days(count, 3.25, 20.75)
            + deal(21, 25, last, "#cfe0f5", "Sketchy", "Draw your cat<br>in 30 days.", "Start day 1", 23.5))


RESULTS_CSS = """
  .art2 { position: absolute; overflow: visible; }
  .desk { position: absolute; inset: -60px; background: repeating-linear-gradient(0deg, transparent 0 176px, rgba(60,30,10,.18) 176px 182px), linear-gradient(90deg, #c4946a, #b27f54); }
  .tab { position: absolute; filter: drop-shadow(0 22px 26px rgba(40,24,10,.38)); }
  .page2 { position: absolute; background: #fffdf6; rotate: var(--r, 0deg); box-shadow: 0 16px 36px rgba(40,24,10,.28); padding: var(--p); border-radius: 6px; } .page2 > svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .page2 em { position: absolute; left: 50%; top: -6px; width: 26px; height: 26px; margin-left: -13px; border-radius: 50%; background: var(--accent); box-shadow: 0 6px 8px rgba(0,0,0,.25); }
  .track { position: absolute; width: 600px; height: 700px; margin: var(--p); transform-origin: 0 0; } .pen { position: absolute; left: 0; top: 0; width: 230px; height: 230px; offset-rotate: 0deg; offset-anchor: 1% 98%; filter: drop-shadow(-16px 18px 10px rgba(40,24,10,.3)); visibility: hidden; animation: ytPen var(--for) ease-in-out var(--in) both, ytPenOn var(--for) linear var(--in); }
  .pen.last { animation: ytPen var(--for) ease-in-out var(--in) both, ytOn .01s linear var(--in) forwards, ytPenOff .4s ease-in calc(var(--in) + var(--for)) forwards; }
  .pen svg { width: 100%; height: 100%; } @keyframes ytPen { from { offset-distance: 0%; } to { offset-distance: 100%; } } @keyframes ytPenOn { from, to { visibility: visible; } } @keyframes ytPenOff { to { translate: 1200px 300px; } }
  .wash { animation: ytWash .6s cubic-bezier(.4,0,.2,1) var(--in) both; } @keyframes ytWash { from { clip-path: polygon(0 0, 0 0, -30% 100%, -30% 100%); } to { clip-path: polygon(0 0, 140% 0, 110% 100%, -30% 100%); } }
  .wallpaper2 { position: absolute; inset: -60px; background: radial-gradient(circle 12px, rgba(255,255,255,.6) 98%, transparent) 0 0/120px 120px, #cfe0f5; } .floor { position: absolute; left: -60px; right: -60px; height: 900px; background: #c4946a; box-shadow: inset 0 22px 0 #fff; }
  .swipe { animation: ytSwipe 1.25s ease-in-out var(--in) both; } @keyframes ytSwipe { from { translate: 700px -60px; } 40% { translate: 120px 0; } 55% { translate: -70px 30px; } to { translate: 800px -60px; } }
  .love2 { position: absolute; width: 96px; animation: ytLove 1.5s ease-out var(--in) both; } @keyframes ytLove { from { opacity: 0; transform: translateY(60px) scale(.3); } 25% { opacity: 1; transform: scale(1.15); } to { opacity: 1; transform: translateY(-50px); } }
  /* the day, big enough to read on a phone: a page tears off at each --in */
  .daycal { position: absolute; z-index: 5; left: 64px; top: 170px; width: 240px; height: 262px; animation: ytOn .01s linear var(--in) both, ytSet .42s var(--e-spring) var(--in) both, ytOff .01s linear var(--out) forwards; } .tall .daycal { left: 60px; top: 280px; }
  .daycal b { position: absolute; inset: 0; z-index: var(--z, 0); display: grid; place-items: center; padding-top: 46px; border-radius: 28px; background: #fff; color: #17181d; font: 800 148px/1 "Archivo", sans-serif; box-shadow: 0 12px 30px rgba(20,20,40,.25); }
  .daycal i { position: absolute; z-index: 50; left: 0; right: 0; top: 0; height: 58px; border-radius: 28px 28px 0 0; background: var(--accent); }
  .tear { transform-origin: 50% 0; animation: ytTear .4s cubic-bezier(.4,0,.8,.6) var(--in) forwards; } @keyframes ytTear { 99% { visibility: visible; } to { transform: rotate(24deg) translate(120px, 700px); opacity: 0; visibility: hidden; } }
"""

# ---------------------------------------------------------------- ad-delivery: 25 seconds, one parcel, all the way
OWL = '<circle cx="50" cy="50" r="48" fill="#17203f"/><path d="M20 20l22 14h16l22-14-6 30H26z" fill="#ff5d3f"/><circle cx="33" cy="50" r="18" fill="#fff"/><circle cx="67" cy="50" r="18" fill="#fff"/><circle cx="33" cy="50" r="8" fill="#17203f"/><circle cx="67" cy="50" r="8" fill="#17203f"/><path d="M43 62h14l-7 14z" fill="#ffc531"/>'


def delivery_ad():
    base = (0, 0, 1920, 1080)
    slow = "cubic-bezier(.45,0,.8,.8)"
    porch = ((-160, 0, 1920, 1080), (485, -460, 950, 1689))
    door = cam(house() + act("drop", "--in:0s; --land:.5s; --from:-420px", at(800, 730, 1.6, parcel(0, 0)), "thud:land"), *porch)
    # 1: off the shelf and onto the belt, the camera going with it
    belt = '<rect x="-200" y="880" width="4600" height="70" rx="35" fill="#2b3350"/><path d="M-200 915h4600" stroke="#5a648a" stroke-width="16" stroke-dasharray="60 60"/><rect x="-200" y="950" width="4600" height="900" fill="#1b2140"/>'
    others = "".join(f'<rect x="{x}" y="{880 - h}" width="{h * 1.2:.0f}" height="{h}" rx="6" fill="{c}"/>' for x, h, c in ((300, 110, "#5f82a8"), (560, 140, "#8b6a9e"), (1750, 120, "#5f82a8"), (2400, 150, "#b97f48"), (2750, 110, "#8b6a9e"), (3100, 140, "#5f82a8")))
    grab = at(900, -900, 1, '<rect x="104" y="-900" width="32" height="1980" fill="#c9ced8"/><path d="M10 1240v-120q0-50 50-50h120q50 0 50 50v120" fill="none" stroke="#ffc531" stroke-width="30" stroke-linecap="round"/>')
    claw = act("from", "--in:3.25s; --for:.5s; --y:-1100px", go(go(grab, 4, y=374, long=.5), 4.75, y=-1300, long=.75))
    ride = go(go(at(914, 318, 1.06, parcel(0, 0)), 4, y=374, long=.5, sfx="cloth"), 4.75, x=2250, long=2, ease=slow)
    depot = cam(go(shelves(4400) + belt + others + ride + claw, 4.75, x=-2150, long=2, ease=slow), base, (560, -560, 960, 1707)) + snd(3.75, "click") + snd(4.5, "thud")
    # 2: the van, cut open so we never lose it
    night = at(0, -1000, 1, stars(1920, 1560, 170, 3)) + at(1130, v(110, -180), 1.9, MOON)
    back = go(skyline(4200, 860, ["#232c5e", "#2a3570", "#1d2550"], 21, "#ffd77a", 220, 560), 6.5, x=-700, long=4, ease="linear")
    lamps = "".join(f'<path d="M{x} 890V560h90" stroke="#0f1433" stroke-width="14" fill="none"/><circle cx="{x + 90}" cy="566" r="16" fill="#ffe9b0"/><path d="M{x + 90} 570l-120 320h240z" fill="#ffe9b0" opacity=".12"/>' for x in range(300, 6300, 700))
    front = go(skyline(6400, 880, ["#151b41", "#1a2150"], 6, "#ffb84d", 90, 260) + lamps, 6.5, x=-2700, long=4, ease="linear")
    road = lambda c, d: f'<rect y="880" x="-100" width="2600" height="1300" fill="{c}"/><path class="run" d="M-200 1000h2800" stroke="{d}" stroke-width="12" stroke-dasharray="130 110"/>'  # noqa: E731
    drive = cam(night + back + front + road("#0f1433", "#ffd77a") + go(act("bob", "", at(*v((420, 460, 1.178), (490, 526, 1.03)), van() + act("jolt", "", parcel(268, 130, .92)))), 6.5, x=60, long=4, ease="ease-in-out"), base, (430, -760, 1080, 1920))
    # 3: over the map, from above
    land = ('<path d="M-300 2600V420c120-90 260-60 330 20s200 20 250 120-30 180 60 260 40 260-40 480z" fill="#2f7d6b"/><path d="M1300 2600c-60-160 40-1540 20-1660s60-210 180-230 150-130 290-130 220-160 420-160v2180z" fill="#2f7d6b"/><path d="M820 250c40-70 150-70 190-10s-30 120-100 110-120-40-90-100z" fill="#2f7d6b"/>'
            '<path d="M-300 2600V560c100-50 200-30 250 60s160 60 190 150-40 200 20 530z M1480 2600c-40-160 30-1550 10-1640s110-160 220-170 170-110 490-120v1930z" fill="#3b917c"/>')
    dots = "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#ffd77a"/><circle cx="{x}" cy="{y}" r="{r * 2.6:.0f}" fill="#ffd77a" opacity=".22"/>' for x, y, r in ((130, 760, 16), (40, 640, 8), (200, 930, 8), (1660, 520, 16), (1560, 700, 9), (1830, 620, 9), (1760, 860, 8), (905, 290, 7)))
    arc = "M130 760C480 220 1160 80 1660 520"
    turned = v("", "translate(895 500) rotate(-60) scale(.8) translate(-895 -500)")
    sky = (530, -480)  # the tall camera's corner, at one to one
    plane = (f'<div class="map" style="{v("", f"transform:translate({-sky[0]}px, {-sky[1]}px) translate(895px, 500px) rotate(-60deg) scale(.8) translate(-895px, -500px)")}"><div class="plane" style="offset-path:path({chr(39)}{arc}{chr(39)}); --in:10.75s; --for:3.25s"><svg viewBox="-190 -160 380 380">{PLANE}</svg></div></div>')
    pin = at(*v((1520, 295), (1075, -242)), 1, act("grow", "--in:14s; --for:.4s; transform-origin:140px 220px", '<path d="M10 10h260v164H170l-30 46-30-46H10z" fill="#fff"/>' + parcel(66, 14, .72)))
    clouds = "".join(go(at(x, y, k, f'<g opacity=".85">{CLOUD.format(c="#fff")}</g>'), 10.5, x=dx, long=4.5, ease="linear") for x, y, k, dx in ((900, 640, 1.5, -200), (300, 120, 1.2, -160), (1500, 90, 1.7, -320), (620, 1180, 1.6, -180), (1250, 380, 1.1, -150)))
    fly = cam(f'<rect x="-3000" y="-3000" width="8000" height="8000" fill="#1f4f86"/><g transform="{turned}">{land}{dots}<path d="{arc}" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="4 26" stroke-linecap="round" opacity=".9"/><path d="{arc}" fill="none" stroke="#ff5d3f" stroke-width="13" class="ink" pathLength="1" style="--in:10.75s; --for:3.25s; animation-timing-function:cubic-bezier(.4,0,.5,1)"/></g>'
              + pin, base, (*sky, 1080, 1920)) + plane + cam(clouds, base, (*sky, 1080, 1920)) + snd(14, "ping")
    # 4: the last mile, and the sun with it
    dawn = ('<div class="dawn" style="--in:14.5s"></div>' + cam(go(at(1180, 640, 3.3, SUN), 14.5, y=v(-360, -560), long=3.5, ease="cubic-bezier(.2,.6,.4,1)")
            + go(skyline(3600, 880, ["#d9776a", "#c9656a", "#e88f74"], 14, "#ffe9b0", 160, 420) + "".join(tree(260 + i * 560, 890, 1.5, "#3a7a66") for i in range(7)), 14.5, x=-1100, long=3.75, ease="linear") + road("#4b4666", "#ffe9b0")
            + go(act("bob", "", at(560, 270, 1.286, parcel(8, 128, .9) + bike(.5, "#ff5d3f", ""))), 14.5, x=70, long=3.75, ease="ease-in-out"), base, (440, -580, 1040, 1849)))
    home = cam(house(19) + at(905, 760, 1.36, parcel(0, 0)), *porch) + snd(18.5, "knock") + snd(19, "ding")
    clock = '  <div class="clock2" data-lint="off" style="--in:3.25s; --out:18s"><i></i><i></i><i></i><i></i><b style="--in:3.25s"></b><u></u></div>\n'
    last = cam('<rect x="-3000" y="880" width="9000" height="3000" fill="#e39c72"/><rect x="-3000" y="880" width="9000" height="18" fill="#ffd9bd"/>' + at(*v((1200, 344), (800, 344)), 2.9, act("from", "--in:21.25s; --for:.5s; --x:520px", parcel(0, 0))), base, (552, -600, 1080, 1920)) + snd(21.75, "thud")
    return (symbols(OWL) + brand("Hoot", 21)
            + "\n  <!-- 0:00 where it ends -->\n" + pic(0, 3, door, "#f2b28a", extra="--to:1.08; --at:55% 80%") + hook("ordered last night", 2.75, (84, 172), (60, 290))
            + "\n  <!-- 0:03 and the night it had, the parcel in every shot -->\n" + pic(3, 6.5, depot, "#3a3f78", "up", "--mv:none") + pic(6.5, 10.5, drive, "#141a40", "up", "--to:1.04") + pic(10.5, 14.5, fly, "#1f4f86", "up", v("--to:1.12; --at:70% 40%", "--mv:none")) + pic(14.5, 18, dawn, "#f7a072", "up", "--to:1.04")
            + "\n  <!-- 0:18 the same door -->\n" + pic(18, 21.5, home, "#f2b28a", "up", "--to:1.1; --at:55% 78%")
            + "\n  <!-- the clock, from nine at night to seven in the morning -->\n" + clock
            + deal(21, 25, last, "#ffc9a3", "Hoot", "Order by 9.<br>There by 7.", "Send something", 23.5))


DELIVERY_CSS = """
  .jolt { animation: ytJolt .5s ease-in-out .1s infinite alternate; } @keyframes ytJolt { to { transform: translateY(-9px); } }
  .run { animation: ytRun .25s linear infinite; } @keyframes ytRun { to { stroke-dashoffset: 240; } }
  .map { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform-origin: 0 0; }
  .plane { position: absolute; left: 0; top: 0; width: 300px; height: 300px; offset-rotate: auto 90deg; filter: drop-shadow(0 40px 20px rgba(0,10,40,.35)); animation: ytPlane var(--for) cubic-bezier(.4,0,.5,1) var(--in) both; } @keyframes ytPlane { from { offset-distance: 0%; } to { offset-distance: 100%; } }
  .plane svg { width: 100%; height: 100%; animation: ytClimb var(--for) ease-in-out var(--in) both; } @keyframes ytClimb { from { transform: scale(.35); } 30%, 65% { transform: scale(1.25); } to { transform: scale(.35); } }
  .dawn { position: absolute; inset: -60px; background: linear-gradient(#5b4a8f, #f0785a 60%, #ffc46b); } .dawn::after { content: ''; position: absolute; inset: 0; background: linear-gradient(#141a40, #3b3f7a); animation: ytDawn 3s ease-in-out var(--in) both; } @keyframes ytDawn { from { opacity: 1; } to { opacity: 0; } }
  .swing { transform-origin: 700px 540px; animation: ytDoor 1.25s cubic-bezier(.4,0,.2,1) var(--in) both; } @keyframes ytDoor { to { transform: scaleX(.16); } }
  /* a clock in the corner: the night going by */
  .clock2 { position: absolute; z-index: 5; right: 64px; top: 56px; width: 200px; height: 200px; border-radius: 50%; background: #fff; border: 18px solid var(--accent); box-shadow: 0 12px 34px rgba(10,10,20,.3); animation: ytOn .01s linear var(--in) both, ytSet .42s var(--e-spring) var(--in) both, ytOff .01s linear var(--out) forwards; } .tall .clock2 { right: 60px; top: 160px; }
  .clock2 i { position: absolute; left: 50%; top: 8px; width: 8px; height: 18px; margin-left: -4px; border-radius: 4px; background: #c9ced8; transform-origin: 4px 74px; } .clock2 i:nth-child(2) { rotate: 90deg; } .clock2 i:nth-child(3) { rotate: 180deg; } .clock2 i:nth-child(4) { rotate: 270deg; }
  .clock2 b { position: absolute; left: 50%; top: 50%; width: 13px; height: 60px; margin: -60px 0 0 -6.5px; border-radius: 7px; background: #17181d; transform-origin: 50% 100%; animation: ytNight 14.5s linear var(--in) both; } @keyframes ytNight { from { transform: rotate(-90deg); } to { transform: rotate(210deg); } }
  .clock2 u { position: absolute; left: 50%; top: 50%; width: 22px; height: 22px; margin: -11px; border-radius: 50%; background: #17181d; }
"""

# ---------------------------------------------------------------- how a page is put together, in both shapes
COMMON = """  - SWAP THESE FIRST: the logo and the product near the top of the page (every
    shot takes them from there), the name, the line, and the button.
  - Then the pictures. A real clip or photo of the product beats a drawing:
      <div class="pic" style="--in:3s; --out:6s"><video class="bg-media" src="assets/me.mp4"></video></div>
    .pic is one picture that fills the frame from --in to --out; --mv is how it
    moves (ytPush, ytPull, ytPan). class="go" is one move of the camera or a
    thing: --x, --y, --z (size), from --in, for --for.
  - Keep the product in the first frame and the words this few. If a shot needs
    a sentence to be understood, change the shot.
  - Only show what's true. The test, the times, the prices, and the results here
    are stand-ins: put in yours, or take the shot out.
  - The same ad in the other shape is {other}. Make both: 16:9 plays before
    YouTube videos, 9:16 in Shorts, TikTok and Reels."""


def both(name, make, css, seconds, drop, doc, pal, music="percussion", bpm=120, energy=3):
    global TALL
    out = {}
    for TALL in (False, True):
        shape, other = v("wide", "tall"), v("tall", "wide")
        head = f"  Template: {doc}\n\n  This is the {v('16:9 (1920x1080)', '9:16 (1080x1920)')} one.\n" + COMMON.format(other=f"ad-{name}-{other}.html")
        out[f"ad-{name}-{shape}.html"] = dict(
            bgs=[], bpm=bpm, disp="narrow", pal=pal, doc=head, css=v("\n  html, body { width: 1920px; height: 1080px; }", "") + KIT_CSS + css, body="\n" + make(),
            body_attrs=f'class="fyp ad {shape}" data-size="{v("1920x1080", "1080x1920")}" data-duration="{seconds}" data-drop="{drop}" data-music="{music}" data-bpm="{bpm}" data-energy="{energy}"')
    TALL = False
    return out


AD_TEMPLATES = {
    **both("proof", proof, PROOF_CSS, 6, 3, """an ad in 6 seconds: one test, one line, one button. The
  length of a YouTube bumper, which can't be skipped.
  0:00 the product about to go wrong, 0:01 the test three times, 0:03 the name.
  - One thing the product survives, does, or never does, shown and not claimed.
    Pick the test people wouldn't dare do themselves.""", dict(bg="#17181d", accent="#ff6b3d", tone_a="#3f6fd8", tone_b="#1f8a80")),
    **both("app", app_ad, APP_CSS, 15, 6, """an ad for an app, in 15 seconds: the longest a standard YouTube ad
  that can't be skipped may be.
  0:00 the app in a hand and one tap, 0:02 inside the screen, 0:06 back out to
  the hand, 0:08 everything it does that to, 0:11 the name.
  - The middle is the point: go into the screen until the thing it does fills
    the frame, then pull back so it's in someone's hand again. Yours is a
    screen recording, cropped to the part that changes.""", dict(bg="#3a4350", accent="#ff7a45", tone_a="#4b3f8f", tone_b="#1f8a80"), music="strings"),
    **both("range", range_ad, RANGE_CSS, 15, 2.5, """an ad for a shop, or anything sold in several kinds, in 15 seconds.
  0:00 all of them with their prices, 0:02 four of them full frame, one after
  another, 0:11 the whole shelf again and the offer.
  - Everything is seen in the first two seconds. After that each one gets its
    own color, and one small thing happens to it that says why it's good.
  - The price hangs on the thing itself, so no shot is about the price.""", dict(bg="#1f4d36", accent="#ffc531", tone_a="#2f7d4f", tone_b="#c4621a"), music="mallets"),
    **both("versus", versus_ad, VERSUS_CSS, 25, 3.5, """a comparison ad, in 25 seconds: yours against the old way, in three
  rounds. Skippable on YouTube, so the match-up is clear before 0:05.
  0:00 face to face, 0:03 speed, 0:09 the round it loses, 0:13 cost, 0:18 the
  winner, 0:21 the name.
  - Compare with a habit or an old way of doing it. Naming a rival brand needs
    proof for every claim, and in some countries a lawyer.
  - Give the other side a round. People believe the two you win because of it.
  - The score (.score) says what each round is, so nothing else has to. The
    coins are a real number: work out yours and set the two stacks.""", dict(bg="#17324a", accent="#ffd23f", tone_a="#1f8a80", tone_b="#3f6fd8")),
    **both("results", results_ad, RESULTS_CSS, 25, 3, """a before-and-after ad, in 25 seconds, for a course, an app, or
  anything that works over time.
  0:00 day 1, 0:03 the first tries, 0:10 all thirty, 0:14 day 30, 0:21 the name.
  - The number in the corner (.daycal) runs the whole way through, and people
    stay to see where it ends.
  - Show the work being done, with the product beside it, and let the first try
    be bad. Results you show have to be real and usual: use a customer's own,
    with their permission, and say so if theirs is better than most.""", dict(bg="#27406b", accent="#ff5d5d", tone_a="#3f6fb5", tone_b="#c4621a"), music="jazz"),
    **both("delivery", delivery_ad, DELIVERY_CSS, 25, 3, """an ad for a service, in 25 seconds, by following one thing through
  all of it: a parcel here, a booking, a repair, a meal.
  0:00 where it ends, 0:03 four legs of the way there, 0:18 the same door, 0:21
  the promise.
  - The thing itself is in every shot, with the logo on it and on whatever
    carries it, and never leaves the frame.
  - The clock says how long it took, so nobody has to.""", dict(bg="#17203f", accent="#ff5d3f", tone_a="#3a3f78", tone_b="#1f8a80"), music="strings"),
}
