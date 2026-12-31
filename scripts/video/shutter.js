'use strict';
/*
 * Motion blur, the way a camera makes it: the shutter stays open for half of each frame, and
 * whatever moves in that time smears along its path. Animation without it looks like slides being
 * dragged about, and it's the first thing an editor switches on.
 *
 * render.js asks how far the fastest thing on the page moves while the shutter is open. Most
 * frames hold still, or nearly, and are captured once, exactly as before. The fast ones are
 * captured several times through the half frame and averaged. The averaging is done on light, not
 * on pixel values, so a white word crossing black smears as a bright streak and not a grey one.
 *
 * A cut inside the half frame isn't blurred across: the exposure keeps to the side of the cut that
 * most of it falls on, so no frame ever shows two shots at once.
 */
const { spawn } = require('child_process');
const { everyFrame } = require('./footage');

const OPEN = 0.5; // how much of the frame the shutter is open: 0.5 is film's 180 degrees
const STILL = 4; // pixels: a slower drift than this stays sharp, as it would to the eye
const MOST = 40; // exposures in one frame
const MOST_DRAWN = 9; // the same, when each one is a 3D scene drawn over again

// How many exposures a movement of `far` pixels takes to read as a smear and not as ghosts: about
// three pixels apart while the eye can still follow it, wider as it gets too fast to.
const count = (far) => Math.max(2, Math.min(MOST, Math.ceil(far / (2.5 + far * 0.02))));

/**
 * Runs in the page: where an element's visible edges are, as [left, top, right, bottom]. A wipe or
 * an iris is an element that stays put while its clip-path opens, so the clip counts as its edges.
 * Uses nothing from outside itself.
 */
function edgesOf(e) {
  const r = e.getBoundingClientRect();
  const box = [r.left, r.top, r.right, r.bottom];
  const clip = getComputedStyle(e).clipPath;
  if (!clip || clip === 'none') return box;
  const long = (v, of) => (/%$/.test(v) ? (parseFloat(v) / 100) * of : parseFloat(v) || 0);
  const inset = /^inset\(([^)]*?)(?: round .*)?\)/.exec(clip);
  if (inset) {
    const [t, right = t, b = t, l = right] = inset[1].trim().split(/\s+/);
    return [r.left + long(l, r.width), r.top + long(t, r.height), r.right - long(right, r.width), r.bottom - long(b, r.height)];
  }
  const circle = /^circle\((\S+) at (\S+) (\S+)\)/.exec(clip);
  if (circle) {
    const radius = long(circle[1], Math.hypot(r.width, r.height) / Math.SQRT2);
    const x = r.left + long(circle[2], r.width);
    const y = r.top + long(circle[3], r.height);
    return [x - radius, y - radius, x + radius, y + radius];
  }
  return box;
}

/**
 * When to expose the frame at `t`: [t] for a still one, several times for a fast one. The page is
 * left somewhere in the middle, so seek it afterwards.
 */
async function exposures(page, t, fps) {
  const open = OPEN / fps;
  const far = await page.evaluate(({ t, open, edges }) => {
    const edgesOf = (0, eval)(`(${edges})`);
    const anims = window.everyAnimation();
    const els = [...new Set(anims.map((a) => a.effect && a.effect.target).filter(Boolean))];
    const look = (s) => {
      for (const a of anims) a.currentTime = s * 1000;
      return els.map((e) => {
        if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
        const [l, t, r, b] = edgesOf(e);
        return r > 0 && l < innerWidth && b > 0 && t < innerHeight && r > l && b > t ? [l, t, r, b] : null;
      });
    };
    const before = look(t);
    const after = look(t + open);
    let far = 0;
    for (let i = 0; i < els.length; i++) {
      const a = before[i];
      const b = after[i];
      if (a && b) far = Math.max(far, Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(b[2] - a[2], b[3] - a[3]));
    }
    return far;
  }, { t, open, edges: edgesOf.toString() });
  // a page that draws itself (window.renderFrame) says how far its own picture moves
  const drawn = await page.evaluate(({ t, open }) => (typeof window.frameTravel === 'function' ? window.frameTravel(t, t + open) : 0), { t, open });
  if (Math.max(far, drawn) < STILL) return [t];
  const n = drawn > far ? Math.min(MOST_DRAWN, Math.max(2, Math.ceil(drawn / 7))) : count(far);
  const times = Array.from({ length: n }, (_, i) => t + open * i / n);
  // which of the big things are in view at each exposure; if that changes, there's a cut in here
  const shots = await page.evaluate((times) => {
    const anims = window.everyAnimation();
    const els = [...new Set(anims.map((a) => a.effect && a.effect.target).filter(Boolean))]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width * r.height > 0.2 * innerWidth * innerHeight; });
    return times.map((s) => {
      for (const a of anims) a.currentTime = s * 1000;
      return els.map((e) => (e.checkVisibility({ visibilityProperty: true }) && parseFloat(getComputedStyle(e).opacity) > 0.5 ? '1' : '0')).join('');
    });
  }, times);
  const most = [...new Set(shots)].sort((a, b) => shots.filter((s) => s === b).length - shots.filter((s) => s === a).length)[0];
  return times.filter((_, i) => shots[i] === most);
}

// sRGB values to light and back
const LIGHT = Float32Array.from({ length: 256 }, (_, v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
const FINE = 16384;
const VALUE = Uint8Array.from({ length: FINE + 1 }, (_, i) => { const x = i / FINE; return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); });

/**
 * Takes PNG screenshots and hands finished frames to an encoder. Send each screenshot with
 * add(png, of), where `of` is how many exposures its frame has; `ffmpegArgs` is everything after
 * the input for the encoder, which receives raw RGB. Resolves close() once the file is written.
 */
class Film {
  constructor({ width, height, fps, output }) {
    this.size = width * height * 3;
    this.sum = null;
    this.queue = []; // how many exposures each coming frame has
    this.have = 0;
    this.part = Buffer.allocUnsafe(this.size);
    this.at = 0;
    this.decoder = spawn('ffmpeg', ['-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', '30', '-i', '-',
      ...everyFrame(), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['pipe', 'pipe', 'inherit'] });
    this.encoder = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${width}x${height}`, '-framerate', String(fps), '-i', '-', ...output],
      { stdio: ['pipe', 'inherit', 'inherit'] });
    this.failed = null;
    for (const [name, p] of [['read a frame', this.decoder], ['encode', this.encoder]]) {
      p.on('error', (e) => { this.failed = this.failed || e; });
      p.stdin.on('error', (e) => { this.failed = this.failed || new Error(`ffmpeg couldn't ${name}: ${e.message}`); });
    }
    this.done = Promise.all([this.decoder, this.encoder].map((p) => new Promise((resolve) => p.on('close', resolve))));
    this.drained = (async () => {
      for await (const chunk of this.decoder.stdout) await this.take(chunk);
      this.encoder.stdin.end();
    })();
    this.drained.catch((e) => { this.failed = this.failed || e; });
  }

  async add(png, of) {
    if (this.failed) throw this.failed;
    this.queue.push(of);
    if (!this.decoder.stdin.write(png)) await Promise.race([new Promise((r) => this.decoder.stdin.once('drain', r)), this.done]);
  }

  async take(chunk) {
    for (let i = 0; i < chunk.length;) {
      const n = Math.min(chunk.length - i, this.size - this.at);
      chunk.copy(this.part, this.at, i, i + n);
      this.at += n;
      i += n;
      if (this.at === this.size) {
        this.at = 0;
        await this.expose(this.part);
      }
    }
  }

  async expose(rgb) {
    const of = this.queue[0];
    let frame = null;
    if (of === 1) frame = Buffer.from(rgb);
    else {
      if (!this.sum) this.sum = new Float32Array(this.size);
      const { sum } = this;
      if (this.have === 0) for (let i = 0; i < sum.length; i++) sum[i] = LIGHT[rgb[i]];
      else for (let i = 0; i < sum.length; i++) sum[i] += LIGHT[rgb[i]];
      if (this.have + 1 === of) {
        frame = Buffer.allocUnsafe(this.size);
        const k = FINE / of;
        for (let i = 0; i < sum.length; i++) frame[i] = VALUE[(sum[i] * k + 0.5) | 0];
      }
    }
    this.have++;
    if (this.have === of) { this.queue.splice(0, of); this.have = 0; }
    if (frame && !this.encoder.stdin.write(frame)) await Promise.race([new Promise((r) => this.encoder.stdin.once('drain', r)), this.done]);
  }

  async close() {
    this.decoder.stdin.end();
    await this.drained;
    const codes = await this.done;
    if (this.failed) throw this.failed;
    if (codes.some((c) => c !== 0)) throw new Error('ffmpeg failed while encoding');
  }
}

module.exports = { edgesOf, exposures, Film };
