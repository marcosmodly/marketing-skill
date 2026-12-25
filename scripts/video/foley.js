'use strict';
/*
 * Sound effects from recordings: real clicks, keys, cloth, air, wood, bells and drums (kit.js,
 * sounds/), placed the way a sound editor places them.
 *
 * - Every sound has a sync point, and that is what lands on the moment: a click on its click, a
 *   riser's end on the reveal, a whoosh's loudest point where the thing on screen moves fastest.
 *   render.js measures the movement (trackCues) and passes it in, so the whoosh also lasts as long
 *   as the move does and crosses the speakers with it.
 * - Two layers where one is thin: a body and a texture. Not five.
 * - Takes vary, and a sound heard several times in a row steps back a little each time.
 * - Each effect is set just loud enough to be heard over the music at that moment, by comparing
 *   the two band by band, the way a mixer rides a fader. A click over a drum fill needs more than
 *   the same click over a held note, and an effect in a silence needs very little.
 *
 * Comic and 8-bit sounds (scratch, horn, fail, buzzer, glitch, coin, jump, powerup, blip, hurt)
 * aren't recordings: soundtrack.js synthesizes those, and all of these when the kit can't be read.
 */
const { SR, Hands, Bus, filter, room, hash, db } = require('./kit');

// How loud each effect should be heard, in LUFS over its loudest 150 ms, next to music at -18.
// Small things sit well under the music and hits a little over it.
const HEARD = {
  click: -26, tap: -28, tick: -28, key: -30, typing: -29, pop: -26, snap: -25, clink: -26, ticks: -29,
  swish: -28, paper: -27, cloth: -28, breath: -28, pencil: -29, whoosh: -24,
  ping: -25, ding: -24, chime: -24, shutter: -25, cash: -23,
  knock: -22, thud: -20, clap: -20, stomp: -17, impact: -17, rimshot: -20, bass: -18, boom: -14, hit: -13,
  riser: -21, swell: -21, reverse: -21, rumble: -21, drumroll: -21,
};

// What stands in for the sounds only recordings can make, when the kit can't be read.
const STAND_IN = {
  tap: 'tick', key: 'tick', snap: 'click', clink: 'ding', ticks: 'tick', paper: 'swish', cloth: 'swish', breath: 'swish', pencil: 'swish',
  knock: 'impact', thud: 'impact', clap: 'impact', stomp: 'impact', hit: 'boom', swell: 'riser', rumble: 'riser',
};
const MOVES = ['whoosh', 'swish', 'paper', 'cloth', 'breath'];
// The ones that go on for a while, or build into their moment.
const LASTING = ['typing', 'ticks', 'pencil', 'riser', 'swell', 'reverse', 'rumble', 'drumroll'];
/** Whether a sound happens at one moment, the kind an editor puts on the beat. */
const strikes = (sound) => !MOVES.includes(sound) && !LASTING.includes(sound);

// ---------- hearing one sound over another ----------

const BANDS = [[180, 0.7], [500, 0.9], [1300, 0.9], [3200, 0.9], [8000, 0.8]];
const EAR = [0.85, 1, 1.4, 2.4, 2.2]; // how much each band counts, close to the loudness meter's curve
const MASK = 0.18; // music hides an effect in a band until it's about 7 dB under it
const HOP = 480;

/** Power in each band, every 10 ms, averaged over 150 ms. */
function bandPower(bus) {
  const slots = Math.max(1, Math.ceil(bus.L.length / HOP));
  return BANDS.map(([freq, q]) => {
    const x = filter({ L: Float32Array.from(bus.L), R: Float32Array.from(bus.R) }, 'band', freq, q);
    const raw = new Float64Array(slots + 1);
    for (let i = 0; i < bus.L.length; i++) raw[Math.floor(i / HOP) + 1] += (x.L[i] ** 2 + x.R[i] ** 2) / HOP;
    for (let k = 1; k <= slots; k++) raw[k] += raw[k - 1];
    return Float64Array.from({ length: slots }, (_, k) => {
      const a = Math.max(0, k - 7);
      const b = Math.min(slots, k + 8);
      return (raw[b] - raw[a]) / 15;
    });
  });
}

const sum = (list) => list.reduce((s, v) => s + v, 0);

/** The gain in dB that makes an effect heard at `target` over whatever the music is doing. */
function gainToHear(fx, music, startSlot, target) {
  const slots = fx[0].length;
  let top = 0;
  let at = 0;
  for (let k = 0; k < slots; k++) {
    const p = sum(fx.map((band, b) => band[k] * EAR[b]));
    if (p > top) { top = p; at = k; }
  }
  if (!top) return null;
  const alone = target - 10 * Math.log10(top);
  if (!music) return alone;
  const f = fx.map((band) => band[at]);
  const m = music.map((band) => band[Math.max(0, Math.min(band.length - 1, startSlot + at))]);
  const want = 10 ** (target / 10);
  let lo = alone - 1;
  let hi = alone + 9; // past this it would jump out of the mix, so it's as loud as it gets
  for (let i = 0; i < 24; i++) {
    const g = (lo + hi) / 2;
    const heard = sum(f.map((p, b) => EAR[b] * Math.max(0, p * 10 ** (g / 10) - MASK * m[b])));
    if (heard < want) lo = g; else hi = g;
  }
  return (lo + hi) / 2;
}

// ---------- the sounds ----------

class Stage {
  constructor(hands, cue, tonic) {
    this.hands = hands;
    this.rng = hands.rng;
    this.cue = cue;
    this.tonic = tonic;
    this.before = 0;
    this.layers = [];
  }

  /** One recording, `gain` dB against the others in this effect, `at` seconds from the cue. `skip`: start
   *  that many seconds into it, still on the cue, so a long recording doesn't open the same way each time. */
  put(sound, { at = 0, gain = 0, vel = 0.7, note = null, rate = 1, skip = 0, ...o } = {}) {
    const take = this.hands.take(sound, vel, note);
    const speed = rate * (note !== null && take.note !== null ? 2 ** ((note - take.note) / 12) : 1 + this.rng.n(0.012));
    if (skip) {
      const long = (take.L.length - 2 - take.sync) / SR - skip;
      at -= skip / speed;
      o = { ...o, from: take.sync + Math.round(skip * SR), dur: (o.dur ?? Infinity) + skip / speed, shape: (x) => Math.min(1, (x * long) / 0.004) };
    }
    this.layers.push({ take, at, o: { gain, rate: speed, pan: Array.isArray(this.cue.pan) ? 0 : this.cue.pan || 0, ...o } });
  }

  /** The home note or the fifth over it, in a range the instrument sounds good in. */
  note(step, low) {
    let n = this.tonic + step;
    while (n < low) n += 12;
    while (n >= low + 12) n -= 12;
    return n;
  }

  /**
   * Something moving through the air: `up` seconds of approach, loudest on the sync point, `down`
   * seconds of leaving, travelling from one side to the other if the picture does.
   */
  sweep(sound, { at, up, down, gain = 0, rate = 1, vel = 0.7 }) {
    const take = this.hands.take(sound, vel);
    const speed = rate * (1 + this.rng.n(0.03));
    const long = (take.L.length - 2) / speed / SR;
    const sync = take.sync / speed / SR;
    const env = (x) => {
      const tau = x * long - sync;
      const p = tau < 0 ? 1 + tau / (up * 1.15) : 1 - tau / (down * 1.3);
      return p <= 0 ? 0 : p ** 1.4;
    };
    const [a, b] = Array.isArray(this.cue.pan) ? this.cue.pan : [this.cue.pan || 0, this.cue.pan || 0];
    const o = { gain, rate: speed, width: 0.35 }; // narrow, so it can be heard crossing
    if (Math.abs(a - b) < 0.1) this.layers.push({ take, at, o: { ...o, pan: a, shape: env } });
    else {
      const across = (x) => Math.max(0, Math.min(1, (x * long - sync + up) / (up + down)));
      this.layers.push({ take, at, o: { ...o, pan: a, shape: (x) => env(x) * Math.cos(across(x) * Math.PI / 2) } });
      this.layers.push({ take, at, o: { ...o, pan: b, shape: (x) => env(x) * Math.sin(across(x) * Math.PI / 2) } });
    }
  }
}

// Each sound's layers. cue.move, when the page's movement was measured: { peak, up, down, size },
// in seconds from the cue, and size as a share of the frame.
const RECIPES = {
  click(s) { s.put('mouse'); s.put('mouse', { at: 0.085 + s.rng.u() * 0.03, gain: -6, rate: 1.12 }); },
  tap(s) { s.put('tap', { rate: 1.15 }); },
  tick(s, k) { s.put('tap', { rate: [1.35, 1.2, 1.42, 1.27][k % 4] }); s.put('woodblock', { gain: -13, vel: 0.4, rate: 1.1 }); },
  key(s) { s.high = 130; s.put('key'); },
  ticks(s) { const d = s.cue.dur || 0.8; for (let t = 0; t < d - 0.1; t += 0.72) s.put('tickroll', { at: t, dur: Math.min(0.75, d - t), release: 0.05 }); },
  pop(s, k) { s.put('mouthpop', { rate: 1 + 0.07 * Math.min(5, k) }); s.put('tap', { gain: -9, rate: 1.5 }); },
  snap(s) { s.put('snap'); },
  clink(s) { s.put('clink'); },
  pencil(s) { s.put('pencil', { dur: s.cue.dur || 0.7, release: 0.08, skip: 0.02 + s.rng.u() * 0.4 }); },
  knock(s) { s.put('thud', { vel: 0.6 }); s.put('thud', { at: 0.17, vel: 0.6, gain: -2 }); },
  thud(s) { s.put('thud', { vel: 0.8 }); s.put('cloth', { gain: -12 }); },
  clap(s) { for (const [i, pan] of [-0.4, 0, 0.45].entries()) s.put('clap', { at: 0.004 * i, pan, gain: -4 * (i % 2), vel: 0.8 }); },
  stomp(s) { s.put('bassdrum', { vel: 0.9, dur: 0.5, release: 0.3 }); s.put('kick', { vel: 1, gain: -3 }); s.put('thud', { gain: -8, vel: 0.8 }); },

  swish(s) { move(s, 0.3, [['breath', 0], ['cloth', -7]], { high: 380 }); },
  cloth(s) { move(s, 0.4, [['cloth', 0]], {}); },
  paper(s) { move(s, 0.35, [['paper', 0]], {}); },
  breath(s) { move(s, 0.45, [['breath', 0]], {}); },
  whoosh(s) {
    const m = s.cue.move;
    const big = m ? m.size > 0.4 : true;
    move(s, 0.5, m && m.up + m.down > 0.85 ? [['longair', 0], ['air', -5]] : [['air', 0], [s.rng.u() < 0.5 ? 'paper' : 'cloth', big ? -11 : -7]], big ? { high: 60 } : { high: 240, rate: 1.18 });
  },

  ping(s) {
    s.put('marimba', { note: s.note(7, 74), vel: 0.6 }); s.put('vibes', { note: s.note(7, 74), gain: -5, dur: 0.5, release: 0.4 });
    s.put('marimba', { at: 0.105, note: s.note(0, 79), vel: 0.7 }); s.put('vibes', { at: 0.105, note: s.note(0, 79), gain: -4, dur: 0.8, release: 0.6 });
  },
  ding(s) { s.put('smallbell'); s.put('glock', { note: s.note(0, 84), gain: -5, dur: 1.2, release: 0.6 }); },
  chime(s) { s.put('handchime', { note: s.note(7, 76) }); s.put('handchime', { at: 0.11, note: s.note(0, 81), gain: 1 }); s.put('glock', { at: 0.11, note: s.note(0, 84), gain: -12 }); },
  shutter(s) { s.put('mouse', { rate: 0.62 }); s.put('ratchet', { gain: -9, dur: 0.02, release: 0.03 }); s.put('mouse', { at: 0.075, rate: 0.74, gain: -2 }); s.put('key', { at: 0.08, gain: -4 }); },
  cash(s) { s.put('ratchet', { dur: 0.1, release: 0.05, gain: -4 }); s.put('smallbell', { at: 0.13, gain: 1 }); s.put('clink', { at: 0.17, gain: -3 }); s.put('clink', { at: 0.26, gain: -8, rate: 1.15 }); },
  typing(s) {
    // A person's typing isn't a metronome: keys bunch up, a word ends with a longer gap, and the
    // space bar and return sound heavier than the letters.
    s.high = 130; // the desk under the keyboard, which booms
    const keys = s.cue.keys && s.cue.keys.length ? s.cue.keys : null;
    if (keys) { for (const t of keys) s.put('key', { at: t + s.rng.n(0.006), gain: s.rng.n(1.6), pan: (s.cue.pan || 0) + s.rng.n(0.08) }); return; }
    const d = s.cue.dur || 0.9;
    let word = 0;
    for (let t = 0; t < d - 0.02;) {
      const end = ++word > 3 + s.rng.u() * 4;
      s.put('key', { at: t, gain: end ? 1.5 : s.rng.n(1.8), rate: end ? 0.86 : 1, pan: (s.cue.pan || 0) + s.rng.n(0.1) });
      if (end) word = 0;
      t += (end ? 0.15 : 0.075) * (1 + s.rng.n(0.25));
    }
  },

  impact(s) { s.put('bassdrum', { vel: 0.85, dur: 0.22, release: 0.22 }); s.put('framemuted', { gain: -1, vel: 0.9 }); s.put('thud', { gain: -5, vel: 0.8 }); s.put('slapstick', { gain: -11 }); }, // the slap is what a phone can play
  boom(s) { s.put('boomdrum', { vel: 0.9 }); s.put('bassdrum', { gain: -2, vel: 1 }); s.put('pianolow', { gain: -6, note: s.note(0, 21), dur: 1.6, release: 1.2 }); s.put('thud', { gain: -7, vel: 0.8 }); s.put('framedrum', { gain: -6, vel: 0.9 }); },
  hit(s) { s.put('boomdrum', { vel: 1 }); s.put('bassdrum', { vel: 1 }); s.put('tomlow', { gain: -5, vel: 0.9 }); s.put('pianolow', { gain: -5, note: s.note(0, 21), dur: 2.4, release: 1.4 }); s.put('crash', { gain: -7, vel: 0.9 }); },
  bass(s) { s.put('bassslide', { rate: 0.7 }); s.put('boomdrum', { gain: -5, vel: 0.7 }); },
  rimshot(s) { s.put('snare', { vel: 0.7 }); s.put('tomlow', { at: 0.17, vel: 0.8, gain: 1 }); s.put('kick', { at: 0.36, vel: 0.8 }); s.put('crash', { at: 0.36, vel: 0.7, gain: -5, dur: 1, release: 0.8 }); },

  // These build into the cue, so cue them on the reveal.
  riser(s) {
    const d = s.cue.dur || 1.4;
    s.put('swell', { vel: d > 3 ? 0.9 : d > 1.9 ? 0.7 : 0.5, dur: 0.12, release: 0.35 });
    s.put('violintrem', { at: -d + 0.15, note: s.note(7, 67), gain: -6, dur: d - 0.17, release: 0.08, shape: (x) => Math.min(1, 0.06 + (x * 4.4 / d) ** 2) });
  },
  swell(s) { const d = s.cue.dur || 1.4; s.put('swell', { vel: d > 3 ? 0.9 : d > 1.9 ? 0.7 : 0.5, dur: 0.4, release: 1.2 }); },
  reverse(s) { const d = Math.min(3, s.cue.dur || 1); s.put('crash', { reverse: true, vel: 0.8, last: d }); s.put('pianolow', { reverse: true, gain: -7, note: s.note(0, 27), last: d }); },
  rumble(s) { const d = Math.min(3.9, s.cue.dur || 2); s.put('drumrub', { from: Math.floor((4 - d) * SR), dur: 0.05, release: 0.4 }); },
  // and this one starts on it and builds for 1.5 seconds
  drumroll(s) { const d = s.cue.dur || 1.5; s.put('snareroll', { vel: 0.8, dur: d, release: 0.05, shape: (x) => 0.18 + 0.82 * Math.min(1, x * 4.2 / d) ** 1.5 }); },
};

/** A move: one or two recordings shaped to it. Without a measured movement, a plain one of `usual` seconds. */
function move(s, usual, layers, { high = 0, rate = 1 }) {
  const m = s.cue.move || { peak: s.cue.on ? 0 : usual * 0.25, up: usual * 0.4, down: usual * 0.6 };
  const d = s.cue.dur ? s.cue.dur / (m.up + m.down) : 1;
  // the ear needs a little run-up before the loudest point, even when the picture starts at full speed
  const up = Math.max(0.09, Math.min(1.2, m.up * d));
  const down = Math.max(0.12, Math.min(1.4, m.down * d));
  s.high = high;
  for (const [sound, gain] of layers) s.sweep(sound, { at: m.peak * d, up, down, gain, rate });
}

/**
 * Plays every cue that has a recording.
 *
 * @param {Array<{sound: string, time: number, dur?: number, pan?: number|number[], level?: number,
 *          keys?: number[], move?: {peak: number, up: number, down: number, size: number}}>} cues
 * @param {{duration: number, tonic?: number, music?: {L, R}|null, seed?: string}} opts  tonic: the
 *        music's home note, 0 (C) to 11; music: what the effects have to be heard over, at -18 LUFS
 * @returns {{bus: Bus, rest: object[], placed: object[]}} rest: cues that need synthesizing
 */
function playFoley(cues, { duration, tonic = 0, music = null, seed = '' }) {
  const n = Math.floor(duration * SR);
  const bus = new Bus(n);
  const hands = new Hands(hash(`foley|${seed}`));
  const under = music ? bandPower(music) : null;
  // how loud the music is around a moment, against its loudest stretches
  const lift = under ? Float64Array.from(under[0], (_, k) => sum(under.map((band, b) => band[k] * EAR[b]))) : null;
  const loud = lift ? [...lift].sort((a, b) => a - b)[Math.floor(lift.length * 0.8)] : 0;
  const rest = [];
  const placed = [];
  const last = new Map();
  for (const cue of [...cues].sort((a, b) => a.time - b.time)) {
    if (!RECIPES[cue.sound]) { rest.push(cue); continue; }
    if (cue.time >= duration) continue;
    // the third pop in a row climbs and steps back; one on its own does neither
    const before = last.get(cue.sound);
    const run = before && cue.time - before.time < 1.2 ? before.run + 1 : 0;
    last.set(cue.sound, { time: cue.time, run });

    const s = new Stage(hands, cue, tonic);
    RECIPES[cue.sound](s, run);
    // played on its own first, to hear how loud it is
    let from = Infinity;
    let to = 0;
    for (const l of s.layers) {
      const { take, at, o } = l;
      const length = take.L.length;
      const sync = o.reverse ? length - 1 - take.sync : take.sync;
      if (o.last) o.from = Math.max(0, sync - Math.round(o.last * SR * o.rate));
      l.start = at - (sync - (o.from || 0)) / o.rate / SR;
      const stop = Number.isFinite(o.dur) ? at + o.dur + (o.release || 0.12) : at + (length - sync) / o.rate / SR;
      from = Math.min(from, l.start);
      to = Math.max(to, stop);
    }
    from = Math.floor((cue.time + from) * SR / HOP) * HOP / SR - 0.01;
    const own = new Bus(Math.ceil((cue.time + to - from + 0.05) * SR));
    for (const { take, at, o } of s.layers) own.play(take, cue.time + at - from, o);
    if (s.high) filter(own, 'high', s.high);

    const slot = Math.round(from * SR / HOP);
    let target = HEARD[cue.sound] + (cue.level || 0) - 1.3 * Math.min(4, run);
    if (lift) { // a quiet stretch of music asks for quieter effects
      const here = lift[Math.max(0, Math.min(lift.length - 1, Math.round(cue.time * SR / HOP)))];
      target += Math.max(-5, Math.min(0, 0.35 * 10 * Math.log10((here + 1e-9) / (loud + 1e-9))));
    }
    const gain = gainToHear(bandPower(own), under, slot, target);
    if (gain === null) continue;
    const g = db(gain);
    const start = Math.round(from * SR);
    for (let i = Math.max(0, -start); i < own.length && start + i < n; i++) {
      bus.L[start + i] += own.L[i] * g;
      bus.R[start + i] += own.R[i] * g;
    }
    placed.push({ sound: cue.sound, time: cue.time, gain: Math.round(gain * 10) / 10, move: cue.move || null });
  }
  // recorded close, so give them the walls the picture has
  const air = room(bus, { seconds: 0.4, size: 0.6, damp: 0.45, before: 0.006 });
  bus.mix(air, -13);
  return { bus, rest, placed };
}

module.exports = { playFoley, RECORDED: Object.keys(RECIPES), STAND_IN, MOVES, strikes, bandPower };
