#!/usr/bin/env node
'use strict';
/*
 * A YouTube thumbnail (1280x720): one picture filling the frame, and three words or so (four at most), big
 * enough to read on a phone, where it's about as wide as a thumb. It says what the title doesn't.
 *
 * Usage:
 *   node thumbnail.js <picture> "three words" <out.jpg> [--side left|right] [--focus 60,40]
 *                     [--accent #ff5a1f] [--font Archivo] [--zoom 1.1]
 *   node thumbnail.js <video.mp4>@12.5 "three words" <out.jpg>       # a frame of the video, at 12.5 seconds
 *
 * The words can be left out ("") when the picture says it. *One* word in asterisks is boxed in the accent.
 * --side is where the words go (default left): the side the subject isn't on. --focus is the part of the
 * picture to keep, in percent. The bottom right corner stays clear, since YouTube puts the video's length
 * there. compose.js makes one from "thumbnail: assets/me.jpg | three words" in a YouTube script.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const F = require('./footage');
const { visualIdentity, onAccent } = require('./brand');

const W = 1280, H = 720;
const MOST_WORDS = 4;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const words = (s) => s.replace(/\*/g, '').split(/\s+/).filter(Boolean);

/** The page the thumbnail is a picture of. `picture` is an absolute path. */
function thumbnailPage({ picture, text = '', side = 'left', focus = '50,50', accent = '#ffc531', font = 'Archivo', zoom = 1 }) {
  const [fx, fy] = focus.split(',').map((v) => `${parseFloat(v)}%`);
  const longest = Math.max(1, ...words(text).map((w) => w.length));
  // as big as the longest word allows in a little over half the frame, and short enough for its lines
  const size = Math.round(Math.min(250, 1180 / longest, 620 / Math.max(1, words(text).length)));
  const lines = text.split(/\s+/).filter(Boolean).map((w) => `<b${/^\*.*\*\W*$/.test(w) ? ' class="on"' : ''}>${esc(w.replace(/\*/g, ''))}</b>`).join('');
  return `<!doctype html>
<!-- A thumbnail, written by scripts/video/thumbnail.js. -->
<html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, '+')}${font === 'Archivo' ? ':wdth,wght@62..125,100..900' : ':wght@800'}&display=block">
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: ${fx} ${fy}; transform: scale(${zoom}); transform-origin: ${fx} ${fy}; filter: saturate(1.08) contrast(1.04); }
  .shade { position: absolute; inset: 0; background: linear-gradient(to ${side === 'left' ? 'right' : 'left'}, rgba(8,8,14,.78), rgba(8,8,14,.5) 34%, rgba(8,8,14,0) 66%); }
  .words { position: absolute; ${side}: 56px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; align-items: flex-${side === 'left' ? 'start' : 'end'};
           font: 900 ${size}px/.94 "${font}", Archivo, sans-serif; font-stretch: 74%; letter-spacing: -.02em; color: #fff; text-shadow: 0 6px 26px rgba(0,0,0,.45); }
  .words b { font-weight: inherit; }
  .words .on { background: ${accent}; color: ${onAccent(accent)}; padding: .02em .13em .07em; margin: .05em -.05em; border-radius: .08em; text-shadow: none; }
</style></head>
<body data-size="${W}x${H}" data-duration="1" data-music="none">
  <img src="${esc(`file://${encodeURI(picture)}`)}" alt="">${text.trim() ? `\n  <div class="shade"></div>\n  <div class="words">${lines}</div>` : ''}
</body></html>
`;
}

/** Writes the thumbnail and returns what's worth saying about it. Throws when it can't be made. */
function makeThumbnail({ picture, text = '', out, ...rest }) {
  const notes = [];
  if (words(text).length > MOST_WORDS) notes.push(`"${text.replace(/\*/g, '')}" is ${words(text).length} words; past ${MOST_WORDS} they're too small to read on a phone`);
  const [, file, at] = /^(.*?)(?:@([\d.]+))?$/.exec(picture);
  if (!fs.existsSync(file)) throw new Error(`No picture at ${file}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'thumbnail-'));
  const run = (cmd, args) => {
    const r = spawnSync(cmd, args, { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`${path.basename(args[0] === '-v' ? cmd : args[0])} couldn't make the thumbnail: ${(r.stderr || '').trim().split('\n').slice(-3).join(' ')}`);
  };
  try {
    let source = path.resolve(file);
    if (/\.(mp4|mov|webm|m4v)$/i.test(file)) {
      source = path.join(dir, 'frame.png');
      run('ffmpeg', ['-v', 'error', '-y', '-ss', String(at || 0), '-i', file, '-frames:v', '1', source]);
      if (!fs.existsSync(source)) throw new Error(`${file} has no frame at ${at}s`);
    }
    const { w } = F.sizeOf(source) || {};
    if (w && w < W * 0.75) notes.push(`${path.basename(file)} is only ${w}px wide, so it will look soft`);
    const page = path.join(dir, 'thumb.html');
    fs.writeFileSync(page, thumbnailPage({ ...rest, picture: source, text }));
    run(process.execPath, [path.join(__dirname, 'render.js'), page, '--stills', '0', '--outdir', dir]);
    const still = fs.readdirSync(dir).find((f) => /^still_.*\.png$/.test(f));
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    // a JPG this size stays well under 2 MB, whatever the picture
    run('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, still), '-q:v', '2', out]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return notes;
}

if (require.main === module) {
  const args = { positional: [] };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    if (['--side', '--focus', '--accent', '--font', '--zoom'].includes(argv[i])) args[argv[i].slice(2)] = argv[++i];
    else args.positional.push(argv[i]);
  }
  const [picture, text, out] = args.positional;
  const bad = !out ? 'Usage: node thumbnail.js <picture or video.mp4@seconds> "three words" <out.jpg> [--side left|right] [--focus 60,40] [--accent #ff5a1f] [--font Archivo] [--zoom 1.1]'
    : args.side && !['left', 'right'].includes(args.side) ? `--side ${args.side}? Use left or right.`
      : args.accent && !/^#[0-9a-f]{6}$/i.test(args.accent) ? `--accent ${args.accent}? Use a color like #ff5a1f.`
        : args.focus && !/^[\d.]+,[\d.]+$/.test(args.focus) ? `--focus ${args.focus}? Use two percentages, like 60,40.`
          : args.zoom && !(Number(args.zoom) >= 1) ? `--zoom ${args.zoom}? Use 1 or more.` : '';
  if (bad) { console.error(bad); process.exit(2); }
  const id = visualIdentity() || {};
  try {
    const notes = makeThumbnail({ ...(id.accent ? { accent: id.accent } : {}), ...args, picture, text, out });
    for (const n of notes) console.warn(`Note: ${n}`);
    console.log(`Wrote ${out}: ${W}x${H}, ${Math.round(fs.statSync(out).size / 1024)} KB. Look at it at a quarter of its size: that's how it's seen.`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}

module.exports = { makeThumbnail, thumbnailPage, MOST_WORDS };
