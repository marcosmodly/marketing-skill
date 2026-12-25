'use strict';
/*
 * The mixing desk: a compressor, a soft clipper, a ducker, and a look-ahead limiter, as an
 * engineer would patch them, working on the stereo buses of kit.js.
 *
 * Real drums have peaks 20 dB and more over their average. Turned up to the loudness the platforms
 * play at, those peaks would clip, and a limiter left to catch them all flattens the hits (which is
 * what the old mix did). So the work is shared out: a little compression on the drums, a touch of
 * soft clipping where the ear forgives it, and a limiter that only sees what's left.
 *
 * mixdown() is the final mix of a video: music, effects and voice in, one track out, at the
 * loudness the platforms play at.
 */
const { spawnSync } = require('child_process');
const { SR, Bus, filter, takes, db } = require('./kit');

/**
 * A stereo-linked compressor. threshold and gain in dB; attack and release in ms; the slow attack
 * lets the front of a hit through and holds the body after it. blend: how much of the compressed
 * sound to mix with the untouched one (1 = all of it). listen: a high-pass on what it listens to,
 * so a kick doesn't make everything pump.
 */
function compress(bus, { threshold = -24, ratio = 3, attack = 15, release = 120, gain = 0, knee = 6, blend = 1, listen = 0, key = null } = {}) {
  const up = Math.exp(-1 / (attack / 1000 * SR));
  const down = Math.exp(-1 / (release / 1000 * SR));
  const src = key || bus;
  const { L, R } = bus;
  const a = listen ? Math.exp(-2 * Math.PI * listen / SR) : 0;
  let hl = 0; let hr = 0; let pl = 0; let pr = 0;
  let level = -90;
  const make = db(gain);
  let most = 0;
  for (let i = 0; i < L.length; i++) {
    let l = src.L[i];
    let r = src.R[i];
    if (listen) {
      hl = a * (hl + l - pl); pl = l; l = hl;
      hr = a * (hr + r - pr); pr = r; r = hr;
    }
    const x = 20 * Math.log10(Math.max(Math.abs(l), Math.abs(r)) + 1e-9);
    level = x > level ? up * level + (1 - up) * x : down * level + (1 - down) * x;
    const over = level - threshold;
    let cut = 0;
    if (over > knee / 2) cut = over * (1 - 1 / ratio);
    else if (over > -knee / 2) cut = (1 - 1 / ratio) * (over + knee / 2) ** 2 / (2 * knee);
    if (cut > most) most = cut;
    const g = (1 - blend) + blend * db(-cut) * make;
    L[i] *= g;
    R[i] *= g;
  }
  return most;
}

/** Rounds peaks over `ceiling` (dB) instead of cutting them square: transparent for a few dB of a drum hit. */
function softClip(bus, ceiling = -3, softness = 0.45) {
  const c = db(ceiling);
  const start = c * (1 - softness);
  const span = c - start;
  for (const x of [bus.L, bus.R]) {
    for (let i = 0; i < x.length; i++) {
      const v = Math.abs(x[i]);
      if (v > start) x[i] = Math.sign(x[i]) * (start + span * Math.tanh((v - start) / span));
    }
  }
}

/** Turns `bus` down while `key` is sounding: how much at most, and how fast it lets go. */
function duck(bus, key, { most = 3, threshold = -30, range = 14, attack = 4, release = 160, hold = 0 } = {}) {
  const up = Math.exp(-1 / (attack / 1000 * SR));
  const down = Math.exp(-1 / (release / 1000 * SR));
  let e = 0;
  let wait = 0;
  for (let i = 0; i < bus.L.length; i++) {
    const x = Math.max(Math.abs(key.L[i]), Math.abs(key.R[i]));
    const want = Math.max(0, Math.min(1, (20 * Math.log10(x + 1e-9) - threshold) / range));
    if (want > e) { e = up * e + (1 - up) * want; wait = hold / 1000 * SR; } else if (wait > 0) wait--; else e = down * e + (1 - down) * want;
    const g = db(-most * e);
    bus.L[i] *= g;
    bus.R[i] *= g;
  }
}

/** Integrated loudness of a bus (LUFS, gated, ITU-R BS.1770). */
function loudness(bus) {
  const n = bus.L.length;
  const win = Math.floor(0.4 * SR);
  const hop = Math.floor(0.1 * SR);
  const power = new Float64Array(n + 1);
  for (const x of [bus.L, bus.R]) {
    let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0; let u1 = 0; let u2 = 0; let v1 = 0; let v2 = 0;
    for (let i = 0; i < n; i++) {
      const y = 1.53512485958697 * x[i] - 2.69169618940638 * x1 + 1.19839281085285 * x2 + 1.69065929318241 * y1 - 0.73248077421585 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
      const v = y - 2 * u1 + u2 + 1.99004745483398 * v1 - 0.99007225036621 * v2;
      u2 = u1; u1 = y; v2 = v1; v1 = v;
      power[i + 1] += v * v;
    }
  }
  for (let i = 0; i < n; i++) power[i + 1] += power[i];
  const blocks = [];
  if (n < win) blocks.push(power[n] / Math.max(1, n));
  for (let i = 0; i + win <= n; i += hop) blocks.push((power[i + win] - power[i]) / win);
  const lu = (p) => -0.691 + 10 * Math.log10(p + 1e-15);
  const loud = blocks.filter((p) => lu(p) > -70);
  if (!loud.length) return -Infinity;
  const mean = (list) => list.reduce((s, p) => s + p, 0) / list.length;
  const gate = lu(mean(loud)) - 10;
  return lu(mean(loud.filter((p) => lu(p) > gate)));
}

/** Raises or lowers a bus to a loudness. Returns the change in dB. */
function levelTo(bus, target) {
  const now = loudness(bus);
  if (!Number.isFinite(now)) return 0;
  const g = db(target - now);
  for (let i = 0; i < bus.L.length; i++) { bus.L[i] *= g; bus.R[i] *= g; }
  return target - now;
}

const peakOf = (bus) => {
  let p = 0;
  for (let i = 0; i < bus.L.length; i++) p = Math.max(p, Math.abs(bus.L[i]), Math.abs(bus.R[i]));
  return p;
};

// The wave a player draws through the samples can rise well above them, most of all on a sharp,
// bright hit. These weights give its height a quarter, a half and three quarters of the way from
// one sample to the next, which is how loudness meters measure a "true" peak.
const REACH = 12;
const BETWEEN = [0.25, 0.5, 0.75].map((f) => Float64Array.from({ length: 2 * REACH }, (_, k) => {
  const x = k - REACH + 1 - f;
  const w = 0.42 + 0.5 * Math.cos(Math.PI * x / REACH) + 0.08 * Math.cos(2 * Math.PI * x / REACH);
  return Math.sin(Math.PI * x) / (Math.PI * x) * w;
}));

/** The highest a bus's wave gets from sample i to the next one, on either side; exact only when it's
 *  anywhere near `matters`, since that's the only time it's needed. */
function truePeakAt(bus, i, matters) {
  let p = 0;
  for (const x of [bus.L, bus.R]) {
    const here = Math.max(Math.abs(x[i]), Math.abs(x[i + 1] || 0));
    if (here > p) p = here;
    if (here < matters * 0.4 || i < REACH || i + REACH + 1 > x.length) continue;
    for (const w of BETWEEN) {
      let sum = 0;
      for (let k = 0; k < w.length; k++) sum += w[k] * x[i - REACH + 1 + k];
      if (sum < 0) sum = -sum;
      if (sum > p) p = sum;
    }
  }
  return p;
}

/** Holds peaks under `ceiling` (dB) by turning down just before they arrive. Returns the most it had to. */
function limit(bus, ceiling = -1, { ahead = 3, release = 80 } = {}) {
  const c = db(ceiling);
  const n = bus.L.length;
  const look = Math.max(1, Math.floor(ahead / 1000 * SR));
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = truePeakAt(bus, i, c);
    need[i] = p > c ? c / p : 1;
  }
  // the lowest gain needed in the next few ms, smoothed so the turn is never heard as a click
  const low = new Float32Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (tail > head && need[queue[tail - 1]] >= need[i]) tail--;
    queue[tail++] = i;
    while (queue[head] > i + look) head++;
    low[i] = need[queue[head]];
  }
  const back = Math.exp(-1 / (release / 1000 * SR));
  let g = 1;
  let sum = look;
  const window = new Float32Array(look).fill(1);
  let least = 1;
  for (let i = 0; i < n; i++) {
    g = low[i] < g ? low[i] : 1 - (1 - g) * back;
    if (g > low[i]) g = low[i];
    const k = i % look;
    sum += g - window[k];
    window[k] = g;
    const s = Math.min(sum / look, g);
    if (s < least) least = s;
    bus.L[i] *= s;
    bus.R[i] *= s;
  }
  return -20 * Math.log10(least);
}

/** Narrows or widens a bus: 0 is mono, 1 leaves it alone. */
function width(bus, w) {
  for (let i = 0; i < bus.L.length; i++) {
    const m = (bus.L[i] + bus.R[i]) / 2;
    const s = (bus.L[i] - bus.R[i]) / 2 * w;
    bus.L[i] = m + s;
    bus.R[i] = m - s;
  }
}

const copy = (bus) => ({ L: Float32Array.from(bus.L), R: Float32Array.from(bus.R) });

/** Reads any audio (or a video's sound) as stereo samples at 48 kHz. */
function decode(file, { start = 0, length } = {}) {
  const run = spawnSync('ffmpeg', ['-v', 'error', ...(start ? ['-ss', String(start)] : []), ...(length ? ['-t', String(length)] : []),
    '-i', file, '-vn', '-f', 'f32le', '-ac', '2', '-ar', String(SR), 'pipe:1'], { maxBuffer: 2 ** 31 - 1 });
  if (run.error || run.status !== 0) throw new Error(`couldn't read the sound in ${file}: ${run.error ? run.error.message : String(run.stderr).trim()}`);
  const all = new Float32Array(run.stdout.buffer, run.stdout.byteOffset, Math.floor(run.stdout.length / 4));
  const bus = new Bus(all.length >> 1);
  for (let i = 0; i < bus.length; i++) { bus.L[i] = all[2 * i]; bus.R[i] = all[2 * i + 1]; }
  return bus;
}

/** A WAV file: 24-bit whole numbers for an editing program, or 32-bit floats for the next step here. */
function wav(bus, bits = 32) {
  const n = bus.L.length;
  const bytes = bits / 8;
  const buf = Buffer.alloc(44 + n * 2 * bytes);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2 * bytes, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(bits === 32 ? 3 : 1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2 * bytes, 28); buf.writeUInt16LE(2 * bytes, 32); buf.writeUInt16LE(bits, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2 * bytes, 40);
  let at = 44;
  for (let i = 0; i < n; i++) {
    for (const v of [bus.L[i], bus.R[i]]) {
      if (bits === 32) buf.writeFloatLE(v, at);
      else buf.writeIntLE(Math.max(-8388608, Math.min(8388607, Math.round(v * 8388607))), at, 3);
      at += bytes;
    }
  }
  return buf;
}

// ---------- the voice ----------

// The average spectrum of clear speech, per octave: what a voice recorded well sits near.
const SPEECH = [[125, -4], [250, 0], [500, 0], [1000, -5], [2000, -9], [4000, -12], [8000, -17]];

/**
 * A voice channel. The tone is corrected toward clear speech (a boomy corner or a dull laptop
 * microphone moves halfway there, never more than 4 dB), hiss on the s sounds is turned down as
 * it happens, and two gentle compressors even out loud and quiet words.
 */
function voiceStrip(bus) {
  filter(filter(bus, 'high', 75), 'high', 65);
  const power = (freq) => {
    const x = filter(copy(bus), 'band', freq, 1.41);
    let p = 0;
    for (let i = 0; i < x.L.length; i++) p += x.L[i] ** 2 + x.R[i] ** 2;
    return 10 * Math.log10(p / x.L.length + 1e-12);
  };
  const off = SPEECH.map(([freq, want]) => power(freq) - want);
  const usual = off.slice(1, 5).reduce((a, b) => a + b, 0) / 4;
  SPEECH.forEach(([freq], i) => {
    const fix = Math.max(-4, Math.min(4, (usual - off[i]) / 2));
    if (Math.abs(fix) > 0.5) filter(bus, 'peak', freq, 1, i === SPEECH.length - 1 ? Math.min(2, fix) : fix);
  });
  // sibilance: only when 5 to 9 kHz jumps out over the rest of the word
  const hiss = filter(filter(copy(bus), 'high', 5200), 'low', 9500);
  const fast = Math.exp(-1 / (0.002 * SR));
  const slow = Math.exp(-1 / (0.05 * SR));
  let e = 0;
  let all = 0;
  for (let i = 0; i < bus.L.length; i++) {
    const h = Math.max(Math.abs(hiss.L[i]), Math.abs(hiss.R[i]));
    const x = Math.max(Math.abs(bus.L[i]), Math.abs(bus.R[i]));
    e = h > e ? fast * e + (1 - fast) * h : slow * e;
    all = x > all ? fast * all + (1 - fast) * x : slow * all;
    const over = e / (all + 1e-5);
    const cut = over > 0.32 && all > 0.004 ? Math.min(0.55, (over - 0.32) * 1.8) : 0;
    bus.L[i] -= hiss.L[i] * cut;
    bus.R[i] -= hiss.R[i] * cut;
  }
  const top = 20 * Math.log10(peakOf(bus) + 1e-9);
  compress(bus, { threshold: top - 16, ratio: 2, attack: 25, release: 220, knee: 10 });
  compress(bus, { threshold: top - 9, ratio: 3, attack: 4, release: 90, knee: 6 });
  return bus;
}

/** 0 to 1, a hundred times a second: whether someone is speaking, opening just before the words
 *  and holding through the gaps between them, so the music doesn't pump. */
function speaking(voice, back = null) {
  const hop = SR / 100;
  const slots = Math.ceil(voice.L.length / hop);
  const level = new Float32Array(slots);
  for (let k = 0; k < slots; k++) {
    let p = 0;
    for (let i = k * hop; i < Math.min(voice.L.length, (k + 1) * hop); i++) p += voice.L[i] ** 2 + voice.R[i] ** 2;
    level[k] = 10 * Math.log10(p / hop / 2 + 1e-12);
  }
  const top = [...level].sort((a, b) => b - a)[Math.floor(slots * 0.05)];
  const on = new Float32Array(slots);
  for (let k = 0; k < slots; k++) if (level[k] > top - 28) for (let j = Math.max(0, k - 12); j < Math.min(slots, k + 38); j++) on[j] = 1;
  // eased in over about a tenth of a second and out over half of one
  let v = 0;
  for (let k = 0; k < slots; k++) { v += (on[k] - v) * (on[k] > v ? 0.2 : 0.045); on[k] = v; }
  // the music's last hit doesn't wait for that: if the talking is over, it's at full level as it lands
  const hit = back === null ? slots : Math.round(back * 100);
  if (!level.subarray(Math.min(slots, hit + 2)).some((x) => x > top - 28)) {
    for (let k = Math.max(0, hit - 4); k < slots; k++) on[k] = Math.min(on[k], Math.max(0, (hit - 1 - k) / 4));
  }
  return (t) => {
    const x = Math.max(0, Math.min(slots - 1, t * 100));
    const k = Math.floor(x);
    return on[k] + (on[Math.min(slots - 1, k + 1)] - on[k]) * (x - k);
  };
}

// ---------- the final mix ----------

/** The sound of a quiet room, so a silence in the cut sounds held and not like the file broke. */
function roomTone(n, level = -58) {
  const [take] = takes('room');
  const bus = new Bus(n);
  const step = 10;
  for (let t = 0; t < n / SR; t += step) {
    bus.play(take, t + take.sync / SR, { gain: level + 20, shape: (x) => Math.min(1, x * 12, t === 0 && x < 0.1 ? 1 : (1 - x) * 12) });
  }
  return bus;
}

/**
 * Balances the parts of a soundtrack against each other. Each is a stereo bus as long as the video,
 * or null: the music, the effects, the voice, and a quiet room under it all (roomTone). The music
 * sits under a voice, and steps back further while it speaks, most of all in the range where words
 * are understood; and it gives way for a moment to a big hit.
 *
 * Returns the parts (stems) as they sit in the mix; master(ceiling), which makes the finished sound
 * at `loud` LUFS with no peak over `ceiling` dB, its hits still standing up from the rest; and
 * gain, what master turned the parts up by, in dB. last: when the music's last hit lands, in seconds,
 * which comes through at full level even right behind the last word.
 */
function mixdown({ music = null, effects = null, voice = null, tone = null, last = null, loud = -14, fade = 0.25 }) {
  const n = (music || effects || voice).L.length;
  const stems = {};
  const talk = voice ? speaking(voice, last) : null;
  if (voice) { stems.voice = copy(voice); levelTo(stems.voice, -18); }
  if (music) {
    stems.music = copy(music);
    levelTo(stems.music, voice ? -23 : -18);
    if (talk) {
      const words = filter(copy(stems.music), 'band', 2000, 0.55);
      for (const c of ['L', 'R']) for (let i = 0; i < n; i++) stems.music[c][i] -= words[c][i] * 0.5 * talk(i / SR);
      ride(stems.music, (t) => db(-8.5 * talk(t)));
    }
  }
  if (effects) {
    stems.effects = copy(effects);
    if (talk) ride(stems.effects, (t) => db(-3 - 3 * talk(t)));
    if (music) duck(stems.music, stems.effects, { most: 3, threshold: -20, range: 12, attack: 2, release: 170 });
  }
  if (tone) stems.tone = copy(tone);
  const end = Math.max(1, Math.floor(fade * SR));
  const sum = new Bus(n);
  for (const s of Object.values(stems)) {
    for (let i = Math.max(0, n - end); i < n; i++) { const g = (n - i) / end; s.L[i] *= g; s.R[i] *= g; }
    sum.mix(s);
  }

  const now = loudness(sum);
  // a page with nothing but a few clicks isn't turned up until they're a wall of noise
  let gain = Number.isFinite(now) ? Math.min(music || voice ? 40 : 10, loud - now) : 0;
  const held = Number.isFinite(now) && gain < loud - now - 0.01;
  const master = (ceiling = -1.2) => {
    let out;
    let squeezed;
    for (let pass = 0; pass < 5; pass++) {
      out = copy(sum);
      for (const x of [out.L, out.R]) for (let i = 0; i < n; i++) x[i] *= db(gain);
      softClip(out, ceiling + 0.4, 0.38);
      squeezed = limit(out, ceiling, { ahead: 4, release: 90 });
      const miss = held ? 0 : loud - loudness(out);
      if (!Number.isFinite(miss) || Math.abs(miss) < 0.08) break;
      gain += miss;
    }
    return { L: out.L, R: out.R, squeezed };
  };
  return { stems, master, get gain() { return gain; } };
}

/** Multiplies a bus by a level that changes over time. */
const ride = (bus, levelAt) => Bus.prototype.ride.call(bus, levelAt);

module.exports = { compress, softClip, duck, loudness, levelTo, peakOf, limit, width, filter, decode, wav, voiceStrip, speaking, roomTone, mixdown };
