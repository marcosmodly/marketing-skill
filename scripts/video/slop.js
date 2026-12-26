#!/usr/bin/env node
'use strict';
/*
 * The AI-slop check: looks for what makes a video read as made by a machine that wasn't paying
 * attention, in the copy, the page, and the rendered file. references/ai-slop.md says what each
 * one is and what to do instead.
 *
 * Usage:
 *   node slop.js <script.md>              a compose.js, montage.js, or cut.js script
 *   node slop.js <page.html>              the page: its copy, colors, type, motion, pace, and sound effects
 *   node slop.js <video.mp4> [--sheet x.jpg]   the render: stills, rhythm, flashes, how it sounds, and a sheet
 *   node slop.js <clip.mp4> --clip        one generated shot: repeated frames, flicker, drift, sound
 *   node slop.js --text <file or ->       any other copy: a caption, a post, an email (headings skipped)
 *   ... several files at once; --json for the findings as data
 *
 * "Fix" is a known tell, and the check fails on it (exit 1). "Look" is something that's often a
 * tell and sometimes a choice: keep it only for a reason. Some tells can't be measured (a hand with
 * six fingers, a face that changes between shots, lettering that isn't letters), so a video always
 * comes with a sheet and a list to go through by eye. A clean run isn't a claim that nobody will
 * notice: it says the known, measurable tells aren't there. It isn't for hiding that a video is AI
 * either: a realistic AI scene, voice, or person still gets the platform's AI label.
 */
const fs = require('fs');
const path = require('path');
const F = require('./footage');
const { MOVES } = require('./foley');

// ---- the copy
const S = "['\u2019]";
// phrases that say nothing about this product or this viewer, whoever wrote them
const PHRASES = [
  [/\bdelv(e|es|ing)\b/i, 'say what you do: "look at", "dig into"'],
  [/\b(unlock|unleash|harness)(es|ing)?\s+(the\s+|your\s+|its\s+)?(full\s+)?(power|potential|secrets?|magic|growth|possibilities)\b/i, 'name the thing it lets someone do'],
  [/\bgame[- ]?chang(er|ers|ing)\b/i, 'say what changed, with the number if you have it'],
  [/\bin (today|this)(['\u2019]s)? (fast[- ]paced|digital|modern|ever[- ]changing|competitive|day and age)\b/i, 'cut it and start on the point'],
  [/\b(take|taking) (your|the|our) [\w ]{2,30} to the next level\b/i, 'say what the next level is'],
  [/\bsay goodbye to\b/i, 'say what replaces it'],
  [/\blook no further\b/i, 'cut it'],
  [/\b(imagine|picture) a world\b/i, 'show one real moment instead'],
  [/\bthe future of [\w ]{2,30} is (here|now)\b/i, 'say what it does today'],
  [/\b(cutting[- ]edge|state[- ]of[- ]the[- ]art|next[- ]gen(eration)?|best[- ]in[- ]class|world[- ]class)\b/i, 'name the one thing it does better'],
  [/\b(revolutioni[sz]|transform)(e|es|ing) (the way|how) \w+/i, 'say what the person does differently'],
  [/\b(elevate|supercharge|turbocharge|skyrocket|empower)(s|ing)?\s+(your|you|the|their)\b/i, 'use the plain verb: speed up, raise, help'],
  [/\bseamless(ly)?\b/i, 'say what no longer gets in the way'],
  [/\b(embark on|a testament to|rich tapestry|in the realm of|navigat\w+ the (complex|ever|landscape)\w*)\b/i, 'write it the way you\'d say it'],
  [/\bit(['\u2019]s| is) (important|worth|crucial) (to note|noting|to remember)\b/i, 'just say the thing'],
  [/\b(let(['\u2019]s)?|we(['\u2019]ll| will)|time to) dive (in|into|deep)\b/i, 'start with the first point'],
  [/\b(buckle up|let that sink in|read that again|mind[- ]?blow(n|ing)|hits different)\b/i, 'the line has to earn it without being told to'],
  [/\bhere(['\u2019]s| is) (the (kicker|thing|deal|truth)|where it gets (interesting|good))\b/i, 'go straight to it'],
  [/\b(and|but)? ?honestly\?\s/i, 'cut it'],
  [/\bthe (result|catch|best part|secret|twist|kicker|outcome|takeaway)\?\s/i, 'a question nobody asked, answered at once: just say it'],
  [/\bno (fluff|bs|gimmicks|hype)\b(,|\.| just)/i, 'leaving the fluff out says it better'],
  [/\bwhether you(['\u2019]re| are) (a|an|just) [^.!?\n]{3,50}\bor\b/i, 'pick the one this is for'],
];
// true often enough in plain writing that it's a look, not a fix
const WEAK = [
  [/\b(leverag(e|es|ing)|utili[sz](e|es|ing)|streamlin(e|es|ing)|robust|holistic|innovative|effortless(ly)?|curated|vibrant|bustling|ultimate|comprehensive)\b/i, 'a word that fits any product; use the specific one'],
  [/\b(save (you )?(time and money|money and time)|boost (your )?productivity|grow your business|increase efficiency|10x)\b/i, 'a benefit anyone can claim; say how much, or what exactly'],
  [/\b(moreover|furthermore|additionally|in conclusion|ultimately)\b/i, 'essay glue; nobody says it aloud'],
];
// "it's not X, it's Y" and its relatives
const NOT_X = [
  new RegExp(`\\b(it|this|that|they|we|you)(${S}(s|re)| is| are)?\\s*(isn${S}t|aren${S}t|not)\\s+(just|only|merely|simply|about|really about)?\\s*[^.!?\\n]{2,60}[,;.\u2014\u2013-]+\\s*(it|this|that|they|we|you)(${S}(s|re)| is| are)\\b`, 'i'),
  /\bnot (just |only )?(a |an |another )?[\w'\u2019 ]{2,30}\.\s+(not |just )(a |an )?[\w'\u2019 ]{2,30}\./i,
];
const HASHTAG = /(?<=^|\s)#[a-z]\w+/gi;
const EMOJI = /\p{Extended_Pictographic}/gu;
const count = (text, re) => (text.match(re) || []).length;
const show = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 70);

// Findings in a piece of copy. `lines` are its separate lines or captions; `spoken` is a script.
// `spoken`: somebody says it, so dashes and long sentences count for more. `cards`: a film's title cards, a
// few words each by design.
function copyFindings(lines, { spoken = false, cards = false } = {}) {
  const found = [];
  const add = (level, tell, where, fix) => found.push({ level, tell, where, fix });
  const clean = lines.map((l) => l.replace(/\*([^*]+)\*/g, '$1').trim()).filter(Boolean);
  const text = clean.join('\n');
  for (const [re, fix] of PHRASES) for (const l of clean) { const m = re.exec(`${l} `); if (m) add('fix', `stock phrase "${show(m[0])}"`, show(l), fix); }
  for (const [re, fix] of WEAK) for (const l of clean) { const m = re.exec(l); if (m) add('look', `empty word "${show(m[0])}"`, show(l), fix); }
  const flat = clean.join(' ');
  const not = NOT_X.map((re) => re.exec(flat)).filter(Boolean);
  if (not.length) add('fix', '"not this, it\'s that"', show(not[0][0]), 'say the second half on its own; it\'s the point');
  // (a one-word line on its own isn't a triplet: three short sentences back to back are)
  const three = /(?:^|[.!?\n]\s*)((?:[\w'\u2019-]+(?: [\w'\u2019-]+)?[.!]\s+){2}[\w'\u2019-]+(?: [\w'\u2019-]+){0,2}[.!])(?=\s|$)/.exec(flat);
  if (three && !cards) add('look', 'three short fragments in a row', show(three[1]), 'keep the one that matters, or make it a sentence');
  const n = flat.split(/\s+/).filter(Boolean).length;
  const dashes = count(flat, /\u2014| -- /g);
  if (dashes && (spoken || n < 60 || dashes / n > 0.012)) add('fix', `${dashes} em dash${dashes > 1 ? 'es' : ''}`, show((clean.find((l) => /\u2014| -- /.test(l)) || '')), 'a period or a comma; captions in the wild don\'t have them');
  const emoji = count(flat, EMOJI);
  const led = clean.filter((l) => /^\s*[-*]?\s*\p{Extended_Pictographic}\uFE0F?\s+\S/u.test(l)).length;
  if (led >= 3) add('fix', `${led} lines start with an emoji`, '', 'an emoji as a bullet is the house style of generated posts; drop them');
  else if (emoji > 3 && emoji / Math.max(1, n) > 0.04) add('look', `${emoji} emoji in ${n} words`, '', 'keep one, where it says something the words don\'t');
  if (count(flat, HASHTAG) > 5) add('look', `${count(flat, HASHTAG)} hashtags`, '', 'three that fit');
  const bangs = count(flat, /!/g);
  if (bangs >= 3) add('look', `${bangs} exclamation marks`, '', 'let one line be excited, or none');
  const sentences = flat.split(/(?<=[.!?])\s+/).map((s) => s.split(/\s+/).length).filter((k) => k > 0);
  const units = spoken ? clean.map((l) => l.split(/\s+/).length) : sentences;
  if (units.length >= 5 && F.spread(units) < 0.18) add('look', 'every line is about the same length', `${Math.min(...units)} to ${Math.max(...units)} words each`, 'people vary: one three-word line, one that runs on');
  const firsts = new Map();
  for (const l of clean) { const w = (/^[\w'\u2019]+/.exec(l.toLowerCase()) || [])[0]; if (w) firsts.set(w, (firsts.get(w) || 0) + 1); }
  for (const [w, k] of firsts) if (k >= 3 && k / clean.length >= 0.5 && clean.length >= 4) add('look', `${k} of ${clean.length} lines start with "${w}"`, '', 'change how some of them open');
  if (spoken && clean.length >= 4 && n >= 35 && !/\d|["\u201c]|%|\$|\b(two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|thirty|fifty|hundred|thousand|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(text) && !/(?<=[a-z,] )[A-Z][a-z]+/.test(text)) {
    add('look', 'nothing specific in the whole script', '', 'one real number, name, place, price, or thing a customer said; that\'s what a generator can\'t know');
  }
  return found;
}

// ---- a script
const TAG = /\s*\[(?:(?:bg|shot|cut|card|source|sfx|gfx|clip|photo|label|move|fit|focus|sound|trim)\s*:[^\]]*|quiet|hush)\]/gi;
// searches that come back with the pictures everyone has seen
const STOCK = /\b(handshak\w*|business (people|team|meeting|man|woman)|team ?(work|meeting)|(happy|smiling|diverse) (people|team|woman|man|customer|friends)\w*|technology( background)?|digital (world|transformation|background)|futuristic|(ai|artificial intelligence|robot( hand)?)|brain|innovation|success|abstract|network|data( center)?|city ?(scape|skyline)?( timelapse)?|laptop( typing)?|typing on (a )?(laptop|keyboard)|office( work)?|productivity|growth( chart)?)\b/i;

function checkScript(file) {
  const { parseFrontmatter } = require('./compose');
  const { meta, body } = parseFrontmatter(fs.readFileSync(file, 'utf8'));
  const raw = body.split('\n').map((l) => /^\s*(?:\d+[.)]|-)\s+(.*)$/.exec(l)).filter(Boolean).map((m) => m[1]);
  const lines = raw.map((l) => l.replace(TAG, '').trim()).filter(Boolean);
  const cards = [...body.matchAll(/\[card:\s*([^\]]+)\]/gi)].map((m) => m[1]);
  const out = copyFindings([meta.hook, ...lines, meta.cta].filter(Boolean).map(String), { spoken: true });
  for (const f of copyFindings(cards, {})) if (!out.some((o) => o.tell === f.tell)) out.push(f);
  const add = (level, tell, where, fix) => out.push({ level, tell, where, fix });
  if (meta.hook) for (const p of require('./hook').checkHook(String(meta.hook)).problems) add('fix', `the hook: ${p}`, show(String(meta.hook)), 'node hook.js --goal <goal> suggests shapes');
  const composed = /\[(bg|shot|card):/i.test(body) || meta.recordings || meta.voice || meta.edit;
  if (composed && !meta.recordings && (!meta.voice || /^af_heart$/i.test(String(meta.voice)))) {
    const brand = path.join(__dirname, '..', '..', 'references', 'brand-voice.md');
    const saved = fs.existsSync(brand) && /^-\s*Voice:\s*(?!.*af_heart)\S+/mi.test((/^## Video Setup\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(fs.readFileSync(brand, 'utf8')) || [])[1] || '');
    if (!saved || meta.voice) add('look', 'the default voice', 'af_heart', 'the most-heard AI narrator there is: the user\'s own recording (recordings:) beats every voice, or pick another and set speed:');
  }
  const queries = [...body.matchAll(/\[bg:\s*([^\]]+)\]/gi)].flatMap((m) => m[1].split('|')).map((q) => q.trim()).filter(Boolean);
  const files = queries.filter((q) => /\.(jpe?g|png|webp|gif|mp4|mov|webm|m4v)$/i.test(q));
  const searched = queries.filter((q) => !files.includes(q));
  const dull = searched.filter((q) => STOCK.test(q) && q.split(/\s+/).length <= 3);
  if (dull.length) add('fix', `stock search "${dull[0]}"${dull.length > 1 ? ` and ${dull.length - 1} more` : ''}`, dull.slice(0, 4).join(', '), 'search the actual thing in the line, with a place, a hand, a time of day: "flour on a bakery counter, early morning"');
  if (searched.length >= 3 && !files.length && !cards.length) add('look', 'every picture is stock', `${searched.length} searches, none of the user's own`, 'one real screenshot, photo, or phone clip does more than all of them; or a text card where no picture says it');
  if (composed && lines.length >= 6 && !cards.length && !/\[(gfx|cut|shot):/i.test(body)) add('look', 'every line gets the same treatment', 'a picture with a caption, start to finish', 'one text card, one graphic, one moment held longer');
  return out;
}

// ---- a page
async function checkPage(file) {
  const R = require('./render');
  const { chromium } = R.loadPlaywright();
  const browser = await R.launchBrowser(chromium);
  try {
    const { page, settings } = await R.preparePage(browser, file, {});
    const duration = settings.duration || 10;
    const times = await R.slideTimes(page, duration);
    const seen = new Map();
    const looks = [];
    for (const t of times) {
      await R.seek(page, t);
      const s = await page.evaluate(snapshot);
      looks.push({ t, ...s });
      for (const x of s.texts) if (!seen.has(x)) seen.set(x, t);
    }
    const kit = await page.evaluate(facts);
    const out = pageFindings(looks, kit, [...seen.keys()], path.basename(file), file);
    return [...out, ...effectFindings(settings.cues.filter((c) => c.time < duration), kit.outs.filter((t) => t < duration - 0.1), duration)];
  } finally {
    await browser.close();
  }
}

// In the page, at a settled moment: the words on screen, how much of the frame has something in it,
// and the color behind it all.
function snapshot() {
  const W = innerWidth;
  const H = innerHeight;
  const cell = 30;
  const cols = Math.ceil(W / cell);
  const rows = Math.ceil(H / cell);
  const used = new Uint8Array(cols * rows);
  const texts = [];
  const tiles = [];
  const sizes = [];
  let media = false;
  const visible = (el) => {
    let o = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      o *= parseFloat(cs.opacity);
    }
    return o > 0.5;
  };
  const mark = (r) => {
    for (let y = Math.max(0, Math.floor(r.top / cell)); y < Math.min(rows, Math.ceil(r.bottom / cell)); y++) {
      for (let x = Math.max(0, Math.floor(r.left / cell)); x < Math.min(cols, Math.ceil(r.right / cell)); x++) used[y * cols + x] = 1;
    }
  };
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('script, style, .field')) continue;
    if (el.matches('.bg-media, canvas, video, iframe') && visible(el)) { const r = el.getBoundingClientRect(); if (r.width * r.height > 0.3 * W * H) media = true; mark(r); }
    if (el.matches('img, svg') && !el.matches('.bg-media') && visible(el)) mark(el.getBoundingClientRect());
    // a drawn thing (a card, a phone, a bubble) fills its box
    const bg = getComputedStyle(el).backgroundColor;
    if (!/, 0\)$|transparent/.test(bg) && !el.matches('.bg')) { const r = el.getBoundingClientRect(); if (r.width * r.height > 0.01 * W * H && r.width * r.height < 0.7 * W * H && visible(el)) mark(r); }
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!visible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(el);
    for (const r of range.getClientRects()) if (r.width > 2) mark(r);
    texts.push(el.textContent.trim().replace(/\s+/g, ' '));
    if (el.closest('.tiers, .stack, .grid')) tiles.push(texts[texts.length - 1]);
    sizes.push(parseFloat(getComputedStyle(el).fontSize));
  }
  const field = [...document.querySelectorAll('.field, .bg.card, .scene > .mv')].filter((f) => {
    const cs = getComputedStyle(f);
    const clip = cs.clipPath;
    return visible(f) && !/inset\(100%|inset\(0(px)? 0(px)? 0(px)? 100%|inset\(0(px)? 100%|circle\(0(px|%)?/.test(clip);
  }).pop();
  return {
    texts: [...new Set(texts)], tiles, filled: used.reduce((a, b) => a + b, 0) / used.length, biggest: Math.max(0, ...sizes), media,
    ground: getComputedStyle(field || document.body).backgroundColor,
  };
}

// In the page, once: its entrances, scene lengths, alignment, and the painted-on looks.
function facts() {
  const sec = (v) => { v = String(v || '').trim(); return v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v); };
  const entrances = {};
  for (const a of window.everyAnimation()) {
    const el = a.effect && a.effect.target;
    if (!el || a.effect.pseudoElement || el.closest('.bg, .field, .say, .cam, .gx-layer')) continue;
    if (!/In$/.test(a.animationName || '') || /^(nowIn|fadeIn)$/.test(a.animationName)) continue;
    entrances[a.animationName] = (entrances[a.animationName] || 0) + 1;
  }
  const scenes = [...document.querySelectorAll('.scene')];
  const outs = [...new Set(scenes.map((s) => sec(s.style.getPropertyValue('--out'))).filter((v) => v > 0))].sort((a, b) => a - b);
  const painted = { orbs: 0, gradientText: 0, purple: 0, glass: 0 };
  const families = {};
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('script, style')) continue;
    const cs = getComputedStyle(el);
    const blur = parseFloat((/blur\(([\d.]+)px/.exec(cs.filter) || [])[1]);
    if (blur >= 50 && cs.borderRadius.includes('50%') && cs.display !== 'none' && !el.matches('.bg-media')) painted.orbs++;
    const img = cs.backgroundImage;
    if (/gradient/.test(img)) {
      if ((cs.webkitBackgroundClip || cs.backgroundClip) === 'text') painted.gradientText++;
      const hues = [...img.matchAll(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/g)].filter((m) => m[4] === undefined || parseFloat(m[4]) > 0.3).map((m) => {
        const [r, g, b] = m.slice(1, 4).map((v) => v / 255);
        const hi = Math.max(r, g, b); const d = hi - Math.min(r, g, b);
        if (d < 0.2) return -1;
        return 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
      });
      if (hues.filter((h) => h > 225 && h < 310).length >= 2) painted.purple++;
    }
    if (/blur/.test(cs.backdropFilter || '')) painted.glass++;
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(cs.fontSize) >= 80) {
      const f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      families[f] = (families[f] || 0) + 1;
    }
  }
  return {
    entrances, outs, painted, families, scenes: scenes.length, centered: scenes.filter((s) => s.matches('.center')).length,
    film: !!document.querySelector('.scene > .mv'), everyday: document.body.classList.contains('fyp'), branded: !!document.querySelector('style#brand'),
    accent: getComputedStyle(document.body).getPropertyValue('--accent').trim().toLowerCase(), hasLook: !!document.body.dataset.look,
    voiced: document.querySelectorAll('[data-voice], [data-clip], [data-audio]').length,
    duration: parseFloat(document.body.dataset.duration) || 0,
  };
}

// The sample copy each template ships with, so a page that still says it is caught.
function sampleCopy(name) {
  const dir = path.join(__dirname, 'templates');
  const out = new Map();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    const body = html.slice(html.indexOf('</head>')).replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, '');
    for (const m of body.matchAll(/>([^<>]+)</g)) {
      const t = m[1].replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
      if (t.split(' ').length >= 4) out.set(t.toLowerCase(), f);
    }
  }
  return out;
}

// Sound effects, judged the way a sound editor would cut them back: most of a film should have none.
function effectFindings(cues, cuts, seconds) {
  const out = [];
  const add = (level, tell, where, fix) => out.push({ level, tell, where, fix });
  if (seconds >= 8 && cues.length > seconds) {
    const count = {};
    for (const c of cues) count[c.sound] = (count[c.sound] || 0) + 1;
    const [most, n] = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
    add('look', `${cues.length} sound effects in ${Math.round(seconds)}s`, `${n} of them ${most}`, 'keep the ones on what moves fast, what lands, and what gets pressed; a thing that only appears needs none');
  }
  // the scene's way out and the next one's way in are one cut
  const at = cuts.filter((t, i) => !i || t - cuts[i - 1] > 0.3);
  const on = {};
  for (const t of at) {
    const c = cues.find((x) => MOVES.includes(x.sound) && Math.abs(x.time - t) <= 0.3);
    if (c) on[c.sound] = (on[c.sound] || 0) + 1;
  }
  const [same, times] = Object.entries(on).sort((a, b) => b[1] - a[1])[0] || ['', 0];
  if (at.length >= 4 && times / at.length > 0.74) add('look', `the same ${same} on ${times} of ${at.length} cuts`, '', 'save it for the one or two moves that are fast, and let the rest land on the beat with nothing on them');
  return out;
}

function pageFindings(looks, kit, texts, name, file) {
  const isTemplate = path.dirname(path.resolve(file)) === path.join(__dirname, 'templates');
  // an emoji that's a picture (on its own, or on a tile in a tier list or a starter pack) isn't in the copy
  const tiles = new Set(looks.flatMap((l) => l.tiles));
  const copy = texts.filter((t) => t.length < 400 && /[\p{L}\p{N}]/u.test(t)).map((t) => (tiles.has(t) ? t.replace(EMOJI, '') : t));
  const out = copyFindings(copy, { cards: kit.film });
  const add = (level, tell, where, fix) => out.push({ level, tell, where, fix });
  const holes = texts.filter((t) => /\[[A-Za-z][^\]]{1,60}\]/.test(t));
  if (holes.length && !isTemplate) add('fix', 'a placeholder is still on screen', show(holes[0]), 'fill it with the real thing, or cut the scene');
  if (!isTemplate) {
    const sample = sampleCopy(name);
    const left = texts.filter((t) => sample.has(t.toLowerCase()));
    if (left.length) add('fix', 'the template\'s sample copy is still there', show(left[0]), `rewrite it (${left.length} line${left.length > 1 ? 's' : ''})`);
    if (!kit.branded && !kit.hasLook && !kit.film) add('look', 'the template\'s own colors and type', kit.accent, 'node brand.js applies the Visual Identity; without one, ask for the brand\'s color and font, or pick a look (look.js)');
  }
  if (kit.painted.orbs) add('fix', `${kit.painted.orbs} blurred glowing orb${kit.painted.orbs > 1 ? 's' : ''} in the background`, '', 'a flat color, a real picture, or a texture');
  if (kit.painted.gradientText) add('fix', 'gradient-filled text', '', 'one solid color');
  if (kit.painted.purple) add('look', 'a purple-to-blue gradient', '', 'the default color of generated design; use the brand\'s, flat');
  if (kit.painted.glass >= 3) add('look', `${kit.painted.glass} frosted-glass panels`, '', 'solid panels, or none');
  const moves = Object.entries(kit.entrances).sort((a, b) => b[1] - a[1]);
  const total = moves.reduce((a, [, n]) => a + n, 0);
  if (!kit.everyday && total >= 8 && moves[0][1] / total > 0.72) add('look', `${moves[0][1]} of ${total} entrances are the same move`, moves[0][0], 'lift for headlines, slam for the word that lands, swipe for a list; and let something simply be there');
  if (!kit.everyday && kit.scenes >= 4 && kit.centered === kit.scenes) add('look', 'every scene is centered', '', 'hang the type off the left edge, and center the one that deserves it');
  const cuts = [0, ...kit.outs, ...(kit.duration ? [kit.duration] : [])];
  const lengths = cuts.slice(1).map((t, i) => t - cuts[i]).filter((v) => v > 0.6);
  if (lengths.length >= 5 && F.spread(lengths) < 0.13) add('look', 'every scene is the same length', `about ${F.mean(lengths).toFixed(1)}s each`, 'hold the one that matters, and clip the rest');
  const drawn = looks.filter((l) => !l.media);
  if (drawn.length >= 3) {
    const thin = drawn.filter((l) => l.filled < 0.09);
    if (!kit.everyday && thin.length / drawn.length > 0.5) add('look', 'most of the frame is empty', `${thin.length} of ${drawn.length} moments, under a tenth filled`, 'bigger type (class huge), or a picture of the thing');
    if (new Set(drawn.map((l) => l.ground)).size === 1 && drawn.length >= 5 && drawn.length === looks.length && !kit.everyday) add('look', 'one background from start to end', drawn[0].ground, 'change the ground on the turns (.field f-accent, f-paper), or put footage behind it');
  }
  const type = Object.keys(kit.families);
  if (!kit.everyday && !kit.branded && type.length === 1 && /^(Inter|Roboto|Poppins|Montserrat|Arial|Liberation Sans)$/i.test(type[0])) add('look', `the big type is ${type[0]}`, '', 'the font every tool defaults to; set the brand\'s, or a display face with a voice');
  return out;
}

// ---- a video
const EYES = {
  clip: [
    'Hands: count the fingers, and watch what they hold when they move.',
    'Faces: teeth, ears, glasses, and hairline stay the same from first frame to last.',
    'Lettering: signs, labels, and screens spell real words, or are out of focus.',
    'Physics: feet grip the ground, liquid falls, cloth and hair follow the body late.',
    'Background people and objects: nobody melts, doubles, or walks through a wall.',
    'Light: the shadows agree with the lamp or window in the shot.',
  ],
  video: [
    'Mute it: does the first second say what it is and who it\'s for?',
    'Pause on each scene: would anyone in this trade recognise it as theirs, or could any brand post it?',
    'One thing in it is real: the user\'s product, place, face, voice, or number.',
    'Any generated shot: hands, faces, and lettering hold up in the enlarged row.',
    'The same person, product, and room look the same in every shot.',
    'Listen once with your eyes shut: names said right, a breath here and there, no two lines read the same way.',
    'Listen again on a phone speaker, turned down: the words and the hits still come through.',
    'Would you cut a second out of it? Cut it.',
  ],
};

// How a finished video sounds, against what well-made ones measure (references/ai-slop.md, "The sound").
function soundFindings(h) {
  const out = [];
  if (!h) return out;
  if (h.opening < -9) out.push(['look', 'it opens quietly', `the first second is ${Math.round(-h.opening)} dB under the rest`, 'start on a hit, a word, or the music at full level; a slow fade up is for a film people have already chosen to watch']);
  if (h.seconds > 40 && h.range < 2.2 && !h.stops.length) out.push(['look', 'the sound never changes level', `${h.range.toFixed(1)} LU of range over ${Math.round(h.seconds)}s`, 'thin the music out before the turn, or stop it (data-break, data-hush), so the next part can land']);
  if (h.width < -19) out.push(['look', 'the sound is close to mono', `its sides are ${Math.round(-h.width)} dB under its middle`, 'fine for a voice alone; music needs players in different places: a recorded style, or a produced track']);
  if (h.ending > -14) out.push(['look', 'the sound is cut off at the end', '', 'let the last note ring out and fade; fine if it is meant to loop']);
  if (h.peak > 0) out.push(['look', `the sound peaks at +${h.peak.toFixed(1)} dBTP`, '', 'over full scale, so it can crackle on a phone; keep the peaks under -1']);
  return out;
}

function checkVideo(file, { clip = false, sheet } = {}) {
  const info = F.probe(file);
  const out = [];
  const add = (level, tell, where, fix) => out.push({ level, tell, where, fix });
  const at = (t) => `${t.toFixed(1)}s`;
  const frames = F.grays(file, info, { limit: 600 });
  const { diff, cuts } = F.changes(frames);
  const fps = info.fps;
  const seconds = frames.count / fps;
  const inCut = new Set(cuts.flatMap((i) => [i - 1, i, i + 1]));
  const moving = diff.filter((_, i) => i > 0 && !inCut.has(i));
  // held pictures
  const held = F.stills(diff, fps, { least: clip ? 0.5 : 2.5 });
  if (held.length) {
    const [a, b] = held.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0];
    add(clip ? 'fix' : 'look', `the picture is frozen for ${(b - a).toFixed(1)}s`, `${at(a)} to ${at(b)}`, clip ? 'cut the clip before it, or generate again' : 'fine to read a list or land a punchline; otherwise give it a move or a cut');
  }
  // repeated frames in something that is otherwise moving: a low-rate clip stretched to 24 or 30
  const active = moving.filter((d) => d > 0.05);
  const zero = moving.length - active.length;
  const heldFrames = held.reduce((n, [a, b]) => n + Math.round((b - a) * fps), 0);
  const repeats = (zero - heldFrames) / Math.max(1, moving.length - heldFrames);
  if (clip && repeats > 0.12 && F.median(active) > 0.25) add('fix', `${Math.round(repeats * 100)}% of its frames are repeats`, `${fps.toFixed(0)}fps file`, 'it was made at a lower rate and stretched; generate it at 24 or more');
  // flicker: brightness that jumps up and back within a few frames, away from cuts
  const light = Array.from({ length: frames.count }, (_, i) => F.mean([...frames.at(i)]));
  let jumps = 0;
  for (let i = 1; i < light.length - 1; i++) {
    if (inCut.has(i)) continue;
    const up = light[i] - light[i - 1];
    const down = light[i + 1] - light[i];
    if (up * down < 0 && Math.min(Math.abs(up), Math.abs(down)) > 1.6) jumps++;
  }
  const flash = F.flashing(frames);
  if (flash.most > 3) add('fix', `it flashes ${flash.most} times in one second`, `from ${at(flash.at)}`, 'more than three can set off a seizure (WCAG 2.3.1); space them out, or keep quick shots on one ground');
  if (jumps / seconds > 1.5) add('fix', 'the brightness flickers', `${(jumps / seconds).toFixed(1)} times a second`, clip ? 'generate it again; ffmpeg\'s deflicker filter helps a mild case' : 'find the shot that does it and replace it');
  if (!clip) {
    const marks = [0, ...cuts.map((i) => i / fps), seconds];
    const shots = marks.slice(1).map((t, i) => t - marks[i]);
    if (shots.length >= 6 && F.spread(shots) < 0.13) add('look', 'the cuts land like a metronome', `${shots.length} shots of about ${F.mean(shots).toFixed(1)}s`, 'hold one, and cut two short; on the music is good, on every bar is a slideshow');
    if (seconds > 12 && !cuts.length && F.median(moving) < 0.4) add('look', 'hardly anything moves, and nothing cuts', at(seconds), 'a cut, a push in, or a second picture');
  } else {
    if (cuts.length) add('look', `${cuts.length} cut${cuts.length > 1 ? 's' : ''} inside one generated shot`, cuts.slice(0, 4).map((i) => at(i / fps)).join(', '), 'if you asked for one take, the scene jumped; use the part before or after');
    // detail: full-size crops through the clip. (Grain isn't a tell: compressed camera footage has next to none either.)
    const marks = [0.08, 0.3, 0.5, 0.7, 0.92].map((p) => p * info.duration);
    const detail = marks.map((t) => F.crop(file, info, t)).map((c) => c && F.detail(c)).filter((v) => v !== null);
    if (detail.length === marks.length && !cuts.length && info.duration <= 12 && Math.max(...detail.slice(-2)) < Math.min(...detail.slice(0, 2)) * 0.62) {
      add('look', 'it goes soft towards the end', `${Math.round((1 - detail[4] / detail[0]) * 100)}% less detail than at the start`, 'compare the first and last frames; if the picture was lost rather than the camera moving off, use the first seconds');
    }
    if (info.duration > 8.5 && !cuts.length) add('look', `one shot held for ${info.duration.toFixed(0)}s`, '', 'generated shots hold up for two to four seconds; cut away before it drifts');
    if (Math.min(info.width, info.height) < 1000) add('look', `${info.width}x${info.height}`, '', 'small for a 1080-wide frame, so it will look softer than what it cuts against');
  }
  if (info.sound) {
    const env = F.envelope(file, { step: 0.05 });
    const loud = Math.max(0, ...env);
    if (loud < 0.002) add(clip ? 'look' : 'fix', 'the sound track is silent', '', clip ? 'put the place\'s own sound under it' : 'music, a voice, or at least the room');
    else {
      let gap = 0;
      let longest = 0;
      let where = 0;
      env.forEach((v, i) => { gap = v < 0.00005 ? gap + 1 : 0; if (gap > longest) { longest = gap; where = (i - gap + 1) * 0.05; } });
      if (longest * 0.05 > 0.4 && where + longest * 0.05 < seconds - 0.6) add('look', `the sound drops to nothing for ${(longest * 0.05).toFixed(1)}s`, `at ${at(where)}`, 'no real room is that quiet; lay room tone or the music under it');
      if (!clip) for (const f of soundFindings(F.hearing(file))) add(...f);
    }
  } else if (!clip) add('fix', 'no sound at all', '', 'a feed video without sound reads as unfinished');
  const shown = sheet ? F.lookSheet(file, info, sheet) : [];
  return { findings: out, eyes: EYES[clip ? 'clip' : 'video'], shown, info, cuts: cuts.length, seconds };
}

// ---- output
function print(name, r) {
  const fixes = r.findings.filter((f) => f.level === 'fix');
  const looks = r.findings.filter((f) => f.level === 'look');
  console.log(`${name}: ${fixes.length ? `${fixes.length} to fix` : 'nothing to fix'}${looks.length ? `, ${looks.length} to look at` : ''}`);
  for (const f of [...fixes, ...looks]) console.log(`  ${f.level === 'fix' ? 'Fix ' : 'Look'}  ${f.tell}${f.where ? ` (${f.where})` : ''}\n        ${f.fix}`);
  if (r.eyes) {
    const when = r.sheet && !F.canWrite() ? ` (frames at ${r.shown.map((t) => `${t.toFixed(1)}s`).join(', ')})` : '';
    console.log(`  By eye${r.sheet ? `, in ${r.sheet}${when} and in the video itself` : ', since these can\'t be measured'}:`);
    for (const e of r.eyes) console.log(`    [ ] ${e}`);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const files = [];
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--sheet') args.sheet = argv[++i];
    else if (['--text', '--clip', '--json', '--help'].includes(argv[i])) args[argv[i].slice(2)] = true;
    else if (argv[i].startsWith('--')) { console.error(`Unknown option ${argv[i]}`); process.exit(2); } else files.push(argv[i]);
  }
  if (args.help || !files.length) {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^[\s\S]*?\/\*/, '').replace(/^ \* ?/gm, ''));
    process.exit(args.help ? 0 : 2);
  }
  let code = 0;
  const data = [];
  for (const file of files) {
    if (file !== '-' && !fs.existsSync(file)) { console.error(`No file at ${file}`); process.exit(2); }
    let r;
    if (args.text || file === '-' || /\.txt$/i.test(file)) r = { findings: copyFindings(fs.readFileSync(file === '-' ? 0 : file, 'utf8').split('\n').filter((l) => !/^#{1,6}\s/.test(l))) };
    else if (/\.(md|markdown)$/i.test(file)) r = { findings: checkScript(file) };
    else if (/\.html?$/i.test(file)) r = { findings: await checkPage(file) };
    else if (/\.(mp4|mov|webm|m4v|mkv)$/i.test(file)) {
      const sheet = args.sheet || (args.json ? undefined : `${file.replace(/\.[^.]+$/, '')}-look.jpg`);
      r = { ...checkVideo(file, { clip: args.clip, sheet }), sheet };
    } else { console.error(`${file}: give a script (.md), a page (.html), a video, or --text <file>`); process.exit(2); }
    if (r.findings.some((f) => f.level === 'fix')) code = 1;
    if (args.json) data.push({ file, findings: r.findings, byEye: r.eyes || [] });
    else print(file, r);
  }
  if (args.json) console.log(JSON.stringify(data, null, 2));
  process.exit(code);
}

if (require.main === module) main().catch((e) => { console.error(e.message || e); process.exit(2); });

module.exports = { copyFindings, checkScript, checkPage, checkVideo };
