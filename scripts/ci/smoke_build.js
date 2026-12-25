#!/usr/bin/env node
'use strict';
/*
 * Checks the page builders (film.js, compose.js, montage.js, cut.js, card.js) on made-up pictures,
 * clips, and recordings: each builds its page, the page passes its own layout check, a stretch of it
 * renders with a picture, and its soundtrack comes out at the right level. For film.js, also that the
 * cuts are on the beat and on a frame, that a full stop is silent, and that the list of edits is right.
 * And with a Visual Identity and a Sonic Identity filled in (in a copy of the plugin, never in this one),
 * that each video ends on the brand's card, on the beat, with the music's last hit on the cut to it.
 * And that a graphic timed to a word shows at the word, with each of its sounds on its own movement.
 *   node scripts/ci/smoke_build.js [part ...]     # film, compose, graphics, montage, cut, card, clips, brand (default: all)
 * The parts don't share anything, so several can run at once.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const VIDEO = path.join(__dirname, '..', 'video');
const { snapTempo, typeTimes } = require(path.join(VIDEO, 'film'));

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

/** What every page a builder writes has to do: pass its check, render a stretch, and have its sound at the right level. */
function works(name, page, [from, to]) {
  const lint = tool('render.js', page, '--check');
  check(`${name}: its page passes the layout check`, lint.status === 0, said(lint));
  const base = page.replace(/\.html$/, '');
  const sound = tool('render.js', page, `${base}.m4a`, '--audio-only');
  const l = sound.status === 0 ? level(`${base}.m4a`) : {};
  check(`${name}: its soundtrack is at -14 LUFS, with its peaks under -1`, Math.abs(l.lufs + 14) < 1 && l.peak <= -0.9, `${l.lufs} LUFS, ${l.peak} dBTP ${said(sound)}`);
  const video = tool('render.js', page, `${base}.mp4`, '--draft', '--part', `${from}-${to}`);
  check(`${name}: a stretch of it renders, with a picture`, video.status === 0 && Math.abs(seconds(`${base}.mp4`) - (to - from)) < 0.12 && shades(`${base}.mp4`, (to - from) / 2) > 12, said(video));
}

const parts = {
  film() {
    check('film.js: a tempo snaps to a whole number of frames a beat', [90, 104, 118, 128].every((bpm) => Number.isInteger(+((60 * 30) / snapTempo(bpm).bpm).toFixed(3))));
    const keys = typeTimes('write this, please', 2, 'x');
    check('film.js: typing goes forward and takes the time it has', keys.length === 18 && keys[0] === 0 && keys.every((t, i) => !i || t > keys[i - 1]) && Math.abs(keys[17] - 2) < 0.01, keys.join(' '));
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
4. Research. [2]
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
    // the check really looks at film type, which drifts for its whole shot
    write('film/broken.html', fs.readFileSync(at('film/shots.html'), 'utf8').replace(/(\.fit \{ position: absolute; left: )\d+px/, '$1-40px'));
    const broken = tool('render.js', 'film/broken.html', '--check');
    check('film.js: type pushed off the frame is caught', broken.status !== 0 && /"Research\." outside the safe zone/.test(said(broken)), said(broken));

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
    works('film.js', 'film/shots.html', [line.shots[7].start - 0.3, line.shots[7].start + 0.5]);
    const refused = tool('render.js', 'film/shots.html', 'film/x.mp4', '--part', '3-900');
    check('render.js: a part past the end is refused', refused.status === 2 && !fs.existsSync(at('film/x.mp4')), said(refused));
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
      if (check(`compose.js: a ${name} page builds from a script and three takes`, r.status === 0 && fs.existsSync(at(`${name}.html`)), said(r))) works(`compose.js (${name})`, `${name}.html`, [0, 2.4]);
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

  montage() {
    ['a', 'b', 'c'].forEach((x, i) => picture(`shoot/${x}.jpg`, i === 1 ? '1800x2600' : '3600x2400', i * 100));
    clip('shoot/d.mp4', '720x1280', 5, [[0.5, 1.5], [2, 3.4]]);
    const seen = tool('montage.js', 'inspect', 'shoot', '--slug', 'maple', '--out', '.');
    const list = fs.readdirSync(tmp).find((f) => /-maple\.md$/.test(f));
    if (!check('montage.js: inspect brings the files in and starts a script', seen.status === 0 && !!list && fs.existsSync(at('assets/maple-04.mp4')), said(seen))) return;
    write('maple.md', `---\ntitle: 42 maple st\nkind: property\nhook: just listed\nprice: $1\nspecs: 4 bd\ncta: book a showing\nmusic: acoustic\nvoice: none\ndepth: off\npace: 2 beats\n---\n1. assets/maple-01.jpg  The front  [move: pull-out]\n2. assets/maple-02.jpg  The hall  [move: pan-up] [transition: whip]\n3. assets/maple-04.mp4  The yard  [from: 1]\n4. assets/maple-03.jpg  The kitchen  [facts]\n`);
    const r = tool('montage.js', 'maple.md', '--no-check');
    if (check('montage.js: the page builds', r.status === 0 && fs.existsSync(at('maple.html')), said(r))) works('montage.js', 'maple.html', [0.8, 2]);
  },

  cut() {
    clip('take.mp4', '720x1280', 8, [[0.4, 1.8], [3, 4.4], [5.6, 7.2]]);
    const r = tool('cut.js', 'take.mp4', '--text', 'We rebuilt invoicing from *scratch*. It took a whole year. Try it this week.', '--hook', 'we rebuilt it', '--page', 'talk.html');
    if (!check('cut.js: the page builds, with the pauses out', r.status === 0 && fs.existsSync(at('talk.html')), said(r))) return;
    const cut = fs.readdirSync(at('assets')).find((f) => /cut\.mp4$/.test(f));
    check('cut.js: the take is shorter without its pauses', cut && seconds(`assets/${cut}`) < 6.6 && seconds(`assets/${cut}`) > 4, cut && seconds(`assets/${cut}`));
    works('cut.js', 'talk.html', [0.5, 1.3]);
  },

  card() {
    clip('assets/demo.mp4', '1280x720', 6, [[0.2, 2.2], [2.8, 5.2]]);
    write('card.md', '---\nvideo: assets/demo.mp4\nhook: Will it *fit*?\nbrand: Acme\ntagline: See it first.\ncta: Try it\nurl: acme.example\n---\n1. 0 [zoom: 100,80,900,506]\n2. 2.5 They *return* it. [anim: pop] [gfx: icon cross 72%,44% @0.4 color=red]\n3. 4.2 - [shake]\n');
    const r = tool('card.js', 'card.md', '--no-check');
    if (check('card.js: the page builds', r.status === 0 && fs.existsSync(at('card.html')), said(r))) works('card.js', 'card.html', [2.2, 3.2]);
  },

  // the plugin as someone uses it once it's set up: a brand's colors, logo, handle, and hook
  brand() {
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
for (const name of wanted.length ? wanted : Object.keys(parts)) {
  const began = Date.now();
  try { parts[name](); } catch (e) { check(name, false, e.stack || e.message); }
  console.log(`-- ${name}: ${((Date.now() - began) / 1000).toFixed(0)}s`);
}
fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.error(`${failed} check(s) failed.`); process.exit(1); }
console.log('The page builders work.');
