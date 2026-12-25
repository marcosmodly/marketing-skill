'use strict';
/*
 * The recorded sound kit: real instruments and real objects (sounds/), and what it takes to play
 * them. score.js plays the music with it, foley.js the sound effects.
 *
 * Every sound has several takes. Playing one picks the take recorded nearest the strength asked
 * for, never the same take twice running, because a note repeated exactly is the first thing that
 * makes music sound made by a machine. Each take also knows its sync point (where the ear hears
 * the attack, or where a swell lands), so "at 3.2 seconds" means the hit is heard at 3.2.
 *
 * The packs are Opus files, decoded by the ffmpeg the renderer needs anyway. Credits and licences
 * (all CC0) are in sounds/CREDITS.md.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SR = 48000;
const DIR = path.join(__dirname, 'sounds');

let kit = null;
const tapes = new Map();

function index() {
  if (!kit) kit = JSON.parse(fs.readFileSync(path.join(DIR, 'kit.json'), 'utf8'));
  return kit;
}

/** Decodes a pack to stereo samples. Packs open with a click at a known place, which is how a
 *  decoder that trims the start differently still comes out lined up to the sample. */
function tape(name) {
  if (tapes.has(name)) return tapes.get(name);
  const { packs, marker } = index();
  const file = path.join(DIR, packs[name].file);
  const channels = packs[name].channels;
  const run = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', String(channels), '-ar', String(SR), 'pipe:1'], { maxBuffer: 2 ** 30 });
  if (run.error || run.status !== 0) {
    throw new Error(`couldn't read the recorded sounds (${file}): ${run.error ? run.error.message : String(run.stderr).trim()}`);
  }
  const all = new Float32Array(run.stdout.buffer, run.stdout.byteOffset, Math.floor(run.stdout.length / 4));
  const n = Math.floor(all.length / channels);
  const L = new Float32Array(n);
  const R = channels === 2 ? new Float32Array(n) : L;
  for (let i = 0; i < n; i++) {
    L[i] = all[i * channels];
    if (channels === 2) R[i] = all[i * channels + 1];
  }
  let at = 0;
  for (let i = 1; i < marker * 2; i++) if (Math.abs(L[i]) > Math.abs(L[at])) at = i;
  const shift = at - marker;
  if (Math.abs(shift) > 2400) throw new Error(`${file} doesn't look like a sound pack`);
  const made = { L, R, shift };
  tapes.set(name, made);
  return made;
}

/** Every take of a sound: its samples, sync point, pitch, strength, and the gain that brings it to
 *  the kit's common loudness. */
const loaded = new Map();
function takes(sound) {
  if (loaded.has(sound)) return loaded.get(sound);
  const entry = index().sounds[sound];
  if (!entry) throw new Error(`there's no sound called "${sound}" in the kit`);
  const { L, R, shift } = tape(entry.pack);
  const list = entry.takes.map(([start, length, sync, note, vel, gain], i) => ({
    id: `${sound}${i}`, L: L.subarray(start + shift, start + shift + length), R: R.subarray(start + shift, start + shift + length), sync, note, vel, gain,
  }));
  loaded.set(sound, list);
  return list;
}

const sounds = () => Object.keys(index().sounds);

/** Whether the kit is here and ffmpeg can read it; soundtracks fall back to synthesis when not. */
let works = null;
function ready() {
  if (works === null) {
    try {
      tape('foley');
      works = true;
    } catch {
      works = false;
    }
  }
  return works;
}

// ---------- chance ----------

/** Seeded, so a page always renders the same soundtrack. */
function chance(seed) {
  let s = seed >>> 0;
  const u = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    u,
    /** normally distributed, held within two deviations */
    n: (sd = 1) => sd * Math.max(-2, Math.min(2, Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u()))),
    pick: (list) => list[Math.floor(u() * list.length)],
  };
}

const hash = (text) => [...String(text)].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

/** Picks takes: nearest pitch, nearest strength, never the last one played. */
class Hands {
  constructor(seed) {
    this.rng = chance(seed);
    this.last = new Map();
  }

  take(sound, vel = 0.8, note = null) {
    let list = takes(sound);
    if (note !== null) {
      const near = Math.min(...list.map((t) => Math.abs(t.note - note)));
      list = list.filter((t) => Math.abs(t.note - note) < near + 0.7);
    }
    const gap = Math.min(...list.map((t) => Math.abs(t.vel - vel)));
    let close = list.filter((t) => Math.abs(t.vel - vel) < gap + 0.13);
    const fresh = close.filter((t) => t.id !== this.last.get(sound));
    if (fresh.length) close = fresh;
    else if (list.length > 1) close = list.filter((t) => t.id !== this.last.get(sound));
    const t = this.rng.pick(close);
    this.last.set(sound, t.id);
    return t;
  }
}

// ---------- mixing ----------

const db = (x) => 10 ** (x / 20);
/** How loud a strength plays: a hit at half strength is about 9 dB down, a ghost note about 20. */
const touch = (vel) => 30 * Math.log10(Math.max(0.05, Math.min(1.2, vel)));

class Bus {
  constructor(n) {
    this.L = new Float32Array(n);
    this.R = new Float32Array(n);
  }

  get length() { return this.L.length; }

  /**
   * Plays a take so its sync point lands at `time`.
   * gain in dB; pan -1 to 1; rate to retune it (2 = an octave up); dur: when to let the note go,
   * in seconds after the sync point, and release: how long it then takes to die away;
   * sends: other buses to feed as well, as [bus, dB] pairs; reverse plays it backwards, landing on
   * its attack; shape(x) multiplies the sound along its length, x from 0 to 1.
   */
  play(take, time, { gain = 0, pan = 0, rate = 1, dur = Infinity, release = 0.12, sends = [], reverse = false, shape = null, width = 1, from = 0 } = {}) {
    const g = db(take.gain + gain);
    const a = (Math.max(-1, Math.min(1, pan)) + 1) * Math.PI / 4;
    const gl = g * Math.cos(a) * Math.SQRT2;
    const gr = g * Math.sin(a) * Math.SQRT2;
    const n = take.L.length;
    const sync = reverse ? n - 1 - take.sync : take.sync;
    const start = Math.round((time * SR) - (sync - from) / rate);
    const count = Math.floor((n - 2 - from) / rate);
    const off = Number.isFinite(dur) ? Math.round((sync - from) / rate + dur * SR) : Infinity;
    const fall = Math.exp(-6.9 / (release * SR)); // 60 dB down after `release`
    const outs = [[this, 1], ...sends.map(([bus, level]) => [bus, db(level)])];
    let hold = 1;
    const mid = (1 + width) / 2;
    const side = (1 - width) / 2;
    for (let i = 0; i < count; i++) {
      const at = start + i;
      if (at >= this.L.length) break;
      if (i > off) {
        hold *= fall;
        if (hold < 0.0008) break;
      }
      if (at < 0) continue;
      let p = from + i * rate;
      if (reverse) p = n - 1 - p;
      let l;
      let r;
      const k = Math.floor(p);
      const f = p - k;
      if (f < 1e-6) {
        l = take.L[k];
        r = take.R[k];
      } else {
        l = hermite(take.L, k, f, n);
        r = take.R === take.L ? l : hermite(take.R, k, f, n);
      }
      let v = hold;
      if (shape) v *= shape(i / count);
      const ll = (l * mid + r * side) * gl * v;
      const rr = (r * mid + l * side) * gr * v;
      for (const [bus, level] of outs) {
        bus.L[at] += ll * level;
        bus.R[at] += rr * level;
      }
    }
    return this;
  }

  /** Mixes another bus into this one. */
  mix(bus, level = 0) {
    const g = db(level);
    for (let i = 0; i < this.L.length; i++) {
      this.L[i] += bus.L[i] * g;
      this.R[i] += bus.R[i] * g;
    }
    return this;
  }

  /** Multiplies the bus by a level that changes over time. */
  ride(levelAt) {
    const step = 64;
    let a = levelAt(0);
    for (let i = 0; i < this.L.length; i += step) {
      const b = levelAt((i + step) / SR);
      for (let k = 0; k < step && i + k < this.L.length; k++) {
        const g = a + (b - a) * (k / step);
        this.L[i + k] *= g;
        this.R[i + k] *= g;
      }
      a = b;
    }
    return this;
  }
}

// Four-point interpolation, for playing a take at another pitch.
function hermite(x, k, f, n) {
  const a = x[k > 0 ? k - 1 : 0];
  const b = x[k];
  const c = x[k + 1 < n ? k + 1 : n - 1];
  const d = x[k + 2 < n ? k + 2 : n - 1];
  const c1 = 0.5 * (c - a);
  const c2 = a - 2.5 * b + 2 * c - 0.5 * d;
  const c3 = 0.5 * (d - a) + 1.5 * (b - c);
  return ((c3 * f + c2) * f + c1) * f + b;
}

/** A second-order filter (RBJ cookbook), run in place over a bus. */
function filter(bus, type, freq, q = 0.707, gain = 0) {
  const w = 2 * Math.PI * Math.min(freq, SR * 0.45) / SR;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = 10 ** (gain / 40);
  let b0; let b1; let b2; let a0; let a1; let a2;
  if (type === 'low') { b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = b0; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; }
  else if (type === 'high') { b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = b0; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; }
  else if (type === 'band') { b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; }
  else if (type === 'peak') { b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A; }
  else if (type === 'highshelf') {
    const s = 2 * Math.sqrt(A) * alpha;
    b0 = A * ((A + 1) + (A - 1) * cos + s); b1 = -2 * A * ((A - 1) + (A + 1) * cos); b2 = A * ((A + 1) + (A - 1) * cos - s);
    a0 = (A + 1) - (A - 1) * cos + s; a1 = 2 * ((A - 1) - (A + 1) * cos); a2 = (A + 1) - (A - 1) * cos - s;
  } else if (type === 'lowshelf') {
    const s = 2 * Math.sqrt(A) * alpha;
    b0 = A * ((A + 1) - (A - 1) * cos + s); b1 = 2 * A * ((A - 1) - (A + 1) * cos); b2 = A * ((A + 1) - (A - 1) * cos - s);
    a0 = (A + 1) + (A - 1) * cos + s; a1 = -2 * ((A - 1) + (A + 1) * cos); a2 = (A + 1) + (A - 1) * cos - s;
  } else throw new Error(`unknown filter ${type}`);
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
  for (const x of [bus.L, bus.R]) {
    let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = y;
      x[i] = y;
    }
  }
  return bus;
}

/**
 * A room for instruments that weren't recorded together to share: eight echoing paths of unequal
 * length feeding each other, darker with every bounce, after a handful of first reflections.
 * seconds: how long it rings; size scales the paths; before: the gap before the first echo.
 */
function room(input, { seconds = 0.9, size = 1, before = 0.012, damp = 0.35, low = 180 } = {}) {
  const n = input.length;
  const out = new Bus(n);
  const lengths = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797].map((d) => Math.round(d * size));
  const lines = lengths.map((d) => new Float32Array(d));
  const at = new Int32Array(8);
  const gains = lengths.map((d) => 10 ** (-3 * d / (seconds * SR)));
  const lp = new Float32Array(8);
  const v = new Float32Array(8);
  const pre = Math.max(1, Math.round(before * SR));
  const early = [[0.0043, 0.8, 0], [0.0091, 0.62, 1], [0.0137, 0.55, 0], [0.0193, 0.45, 1], [0.0271, 0.36, 0], [0.0349, 0.3, 1]]
    .map(([t, g, side]) => [Math.round(t * size * SR), g, side]);
  for (let i = 0; i < n; i++) {
    const inL = i >= pre ? input.L[i - pre] : 0;
    const inR = i >= pre ? input.R[i - pre] : 0;
    let sum = 0;
    for (let k = 0; k < 8; k++) {
      const y = lines[k][at[k]];
      lp[k] += (1 - damp) * (y - lp[k]);
      v[k] = lp[k] * gains[k];
      sum += v[k];
    }
    sum *= 0.25; // a Householder mix: every path feeds every other, without gaining energy
    for (let k = 0; k < 8; k++) {
      lines[k][at[k]] = (k % 2 ? inR : inL) * 0.5 + v[k] - sum;
      if (++at[k] === lengths[k]) at[k] = 0;
    }
    let l = v[0] - v[2] + v[4] - v[6];
    let r = v[1] - v[3] + v[5] - v[7];
    for (const [d, g, side] of early) {
      if (i < pre + d) continue;
      if (side) r += input.R[i - pre - d] * g * 0.5 + input.L[i - pre - d] * g * 0.2;
      else l += input.L[i - pre - d] * g * 0.5 + input.R[i - pre - d] * g * 0.2;
    }
    out.L[i] = l;
    out.R[i] = r;
  }
  return filter(filter(out, 'high', low), 'low', 9000);
}

module.exports = { SR, index, sounds, takes, ready, chance, hash, Hands, Bus, filter, room, db, touch };
