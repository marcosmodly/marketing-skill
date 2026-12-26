#!/usr/bin/env node
'use strict';
/*
 * Applies the project's Visual Identity (references/brand-voice.md) to a video page: its
 * colors, its display font, and an end card with the logo and handle that lands on the sonic
 * logo, so the brand is seen and heard together at the end of every video. The visual
 * counterpart of the Sonic Identity.
 *
 * Usage:
 *   node brand.js <page.html> [--endcard | --no-endcard]
 *   node brand.js --show                     # the Visual Identity it finds, and its contrast
 *
 * Running it again replaces what it added before. The end card adds 2.2 seconds after the
 * video's last scene, which is held to the next beat of the page's own music so that the cut to the
 * card is on it. It goes on marketing and narrated pages by default, not on everyday
 * posts (they loop better without one); --endcard and --no-endcard override that.
 * compose.js applies it on its own, and montage.js applies a client's (state/clients/<slug>.md,
 * the same sections) with their contact lines and fine print on the card.
 *
 * In brand-voice.md:
 *   ## Visual Identity
 *   - Accent: #db7350
 *   - Background: #0f0f13
 *   - Text: #f3f2ee
 *   - Font: Space Grotesk          (any Google Fonts family; everyday posts keep TikTok Sans)
 *   - Headline font: DM Serif Display   (optional: the hook and text cards; two families are enough.
 *                                    A weight after the name picks one: "Inter 800"; without one, the regular)
 *   - Caution: #e0605a             (optional: ~wrong~ words, struck through)
 *   - Positive: #3fbf7f            (optional: checkmarks and good outcomes)
 *   - Logo: state/videos/assets/logo.png
 *   - Handle: @yourbrand
 *   - Character: state/videos/assets/hero.glb   (your own rigged 3D character, in the mascot's place)
 */
const fs = require('fs');
const path = require('path');
const { GENRES } = require('./soundtrack');
const { tempoOf } = require('./score');
const { strikes } = require('./foley');
const { SEEN_AFTER } = require('./edit');

const ROOT = path.resolve(__dirname, '..', '..');
// The end card is added after the video's own end, so nothing is cut short. The music's last hit
// lands on the cut to it (score.js, landing) and rings out while it's up.
const ENDCARD_SECONDS = 2.2;

function fail(message) {
  console.error(message);
  process.exit(2);
}

// The Visual Identity section of brand-voice.md, or null while it's the placeholder.
function visualIdentity(file = path.join(ROOT, 'references', 'brand-voice.md')) {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  const section = (/^## Visual Identity\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(text) || [])[1] || '';
  if (!section.trim() || /not yet configured/i.test(section)) return null;
  const field = (name) => {
    const v = ((new RegExp(`^-[ \\t]*${name}:[ \\t]*(\\S.*)$`, 'mi')).exec(section) || [])[1]; // (an empty one is empty, not the next line)
    return v ? v.replace(/\s*\(.*\)\s*$/, '').trim() : undefined;
  };
  const color = (v) => (v && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ? v : undefined);
  const id = {
    accent: color(field('Accent')), bg: color(field('Background')), text: color(field('Text')),
    font: field('Font'), logo: field('Logo'), handle: field('Handle'), character: field('Character'),
    head: field('Headline font'), bad: color(field('Caution')), ok: color(field('Positive')),
  };
  if (id.font && !/^[A-Za-z0-9 ]+$/.test(id.font)) id.font = undefined;
  if (id.head && !/^[A-Za-z0-9 ]+$/.test(id.head)) id.head = undefined;
  return Object.values(id).some(Boolean) ? id : null;
}

// ---- color math (sRGB), for derived shades and WCAG contrast
const rgb = (hex) => {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const toHex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => toHex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const luminance = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// The text color that reads best on a fill: white or near-black, whichever has more contrast
// (stickers and labels on the accent are small text, so every bit counts).
const onAccent = (fill) => (contrast('#ffffff', fill) >= contrast('#121212', fill) ? '#fff' : '#121212');
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// The accent as ink on the light ground: the same hue and saturation, darkened until it reads
// (templates/build.py does the same for its own palettes).
function accentInk(hex, ground = '#f5f6f7', need = 4.6) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const [hi, lo] = [Math.max(r, g, b), Math.min(r, g, b)];
  const d = hi - lo;
  let l = (hi + lo) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  for (; l > 0; l -= 0.01) {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h % 2) - 1));
    const m = l - c / 2;
    const part = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h) % 6];
    const out = toHex(part.map((v) => (v + m) * 255));
    if (contrast(out, ground) >= need) return out;
  }
  return '#000000';
}
// `color` moved toward `toward` just far enough to reach `need` against `ground`.
function until(color, toward, ground, need = 4.6) {
  for (let t = 0; t <= 1.0001; t += 0.05) if (contrast(mix(color, toward, t), ground) >= need) return mix(color, toward, t);
  return toward;
}

// The shared default palette in templates/build.py, for whatever the identity leaves out.
const DEFAULTS = { accent: '#ffc531', bg: '#14213a', text: '#f6f6f4' };

// Contrast warnings for the identity's colors: white text sits on the accent (highlighted
// captions, buttons), and body text on the background.
function contrastProblems(id, defaults = DEFAULTS) {
  const c = { ...defaults, ...Object.fromEntries(Object.entries(id || {}).filter(([, v]) => v)) };
  const problems = [];
  const onAccent = contrast('#ffffff', c.accent);
  if (id && id.accent && onAccent < 3) problems.push(`white text on the accent ${c.accent} has a contrast of ${onAccent.toFixed(1)}:1, under 3:1, so highlighted captions, stickers, and buttons on it use dark text instead (a darker accent keeps them white)`);
  const body = contrast(c.text, c.bg);
  if (body < 4.5) problems.push(`text ${c.text} on background ${c.bg} has a contrast of ${body.toFixed(1)}:1, under 4.5:1`);
  return problems;
}

const DISP_RESET = '--disp-w: 100%; --disp-k: 1; --disp-lh: 1.03; --disp-ls: -.025em;';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Finds a brand file (the logo, the character) and copies it into the page's assets/ folder as
// <name>.<ext> if it isn't there. Returns its src relative to the page, or null.
function placeFile(file, pageDir, name) {
  const candidates = path.isAbsolute(file) ? [file] : [path.join(pageDir, file), path.join(ROOT, file), path.resolve(file)];
  const found = candidates.find((f) => fs.existsSync(f));
  if (!found) return null;
  const assets = path.join(pageDir, 'assets');
  if (path.dirname(path.resolve(found)) === path.resolve(assets)) return `assets/${path.basename(found)}`;
  fs.mkdirSync(assets, { recursive: true });
  const to = `${name}${path.extname(found)}`;
  fs.copyFileSync(found, path.join(assets, to));
  return `assets/${to}`;
}

// Rewrites the attributes of the page's real <body> tag, the one after </head> (the templates'
// doc comment mentions <body data-*> too).
function onBody(html, edit) {
  const at = html.indexOf('</head>');
  return html.slice(0, at) + html.slice(at).replace(/<body([^>]*)>/, (m, attrs) => `<body${edit(attrs)}>`);
}

// The tempo a recorded style will pick for a page that doesn't set one (score.js, tempoOf), from the times
// written in it. render.js reads the same ones off the page once it's open: when each cut is seen, the
// accents, and the sounds that strike.
function tempoOn(html, { style, duration, drop }) {
  const cuts = [];
  const hits = [];
  const marks = [];
  for (const [tag] of html.slice(html.indexOf('</head>')).replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(?!body)\w+\b[^<>]*>/g)) {
    const at = (name) => parseFloat((new RegExp(`--${name}:\\s*(-?[\\d.]+)s\\b`).exec(tag) || [])[1]);
    const attr = (name) => (new RegExp(`\\b${name}="([^"]*)"`).exec(tag) || [])[1] || '';
    const classes = attr('class').split(/\s+/);
    const slot = classes.includes('field') ? 'field' : classes.includes('bg') ? (classes.find((c) => c.startsWith('t-')) || 't-fade').slice(2) : null;
    const cut = parseFloat(attr('data-cut')) || (slot ? at('in') + (SEEN_AFTER[slot] || 0) : classes.includes('scene') || classes.includes('shot') ? at('in') : NaN);
    if ((!slot || at('in') > 0) && cut > 0.05 && !cuts.some((t) => Math.abs(t - cut) < 0.3)) cuts.push(+cut.toFixed(3));
    for (const token of attr('data-accent').split(/\s+/).filter(Boolean)) {
      const [strength, on = 'in'] = token.split(':');
      if (at(on) >= 0) hits.push({ time: at(on), strength });
    }
    for (const token of `${attr('data-sfx')} ${attr('data-gx-sfx')}`.split(/\s+/).filter(Boolean)) {
      const [sound, name] = token.split(':');
      const time = at(name || 'in');
      if (strikes(sound) && time < duration) marks.push(time);
    }
  }
  return tempoOf({ style, duration, drop, cuts, hits, marks });
}

// The first beat of the page's music at or after a time: where the cut to the end card, and the music's
// last hit with it, belongs. The time itself when there's no beat to know (a licensed track, no music), or
// when the page says where the music ends.
function nextBeat(html, attrs, time) {
  const value = (name) => (new RegExp(`data-${name}="([^"]*)"`).exec(attrs) || [])[1];
  const style = value('music') || 'soul'; // (render.js's own)
  if (!GENRES[style] || value('music-src') || value('end')) return time;
  const drop = parseFloat(value('drop')) || 0;
  const beat = 60 / (parseFloat(value('bpm')) || (GENRES[style].recorded ? tempoOn(html, { style, duration: time, drop }) : GENRES[style].bpm));
  const t = drop + Math.ceil((time - drop) / beat - 0.05) * beat;
  return t > drop && t - time < 1 ? +t.toFixed(2) : time;
}

// Applies the identity to the page's HTML. Returns { html, changes, problems }.
// lines: contact lines under the handle (a name, a phone number, a website); fine: small print
// (a brokerage and license number); seconds: how long the card stays up; solid: on a ground of its own,
// for a card that follows footage; onBeat: whether the last scene may be held to the next beat first.
function applyIdentity(html, id, { pageDir = '.', endcard, lines = [], fine = '', seconds = ENDCARD_SECONDS, solid = false, onBeat = true } = {}) {
  const changes = [];
  const problems = contrastProblems(id);
  // what an earlier run added
  html = html.replace(/<style id="brand">[\s\S]*?<\/style>\n?/, '').replace(/<link id="brand-font"[^>]*>\n?/g, '')
    .replace(/\n? *<!-- brand:endcard -->[\s\S]*?<!-- \/brand:endcard -->/, '');
  html = html.replace(/(<div class="scene[^"]*") style="--out:[\d.]+s" data-brand-out>/, '$1>');
  html = onBody(html, (attrs) => {
    const base = /\s*data-brand-base="([\d.]+)"/.exec(attrs);
    return base ? attrs.replace(base[0], '').replace(/data-duration="[\d.]+"/, `data-duration="${base[1]}"`) : attrs;
  });

  const vars = [];
  // text on the accent: white when it reads (3:1, these are big words), else near-black
  // with an accent but no background, a near-black leaning to the accent: a template's own base color was
  // picked for its own accent, not for the brand's
  let shapes = '';
  const base = { bg: id.bg || (id.accent ? mix('#121317', id.accent, 0.1) : DEFAULTS.bg), text: id.text || DEFAULTS.text };
  if (id.accent) vars.push(`--accent: ${id.accent};`, `--on-accent: ${onAccent(id.accent)};`, `--accent-ink: ${accentInk(id.accent)};`);
  if (id.bg || id.accent) {
    vars.push(`--bg: ${base.bg};`, `--card: ${mix(base.bg, '#ffffff', 0.08)};`, `--line: ${mix(base.bg, '#ffffff', 0.18)};`);
    if (!id.bad) vars.push(`--bad: ${until('#e0605a', '#ffffff', base.bg)};`);
    if (!id.ok) vars.push(`--ok: ${until('#3fbf7f', '#ffffff', base.bg)};`);
  }
  // the two flat tones the everyday posts alternate: the brand's accent, taken deep enough for its text. Orange
  // and yellow go brown when they're darkened, so those keep the dark base, with the accent in the shapes
  let tones = [];
  if (id.accent) {
    const [r, g, b] = rgb(id.accent);
    const warm = r > b && r >= g * 0.98 && g > b && (g - b) / Math.max(1, r - b) > 0.25;
    tones = warm ? [base.bg, mix(base.bg, base.text, 0.12)]
      : [until(mix(id.accent, base.bg, 0.35), base.bg, base.text, 6), until(mix(id.accent, base.bg, 0.75), base.bg, base.text, 6)];
    vars.push(`--tone-a: ${tones[0]};`, `--tone-b: ${tones[1]};`);
    if (warm) shapes = `  .f-a, .f-b { --shape: ${id.accent}; }`;
  }
  if (id.text) vars.push(`--text: ${id.text};`);
  if (id.bad) vars.push(`--bad: ${id.bad};`);
  if (id.ok) vars.push(`--ok: ${id.ok};`);
  if (id.text || id.bg || id.accent) vars.push(`--muted: ${[mix(base.bg, '#ffffff', 0.08), ...tones].reduce((c, ground) => until(c, base.text, ground), mix(base.text, base.bg, 0.42))};`);
  const css = [];
  if (vars.length) {
    css.push(`  :root { ${vars.join(' ')} }`);
    if (shapes) css.push(shapes);
    changes.push(`colors (${['accent', 'bg', 'text', 'bad', 'ok'].filter((k) => id[k]).map((k) => `${{ bad: 'caution', ok: 'positive' }[k] || k} ${id[k]}`).join(', ')})`);
  }
  let fontLink = '';
  if (id.font) {
    if (id.font !== 'Inter') fontLink = `<link id="brand-font" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${id.font.trim().replace(/ /g, '+')}:wght@500;600;700;800;900&display=block">\n`;
    // everyday posts keep TikTok Sans, the platforms' own caption font
    css.push(`  body:not(.fyp) { font-family: "${id.font}", "Inter", "Liberation Sans", "Noto Color Emoji", sans-serif; }`);
    // the big type is the brand's too, at the base size: the templates' own is condensed or wide, and sized for that
    if (!id.head) css.push(`  :root { --font-disp: "${id.font}"; ${DISP_RESET} }`);
    changes.push(`font ${id.font}`);
  }
  // the headline font: the hook and text cards (the body font stays for captions and labels)
  if (id.head) {
    // "Inter 800" asks for that weight; a display face without one ("Archivo Black") is used as drawn
    const [, family, weight] = /^(.*?)(?:\s+(\d{3}))?$/.exec(id.head.trim());
    fontLink += `<link id="brand-font" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${family.replace(/ /g, '+')}${weight ? `:wght@${weight}` : ''}&display=block">\n`;
    css.push(`  body { --font-head: "${family}"; --head-weight: ${weight || 400}; }`);
    html = onBody(html, (attrs) => (/\bhas-head\b/.test(attrs) ? attrs : /class="/.test(attrs) ? attrs.replace(/class="([^"]*)"/, 'class="$1 has-head"') : `${attrs} class="has-head"`));
    css.push(`  :root { --font-disp: "${family}"; ${DISP_RESET} }`);
    changes.push(`headline font ${id.head}`);
  }
  if (css.length || fontLink) html = html.replace('</head>', `${fontLink}<style id="brand">\n${css.join('\n')}\n</style>\n</head>`);

  // the brand's own 3D character takes the mascot's place in a 3D video, unless the page names one
  if (id.character && /data-shot="(mascot|desk|title|icons|button)"/.test(html)) {
    const tag = /<body([^>]*)>/.exec(html.slice(html.indexOf('</head>')));
    if (tag && !/data-character=/.test(tag[1])) {
      // under its own name: a Mixamo download's name says which move its clip is ("Waving.fbx")
      const src = placeFile(id.character, pageDir, path.basename(id.character, path.extname(id.character)));
      if (!src) problems.push(`character ${id.character} not found; the robot mascot stands in`);
      else {
        html = onBody(html, (attrs) => `${attrs} data-character="${esc(src)}"`);
        changes.push(`character ${src}`);
      }
    }
  }

  // the real <body> tag, after </head> (the template's doc comment mentions <body data-*> too)
  const body = /<body([^>]*)>/.exec(html.slice(html.indexOf('</head>')));
  const duration = body && parseFloat((/data-duration="([\d.]+)"/.exec(body[1]) || [])[1]);
  const everyday = body && /class="[^"]*\bfyp\b/.test(body[1]) && !/class="say auto"/.test(html);
  const wantCard = endcard ?? !everyday;
  if (wantCard && (id.logo || id.handle || lines.length || fine) && duration > 2) {
    const at = onBeat ? nextBeat(html, body[1], duration) : duration;
    const logo = id.logo ? placeFile(id.logo, pageDir, 'logo') : null;
    if (id.logo && !logo) problems.push(`logo ${id.logo} not found; the end card shows the handle only`);
    const parts = [];
    if (logo) parts.push(`<img class="logo" src="${esc(logo)}" alt="">`);
    if (id.handle) parts.push(`<div class="handle">${esc(id.handle)}</div>`);
    for (const line of lines) parts.push(`<div class="line">${esc(line)}</div>`);
    if (fine) parts.push(`<div class="fine">${esc(fine)}</div>`);
    if (parts.length) {
      // the last scene (the one with no --out) leaves where the video used to end
      let cleared = false;
      html = html.replace(/<div class="scene([^"]*)">(?![\s\S]*<div class="scene[^"]*">)/, (m, cls) => {
        cleared = true;
        // gone by the time the logo lands on the same ground; a card with its own covers it, so that's a cut
        return `<div class="scene${cls}" style="--out:${(solid ? at : at - 0.3).toFixed(2)}s" data-brand-out>`;
      });
      const total = +(at + seconds).toFixed(2);
      html = onBody(html, (attrs) => `${attrs.replace(/data-duration="[\d.]+"/, `data-duration="${total}"`)} data-brand-base="${duration}"`);
      const card = `  <!-- brand:endcard -->\n  <div class="endcard${solid ? ' solid' : ''}" style="--in:${at}s">${parts.join('')}</div>\n  <!-- /brand:endcard -->`;
      html = html.replace(/\n<\/body>/, `\n${card}\n</body>`);
      const shown = [logo && 'logo', id.handle && 'handle', lines.length && `${lines.length} contact line${lines.length > 1 ? 's' : ''}`, fine && 'fine print'].filter(Boolean);
      changes.push(`end card from ${at}s, making the video ${total}s (${shown.join(', ')})${cleared ? '' : '; no open last scene found, so it overlays the last frame'}`);
    }
  }
  return { html, changes, problems };
}

function main() {
  const argv = process.argv.slice(2);
  const args = { positional: [] };
  for (const a of argv) {
    if (a === '--show') args.show = true;
    else if (a === '--endcard') args.endcard = true;
    else if (a === '--no-endcard') args.endcard = false;
    else if (a === '-h' || a === '--help') args.help = true;
    else args.positional.push(a);
  }
  if (args.help || (!args.show && !args.positional.length)) {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^[\s\S]*?\/\*/, '').replace(/^ \* ?/gm, ''));
    process.exit(args.help ? 0 : 2);
  }
  const id = visualIdentity();
  if (args.show) {
    if (!id) return console.log('No Visual Identity saved yet in references/brand-voice.md.');
    console.log(JSON.stringify(id, null, 2));
    for (const p of contrastProblems(id)) console.warn(`Warning: ${p}`);
    return;
  }
  if (!id) fail('No Visual Identity saved yet in references/brand-voice.md; the page keeps its template colors.');
  const page = args.positional[0];
  if (!fs.existsSync(page)) fail(`No page at ${page}`);
  const { html, changes, problems } = applyIdentity(fs.readFileSync(page, 'utf8'), id, { pageDir: path.dirname(path.resolve(page)), endcard: args.endcard });
  fs.writeFileSync(page, html);
  for (const p of problems) console.warn(`Warning: ${p}`);
  console.log(changes.length ? `Applied to ${page}: ${changes.join('; ')}` : `Nothing to apply to ${page}.`);
}

if (require.main === module) main();

module.exports = { accentInk, visualIdentity, applyIdentity, contrastProblems, contrast, onAccent, tempoOn };
