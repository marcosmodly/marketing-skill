'use strict';
/*
 * Reads a finished video or a generated clip as numbers, with nothing but ffmpeg: small gray
 * frames for its motion, a few full-size ones for its detail, and its sound's level over time.
 * slop.js and realism.js build their checks on it.
 */
const { spawnSync } = require('child_process');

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

function probe(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,avg_frame_rate:format=duration:format_tags', '-of', 'json', file]);
  if (r.error) throw new Error('ffprobe is missing; install ffmpeg');
  if (r.status !== 0) throw new Error(`can't read ${file}: ${String(r.stderr).trim().split('\n').pop()}`);
  const j = JSON.parse(r.stdout);
  const v = (j.streams || []).find((s) => s.codec_type === 'video');
  if (!v) throw new Error(`${file} has no picture`);
  const [n, d] = String(v.avg_frame_rate || '30/1').split('/').map(Number);
  return {
    width: v.width, height: v.height, fps: d ? n / d : n || 30, duration: parseFloat((j.format || {}).duration) || 0,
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
// its own rate up to `limit` seconds, since lower rates hide repeated frames and flicker.
function grays(file, info, { w = 72, limit = 90 } = {}) {
  const h = Math.max(2, 2 * Math.round((w * info.height) / info.width / 2));
  const r = run('ffmpeg', ['-v', 'error', '-t', String(limit), '-i', file, '-an', '-vf', `scale=${w}:${h}:flags=area,format=gray`, ...everyFrame(), '-f', 'rawvideo', '-']);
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

// Frames side by side with the middle of each enlarged underneath, where faces, hands, and small
// lettering are: what to look at, since no number here can tell a bad hand from a good one.
function lookSheet(file, info, out, count = 6) {
  const times = Array.from({ length: count }, (_, i) => (info.duration * (i + 0.5)) / count);
  const args = times.flatMap((t) => ['-ss', t.toFixed(3), '-i', file]);
  const tall = info.height >= info.width;
  const tw = tall ? 300 : 480;
  const seen = asSeen(file);
  const chain = times.map((t, i) => `[${i}:v]trim=end_frame=1,split[a${i}][b${i}];[a${i}]scale=${tw}:-2,${seen},drawtext=text='${t.toFixed(1)}s':x=10:y=10:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6[f${i}];`
    + `[b${i}]crop=iw*0.5:iw*0.5:(iw-ow)/2:(ih-oh)*0.3,scale=${tw}:${tw},${seen}[z${i}];[f${i}][z${i}]vstack[t${i}]`).join(';');
  const r = run('ffmpeg', ['-y', '-v', 'error', ...args, '-filter_complex', `${chain};${times.map((_, i) => `[t${i}]`).join('')}hstack=inputs=${count}[o]`, '-map', '[o]', '-frames:v', '1', '-q:v', '3', out]);
  if (r.status !== 0) throw new Error(`couldn't write ${out}: ${String(r.stderr).trim().split('\n').pop()}`);
  return times;
}

module.exports = { TO_VIDEO, VIDEO_LABELS, colorOf, asSeen, keepColor, everyFrame, probe, grays, difference, changes, stills, crop, detail, envelope, lookSheet, mean, median, spread };
