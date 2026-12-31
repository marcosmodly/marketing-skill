#!/usr/bin/env node
'use strict';
/*
 * Checks what render.js makes, by rendering small pages and measuring the files: the colors on the
 * page are the colors in the video, fast movement is blurred and still frames aren't, a cut stays a
 * cut with no blank frame at it, a page can be looked at out of order, every transition is seen on its
 * cut, every template is on its music's beat and onbeat.py puts a page back on it, the recorded music
 * and effects play and land where the picture does, every style of music thins out on the beat it's
 * told to and ends on its beat or on the brand's end card, the mix keeps its level with a voice, with a
 * licensed track, and with neither, the stems add up, the templates' captions split the way a voiced video's
 * do, the pixel dialog box is never left empty, text a launch film writes out has one cursor, and a render
 * that's told to stop does, with the video that was there before still whole.
 *   node scripts/ci/smoke_render.js [part ...]     # picture, cuts, seen, beat, captions, music, endings, effects, mix, stopped (default: all)
 * The parts don't share anything, so several can run at once.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const VIDEO = path.join(__dirname, '..', 'video');
const { STYLES, buildScore, closing } = require(path.join(VIDEO, 'score'));
const { GENRES, buildSoundtrack, tempoFor } = require(path.join(VIDEO, 'soundtrack'));
const { playFoley, RECORDED, strikes } = require(path.join(VIDEO, 'foley'));
const { tempoOn } = require(path.join(VIDEO, 'brand'));
const EDIT = require(path.join(VIDEO, 'edit'));
const { chunkWords } = require(path.join(VIDEO, 'captions'));
const { index, takes, ready } = require(path.join(VIDEO, 'kit'));
const { probe, colorOf } = require(path.join(VIDEO, 'footage'));
const desk = require(path.join(VIDEO, 'mix'));
const R = require(path.join(VIDEO, 'render'));

let failed = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'ok' : 'FAIL'}: ${name}${ok || detail === undefined ? '' : ` (${detail})`}`);
  if (!ok) failed++;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-render-'));
const at = (name) => path.join(tmp, name);
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', cwd: tmp, maxBuffer: 1 << 28 });
const render = (...args) => run(process.execPath, [path.join(VIDEO, 'render.js'), ...args]);
const page = (name, body, attrs, css = '') => {
  fs.writeFileSync(at(name), `<!doctype html><html><head><style>*{margin:0;box-sizing:border-box}body{width:360px;height:640px;overflow:hidden;background:#111;color:#fff;font:700 40px sans-serif}${css}</style></head><body data-size="360x640" ${attrs}>${body}</body></html>`);
  return name;
};
// one frame as RGB bytes, read the way a player reads HD video
function frame(file, n) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', at(file), '-vf', `select=eq(n\\,${n}),scale=in_color_matrix=bt709:out_range=pc:flags=bicubic+accurate_rnd+full_chroma_int,format=rgb24`, '-frames:v', '1', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 26 });
  return r.stdout;
}
const pixel = (rgb, x, y) => [...rgb.subarray((y * 360 + x) * 3, (y * 360 + x) * 3 + 3)];
const far = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
const level = (file) => {
  const err = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr;
  const summary = err.slice(err.lastIndexOf('Summary:'));
  return { lufs: parseFloat((/I:\s+(-?[\d.]+) LUFS/.exec(summary) || [])[1]), peak: parseFloat((/Peak:\s+(-?[\d.]+) dBFS/.exec(summary) || [])[1]) };
};
// where in [from, to) seconds a bus is loudest
function loudestAt(bus, from, to) {
  let best = 0;
  let where = 0;
  for (let i = Math.floor(from * 48000); i < Math.min(bus.L.length, to * 48000); i++) {
    const v = Math.abs(bus.L[i]) + Math.abs(bus.R[i]);
    if (v > best) { best = v; where = i / 48000; }
  }
  return where;
}

/** The average level between two times, in dB. */
function power(bus, from, to) {
  let sum = 0;
  for (let i = Math.round(from * 48000); i < Math.round(to * 48000); i++) sum += bus.L[i] ** 2 + bus.R[i] ** 2;
  return 10 * Math.log10(sum / ((to - from) * 96000) + 1e-12);
}

const parts = {
  picture() {
    const swatches = ['#ff4d00', '#00b894', '#2d5bff', '#e11d48', '#ffd400', '#7c3aed', '#808080', '#0b0b0f'];
    page('colors.html', swatches.map((c, i) => `<i style="position:absolute;left:${(i % 2) * 180}px;top:${Math.floor(i / 2) * 160}px;width:180px;height:160px;background:${c}"></i>`).join(''), 'data-duration="0.2" data-music="none"');
    const r = render('colors.html', 'colors.mp4', '--silent', '--workers', '1');
    if (r.status !== 0) { check('renders a page', false, r.stderr.trim().split('\n').pop()); return; }
    const rgb = frame('colors.mp4', 2);
    const off = Math.max(...swatches.map((c, i) => far(pixel(rgb, (i % 2) * 180 + 90, Math.floor(i / 2) * 160 + 80), [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)))));
    check('the video has the page\'s colors', off <= 5, `off by up to ${off} of 255`);
    check('and says which color it is', colorOf(at('colors.mp4')).matrix === 'bt709' && /bt709/.test(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=color_space', '-of', 'csv=p=0', 'colors.mp4']).stdout), run('ffprobe', ['-v', 'error', '-show_streams', 'colors.mp4']).stdout.match(/color_\w+=\w+/g));

    // the same colors as footage, filmed two ways
    run('ffmpeg', ['-y', '-v', 'error', '-i', 'colors.mp4', '-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:out_range=pc,format=rgb24', 'swatch.png']);
    for (const [name, size, matrix, labels] of [
      ['labeled HD', '1080:1920', 'bt709', ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709']],
      ['unlabeled HD', '1080:1920', 'bt709', []],
      ['standard-definition', '480:854', 'bt601', []],
    ]) {
      const made = run('ffmpeg', ['-y', '-v', 'error', '-loop', '1', '-framerate', '30', '-t', '0.5', '-i', 'swatch.png', '-vf', `scale=${size}:flags=neighbor:out_color_matrix=${matrix}:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-crf', '8', ...labels, 'filmed.mp4']);
      page('footage.html', '<div class="bg" style="position:absolute;inset:0;--in:0s;--out:9s;--shade:0"><video class="bg-media" style="width:360px;height:640px" src="filmed.mp4"></video></div>', 'data-duration="0.2" data-music="none"');
      const shot = render('footage.html', 'footage.mp4', '--silent', '--workers', '1');
      const shown = frame('footage.mp4', 2);
      const drift = shown.length ? Math.max(...swatches.map((_, i) => far(pixel(shown, (i % 2) * 180 + 90, Math.floor(i / 2) * 160 + 80), pixel(rgb, (i % 2) * 180 + 90, Math.floor(i / 2) * 160 + 80)))) : 255;
      check(`${name} footage keeps its colors`, drift <= 8, `off by up to ${drift} of 255; ${made.stderr}${shot.stderr.split('\n').filter((x) => /Warning/.test(x)).join(' ')}`);
    }

    // a bar crossing fast, then a cut in the middle of its movement
    page('blur.html', '<b class="bar"></b><section></section>', 'data-duration="1" data-music="none"', `
      .bar { position: absolute; top: 200px; left: 0; width: 60px; height: 200px; background: #fff; animation: go .4s linear .2s both; }
      @keyframes go { from { transform: translateX(-60px); } to { transform: translateX(360px); } }
      section { position: absolute; inset: 0; background: #ff4d00; visibility: hidden; animation: on 0s linear .41s forwards; }
      @keyframes on { to { visibility: visible; } }`);
    const b = render('blur.html', 'blur.mp4', '--silent', '--workers', '1');
    render('blur.html', 'sharp.mp4', '--silent', '--workers', '1', '--no-blur');
    const row = (file, n) => { const f = frame(file, n); return Array.from({ length: 360 }, (_, x) => pixel(f, x, 300)[1]); };
    const between = (list) => list.filter((v) => v > 40 && v < 225).length;
    check('fast movement is blurred', between(row('blur.mp4', 9)) >= 20 && between(row('sharp.mp4', 9)) <= 8, `${between(row('blur.mp4', 9))} pixels between black and white with blur, ${between(row('sharp.mp4', 9))} without`);
    check('and the render says so', /motion blur on \d+ fast frame/.test(b.stdout), b.stdout);
    const cut = frame('blur.mp4', 12);
    check('a cut is never blurred into the next shot', [far(pixel(cut, 20, 40), [0x11, 0x11, 0x11]) < 12, far(pixel(cut, 20, 40), [0xff, 0x4d, 0x00]) < 12].filter(Boolean).length === 1, pixel(cut, 20, 40));
    const count = run('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', 'blur.mp4']).stdout.trim();
    check('no frame is lost or added', count === '30' && Math.abs(probe(at('blur.mp4')).duration - 1) < 0.05, count);
  },

  // a launch film's shots switch on and off, and hold nothing once they're over. What looks at a page out of
  // order (the open shutter, the contrast check, the contact sheet) has to find them again
  async cuts() {
    page('shots.html', `
      <section style="--in:0s;--len:.51s;background:#c03020"><b>One</b><i></i></section>
      <section style="--in:.51s;--len:.6s;background:#2050c0"><b style="color:#2a58c4">Two</b><i></i></section>
      ${[0.1, 0.3, 0.5, 0.7].map((t) => `<u style="animation:camGlitch .05s linear ${t}s"></u>`).join('')}`, 'data-duration="1" data-music="none" data-slides="0.3,0.9"', `
      section { position: absolute; inset: 0; visibility: hidden; animation: on var(--len) linear var(--in); }
      b { position: absolute; left: 40px; top: 120px; }
      i { position: absolute; top: 300px; width: 100px; height: 100px; background: #fff; animation: go .5s linear var(--in) both; }
      @keyframes on { from, to { visibility: visible; } }
      @keyframes go { from { transform: translateX(-100px); } to { transform: translateX(360px); } }
      @keyframes camGlitch { from, to { transform: none; } }`);
    for (const fps of [30, 24]) {
      const r = render('shots.html', `shots-${fps}.mp4`, '--silent', '--workers', '1', '--fps', String(fps));
      const looks = Array.from({ length: fps }, (_, n) => pixel(frame(`shots-${fps}.mp4`, n), 340, 20));
      const blank = looks.flatMap((p, n) => (far(p, [0x11, 0x11, 0x11]) < 40 ? [n] : []));
      check(`a cut inside a frame leaves no blank one, at ${fps} frames a second`, r.status === 0 && /motion blur/.test(r.stdout) && !blank.length, `blank: ${blank.join(', ')}; ${r.stdout}${r.stderr}`);
    }
    const browser = await R.launchBrowser(R.loadPlaywright().chromium);
    try {
      const { page: tab } = await R.openPage(browser, at('shots.html'));
      const look = async (t) => { await R.seek(tab, t); return tab.screenshot(); };
      const before = await look(0.2);
      await look(1);
      check('a shot that has ended comes back when the page goes back to it', before.equals(await look(0.2)));
      await R.lintTimeline(tab, 1);
      const found = await R.visualProblems(tab, 1);
      check('words too faint for their shot are caught', found.some((p) => p.label === 'Contrast' && !p.advice && p.text === 'Two'), JSON.stringify(found));
      check('and so are four glitches in a second', found.some((p) => /^4 flashes, glitches/.test(p.kind)), JSON.stringify(found));
    } finally {
      await browser.close();
    }
  },

  // a cut belongs to the beat it's seen on, which is when half the picture has changed (or when a glitch's
  // first strip jumps in, a third of the picture at once): a black shot into a white one, the frame before the
  // cut and the frame after it
  async seen() {
    const template = fs.readFileSync(path.join(VIDEO, 'templates', 'narrated.html'), 'utf8');
    const style = template.slice(template.indexOf('<html'), template.indexOf('</head>'));
    const flat = (color) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="${color}"/></svg>`)}`;
    const browser = await R.launchBrowser(R.loadPlaywright().chromium);
    const off = [];
    try {
      for (const name of Object.keys(EDIT.TRANSITIONS)) {
        const slots = EDIT.slotTimes([{ start: 0, end: 2, transition: 'cut' }, { start: 2, end: 5, transition: name }]);
        const slot = ({ into, out, dur, leave }, cls, color) => `<div class="bg ${cls} ${leave ? leave.cls : ''}" style="--in:${into}s; ${out === null ? '' : `--out:${out}s; `}${leave ? `--go:${leave.go}s; ` : ''}--dur:${dur}s; --kb:none; --shade:0; --grade:none"><img class="bg-media" src="${flat(color)}" alt=""></div>`;
        fs.writeFileSync(at(`seen-${name}.html`), `<!doctype html>${style}<style>.bg::before, .bg::after { display: none !important; }</style></head><body data-duration="5" data-music="none"><div class="cam">${slot(slots[0], 'now', '#000')}${slot(slots[1], EDIT.transitionClass(name), '#fff')}</div></body></html>`);
        const { page: tab } = await R.openPage(browser, at(`seen-${name}.html`));
        const light = async (time) => {
          await R.seek(tab, time);
          return spawnSync('ffmpeg', ['-v', 'error', '-i', '-', '-vf', 'scale=1:1:flags=area,format=gray', '-f', 'rawvideo', '-'], { input: await tab.screenshot() }).stdout[0] / 255;
        };
        const [before, after] = [await light(2 - 1 / 30), await light(2 + 1 / 30)];
        const [least, most] = name === 'glitch' ? [0.02, 0.25] : [0.5, 0.5];
        if (!(before < least && after > most)) off.push(`${name}: ${Math.round(before * 100)}% changed a frame before its cut, ${Math.round(after * 100)}% a frame after`);
        await tab.close();
      }
    } finally {
      await browser.close();
    }
    check(`each of the ${Object.keys(EDIT.TRANSITIONS).length} transitions is seen on its cut, to the frame`, !off.length, off.join('; '));
  },

  // the templates are cut to their own music, a page changed by hand is told when it isn't, and onbeat.py puts it back
  async beat() {
    const templates = fs.readdirSync(path.join(VIDEO, 'templates')).filter((f) => f.endsWith('.html')).sort();
    const onbeat = (...args) => run('python3', [path.join(VIDEO, 'onbeat.py'), ...args]);
    const said = (r) => `${r.stdout}${r.stderr}`.trim();
    const browser = await R.launchBrowser(R.loadPlaywright().chromium);
    const read = async (file) => {
      const { page: tab, settings } = await R.preparePage(browser, file, {}, null);
      await tab.close();
      const duration = settings.duration;
      const bpm = tempoFor(settings.cues, { ...settings, duration });
      const miss = (t, part) => { const n = ((t - settings.drop) / (60 / bpm)) * part; return (Math.abs(n - Math.round(n)) / part) * (60 / bpm) * 1000; };
      return { settings, duration, bpm, miss, notes: R.beatNotes(settings, duration).map((n) => `${n.kind} (${n.detail})`) };
    };
    try {
      const wrong = { cuts: [], sounds: [], tempo: [], notes: [], moved: [] };
      let cuts = 0;
      const queue = [...templates];
      await Promise.all([1, 2, 3].map(async () => {
        for (let name = queue.shift(); name; name = queue.shift()) {
          const { settings, duration, bpm, miss, notes } = await read(path.join(VIDEO, 'templates', name));
          cuts += settings.cuts.length;
          for (const t of settings.cuts) if (miss(t, 1) > 10) wrong.cuts.push(`${name} ${t}s by ${Math.round(miss(t, 1))} ms`);
          // (in a drawn world a sound is on the movement that makes it, wherever that falls)
          for (const c of settings.cues) if (strikes(c.sound) && c.time > 0.2 && c.time < duration && miss(c.time, 4) > 30) wrong.sounds.push(`${name} ${c.sound} at ${c.time.toFixed(2)}s by ${Math.round(miss(c.time, 4))} ms`);
          const html = fs.readFileSync(path.join(VIDEO, 'templates', name), 'utf8');
          const guess = settings.bpm || (GENRES[settings.music].recorded ? tempoOn(html, { style: settings.music, duration, drop: settings.drop }) : GENRES[settings.music].bpm);
          if (guess !== bpm) wrong.tempo.push(`${name}: ${guess}, and the music plays at ${bpm}`);
          if (notes.length) wrong.notes.push(`${name}: ${notes.join('; ')}`);
          fs.writeFileSync(at(name), html);
          const r = onbeat(name);
          if (r.status !== 0 || fs.readFileSync(at(name), 'utf8') !== html) wrong.moved.push(`${name}: ${said(r)}`);
        }
      }));
      check(`all ${cuts} cuts in the ${templates.length} templates are on the beat of their music`, cuts > 60 && !wrong.cuts.length, wrong.cuts.join(', '));
      check('and every sound that strikes is on the beat, or a half or a quarter of one', !wrong.sounds.length, wrong.sounds.join(', '));
      check('brand.js reads the tempo the music picks out of the page', !wrong.tempo.length, wrong.tempo.join(', '));
      check('the check has nothing to say about them, and onbeat.py leaves them as they are', !wrong.notes.length && !wrong.moved.length, [...wrong.notes, ...wrong.moved].join('; '));

      // a template with its second half moved, and one at a tempo of the page's own
      const promo = fs.readFileSync(path.join(VIDEO, 'templates', 'promo.html'), 'utf8');
      const start = promo.indexOf('<body', promo.indexOf('</head>'));
      const changed = (name, edit) => fs.writeFileSync(at(name), promo.slice(0, start) + edit(promo.slice(start)));
      const card = '<i class="cue" hidden style="--in:9.1s; --zap:10.4s" data-accent="soft hard:zap"></i><div class="endcard" style="--in:24.2s"><div class="handle">@acme</div></div>';
      changed('later.html', (body) => body.replace('data-duration="24"', 'data-duration="26.4" data-brand-base="24"').replace('</body>', `${card}</body>`).replace(/--([\w-]+):(\s*)([\d.]+)s/g, (all, name, gap, t) => (/^(dur|for)$/.test(name) || +t < 8 ? all : `--${name}:${gap}${(+t + 0.17).toFixed(2)}s`)));
      changed('faster.html', (body) => body.replace('data-music="percussion"', 'data-music="percussion" data-bpm="112"'));
      // (0.12.0's pages: an empty background starts its change well before the color field that's seen)
      changed('older.html', (body) => body.replace('data-music="percussion"', 'data-music="percussion" data-bpm="112"').replace(/(<div class="(bg|field)[^>]*style="--in:)([\d.]+)s/g,
        (all, head, kind, t) => (+t ? `${head}${(+t + (kind === 'bg' ? -0.1 : 0.04)).toFixed(2)}s` : all)));
      for (const [name, why] of [['later.html', 'moved by hand'], ['faster.html', 'given another tempo'], ['older.html', 'made with an older version']]) {
        const before = await read(at(name));
        const r = onbeat(name);
        const after = await read(at(name));
        const worst = Math.max(...after.settings.cuts.map((t) => after.miss(t, 1)));
        check(`a page ${why} is told its cuts${name === 'later.html' ? ' and accents' : ''} miss the beat, and onbeat.py puts them back`, /cuts? miss/.test(before.notes.join()) && (name !== 'later.html' || /\d of 2 accents miss/.test(before.notes.join())) && r.status === 0 && !after.notes.length && worst < 12
          && after.settings.cuts.length === before.settings.cuts.length && after.settings.cues.length === before.settings.cues.length, `${before.notes.join('; ')} | ${said(r)} | ${after.notes.join('; ')} ${worst} ms`);
        if (name === 'later.html') check('the end card goes with them, on the beat, and stays up as long as it did', after.miss(after.settings.card, 1) < 12 && Math.abs(after.duration - after.settings.card - (before.duration - before.settings.card)) < 0.011, `${before.settings.card} of ${before.duration}, then ${after.settings.card} of ${after.duration}`);
        const top = /On the beat at ([\d.]+) BPM/.exec(fs.readFileSync(at(name), 'utf8'))[1];
        check('and the note at the top of it says the tempo it has now', Math.abs(top - after.bpm) < 0.3, `${top}, and it plays at ${after.bpm}`);
      }
      for (const [name, edit, why] of [
        ['spoken.html', (body) => body.replace('<div class="scene', '<div class="say auto" data-voice="a.wav">Hello.</div><div class="scene'), 'follows a voiceover'],
        ['filmed.html', (body) => body.replace('<div class="scene', '<div class="bg now"><video class="bg-media" src="a.mp4" data-audio></video></div><div class="scene'), 'its own sound'],
        ['still.html', (body) => body.replace('data-music="percussion"', 'data-music="none"'), 'no music'],
        ['licensed.html', (body) => body.replace('data-music="percussion"', 'data-music-src="track.mp3"'), 'beats.js'],
      ]) {
        changed(name, edit);
        const whole = fs.readFileSync(at(name), 'utf8');
        const r = onbeat(name);
        check(`onbeat.py leaves a page alone when there's nothing to go by, and says why (${why})`, r.status === 1 && r.stderr.includes(why) && !/Traceback/.test(r.stderr) && fs.readFileSync(at(name), 'utf8') === whole, said(r));
      }
      fs.writeFileSync(at('built.html'), promo.replace('<!--', '<!--\n  A launch film, written by scripts/video/film.js from shots.md.'));
      const built = onbeat('built.html');
      check('and sends a page a script wrote back to the script', built.status === 1 && /written by film\.js/.test(built.stderr), said(built));

      // the list of edits an editing program opens
      fs.writeFileSync(at('promo.html'), promo);
      const { settings } = await read(at('promo.html'));
      const r = render('promo.html', 'promo.m4a', '--audio-only', '--handoff');
      const shots = r.status === 0 ? JSON.parse(fs.readFileSync(at('promo-timeline.json'), 'utf8')).shots : [];
      check('the list of edits has every shot of a template, each with a name', shots.length === settings.cuts.length + 1 && shots.every((s) => s.name) && settings.cuts.every((t, i) => Math.abs(shots[i + 1].start - t) < 0.02), `${JSON.stringify(shots)} ${settings.cuts} ${r.stderr}`);
      fs.copyFileSync(path.join(VIDEO, 'templates', 'ad-versus-tall.html'), at('ad.html'));
      const ad = render('ad.html', 'ad.m4a', '--audio-only', '--handoff');
      const pictures = ad.status === 0 ? JSON.parse(fs.readFileSync(at('ad-timeline.json'), 'utf8')).shots : [];
      check('and every full-frame picture of an ad, by what the page says it is', pictures.map((p) => p.start).join() === '0,3.5,9,13,18,21' && pictures[1].name === 'round one, both at once', `${JSON.stringify(pictures)} ${said(ad)}`);
    } finally {
      await browser.close();
    }
  },


  // the templates show the captions a voiced line gets, and a dialog box that stays keeps its words
  async captions() {
    const folder = path.join(VIDEO, 'templates');
    const [lines, off] = [[], []];
    for (const f of fs.readdirSync(folder).filter((x) => x.endsWith('.html'))) {
      for (const [, line] of fs.readFileSync(path.join(folder, f), 'utf8').matchAll(/<div class="say auto[^"]*"[^>]*>(<span class="cc".*?)<\/div>/g)) {
        const shown = [...line.matchAll(/<span class="cc"[^>]*>(.*?)<\/span>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
        const words = shown.join(' ').split(' ').map((text, i) => ({ text, start: i * 0.24, end: (i + 1) * 0.24 }));
        const voiced = chunkWords(words).map((c) => c.words.map((w) => w.text).join(' '));
        lines.push(shown);
        if (shown.join(' / ') !== voiced.join(' / ')) off.push(`${f}: ${shown.join(' / ')}, not ${voiced.join(' / ')}`);
      }
    }
    check(`the templates' ${lines.length} narrated lines split the way captions.js splits a voiced one`, lines.length > 12 && !off.length, off.join('; '));
    const browser = await R.launchBrowser(R.loadPlaywright().chromium);
    try {
      const { page: tab } = await R.openPage(browser, path.join(folder, 'pixel.html'));
      const settings = await R.readPage(tab);
      await R.prepareVoices(tab, settings); // (this is what makes the words come and go)
      const bare = [];
      for (let t = 0.5; t < settings.duration; t += 0.25) {
        await R.seek(tab, t);
        const empty = await tab.evaluate(() => {
          const seen = (el, top) => { for (let e = el; e !== top; e = e.parentElement) { const c = getComputedStyle(e); if (c.visibility === 'hidden' || Number(c.opacity) < 0.1) return false; } return true; };
          const boxes = [...document.querySelectorAll('.say')].filter((b) => seen(b, document.documentElement));
          return boxes.some((b) => ![...b.querySelectorAll('.cc')].some((c) => seen(c, b)));
        });
        if (empty) bare.push(t);
      }
      check('and the pixel dialog box is never on screen without words', !bare.length, `empty at ${bare.join(', ')} s`);
      await tab.close();

      // text a launch film writes out has one cursor, on every frame: not two while a second paragraph is
      // written, and none missing where a word starts right on a frame
      fs.writeFileSync(at('notes.html'), '<p data-stream="30">The first line is written out at one word a frame here.</p><p data-stream="22" data-at="1">And the second, a little slower, starts one beat in.</p>');
      fs.writeFileSync(at('film.md'), '---\ntitle: Notes\nbpm: 112.5\n---\n1. Look. [3]\n2. [screen: notes.html size=900x700] [4]\n3. That is all. [end] [6]\n');
      const built = run(process.execPath, [path.join(VIDEO, 'film.js'), 'film.md', '--no-check']);
      check('a launch film with text written out builds', built.status === 0, built.stderr);
      const { page: film } = await R.openPage(browser, at('film.html'));
      const wrong = [];
      for (let f = 48; f < 112; f++) { // the shot: four beats of 16 frames, from the third beat
        await R.seek(film, f / 30);
        const [cursors, words] = await film.evaluate(() => {
          const shown = (list, part) => [...document.querySelectorAll(list)].filter((w) => getComputedStyle(w, part).visibility === 'visible').length;
          return [shown('.wd', '::after'), shown('p:first-of-type .wd')];
        });
        const due = Math.min(12, f - 47); // one more word each frame
        if (cursors !== 1 || words !== due) wrong.push(`${cursors} cursors and ${words} of ${due} words at ${(f / 30).toFixed(2)} s`);
      }
      check('and has one cursor on every frame, with each word on its own', !wrong.length, wrong.join(', '));
    } finally {
      await browser.close();
    }
  },

  // `kill` and `timeout` end a render at once, even while ffmpeg is writing the finished file
  async stopped() {
    page('stopped.html', '<p>hi</p>', 'data-duration="2"');
    fs.mkdirSync(at('temp'));
    fs.mkdirSync(at('slow'));
    // an ffmpeg that starts on the finished file and takes its time
    const real = run('sh', ['-c', 'command -v ffmpeg']).stdout.trim();
    fs.writeFileSync(at('slow/ffmpeg'), `#!/bin/sh\ncase "$*" in *" aac "*) for last in "$@"; do :; done; echo half > "$last"; touch "${at('writing')}"; sleep 5;; esac\nexec "${real}" "$@"\n`, { mode: 0o755 });
    fs.mkdirSync(at('kept'));
    fs.writeFileSync(at('kept/video.mp4'), 'the last good one');
    const child = spawn(process.execPath, [path.join(VIDEO, 'render.js'), 'stopped.html', 'kept/video.mp4', '--draft', '--silent'],
      { cwd: tmp, env: { ...process.env, PATH: `${at('slow')}${path.delimiter}${process.env.PATH}`, TMPDIR: at('temp') } });
    const ended = new Promise((resolve) => { child.on('exit', () => resolve(Date.now())); });
    const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
    for (let i = 0; i < 600 && !fs.existsSync(at('writing')) && child.exitCode === null; i++) await wait(50);
    const [started, told] = [fs.existsSync(at('writing')), Date.now()];
    child.kill('SIGTERM');
    const took = (await ended) - told;
    check('a render told to stop while it writes the finished file stops at once', started && took < 2000, `${started ? '' : 'it never got there; '}${took} ms`);
    const left = fs.readdirSync(at('kept'));
    check('and the last good video is still there, with nothing beside it', left.join() === 'video.mp4' && fs.readFileSync(at('kept/video.mp4'), 'utf8') === 'the last good one', left.join(', '));
    // its browser closes by itself, a moment later
    let closed = false;
    for (let i = 0; i < 40 && !closed; i++) {
      await wait(250);
      try { fs.rmSync(at('temp'), { recursive: true, force: true }); closed = true; } catch { /* still closing */ }
    }
    check('and its browser closes with it', closed);
  },

  music() {
    check('the recorded instruments load', ready());
    const names = Object.keys(index().sounds);
    const bad = names.filter((n) => !takes(n).length || takes(n).some((t) => !(t.L.length > 100) || !t.L.some((v) => Math.abs(v) > 0.001)));
    check(`every one of the ${names.length} sounds has something in it`, !bad.length, bad.join(', '));
    for (const style of Object.keys(STYLES)) {
      const s = buildScore({ style, duration: 14, drop: 4, energy: 3, cuts: [6.1, 8.3, 10.4] });
      const bus = { L: s.L, R: s.R };
      const lufs = desk.loudness(bus);
      const slice = (a, b) => desk.loudness({ L: s.L.subarray(a * 48000, b * 48000), R: s.R.subarray(a * 48000, b * 48000) });
      const [low, high] = STYLES[style].range;
      const [opening, after, tail] = [slice(0, 3), slice(5, 9), slice(13.5, 14)];
      check(`${style} plays at its level, builds, and rings out`, Math.abs(lufs + 18) < 1 && s.bpm >= low && s.bpm <= high && after > opening + 1.5 && !(tail > after - 6),
        `${lufs.toFixed(1)} LUFS at ${s.bpm} bpm; opening ${opening.toFixed(1)}, after the drop ${after.toFixed(1)}, the last half second ${tail.toFixed(1)}`);
    }
    // a stretch that thins out starts and ends on the beats it's given, wherever in a bar they fall: here
    // from the third beat of one bar to the fourth of the next
    for (const style of Object.keys(GENRES)) {
      const beat = 60 / GENRES[style].bpm;
      const [from, to, end] = [1.5 + 6 * beat, 1.5 + 11 * beat, 1.5 + 16 * beat];
      const { music } = buildSoundtrack([], { duration: end + 1.5, music: style, bpm: GENRES[style].bpm, drop: 1.5, breaks: [[from, to]], end, cuts: [], hits: [] });
      const [before, thin, late, after] = [[from - 2 * beat, from - 0.02], [from + 0.05, from + 2 * beat], [to - 2 * beat, to - 0.05], [to - 0.02, to + 2 * beat]].map(([a, b]) => power(music, a, b));
      check(`${style} thins out on the beat it's told to, and is back whole on the other`, before - thin > 2.5 && after - late > 2.5, `${before.toFixed(1)} dB before, ${thin.toFixed(1)} once it thins, ${late.toFixed(1)} at the end of it, ${after.toFixed(1)} after`);
    }
  },

  // the last hit: on the beat, or on the cut to the brand's end card, with the sonic logo (the hook's first
  // three notes, then home) leading into it, or after it when somebody talks right up to it
  endings() {
    const motif = '1 3 5 6 | 5 3 2 -';
    for (const style of Object.keys(GENRES)) {
      const play = (opts) => buildSoundtrack([], { music: style, motif, drop: 2, cues: [], hits: [], cuts: [], ...opts });
      const open = play({ duration: 11 });
      const carded = play({ duration: 13.2, card: 11.02 });
      const beat = 60 / open.plan.bpm;
      const off = Math.abs((open.plan.end - 2) / beat - Math.round((open.plan.end - 2) / beat)) * beat;
      check(`${style} ends on a beat, with room to ring, and on the end card when there is one`, off < 0.01 && open.plan.end <= 10.2 && Math.abs(carded.plan.end - 11.02) < 0.01,
        `${(off * 1000).toFixed(0)} ms off the beat at ${open.plan.end.toFixed(2)}s of 11; ${carded.plan.end.toFixed(3)}s for the card at 11.02`);
      const over = [open, carded].map(({ music, plan }) => power(music, plan.end, plan.end + 0.35) - power(music, plan.end - 6 * beat, plan.end - 2 * beat));
      const rung = power(carded.music, 12.6, 12.9) - power(carded.music, 11.02, 11.37);
      check(`${style}'s last hit is its loudest moment, and it rings out`, Math.min(...over) > 1 && rung < -8, `${over.map((x) => x.toFixed(1)).join(' and ')} dB over the bars before; ${rung.toFixed(1)} dB by the end`);
      if (!STYLES[style]) continue;
      // the notes, as steps of the key above home
      const { notes, bpm, end } = carded.plan;
      const tonic = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[STYLES[style].key];
      const third = STYLES[style].mode === 'major' ? 4 : 3;
      const near = (t) => notes.filter((n) => n.note !== undefined && Math.abs(n.time - t) < 0.12 * (60 / bpm)).map((n) => (Math.round(n.note) - tonic + 120) % 12);
      const late = STYLES[style].swing ? 0.15 * (60 / bpm) : 0; // a swung eighth
      const heard = [0, 1, 2, 3].map((i) => near(end - (3 - i) * (30 / bpm) + (i % 2 ? 0 : late) * (i < 3 ? 1 : 0)));
      check(`${style} plays the hook's first notes into it, and home`, [0, third, 7, 0].every((step, i) => heard[i].includes(step)), heard.map((x) => x.join(',')).join(' | '));
      const last = notes.filter((n) => n.note !== undefined && Math.abs(n.time - end) < 0.03).map((n) => (Math.round(n.note) - tonic + 120) % 12);
      check(`${style}'s last chord is home`, last.length > 1 && last.every((step) => [0, third, 7, 2, 9, 10, 11].includes(step)) && last.includes(0), last.join(','));
    }
    // a narrated video is made long enough for that: clear of the last word, on the beat
    for (const [said, bpm, card] of [[7.05, 104, false], [7.05, 104, true], [12.4, 126, true], [30.31, 76, false]]) {
      const [drop, beat] = [2.8, 60 / bpm];
      const length = closing({ said, drop, beat, notes: 3, card });
      const hit = card ? length : length - 1.3;
      const k = (hit - drop) / beat;
      check(`a voice that stops at ${said}s leaves the ending its room at ${bpm} bpm`, Math.abs(k - Math.round(k)) < 1e-6 && hit - 1.5 * beat >= said - 0.12 && hit - said < 2.6 * beat + 0.31, `the last hit is ${(hit - said).toFixed(2)}s after the last word`);
    }
  },

  effects() {
    const missing = [...RECORDED].filter((sound) => playFoley([{ sound, time: 1.5, dur: 1 }], { duration: 4, tonic: 0 }).placed.length !== 1);
    check(`all ${[...RECORDED].length} recorded effects play`, !missing.length, missing.join(', '));
    for (const [sound, late] of [['click', 0.03], ['impact', 0.05], ['snap', 0.03], ['thud', 0.05]]) {
      const { bus } = playFoley([{ sound, time: 1.5 }], { duration: 3, tonic: 0 });
      const t = loudestAt(bus, 0, 3);
      check(`${sound} lands on its cue`, Math.abs(t - 1.5) <= late, `at ${t.toFixed(3)}s for 1.5s`);
    }
    const { bus } = playFoley([{ sound: 'whoosh', time: 1, move: { peak: 0.4, up: 0.3, down: 0.3, size: 0.8 }, pan: [-0.6, 0.6] }], { duration: 3, tonic: 0 });
    const t = loudestAt(bus, 0, 3);
    check('a whoosh is loudest as the picture moves fastest', Math.abs(t - 1.4) < 0.12, `at ${t.toFixed(3)}s for 1.4s`);
    const side = (from, to) => { let l = 0; let r = 0; for (let i = from * 48000; i < to * 48000; i++) { l += bus.L[Math.floor(i)] ** 2; r += bus.R[Math.floor(i)] ** 2; } return l > r ? 'left' : 'right'; };
    check('and crosses with it', side(1.1, 1.3) === 'left' && side(1.5, 1.7) === 'right', `${side(1.1, 1.3)} then ${side(1.5, 1.7)}`);
  },

  mix() {
    // a stand-in for a voice: a buzz with a voice's pitch and rhythm
    const words = (file, seconds) => run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `aevalsrc='0.3*(sin(2*PI*140*t)+0.6*sin(2*PI*280*t)+0.5*sin(2*PI*700*t)+0.3*sin(2*PI*2400*t))*(0.5+0.5*sin(2*PI*3.2*t))':s=48000:d=${seconds}`, file]);
    words('line-1.wav', 2);
    words('line-2.wav', 2);
    const cues = '<div class="scene" style="position:absolute;inset:0;--in:0s;--out:3s"><b data-sfx="click" style="--in:1s">a</b></div><div class="scene" style="position:absolute;inset:0;--in:3s"><b data-sfx="impact pop:late" data-accent="hard" style="--in:3s;--late:4.2s">b</b></div>';
    page('music.html', cues, 'data-duration="8" data-music="percussion" data-drop="3"');
    let r = render('music.html', 'music.m4a', '--audio-only', '--stems');
    let l = level('music.m4a');
    check('a page mixes to -14 LUFS with its peaks under -1 dBTP', Math.abs(l.lufs + 14) <= 0.6 && l.peak <= -1, `${l.lufs} LUFS, ${l.peak} dBTP; ${r.stderr}`);
    check('and says what tempo its music found', /percussion music at [\d.]+ bpm/.test(r.stdout), r.stdout);
    run('ffmpeg', ['-y', '-v', 'error', '-i', 'music-music.wav', '-i', 'music-effects.wav', '-filter_complex', 'amerge=inputs=2,pan=stereo|c0=c0+c2|c1=c1+c3', '-c:a', 'pcm_f32le', 'sum.wav']);
    const sum = level('sum.wav');
    check('its stems add up to the mix', Math.abs(sum.lufs - l.lufs) < 1.2, `${sum.lufs} LUFS against ${l.lufs}`);

    page('voice.html', cues.replace('style="position:absolute;inset:0;--in:0s;--out:3s"', 'data-voice="line-1.wav" style="position:absolute;inset:0;--in:0s;--voice:.4s;--out:3s"').replace('style="position:absolute;inset:0;--in:3s"', 'data-voice="line-2.wav" style="position:absolute;inset:0;--in:3s;--voice:4s"'), 'data-duration="8" data-music="soul" data-drop="3"');
    r = render('voice.html', 'voice.m4a', '--audio-only', '--stems');
    l = level('voice.m4a');
    const [v, m] = [level('voice-voice.wav').lufs, level('voice-music.wav').lufs];
    check('a voice is heard well over its music', Math.abs(l.lufs + 14) <= 0.6 && l.peak <= -1 && v - m > 8 && v - m < 22, `${l.lufs} LUFS, ${l.peak} dBTP, the voice ${(v - m).toFixed(1)} dB over the music; ${r.stderr}`);

    // a licensed track is trimmed, faded, and mixed the same way
    page('track.html', cues, 'data-duration="6" data-music="none" data-music-src="music.m4a" data-music-start="1"');
    r = render('track.html', 'track.m4a', '--audio-only');
    l = level('track.m4a');
    check('a licensed track mixes to the same level', Math.abs(l.lufs + 14) <= 0.6 && l.peak <= -1 && /licensed track music\.m4a/.test(r.stdout), `${l.lufs} LUFS, ${l.peak} dBTP; ${r.stdout}${r.stderr}`);

    page('clicks.html', cues, 'data-duration="5" data-music="none"');
    r = render('clicks.html', 'clicks.m4a', '--audio-only');
    l = level('clicks.m4a');
    check('effects with no music aren\'t turned up into noise', r.status === 0 && l.lufs <= -13 && l.peak <= -1, `${l.lufs} LUFS, ${l.peak} dBTP; ${r.stderr}`);

    r = render('--sample', 'house', 'house.m4a', '--duration', '6');
    l = level('house.m4a');
    check('the synthesized genres still play', r.status === 0 && Math.abs(l.lufs + 14) <= 0.6 && l.peak <= -1, `${l.lufs} LUFS, ${l.peak} dBTP; ${r.stderr}`);
  },
};

const wanted = process.argv.slice(2);
const unknown = wanted.filter((p) => !parts[p]);
if (unknown.length) {
  console.error(`No part called ${unknown.join(', ')}; there's ${Object.keys(parts).join(', ')}`);
  process.exit(2);
}
(async () => {
  try {
    for (const [name, part] of Object.entries(parts)) if (!wanted.length || wanted.includes(name)) await part();
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(failed ? `${failed} failed` : 'all ok');
  process.exit(failed ? 1 : 0);
})();
