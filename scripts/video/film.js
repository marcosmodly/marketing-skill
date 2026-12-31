#!/usr/bin/env node
'use strict';
/*
 * A launch film with no voiceover, told in pictures: a 3D scene that tells the story in one take, close-ups
 * of the product, and a few words, on the beat. You write the shot list; this works out the framing, the
 * moves, and the cues the music is written to, and writes a page that render.js renders.
 *
 * Usage:
 *   node film.js <shots.md> [--out page.html] [--format landscape|portrait|square] [--no-check]
 *   node film.js <shots.md> --list       # the timeline only: each shot's time, length, framing, and ground
 *
 * The shot list:
 *   ---
 *   title: Tidewater                 # the end card's name
 *   format: landscape                # landscape (1920x1080), portrait (1080x1920), or square (1080x1080)
 *   music: percussion                # a style (references/sound-guide.md), or assets/track.mp3, or none
 *   bpm: 112.5                       # snapped to a tempo whose beats fall exactly on frames
 *   accent: #ff5a1f                  # and ink:, paper:; default: the Visual Identity's
 *   font: Archivo                    # default: the Visual Identity's headline font
 *   ---
 *   1. [3d: run ask="write this week's posts" src=assets/a.jpg,assets/b.jpg,assets/c.jpg]
 *   2. [screen: assets/calendar.png focus=30,40 zoom=1.8] [4]
 *   3. [screen: assets/editor.mp4 zoom=1.4] [push] [6]
 *   4. Nothing posts until you say yes. [4] [small] [hush]
 *   5. [end] [accent] The marketing studio for Claude Code. [url: github.com/you/thing] [hit: big]
 *
 * Each numbered line is a shot: what's in the picture or the words on screen, then its tags. Pictures carry
 * it: --list says how much of the running time is words on a plain ground, and more than a third is too much.
 *   a / b / c             a burst: each part is its own shot, cut straight to the next
 *   |                     a line break, where you want one (otherwise it breaks where the type gets biggest)
 *   [4]                   how long, in beats; for a burst, each part's ([1] or [1,1,.5,.5]). Without one,
 *                         a shot gets the time its words take to read
 *   [ink] [paper] [accent]     the ground. Without one they alternate, and accent is kept for the drop
 *   [fill] [low] [high] [small] [crop]   the framing: fills the frame; big along the foot, or the head; a
 *                         quiet line in an empty frame; one word running off both sides. Without one, never
 *                         the same twice running
 *   [by: word]            the words land one by one, on the half beat, each with a hit
 *   [in: up]              how the words arrive: up (the default), stretch (they widen to fill the line, in a
 *                         font that has widths), slam, or none. The first shot is always there from frame 0
 *   [strike]              crossed out, like a job on a list
 *   [type: text]          a prompt, typed with real keys; Enter lands on the cut
 *   [screen: file k=v]    a screenshot, a clip, or an HTML file of your product, as a close-up with a slow
 *                         camera move. focus=x,y (percent of the picture) zoom= (1: as wide as the frame)
 *                         tilt=x,y,z (degrees) to=x,y (where the camera ends) to-zoom= to-tilt= ease=in, out,
 *                         or both (default: a steady move) size=WxH (for HTML) from= (seconds into a clip)
 *                         class= (put on the HTML, so one file can be shown two ways; written is one that's
 *                         there already: its data-stream text is all up from the first frame)
 *   [3d: shot k=v]        a scene from the 3D template (templates/3d.html lists them and what each takes), full
 *                         frame. [3d: run ...] is a whole film in one take: jobs pile up, a line is typed, the
 *                         cursor jumps out as a ball and goes through them, a machine makes your real pictures
 *                         (src=a.jpg,b.jpg), they fill the week, someone presses the button, phones light up.
 *                         stops=ask,machine,stamp picks from it, and count=3 is how many come out. The drop,
 *                         the silences, the hits and the sounds come with it. In a 9:16 film it frames itself
 *   [portrait: k=v]       the same, changed for that format only ([landscape: ...] and [square: ...] too): the
 *                         framing that works wide is rarely the one that works tall
 *   [mark: x,y,w,h @2]    a highlighter over that part of the screen (percent), 2 beats in
 *   [click: x,y @2]       a pointer that comes in, and clicks there
 *   [html: file]          a shot of your own, frame-sized: an HTML file with its own <style>. It can use
 *                         --in (when the shot starts), --beat, --len, cqw/cqh units, data-sfx, data-accent
 *                         In either kind of HTML, data-stream="30" writes an element's text out word by
 *                         word, 30 a second, behind a cursor; data-at="1.5" waits that many beats first
 *   [push] [push: up]     both shots move as one, and the cut is lost in the middle of it. [zoom] goes in
 *                         through one and out the other. Without one it's a cut, which is what most should be
 *   [hit] [hit: big]      the music lands a hit on the cut. Every word before the drop has one (soft, hard, or big;
 *                         [hit: none] takes it away), since the hook is heard at full level or not at all
 *   [drop]                where the beat comes in (default: the shot after the first [type])
 *   [quiet]               the music thins out for this shot; [hush]: it stops dead until the next
 *   [sfx: ping]           a sound on the cut; [sfx: pencil:0.6 @0.5], one 0.6 seconds long, half a beat after it
 *   [name: ...]           what to call the shot in a list of the edits (render.js --handoff); its words, otherwise
 *   [end]                 the end card. The name, the line, and [url: ...] or [run: a command to copy], several
 *                         with ;; between them, and [note: ...] under it
 *
 * Paths are relative to the shot list. Write for a person with the sound off: two to four words a shot,
 * one idea each. The longest hold belongs to the thing you're asking for. Typewriter quotes and apostrophes
 * become real ones, except in what's typed or run.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { parseScript } = require('./voice');
const { parseFrontmatter, sonicIdentity, chooseSound } = require('./compose');
const { visualIdentity, contrast } = require('./brand');
const { GENRES, SOUNDS } = require('./soundtrack');
const { sizeOf } = require('./footage');

const FPS = 30;
const SIZES = { landscape: [1920, 1080], portrait: [1080, 1920], square: [1080, 1080] };
// where type may go (left, top, width, height): just in from the edges, and on a phone clear of the platform's
// buttons and caption, with room for the slow push-in every shot has
const SAFE = { landscape: [104, 90, 1704, 900], portrait: [64, 170, 868, 1240], square: [64, 72, 920, 930] };
const GROUNDS = ['ink', 'paper', 'accent'];
const FRAMINGS = ['fill', 'low', 'high', 'small', 'crop'];
const ENTRANCES = ['up', 'stretch', 'slam', 'none'];
const FLAGS = ['push', 'zoom', 'hit', 'drop', 'quiet', 'hush', 'end', 'strike', ...GROUNDS, ...FRAMINGS];
const SCREEN = ['focus', 'zoom', 'tilt', 'to', 'to-zoom', 'to-tilt', 'ease', 'size', 'from', 'class'];
const KEYS = ['type', 'screen', '3d', ...Object.keys(SIZES), 'mark', 'click', 'html', 'by', 'in', 'push', 'hit', 'sfx', 'name', 'url', 'run', 'note', 'logo'];
// the 3D scenes a film can cut to: the template's, but not the screens it draws in HTML (use [screen: ...])
const TEMPLATE = path.join(__dirname, 'templates', '3d.html');
const HTML_SHOTS = ['terminal', 'agent', 'wall', 'player', 'comments'];
// the run's acts and how many beats each takes (the same table as in templates/world.py, which draws them)
const RUN_ACTS = { pile: 5, ask: 8, smash: 3, machine: 3, make: 10, gate: 7, launch: 9 };
const RUN_STOPS = ['pile', 'ask', 'machine', 'stamp', 'week', 'gate', 'launch'];
const TOO_WORDY = 1 / 3; // of the running time, on a plain ground with nothing to look at
// Google Fonts families that come in every width: a line can then be set to fill its measure exactly
const WIDTHS = { Archivo: [62, 125], 'Mona Sans': [75, 125], 'Hubot Sans': [75, 125], 'Roboto Flex': [25, 151], Anybody: [50, 150],
  'Encode Sans': [75, 125], 'Instrument Sans': [75, 100], 'Open Sans': [75, 100], 'Noto Sans': [62.5, 100] };
const MONO = 0.6; // JetBrains Mono: every character is this many ems wide

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const words = (s) => String(s).split(/[\s|]+/).filter(Boolean).length;
const r3 = (t) => Math.round(t * 1000) / 1000;
// a cut is written half a millisecond early, so rounding can never push it into the next frame
const at = (frame) => `${Math.max(0, frame / FPS - 0.0005).toFixed(4)}s`;

function fail(message) {
  console.error(message);
  process.exit(2);
}

function random(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** The nearest tempo with a whole number of frames in a beat: every cut can then be exactly on one. */
function snapTempo(bpm) {
  const frames = Math.max(10, Math.min(30, Math.round((60 / bpm) * FPS)));
  return { frames, bpm: r3((60 * FPS) / frames) };
}

// ---------------------------------------------------------------- the shot list

const point = (v, n, what, k = 2) => {
  const p = String(v).split(',').map(Number);
  if (p.length !== k || p.some((x) => !Number.isFinite(x))) fail(`Shot ${n}: ${what} takes ${k} numbers, like ${Array.from({ length: k }, (_, i) => 20 + i * 10).join(',')}.`);
  return p;
};

/** "[3d: run ask="launch my app" src=a.jpg,b.jpg]" -> { name: 'run', attrs: { ask, src } } */
function parseScene(value, n) {
  const [, name = '', rest = ''] = /^\s*([\w-]+)([\s\S]*)$/.exec(value) || [];
  const known = [...fs.readFileSync(TEMPLATE, 'utf8').matchAll(/^SHOTS\.(\w+) = async/gm)].map((m) => m[1]).filter((x) => !HTML_SHOTS.includes(x));
  if (!known.includes(name)) fail(`Shot ${n}: [3d: ${name || '?'}]? The scenes are ${known.join(', ')}.${HTML_SHOTS.includes(name) ? ` For a ${name}, use [screen: ...] or [html: ...].` : ''}`);
  const attrs = {};
  const left = rest.replace(/([\w-]+)=(?:"([^"]*)"|'([^']*)'|(\S+))/g, (_, k, a, b, c) => { attrs[k.toLowerCase()] = a ?? b ?? c; return ''; }).trim();
  if (left) fail(`Shot ${n}: "${left}" in [3d: ${name} ...]? Settings are written key=value, and in quotes when they have a space in them.`);
  const wrong = name === 'run' && (attrs.stops || '').split(',').map((x) => x.trim()).filter((x) => x && !RUN_STOPS.includes(x));
  if (wrong && wrong.length) fail(`Shot ${n}: stops=${wrong[0]}? The run's stops are ${RUN_STOPS.join(', ')}.`);
  return { name, attrs };
}

/** The run's acts, in beats from its start: [name, from, length]. `beats` stretches or tightens them all. */
function runActs({ stops, count } = {}, beats) {
  const has = (s) => !stops || stops.split(',').map((x) => x.trim()).includes(s);
  const acts = [['pile', has('pile')], ['ask', has('ask')], ['smash', has('pile')], ['machine', has('machine')],
    ['make', has('stamp') || has('week') || has('machine')], ['gate', has('gate')], ['launch', has('launch')]].filter(([, on]) => on).map(([a]) => a);
  const long = (a) => (a === 'make' && !has('week') && count ? Math.min(7, Math.max(1, Math.round(Number(count)) || 7)) + 3 : RUN_ACTS[a]); // fewer come out sooner
  const total = acts.reduce((s, a) => s + long(a), 0);
  const k = beats ? beats / total : 1;
  let from = 0;
  return acts.map((a, i) => {
    const len = i === acts.length - 1 && beats ? beats - from : Math.max(1, Math.round(long(a) * k * 2) / 2);
    from += len;
    return [a, r3(from - len), r3(len)];
  });
}

function parseShot({ n, text }) {
  const shot = { n, marks: [], beats: null };
  const line = text.replace(/\[([^\]]*)\]/g, (_, tag) => {
    const t = tag.trim();
    if (/^[\d.,\s]+$/.test(t)) {
      shot.beats = t.split(',').map(Number);
      if (shot.beats.some((b) => !(b > 0))) fail(`Shot ${n}: [${t}] is how long it lasts, in beats.`);
      return '';
    }
    const [, key, value = ''] = /^([\w-]+)\s*(?::\s*([\s\S]*))?$/.exec(t) || [];
    if (!key) fail(`Shot ${n}: [${t}]? See the top of film.js for the tags.`);
    const k = key.toLowerCase();
    if (value && !KEYS.includes(k)) fail(`Shot ${n}: [${k}: ...]? The tags with a value are ${KEYS.join(', ')}.`);
    if (!value && !FLAGS.includes(k)) fail(`Shot ${n}: [${k}]? The tags on their own are ${FLAGS.join(', ')}, or a number of beats.`);
    if (GROUNDS.includes(k)) shot.ground = k;
    else if (FRAMINGS.includes(k)) shot.framing = k;
    else if (k === 'push' || k === 'zoom') {
      if (value && !['left', 'right', 'up', 'down'].includes(value)) fail(`Shot ${n}: [push: ${value}]? It goes left (the default), right, up, or down.`);
      shot.cut = { how: k, to: value || 'left' };
    } else if (k === 'hit') {
      if (value && !['none', 'soft', 'hard', 'big'].includes(value)) fail(`Shot ${n}: [hit: ${value}]? soft, hard, big, or none.`);
      shot.hit = value || 'hard';
    } else if (k === 'sfx') {
      const [, sound, length, when = 0] = /^([a-z]+)(?::([\d.]+))?\s*(?:@\s*([\d.]+))?$/.exec(value.trim()) || [];
      if (!SOUNDS.includes(sound)) fail(`Shot ${n}: [sfx: ${value}]? The sounds are ${SOUNDS.join(', ')}.`);
      (shot.sfx ||= []).push({ sound, length, at: Number(when) });
    } else if (k === 'by') {
      if (value !== 'word') fail(`Shot ${n}: [by: word] is the only one.`);
      shot.byWord = true;
    } else if (k === 'in') {
      if (!ENTRANCES.includes(value)) fail(`Shot ${n}: [in: ${value}]? ${ENTRANCES.join(', ')}.`);
      shot.enter = value;
    } else if (k === 'mark' || k === 'click') {
      const [where, when = '1'] = value.split('@').map((x) => x.trim());
      shot.marks.push({ kind: k, at: Number(when), box: point(where, n, `[${k}: ...]`, k === 'mark' ? 4 : 2) });
    } else if (k === 'screen' || SIZES[k]) {
      const [file, ...rest] = SIZES[k] ? ['', ...value.split(/\s+/)] : value.split(/\s+/);
      const o = Object.fromEntries(rest.map((x) => x.split('=')));
      const unknown = Object.keys(o).find((x) => !SCREEN.includes(x));
      if (unknown) fail(`Shot ${n}: ${unknown}= isn't something a [${k}: ...] takes (${SCREEN.join(', ')}).`);
      const framed = {};
      for (const [name, many] of [['focus', 2], ['to', 2], ['tilt', 3], ['to-tilt', 3]]) if (o[name]) framed[name] = point(o[name], n, `${name}=`, many);
      for (const name of ['zoom', 'to-zoom', 'from']) if (o[name] !== undefined) {
        if (!(Number(o[name]) >= 0)) fail(`Shot ${n}: ${name}=${o[name]}? It takes a number.`);
        framed[name] = Number(o[name]);
      }
      if (o.ease && !['in', 'out', 'both'].includes(o.ease)) fail(`Shot ${n}: ease=${o.ease}? in, out, or both.`);
      if (o.size && !/^\d+x\d+$/.test(o.size)) fail(`Shot ${n}: size=${o.size}? WxH, like 1440x900.`);
      if (o.ease) framed.ease = o.ease;
      if (o.class) framed.class = o.class;
      if (o.size) framed.size = o.size.split('x').map(Number);
      if (SIZES[k]) (shot.only ||= {})[k] = framed; else shot.screen = { file, ...framed };
    } else if (k === 'type') shot.typed = value;
    else if (k === '3d') shot.scene = parseScene(value, n);
    else shot[k] = value || true;
    return '';
  }).replace(/\s+/g, ' ').trim();
  if (shot.typed !== undefined && !shot.typed.trim()) fail(`Shot ${n}: [type: what gets typed].`);
  shot.kind = shot.end ? 'end' : shot.typed ? 'type' : shot.scene ? '3d' : shot.screen ? 'screen' : shot.html ? 'html' : 'words';
  if (shot.kind === '3d' && shot.cut) fail(`Shot ${n}: a 3D scene is cut to, not pushed or zoomed to; its own camera does the moving.`);
  const parts = shot.kind === 'words' && / \/ /.test(line) ? line.split(' / ').map((x) => x.trim()).filter(Boolean) : [line];
  if (/^(\.{3}|\u2026)$/.test(line)) fail(`Shot ${n} still says "...". Give it its words, or something of the product to show.`);
  if (shot.kind === 'words' && !line) fail(`Shot ${n} has no words, and nothing to show. Give it a line, a [3d: ...], a [screen: ...], a [type: ...], or an [html: ...].`);
  return parts.map((words_, i) => ({ ...shot, line: words_, burst: parts.length > 1 ? [i, parts.length] : null,
    beats: shot.beats ? shot.beats[Math.min(i, shot.beats.length - 1)] : null,
    // a burst is one shot in pieces: what comes in with it belongs to its first piece
    cut: i ? null : shot.cut, hit: i ? null : shot.hit, drop: i ? false : shot.drop, sfx: i ? null : shot.sfx }));
}

/** How a person types: in runs, slower at the start of a word and after punctuation. */
function typeTimes(text, seconds, seed) {
  const u = random(`keys|${seed}|${text}`);
  const gaps = [...text].map((c, i) => {
    if (!i) return 0;
    const before = text[i - 1];
    const slow = /[.,!?]/.test(before) ? 2.6 : before === ' ' ? 1.45 : c === ' ' ? 0.8 : /[A-Z0-9"'/-]/.test(c) ? 1.5 : 1;
    return slow * (0.72 + 0.6 * u());
  });
  const total = gaps.reduce((s, v) => s + v, 0) || 1;
  let t = 0;
  return gaps.map((g) => { t += (g * seconds) / total; return r3(t); });
}

/** Every shot's place on the timeline, in frames, and everything that wasn't said. */
function plan(shots, { frames, format }) {
  const beat = frames / FPS;
  const need = (s) => {
    if (s.burst) return 1;
    if (s.kind === 'end') return Math.max(8, Math.ceil(4.4 / beat));
    if (s.kind === 'type') return Math.max(4, Math.ceil((0.5 + s.typed.length * 0.066) / beat) + 2);
    if (s.kind === '3d' && s.scene.name === 'run') return runActs(s.scene.attrs).reduce((t, [, , len]) => t + len, 0);
    if (s.kind === 'words') return Math.max(2, Math.round((0.45 + 0.27 * words(s.line)) / beat) + (s.framing === 'small' ? 1 : 0) + (s.byWord ? 1 : 0));
    return 4;
  };
  let f = 0;
  for (const s of shots) {
    s.beats = s.beats || need(s);
    s.from = f;
    s.frames = Math.max(3, Math.round(s.beats * frames));
    f += s.frames;
    s.to = f;
    if (s.kind === '3d' && s.scene.name === 'run') s.acts = runActs(s.scene.attrs, s.beats);
  }
  // the drop: where it was asked for, or Enter on the first prompt, or the first thing worth landing on
  const typed = shots.findIndex((s) => s.kind === 'type');
  // (in a run it's inside the shot: the ball going through the heap, or into the machine)
  const run = shots.find((s) => s.acts);
  if (run) {
    const act = (name) => run.acts.find(([a]) => a === name);
    run.dropAt = (act('smash') || act('machine') || act('make') || run.acts[run.acts.length - 1])[1] * frames;
  }
  const drop = shots.find((s) => s.drop) || (run && typed < 0 && run) || (typed >= 0 && shots[typed + 1]) || shots.find((s, i) => i && s.kind !== 'words') || shots[Math.min(1, shots.length - 1)];
  drop.isDrop = true;
  const dropFrame = drop.from + Math.round((drop === run && run.dropAt) || 0);
  for (const s of shots) s.early = s.from < dropFrame && !s.quiet && !s.hush; // the hook, which the hits carry

  // framing and ground: never the same framing twice running, and the accent kept for what matters
  let lastFraming = '';
  let lastGround = '';
  const turn = ['fill', 'low', 'fill', 'high'];
  let k = 0;
  for (const [i, s] of shots.entries()) {
    if (s.kind === 'words' && !s.framing) {
      const n = words(s.line);
      if (s.burst) s.framing = n === 1 && s.line.length <= 9 ? ['crop', 'low', 'fill', 'high'][s.burst[0] % 4] : ['fill', 'low', 'high'][s.burst[0] % 3];
      else { do s.framing = turn[k++ % turn.length]; while (s.framing === lastFraming); }
      if (s.framing === lastFraming) s.framing = s.framing === 'fill' ? 'low' : 'fill';
    }
    if (!s.ground) {
      if (s.kind === 'type') s.ground = 'ink';
      else if (s.isDrop && s.kind === 'words') s.ground = 'accent';
      else s.ground = lastGround === 'ink' || (lastGround === 'accent' && shots[i - 2]?.ground === 'ink') ? 'paper' : 'ink';
    }
    lastFraming = s.framing || s.kind;
    lastGround = s.ground;
  }
  return { total: f, drop: dropFrame, beat, format };
}

/** How much of the running time is words on a plain ground, 0 to 1: cards, typed prompts, and the end card. */
function wordShare(shots) {
  const time = (list) => list.reduce((s, x) => s + x.frames, 0);
  return time(shots.filter((s) => ['words', 'type', 'end'].includes(s.kind))) / Math.max(1, time(shots));
}

/** What an editor would say about the list, before anything is rendered. */
function notesOn(shots, { total, beat, format }) {
  const notes = [];
  for (const s of shots) {
    const text = s.kind === 'type' ? '' : s.line;
    const n = words(text);
    // one short word that fills the frame is read in six frames; anything longer takes a glance, then a read
    const need = s.burst && n === 1 ? 0.2 : 0.25 + n * 0.21;
    const has = s.frames / FPS;
    if (n && has < need - 0.02) notes.push(`shot ${s.n}: "${text}" is up for ${has.toFixed(1)}s and takes about ${need.toFixed(1)}s to read; give it [${Math.ceil(need / beat)}], or cut words`);
    if (s.kind === 'words' && n > 7) notes.push(`shot ${s.n}: ${n} words is a sentence, not a shot; split it, or cut it to the four that matter`);
    if (s.kind === 'screen' && has > 6) notes.push(`shot ${s.n}: ${has.toFixed(1)}s on one screen is long without a cut; use two framings of it`);
  }
  // the same picture framed almost the same way on both sides of a cut looks like a mistake: it has to get
  // a good deal bigger or smaller, look somewhere else, or be seen from another angle
  const framed = (s) => ({ zoom: 1, focus: [50, 50], tilt: [0, 0, 0], ...s.screen, ...(s.only || {})[format] });
  shots.slice(1).forEach((s, i) => {
    const a = shots[i];
    if (s.kind !== 'screen' || a.kind !== 'screen' || a.screen.file !== s.screen.file || s.cut) return;
    const [p, q] = [framed(a), framed(s)];
    const [end, size] = [p.to || p.focus, p['to-zoom'] || p.zoom];
    const ratio = Math.max(size, q.zoom) / Math.min(size, q.zoom);
    const angle = p['to-tilt'] || p.tilt;
    const turned = Math.hypot(angle[0] - q.tilt[0], angle[1] - q.tilt[1]);
    if (ratio < 1.3 && turned < 20 && Math.hypot(end[0] - q.focus[0], end[1] - q.focus[1]) < 25) notes.push(`shots ${a.n} and ${s.n}: the same picture at nearly the same size is a jump cut; go in much closer (zoom ${(size * 1.6).toFixed(1)} or more), or look at another part of it`);
  });
  const shows = (s) => s.kind === 'screen' || s.kind === 'html' || (s.kind === '3d' && s.scene.attrs.src);
  if (shots.length > 5 && !shots.some(shows)) notes.push('the product is never on screen; give it at least one close-up ([screen: ...])');
  // films people watch to the end show what happens; the words are for the name and the ask
  const share = wordShare(shots);
  if (shots.length > 3 && share > TOO_WORDY) notes.push(`words on a plain ground are ${Math.round(share * 100)}% of the running time, and nobody watches a film to read it. Keep that under a third: show the thing ([3d: ...], [screen: ...], a clip) and cut the card that says it`);
  let row = 0;
  shots.forEach((s, i) => {
    row = s.kind === 'words' && !(s.burst && s.burst[0]) ? row + 1 : s.kind === 'words' ? row : 0;
    const next = shots[i + 1];
    if (row >= 3 && (!next || next.kind !== 'words')) notes.push(`${row} cards of words in a row, up to shot ${s.n}; put something to look at between them, or keep the best one`);
  });
  const big = shots.filter((s) => s.hit === 'big' && s.kind !== 'end');
  if (big.length > 1) notes.push(`${big.length} big hits (shots ${big.map((s) => s.n).join(', ')}); the biggest one only works once, on the moment the film is about`);
  const moves = shots.filter((s) => s.cut);
  if (moves.length > Math.max(2, shots.length / 8)) notes.push(`${moves.length} pushes and zooms in ${shots.length} shots; a plain cut on the beat is stronger, so keep the one or two that carry an idea across`);
  const plain = shots.filter((s) => s.kind !== 'end' && !s.acts); // a run has its own rhythm inside it
  const lengths = plain.map((s) => s.frames);
  if (plain.length > 5 && Math.max(...lengths) < 1.6 * Math.min(...lengths)) notes.push('every shot is about the same length, which reads as a slideshow; hold the ones that matter and cut the rest shorter');
  const end = shots.find((s) => s.kind === 'end');
  if (!end) notes.push('there\'s no [end] card, so the film never says whose it is or where to go');
  else if (end.frames / FPS < 3) notes.push(`the end card is up for ${(end.frames / FPS).toFixed(1)}s; it's the ask, so give it the longest hold (three seconds or more)`);
  else if (plain.some((s) => s.frames > end.frames)) notes.push(`shot ${plain.reduce((a, b) => (b.frames > a.frames ? b : a)).n} is held longer than the end card, and the longest hold belongs to the ask`);
  if (plain.length > 4 && !shots.some((s) => s.hush || s.quiet || (s.acts || []).some(([a]) => a === 'gate' || a === 'ask'))) notes.push('nothing goes quiet; put [hush] or [quiet] on the shot before the one that has to land');
  if (total / FPS > 60) notes.push(`${Math.round(total / FPS)}s is long for a film nobody speaks in; most of these run 15 to 45`);
  return notes;
}

// ---------------------------------------------------------------- the shots as markup

// Typewriter quotes and apostrophes as type is set: won’t, “fast”, the ’90s. One after a number stays as it
// is, since 6'2" is feet and inches. What's typed or run on screen never comes through here.
function typeset(text) {
  const open = { "'": false, '"': false };
  let opened; // where the last opening one is: a quote right inside it opens too
  return text.replace(/['"]/g, (q, i) => {
    const [before, after] = [text.slice(0, i), text.slice(i + 1)];
    if (/\d$/.test(before) && !open[q] && !/^[a-z]/i.test(after)) return q;
    const starts = (opened === i - 1 || /(^|[\s([{|/—–-])\**$/.test(before)) && !(q === "'" && /^(\d\ds?|em|til|tis|cause|n)\b/i.test(after));
    if (starts) { open[q] = true; opened = i; return q === '"' ? '“' : '‘'; }
    if (!/^[a-z]/i.test(after)) open[q] = false;
    return q === '"' ? '”' : '’';
  });
}
const lit = (s) => esc(typeset(s)).replace(/\*([^*]+)\*/g, '<em>$1</em>');

/** The words of a card. The page's own script breaks and sizes them (fitType), since only it knows the font. */
function wordsShot(s, { frames }) {
  const half = frames / FPS / 2;
  const enter = s.byWord ? 'byword' : s.id === 1 || s.burst ? 'none' : s.enter || 'up';
  const list = s.byWord ? s.line.split(/\s+/).filter((w) => w !== '|') : [];
  const hits = list.slice(1).map((_, i) => `      <i class="mark" style="--at:${r3(s.from / FPS + (i + 1) * half)}s" data-accent="${s.early && i === list.length - 2 ? 'hard' : 'soft'}:at"></i>`).join('\n');
  const pen = s.strike ? [Math.min(0.1, (s.frames / FPS) * 0.16), Math.min(0.2, (s.frames / FPS) * 0.42)].map(r3) : null; // after how long, and how fast
  const cross = pen ? `\n    <i class="mark" style="--at:${r3(s.from / FPS + pen[0])}s" data-sfx="pencil:at:${pen[1]}"></i>` : '';
  return `    <h1 class="fit ${s.framing} in-${enter}${pen ? ' struck' : ''}"${s.framing === 'crop' ? ' data-lint="off"' : ''}${pen ? ` style="--pen:${pen[0]}s;--sweep:${pen[1]}s"` : ''} data-text="${esc(typeset(s.line))}">${lit(s.line.replace(/\s*\|\s*/g, ' '))}</h1>${hits ? `\n${hits}` : ''}${cross}`;
}

/** A prompt being typed. On a wide frame the camera follows the cursor and then sits back to show the
 *  whole line; on a tall one the line wraps and the camera stays put. */
function typeShot(s, { W, H, format, frames, nextGround }) {
  const text = s.typed;
  const beat = frames / FPS;
  const start = s.from / FPS;
  const length = s.frames / FPS;
  const sit = Math.min(1.6 * beat, length * 0.3); // the last part, with the whole line in view
  const first = Math.min(0.35, beat * 0.6);
  const times = typeTimes(text, length - first - sit - 0.1, s.n).map((t) => r3(first + t));
  const [sx, sy, sw, sh] = SAFE[format];
  const wide = format === 'landscape';
  let rows = [text];
  let size;
  if (wide) size = Math.round(Math.max(208, Math.min(430, (W * 0.8) / ((text.length + 3) * MONO))));
  else {
    const per = Math.max(10, Math.min(18, Math.ceil(Math.sqrt(text.length * 1.9))));
    rows = [];
    let row = '';
    for (const w of text.split(' ')) {
      if (row && (`${row} ${w}`).length > per) { rows.push(row); row = w; } else row = row ? `${row} ${w}` : w;
    }
    rows.push(row);
    // the first line starts after the prompt's sign, and the last needs room for the cursor
    const longest = Math.max(...rows.map((x, y) => x.length + (y ? 0 : 2) + (y === rows.length - 1 ? 1 : 0)));
    size = Math.floor(Math.min(sw / (longest * MONO), sh / (rows.length * 1.25), 300));
  }
  const cw = size * MONO;
  let i = 0;
  const cells = rows.map((row, y) => {
    const out = [...row].map((c, x) => `<i style="left:${r3((x + (y ? 0 : 2)) * cw)}px;top:${r3(y * size * 1.25)}px;--t:${times[i++]}s">${c === ' ' ? '&nbsp;' : esc(c)}</i>`).join('');
    i++; // the space the line broke at
    return out;
  }).join('');
  // the cursor sits after the last letter typed
  const spot = (n) => { let left = n; for (const [y, row] of rows.entries()) { if (left <= row.length) return [(left + (y ? 0 : 2)) * cw, y * size * 1.25]; left -= row.length + 1; } return [0, 0]; };
  const pct = (t) => `${r3((t / length) * 100)}%`;
  const caret = [[0, spot(0)], ...times.map((t, k) => [t, spot(k + 1)])].map(([t, [x, y]]) => `${pct(t)} { translate: ${r3(x)}px ${r3(y)}px; }`).join(' ');
  const whole = (text.length + 3) * cw;
  let cam = '';
  if (wide) {
    // the camera trails the cursor the way an operator does: a little behind, never stopping dead
    const out = Math.min(1, (W * 0.84) / whole);
    const sitAt = length - sit;
    const ease = (x) => 1 - (1 - x) ** 4;
    const frame = [];
    let x = 0;
    for (let f = 0; f <= s.frames; f++) {
      const t = f / FPS;
      const typed = times.filter((v) => v <= t).length;
      const want = spot(typed)[0];
      x += (want - x) * 0.16;
      const p = t <= sitAt ? 0 : ease(Math.min(1, (t - sitAt) / Math.max(0.2, sit * 0.62)));
      const near = W * 0.56 - x;
      const far = (W - whole * out) / 2 + cw * out * 0.5;
      const k = 1 + (out - 1) * p;
      frame.push(`${r3((f / s.frames) * 100)}% { transform: translate(${r3(near + (far - near) * p)}px, ${r3(H * 0.5 - size * 0.62 * k)}px) scale(${r3(k)}); }`);
    }
    cam = frame.join(' ');
  }
  // Enter: the cursor swells to fill the frame when the next shot is the accent, so the cut can't be seen
  const swell = nextGround === 'accent';
  const [ex, ey] = spot(text.length);
  const place = wide ? 'left:0;top:0;transform-origin:0 0;' : `left:${sx}px;top:${r3(sy + (sh - rows.length * size * 1.25) / 2)}px;`;
  const enter = r3(length - (swell ? 5 : 3) / FPS);
  return `    <style>
      @keyframes caret${s.id} { ${caret} 100% { translate: ${r3(ex)}px ${r3(ey)}px; } }
      ${cam ? `@keyframes cam${s.id} { ${cam} }` : ''}
      @keyframes swell${s.id} { to { scale: ${Math.ceil((2.4 * W) / cw)} ${Math.ceil((2.4 * H) / size)}; } }
    </style>
    <div class="ask" style="${place}font-size:${size}px;${cam ? `animation:cam${s.id} var(--len) linear var(--in) both;` : ''}" data-lint="off">
      <b class="sign">&gt;</b>${cells}
      <span class="caret" style="animation: caret${s.id} var(--len) step-end var(--in) both"><u style="animation: blink 1.06s step-end calc(var(--in) + ${r3(times[times.length - 1] + 0.25)}s) infinite${swell ? `, swell${s.id} .17s cubic-bezier(.7,0,1,.6) calc(var(--in) + ${enter}s) both, solid .3s linear calc(var(--in) + ${enter}s) both` : ''}"></u></span>
    </div>
    <i class="mark" style="--at:${r3(start)}s" data-sfx="typing:at" data-keys="${times.join(',')}"${s.hush ? ' data-sfx-level="9"' : ' data-sfx-level="3"'}></i>
    <i class="mark" style="--at:${r3(start + enter)}s" data-sfx="tap:at key:at"${s.hush ? ' data-sfx-level="10"' : ' data-sfx-level="4"'}></i>`;
}

// how a close-up is framed when the list doesn't say: a different size and angle each time, and a camera
// that's already moving when the shot starts and still moving when it ends
const CAMERA = [
  { zoom: 1.75, tilt: [9, -19, 3], focus: [34, 32], to: [46, 40], toZoom: 1.86 },
  { zoom: 1.12, tilt: [0, 0, 0], focus: [50, 40], to: [50, 44], toZoom: 1.24 },
  { zoom: 2.5, tilt: [4, 14, -4], focus: [58, 30], to: [44, 36], toZoom: 2.5 },
  { zoom: 1.45, tilt: [32, 0, -13], focus: [46, 46], to: [52, 34], toZoom: 1.6 },
];

function fragment(file, id, rel) {
  const html = fs.readFileSync(file, 'utf8');
  const dir = path.dirname(file);
  const local = (u) => (/^(?:[a-z]+:|#|\/|data:)/i.test(u) ? u : rel(path.resolve(dir, u)));
  const fixed = html
    .replace(/\b(src|href|data-src|data-voice)="([^"]+)"/g, (_, a, u) => `${a}="${local(u)}"`)
    .replace(/url\((["']?)([^"')]+)\1\)/g, (_, q, u) => `url(${q}${local(u)}${q})`);
  // its styles reach only its own shot; keyframes and fonts can't be scoped, so they go outside
  return fixed.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => {
    const outside = [];
    const inside = css.replace(/@(?:keyframes|font-face|property)[^{]*\{(?:[^{}]|\{[^{}]*\})*\}|@import[^;]+;/g, (rule) => { outside.push(rule); return ''; });
    return `<style>${outside.join('\n')}\n@scope (#${id}) {${inside}}</style>`;
  });
}

function pictureSize(file) {
  const size = sizeOf(file);
  return size && [size.w, size.h];
}

function screenShot(s, { W, H, dir, rel, index, frames, format }) {
  const screen = { ...s.screen, ...(s.only && s.only[format]) };
  const file = path.resolve(dir, screen.file);
  if (!fs.existsSync(file)) fail(`Shot ${s.n}: no file at ${file}`);
  const isHtml = /\.html?$/i.test(file);
  const isClip = /\.(mp4|mov|webm|m4v)$/i.test(file);
  const size = isHtml ? screen.size || [1440, 900] : pictureSize(file) || screen.size || fail(`Shot ${s.n}: can't read the size of ${screen.file}; add size=WxH.`);
  const auto = CAMERA[index % CAMERA.length];
  // the framings here are for a wide frame; a tall one needs to go in closer on a wide picture
  const closer = format === 'landscape' ? 1 : Math.max(1, Math.min(2.2, (size[0] / size[1]) / (W / H) * 0.8));
  const z0 = screen.zoom || auto.zoom * closer;
  const z1 = screen['to-zoom'] || (screen.zoom ? screen.zoom * (auto.toZoom / auto.zoom) : auto.toZoom * closer);
  const p0 = screen.focus || auto.focus;
  const p1 = screen.to || (screen.focus ? [p0[0] + (auto.to[0] - auto.focus[0]) * 0.4, p0[1] + (auto.to[1] - auto.focus[1]) * 0.4] : auto.to);
  const tilt = screen.tilt || auto.tilt;
  const sway = screen.tilt ? 1.6 : 2.4; // a still angle looks like a mock-up; a slowly turning one, like a camera
  const t0 = screen['to-tilt'] ? tilt : [tilt[0], tilt[1] - (tilt[1] ? sway * Math.sign(tilt[1]) : 0), tilt[2]];
  const t1 = screen['to-tilt'] || [tilt[0], tilt[1] + (tilt[1] ? sway * Math.sign(tilt[1]) : 0), tilt[2]];
  const w = W;
  const h = Math.round((W * size[1]) / size[0]);
  const k = W / size[0]; // HTML is laid out at its own size and scaled to the frame's width
  const eased = { in: (x) => x ** 3, out: (x) => 1 - (1 - x) ** 3, both: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2) }[screen.ease] || ((x) => x);
  // the camera zooms by the same proportion every frame, and what it's looking at slides in step with that
  const poses = Array.from({ length: 25 }, (_, i) => {
    const e = eased(i / 24);
    const z = z0 * (z1 / z0) ** e;
    const across = Math.abs(z1 / z0 - 1) < 0.02 ? e : (1 / z0 - 1 / z) / (1 / z0 - 1 / z1);
    const [x, y] = [0, 1].map((n) => p0[n] + (p1[n] - p0[n]) * across);
    const [rx, ry, rz] = [0, 1, 2].map((n) => r3(t0[n] + (t1[n] - t0[n]) * e));
    return `${r3((i / 24) * 100)}% { transform: translate(${W / 2}px, ${H / 2}px) perspective(${Math.round(W * 1.5)}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${r3(z)}) translate(${r3((-x / 100) * w)}px, ${r3((-y / 100) * h)}px); }`;
  }).join(' ');
  const beat = frames / FPS;
  const marks = s.marks.map((m) => {
    const t = r3(s.from / FPS + m.at * beat);
    if (m.kind === 'mark') return `      <i class="hl" style="left:${m.box[0]}%;top:${m.box[1]}%;width:${m.box[2]}%;height:${m.box[3]}%;--at:${t}s" data-sfx="pencil:at:0.34"></i>`;
    return `      <span class="ptr" style="left:${m.box[0]}%;top:${m.box[1]}%;--at:${t}s"><i data-sfx="click:at" style="--at:${t}s"></i><svg viewBox="0 0 24 24" width="${r3(W / 26 / z0 * 1.2)}"><path d="M4 2l15.5 11.2-6.9 1 3.9 7.5-3.2 1.6-3.8-7.6L4 20.6z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></span>`;
  }).join('\n');
  const inner = isHtml ? `<div class="doc${screen.class ? ` ${esc(screen.class.replace(/,/g, ' '))}` : ''}" id="d${s.id}" style="width:${size[0]}px;height:${size[1]}px;scale:${r3(k)}">${fragment(file, `d${s.id}`, rel)}</div>`
    : isClip ? `<video src="${esc(rel(file))}" data-res="native" data-loop="false"${screen.from ? ` data-offset="${screen.from}"` : ''} style="--in:${at(s.from)}"></video>`
      : `<img src="${esc(rel(file))}" alt="">`;
  const label = s.line ? `\n    <p class="label">${lit(s.line)}</p>` : '';
  return `    <style>@keyframes shot${s.id} { ${poses} }</style>
    <div class="plane${tilt.some(Boolean) ? ' tilted' : ''}" data-lint="off" style="width:${w}px;height:${h}px;animation:shot${s.id} var(--len) linear var(--in) both">
      ${inner}
${marks}
    </div>${label}`;
}

const MEDIA = /\.(jpe?g|png|webp|gif|glb|vrm|fbx|mp4|mov|webm|m4v)$/i;

/** A 3D scene: an empty element the template's engine reads, drawn on the canvas behind the shots. */
function sceneShot(s, { dir, rel, next, frames }) {
  const attrs = { ...s.scene.attrs };
  for (const k of ['src', 'bg', 'character', 'items']) {
    if (!attrs[k]) continue;
    attrs[k] = attrs[k].split(',').map((x) => x.trim()).filter(Boolean).map((x) => {
      if (k === 'items' && !MEDIA.test(x)) return x;
      const file = path.resolve(dir, x);
      if (!fs.existsSync(file)) fail(`Shot ${s.n}: no file at ${file}`);
      return rel(file);
    }).join(',');
  }
  if (s.acts) {
    attrs.plan = s.acts.map((a) => a.join(':')).join(',');
    // the last phone's screen fills the frame with the ground the next shot stands on, so the cut can't be seen
    if (!attrs.out && next && next.ground === 'accent' && s.acts.some(([a]) => a === 'launch')) attrs.out = 'accent';
  }
  const label = s.line ? `\n    <p class="label">${lit(s.line)}</p>` : '';
  return `    <div class="shot" data-shot="${s.scene.name}" data-len="${r3(s.frames / FPS)}"${Object.entries(attrs).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')} style="--in:${at(s.from)}"></div>${label}`;
}

function endShot(s, { meta, frames, rel, dir, format }) {
  const beat = frames / FPS;
  const name = meta.title || '';
  const logoFile = typeof s.logo === 'string' ? s.logo : meta.logo;
  const found = logoFile && [path.resolve(dir, logoFile), path.resolve(logoFile)].find((f) => fs.existsSync(f));
  if (logoFile && !found) fail(`No logo at ${path.resolve(dir, logoFile)}`);
  const step = (k) => `--at:${r3(s.from / FPS + k * beat)}s`;
  const run = s.run ? String(s.run).split(/\s*;;\s*/) : [];
  // as big as they go: on a wide frame each on its own line, on a tall one broken only at a space
  const [, , sw] = SAFE[format];
  const longest = Math.max(1, ...run.flatMap((x) => (format === 'landscape' ? [x] : x.split(/\s+/)).map((w) => w.length + 2 + (x === run[run.length - 1] ? 1 : 0))));
  const size = Math.floor(Math.min(format === 'landscape' ? 54 : 44, (sw - 72) / (longest * MONO)));
  return `    <div class="endcard">
      ${found ? `<img class="logo" src="${esc(rel(found))}" alt="" style="${step(0)}">` : ''}
      ${name ? `<h2 class="fit name" data-text="${esc(typeset(name))}">${esc(typeset(name))}</h2>` : ''}
      ${s.line ? `<p class="line" style="${step(1)}">${lit(s.line)}</p>` : ''}
      ${run.length ? `<div class="run" style="${step(2)};font-size:${size}px">${run.map((x, i) => `<div><b>$</b> ${x.split(/\s+/).map((w, k, all) => `<span>${esc(w)}${i === run.length - 1 && k === all.length - 1 && !s.url ? '<u class="cur"></u>' : ''}</span>`).join(' ')}</div>`).join('')}</div>` : ''}
      ${s.url ? `<p class="url" style="${step(2)}">${esc(s.url)}<u class="cur"></u></p>` : ''}
      ${s.note ? `<p class="small" style="${step(3)}">${esc(typeset(s.note))}</p>` : ''}
    </div>`;
}

// ---------------------------------------------------------------- the page

function build(file, args) {
  if (!fs.existsSync(file)) fail(`No shot list at ${file}`);
  const { meta, body } = parseFrontmatter(fs.readFileSync(file, 'utf8'));
  const shots = parseScript(body).flatMap(parseShot);
  if (!shots.length) fail(`No shots in ${file}: number them, one to a line ("1. You built it.").`);
  shots.forEach((s, i) => { s.id = i + 1; });
  const format = args.format || meta.format || 'landscape';
  if (!SIZES[format]) fail(`format: ${format}? landscape, portrait, or square.`);
  const [W, H] = SIZES[format];
  const dir = path.dirname(path.resolve(file));

  // the music, and its tempo, which sets the length of everything
  const id = sonicIdentity();
  const music = String(meta.music || (id && id.music) || 'percussion').trim();
  const track = /\.(mp3|m4a|wav|aac|ogg|flac)$/i.test(music) ? path.resolve(dir, music) : '';
  if (track && !fs.existsSync(track)) fail(`No music at ${track}`);
  if (!track && music !== 'none' && !GENRES[music]) fail(`music: ${music}? Use a style (${Object.keys(GENRES).join(', ')}), a track (assets/track.mp3), or none.`);
  const sound = track || music === 'none' ? {} : chooseSound({ music: 'percussion', energy: 4 }, id, { music });
  const tempo = snapTempo(parseFloat(meta.bpm) || sound.bpm || GENRES[music]?.bpm || 112.5);
  if (parseFloat(meta.bpm) && Math.abs(tempo.bpm - parseFloat(meta.bpm)) > 0.05) console.warn(`Note: ${meta.bpm} bpm doesn't put a whole number of frames in a beat, so this is cut at ${tempo.bpm}${track ? '; with your own track, trim or retime it to that, or the cuts will drift off the beat' : ''}.`);

  const t = plan(shots, { frames: tempo.frames, format });
  const notes = notesOn(shots, t);
  const duration = r3(t.total / FPS);
  const show = () => {
    for (const s of shots) {
      const what = s.kind === 'words' || s.kind === 'end' ? `${s.framing ? `${s.framing} ` : ''}"${s.line}"` : s.kind === 'type' ? `types "${s.typed}"`
        : `${s.kind} ${s.screen ? s.screen.file : s.scene ? s.scene.name : s.html}${s.acts ? ` (${s.acts.map(([a, from]) => `${a} ${((s.from + from * tempo.frames) / FPS).toFixed(1)}s`).join(', ')})` : ''}${s.line ? ` "${s.line}"` : ''}`;
      const extra = [s.isDrop && 'drop', s.cut && s.cut.how, s.hit && `${s.hit} hit`, s.quiet && 'quiet', s.hush && 'music stops'].filter(Boolean).join(', ');
      console.log(`  ${String(s.n).padStart(2)}. ${(s.from / FPS).toFixed(2).padStart(6)}s  ${String(s.beats).padStart(4)} beats  ${s.ground.padEnd(6)} ${what}${extra ? `  (${extra})` : ''}`);
    }
    console.log(`  Pictures ${Math.round((1 - wordShare(shots)) * 100)}% of the time, words on a plain ground ${Math.round(wordShare(shots) * 100)}%`);
    for (const n of notes) console.warn(`Note: ${n}`);
  };
  if (args.list) {
    console.log(`${duration}s at ${tempo.bpm} bpm (${tempo.frames} frames a beat), ${shots.length} shots, ${format}`);
    show();
    return;
  }

  const page = path.resolve(args.out || `${file.replace(/\.md$/i, '')}${args.format && args.format !== meta.format ? `-${args.format}` : ''}.html`);
  const rel = (f) => path.relative(path.dirname(page), f).split(path.sep).join('/');

  // the look: the list's own, else the brand's
  const look = visualIdentity() || {};
  const hex = (v) => (/^#[0-9a-f]{3,6}$/i.test(v || '') ? v : undefined);
  const accent = hex(meta.accent) || look.accent || '#ff5a1f';
  if (!hex(meta.accent) && !look.accent) notes.push('no accent color is set, so this is a stock orange; give it the brand\'s (accent: at the top of the list, or the Visual Identity)');
  const ink = hex(meta.ink) || '#0c0c0e';
  const paper = hex(meta.paper) || '#f3f2ee';
  const onAccent = contrast(ink, accent) >= contrast(paper, accent) ? ink : paper;
  const [, family, weight] = /^(.*?)(?:\s+(\d{3}))?$/.exec((meta.font || look.head || look.font || 'Archivo').trim());
  const range = weight ? null : WIDTHS[family];
  const query = (f) => f.replace(/ /g, '+');
  const fonts = `@import url("https://fonts.googleapis.com/css2?family=${query(family)}:${range ? `wdth,wght@${range[0]}..${range[1]},100..900` : `wght@${weight || 700}`}&display=block");
  @import url("https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400..800&display=block");`;
  const heavy = weight || (range ? 840 : 700);
  const [sx, sy, sw, sh] = SAFE[format];

  const cues = [];
  const half = (s) => Math.min(6, Math.floor(s.frames / 3)); // half a push, in frames
  let screens = 0;
  const html = shots.map((s, i) => {
    const next = shots[i + 1];
    const ctx = { W, H, format, frames: tempo.frames, dir, rel, meta, next, nextGround: next && next.kind !== 'type' && !next.cut ? next.ground : '', index: s.kind === 'screen' ? screens++ : 0 };
    const inner = s.kind === 'words' ? wordsShot(s, ctx) : s.kind === 'type' ? typeShot(s, ctx) : s.kind === 'screen' ? screenShot(s, ctx)
      : s.kind === '3d' ? sceneShot(s, ctx) : s.kind === 'end' ? endShot(s, ctx) : (() => {
        const f = path.resolve(dir, s.html);
        if (!fs.existsSync(f)) fail(`Shot ${s.n}: no file at ${f}`);
        return `    <div class="stage" id="h${s.id}">${fragment(f, `h${s.id}`, rel)}</div>`;
      })();
    // a push or a zoom overlaps the two shots by half its length on each side of the cut
    const lead = s.cut ? Math.min(half(s), half(shots[i - 1] || s)) : 0;
    const trail = next && next.cut ? Math.min(half(next), half(s)) : 0;
    const from = s.from - lead;
    const to = s.to + trail;
    const move = [];
    const d = (n) => `${r3((2 * n) / FPS)}s`;
    if (lead) move.push(`${s.cut.how === 'zoom' ? 'zoomIn' : `pushIn-${s.cut.to}`} ${d(lead)} ${s.cut.how === 'zoom' ? 'linear' : 'cubic-bezier(.83,0,.17,1)'} ${at(from)} both`);
    if (trail) move.push(`${next.cut.how === 'zoom' ? 'zoomOut' : `pushOut-${next.cut.to}`} ${d(trail)} ${next.cut.how === 'zoom' ? 'linear' : 'cubic-bezier(.83,0,.17,1)'} ${at(s.to - trail)} forwards`);
    if (lead) cues.push(`<i class="mark" style="--at:${at(from)}" data-sfx="whoosh:at"></i>`);
    for (const x of s.sfx || []) cues.push(`<i class="mark" style="--at:${r3((s.from + x.at * tempo.frames) / FPS)}s" data-sfx="${x.sound}:at${x.length ? `:${x.length}` : ''}"></i>`);
    const hit = s.hit || (s.kind !== 'words' ? '' : s.early ? 'hard' : s.burst && s.burst[0] ? 'soft' : '');
    if (hit && hit !== 'none' && !s.isDrop) cues.push(`<i class="mark" style="--at:${r3(s.from / FPS)}s" data-accent="${hit}:at"></i>`);
    const len = r3((to - from) / FPS);
    return `  <!-- ${s.n}. ${(s.from / FPS).toFixed(2)}s, ${s.beats} beats${s.line ? `: ${esc(s.line).replace(/--/g, '-')}` : ''} -->
  <section class="scene ${s.kind === '3d' ? 'drawn' : s.kind}shot ${s.ground}" id="s${s.id}" data-name="${esc((s.name || s.line || s.typed || path.basename(s.screen ? s.screen.file : s.scene ? s.scene.name : s.html || meta.title || '').replace(/\.\w+$/, '')).replace(/[*|]/g, ''))}"${lead ? ` data-cut="${r3(s.from / FPS)}"` : ''} style="--in:${at(from)};--out:${at(to)};--len:${len}s">
  <div class="mv"${move.length ? ` style="animation:${move.join(', ')}"` : ''}>
${inner}
  </div></section>`;
  }).join('\n');

  // what a run does to the music by itself: it stops while the line is typed, until the drop, and again while
  // the button waits to be pressed
  const inside = (s, flag) => {
    if (flag !== 'hush' || !s.acts) return [];
    const act = Object.fromEntries(s.acts.map(([a, from, len]) => [a, [from, from + len]]));
    const out = [];
    if (act.ask) out.push([act.ask[0] + 0.5, act.ask[1]]);
    if (act.gate) out.push([act.gate[0] + 1, act.gate[1] - 1.5]);
    return out.map((w) => w.map((b) => r3((s.from + b * tempo.frames) / FPS)));
  };
  const windows = (flag) => {
    const out = [];
    for (const s of shots) for (const w of s[flag] ? [[r3(s.from / FPS), r3(s.to / FPS)]] : inside(s, flag)) {
      if (out.length && Math.abs(out[out.length - 1][1] - w[0]) < 0.01) out[out.length - 1][1] = w[1]; else out.push(w);
    }
    return out.map((w) => w.join('-')).join(',');
  };
  // the music carries on under the end card until its last line is up, and the last hit lands on that
  const end = shots.find((s) => s.kind === 'end');
  const last = end && end.from + (end.beats >= 9 ? 4 * tempo.frames : 0);
  const attrs = [`data-size="${W}x${H}"`, 'data-drift="creep"', ...(shots.some((s) => s.acts) ? ['data-blur="on"'] : []), `data-duration="${duration}"`, `data-drop="${r3(t.drop / FPS)}"`,
    ...(track ? [`data-music="none"`, `data-music-src="${esc(rel(track))}"`, ...(meta['music-start'] ? [`data-music-start="${parseFloat(meta['music-start']) || 0}"`] : [])]
      : music === 'none' ? ['data-music="none"'] : Object.entries({ ...sound, bpm: tempo.bpm, ...(meta.key ? { key: meta.key } : {}), ...(meta.mode ? { mode: meta.mode } : {}), ...(meta.energy ? { energy: meta.energy } : {}) }).map(([k, v]) => `data-${k}="${esc(String(v))}"`)),
    ...(end ? [`data-end="${r3(last / FPS)}"`] : []),
    ...(windows('quiet') ? [`data-break="${windows('quiet')}"`] : []), ...(windows('hush') ? [`data-hush="${windows('hush')}"`] : [])];

  // the 3D scenes share one canvas behind the shots, drawn by the template's own engine
  let engine = '';
  if (shots.some((s) => s.kind === '3d')) {
    const page3d = fs.readFileSync(TEMPLATE, 'utf8');
    const from = page3d.indexOf('<script type="importmap">');
    engine = page3d.slice(from, page3d.indexOf('</script>', page3d.indexOf('<script type="module">')) + 9);
  }

  const doc = `<!doctype html>
<!--
  A launch film, written by scripts/video/film.js from ${path.relative(path.dirname(page), path.resolve(file))}.
  Edit the shot list and run film.js again rather than editing this page.
-->
<html lang="${esc(meta.lang || 'en')}"><head><meta charset="utf-8"><title>${esc(meta.title || 'Launch film')}</title>
<style>
  ${fonts}
  :root { --W: ${W}px; --H: ${H}px; --beat: ${(tempo.frames / FPS).toFixed(5)}s; --ink: ${ink}; --paper: ${paper}; --accent: ${accent}; --on-accent: ${onAccent}; }
  * { box-sizing: border-box; margin: 0; }
  html, body { width: var(--W); height: var(--H); overflow: hidden; background: var(--ink); }
  body { font-family: "${family}", "Archivo", "Helvetica Neue", Arial, sans-serif; font-weight: ${heavy}; text-rendering: geometricPrecision; -webkit-font-smoothing: antialiased; }
  .ink { --bg: var(--ink); --fg: var(--paper); --pop: var(--accent); }
  .paper { --bg: var(--paper); --fg: var(--ink); --pop: ${contrast(accent, paper) >= 3 ? 'var(--accent)' : 'var(--ink)'}; }
  .accent { --bg: var(--accent); --fg: var(--on-accent); --pop: ${onAccent === ink ? 'var(--paper)' : 'var(--ink)'}; }
  /* a shot is there or it isn't: cuts, not fades */
  .scene { position: absolute; inset: 0; overflow: hidden; visibility: hidden; animation: on var(--len) linear var(--in); }
  @keyframes on { from, to { visibility: visible; } }
  .mv { position: absolute; inset: 0; overflow: hidden; background: var(--bg); color: var(--fg); }
  .mark { display: none; }
  /* a push: both shots on one strip, cut where it moves fastest */
  @keyframes pushIn-left { from { translate: 100% 0; } } @keyframes pushOut-left { to { translate: -100% 0; } }
  @keyframes pushIn-right { from { translate: -100% 0; } } @keyframes pushOut-right { to { translate: 100% 0; } }
  @keyframes pushIn-up { from { translate: 0 100%; } } @keyframes pushOut-up { to { translate: 0 -100%; } }
  @keyframes pushIn-down { from { translate: 0 -100%; } } @keyframes pushOut-down { to { translate: 0 100%; } }
  /* a zoom through the frame: the picture grows at the same rate on both sides of the cut */
  @keyframes zoomOut { ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => { const x = k / 10; return `${k * 10}% { scale: ${r3(2 ** (3.2 * (x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2)))}; visibility: ${x < 0.5 ? 'inherit' : 'hidden'}; }`; }).join(' ')} }
  @keyframes zoomIn { ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => { const x = k / 10; return `${k * 10}% { scale: ${r3(2 ** (3.2 * ((x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2) - 1)))}; visibility: ${x < 0.5 ? 'hidden' : 'inherit'}; }`; }).join(' ')} }

  /* words, sized and broken by the script at the foot of the page */
  .fit { position: absolute; left: ${sx}px; top: ${sy}px; width: ${sw}px; height: ${sh}px; font-size: 100px; font-weight: inherit; line-height: .9; letter-spacing: -.028em; word-spacing: .05em; opacity: 0;
         display: flex; flex-direction: column; justify-content: center; animation: creep var(--len) linear var(--in) both; transform-origin: 0 50%; }
  .fit.set { opacity: 1; }
  .fit em { font-style: normal; color: var(--pop); }
  .fit.low { justify-content: flex-end; transform-origin: 0 100%; } .fit.high { justify-content: flex-start; transform-origin: 0 0; }
  .fit.small { transform-origin: 0 50%; letter-spacing: -.012em; font-weight: ${range ? 560 : heavy}; }
  .fit.crop { left: 0; width: var(--W); align-items: center; transform-origin: 50% 50%; --from: 1.03; --to: 1.09; }
  @keyframes creep { from { scale: var(--from, 1); } to { scale: var(--to, 1.028); } }
  .ln { display: block; white-space: nowrap; overflow: clip; padding: .14em .06em .2em; margin: -.14em -.06em -.2em; width: max-content; }
  .ln > span { display: inline-block; animation: up .4s cubic-bezier(.16,1,.3,1) calc(var(--in) + var(--k) * .066s) both; }
  .in-none .ln > span, .in-byword .ln > span { animation: none; }
  .in-stretch .ln > span { animation: widen .5s cubic-bezier(.16,1,.3,1) calc(var(--in) + var(--k) * .066s) both; }
  .in-slam { animation: creep var(--len) linear var(--in) both, slam .24s cubic-bezier(.12,.8,.2,1) var(--in) both; }
  .in-slam .ln > span { animation: none; }
  @keyframes widen { from { font-stretch: ${range ? range[0] : 100}%; } }
  @keyframes slam { from { transform: scale(1.36); } }
  /* a job crossed off: the bar follows the pen */
  .struck .ln > span { position: relative; }
  .struck .ln { overflow: visible; }
  .struck .ln > span::after { content: ''; position: absolute; left: -.05em; right: -.05em; top: 50%; height: .115em; background: var(--accent); transform-origin: 0 50%;
                              animation: sweep var(--sweep) cubic-bezier(.4,0,.2,1) calc(var(--in) + var(--pen) + var(--k) * .1s) both; }
  .accent .struck .ln > span::after { background: var(--pop); }
  .in-byword .w { visibility: hidden; animation: stay 1s linear calc(var(--in) + var(--k) * var(--beat) / 2) forwards; }
  @keyframes stay { from, to { visibility: inherit; } } /* never more visible than its shot */
  @keyframes up { from { translate: 0 112%; } }

  /* a prompt being typed */
  .ask { position: absolute; font-family: "JetBrains Mono", ui-monospace, Menlo, monospace; font-weight: 600; line-height: 1.25; letter-spacing: 0; white-space: pre; }
  .ask i { position: absolute; font-style: normal; visibility: hidden; animation: stay 1s linear calc(var(--in) + var(--t)) forwards; }
  .ask .sign { position: absolute; left: 0; top: 0; color: var(--accent); }
  .ask .caret { position: absolute; left: 0; top: .1em; width: ${MONO}em; height: 1.06em; }
  .ask .caret u { display: block; width: 86%; height: 100%; background: var(--accent); text-decoration: none; }
  @keyframes blink { 0% { opacity: 1; } 50%, 100% { opacity: 0; } }
  @keyframes solid { from, to { opacity: 1; } }

  /* the product, close up */
  .plane { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
  .plane > img, .plane > video { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .plane::after { content: ''; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--fg) 14%, transparent); border-radius: inherit; }
  .plane.tilted, .plane.tilted > img, .plane.tilted > video { border-radius: 14px; }
  .plane.tilted { box-shadow: 0 60px 120px rgba(0,0,0,.42), 0 14px 30px rgba(0,0,0,.28); }
  .doc { position: absolute; left: 0; top: 0; transform-origin: 0 0; overflow: hidden; background: #fff; color: #17171a; font-weight: 400; border-radius: 10px; }
  .hl { position: absolute; background: var(--accent); mix-blend-mode: multiply; opacity: .78; transform-origin: 0 50%; border-radius: .2em; animation: sweep .34s cubic-bezier(.5,0,.2,1) var(--at) both; }
  .ink .hl { mix-blend-mode: normal; opacity: .42; }
  @keyframes sweep { from { scale: 0 1; } }
  .ptr { position: absolute; animation: point .62s cubic-bezier(.2,.8,.2,1) calc(var(--at) - .7s) both; }
  .ptr svg { position: absolute; left: 0; top: 0; overflow: visible; transform-origin: 0 0; animation: press .2s ease-in-out calc(var(--at) - .06s) both; }
  @keyframes point { from { translate: 380px 300px; opacity: 0; } 25% { opacity: 1; } }
  @keyframes press { 45% { scale: .84; } }
  .label { position: absolute; left: ${sx}px; ${format === 'landscape' ? `bottom: ${H - sy - sh}px` : `top: ${sy + sh - 130}px`}; padding: .2em .38em .26em; background: var(--accent); color: var(--on-accent); font-size: ${format === 'landscape' ? 82 : 76}px; line-height: 1; letter-spacing: -.02em;
           animation: up .36s cubic-bezier(.16,1,.3,1) var(--in) both; }
  .label em { font-style: normal; }
  .stage { position: absolute; inset: 0; container-type: size; }
  /* a 3D scene: the canvas behind everything, showing through */
  canvas.art { position: absolute; left: 0; top: 0; width: var(--W); height: var(--H); }
  .drawnshot .mv { background: none; }
  .shot { display: none; }
  /* text written out a word at a time (data-stream), behind the same cursor the prompt has */
  .wd { position: relative; white-space: nowrap; visibility: hidden; animation: stay 1s linear calc(var(--in) + var(--t)) forwards; }
  .blk { visibility: hidden; animation: stay 1s linear calc(var(--in) + var(--t)) forwards; }
  .written .wd, .written .blk { visibility: inherit; animation: none; } .written .wd::after { display: none; }
  .wd::after { content: ''; position: absolute; left: calc(100% + .1em); top: .08em; width: .5em; height: 1.08em; background: var(--accent); visibility: hidden; animation: stay var(--d) linear calc(var(--in) + var(--t)); }

  /* the end card */
  .endcard { position: absolute; left: ${sx}px; top: ${sy}px; width: ${sw}px; height: ${sh}px; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; }
  .endcard .fit { position: relative; left: 0; top: 0; width: 100%; height: ${format === 'landscape' ? 360 : 330}px; flex: none; justify-content: flex-end; transform-origin: 0 100%; --to: 1; }
  .endcard .logo { height: ${format === 'landscape' ? 132 : 150}px; margin-bottom: 26px; }
  .endcard .logo, .endcard .line, .endcard .url, .endcard .run, .endcard .small { animation: arrive .5s cubic-bezier(.16,1,.3,1) var(--at) both; }
  @keyframes arrive { from { opacity: 0; translate: 0 34px; } }
  .endcard .line { font-size: ${format === 'landscape' ? 72 : 62}px; font-weight: ${range ? 620 : heavy}; line-height: 1.12; letter-spacing: -.016em; margin-top: 40px; text-wrap: balance; }
  .endcard .line em { font-style: normal; color: var(--pop); }
  .endcard .url, .endcard .run { font-family: "JetBrains Mono", ui-monospace, Menlo, monospace; font-weight: 600; margin-top: 58px; line-height: 1.55; }
  .endcard .url { font-size: ${format === 'landscape' ? 54 : 42}px; }
  .endcard .run { padding: 26px 36px; background: color-mix(in srgb, var(--fg) 9%, transparent); border-radius: 12px; }
  .endcard .run div { padding-left: 2ch; text-indent: -2ch; }
  .endcard .run span { white-space: nowrap; }
  .endcard .run b { color: var(--pop); font-weight: 700; }
  .endcard .cur { display: inline-block; width: .52em; height: 1.02em; vertical-align: -.16em; margin-left: .18em; background: var(--accent); animation: blink 1.06s step-end var(--at) infinite; }
  .accent .endcard .cur { background: var(--fg); }
  .endcard .small { font-size: ${format === 'landscape' ? 42 : 36}px; font-weight: 500; letter-spacing: 0; margin-top: 30px; opacity: .72; }
</style>${engine ? `\n${engine}` : ''}</head>
<body class="film ${format}" ${attrs.join(' ')}>
${engine ? `  <canvas class="art" width="${W}" height="${H}" data-lint="off"></canvas>\n` : ''}${html}
  ${cues.join('\n  ')}
<script>
// Writes an element's words out one at a time, behind a cursor. A shot has only one: when the next
// element starts, it goes there.
const streams = [];
const clock = (t) => Math.floor(t * 1e4) / 1e4; // (never later than the frame it's meant for)
for (const el of document.querySelectorAll('[data-stream]')) {
  const beat = ${(tempo.frames / FPS).toFixed(5)}, every = 1 / (parseFloat(el.dataset.stream) || 30);
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts = [];
  while (walk.nextNode()) texts.push(walk.currentNode);
  let t = (parseFloat(el.dataset.at) || 0) * beat;
  const all = [];
  for (const node of texts) {
    // a bullet, or the rule over a row, comes in with its first word
    if (node.textContent.trim()) for (let b = node.parentElement; b && el.contains(b); b = b.parentElement) {
      if (b.classList.contains('blk') || getComputedStyle(b).animationName !== 'none') continue;
      b.classList.add('blk'); b.style.setProperty('--t', clock(t) + 's');
    }
    const parts = document.createDocumentFragment();
    for (const piece of node.textContent.split(/(\\s+)/)) {
      if (!piece.trim()) { parts.append(piece); continue; }
      const w = document.createElement('span'); w.className = 'wd'; w.textContent = piece;
      parts.append(w); all.push([w, clock(t)]); t += every;
    }
    node.replaceWith(parts);
  }
  if (all.length) streams.push({ shot: el.closest('.scene'), all });
}
for (const { shot, all } of streams) {
  const next = Math.min(...streams.filter((s) => s.shot === shot).map((s) => s.all[0][1]).filter((t) => t > all[0][1]));
  all.forEach(([w, t], i) => {
    const until = Math.min(next, i + 1 < all.length ? all[i + 1][1] : t + 60); // it waits at the end of the last
    w.style.setProperty('--t', t + 's'); w.style.setProperty('--d', Math.max(0, until - t).toFixed(4) + 's');
  });
}
// Breaks and sizes the words so they're as big as their frame allows. A family that comes in every width
// has each line set to the same measure by its width, the way a poster is, not by stretching it.
window.renderReady = document.fonts.load('${heavy} 100px "${family}"').then(() => document.fonts.ready).then(() => {
  const RANGE = ${JSON.stringify(range)};
  const probe = document.body.appendChild(Object.assign(document.createElement('span'), { style: 'position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0' }));
  const measure = (text, wide, like) => { // its width, in ems
    probe.textContent = text;
    Object.assign(probe.style, { fontSize: '100px', letterSpacing: like.ls, wordSpacing: '.05em', fontWeight: like.weight, fontStretch: wide + '%' });
    return probe.getBoundingClientRect().width / 100;
  };
  const splits = (list, n) => { // every way to break the words into n lines, in order
    if (n === 1) return [[list.join(' ')]];
    const out = [];
    for (let i = 1; i <= list.length - n + 1; i++) for (const rest of splits(list.slice(i), n - 1)) out.push([list.slice(0, i).join(' '), ...rest]);
    return out;
  };
  const LEAD = .84; // from one line's foot to the next, in ems, set this big
  // set that tight, the tail of a "g" lands on the "h" under it: how far apart these lines have to be for
  // nothing to touch, from where each letter really is
  const pen = document.createElement('canvas').getContext('2d');
  const reach = new Map();
  const letters = (text, wide, like) => {
    measure(text, wide, like);
    pen.font = like.weight + ' 100px "${family}"';
    const spot = document.createRange(), out = [];
    for (let i = 0; i < text.length; i++) {
      const c = text[i], key = like.weight + c;
      if (/\\s/.test(c)) continue;
      if (!reach.has(key)) { const m = pen.measureText(c); reach.set(key, [m.actualBoundingBoxAscent / 100, m.actualBoundingBoxDescent / 100]); }
      spot.setStart(probe.firstChild, i); spot.setEnd(probe.firstChild, i + 1);
      const box = spot.getBoundingClientRect();
      out.push([box.left / 100, box.right / 100, ...reach.get(key)]);
    }
    return out;
  };
  const leading = (rows, need) => {
    rows.slice(1).forEach((below, k) => {
      for (const [a, b, , down] of rows[k]) for (const [c, d, up] of below) if (a < d + .02 && c < b + .02) need = Math.max(need, down + up + .045);
    });
    return need;
  };
  for (const el of document.querySelectorAll('.fit')) {
    const cs = getComputedStyle(el);
    const like = { ls: '-.028em', weight: cs.fontWeight };
    const raw = el.dataset.text.trim();
    const kind = ['low', 'high', 'small', 'crop', 'name'].find((k) => el.classList.contains(k)) || 'fill';
    const W = el.clientWidth, H = el.clientHeight, tall = innerHeight > innerWidth;
    const plain = raw.replace(/\\*/g, '');
    const fixed = plain.includes('|') ? [plain.split('|').map((x) => x.trim()).filter(Boolean)] : null;
    const list = plain.split(/\\s+/);
    const most = kind === 'name' ? (tall ? 2 : 1) : kind === 'crop' ? 1 : kind === 'small' ? 3 : Math.min(tall ? 5 : 3, list.length);
    const options = fixed || Array.from({ length: most }, (_, i) => i + 1).filter((n) => n <= list.length).flatMap((n) => splits(list, n));
    const room = { fill: [W, H], low: [W * (tall ? 1 : .8), H * .62], high: [W * (tall ? 1 : .8), H * .62], small: [W * (tall ? .94 : .62), H * .4], crop: [innerWidth * 1.07, H * 1.2], name: [W, H] }[kind];
    const narrow = RANGE ? Math.max(RANGE[0], kind === 'small' ? 96 : 70) : 100, wide = RANGE ? (kind === 'small' ? 100 : RANGE[1]) : 100;
    const cap = kind === 'small' ? (tall ? 88 : 100) : kind === 'low' || kind === 'high' ? (tall ? 300 : 340) : 900;
    const least = kind === 'small' ? 1.02 : LEAD; // small, it needs the usual room between its lines
    const even = kind === 'low' || kind === 'high' || kind === 'small'; // these keep their own lengths; the rest fill the measure
    const sizeAt = (lines, lead) => Math.min(room[0] / Math.max(...lines.map((x) => measure(x, narrow, like))), room[1] / (.74 + lead * (lines.length - 1)), cap);
    const widths = (lines, size) => { // each line set to the measure by its width
      if (!RANGE) return lines.map(() => 100);
      const goal = Math.min(room[0], even ? Math.max(...lines.map((x) => measure(x, 100, like))) * size : room[0]);
      return lines.map((text) => {
        let lo = narrow, hi = wide;
        for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (measure(text, mid, like) * size > goal) hi = mid; else lo = mid; }
        return +lo.toFixed(1);
      });
    };
    // bigger is better, and between two about as big, the one with fewer, fuller lines
    const rate = (lines, size) => size * (.7 + .3 * lines.reduce((s, x) => s + Math.min(1, measure(x, wide, like) * size / room[0]), 0) / lines.length) * (1 - .03 * lines.length);
    const best = options.map((lines) => ({ lines, score: rate(lines, sizeAt(lines, least)) })).sort((x, y) => y.score - x.score).slice(0, 8).map(({ lines }) => {
      let size = sizeAt(lines, least), set = widths(lines, size);
      const lead = leading(lines.map((x, k) => letters(x, set[k], like)), least);
      if (lead > least) { size = sizeAt(lines, lead); set = widths(lines, size); }
      return { lines, size, set, lead, score: rate(lines, size) };
    }).sort((x, y) => y.score - x.score)[0];
    el.style.fontSize = best.size.toFixed(1) + 'px';
    el.style.lineHeight = best.lead.toFixed(3);
    // what's lit, by word, so the marks survive the line breaks
    const lit = []; let on = false;
    for (const w of raw.split(/[\\s|]+/).filter(Boolean)) { const opens = w.startsWith('*'), shuts = /\\*[^\\w]*$/.test(w) && (w.length > 1); lit.push(on || opens); on = (on || opens) && !shuts; }
    el.textContent = '';
    let n = 0;
    best.lines.forEach((text, k) => {
      const ln = document.createElement('span'); ln.className = 'ln'; ln.style.setProperty('--k', k);
      const run = document.createElement('span');
      for (const [i, w] of text.split(' ').entries()) {
        if (i) run.append(' ');
        const word = document.createElement(lit[n] ? 'em' : 'span'); word.className = 'w'; word.style.setProperty('--k', n); word.textContent = w; run.append(word); n++;
      }
      ln.append(run); el.append(ln);
      if (RANGE) run.style.fontStretch = best.set[k] + '%';
    });
    el.classList.add('set');
  }
  probe.remove();
});
</script>
</body></html>
`;
  fs.writeFileSync(page, doc);
  console.log(`Wrote ${page}: ${duration}s at ${tempo.bpm} bpm, ${shots.length} shots, ${W}x${H}`);
  show();
  if (!args.noCheck) {
    const check = spawnSync(process.execPath, [path.join(__dirname, 'render.js'), page, '--check'], { stdio: 'inherit' });
    if (check.status !== 0) console.warn('Fix what --check lists, then run film.js again.');
  }
  const shown = path.relative(process.cwd(), page);
  console.log(`Next: node ${path.join(__dirname, 'render.js')} ${shown.startsWith('..') ? page : shown} <out.mp4> --draft`);
}

function main() {
  const argv = process.argv.slice(2);
  const args = { positional: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') args.out = argv[++i];
    else if (argv[i] === '--format') args.format = argv[++i];
    else if (argv[i] === '--list') args.list = true;
    else if (argv[i] === '--no-check') args.noCheck = true;
    else if (argv[i] === '-h' || argv[i] === '--help') args.help = true;
    else args.positional.push(argv[i]);
  }
  const [file] = args.positional;
  if (args.help || !file) {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^[\s\S]*?\/\*/, '').replace(/^ \* ?/gm, ''));
    process.exit(args.help ? 0 : 2);
  }
  build(file, args);
}

if (require.main === module) main();

module.exports = { snapTempo, parseShot, plan, notesOn, wordShare, runActs, typeTimes, typeset, RUN_ACTS };
