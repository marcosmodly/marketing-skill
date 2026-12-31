#!/usr/bin/env node
'use strict';
/*
 * Checks the page builders (film.js, compose.js, montage.js, cut.js, card.js) on made-up pictures,
 * clips, and recordings: each builds its page, the page passes its own layout check, a stretch of it
 * renders with a picture, its soundtrack comes out at the right level, and the list of edits it hands
 * to an editing program has every shot. For film.js, also that the cuts are on the beat and on a frame,
 * and that a full stop is silent; for cut.js, that a cutaway is seen on its word and gone at its end.
 * And with a Visual Identity and a Sonic Identity filled in (in a copy of the plugin, never in this one),
 * that each video ends on the brand's card, on the beat, with the music's last hit on the cut to it.
 * And that a film can be told in 3D pictures, with its music following the scene's own moments, and that one
 * with too many words is told so; and that a YouTube script comes out with chapters, an end screen, and a thumbnail.
 * And that a graphic timed to a word shows at the word, with each of its sounds on its own movement.
 * And that the music thins out or stops under the one line or shot that asks for it, and nowhere else.
 * And that reference.js reads the cuts, the tempo, and the stop out of a video made with known ones,
 * and writes them down as a shot list film.js can build.
 *   node scripts/ci/smoke_build.js [part ...]     # film, pictures, compose, youtube, graphics, stops, montage, cut, card, clips, brand, reference (default: all)
 * The parts don't share anything, so several can run at once.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const VIDEO = path.join(__dirname, '..', 'video');
const { snapTempo, typeTimes, typeset, runActs, RUN_ACTS } = require(path.join(VIDEO, 'film'));
const R = require(path.join(VIDEO, 'render'));
const { chapterList } = require(path.join(VIDEO, 'compose'));
const { closingLine } = require(path.join(VIDEO, 'edit'));
const { buildSoundtrack } = require(path.join(VIDEO, 'soundtrack'));
const { sizeOf } = require(path.join(VIDEO, 'footage'));
const { alignTrack } = require(path.join(VIDEO, 'beats'));

let failed = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'ok' : 'FAIL'}: ${name}${ok || detail === undefined ? '' : ` (${String(detail).trim().slice(0, 600)})`}`);
  if (!ok) failed++;
  return ok;
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-build-'));
const at = (...names) => path.join(tmp, ...names);
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', cwd: tmp, maxBuffer: 1 << 28 });
const tool = (name, ...args) => run(process.execPath, [path.join(VIDEO, name), ...args]);
const said = (r) => `${r.stdout || ''}${r.stderr || ''}`;
const write = (name, text) => { fs.mkdirSync(path.dirname(at(name)), { recursive: true }); fs.writeFileSync(at(name), text); return name; };
const ffmpeg = (...args) => { const r = run('ffmpeg', ['-y', '-v', 'error', ...args]); if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`); };

// made-up material: pictures with something in them, a moving clip with sound, and a "voice" (bursts of a
// buzz the length of a phrase, with pauses between)
const picture = (name, size = '1400x1000', hue = 0) => { fs.mkdirSync(path.dirname(at(name)), { recursive: true }); ffmpeg('-f', 'lavfi', '-i', `testsrc2=s=${size}:d=0.1,hue=h=${hue}`, '-frames:v', '1', at(name)); return name; };
const VOICE = '0.35*sin(2*PI*150*t)*(0.6+0.4*sin(2*PI*3*t))+0.12*sin(2*PI*900*t)*sin(2*PI*5*t)';
const voice = (name, phrases) => { // phrases: [start, end] in seconds; the file ends half a second after the last
  fs.mkdirSync(path.dirname(at(name)), { recursive: true });
  const on = phrases.map(([a, b]) => `between(t,${a},${b})`).join('+');
  ffmpeg('-f', 'lavfi', '-i', `aevalsrc='(${VOICE})*(${on})':d=${phrases[phrases.length - 1][1] + 0.5}:s=48000`, '-ac', '1', at(name));
  return name;
};
const clip = (name, size, seconds, phrases) => {
  fs.mkdirSync(path.dirname(at(name)), { recursive: true });
  const sound = phrases ? ['-f', 'lavfi', '-i', `aevalsrc='(${VOICE})*(${phrases.map(([a, b]) => `between(t,${a},${b})`).join('+')})':d=${seconds}:s=48000`] : [];
  ffmpeg('-f', 'lavfi', '-i', `testsrc2=s=${size}:r=30:d=${seconds}`, ...sound, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', ...(phrases ? ['-c:a', 'aac'] : []), at(name));
  return name;
};

// a clip turned the way a phone does it: the picture stays on its side, and the track's matrix says to turn it
const turned = (name, height) => {
  const mp4 = fs.readFileSync(at(name));
  const matrix = mp4.indexOf('tkhd') + 44;
  [0, 0x10000, 0, 0xffff0000, 0, 0, height * 0x10000, 0, 0x40000000].forEach((v, i) => mp4.writeUInt32BE(v, matrix + 4 * i));
  fs.writeFileSync(at(name), mp4);
};

const level = (file) => {
  const err = run('ffmpeg', ['-hide_banner', '-nostats', '-i', at(file), '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr;
  const end = err.slice(err.lastIndexOf('Summary:'));
  return { lufs: parseFloat((/I:\s+(-?[\d.]+) LUFS/.exec(end) || [])[1]), peak: parseFloat((/Peak:\s+(-?[\d.]+) dBFS/.exec(end) || [])[1]) };
};
// the loudest sample between two times, in dB
const loudest = (file, a, b) => {
  const err = run('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(a), '-t', String(b - a), '-i', at(file), '-af', 'volumedetect', '-f', 'null', '-']).stderr;
  return parseFloat((/max_volume:\s+(-?[\d.]+|-inf) dB/.exec(err) || [])[1] || '-120');
};
const seconds = (file) => parseFloat(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', at(file)]).stdout);
// one frame at a small size: how many different grays it has says whether there's a picture in it
const shades = (file, t) => new Set(spawnSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', at(file), '-frames:v', '1', '-vf', 'scale=96:-2,format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 }).stdout).size;

/** What every page a builder writes has to do: pass its check, render a stretch, have its sound at the right level,
 *  and list its shots (how many of them there are). */
function works(name, page, [from, to], shots) {
  const lint = tool('render.js', page, '--check');
  check(`${name}: its page passes the layout check`, lint.status === 0, said(lint));
  const base = page.replace(/\.html$/, '');
  const sound = tool('render.js', page, `${base}.m4a`, '--audio-only', '--handoff');
  const l = sound.status === 0 ? level(`${base}.m4a`) : {};
  const listed = sound.status === 0 ? JSON.parse(fs.readFileSync(at(`${base}-timeline.json`), 'utf8')).shots : [];
  check(`${name}: its list of edits has every shot, each with a name`, listed.length === shots && listed.every((s) => s.name), `${shots} expected; ${JSON.stringify(listed)}`);
  check(`${name}: its soundtrack is at -14 LUFS, with its peaks under -1`, Math.abs(l.lufs + 14) < 1 && l.peak <= -0.9, `${l.lufs} LUFS, ${l.peak} dBTP ${said(sound)}`);
  const video = tool('render.js', page, `${base}.mp4`, '--draft', '--part', `${from}-${to}`);
  check(`${name}: a stretch of it renders, with a picture`, video.status === 0 && Math.abs(seconds(`${base}.mp4`) - (to - from)) < 0.12 && shades(`${base}.mp4`, (to - from) / 2) > 12, said(video));
}

const parts = {
  film() {
    check('film.js: a tempo snaps to a whole number of frames a beat', [90, 104, 118, 128].every((bpm) => Number.isInteger(+((60 * 30) / snapTempo(bpm).bpm).toFixed(3))));
    const keys = typeTimes('write this, please', 2, 'x');
    check('film.js: typing goes forward and takes the time it has', keys.length === 18 && keys[0] === 0 && keys.every((t, i) => !i || t > keys[i - 1]) && Math.abs(keys[17] - 2) < 0.01, keys.join(' '));
    const marks = [["It won't wait", 'It won’t wait'], ['"Fast" and *"safe"*', '“Fast” and *“safe”*'], ["'Sent.' | \"Posted.\"", '‘Sent.’ | “Posted.”'], ["the '90s, 'til 5 o'clock, rock 'n' roll", 'the ’90s, ’til 5 o’clock, rock ’n’ roll'],
      ['the "Top 10" list', 'the “Top 10” list'], [`"'Hi,' they said." 'Just "hi"'`, '“‘Hi,’ they said.” ‘Just “hi”’'], ['6\'2" tall, a 15" screen', '6\'2" tall, a 15" screen']];
    check('film.js: quotes are set as type, and feet and inches are left alone', marks.every(([from, to]) => typeset(from) === to), marks.map(([from]) => typeset(from)).join(' / '));
    for (const [list, why] of [
      ['1. Hello there. [loud]', 'an unknown tag'], ['1. Hello. [screen: nothing.png]', 'a missing file'], ['1. [push: sideways] Hello.', 'a push that goes nowhere'],
      ['1. Hello. [sfx: kazoo]', 'an unknown sound'], ['', 'a list with no shots'],
    ]) {
      write('film/bad.md', `---\ntitle: Bad\n---\n${list}\n`);
      const r = tool('film.js', 'film/bad.md', '--no-check');
      check(`film.js: ${why} is refused, with a reason`, r.status === 2 && r.stderr.length > 10 && !/\n\s+at /.test(r.stderr), said(r));
    }
    picture('film/screen.png', '1440x900');
    clip('film/clip.mp4', '640x360', 3);
    write('film/doc.html', '<style>:scope{padding:60px;font:500 44px sans-serif} img{width:120px}</style><h2>Notes</h2><img src="screen.png"><p data-stream="30">Written out a word at a time, behind the cursor.</p>');
    write('film/shots.md', `---
title: Tidewater
format: landscape
music: percussion
bpm: 112
---
1. You built it. [2]
2. Posts. / Ads. / Emails. [1,.5,.5]
3. [type: write this week's posts] [5] [hush]
4. It's *done*. [2]
5. [screen: screen.png focus=30,40 zoom=1.8] [mark: 20,20,30,8 @1] [2] [name: The dashboard]
6. [screen: clip.mp4 zoom=1.2] [click: 50,50 @1] [2]
7. [screen: doc.html size=900x700] [push] [2]
8. Nothing posts | until you say yes. [small] [hush] [3]
9. Every tool in one place. [end] [run: npm install tidewater ;; npx tidewater] [note: Free] [8]
`);
    const listed = tool('film.js', 'film/shots.md', '--list');
    check('film.js: --list prints the timeline and writes nothing', listed.status === 0 && /drop/.test(listed.stdout) && !fs.existsSync(at('film/shots.html')), said(listed));
    for (const format of ['landscape', 'portrait', 'square']) {
      const page = format === 'landscape' ? 'film/shots.html' : `film/shots-${format}.html`;
      const r = tool('film.js', 'film/shots.md', '--format', format);
      check(`film.js: the ${format} page builds, and passes the layout check`, r.status === 0 && fs.existsSync(at(page)) && /No layout problems/.test(r.stdout), said(r));
    }
    const built = fs.readFileSync(at('film/shots.html'), 'utf8');
    check('film.js: words are set with real apostrophes, and a typed prompt with the key you press', built.includes('data-text="It’s *done*."') && /<i [^>]*>'<\/i>/.test(built) && !/<i [^>]*>’<\/i>/.test(built));
    // the check really looks at film type, which drifts for its whole shot
    write('film/broken.html', fs.readFileSync(at('film/shots.html'), 'utf8').replace(/(\.fit \{ position: absolute; left: )\d+px/, '$1-40px'));
    const broken = tool('render.js', 'film/broken.html', '--check');
    check('film.js: type pushed off the frame is caught', broken.status !== 0 && /"Ads\." outside the safe zone/.test(said(broken)), said(broken));

    const sound = tool('render.js', 'film/shots.html', 'film/shots.m4a', '--audio-only', '--handoff');
    const file = at('film/shots-timeline.json');
    if (!check('film.js: the handoff writes the list of edits, the moments, and the stems', sound.status === 0 && fs.existsSync(file) && ['shots.edl', 'shots-music.wav', 'shots-effects.wav'].every((f) => fs.existsSync(at('film', f))), said(sound))) return;
    const line = JSON.parse(fs.readFileSync(file, 'utf8'));
    const beat = 60 / line.music.bpm;
    const off = line.shots.map((s) => { const b = s.start / beat; return Math.abs(b * 2 - Math.round(b * 2)) / 2 * beat; });
    check('film.js: every cut is on the beat or halfway between two', Math.max(...off) < 0.003, off.map((x) => x.toFixed(4)).join(' '));
    check('film.js: the shots follow each other to the end', line.shots.length === 11 && line.shots.every((s, i) => !i || s.start === line.shots[i - 1].end) && Math.abs(line.shots[10].end - line.duration) < 0.01, JSON.stringify(line.shots));
    check('film.js: a shot is listed by its words or its [name: ...]', line.shots[0].name === 'You built it.' && line.shots.some((s) => s.name === 'The dashboard'), line.shots.map((s) => s.name).join(', '));
    const edl = fs.readFileSync(at('film/shots.edl'), 'utf8').match(/^\d{3} .*$/gm) || [];
    check('film.js: the EDL has one event a shot, each starting where the last ended', edl.length === 11 && edl.every((x, i) => !i || x.trim().split(/\s+/)[4] === edl[i - 1].trim().split(/\s+/)[5]), edl.join('\n'));
    const [stop] = line.music.stops;
    check('film.js: the music is silent through a full stop, and the keys are heard', loudest('film/shots-music.wav', stop[0] + 0.6, stop[1] - 0.05) < -45 && loudest('film/shots-effects.wav', stop[0], stop[1]) > -30, `${loudest('film/shots-music.wav', stop[0] + 0.6, stop[1] - 0.05)} and ${loudest('film/shots-effects.wav', stop[0], stop[1])} dB`);
    const hits = line.shots.slice(0, 4).map((s) => Math.min(...line.music.notes.filter((n) => n.strength > 0.5).map((n) => Math.abs(n.time - s.start))));
    check('film.js: the music hits on every cut of the hook', Math.max(...hits) < 0.04, hits.join(' '));
    works('film.js', 'film/shots.html', [line.shots[7].start - 0.3, line.shots[7].start + 0.5], 11);
    const refused = tool('render.js', 'film/shots.html', 'film/x.mp4', '--part', '3-900');
    check('render.js: a part past the end is refused', refused.status === 2 && !fs.existsSync(at('film/x.mp4')), said(refused));
  },

  // a film told in 3D pictures ([3d: run ...]), and one told in words, which is told so
  pictures() {
    const world = fs.readFileSync(path.join(VIDEO, 'templates', 'world.py'), 'utf8');
    const table = /const RUN_ACTS = (\{[^}]+\});/.exec(world);
    check('film.js and the 3D run agree on how long each act is', !!table && JSON.stringify(new Function(`return ${table[1]}`)()) === JSON.stringify(RUN_ACTS), table && table[1]);
    const ends = (o, beats) => { const acts = runActs(o, beats); return [acts.map((a) => a[0]).join(' '), acts.every((a, i) => a[1] === (i ? acts[i - 1][1] + acts[i - 1][2] : 0)), acts[acts.length - 1][1] + acts[acts.length - 1][2]]; };
    const all = ends({}), few = ends({ stops: 'ask,machine,stamp', count: '3' }), week = ends({ stops: 'ask,machine,stamp,week', count: '3' });
    check('film.js: the run\'s acts follow each other, and three things are made sooner than seven', all[1] && few[1] && all[0] === 'pile ask smash machine make gate launch' && few[0] === 'ask machine make' && few[2] === 17 && week[2] === 21, JSON.stringify([all, few, week]));
    for (const [name, hue] of [['a', 0], ['b', 90], ['c', 200]]) picture(`run/${name}.jpg`, '640x800', hue);
    const head = '---\ntitle: Tidewater\nformat: landscape\nmusic: percussion\nbpm: 112\naccent: #1f4fd8\n---\n';
    write('run/wordy.md', `${head}1. You built it. [2]\n2. Now sell it. [2]\n3. Every single day. [2]\n4. [type: write this week's posts] [5]\n5. [screen: a.jpg zoom=1.2] [2]\n6. Every tool in one place. [end] [8]\n`);
    const wordy = tool('film.js', 'run/wordy.md', '--list');
    check('film.js: --list says how much of a film is words, and when it\'s too many', wordy.status === 0 && /words on a plain ground 9\d%/.test(wordy.stdout) && /in a row/.test(said(wordy)), said(wordy));
    for (const [list, why] of [
      ['1. [3d: rocket]', 'a 3D scene that isn\'t there'], ['1. [3d: run stops=ask,fly]', 'a stop the run hasn\'t got'], ['1. [3d: run src=nothing.jpg]', 'a picture that isn\'t there'], ['1. [3d: terminal lines="$ ls"]', 'a scene that isn\'t drawn in 3D'],
    ]) {
      write('run/bad.md', `${head}${list}\n2. That's it. [end] [8]\n`);
      const r = tool('film.js', 'run/bad.md', '--no-check');
      check(`film.js: ${why} is refused, with a reason`, r.status === 2 && r.stderr.length > 10 && !/\n\s+at /.test(r.stderr), said(r));
    }
    write('run/shots.md', `${head}1. [3d: run stops=ask,machine,stamp count=3 ask="write this week's posts" src=a.jpg,b.jpg,c.jpg] [name: One in, three out]\n2. The first one. [screen: a.jpg zoom=1.2] [4] [hit]\n3. Every tool in one place. [end] [6]\n`);
    for (const format of ['landscape', 'portrait']) {
      const r = tool('film.js', 'run/shots.md', '--format', format, '--out', `run/${format}.html`);
      check(`film.js: a ${format} film told in 3D builds, and passes the layout check`, r.status === 0 && /No layout problems/.test(r.stdout) && !/more than a third|in a row/.test(said(r)), said(r));
    }
    works('film.js (3D)', 'run/landscape.html', [7, 7.5], 3);
    const line = JSON.parse(fs.readFileSync(at('run/landscape-timeline.json'), 'utf8'));
    const beat = 60 / line.music.bpm, [stop] = line.music.stops;
    check('film.js: the music stops while the run\'s line is typed, and comes in when the machine starts', !!stop && stop[0] < beat && Math.abs(stop[1] - 8 * beat) < 0.01 && loudest('run/landscape-music.wav', stop[0] + 0.6, stop[1] - 0.05) < -45 && loudest('run/landscape-music.wav', stop[1], stop[1] + 2) > -30,
      `${JSON.stringify(line.music.stops)}, ${loudest('run/landscape-music.wav', stop[0] + 0.6, stop[1] - 0.05)} and ${loudest('run/landscape-music.wav', stop[1], stop[1] + 2)} dB`);
    check('film.js: the run cues its own sounds', line.effects.filter((e) => e.time < 17 * beat).length > 8, JSON.stringify(line.effects.length));
  },

  // a YouTube script: chapters, an end screen the last line plays over, and a thumbnail
  async youtube() {
    const at0 = (...starts) => chapterList(starts.map(([start, chapter]) => ({ start, chapter })), 60);
    const good = at0([0.2, 'The result'], [12.7, 'Collect'], [20, ''], [30.1, 'Sort']);
    check('compose.js: chapters start at 0:00, on whole seconds', !good.notes.length && JSON.stringify(good.list.map((c) => c.at)) === '[0,12,30]', JSON.stringify(good));
    check('compose.js: a late first chapter gets one before it', at0([0, ''], [15, 'Collect'], [30, 'Sort']).list[0].title === 'Intro');
    check('compose.js: chapters YouTube would drop are named', at0([0, 'One'], [4, 'Two'], [30, 'Three']).notes.some((n) => /"One" lasts 4s/.test(n)) && at0([0, 'One'], [30, 'Two']).notes.some((n) => /three or more/.test(n)));
    voice('assets/take-1.wav', [[0.2, 1.1], [1.5, 2.9]]);
    voice('assets/take-2.wav', [[0.2, 2.9]]);
    voice('assets/take-3.wav', [[0.2, 2.6]]);
    picture('assets/desk.png', '1600x1000');
    picture('assets/street.png', '1600x1000', 120);
    write('tube.md', '---\ntitle: a month of posts\nformat: youtube\ncta: Email next\nrecordings: assets/take-{n}.wav\nmusic: mallets\nthumbnail: assets/street.png | *One* hour\nend-screen: 6\n---\n1. This is a month of posts, and it took an hour. [chapter: The result] [bg: assets/desk.png]\n2. Get every idea out of your head first. [chapter: Collect] [bg: assets/street.png]\n3. That is all of it, so go and plan yours. [bg: assets/desk.png]\n');
    const r = tool('compose.js', 'tube.md', '--out', 'tube.html', '--no-media', '--no-check');
    if (!check('compose.js: a YouTube page builds from a script and three takes', r.status === 0 && fs.existsSync(at('tube.html')), said(r))) return;
    const html = fs.readFileSync(at('tube.html'), 'utf8');
    check('compose.js: it\'s 1920x1080, with a name for each chapter and places on the end screen', /data-size="1920x1080"/.test(html) && (html.match(/class="chap"/g) || []).length === 2 && /class="slot l"/.test(html) && /class="slot r"/.test(html));
    check('compose.js: the chapters are written for the description', fs.existsSync(at('tube.chapters.txt')) && /^0:00 The result\n0:0\d Collect\n$/.test(fs.readFileSync(at('tube.chapters.txt'), 'utf8')), said(r));
    const size = fs.existsSync(at('tube-thumbnail.jpg')) && sizeOf(at('tube-thumbnail.jpg'));
    check('thumbnail.js: the thumbnail is 1280x720 and under 2 MB', size && size.w === 1280 && size.h === 720 && fs.statSync(at('tube-thumbnail.jpg')).size < 2e6, JSON.stringify(size));
    works('compose.js (YouTube)', 'tube.html', [0, 1.5], 3);
    // a bright clip behind the subtitles: they can still be read, and none of the clip is cut off
    ffmpeg('-f', 'lavfi', '-i', 'color=white:s=1280x720:r=30:d=1', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', at('assets/bright.mp4'));
    write('bright.md', fs.readFileSync(at('tube.md'), 'utf8').replace('assets/desk.png', 'assets/bright.mp4'));
    const lit = tool('compose.js', 'bright.md', '--out', 'bright.html', '--no-media');
    const slot = (/<div class="bg[^>]*>(?=\s*<video[^>]*bright\.mp4)/.exec(fs.existsSync(at('bright.html')) ? fs.readFileSync(at('bright.html'), 'utf8') : '') || [''])[0];
    check('compose.js: a YouTube video\'s subtitles can be read over a bright clip, and the clip plays whole, once', lit.status === 0 && !/Contrast:|very bright/.test(said(lit)) && /--kb:none/.test(slot) && /bright\.mp4"[^>]* data-loop="false"/.test(fs.readFileSync(at('bright.html'), 'utf8')) && /bright\.mp4 \(line 1\) runs out [\d.]+s early/.test(said(lit)), `${slot}\n${said(lit)}`);
    const long = tool('thumbnail.js', 'assets/desk.png', 'far too many words to read', 'long.jpg');
    check('thumbnail.js: too many words are pointed out', long.status === 0 && /6 words/.test(said(long)), said(long));
    clip('assets/clip.mp4', '640x360', 2);
    const frame = tool('thumbnail.js', 'assets/clip.mp4@1', '', 'frame.jpg');
    check('thumbnail.js: it takes a frame of a video, and no words', frame.status === 0 && fs.statSync(at('frame.jpg')).size > 20000 && /only 640px wide/.test(said(frame)), said(frame));
    const none = tool('thumbnail.js', 'assets/none.png', 'One hour', 'none.jpg');
    check('thumbnail.js: a missing picture is refused, with a reason', none.status !== 0 && /none\.png/.test(said(none)) && !/\n\s+at /.test(none.stderr), said(none));

    // what's made for 16:9 is made for 9:16 too, and is there from the first frame
    const templates = path.join(VIDEO, 'templates');
    const source = (name) => fs.readFileSync(path.join(templates, name), 'utf8');
    const wide = fs.readdirSync(templates).filter((f) => /<body[^>]*data-size="1920x1080"/.test(source(f.endsWith('.html') ? f : 'promo.html')));
    const twin = (f) => (/-wide\.html$/.test(f) ? f.replace('-wide', '-tall') : f.replace('.html', '-tall.html'));
    const alone = wide.filter((f) => !fs.existsSync(path.join(templates, twin(f))) || !/<body[^>]*data-size="1080x1920"/.test(source(twin(f))));
    check('templates: every 16:9 one has its 9:16 twin', wide.length >= 7 && !alone.length, alone.join(', ') || `${wide.length} of them`);
    const ads = wide.filter((f) => f.startsWith('ad-')).flatMap((f) => [f, twin(f)]);
    const lost = ads.filter((f) => !/id="logo"/.test(source(f)) || !/class="btn"/.test(source(f)) || !(Number(/data-duration="([\d.]+)"/.exec(source(f))[1]) <= 30));
    check('templates: every ad has a logo to swap, a button, and is 30 seconds or less', ads.length >= 12 && !lost.length, lost.join(', '));
    // while a picture comes in, the one before it is still there under it
    const browser = await R.launchBrowser(R.loadPlaywright().chromium);
    const bare = [];
    for (const f of wide.flatMap((w) => [w, twin(w)])) {
      const { page } = await R.preparePage(browser, path.join(templates, f), {}, null);
      const starts = await page.evaluate(() => [...document.querySelectorAll('.pic')].slice(1).map((el) => parseFloat(el.style.getPropertyValue('--in'))));
      for (const t of starts) {
        await R.seek(page, t + 0.02); // halfway through a wipe, and just after a plain cut
        const seen = await page.evaluate(() => [...document.querySelectorAll('.pic')].filter((el) => getComputedStyle(el).visibility !== 'hidden').length);
        if (seen < 2) bare.push(`${f} at ${t}s`);
      }
      await page.close();
    }
    await browser.close();
    check('templates: a picture stays until the next one has covered it', !bare.length, bare.join(', '));
    const start = (name, edit) => {
      write(name, edit(source('youtube.html')).replace(/data-duration="\d+"/, 'data-duration="2"'));
      return said(tool('render.js', name, '--check'));
    };
    const [there, late] = [start('start.html', (h) => h), start('late.html', (h) => h.replace('class="pic now', 'class="pic'))];
    check('render.js --check: a first picture that isn\'t on the first frame is pointed out', !/isn't on the first frame/.test(there) && /isn't on the first frame/.test(late), late);
  },

  compose() {
    voice('assets/take-1.wav', [[0.2, 1.1], [1.5, 2.3]]);
    voice('assets/take-2.wav', [[0.2, 1.9]]);
    voice('assets/take-3.wav', [[0.2, 1.6]]);
    picture('assets/desk.png', '1200x1600');
    picture('assets/street.png', '1200x1600', 120);
    for (const [name, more] of [['photo', ''], ['pixel', 'style: pixel\n']]) {
      write(`${name}.md`, `---\ntitle: late invoices\nhook: you lose money here\ncta: one habit a week\nrecordings: assets/take-{n}.wav\nmusic: lofi\n${more}---\n1. Most freelancers lose *money* on late invoices. ${more ? '' : '[bg: assets/desk.png]'}\n2. Send it the day the work ends. ${more ? '' : '[bg: assets/street.png]'}\n3. Follow for one habit a week. ${more ? '' : '[bg: assets/desk.png]'}\n`);
      const r = tool('compose.js', `${name}.md`, '--out', `${name}.html`, '--no-media', '--no-check');
      if (check(`compose.js: a ${name} page builds from a script and three takes`, r.status === 0 && fs.existsSync(at(`${name}.html`)), said(r))) works(`compose.js (${name})`, `${name}.html`, [0, 2.4], 3);
    }
    const srt = fs.existsSync(at('photo.srt')) ? fs.readFileSync(at('photo.srt'), 'utf8') : 'no photo.srt';
    check('compose.js: the first line is captioned, all of it', /Most/.test(srt) && /invoices/.test(srt), srt);
  },

  // graphics on a script's lines, the way a skill writes them: at a second, and on a word that's said.
  // compose.js times the word itself in one edit and leaves it to render.js in the other
  graphics() {
    voice('assets/take-1.wav', [[0.2, 1.1], [1.5, 3.4]]);
    voice('assets/take-2.wav', [[0.2, 3.6]]);
    for (const [edit, who] of [['fast', 'compose.js'], ['clean', 'render.js']]) {
      const base = `gfx-${edit}`;
      write(`${base}.md`, `---
title: late invoices
recordings: assets/take-{n}.wav
music: none
edit: ${edit}
---
1. Most freelancers lose real money on late invoices. [gfx: stamp "Late" @money +2.5 sfx=impact] [gfx: cursor 30%,40% @money sfx=click] [gfx: chips "Call" "Email" "Wait" style=check @money sfx=tick]
2. Send it the day the work ends every time. [gfx: ticker "$1,599" "$1,679" @"the work" +3 sfx=ticks] [gfx: icon check 75%,30% @"the work" sfx=pop] [gfx: text "Same day" anim=type size=m @0.2 sfx=typing] [gfx: cursor 60%,30% @1 sfx=tap]
`);
      const r = tool('compose.js', `${base}.md`, '--out', `${base}.html`, '--no-media', '--no-check');
      if (!check(`graphics timed by ${who}: the page builds`, r.status === 0 && fs.existsSync(at(`${base}.html`)) && /data-word="money"/.test(fs.readFileSync(at(`${base}.html`), 'utf8')) === (who === 'render.js'), said(r))) continue;
      const second = parseFloat((/data-voice="assets\/take-2\.wav" style="--voice:([\d.]+)s/.exec(fs.readFileSync(at(`${base}.html`), 'utf8')) || [])[1]);
      const sound = tool('render.js', `${base}.html`, `${base}.m4a`, '--audio-only', '--handoff');
      const file = at(`${base}-timeline.json`);
      if (!check(`graphics timed by ${who}: the soundtrack renders, every word found and every sound placed`, sound.status === 0 && fs.existsSync(file) && !/isn't said|unknown sound|has no --/.test(said(sound)), said(sound))) continue;
      const cues = JSON.parse(fs.readFileSync(file, 'utf8')).effects;
      const when = (name, from = 0, to = 99) => cues.filter((c) => c.sound === name && c.time >= from && c.time < to).map((c) => c.time);
      const list = `${cues.map((c) => `${c.sound} ${c.time}`).join(', ')}; line 2 at ${second}`;
      const near = (a, b) => Math.abs(a - b) < 0.012;
      const [word] = when('impact', 0.3, second - 0.1);
      const ticks = when('tick', 0, second);
      const [work] = when('pop');
      check(`graphics timed by ${who}: one on a word waits for the word`, word > 1 && word < second - 0.5, list);
      check(`graphics timed by ${who}: a click is heard on the tap, not on the word`, when('click').length === 1 && near(when('click')[0], word + 0.62), list);
      check(`graphics timed by ${who}: a checklist ticks once an item, as each one lands`, ticks.length === 3 && ticks.every((t, k) => near(t, word + k * 0.28)), list);
      check(`graphics timed by ${who}: a counting number ticks from when it starts counting`, when('ticks').length === 1 && work > second + 0.5 && near(when('ticks')[0], work + 0.45), list);
      check(`graphics timed by ${who}: one at a second sounds at that second`, near(when('typing')[0], second + 0.2) && near(when('tap')[0], second + 1.62), list);
    }
  },

  // the music thinned out ([quiet]) or stopped ([hush]) under one line, or one shot: made here, or licensed
  stops() {
    [[[0.2, 1.7]], [[0.2, 2.4]], [[0.2, 1.8]], [[0.2, 1.9]], [[0.2, 2.6]]].forEach((phrases, i) => voice(`assets/take-${i + 1}.wav`, phrases));
    const { music } = buildSoundtrack([], { duration: 30, music: 'house', bpm: 120, drop: 0, cuts: [], hits: [] });
    fs.writeFileSync(at('track.f32'), Buffer.from(Float32Array.from({ length: music.L.length * 2 }, (_, i) => (i % 2 ? music.R : music.L)[i >> 1] * 0.5).buffer));
    ffmpeg('-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', at('track.f32'), at('assets/track.wav'));
    const average = (file, a, b) => parseFloat((/mean_volume:\s+(-?[\d.]+|-inf) dB/.exec(run('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(a), '-t', String(b - a), '-i', at(file), '-af', 'volumedetect', '-f', 'null', '-']).stderr) || [])[1] || '-120');
    const attr = (html, name) => (new RegExp(`<body[^>]*\\sdata-${name}="([^"]*)"`).exec(html) || [])[1];
    const windows = (html, name) => (attr(html, name) || '').split(',').filter(Boolean).map((w) => w.split('-').map(Number));

    for (const [name, style, tags] of [
      ['made', 'percussion', ['', '', ' [quiet]', ' [hush]', '']],
      ['licensed', 'assets/track.wav', [' [hush]', '', ' [quiet]', ' [hush]', '']],
    ]) {
      const lines = ['Most freelancers get paid late.', 'They wait until the end of the month to ask.', 'Then they forget.', 'Nobody gets paid.', 'Send it the day the work ends and it stops.'];
      write(`${name}.md`, `---\ntitle: late invoices\nrecordings: assets/take-{n}.wav\nmusic: ${style}\n---\n${lines.map((l, i) => `${i + 1}. ${l}${tags[i]}`).join('\n')}\n`);
      const r = tool('compose.js', `${name}.md`, '--out', `${name}.html`, '--no-media', '--no-check');
      const html = fs.existsSync(at(`${name}.html`)) ? fs.readFileSync(at(`${name}.html`), 'utf8') : '';
      if (!check(`compose.js: a script with [quiet] and [hush] builds, over ${name} music`, r.status === 0 && html && !/\[(quiet|hush)/i.test(html.slice(html.indexOf('</head>'))), said(r))) continue;
      const says = [...html.matchAll(/data-voice="assets\/take-\d\.wav" style="--voice:([\d.]+)s/g)].map((m) => +m[1]);
      const [[thinFrom, thinTo]] = windows(html, 'break');
      const [[stopFrom, stopTo]] = windows(html, 'hush');
      check(`over ${name} music, each lasts from its line's cut to the next, and nobody talks over the edges`, windows(html, 'break').length === 1 && windows(html, 'hush').length === 1 && thinFrom === says[2] && thinTo === says[3] && stopFrom === says[3] && stopTo === says[4], `quiet ${thinFrom} to ${thinTo}, stop ${stopFrom} to ${stopTo}, lines at ${says.join(' ')}`);
      const sound = tool('render.js', `${name}.html`, `${name}.m4a`, '--audio-only', '--stems');
      if (!check(`the soundtrack over ${name} music renders`, sound.status === 0 && !/Warning/.test(said(sound)), said(sound))) continue;
      const [before, thin, stop, after] = [[says[1] + 0.3, says[2] - 0.5], [thinFrom + 0.2, thinTo - 0.5], [stopFrom + (name === 'made' ? 0.55 : 0.15), stopTo - 0.05], [stopTo, says[4] + 2]].map(([a, b]) => average(`${name}-music.wav`, a, b));
      check(`${name} music is thinner under the quiet line, silent under the hushed one, and back whole after`, before - thin > 3 && before - thin < 22 && stop < -60 && after > before - 3, `${before} dB, ${thin} quiet, ${stop} stopped, ${after} after`);
      if (name === 'licensed') {
        const drop = parseFloat(attr(html, 'drop'));
        const [held, landed] = [average('licensed-music.wav', 0, drop - 0.05), average('licensed-music.wav', drop, drop + 1)];
        check('[hush] on the first line holds a licensed track back until the drop', held < -60 && landed > -40, `${held} dB, then ${landed}`);
      }
    }

    // which part of a licensed track the video gets: one with enough of the song left after it
    const starts = (lifts, need) => {
      const track = { duration: 60, beats: Array.from({ length: 119 }, (_, i) => 0.5 * i + 0.1), bars: Array.from({ length: 30 }, (_, i) => 2 * i + 0.1), lifts: lifts.map((time) => ({ time, rise: 6 })) };
      const notes = alignTrack(track, { align: 2.3, need });
      return `${track.musicStart} ${notes.length}`;
    };
    const got = [starts([30.1, 12.1], 20), starts([52.1, 16.1], 20), starts([52.1, 1.1], 20), starts([], 20), starts([52.1, 16.1], 90)];
    check('a licensed track starts where its biggest lift lands on the cut, unless that leaves too little of it to play', got.join(', ') === '27.8 0, 13.8 0, 1.8 1, 1.8 1, 1.8 1', got.join(', '));

    // a montage: a clip that keeps its own sound gets the room to itself, and a stop on the last shot ends
    // with the last hit
    ['a', 'b', 'c'].forEach((x, i) => picture(`assets/${x}.jpg`, '1600x2400', i * 100));
    clip('assets/talk.mp4', '720x1280', 5, [[0.3, 2.2]]);
    write('walk.md', '---\ntitle: 42 maple st\nkind: property\nhook: just listed\ncta: book a showing\nmusic: soul\nvoice: none\ndepth: off\npace: 4 beats\n---\n1. assets/a.jpg  The front\n2. assets/b.jpg  The hall\n3. assets/talk.mp4  Meet Dana  [sound] [hush]\n4. assets/c.jpg  The kitchen\n5. assets/a.jpg  The yard  [quiet]\n6. assets/b.jpg  The door  [hush]\n');
    const r = tool('montage.js', 'walk.md', '--no-check');
    const html = fs.existsSync(at('walk.html')) ? fs.readFileSync(at('walk.html'), 'utf8') : '';
    const shots = [...html.matchAll(/<!-- shot \d+, ([\d.]+)–([\d.]+)s:/g)].map((m) => [+m[1], +m[2]]);
    const stopped = windows(html, 'hush');
    if (!check('montage.js: a shot\'s stop lasts as long as the shot, and one on the last shot ends with the last hit', r.status === 0 && shots.length === 6 && !/unknown tag/.test(said(r))
      && JSON.stringify(stopped) === JSON.stringify([shots[2], [shots[5][0], parseFloat(attr(html, 'end'))]]) && JSON.stringify(windows(html, 'break')) === JSON.stringify([shots[4]]) && attr(html, 'end') < shots[5][1] - 0.4, `${JSON.stringify(stopped)} to ${attr(html, 'end')} for ${JSON.stringify(shots)} ${said(r)}`)) return;
    const sound = tool('render.js', 'walk.html', 'walk.m4a', '--audio-only', '--handoff');
    const line = fs.existsSync(at('walk-timeline.json')) ? JSON.parse(fs.readFileSync(at('walk-timeline.json'), 'utf8')) : { music: {} };
    const end = line.music.end;
    const [talking, whole, quiet, last, hit] = [[shots[2][0] + 0.9, shots[2][1] - 0.05], [shots[3][0], shots[3][1] - 0.05], [shots[4][0] + 0.2, shots[4][1] - 0.4], [shots[5][0] + 0.9, end - 0.05], [end, end + 0.4]].map(([a, b]) => average('walk-music.wav', a, b));
    check('and the music does that: gone under the talking, thinner on the quiet shot, one last hit after the stop', sound.status === 0 && Math.abs(end - stopped[1][1]) < 0.02 && talking < -60 && whole - quiet > 3 && last < -60 && hit > whole - 3, `${talking} dB talking, ${whole} whole, ${quiet} quiet, ${last} before the last hit at ${end}, ${hit} on it; ${said(sound)}`);
    check('while the clip is heard', loudest('walk.m4a', shots[2][0] + 0.4, shots[2][1]) > -20, loudest('walk.m4a', shots[2][0] + 0.4, shots[2][1]));
  },

  montage() {
    ['a', 'b', 'c'].forEach((x, i) => picture(`shoot/${x}.jpg`, i === 1 ? '1800x2600' : '3600x2400', i * 100));
    clip('shoot/d.mp4', '720x1280', 5, [[0.5, 1.5], [2, 3.4]]);
    const seen = tool('montage.js', 'inspect', 'shoot', '--slug', 'maple', '--out', '.');
    const list = fs.readdirSync(tmp).find((f) => /-maple\.md$/.test(f));
    if (!check('montage.js: inspect brings the files in and starts a script', seen.status === 0 && !!list && fs.existsSync(at('assets/maple-04.mp4')), said(seen))) return;
    write('maple.md', `---\ntitle: 42 maple st\nkind: property\nhook: just listed\nprice: $1\nspecs: 4 bd\ncta: book a showing · link in bio\nmusic: acoustic\nvoice: none\ndepth: off\npace: 2 beats\n---\n1. assets/maple-01.jpg  The front  [move: pull-out]\n2. assets/maple-02.jpg  The hall  [move: pan-up] [transition: whip]\n3. assets/maple-04.mp4  The yard  [from: 1]\n4. assets/maple-03.jpg  The kitchen  [facts]\n`);
    const r = tool('montage.js', 'maple.md', '--no-check');
    if (check('montage.js: the page builds', r.status === 0 && fs.existsSync(at('maple.html')), said(r))) {
      works('montage.js', 'maple.html', [0.8, 2], 4);
      check('montage.js: a closing line too long for one line breaks at its dot', fs.readFileSync(at('maple.html'), 'utf8').includes('<span>book a showing<br>link in bio</span>'));
    }
    const short = closingLine('new · link in bio') === 'new · link in bio' && closingLine('free on GitHub · link in bio', 1920) === 'free on GitHub · link in bio';
    check('and one that fits keeps it', short);
  },

  cut() {
    clip('take.mp4', '1280x720', 8, [[0.4, 1.8], [3, 4.4], [5.6, 7.2]]);
    turned('take.mp4', 720); // filmed on a phone held upright
    const r = tool('cut.js', 'take.mp4', '--text', 'We rebuilt invoicing from *scratch*. It took a whole year. Try it this week.', '--hook', 'we rebuilt it', '--page', 'talk.html');
    if (!check('cut.js: the page builds, with the pauses out', r.status === 0 && fs.existsSync(at('talk.html')), said(r))) return;
    const cut = fs.readdirSync(at('assets')).find((f) => /cut\.mp4$/.test(f));
    check('cut.js: the take is shorter without its pauses', cut && seconds(`assets/${cut}`) < 6.6 && seconds(`assets/${cut}`) > 4, cut && seconds(`assets/${cut}`));
    const size = cut && sizeOf(at('assets', cut));
    check('cut.js: a take filmed upright stays upright', size && size.w === 720 && size.h === 1280, JSON.stringify(size));
    works('cut.js', 'talk.html', [0.5, 1.3], 3);
    // a cutaway under the talking: how much of the frame is it, a frame before and after each end
    ffmpeg('-f', 'lavfi', '-i', 'color=white:s=1080x1920', '-frames:v', '1', at('assets/white.png'));
    for (const [edit, how] of [['fast', 'a whip'], ['clean', 'a crossfade']]) {
      const page = `away-${edit}.html`;
      const away = tool('cut.js', 'take.mp4', '--text', 'We rebuilt invoicing from *scratch*. It took a whole year. Try it this week.', '--edit', edit, '--broll', 'assets/white.png@2+1', '--page', page);
      const times = [1.4, 2 - 1 / 30, 2 + 1 / 30, 2.5, 3 - 1 / 30, 3 + 1 / 30, 3.6];
      const stills = tool('render.js', page, '--stills', times.join(','), '--outdir', `away-${edit}`);
      const light = times.map((t) => run('ffmpeg', ['-v', 'info', '-i', at(`away-${edit}/still_${t.toFixed(2)}s.png`), '-vf', 'crop=iw:ih/3:0:ih/4,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-']).stderr.match(/YAVG=([\d.]+)/)?.[1] / 255);
      const share = light.map((v, i) => (v - light[i < 4 ? 0 : 6]) / (light[3] - light[i < 4 ? 0 : 6]));
      check(`cut.js: a cutaway on ${how} is seen on its word, and gone at its end`, away.status === 0 && stills.status === 0 && share[1] < 0.5 && share[2] > 0.5 && share[4] > 0.5 && share[5] < 0.5, `${share.map((x) => x.toFixed(2)).join(' ')} ${said(away)} ${said(stills)}`);
      if (edit !== 'fast') continue;
      const list = tool('render.js', page, `away-${edit}.m4a`, '--audio-only', '--handoff');
      const shots = list.status === 0 ? JSON.parse(fs.readFileSync(at(`away-${edit}-timeline.json`), 'utf8')).shots : [];
      check('cut.js: the list of edits has the cutaway, and the cut back to the take', [2, 3].every((t) => shots.some((s) => Math.abs(s.start - t) < 0.02 && s.name)), JSON.stringify(shots));
    }
  },

  card() {
    clip('assets/demo.mp4', '1280x720', 6, [[0.2, 2.2], [2.8, 5.2]]);
    write('card.md', '---\nvideo: assets/demo.mp4\nhook: Will it *fit*?\nbrand: Acme\ntagline: See it first.\ncta: Try it\nurl: acme.example\n---\n1. 0 [zoom: 100,80,900,506]\n2. 2.5 They *return* it. [anim: pop] [gfx: icon cross 72%,44% @0.4 color=red]\n3. 4.2 - [shake]\n');
    const r = tool('card.js', 'card.md', '--no-check');
    if (check('card.js: the page builds', r.status === 0 && fs.existsSync(at('card.html')), said(r))) works('card.js', 'card.html', [2.2, 3.2], 3);
    // a silent screen recording gets music, which comes in on the first zoom and hits on the end card
    ffmpeg('-i', at('assets/demo.mp4'), '-an', '-c:v', 'copy', at('assets/quiet.mp4'));
    write('quiet.md', fs.readFileSync(at('card.md'), 'utf8').replace('demo.mp4', 'quiet.mp4'));
    const quiet = tool('card.js', 'quiet.md', '--no-check');
    const sound = tool('render.js', 'quiet.html', 'quiet.m4a', '--audio-only', '--handoff');
    const line = sound.status === 0 ? JSON.parse(fs.readFileSync(at('quiet-timeline.json'), 'utf8')) : { shots: [], music: {} };
    const beat = 60 / line.music.bpm;
    const off = line.shots.slice(1).map((s) => { const n = (s.start - line.music.drop) / beat; return Math.abs(n - Math.round(n)) * beat; });
    check('card.js: a silent recording gets music that keeps time with its cuts', quiet.status === 0 && off.length === 2 && Math.max(...off) < 0.045, `${off.map((x) => x.toFixed(3)).join(' ')} at ${line.music.bpm} bpm ${said(quiet)} ${said(sound)}`);
  },

  // the plugin as someone uses it once it's set up: a brand's colors, logo, handle, and hook
  brand() {
    write('blank.md', '## Sonic Identity\n- Genre: soul\n- Tempo:\n- Key: C major\n- Hook: \n- Energy: 3\n\n## Visual Identity\n- Accent: #2f6fed\n- Font:\n- Logo: \n- Handle: @tidewater\n');
    const [look, sound] = [require(path.join(VIDEO, 'brand')).visualIdentity(at('blank.md')), require(path.join(VIDEO, 'compose')).sonicIdentity(at('blank.md'))];
    check('a field left empty in the brand file is empty, not the line under it', !look.font && !look.logo && look.handle === '@tidewater' && !(sound.bpm > 0) && !sound.motif && sound.energy === 3, JSON.stringify([look, sound]));

    const root = path.join(__dirname, '..', '..');
    fs.mkdirSync(at('plugin/scripts/video'), { recursive: true });
    for (const f of fs.readdirSync(VIDEO)) if (f.endsWith('.js') || f === 'package.json') fs.copyFileSync(path.join(VIDEO, f), at('plugin/scripts/video', f));
    for (const dir of ['templates', 'sounds', 'node_modules']) if (fs.existsSync(path.join(VIDEO, dir))) fs.symlinkSync(path.join(VIDEO, dir), at('plugin/scripts/video', dir));
    const voiceFile = fs.readFileSync(path.join(root, 'references', 'brand-voice.md'), 'utf8')
      .replace(/## Visual Identity\n[\s\S]*?(?=\n## )/, '## Visual Identity\n- Accent: #2f6fed\n- Background: #0b1020\n- Text: #f5f7ff\n- Font: Space Grotesk\n- Logo: logo.png\n- Handle: @tidewater\n')
      .replace(/## Sonic Identity\n[\s\S]*?(?=\n## )/, '## Sonic Identity\n- Genre: percussion\n- Tempo: 108 BPM\n- Key: A minor\n- Energy: 4 (of 5)\n- Hook: 1 3 5 6 | 5 3 2 -\n');
    write('plugin/references/brand-voice.md', voiceFile);
    picture('logo.png', '400x400', 200);
    voice('assets/say-1.wav', [[0.2, 1.1], [1.5, 2.3]]);
    voice('assets/say-2.wav', [[0.2, 1.9]]);
    picture('assets/desk.png', '1600x2600');
    picture('assets/street.png', '1600x2600', 120);
    clip('take.mp4', '1080x1920', 8, [[0.4, 1.8], [3, 4.4], [5.6, 7.2]]);
    write('say.md', '---\ntitle: late invoices\nhook: you lose money here\nrecordings: assets/say-{n}.wav\n---\n1. Most freelancers lose *money* on late invoices. [bg: assets/desk.png]\n2. Send it the day the work ends. [bg: assets/street.png]\n');
    write('trip.md', '---\ntitle: harbor day\nkind: product\nhook: one day at the harbor\nvoice: none\ndepth: off\npace: 2 beats\n---\n1. assets/desk.png  Morning\n2. assets/street.png  Noon\n3. assets/desk.png  Night\n');
    fs.copyFileSync(path.join(VIDEO, 'templates', 'promo.html'), at('promo.html'));
    write('house.html', fs.readFileSync(at('promo.html'), 'utf8').replace(/(<body[^>]*data-music=")\w+"/, '$1house"').replace(/(<body[^>]*data-duration=")[\d.]+"/, '$124.13"'));
    const mine = (name, ...args) => run(process.execPath, [at('plugin/scripts/video', name), ...args]);
    for (const [name, page, r] of [
      ['compose.js', 'say.html', mine('compose.js', 'say.md', '--out', 'say.html', '--no-media', '--no-check')],
      ['cut.js', 'talk.html', mine('cut.js', 'take.mp4', '--text', 'We rebuilt invoicing from *scratch*. It took a whole year. Try it this week.', '--hook', 'we rebuilt it', '--page', 'talk.html')],
      ['montage.js', 'trip.html', mine('montage.js', 'trip.md', '--no-check')],
      ['brand.js, on a template', 'promo.html', mine('brand.js', 'promo.html')],
      ['brand.js, on a synthesized style', 'house.html', mine('brand.js', 'house.html')],
    ]) {
      const html = fs.existsSync(at(page)) ? fs.readFileSync(at(page), 'utf8') : '';
      const cardAt = parseFloat((/<div class="endcard[^"]*" style="--in:([\d.]+)s">/.exec(html) || [])[1]);
      const sound = html && mine('render.js', page, page.replace('.html', '.m4a'), '--audio-only', '--handoff');
      const file = at(page.replace('.html', '-timeline.json'));
      const line = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
      if (!check(`${name}: the video ends on the brand's card, and the music's last hit is on the cut to it`, r.status === 0 && !!line && Math.abs(line.music.end - cardAt) < 0.015 && line.duration - cardAt >= 2, `card at ${cardAt}s, last hit at ${line && line.music.end}s of ${line && line.duration}s; ${said(r)} ${sound && said(sound)}`)) continue;
      const beat = 60 / line.music.bpm;
      const off = ((cardAt - line.music.drop) / beat) % 1;
      check(`${name}: that cut is on the beat`, Math.min(off, 1 - off) * beat < 0.04, `${(Math.min(off, 1 - off) * beat * 1000).toFixed(0)} ms off at ${line.music.bpm} bpm`);
      const lint = mine('render.js', page, '--check');
      check(`${name}: the page passes the layout check`, lint.status === 0, said(lint));
    }
  },

  // a video with cuts, a tempo, and a stop that are known: what reference.js makes of it
  reference() {
    const beat = 0.5;
    // [beats, color, a box's place]: two dark shots alike but for where the box is, a burst, a card in one color
    const shots = [[4, '0x101014', 40], [4, '0xf4f1ea', 200], [1, '0x101014', 60], [1, '0x101014', 220], [1, '0xf4f1ea', 60], [1, '0xff5a1f', 200], [6, '0x101014', 120], [2, '0x16161c', 230], [4, '0xff5a1f', 60], [8, '0xf4f1ea', 130]];
    const starts = shots.map((_, i) => shots.slice(0, i).reduce((t, [b]) => t + b * beat, 0));
    const length = starts[starts.length - 1] + shots[shots.length - 1][0] * beat;
    const [from, to] = [starts[7], starts[8]]; // the stop: the whole of shot 8
    // the kit's drums, which stop for that shot and come back in on the next
    const { music } = buildSoundtrack([], { duration: length, music: 'percussion', bpm: 60 / beat, drop: to, hush: [[from, to]], cuts: starts.slice(1), end: length - 2 });
    const loudestOf = music.L.reduce((m, v, i) => Math.max(m, Math.abs(v), Math.abs(music.R[i])), 0);
    fs.writeFileSync(at('drums.f32'), Buffer.from(Float32Array.from({ length: music.L.length * 2 }, (_, i) => (i % 2 ? music.R : music.L)[i >> 1] / loudestOf * 0.8).buffer));
    ffmpeg('-f', 'lavfi', '-i', shots.map(([b, color, y], i) => `color=c=${color}:s=360x640:r=30:d=${b * beat},drawbox=x=${60 + (i % 3) * 60}:y=${y * 2}:w=130:h=70:color=${color === '0xf4f1ea' ? '0x202028' : '0x9a9aa8'}:t=fill[s${i}]`).join(';') + `;${shots.map((_, i) => `[s${i}]`).join('')}concat=n=${shots.length}[out0]`,
      '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', at('drums.f32'), '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', at('known.mp4'));
    const r = tool('reference.js', 'known.mp4', '--out', 'read');
    check('reference.js reads a video', r.status === 0, said(r));
    const read = JSON.parse(fs.readFileSync(at('read', 'reference.json'), 'utf8'));
    const found = read.shots.map((s) => s.start);
    check('it finds every cut, to the frame, and no others', found.length === starts.length && found.every((t, i) => Math.abs(t - starts[i]) < 0.034), `${found.join(' ')} for ${starts.join(' ')}`);
    const s = read.sound;
    check('it hears where the music stops', s.stops.length === 1 && Math.abs(s.stops[0][0] - from) < 0.25 && Math.abs(s.stops[0][1] - to) < 0.15, `${JSON.stringify(s.stops)} for ${from} to ${to}`);
    check('and where it comes back in', s.lift && Math.abs(s.lift.at - to) < 0.3, JSON.stringify(s.lift));
    check('and its tempo, with the cuts on it', Math.abs(s.bpm - 120) < 1 && s.cutsOnBeat > 0.85, `${s.bpm} bpm, ${s.cutsOnBeat} of the cuts on a beat`);
    check('and that it opens at full level, and rings out', s.opening > -4 && s.ending < -14, `opens ${s.opening}, ends ${s.ending}`);

    const text = fs.readFileSync(at('read', 'reference.md'), 'utf8');
    const list = text.split('```')[1].trim();
    const want = shots.map(([b, color], i) => `${i + 1}. ${i === shots.length - 1 ? '[end] ' : ''}... [${b}] [${{ '0xf4f1ea': 'paper', '0xff5a1f': 'accent' }[color] || 'ink'}]${i === 7 ? ' [hush]' : i === 8 ? ' [drop]' : ''}`);
    const got = list.split('\n').filter((l) => /^\d/.test(l));
    check('it writes the rhythm down as a shot list: the beats, the grounds, the stop, the way back in', JSON.stringify(got) === JSON.stringify(want), `${got.join(' / ')} for ${want.join(' / ')}`);
    write('shots.md', `${list}\n`);
    const blank = tool('film.js', 'shots.md', '--list');
    check('film.js won\'t build it while its words are still dots', blank.status !== 0 && /still says/.test(said(blank)), said(blank));
    write('shots.md', `${list.replace(/\.\.\. /g, 'Two words. ').replace('title: ', 'title: known')}\n`);
    const planned = tool('film.js', 'shots.md', '--list');
    const times = [...planned.stdout.matchAll(/^\s+\d+\.\s+([\d.]+)s/gm)].map((m) => +m[1]);
    check('and with words in it, cuts where the reference does', planned.status === 0 && times.length === starts.length && times.every((t, i) => Math.abs(t - starts[i]) < 0.034), `${times.join(' ')} ${said(planned)}`);

    // a phone held upright: the picture stored on its side, with a note to turn it
    clip('phone.mp4', '640x360', 7);
    turned('phone.mp4', 360);
    const phone = tool('reference.js', 'phone.mp4', '--json');
    const p = phone.status === 0 ? JSON.parse(phone.stdout) : {};
    check('a phone\'s upright video is read as upright', p.width === 360 && p.height === 640, `${p.width}x${p.height} ${phone.stderr}`);
  },

  // a clip in a page: it loads, keeps the styles written for a video, and shows the right moment
  clips() {
    clip('assets/loop.mp4', '320x240', 4);
    write('clip.html', '<!doctype html><html><head><style>*{margin:0}body{width:360px;height:640px;background:#000;overflow:hidden}.box video{position:absolute;left:40px;top:100px;width:120px;height:90px;border-radius:8px}</style></head><body data-size="360x640" data-duration="2" data-music="none"><div class="scene" style="--in:0s;--out:2s"><div class="box"><video src="assets/loop.mp4" data-loop="false"></video></div></div></body></html>');
    const began = Date.now();
    const r = tool('render.js', 'clip.html', 'clip.mp4', '--silent');
    check('a page with a clip renders, without waiting on the network', r.status === 0 && Date.now() - began < 45000, `${Date.now() - began} ms ${said(r)}`);
    const rgb = spawnSync('ffmpeg', ['-v', 'error', '-ss', '1', '-i', at('clip.mp4'), '-frames:v', '1', '-vf', 'format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 }).stdout;
    const lit = (x0, y0, x1, y1) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (rgb[y * 360 + x] > 40) n++; return n / ((x1 - x0) * (y1 - y0)); };
    check('the clip keeps the size and place its CSS gives it', lit(46, 106, 154, 184) > 0.6 && lit(170, 100, 360, 640) < 0.01 && lit(0, 200, 360, 640) < 0.01, `${lit(46, 106, 154, 184)} inside, ${lit(170, 100, 360, 640)} beside`);
  },
};

const wanted = process.argv.slice(2);
const unknown = wanted.find((p) => !parts[p]);
if (unknown) { console.error(`No part called "${unknown}": ${Object.keys(parts).join(', ')}.`); process.exit(2); }
(async () => {
  for (const name of wanted.length ? wanted : Object.keys(parts)) {
    const began = Date.now();
    try { await parts[name](); } catch (e) { check(name, false, e.stack || e.message); }
    console.log(`-- ${name}: ${((Date.now() - began) / 1000).toFixed(0)}s`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  if (failed) { console.error(`${failed} check(s) failed.`); process.exit(1); }
  console.log('The page builders work.');
})();
