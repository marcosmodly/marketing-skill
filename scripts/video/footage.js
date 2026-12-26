'use strict';
/*
 * Reads a finished video or a generated clip as numbers, with nothing but ffmpeg: small gray
 * frames for its motion, a few full-size ones for its detail, and its sound's level over time.
 * slop.js and realism.js build their checks on it.
 */
const fs = require('fs');
const { spawnSync } = require('child_process');
const { SR, filter } = require('./kit');

const run = (cmd, args, maxBuffer = 1 << 29) => spawnSync(cmd, args, { maxBuffer });

// ffmpeg's option for handing on every frame as it is, dropping and repeating none. It was -vsync
// until version 5.1, and 4.4 is what Ubuntu 22.04 still installs.
let passthrough = null;
function everyFrame() {
  if (!passthrough) {
    const m = /ffmpeg version n?(\d+)\.(\d+)/.exec(String(run('ffmpeg', ['-version']).stdout || ''));
    const old = m && (Number(m[1]) < 5 || (Number(m[1]) === 5 && Number(m[2]) < 1));
    passthrough = [old ? '-vsync' : '-fps_mode', 'passthrough'];
  }
  return passthrough;
}

// Words on a picture, as the end of a chain of filters. Some builds of ffmpeg can't write (drawtext needs a
// font, and since version 6.1 a library that many leave out), so it's tried once: a sheet without its
// labels still beats no sheet.
let writes = null;
function canWrite() {
  if (writes === null) writes = run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=64x64:d=0.1', '-vf', 'drawtext=text=a', '-frames:v', '1', '-f', 'null', '-']).status === 0;
  return writes;
}
const caption = (text, { x = 8, size = 22 } = {}) => (canWrite() ? `,drawtext=text='${text}':x=${x}:y=${x}:fontsize=${size}:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6` : '');

// The EXIF orientation of a JPEG (1 is upright), read from its APP1 segment.
function jpegOrientation(file) {
  try {
    const buf = fs.readFileSync(file);
    if (buf[0] !== 0xff || buf[1] !== 0xd8) return 1;
    let i = 2;
    while (i + 4 < buf.length && buf[i] === 0xff) {
      const marker = buf[i + 1];
      if (marker === 0xda) break;
      const len = buf.readUInt16BE(i + 2);
      if (marker === 0xe1 && buf.toString('latin1', i + 4, i + 10) === 'Exif\0\0') {
        const t = i + 10;
        const le = buf.toString('latin1', t, t + 2) === 'II';
        const u16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
        const u32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
        const ifd = t + u32(t + 4);
        for (let k = 0, n = u16(ifd); k < n; k++) {
          const e = ifd + 2 + k * 12;
          if (u16(e) === 0x0112) return u16(e + 8) || 1;
        }
        return 1;
      }
      i += 2 + len;
    }
  } catch { /* unreadable: treat as upright */ }
  return 1;
}
// How to read a photo the right way up: the arguments before its -i, and the filter that turns it. Some
// versions of ffmpeg turn a photo by themselves and some don't, so this does it for all of them.
const UPRIGHT = { 2: 'hflip', 3: 'hflip,vflip', 4: 'vflip', 5: 'transpose=0', 6: 'transpose=1', 7: 'transpose=3', 8: 'transpose=2' };
function upright(file) {
  const filter = UPRIGHT[jpegOrientation(file)] || '';
  return { filter, args: filter ? ['-noautorotate'] : [] };
}

// A phone held upright stores its picture sideways and writes down the turn, so the size in the file is
// the wrong way round: every size read here is the one the picture is shown at.
const TURNED = 'stream_side_data=rotation:stream_tags=rotate';
const shown = (stream, orientation = 1) => {
  const turn = Number((stream.side_data_list || []).find((d) => d.rotation !== undefined)?.rotation ?? stream.tags?.rotate ?? 0);
  return Math.abs(turn) % 180 === 90 || orientation >= 5 ? [stream.height, stream.width] : [stream.width, stream.height];
};

// The size a photo or clip is shown at, and a clip's length: { w, h, duration }, or null when it can't be read.
function sizeOf(file) {
  const r = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', `stream=width,height:${TURNED}:format=duration`, '-of', 'json', file]);
  if (r.status !== 0) return null;
  let j;
  try { j = JSON.parse(r.stdout); } catch { return null; }
  const [s] = j.streams || [];
  if (!s || !s.width) return null;
  const [w, h] = shown(s, jpegOrientation(file));
  return { w, h, duration: parseFloat((j.format || {}).duration) || 0 };
}

function probe(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', `stream=codec_type,width,height,avg_frame_rate:${TURNED}:format=duration:format_tags`, '-of', 'json', file]);
  if (r.error) throw new Error('ffprobe is missing; install ffmpeg');
  if (r.status !== 0) throw new Error(`can't read ${file}: ${String(r.stderr).trim().split('\n').pop()}`);
  const j = JSON.parse(r.stdout);
  const v = (j.streams || []).find((s) => s.codec_type === 'video');
  if (!v) throw new Error(`${file} has no picture`);
  const [n, d] = String(v.avg_frame_rate || '30/1').split('/').map(Number);
  const [width, height] = shown(v);
  return {
    width, height, fps: d ? n / d : n || 30, duration: parseFloat((j.format || {}).duration) || 0,
    sound: (j.streams || []).some((s) => s.codec_type === 'audio'), tags: (j.format || {}).tags || {},
  };
}

// ---------- color
//
// Video stores color as brightness and two differences, and there are two recipes for turning
// those back into red, green and blue: BT.601, from standard definition, and BT.709, from HD.
// Players take HD video as BT.709 whether or not the file says so, while ffmpeg takes unlabeled
// video as BT.601, and writes it that way too. Mix them up and a brand's orange comes out yellower
// and its green darker. So everything here says which one it means.

// How to encode finished frames: BT.709, and labeled so. The labels are on the frames and on the
// encoder, since ffmpeg versions differ in which one they listen to.
const EXACT = 'flags=bicubic+accurate_rnd+full_chroma_int';
const TO_VIDEO = `scale=out_color_matrix=bt709:out_range=tv:${EXACT},format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709`;
const labels = (name) => ['-color_primaries', name, '-color_trc', name, '-colorspace', name, '-color_range', 'tv'];
const VIDEO_LABELS = labels('bt709');

let zscale = null;
const canToneMap = () => {
  if (zscale === null) zscale = / zscale /.test(run('ffmpeg', ['-hide_banner', '-filters']).stdout || '');
  return zscale;
};

// How to read a clip so it looks on the page the way it looks in a player. Returns { before, matrix,
// problem }: `before` goes at the start of the filter chain, and `matrix` is what the scale filter
// should read it as (in_color_matrix). An iPhone films in HDR unless it's told not to; its frames
// look gray and flat when they're taken as they are, so they're tone-mapped to ordinary video.
function colorOf(file) {
  const r = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,color_space,color_transfer', '-of', 'json', file]);
  let v = {};
  try { [v] = JSON.parse(r.stdout).streams; } catch { /* read as ordinary HD video */ }
  const hdr = { 'arib-std-b67': 'HLG', smpte2084: 'PQ' }[v.color_transfer];
  if (hdr && canToneMap()) {
    return { hdr, matrix: 'bt709', problem: '',
      before: 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:param=0.4:desat=0:peak=5,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,' };
  }
  const known = { bt709: 'bt709', smpte170m: 'bt601', bt470bg: 'bt601', fcc: 'bt601', bt2020nc: 'bt2020', bt2020c: 'bt2020' }[v.color_space];
  const matrix = known || (Math.max(v.width || 1920, v.height || 1080) >= 1280 ? 'bt709' : 'bt601');
  return { hdr: hdr || '', matrix, before: '', problem: hdr ? `was filmed in HDR, and this ffmpeg can't convert it (it has no zscale filter), so its colors will look washed out; export it as SDR, or install a full ffmpeg build` : '' };
}

// A JPEG is always BT.601 at full range, which is how a browser reads it. This turns RGB into one. It has
// to come from RGB: asked to go from one recipe to the other in one step, ffmpeg 4.4 and 7.0 leave the
// colors as they were, and an orange comes out brown.
const TO_JPEG = `scale=out_color_matrix=bt601:out_range=pc:${EXACT},format=yuvj420p`;

// The filter that turns a clip's frames into RGB the way a player shows them: ahead of stills to
// look at, and of any work on the colors. Scale down before it, not after; it's quicker.
function asSeen(file) {
  const c = colorOf(file);
  return `${c.before}scale=in_color_matrix=${c.matrix}:out_range=pc:${EXACT},format=gbrp`;
}

// For re-encoding part of a clip (a cut, a crop) so the copy looks like the original: `first` goes
// at the start of the filter chain, `last` at its end, and `labels` with the codec's options. A small
// crop of an HD clip has to say that its color is HD's, or its size would say otherwise.
function keepColor(file) {
  const c = colorOf(file);
  const name = { bt709: 'bt709', bt601: 'smpte170m' }[c.matrix];
  return {
    first: c.before, labels: name ? labels(name) : [], problem: c.problem,
    last: `scale=out_range=tv,format=yuv420p${name ? `,setparams=range=tv:color_primaries=${name}:color_trc=${name}:colorspace=${name}` : ''}`,
  };
}

// Every frame as a small gray picture. Returns { w, h, fps, count, at(i) }. A long video is read at
// its own rate up to `limit` seconds, since lower rates hide repeated frames and flicker. A phone's or a
// screen recording's frames aren't evenly spaced: `even` makes them so, for telling what happens when.
function grays(file, info, { w = 72, limit = 90, even = false } = {}) {
  const h = Math.max(2, 2 * Math.round((w * info.height) / info.width / 2));
  const r = run('ffmpeg', ['-v', 'error', '-t', String(limit), '-i', file, '-an', '-vf', `${even ? `fps=${info.fps},` : ''}scale=${w}:${h}:flags=area,format=gray`, ...everyFrame(), '-f', 'rawvideo', '-']);
  if (r.status !== 0) throw new Error(`can't decode ${file}: ${String(r.stderr).trim().split('\n').pop()}`);
  const size = w * h;
  return { w, h, fps: info.fps, count: Math.floor(r.stdout.length / size), at: (i) => r.stdout.subarray(i * size, (i + 1) * size) };
}

// Mean absolute difference between two gray pictures, 0..255.
function difference(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const median = (list) => {
  if (!list.length) return 0;
  const s = [...list].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
// How much a list varies for its size: standard deviation over mean.
const spread = (list) => {
  const m = mean(list);
  return m ? Math.sqrt(mean(list.map((v) => (v - m) ** 2))) / m : 0;
};

// The change from each frame to the next, and the cuts: a jump far bigger than its neighbours, to a picture that
// stays (a flash or a flicker jumps too, and comes straight back).
function changes(frames) {
  const diff = [0];
  for (let i = 1; i < frames.count; i++) diff.push(difference(frames.at(i - 1), frames.at(i)));
  const cuts = [];
  for (let i = 1; i < diff.length; i++) {
    const near = [...diff.slice(Math.max(1, i - 6), i), ...diff.slice(i + 1, i + 7)];
    if (diff[i] > 14 && diff[i] > 3.2 * (median(near) + 1) && (!cuts.length || i - cuts[cuts.length - 1] > frames.fps * 0.2)
      && i > 1 && (i + 2 >= frames.count || Math.min(difference(frames.at(i - 1), frames.at(i + 1)), difference(frames.at(i - 1), frames.at(i + 2)), difference(frames.at(i - 2), frames.at(i))) > diff[i] * 0.5)) cuts.push(i);
  }
  return { diff, cuts };
}

// Stretches where not one frame changes, as [start, end] seconds.
function stills(diff, fps, { under = 0.05, least = 1 } = {}) {
  const out = [];
  let from = null;
  for (let i = 1; i <= diff.length; i++) {
    if (i < diff.length && diff[i] < under) { if (from === null) from = i - 1; } else if (from !== null) {
      if ((i - 1 - from) / fps >= least) out.push([from / fps, (i - 1) / fps]);
      from = null;
    }
  }
  return out;
}

// The middle of the frame at full size, as gray pixels: for texture, which scaling would average away.
function crop(file, info, t, size = 512) {
  const w = Math.min(size, 2 * Math.floor(info.width / 2));
  const h = Math.min(size, 2 * Math.floor(info.height / 2));
  const r = run('ffmpeg', ['-v', 'error', '-ss', String(Math.max(0, t)), '-i', file, '-frames:v', '1', '-vf', `crop=${w}:${h}:(iw-ow)/2:(ih-oh)*0.38,format=gray`, '-f', 'rawvideo', '-']);
  return r.status === 0 && r.stdout.length >= w * h ? { w, h, px: r.stdout } : null;
}

// How much fine detail a full-size crop holds: the mean strength of its edges at one-pixel scale.
function detail(c) {
  let sum = 0;
  let n = 0;
  for (let y = 1; y < c.h - 1; y++) {
    for (let x = 1; x < c.w - 1; x++) {
      const i = y * c.w + x;
      sum += Math.abs(4 * c.px[i] - c.px[i - 1] - c.px[i + 1] - c.px[i - c.w] - c.px[i + c.w]);
      n++;
    }
  }
  return sum / n;
}

// The sound's loudness over time: one RMS value per `step` seconds, 0..1.
function envelope(file, { step = 1 / 30, limit = 90, from = 0 } = {}) {
  const rate = 8000;
  const r = run('ffmpeg', ['-v', 'error', ...(from ? ['-ss', String(from)] : []), '-t', String(limit), '-i', file, '-vn', '-ac', '1', '-ar', String(rate), '-f', 's16le', '-']);
  if (r.status !== 0 || !r.stdout.length) return [];
  const n = Math.floor(r.stdout.length / 2);
  const size = rate * step;
  const out = [];
  for (let k = 0; (k + 1) * size <= n; k++) {
    let sum = 0;
    const a = Math.floor(k * size);
    const b = Math.floor((k + 1) * size);
    for (let i = a; i < b; i++) sum += (r.stdout.readInt16LE(i * 2) / 32768) ** 2;
    out.push(Math.sqrt(sum / (b - a)));
  }
  return out;
}

// Flashing, the way WCAG 2.3.1 counts it: a quarter of the picture or more going lighter and darker again by
// a tenth of full brightness, all at once (edges sliding past aren't a flash), with the darker side under
// 0.8. { most, at }: the most flashes in any one second, and when that second starts. More than three can
// set off a seizure.
function flashing(frames) {
  const lum = Float32Array.from({ length: 256 }, (_, v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const cells = frames.w * frames.h;
  const far = new Float32Array(cells); // how far each cell has gone since it last turned
  const way = new Int8Array(cells);
  const turns = new Uint16Array(cells); // its turns in the last second
  const tally = new Uint32Array(1024); // cells by number of turns
  tally[0] = cells;
  const second = Math.max(1, Math.round(frames.fps));
  const log = []; // per frame, the cells that turned darker and the cells that turned lighter
  for (let i = 0; i < frames.count; i++) {
    const f = frames.at(i);
    const now = [[], []];
    for (let k = 0; k < cells; k++) {
      const v = lum[f[k]];
      if (!i) { far[k] = v; continue; }
      if (way[k] >= 0 && far[k] - v >= 0.1 && v < 0.8) { if (way[k]) now[0].push(k); way[k] = -1; far[k] = v; }
      else if (way[k] <= 0 && v - far[k] >= 0.1 && far[k] < 0.8) { if (way[k]) now[1].push(k); way[k] = 1; far[k] = v; }
      else if (way[k] > 0 ? v > far[k] : way[k] < 0 ? v < far[k] : false) far[k] = v;
    }
    log.push(now);
  }
  // Only what turns together counts: a quarter of the picture the same way in one frame, or over a few frames
  // while little of it goes the other way. Something moving fast turns as much darker as lighter.
  const near = (i, d) => (log[i - 1]?.[d].length || 0) + log[i][d].length + (log[i + 1]?.[d].length || 0);
  const together = log.map((now, i) => now.flatMap((list, d) => (list.length >= cells / 4 || (near(i, d) >= cells / 4 && near(i, 1 - d) < near(i, d) / 3) ? list : [])));
  let best = { most: 0, at: 0 };
  for (let i = 0; i < frames.count; i++) {
    for (const k of together[i]) { tally[turns[k]]--; tally[++turns[k]]++; }
    if (i >= second) for (const k of together[i - second]) { tally[turns[k]]--; tally[--turns[k]]++; }
    let over = 0;
    let q = 60;
    while (q > 0 && (over += tally[q]) < cells / 4) q--;
    const flashes = Math.floor((q + 1) / 2); // the turn before the first one counted is the other half of it
    if (q && flashes > best.most) best = { most: flashes, at: Math.max(0, (i - second) / frames.fps) };
  }
  return best;
}

// What a mixer reads off the meters, or null without sound: how loud it is and how far that swings, how it
// opens, where it stops, how wide and how sharp it is, and whether it's chopped off at the end. Levels are dB.
function hearing(file, { limit = 600 } = {}) {
  const meter = run('ffmpeg', ['-hide_banner', '-nostats', '-t', String(limit), '-i', file, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const text = String(meter.stderr || '');
  const summary = text.slice(text.lastIndexOf('Summary:'));
  const read = (re) => parseFloat((re.exec(summary) || [])[1]);
  const lufs = read(/I:\s+(-?[\d.]+) LUFS/);
  const pcm = run('ffmpeg', ['-v', 'error', '-t', String(limit), '-i', file, '-vn', '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], 1 << 30).stdout;
  const n = Math.floor((pcm ? pcm.length : 0) / 8);
  if (!n || !(lufs > -69)) return null;
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = pcm.readFloatLE(i * 8); R[i] = pcm.readFloatLE(i * 8 + 4); }
  const db = (power) => 10 * Math.log10(power + 1e-12);
  const power = (bus, a = 0, b = n) => { let sum = 0; for (let i = a; i < b; i++) sum += bus.L[i] ** 2 + bus.R[i] ** 2; return sum / Math.max(1, b - a) / 2; };
  const all = power({ L, R });
  const step = Math.round(SR * 0.01);
  const level = Array.from({ length: Math.floor(n / step) }, (_, k) => db(power({ L, R }, k * step, (k + 1) * step) / all)); // each 10 ms, against the whole
  const over = (t, long) => { const x = level.slice(Math.max(0, Math.round(t * 100)), Math.round((t + long) * 100)); return x.length ? db(mean(x.map((v) => 10 ** (v / 10)))) : -120; };
  const seconds = n / SR;
  // the stops: half a second and more at least 18 dB under the rest, once it has started and before it ends
  const stops = [];
  let from = null;
  for (let t = 0.3; t < seconds - 0.8; t += 0.05) {
    if (over(t, 0.05) < -18) { if (from === null) from = t; } else if (from !== null) { if (t - from >= 0.5) stops.push([+from.toFixed(2), +t.toFixed(2)]); from = null; }
  }
  // a voice sits in the middle, so the width is read where instruments and rooms spread: 400 Hz to 4 kHz
  const mids = filter(filter({ L: Float32Array.from(L), R: Float32Array.from(R) }, 'high', 400), 'low', 4000);
  let mid = 0;
  let side = 0;
  for (let i = 0; i < n; i++) { mid += (mids.L[i] + mids.R[i]) ** 2; side += (mids.L[i] - mids.R[i]) ** 2; }
  const edge = filter(filter({ L: Float32Array.from(L), R: Float32Array.from(R) }, 'high', 2800), 'low', 7000);
  return {
    lufs, range: read(/LRA:\s+([\d.]+) LU/), peak: read(/Peak:\s+(-?[\d.]+) dBFS/), seconds, stops,
    opening: Math.max(...Array.from({ length: 7 }, (_, k) => over(k * 0.1, 0.4))), // the loudest 0.4s of the first second
    width: db(side / (mid + 1e-12)), edge: db(power(edge) / all), ending: over(seconds - 0.08, 0.08),
    level: over, // (from, seconds): how loud that stretch is, against the whole
    // how far the sound jumps at a moment: a hit is 4 dB and more
    jump: (t) => Math.max(...[-0.03, 0, 0.03, 0.06].map((d) => over(t + d, 0.03))) - over(t - 0.13, 0.09),
  };
}

// Frames side by side with the middle of each enlarged underneath, where faces, hands, and small
// lettering are: what to look at, since no number here can tell a bad hand from a good one.
function lookSheet(file, info, out, count = 6) {
  const times = Array.from({ length: count }, (_, i) => (info.duration * (i + 0.5)) / count);
  const args = times.flatMap((t) => ['-ss', t.toFixed(3), '-i', file]);
  const tall = info.height >= info.width;
  const tw = tall ? 300 : 480;
  const seen = asSeen(file);
  const chain = times.map((t, i) => `[${i}:v]trim=end_frame=1,split[a${i}][b${i}];[a${i}]scale=${tw}:-2,${seen}${caption(`${t.toFixed(1)}s`, { x: 10 })}[f${i}];`
    + `[b${i}]crop=iw*0.5:iw*0.5:(iw-ow)/2:(ih-oh)*0.3,scale=${tw}:${tw},${seen}[z${i}];[f${i}][z${i}]vstack[t${i}]`).join(';');
  const r = run('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', `${chain};${times.map((_, i) => `[t${i}]`).join('')}hstack=inputs=${count}[o]`, '-map', '[o]', '-frames:v', '1', '-q:v', '3', out]);
  if (r.status !== 0) throw new Error(`couldn't write ${out}: ${String(r.stderr).trim().split('\n').pop()}`);
  return times;
}

module.exports = { TO_VIDEO, TO_JPEG, VIDEO_LABELS, colorOf, asSeen, keepColor, everyFrame, probe, sizeOf, upright, canWrite, caption, grays, difference, changes, stills, crop, detail, envelope, flashing, hearing, lookSheet, mean, median, spread };
