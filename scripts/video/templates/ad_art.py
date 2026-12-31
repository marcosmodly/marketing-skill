"""What the ad templates (ads.py) are drawn with: plants, a bike and a car, a street, a face, a cat, a
photo of a lake, a parcel and everything that carries it. Each is SVG in a box of its own size, given
in its note, and most take the time they start to grow, turn or get painted.
"""
import math

G1, G2, G3 = "#2f7d4f", "#1f5c3d", "#58b368"


def leaf_style(at, start, long=0.7):
    x, y = at
    return f'class="grow" style="transform-origin:{x}px {y}px; --in:{start:.3f}s; --for:{long}s"' if start is not None else ""


def pot(color, dark):
    return (f'<path d="M205 640h290l-34 236a28 28 0 0 1-28 24H267a28 28 0 0 1-28-24z" fill="{color}"/><path d="M350 640h145l-34 236a28 28 0 0 1-28 24h-83z" fill="{dark}" opacity=".35"/>'
            f'<rect x="186" y="612" width="328" height="66" rx="20" fill="{color}"/><rect x="350" y="612" width="164" height="66" rx="20" fill="{dark}" opacity=".35"/><ellipse cx="350" cy="618" rx="140" ry="12" fill="#3b2a22"/>')


def heart(x, y, s, turn, color, vein="#ffffff"):
    return (f'<g transform="translate({x} {y}) rotate({turn}) scale({s})"><path d="M0 0C-34-26-46-62-28-84c12-14 26-8 28 6 2-14 16-20 28-6C46-62 34-26 0 0z" transform="rotate(180)" fill="{color}"/>'
            f'<path d="M0 8v52" stroke="{vein}" stroke-opacity=".35" stroke-width="4" stroke-linecap="round" fill="none"/></g>')


def pothos(t=None, dark=None):
    """Vines over the pot's rim. dark: when they grow some more, with the lamp out."""
    q = lambda i: None if t is None else t + i * 0.125  # noqa: E731
    out = []
    vines = [("M330 620C250 520 130 560 120 700S150 900 96 1010", [(238, 552, 62), (150, 606, 38), (118, 700, 8), (128, 800, -4), (128, 900, 10), (104, 990, 14)]),
             ("M370 620C450 500 590 540 600 690S560 900 616 1040", [(470, 546, -58), (560, 594, -40), (602, 690, -8), (588, 800, 6), (590, 910, -10), (612, 1020, -16)]),
             ("M350 620C340 540 300 470 330 380", [(338, 540, 150), (316, 470, 210), (330, 384, 175)]), ("M356 620C380 540 420 480 400 410", [(384, 536, 215), (412, 470, 160), (400, 412, 190)])]
    for v, (d, leaves) in enumerate(vines):
        ink = f'class="ink" pathLength="1" style="--in:{q(0):.3f}s; --for:1.2s"' if t is not None else ""
        out.append(f'<path d="{d}" fill="none" stroke="{G2}" stroke-width="9" stroke-linecap="round" {ink}/>')
        for i, (x, y, turn) in enumerate(leaves):
            out.append(f'<g {leaf_style((x, y), None if t is None else q(1 + i + v % 2))}>{heart(x, y, 1.02 - i * 0.03, turn, (G3, G1)[(i + v) % 2])}</g>')
    if dark is not None:
        for d, leaves in (("M96 1010C60 1090 110 1160 70 1250", [(80, 1080, 20), (92, 1160, -8), (72, 1240, 10)]), ("M616 1040C660 1110 610 1180 650 1260", [(636, 1100, -20), (628, 1180, 8), (648, 1250, -10)])):
            out.append(f'<path d="{d}" fill="none" stroke="{G2}" stroke-width="9" stroke-linecap="round" class="ink" pathLength="1" style="--in:{dark}s; --for:1s"/>')
            out += [f'<g {leaf_style((x, y), dark + 0.25 + i * 0.25)}>{heart(x, y, 0.95, turn, (G3, G1)[i % 2])}</g>' for i, (x, y, turn) in enumerate(leaves)]
    return "".join(out) + pot("#e9e4da", "#a49b8a")


def zz(t=None):
    out = []
    for s, (tx, ty, bend) in enumerate([(150, 210, -60), (560, 230, 60), (260, 90, -26), (450, 110, 30), (352, 40, 0)]):
        leaves = []
        for i in range(9):
            k = 0.22 + i * 0.092
            x = 350 + (tx - 350) * k + bend * math.sin(k * math.pi)
            y = 620 + (ty - 620) * k
            lean = math.degrees(math.atan2(tx - 350, 620 - ty))
            for side in (-1, 1):
                leaves.append(f'<ellipse cx="{x + side * 34:.0f}" cy="{y - 10:.0f}" rx="40" ry="19" transform="rotate({lean + side * -34:.0f} {x + side * 34:.0f} {y - 10:.0f})" fill="{(G1, G3)[side > 0]}"/>')
        stem = f'<path d="M350 624Q{350 + (tx - 350) * 0.5 + bend * 1.3:.0f} {(620 + ty) / 2:.0f} {tx} {ty}" stroke="{G2}" stroke-width="13" stroke-linecap="round" fill="none"/>'
        out.append(f'<g {leaf_style((350, 630), None if t is None else t + s * 0.25, 0.8)}>{stem}{"".join(leaves)}</g>')
    return "".join(out) + pot("#ffb02e", "#a35f00")


def cactus(t=None):
    ribs = "".join(f'<path d="M{x} 250v360" stroke="{G2}" stroke-width="7" stroke-linecap="round" stroke-dasharray="26 22"/>' for x in (292, 350, 408))
    arm = lambda d, i: f'<g {leaf_style((350, 480), None if t is None else t + 0.5 + i * 0.25)}><path d="{d}" fill="none" stroke="{G1}" stroke-width="88" stroke-linecap="round" stroke-linejoin="round"/></g>'  # noqa: E731
    petals = "".join(f'<ellipse cx="350" cy="116" rx="19" ry="42" transform="rotate({a} 350 150)" fill="#ff5d8f"/>' for a in range(0, 360, 60))
    return (arm("M350 500H196V372", 0) + arm("M350 420H512V282", 1) + f'<g {leaf_style((350, 630), t, 0.8)}><rect x="236" y="140" width="228" height="520" rx="114" fill="{G3}"/>{ribs}</g>'
            f'<g {leaf_style((350, 150), None if t is None else t + 1)}>{petals}<circle cx="350" cy="150" r="21" fill="#ffd23f"/></g>' + pot("#3f6fd8", "#13285e"))


def snake(t=None):
    out = []
    for i, (bx, tx, ty, w) in enumerate([(280, 120, 230, 38), (420, 590, 210, 38), (310, 210, 90, 42), (392, 500, 70, 42), (350, 356, 0, 46), (330, 270, 300, 36), (376, 446, 330, 36)]):
        mx, my = (bx + tx) / 2 + (tx - 350) * 0.12, (640 + ty) / 2
        blade = lambda k: f'M{bx - w * 0.6 * k:.0f} 640Q{mx - w * 1.5 * k:.0f} {my:.0f} {tx} {ty + (1 - k) * 60:.0f}Q{mx + w * 1.5 * k:.0f} {my:.0f} {bx + w * 0.6 * k:.0f} 640z'  # noqa: E731,B023
        out.append(f'<g {leaf_style((bx, 640), None if t is None else t + i * 0.125)}><path d="{blade(1)}" fill="#e8d36a"/><path d="{blade(0.68)}" fill="{(G1, G2)[i % 2]}"/></g>')
    return "".join(out) + pot("#ff7a59", "#8a2c14")


def monstera_leaf(size, color):
    """A heart with slits cut in from its edge, pointing down from its stem at 0,0."""
    pts = []
    for d in range(0, 361, 3):
        a = math.radians(d)
        side = min(d, 360 - d)  # 0 at the tip, 180 at the stem
        r = 1.0 + 0.1 * math.cos(a) - 0.62 * math.exp(-((180 - side) / 24) ** 2)
        for cut in (42, 74, 106):
            if abs(side - cut) < 7:
                r *= 0.42 + 0.58 * (abs(side - cut) / 7) ** 0.6
        pts.append((math.sin(a) * r * size * 0.86, math.cos(a) * r * size + size * 0.62))
    path = "M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in pts) + "z"
    veins = "".join(f'<path d="M0 {size * k:.0f}L{s * size * 0.5:.0f} {size * (k + 0.28):.0f}" />' for k in (0.35, 0.7, 1.05) for s in (-1, 1))
    return (f'<path d="{path}" fill="{color}" stroke="{color}" stroke-width="10" stroke-linejoin="round"/>'
            f'<g stroke="#fff" stroke-opacity=".28" stroke-width="6" stroke-linecap="round" fill="none"><path d="M0 {size * 0.1:.0f}V{size * 1.5:.0f}"/>{veins}</g>')


def monstera(t=None):
    out = []
    for i, (x, y, size, turn, color) in enumerate([(90, 330, 130, 62, G2), (612, 320, 132, -58, G2), (200, 150, 142, 38, G1), (520, 130, 146, -34, G1), (352, 90, 158, 4, G3)]):
        out.append(f'<g {leaf_style((350, 630), None if t is None else t + i * 0.25, 0.8)}><path d="M350 630Q{(350 + x) / 2 + (x - 350) * 0.1:.0f} {(630 + y) / 2 - 60:.0f} {x} {y}" stroke="{G2}" stroke-width="15" fill="none" stroke-linecap="round"/>'
                   f'<g transform="translate({x} {y}) rotate({turn})">{monstera_leaf(size, color)}</g></g>')
    return "".join(out) + pot("#f6f1e7", "#b3a78d")


MOON = '<circle cx="50" cy="50" r="46" fill="#fff6d8"/><circle cx="34" cy="38" r="8" fill="#e9dcb0"/><circle cx="62" cy="62" r="11" fill="#e9dcb0"/><circle cx="64" cy="30" r="5" fill="#e9dcb0"/>'
SUN = '<circle cx="50" cy="50" r="46" fill="#ffc531"/>'
CAT = ('<path d="M196 420c-60 4-104-30-112-96-6-48 14-96 48-122l-10-86 62 44c22-8 46-8 66 0l60-46-6 90c26 24 32 62 14 92-8 14-20 24-34 30 30 26 40 58 36 94z" fill="#2a2430"/>'
       '<path d="M92 392C20 400-26 352 6 300" stroke="#2a2430" stroke-width="34" stroke-linecap="round" fill="none"/>'
       '<circle cx="196" cy="222" r="17" fill="#ffd23f"/><circle cx="262" cy="222" r="17" fill="#ffd23f"/><path d="M196 208v28M262 208v28" stroke="#17131c" stroke-width="8" stroke-linecap="round"/><path d="M222 256h16l-8 10z" fill="#ff8d9f"/>')
SKIN, HAIR = "#d99a6c", "#3a241c"
CONFETTI = ["#ffc531", "#ff5d8f", "#3f6fd8", "#ffffff", "#2fb58a"]


def rough(n):
    """The same handful of numbers every build, 0 to 1."""
    x = n * 7919 + 17
    while True:
        x = (x * 1103515245 + 12345) % 2147483648
        yield x / 2147483648


def skyline(width, base, colors, seed, lit="#ffffff", low=120, high=330):
    """A street of houses, their feet on y=base."""
    r, x, out = rough(seed), -40, []
    while x < width:
        w, h, c = 130 + next(r) * 130, low + next(r) * (high - low), colors[int(next(r) * len(colors))]
        roof = next(r)
        top = f'<path d="M{x:.0f} {base - h:.0f}l{w / 2:.0f} -{60 if roof < .4 else 0}l{w / 2:.0f} {60 if roof < .4 else 0}z" fill="{c}"/>'
        out.append(f'{top}<rect x="{x:.0f}" y="{base - h:.0f}" width="{w:.0f}" height="{h:.0f}" fill="{c}"/>')
        cols = max(2, int(w // 62))
        for i in range(cols):
            for j in range(int((h - 40) // 66)):
                out.append(f'<rect x="{x + (i + .5) * w / cols - 15:.0f}" y="{base - h + 28 + j * 66:.0f}" width="30" height="38" rx="5" fill="{lit}" opacity="{.9 if next(r) > .35 else .35}"/>')
        x += w + next(r) * 26
    return "".join(out)


def tree(x, base, s=1.0, color="#2f8f5b"):
    return (f'<g transform="translate({x} {base}) scale({s})"><rect x="-9" y="-90" width="18" height="92" fill="#6b4632"/><circle cx="0" cy="-140" r="66" fill="{color}"/>'
            f'<circle cx="-42" cy="-108" r="42" fill="{color}"/><circle cx="44" cy="-104" r="40" fill="{color}"/><circle cx="-18" cy="-160" r="24" fill="#fff" opacity=".18"/></g>')


def wheel(x, y, r, every, rim="#17181d", inside="none", spokes=8):
    lines = "".join(f'<path d="M0 0L{math.cos(a) * r * .9:.0f} {math.sin(a) * r * .9:.0f}"/>' for a in (i * 2 * math.pi / spokes for i in range(spokes)))
    spin = f'class="turning" style="--every:{every}s"' if every else ""
    return (f'<g transform="translate({x} {y})"><circle r="{r}" fill="{inside}" stroke="{rim}" stroke-width="{r * .15:.0f}"/><g {spin}><g stroke="{"#c9ced8" if inside == "none" else "#8b909c"}" stroke-width="{max(4, r * .05):.0f}">{lines}</g></g>'
            f'<circle r="{r * .16:.0f}" fill="{rim}"/></g>')


def bike(every=0.6, top="#ffc531", box="#17181d"):
    """Someone riding to the right, in a 560x560 box, the wheels' feet at y=540, the logo on the box behind them."""
    leg = "M236 296L322 352 300 446"
    return (wheel(126, 440, 98, every) + wheel(434, 440, 98, every)
            + f'<path d="M66 322h130M100 322l26 118" stroke="#17181d" stroke-width="12" stroke-linecap="round"/>' + (f'<rect x="40" y="196" width="128" height="122" rx="18" fill="{box}"/><use href="#logo" x="60" y="213" width="88" height="88"/>' if box else "")
            + '<g fill="none" stroke="#e8432e" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"><path d="M126 440L212 300H386L292 440H126M292 440L206 268M434 440L374 246"/></g>'
            '<path d="M176 262h70" stroke="#17181d" stroke-width="22" stroke-linecap="round"/><path d="M370 246l44-14" stroke="#17181d" stroke-width="15" stroke-linecap="round"/><circle cx="292" cy="440" r="26" fill="#17181d"/>'
            f'<path d="{leg}" fill="none" stroke="#27407c" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/><path d="M292 462h58" stroke="#17181d" stroke-width="28" stroke-linecap="round"/>'
            f'<path d="M222 268C226 190 262 150 312 128" stroke="{top}" stroke-width="82" stroke-linecap="round" fill="none"/>'
            f'<path d="M306 146L350 214 404 232" fill="none" stroke="{SKIN}" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/><path d="M304 142l30 46" stroke="{top}" stroke-width="38" stroke-linecap="round"/>'
            f'<circle cx="350" cy="68" r="46" fill="{SKIN}"/><path d="M298 62a53 50 0 0 1 104-8l-10 8z" fill="#3f6fd8"/><circle cx="372" cy="70" r="6" fill="#17181d"/><path d="M366 88q12 6 20-4" stroke="#17181d" stroke-width="5" fill="none" stroke-linecap="round"/>')


def car(every=0.6, color="#e8432e", driver=True, brake=False):
    """A small car facing right, in a 640x300 box, on the ground at y=296."""
    face = f'<circle cx="352" cy="96" r="36" fill="{SKIN}"/><path d="M316 92a37 37 0 0 1 72-8l-34 2z" fill="{HAIR}"/><circle cx="370" cy="98" r="5" fill="#17181d"/>' if driver else ""
    return (f'<path d="M130 132C160 40 200 22 300 22c96 0 128 30 172 104z" fill="#cfe6f5"/>{face}<path d="M130 132C160 40 200 22 300 22c96 0 128 30 172 104M298 24v108" fill="none" stroke="{color}" stroke-width="20"/>'
            f'<path d="M34 238c-14-60 6-104 66-112h378c70 4 118 30 126 76 4 22 0 36-10 40z" fill="{color}"/><path d="M34 238c-6-24-6-46 0-64h566c10 24 6 60-6 68z" fill="#000" opacity=".12"/>'
            f'<rect x="28" y="152" width="26" height="42" rx="10" fill="{"#ff2d2d" if brake else "#ffb3a6"}"/>{"<circle cx=" + chr(34) + "36" + chr(34) + " cy=" + chr(34) + "173" + chr(34) + " r=" + chr(34) + "60" + chr(34) + " fill=" + chr(34) + "#ff2d2d" + chr(34) + " opacity=" + chr(34) + ".28" + chr(34) + "/>" if brake else ""}'
            f'<rect x="570" y="158" width="30" height="34" rx="12" fill="#fff3c4"/><path d="M322 168h42" stroke="#fff" stroke-opacity=".6" stroke-width="9" stroke-linecap="round"/>'
            + wheel(154, 240, 50, every, inside="#dfe3ea", spokes=5) + wheel(480, 240, 50, every, inside="#dfe3ea", spokes=5))


CLOUD = '<path d="M60 150a58 58 0 0 1 10-114A84 84 0 0 1 228 30a62 62 0 0 1 60 120z" fill="{c}"/>'


def rain(w, h, n, seed, color="#cfe3ff"):
    r = rough(seed)
    return "".join(f'<path class="wet" style="--every:{.5 + next(r) * .35:.2f}s; --t:{-next(r):.2f}s; --h:{h + 120}px" d="M{next(r) * w:.0f} -80l-9 58" stroke="{color}" stroke-width="7" stroke-linecap="round"/>' for _ in range(n))


def confetti(start, n, seed, w=1920, h=1080):
    r = rough(seed)
    return "".join(f'<i class="conf" style="left:{next(r) * w:.0f}px; --in:{start}s; --wait:{next(r) * .5:.2f}s; --turn:{next(r) * 900 - 450:.0f}deg; --x:{next(r) * 240 - 120:.0f}px; background:{CONFETTI[i % 5]}"></i>' for i in range(n))


def person(helmet, wet):
    """The same face from the front, 500x620: out in it, or behind glass."""
    drops = "".join(f'<path class="drip" style="--every:1s; --t:-{t}s" d="M{x} {y}q-13 24 0 34q13-10 0-34" fill="#bfe0ff"/>' for x, y, t in ((150, 330, 0), (352, 350, .4), (250, 392, .7), (120, 260, .55), (384, 250, .2))) if wet else ""
    eyes = '<path d="M168 262l44 16-44 14M332 262l-44 16 44 14" fill="none" stroke="#17181d" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>' if wet else '<path d="M168 282q22-28 46 0M286 282q22-28 46 0" fill="none" stroke="#17181d" stroke-width="11" stroke-linecap="round"/>'
    mouth = '<path d="M196 364q18-18 36 0t36 0 36 0" fill="none" stroke="#17181d" stroke-width="11" stroke-linecap="round"/>' if wet else '<path d="M200 342q50 56 100 0z" fill="#17181d"/><path d="M222 366q28 22 56 0-28-10-56 0z" fill="#ff7a8a"/>'
    hat = ('<path d="M92 214C96 96 160 40 250 40s154 56 158 174q-158-40-316 0z" fill="#3f6fd8"/><path d="M190 58q-30 60-24 138M310 58q30 60 24 138" stroke="#13285e" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M98 216q10 150 70 214M402 216q-10 150-70 214" stroke="#17181d" stroke-width="9" fill="none"/>'
           if helmet else f'<path d="M92 250C70 90 160 40 256 40c110 0 172 70 152 214-20-50-60-86-110-92-60 40-150 20-206 88z" fill="{HAIR}"/>')
    body = "#ffc531"
    return (f'<path d="M20 640c0-120 90-166 230-166s230 46 230 166z" fill="{body}"/><rect x="200" y="400" width="100" height="110" rx="46" fill="#c4834f"/><path d="M104 250c0-110 60-170 146-170s146 60 146 170c0 120-66 200-146 200S104 370 104 250z" fill="{SKIN}"/>'
            f'{hat}{eyes}<path d="M250 292v30" stroke="#b8743f" stroke-width="11" stroke-linecap="round"/>{mouth}{drops}')


def ridge(points, color, base=900):
    return f'<path d="M{points[0][0]} {base}L' + "L".join(f"{x} {y}" for x, y in points) + f'L{points[-1][0]} {base}z" fill="{color}"/>'


def pine(x, base, s, color):
    return f'<path transform="translate({x} {base}) scale({s})" d="M0-150L38-86H18L54-34H24L66 20H-66L-24-34H-54L-18-86H-38z" fill="{color}"/>'


def photo(warm=None):
    """A lake at the end of the day, 1500x900. warm: when the sky turns, or True once it has."""
    look = "" if warm is None else (' class="fadein" style="--in:%ss"' % warm if warm is not True else "")
    sky = lambda n, a, b, c: f'<linearGradient id="{n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{a}"/><stop offset=".6" stop-color="{b}"/><stop offset="1" stop-color="{c}"/></linearGradient>'  # noqa: E731
    far, near = [(-200, 520), (60, 330), (190, 420), (420, 190), (560, 330), (700, 260), (900, 470), (1100, 300), (1270, 420), (1480, 250), (1700, 480)], [(-200, 560), (100, 470), (300, 540), (520, 430), (760, 560), (1000, 480), (1240, 560), (1420, 470), (1700, 560)]
    trees = "".join(pine(x, 610 + (i % 3) * 8, .8 + (i * 7 % 5) * .13, "#1c4a48") for i, x in enumerate(list(range(-120, 420, 74)) + list(range(1090, 1660, 70))))
    base = ('<rect x="-300" y="-300" width="2100" height="1500" fill="url(#cool)"/>' + ridge(far, "#8fa9c9", 620) + '<path d="M420 190l-62 80 40-8 24 22 26-26 44 14z M1480 250l-60 72 38-6 22 18 24-24 40 12z" fill="#fff"/>' + ridge(near, "#5f82a8", 640))
    warmed = (f'<g{look}><rect x="-300" y="-300" width="2100" height="1500" fill="url(#gold)"/><circle cx="900" cy="300" r="84" fill="#fff3c4"/><circle cx="900" cy="300" r="150" fill="#fff3c4" opacity=".28"/>' + ridge(far, "#b96f86", 620)
              + '<path d="M420 190l-62 80 40-8 24 22 26-26 44 14z M1480 250l-60 72 38-6 22 18 24-24 40 12z" fill="#ffd9b0"/>' + ridge(near, "#7a4a78", 640) + "</g>") if warm is not None else ""
    lake = '<rect x="-300" y="616" width="2100" height="700" fill="#7fa6c9"/>'
    glow = (f'<g{look}><rect x="-300" y="616" width="2100" height="700" fill="#e58b6e"/><path d="M850 650h100M820 690h160M860 730h90M790 776h230M850 826h120" stroke="#ffe9b8" stroke-width="13" stroke-linecap="round"/></g>') if warm is not None else ""
    hut = ('<g transform="translate(1010 470)"><path d="M0 70L95 0l95 70v90H0z" fill="#7a3b2e"/><path d="M-22 78L95-14l117 92" fill="none" stroke="#3c1f1c" stroke-width="20" stroke-linejoin="round" stroke-linecap="round"/><rect x="72" y="84" width="46" height="46" fill="#ffd77a"/><path d="M95 84v46M72 107h46" stroke="#3c1f1c" stroke-width="6"/></g>'
           '<path d="M880 640h330v18H880zM900 658v44M1000 658v52M1100 658v52" fill="#5b3a2c" stroke="#5b3a2c" stroke-width="14"/>')
    boat = '<path d="M430 716h230c-14 44-44 62-84 62h-66c-40 0-68-20-80-62z" fill="#e8432e"/><path d="M430 716h230l-6 18H436z" fill="#fff"/><path d="M544 712V520l96 170h-96" fill="#fff"/><path d="M544 520v196" stroke="#3c1f1c" stroke-width="9"/><path d="M450 800h190M480 824h130" stroke="#fff" stroke-opacity=".5" stroke-width="9" stroke-linecap="round"/>'
    return f'<defs>{sky("cool", "#7ea6d8", "#b9cfe6", "#dfe6ea")}{sky("gold", "#4b3f8f", "#f0785a", "#ffc46b")}</defs>{base}{warmed}{lake}{glow}{trees}{hut}{boat}'


INK = "#2b2a33"
BODY_LINE = "M212 330C150 400 118 500 128 590c4 42 30 62 72 64h200c42-2 68-22 72-64 10-90-22-190-84-260"
HEAD_LINE = "M172 150L160 40 246 92a170 150 0 0 1 108 0L440 40 428 150c34 60 20 130-30 164-52 34-144 34-196 0-50-34-64-104-30-164z"
TAIL_LINE = "M470 620c90 10 130-60 96-130-14-30-46-30-52-4-6 24 18 40 12 66-6 22-32 30-60 26"
STRIPES = "M300 76v52M262 86l8 44M338 86l-8 44M168 214l48 10M162 246l50-2M432 214l-48 10M438 246l-50-2M146 470l58 14M136 520l62 6M454 470l-58 14M464 520l-62 6"
FACE = "M288 252h24l-12 14zM300 266v16M300 282q-20 18-38 4M300 282q20 18 38 4"


def tabby(t=None, look=0):
    """The cat itself, sitting, 600x700. t: when each patch of paint goes on. look: which way its eyes go."""
    wash = lambda i, d: f'<g{"" if t is None else f" class={chr(34)}wash{chr(34)} style={chr(34)}--in:{t + i * 0.5}s{chr(34)}"}>{d}</g>'  # noqa: E731
    return (wash(0, f'<path d="{TAIL_LINE}" fill="none" stroke="#e8842c" stroke-width="44" stroke-linecap="round"/><path d="{BODY_LINE}z" fill="#f59b3f"/>')
            + wash(1, f'<path d="{HEAD_LINE}" fill="#f59b3f"/><path d="M186 122l-8-52 44 28zM414 122l8-52-44 28z" fill="#ffb7a8"/>')
            + wash(2, f'<path d="{STRIPES}" fill="none" stroke="#c4621a" stroke-width="17" stroke-linecap="round"/>')
            + wash(3, '<path d="M244 334c-10 90 0 180 14 320h84c14-140 24-230 14-320-30 22-82 22-112 0z" fill="#fff3e0"/><ellipse cx="300" cy="272" rx="66" ry="44" fill="#fff3e0"/><path d="M224 654c-4-40 14-58 38-58s40 18 38 58zM300 654c-2-40 14-58 38-58s42 18 38 58z" fill="#fffaf0" stroke="#e6cfae" stroke-width="6"/>')
            + wash(4, f'<ellipse cx="232" cy="206" rx="30" ry="33" fill="#b9e08a"/><ellipse cx="368" cy="206" rx="30" ry="33" fill="#b9e08a"/><ellipse cx="{232 + look}" cy="208" rx="12" ry="27" fill="{INK}"/><ellipse cx="{368 + look}" cy="208" rx="12" ry="27" fill="{INK}"/>'
                   f'<circle cx="{238 + look}" cy="196" r="6" fill="#fff"/><circle cx="{374 + look}" cy="196" r="6" fill="#fff"/><path d="{FACE}" fill="#ff8d8d" stroke="{INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
                   f'<path d="M226 268l-92-14M226 284l-90 12M374 268l92-14M374 284l90 12" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'))


LINES = [HEAD_LINE, BODY_LINE, TAIL_LINE, "M232 178a30 33 0 1 0 .1 0M368 178a30 33 0 1 0 .1 0", FACE, "M258 654v-150M342 654v-150M300 654v-50", STRIPES]


def lines(t=None, step=0.25, width=9):
    """The same cat in ink."""
    return "".join(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"' + (f' class="ink" pathLength="1" style="--in:{t + i * step:.3f}s; --for:{step}s"' if t is not None else "") + "/>" for i, d in enumerate(LINES))


CRUDE = ["M150 210C140 120 260 70 350 96s130 130 84 206-190 86-254 26c-26-26-34-70-30-118z", "M176 130L150 30 262 88", "M366 98L470 40 440 152", "M232 196v34M372 190v36", "M286 262l26 2-14 18zM240 296q50 60 120-6",
         "M222 356L190 610 420 616 392 340", "M214 612v66M268 614v62M340 616v62M398 616v60", "M414 560C520 580 560 480 520 420", "M150 262L60 246M150 284L64 300M448 258l88-24M450 282l84 14"]


def crude(t=None, step=0.375, width=11):
    """And on the first day."""
    return "".join(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"' + (f' class="ink" pathLength="1" style="--in:{t + i * step:.3f}s; --for:{step}s"' if t is not None else "") + "/>" for i, d in enumerate(CRUDE))


PEN = ('<svg viewBox="0 0 300 300"><path d="M4 296L34 214 86 266z" fill="#f3d3a4"/><path d="M4 296L15 266 34 285z" fill="#2b2a33"/><path d="M34 214L226 22 278 74 86 266z" fill="#ffc531"/><path d="M52 232L244 40l17 17L69 249z" fill="#e0a412"/>'
       '<path d="M226 22l18-18c10-8 60 40 52 52l-18 18z" fill="#ff8d9f"/></svg>')


def parcel(x, y, s=1.0):
    return (f'<g transform="translate({x} {y}) scale({s})"><path d="M0 44L100 12l100 32v120l-100 34L0 164z" fill="#d9a066"/><path d="M100 78v120l100-34V44z" fill="#b97f48"/><path d="M0 44l100 34 100-34L100 12z" fill="#ecbd88"/><g transform="translate(116 90) skewY(-18.8)"><use href="#logo" width="70" height="70"/></g>'
            '<path d="M46 28l100 33v36l-26 9V71L20 37z" fill="#ff5d3f"/><path d="M20 100l44 15v34l-44-15z" fill="#fff"/></g>')


def stars(w, h, n, seed):
    r = rough(seed)
    return "".join(f'<circle cx="{next(r) * w:.0f}" cy="{next(r) * h:.0f}" r="{2 + next(r) * 4:.1f}" fill="#fff" opacity="{.35 + next(r) * .6:.2f}"/>' for _ in range(n))


def house(door_open=None):
    """The front door, morning, 1920x1080. door_open: when it's answered, and by whom."""
    swing = f' class="swing" style="--in:{door_open}s"' if door_open else ""
    return ('<rect x="-300" y="-1200" width="2320" height="2280" fill="#f2b28a"/>' + "".join(f'<path d="M{-300 + (r % 2) * 60} {40 + r * 74}h2400" stroke="#e39c72" stroke-width="7" stroke-dasharray="150 14"/>' for r in range(-16, 13))
            + '<rect x="640" y="90" width="640" height="830" rx="20" fill="#fff"/><rect x="700" y="150" width="520" height="770" fill="#ffe9b0"/><path d="M700 920L860 700h200l160 220z" fill="#f6c667"/><rect x="820" y="330" width="280" height="370" fill="#f8d27e"/>'
            + (f'<g transform="translate(772 440) scale(.66)">{tabby(None, 0)}</g>' if door_open else "") +
            f'<g{swing}><rect x="700" y="150" width="520" height="770" fill="#1f8a80"/><rect x="752" y="210" width="190" height="250" rx="14" fill="#cdeee2"/><rect x="978" y="210" width="190" height="250" rx="14" fill="#cdeee2"/><rect x="752" y="520" width="190" height="330" rx="14" fill="#197068"/><rect x="978" y="520" width="190" height="330" rx="14" fill="#197068"/><circle cx="1180" cy="560" r="22" fill="#ffc531"/></g>'
            '<rect x="-300" y="920" width="2320" height="900" fill="#8a8f9f"/><rect x="560" y="920" width="800" height="44" fill="#c9ced8"/><rect x="690" y="964" width="540" height="70" rx="12" fill="#6b4632"/>'
            '<rect x="1400" y="260" width="340" height="380" rx="16" fill="#fff"/><rect x="1428" y="288" width="284" height="324" fill="#9ad8ff"/><path d="M1570 288v324M1428 450h284" stroke="#fff" stroke-width="16"/>')


def shelves(w):
    r, out = rough(12), []
    for row in range(-4, 3):
        y = 250 + row * 270
        out.append(f'<rect x="-200" y="{y}" width="{w}" height="26" fill="#ff9d3f"/>')
        x = -180
        while x < w - 260:
            bw, bh = 90 + next(r) * 110, 80 + next(r) * 110
            if not (row == 1 and 860 < x + bw and x < 1160):
                out.append(f'<rect x="{x:.0f}" y="{y - bh:.0f}" width="{bw:.0f}" height="{bh:.0f}" rx="6" fill="{["#b97f48", "#d9a066", "#8b6a9e", "#5f82a8"][int(next(r) * 4)]}"/><rect x="{x + bw * .38:.0f}" y="{y - bh:.0f}" width="{bw * .2:.0f}" height="{bh:.0f}" fill="#fff" opacity=".18"/>')
            x += bw + 14 + next(r) * 40
    return "".join(out) + "".join(f'<rect x="{x}" y="-1300" width="26" height="2220" fill="#d97a1f"/>' for x in range(-160, int(w), 640))


def van():
    """The side of it cut away, 900x460, wheels' feet at y=452."""
    return ('<path d="M20 60a40 40 0 0 1 40-40h520v340H20z" fill="#fff"/><path d="M60 62h480v256H60z" fill="#ffe3b0"/><path d="M60 230h200M360 150h180" stroke="#c98a4a" stroke-width="12"/><rect x="80" y="150" width="90" height="74" fill="#5f82a8"/><rect x="190" y="170" width="60" height="54" fill="#8b6a9e"/><rect x="390" y="82" width="110" height="62" fill="#b97f48"/>'
            '<path d="M580 60h130c30 0 46 14 60 44l50 110c40 10 60 30 60 66v80H580z" fill="#ff5d3f"/><path d="M630 96h84c14 0 22 8 28 22l40 90H630z" fill="#cfe6f5"/><circle cx="700" cy="160" r="38" fill="#d99a6c"/><path d="M660 156a40 40 0 0 1 80-8z" fill="#17324a"/><use href="#logo" x="742" y="212" width="92" height="92"/><rect x="20" y="346" width="860" height="34" fill="#d9dde6"/><path d="M880 262l420-60v190l-420-86z" fill="#fff3c4" opacity=".35"/><rect x="858" y="262" width="26" height="44" rx="10" fill="#fff3c4"/>'
            + wheel(180, 384, 66, .45, inside="#dfe3ea", spokes=5) + wheel(700, 384, 66, .45, inside="#dfe3ea", spokes=5))


PLANE = '<path d="M0-150c20 0 30 34 30 80v40l150 100v36L30 66v70l44 36v26L0 176l-74 22v-26l44-36V66l-150 40V70L-30-30v-40c0-46 10-80 30-80z" fill="#fff"/><path d="M-14-112q14-16 28 0l-4 18h-20z" fill="#17324a"/><path d="M-30 20h60M-30 44h60" stroke="#ff5d3f" stroke-width="12"/><use href="#logo" x="-27" y="66" width="54" height="54"/>'
