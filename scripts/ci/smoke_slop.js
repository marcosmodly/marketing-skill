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

  // a script
  const script = checkScript(write('s.md', '---\nhook: my invoices were a mess\nvoice: af_heart\n---\n1. I send my invoices on the first of every month. [bg: business people]\n2. Then I wait for the money to come in. [bg: team meeting]\n3. Nobody pays me until I ask them again. [bg: success]\n4. So I made the asking happen without me. [bg: laptop typing]\n'));
  check('stock searches', has(script, /stock search/, 'fix'), script);
  check('the default voice', has(script, /default voice/, 'look'), script);

  // pages: a template passes; the look it replaced, and sample copy left in, don't
  const promo = fs.readFileSync(path.join(VIDEO, 'templates', 'promo.html'), 'utf8');
  const ours = await checkPage(path.join(VIDEO, 'templates', 'promo.html'));
  check('the promo template passes', !ours.some((f) => f.level === 'fix'), ours);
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
