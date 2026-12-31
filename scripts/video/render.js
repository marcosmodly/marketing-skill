#!/usr/bin/env node
'use strict';
/*
 * Renders an animated HTML page into a vertical MP4 (1080x1920, 9:16, 30fps,
 * H.264 + AAC) ready for YouTube Shorts, Instagram Reels, or TikTok, with an
 * original soundtrack synced to the page's own animation cues. A page with
 * <body data-size="1920x1080"> renders landscape (16:9) instead, for YouTube,
 * Reddit, and LinkedIn (compose.js writes one with "format: landscape").
 *
 * The page animates with CSS animations (or the Web Animations API). This
 * script pauses every animation and seeks it frame by frame in headless
 * Chromium, so the output is frame-exact no matter how slow the machine is.
 * A page that draws its own frames (WebGL or a canvas, like templates/3d.html
 * and templates/pixel.html) defines window.renderFrame(t), which is called with
 * the time in seconds on every seek, and can set window.renderReady to a promise
 * that resolves once its assets are loaded.
 * See templates/promo.html for the page conventions, and docs/video.md,
 * "Rendering a short-form video locally".
 *
 * Usage:
 *   node render.js <page.html> <out.mp4> [--duration 24] [--fps 30] [--silent] [--workers 3]
 *   node render.js <page.html> <out.mp4> --draft                   # half size at 15fps, fast, to check timing
 *   node render.js <page.html> <out.mp4> --part 12-15.5            # only that stretch, in seconds, with its sound:
 *                                                                   # to check one fix, or cut a clip out of it
 *   node render.js <page.html> <out.mp4> --no-blur                 # without motion blur (or <body data-blur="off">)
 *   node render.js --batch <page.html> ... [--outdir dir]          # each page to <page>.mp4, every variant, in one run
 *   node render.js <page.html> --stills 1.5,6,12 [--outdir dir]   # preview PNGs (default: stills/ next to the page)
 *   node render.js <page.html> --slides [--outdir dir]             # each scene's settled frame as a PNG, for
 *                                                                   # TikTok photo mode / Instagram carousels
 *   node render.js <page.html> --check                             # layout lint over the whole timeline only
 *   node render.js <page.html> <out.m4a> --audio-only              # just the soundtrack, in seconds
 *   node render.js <page.html> <out.mp4> --stems                   # also the music, effects, and voice as separate
 *                                                                   # WAVs (out-music.wav, ...), for an editing program
 *   node render.js <page.html> <out.mp4> --handoff                 # the stems, and every cut: out.edl, which Premiere,
 *                                                                   # Resolve, and Final Cut (through Resolve) open as a
 *                                                                   # cut-up timeline, and out-timeline.json with the rest
 *   node render.js --sample <style> <out.m4a> [--motif "1 3 5 6 | 5 3 2 -"] [--key C] [--mode major]
 *                  [--bpm 118] [--energy 3] [--duration 12]          # audition a sound with no page at all
 *   node render.js <page.html> --voice-lengths                     # each voice line's start, length, and room in its scene
 *   node render.js <page.html> --cover 0 [--outdir dir]            # the cover frame as a PNG, checked against the 3:4 grid crop
 *                                                                   # (with <out.mp4>, it's written next to the video too)
 *   node render.js <page.html> <out.mp4> --variants a,b,c          # one video per hook variant: out-a.mp4, out-b.mp4, ...
 *                                                                   # (--variant a for just one; --check checks them all)
 *
 * A voiceover goes in with <body data-voice-src="assets/voice.m4a"> (one take, starting at
 * data-voice-start) or data-voice="assets/line-2.m4a" on any element (plays at its --voice
 * or --in time). The music and effects duck under it. An element with class "say auto" and a
 * data-voice clip gets word-by-word captions of its own text, timed to the clip (captions.js;
 * add --whisper to time them with Whisper instead), and a render with captions also writes
 * an .srt next to the video. Every voice line is checked against its scene's end.
 *
 * Every run lints the layout: text outside the platforms' safe zone,
 * overflowing or clipped, or colliding with other text is reported with its
 * time, which is how copy that runs long gets caught.
 *
 * Needs: Node 20+, ffmpeg (with libx264 and aac) on PATH, and Playwright
 * (`npm install` in this folder, then `npx playwright install chromium`, or
 * an installed Google Chrome, which is used as a fallback).
 */
const { spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fileURLToPath, pathToFileURL } = require('url');
const { buildSoundtrack, tempoFor, hushed, thinned, parseMotif, SOUNDS, GENRES } = require('./soundtrack');
const { MOVES } = require('./foley');
const { edgesOf, exposures, Film } = require('./shutter');
const { sizeOf, TO_VIDEO, TO_JPEG, VIDEO_LABELS, asSeen, colorOf } = require('./footage');
const desk = require('./mix');
const { Bus, ready: kitReady } = require('./kit');
const captions = require('./captions');
const graphics = require('./graphics');
const { SEEN_AFTER } = require('./edit');

// The frame: 1080x1920 unless the page asks for another (useFrameOf, as each page opens).
let WIDTH = 1080;
let HEIGHT = 1920;
// Audio is mixed (mix.js) to -14 LUFS, what YouTube, Instagram, and TikTok normalize to, with
// the true peak at or under -1 dBTP so a platform's re-encode doesn't clip it.
const TARGET_LUFS = -14;
const MAX_TRUE_PEAK = -1;
// AAC encoding can overshoot the mix's peaks unpredictably, so the result is measured and mixed
// again with the next lower ceiling until it fits.
const CEILINGS = [-1.2, -1.8, -2.4, -3.2, -4];
// ffmpeg's AAC encoder saves room by throwing away the top of cymbals, claps and shakers and
// writing "noise goes here" instead (aac_pns). The noise it puts back has peaks of its own, up to
// 5 dB over, and it isn't the shaker. Every platform compresses the sound again, so give it plenty.
const AAC = ['-c:a', 'aac', '-b:a', '320k', '-aac_pns', '0', '-cutoff', '20000'];

function fail(message) {
  console.error(message);
  process.exit(2);
}

function parseArgs(argv) {
  const args = { positional: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--silent') args.silent = true;
    else if (a === '--audio-only') args.audioOnly = true;
    else if (a === '--stems') args.stems = true;
    else if (a === '--handoff') args.handoff = args.stems = true;
    else if (a === '--no-blur') args.noBlur = true;
    else if (a === '--check') args.check = true;
    else if (a === '--slides') args.slides = true;
    else if (a === '--voice-lengths') args.voiceLengths = true;
    else if (a === '--whisper') args.whisper = true;
    else if (a === '--draft') args.draft = true;
    else if (a === '--batch') args.batch = true;
    else if (['--duration', '--fps', '--stills', '--outdir', '--sample', '--motif', '--key', '--mode', '--bpm', '--energy', '--variant', '--variants', '--cover', '--workers', '--part'].includes(a)) args[a.slice(2)] = argv[++i];
    else if (a === '-h' || a === '--help') args.help = true;
    else args.positional.push(a);
  }
  return args;
}

function loadPlaywright() {
  for (const name of ['playwright', 'playwright-core']) {
    try {
      return require(name);
    } catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND') throw e;
    }
  }
  fail(
    'Playwright is not installed. From this folder (scripts/video) run:\n' +
      '  npm install\n  npx playwright install chromium\n' +
      '(The second step can be skipped if Google Chrome is installed; it is used as a fallback.)'
  );
}

// WebGL pages (templates/3d.html) need a GL context even on machines without a GPU, where newer
// Chromium only falls back to its software renderer when allowed to. Pages drawing the user's
// images into WebGL or a canvas (a screenshot on a 3D phone, a pixelated photo) need those local
// files treated as the page's own, which Chromium refuses for file:// pages unless told otherwise.
const BROWSER_ARGS = ['--enable-unsafe-swiftshader', '--allow-file-access-from-files'];
// SIGTERM and SIGHUP are left to end the process, as they do by default. Playwright's own
// handlers for them only close the browser and never exit, and, being JavaScript, they can't run
// at all while the script waits on ffmpeg (spawnSync), so `timeout` or `kill` couldn't stop a
// render. The browser quits by itself once this process is gone and its pipe to it closes.
const LAUNCH = { args: BROWSER_ARGS, handleSIGTERM: false, handleSIGHUP: false };

async function launchBrowser(chromium) {
  try {
    return await chromium.launch(LAUNCH);
  } catch (e) {
    // no Playwright-managed Chromium downloaded: try the user's own Chrome before giving up
    try {
      return await chromium.launch({ ...LAUNCH, channel: 'chrome' });
    } catch {
      fail(`Couldn't start a browser: ${e.message.split('\n')[0]}\nRun \`npx playwright install chromium\` in scripts/video, or install Google Chrome.`);
    }
  }
}

// Web fonts (Google Fonts) and script libraries pinned on jsDelivr (three.js, for 3d.html) are
// fetched by Node and cached, not by the browser: renders then work offline after the first
// run, and behind proxies the bundled Chromium doesn't trust. A library installed in this
// folder's node_modules at the pinned version is served from there, with no download at all.
const FONT_HOSTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const LIB_URL = /^https:\/\/cdn\.jsdelivr\.net\/npm\/((?:@[^/@]+\/)?[^/@]+)@([^/]+)\/([^?#]+)/;
const FONT_CACHE = path.join(os.homedir(), '.cache', 'marketing-skill', 'fonts');
const LIB_CACHE = path.join(os.homedir(), '.cache', 'marketing-skill', 'lib');
const LIB_TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };

// A file from a library installed here, if the installed version is the one the URL pins.
function localLibrary(url) {
  const m = LIB_URL.exec(url);
  if (!m) return null;
  const dir = path.join(__dirname, 'node_modules', m[1]);
  try {
    if (JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version !== m[2]) return null;
  } catch {
    return null;
  }
  const file = path.resolve(dir, m[3]);
  if (!file.startsWith(dir + path.sep) || !fs.existsSync(file)) return null;
  return { body: fs.readFileSync(file), contentType: LIB_TYPES[path.extname(file)] || 'application/octet-stream' };
}

async function fetchCached(url, userAgent, dir) {
  const file = path.join(dir, crypto.createHash('sha1').update(url).digest('hex'));
  if (!fs.existsSync(file)) {
    const res = await fetch(url, { headers: { 'user-agent': userAgent } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = Buffer.from(await res.arrayBuffer());
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${file}.type`, res.headers.get('content-type') || 'application/octet-stream');
    fs.writeFileSync(file, body);
  }
  return { body: fs.readFileSync(file), contentType: fs.readFileSync(`${file}.type`, 'utf8') };
}

async function routeCached(page) {
  const serve = (dir, local) => async (route) => {
    const url = route.request().url();
    try {
      const hit = (local && local(url)) || await fetchCached(url, route.request().headers()['user-agent'], dir);
      await route.fulfill({ ...hit, headers: { 'access-control-allow-origin': '*' } });
    } catch {
      await route.continue();
    }
  };
  await page.route(FONT_HOSTS, serve(FONT_CACHE));
  await page.route(LIB_URL, serve(LIB_CACHE, localLibrary));
}

// Opens a page at the frame size with its fonts loaded, and its frame-drawing script (if it
// has one) ready. Returns the page and any problems: fonts that failed, since a fallback font
// changes every line break the layout lint checks, and scripts that failed or threw.
// Call before a page loads; the function it returns waits until nothing has been loading for half a
// second. Clips don't count: a paused <video> can hold its file open for good (its frames are read
// with ffmpeg anyway), so Playwright's own "networkidle" may never come.
function quietPage(page) {
  const busy = new Set();
  let last = Date.now();
  const done = (req) => { if (busy.delete(req)) last = Date.now(); };
  page.on('request', (req) => { if (req.resourceType() !== 'media') busy.add(req); });
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  return async () => {
    const start = Date.now();
    while ((busy.size || Date.now() - last < 500) && Date.now() - start < 30000) await new Promise((resolve) => setTimeout(resolve, 50));
  };
}

async function openPage(browser, pagePath) {
  useFrameOf(pagePath);
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
  const scriptProblems = [];
  const scriptFailed = (url) => {
    const lib = LIB_URL.exec(url);
    scriptProblems.push(lib
      ? `${lib[1]}@${lib[2]} didn't load, so the page's animation can't draw; run \`npm install\` in scripts/video, or connect to the internet once so it caches`
      : `script ${url} didn't load`);
  };
  page.on('pageerror', (e) => scriptProblems.push(`page script error: ${String(e.message || e).split('\n')[0]}`));
  page.on('requestfailed', (req) => { if (req.resourceType() === 'script') scriptFailed(req.url()); });
  page.on('response', (res) => { if (res.request().resourceType() === 'script' && res.status() >= 400) scriptFailed(res.url()); });
  await routeCached(page);
  await page.addInitScript(() => {
    // Every animation on the page, for anything that moves it through time. document.getAnimations()
    // leaves out one that has ended without holding its last frame (a launch film's shots, a shake),
    // so going back couldn't bring it back and a shot stayed blank. Each one is remembered from the
    // first time it's seen, until it's cancelled (its element removed, or its style changed).
    const known = new Set();
    window.everyAnimation = () => {
      for (const a of document.getAnimations()) known.add(a);
      for (const a of known) if (a.playState === 'idle') known.delete(a);
      return [...known].filter((a) => a.effect && a.effect.target && a.effect.target.isConnected);
    };
    // Whether an animation is partway through moving something, for the checks that wait until a page
    // has settled. One that only switches an element on and off (a launch film's shots) moves nothing,
    // and one that drifts for the whole shot (a slow push-in) would keep its words from ever being
    // checked, so a page names those: <body data-drift="creep">
    const switches = new WeakMap();
    const onlySwitches = (effect) => {
      if (!switches.has(effect)) {
        const other = ['offset', 'computedOffset', 'easing', 'composite', 'visibility'];
        switches.set(effect, !!effect.getKeyframes && effect.getKeyframes().every((k) => Object.keys(k).every((p) => other.includes(p))));
      }
      return switches.get(effect);
    };
    window.midway = (a) => {
      const c = a.effect.getComputedTiming();
      if (c.activeDuration === Infinity || c.localTime === null) return false;
      if (c.localTime <= c.delay || c.localTime >= c.delay + c.activeDuration) return false;
      return !(document.body.dataset.drift || '').split(/\s+/).includes(a.animationName) && !onlySwitches(a.effect);
    };
    window.isMoving = (el) => {
      for (let e = el; e; e = e.parentElement) if (e.getAnimations().some(window.midway)) return true;
      return false;
    };
  });
  // Freeze the page's animation clock before it loads: on a running clock the visual hook (a
  // half-second shake or glitch on the camera, no fill) ended in real time while the page loaded,
  // before anything had seen it. Frozen, every animation waits at 0 for seek.
  try {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
  } catch (e) {
    scriptProblems.push(`couldn't hold the page's animations still while it loads (${e.message}), so the first half second's effects may be missing`);
  }
  const settled = quietPage(page);
  await page.goto('file://' + path.resolve(pagePath), { waitUntil: 'load' });
  await settled();
  await page.evaluate(() => document.fonts.ready);
  const ready = await page.evaluate(() => Promise.race([
    Promise.resolve(window.renderReady).then(() => ''),
    new Promise((resolve) => setTimeout(() => resolve('window.renderReady took over 60s'), 60000)),
  ]).catch((e) => `window.renderReady failed: ${e && e.message ? e.message : e}`));
  if (ready) scriptProblems.push(ready);
  const failed = await page.evaluate(() => {
    const out = new Set();
    for (const f of document.fonts) if (f.status === 'error') out.add(f.family.replace(/"/g, ''));
    for (const l of document.querySelectorAll('link[rel="stylesheet"]')) {
      if (/fonts\.googleapis\.com/.test(l.href) && ![...document.fonts].length) out.add('Google Fonts stylesheet');
    }
    return [...out];
  });
  const problems = failed.length
    ? [`web fonts didn't load (${failed.join(', ')}), so text uses a fallback font; connect to the internet once so they cache`]
    : [];
  return { page, problems: [...problems, ...new Set(scriptProblems)] };
}

function requireFfmpeg() {
  const probe = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' });
  if (probe.error || probe.status !== 0) fail('ffmpeg was not found on PATH. Install it (e.g. `brew install ffmpeg` or `apt install ffmpeg`) and retry.');
  for (const enc of ['libx264', 'aac']) {
    if (!probe.stdout.includes(` ${enc} `)) fail(`This ffmpeg build has no ${enc} encoder, which the platforms' upload specs need. Install a full ffmpeg build.`);
  }
}

function ffmpeg(args) {
  const run = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { encoding: 'utf8' });
  if (run.status !== 0) fail(`ffmpeg failed: ${run.stderr}`);
}

// A finished file takes the place of the one before it all at once: ffmpeg writes it in the run's temporary
// folder first, so a render that's stopped halfway, or fails, leaves the last good video where it was. (Nothing
// listens for the stop itself: a handler can't run while ffmpeg does, and `kill` would go unheard.)
function finish(out, tmp, write) {
  const part = path.join(tmp, `finished${path.extname(out)}`);
  const result = write(part);
  const near = out.replace(/(\.[^./\\]+)$/, '.unfinished$1'); // (the temporary folder can be on another disk)
  fs.copyFileSync(part, near);
  fs.renameSync(near, out);
  fs.rmSync(part, { force: true });
  return result;
}

// Speed changes for a clip (data-speed, data-ramp): how far into the clip `local` seconds on
// screen land. data-speed is a steady rate (0.5 slow motion, 2 fast motion); data-ramp lists
// "seconds:speed" points from the clip's start on screen, eased over 0.2s (a speed ramp), and a
// speed of 0 freezes the frame until the next point (a freeze frame), with no easing in or out.
// It runs in the page too (seek), so it uses nothing from outside itself.
function clipTime(local, speed, ramp) {
  const base = parseFloat(speed) > 0 ? parseFloat(speed) : 1;
  const points = String(ramp || '').split(',').map((p) => p.split(':').map(Number))
    .filter((p) => p.length === 2 && p.every(Number.isFinite) && p[1] >= 0).sort((a, b) => a[0] - b[0]);
  if (base === 1 && !points.length) return local;
  if (!points.length) return local * base;
  const EASE = 0.2;
  const rate = (t) => {
    let prev = base;
    let s = base;
    for (const [at, v] of points) {
      if (t < at) break;
      const k = Math.min(1, (t - at) / EASE);
      s = prev > 0 && v > 0 ? prev + (v - prev) * k * k * (3 - 2 * k) : v;
      prev = v;
    }
    return s;
  };
  const dt = 1 / 240;
  let acc = 0;
  for (let t = 0; t < local; t += dt) acc += rate(t) * Math.min(dt, local - t);
  return acc;
}

// Pause every animation on the page and jump it to `seconds`. Background
// videos (swapped for frame sequences by prepareMedia) jump too: a clip
// starts at its --in time, inherited from its .bg layer, from data-offset
// seconds into the clip, and loops unless data-loop="false". A page that
// draws its own frames draws the one for `seconds` (window.renderFrame).
async function seek(page, seconds) {
  await page.evaluate(async (t) => {
    for (const a of window.everyAnimation()) {
      a.pause();
      a.currentTime = t * 1000;
    }
    const toSeconds = (v) => {
      v = (v || '').trim();
      return v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v) || 0;
    };
    const decodes = [];
    for (const img of document.querySelectorAll('img[data-frames]')) {
      const count = Number(img.dataset.count);
      const onScreen = Math.max(0, t - toSeconds(getComputedStyle(img).getPropertyValue('--in')));
      const local = (window.clipTime && (img.dataset.speed || img.dataset.ramp) ? window.clipTime(onScreen, img.dataset.speed, img.dataset.ramp) : onScreen)
        + toSeconds(img.dataset.offset);
      let frame = Math.floor(local * (Number(img.dataset.fps) || 30) + 1e-6);
      frame = img.dataset.loop === 'false' ? Math.min(frame, count - 1) : frame % count;
      const src = `${img.dataset.frames}/${String(frame + 1).padStart(5, '0')}.jpg`;
      if (img.getAttribute('src') !== src) {
        img.src = src;
        decodes.push(img.decode().catch(() => null));
      }
    }
    await Promise.all(decodes);
    if (typeof window.renderFrame === 'function') await window.renderFrame(t);
    return new Promise(requestAnimationFrame);
  }, seconds);
}

const hasFfmpeg = () => spawnSync('ffmpeg', ['-version']).status === 0;

// Subtitles (<body class="sub">, compose.js "captions: subtitle") run a phrase at a time, like a
// film's, rather than the punchy few words of social captions.
const SUBTITLE_CHUNKS = { maxWords: 9, maxChars: 48, maxDur: 3.4 };

// Average brightness of an image, 0 (black) to 1 (white), or null without ffmpeg.
function meanLuma(file) {
  if (!hasFfmpeg()) return null;
  const run = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-frames:v', '1', '-vf', 'scale=36:64,format=gray', '-f', 'rawvideo', '-']);
  if (run.status !== 0 || !run.stdout.length) return null;
  let sum = 0;
  for (const b of run.stdout) sum += b;
  return sum / run.stdout.length / 255;
}

// Background videos become a 30fps JPEG frame sequence at the frame's size (made once,
// cached across runs), and each <video> is swapped for an <img> that seek()
// points at the right frame. That's exact on any frame, and it doesn't depend
// on the browser's video codecs (Playwright's Chromium can't play H.264).
// A video with data-length is cut to just the stretch it plays (from data-offset,
// that many seconds), so a long phone clip isn't turned into frames whole; one
// with data-focus="x,y" (0 to 1) is cropped to the frame around that point
// rather than its middle. Images are decoded up front. Returns problems to warn about.
async function prepareMedia(page) {
  const problems = [];
  // A clip that fills the frame (a background) is cut to the frame's size. One in a smaller box, like a
  // screen recording in the phone frame, is cut to that box's own shape instead, so a tall
  // recording isn't cropped to 9:16 first and then cropped again to fit the box.
  const videos = await page.evaluate(() => [...document.querySelectorAll('video')].map((v, i) => {
    v.dataset.renderIndex = String(i);
    const full = !!v.closest('.bg') || !v.offsetWidth || !v.offsetHeight;
    return { src: v.currentSrc || v.src || v.querySelector('source')?.src || '', w: full ? 0 : v.offsetWidth, h: full ? 0 : v.offsetHeight,
             offset: parseFloat(v.dataset.offset) || 0, length: parseFloat(v.dataset.length) || 0, focus: v.dataset.focus || '',
             speed: v.dataset.speed || '', ramp: v.dataset.ramp || '', audio: v.hasAttribute('data-audio'), native: v.dataset.res === 'native' };
  }));
  // each clip is about to become an <img> of its frames, so a rule written for "video" has to reach
  // that too, no more and no less strongly than it did, or the clip loses the size and place it was given
  if (videos.length) {
    await page.evaluate(() => {
      const widen = (rules) => {
        for (const rule of rules) {
          if (rule.selectorText && /(^|[^\w.#:[-])video(?![\w-])/.test(rule.selectorText)) rule.selectorText = rule.selectorText.replace(/(^|[^\w.#:[-])video(?![\w-])/g, '$1:is(video, img:where([data-frames]))');
          if (rule.cssRules) widen(rule.cssRules);
        }
      };
      for (const sheet of document.styleSheets) { try { widen(sheet.cssRules); } catch { /* a font's stylesheet, from another site */ } }
    });
  }
  if (videos.some((v) => v.speed || v.ramp)) await page.evaluate((src) => { window.clipTime = (0, eval)(`(${src})`); }, clipTime.toString());
  const cacheDir = path.join(os.tmpdir(), 'render-video-cache');
  if (videos.length && !hasFfmpeg()) {
    problems.push('ffmpeg is needed to render background videos; they will be blank');
    return problems;
  }
  for (let i = 0; i < videos.length; i++) {
    const { src, w, h, offset, focus, speed, ramp, audio, native } = videos[i];
    let { length } = videos[i];
    if ((speed || ramp) && audio) {
      problems.push(`video ${path.basename(src)} has data-speed or data-ramp and its own sound (data-audio); the sound can't follow a speed change, so it plays at normal speed: drop one`);
      await page.evaluate((index) => { const v = document.querySelector(`video[data-render-index="${index}"]`); delete v.dataset.speed; delete v.dataset.ramp; }, i);
    } else if ((speed || ramp) && length > 0) length = Math.round(clipTime(length, speed, ramp) * 1000) / 1000 + 0.1; // the clip it takes to fill that much screen time
    // slowed down, the clip's frames are pulled at a higher rate, so footage filmed at 60 or 120fps
    // plays smoothly instead of repeating frames
    const slowest = Math.min(parseFloat(speed) > 0 ? parseFloat(speed) : 1,
      ...String(ramp || '').split(',').map((x) => parseFloat(x.split(':')[1])).filter((v) => v > 0));
    const rate = !audio && slowest < 1 ? Math.min(120, Math.round(30 / slowest)) : 30;
    // twice the box's size for sharpness, within the frame, in even numbers for the encoder
    // (data-res="native" keeps the clip's own size, for one the camera goes in close on)
    const own = native && w && src.startsWith('file:') && fs.existsSync(fileURLToPath(src)) ? sizeOf(fileURLToPath(src)) : null;
    const scale = own ? own.w / w : w ? Math.min(2, WIDTH / w, HEIGHT / h) : 1;
    const W = w ? 2 * Math.round((w * scale) / 2) : WIDTH;
    const H = h ? 2 * Math.round((h * scale) / 2) : HEIGHT;
    if (!src.startsWith('file:')) {
      problems.push(`video ${src || '(no src)'} isn't a local file; download it into assets/ first (media.js does this)`);
      continue;
    }
    const file = fileURLToPath(src);
    if (!fs.existsSync(file)) {
      problems.push(`video not found: ${file}`);
      continue;
    }
    const st = fs.statSync(file);
    const [fx, fy] = focus.split(',').map(parseFloat);
    const crop = Number.isFinite(fx) && Number.isFinite(fy)
      ? `crop=${W}:${H}:(in_w-out_w)*${Math.min(1, Math.max(0, fx))}:(in_h-out_h)*${Math.min(1, Math.max(0, fy))}`
      : `crop=${W}:${H}`;
    const window = length > 0 ? ['-ss', String(offset), '-t', String(length)] : [];
    const color = colorOf(file);
    if (color.problem) problems.push(`video ${path.basename(file)} ${color.problem}`);
    const key = crypto.createHash('sha1').update(`${file}|${st.size}|${st.mtimeMs}|${W}x${H}|${crop}|${window.join(' ')}${rate !== 30 ? `|${rate}` : ''}|${asSeen(file)}|${TO_JPEG}`).digest('hex').slice(0, 16);
    const dir = path.join(cacheDir, key);
    if (!fs.existsSync(path.join(dir, 'done'))) {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      ffmpeg([...window, '-i', file, '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,${crop},fps=${rate},${asSeen(file)},${TO_JPEG}`,
        '-q:v', '3', path.join(dir, '%05d.jpg')]);
      fs.writeFileSync(path.join(dir, 'done'), '');
    }
    const count = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).length;
    await page.evaluate(([index, framesUrl, n, fps]) => {
      const v = document.querySelector(`video[data-render-index="${index}"]`);
      const img = document.createElement('img');
      for (const { name, value } of v.attributes) if (!['src', 'autoplay', 'loop', 'muted', 'controls', 'playsinline', 'preload', 'data-render-index'].includes(name)) img.setAttribute(name, value);
      img.dataset.frames = framesUrl;
      img.dataset.count = String(n);
      if (fps !== 30) img.dataset.fps = String(fps);
      // a sequence cut from data-offset already starts there (its sound still plays from it)
      if (v.dataset.length) {
        img.dataset.clipOffset = v.dataset.offset || '0';
        img.dataset.offset = '0';
      }
      img.dataset.srcFile = v.currentSrc || v.src || v.querySelector('source')?.src || '';
      img.src = `${framesUrl}/00001.jpg`;
      img.alt = '';
      v.replaceWith(img);
    }, [i, pathToFileURL(dir).href, count, rate]);
  }
  // Darken each background just enough for white text: brighter media gets a heavier --shade,
  // unless the page set one on the slot itself.
  const slots = await page.evaluate(() => [...document.querySelectorAll('.bg')].map((bg, i) => {
    const media = bg.querySelector('.bg-media');
    if (!media || bg.style.getPropertyValue('--shade')) return null;
    const src = media.dataset.frames ? `${media.dataset.frames}/00001.jpg` : media.currentSrc || media.src;
    return src && src.startsWith('file:') ? { i, src } : null;
  }).filter(Boolean));
  for (const { i, src } of slots) {
    const luma = meanLuma(fileURLToPath(src));
    if (luma === null) continue;
    // grade (x0.9) and the scrim's middle band (x0.8) then bring the area behind text to about 0.22
    const shade = Math.min(0.75, Math.max(0.25, 1 - 0.22 / (0.72 * luma))).toFixed(2);
    await page.evaluate(([index, value]) => document.querySelectorAll('.bg')[index].style.setProperty('--shade', value), [i, shade]);
  }

  const images = await page.evaluate(async () => Promise.all([...document.images].map(async (img) => {
    try { await img.decode(); } catch { /* reported below */ }
    return { src: img.getAttribute('src'), w: img.naturalWidth, h: img.naturalHeight, bg: !!img.closest('.bg') && !img.closest('.bg-insert'),
             fit: getComputedStyle(img).objectFit, blurred: /blur\(/.test(getComputedStyle(img).filter) };
  })));
  for (const img of images) {
    if (!img.w) problems.push(`image didn't load: ${img.src}`);
    else if (img.bg && !img.blurred) {
      // how much the frame enlarges it: a photo that fills the frame (cover) until it covers both
      // sides, one shown whole (contain) until it reaches one
      const fit = img.fit === 'contain' ? Math.min(WIDTH / img.w, HEIGHT / img.h) : Math.max(WIDTH / img.w, HEIGHT / img.h);
      if (fit > 1.25) problems.push(`background ${img.src} is ${img.w}x${img.h}, shown at ${fit.toFixed(1)}x its size; it will look soft`);
    }
  }
  return problems;
}

// Platform UI covers the top ~150px (tabs), the bottom ~470px (caption, sound), and the
// right ~120px (like/comment/share); text has to stay clear of all three.
// Where text is safe from the platforms' buttons and captions: on a 9:16 frame, clear of the
// bottom quarter and the right edge; on a 16:9 one, just in from the edges.
const PORTRAIT_SAFE = { left: 60, right: 960, top: 150, bottom: 1450 };
let SAFE_ZONE = PORTRAIT_SAFE;
function useFrameOf(pagePath) {
  const m = /<body[^>]*\bdata-size="(\d+)x(\d+)"/.exec(fs.readFileSync(pagePath, 'utf8'));
  [WIDTH, HEIGHT] = m ? [Number(m[1]), Number(m[2])] : [1080, 1920];
  // Only a full-screen vertical video has the app's buttons and caption lying over it. A square or a 4:5 one
  // sits in the feed with nothing on top, so it only needs a margin.
  const k = WIDTH / 1080;
  SAFE_ZONE = WIDTH > HEIGHT ? { left: 60, right: WIDTH - 60, top: 36, bottom: HEIGHT - 36 }
    : HEIGHT / WIDTH > 1.6 ? Object.fromEntries(Object.entries(PORTRAIT_SAFE).map(([side, v]) => [side, Math.round(v * k)]))
      : { left: Math.round(54 * k), right: Math.round(WIDTH - 54 * k), top: Math.round(54 * k), bottom: Math.round(HEIGHT - 54 * k) };
}

// H.264 in yuv420p, what every platform plays, needs an even width and height, so a video
// can't be made at an odd data-size. Says so, with the size to use instead (stills don't mind).
function oddFrameProblem(pagePath) {
  if (WIDTH % 2 === 0 && HEIGHT % 2 === 0) return '';
  const even = (n) => n - (n % 2);
  return `${pagePath} has <body data-size="${WIDTH}x${HEIGHT}">, but a video's width and height have to be even numbers ` +
    `(H.264 can't encode an odd one). Use data-size="${even(WIDTH)}x${even(HEIGHT)}".`;
}
const rendersVideo = (args) => !args.stills && !args.check && !args.slides && !args.voiceLengths && !args.audioOnly;

// Checks every visible, settled text element at the current moment: inside the safe zone,
// not overflowing its own box, not clipped by an overflow:hidden ancestor, and not
// colliding with other text. Text mid-animation is skipped, since it's moving on purpose.
// Add data-lint="off" to an element to exempt it and everything inside it.
async function lintLayout(page, seconds) {
  return page.evaluate(([t, safe]) => {
    const problems = [];
    const moving = window.isMoving; // text on its way in or out isn't checked
    // a line waiting behind its mask for its turn to slide in isn't on screen yet
    const waiting = (el, box, slack) => {
      let due = false;
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const r = e.getBoundingClientRect();
        if (due && getComputedStyle(e).overflowY !== 'visible' && (box.top >= r.bottom - slack || box.bottom <= r.top + slack || box.left >= r.right - 2 || box.right <= r.left + 2)) return true;
        due ||= e.getAnimations().some((a) => { const c = a.effect.getComputedTiming(); return c.localTime !== null && c.localTime <= c.delay && /backwards|both/.test(c.fill); });
      }
      return false;
    };
    const opacity = (el) => {
      let o = 1;
      for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
        o *= parseFloat(cs.opacity);
      }
      return o;
    };
    const snippet = (el) => el.textContent.trim().replace(/\s+/g, ' ').slice(0, 48);
    const texts = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest('.bg, .bg-media, [data-lint="off"], script, style')) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (opacity(el) < 0.5 || moving(el)) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
      if (!rects.length) continue;
      const box = {
        left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)),
        top: Math.min(...rects.map((r) => r.top)), bottom: Math.max(...rects.map((r) => r.bottom)),
      };
      // glyph boxes of display type with a tight line-height reach past the line box by design,
      // so vertical checks allow a third of the font size
      const slack = Math.max(4, 0.35 * parseFloat(getComputedStyle(el).fontSize));
      if (waiting(el, box, slack)) continue;
      texts.push({ el, box, slack, rects });
      if (box.left < safe.left - 2 || box.right > safe.right + 2 || box.top < safe.top - slack || box.bottom > safe.bottom + slack) {
        problems.push({ t, kind: 'outside the safe zone', text: snippet(el),
          detail: `x ${Math.round(box.left)}-${Math.round(box.right)}, y ${Math.round(box.top)}-${Math.round(box.bottom)}` });
      }
      const own = el.getBoundingClientRect();
      if (box.right > own.right + 4 || box.left < own.left - 4 || box.bottom > own.bottom + slack) {
        problems.push({ t, kind: 'overflows its box', text: snippet(el) });
      }
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflow === 'visible' && cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
        const r = a.getBoundingClientRect();
        if (box.left < r.left - 2 || box.right > r.right + 2 || box.top < r.top - slack || box.bottom > r.bottom + slack) {
          problems.push({ t, kind: 'clipped by its container', text: snippet(el) });
          break;
        }
      }
    }
    // text running into a box it isn't part of (a card, phone frame, image, bubble)
    const boxes = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest('.bg, .bg-media, [data-lint="off"], script, style')) continue;
      const cs = getComputedStyle(el);
      const filled = (cs.backgroundColor && !/rgba\(.*,\s*0(\.0*)?\)$|transparent/.test(cs.backgroundColor)) || cs.backgroundImage !== 'none';
      const bordered = ['Top', 'Right', 'Bottom', 'Left'].some((side) => parseFloat(cs[`border${side}Width`]) > 0 && !/rgba\(.*,\s*0(\.0*)?\)$|transparent/.test(cs[`border${side}Color`]));
      if (!(filled || bordered || el.tagName === 'IMG')) continue;
      if (opacity(el) < 0.5 || moving(el)) continue;
      boxes.push({ el, r: el.getBoundingClientRect() });
    }
    // checked line by line: one covered line is a problem however wide the paragraph is
    for (const t0 of texts) {
      const hit = boxes.find((b) => !b.el.contains(t0.el) && !t0.el.contains(b.el) && t0.rects.some((line) => {
        const w = Math.min(line.right, b.r.right) - Math.max(line.left, b.r.left);
        const h = Math.min(line.bottom - t0.slack / 2, b.r.bottom) - Math.max(line.top + t0.slack / 2, b.r.top);
        return w > 30 && h > 6;
      }));
      if (hit) problems.push({ t, kind: 'runs into another element', text: snippet(t0.el), detail: `<${hit.el.tagName.toLowerCase()} class="${hit.el.className}">` });
    }

    for (let i = 0; i < texts.length; i++) {
      for (let j = i + 1; j < texts.length; j++) {
        const a = texts[i];
        const b = texts[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const w = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const h = Math.min(a.box.bottom - a.slack / 2, b.box.bottom - b.slack / 2) - Math.max(a.box.top + a.slack / 2, b.box.top + b.slack / 2);
        if (w <= 0 || h <= 0) continue;
        const smaller = Math.min((a.box.right - a.box.left) * (a.box.bottom - a.box.top), (b.box.right - b.box.left) * (b.box.bottom - b.box.top));
        if (w * h > 0.2 * smaller) problems.push({ t, kind: 'overlaps other text', text: `${snippet(a.el)} / ${snippet(b.el)}` });
      }
    }
    return problems;
  }, [seconds, SAFE_ZONE]);
}

// What text is readable right now, and whether anything is moving: each visible text element
// (an id that stays with it across seeks, its word count, and whether it's a caption synced to
// a voice), and `active` if any finite animation outside the background is mid-flight. A page
// that draws its own frames names the shot on screen in <body data-shot>; a new shot is a change.
// In a launch film (film.js) `picture` says a scene, a screen, or a clip is what's on, not words.
async function textSnapshot(page) {
  return page.evaluate(() => {
    const out = { texts: [], active: false, picture: false, shot: document.body.dataset.shot || '' };
    const opacity = (el) => {
      let o = 1;
      for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
        o *= parseFloat(cs.opacity);
      }
      return o;
    };
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest('.bg, .bg-media, [data-lint="off"], script, style')) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (opacity(el) < 0.5) continue;
      if (!el.dataset.lintId) el.dataset.lintId = String((window.lintIds = (window.lintIds || 0) + 1));
      const text = el.textContent.trim().replace(/\s+/g, ' ');
      out.texts.push({ id: el.dataset.lintId, words: text.split(' ').length, text: text.slice(0, 48), synced: !!el.closest('.say') });
    }
    const film = document.body.classList.contains('film') ? [...document.querySelectorAll('.scene')].filter((s) => opacity(s) >= 0.5) : [];
    out.picture = film.some((s) => s.matches('.drawnshot, .screenshot, .htmlshot'));
    out.active = window.everyAnimation().some((a) => !a.effect.target.closest('.bg, .field') && window.midway(a))
      || film.some((s) => s.matches('.drawnshot')); // a 3D scene moves by itself
    return out;
  });
}

// Retention checks over the sampled timeline: the first frame (the default cover, and the moment
// a viewer decides to stay) and the first second need text, or in a launch film something to look at; every caption needs to stay up
// long enough to read (allowing one sample of slack); and, as advice rather than a failure,
// the screen shouldn't sit unchanged for more than STATIC_LIMIT seconds outside a data-break.
// Captions synced to a voice are exempt from the reading check, since they're heard as read.
const READ_WORDS_PER_SECOND = 4;
const STATIC_LIMIT = 3;
function retentionProblems(samples, duration, step, breaks) {
  const problems = [];
  if (samples[0].picture) {
    // what happens is the hook
  } else if (!samples.filter((x) => x.t <= 1 + 1e-6).some((x) => x.texts.length)) {
    problems.push({ t: 0, kind: 'no text on screen in the first second', text: '', detail: 'viewers decide in that second, sound off; put the hook on screen from frame 0 (class "now")' });
  } else if (!samples[0].texts.length) {
    problems.push({ t: 0, kind: 'the first frame has no text', text: '', detail: 'it\'s the default cover and the swipe decision; give the hook class "now" instead of an entrance' });
  }
  const shown = new Map();
  for (const x of samples) {
    for (const tx of x.texts) {
      const e = shown.get(tx.id) || { ...tx, first: x.t, count: 0 };
      e.count++;
      shown.set(tx.id, e);
    }
  }
  for (const e of shown.values()) {
    if (e.synced || e.words < 3) continue;
    const need = e.words / READ_WORDS_PER_SECOND + 0.2;
    const up = e.count * step;
    if (up + step < need) {
      problems.push({ t: e.first, kind: 'is on screen too briefly to read', text: e.text, detail: `about ${up.toFixed(1)}s for ${e.words} words; give it ${need.toFixed(1)}s, or cut words` });
    }
  }
  const inBreak = (a, b) => breaks.some(([s, e]) => a >= s - 0.3 && b <= e + 0.3);
  let since = 0;
  let prev = null;
  for (const x of samples) {
    const sig = `${x.texts.map((tx) => tx.id).sort().join(',')}|${x.shot || ''}`;
    if (x.active || sig !== prev) {
      if (x.t - since > STATIC_LIMIT && since < duration - 1.5 && !inBreak(since, x.t)) {
        problems.push({ t: since, kind: 'nothing changes on screen', text: '', advice: true, detail: `${since.toFixed(2)}–${x.t.toFixed(2)}s; fine for a punchline or a list to scan, otherwise add a beat (a new line, a cue, a background change)` });
      }
      since = x.t;
    }
    prev = sig;
  }
  return problems;
}

const parseBreaks = (v) => String(v || '').split(',').map((w) => /^\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*$/.exec(w)).filter(Boolean).map((m) => [parseFloat(m[1]), parseFloat(m[2])]);

// A picture that fills the frame and comes in at 0s is still hidden on frame 0: an entrance starts from nothing.
const firstPictureLate = (page) => page.evaluate(() => [...document.querySelectorAll('.pic, .bg')].some((el) => {
  if (!/^0*\.?0*s$/.test(el.style.getPropertyValue('--in').trim()) || !el.querySelector('.bg-media, .mv')) return false;
  const cs = getComputedStyle(el);
  return cs.display !== 'none' && (cs.visibility === 'hidden' || Number(cs.opacity) < 0.05);
}));

// Lints the page every `step` seconds, and returns each problem once (at its first time):
// the layout at every sample, then the retention checks over the whole timeline.
async function lintTimeline(page, duration, step = 0.25) {
  const seen = new Map();
  const samples = [];
  for (let t = 0; t <= duration + 1e-6; t += step) {
    const at = Math.min(t, duration - 0.01);
    await seek(page, at);
    for (const p of await lintLayout(page, at)) {
      const key = `${p.kind}|${p.text}`;
      if (!seen.has(key)) seen.set(key, p);
    }
    samples.push({ t: at, ...(await textSnapshot(page)) });
  }
  await seek(page, 0);
  if (await firstPictureLate(page)) seen.set('late', { t: 0, kind: 'the first picture isn\'t on the first frame', text: '', detail: 'it comes in at 0s, so frame 0, the default cover, shows what\'s behind it; give it class "now"' });
  const breaks = parseBreaks(await page.evaluate(() => [document.body.dataset.break, document.body.dataset.hush].filter(Boolean).join(',')));
  return [...seen.values(), ...retentionProblems(samples, duration, step, breaks)];
}

// ---- visual QA (references/visual-design.md, "Accessibility"): what --check measures beyond layout
// How big the frame looks on a phone, for telling large text from small (WCAG counts 24px, or
// 18.66px bold, as large: 3:1 is enough there, 4.5:1 below it).
const PHONE_WIDTH = { portrait: 390, landscape: 844 };

// Text contrast against the pixels actually behind it, at each settled moment: the page is
// shot once with the text's ink hidden (boxes and panels behind words stay), and each text's
// color is compared with what's under it. A word with a heavy outline is judged against its
// outline instead. Returns problems (labeled Contrast; under 2:1 fails, the rest is advice).
async function contrastProblems(page, times) {
  const problems = [];
  const seen = new Set();
  const phone = WIDTH > HEIGHT ? PHONE_WIDTH.landscape : PHONE_WIDTH.portrait;
  for (const t of times) {
    await seek(page, t);
    const texts = await page.evaluate(([phoneW, frameW]) => {
      const out = [];
      // a computed color is rgb(...) unless it came from color-mix() or oklch(), which are painted to read them
      const swatch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const parse = (c) => {
        if (!c || /^(rgba?\(|transparent$)/.test(c)) return c === 'transparent' ? [0, 0, 0, 0] : (String(c).match(/[\d.]+/g) || []).map(Number);
        swatch.clearRect(0, 0, 1, 1);
        swatch.fillStyle = c;
        swatch.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = swatch.getImageData(0, 0, 1, 1).data;
        return [r, g, b, a / 255];
      };
      for (const el of document.body.querySelectorAll('*')) {
        if (el.closest('[data-lint="off"], script, style, svg')) continue;
        const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
        if (!own.length) continue;
        if (!/[\p{L}\p{N}]/u.test(own.map((n) => n.textContent).join(''))) continue; // an emoji or a mark has its own colors
        const cs = getComputedStyle(el);
        let o = 1;
        for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
          const c = getComputedStyle(e);
          if (c.display === 'none' || c.visibility === 'hidden') { o = 0; break; }
          o *= parseFloat(c.opacity);
        }
        if (o < 0.9 || window.isMoving(el)) continue;
        // the element's own words only (not a child's icon or checkbox), the middle of each line
        const rects = own.flatMap((n) => {
          const range = document.createRange();
          range.selectNodeContents(n);
          return [...range.getClientRects()];
        }).filter((r) => r.width > 4 && r.height > 4)
          .map((r) => ({ x: Math.max(0, r.left + r.width * 0.04), y: Math.max(0, r.top + r.height * 0.2), w: r.width * 0.92, h: r.height * 0.6 }));
        if (!rects.length) continue;
        // a strike or underline painted as the text's own background is part of the text, not behind it
        if (cs.backgroundImage !== 'none' && cs.display.startsWith('inline')) el.dataset.cxDeco = '';
        // on a solid box of its own (a sticker, a chip, a boxed caption, a card): judged against that box's color
        let solid = null;
        for (let e = el; e && e !== document.body; e = e.parentElement) {
          const b = getComputedStyle(e);
          const bg = parse(b.backgroundColor);
          if (b.backgroundImage !== 'none' && !e.hasAttribute('data-cx-deco')) break;
          if (bg.length >= 3 && (bg.length < 4 || bg[3] >= 0.95)) { solid = bg.slice(0, 3); break; }
          if (bg.length === 4 && bg[3] > 0.05) break; // a see-through panel: measured on the picture
        }
        const size = parseFloat(cs.fontSize) * phoneW / frameW;
        const bold = parseInt(cs.fontWeight, 10) >= 700;
        const color = parse(cs.color);
        if (color.length > 3 && color[3] < 0.5) continue; // transparent ink: not text to read
        out.push({
          text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 48), color: color.slice(0, 3), rects, solid,
          large: size >= 24 || (bold && size >= 18.66),
          stroke: parseFloat(cs.webkitTextStrokeWidth) || 0, strokeColor: parse(cs.webkitTextStrokeColor).slice(0, 3),
          shadow: cs.textShadow && cs.textShadow !== 'none',
        });
      }
      return out;
    }, [phone, WIDTH]);
    if (!texts.length) continue;
    // the frame with every text's ink hidden: what each word sits on
    await page.addStyleTag({ content: '*, *::before, *::after { color: transparent !important; -webkit-text-stroke-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; } [data-cx-deco] { background-image: none !important; }' });
    const shot = (await page.screenshot({ type: 'png' })).toString('base64');
    await page.evaluate(() => {
      document.head.lastElementChild.remove();
      for (const el of document.querySelectorAll('[data-cx-deco]')) delete el.dataset.cxDeco;
    });
    const measured = await page.evaluate(async ([png, items]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const lin = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
      const lum = ([r, gg, b]) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b);
      const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      return items.map((it) => {
        const lt = lum(it.color);
        if (it.solid) return { ...it, contrast: ratio(lt, lum(it.solid)), outline: null };
        const ratios = [];
        for (const r of it.rects) {
          const x0 = Math.floor(r.x);
          const y0 = Math.floor(r.y);
          const w = Math.min(c.width - x0, Math.ceil(r.w));
          const h = Math.min(c.height - y0, Math.ceil(r.h));
          if (w <= 0 || h <= 0) continue;
          const d = g.getImageData(x0, y0, w, h).data;
          for (let i = 0; i < d.length; i += 4 * 5) ratios.push(ratio(lt, lum([d[i], d[i + 1], d[i + 2]])));
        }
        ratios.sort((a, b) => a - b);
        // what at least 90% of the area behind the words reaches
        return { ...it, contrast: ratios.length ? ratios[Math.floor(ratios.length * 0.1)] : null, outline: it.stroke >= 3 && it.strokeColor.length === 3 ? ratio(lt, lum(it.strokeColor)) : null };
      });
    }, [shot, texts]);
    for (const m of measured) {
      if (m.contrast === null) continue;
      const need = m.large ? 3 : 4.5;
      // a heavy outline carries the word on any background; then the outline is what's judged
      const got = m.outline !== null ? Math.max(m.outline, m.contrast) : m.contrast;
      if (got >= need || seen.has(m.text)) continue;
      seen.add(m.text);
      const fix = m.shadow ? 'its shadow helps, but a panel behind it or a darker shade on the picture would be surer' : 'put it on a panel (captions-fx: panel, or a boxed caption), add an outline, or darken the picture behind it';
      problems.push({
        t, label: 'Contrast', advice: got >= 2, kind: `contrast ${got.toFixed(1)}:1, under ${need}:1 for ${m.large ? 'large' : 'small'} text`, text: m.text, detail: fix,
      });
    }
  }
  return problems;
}

// Flashing, shaking, and sameness, read from the page's own cues: more than three flashes in
// any second fails (WCAG 2.3.1, a seizure risk); a shake every few seconds, a flash on most cuts,
// every picture moving the same way, or a different transition on every cut is advice.
async function motionProblems(page, duration) {
  const r = await page.evaluate(() => {
    const sec = (v) => { v = String(v || '').trim(); return v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v); };
    const at = (el) => sec(getComputedStyle(el).getPropertyValue('--in'));
    const flashes = [
      ...[...document.querySelectorAll('.flash, .burn, .bg.t-glitch')].map(at),
      ...window.everyAnimation().filter((a) => /^(camGlitch|hkGlitch|glitchBg)$/.test(a.animationName) && !a.effect.target.matches('.bg.t-glitch'))
        .map((a) => a.effect.getComputedTiming().delay / 1000),
    ].filter(Number.isFinite).sort((a, b) => a - b);
    // a launch film's shots are whole frames of one color, so cutting quickly between light and dark ones is
    // flashing too: every second change back is one
    const light = (color) => {
      const [r, g, b] = (color.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const grounds = [...document.querySelectorAll('.scene > .mv')].map((m) => ({ t: sec(m.parentElement.dataset.cut || m.parentElement.style.getPropertyValue('--in')), lum: light(getComputedStyle(m).backgroundColor) })).sort((a, b) => a.t - b.t);
    let way = 0;
    let turns = 0;
    grounds.slice(1).forEach((g, i) => {
      const step = g.lum - grounds[i].lum;
      if (Math.abs(step) < 0.1 || Math.min(g.lum, grounds[i].lum) >= 0.8 || Math.sign(step) === way) return;
      way = Math.sign(step);
      if (++turns % 2 === 0) flashes.push(g.t);
    });
    flashes.sort((a, b) => a - b);
    const shakes = window.everyAnimation().filter((a) => /^(camShake|camShakePx|hkJolt|hit)$/.test(a.animationName)).length;
    const slots = [...document.querySelectorAll('.bg')].filter((b) => b.querySelector('.bg-media'))
      .map((b) => ({ t: sec(b.style.getPropertyValue('--in')) || 0, move: (b.style.getPropertyValue('--kb') || 'kbIn').trim(), tr: [...b.classList].find((c) => c.startsWith('t-')) || '' }))
      .sort((a, b) => a.t - b.t);
    return { flashes, shakes, slots };
  });
  const problems = [];
  for (let i = 0; i < r.flashes.length; i++) {
    const inSecond = r.flashes.filter((x) => x >= r.flashes[i] && x < r.flashes[i] + 1).length;
    if (inSecond > 3) {
      problems.push({ t: r.flashes[i], label: 'Visual', kind: `${inSecond} flashes, glitches, or light-to-dark cuts within one second`, text: '', detail: 'more than three a second can trigger seizures (WCAG 2.3.1); space them out, use motion: low, or keep quick shots on one ground' });
      break;
    }
  }
  const cuts = r.slots.length - 1;
  if (r.flashes.length >= 3 && cuts > 0 && r.flashes.length > cuts / 2) {
    problems.push({ t: r.flashes[0], label: 'Visual', advice: true, kind: `${r.flashes.length} flashes or glitches over ${cuts} cuts`, text: '', detail: 'save them for the turns that matter (the drop, the payoff); on most cuts they read as noise and tire the eye' });
  }
  if (r.shakes > Math.max(3, duration / 5)) {
    problems.push({ t: 0, label: 'Visual', advice: true, kind: `the camera shakes ${r.shakes} times in ${Math.round(duration)}s`, text: '', detail: 'constant shake is tiring and hard on motion-sensitive viewers; keep it for a few hits, or use motion: medium' });
  }
  if (r.slots.length >= 4 && new Set(r.slots.map((x) => x.move)).size === 1 && r.slots[0].move !== 'none') {
    problems.push({ t: r.slots[0].t, label: 'Visual', advice: true, kind: `every picture moves the same way (${r.slots[0].move})`, text: '', detail: 'vary the move (--kb), or let the edit style rotate them' });
  }
  const loud = new Set(r.slots.map((x) => x.tr).filter((c) => c && c !== 't-cut' && c !== 't-punch'));
  if (loud.size >= 5) {
    problems.push({ t: 0, label: 'Visual', advice: true, kind: `${loud.size} different transitions`, text: '', detail: 'a different transition on every cut reads as random; use one base cut and save one or two for the turns' });
  }
  return problems;
}

// Everything --check looks at beyond layout and pacing: contrast at each settled moment and the
// cover, and flashing, shaking, and sameness.
async function visualProblems(page, duration) {
  const times = [0, ...(await slideTimes(page, duration))].filter((t, i, a) => a.indexOf(t) === i);
  return [...await contrastProblems(page, times), ...await motionProblems(page, duration)];
}

// Advice: which of a page's cuts and accents miss the music's beat by enough to notice, and where the beat
// is. Where cuts come quicker than it, halfway between two will do. A page with a voiceover follows the
// voice, and a licensed track's beat is only known when the page says it (data-bpm).
function beatNotes(settings, duration) {
  const bpm = settings.voiceClips?.length ? null : settings.musicFile ? settings.bpm : tempoFor(settings.cues, { ...settings, duration });
  if (!bpm) return [];
  const beat = 60 / bpm;
  const drop = settings.drop || 0;
  const miss = (time, step) => Math.round((drop + Math.round((time - drop) / step) * step - time) * 100) / 100;
  const cuts = (settings.cuts || []).filter((t) => t < duration);
  const off = cuts.map((time, i) => ({ time, by: miss(time, Math.min(time - (cuts[i - 1] ?? -9), (cuts[i + 1] ?? 1e9) - time) < beat * 0.9 ? beat / 2 : beat) }));
  const accents = (settings.hits || []).filter((h) => h.time < duration && !cuts.some((t) => Math.abs(t - h.time) < 0.05)).map((h) => ({ time: h.time, by: miss(h.time, beat / 2) }));
  const notes = [];
  for (const [what, all] of [['cut', off], ['accent', accents]]) {
    const late = all.filter((x) => Math.abs(x.by) > 0.045);
    if (!late.length) continue;
    notes.push({
      t: late[0].time, advice: true, label: 'Beat', kind: `${late.length} of ${all.length} ${what}${all.length === 1 ? '' : 's'} miss${late.length === 1 ? 'es' : ''} the music's beat`,
      detail: `at ${bpm} BPM: ${late.slice(0, 6).map((x) => `${x.time}s, where the beat is at ${Math.round((x.time + x.by) * 100) / 100}s`).join('; ')}${late.length > 6 ? '; ...' : ''}. ${settings.writtenBy ? `Move them in the script and run ${settings.writtenBy} again` : 'onbeat.py moves a page\'s times onto the beat'}`,
    });
  }
  return notes;
}

const describeLint = (p) => `${p.t.toFixed(2)}s: ${p.text ? `"${p.text}" ` : ''}${p.kind}${p.detail ? ` (${p.detail})` : ''}`;
// Advice (pacing notes) is shown but doesn't fail a check.
const lintLabel = (p) => p.label || (p.advice ? 'Pacing' : 'Layout');

// The settled moment of each scene, just before it leaves: one per .scene, .pic, .gone, or .swap exit,
// plus the end. <body data-slides="2.6,6.8,..."> overrides. Used for --slides and check.js.
async function slideTimes(page, duration) {
  return page.evaluate((d) => {
    if (document.body.dataset.slides) return document.body.dataset.slides.split(',').map(Number).filter((n) => n >= 0 && n <= d);
    const toSeconds = (v) => {
      v = (v || '').trim();
      return v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v);
    };
    const outs = new Set();
    for (const el of document.querySelectorAll('.scene, .pic, .gone, .swap')) {
      const out = toSeconds(el.style.getPropertyValue('--out'));
      // (the picture after a .pic starts wiping in 0.24s before the cut)
      if (out > 0 && out < d) outs.add(Math.round((out - (el.matches('.pic') ? 0.3 : 0.15)) * 100) / 100);
    }
    outs.add(Math.round((d - 0.2) * 100) / 100);
    // exits within 0.3s of each other are the same moment (an item leaving with its scene)
    return [...outs].sort((a, b) => a - b).filter((t, i, all) => i === all.length - 1 || all[i + 1] - t > 0.3);
  }, duration);
}

// In the page: every shot, in order, as [{ time, name }], from the cut into it as the eye sees it. A
// scene (or a drawn style's shot, or a full-frame .pic) cuts at its --in, or where it says the cut is (data-cut). A picture
// or a color field fades or wipes in, so its cut is partway through that (edit.js, SEEN_AFTER). The
// three often share one cut, which counts once.
function findShots({ after, times }) {
  const { timeOf } = (0, eval)(`(${times})()`);
  const value = (el) => getComputedStyle(el).getPropertyValue('--in');
  // its own time, not the one of what it's inside
  const own = (el) => (el.style.getPropertyValue('--in') || value(el) !== value(el.parentElement) ? timeOf(el, '--in') : NaN);
  const shots = [];
  const front = '[data-cut], .scene, .shot, .pic';
  for (const kind of [front, '.bg', '.field']) {
    const found = [];
    for (const el of document.querySelectorAll(kind)) {
      let time = el.dataset.cut ? parseFloat(el.dataset.cut) : own(el);
      if (kind !== front) {
        if (getComputedStyle(el).display === 'none') continue; // a slot with no picture in it
        const transition = ([...el.classList].find((c) => c.startsWith('t-')) || 't-fade').slice(2);
        if (time > 0) time += after[kind === '.field' ? 'field' : transition] || 0;
        if (shots.some((s) => Math.abs(s.time - time) < 0.3)) continue; // it's behind that one
      }
      if (Number.isFinite(time) && ![...shots, ...found].some((s) => Math.abs(s.time - time) < 0.02)) found.push({ time: Math.round(time * 1000) / 1000, el });
    }
    shots.push(...found);
  }
  // what to call each: its own name or words, those of the scene that's on, or its picture's file
  const words = (el) => el && (el.dataset.name || el.querySelector('[data-text]')?.dataset.text || el.textContent.replace(/@[\s\S]*\}/g, '')).replace(/[\s|]+/g, ' ').trim();
  const scenes = [...document.querySelectorAll('.scene')].map((el) => ({ el, out: timeOf(el, '--out') || Infinity })).sort((a, b) => a.out - b.out);
  const file = (el) => { const m = el.querySelector('.bg-media'); return m ? decodeURIComponent((m.dataset.srcFile || m.getAttribute('src') || m.dataset.src || '').split('/').pop()) : ''; };
  // a .pic is named by the comment above it ("0:03 round one"), or by its file: what's written in it is part of the picture
  const picture = (el, i) => {
    let above = el.previousSibling;
    while (above?.nodeType === 3 && !above.data.trim()) above = above.previousSibling;
    return el.dataset.name || (above?.nodeType === 8 && above.data.replace(/^\s*\d+:\d+\s*/, '').replace(/\s+/g, ' ').trim()) || file(el) || `picture ${i + 1}`;
  };
  return shots.sort((a, b) => a.time - b.time).map(({ time, el }, i) => ({
    time, name: (el.matches('.pic') ? picture(el, i) : words(el) || (!el.matches('.scene') && words(scenes.find((s) => s.out > time + 0.3)?.el)) || file(el) || el.dataset.shot || '').slice(0, 60).trim(),
  }));
}

const shotsOf = (page) => page.evaluate(findShots, { after: SEEN_AFTER, times: pageTimes.toString() });

// Settings from <body data-*>, and sound cues from every [data-sfx] element.
// data-sfx="swish:in tick:tick" plays a swish at the element's --in and a
// tick at its --tick (CSS custom properties, e.g. style="--in:3.4s"). A third part is how long
// the sound lasts, for the ones that can be any length: "typing:in:1.6", "riser:in:2.4".
// data-sfx-level="-4" on the element makes its sounds quieter (or louder) by that many dB.
// data-accent="hard:in" has the music play a hit with the picture at that time (soft, hard, or
// big), in the recorded styles.
async function readPage(page) {
  const { cues, problems: badCues } = await readCues(page, 'sfx');
  const settings = await page.evaluate((times) => {
    const { toSeconds, timeOf } = (0, eval)(`(${times})()`);
    const problems = [];
    const hits = [];
    for (const el of document.querySelectorAll('[data-accent]')) {
      for (const token of el.dataset.accent.trim().split(/\s+/)) {
        const [strength, cssVar = 'in'] = token.split(':');
        const time = timeOf(el, `--${cssVar}`);
        if (!['soft', 'hard', 'big'].includes(strength)) problems.push(`data-accent="${token}": use soft, hard, or big`);
        else if (Number.isNaN(time)) problems.push(`data-accent="${token}" but the element has no --${cssVar} time`);
        else hits.push({ time, strength });
      }
    }
    const endCard = document.querySelector('body > .endcard');
    const card = (endCard && toSeconds(endCard.style.getPropertyValue('--in'))) || undefined;
    const d = document.body.dataset;
    const num = (v) => (v !== undefined && v !== '' ? parseFloat(v) : undefined);
    // spoken lines: one take on <body>, and/or one clip per element at its --voice (or --in) time
    const voices = [];
    if (d.voiceSrc) voices.push({ src: new URL(d.voiceSrc, location.href).href, time: num(d.voiceStart) || 0 });
    document.querySelectorAll('[data-voice]').forEach((el, index) => {
      let time = timeOf(el, '--voice');
      if (Number.isNaN(time)) time = timeOf(el, '--in');
      if (Number.isNaN(time)) {
        problems.push(`data-voice="${el.dataset.voice}" but the element has no --voice or --in time`);
        return;
      }
      el.dataset.voiceIndex = String(index);
      const scene = el.closest('.scene');
      const sceneOut = scene ? toSeconds(scene.style.getPropertyValue('--out')) : NaN;
      // <div class="say auto" data-voice="..."> gets word-by-word captions of its own text
      const caption = el.matches('.say.auto') ? el.textContent.replace(/\s+/g, ' ').trim() : '';
      voices.push({ src: new URL(el.dataset.voice, location.href).href, time, index, sceneOut, caption });
    });
    // A filmed clip that keeps its own sound: <video data-audio> plays it in sync with the
    // picture, from data-offset seconds into the file, while the clip is on screen (and for no
    // more than its data-length, when it has one). Captions for
    // it go in <div class="say auto" data-clip="<the video's id>">the words said</div>.
    const captionFor = new Map();
    for (const el of document.querySelectorAll('.say.auto[data-clip]')) captionFor.set(el.dataset.clip, el);
    document.querySelectorAll('[data-audio]').forEach((el, k) => {
      const src = el.dataset.srcFile || el.currentSrc || el.src;
      const cs = getComputedStyle(el);
      const time = toSeconds(cs.getPropertyValue('--in')) || 0;
      const holder = el.closest('.bg') || el.closest('.scene');
      const sceneOut = holder ? toSeconds(holder.style.getPropertyValue('--out')) : NaN;
      const length = parseFloat(el.dataset.length);
      const capEl = el.id ? captionFor.get(el.id) : null;
      let index;
      if (capEl) {
        index = `clip-${k}`;
        capEl.dataset.voiceIndex = index;
        captionFor.delete(el.id);
      }
      voices.push({
        src, time, index, sceneOut, sync: true, offset: parseFloat(el.dataset.clipOffset ?? el.dataset.offset) || 0,
        // the sound stops when the clip leaves the screen
        maxLength: Number.isFinite(sceneOut) ? Math.max(0, Math.min(sceneOut - time, length || Infinity))
          : length > 0 ? length : undefined,
        caption: capEl ? capEl.textContent.replace(/\s+/g, ' ').trim() : '',
      });
    });
    for (const id of captionFor.keys()) problems.push(`a caption has data-clip="${id}" but no <video data-audio id="${id}"> was found`);
    return {
      hits,
      problems,
      voices,
      duration: num(d.duration),
      drop: num(d.drop),
      end: num(d.end),
      card, // the brand's end card (brand.js), which the music's last hit lands on
      // the script that wrote the page, which signs the comment at the top
      writtenBy: ([...document.childNodes].map((n) => /written by scripts\/video\/(\w+\.js)/.exec(n.data || '')).find(Boolean) || [])[1],
      // pixel art moves in whole steps, and a page drawn on a canvas knows its own blur (and is
      // slow to draw many times over), so those are left sharp unless they ask
      blur: d.blur ? d.blur !== 'off' : !document.body.classList.contains('pixel') && !document.querySelector('canvas'),
      intro: d.intro || '',
      bpm: num(d.bpm),
      key: d.key,
      mode: d.mode,
      energy: num(d.energy),
      motif: d.motif,
      breaks: d.break || '',
      hush: d.hush || '',
      music: d.music || 'soul',
      musicSrc: d.musicSrc ? new URL(d.musicSrc, location.href).href : '',
      musicStart: num(d.musicStart) || 0,
      musicAt: num(d.musicAt) || 0,
    };
  }, pageTimes.toString());
  // when the picture changes, so the recorded styles can pick a tempo that catches the cuts
  const cuts = (await shotsOf(page)).map((s) => s.time).filter((t) => t > 0.05);
  return { ...settings, cuts, cues, problems: [...badCues, ...settings.problems] };
}

// Run in the page: reading times from an element's CSS variables, in seconds.
function pageTimes() {
  const toSeconds = (v) => {
    v = (v || '').trim();
    if (!v) return NaN;
    return v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v);
  };
  // a time can be a sum, "calc(var(--in) + .4s)", which the browser works out like any other
  const timeOf = (el, name) => {
    const v = getComputedStyle(el).getPropertyValue(name).trim();
    if (!/^\w+\(/.test(v)) return toSeconds(v);
    const was = el.style.transitionDelay;
    el.style.transitionDelay = '';
    el.style.transitionDelay = v;
    const time = el.style.transitionDelay ? toSeconds(getComputedStyle(el).transitionDelay) : NaN;
    el.style.transitionDelay = was;
    return time;
  };
  return { toSeconds, timeOf };
}

// The sound cues of every element with the attribute ("sfx": data-sfx; "gxSfx": data-gx-sfx, the
// graphics timed to a word, once they've moved to it): { cues, problems }.
async function readCues(page, attr) {
  return page.evaluate(({ known, name, times }) => {
    const { timeOf } = (0, eval)(`(${times})()`);
    const attribute = `data-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
    const cues = [];
    const problems = [];
    let k = document.querySelectorAll('[data-sfx-index]').length;
    for (const el of document.querySelectorAll(`[${attribute}]`)) {
      el.dataset.sfxIndex = String(k);
      for (const token of el.dataset[name].trim().split(/\s+/)) {
        const [sound, cssVar = 'in', length] = token.split(':');
        const time = timeOf(el, `--${cssVar}`);
        if (!known.includes(sound)) problems.push(`unknown sound "${sound}" (known: ${known.join(', ')})`);
        else if (Number.isNaN(time)) problems.push(`${attribute}="${token}" but the element has no --${cssVar} time`);
        else {
          cues.push({ sound, time, el: k, dur: parseFloat(length) || undefined, level: parseFloat(el.dataset.sfxLevel) || 0,
            keys: sound === 'typing' && el.dataset.keys ? el.dataset.keys.split(',').map(Number).filter(Number.isFinite) : undefined });
        }
      }
      k++;
    }
    return { cues, problems };
  }, { known: SOUNDS, name: attr, times: pageTimes.toString() });
}

// Checks the music settings, warning about anything it has to ignore.
function checkMusic(settings) {
  const problems = [];
  if (settings.music !== 'none' && !GENRES[settings.music]) {
    problems.push(`unknown data-music="${settings.music}" (use ${Object.keys(GENRES).join(', ')}, or none); using soul`);
    settings.music = 'soul';
  }
  if (settings.motif) {
    try {
      parseMotif(settings.motif);
    } catch (e) {
      problems.push(`data-motif "${settings.motif}" can't be used (${e.message}); using the style's own`);
      settings.motif = undefined;
    }
  }
  if (settings.key && !/^[A-G](#|b)?$/.test(settings.key)) {
    problems.push(`data-key "${settings.key}" isn't a key like C, F#, or Bb; using the music's own`);
    settings.key = undefined;
  }
  if (settings.mode && !['major', 'minor'].includes(settings.mode)) {
    problems.push(`data-mode "${settings.mode}" should be major or minor; using the style's own`);
    settings.mode = undefined;
  }
  for (const [name, attr] of [['breaks', 'data-break'], ['hush', 'data-hush']]) {
    settings[name] = String(settings[name] || '').split(',').map((w) => w.trim()).filter(Boolean).map((w) => {
      const m = /^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/.exec(w);
      if (!m) problems.push(`${attr} "${w}" should look like 8.5-13.5`);
      return m && [parseFloat(m[1]), parseFloat(m[2])];
    }).filter(Boolean);
  }
  if (settings.musicSrc) {
    const file = settings.musicSrc.startsWith('file:') ? fileURLToPath(settings.musicSrc) : '';
    if (!file || !fs.existsSync(file)) {
      problems.push(`data-music-src not found (${file || settings.musicSrc}); using the generated music instead`);
      settings.musicSrc = '';
    } else {
      settings.musicFile = file;
    }
  }
  settings.voiceClips = [];
  for (const v of settings.voices || []) {
    const file = v.src.startsWith('file:') ? fileURLToPath(v.src) : '';
    if (!file || !fs.existsSync(file)) problems.push(`voice clip not found (${file || v.src}); leaving it out`);
    else settings.voiceClips.push({ ...v, file });
  }
  return problems;
}

// Warnings about the mix as a whole, once the video's length is known.
const LONG_FOR_GENERATED_MUSIC = 45;
const LONG_FOR_RECORDED_MUSIC = 100;
function checkMix(settings, duration) {
  const problems = [];
  if (!settings.musicFile && settings.music !== 'none') {
    const { recorded } = GENRES[settings.music] || {};
    if (!recorded && duration > LONG_FOR_GENERATED_MUSIC) {
      problems.push(`the synthesized genres are written for short videos and repeat the same few bars, so over ${Math.round(duration)}s they get monotonous; use a recorded style (${Object.keys(GENRES).filter((g) => GENRES[g].recorded).join(', ')}) or a licensed track (data-music-src) for a video this long`);
    } else if (recorded && duration > LONG_FOR_RECORDED_MUSIC) {
      problems.push(`one piece of music for ${Math.round(duration)}s wears thin however it's played; use a licensed track (data-music-src) for a video this long, or cut it shorter`);
    }
  }
  const cues = settings.cues.filter((c) => c.time < duration).length;
  if ((settings.voiceClips || []).length && cues > duration / 3) {
    problems.push(`${cues} sound effects under a voiceover is one every ${(duration / cues).toFixed(1)}s, and effects compete with speech; keep them to scene changes and key moments (one every 3s or fewer)`);
  }
  return problems;
}

const hasAudioStream = (file) => /audio/.test(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout);
const probeDuration = (file) => parseFloat(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout);

// A licensed track, trimmed to the video and faded at both ends. `at` is when it comes in
// (data-music-at), for a track shorter than the video or an opening that plays without it.
// Returns { bus, problems }.
function licensedTrack(trackFile, start, duration, at = 0) {
  const trackLen = probeDuration(trackFile);
  const problems = [];
  const room = Math.max(0, duration - at);
  if (Number.isFinite(trackLen) && trackLen - start < room - 0.05) {
    problems.push(`the track has only ${(trackLen - start).toFixed(1)}s from data-music-start=${start}s for the ${room.toFixed(1)}s it plays${at ? ` (from data-music-at=${at}s)` : ''}, so the music will stop early; pick an earlier data-music-start, a later data-music-at, or a longer track`);
  }
  const track = desk.decode(trackFile, { start, length: room });
  const bus = new Bus(Math.floor(duration * SAMPLE_RATE));
  const from = Math.round(at * SAMPLE_RATE);
  for (let i = 0; i < track.length && from + i < bus.length; i++) {
    const g = Math.min(1, i / SAMPLE_RATE / 0.3, (bus.length - from - i) / SAMPLE_RATE / 1.5);
    bus.L[from + i] = track.L[i] * g;
    bus.R[from + i] = track.R[i] * g;
  }
  return { bus, problems };
}

// Integrated loudness (LUFS) and true peak (dBTP) of a file's audio, via ffmpeg's EBU R128 meter.
function measureAudio(file) {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', '0:a',
    '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' });
  const summary = run.stderr.slice(run.stderr.lastIndexOf('Summary:'));
  const value = (re) => {
    const m = re.exec(summary);
    return m ? (m[1] === '-inf' ? -Infinity : parseFloat(m[1])) : NaN;
  };
  return { lufs: value(/I:\s+(-?[\d.]+|-inf) LUFS/), truePeak: value(/Peak:\s+(-?[\d.]+|-inf) dBFS/) };
}

// Every spoken line is leveled to this, so lines recorded at different distances match. mix.js
// sets it against the music.
const VOICE_LUFS = -26;
const SAMPLE_RATE = 48000;

// Anything quieter than this at the ends of a spoken line is silence, and is trimmed off.
const SILENCE_DB = -45;

// A path as the user would write it: relative to where they ran the script, if it's under there.
function shownPath(file) {
  const rel = path.relative(process.cwd(), file);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : file;
}

// The error for voice lines with nothing audible in them (a muted or unplugged mic, the wrong
// input, a blank file), naming every one so they can be re-recorded in one go. Trimming their
// silence leaves nothing, which can't be timed or mixed (ffmpeg's amix of nothing but empty
// inputs never finishes), so they stop the render. code 'SILENT_VOICE' marks it for callers.
function silentVoiceError(files) {
  const names = files.map(shownPath);
  const one = names.length === 1;
  const list = one ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return Object.assign(new Error(`${list} ${one ? 'has' : 'have'} no audible voice; re-record ${one ? 'it' : 'them'} ` +
    `(nothing in ${one ? 'it' : 'them'} is louder than ${SILENCE_DB} dB: check the mic is on and is the input being recorded)`),
  { code: 'SILENT_VOICE', files });
}

// Cleans up and levels one spoken line, so lines recorded at different distances match: silence
// trimmed from both ends (the line starts at its cue, and its length is the speech itself), then
// a voice channel's work (mix.js voiceStrip: rumble, tone, s sounds, compression), then leveled
// to VOICE_LUFS. Cached across runs.
// Returns { prepared, length, trimmed }, where trimmed is how much silence came off the start.
// Throws silentVoiceError for a line with nothing audible in it.
const VOICE_CACHE = path.join(os.tmpdir(), 'render-video-cache', 'voice');
//
// A filmed clip's sound ({ sync: true }) keeps its silences, so it stays in step with the
// picture; `offset` and `maxLength` pick the stretch that plays. It's only empty when there's
// no sound at all from `offset` on, and throws the same error then.
function prepareVoice(file, { sync = false, offset = 0, maxLength } = {}) {
  const st = fs.statSync(file);
  const key = crypto.createHash('sha1').update(`${file}|${st.size}|${st.mtimeMs}|${VOICE_LUFS}|3|${sync}|${offset}|${maxLength}`).digest('hex').slice(0, 16);
  const prepared = path.join(VOICE_CACHE, `${key}.wav`);
  const meta = `${prepared}.json`;
  let info = null;
  try {
    info = JSON.parse(fs.readFileSync(meta, 'utf8'));
  } catch { /* not prepared yet */ }
  // (a cached length of null is an empty line, cached before those were caught: it's checked again)
  if (!(info && info.length > 0)) {
    fs.mkdirSync(VOICE_CACHE, { recursive: true });
    const raw = path.join(VOICE_CACHE, `${key}-raw.wav`);
    const lead = path.join(VOICE_CACHE, `${key}-lead.wav`);
    const window = [...(offset ? ['-ss', String(offset)] : []), ...(maxLength ? ['-t', String(maxLength)] : [])];
    // the leading trim on its own first, to know how much it took off
    ffmpeg([...window, '-i', file, '-vn', '-af', 'aresample=48000,aformat=channel_layouts=stereo,highpass=f=80' +
      (sync ? '' : `,silenceremove=start_periods=1:start_threshold=${SILENCE_DB}dB:start_silence=0.08`), '-c:a', 'pcm_s16le', lead]);
    const leadLength = probeDuration(lead);
    if (!(leadLength > 0)) {
      // nothing left: every bit of it was quieter than SILENCE_DB
      fs.rmSync(lead, { force: true });
      throw silentVoiceError([file]);
    }
    const trimmed = sync ? 0 : Math.max(0, probeDuration(file) - offset - leadLength);
    // trailing silence: reversed, trimmed like the start, reversed back
    if (!sync) ffmpeg(['-i', lead, '-af', `areverse,silenceremove=start_periods=1:start_threshold=${SILENCE_DB}dB:start_silence=0.15,areverse`, '-c:a', 'pcm_s16le', raw]);
    const voice = desk.voiceStrip(desk.decode(sync ? lead : raw));
    desk.levelTo(voice, VOICE_LUFS);
    fs.writeFileSync(raw, desk.wav(voice));
    ffmpeg(['-i', raw, '-c:a', 'pcm_s16le', prepared]);
    fs.rmSync(raw, { force: true });
    fs.rmSync(lead, { force: true });
    info = { length: probeDuration(prepared), trimmed };
    fs.writeFileSync(meta, JSON.stringify(info));
  }
  return { prepared, ...info };
}

// prepareVoice for each of `files` (in order), with one error naming every one that has no
// audible voice. For scripts that size scenes to their lines (compose.js, montage.js).
function prepareVoiceFiles(files) {
  const silent = [];
  const prepared = files.map((file) => {
    try {
      return prepareVoice(file);
    } catch (e) {
      if (e.code !== 'SILENT_VOICE') throw e;
      silent.push(file);
      return null;
    }
  });
  if (silent.length) throw silentVoiceError(silent);
  return prepared;
}

// Prepares every voice clip before any frame is captured, so the page can use real line
// lengths: checks each line fits its scene, and puts word-by-word captions in every
// <div class="say auto" data-voice>. Then moves any graphic timed to a word onto that word.
// Returns { problems, cues } (cues for an .srt file).
async function prepareVoices(page, settings) {
  const voiced = await timeVoices(page, settings);
  voiced.problems.push(...await anchorGraphics(page, settings));
  return voiced;
}

// Graphics timed to a word (graphics.js writes data-word="..." when the words weren't timed yet):
// once the captions are, each moves to the first time its word is said at or after where it was
// placed (the start of its line or shot), and stays its data-for seconds. Its sounds (data-gx-sfx,
// kept off data-sfx so they aren't cued at the old time) are read after that. One whose word isn't
// said stays where it was placed, and is reported.
async function anchorGraphics(page, settings) {
  const found = await page.evaluate(() => {
    const toSeconds = (v) => (String(v || '').trim().endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v));
    const words = [...document.querySelectorAll('.say.auto i')]
      .map((w) => ({ text: w.textContent, start: toSeconds(w.style.getPropertyValue('--in')) }))
      .filter((w) => Number.isFinite(w.start)).sort((a, b) => a.start - b.start);
    const items = [...document.querySelectorAll('.gx[data-word]')].map((el, i) => {
      el.dataset.gxIndex = String(i);
      return { i, word: el.dataset.word, for: parseFloat(el.dataset.for), at: toSeconds(el.style.getPropertyValue('--in')) };
    });
    return { words, items, duration: parseFloat(document.body.dataset.duration) };
  });
  if (!found.items.length) return [];
  const problems = [];
  const moves = [];
  for (const it of found.items) {
    const t = graphics.findWord(found.words, it.word, it.at);
    if (t === null) {
      problems.push(`a graphic is timed to "${it.word}", which isn't said after ${it.at.toFixed(2)}s; it shows at ${it.at.toFixed(2)}s`);
      continue;
    }
    const end = Number.isFinite(found.duration) ? found.duration - 0.05 : Infinity;
    moves.push({ i: it.i, at: Math.round(t * 1000) / 1000, out: Math.round(Math.min(end, t + (it.for || 2.5)) * 1000) / 1000 });
  }
  await page.evaluate((list) => {
    for (const m of list) {
      const el = document.querySelector(`.gx[data-gx-index="${m.i}"]`);
      el.style.setProperty('--in', `${m.at}s`);
      el.style.setProperty('--out', `${m.out}s`);
    }
  }, moves);
  const sounds = await readCues(page, 'gxSfx');
  settings.cues.push(...sounds.cues);
  return [...problems, ...sounds.problems];
}

async function timeVoices(page, settings) {
  const problems = [];
  const cues = [];
  // the caption styles go in whenever a page has auto captions, voiced or not (narrated.html
  // previews them at a reading pace before any voice exists)
  await page.evaluate((css) => {
    if (!document.querySelector('.say.auto')) return;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
  }, captions.CAPTION_CSS);
  const clips = settings.voiceClips || [];
  if (!clips.length) return { problems, cues };
  if (!hasFfmpeg()) {
    problems.push('ffmpeg is needed to measure voice clips and time captions; skipped');
    return { problems, cues };
  }
  const sorted = [...clips].sort((a, b) => a.time - b.time);
  const subtitles = await page.evaluate(() => document.body.classList.contains('sub'));
  // every line prepared before any is captioned, so lines with no audible voice stop the render
  // at once, all named together
  const silent = [];
  for (const clip of [...clips]) {
    const name = path.basename(clip.file);
    if (clip.sync && !hasAudioStream(clip.file)) {
      problems.push(`${name} has data-audio but no sound track; it plays silent`);
      clips.splice(clips.indexOf(clip), 1);
      continue;
    }
    try {
      Object.assign(clip, prepareVoice(clip.file, clip));
    } catch (e) {
      if (e.code !== 'SILENT_VOICE') throw e;
      clips.splice(clips.indexOf(clip), 1);
      // a filmed clip with no sound left from its data-offset just plays silent, like one with no sound track
      if (clip.sync) problems.push(`${name} has data-audio but no sound from ${clip.offset}s on; it plays silent`);
      else silent.push(clip.file);
    }
  }
  if (silent.length) throw silentVoiceError(silent);
  for (const clip of clips) {
    const name = path.basename(clip.file);
    const end = clip.time + clip.length;
    if (Number.isFinite(clip.sceneOut) && end > clip.sceneOut + 0.1) {
      problems.push(`voice ${name} runs to ${end.toFixed(2)}s, past its scene's end at ${clip.sceneOut.toFixed(2)}s; give the scene ${(end - clip.sceneOut + 0.3).toFixed(1)}s more, or shorten the line`);
    }
    if (!clip.caption) continue;
    const timing = await captions.alignWords(clip.prepared, clip.caption, { shift: clip.trimmed, sidecarFor: clip.file, whisper: !!settings.whisper });
    for (const n of timing.notes) problems.push(`captions for ${name}: ${n}`);
    clip.captionMethod = timing.method;
    const chunks = captions.chunkWords(timing.words, subtitles ? SUBTITLE_CHUNKS : undefined);
    const next = sorted.find((c) => c.time > clip.time);
    let hold = Number.isFinite(clip.sceneOut) ? clip.sceneOut : end + 0.5;
    if (next) hold = Math.min(hold, next.time);
    const html = captions.captionMarkup(chunks, clip.time, hold);
    await page.evaluate(([index, markup]) => {
      const el = document.querySelector(`[data-voice-index="${index}"]`);
      // a whole-line caption (the bold look) is one box around every chunk; its data-kw words stay lit
      el.innerHTML = el.classList.contains('line') ? `<span class="ln">${markup}</span>` : markup;
      // *keywords* (data-kw) stay lit; ~wrong~ words (data-no) are struck through in the caution color
      for (const [attr, cls] of [['kw', 'kw'], ['no', 'no']]) {
        const set = new Set((el.dataset[attr] || '').split(',').map((w) => w.trim()).filter(Boolean));
        for (const w of set.size ? el.querySelectorAll('i') : []) {
          if (set.has(w.textContent.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''))) w.classList.add(cls);
        }
      }
    }, [clip.index, html]);
    chunks.forEach((c, i) => cues.push({
      start: clip.time + c.start,
      end: chunks[i + 1] ? clip.time + chunks[i + 1].start : Math.max(clip.time + c.end + 0.4, hold),
      text: c.words.map((w) => w.text).join(' '),
    }));
  }
  await addPunchIns(page);
  return { problems, cues: cues.sort((a, b) => a.start - b.start) };
}

// Punch-ins on the *keywords*: once the words are timed, the camera layer (<div class="cam"
// data-punch="1.08">, written by compose.js and cut.js) zooms in on each keyword as it's said,
// holds, and eases back, so the picture moves with the voice's emphasis while the words stay
// put. data-punch-fx="shake" shakes it too (the meme cut). Keywords in the first 0.6s, near the
// drop, or within 0.7s of the last punch are skipped, so the hits stay hits. In pixel art the
// punch jumps in and out (steps), never through an in-between zoom that would make some art pixels
// wider than others, and its shake doesn't rotate.
async function addPunchIns(page) {
  return page.evaluate(() => {
    const cam = document.querySelector('.cam[data-punch]');
    if (!cam || !(parseFloat(cam.dataset.punch) > 1)) return 0;
    const pixel = document.body.classList.contains('pixel');
    const toSeconds = (v) => (String(v || '').trim().endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v));
    const drop = parseFloat(document.body.dataset.drop);
    const times = [...document.querySelectorAll('.say.auto i.kw')].map((w) => toSeconds(w.style.getPropertyValue('--in')))
      .filter(Number.isFinite).sort((a, b) => a - b);
    const adds = [];
    let last = -Infinity;
    for (const t of times) {
      if (t < 0.6 || t - last < 0.7 || (Number.isFinite(drop) && Math.abs(t - drop) < 0.5)) continue;
      // a shake goes first, so the punch's zoom (later in the list) wins while both run
      if (cam.dataset.punchFx === 'shake') adds.push(`${pixel ? 'camShakePx .4s steps(1, end)' : 'camShake .4s linear'} ${t.toFixed(3)}s`);
      adds.push(`camKw .62s ${pixel ? 'steps(1, end)' : 'cubic-bezier(.2,.8,.2,1)'} ${t.toFixed(3)}s`);
      last = t;
    }
    if (!adds.length) return 0;
    const now = cam.style.animation;
    cam.style.animation = now && now !== 'none' ? `${now}, ${adds.join(', ')}` : adds.join(', ');
    return adds.length;
  });
}

// The voice clips' timing, for fitting scenes to them: when each line starts, how long it
// runs once its leading silence is trimmed, and how much room its scene leaves.
function describeVoices(clips) {
  const rows = [...clips].sort((a, b) => a.time - b.time).map((c) => {
    const end = c.time + c.length;
    const room = Number.isFinite(c.sceneOut) ? `scene ends ${c.sceneOut.toFixed(2)}s (${c.sceneOut - end >= 0 ? '+' : ''}${(c.sceneOut - end).toFixed(2)}s)` : 'no scene end';
    return `${path.basename(c.file).padEnd(16)} starts ${c.time.toFixed(2)}s  length ${c.length.toFixed(2)}s  ends ${end.toFixed(2)}s  ${room}${c.captionMethod ? `  captions: ${c.captionMethod}` : ''}`;
  });
  return rows.join('\n');
}

// Every spoken line at its time, on one track. Returns { bus, problems }.
function voiceTrack(clips, duration) {
  const problems = [];
  const bus = new Bus(Math.floor(duration * SAMPLE_RATE));
  let prevEnd = -Infinity;
  for (const clip of [...clips].sort((a, b) => a.time - b.time)) {
    if (!clip.prepared) Object.assign(clip, prepareVoice(clip.file, clip));
    const name = path.basename(clip.file);
    if (clip.time < prevEnd - 0.05) problems.push(`voice ${name} starts at ${clip.time.toFixed(2)}s, before the previous line ends at ${prevEnd.toFixed(2)}s, so they overlap`);
    if (clip.time + clip.length > duration + 0.05) problems.push(`voice ${name} runs ${(clip.time + clip.length - duration).toFixed(1)}s past the end of the video and will be cut off`);
    prevEnd = clip.time + clip.length;
    const line = desk.decode(clip.prepared);
    const from = Math.round(clip.time * SAMPLE_RATE);
    for (let i = Math.max(0, -from); i < line.length && from + i < bus.length; i++) {
      bus.L[from + i] += line.L[i];
      bus.R[from + i] += line.R[i];
    }
  }
  return { bus, problems, end: Math.min(duration, Math.max(0, prevEnd)) };
}

// Watches the page move, so its sounds can go with it. For a whoosh or a swish, finds what is
// moving: the cue's own element, or, on a change of scene, the background or the wipe that carries
// it. Then when that moves fastest, how long it takes to get there and to settle, how big it is,
// and which way it crosses the frame. For any other sound, just where its element is. foley.js then
// puts the sound's loudest point on the fastest moment, and plays it from where the picture is.
async function trackCues(page, settings, duration) {
  const cues = settings.cues.filter((c) => c.el !== undefined && c.time < duration);
  if (!cues.length) return;
  const found = await page.evaluate(({ list, moves, end, edges }) => {
    const edgesOf = (0, eval)(`(${edges})`);
    const anims = window.everyAnimation();
    for (const a of anims) a.pause();
    const runs = anims.filter((a) => a.effect && a.effect.target).map((a) => {
      const { delay, activeDuration } = a.effect.getComputedTiming();
      return { el: a.effect.target, from: delay / 1000, to: (delay + activeDuration) / 1000 };
    });
    const at = (t) => { for (const a of anims) a.currentTime = t * 1000; };
    const W = innerWidth;
    const H = innerHeight;
    const step = 1 / 60;
    const look = (el) => {
      const [l, t, r, b] = edgesOf(el);
      let o = 1;
      for (let e = el; e && e !== document.body && o > 0.01; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity);
      return { l, t, r, b, o };
    };
    const side = (x) => Math.max(-0.6, Math.min(0.6, (x / W - 0.5) * 1.2));
    const share = (box) => Math.max(0, Math.min(W, box.r) - Math.max(0, box.l)) * Math.max(0, Math.min(H, box.b) - Math.max(0, box.t)) / (W * H);

    // one element's movement through a run of boxes, or null if it only fades or barely moves
    const movement = (boxes, from, time) => {
      const speed = [];
      for (let i = 1; i < boxes.length; i++) {
        const a = boxes[i - 1];
        const b = boxes[i];
        const d = Math.max(Math.hypot(b.l - a.l, b.t - a.t), Math.hypot(b.r - a.r, b.b - a.b));
        speed.push(d / W * Math.min(a.o, b.o)); // what can't be seen moving makes no sound
      }
      const top = Math.max(0, ...speed);
      if (top < 0.004) return null;
      const p = speed.indexOf(top);
      let a = p;
      let b = p;
      while (a > 0 && speed[a - 1] > top * 0.12) a--;
      while (b < speed.length - 1 && speed[b + 1] > top * 0.12) b++;
      // where it is: the edge that moves, for a wipe; the middle, for a thing that moves whole
      const where = (i) => {
        const x = boxes[i];
        const y = boxes[i + 1];
        const dl = Math.abs(y.l - x.l);
        const dr = Math.abs(y.r - x.r);
        return side(dl + dr > 1 ? (x.l * dl + x.r * dr) / (dl + dr) : (x.l + x.r) / 2);
      };
      const seconds = (i) => from + (i + 0.5) * step - time;
      const size = Math.max(share(boxes[p]), share(boxes[p + 1]));
      const [first, last] = [where(a), where(b)];
      return {
        weight: top * Math.sqrt(Math.max(0.01, size)),
        pan: Math.abs(first - last) > 0.1 ? [first, last] : last,
        move: { peak: seconds(p), up: Math.max(0.03, seconds(p) - seconds(a)), down: Math.max(0.05, seconds(b) - seconds(p)), size: Math.min(1, size) },
      };
    };

    return list.map(({ sound, time, el, dur }) => {
      const own = document.querySelector(`[data-sfx-index="${el}"]`);
      if (!moves.includes(sound)) {
        at(Math.min(end - 0.02, time + 0.15));
        const box = look(own);
        return { pan: box.r > box.l ? side((box.l + box.r) / 2) : 0, move: null };
      }
      const from = Math.max(0, time - 0.2);
      const to = Math.min(end, time + Math.max(1, (dur || 0) + 0.3));
      const wide = own.matches('.scene, .bg, .field') || own.getBoundingClientRect().width > W * 0.98;
      const others = !wide ? [] : [...new Set(runs.filter((r) => r.to > time - 0.05 && r.from < time + 0.5 && r.to - r.from < 2.5).map((r) => r.el))]
        .filter((e) => e !== own && e.getBoundingClientRect().width > W * 0.5);
      const watched = [own, ...others];
      const boxes = watched.map(() => []);
      for (let t = from; t <= to; t += step) {
        at(t);
        watched.forEach((e, i) => boxes[i].push(look(e)));
      }
      const best = boxes.map((b) => movement(b, from, time)).filter(Boolean).sort((a, b) => b.weight - a.weight)[0];
      return best ? { pan: best.pan, move: best.move } : { pan: 0, move: null };
    });
  }, { list: cues.map(({ sound, time, el, dur }) => ({ sound, time, el, dur })), moves: MOVES, end: duration, edges: edgesOf.toString() });
  cues.forEach((c, i) => Object.assign(c, found[i]));
}

// Encodes a mix as AAC, with the finished picture when there is one. mixAt(ceiling) makes the mix
// with its peaks under a ceiling in dB. Returns its measured level.
function muxSoundtrack(videoOnly, mixAt, tmp, out) {
  const wav = path.join(tmp, 'mix.wav');
  // with no video, writes an audio-only file (an .m4a preview)
  const inputs = videoOnly ? ['-i', videoOnly, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy'] : ['-i', wav, '-vn'];
  const result = finish(out, tmp, (file) => {
    let got;
    for (const ceiling of CEILINGS) {
      fs.writeFileSync(wav, desk.wav(mixAt(ceiling)));
      ffmpeg([...inputs, ...AAC, '-ar', String(SAMPLE_RATE), '-shortest', '-movflags', '+faststart', file]);
      got = measureAudio(file);
      if (got.truePeak <= MAX_TRUE_PEAK) break;
    }
    return got;
  });
  if (!(result.truePeak <= MAX_TRUE_PEAK)) {
    console.warn(`Warning: the audio's true peak is ${result.truePeak} dBTP, above ${MAX_TRUE_PEAK}; a platform re-encode may clip it slightly.`);
  }
  return result;
}

function muxSilence(videoOnly, tmp, out) {
  // some uploaders reject a file with no audio stream at all, so --silent still gets one
  finish(out, tmp, (file) => ffmpeg(['-i', videoOnly, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart', file]));
}

// Builds the page's soundtrack (its own music or a licensed track, the sound effects, and any
// voice), mixes it, and muxes it into `out`, or writes it alone when there's no video. With
// `stems`, each part is also written next to `out` as a WAV, at the level it has in the mix.
// What an editing program needs to pick the video up: an EDL that cuts the finished file into its shots
// (a list of edits every editor has read since tape), and the page's and the music's moments as JSON.
async function writeHandoff(page, settings, duration, plan, out, fps) {
  const shots = (await shotsOf(page)).filter((s) => s.time < duration);
  // two that start on the same frame are one shot, and shots fill the video
  const frame = (t) => Math.round(t * fps);
  const cuts = shots.filter((s, i) => !i || frame(s.time) > frame(shots[i - 1].time)).map((s) => ({ ...s, from: frame(s.time) }));
  if (cuts.length) cuts[0].from = 0; else cuts.push({ from: 0, name: '' });
  cuts.forEach((c, i) => { c.to = i + 1 < cuts.length ? cuts[i + 1].from : frame(duration); });
  const code = (f) => [Math.floor(f / fps / 3600), Math.floor(f / fps / 60) % 60, Math.floor(f / fps) % 60, f % fps].map((x) => String(x).padStart(2, '0')).join(':');
  const base = out.replace(/\.[^./]+$/, '');
  const edl = [`TITLE: ${path.basename(base)}`, 'FCM: NON-DROP FRAME', ''];
  cuts.forEach((c, i) => {
    const [a, b] = [code(c.from), code(c.to)];
    edl.push(`${String(i + 1).padStart(3, '0')}  AX       V     C        ${a} ${b} ${a} ${b}`, `* FROM CLIP NAME: ${path.basename(out)}`, ...(c.name ? [`* COMMENT: ${c.name}`] : []), '');
  });
  fs.writeFileSync(`${base}.edl`, edl.join('\n'));
  const at = (t) => Math.round(t * 1000) / 1000;
  fs.writeFileSync(`${base}-timeline.json`, JSON.stringify({
    file: path.basename(out), fps, duration,
    shots: cuts.map((c) => ({ start: at(c.from / fps), end: at(c.to / fps), name: c.name })),
    effects: settings.cues.filter((c) => c.time < duration).sort((a, b) => a.time - b.time).map((c) => ({ time: at(c.time), sound: c.sound, ...(c.keys ? { keys: c.keys } : {}) })),
    accents: (settings.hits || []).map((h) => ({ time: at(h.time), strength: h.strength })),
    music: settings.music === 'none' ? null : { style: settings.music, bpm: plan?.bpm || settings.bpm, drop: settings.drop, end: plan?.end, breaks: settings.breaks, stops: settings.hush, bars: plan?.sections, notes: plan?.notes },
  }, null, 1));
  return [`${base}.edl`, `${base}-timeline.json`];
}

function writeSoundtrack(settings, duration, tmp, videoOnly, out, { stems = false, part = null } = {}) {
  const licensed = settings.musicFile ? licensedTrack(settings.musicFile, settings.musicStart, duration, settings.musicAt) : null;
  const voices = settings.voiceClips || [];
  if (licensed) desk.levelTo(hushed(thinned(licensed.bus, settings.breaks), settings.hush), -18);
  const voice = voices.length ? voiceTrack(voices, duration) : null;
  const built = buildSoundtrack(settings.cues, { ...settings, music: licensed ? 'none' : settings.music, under: licensed?.bus, said: voice?.end, duration });
  for (const p of [...built.notes, ...(licensed?.problems || []), ...(voice?.problems || [])]) console.warn(`Warning: ${p}`);
  if (built.silent && !licensed && !voice) {
    if (videoOnly) muxSilence(videoOnly, tmp, out);
    else finish(out, tmp, (file) => ffmpeg(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', String(duration), '-c:a', 'aac', file]));
    return { audio: 'silent track' };
  }
  const music = licensed ? licensed.bus : built.music;
  const tone = music && !licensed && kitReady() ? desk.roomTone(Math.floor(duration * SAMPLE_RATE)) : null;
  const mix = desk.mixdown({ music, effects: built.effects, voice: voice?.bus, tone, last: built.plan?.end, loud: TARGET_LUFS });
  // a part is cut out of the finished mix, so it sounds as it does in the whole video
  const [a, b] = (part || [0, duration]).map((t) => Math.round(t * SAMPLE_RATE));
  const cut = (bus) => (part ? { ...bus, L: bus.L.subarray(a, b), R: bus.R.subarray(a, b) } : bus);
  const level = muxSoundtrack(videoOnly, (ceiling) => cut(mix.master(ceiling)), tmp, out);
  const files = [];
  if (stems) {
    for (const [name, bus] of Object.entries(mix.stems)) {
      if (name === 'tone') continue;
      const file = `${out.replace(/\.[^./]+$/, '')}-${name}.wav`;
      const loud = 10 ** (mix.gain / 20);
      for (const x of [bus.L, bus.R]) for (let i = 0; i < x.length; i++) x[i] *= loud;
      fs.writeFileSync(file, desk.wav(cut(bus), 24));
      files.push(file);
    }
  }
  const counts = {};
  const [from, to] = part || [0, duration];
  for (const c of settings.cues.filter((c) => c.time >= from && c.time < to)) counts[c.sound] = (counts[c.sound] || 0) + 1;
  const summary = Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ');
  const plays = licensed ? `licensed track ${path.basename(settings.musicFile)} + `
    : settings.music === 'none' ? '' : `${settings.music} music${built.plan ? ` at ${built.plan.bpm} bpm` : ''} + `;
  const spoken = voices.length ? `, voiceover (${voices.length} clip${voices.length === 1 ? '' : 's'})` : '';
  return { audio: `soundtrack (${plays}${summary || 'no sound effects'}${spoken}; ${level.lufs} LUFS, ${level.truePeak} dBTP)`, plan: built.plan, stems: files };
}

// --sample: a short preview of a style and hook, with no page involved.
function sample(args) {
  const out = args.positional[0];
  if (!out) fail('Usage: node render.js --sample <style> <out.m4a> [--motif "..."] [--key C] [--mode major] [--bpm 118] [--energy 3]');
  requireFfmpeg();
  const settings = {
    cues: [], music: args.sample, motif: args.motif, key: args.key, mode: args.mode,
    bpm: args.bpm ? Number(args.bpm) : undefined, energy: args.energy ? Number(args.energy) : undefined,
    drop: 2, breaks: '', hush: '',
  };
  for (const p of checkMusic(settings)) console.warn(`Warning: ${p}`);
  const duration = Number(args.duration || 12);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'render-'));
  const { audio } = writeSoundtrack(settings, duration, tmp, null, out);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`Wrote ${out}: ${duration}s ${audio}`);
}

// Renders frames [from, to) at `fps` into one H.264 file. The frames are split across `workers`
// browsers, each rendering a contiguous run into its own segment, and the segments are joined
// without re-encoding. `open(browser)` returns a page ready to seek, set up the same way in
// every worker; `onFrame(page, t)` runs before each capture (the layout lint uses it). `scale`
// below 1 captures smaller frames, for drafts. `blur` opens a shutter on the fast frames
// (shutter.js). Returns the size it encoded, which is always even, and how many frames it blurred.
/**
 * The color grade is a CSS filter, which the browser works out again for every frame it draws, and
 * on a photo that fills the frame that's half the time a render takes. A photo's colors don't
 * change as it moves, so the same filter is run once and the photo is drawn with it already in.
 */
async function bakeGrade(page) {
  await page.evaluate(async () => {
    const baked = new Map();
    const bake = async (img, filter) => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.filter = filter;
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      return blob && URL.createObjectURL(blob);
    };
    for (const img of document.querySelectorAll('img.bg-media:not([data-frames])')) {
      const { filter } = getComputedStyle(img);
      if (!img.naturalWidth || !/^((saturate|contrast|brightness|grayscale|sepia|hue-rotate)\([^()]*\)\s*)+$/.test(filter)) continue;
      if (img.getAnimations().some((a) => a.effect.getKeyframes().some((k) => 'filter' in k))) continue;
      try {
        const key = `${img.currentSrc}|${filter}`;
        if (!baked.has(key)) baked.set(key, await bake(img, filter));
        if (!baked.get(key)) continue;
        img.src = baked.get(key);
        await img.decode();
        img.style.filter = 'none';
      } catch { /* a photo the canvas can't read back keeps its filter */ }
    }
  });
}

async function renderFrames({ chromium, open, from = 0, to, fps, workers = 1, file, crf = 18, preset = 'slow', tune,
  scale = 1, width = WIDTH, height = HEIGHT, onFrame, blur = false }) {
  // libx264 (yuv420p) refuses an odd width or height, so a frame that scales to one (a draft of a
  // 1080x1350 page is 540x675) is captured at the even size just below it, dropping its last row
  // or column, and the screenshot's clip is cut to match so each PNG is exactly that size
  const even = (n) => 2 * Math.floor(n / 2);
  const outWidth = even(width * scale);
  const outHeight = even(height * scale);
  const total = to - from;
  const count = Math.max(1, Math.min(workers, Math.ceil(total / fps)));
  const per = Math.ceil(total / count);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'render-frames-'));
  let done = 0;
  let blurred = 0;
  const started = Date.now();
  const progress = () => {
    done++;
    if (done % fps === 0 || done === total) {
      const rate = done / Math.max(0.001, (Date.now() - started) / 1000);
      process.stderr.write(`\rframe ${done}/${total} (${rate.toFixed(1)} fps, ~${Math.round((total - done) / rate)}s left)   `);
    }
  };
  const clip = scale === 1 && outWidth === width && outHeight === height ? undefined
    : { x: 0, y: 0, width: outWidth / scale, height: outHeight / scale, scale };
  const segment = async (first, last, out) => {
    const browser = await launchBrowser(chromium);
    try {
      const page = await open(browser);
      await bakeGrade(page);
      const cdp = await page.context().newCDPSession(page);
      const output = ['-vf', TO_VIDEO, '-c:v', 'libx264', '-preset', preset, '-crf', String(crf), ...(tune ? ['-tune', tune] : []),
        '-profile:v', 'high', ...VIDEO_LABELS, '-r', String(fps), out];
      const film = new Film({ width: outWidth, height: outHeight, fps, output });
      for (let i = first; i < last; i++) {
        const t = i / fps;
        const times = blur ? await exposures(page, t, fps) : [t];
        if (times.length > 1) blurred++;
        for (const s of times) {
          await seek(page, s);
          if (onFrame && s === times[0]) await onFrame(page, t);
          const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, ...(clip ? { clip } : {}) });
          await film.add(Buffer.from(data, 'base64'), times.length);
        }
        progress();
      }
      await film.close();
    } finally {
      await browser.close();
    }
  };
  const segments = [];
  const jobs = [];
  for (let w = 0; w < count; w++) {
    const first = from + w * per;
    const last = Math.min(to, first + per);
    if (first >= last) break;
    const out = path.join(tmp, `seg${w}.mp4`);
    segments.push(out);
    jobs.push(segment(first, last, out));
  }
  await Promise.all(jobs);
  process.stderr.write('\n');
  const list = path.join(tmp, 'segments.txt');
  fs.writeFileSync(list, segments.map((f) => `file '${f}'`).join('\n'));
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', file]);
  fs.rmSync(tmp, { recursive: true, force: true });
  return { seconds: (Date.now() - started) / 1000, workers: segments.length, width: outWidth, height: outHeight, blurred };
}

// Workers by default: one per core but one, up to four (each is a whole browser).
const defaultWorkers = () => Math.max(1, Math.min(4, os.cpus().length - 1));

// Hook variants: elements with data-variant="a" (or "a b") appear only in those variants.
// Removes every other variant's elements, before media, sound cues, and voices are read.
async function variantsOf(page) {
  return page.evaluate(() => [...new Set([...document.querySelectorAll('[data-variant]')]
    .flatMap((el) => el.dataset.variant.split(/[\s,]+/).filter(Boolean)))].sort());
}
async function applyVariant(page, variant) {
  await page.evaluate((v) => {
    for (const el of document.querySelectorAll('[data-variant]')) {
      if (!el.dataset.variant.split(/[\s,]+/).includes(v)) el.remove();
    }
  }, variant);
}

// The profile grids on Instagram and TikTok show a 3:4 crop from the middle of a 9:16 cover
// (1080x1440, from y=240 to y=1680), so the cover's text has to sit inside it.
const GRID_CROP = { top: 240, bottom: 1680 };
async function coverProblems(page, t) {
  const boxes = await page.evaluate(() => {
    const out = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest('.bg, .bg-media, [data-lint="off"], script, style')) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      let o = 1;
      for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden') { o = 0; break; }
        o *= parseFloat(cs.opacity);
      }
      if (o < 0.5) continue;
      const r = el.getBoundingClientRect();
      out.push({ top: r.top, bottom: r.bottom, text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 48) });
    }
    return out;
  });
  if (!boxes.length) return [{ t, kind: 'the cover has no text', text: '', detail: 'pick a moment that shows the hook, or give the hook class "now" and use --cover 0' }];
  if (WIDTH > HEIGHT) return []; // a landscape video's thumbnail shows the whole frame
  return boxes.filter((b) => b.top < GRID_CROP.top || b.bottom > GRID_CROP.bottom)
    .map((b) => ({ t, kind: 'is cut off in the profile grid', text: b.text, detail: `the grid shows y ${GRID_CROP.top}-${GRID_CROP.bottom} of the cover` }));
}

// Writes the cover at `t` seconds to `file`, and returns its problems.
async function writeCover(page, t, file) {
  await seek(page, t);
  await page.screenshot({ path: file });
  return [...await lintLayout(page, t), ...await coverProblems(page, t)];
}

// out.mp4 -> out-b.mp4, for one of several variants
const withVariant = (file, variant, many) => (many && variant ? file.replace(/(\.[^./]+)?$/, (ext) => `-${variant}${ext || ''}`) : file);

// Opens a page and sets it up for seeking: the variant, background clips, sound settings, and
// voice lines with their captions. Every render worker sets its page up the same way.
async function preparePage(browser, pagePath, args, variant) {
  const { page, problems: fontProblems } = await openPage(browser, pagePath);
  if (variant) await applyVariant(page, variant);
  const mediaProblems = await prepareMedia(page);
  const settings = await readPage(page);
  settings.whisper = args.whisper;
  settings.problems.push(...fontProblems, ...mediaProblems, ...checkMusic(settings));
  const voiced = await prepareVoices(page, settings);
  settings.problems.push(...voiced.problems);
  return { page, settings, voiced };
}

// Opens the page (in one variant, if it has them) and does what was asked. Returns an exit code.
async function runPage(browser, pagePath, outPath, args, variant, many) {
  const label = variant ? ` [variant ${variant}]` : '';
  const { page, settings, voiced } = await preparePage(browser, pagePath, args, variant);
  for (const p of settings.problems) console.warn(`Warning${label}: ${p}`);
  const pageDir = path.dirname(path.resolve(pagePath));
  const pageBase = path.basename(pagePath).replace(/\.html?$/, '');
  try {
    if (args.voiceLengths) {
      console.log(settings.voiceClips.length ? describeVoices(settings.voiceClips) : 'No data-voice clips on this page.');
      return 0;
    }
    if (args.stills) {
      const outdir = withVariant(args.outdir || path.join(pageDir, 'stills'), variant, many);
      fs.mkdirSync(outdir, { recursive: true });
      const lint = [];
      for (const t of args.stills.split(',').map(Number)) {
        await seek(page, t);
        lint.push(...await lintLayout(page, t));
        const file = path.join(outdir, `still_${t.toFixed(2)}s.png`);
        await page.screenshot({ path: file });
        console.log(file);
      }
      for (const p of lint) console.warn(`Layout${label}: ${describeLint(p)}`);
      return 0;
    }
    if (args.cover !== undefined && !outPath) {
      const file = withVariant(path.join(args.outdir || pageDir, `${pageBase}-cover.png`), variant, many);
      if (args.outdir) fs.mkdirSync(args.outdir, { recursive: true });
      const problems = await writeCover(page, Number(args.cover), file);
      for (const p of problems) console.warn(`Cover${label}: ${describeLint(p)}`);
      console.log(`${file} (post with --cover-ms ${Math.round(Number(args.cover) * 1000)})`);
      return problems.length ? 1 : 0;
    }

    const duration = Number(args.duration || settings.duration);
    if (!(duration > 0)) fail('Set the length with <body data-duration="24"> on the page, or pass --duration.');
    for (const p of checkMix(settings, duration)) console.warn(`Warning${label}: ${p}`);
    if (args.check) {
      const lint = [...await lintTimeline(page, duration), ...await visualProblems(page, duration), ...beatNotes(settings, duration)];
      for (const p of lint) console.warn(`${lintLabel(p)}${label}: ${describeLint(p)}`);
      const failing = lint.filter((p) => !p.advice);
      console.log(failing.length ? `${failing.length} layout problem(s) in ${pagePath}${label}` : `No layout problems in ${pagePath}${label}`);
      return failing.length || settings.problems.length ? 1 : 0;
    }
    if (args.slides) {
      const outdir = withVariant(args.outdir || path.join(pageDir, 'slides'), variant, many);
      fs.mkdirSync(outdir, { recursive: true });
      const lint = [];
      const times = await slideTimes(page, duration);
      for (let i = 0; i < times.length; i++) {
        await seek(page, times[i]);
        lint.push(...await lintLayout(page, times[i]));
        const file = path.join(outdir, `slide_${String(i + 1).padStart(2, '0')}.png`);
        await page.screenshot({ path: file });
        console.log(file);
      }
      for (const p of lint) console.warn(`Layout${label}: ${describeLint(p)}`);
      return 0;
    }
    const part = args.part ? String(args.part).split('-').map(Number) : null;
    if (part && !(part.length === 2 && part[0] >= 0 && part[1] > part[0] && part[1] <= duration + 1e-6)) fail(`--part takes a stretch of the video in seconds, like --part 3-6.5 (this one is ${duration}s long).`);
    if (part && args.handoff) fail('--handoff is for the whole video; leave --part out.');
    const long = part ? Math.round((part[1] - part[0]) * 1000) / 1000 : duration;
    const out = withVariant(outPath, variant, many);
    if (args.audioOnly) {
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'render-'));
      await trackCues(page, settings, duration);
      const { audio, stems = [], plan } = writeSoundtrack(settings, duration, tmp, null, out, { stems: args.stems, part });
      if (args.handoff) stems.push(...await writeHandoff(page, settings, duration, plan, out, 30));
      fs.rmSync(tmp, { recursive: true, force: true });
      console.log(`Wrote ${out}: ${long}s ${audio}`);
      for (const f of stems) console.log(`Wrote ${f}`);
      return 0;
    }
    // a draft is half size at 15fps, quick to make and enough to check timing and sync
    const fps = Number(args.fps || (args.draft ? 15 : 30));
    const [first, last] = (part || [0, duration]).map((t) => Math.round(t * fps));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'render-'));
    const videoOnly = path.join(tmp, 'video.mp4');
    const lintSeen = new Map();
    let lintEvery = 0;
    const timing = await renderFrames({
      chromium: args.chromium,
      open: async (b) => (await preparePage(b, pagePath, args, variant)).page,
      from: first, to: last, fps, file: videoOnly,
      workers: Number(args.workers || defaultWorkers()),
      blur: settings.blur && !args.noBlur && !args.draft,
      ...(args.draft ? { scale: 0.5, preset: 'ultrafast', crf: 26 } : {}),
      onFrame: async (p, t) => {
        if (lintEvery++ % 8) return;
        for (const x of await lintLayout(p, t)) if (!lintSeen.has(`${x.kind}|${x.text}`)) lintSeen.set(`${x.kind}|${x.text}`, x);
      },
    });
    let coverFile = '';
    let coverIssues = [];
    if (args.cover !== undefined) {
      coverFile = out.replace(/\.[^./]+$/, '') + '-cover.png';
      coverIssues = await writeCover(page, Number(args.cover), coverFile);
    }

    let audio = 'silent track';
    let stems = [];
    let plan = null;
    if (args.silent) muxSilence(videoOnly, tmp, out);
    else {
      await trackCues(page, settings, duration);
      ({ audio, plan, stems = [] } = writeSoundtrack(settings, duration, tmp, videoOnly, out, { stems: args.stems, part }));
    }
    if (args.handoff) stems.push(...await writeHandoff(page, settings, duration, plan, out, fps));
    fs.rmSync(tmp, { recursive: true, force: true });
    for (const p of lintSeen.values()) console.warn(`Layout${label}: ${describeLint(p)}`);
    const size = `${timing.width}x${timing.height}${args.draft ? ' draft' : ''}`;
    const smear = timing.blurred ? `, motion blur on ${timing.blurred} fast frame${timing.blurred === 1 ? '' : 's'}` : '';
    console.log(`Wrote ${out}: ${size}, ${long}s at ${fps}fps${smear}, ${audio} (rendered in ${Math.round(timing.seconds)}s on ${timing.workers} worker${timing.workers === 1 ? '' : 's'})`);
    for (const f of stems) console.log(`Wrote ${f}`);
    if (voiced.cues.length) {
      // the captions as a track for the platforms' own caption upload (YouTube takes .srt)
      const srt = out.replace(/\.[^./]+$/, '') + '.srt';
      const [a, b] = part || [0, duration];
      const shown = voiced.cues.filter((c) => c.start >= a && c.start < b).map((c) => ({ ...c, start: c.start - a, end: Math.min(c.end, b) - a }));
      fs.writeFileSync(srt, captions.toSrt(shown));
      console.log(`Wrote ${srt}: ${shown.length} caption cues`);
    }
    if (coverFile) {
      for (const p of coverIssues) console.warn(`Cover${label}: ${describeLint(p)}`);
      console.log(`Wrote ${coverFile} (post with --cover-ms ${Math.round(Number(args.cover) * 1000)})`);
    }
    return 0;
  } finally {
    await page.close();
  }
}

// --batch: renders every page given, each to <page>.mp4 (in --outdir, or next to the page), every
// hook variant of a page with variants, one after another. For a week of queued videos.
async function batch(args) {
  const pages = args.positional;
  if (!pages.length) fail('Usage: node render.js --batch <page.html> [<page.html> ...] [--outdir dir] [--cover 0] [--draft]');
  for (const p of pages) if (!fs.existsSync(p)) fail(`No page found at ${p}`);
  requireFfmpeg();
  const { chromium } = loadPlaywright();
  args.chromium = chromium;
  const browser = await launchBrowser(chromium);
  const results = [];
  for (const pagePath of pages) {
    const out = path.join(args.outdir || path.dirname(path.resolve(pagePath)), `${path.basename(pagePath).replace(/\.html?$/, '')}.mp4`);
    if (args.outdir) fs.mkdirSync(args.outdir, { recursive: true });
    const probe = await openPage(browser, pagePath);
    const found = await variantsOf(probe.page);
    await probe.page.close();
    const odd = rendersVideo(args) ? oddFrameProblem(pagePath) : '';
    if (odd) {
      console.error(`\n== ${pagePath}\n${odd}`);
      results.push({ page: pagePath, variant: null, out, ok: false });
      continue;
    }
    for (const v of found.length ? found : [null]) {
      console.log(`\n== ${pagePath}${v ? ` [variant ${v}]` : ''}`);
      let code;
      try {
        code = await runPage(browser, pagePath, out, args, v, found.length > 1);
      } catch (e) {
        console.error(e.message || e);
        code = 1;
      }
      results.push({ page: pagePath, variant: v, out: withVariant(out, v, found.length > 1), ok: code === 0 });
    }
  }
  await browser.close();
  console.log(`\nRendered ${results.filter((r) => r.ok).length} of ${results.length}:`);
  for (const r of results) console.log(`  ${r.ok ? 'ok    ' : 'FAILED'} ${r.out}`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.sample) return sample(args);
  if (args.batch) return batch(args);
  const [pagePath, outPath] = args.positional;
  if (args.help || !pagePath || (!outPath && !args.stills && !args.check && !args.slides && !args.voiceLengths && args.cover === undefined)) {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^[\s\S]*?\/\*/, '').replace(/^ \* ?/gm, ''));
    process.exit(args.help ? 0 : 2);
  }
  if (!fs.existsSync(pagePath)) fail(`No page found at ${pagePath}`);
  if (args.cover !== undefined && !(Number(args.cover) >= 0)) fail('--cover takes the time of the cover frame in seconds, e.g. --cover 0');
  if (outPath && !args.stills && !args.check && !args.slides && !args.voiceLengths) {
    requireFfmpeg();
    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true }); // now, not after ten minutes of frames
  }

  const { chromium } = loadPlaywright();
  args.chromium = chromium;
  const browser = await launchBrowser(chromium);
  const probe = await openPage(browser, pagePath);
  const found = await variantsOf(probe.page);
  await probe.page.close();
  const asked = String(args.variants || args.variant || '').split(',').map((v) => v.trim()).filter(Boolean);
  for (const v of asked) {
    if (!found.includes(v)) fail(found.length ? `No variant "${v}" on this page (it has ${found.join(', ')}).` : `This page has no data-variant elements, so there's no variant "${v}".`);
  }
  let variants = asked.length ? asked : found;
  const rendering = outPath && !args.stills && !args.check && !args.slides && !args.voiceLengths;
  const odd = outPath && rendersVideo(args) ? oddFrameProblem(pagePath) : '';
  if (odd) fail(odd);
  if (rendering && found.length && !asked.length) {
    fail(`This page has hook variants (${found.join(', ')}). Render one with --variant ${found[0]}, or all with --variants ${found.join(',')}.`);
  }
  if (!variants.length) variants = [null];
  let code = 0;
  for (const v of variants) code = Math.max(code, await runPage(browser, pagePath, outPath, args, v, variants.length > 1));
  await browser.close();
  process.exit(code);
}

if (require.main === module) {
  main().catch((e) => {
    // a voice line with nothing in it is the user's to fix, like fail(): the message says how, with no stack
    if (e.code === 'SILENT_VOICE') fail(e.message);
    console.error(e);
    process.exit(1);
  });
}

module.exports = {
  WIDTH, HEIGHT, meanLuma, loadPlaywright, launchBrowser, openPage, prepareMedia, readPage, checkMusic, checkMix, trackCues, seek,
  lintLayout, lintTimeline, visualProblems, contrastProblems, motionProblems, beatNotes, describeLint, lintLabel, slideTimes, textSnapshot, retentionProblems, writeSoundtrack, measureAudio, muxSoundtrack,
  prepareVoice, prepareVoiceFiles, prepareVoices, describeVoices, probeDuration, variantsOf, applyVariant, coverProblems,
  renderFrames, preparePage, defaultWorkers, clipTime,
};
