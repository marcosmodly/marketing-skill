#!/usr/bin/env node
'use strict';
/*
 * Generated shots that pass for footage, and avatars that pass for a take: the prompts that get
 * there, the checks on what comes back, and the finish that lets it cut against real clips.
 * references/realistic-video.md has the method; slop.js --clip checks a single shot.
 *
 * Usage:
 *   node realism.js prompt <shots.md> [--json]
 *       The prompts for each shot: one for its first frame (an image), one for its motion. The
 *       person, place, and light are repeated word for word in every shot, which is what keeps
 *       them the same. Says what in a shot models get wrong, before it's paid for.
 *   node realism.js finish <clip.mp4> [--out x.mp4] [--from 0.4] [--to 3.6] [--grain 5] [--sway 0.5]
 *                   [--glow 0.25] [--tone soft|none] [--room] [--filmed]
 *       Trims the ends where generated shots drift, and gives it a camera's grain, a slight hand's
 *       sway, softer highlights, and, with --room, quiet room tone. 0 turns any of them off.
 *   node realism.js avatar <clip.mp4> [--face x,y,w,h] [--sheet x.jpg]
 *       A talking avatar's clip: whether its gestures loop, whether anything but the mouth moves,
 *       and a sheet of the mouth at the loudest moments and in the pauses, to judge the lip-sync by eye
 *       (--face crops it: shares of the frame, such as 0.3,0.2,0.4,0.25).
 *
 * shots.md:
 *   ---
 *   subject: a baker in her fifties, grey curls tied back, navy apron, flour on her forearms
 *   place: a narrow bakery kitchen, steel counter, bread racks behind her, before dawn
 *   light: a window on the left, one warm bulb over the counter
 *   camera: phone                  # phone, handheld, tripod, documentary, or film
 *   format: 9:16
 *   ---
 *   1. She slides a tray of loaves out of the oven. [size: medium] [sec: 4]
 *   2. Steam lifts off one loaf as she taps its base. [size: close] [move: still]
 *
 * This makes a picture look less synthetic, not less labeled. A realistic AI scene, voice, or
 * person gets the platform's AI label when it's posted, always; nobody real is imitated without
 * their consent; and a generated shot never stands in for a real product, result, or customer.
 * finish writes "contains AI-generated footage" into the file (--filmed leaves it out, for a clip
 * that was really shot), but re-encoding drops any content credentials the generator attached, so
 * the label is yours to set.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const F = require('./footage');

const fail = (m) => { console.error(m); process.exit(2); };

// ---- prompts
// how each camera sees: the start frame's words, and how it moves
const CAMERAS = {
  phone: { frame: 'shot on a phone\'s main camera, about 26mm, deep focus, auto exposure slightly off, uneven color', move: 'held in one hand, small unplanned drift, no gimbal' },
  handheld: { frame: 'shot on a mirrorless camera with a 35mm lens at f/2.8, natural contrast', move: 'handheld, breathing slightly, reframing a little late' },
  tripod: { frame: 'shot on a mirrorless camera with a 50mm lens at f/4, level horizon', move: 'locked off on a tripod, the camera doesn\'t move' },
  documentary: { frame: 'documentary still, 35mm lens at f/4, available light only, subject a little off center, something soft in the foreground', move: 'shoulder-mounted, following a beat behind the action' },
  film: { frame: '16mm film frame, 25mm lens, visible grain, highlights rolling off softly', move: 'handheld on a shoulder, slight gate weave' },
};
const SIZES = {
  wide: 'wide shot, the whole person and the room around them', medium: 'medium shot, from the waist up', close: 'close-up, filling the frame, background out of focus',
  detail: 'detail shot of one thing, hands only at the edge of the frame', over: 'over the shoulder, the shoulder dark and soft in the foreground',
};
const MOVES = { still: 'locked off, the camera doesn\'t move', push: 'a slow push in, about a hand\'s width', pull: 'a slow pull back', pan: 'a short pan that follows the action', follow: 'following from behind, a step late' };
// words that ask for the generated look
const HYPE = /\b(cinematic|hyper[- ]?realis\w+|photo[- ]?realis\w+|ultra[- ]?(realistic|detailed|hd)|8k|4k|masterpiece|award[- ]winning|stunning|breathtaking|epic|dramatic lighting|perfect(ly)?|flawless|beautiful|gorgeous|octane|unreal engine|trending on \w+|volumetric|bokeh|vibrant)\b/ig;
const SHOT_CHECKS = [
  [/\b(sign|label|screen|poster|packag\w+|menu|shirt|banner|logo)\b[^.]*\b(says|reads|reading|saying|that says|with the words?|showing the (words?|text))\b|"[^"]+"/i, 'it asks for readable words, which come back misspelled: leave them out and add the real ones over the shot (compose.js, [gfx:]), or start from a photo that has them'],
  [/\b(crowd|audience|group of|dozens|many people|team of|people (dancing|walking|cheering))\b/i, 'it has a crowd, where faces and limbs merge: one or two people, or the crowd far off and soft'],
  [/\b(typing|playing (the )?(piano|guitar|violin)|knitting|sewing|tying|braiding|shuffling|counting (cash|money)|sign language|threading|buttoning)\b/i, 'fingers doing fine work are where hands go wrong: frame it from behind or above the wrist, or film it on a phone'],
  [/\b(then|and then|after that|before (she|he|they|it)|next)\b/i, 'it has more than one action: one per shot, and cut between them'],
  [/\b(mirror|reflection|reflected)\b/i, 'reflections rarely agree with the scene; take the mirror out'],
  [/\b(looks? like|resembling|lookalike|in the likeness of)\s+[A-Z]\w+/, 'it asks for a real person\'s likeness: describe someone who doesn\'t exist, or use the user\'s own face with their consent'],
  [/\b(our|my|the user'?s|client'?s) (product|app|store|shop|office|team|customer)\b/i, 'a generated version of the real thing isn\'t it: start from the user\'s own photo as the first frame, or film it'],
];
const AVOID = 'text, captions, logos, watermarks, extra fingers, waxy or airbrushed skin, symmetrical face, studio rim light, slow motion, lens flare, oversaturated color';

function readShots(file) {
  const { parseFrontmatter } = require('./compose');
  const { meta, body } = parseFrontmatter(fs.readFileSync(file, 'utf8'));
  const shots = body.split('\n').map((l) => /^\s*(\d+)[.)]\s+(.*)$/.exec(l)).filter(Boolean).map((m) => {
    const tags = {};
    const text = m[2].replace(/\s*\[(size|sec|move|camera|light|place|subject|from)\s*:\s*([^\]]*)\]/gi, (_, k, v) => { tags[k.toLowerCase()] = v.trim(); return ''; }).trim();
    return { n: Number(m[1]), text, ...tags };
  });
  return { meta, shots };
}

function buildPrompts(meta, shots) {
  const problems = [];
  const say = (n, text) => problems.push({ shot: n, text });
  const cam = CAMERAS[String(meta.camera || 'handheld').toLowerCase()];
  if (!cam) throw new Error(`camera: ${meta.camera}? Use ${Object.keys(CAMERAS).join(', ')}.`);
  if (!meta.light) say(0, 'no light: name where it comes from (a window on the left, one bulb overhead). Without it, a model lights everything evenly, which is the look people spot first');
  if (!meta.place) say(0, 'no place: three things that would really be there, one of them out of order');
  if (meta.subject && String(meta.subject).split(/\s+/).length < 8) say(0, 'the subject is thin: age, hair, clothes, and one mark of the day (flour, a creased collar) keep the same person from shot to shot');
  const shared = ['subject', 'place', 'light'].map((k) => meta[k]).filter(Boolean).join(' ');
  for (const m of new Set((shared.match(HYPE) || []).map((w) => w.toLowerCase()))) say(0, `"${m}" asks for the look you're avoiding; it's left out`);
  const clean = (s) => String(s || '').replace(HYPE, '').replace(/\s+([,.])/g, '$1').replace(/(,\s*)+/g, ', ').replace(/\s{2,}/g, ' ').replace(/^[,\s]+|[,\s]+$/g, '');
  const out = shots.map((s) => {
    const c = s.camera ? CAMERAS[s.camera.toLowerCase()] : cam;
    if (!c) throw new Error(`Shot ${s.n}: camera ${s.camera}? Use ${Object.keys(CAMERAS).join(', ')}.`);
    const size = SIZES[(s.size || 'medium').toLowerCase()];
    if (!size) throw new Error(`Shot ${s.n}: size ${s.size}? Use ${Object.keys(SIZES).join(', ')}.`);
    if (s.move && !MOVES[s.move.toLowerCase()]) throw new Error(`Shot ${s.n}: move ${s.move}? Use ${Object.keys(MOVES).join(', ')}.`);
    const sec = parseFloat(s.sec) || 4;
    if (sec > 6) say(s.n, `${sec}s is long for one take: generated shots hold for two to four, so make two and cut`);
    for (const m of new Set((s.text.match(HYPE) || []).map((w) => w.toLowerCase()))) say(s.n, `"${m}" asks for the look you're avoiding; it's left out`);
    for (const [re, why] of SHOT_CHECKS) if (re.test(s.text)) say(s.n, why);
    const subject = clean(s.subject || meta.subject);
    const place = clean(s.place || meta.place);
    const light = clean(s.light || meta.light);
    const action = clean(s.text).replace(/[.]$/, '');
    return {
      n: s.n, seconds: sec, from: s.from,
      frame: [`${size[0].toUpperCase()}${size.slice(1)}.`, subject && `${subject[0].toUpperCase()}${subject.slice(1)}.`, `The moment just before: ${action[0].toLowerCase()}${action.slice(1)}.`, place && `${place[0].toUpperCase()}${place.slice(1)}.`,
        light && `Light: ${light}; the far side falls into shadow.`, `${c.frame[0].toUpperCase()}${c.frame.slice(1)}. Real skin texture, ordinary clothes with creases, things slightly out of place.`].filter(Boolean).join(' '),
      motion: `${action}. ${sec} seconds, one continuous take, real speed. Camera: ${s.move ? MOVES[s.move.toLowerCase()] : c.move}. Weight and cloth follow the movement a moment late; everything else in the room stays still.`,
    };
  });
  const sizes = out.map((_, i) => (shots[i].size || 'medium').toLowerCase());
  if (sizes.length >= 3 && new Set(sizes).size === 1) say(0, `every shot is ${sizes[0]}: a wide, a medium, and a close cut together, three the same size don't`);
  return { shots: out, avoid: AVOID, format: meta.format || '9:16', problems };
}

function prompt(file, args) {
  const { meta, shots } = readShots(file);
  if (!shots.length) fail(`No numbered shots in ${file}. Each is "1. What happens. [size: close] [sec: 4]".`);
  const r = buildPrompts(meta, shots);
  if (args.json) { console.log(JSON.stringify(r, null, 2)); return; }
  for (const s of r.shots) {
    console.log(`Shot ${s.n}, ${s.seconds}s, ${r.format}`);
    console.log(`  First frame (${s.from ? `start from ${s.from}, and use this to match it` : 'make the image, and pick the best of four, before any video'}):\n    ${s.frame}`);
    console.log(`  Motion (image to video, from that frame):\n    ${s.motion}`);
    for (const p of r.problems.filter((x) => x.shot === s.n)) console.log(`  Fix first: ${p.text}.`);
    console.log('');
  }
  console.log(`Avoid (the negative prompt, where the tool has one): ${r.avoid}`);
  for (const p of r.problems.filter((x) => x.shot === 0)) console.log(`All shots: ${p.text}.`);
  console.log('Next: generate each shot, run node slop.js <clip> --clip on it, then node realism.js finish <clip>.');
}

// ---- finishing
// 7% less color, mixed in RGB: ffmpeg's eq filter rounds its 8-bit color down, which tints everything green
const SOFTER = (() => {
  const s = 0.93;
  const [r, g, b] = [0.2126, 0.7152, 0.0722].map((v) => v * (1 - s));
  const v = (x) => x.toFixed(4);
  return `colorchannelmixer=rr=${v(r + s)}:rg=${v(g)}:rb=${v(b)}:gr=${v(r)}:gg=${v(g + s)}:gb=${v(b)}:br=${v(r)}:bg=${v(g)}:bb=${v(b + s)}`;
})();
function finish(file, args) {
  const info = F.probe(file);
  const num = (v, d) => (v === undefined ? d : Number(v));
  const from = num(args.from, 0);
  const to = num(args.to, info.duration);
  const [grain, sway, glow] = [num(args.grain, 5), num(args.sway, 0.5), num(args.glow, 0.25)];
  if (![from, to, grain, sway, glow].every(Number.isFinite)) fail('--from, --to, --grain, --sway, and --glow take numbers.');
  if (!(to > from) || from < 0 || from >= info.duration) fail(`--from ${from} --to ${to} doesn't fit a ${info.duration.toFixed(1)}s clip.`);
  const out = args.out || `${file.replace(/\.[^.]+$/, '')}-finished.mp4`;
  if (path.resolve(out) === path.resolve(file)) fail('--out is the clip itself; give another name.');
  const W = 2 * Math.floor(info.width / 2);
  const H = 2 * Math.floor(info.height / 2);
  const chain = [`crop=${W}:${H}:0:0`, F.asSeen(file)];
  if (sway > 0) {
    // slow sines that never line up, moved by less than a pixel at a time, cropped in just enough to hide the edges
    const t = `in/${info.fps.toFixed(4)}`;
    const a = 0.009 * sway * W;
    const m = (a * 1.75).toFixed(2);
    const dx = `(${a.toFixed(2)}*(sin(1.9*${t}+0.4)+0.45*sin(4.3*${t}+2.1)))`;
    const dy = `(${(a * 0.8).toFixed(2)}*(sin(1.5*${t}+1.7)+0.5*sin(3.7*${t})))`;
    const my = `${m}*H/W`;
    chain.push(`perspective=x0='${m}+${dx}':y0='${my}+${dy}':x1='W-${m}+${dx}':y1='${my}+${dy}':x2='${m}+${dx}':y2='H-${my}+${dy}':x3='W-${m}+${dx}':y3='H-${my}+${dy}':interpolation=cubic:sense=source:eval=frame`);
  }
  if ((args.tone || 'soft') === 'soft') chain.push("curves=all='0/0.018 0.25/0.24 0.75/0.75 1/0.965'", SOFTER);
  else if (args.tone !== 'none') fail('--tone is soft or none.');
  let graph = `[0:v]${chain.join(',')}`;
  if (glow > 0) {
    graph += `,format=gbrp,split[a][b];[b]curves=all='0/0 0.72/0 1/1',gblur=sigma=${Math.round(W / 70)},colorchannelmixer=rr=1:gg=0.5:bb=0.3[h];[a][h]blend=all_mode=screen:all_opacity=${Math.min(1, glow)}`;
  }
  graph += `,${F.TO_VIDEO}${grain > 0 ? `,noise=c0s=${Math.min(40, grain)}:c0f=t` : ''}[v]`;
  const silent = !info.sound || Math.max(0, ...F.envelope(file)) < 0.002;
  const room = args.room && silent;
  const cmd = ['-y', '-v', 'error', '-ss', String(from), '-t', String(to - from), '-i', file];
  if (room) cmd.push('-f', 'lavfi', '-t', String(to - from), '-i', 'anoisesrc=color=brown:amplitude=0.012:sample_rate=48000');
  cmd.push('-filter_complex', graph, '-map', '[v]');
  if (room) cmd.push('-map', '1:a', '-c:a', 'aac', '-b:a', '128k');
  else if (info.sound) cmd.push('-map', '0:a:0', '-c:a', 'aac', '-b:a', '192k');
  // grain is what a low bitrate throws away first, so this keeps a high one; the render compresses it once more
  cmd.push('-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-tune', grain > 0 ? 'grain' : 'film', ...F.VIDEO_LABELS, '-movflags', '+faststart');
  if (!args.filmed) cmd.push('-metadata', 'comment=contains AI-generated footage');
  cmd.push(out);
  const r = spawnSync('ffmpeg', cmd, { encoding: 'utf8' });
  if (r.status !== 0) fail(`ffmpeg couldn't finish ${file}: ${r.stderr.trim().split('\n').pop()}`);
  if (args.room && !silent) console.log('Note: the clip has its own sound, so no room tone was added.');
  console.log(`Wrote ${out}: ${(to - from).toFixed(1)}s, ${W}x${H}${args.filmed ? '' : ', marked in the file as AI-generated footage. Set the platform\'s AI label when you post it'}`);
}

// ---- avatars
function avatarFindings(file) {
  const info = F.probe(file);
  const found = [];
  const add = (level, tell, where, fix) => found.push({ level, tell, where, fix });
  const g = F.grays(file, info, { w: 64, limit: 40 });
  const step = Math.max(1, Math.round(info.fps / 8));
  const at = [];
  for (let i = 0; i < g.count; i += step) at.push(g.at(i));
  const rate = info.fps / step;
  const apart = (lag) => F.median(at.slice(0, Math.max(0, at.length - lag)).map((f, i) => F.difference(f, at[i + lag])));
  // a loop: every frame matches the one L seconds later, though the frames half as far apart don't
  let loop = null;
  for (let lag = Math.round(rate); lag <= at.length * 0.6; lag++) {
    const d = apart(lag);
    const half = apart(Math.round(lag / 2));
    if (half > 0.8 && d < half * 0.25 && (!loop || d < loop.d)) loop = { d, seconds: lag / rate };
  }
  if (loop) add('fix', `the performance repeats every ${loop.seconds.toFixed(1)}s`, '', 'cover the second pass with b-roll, or generate a new take for each line');
  // how much of the picture moves at all
  const B = 8;
  let moving = 0;
  let blocks = 0;
  for (let y0 = 0; y0 + B <= g.h; y0 += B) {
    for (let x0 = 0; x0 + B <= g.w; x0 += B) {
      let sum = 0;
      for (let k = 1; k < at.length; k++) for (let y = y0; y < y0 + B; y++) for (let x = x0; x < x0 + B; x++) sum += Math.abs(at[k][y * g.w + x] - at[k - 1][y * g.w + x]);
      blocks++;
      if (sum / (B * B * Math.max(1, at.length - 1)) > 0.6) moving++;
    }
  }
  if (moving / blocks < 0.12) add('fix', 'only the face moves', `${Math.round((100 * moving) / blocks)}% of the picture`, 'shoulders, hands, and breath are half of a real take: pick a full-body or gesture mode, or show it small and short');
  const { cuts } = F.changes(F.grays(file, info));
  const longest = [0, ...cuts.map((i) => i / info.fps), info.duration].reduce((a, t, i, all) => (i ? Math.max(a, t - all[i - 1]) : 0), 0);
  if (longest > 7) add('look', `the same framing for ${longest.toFixed(0)}s`, '', 'cut away or punch in every three to five seconds (cut.js does both), and keep the avatar on screen for under half the video');
  if (!info.sound) add('fix', 'the clip has no voice', '', 'export it with its sound, or the lips can\'t be checked');
  return { findings: found, info };
}

// The mouth at the four loudest moments and in the four quietest, enlarged: open above, shut below.
function mouthSheet(file, info, out, face) {
  const step = 1 / info.fps;
  const env = F.envelope(file, { step });
  const soft = env.map((_, i) => F.mean(env.slice(Math.max(0, i - 2), i + 3)));
  const pick = (order) => {
    const chosen = [];
    for (const i of order) {
      if (chosen.length === 4) break;
      if (i * step > 0.2 && i * step < info.duration - 0.2 && chosen.every((c) => Math.abs(c - i) * step > Math.min(0.6, info.duration / 12))) chosen.push(i);
    }
    return chosen.sort((a, b) => a - b).map((i) => i * step);
  };
  const order = soft.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  const loud = pick(order);
  const quiet = pick([...order].reverse());
  const times = [...loud, ...quiet];
  if (loud.length < 4 || quiet.length < 4) return null;
  const [x, y, w, h] = face;
  const seen = F.asSeen(file);
  const chain = times.map((t, i) => `[${i}:v]trim=end_frame=1,crop=iw*${w}:ih*${h}:iw*${x}:ih*${y},scale=360:360:force_original_aspect_ratio=decrease,${seen},pad=360:360:(ow-iw)/2:(oh-ih)/2,`
    + `drawtext=text='${i < 4 ? 'loud' : 'quiet'} ${t.toFixed(2)}s':x=8:y=8:fontsize=24:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6[m${i}]`).join(';');
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...times.flatMap((t) => ['-ss', t.toFixed(3), '-i', file]), '-filter_complex',
    `${chain};[m0][m1][m2][m3]hstack=inputs=4[u];[m4][m5][m6][m7]hstack=inputs=4[d];[u][d]vstack[o]`, '-map', '[o]', '-frames:v', '1', '-q:v', '3', out], { encoding: 'utf8' });
  if (r.status !== 0) fail(`couldn't write ${out}: ${r.stderr.trim().split('\n').pop()}`);
  return out;
}

function avatar(file, args) {
  const face = String(args.face || '0.15,0.1,0.7,0.75').split(',').map(Number);
  if (face.length !== 4 || !face.every((v) => v >= 0 && v <= 1) || face[0] + face[2] > 1.001 || face[1] + face[3] > 1.001 || !face[2] || !face[3]) fail('--face is x,y,w,h as shares of the frame, such as 0.3,0.2,0.4,0.25.');
  const { findings, info } = avatarFindings(file);
  const sheet = info.sound ? mouthSheet(file, info, args.sheet || `${file.replace(/\.[^.]+$/, '')}-mouth.jpg`, face) : null;
  const fixes = findings.filter((f) => f.level === 'fix').length;
  console.log(`${file}: ${fixes ? `${fixes} to fix` : 'nothing to fix'}${findings.length > fixes ? `, ${findings.length - fixes} to look at` : ''}`);
  for (const f of findings) console.log(`  ${f.level === 'fix' ? 'Fix ' : 'Look'}  ${f.tell}${f.where ? ` (${f.where})` : ''}\n        ${f.fix}`);
  if (sheet) console.log(`  By eye, in ${sheet}: the top row is the four loudest moments, the bottom row the four quietest.\n    [ ] The mouth is busier in the top row than in the bottom one, where it rests, shut or a little open. If it's the other way round, the sound has slipped.`);
  console.log('  By eye, in the clip:\n    [ ] Lips meet on every m, b, and p.\n    [ ] Teeth and tongue hold their shape; the jaw moves, not only the lips.\n    [ ] The eyes blink every few seconds, and look away once or twice.\n    [ ] A hand never merges with the other, the body, or what it holds.\n    [ ] The room matches the voice: no studio-dry voice in a kitchen.\n  Then: it\'s labeled as AI when it\'s posted, and it\'s a stock avatar or someone who agreed to it.');
  return fixes ? 1 : 0;
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  const args = {};
  const files = [];
  const flags = ['json', 'room', 'filmed', 'help'];
  const values = ['out', 'from', 'to', 'grain', 'sway', 'glow', 'tone', 'face', 'sheet'];
  for (let i = 0; i < rest.length; i++) {
    const k = rest[i].replace(/^--/, '');
    if (!rest[i].startsWith('--')) files.push(rest[i]);
    else if (flags.includes(k)) args[k] = true;
    else if (values.includes(k) && i + 1 < rest.length) args[k] = rest[++i];
    else fail(values.includes(k) ? `${rest[i]} needs a value` : `Unknown option ${rest[i]}`);
  }
  const commands = { prompt, finish, avatar };
  if (!commands[command] || args.help || files.length !== 1) {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^[\s\S]*?\/\*/, '').replace(/^ \* ?/gm, ''));
    process.exit(command === '--help' || args.help ? 0 : 2);
  }
  if (!fs.existsSync(files[0])) fail(`No file at ${files[0]}`);
  try { process.exitCode = commands[command](files[0], args) || 0; } catch (e) { fail(e.message); }
}

if (require.main === module) main();

module.exports = { buildPrompts, readShots, avatarFindings };
