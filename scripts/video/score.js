'use strict';
/*
 * Scores a video with recorded instruments: a drummer in a room, an upright and an electric bass,
 * an old upright piano, a string section, mallets, hand percussion (kit.js, sounds/).
 *
 * It works the way a composer does with a finished cut. First it finds the tempo that lands the
 * most cuts on a beat. Then it writes the bars around the picture: a sparse intro, a build, a held
 * breath before the drop, the groove, a thinner stretch where the page asks for one, and a last
 * hit that rings out on its own. Nothing is a loop. Patterns are written over four bars with their
 * own fills, players vary their touch and timing, and a moment marked data-hit gets an accent
 * played on it, with the groove making way.
 *
 * Six styles, for <body data-music="...">:
 *   percussion  stomps, group claps, sticks and toms over a bass riff: launches, hype, type-led films
 *   jazz        walking upright bass, ride cymbal, finger snaps, piano: wit, food, confident brands
 *   soul        electric bass, a tight kit, tambourine, piano chops: upbeat, friendly, retail
 *   piano       a soft upright piano, cello and violins: founder stories, testimonials, care
 *   strings     short bows over concert drums: reveals, big claims, drama
 *   mallets     marimba, plucked strings, snaps and a shaker: how-tos, playful products
 */
const { SR, Hands, Bus, filter, room, hash, ready, db } = require('./kit');
const desk = require('./mix');

const STYLES = {
  percussion: { bpm: 108, range: [96, 124], mode: 'minor', key: 'A', ring: 2.4, about: 'stomps, group claps, sticks and toms over a bass riff' },
  jazz: { bpm: 126, range: [112, 144], mode: 'minor', key: 'D', ring: 2.6, swing: 0.3, about: 'walking upright bass, ride cymbal, finger snaps, piano' },
  soul: { bpm: 104, range: [94, 116], mode: 'major', key: 'C', ring: 2.0, about: 'electric bass, a tight kit, tambourine, piano chops' },
  piano: { bpm: 76, range: [66, 88], mode: 'major', key: 'F', ring: 3.6, about: 'a soft upright piano, cello and violins' },
  strings: { bpm: 126, range: [112, 140], mode: 'minor', key: 'A', ring: 3.0, about: 'short bows over concert drums' },
  mallets: { bpm: 108, range: [98, 122], mode: 'major', key: 'G', ring: 2.0, about: 'marimba, plucked strings, snaps and a shaker' },
};

const PITCH = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
const STRENGTH = { X: 1, x: 0.76, o: 0.48, g: 0.2 };
const LOGO = 3; // the hook's first notes, as many as the sonic logo plays before home

// ---------- who plays, and where they stand ----------
// gain: level in the mix, dB. pan: where they stand. lag: ms behind (or ahead of) the beat, which
// is most of what "feel" is. loose: how much their timing wanders, ms. part: what makes way for an
// accent on the same moment.

const PLAYERS = {
  kick: { bus: 'feet', gain: 3, lag: 0, loose: 2.5, part: 'low' },
  snare: { bus: 'drums', gain: 0, lag: 5, loose: 3, part: 'mid' },
  rimshot: { bus: 'drums', gain: 0, lag: 5, loose: 3, part: 'mid' },
  stick: { bus: 'drums', gain: -5, lag: 3, loose: 3.5, part: 'mid' },
  flam: { bus: 'drums', gain: -1, lag: 0, loose: 2, part: 'mid' },
  snareroll: { bus: 'drums', gain: -5, lag: 0, loose: 0 },
  hat: { bus: 'drums', gain: -13, lag: -1, loose: 4 },
  hathalf: { bus: 'drums', gain: -12, lag: 0, loose: 4 },
  hatopen: { bus: 'drums', gain: -12, lag: 0, loose: 4 },
  hatfoot: { bus: 'drums', gain: -14, lag: 0, loose: 4 },
  ride: { bus: 'drums', gain: -11, lag: -3, loose: 4 },
  ridebell: { bus: 'drums', gain: -10, lag: 0, loose: 3 },
  crash: { bus: 'drums', gain: -6, lag: 0, loose: 2 },
  tomhigh: { bus: 'drums', gain: -1, pan: -0.25, lag: 0, loose: 4, part: 'mid' },
  tomlow: { bus: 'drums', gain: 1, pan: 0.3, lag: 0, loose: 4, part: 'mid' },
  bassdrum: { bus: 'feet', gain: 3, lag: 0, loose: 3, part: 'low' },
  boomdrum: { bus: 'feet', gain: 3, lag: 0, loose: 0, part: 'low' },
  drumrub: { bus: 'drums', gain: -2, lag: 0, loose: 0 },
  framedrum: { bus: 'feet', gain: 0, pan: 0.2, lag: 0, loose: 4, part: 'low' },
  framemuted: { bus: 'feet', gain: -5, pan: 0.3, lag: 2, loose: 5 },
  cajonbass: { bus: 'feet', gain: 2, lag: 0, loose: 4, part: 'low' },
  cajonslap: { bus: 'drums', gain: -3, pan: -0.15, lag: 3, loose: 4, part: 'mid' },
  clap: { bus: 'claps', gain: -5, lag: 4, loose: 6, part: 'mid' },
  clapsolo: { bus: 'claps', gain: -9, lag: 2, loose: 9, part: 'mid' },
  snap: { bus: 'claps', gain: -10, lag: 3, loose: 6 },
  slapstick: { bus: 'claps', gain: -6, lag: 0, loose: 2, part: 'mid' },
  shakerdown: { bus: 'claps', gain: -18, pan: -0.45, lag: 0, loose: 5 },
  shakerup: { bus: 'claps', gain: -20, pan: -0.45, lag: 0, loose: 5 },
  tambourine: { bus: 'claps', gain: -14, pan: 0.45, lag: 2, loose: 5 },
  woodblock: { bus: 'claps', gain: -12, pan: 0.4, lag: 0, loose: 4 },
  claves: { bus: 'claps', gain: -14, pan: -0.4, lag: 0, loose: 4 },
  triangle: { bus: 'claps', gain: -20, pan: 0.5, lag: 0, loose: 4 },
  swell: { bus: 'claps', gain: -5, lag: 0, loose: 0 },
  cymbal: { bus: 'claps', gain: -6, lag: 0, loose: 0 },
  gong: { bus: 'claps', gain: -10, lag: 0, loose: 0 },
  marktree: { bus: 'claps', gain: -18, pan: -0.3, lag: 0, loose: 0 },
  upright: { bus: 'low', gain: -1, lag: 0, loose: 5 },
  electric: { bus: 'low', gain: -2, lag: 2, loose: 3 },
  electricshort: { bus: 'low', gain: -2, lag: 2, loose: 3 },
  piano: { bus: 'keys', gain: -7, lag: 0, loose: 6 },
  pianolow: { bus: 'keys', gain: -5, lag: 0, loose: 0 },
  pedaldown: { bus: 'keys', gain: -27, lag: 0, loose: 8 },
  pedalup: { bus: 'keys', gain: -29, lag: 0, loose: 8 },
  vibes: { bus: 'keys', gain: -8, pan: 0.2, lag: 3, loose: 6 },
  marimba: { bus: 'keys', gain: -5, pan: -0.15, lag: 0, loose: 4, part: 'mid' },
  handchime: { bus: 'keys', gain: -11, pan: 0.2, lag: 0, loose: 5 },
  glock: { bus: 'keys', gain: -16, pan: 0.3, lag: 0, loose: 5 },
  cellospic: { bus: 'bows', gain: -5, pan: 0.3, lag: 0, loose: 6, part: 'mid' },
  violinspic: { bus: 'bows', gain: -8, pan: -0.35, lag: 0, loose: 7, part: 'mid' },
  violapizz: { bus: 'bows', gain: -5, pan: 0.1, lag: 0, loose: 7, part: 'mid' },
  violinpizz: { bus: 'bows', gain: -8, pan: -0.3, lag: 0, loose: 7 },
  cello: { bus: 'bows', gain: -10, pan: 0.3, lag: 0, loose: 0 },
  violins: { bus: 'bows', gain: -13, pan: -0.3, lag: 0, loose: 0 },
  violintrem: { bus: 'bows', gain: -12, pan: -0.25, lag: 0, loose: 0 },
};

// ---------- tempo ----------

/** The tempo, within what suits the style, that lands the most of the picture's moments on a beat.
 *  moments: [{ time, weight }]; marks: when a sound effect strikes, which sits as well halfway between two
 *  beats as on one (all of them together count for half of what the moments do, so they only settle what the
 *  cuts leave open). The drop always falls on the first beat of a bar. */
function findTempo(style, { drop = 0, moments = [], marks = [], end = null } = {}) {
  const { bpm: usual, range } = STYLES[style];
  const all = [...moments.filter((m) => Math.abs(m.time - drop) > 0.05), ...(end ? [{ time: end, weight: 2 }] : [])];
  const cuts = all.reduce((s, m) => s + (m.weight || 1), 0);
  const strikes = marks.filter((time) => time > 0.2 && Math.abs(time - drop) > 0.05); // (the first frame's isn't on anything)
  all.push(...strikes.map((time) => ({ time, weight: cuts ? Math.min(0.5, cuts / 2 / strikes.length) : 1, per: 2 })));
  if (!all.length) return usual;
  const total = all.reduce((s, m) => s + (m.weight || 1), 0);
  let best = usual;
  let least = Infinity;
  for (let bpm = range[0]; bpm <= range[1] + 1e-9; bpm += 0.25) {
    const beat = 60 / bpm;
    let miss = 0;
    for (const m of all) {
      const steps = (m.time - drop) / beat * (m.per || 1);
      const off = Math.abs(steps - Math.round(steps)) * beat / (m.per || 1);
      miss += (m.weight || 1) * Math.min(1, (off / 0.09) ** 2); // within about 30 ms sounds together
    }
    const cost = miss / total + 0.05 * Math.abs(bpm - usual) / (range[1] - range[0]);
    if (cost < least - 1e-9) { least = cost; best = bpm; }
  }
  return best;
}

/** The accents that are played: in the video, clear of its end, and not on the drop, which is one already. */
const accents = ({ duration, drop = 0, hits = [] }) => hits.filter((h) => h.time >= 0 && h.time < duration - 0.3 && Math.abs(h.time - drop) > 0.08);
/** When the brand's end card comes up, if it's short enough for the last hit to land on it. */
const endCard = ({ duration, card }) => (card && duration - card < 3.8 ? card : null);
/** The tempo buildScore plays its options at: the page's own, or the one that fits its cuts, accents, and
 *  sound effects best. */
function tempoOf(opts) {
  if (opts.bpm) return opts.bpm;
  const moments = [...(opts.cuts || []).map((time) => ({ time, weight: 1 })), ...accents(opts).map((h) => ({ time: h.time, weight: 1.5 }))];
  return findTempo(opts.style, { drop: Math.max(0, opts.drop || 0), moments, marks: opts.marks, end: opts.end || endCard(opts) });
}

// ---------- the plan ----------

/**
 * When the last hit lands, in seconds: where the page says (`end`), on the cut to the brand's end card
 * (`card`, if it isn't up much longer than the hit takes to ring out), or on the beat that leaves the
 * best ring-out. `said` is when the last spoken word ends: the hit stays clear of it, and so does the
 * run-up to it (`lead`, in beats) where there's room.
 */
function landing({ duration, drop, beat, ring, end = null, card = null, said = 0, lead = 0 }) {
  if (end) return end;
  if (card && card > drop + beat && said <= card + 0.1 && duration - card <= Math.max(2.6, ring + 1.2)) return card;
  const ideal = Math.max(drop, duration - ring);
  for (const after of said && said < duration - 0.6 ? [said + lead * beat, said] : [0]) {
    let best = null;
    let least = Infinity;
    for (let k = 0; drop + k * beat <= duration - (after > said ? 0.9 : 0.5); k++) {
      const t = drop + k * beat;
      if (t < after) continue;
      const chopped = Math.max(0, Math.min(1, ring * 0.8) - (duration - t)); // a hit with no room to ring
      const cost = Math.abs(t - ideal) + (k % 4 === 0 ? 0 : k % 4 === 2 ? 0.25 : 0.7) + 4 * chopped;
      if (cost < least) { least = cost; best = t; }
    }
    if (best !== null) return best;
  }
  return Math.max(drop, Math.min(duration - 0.5, said));
}

/**
 * When the sonic logo is played: the hook's first notes (`count` of them) on the eighths leading into the
 * last hit, with home on it. If someone's still speaking there, or the music is stopped, the notes come
 * after the hit instead, over its ring. Returns { times, step, home, before }, or null without room.
 */
function tagTimes({ count, duration, drop, end, beat, said = 0, hush = [], late = 0 }) {
  if (!count) return null;
  const notes = (from, step) => Array.from({ length: count }, (_, i) => from + i * step + ((count - i) % 2 ? late : 0));
  const stopped = (t) => hush.some(([a, z]) => t >= a - 0.03 && t < z - 0.03);
  const into = notes(end - count * beat / 2, beat / 2);
  const lead = into[0] > drop + 0.9 * beat && !into.some(stopped) ? { times: into, step: beat / 2, home: end, before: true } : null;
  if (lead && into[0] >= said - 0.12) return lead;
  const step = Math.min(beat / 2, 0.3); // nobody's keeping time any more, so a slow song needn't be slow here
  const home = end + (count + 1) * step;
  if (home <= duration - 0.8 && end >= said - 0.12) return { times: notes(end + step, step), step, home, before: false };
  return lead;
}

/**
 * How long a narrated video has to run for its music to end well: the last hit goes on the first beat that
 * leaves the sonic logo (`notes` of it) clear of the last word, and then rings, unless it falls on the cut
 * to the brand's end card (`card`), which has the room for that.
 */
function closing({ said, drop, beat, notes = 0, card = false }) {
  const clear = said + Math.max(0.3, (notes * beat) / 2 - 0.1);
  const hit = drop + Math.max(0, Math.ceil((clear - drop) / beat - 1e-6)) * beat;
  return card ? hit : hit + 1.3;
}

/**
 * Lays the video out in bars: what each one is for, and where the music stops and lands. A stretch that
 * thins out (or a full stop) starts and ends on the beat nearest to where the page puts it, so a bar it
 * cuts through is laid out twice, once for each side: `only` says which part of the bar each one plays.
 */
function layOut({ style, duration, drop, breaks, hush = [], intro, bpm, end: wanted, card, said, tag = 0, late = 0, energy }) {
  const beat = 60 / bpm;
  const bar = 4 * beat;
  const ring = Math.min(STYLES[style].ring, Math.max(0.9, duration * 0.1));
  const end = landing({ duration, drop, beat, ring, end: wanted, card, said, lead: tag / 2 });
  const before = drop > 0.05 ? Math.ceil(drop / bar - 0.02) : 0;
  const after = Math.max(0, Math.ceil((end - drop) / bar - 0.02));
  const inBeats = (t) => Math.round((t - drop) / beat);
  let windows = breaks.map(([a, z]) => [inBeats(a), Math.max(inBeats(a) + 1, inBeats(z))]).filter(([a, z]) => z > 0 && a < 4 * after);
  if (!breaks.length && !hush.length && after >= 14) { // a long run of one groove needs a rest even if nobody asked
    const a = Math.max(4, Math.round(after * 0.55 / 4) * 4);
    windows = [[4 * a, 4 * a + 8]];
  }
  const inBreak = (at) => windows.some(([a, z]) => at >= a && at < z);
  // a bar that's mostly inside a full stop isn't played at all, and what follows one comes back whole
  const stopped = (from, to) => hush.reduce((sum, [a, z]) => sum + Math.max(0, Math.min(z, to) - Math.max(a, from)), 0) > 0.6 * (to - from);
  const stops = hush.map(([a, z]) => [inBeats(a), inBeats(z)]).filter(([, z]) => z > 0);
  const ends = [...windows, ...stops].map(([, z]) => z);
  const lastBreakEnd = ends.length ? Math.max(...ends) : Infinity;
  const turns = [...new Set([...windows, ...stops].flat())].sort((a, z) => a - z);
  const bars = [];
  for (let b = -before; b < after; b++) {
    const start = drop + b * bar;
    const edges = [4 * b, ...(b < 0 ? [] : turns.filter((at) => at > 4 * b && at < 4 * b + 4)), 4 * b + 4];
    for (let i = 0; i + 1 < edges.length; i++) {
      const [from, to] = [drop + edges[i] * beat, drop + edges[i + 1] * beat];
      let part;
      if (stopped(from, to)) part = 'rest';
      else if (b < 0) part = intro === 'silence' ? 'rest' : b === -1 || (b === -2 && before >= 5) ? 'build' : 'intro';
      else if (inBreak(edges[i])) part = 'break';
      else if (edges[i] >= lastBreakEnd) part = 'full';
      else part = b < 4 ? 'groove' : 'more';
      if (part === 'full' && energy <= 2) part = 'more';
      if (part === 'more' && energy <= 1) part = 'groove';
      bars.push({ b, start, part, phrase: ((b % 4) + 4) % 4, turn: Math.floor(b / 4), only: edges.length > 2 ? [from, to] : null });
    }
  }
  // coming back in the middle of a bar needs saying: the band hits it together
  const returns = [...new Set(ends)].filter((at) => at % 4 && at * beat < end - drop - 1.5 * beat).map((at) => drop + at * beat);
  for (const [i, x] of bars.entries()) {
    const next = bars[i + 1];
    x.first = i === 0 || bars[i - 1].part !== x.part;
    x.last = !next || next.part !== x.part;
    x.toEnd = !next;
    x.fill = x.b >= 0 && (x.phrase === 3 || (x.last && x.part !== 'break') || x.toEnd);
    x.lift = x.part === 'break' && x.last && !!next;
  }
  // the held breath: everything stops just before the drop, so the drop has something to land in
  const breath = drop > 1.2 && intro !== 'silence' ? (drop >= 4.5 ? 2 : 1) * beat : 0;
  // the groove stops for the sonic logo, and before a last hit the page has put off the beat, so that
  // sounds meant
  const logo = tagTimes({ count: tag, duration, drop, end, beat, said, hush, late: late * beat });
  const astray = Math.abs((end - drop) / beat - Math.round((end - drop) / beat)) * beat;
  const stop = logo?.before ? logo.times[0] - 0.05 : end - (astray > 0.04 ? 0.4 * beat : 0.03);
  return { beat, bar, drop, end, stop, logo, bars, ring: duration - end, breath: [drop - breath, drop], hush, after, before, returns };
}

// ---------- playing ----------

class Session {
  constructor(opts, plan) {
    Object.assign(this, plan);
    this.opts = opts;
    this.energy = opts.energy;
    this.hands = new Hands(hash(`${opts.style}|${opts.key}|${opts.mode}|${opts.bpm}|${opts.seed || ''}`));
    this.rng = this.hands.rng;
    const n = Math.floor(opts.duration * SR);
    this.bus = { feet: new Bus(n), drums: new Bus(n), claps: new Bus(n), low: new Bus(n), keys: new Bus(n), bows: new Bus(n) };
    this.lean = () => 0; // how much louder or softer the players lean in at a time, dB
    this.notes = []; // everything played, for a picture of the score or an editing program
    this.tonic = PITCH[opts.key] ?? 0;
    this.swing = 0; // how late the second of each pair falls: 0 is straight, 0.33 a triplet
    this.per = 2; // the pairs swing works on, in sixteenths: 1 swings sixteenths, 2 swings eighths
    this.accents = opts.hits.map((h) => ({ ...h })).sort((a, b) => a.time - b.time);
    // the bars, each one saying as it's played which part of it is wanted
    const { bars } = plan;
    const self = this;
    this.bars = Object.assign([...bars], { * [Symbol.iterator]() { for (const x of bars) { self.now = x; yield x; } self.now = null; } });
    // where the groove makes way: every accent, and the drop, which is one
    this.marks = [...this.accents, ...(plan.drop > 0.3 ? [{ time: plan.drop, strength: 'drop' }] : [])];
  }

  /** The time of a sixteenth in a bar. */
  at(x, step) {
    const pair = 2 * this.per;
    const inside = ((step % pair) + pair) % pair;
    const late = inside >= this.per ? this.swing * this.per * (1 - (inside - this.per) / this.per) : 0;
    return x.start + (step + late) * this.beat / 4;
  }

  /** Whether a player may play here: not in the held breath, past the end, or on top of an accent. */
  free(t, part, pickup) {
    if (t < -0.02 || t >= this.stop) return false;
    if (!pickup && t >= this.breath[0] - 0.03 && t < this.breath[1] - 0.03) return false;
    if (this.hush.some(([a, z]) => t >= a - 0.03 && t < z - 0.03)) return false;
    for (const h of this.marks) {
      if (part && Math.abs(t - h.time) < 0.075) return false;
      if (h.strength === 'big' && t > h.time + 0.05 && t < h.time + 0.8 * this.beat) return false; // a big one gets room
    }
    return true;
  }

  /** One sound. Returns when it played, or null if it had to make way. */
  play(sound, t, vel = 0.76, { gain = 0, pan, note = null, dur = Infinity, release, pickup = false, exact = false, shape = null, sure = false, width, reverse } = {}) {
    const who = PLAYERS[sound];
    const only = this.now?.only;
    if (only) {
      if (t >= only[1] - 0.03) return null;
      if (t < only[0] - 0.03) { // a note held through the bar starts where this part of it does; anything else isn't in it
        const left = t + dur - only[0];
        if (note === null || !Number.isFinite(dur) || dur < 0.6 * this.bar || left < 0.75 * this.beat) return null;
        t = only[0] + Math.min(0.1, Math.max(0, t - this.now.start));
        dur = left;
      }
      if (note !== null && Number.isFinite(dur)) dur = Math.min(dur, only[1] - t);
    }
    if (!sure && !this.free(t, who.part, pickup)) return null;
    const v = Math.max(0.06, Math.min(1.1, vel * (exact ? 1 : 1 + this.rng.n(0.07))));
    const take = this.hands.take(sound, v, note);
    const when = exact ? t : t + (who.lag + this.rng.n(who.loose)) / 1000;
    const rate = note !== null && take.note !== null ? 2 ** ((note - take.note) / 12) : exact ? 1 : 1 + this.rng.n(0.004);
    // whatever was held (but the home note) lets go when the last chord comes in, so nothing rubs against it
    if (note !== null && when < this.end - 0.02 && (Math.round(note) - this.tonic) % 12) dur = Math.min(dur, this.end + 0.02 - when);
    if (when > -0.05) this.notes.push({ time: Math.round(Math.max(0, when) * 1000) / 1000, player: sound, section: who.bus, strength: Math.round(v * 100) / 100, ...(note === null ? {} : { note }) });
    // a full stop is a hand on the strings and the cymbals, not just nobody playing; an accent on
    // the stop itself gets a moment to ring first
    const rest = this.hush.find(([a, z]) => when < z - 0.03 && when + dur > a);
    const stop = rest && Math.max(rest[0] - when, when > rest[0] - 0.05 ? 0.8 : 0);
    this.bus[who.bus].play(take, when, {
      gain: who.gain + gain + 30 * Math.log10(v) + this.lean(t), pan: pan ?? who.pan ?? 0, rate, dur: rest ? Math.min(dur, stop) : dur,
      release: rest ? (stop >= 0.8 ? 0.5 : 0.16) : release ?? (note === null ? 0.15 : 0.18), shape, width, reverse,
    });
    return when;
  }

  /** A bar of a written pattern: X strong, x normal, o light, g ghost, . rest. */
  pattern(sound, x, steps, { vel = 1, ...o } = {}) {
    for (let s = 0; s < steps.length; s++) {
      const v = STRENGTH[steps[s]];
      if (v) this.play(sound, this.at(x, s), v * vel, o);
    }
  }

  /** A crowd rather than one pair of hands: a few takes spread out in time and across the stereo field. */
  claps(t, vel = 0.8, { crowd = 3, gain = 0, sure = false, pickup = false } = {}) {
    if (!sure && !this.free(t, 'mid', pickup)) return;
    for (let i = 0; i < crowd; i++) {
      const pan = crowd === 1 ? 0 : -0.55 + 1.1 * i / (crowd - 1);
      this.play(i % 3 === 2 ? 'clapsolo' : 'clap', t + 0.004 * i, vel * (1 - 0.06 * i), { gain: gain - 3.2 * Math.log2(Math.max(1, crowd)) * 0.7, pan, sure: true, width: 0.7 });
    }
  }

  /** A chord, its notes a few ms apart the way fingers land. */
  chord(sound, t, notes, vel, { dur, release, roll = 0.006, gain = 0, ...o } = {}) {
    if (o.sure !== true && !this.free(t, 'mid', o.pickup)) return;
    const spread = 20 * Math.log10(notes.length) * 0.5;
    notes.forEach((m, i) => this.play(sound, t + i * roll, vel * (i === notes.length - 1 ? 1.06 : 0.96), { ...o, note: m, dur: dur === undefined ? Infinity : dur, release, gain: gain - spread, sure: true }));
  }

  /** Brings a note into a player's range by octaves. */
  within(note, low, high) {
    let n = note;
    while (n < low) n += 12;
    while (n > high) n -= 12;
    return n;
  }

  /** A chord in the register its player would choose: the lowest note from `lowest` up to an octave over it. */
  voiced(notes, lowest = 52) {
    const at = 48 + this.tonicNear;
    const min = Math.min(...notes) + at;
    const shift = Math.ceil((lowest - min) / 12) * 12;
    return notes.map((n) => n + at + shift);
  }

  /** A degree of the scale (0 is home), as the note a player whose range starts at `low` would choose. */
  degree(deg, low) {
    const i = ((deg % 7) + 7) % 7;
    const base = this.within(this.tonic + 60, low, low + 11);
    return base + SCALE[this.opts.mode][i] + 12 * Math.floor(deg / 7);
  }

  /** The sonic logo: the hook's first notes, played by the whole band while the groove stops, and home.
   *  players: [sound, the bottom of its range (null for a drum), how it's played]; `home` names the sound
   *  that takes the last note, if it isn't the same one. */
  signOff(players) {
    if (!this.logo) return;
    const { times, step, home, before } = this.logo;
    const opening = this.opts.motif.notes.slice(0, times.length);
    const climb = opening[opening.length - 1].deg > 3 ? 7 : 0; // home is an octave up if the tune has climbed to it
    for (const [sound, low, { vel = 0.85, gain = 0, long = 0.92, release = 0.09, home: last = sound } = {}] of players) {
      if (low === null && !before) continue; // over the ring, only the tune
      opening.forEach((n, i) => this.play(sound, times[i], vel * (i ? 0.92 : 1), { sure: true, gain, ...(low === null ? {} : { note: this.degree(n.deg, low), dur: step * long, release }) }));
      if (low !== null && last) this.play(last, home, Math.min(1, vel * 1.1), { sure: true, gain, note: this.degree(climb, low), dur: (this.end + this.ring - home) * 0.8, release: 0.6 });
    }
  }

  /** The brand's own hook (data-motif), for bars that have room for a tune. */
  tune(sound, x, { vel = 0.6, low, high, gain = 0, length = 0.95 } = {}) {
    const motif = this.opts.motif;
    if (!motif) return;
    const scale = SCALE[this.opts.mode];
    const span = motif.beats;
    const from = ((x.b * 4) % span + span) % span;
    for (const n of motif.notes) {
      if (n.start < from || n.start >= from + 4) continue;
      const i = ((n.deg % 7) + 7) % 7;
      const m = this.tonic + scale[i] + 12 * Math.floor(n.deg / 7);
      const base = this.within(this.tonic + 60, low, low + 11) - this.tonic - 60;
      const t = this.at(x, (n.start - from) * 4);
      if (this.logo?.before && t > this.stop - 0.4 * this.beat) continue; // the sonic logo is next
      this.play(sound, t, vel, { note: Math.min(high, m + 60 + base), dur: Math.min(n.dur * this.beat * length, this.logo?.before ? this.stop - t : Infinity), gain });
    }
  }
}

// Two sets of changes for the jazz trio: each chord's root for the bass, and the piano's notes over it.
const minorBlues = [
  { root: 0, notes: [3, 7, 10, 14] }, { root: 8, notes: [0, 3, 7, 10] }, { root: 5, notes: [3, 7, 8, 12] }, { root: 7, notes: [-1, 5, 10, 15] },
];
const majorTurn = [
  { root: 0, notes: [4, 7, 9, 14] }, { root: 9, notes: [1, 4, 7, 10] }, { root: 2, notes: [0, 4, 5, 9] }, { root: 7, notes: [-1, 4, 5, 9] },
];

// ---------- the styles ----------

const PLAY = {
  // Hands, feet and sticks, with a riff on the bass strings under them.
  percussion(c) {
    const riff = [
      [[0, 0, 2], [3, 0, 1], [6, 0, 1.5], [8, 3, 2], [11, 0, 1], [14, -2, 1.6]],
      [[0, 0, 2], [3, 0, 1], [6, 5, 1.6], [8, 3, 1.6], [10, 0, 2], [14, -5, 0.9], [15, -2, 0.9]],
      [[0, 0, 2], [3, 0, 1], [6, 0, 1.5], [8, 3, 2], [11, 5, 1], [14, 3, 1.6]],
      [[0, 0, 2], [3, 0, 1], [6, 7, 1.6], [8, 5, 1.6], [10, 3, 1.8], [12, 0, 1.6]],
    ];
    const home = c.within(c.tonic + 24, 33, 44); // low, with room for the riff to dip under it on a real bass
    const stomp = ['X.....x.X.......', 'X.....x.X..x....', 'X.....x.X.......', 'X.....x.X..x.x..'];
    const sticks = ['x.gog.xgx.gog.xg', 'x.gxg.xgx.xog.xg', 'x.gog.xgx.gog.xo', 'x.gxg.xgx.x.....'];
    const step = (x, s, vel, o) => {
      const t = c.at(x, s);
      if (!c.free(t, 'low')) return;
      c.play('bassdrum', t, vel, { ...o, gain: -1 });
      c.play('kick', t, vel, { ...o, gain: -4 });
    };
    for (const x of c.bars) {
      if (x.part === 'rest') continue;
      if (x.part === 'intro') {
        step(x, 0, x.first ? 0.7 : 0.55);
        if (x.phrase % 2) step(x, 6, 0.4);
        c.pattern('stick', x, x.phrase % 2 ? 'o..o..o.o..o..oo' : 'o..o..o...o.....', { vel: 0.8 });
        for (const s of [4, 12]) c.play('snap', c.at(x, s), 0.8);
        continue;
      }
      if (x.part === 'build') {
        step(x, 0, 0.7); step(x, 8, 0.75);
        for (let s = 0; s < 16; s += 2) {
          const v = 0.3 + 0.55 * (s / 16);
          c.play('tomlow', c.at(x, s), v); if (s % 4 === 2) c.play('tomhigh', c.at(x, s + 1), v * 0.8);
          if (s % 4 === 0) c.claps(c.at(x, s), 0.4 + 0.5 * (s / 16), { crowd: 2 });
        }
        continue;
      }
      if (x.part === 'break') {
        c.pattern('framemuted', x, x.phrase % 2 ? 'x..o..x...o.x...' : 'x..o..x.....o.o.', { vel: 0.8 });
        for (const s of [4, 12]) { c.play('snap', c.at(x, s), 0.9); if (x.turn % 2) c.play('snap', c.at(x, s) + 0.012, 0.6, { pan: 0.4 }); }
        if (x.lift) for (let s = 8; s < 16; s++) c.play(s % 3 ? 'tomlow' : 'tomhigh', c.at(x, s), 0.35 + 0.06 * (s - 8));
        else c.play('upright', c.at(x, 0), 0.6, { note: home, dur: c.bar * 0.8 });
        continue;
      }
      const loud = x.part === 'full' ? 1 : x.part === 'more' ? 0.95 : 0.9;
      const lead = x.b % 8 === 7;
      for (const [s, ch] of [...stomp[x.phrase]].entries()) if (STRENGTH[ch] && !(x.fill && s > 9)) step(x, s, STRENGTH[ch] * loud);
      for (const s of [4, 12]) if (!(x.fill && s > 9)) c.claps(c.at(x, s), 0.88 * loud, { crowd: x.part === 'groove' ? 3 : 5 });
      if (x.phrase === 1 && x.part !== 'groove') c.claps(c.at(x, 15), 0.55, { crowd: 2 });
      c.pattern('stick', x, sticks[x.phrase], { vel: 0.85 });
      for (const [s, n, l] of riff[x.phrase]) c.play('electricshort', c.at(x, s), s % 8 === 0 ? 0.9 : 0.72, { note: home + n, dur: l * c.beat / 4, release: 0.05 });
      if (x.part !== 'groove' || c.energy >= 4) c.pattern('shakerdown', x, 'x.o.x.o.x.o.x.o.');
      if (x.part !== 'groove' || c.energy >= 4) c.pattern('shakerup', x, '.g.o.g.o.g.o.g.o');
      if (x.part === 'full') { c.pattern('tambourine', x, '....X.......X...'); c.pattern('snare', x, '....x..g.g..x...'); }
      if (x.fill) {
        const roll = lead ? [['tomhigh', 10, 0.7], ['tomhigh', 11, 0.55], ['tomhigh', 12, 0.85], ['tomlow', 13, 0.65], ['tomlow', 14, 0.85], ['tomlow', 15, 0.95]]
          : [['tomhigh', 10, 0.75], ['tomhigh', 12, 0.8], ['tomlow', 13, 0.6], ['tomlow', 14, 0.9]];
        for (const [who, s, v] of roll) c.play(who, c.at(x, s), v * loud);
        if (lead || x.toEnd) c.play('flam', c.at(x, 15), 0.6);
      }
      if (x.first && x.part !== 'groove' && c.energy >= 3) c.play('crash', x.start, 0.8);
    }
    c.pickup = () => { c.play('stick', c.drop - c.beat / 2, 0.75, { pickup: true }); c.play('stick', c.drop - c.beat / 4, 0.9, { pickup: true }); };
    c.accent = (t, strength) => {
      if (strength === 'soft') { c.play('framedrum', t, 0.8, { exact: true, sure: true }); c.play('clapsolo', t, 0.8, { exact: true, sure: true, gain: 3 }); return; }
      c.play('bassdrum', t, 1, { exact: true, sure: true }); c.play('kick', t, 1, { exact: true, sure: true, gain: -3 });
      c.claps(t, 1, { crowd: strength === 'big' ? 6 : 4, sure: true });
      if (strength === 'big') { c.play('boomdrum', t, 0.9, { exact: true, sure: true }); c.play('crash', t, 0.95, { exact: true, sure: true, gain: 1 }); c.play('pianolow', t, 0.8, { exact: true, sure: true, note: c.within(c.tonic + 24, 24, 35) }); }
    };
    c.finish = (t) => {
      c.accent(t, 'big');
      c.play('electric', t, 0.9, { exact: true, sure: true, note: home, dur: c.ring * 0.8, release: 0.5 });
      c.play('rimshot', t, 0.9, { exact: true, sure: true, gain: -4 });
      c.signOff([['piano', 57, { vel: 0.95, gain: 6 }], ['piano', 69, { vel: 0.9, gain: 4 }], ['electricshort', 33, { vel: 0.95, home: null }], ['bassdrum', null, { vel: 0.6 }], ['stick', null, { vel: 0.9 }]]);
    };
  },

  // Bass walks, ride and hi-hat keep time, piano comments, fingers snap on two and four.
  jazz(c) {
    c.swing = STYLES.jazz.swing;
    const minor = c.opts.mode === 'minor';
    const chords = minor ? minorBlues : majorTurn;
    // Four quarter notes a bar, each last note a step from the next bar's root
    const walks = minor
      ? [[[0, 3, 7, 9], [8, 7, 3, 4], [5, 8, 12, 8], [7, 5, 2, -1]], [[0, 2, 3, 7], [8, 12, 8, 6], [5, 7, 8, 6], [7, 11, 14, 13]], [[12, 10, 7, 9], [8, 3, 0, 4], [5, 0, 5, 6], [7, 5, 2, 1]]]
      : [[[0, 4, 7, 8], [9, 7, 4, 3], [2, 5, 9, 8], [7, 5, 2, 1]], [[0, 2, 4, 7], [9, 4, 1, 3], [2, 5, 2, 6], [7, 11, 14, 11]], [[12, 7, 4, 8], [9, 7, 4, 1], [2, 4, 5, 6], [7, 5, 4, 2]]];
    const home = c.within(c.tonic + 36, 34, 45);
    const comps = [[[0, 1.6], [2.5, 0.35]], [[1.5, 1.1]], [[0.5, 0.35], [3, 0.5]], [[0, 0.35], [1.5, 0.35], [3.5, 0.6]], [[2.5, 1.2]]];
    const chatter = [[[1.5, 0.22]], [[2.5, 0.3], [3.5, 0.2]], [[0.5, 0.2], [3.5, 0.34]], [[1.5, 0.2], [2.5, 0.26]]];
    const off = (x, beats) => c.at(x, Math.round(beats * 4));
    let lastComp = -1;
    for (const x of c.bars) {
      if (x.part === 'rest') continue;
      const chord = chords[x.phrase];
      const early = x.b < 0;
      const walk = walks[((x.turn % 3) + 3) % 3][x.phrase];
      const lift = x.part === 'build' ? 0.06 : 0;
      walk.forEach((n, i) => {
        const quiet = x.part === 'break' || early;
        const t = off(x, i);
        c.play('upright', t, (i % 2 ? 0.74 : 0.82) + lift, { note: c.within(home + n, 28, 54), dur: c.beat * (quiet ? 0.86 : 0.92), release: 0.12 });
        // the drop of the finger back through the string on the way to the next note
        if (!quiet && i === 3 && c.rng.u() < 0.35) c.play('upright', off(x, 3.5), 0.3, { note: c.within(home + n, 28, 54), dur: 0.07, release: 0.04 });
      });
      for (const s of [1, 3]) c.play('snap', off(x, s), early || x.part === 'break' ? 0.95 : 0.6, { gain: early || x.part === 'break' ? 2 : -2 });
      if (early) {
        c.play('hatfoot', off(x, 1), 0.6); c.play('hatfoot', off(x, 3), 0.6);
        if (x.part === 'build') { for (const [b, v] of [[0, 0.5], [1, 0.62], [1.5, 0.4], [2, 0.6], [3, 0.7], [3.5, 0.5]]) c.play('ride', off(x, b), v * 0.9); c.chord('piano', off(x, 1.5), c.voiced(chord.notes), 0.45, { dur: 0.3 }); }
        continue;
      }
      if (x.part === 'break') {
        if (x.lift) for (const [b, v, who] of [[2, 0.5, 'snare'], [2.5, 0.4, 'snare'], [3, 0.7, 'tomhigh'], [3.5, 0.75, 'tomlow']]) c.play(who, off(x, b), v);
        else if (x.phrase % 2 === 0) c.chord('piano', off(x, 0), c.voiced(chord.notes), 0.4, { dur: c.beat * 2.5, roll: 0.02 });
        continue;
      }
      for (const [b, v] of [[0, 0.62], [1, 0.8], [1.5, 0.45], [2, 0.62], [3, 0.8], [3.5, 0.45]]) c.play('ride', off(x, b), v * (x.part === 'full' ? 1.05 : 0.95));
      c.play('hatfoot', off(x, 1), 0.75); c.play('hatfoot', off(x, 3), 0.75);
      for (let i = 0; i < 4; i++) c.play('kick', off(x, i), 0.24);
      if (x.part === 'groove') c.play('stick', off(x, 3), 0.6);
      else c.play('snare', off(x, 3), 0.42);
      for (const [b, v] of c.rng.pick(chatter)) c.play('snare', off(x, b), v);
      if (!x.fill) {
        let k = Math.floor(c.rng.u() * comps.length);
        if (k === lastComp) k = (k + 1) % comps.length;
        lastComp = k;
        for (const [b, d] of comps[k]) c.chord('piano', off(x, b), c.voiced((b === 3.5 ? chords[(x.phrase + 1) % 4] : chord).notes), b % 1 ? 0.56 : 0.5, { dur: d * c.beat, release: 0.1 });
      } else {
        for (const [b, who, v] of c.rng.pick([
          [[2, 'snare', 0.6], [2.5, 'tomhigh', 0.6], [3, 'tomlow', 0.7], [3.5, 'kick', 0.8]],
          [[2, 'snare', 0.5], [2.5, 'snare', 0.35], [3, 'tomhigh', 0.75], [3.5, 'snare', 0.8]],
          [[2.5, 'tomhigh', 0.6], [3, 'snare', 0.7], [3.5, 'tomlow', 0.8]],
        ])) c.play(who, off(x, b), v);
        c.chord('piano', off(x, 0), c.voiced(chord.notes), 0.55, { dur: 0.4 * c.beat });
      }
      if (x.part !== 'groove' && x.phrase < 2) c.tune('vibes', x, { vel: 0.6, low: 67, high: 88 });
      if (x.first && x.b > 0) c.play('crash', x.start, 0.5);
    }
    c.pickup = () => { c.play('snare', c.drop - c.beat * 0.35, 0.5, { pickup: true }); c.play('kick', c.drop - c.beat * 0.35, 0.6, { pickup: true }); };
    c.accent = (t, strength) => {
      const chord = c.chordAt(t, chords);
      c.chord('piano', t, c.voiced(chord.notes), strength === 'soft' ? 0.6 : 0.85, { dur: strength === 'big' ? c.beat * 1.5 : c.beat * 0.5, sure: true, gain: 1 });
      c.play('kick', t, 0.8, { exact: true, sure: true });
      if (strength !== 'soft') { c.play('crash', t, 0.8, { exact: true, sure: true, dur: strength === 'big' ? 1.6 : 0.5, release: 0.5 }); c.play('rimshot', t, 0.75, { exact: true, sure: true, gain: -4 }); }
      if (strength === 'big') c.play('tomlow', t, 0.8, { exact: true, sure: true });
    };
    c.finish = (t) => {
      const last = minor ? [0, 7, 10, 14, 15, 19] : [0, 7, 9, 14, 16, 19];
      c.chord('piano', t, last.map((n) => 48 + c.tonicNear + n), 0.62, { roll: 0.035, sure: true, gain: 3 });
      c.play('upright', t, 0.9, { exact: true, sure: true, note: c.within(home, 28, 40), dur: c.ring });
      c.play('ridebell', t, 0.6, { exact: true, sure: true }); c.play('kick', t, 0.55, { exact: true, sure: true });
      c.play('cymbal', t, 0.4, { exact: true, sure: true, gain: -3 });
      if (!c.logo || c.logo.before) c.play('snap', t + c.beat, 0.8, { sure: true, gain: 3 });
      c.signOff([['vibes', 65, { vel: 0.8, gain: 1 }], ['piano', 53, { vel: 0.55, gain: -2, home: null }], ['upright', 33, { vel: 0.8, gain: -2, home: null }]]);
    };
  },

  // The kind of rhythm section that made people dance in 1966.
  soul(c) {
    c.swing = 0.08; c.per = 1;
    const minor = c.opts.mode === 'minor';
    const chords = minor
      ? [{ root: 0, notes: [3, 7, 10, 14], m: 1 }, { root: 5, notes: [3, 7, 8, 12], m: 1 }, { root: 0, notes: [3, 7, 10, 14], m: 1 }, { root: 7, notes: [-1, 5, 10, 14], m: 0 }]
      : [{ root: 0, notes: [4, 7, 9, 14], m: 0 }, { root: 9, notes: [0, 4, 7, 9], m: 1 }, { root: 2, notes: [0, 4, 5, 9], m: 1 }, { root: 7, notes: [0, 2, 5, 9], m: 0 }];
    const home = c.within(c.tonic + 24, 31, 42);
    const low = (n) => c.within(home + n, 28, 43);
    const kick = ['X.....x.x.x.....', 'X.....x.x..x..x.', 'X.....x.x.x.....', 'X.....x.x..x....'];
    const snare = ['....X..g.g..X..g', '....X..g.g..X...', '....X..g.g..X.g.', '....X..g........'];
    const chops = ['x..x..x...x..x..', 'x..x..x...x...x.', 'x..x..x...x..x..', 'x..x..x.........'];
    // the bass player's phrases: [sixteenth, interval, length in sixteenths], "a" walks into the next root
    const lines = [
      [[0, 0, 2.6], [3, 0, 0.9], [6, 7, 1.4], [8, 0, 1.6], [11, 0, 0.8], [12, 'third', 1.5], [14, 'a', 1.6]],
      [[0, 0, 2.6], [4, -5, 1.6], [6, 'sixth', 1.5], [8, 0, 2.4], [11, 0, 0.8], [14, 'a', 1.6]],
      [[0, 0, 1.8], [2, 0, 0.8], [3, 12, 1.4], [6, 7, 1.4], [8, 0, 1.6], [10, 'third', 1.6], [12, 7, 1.6], [14, 'a', 1.6]],
      [[0, 0, 2.6], [3, 0, 0.9], [6, 'sixth', 1.4], [8, -5, 1.6], [10, 0, 1.6], [12, 'third', 0.9], [13, 7, 0.9], [14, 'a', 1.6]],
    ];
    const voice = (chord) => chord.notes.map((n) => c.within(60 + c.tonicNear + n, 55, 71)).sort((a, b) => a - b);
    for (const x of c.bars) {
      if (x.part === 'rest') continue;
      const chord = chords[x.phrase];
      const next = chords[(x.phrase + 1) % 4];
      const thin = x.part === 'intro' || x.part === 'break';
      if (!thin || x.b < 0) {
        for (const [s, iv, l] of lines[(x.phrase + (x.turn % 2 ? 2 : 0) + 4) % 4]) {
          const n = iv === 'a' ? low(next.root) - 1 : low(chord.root) + (iv === 'third' ? (chord.m ? 3 : 4) : iv === 'sixth' ? (chord.m ? -2 : -3) : iv);
          c.play(l > 2 ? 'electric' : 'electricshort', c.at(x, s), s % 8 === 0 ? 0.86 : 0.7, { note: c.within(n, 28, 52), dur: l * c.beat / 4 * 0.92, release: 0.05 });
        }
      } else c.play('electric', x.start, 0.7, { note: low(chord.root), dur: c.bar * 0.9, release: 0.2 });
      if (x.part === 'intro') {
        for (const s of [4, 12]) { c.play('snap', c.at(x, s), 0.9, { gain: 2 }); c.play('hatfoot', c.at(x, s), 0.7); }
        continue;
      }
      if (x.part === 'build') {
        c.pattern('hat', x, 'x.x.x.x.x.x.x.x.', { vel: 0.8 }); c.pattern('kick', x, 'X...x...x...x...', { vel: 0.75 });
        for (const s of [4, 12]) c.claps(c.at(x, s), 0.7, { crowd: 2 });
        for (let s = 8; s < 16; s++) c.play('snare', c.at(x, s), 0.25 + 0.07 * (s - 8));
        continue;
      }
      if (x.part === 'break') {
        c.chord('piano', x.start, voice(chord), 0.5, { dur: c.bar * 0.95, roll: 0.018, release: 0.3 });
        for (const s of [4, 12]) c.play('snap', c.at(x, s), 0.9, { gain: 2 });
        c.pattern('shakerdown', x, 'o...o...o...o...'); c.pattern('shakerup', x, '..g...g...g...g.');
        if (x.lift) for (const [s, who, v] of [[10, 'snare', 0.5], [11, 'snare', 0.4], [12, 'tomhigh', 0.8], [13, 'tomhigh', 0.6], [14, 'tomlow', 0.85], [15, 'tomlow', 0.9]]) c.play(who, c.at(x, s), v);
        continue;
      }
      const cut = x.fill ? 10 : 16;
      c.pattern('kick', x, kick[x.phrase].slice(0, cut)); c.pattern('snare', x, snare[x.phrase].slice(0, cut), { vel: 0.95 });
      c.pattern('hat', x, 'x.o.x.o.x.o.x.o.'.slice(0, x.phrase === 1 ? 14 : cut + 2));
      if (c.energy >= 4) c.pattern('hat', x, '.g.g.g.g.g.g.g.g');
      if (x.phrase === 1) c.play('hatopen', c.at(x, 14), 0.6, { dur: 0.22, release: 0.05 });
      c.pattern('tambourine', x, x.part === 'groove' ? '....x.......x...' : 'o.o.X.o.o.o.X.o.');
      if (x.part !== 'groove') for (const s of [4, 12]) if (s < cut) c.claps(c.at(x, s), 0.72, { crowd: x.part === 'full' ? 4 : 3, gain: -2 });
      for (const [s, ch] of [...chops[x.phrase]].entries()) if (STRENGTH[ch]) c.chord('piano', c.at(x, s), voice(chord), s % 4 ? 0.5 : 0.62, { dur: 0.16, release: 0.09 });
      if (x.part === 'full') {
        c.play('violins', x.start, 0.7, { note: c.within(60 + c.tonicNear + chord.notes[1], 67, 79), dur: c.bar * 0.96, release: 0.35 });
        c.play('violins', x.start, 0.6, { note: c.within(60 + c.tonicNear + chord.notes[2], 67, 81), dur: c.bar * 0.96, release: 0.35 });
      }
      if (x.part !== 'groove' && x.phrase < 2) c.tune('vibes', x, { vel: 0.55, low: 67, high: 88 });
      if (x.fill) for (const [s, who, v] of c.rng.pick([
        [[10, 'snare', 0.5], [11, 'snare', 0.45], [12, 'snare', 0.8], [13, 'tomhigh', 0.7], [14, 'tomlow', 0.8], [15, 'tomlow', 0.7]],
        [[12, 'snare', 0.85], [13, 'snare', 0.4], [14, 'snare', 0.6], [15, 'snare', 0.8]],
        [[10, 'tomhigh', 0.7], [11, 'tomhigh', 0.5], [12, 'snare', 0.85], [14, 'tomlow', 0.8], [15, 'tomlow', 0.9]],
      ])) c.play(who, c.at(x, s), v);
      if (x.first && (x.b === 0 || c.energy >= 3)) c.play('crash', x.start, x.b === 0 ? 0.9 : 0.75);
    }
    c.pickup = () => { for (const [s, v] of [[3, 0.6], [2, 0.75], [1, 0.9]]) c.play('snare', c.drop - s * c.beat / 4, v, { pickup: true }); };
    c.accent = (t, strength) => {
      const chord = c.chordAt(t, chords);
      c.chord('piano', t, voice(chord), strength === 'soft' ? 0.65 : 0.88, { dur: strength === 'big' ? c.beat : 0.22, sure: true, gain: 1 });
      c.play('kick', t, 0.95, { exact: true, sure: true });
      c.play('electricshort', t, 0.95, { exact: true, sure: true, note: low(chord.root) });
      if (strength !== 'soft') { c.play('snare', t, 0.95, { exact: true, sure: true }); c.play('crash', t, 0.9, { exact: true, sure: true, dur: strength === 'big' ? 2 : 0.6, release: 0.6 }); c.claps(t, 0.8, { sure: true }); }
    };
    c.finish = (t) => {
      c.chord('piano', t, [0, 7, 12, minor ? 15 : 16, 21, 26].map((n) => 48 + c.tonicNear + n), 0.8, { roll: 0.012, sure: true, gain: 3 });
      c.play('electric', t, 0.95, { exact: true, sure: true, note: home, dur: c.ring * 0.8, release: 0.5 });
      c.play('kick', t, 1, { exact: true, sure: true }); c.play('snare', t, 0.9, { exact: true, sure: true }); c.play('crash', t, 0.95, { exact: true, sure: true });
      c.claps(t, 0.85, { sure: true }); c.play('tambourine', t, 0.9, { sure: true });
      c.signOff([['vibes', 65, { vel: 0.8, gain: 2 }], ['piano', 60, { vel: 0.85, gain: 2 }], ['electricshort', 31, { vel: 0.9, home: null }], ['kick', null, { vel: 0.7 }], ['tambourine', null, { vel: 0.8 }]]);
    };
  },

  // A soft old piano, close enough to hear the pedal, with strings arriving behind it.
  piano(c) {
    const minor = c.opts.mode === 'minor';
    // eight bars; each chord spelled from the bottom of the left hand to the top of the right
    const bars = minor
      ? [[0, 7, 15, 19, 22], [-4, 3, 12, 15, 19], [-9, 3, 10, 14, 19], [-2, 5, 10, 14, 17], [-7, 5, 12, 15, 19], [-9, 3, 12, 15, 19], [-4, 3, 8, 15, 19], [-5, 2, 10, 12, 17]]
      : [[0, 7, 14, 16, 19], [-1, 7, 11, 14, 19], [-3, 7, 12, 16, 19], [-7, 5, 12, 16, 19], [-8, 7, 12, 16, 19], [-7, 5, 9, 16, 19], [-10, 5, 12, 17, 21], [-5, 5, 12, 14, 19]];
    const melody = minor
      ? [[[0, 19, 2], [2, 15, 2]], [[0, 15, 3]], [[0, 22, 2.5], [3, 17, 1]], [[0, 14, 3]], [[0, 12, 1.5], [2, 15, 1], [3, 17, 1]], [[0, 19, 3]], [[0, 15, 2], [2, 12, 2]], [[0, 14, 3.5]]]
      : [[[0, 19, 2], [2, 16, 2]], [[0, 14, 3]], [[0, 12, 1.5], [2, 14, 1], [3, 16, 1]], [[0, 19, 3]], [[0, 19, 1.5], [2, 21, 1], [3, 19, 1]], [[0, 16, 3]], [[0, 14, 1.5], [2, 16, 1], [3, 17, 1]], [[0, 14, 3.5]]];
    const waves = [[0, 1, 2, 3, 4, 3, 2, 1], [0, 2, 1, 3, 2, 4, 3, 2], [0, 1, 3, 2, 4, 2, 3, 1]];
    const home = 48 + c.tonicNear;
    for (const x of c.bars) {
      if (x.part === 'rest') continue;
      const k = ((x.b % 8) + 8) % 8;
      const notes = bars[k].map((n) => home + n);
      const left = (s) => (x.start + c.bar - c.at(x, s)); // the pedal holds every note to the bar's end
      const soft = x.part === 'intro' ? 0.34 : x.part === 'break' ? 0.32 : x.part === 'build' ? 0.42 : x.part === 'full' ? 0.6 : 0.5;
      const wave = waves[(k + (x.turn % 2 ? 1 : 0)) % waves.length];
      const eighths = x.part === 'intro' || x.part === 'break' ? [0, 2, 3, 5, 6] : [0, 1, 2, 3, 4, 5, 6, 7];
      if (x.b > c.bars[0].b) { c.play('pedalup', x.start - 0.06, 0.5, { sure: x.start < c.end - 0.05 }); c.play('pedaldown', x.start + 0.07, 0.5); }
      for (const i of eighths) c.play('piano', c.at(x, i * 2), soft * (i === 0 ? 1.12 : i === 4 ? 0.95 : 0.8), { note: notes[wave[i]], dur: left(i * 2), release: 0.35, pan: (notes[wave[i]] - 60) / 60 });
      if ((x.part === 'more' || x.part === 'full') || (x.part === 'groove' && c.energy >= 3)) c.play('piano', x.start, soft * 0.9, { note: c.within(notes[0] - 12, 33, 50), dur: c.bar, release: 0.4 });
      if (x.b >= 0 && x.part !== 'break') {
        if (c.opts.motif) c.tune('piano', x, { vel: soft + 0.2, low: 72, high: 91, gain: 2 });
        else for (const [b, n, d] of melody[k]) c.play('piano', c.at(x, b * 4), soft + 0.18, { note: home + n + 12, dur: d * c.beat, release: 0.5, gain: 2 });
      }
      if (x.b >= 0 && x.part !== 'break') {
        c.play('cello', x.start, 0.8, { note: c.within(notes[0], 36, 52), dur: c.bar * 0.98, release: 0.5, shape: x.b === 0 ? (p) => Math.min(1, 0.25 + p * 4) : null });
        if (x.part !== 'groove') for (const [i, g] of [[2, 0], [1, -1]]) c.play('violins', x.start, x.part === 'full' ? 0.85 : 0.65, { note: c.within(notes[i] + 12, 60, 79), dur: c.bar * 0.98, release: 0.6, gain: g });
      }
      if (x.part === 'full' || (x.part === 'more' && c.energy >= 3)) {
        c.play('bassdrum', x.start, 0.4); c.play('bassdrum', c.at(x, 8), 0.28);
        if (x.part === 'full') { c.pattern('shakerdown', x, 'o...o...o...o...', { vel: 0.8 }); c.pattern('shakerup', x, '..g...g...g...g.'); }
      }
      if (x.lift || (x.part === 'build' && x.last)) c.play('violintrem', x.start, 0.7, { note: c.within(notes[3] + 12, 57, 74), dur: c.bar - (x.b < 0 ? c.breath[1] - c.breath[0] : 0), release: 0.3, shape: (p) => 0.1 + 0.9 * Math.min(1, p * 1.6) ** 1.6 });
    }
    c.pickup = () => {};
    c.accent = (t, strength) => {
      const k = Math.max(0, Math.floor((t - c.drop) / c.bar + 1e-3)) % 8;
      const notes = bars[k].map((n) => home + n);
      c.chord('piano', t, [notes[2] + 12, notes[3] + 12, notes[4] + 12], strength === 'soft' ? 0.45 : 0.62, { sure: true, roll: 0.012, dur: c.beat * 3, release: 0.5, gain: 1 });
      if (strength !== 'soft') { c.play('piano', t, 0.75, { exact: true, sure: true, note: c.within(notes[0] - 12, 33, 45) }); c.play('bassdrum', t, 0.6, { exact: true, sure: true }); }
      if (strength === 'big') c.play('cymbal', t, 0.5, { exact: true, sure: true, gain: -4 });
    };
    // the drop isn't a blow here: the left hand opens an octave and the strings arrive
    c.arrive = (t) => {
      c.play('piano', t, 0.7, { exact: true, sure: true, note: c.within(home - 12, 33, 45), dur: c.bar, release: 0.5 });
      c.play('bassdrum', t, 0.5, { exact: true, sure: true });
      c.play('cymbal', t, 0.4, { exact: true, sure: true, gain: -8 });
    };
    c.finish = (t) => {
      const last = minor ? [-12, 0, 7, 14, 15, 24] : [-12, 0, 7, 14, 16, 24];
      c.chord('piano', t, last.map((n) => home + n), 0.55, { roll: 0.045, sure: true, gain: 5 });
      c.play('cello', t, 0.7, { sure: true, note: c.within(home - 12, 36, 48), dur: c.ring * 0.6, release: 1.4, gain: 5 });
      c.play('violins', t, 0.55, { sure: true, note: c.within(home + 19, 60, 76), dur: c.ring * 0.55, release: 1.4, gain: 5 });
      c.signOff([['piano', 72, { vel: 0.72, gain: 4, long: 2.4, release: 0.5 }], ['piano', 60, { vel: 0.5, gain: 2, long: 2.4, release: 0.5, home: null }]]);
    };
  },

  // Bows bouncing on the strings, and drums built for a concert hall.
  strings(c) {
    const minor = c.opts.mode === 'minor';
    const chords = minor
      ? [{ root: 0, notes: [0, 3, 7] }, { root: -4, notes: [0, 3, 8] }, { root: 3, notes: [-2, 3, 7] }, { root: -2, notes: [-2, 2, 5] }]
      : [{ root: 0, notes: [0, 4, 7] }, { root: -5, notes: [-1, 2, 7] }, { root: -3, notes: [0, 4, 9] }, { root: 5, notes: [0, 5, 9] }];
    const base = c.within(c.tonic + 36, 40, 51);
    const cell = [[0, 1], [0, 0.5], [7, 0.58], [0, 0.95], [12, 0.6], [7, 0.55], [0, 0.95], [7, 0.62]]; // accents fall 3 + 3 + 2
    const top = 60 + c.tonicNear;
    const figures = [[2, 1, 2, 0], [2, 1, 0, 1], [0, 1, 2, 1]];
    const drum = ['X.....x...x.....', 'X.....x...x...x.', 'X.....x...x.....', 'X.....x.x.x.x...'];
    for (const x of c.bars) {
      if (x.part === 'rest') continue;
      const chord = chords[x.phrase];
      const root = c.within(base + chord.root, 36, 52);
      const pale = x.part === 'intro' || x.part === 'break';
      const rise = x.part === 'build' ? 0.1 : 0;
      for (let i = 0; i < 8; i++) {
        const [iv, v] = cell[i];
        if (x.part === 'intro' && x.phrase % 2 === 0 && i > 5) continue;
        c.play('cellospic', c.at(x, i * 2), v * (pale ? 0.62 : 0.92) + rise * (i / 8), { note: root + iv, dur: 0.4 });
        if (!pale && (i === 0 || i === 3 || i === 6)) c.play('upright', c.at(x, i * 2), 0.6, { note: c.within(root, 28, 40), dur: 0.3, gain: -4 });
      }
      if (x.part === 'intro') { if (x.first) c.play('bassdrum', x.start, 0.5); continue; }
      if (x.part === 'break') {
        c.play('violins', x.start, 0.6, { note: c.within(top + chord.notes[1], 60, 76), dur: c.bar * 0.97, release: 0.5 });
        if (x.lift) c.play('violintrem', x.start, 0.8, { note: c.within(top + chord.notes[2], 62, 79), dur: c.bar, release: 0.2, shape: (p) => 0.08 + 0.92 * p ** 1.5 });
        continue;
      }
      if (x.part === 'build') {
        if (x.last) c.play('violintrem', x.start, 0.85, { note: c.within(top + chord.notes[2], 62, 79), dur: c.bar - (c.breath[1] - c.breath[0]), release: 0.12, shape: (p) => 0.08 + 0.92 * Math.min(1, p * 1.3) ** 1.6 });
        for (let s = 0; s < 16; s += 2) c.play('tomlow', c.at(x, s), 0.25 + 0.5 * s / 16);
        continue;
      }
      const figure = figures[x.turn % 3];
      const busy = x.part !== 'groove';
      for (let s = 0; s < 16; s += busy ? 1 : 2) {
        const n = chord.notes[figure[Math.floor(s / (busy ? 1 : 2)) % 4]];
        c.play('violinspic', c.at(x, s), (s % 4 === 0 ? 0.85 : 0.52) * (busy ? 0.95 : 0.85), { note: c.within(top + n + 12 * (busy ? 1 : 0), 60, 81), dur: 0.3 });
      }
      for (const [s, ch] of [...drum[x.phrase]].entries()) if (STRENGTH[ch] && !(x.fill && s > 9)) { c.play('bassdrum', c.at(x, s), STRENGTH[ch]); if (s === 0 && busy) c.play('boomdrum', c.at(x, s), 0.55, { gain: -4 }); }
      c.pattern('tomlow', x, x.fill ? 'g.go.gg.go' : busy ? 'g.go.gg.go.gog.g' : 'g..o..g..o..g...', { vel: 0.9 });
      if (x.fill) for (const [s, who, v] of [[10, 'tomhigh', 0.7], [11, 'tomhigh', 0.6], [12, 'tomlow', 0.8], [13, 'tomlow', 0.7], [14, 'tomlow', 0.9], [15, 'bassdrum', 0.8]]) c.play(who, c.at(x, s), v);
      if (busy) c.play('cello', x.start, 0.85, { note: root, dur: c.bar * 0.96, release: 0.3 });
      if (x.part === 'full') { c.play('violins', x.start, 0.95, { note: c.within(top + chord.notes[2] + 12, 69, 82), dur: c.bar * 0.97, release: 0.4, gain: 2 }); c.play('violins', x.start, 0.8, { note: c.within(top + chord.notes[1], 60, 74), dur: c.bar * 0.97, release: 0.4 }); }
      if (busy && x.phrase < 2) c.tune('violins', x, { vel: 0.8, low: 67, high: 82, gain: 3 });
      if (x.first) c.play('cymbal', x.start, x.b === 0 ? 0.9 : 0.75);
    }
    c.pickup = () => {};
    c.accent = (t, strength, chord = c.chordAt(t, chords)) => {
      const root = c.within(base + chord.root, 36, 52);
      for (const n of [root, root + 7, root + 12]) c.play('cellospic', t, 0.95, { exact: true, sure: true, note: n, gain: 1 });
      for (const n of chord.notes) c.play('violinspic', t, 0.9, { exact: true, sure: true, note: c.within(top + n, 60, 76), gain: -1 });
      if (strength !== 'soft') { c.play('bassdrum', t, 1, { exact: true, sure: true }); c.play('tomlow', t, 0.9, { exact: true, sure: true }); }
      if (strength === 'big') { c.play('boomdrum', t, 1, { exact: true, sure: true }); c.play('cymbal', t, 0.95, { exact: true, sure: true }); c.play('pianolow', t, 0.8, { exact: true, sure: true, note: c.within(root - 12, 21, 33) }); }
    };
    c.finish = (t) => {
      c.accent(t, 'big', chords[0]); // home, whatever bar it falls in
      c.play('gong', t, 0.7, { exact: true, sure: true, gain: -2 });
      c.play('cello', t, 0.9, { sure: true, note: c.within(base, 36, 48), dur: c.ring * 0.5, release: 1.4, gain: 2 });
      c.signOff([['violinspic', 67, { vel: 0.95, gain: 3, home: 'violins' }], ['violinspic', 55, { vel: 0.9, gain: 1, home: null }], ['cellospic', 43, { vel: 0.95, gain: 1, home: null }], ['bassdrum', null, { vel: 0.55 }]]);
    };
  },

  // Wood and gut: a marimba figure passed between two players, plucked strings under it.
  mallets(c) {
    const minor = c.opts.mode === 'minor';
    const chords = minor
      ? [{ root: 0, notes: [0, 3, 7, 10, 12] }, { root: -4, notes: [0, 3, 8, 10, 12] }, { root: 3, notes: [-2, 3, 7, 10, 14] }, { root: -2, notes: [-2, 2, 5, 10, 14] }]
      : [{ root: 0, notes: [0, 4, 7, 9, 12] }, { root: -3, notes: [0, 4, 7, 9, 12] }, { root: 5, notes: [0, 5, 7, 9, 12] }, { root: -5, notes: [-1, 2, 7, 9, 14] }];
    const base = 60 + c.tonicNear;
    const first = [[[0, 0], [3, 2], [6, 3], [8, 4], [11, 3], [14, 2]], [[0, 1], [3, 2], [6, 4], [8, 3], [11, 2], [14, 1]], [[0, 0], [3, 2], [6, 3], [8, 4], [10, 3], [12, 2], [14, 1]], [[0, 2], [2, 3], [4, 4], [6, 3], [8, 2], [11, 1]]];
    const second = [[2, 1], [5, 3], [10, 1], [13, 2]];
    for (const x of c.bars) {
      if (x.part === 'rest') continue;
      const chord = chords[x.phrase];
      const root = c.within(36 + c.tonic + chord.root, 33, 44);
      const next = c.within(36 + c.tonic + chords[(x.phrase + 1) % 4].root, 33, 44);
      const quiet = x.part === 'intro' || x.part === 'break';
      for (const [s, i] of first[x.phrase]) c.play('marimba', c.at(x, s), (s % 8 === 0 ? 0.85 : 0.66) * (quiet ? 0.85 : 1), { note: base + chord.notes[i] });
      if (!quiet || x.phrase % 2) for (const [s, i] of second) c.play('marimba', c.at(x, s), 0.4, { note: base + chord.notes[i] - (i === 1 ? 0 : 12), pan: 0.4 });
      for (const s of [4, 12]) c.play('snap', c.at(x, s), quiet ? 0.95 : 0.8, { gain: quiet ? 2 : 0 });
      if (x.part === 'intro') { if (x.phrase % 2 === 0) c.play('violapizz', x.start, 0.6, { note: c.within(root + 12, 48, 62) }); continue; }
      if (x.part === 'build') {
        for (let s = 0; s < 16; s += 2) c.play('violapizz', c.at(x, s), 0.4 + 0.4 * s / 16, { note: c.within(root + 12, 48, 62) });
        c.pattern('shakerdown', x, 'x.x.x.x.x.x.x.x.'); c.pattern('cajonbass', x, 'x...x...x...x.x.');
        continue;
      }
      if (x.part === 'break') {
        if (x.lift) for (const [s, v] of [[10, 0.5], [12, 0.7], [13, 0.5], [14, 0.8], [15, 0.7]]) c.play('cajonslap', c.at(x, s), v);
        continue;
      }
      for (const [s, n, v, d] of [[0, root, 0.85, 1.4], [6, root + 7, 0.65, 0.7], [8, root, 0.8, 1.2], [14, next - 1, 0.65, 0.5]]) {
        c.play('upright', c.at(x, s), v, { note: c.within(n, 28, 50), dur: d * c.beat, release: 0.1 });
        c.play('violapizz', c.at(x, s), v * 0.8, { note: c.within(n + 12, 48, 62) });
      }
      const cut = x.fill ? 11 : 16;
      c.pattern('cajonbass', x, ['X.....x.X.......', 'X.....x.X..x....', 'X.....x.X.......', 'X.....x.X.......'][x.phrase].slice(0, cut));
      c.pattern('cajonslap', x, '....x..g.g..x..g'.slice(0, cut), { vel: 0.85 });
      c.pattern('shakerdown', x, 'x.o.x.o.x.o.x.o.'); c.pattern('shakerup', x, '.g.o.g.o.g.o.g.o');
      if (x.part !== 'groove') { c.pattern('woodblock', x, x.phrase % 2 ? '..x..x....x..o..' : '..........x..o..', { vel: 0.8 }); for (const s of [2, 6, 10]) c.play('violinpizz', c.at(x, s), 0.55, { note: c.within(base + chord.notes[s % 4 ? 2 : 1] + 12, 66, 86) }); }
      if (x.part === 'full') { c.pattern('tambourine', x, '....x.......x...'); for (const s of [4, 12]) if (s < cut) c.claps(c.at(x, s), 0.65, { crowd: 2, gain: -2 }); }
      if (x.part !== 'groove' && x.phrase < 2) c.tune('vibes', x, { vel: 0.65, low: 72, high: 91, gain: 1 });
      if (x.fill) for (const [s, who, v] of c.rng.pick([[[11, 'cajonslap', 0.5], [12, 'cajonslap', 0.8], [14, 'cajonslap', 0.6], [15, 'cajonbass', 0.8]], [[12, 'woodblock', 0.8], [13, 'woodblock', 0.6], [14, 'woodblock', 0.9]]])) c.play(who, c.at(x, s), v);
      if (x.first && x.b === 0) c.play('triangle', x.start, 0.7);
    }
    c.pickup = () => { c.play('woodblock', c.drop - c.beat / 2, 0.7, { pickup: true }); c.play('woodblock', c.drop - c.beat / 4, 0.85, { pickup: true }); };
    c.accent = (t, strength) => {
      const chord = c.chordAt(t, chords);
      for (const i of [0, 2, 4]) c.play('marimba', t, 0.95, { exact: true, sure: true, note: base + chord.notes[i], gain: -1 });
      c.play('violapizz', t, 0.9, { exact: true, sure: true, note: c.within(48 + c.tonic + chord.root, 48, 62) });
      if (strength !== 'soft') { c.play('cajonbass', t, 1, { exact: true, sure: true }); c.claps(t, 0.8, { sure: true, crowd: 2 }); }
      if (strength === 'big') { c.play('cymbal', t, 0.6, { exact: true, sure: true, gain: -4 }); c.play('handchime', t, 0.8, { exact: true, sure: true, note: c.within(base + 24, 72, 90) }); }
    };
    c.finish = (t) => {
      const root = c.within(36 + c.tonic, 33, 44);
      c.play('upright', t, 0.9, { exact: true, sure: true, note: root, dur: c.ring }); c.play('violapizz', t, 0.95, { exact: true, sure: true, note: c.within(root + 12, 48, 62) });
      for (const n of [0, 7, 12, minor ? 15 : 16]) c.play('marimba', t, 0.85, { exact: true, sure: true, note: base + n, gain: -1 });
      c.play('handchime', t, 0.8, { exact: true, sure: true, note: c.within(base + 19, 72, 92) }); c.play('handchime', t, 0.6, { exact: true, sure: true, note: c.within(base + 12, 72, 92) });
      c.play('cajonbass', t, 0.9, { exact: true, sure: true }); c.play('triangle', t, 0.6, { exact: true, sure: true });
      c.signOff([['vibes', 72, { vel: 0.8, gain: 2 }], ['marimba', 60, { vel: 0.95, home: null }], ['violapizz', 48, { vel: 0.9, home: null }], ['cajonslap', null, { vel: 0.4 }]]);
    };
  },
};

// ---------- the mix ----------

// Where each group of players sits against the whole, in loudness units, set by meter the way a
// mixer balances a session before listening for the last few decibels; and how much of the shared
// room each one gets.
const DESK = {
  percussion: { faders: { feet: -6, drums: -9, claps: -8, low: -8.5 }, space: { seconds: 0.8, size: 0.9, damp: 0.3, level: -15 } },
  jazz: { faders: { feet: -17, drums: -8, claps: -12, low: -7.5, keys: -6.5 }, space: { seconds: 0.7, size: 0.8, damp: 0.45, level: -17 } },
  soul: { faders: { feet: -9, drums: -7, claps: -11, low: -7, keys: -9 }, space: { seconds: 0.55, size: 0.7, damp: 0.4, level: -18 } },
  piano: { faders: { keys: -1.5, bows: -9.5 }, space: { seconds: 1.9, size: 1.35, damp: 0.35, before: 0.022, level: -14 } },
  strings: { faders: { feet: -7.5, drums: -12, bows: -3.5 }, space: { seconds: 1.7, size: 1.3, damp: 0.35, before: 0.02, level: -13 } },
  mallets: { faders: { feet: -12, claps: -13, low: -9, keys: -3.5, bows: -11 }, space: { seconds: 0.8, size: 0.9, damp: 0.35, level: -16 } },
};
const TO_ROOM = { feet: -10, drums: -3, claps: 0, low: -18, keys: 0, bows: 1 };
// How loud each part of the arrangement plays against the drop. A film breathes; a loop doesn't.
const SHAPE = { intro: -7.5, build: -4, groove: 0, break: -6.5, more: 0.6, full: 1.6, end: 1 };

/** The tone of each group: what an engineer reaches for before anything else. */
function voicing(stems, style) {
  // the low drums: less of the boxy note around 90 Hz, more of the stick
  filter(filter(filter(stems.feet, 'peak', 90, 1.1, -5), 'highshelf', 2300, 0.7, 7), 'lowshelf', 50, 0.7, 4);
  filter(filter(stems.drums, 'peak', 118, 1, -3), 'highshelf', 6000, 0.7, 1.5);
  filter(stems.claps, 'high', 140);
  filter(filter(filter(stems.low, 'peak', 100, 0.8, style === 'jazz' ? -5 : -3), 'peak', 750, 0.8, 3), 'low', 5200);
  if (style === 'piano') filter(filter(filter(stems.keys, 'lowshelf', 120, 0.7, -2), 'peak', 320, 0.8, -2.5), 'highshelf', 3000, 0.7, 5);
  else filter(stems.keys, 'high', 90);
  if (style === 'mallets') filter(stems.keys, 'peak', 300, 0.8, -3.5);
  filter(stems.bows, 'highshelf', 3000, 0.7, 5);
  // instruments recorded close in wide stereo leave a hole in the middle, and vanish on a phone
  desk.width(stems.keys, style === 'piano' ? 0.6 : 0.7);
  desk.width(stems.bows, 0.6);
  desk.width(stems.low, 0.2);
  desk.width(stems.feet, 0.5);
}

/** A slice of a bus, sharing its samples. */
const slice = (bus, a, b) => ({ L: bus.L.subarray(Math.max(0, Math.floor(a * SR)), Math.floor(b * SR)), R: bus.R.subarray(Math.max(0, Math.floor(a * SR)), Math.floor(b * SR)) });

/**
 * @param {{style: string, duration: number, drop?: number, bpm?: number, key?: string, mode?: string,
 *          energy?: number, motif?: {notes: object[], beats: number}|null, breaks?: Array<[number, number]>,
 *          hush?: Array<[number, number]>, intro?: string, end?: number, cuts?: number[], marks?: number[],
 *          hits?: Array<{time: number, strength: string}>, seed?: string}} opts  breaks (thinner), hush (a full
 *        stop) and end in seconds; cuts are the scene changes, and marks when a sound effect strikes, to
 *        choose a tempo by
 * @returns {{L: Float32Array, R: Float32Array, stems: object, bpm: number, end: number, sections: object[], notes: object[]}}
 */
function buildScore(opts) {
  const spec = STYLES[opts.style];
  if (!spec) throw new Error(`no recorded style called "${opts.style}"`);
  const drop = Math.max(0, opts.drop || 0);
  const hits = accents(opts);
  const card = endCard(opts);
  const bpm = tempoOf(opts);
  const energy = Math.min(5, Math.max(1, Math.round(opts.energy || 3)));
  const key = opts.key || spec.key;
  const mode = opts.mode === 'major' || opts.mode === 'minor' ? opts.mode : spec.mode;
  const plan = layOut({ style: opts.style, duration: opts.duration, drop, breaks: opts.breaks || [], hush: opts.hush || [], intro: opts.intro, bpm,
    end: opts.end, card, said: opts.said || 0, tag: opts.motif ? Math.min(LOGO, opts.motif.notes.length) : 0, late: (STYLES[opts.style].swing || 0) / 2, energy });

  const landed = hits.filter((h) => h.time < plan.end - 0.1);
  for (const time of plan.returns) {
    if (![drop, ...landed.map((h) => h.time)].some((t) => Math.abs(t - time) < 0.1)) landed.push({ time, strength: opts.style === 'piano' || energy < 3 ? 'soft' : 'hard' });
  }
  let played = [];
  const perform = (lean) => {
    const c = new Session({ ...opts, key, mode, bpm, energy, hits: landed }, plan);
    if (lean) c.lean = lean;
    // the home note nearest middle C, as an offset, for parts written around the middle of the keyboard
    c.tonicNear = c.tonic > 6 ? c.tonic - 12 : c.tonic;
    c.chordAt = (t, chords) => chords[(((Math.floor((t - drop) / plan.bar + 1e-3)) % 4) + 4) % 4];
    PLAY[opts.style](c);
    if (drop > 0.3) {
      // (with a full stop right up to the drop, the silence is the run-up)
      if (opts.intro !== 'silence' && !(opts.hush || []).some(([a, b]) => a < drop - 0.05 && b > drop - 0.3)) {
        if (plan.breath[1] - plan.breath[0] > 0.1) c.pickup();
        // a cymbal swelling into the drop, if there's room for one
        const lead = drop - 0.15;
        const swell = lead > 3.9 ? 0.9 : lead > 2.4 ? 0.7 : lead > 1.35 ? 0.5 : 0;
        if (swell && opts.style !== 'jazz' && opts.style !== 'soul') c.play('swell', drop, swell, { sure: true, exact: true, gain: { percussion: -3, piano: -9, strings: -2, mallets: -8 }[opts.style] - 30 * Math.log10(swell) });
      }
      if (c.arrive) c.arrive(drop);
      else c.accent(drop, energy >= 3 && opts.style !== 'jazz' ? 'big' : 'hard');
    }
    for (const h of c.accents) c.accent(h.time, h.strength || 'hard');
    c.finish(plan.end);
    voicing(c.bus, opts.style);
    played = c.notes;
    return c.bus;
  };

  // Played once to set the faders and hear how loud each part of the piece comes out, then again
  // with the players leaning in or holding back so the piece has the shape it should. Turning a
  // finished mix up and down instead would drag every ringing cymbal with it.
  const { faders, space } = DESK[opts.style];
  const parts = [];
  for (const x of plan.bars) {
    const last = parts[parts.length - 1];
    const [from, to] = x.only || [x.start, x.start + plan.bar];
    if (last && last.part === x.part) last.to = to;
    else parts.push({ part: x.part, from: Math.max(0, from), to });
  }
  const balance = (stems) => Object.fromEntries(Object.entries(stems).map(([k, bus]) => {
    if (faders[k] === undefined) return [k, 0];
    const now = desk.loudness(bus);
    return [k, Number.isFinite(now) ? faders[k] - 18 - now : 0];
  }));
  const blend = (stems, levels) => {
    const out = new Bus(Math.floor(opts.duration * SR));
    for (const [k, bus] of Object.entries(stems)) out.mix(bus, levels[k]);
    return out;
  };
  const first = perform();
  const rough = blend(first, balance(first));
  const loudOf = (p) => desk.loudness(slice(rough, p.from, Math.min(p.to, plan.end)));
  const main = parts.filter((p) => ['groove', 'more', 'full'].includes(p.part) && p.to - p.from > 1);
  const reference = main.length ? loudOf(main[0]) : desk.loudness(rough);
  for (const p of parts) {
    const now = p.part === 'rest' || p.to - p.from < 0.5 ? -Infinity : loudOf(p);
    p.lean = Number.isFinite(now) ? Math.max(-8, Math.min(12, reference + SHAPE[p.part] - now)) : 0;
  }
  const leanAt = (t) => {
    let lean = 0;
    for (const p of parts) if (t >= p.from - 0.03) lean = p.lean;
    return t >= plan.end - 0.03 ? SHAPE.end : lean;
  };
  const stems = perform(leanAt);
  const levels = balance(stems);
  for (const [k, bus] of Object.entries(stems)) bus.ride(() => db(levels[k]));

  const send = new Bus(Math.floor(opts.duration * SR));
  for (const [k, bus] of Object.entries(stems)) send.mix(bus, TO_ROOM[k]);
  stems.room = room(send, space);
  desk.levelTo(stems.room, -18 + space.level);

  // The drums as a group: the untouched hits, and a compressed copy under them for body.
  const kit = [stems.feet, stems.drums, stems.claps];
  const group = new Bus(send.length);
  for (const b of kit) group.mix(b);
  const top = 20 * Math.log10(desk.peakOf(group) + 1e-9);
  for (const b of kit) desk.compress(b, { key: group, threshold: top - 17, ratio: 4, attack: 14, release: 110, gain: 5, blend: 0.55 });
  const bassTop = 20 * Math.log10(desk.peakOf(stems.low) + 1e-9);
  desk.compress(stems.low, { threshold: bassTop - 10, ratio: 3, attack: 25, release: 160, gain: 2 });

  const out = new Bus(send.length);
  for (const s of Object.values(stems)) out.mix(s);
  desk.levelTo(out, -18);
  desk.compress(out, { threshold: -17, ratio: 1.8, attack: 30, release: 220, knee: 10, gain: 1, listen: 90 });
  desk.softClip(out, -2.5, 0.5);
  desk.levelTo(out, -18);

  // The last hit rings out on its own, with a hand on the fader so it's gone when the picture is: a
  // concert drum or a bass string goes on sounding for longer than most videos leave it.
  const last = Math.max(plan.end, plan.logo ? plan.logo.home : 0);
  const from = last + Math.min(1.2, (opts.duration - last) * 0.3);
  const fall = (t) => (t <= from ? 1 : db(-28 * ((t - from) / (opts.duration - from)) ** 1.2));
  for (const s of [out, ...Object.values(stems)]) s.ride(fall);
  return { L: out.L, R: out.R, stems, bpm, end: plan.end, beat: plan.beat, sections: plan.bars.map(({ start, part, only }) => ({ start: only ? only[0] : start, part })),
    notes: played.sort((a, b) => a.time - b.time) };
}

module.exports = { STYLES, LOGO, buildScore, closing, tempoOf, layOut, landing, tagTimes, scoreReady: ready };
