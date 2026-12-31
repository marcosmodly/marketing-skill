"""The run: a film told in pictures, in one take. A cursor types a line, jumps out of the screen as a
ball, and rolls through a toy world the camera follows it through: a heap of jobs, a machine, a
press that stamps the user's real pictures, a week that fills up, a button only a person presses,
and a field of phones lighting up. No words but the line that's typed. scene3d.py puts this in the
3D template after the shared helpers, and film.js cuts it into a launch film ([3d: run ...]).

Everything is a pure function of time, in beats, so every contact lands on the music.
"""

RUN_DOC = """    run     one take with no words, for a launch or a hook: a cursor types
            data-ask, jumps out as a ball, and the camera follows it.
            data-stops picks the stops, always in this order (default: all):
              pile     jobs drop into a heap; the ball smashes through it
              ask      the line being typed, then Enter
              machine  the ball goes in; seven come out
              stamp    a press turns each into one of data-src="a.jpg,b.jpg"
              week     they drop into the seven days
              gate     nothing moves until a cursor presses the button
              launch   they fly out, and a field of phones lights up
            It needs about 45 beats for all of them (24 seconds at 112 BPM);
            data-plan, which film.js writes, times each one. data-count is how
            many come out (1 to 7, when there's no week). data-world is the
            ground's color (default: opposite the accent). data-out="accent"
            ends inside the last phone, on a full frame of the accent color.
            It cues its own sounds."""

RUN_JS = r"""
// ---- the run (world.py)
// The acts, and how many beats each takes. The same table is in film.js, which times the music by it.
const RUN_ACTS = { pile: 5, ask: 8, smash: 3, machine: 3, make: 10, gate: 7, launch: 9 };
const RUN_STOPS = ['pile', 'ask', 'machine', 'stamp', 'week', 'gate', 'launch'];
// how many things the machine makes: one a day when they fill the week, else data-count
const runCount = (el, has) => (has.week ? 7 : Math.min(7, Math.max(1, Math.round(parseFloat(el.dataset.count)) || 7)));
function runPlan(el, shot, beat) {
  const stops = (el.dataset.stops || RUN_STOPS.join(',')).toLowerCase().split(/[\s,]+/).filter(Boolean);
  const wrong = stops.find((s) => !RUN_STOPS.includes(s));
  if (wrong) throw new Error(`the run has no stop "${wrong}" (known: ${RUN_STOPS.join(', ')})`);
  const has = Object.fromEntries(RUN_STOPS.map((s) => [s, stops.includes(s)]));
  const acts = [['pile', has.pile], ['ask', has.ask], ['smash', has.pile], ['machine', has.machine], ['make', has.stamp || has.week || has.machine], ['gate', has.gate], ['launch', has.launch]].filter(([, on]) => on).map(([a]) => a);
  const plan = {};
  if (el.dataset.plan) for (const part of el.dataset.plan.split(',')) { const [name, from, len] = part.split(':'); plan[name] = [Number(from), Number(len)]; }
  else {
    // without film.js's plan, the acts share out the time there is
    const len = (a) => (a === 'make' && !has.week && el.dataset.count ? runCount(el, has) + 3 : RUN_ACTS[a]); // fewer come out sooner
    const k = shot.dur / beat / acts.reduce((s, a) => s + len(a), 0);
    let at = 0;
    for (const a of acts) { plan[a] = [at, len(a) * k]; at += len(a) * k; }
  }
  return { has, plan };
}

const TAU = Math.PI * 2;
const clampTo = (x, a, b) => Math.min(b, Math.max(a, x));
// a box whose corners round off until it's a ball: the cursor turning into the thing the film follows
function cursorBall(r, [bw, bh, bd]) {
  const g = new THREE.BoxGeometry(1, 1, 1, 14, 14, 14);
  const p = g.attributes.position;
  const ball = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const q = v.clone().normalize().multiplyScalar(r);
    ball.set([q.x, q.y, q.z], i * 3);
    const m = Math.min(bw, bh, bd) * 0.24; // the cursor's own soft corners
    const s = v.clone().multiply(new THREE.Vector3(bw, bh, bd));
    const inner = new THREE.Vector3(clampTo(s.x, -bw / 2 + m, bw / 2 - m), clampTo(s.y, -bh / 2 + m, bh / 2 - m), clampTo(s.z, -bd / 2 + m, bd / 2 - m));
    const out = s.clone().sub(inner);
    if (out.lengthSq() > 1e-9) s.copy(inner).add(out.normalize().multiplyScalar(m));
    p.setXYZ(i, s.x, s.y, s.z);
  }
  g.morphAttributes.position = [new THREE.Float32BufferAttribute(ball, 3)];
  g.computeVertexNormals();
  const as = g.clone(); // the ball's own normals
  for (let i = 0; i < p.count; i++) as.attributes.normal.setXYZ(i, ball[i * 3] / r, ball[i * 3 + 1] / r, ball[i * 3 + 2] / r);
  g.morphAttributes.normal = [as.attributes.normal.clone()];
  return g;
}

// the jobs, as pictures: what's printed on the blocks
const JOBS = {
  mail(g) { g.strokeRect(64, 84, 128, 90); g.beginPath(); g.moveTo(64, 88); g.lineTo(128, 138); g.lineTo(192, 88); g.stroke(); },
  calendar(g) { g.strokeRect(68, 78, 120, 108); g.beginPath(); g.moveTo(68, 112); g.lineTo(188, 112); g.moveTo(98, 62); g.lineTo(98, 90); g.moveTo(158, 62); g.lineTo(158, 90); g.stroke(); for (const [x, y] of [[98, 134], [128, 134], [158, 134], [98, 160], [128, 160]]) { g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); } },
  horn(g) { g.beginPath(); g.moveTo(66, 112); g.lineTo(98, 112); g.lineTo(178, 72); g.lineTo(178, 182); g.lineTo(98, 144); g.lineTo(66, 144); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(98, 146); g.lineTo(108, 190); g.stroke(); },
  video(g) { g.strokeRect(60, 88, 96, 82); g.beginPath(); g.moveTo(156, 120); g.lineTo(198, 96); g.lineTo(198, 162); g.lineTo(156, 138); g.stroke(); },
  chart(g) { g.beginPath(); for (const [x, y] of [[80, 140], [112, 116], [144, 128], [176, 80]]) { g.moveTo(x, 184); g.lineTo(x, y); } g.stroke(); },
  chat(g) { g.beginPath(); g.roundRect(62, 72, 132, 88, 24); g.stroke(); g.beginPath(); g.moveTo(96, 160); g.lineTo(90, 194); g.lineTo(126, 160); g.stroke(); for (const x of [100, 128, 156]) { g.beginPath(); g.arc(x, 116, 7, 0, TAU); g.fill(); } },
  pen(g) { g.beginPath(); g.moveTo(74, 186); g.lineTo(82, 150); g.lineTo(162, 70); g.lineTo(188, 96); g.lineTo(108, 176); g.closePath(); g.moveTo(146, 86); g.lineTo(172, 112); g.stroke(); },
  clock(g) { g.beginPath(); g.arc(128, 128, 62, 0, TAU); g.moveTo(128, 92); g.lineTo(128, 130); g.lineTo(156, 146); g.stroke(); },
};

SHOTS.run = async (el, shot) => {
  const beat = 60 / (parseFloat(document.body.dataset.bpm) || 112.5);
  const { has, plan } = runPlan(el, shot, beat);
  const at = (act, b = 0) => plan[act][0] + b; // in beats from the shot's start
  const END = shot.dur / beat;

  // ---- colors: the accent belongs to the ball and what it does; the world is its opposite, and pale
  const dull = hsl.s < 0.12;
  const tone = (s, l, turn = 0.5) => new THREE.Color().setHSL((hsl.h + turn) % 1, dull ? 0.06 : s, l, SRGB);
  const own = el.dataset.world ? new THREE.Color(el.dataset.world) : null;
  const wh = own ? own.getHSL({}, SRGB) : null;
  const world = (ds, l) => (own ? new THREE.Color().setHSL(wh.h, clampTo(wh.s + ds * 0.4, 0, 1), clampTo(wh.l + (l - 0.76), 0.05, 0.97), SRGB) : tone(0.5 + ds, l));
  const C = { floor: world(0.02, 0.74), low: world(0.06, 0.6), high: world(0, 0.83), path: world(-0.1, 0.87), deep: world(0, 0.42), dark: world(-0.12, 0.2),
    white: new THREE.Color('#fbf8f2'), shell: new THREE.Color('#f1ece2'), warm: tone(0.8, 0.72, 0.09) };

  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.62;
  {
    const [c, g] = canvas2d(320, WIDE ? 180 : 568);
    const h = c.height;
    const grad = g.createLinearGradient(0, h, 320, 0);
    grad.addColorStop(0, hex(C.floor.clone().lerp(C.low, 0.35))); grad.addColorStop(0.55, hex(C.floor)); grad.addColorStop(1, hex(C.high));
    g.fillStyle = grad; g.fillRect(0, 0, 320, h);
    scene.background = texture(c);
  }
  const HOT = PAL.accent.clone().multiplyScalar(0.6); // lit as brightly as this world is, it comes out as the accent itself
  const mat = (c, rough = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 });
  const shine = (c, rough = 0.22) => new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 });
  const add = (parent, geo, material, x = 0, y = 0, z = 0, cast = true) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = cast;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

  // one sun, soft and high from the front left; its shadow map travels with the camera
  scene.add(new THREE.HemisphereLight(0xffffff, C.floor, 1.05));
  const sun = new THREE.DirectionalLight(0xfff6ea, 2.5);
  const SUN = V(-0.46, 0.86, 0.5).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: C.dark, opacity: 0.34 }));
  catcher.rotation.x = -Math.PI / 2; catcher.position.y = 0.006; catcher.receiveShadow = true;
  scene.add(catcher);

  // ---- where everything stands, left to right
  const N = runCount(el, has);
  const COLS = WIDE ? 7 : 4;
  const PITCH = 1.42;
  let cursor = 0;
  const X = {};
  if (has.ask) { X.ask = 0; X.key = WIDE ? 3.85 : 1.35; cursor = X.key + 1.6; }
  if (has.pile) { X.pile = cursor + 4.4; cursor = X.pile + 2.8; }
  if (has.machine) { X.machine = cursor + 3.4; cursor = X.machine + 1.4; }
  const makes = !!plan.make;
  X.mouth = has.machine ? X.machine + 1.32 : cursor;
  X.press = X.mouth + 0.5 + PITCH * 3;
  X.beltEnd = X.press + PITCH * 3;
  X.week = X.beltEnd + 1.6 + (COLS * 1.3) / 2;
  X.button = X.week + (COLS * 1.3) / 2 + (WIDE ? 1.7 : -0.5);
  const FIELD = WIDE ? { cols: 13, rows: 9 } : { cols: 7, rows: 11 }; // the phones
  X.field = X.button + ((FIELD.cols - 1) / 2) * 1.75 + 6.5;
  const KEYZ = WIDE ? 0.35 : 1.55; // the Enter key: beside the screen, or in front of it on a tall frame

  // ---- the path on the ground, and shapes standing about, so a move is felt
  const path = new THREE.Mesh(new THREE.PlaneGeometry(X.beltEnd + 30, 1.5), new THREE.MeshBasicMaterial({ color: C.path, toneMapped: false }));
  path.rotation.x = -Math.PI / 2; path.position.set((X.beltEnd + 30) / 2 - 24, 0.002, 0);
  scene.add(path);
  {
    const r = rng(29);
    const spots = [];
    for (let i = 0; i < 230; i++) {
      const x = -10 + r() * (X.field + 26), front = r() > 0.55, z = front ? 3.4 + r() * 6 : -3.6 - r() * 12;
      const rad = 0.28 + r() * 0.62, high = front ? 0.12 + r() * 0.42 : 0.3 + r() * 2.2;
      if ((x > X.field - (FIELD.cols / 2) * 1.75 - 2.5 && x < X.field + (FIELD.cols / 2) * 1.75 + 2.5 && z > -14) || (Math.abs(x - X.button) < 3 && front) || (has.ask && Math.abs(x - X.ask) < 4 && front && z < 5)) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < s.rad + rad + 0.5)) continue;
      spots.push({ x, z, rad, high, c: [C.low, C.high, C.floor.clone().lerp(C.deep, 0.35)][Math.floor(r() * 3)] });
    }
    const inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 40), mat(0xffffff, 0.55), spots.length);
    const o = new THREE.Object3D();
    spots.forEach((s, i) => { o.position.set(s.x, s.high / 2, s.z); o.scale.set(s.rad, s.high, s.rad); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); inst.setColorAt(i, s.c); });
    inst.castShadow = inst.receiveShadow = true;
    inst.frustumCulled = false;
    scene.add(inst);
  }

  // ---- the ball
  const R = 0.34;
  const CUR = WIDE ? [0.2, 0.52, 0.14] : [0.17, 0.44, 0.13];
  const heroMat = new THREE.MeshPhysicalMaterial({ color: HOT, roughness: 0.3, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.12 });
  const hero = new THREE.Group();
  const heroSpin = new THREE.Group(); // turns as it rolls, inside the group that squashes
  const heroMesh = new THREE.Mesh(cursorBall(R, CUR), heroMat);
  heroMesh.castShadow = true;
  const bandGeo = new THREE.TorusGeometry(R * 0.985, 0.028, 10, 56);
  const band = new THREE.Mesh(bandGeo, mat(C.white, 0.35));
  band.rotation.y = Math.PI / 2 - 0.5;
  heroSpin.add(heroMesh, band); hero.add(heroSpin); scene.add(hero);
  // a landing flattens it and it springs back; falling fast stretches it
  const squashAt = (since, hard = 1) => (since < 0 ? 0 : hard * 0.34 * Math.exp(-11 * since) * Math.cos(27 * since));

  // ---- pictures: the user's own, or plain drawn ones that claim nothing
  const sources = (el.dataset.src || '').split(',').map((x) => x.trim()).filter(Boolean);
  const pictures = [];
  for (const src of sources) pictures.push(await loadImage(src));
  const drawn = (i) => {
    const [c, g] = canvas2d(640, 800);
    const [a, b, d] = [[C.warm, PAL.accent, C.white], [C.deep, C.high, PAL.accent], [C.white, C.warm, C.deep], [PAL.accent, C.white, C.dark]][i % 4];
    g.fillStyle = hex(a); g.fillRect(0, 0, 640, 800);
    g.fillStyle = hex(b);
    if (i % 3 === 0) { g.beginPath(); g.arc(320, 330, 190, 0, TAU); g.fill(); g.fillStyle = hex(d); g.beginPath(); g.moveTo(0, 800); g.lineTo(0, 610); g.lineTo(220, 430); g.lineTo(420, 620); g.lineTo(520, 540); g.lineTo(640, 640); g.lineTo(640, 800); g.fill(); }
    else if (i % 3 === 1) { for (let k = 0; k < 4; k++) { g.beginPath(); g.roundRect(80, 120 + k * 150, 480 - k * 90, 90, 45); g.fill(); } g.fillStyle = hex(d); g.beginPath(); g.arc(500, 600, 90, 0, TAU); g.fill(); }
    else { g.beginPath(); g.moveTo(190, 230); g.lineTo(520, 410); g.lineTo(190, 590); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 60; g.strokeStyle = hex(b); g.fill(); g.stroke(); }
    return c;
  };
  if (!pictures.length) for (let i = 0; i < N; i++) pictures.push(drawn(i));
  const cropped = (img, w, h, r) => {
    const [c, g] = canvas2d(w, h);
    g.beginPath(); g.roundRect(0, 0, w, h, r); g.clip();
    const iw = img.width, ih = img.height, k = Math.max(w / iw, h / ih);
    g.drawImage(img, (w - iw * k) / 2, (h - ih * k) / 2 * (ih * k > h ? 0.6 : 1), iw * k, ih * k);
    if (!readable(g)) return cropped(drawn(pictures.indexOf(img)), w, h, r);
    return texture(c);
  };

  const cues = []; // [beat, sound, level, accent]
  const cue = (b, sfx, { level = 0, accent = '', keys = '' } = {}) => cues.push({ b, sfx, level, accent, keys });

  // ================================================================ the heap of jobs
  let updatePile = () => {};
  if (has.pile) {
    const S = 0.98;
    const kinds = Object.keys(JOBS);
    const grounds = [C.white, C.high.clone().lerp(C.white, 0.35), C.shell, C.low.clone().lerp(C.white, 0.25)];
    const faces = kinds.map((k, i) => {
      const [c, g] = canvas2d(256, 256);
      const ground = grounds[i % grounds.length];
      g.fillStyle = hex(ground); g.fillRect(0, 0, 256, 256);
      g.strokeStyle = g.fillStyle = hex(C.deep.clone().lerp(C.dark, 0.35)); g.lineWidth = 13; g.lineCap = g.lineJoin = 'round';
      JOBS[k](g);
      return new THREE.MeshStandardMaterial({ map: texture(c), roughness: 0.5 });
    });
    const geo = box(S, S, S, 0.1);
    const r = rng(5);
    const rows = [[-1, 0, 1].flatMap((x) => [-1, 0, 1].map((z) => [x, z])), [[-1, -0.6], [-1, 0.5], [0, -1], [0, 0.1], [0, 1.05], [1, -0.5], [1, 0.55]], [[-0.75, 0], [0.2, -0.6], [0.3, 0.5], [1.1, 0.1]], [[-0.3, 0.05], [0.65, -0.05]], [[0.15, 0]]];
    const blocks = [];
    rows.forEach((row, y) => row.forEach(([x, z]) => blocks.push({ x: X.pile + x * S * 1.03, y: S / 2 + y * S, z: z * S * 1.03, turn: (r() - 0.5) * (0.12 + y * 0.12) })));
    // the first ones are already there; the rest come down on the beat, faster and faster
    const there = shot.first ? 8 : 5;
    const [p0, plen] = plan.pile;
    const falls = blocks.length - there;
    blocks.forEach((k, i) => {
      k.mesh = new THREE.Mesh(geo, faces[Math.floor(r() * faces.length)]);
      k.mesh.castShadow = k.mesh.receiveShadow = true;
      scene.add(k.mesh);
      const n = i - there;
      if (n < 0) k.land = -99;
      else {
        const u = (n + 1) / falls;
        k.land = p0 + Math.round((plen - 1) * (1 - (1 - u) ** 1.75) * 4) / 4 + (n % 2 && u > 0.6 ? 0.125 : 0);
        if (n < 10) cue(k.land, n % 3 ? 'knock' : 'thud', { level: n < 3 ? 2 : 0 });
      }
    });
    // the hit: each one thrown out from where the ball goes through, turning, and coming to rest on a face
    const hit = plan.smash ? plan.smash[0] : 1e6;
    if (plan.smash) { cue(hit, 'stomp', { level: 6, accent: 'big' }); cue(hit, 'impact', { level: 3 }); cue(hit + 1, 'knock'); cue(hit + 1.5, 'thud'); }
    const G = 17, DT = 1 / 60, STEPS = 260, TOUCH = S * 1.13;
    const axis = V(), turn = new THREE.Quaternion(), apart = V();
    for (const k of blocks) {
      const dx = k.x - (X.pile - 1.7), dy = k.y - 0.55, dz = k.z;
      const kick = 9.5 / (0.75 + Math.hypot(dx * 0.7, dy, dz) * 0.55);
      const side = Math.abs(dz) < 0.12 ? (r() > 0.5 ? 0.4 : -0.4) : dz;
      k.p = V(k.x, k.y, k.z);
      k.v = V(kick * (0.2 + 0.3 * r()) + dx * 0.15, kick * (0.75 + 0.4 * r()) + Math.max(0, dy) * 0.9, (side / (Math.abs(side) + 0.3)) * kick * (0.85 + 0.5 * r()) * (side > 0 ? 1.25 : 1)); // the near ones clear the view
      k.w = V((r() - 0.5) * 11, (r() - 0.5) * 7, (r() - 0.5) * 11);
      k.wait = Math.max(0, dx) * 0.035;
      k.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, k.turn, 0));
      k.track = new Float32Array(STEPS * 7);
      k.grip = 1; k.rest = null;
    }
    for (let i = 0; i < STEPS; i++) {
      const t = i * DT;
      for (const k of blocks) {
        k.track.set([k.p.x, k.p.y, k.p.z, k.q.x, k.q.y, k.q.z, k.q.w], i * 7);
        if (t < k.wait) continue;
        k.v.y -= G * DT;
        k.p.addScaledVector(k.v, DT);
        if (k.p.y < S / 2 && k.v.y < 0) {
          k.p.y = S / 2; k.v.y = Math.abs(k.v.y) > 1.2 ? -k.v.y * 0.34 : 0; k.v.x *= 0.62; k.v.z *= 0.62; k.grip *= 0.45;
          if (!k.v.y && !k.rest) { // the nearest way up that lies flat
            const e = new THREE.Matrix4().makeRotationFromQuaternion(k.q).elements;
            const sides = [0, 1, 2].map((n) => V(e[n * 4], e[n * 4 + 1], e[n * 4 + 2]));
            const up = sides.reduce((best, x) => (Math.abs(x.y) > Math.abs(best.y) ? x : best));
            k.rest = new THREE.Quaternion().setFromUnitVectors(up, V(0, Math.sign(up.y) || 1, 0)).multiply(k.q);
          }
        }
        if (k.rest) { k.q.slerp(k.rest, 0.22); k.v.x *= 0.88; k.v.z *= 0.88; }
        else { axis.copy(k.w); const a = axis.length() * k.grip * DT; if (a > 1e-6) k.q.premultiply(turn.setFromAxisAngle(axis.normalize(), a)); }
        // out of the ball's way, and off the machine
        const road = 1.15;
        if (k.p.y < 1.4 && Math.abs(k.p.z) < road) k.p.z += (Math.sign(k.p.z) || 1) * Math.min(0.1, road - Math.abs(k.p.z));
        if (has.machine && k.p.x > X.machine - 2.6) { k.p.x -= Math.min(0.12, k.p.x - X.machine + 2.6); k.v.x = Math.min(k.v.x, 0); }
      }
      if (t > 0.18) for (let pass = 0; pass < 2; pass++) for (let n = 0; n < blocks.length; n++) for (let o = 0; o < n; o++) {
        const a = blocks[n], c = blocks[o];
        apart.subVectors(a.p, c.p);
        const d = apart.length();
        if (d > TOUCH || d < 1e-4) continue;
        apart.multiplyScalar(((TOUCH - d) / d) * 0.5 * Math.min(1, (t - 0.18) * 3));
        a.p.add(apart); c.p.sub(apart);
        a.p.y = Math.max(a.p.y, S / 2); c.p.y = Math.max(c.p.y, S / 2);
      }
    }
    updatePile = (b) => {
      const since = (b - hit) * beat;
      for (const k of blocks) {
        const m = k.mesh;
        if (since > 0) {
          const s = Math.min(STEPS - 1.001, since / DT), i = Math.floor(s), f = s - i, T = k.track;
          m.position.set(lerp(T[i * 7], T[i * 7 + 7], f), lerp(T[i * 7 + 1], T[i * 7 + 8], f), lerp(T[i * 7 + 2], T[i * 7 + 9], f));
          m.quaternion.set(lerp(T[i * 7 + 3], T[i * 7 + 10], f), lerp(T[i * 7 + 4], T[i * 7 + 11], f), lerp(T[i * 7 + 5], T[i * 7 + 12], f), lerp(T[i * 7 + 6], T[i * 7 + 13], f)).normalize();
          m.scale.setScalar(1);
          continue;
        }
        const t = (b - k.land) * beat; // seconds since it landed
        const drop = t < 0 ? 0.5 * 34 * t * t + 0.5 * -t : 0;
        const sq = squashAt(t, 0.42);
        // the whole heap flinches as each one lands on it
        const jolt = blocks.reduce((s, o) => { const u = (b - o.land) * beat; return s + (o !== k && u >= 0 && u < 0.4 && o.y > k.y ? 0.018 * Math.exp(-14 * u) * Math.cos(40 * u) : 0); }, 0);
        m.visible = drop < 13;
        m.position.set(k.x, k.y + drop - (sq * S) / 2 - jolt, k.z);
        m.rotation.set(0, k.turn + (t < 0 ? -t * 1.1 : 0), 0);
        m.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      }
    };
  }

  // ================================================================ the line being typed, and Enter
  let updateAsk = () => {};
  const heroPath = []; // the ball's way, a piece at a time: { a, b, from, to, h } (a hop) or { roll }
  let caretAt = null;
  if (has.ask) {
    const text = el.dataset.ask || 'market this for me';
    const [a0, alen] = plan.ask;
    const SW = WIDE ? 5.2 : 3.7, face = WIDE ? 1560 : 1200, u = face / SW;
    const mono = '"JetBrains Mono", ui-monospace, "DejaVu Sans Mono", monospace';
    await document.fonts.load(`700 100px ${mono}`, text).catch(() => null);
    // broken where it's biggest, and never at more than three lines
    const list = text.split(/\s+/);
    let best = null;
    for (let per = 6; per <= 40; per++) {
      const rows = []; let row = '';
      for (const w of list) { if (row && `${row} ${w}`.length > per) { rows.push(row); row = w; } else row = row ? `${row} ${w}` : w; }
      rows.push(row);
      if (rows.length > (WIDE ? 2 : 3)) continue;
      const longest = Math.max(...rows.map((x, i) => x.length + (i ? 0 : 2) + (i === rows.length - 1 ? 1 : 0)));
      const size = Math.min((face - 170) / (longest * 0.6), WIDE ? 250 : 230);
      if (!best || size > best.size + 1) best = { rows, size };
    }
    const { rows, size } = best;
    const SH = (rows.length * size * 1.28 + 190) / u;
    const [c, g] = canvas2d(face, Math.round(SH * u));
    const tex = texture(c);
    const slab = new THREE.Group();
    const ink = new THREE.Color('#17181d');
    add(slab, box(SW, SH, 0.34, 0.16), shine(ink, 0.32));
    const screen = new THREE.Mesh(roundedPlane(SW - 0.16, SH - 0.16, 0.12), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    { const p = screen.geometry.attributes.position, uv = screen.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / SW + 0.5, p.getY(i) / SH + 0.5); }
    screen.position.z = 0.172;
    slab.add(screen);
    add(slab, box(SW * 0.5, 0.16, 0.9, 0.08), shine(C.shell, 0.35), 0, -SH / 2 - 0.06, 0.02);
    const LEAN = -0.13;
    slab.rotation.x = LEAN;
    slab.position.set(X.ask, SH / 2 + 0.16, -0.35);
    scene.add(slab);
    slab.updateMatrixWorld(true);
    const spot = (n) => { let left = n; for (const [y, row] of rows.entries()) { if (left <= row.length || y === rows.length - 1) return [(Math.min(left, row.length) + (y ? 0 : 2)) * size * 0.6 + 85, y]; left -= row.length + 1; } return [0, 0]; };
    const local = (n) => { const [px, y] = spot(n); return V(px / u - SW / 2 + CUR[0] / 2 + 0.03, SH / 2 - (95 + (y + 0.52) * size * 1.28) / u, 0.17 + CUR[2] / 2 + 0.02); };
    const chars = rows.join(' ').length;
    // typed the way a person types: in runs, slower at the start of a word
    const r = rng(41);
    const enter = a0 + alen - 2.5; // it leaves the screen here, lands on the key a beat later, and hits the heap at the end
    const first = a0 + (shot.first && a0 < 0.01 ? 0.3 : 1), last = enter - 0.9;
    const all = rows.join(' ');
    const gaps = [...all].map((ch, i) => (i ? (all[i - 1] === ' ' ? 1.5 : ch === ' ' ? 0.8 : 1) * (0.7 + 0.6 * r()) : 0));
    const sum = gaps.reduce((s, v) => s + v, 0) || 1;
    let run = 0;
    const times = gaps.map((v) => first + ((run += v) / sum) * (last - first));
    cue(first, 'typing', { level: 5, keys: times.map((t) => ((t - first) * beat).toFixed(3)).join(',') });
    let shown = -1;
    const write = (n) => {
      if (n === shown) return;
      shown = n;
      g.fillStyle = '#17181d'; g.fillRect(0, 0, c.width, c.height);
      g.font = `700 ${size}px ${mono}`; g.textBaseline = 'middle';
      g.fillStyle = hex(PAL.accent); g.fillText('>', 85, 95 + 0.52 * size * 1.28);
      g.fillStyle = '#fbfaf6';
      let left = n;
      rows.forEach((row, y) => { const part = row.slice(0, Math.max(0, left)); [...part].forEach((ch, x) => g.fillText(ch, 85 + (x + (y ? 0 : 2)) * size * 0.6, 95 + (y + 0.52) * size * 1.28)); left -= row.length + 1; });
      tex.needsUpdate = true;
    };
    // the key
    const key = new THREE.Group();
    const KW = 1.5, KH = 0.52;
    add(key, box(KW + 0.5, 0.22, KW + 0.5, 0.11), shine(ink, 0.35), 0, 0.11, 0);
    const cap = new THREE.Group();
    add(cap, box(KW, KH, KW, 0.17), shine(C.white, 0.3), 0, KH / 2, 0);
    const [kc, kg] = canvas2d(256, 256);
    kg.strokeStyle = hex(ink); kg.lineWidth = 24; kg.lineCap = kg.lineJoin = 'round';
    kg.beginPath(); kg.moveTo(190, 72); kg.lineTo(190, 146); kg.lineTo(72, 146); kg.moveTo(112, 102); kg.lineTo(68, 146); kg.lineTo(112, 190); kg.stroke();
    const glyph = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: texture(kc), transparent: true, toneMapped: false }));
    glyph.rotation.x = -Math.PI / 2; glyph.position.y = KH + 0.004;
    cap.add(glyph); key.add(cap);
    key.position.set(X.key, 0, KEYZ);
    scene.add(key);
    const UP_Y = 0.36, press = enter + 1;
    cue(enter, 'pop', { level: 3 });
    cue(press, 'key', { level: 8 }); cue(press, 'thud', { level: 4 });
    const lead = local(chars).applyMatrix4(slab.matrixWorld);
    caretAt = (b) => { const n = times.filter((t) => t <= b).length; const p = local(n).applyMatrix4(slab.matrixWorld); const since = (b - (times[n - 1] ?? -9)) * beat; p.y += 0.07 * Math.exp(-16 * since) * (since >= 0 && n ? 1 : 0); return p; };
    heroPath.push({ a: enter, b: press, from: lead, to: V(X.key, UP_Y + KH + R - 0.02, KEYZ), h: 1.5 });
    const floorX = X.key + 1.9;
    const smashAt = a0 + alen;
    heroPath.push({ a: press + 0.1, b: press + 0.72, from: V(X.key, UP_Y + KH + R - 0.02, KEYZ), to: V(floorX, R, 0), h: 0.55 });
    cue(press + 0.72, 'knock');
    if (has.pile) heroPath.push({ a: press + 0.72, b: smashAt, from: V(floorX, R, 0), to: V(X.pile - 1.75, R, 0), roll: true, speed: 1 });
    updateAsk = (b) => {
      write(times.filter((t) => t <= b).length);
      const down = pulse(b, press - 0.03, press + 0.04, press + 0.08, press + 0.3);
      cap.position.y = UP_Y - 0.24 * down + 0.05 * (b > press ? Math.exp(-5 * (b - press - 0.25)) * Math.sin(Math.max(0, b - press - 0.25) * 16) * 0.6 : 0);
      const lit = b >= press ? Math.exp(-1.2 * (b - press)) : 0;
      slab.rotation.x = LEAN - 0.05 * (b > enter ? Math.exp(-4 * (b - enter)) * Math.sin((b - enter) * 13) : 0);
      cap.children[0].material.emissive = PAL.accent; cap.children[0].material.emissiveIntensity = 0.35 * lit;
    };
  }

  // ================================================================ the machine
  let updateMachine = () => {};
  const HOPPER = 3.15; // the height the ball drops in at
  if (has.machine) {
    const [m0, mlen] = plan.machine;
    const M = new THREE.Group();
    const shell = shine(C.shell, 0.28), trim = shine(C.deep, 0.32);
    const body = new THREE.Group();
    add(body, box(2.3, 2.05, 2.0, 0.42), shell, 0, 1.22, 0);
    add(body, box(2.42, 0.34, 2.12, 0.15), trim, 0, 0.36, 0);
    for (const [x, z] of [[-0.8, 0.72], [0.8, 0.72], [-0.8, -0.72], [0.8, -0.72]]) add(body, new THREE.CylinderGeometry(0.16, 0.2, 0.26, 24), trim, x, 0.12, z);
    // the hopper on top
    add(body, new THREE.CylinderGeometry(0.4, 0.4, 0.3, 40), trim, 0, 2.34, 0);
    const cone = add(body, new THREE.LatheGeometry([[0.36, 0], [0.42, 0.05], [0.92, 0.6], [0.98, 0.66], [0.92, 0.7], [0.84, 0.62], [0.36, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 48), new THREE.MeshStandardMaterial({ color: HOT, roughness: 0.34 }), 0, 2.42, 0);
    cone.material.side = THREE.DoubleSide;
    // the window, and what goes round in it
    add(body, new THREE.TorusGeometry(0.62, 0.1, 20, 56), trim, 0, 1.32, 1.01);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), new THREE.MeshBasicMaterial({ color: C.dark, toneMapped: false }));
    glass.position.set(0, 1.32, 1.012); body.add(glass);
    const wheel = new THREE.Group();
    wheel.position.set(0, 1.32, 1.03);
    const bits = Array.from({ length: N }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 14), new THREE.MeshBasicMaterial({ color: PAL.accent, toneMapped: false })); wheel.add(m); return { m, a: (i / N) * TAU }; });
    body.add(wheel);
    const gloss = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 40, 1, 2.0, 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, toneMapped: false }));
    gloss.position.set(0, 1.32, 1.05); body.add(gloss);
    // three lamps that count, and the mouth
    const lamps = [0, 1, 2].map((i) => { const m = add(body, new THREE.SphereGeometry(0.095, 20, 14), new THREE.MeshStandardMaterial({ color: C.low, emissive: PAL.accent, emissiveIntensity: 0, roughness: 0.3 }), -0.82 + i * 0.27, 2.02, 0.99, false); return m; });
    const mouth = new THREE.Group();
    const pipe = add(mouth, new THREE.CylinderGeometry(0.5, 0.5, 0.42, 44, 1, true), trim, 0, 0, 0); pipe.rotation.z = Math.PI / 2; pipe.material.side = THREE.DoubleSide;
    const lip = add(mouth, new THREE.TorusGeometry(0.5, 0.09, 18, 48), shine(C.shell, 0.3), 0.21, 0, 0); lip.rotation.y = Math.PI / 2;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.47, 40), new THREE.MeshBasicMaterial({ color: C.dark, toneMapped: false })); hole.rotation.y = Math.PI / 2; hole.position.x = -0.12; mouth.add(hole);
    mouth.position.set(1.24, 1.14, 0); body.add(mouth);
    M.add(body); M.position.set(X.machine, 0, 0); scene.add(M);
    if (plan.smash || has.ask) {
      const s1 = plan.smash ? plan.smash[0] : m0 - 2;
      if (plan.smash) heroPath.push({ a: s1, b: m0 - 1, from: V(X.pile - 1.75, R, 0), to: V(X.machine - 2.9, R, 0), roll: true, speed: 0.72 });
      heroPath.push({ a: m0 - 1, b: m0, from: plan.smash ? V(X.machine - 2.9, R, 0) : heroPath[heroPath.length - 1]?.to || V(X.machine - 2.9, R, 0), to: V(X.machine, HOPPER, 0), h: 1.7, sink: true });
      cue(m0 - 1, 'swish', { level: 2 });
    } else heroPath.push({ a: m0 - 1.2, b: m0, from: V(X.machine - 3.6, 4.6, 0), to: V(X.machine, HOPPER, 0), h: 1.2, sink: true });
    cue(m0, 'clink', { level: 5 }); cue(m0 + 0.25, 'thud', { level: 2 });
    [1, 1.5, 2, 2.5].forEach((b) => { if (b < mlen) cue(m0 + b, 'knock'); });
    const pops = makes ? Array.from({ length: N }, (_, i) => popAt(i)) : [];
    function shakeAt(b) {
      const w = b - m0;
      if (w < 0) return [0, 0];
      let y = squashAt(w * beat, 1), z = 0;
      if (w > 0.4 && w < mlen) { const k = smooth(w, 0.4, mlen); y += 0.05 * k * Math.sin(w * TAU * 2); z = 0.03 * k * Math.sin(w * TAU * 2 + 1); }
      for (const p of pops) if (b >= p - 0.18) y += b < p ? 0.1 * smooth(b, p - 0.18, p) : -squashAt((b - p) * beat, 0.42);
      return [y, z];
    }
    updateMachine = (b) => {
      const [sq, tilt] = shakeAt(b);
      body.scale.set(1 + sq * 0.45, 1 - sq, 1 + sq * 0.45);
      body.rotation.z = tilt;
      const w = b - m0;
      const spin = w < 0 ? 0 : 0.9 * w * w * 0.5 + (w > mlen ? (w - mlen) * 0.4 : 0);
      const inside = w >= 0.3 ? Math.min(N, 1 + Math.floor(smooth(w, 0.5, mlen - 0.3) * (N - 0.01))) : 0;
      const gone = pops.filter((p) => b >= p).length;
      bits.forEach(({ m, a }, i) => {
        const on = i < inside && i < N - gone;
        const ring = lerp(0.08, 0.36, smooth(w, 0.3, mlen * 0.8));
        m.visible = on;
        m.position.set(Math.cos(a - spin * 2.2) * ring, Math.sin(a - spin * 2.2) * ring, 0);
      });
      glass.material.color.copy(C.dark).lerp(PAL.accent, w > 0 ? 0.16 : 0);
      lamps.forEach((m, i) => { const on = w >= (i + 1) * (mlen / 3) - 0.02; m.material.emissiveIntensity = on ? 0.5 : 0; m.material.color.copy(on ? HOT : C.low); });
      const lastPop = pops.filter((p) => b >= p).pop();
      const o = lastPop === undefined ? 0 : squashAt((b - lastPop) * beat, 0.9);
      mouth.scale.set(1 + o * 0.6, 1 + o * 0.5, 1 + o * 0.5);
    };
  }

  // ================================================================ made, stamped, and put in the week
  // The belt moves one place at each of these beats: out of the machine at step i, under the press at
  // i + 3, off the end at i + 6, slowly for the first ones so you see how it works, then twice as fast.
  function stepAt(k) { return at('make') + (k <= 4 ? k : 4 + (k - 4) * 0.5); }
  function popAt(i) { return stepAt(i); }
  let updateMake = () => {};
  const cards = [];
  const CW = 1.1, CH = 1.38;
  const slotOf = (i) => { const row = Math.floor(i / COLS), n = Math.min(COLS, N - row * COLS); return V(X.week + (i % COLS - (n - 1) / 2) * 1.3, 0.46 + CH / 2 + (N > COLS && !row ? 2.05 : 0), row || N <= COLS ? 0.2 : -0.42); };
  let restOf = slotOf; // where each card ends up, for the launch to take off from
  const landOf = (i) => stepAt(i + 6) + 1;
  if (makes) {
    const belt = new THREE.Group();
    const x0 = X.mouth + 0.2, x1 = X.beltEnd + 0.35, len = x1 - x0, mid = (x0 + x1) / 2, top = 0.46;
    add(belt, box(len, 0.34, 1.5, 0.17), mat(C.dark.clone().lerp(C.deep, 0.35), 0.6), mid, top - 0.17, 0);
    add(belt, box(len + 0.1, 0.24, 0.16, 0.08), shine(C.shell, 0.3), mid, top - 0.12, 0.8);
    add(belt, box(len + 0.1, 0.24, 0.16, 0.08), shine(C.shell, 0.3), mid, top - 0.12, -0.8);
    for (let x = x0 + 0.5; x < x1; x += 1.9) for (const z of [-0.78, 0.78]) add(belt, new THREE.CylinderGeometry(0.09, 0.12, 0.4, 20), shine(C.deep, 0.35), x, 0.15, z);
    const cleats = Array.from({ length: Math.floor(len / PITCH) + 1 }, () => add(belt, box(0.07, 0.03, 1.34, 0.014), mat(C.deep.clone().lerp(C.floor, 0.3), 0.6), 0, top + 0.004, 0, false));
    scene.add(belt);
    const steps = (b) => { // how far it has moved, in places: quick, then still, so each lands on its beat
      let k = 0;
      while (k < 40 && stepAt(k) <= b) k++;
      const t0 = k ? stepAt(k - 1) : stepAt(0) - 1, t1 = stepAt(k);
      return k - 1 + inOut(clamp((b - (t1 - Math.min(0.52, (t1 - t0) * 0.8))) / Math.min(0.52, (t1 - t0) * 0.8)));
    };
    // the press
    const press = new THREE.Group();
    const steel = shine(C.shell, 0.26), blue = shine(C.deep, 0.32);
    let head = null, flash = null, puffs = [];
    if (has.stamp) {
      add(press, box(1.5, 3.5, 0.62, 0.2), blue, 0, 1.75, -1.42);
      add(press, box(1.5, 0.78, 2.5, 0.24), blue, 0, 3.3, -0.42);
      add(press, box(1.9, 0.24, 1.0, 0.1), steel, 0, 0.12, -1.42);
      add(press, new THREE.CylinderGeometry(0.38, 0.38, 0.28, 40), steel, 0, 2.86, 0);
      head = new THREE.Group();
      add(head, new THREE.CylinderGeometry(0.2, 0.2, 1.9, 32), new THREE.MeshStandardMaterial({ color: '#dfe3e6', roughness: 0.25, metalness: 0.6 }), 0, 1.1, 0);
      add(head, box(1.34, 0.36, 1.34, 0.12), new THREE.MeshStandardMaterial({ color: HOT, roughness: 0.34 }), 0, 0.18, 0);
      press.add(head);
      press.position.set(X.press, 0, 0);
      scene.add(press);
      flash = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.66, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false, depthWrite: false }));
      flash.rotation.x = -Math.PI / 2; flash.position.set(X.press, top + 0.03, 0); scene.add(flash);
      puffs = Array.from({ length: 12 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: C.white, toneMapped: false })); scene.add(m); return { m, a: (i / 12) * TAU + 0.2 }; });
    }
    const slabGeo = box(CW, CH, 0.075, 0.035);
    const frontGeo = new THREE.PlaneGeometry(CW - 0.1, CH - 0.1);
    for (let i = 0; i < N; i++) {
      const g = new THREE.Group();
      add(g, slabGeo, mat(C.white, 0.4));
      const front = new THREE.Mesh(frontGeo, new THREE.MeshBasicMaterial({ map: cropped(pictures[i % pictures.length], 640, 814, 26), transparent: true, toneMapped: false }));
      front.position.z = 0.0405; g.add(front);
      const behind = new THREE.Mesh(roundedPlane(CW - 0.1, CH - 0.1, 0.05), new THREE.MeshBasicMaterial({ color: PAL.accent, toneMapped: false }));
      behind.position.z = -0.0405; behind.rotation.y = Math.PI; g.add(behind);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 28), heroMat); ball.castShadow = true;
      const ring = new THREE.Mesh(bandGeo, band.material); ring.rotation.y = Math.PI / 2 - 0.5;
      const roll = new THREE.Group(); roll.add(ball, ring);
      const holder = new THREE.Group(); holder.add(roll);
      scene.add(g, holder);
      cards.push({ g, holder, roll });
      if (has.machine) cue(popAt(i), 'pop', { level: i < 2 ? 4 : 2 });
      if (has.stamp) { cue(stepAt(i + 3), 'thud', { level: i < 2 ? 6 : 3 }); if (i < 2) cue(stepAt(i + 3), 'clink'); }
      if (has.week) cue(landOf(i), 'knock', { level: i === N - 1 ? 5 : 2 });
    }
    // the week: a rack with a letter under each place, which fills in as it's taken
    const letters = [];
    if (has.week) {
      const rack = new THREE.Group();
      const rowsOf = Math.ceil(N / COLS);
      for (let row = 0; row < rowsOf; row++) {
        const n = Math.min(COLS, N - row * COLS), y = rowsOf > 1 && !row ? 2.05 : 0, z = rowsOf > 1 && !row ? -0.62 : 0;
        add(rack, box(COLS * 1.3 + 0.3, 0.46 + y, 0.62, 0.12), shine(C.shell, 0.34), X.week, (0.46 + y) / 2, z + 0.16);
        for (let k = 0; k < n; k++) {
          const [lc, lg] = canvas2d(128, 128);
          const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshBasicMaterial({ map: texture(lc), transparent: true, toneMapped: false }));
          m.position.set(X.week + (k - (n - 1) / 2) * 1.3, y + 0.225, z + 0.475);
          rack.add(m);
          letters.push({ m, lg, on: null, ch: 'MTWTFSS'[row * COLS + k] });
          add(rack, box(1.16, 0.07, 0.07, 0.03), shine(C.low, 0.4), m.position.x, y + 0.495, z + 0.4, false);
        }
      }
      scene.add(rack);
    }
    const paint = (l, on) => { if (l.on === on) return; l.on = on; l.lg.clearRect(0, 0, 128, 128); if (on) { l.lg.fillStyle = hex(PAL.accent); l.lg.beginPath(); l.lg.arc(64, 64, 62, 0, TAU); l.lg.fill(); } l.lg.font = `800 82px ${FONT}`; l.lg.textAlign = 'center'; l.lg.textBaseline = 'middle'; l.lg.fillStyle = on ? '#ffffff' : hex(C.deep); l.lg.fillText(l.ch, 64, 70); l.m.material.map.needsUpdate = true; };
    if (!has.week) restOf = (i) => V(X.beltEnd + 1.5 + i * 0.5, CH / 2, (i % 2 ? -1 : 1) * 0.5);
    updateMake = (b) => {
      const moved = steps(b);
      cleats.forEach((m, i) => { m.position.x = x0 + 0.12 + ((((moved + i) % cleats.length) + cleats.length) % cleats.length) * PITCH * ((len - 0.24) / (cleats.length * PITCH)); });
      cards.forEach((c, i) => {
        const pop = popAt(i), stamp = stepAt(i + 3), off = stepAt(i + 6), land = landOf(i);
        const isCard = has.stamp ? b >= stamp : b >= pop;
        c.g.visible = isCard; c.holder.visible = !isCard && b >= pop;
        if (b < pop) return;
        const x = X.press + (moved - 3 - i) * PITCH; // riding the belt
        if (!isCard) {
          const w = (b - pop) * beat, hop = 0.62 * beat;
          const y = top + R + (w < hop ? (1.14 - top - R) * (1 - w / hop) + 2.2 * (w / hop) * (1 - w / hop) : 0);
          const sq = squashAt(w - hop, 0.8);
          // the press coming down on it
          const crush = has.stamp ? clamp((b - (stamp - 0.075)) / 0.075) : 0;
          c.holder.position.set(Math.max(x, X.mouth - 0.1 + clamp(w / hop) * PITCH * 0.4), crush ? top + R * (1 - 0.86 * crush) : y - sq * R, 0);
          c.holder.scale.set(1 + sq * 0.5 + 0.7 * crush, (1 - sq) * (1 - 0.86 * crush), 1 + sq * 0.5 + 0.7 * crush);
          c.roll.rotation.z = -(x - X.mouth) / R;
          return;
        }
        const born = has.stamp ? (b - stamp) * beat : 9;
        const grow = has.stamp ? lerp(0.86, 1, clamp(born / 0.1)) + 0.12 * Math.exp(-9 * born) * Math.sin(born * 30) : 1;
        // it lies flat until it's clear of the press, then stands up to be looked at
        const up = has.stamp ? back(clamp((b - (stepAt(i + 4) - 0.12)) / 0.42)) : back(clamp((b - pop) / 0.5));
        const lift = 0.5 * Math.sin(Math.PI * clamp(up));
        c.g.scale.set(grow, grow, 1);
        if (b < off) {
          c.g.position.set(x, lerp(top + 0.04, top + CH / 2 + 0.03, clamp(up)) + lift * 0.4, 0);
          c.g.rotation.set(lerp(-Math.PI / 2, -0.06, up), lerp(0, AZ * 0.55, clamp(up)), 0);
          return;
        }
        const k = clamp((b - off) / (land - off));
        const from = V(X.beltEnd, top + CH / 2 + 0.03, 0), to = restOf(i);
        const since = (b - land) * beat, sq = squashAt(since, 0.3);
        c.g.position.set(lerp(from.x, to.x, k), lerp(from.y, to.y, k) + 4 * 1.25 * k * (1 - k) - (sq * CH) / 2, lerp(from.z, to.z, k));
        c.g.rotation.set(-0.06 - 0.02 * k, lerp(AZ * 0.55, 0, k) + TAU * inOut(k), 0);
        c.g.scale.set(1 + sq * 0.4, 1 - sq, 1);
      });
      if (head) {
        let y = 1.32;
        for (let i = 0; i < N; i++) {
          const s = stepAt(i + 3), w = b - s, gap = i < 1 ? 0.7 : 0.4;
          if (w > -0.2 && w < gap) y = w < 0 ? lerp(1.32, 0.075, clamp((w + 0.13) / 0.13) ** 2) : w < 0.07 ? 0.075 : lerp(0.075, 1.32, inOut((w - 0.07) / (gap - 0.07)));
          else if (w <= -0.2 && w > -0.5 && i < 1) y = 1.32 + 0.12 * smooth(w, -0.5, -0.25);
        }
        head.position.y = top + y;
        const last = [...Array(N).keys()].map((i) => stepAt(i + 3)).filter((s) => s <= b).pop();
        const w = last === undefined ? 9 : (b - last) * beat;
        press.position.y = -0.05 * (w < 0.5 ? Math.exp(-12 * w) * Math.cos(38 * w) : 0);
        flash.visible = w < 0.35; flash.scale.setScalar(1 + w * 4); flash.material.opacity = 0.85 * Math.max(0, 1 - w / 0.35);
        for (const { m, a } of puffs) { const d = 0.72 + 1.0 * (1 - Math.exp(-9 * w)); m.visible = w < 0.32; m.position.set(X.press + Math.cos(a) * (d + 0.18), top + 0.12, Math.sin(a) * (d + 0.18)); m.rotation.y = -a; m.scale.set(Math.max(0.001, 1 - w / 0.32), 1, 1); } // lines flying off the hit
      }
      letters.forEach((l, i) => { const w = b - landOf(i); paint(l, w >= 0); l.m.scale.setScalar(1 + (w >= 0 ? 0.6 * Math.exp(-5 * w) : 0)); });
    };
  }

  // ================================================================ the button, which only a person presses
  let updateGate = () => {};
  let pressed = null;
  if (has.gate) {
    const [g0, glen] = plan.gate;
    pressed = g0 + glen - 1.5;
    const stand = new THREE.Group();
    const z = WIDE ? 1.1 : 2.1;
    add(stand, new THREE.CylinderGeometry(0.98, 1.08, 0.42, 64), shine(C.shell, 0.3), 0, 0.21, 0);
    add(stand, new THREE.TorusGeometry(0.8, 0.09, 20, 64), shine(new THREE.Color('#17181d'), 0.3), 0, 0.42, 0).rotation.x = Math.PI / 2;
    const cap = new THREE.Group();
    const dome = add(cap, new THREE.CylinderGeometry(0.68, 0.72, 0.36, 64), new THREE.MeshStandardMaterial({ color: HOT, roughness: 0.3 }), 0, 0.18, 0);
    const [cc, cg] = canvas2d(256, 256);
    cg.strokeStyle = '#ffffff'; cg.lineWidth = 34; cg.lineCap = cg.lineJoin = 'round'; cg.beginPath(); cg.moveTo(72, 134); cg.lineTo(112, 174); cg.lineTo(188, 88); cg.stroke();
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), new THREE.MeshBasicMaterial({ map: texture(cc), transparent: true, toneMapped: false }));
    tick.rotation.set(-Math.PI / 2, 0, 0); tick.position.y = 0.366; cap.add(tick);
    stand.add(cap); stand.position.set(X.button, 0, z); scene.add(stand);
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.98, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false, depthWrite: false }));
    halo.rotation.x = -Math.PI / 2; halo.position.set(X.button, 0.47, z); scene.add(halo);
    const hand = cursorMesh();
    hand.scale.setScalar(1.15);
    // drawn over everything, as a cursor is, so it never sinks into what it's pressing
    hand.traverse((o) => { if (o.isMesh) { o.material.depthTest = false; o.material.transparent = true; o.renderOrder = o === hand.children[0] ? 20 : 21; } });
    scene.add(hand);
    cue(g0 + 1.4, 'swish', { level: -2 });
    cue(pressed, 'click', { level: 10 }); cue(pressed, 'thud', { level: 6 });
    if (plan.launch) cue(plan.launch[0] - 0.02, 'stomp', { level: 4 });
    updateGate = (b) => {
      const w = b - pressed;
      const down = pulse(w, -0.08, 0, 0.18, 0.5);
      const wait = b > g0 + 1 && w < 0 ? 0.5 + 0.5 * Math.sin((b - g0 - 1) * Math.PI) : 0; // it breathes while it waits
      cap.position.y = 0.42 - 0.24 * down - 0.08 * smooth(w, 0, 0.5);
      dome.material.emissive = PAL.accent; dome.material.emissiveIntensity = 0.12 * wait + (w >= 0 ? 0.6 * Math.exp(-1.5 * w) : 0);
      halo.visible = w < 1.2 && b > g0 + 0.8;
      halo.scale.setScalar(w >= 0 ? 1 + 2.4 * out3(w / 1.2) : 1 + 0.08 * wait);
      halo.material.opacity = w >= 0 ? 0.9 * (1 - clamp(w / 1.2)) : 0.35 * wait;
      // the cursor: in from the front, a moment's thought over the button, then down
      const k = inOut((b - (g0 + 1.2)) / 2.1), off = smooth(w, 0.7, 2);
      const [tx, ty, tz] = [X.button + 0.1, 0.98 + 0.07 * Math.sin(b * 1.9) * (1 - down), z + 0.18];
      hand.visible = k > 0 && off < 1;
      hand.position.set(lerp(X.button + 2.6, tx, k) + 1.6 * off, lerp(3.4, ty - 0.17, k) - 0.24 * down + 0.6 * off, lerp(z + 4.2, tz, k) + 2.5 * off);
      hand.rotation.set(-0.5, AZ, 0.3 - 0.1 * down);
    };
  }

  // ================================================================ out into the world: a field of phones
  let updateLaunch = () => {};
  const PW = 1.08, PH = 2.2;
  let star = null;
  if (has.launch) {
    const [l0, llen] = plan.launch;
    const cols = FIELD.cols, rowsN = FIELD.rows, dx = 1.75, dz = 1.75;
    const phones = [];
    for (let row = 0; row < rowsN; row++) for (let c = 0; c < cols; c++) phones.push({ x: X.field + (c - (cols - 1) / 2) * dx + (row % 2 ? dx / 2 : 0), z: 3 - row * dz, row, c });
    const midRow = Math.floor(rowsN * 0.42), midCol = Math.floor(cols / 2);
    star = phones.find((p) => p.row === midRow && p.c === midCol);
    // where the seven come down: spread about the middle, the last in the very middle
    const spots = (WIDE ? [[-3, 1], [2, -1], [4, 1], [-1, -2], [-4, -1], [1, 2], [0, 0]] : [[-1, 2], [1, -1], [2, 2], [-2, -1], [1, 3], [-1, -3], [0, 0]]).map(([c, r]) => phones.find((p) => p.row === midRow + r && p.c === midCol + c));
    const off = (i) => l0 + i * 0.25, down = (i) => l0 + 2.5 + i * 0.5;
    const swarm = pictures.length;
    phones.forEach((p) => {
      const hits = spots.map((s, i) => down(i) + Math.hypot(p.x - s.x, p.z - s.z) * 0.32);
      p.on = Math.max(Math.min(...hits), l0 + 2.5);
      const own = spots.indexOf(p);
      p.pic = own >= 0 ? own % swarm : (p.row * 5 + p.c * 3) % swarm;
    });
    const o = new THREE.Object3D(), m0 = new THREE.Matrix4();
    const shells = new THREE.InstancedMesh(box(PW, PH, 0.13, 0.055), shine(C.shell, 0.34), phones.length);
    shells.castShadow = shells.receiveShadow = true; shells.frustumCulled = false; scene.add(shells);
    const glassGeo = new THREE.PlaneGeometry(PW - 0.09, PH - 0.09);
    const panes = pictures.slice(0, Math.max(1, swarm)).map((img, k) => {
      const mine = phones.filter((p) => p.pic === k);
      const m = new THREE.InstancedMesh(glassGeo, new THREE.MeshBasicMaterial({ map: cropped(img, 480, 1010, 46), transparent: true, toneMapped: false }), Math.max(1, mine.length));
      m.frustumCulled = false; scene.add(m);
      return { m, mine };
    });
    const asleep = new THREE.InstancedMesh(roundedPlane(PW - 0.13, PH - 0.13, 0.09), new THREE.MeshBasicMaterial({ color: C.dark, toneMapped: false }), phones.length);
    asleep.frustumCulled = false; scene.add(asleep);
    const last = new THREE.Mesh(new THREE.PlaneGeometry(PW - 0.09, PH - 0.09), new THREE.MeshBasicMaterial({ color: PAL.accent, transparent: true, opacity: 0, toneMapped: false }));
    scene.add(last);
    const finish = l0 + llen;
    const poseOf = (p, b) => { const w = (b - p.on) * beat; const hop = w > 0 && w < 0.42 ? 4 * 0.42 * (w / 0.42) * (1 - w / 0.42) : 0; return { y: PH / 2 + hop, sq: w > 0.42 ? squashAt(w - 0.42, 0.25) : 0 }; };
    for (let i = 0; i < N; i++) { cue(off(i), i % 2 ? 'swish' : 'whoosh', { level: -1 }); cue(down(i), 'pop', { level: 3, accent: i === N - 1 ? 'hard' : '' }); }
    cue(down(0), 'ding', { level: 1 }); cue(down(N - 1), 'chime', { level: 3 });
    updateLaunch = (b) => {
      phones.forEach((p, i) => {
        const s = poseOf(p, b);
        o.position.set(p.x, s.y - (s.sq * PH) / 2, p.z); o.rotation.set(-0.05, AZ * 0.62, 0); o.scale.set(1 + s.sq * 0.3, 1 - s.sq, 1); o.updateMatrix();
        shells.setMatrixAt(i, o.matrix);
        p.m = o.matrix.clone();
        asleep.setMatrixAt(i, m0.makeTranslation(0, 0, 0.072).premultiply(p.m));
      });
      shells.instanceMatrix.needsUpdate = asleep.instanceMatrix.needsUpdate = true;
      const push = new THREE.Matrix4().makeTranslation(0, 0, 0.079);
      for (const { m, mine } of panes) {
        mine.forEach((p, i) => {
          const wake = 1 - (1 - clamp((b - p.on) / 0.3)) ** 3; // the picture opens out of the middle of the screen
          m.setMatrixAt(i, p.m.clone().multiply(push).multiply(m0.makeScale(wake || 1e-4, wake || 1e-4, 1)));
        });
        m.instanceMatrix.needsUpdate = true;
      }
      last.matrixAutoUpdate = false;
      last.matrix.copy(star.m).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.086));
      last.material.opacity = el.dataset.out === 'accent' ? smooth(b, finish - 1.7, finish - 0.75) : 0;
      // the cards fly there, and each goes into its phone
      cards.forEach((c, i) => {
        if (b < off(i)) {
          if (pressed !== null && b > pressed) { const w = b - pressed; c.g.position.y -= 0.12 * smooth(w, 0.1, 0.9); c.g.scale.y *= 1 - 0.09 * smooth(w, 0.1, 0.9); }
          return;
        }
        const k = clamp((b - off(i)) / (down(i) - off(i)));
        const from = restOf(i), p = spots[i];
        c.g.visible = k < 1;
        const e = k;
        c.g.position.set(lerp(from.x, p.x, e), lerp(from.y, PH / 2 + 0.2, e) + 4 * 4.6 * e * (1 - e), lerp(from.z, p.z + 0.2, e));
        c.g.rotation.set(-0.06 - 0.5 * Math.sin(Math.PI * e), AZ * 0.62 * e, -TAU * 1 * inOut(e));
        c.g.scale.setScalar(lerp(1, 0.86, e));
      });
    };
  }

  // ---- the ball's place at any beat
  const heroAt = (b) => {
    const p = V(), out = { p, morph: 1, roll: 0, sq: 0, seen: true, stretch: 0 };
    if (!heroPath.length) { out.seen = false; return out; }
    if (caretAt && b < heroPath[0].a) { p.copy(caretAt(b)); out.morph = 0; out.seen = b >= plan.ask[0] - 1.5; return out; }
    if (!caretAt && b < heroPath[0].a) { out.seen = false; return out; }
    let s = heroPath[0];
    for (const x of heroPath) if (x.a <= b) s = x;
    const k = clamp((b - s.a) / (s.b - s.a));
    if (s.roll) p.lerpVectors(s.from, s.to, k);
    else {
      p.lerpVectors(s.from, s.to, k);
      p.y += 4 * s.h * k * (1 - k);
      const v = (4 * s.h * (1 - 2 * k)) / ((s.b - s.a) * beat);
      out.stretch = clampTo(Math.abs(v) * 0.022, 0, 0.2) * (k < 1 ? 1 : 0);
    }
    if (s === heroPath[0] && caretAt) { out.morph = smooth(k, 0.02, 0.5); out.roll = 0; }
    if (s.sink && k >= 1) { const w = (b - s.b) * beat; p.y = s.to.y - 9 * w * w - 2 * w; out.seen = p.y > 2.5; }
    else if (k >= 1 && b > s.b) out.seen = true;
    // landings
    const land = heroPath.filter((x) => !x.roll && x.b <= b).pop();
    if (land && !land.sink) out.sq = squashAt((b - land.b) * beat, 0.8);
    out.roll = -(p.x - X.key || 0) / R;
    return out;
  };

  // ---- the camera: an operator who knows where the ball is going. Each mark says what has to be in
  // the frame; a heavy, well-oiled head carries it from one to the next.
  const AZ = WIDE ? -0.5 : -0.62, EL = WIDE ? 0.44 : 0.5;
  const aspect = W / H, FOV = 20;
  const marks = [];
  const mark = (t, f) => marks.push({ t, f: typeof f === 'function' ? f : () => f });
  const seen = (x, y, z, w, h, extra = {}) => ({ x, y, z, w, h, az: AZ, el: EL, ...extra });
  if (has.pile) mark(plan.pile[0], (b) => seen(X.pile, 2.05 + 0.18 * (b - plan.pile[0]) / plan.pile[1], 0, 4.4, lerp(4.6, 6.4, smooth(b, plan.pile[0], at('pile', plan.pile[1]))), { el: 0.34, az: AZ - 0.05 }));
  if (has.ask) {
    const [a0, alen] = plan.ask;
    mark(a0 - (has.pile ? 0.35 : 0), (b) => seen(WIDE ? X.ask + 0.15 : X.ask, 1.05, 0, WIDE ? 5.9 : 4.2, 2.6, { az: WIDE ? -0.2 : -0.16, el: 0.2 }));
    mark(a0 + alen - 2.7, () => seen(X.key - 0.5, 0.95, KEYZ * 0.6, WIDE ? 5.4 : 4.0, 3.2, { az: -0.34, el: 0.4 }));
    mark(a0 + alen - 1.3, (b) => seen(heroAt(b).p.x + 1.9, 1.3, 0, WIDE ? 7.2 : 4.6, 4.2, { el: 0.36 }));
  }
  if (plan.smash) mark(plan.smash[0] - 0.05, (b) => seen(Math.max(X.pile + 0.6, heroAt(b).p.x + 0.4), 1.35, 0, WIDE ? 8.6 : 5.6, 5, { el: 0.56 }));
  if (has.machine) {
    mark(plan.machine[0] - 1.1, () => seen(X.machine + 0.1, 1.75, 0, 3.8, WIDE ? 4.9 : 5.2, { az: AZ + 0.12, el: 0.36 }));
    mark(plan.machine[0] + 1.2, () => seen(X.machine + 0.35, 1.5, 0, 3.4, WIDE ? 3.9 : 4.6, { az: AZ + 0.16, el: 0.32 }));
  }
  if (makes) {
    const m0 = plan.make[0];
    mark(m0 - 0.2, () => seen(lerp(X.mouth, X.press, 0.55), 1.3, 0, WIDE ? 6.4 : 4.4, 3.8, { el: 0.42 }));
    if (has.stamp) mark(m0 + 2.1, () => seen(X.press + 0.75, 1.15, 0, WIDE ? 4.6 : 3.6, 3.0, { el: 0.46, az: AZ + 0.04 }));
    if (has.week) mark(m0 + 5.9, () => seen(lerp(X.beltEnd, X.week, 0.85), N > COLS ? 1.95 : 1.35, 0, COLS * 1.3 + 1.6, 3.9, { el: 0.32, az: AZ * 0.55 }));
  }
  if (has.gate) {
    mark(plan.gate[0], () => seen(lerp(X.week, X.button, 0.32), N > COLS ? 1.75 : 1.2, 0.3, COLS * 1.3 + (WIDE ? 3.4 : 1.2), 3.8, { el: 0.36, az: AZ * 0.5 }));
    mark(plan.gate[0] + 1.6, () => seen(X.button - (WIDE ? 0.5 : 0), 0.75, 1.4, WIDE ? 4.2 : 3.2, 2.5, { el: 0.42, az: AZ * 0.45 }));
    mark(pressed + 0.35, () => seen(X.week + (WIDE ? 0.9 : 0), N > COLS ? 2.1 : 1.6, 0.2, COLS * 1.3 + 1.6, 4.6, { el: 0.3, az: AZ * 0.55 }));
  }
  if (has.launch) {
    const [l0, llen] = plan.launch;
    mark(l0 + 0.45, () => seen(lerp(X.week, X.field, 0.72), 2.4, -1, WIDE ? 11 : 6.6, 7, { el: 0.3, az: AZ * 0.7 }));
    mark(l0 + 1.9, (b) => seen(star.x - 0.2, 1.2, star.z + 0.6, WIDE ? 13 : 8, WIDE ? 7.6 : 12, { el: 0.5, az: AZ * 0.7 }));
    mark(l0 + 5.4, () => seen(star.x, 1.0, star.z, WIDE ? 17 : 11, WIDE ? 9.5 : 16, { el: 0.6, az: AZ * 0.66 }));
    if (el.dataset.out === 'accent') mark(l0 + llen - 2.4, () => seen(star.x, PH / 2, star.z, 0, Math.min(PH * 0.62, (PW * 0.62) / aspect), { el: 0.05, az: AZ * 0.62 }));
  }
  if (!marks.length) mark(0, () => seen(0, 1, 0, 6, 4));
  marks.sort((a, b) => a.t - b.t);
  const goalAt = (b) => { let m = marks[0]; for (const x of marks) if (x.t <= b) m = x; const g = m.f(b); return [g.x, g.y, g.z, Math.log(Math.max(g.h, g.w / aspect)), g.az, g.el]; };
  const HZ = 120, frames = Math.ceil(shot.dur * HZ) + 4;
  const rail = new Float32Array(frames * 6);
  {
    let now = goalAt(0), v = now.map(() => 0);
    const ending = plan.launch && el.dataset.out === 'accent' ? plan.launch[0] + plan.launch[1] - 2.4 : 1e9;
    for (let i = 0; i < frames; i++) {
      rail.set(now, i * 6);
      const b = i / HZ / beat, goal = goalAt(b), w = b > ending ? 6.4 : 4.6;
      for (let n = 0; n < 6; n++) { const a = (goal[n] - now[n]) * w * w - 2 * w * v[n]; v[n] += a / HZ; now[n] += v[n] / HZ; }
    }
  }
  const camera = new THREE.PerspectiveCamera(FOV, aspect, 0.5, 400);
  const look = V(), eye = V();
  const jolts = cues.filter((c) => ['stomp', 'thud'].includes(c.sfx)).map((c) => [c.b, c.sfx === 'stomp' ? 1 : 0.35]);
  const cameraAt = (lt) => {
    const s = clampTo(lt * HZ, 0, frames - 1.001), i = Math.floor(s), f = s - i;
    const [x, y, z, lh, az, el_] = [0, 1, 2, 3, 4, 5].map((n) => lerp(rail[i * 6 + n], rail[(i + 1) * 6 + n], f));
    const h = Math.exp(lh);
    const d = h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    let shake = 0;
    for (const [b, k] of jolts) { const u = lt - b * beat; if (u >= 0 && u < 0.5) shake += k * Math.exp(-11 * u) * Math.sin(u * 52); }
    look.set(x, y + shake * h * 0.011, z);
    const az2 = az + 0.012 * Math.sin(lt * 0.7), el2 = el_ + 0.008 * Math.sin(lt * 0.53 + 1);
    eye.set(Math.sin(az2) * Math.cos(el2), Math.sin(el2), Math.cos(az2) * Math.cos(el2)).multiplyScalar(d).add(look);
    camera.position.copy(eye); camera.lookAt(look);
    camera.near = Math.max(0.05, d - 40); camera.far = d + 60; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    return { h, d };
  };

  // ---- the sounds, on the contacts
  for (const c of cues) {
    if (c.b < -0.01 || c.b > END - 0.05) continue;
    const i = document.createElement('i');
    i.className = 'mark'; i.style.setProperty('--at', `${(shot.in + c.b * beat).toFixed(3)}s`); i.style.display = 'none';
    i.dataset.sfx = `${c.sfx}:at`;
    if (c.level) i.dataset.sfxLevel = String(c.level);
    if (c.keys) i.dataset.keys = c.keys;
    if (c.accent && el.dataset.plan) i.dataset.accent = `${c.accent}:at`;
    el.after(i);
  }

  const spinAxis = V(0, 0, 1);
  return {
    scene, camera, tone: 'light',
    events: Object.fromEntries(Object.entries(plan).map(([a, [b]]) => [a, b * beat])),
    update(lt) {
      const b = lt / beat;
      const { h } = cameraAt(lt);
      const wide = Math.max(h * Math.max(aspect, 1) * 0.95, h * 0.95) + 2;
      const texel = (wide * 2) / 2048;
      const tx = Math.round(look.x / texel) * texel, tz = Math.round(look.z / texel) * texel;
      sun.target.position.set(tx, 0, tz); sun.position.set(tx, 0, tz).addScaledVector(SUN, 40);
      Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 1, far: 90 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.target.updateMatrixWorld();
      catcher.scale.set(wide * 5, wide * 5, 1); catcher.position.set(tx, 0.006, tz);
      updatePile(b); updateAsk(b); updateMachine(b); updateMake(b); updateGate(b); updateLaunch(b);
      const s = heroAt(b);
      hero.visible = s.seen;
      hero.position.copy(s.p);
      if (s.morph > 0.5) hero.position.y -= s.sq * R;
      hero.scale.set(1 + s.sq * 0.5 - s.stretch * 0.5, 1 - s.sq + s.stretch, 1 + s.sq * 0.5 - s.stretch * 0.5);
      heroMesh.morphTargetInfluences[0] = s.morph;
      band.visible = s.morph > 0.9;
      band.scale.setScalar(smooth(s.morph, 0.9, 1) || 0.001);
      heroSpin.quaternion.setFromAxisAngle(spinAxis, s.morph >= 1 ? s.roll : -TAU * s.morph);
    },
    // how far the picture moves, in pixels, between two moments: motion blur is made from this
    travel(a, c) {
      const probe = (t) => { cameraAt(t); return [look.clone(), heroAt(t / beat).p]; };
      const [spot, ball0] = probe(a);
      const on = (p) => { const q = p.clone().project(camera); return [q.x * W / 2, q.y * H / 2]; };
      const [s0, b0] = [on(spot), on(ball0)], h0 = camera.position.distanceTo(look);
      const ball1 = probe(c)[1];
      const [s1, b1] = [on(spot), on(ball1)], h1 = camera.position.distanceTo(look);
      const zoom = Math.abs(Math.log(h1 / h0)) * Math.hypot(W, H) / 2;
      return Math.max(Math.hypot(s1[0] - s0[0], s1[1] - s0[1]), heroAt(a / beat).seen ? Math.hypot(b1[0] - b0[0], b1[1] - b0[1]) : 0, zoom);
    },
  };
};
"""
