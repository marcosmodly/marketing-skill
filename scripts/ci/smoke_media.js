#!/usr/bin/env node
'use strict';
/*
 * Checks media.js against a stand-in for the stock sites (the same routes and answers as Pexels,
 * Pixabay, and Openverse, with made-up pictures): that it asks for the video's own shape, picks the
 * size that fills the frame, writes the credits, spares the sites' limits, and keeps the keys out of
 * every file. Then compose.js on top of it, with a stand-in for the Voicebox app: composing a script
 * again after changing one line keeps every other line's picture and take.
 * No keys, no network, nothing written in this repo (compose.js runs from a copy of the plugin).
 *   node scripts/ci/smoke_media.js
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFile, spawnSync } = require('child_process');

const VIDEO = path.join(__dirname, '..', 'video');
const { wav } = require(path.join(VIDEO, 'voice'));

let failed = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'ok' : 'FAIL'}: ${name}${ok || detail === undefined ? '' : `\n${String(detail).trim().slice(0, 900)}`}`);
  if (!ok) failed++;
  return ok;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-media-'));
const at = (...names) => path.join(tmp, ...names);
const KEYS = { PEXELS_API_KEY: 'pexels-secret-1', PIXABAY_API_KEY: 'pixabay-secret-2' };

// a made-up picture or clip of a size: a gradient turned by its number, so no two are the same
const made = new Map();
function file(kind, w, h, n) {
  const name = `${kind}-${w}x${h}-${n}`;
  if (!made.has(name)) {
    const out = at(`made-${name}.${kind === 'clip' ? 'mp4' : 'jpg'}`);
    const color = (n * 2654435761) >>> 8 & 0xffffff;
    const [from, to] = [[color >> 16, (color >> 8) & 255, color & 255], [0x20, 0x30, 0x40]];
    const corner = Buffer.from(Array.from({ length: 16 }, (_, i) => from.map((v, k) => Math.round(v + (to[k] - v) * ((i % 4 + (i >> 2)) / 6)))).flat());
    const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '4x4', '-r', '10', '-i', '-', '-vf', `scale=${w}:${h}:flags=bicubic,drawbox=x=iw*0.3:y=ih*0.35:w=iw*0.4:h=ih*0.2:color=white:t=fill`,
      ...(kind === 'clip' ? ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'] : ['-frames:v', '1']), out], { input: Buffer.concat(Array(kind === 'clip' ? 10 : 1).fill(corner)) });
    if (r.status !== 0) throw new Error(String(r.stderr));
    made.set(name, fs.readFileSync(out));
  }
  return made.get(name);
}

const seen = []; // every request, in order: { path, q }
let base = '';
const wideOf = (q) => ['landscape', 'horizontal', 'wide'].includes(q.get('orientation') || q.get('aspect_ratio'));
// results for a query start from their own number, so two queries don't share pictures
const first = (q) => [...(q.get('query') || q.get('q') || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9000, 7);
const server = http.createServer((req, res) => {
  const { pathname, searchParams: q } = new URL(req.url, base);
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    seen.push({ path: pathname, q });
    const json = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    const send = (type, bytes) => { res.writeHead(200, { 'Content-Type': type, 'Content-Length': bytes.length }); res.end(bytes); };
    const n0 = first(q);
    const many = (f) => Array.from({ length: 8 }, (_, i) => f(n0 + i, i));
    const [w, h] = wideOf(q) ? [4000, 2667] : [2667, 4000];
    if (pathname === '/pexels/v1/search' || pathname === '/pexels/videos/search') {
      if (req.headers.authorization !== KEYS.PEXELS_API_KEY) return json(401, { error: 'Unauthorized' });
      if (pathname.includes('videos')) {
        const sizes = [[3840, 2160], [1280, 720], [1920, 1080], [640, 360]].map(([a, b]) => (wideOf(q) ? [a, b] : [b, a]));
        return json(200, { videos: many((n) => ({ id: n, url: `${base}/page/${n}`, duration: 9, user: { name: 'Ana Ruiz' },
          video_files: [...sizes, [1920, 1920]].map(([a, b]) => ({ file_type: 'video/mp4', width: a, height: b, link: `${base}/file/clip/${a}/${b}/${n}` })) })) });
      }
      // the first is too small to fill the frame
      return json(200, { photos: many((n, i) => ({ id: n, width: i ? w : 800, height: i ? h : 800, url: `${base}/page/${n}`, photographer: 'Ana Ruiz', src: { original: `${base}/file/photo/${w}/${h}/${n}` } })) });
    }
    if (pathname === '/pixabay/') {
      return json(200, { hits: many((n) => ({ id: n, pageURL: `${base}/page/${n}`, imageWidth: w, imageHeight: h, user: 'bo', largeImageURL: `${base}/file/photo/${wideOf(q) ? '1280/853' : '853/1280'}/${n}` })) });
    }
    if (pathname === '/pixabay/videos/') {
      // no way to ask for a shape, so both come back
      return json(200, { hits: many((n, i) => {
        const size = (a, b) => ({ url: `${base}/file/clip/${i % 2 ? b : a}/${i % 2 ? a : b}/${n}`, width: i % 2 ? b : a, height: i % 2 ? a : b });
        return { id: n, pageURL: `${base}/page/${n}`, duration: 8, user: 'bo', videos: { large: size(1920, 1080), medium: size(1280, 720), small: size(640, 360) } };
      }) });
    }
    if (pathname === '/openverse/images/') {
      return json(200, { results: many((n) => ({ id: `ov${n}`, url: `${base}/file/photo/${wideOf(q) ? '1920/1280' : '1280/1920'}/${n}`, width: wideOf(q) ? 1920 : 1280, height: wideOf(q) ? 1280 : 1920, title: 'Desk', creator: 'Cy', foreign_landing_url: `${base}/page/${n}`, license: 'by', license_version: '4.0' })) });
    }
    const f = /^\/file\/(photo|clip)\/(\d+)\/(\d+)\/(\d+)$/.exec(pathname);
    // Pexels crops a photo to the size asked for
    if (f) return send(f[1] === 'clip' ? 'video/mp4' : 'image/jpeg', file(f[1], Number(q.get('w') || f[2]), Number(q.get('h') || f[3]), Number(f[4])));

    // the Voicebox app: one profile, and a new take every time, as a cloned voice gives
    if (pathname === '/profiles') return json(200, [{ id: 'p1', name: 'Morgan', language: 'en', voice_type: 'cloned', sample_count: 1 }]);
    if (pathname === '/v1/audio/speech') {
      const { input } = JSON.parse(Buffer.concat(chunks));
      const take = seen.filter((x) => x.path === pathname).length;
      const samples = Float32Array.from({ length: Math.round((0.4 + 0.06 * input.length) * 24000) }, (_, i, t = i / 24000) => (t < 0.2 || t > 0.2 + 0.06 * input.length ? 0 : 0.4 * Math.sin(2 * Math.PI * (200 + take) * t)));
      return send('audio/wav', wav(samples, 24000));
    }
    return json(404, { error: 'Not Found' });
  });
});

const run = (script, args, env = {}) => new Promise((resolve) => {
  execFile(process.execPath, [script, ...args], { cwd: tmp, maxBuffer: 1 << 26, env: { ...process.env, PEXELS_API_KEY: '', PIXABAY_API_KEY: '', NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1', NODE_USE_ENV_PROXY: '', HTTPS_PROXY: '', https_proxy: '',
    MEDIA_PEXELS_BASE: `${base}/pexels`, MEDIA_PIXABAY_BASE: `${base}/pixabay`, MEDIA_OPENVERSE_BASE: `${base}/openverse`, VOICEBOX_URL: base, ...env } },
  (err, stdout, stderr) => resolve({ code: err ? err.code : 0, stdout, out: stdout + stderr }));
});
const size = (f) => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', f], { encoding: 'utf8' }).stdout.trim();
const asked = (where, since = 0) => seen.slice(since).filter((x) => x.path.startsWith(where));

async function finder() {
  const media = path.join(VIDEO, 'media.js');
  const search = async (dir, args, env) => {
    const since = seen.length;
    const r = await run(media, ['search', ...args, '--out', dir], env);
    return { ...r, since, files: r.code === 0 ? JSON.parse(r.stdout).files : [] };
  };

  let r = await search('tall', ['quiet desk', '--count', '2'], KEYS);
  check('photos for a vertical video: asked for upright, 1080x1920 each',
    r.files.length === 2 && asked('/pexels', r.since)[0].q.get('orientation') === 'portrait' && r.files.every((f) => size(at('tall', f.file)) === '1080x1920' && !f.soft && !f.wide), r.out);
  const credits = fs.existsSync(at('tall/CREDITS.md')) ? fs.readFileSync(at('tall/CREDITS.md'), 'utf8') : '';
  check('the credit line a post needs is written down, once', (credits.match(/> Photo by Ana Ruiz on Pexels$/gm) || []).length === 1 && r.files.every((f) => credits.includes(f.file)), credits);

  r = await search('wide', ['quiet desk', '--count', '2', '--landscape'], KEYS);
  check('photos for a 16:9 video: asked for wide, 1920x1080 each',
    r.files.length === 2 && asked('/pexels', r.since)[0].q.get('orientation') === 'landscape' && r.files.every((f) => size(at('wide', f.file)) === '1920x1080' && !f.soft && f.wide), r.out);

  r = await search('tall', ['quiet desk', '--count', '1', '--landscape'], KEYS);
  check('the same photo can come down in both shapes, for both cuts of a video', r.files.length === 1 && size(at('tall', r.files[0].file)) === '1920x1080', r.out);

  r = await search('clips', ['harbor', '--type', 'video', '--count', '1'], KEYS);
  const tall = r.files[0];
  r = await search('clips', ['harbor', '--type', 'video', '--count', '1', '--landscape'], KEYS);
  check('clips: the size that just fills the frame, in its shape, not the biggest', tall && r.files[0] && `${tall.width}x${tall.height}` === '1080x1920' && `${r.files[0].width}x${r.files[0].height}` === '1920x1080', r.out);

  r = await search('pix', ['harbor', '--count', '1', '--landscape', '--provider', 'pixabay'], KEYS);
  const q = asked('/pixabay', r.since)[0];
  check('Pixabay: asked for wide, and a photo it only gives small is marked soft', q && q.q.get('orientation') === 'horizontal' && q.q.get('min_width') === '1920' && r.files[0] && r.files[0].soft === true, r.out);
  for (const [shape, flag, want] of [['vertical', [], '1080x1920'], ['16:9', ['--landscape'], '1920x1080']]) {
    r = await search(`pix-${want}`, ['harbor', '--type', 'video', '--count', '1', '--provider', 'pixabay', ...flag], KEYS);
    check(`Pixabay clips for a ${shape} video: its own shape first`, r.files[0] && `${r.files[0].width}x${r.files[0].height}` === want, r.out);
  }

  r = await search('open', ['desk', '--count', '1', '--landscape']);
  check('Openverse, with no key set: asked for wide and for licenses that allow it', r.files.length === 1 && asked('/openverse', r.since)[0].q.get('aspect_ratio') === 'wide' && asked('/openverse', r.since)[0].q.get('license_type') === 'commercial,modification' && /"Desk" by Cy, CC BY 4\.0/.test(fs.readFileSync(at('open/CREDITS.md'), 'utf8')), r.out);

  r = await search('best', ['street', '--count', '1', '--pick-from', '4'], KEYS);
  const left = fs.readdirSync(at('best')).filter((f) => f.endsWith('.jpg'));
  check('--pick-from downloads several, keeps the best, and clears the rest away, credits too', asked('/file', r.since).length === 4 && left.length === 1 && JSON.parse(fs.readFileSync(at('best/credits.json'), 'utf8')).length === 1, `${left} ${r.out}`);

  const before = JSON.parse(fs.readFileSync(at('best/credits.json'), 'utf8'))[0].id;
  r = await search('best', ['street', '--count', '1', '--pick-from', '4'], KEYS);
  check('the same search again spares the site (its answer is kept a day) and brings another picture', asked('/pexels', r.since).length === 0 && r.files.length === 1 && r.files[0].id !== before, r.out);

  r = await search('refused', ['desk'], { PEXELS_API_KEY: 'wrong' });
  check('a refused key says so, and Openverse fills in', r.code === 0 && /pexels: rejected the API key \(HTTP 401\)/.test(r.out) && r.files.every((f) => f.provider === 'openverse'), r.out);
  r = await search('none', ['desk', '--type', 'video']);
  check('clips with no key set: says which free keys to get', r.code === 2 && /PEXELS_API_KEY or PIXABAY_API_KEY/.test(r.out), r.out);

  const leaked = [];
  for (const dir of ['tall', 'wide', 'clips', 'pix', 'open', 'best', 'refused']) {
    for (const f of fs.readdirSync(at(dir), { recursive: true })) {
      const p = at(dir, f);
      if (/\.(json|md)$/.test(p) && Object.values(KEYS).some((k) => fs.readFileSync(p, 'utf8').includes(k))) leaked.push(p);
    }
  }
  check('no key is written to any file', !leaked.length, leaked.join(' '));
}

async function again() {
  // a copy of the plugin, so nothing lands in this one's state/
  fs.mkdirSync(at('plugin/scripts/video'), { recursive: true });
  fs.mkdirSync(at('plugin/references'), { recursive: true });
  for (const f of fs.readdirSync(VIDEO)) if (f.endsWith('.js') || f === 'package.json') fs.copyFileSync(path.join(VIDEO, f), at('plugin/scripts/video', f));
  for (const dir of ['templates', 'sounds', 'node_modules']) if (fs.existsSync(path.join(VIDEO, dir))) fs.symlinkSync(path.join(VIDEO, dir), at('plugin/scripts/video', dir));
  fs.copyFileSync(path.join(__dirname, '..', '..', 'references', 'brand-voice.md'), at('plugin/references/brand-voice.md'));
  const videos = at('plugin/state/videos');
  fs.mkdirSync(videos, { recursive: true });

  const script = path.join(videos, '2026-01-05-late-invoices.md');
  const lines = ['Most freelancers lose money on late invoices. [bg: tired desk]', 'Send it the day the work ends. [bg: open door]', 'Follow for one habit a week. [bg: morning street]'];
  const compose = async (list, ...args) => {
    fs.writeFileSync(script, `---\ntitle: late invoices\nhook: you lose money here\nvoice: voicebox:Morgan\nmusic: soul\nedit: clean\n---\n${list.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n`);
    const since = seen.length;
    const r = await run(at('plugin/scripts/video/compose.js'), [script, '--no-check', ...args], KEYS);
    const pages = fs.readdirSync(videos).filter((f) => f.endsWith('.html'));
    const html = pages.length === 1 ? fs.readFileSync(path.join(videos, pages[0]), 'utf8') : '';
    const pictures = [...html.matchAll(/class="bg-media" src="(assets\/[^"]+)"/g)].map((m) => m[1]);
    const takes = list.map((_, i) => { const f = path.join(videos, `assets/late-invoices-${i + 1}.wav`); return fs.existsSync(f) ? fs.readFileSync(f).toString('base64') : ''; });
    return { ...r, pages, pictures, takes, voiced: asked('/v1/audio/speech', since).length, searched: asked('/pexels', since).length };
  };
  const a = await compose(lines);
  if (!check('compose.js: a script saved with its date makes a page of the same name, a picture and a take a line',
    a.code === 0 && a.pages[0] === '2026-01-05-late-invoices.html' && a.pictures.length === 3 && new Set(a.pictures).size === 3 && a.voiced === 3, a.out)) return;

  // one line reworded, and one put in before the last, which moves down a number
  const b = await compose([lines[0], 'Send it before you close the laptop. [bg: open door]', 'Then stop thinking about it. [bg: still lake]', lines[2]]);
  check('compose.js, run again: only the new lines are voiced', b.code === 0 && b.voiced === 2 && b.takes[0] === a.takes[0] && b.takes[3] === a.takes[2] && b.takes[1] !== a.takes[1], b.out);
  check('compose.js, run again: every picture that was there stays, and one is found for the new line',
    b.pages.length === 1 && b.pictures.length === 4 && b.pictures[0] === a.pictures[0] && b.pictures[1] === a.pictures[1] && b.pictures[3] === a.pictures[2] && !a.pictures.includes(b.pictures[2]) && b.searched === 1 && /Kept 3 pictures/.test(b.out), `${a.pictures}\n${b.pictures}\n${b.out}`);
  const c = await compose([lines[0], 'Send it before you close the laptop. [bg: open door]', 'Then stop thinking about it. [bg: still lake]', lines[2]], '--new-media');
  check('compose.js --new-media: every picture is another one, and no take changes', c.code === 0 && c.pictures.length === 4 && !c.pictures.some((p) => b.pictures.includes(p)) && c.voiced === 0, `${c.pictures}\n${c.out}`);
  const longer = [lines[0], 'Send it before you close the laptop. [bg: open door]', 'Then stop thinking about it. [bg: still lake]', lines[2]];
  const d = await compose(longer, '--retake', '4');
  const e = await compose(longer);
  check('compose.js --retake: one line is voiced again, and that take is the one kept after', d.code === 0 && d.voiced === 1 && d.takes[3] !== c.takes[3] && d.takes.slice(0, 3).join() === c.takes.slice(0, 3).join() && e.voiced === 0 && e.takes[3] === d.takes[3], `${d.out}\n${e.out}`);
  check('compose.js --retake: a cloned voice is not said to read the same way twice', !/reads the same words the same way/.test(d.out), d.out);
  const f = await compose(longer, '--retake', '9');
  check('compose.js --retake: a line that is not there is refused', f.code === 2 && /no voiced line 9/.test(f.out) && f.voiced === 0, f.out);
  const g = await compose(lines, '--format', 'landscape');
  check('compose.js --format landscape: wide pictures', g.code === 0 && g.pictures.length === 3 && g.pictures.every((p) => size(path.join(videos, p)) === '1920x1080'), g.out);

  // a montage put in another order: each line goes with its shot, take and all
  for (const [i, name] of ['front', 'hall', 'yard'].entries()) fs.writeFileSync(path.join(videos, 'assets', `${name}.jpg`), file('photo', 1600, 2400, i + 1));
  const shots = ['assets/front.jpg  The front  [say: The porch faces the morning sun.]', 'assets/hall.jpg  The hall  [say: The floors are the original oak.]', 'assets/yard.jpg  The yard  [say: And there is room for a table.]'];
  const tour = path.join(videos, '2026-01-06-maple.md');
  const montage = async (list) => {
    fs.writeFileSync(tour, `---\ntitle: maple\nkind: property\nhook: just listed\nvoice: voicebox:Morgan\nmusic: soul\ndepth: off\n---\n${list.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n`);
    const since = seen.length;
    const r = await run(at('plugin/scripts/video/montage.js'), [tour, '--no-check'], KEYS);
    return { ...r, voiced: asked('/v1/audio/speech', since).length, takes: list.map((_, i) => fs.readFileSync(path.join(videos, `assets/maple-say-${i + 1}.wav`)).toString('base64')) };
  };
  const m1 = await montage(shots);
  const m2 = await montage([shots[2], shots[0], shots[1]]);
  check('montage.js: shots put in another order take their voice with them', m1.code === 0 && m1.voiced === 3 && m2.code === 0 && m2.voiced === 0 && m2.takes[0] === m1.takes[2] && m2.takes[1] === m1.takes[0] && m2.takes[2] === m1.takes[1], `${m1.out}\n${m2.out}`);
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  try {
    await finder();
    await again();
  } finally {
    server.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(failed ? `${failed} failed` : 'All media checks passed.');
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
