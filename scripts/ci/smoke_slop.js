#!/usr/bin/env node
'use strict';
/*
 * Checks slop.js and realism.js on made-up copy, scripts, pages, and clips: each tell is found
 * where it was planted, and nothing is found where it wasn't. Needs ffmpeg and the renderer
 * (scripts/video's npm install). No network beyond the pages' own fonts.
 *   node scripts/ci/smoke_slop.js
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const VIDEO = path.join(__dirname, '..', 'video');
const { copyFindings, checkScript, checkPage, checkVideo } = require(path.join(VIDEO, 'slop.js'));
const { buildPrompts, avatarFindings } = require(path.join(VIDEO, 'realism.js'));

let failed = 0;
function check(name, ok, detail) {
  console.log(`${ok ? 'ok' : 'FAIL'}: ${name}${ok || detail === undefined ? '' : `\n${JSON.stringify(detail, null, 1)}`}`);
  if (!ok) failed++;
}
const has = (found, re, level) => found.some((f) => re.test(f.tell) && (!level || f.level === level));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slop-'));
const at = (name) => path.join(dir, name);
const write = (name, text) => { fs.writeFileSync(at(name), text); return at(name); };
function ffmpeg(...args) {
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
}

async function main() {
  // copy
  const bad = copyFindings(["In today's fast-paced world, marketing is a game-changer.", "It's not just a tool \u2014 it's a movement.", 'The result? More growth!', 'Fast. Simple. Powerful.']);
  check('stock phrases', has(bad, /game-changer/, 'fix') && has(bad, /fast-paced/, 'fix'), bad);
  check('"not this, it\'s that"', has(bad, /not this/, 'fix'), bad);
  check('a question answered at once', has(bad, /The result/, 'fix'), bad);
  check('an em dash', has(bad, /em dash/, 'fix'), bad);
  check('three fragments in a row', has(bad, /three short fragments/), bad);
  check('emoji bullets', has(copyFindings(['\u{1F680} Launch faster', '\u2728 Write better', '\u{1F4A1} Think bigger']), /start with an emoji/, 'fix'));
  const good = copyFindings(['Maria runs a two-person print shop in Tacoma. In March she had 31 unpaid invoices.', "She wasn't chasing them, because chasing takes a morning and she didn't have one.", 'Now a reminder goes out on day 3 and day 10. By May it was six.']);
  check('plain, specific copy passes', !good.length, good);
  // the same words as a phone or a document writes them, with \u2019 and \u201c \u201d, get the same answer
  const curly = (s) => s.replace(/(^|[\s(])"/g, '$1\u201c').replace(/"/g, '\u201d').replace(/'/g, '\u2019');
  const tells = (line) => copyFindings([line]).map((f) => `${f.level} ${f.tell.replace(/ ".*"$/, '').replace(/\u2019/g, "'")}`).join();
  const lines = ["Late again? Let's dive in.", "It's not just a tool, it's a movement.", "Not a tool you don't need. Not a list you won't open."];
  check('the same tells with real apostrophes', lines.every((l) => tells(l).startsWith('fix') && tells(curly(l)) === tells(l)), lines.map((l) => [tells(l), tells(curly(l))]));
  const { classify, checkHook } = require(path.join(VIDEO, 'hook'));
  const read = (hook) => JSON.stringify([classify(hook).map((t) => t.id), checkHook(hook, { banned: ["don't miss"] }).problems]);
  const hooks = ["What's up, today we talk invoices", "Let's talk about invoices", "Don't send another invoice by hand", "You won't believe this invoice trick", "Here's why your invoices get ignored", "Don't miss the 3 invoices you forgot"];
  const apart = hooks.filter((h) => read(h) !== read(curly(h)));
  check('a hook reads the same with real apostrophes', !apart.length && new Set(hooks.map(read)).size >= 5, apart.map((h) => [read(h), read(curly(h))]));

  // a script
  const script = checkScript(write('s.md', '---\nhook: my invoices were a mess\nvoice: af_heart\n---\n1. I send my invoices on the first of every month. [bg: business people]\n2. Then I wait for the money to come in. [bg: team meeting]\n3. Nobody pays me until I ask them again. [bg: success]\n4. So I made the asking happen without me. [bg: laptop typing]\n'));
  check('stock searches', has(script, /stock search/, 'fix'), script);
  check('the default voice', has(script, /default voice/, 'look'), script);

  // pages: a template passes; the look it replaced, and sample copy left in, don't
  const promo = fs.readFileSync(path.join(VIDEO, 'templates', 'promo.html'), 'utf8');
  const ours = await checkPage(path.join(VIDEO, 'templates', 'promo.html'));
  check('the promo template passes', !ours.some((f) => f.level === 'fix'), ours);
  // the emoji on a tier list's tiles are its pictures; the same lines as captions are bullets
  const tiers = await checkPage(path.join(VIDEO, 'templates', 'tier-list.html'));
  check('emoji on a tier list\'s tiles', !tiers.some((f) => /emoji/.test(f.tell)), tiers);
  const bullets = await checkPage(write('b.html', promo.replace(/(<div class="huge \w+" [^>]*>)([^<]+)/g, '$1\u{1F680} $2')));
  check('emoji bullets on a page', has(bullets, /start with an emoji/, 'fix'), bullets);
  // a whoosh on one cut is a choice; on every cut it's a preset
  check('the promo template saves its whoosh', !ours.some((f) => /^the same/.test(f.tell)), ours);
  const wind = await checkPage(write('w.html', promo.replace(/(<div class="scene[^>]*--out:[^>]*?)(?: data-sfx="[^"]*")?>/g, '$1 data-sfx="whoosh:out">')));
  check('the same whoosh on every cut', has(wind, /^the same whoosh/), wind);
  const page = await checkPage(write('p.html', promo.replace(/(<div class="huge now"[^>]*>)[^<]*/, '$1[your hook here]')
    .replace('</head>', '<style>.orb{position:absolute;width:700px;height:700px;border-radius:50%;filter:blur(120px);background:#7c3aed}.huge{background:linear-gradient(90deg,#7c3aed,#4f46e5);-webkit-background-clip:text}</style></head>')
    .replace(/(<\/head>\s*<body[^>]*>)/, '$1<div class="orb"></div>')));
  check('glowing orbs', has(page, /orb/, 'fix'), page);
  check('gradient text', has(page, /gradient-filled/, 'fix'), page);
  check('a placeholder left in', has(page, /placeholder/, 'fix'), page);
  check('sample copy left in', has(page, /sample copy/, 'fix'), page);

  // clips
  const enc = ['-pix_fmt', 'yuv420p', '-preset', 'ultrafast'];
  ffmpeg('-f', 'lavfi', '-i', 'mandelbrot=s=540x960:r=24:end_scale=0.2', '-t', '3', '-vf', 'noise=alls=8:allf=t', '-crf', '16', ...enc, at('ok.mp4'));
  ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=540x960:r=10:d=3', '-vf', 'fps=30', ...enc, at('stretched.mp4'));
  ffmpeg('-f', 'lavfi', '-i', 'mandelbrot=s=540x960:r=24', '-vf', 'trim=end=2,tpad=stop_mode=clone:stop_duration=1', '-t', '3', ...enc, at('frozen.mp4'));
  ffmpeg('-f', 'lavfi', '-i', 'mandelbrot=s=540x960:r=24', '-vf', "eq=brightness='0.06*lt(mod(n,6),1)':eval=frame", '-t', '3', ...enc, at('flicker.mp4'));
  const clip = (name) => checkVideo(at(name), { clip: true }).findings;
  check('a clean clip passes', !clip('ok.mp4').some((f) => f.level === 'fix'), clip('ok.mp4'));
  check('repeated frames', has(clip('stretched.mp4'), /repeats/, 'fix'), clip('stretched.mp4'));
  check('a frozen stretch', has(clip('frozen.mp4'), /frozen/, 'fix'), clip('frozen.mp4'));
  check('flicker', has(clip('flicker.mp4'), /flickers/, 'fix'), clip('flicker.mp4'));
  const silent = checkVideo(at('ok.mp4'), { sheet: at('look.jpg') });
  check('a video without sound', has(silent.findings, /no sound/, 'fix'), silent.findings);
  check('the sheet to look at', fs.existsSync(at('look.jpg')));
  // an ffmpeg that can't write on a picture (many builds leave that out) still makes the sheet
  fs.mkdirSync(at('bin'));
  const real = spawnSync('sh', ['-c', 'command -v ffmpeg'], { encoding: 'utf8' }).stdout.trim();
  fs.writeFileSync(at('bin/ffmpeg'), `#!/bin/sh\ncase "$*" in *drawtext*) echo "Filter not found" >&2; exit 1;; esac\nexec "${real}" "$@"\n`, { mode: 0o755 });
  const wordless = spawnSync('node', [path.join(VIDEO, 'slop.js'), at('ok.mp4'), '--sheet', at('wordless.jpg')], { encoding: 'utf8', env: { ...process.env, PATH: `${at('bin')}:${process.env.PATH}` } });
  check('a sheet without labels says when its frames are from', fs.existsSync(at('wordless.jpg')) && /frames at 0\.3s, 0\.8s/.test(wordless.stdout), wordless.stdout + wordless.stderr);

  // flashes: the whole frame five times a second is a danger, three times or a small light is not
  const blink = (name, frames, size) => ffmpeg('-f', 'lavfi', '-i', 'color=c=0x202020:s=540x960:r=30:d=3', '-f', 'lavfi', '-i', `color=c=white:s=${size}:r=30:d=3`, '-filter_complex', `[0][1]overlay=enable='lt(mod(n,${frames}),${frames / 2})'`, ...enc, at(name));
  blink('strobe.mp4', 6, '540x960');
  blink('three.mp4', 10, '540x960');
  blink('small.mp4', 6, '200x200');
  ffmpeg('-f', 'lavfi', '-i', 'color=c=0x202020:s=540x960:r=30:d=3', '-f', 'lavfi', '-i', 'color=c=white:s=180x960:r=30:d=3', '-filter_complex', "[0][1]overlay=x='mod(n*90,720)-180'", ...enc, at('moving.mp4'));
  const flashes = (name) => checkVideo(at(name)).findings.filter((f) => /flashes/.test(f.tell));
  check('more than three flashes a second', has(flashes('strobe.mp4'), /flashes 5 times/, 'fix'), flashes('strobe.mp4'));
  check('three a second, a small light, and something moving fast pass', !['three.mp4', 'small.mp4', 'moving.mp4'].some((f) => flashes(f).length), ['three.mp4', 'small.mp4', 'moving.mp4'].map(flashes));

  // the sound: a mix that opens, changes, spreads, and rings out has nothing said about it; each fault has
  const SOUND = /quietly|changes level|mono|cut off|peaks at/;
  const wide = 'anoisesrc=c=pink:a=0.2:s=1:d=46[l];anoisesrc=c=pink:a=0.2:s=2:d=46[r];[l][r]amerge';
  const video = (name, graph, seconds = 46) => {
    ffmpeg('-f', 'lavfi', '-i', `testsrc2=s=180x320:r=10:d=${seconds}`, '-filter_complex', `${graph}[a]`, '-map', '0:v', '-map', '[a]', '-t', String(seconds), ...enc, '-c:a', 'aac', '-b:a', '256k', at(name));
    return checkVideo(at(name)).findings.filter((f) => SOUND.test(f.tell));
  };
  const alive = "volume='if(between(t,15,25),0.25,1)':eval=frame,afade=t=out:st=43:d=3";
  const good2 = video('good.mp4', `${wide},${alive}`);
  check('a mix with room in it passes', !good2.length, good2);
  const flat = video('flat.mp4', `${wide},afade=t=out:st=45:d=1`);
  check('music that never changes level, and only that', flat.length === 1 && has(flat, /never changes level/, 'look'), flat);
  const late = video('late.mp4', `${wide},${alive},afade=t=in:d=5`);
  check('a quiet opening, and only that', late.length === 1 && has(late, /opens quietly/, 'look'), late);
  const narrow = video('narrow.mp4', `anoisesrc=c=pink:a=0.2:s=1:d=46,aformat=channel_layouts=stereo,${alive}`);
  check('everything in the middle, and only that', narrow.length === 1 && has(narrow, /mono/, 'look'), narrow);
  const chopped = video('chopped.mp4', `${wide}`, 12);
  check('an ending that is cut off, and only that', chopped.length === 1 && has(chopped, /cut off/, 'look'), chopped);
  const hot = video('hot.mp4', `${wide},volume=12,${alive}`);
  check('peaks over full scale, and only that', hot.length === 1 && has(hot, /peaks at \+/, 'look'), hot);

  // sound effects on a page: one whoosh on every cut, and more effects than seconds
  const scenes = (sfx, each = '') => write('fx.html', `<!doctype html><html><head><style>*{margin:0}body{width:540px;height:960px;background:#123;color:#fff;font:700 60px sans-serif}.scene{position:absolute;inset:0;opacity:0;animation:on .01s linear var(--in) both,off .01s linear var(--out) forwards}@keyframes on{to{opacity:1}}@keyframes off{to{opacity:0}}</style></head><body data-size="540x960" data-duration="12" data-music="none">${[0, 1.7, 4.3, 6, 9.2].map((t, i, a) => `<div class="scene" style="--in:${t}s;--out:${a[i + 1] || 12}s;--b:${t + 0.6}s;--c:${t + 1}s"${sfx(i) ? ` data-sfx="${sfx(i)}"` : ''}>Shot ${i + 1}${each}</div>`).join('')}</body></html>`);
  const FX = /sound effects|on \d+ of \d+ cuts/;
  const cues = async (...a) => (await checkPage(scenes(...a))).filter((f) => FX.test(f.tell));
  const same = await cues((i) => i && 'whoosh');
  check('the same whoosh on every cut', same.length === 1 && has(same, /the same whoosh on 4 of 4 cuts/, 'look'), same);
  const busy = await cues((i) => `${i === 2 ? 'whoosh ' : ''}click:b pop:c tick:b`);
  check('more sound effects than seconds', busy.length === 1 && has(busy, /16 sound effects in 12s/, 'look'), busy);
  const spare = await cues((i) => ({ 1: 'click:b', 2: 'whoosh', 4: 'impact' })[i]);
  check('a few effects where something happens pass', !spare.length, spare);

  // avatars: a loop, and a real performance
  ffmpeg('-stream_loop', '3', '-i', at('ok.mp4'), '-c', 'copy', at('loop.mp4'));
  check('a looping performance', has(avatarFindings(at('loop.mp4')).findings, /repeats every/, 'fix'), avatarFindings(at('loop.mp4')).findings);
  check('one pass is no loop', !has(avatarFindings(at('ok.mp4')).findings, /repeats every/), avatarFindings(at('ok.mp4')).findings);

  // prompts
  const r = buildPrompts({ subject: 'a stunning baker in her fifties, grey curls, navy apron, flour on her forearms', place: 'a bakery kitchen', light: 'a window on the left' }, [
    { n: 1, text: 'She lifts a tray.', size: 'medium' }, { n: 2, text: 'She smiles, then points at a sign that says "Open".', size: 'close' }]);
  check('the same person in every shot', r.shots.every((s) => s.frame.includes('grey curls, navy apron')), r.shots);
  check('hype words left out', !/stunning/.test(JSON.stringify(r.shots)) && r.problems.some((p) => /stunning/.test(p.text)), r);
  check('two actions and lettering are caught', ['more than one action', 'readable words'].every((t) => r.problems.some((p) => p.shot === 2 && p.text.includes(t))), r.problems);

  // finishing
  const out = spawnSync('node', [path.join(VIDEO, 'realism.js'), 'finish', at('ok.mp4'), '--out', at('done.mp4'), '--from', '0.5', '--to', '2', '--room'], { encoding: 'utf8' });
  const info = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration:format_tags=comment', '-of', 'csv=p=0', at('done.mp4')], { encoding: 'utf8' }).stdout;
  check('finish trims, adds room tone, and marks the file', out.status === 0 && /video,540,960/.test(info) && /audio/.test(info) && /^1\.5\d*,contains AI-generated footage/m.test(info), out.stderr + info);

  fs.rmSync(dir, { recursive: true, force: true });
  console.log(failed ? `${failed} failed` : 'all ok');
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
