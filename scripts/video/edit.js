'use strict';
/*
 * The editing vocabulary shared by compose.js, cut.js, and montage.js: how one background
 * slot hands over to the next (transitions), the camera moves on a still, what the camera layer
 * does on the hook, the drop, and each *keyword* (punch-ins, shakes), and the editing styles that
 * combine them into a recognizable look. The CSS for all of it is in templates/build.py (the
 * "editing" block, in every template); references/editing-techniques.md maps every editing term
 * (whip pan, glitch transition, J-cut, speed ramp...) to the setting that makes it.
 */

// How each transition comes in, on the incoming .bg slot. `dur` is how long it takes; `lead` is
// how early the incoming slot starts, so the cut the eye sees, the moment half the picture has
// changed, falls on the cut itself, and so on the beat it's for (a zoom has changed the picture
// after 0.06 s of its 0.5, a wipe after 0.29 of its 0.6, and a glitch's first strip jumps in at
// once; smoke_render.js measures every one);
// `covers` means the outgoing slot stays put underneath until the incoming one has covered it;
// `overlay` is a full-frame element dropped on the cut (a flash, a light leak, a film burn); `sfx`
// is the sound that sells it, when the edit style wants sounds on its cuts. `leaves` marks a
// camera move (a whip, a spin): the camera takes the outgoing picture with it, from this many
// seconds before the incoming slot starts, so the cut falls where both are moving fastest and
// nobody sees it. (render.js blurs them by how fast they really move.)
const TRANSITIONS = {
  fade: { dur: 0.45, lead: 0.15, covers: false },
  cut: { dur: 0, lead: 0, covers: true },
  flash: { dur: 0, lead: 0, covers: true, cls: 'cut', overlay: 'flash', sfx: 'impact' },
  slide: { dur: 0.5, lead: 0.24, covers: true, sfx: 'swish' },
  whip: { dur: 0.4, lead: 0.2, covers: true, sfx: 'whoosh', leaves: 0 },
  zoom: { dur: 0.5, lead: 0.06, covers: true, sfx: 'whoosh' },
  punch: { dur: 0.32, lead: 0, covers: true, sfx: 'impact' },
  wipe: { dur: 0.6, lead: 0.29, covers: true, sfx: 'swish' },
  glitch: { dur: 0.42, lead: 0, covers: true, sfx: 'glitch' },
  spin: { dur: 0.36, lead: 0, covers: true, sfx: 'whoosh', leaves: 0.22 },
  blur: { dur: 0.5, lead: 0.17, covers: true },
  mask: { dur: 0.55, lead: 0.21, covers: true, sfx: 'swish' },
  leak: { dur: 0.5, lead: 0.17, covers: true, overlay: 'leak' },
  burn: { dur: 0.01, lead: 0, covers: true, cls: 'cut', overlay: 'burn' },
  // graphic transitions: shapes in the brand's colors cover the frame, and the cut happens under
  // them; `pre` is how long before the cut the overlay starts, so it covers the frame on the cut
  bars: { dur: 0.01, lead: 0, covers: true, cls: 'cut', overlay: 'bars', pre: 0.33, sfx: 'whoosh' },
  blocks: { dur: 0.01, lead: 0, covers: true, cls: 'cut', overlay: 'blocks', pre: 0.54, sfx: 'swish' },
};
// The camera moves' way out, which take the outgoing picture with them (.o-whip and .o-spin in the CSS).
const EXITS = { whip: 'whipAway .4s cubic-bezier(.86,0,.14,1)', spin: 'spinAway .22s cubic-bezier(.6,0,.9,.6)' };
// How long after its --in the cut to a picture is seen, by its transition, and to a scene's color field
// (.field), which wipes in.
const SEEN_AFTER = { field: 0.24, ...Object.fromEntries(Object.entries(TRANSITIONS).map(([name, t]) => [name, t.lead])) };

// What goes inside a graphic transition's overlay: the bands, or the tiles (with their place in a
// 6x10 grid, and in a 10x6 one for a landscape frame).
const OVERLAY_INNER = {
  bars: () => [0, 1, 2].map((k) => `<i style="--k:${k}"></i>`).join(''),
  blocks: () => Array.from({ length: 60 }, (_, i) => `<i style="--c:${i % 6}; --r:${Math.floor(i / 6)}; --lc:${i % 10}; --lr:${Math.floor(i / 10)}"></i>`).join(''),
};

// Camera moves on a still or a clip (--kb on the slot). The dynamic ones change speed.
const MOVES = ['kbIn', 'kbOut', 'kbLeft', 'kbRight', 'kbDyn', 'kbDynOut', 'kbUp', 'kbDown', 'none'];

// The visual hook: what moves in the first half second. Every one keeps the first frame clean
// and readable, since frame 0 is the cover.
const HOOK_FX = ['none', 'zoom', 'shake', 'glitch', 'flash', 'bounce', 'montage'];

// What the camera does on the drop (the cut out of the hook, where the beat comes in).
const DROP_FX = ['none', 'punch', 'shake', 'flash'];

// Caption animation styles (body class cap-<name>): pop is the platforms' plain word-by-word
// highlight; bounce springs each chunk in and swells the word being said; kinetic builds the
// line word by word as it's spoken; fade is soft and quiet, for a cinematic cut; panel sets each
// phrase in sentence case on a solid dark panel, readable over any footage (documentary, corporate).
const CAPTION_FX = ['pop', 'bounce', 'kinetic', 'fade', 'panel'];

// The editing styles (references/editing-techniques.md, "Editing styles"). Most cuts are the
// style's `base` transition; its conspicuous `accents` are saved for the moments that mean
// something: the drop (the cut out of the hook), the payoff (the last line), every
// `accentEvery`-th cut in between (0: never), and any line marked [cut: ...]. (A different
// transition on every cut reads as random; references/visual-design.md, "Transitions".) Each also
// sets the camera moves, how hard the camera punches in on *keywords* (0 for none), the visual
// hook, the longest a picture holds before a new one or a reframe (0 to never split), how far
// the next line's voice leads its picture (a J-cut, in seconds), the caption style, the
// finishing (grain, vignette, a color grade), which sounds it adds (on cuts, a riser into the
// drop, an impact on it), and how much it moves by default (motion: low, medium, or high).
const EDIT_STYLES = {
  clean: {
    about: 'crossfades and slow zooms, no extra sounds (the look before edit styles)',
    base: 'fade', accents: [], accentEvery: 0, drop: 'fade', dropFx: 'none', moves: ['kbIn', 'kbRight', 'kbOut', 'kbLeft'], punch: 0, hook: 'none', maxHold: 0, jcut: 0,
    captions: 'pop', grain: false, vignette: false, grade: '', cutSfx: false, riser: false, impact: false, motion: 'low',
  },
  ugc: {
    about: 'creator-style: clean cuts on the beat, a punch-in or a whip on the turns, a fast zoom on the hook, bouncing captions',
    base: 'cut', accents: ['punch', 'whip'], accentEvery: 3, drop: 'punch', dropFx: 'punch', moves: ['kbIn', 'kbLeft', 'kbDyn', 'kbRight', 'kbOut'],
    punch: 1.08, hook: 'zoom', maxHold: 3.2, jcut: 0.12,
    captions: 'bounce', grain: false, vignette: false, grade: 'saturate(1.06) contrast(1.05)', cutSfx: true, riser: false, impact: true, motion: 'medium',
  },
  kinetic: {
    about: 'typography-led, for apps and SaaS: clean cuts, a mask, wipe, or zoom on the turns, words building as they are said',
    base: 'cut', accents: ['mask', 'wipe', 'zoom'], accentEvery: 2, drop: 'zoom', dropFx: 'punch', moves: ['kbDyn', 'kbRight', 'kbDynOut', 'kbLeft'],
    punch: 1.06, hook: 'bounce', maxHold: 3.6, jcut: 0.1,
    captions: 'kinetic', grain: false, vignette: false, grade: 'saturate(1.04) contrast(1.06)', cutSfx: true, riser: false, impact: false, motion: 'medium',
  },
  fast: {
    about: 'high energy: punch-in cuts on the beat, a whip or glitch on every other turn, a rapid-montage hook, a riser into a flash on the drop',
    base: 'punch', accents: ['whip', 'glitch', 'spin'], accentEvery: 2, drop: 'flash', dropFx: 'shake', moves: ['kbDyn', 'kbIn', 'kbDynOut', 'kbRight', 'kbLeft'],
    punch: 1.12, hook: 'montage', maxHold: 2.2, jcut: 0,
    captions: 'bounce', grain: false, vignette: false, grade: 'saturate(1.14) contrast(1.08)', cutSfx: true, riser: true, impact: true, motion: 'high',
  },
  cinematic: {
    about: 'slow and atmospheric: dissolves, a light leak on the turns, a film burn on the drop, grain, a vignette, a warm grade, J-cuts',
    base: 'fade', accents: ['leak', 'blur'], accentEvery: 3, drop: 'burn', dropFx: 'none', moves: ['kbIn', 'kbLeft', 'kbOut', 'kbRight'],
    punch: 0, hook: 'none', maxHold: 4.5, jcut: 0.25,
    captions: 'fade', grain: true, vignette: true, grade: 'saturate(.86) contrast(1.12) brightness(.92) sepia(.12)', cutSfx: false, riser: true, impact: false, motion: 'low',
  },
  meme: {
    about: 'comedic timing: hard cuts, exaggerated punch-ins that shake on the keywords, a shaking hook with an impact',
    base: 'cut', accents: ['punch'], accentEvery: 2, drop: 'punch', dropFx: 'shake', moves: ['kbIn', 'kbOut'],
    punch: 1.16, punchFx: 'shake', hook: 'shake', maxHold: 3, jcut: 0,
    captions: 'bounce', grain: false, vignette: false, grade: 'saturate(1.1) contrast(1.06)', cutSfx: true, riser: false, impact: true, motion: 'high',
  },
};

// How much moves (references/visual-design.md, "Motion intensity"). Low is for interviews,
// serious explainers, premium products, and anyone sensitive to motion: no shakes, flashes,
// glitches, spins, or whips, gentle punch-ins, calm captions, longer holds. Medium keeps the
// style, but shakes only on the drop and no flashes or spins after it. High is the style as it
// is. Lowering never adds effects.
const MOTION = ['low', 'medium', 'high'];
const LOUD = ['flash', 'glitch', 'spin', 'burn', 'whip', 'bars', 'blocks'];
function applyMotion(style, level) {
  const m = String(level || style.motion || 'high').toLowerCase();
  if (!MOTION.includes(m)) throw new Error(`motion: ${m}? Use ${MOTION.join(', ')}.`);
  const s = { ...style, motion: m };
  if (m === 'high') return s;
  const calm = (t) => (LOUD.includes(t) ? (s.base === 'fade' ? 'fade' : 'cut') : t);
  s.accents = s.accents.filter((t) => !['flash', 'spin'].includes(t));
  s.punchFx = undefined;
  if (s.hook === 'shake') s.hook = 'zoom';
  if (m === 'medium') {
    if (s.cuts) s.cuts = s.cuts.map((t) => (['flash', 'spin'].includes(t) ? 'cut' : t));
    return s;
  }
  // low
  s.base = calm(s.base === 'punch' ? 'cut' : s.base);
  s.accents = [...new Set(s.accents.map(calm).filter((t) => !['cut', 'punch'].includes(t)))].filter((t) => t !== s.base);
  s.drop = calm(s.drop === 'punch' ? 'cut' : s.drop);
  if (s.cuts) s.cuts = s.cuts.map((t) => calm(t === 'punch' ? 'cut' : t));
  s.dropFx = 'none';
  s.punch = s.punch ? Math.min(s.punch, 1.04) : 0;
  s.hook = ['bounce'].includes(s.hook) ? s.hook : 'none';
  if (s.captions === 'bounce') s.captions = 'pop';
  s.maxHold = s.maxHold ? Math.round(s.maxHold * 1.4 * 10) / 10 : 0;
  s.moves = s.moves.map((mv) => ({ kbDyn: 'kbIn', kbDynOut: 'kbOut' }[mv] || mv));
  s.impact = false;
  return s;
}

// The transition into line i (of n) when the line doesn't name one: the drop out of the hook,
// the style's explicit rotation (transitions:), an accent on the payoff and every accentEvery-th
// turn, and the base everywhere else. `state` counts accents across calls.
function transitionFor(style, i, n, state = { cut: 0, accent: 0 }) {
  if (i === 1) return style.drop;
  if (style.cuts) return style.cuts[state.cut++ % style.cuts.length];
  const turn = i - 1; // cuts after the drop
  const payoff = i === n - 1 && n > 3;
  if (style.accents.length && (payoff || (style.accentEvery && turn % style.accentEvery === 0))) return style.accents[state.accent++ % style.accents.length];
  return style.base;
}

// How hard a punch-in zooms, as a scale: "10%" or "10" -> 1.1, "1.1" -> 1.1, ".1" -> 1.1, "no" -> 0,
// "yes" -> the style's own (or 1.08). Capped at 30%.
function parsePunch(value, fallback = 1.08) {
  const p = String(value).trim().toLowerCase();
  if (/^(no|off|none|false|0%?)$/.test(p)) return 0;
  if (/^(yes|on|true)$/.test(p)) return fallback || 1.08;
  const v = parseFloat(p);
  if (!Number.isFinite(v) || v <= 0) throw new Error(`punch: ${value}? Use a percentage like 10%, or no.`);
  const amount = p.endsWith('%') || v >= 1.5 ? v / 100 : v >= 1 ? v - 1 : v;
  return Math.round((1 + Math.min(0.3, amount)) * 1000) / 1000;
}

// "auto": the style that fits the sound. Loud music gets the fast cut, quiet music the cinematic.
function autoStyle({ music = '', energy } = {}) {
  const m = String(music).toLowerCase();
  if (['percussion', 'phonk', 'jersey', 'funk', 'house', 'hiphop'].includes(m) || energy >= 4) return 'fast';
  if (['piano', 'strings', 'jazz', 'cinematic', 'calm', 'lofi', 'acoustic'].includes(m) || (Number.isFinite(energy) && energy <= 1)) return 'cinematic';
  return 'ugc';
}

// The edit style for a script's `edit:` setting, with `auto` resolved and per-script overrides
// (hook-fx:, transitions:, punch:, captions-fx:, grain:, vignette:) applied. Returns
// { name, ...settings } or throws with the choices.
function resolveStyle(meta = {}, sound = {}, look = null) {
  let name = String(meta.edit || (look && look.edit) || 'auto').trim().toLowerCase();
  const picked = name === 'auto';
  if (picked) name = autoStyle({ music: sound.music, energy: parseFloat(sound.energy) });
  const base = EDIT_STYLES[name];
  if (!base) throw new Error(`edit: ${name}? Use auto, ${Object.keys(EDIT_STYLES).join(', ')}.`);
  const style = { ...base, name, picked };
  // a look (look.js) brings its own captions, grade, finishing, and transitions; the script's own settings still win
  if (look) {
    Object.assign(style, { captions: look.captions, grade: look.grade, grain: false, vignette: false });
    if (look.transitions) style.base = look.transitions;
    if (look.accents) style.accents = look.accents;
  }
  const on = (v) => /^(yes|on|true|1)$/i.test(String(v).trim());
  if (meta['hook-fx']) {
    style.hook = String(meta['hook-fx']).trim().toLowerCase();
    if (!HOOK_FX.includes(style.hook)) throw new Error(`hook-fx: ${style.hook}? Use ${HOOK_FX.join(', ')}.`);
  }
  if (meta.transitions) {
    const list = String(meta.transitions).split(/[\s,]+/).map((t) => t.toLowerCase()).filter(Boolean);
    const bad = list.filter((t) => !TRANSITIONS[t]);
    if (bad.length) throw new Error(`transitions: ${bad.join(', ')}? Use ${Object.keys(TRANSITIONS).join(', ')}.`);
    style.cuts = list;
  } else style.cuts = null;
  if (meta.drop) {
    style.drop = String(meta.drop).trim().toLowerCase();
    if (!TRANSITIONS[style.drop]) throw new Error(`drop: ${style.drop}? Use ${Object.keys(TRANSITIONS).join(', ')}.`);
  }
  if (meta.punch !== undefined && meta.punch !== '') style.punch = parsePunch(meta.punch, style.punch);
  if (meta['captions-fx']) {
    style.captions = String(meta['captions-fx']).trim().toLowerCase();
    if (!CAPTION_FX.includes(style.captions)) throw new Error(`captions-fx: ${style.captions}? Use ${CAPTION_FX.join(', ')}.`);
  }
  if (meta.grain !== undefined) style.grain = on(meta.grain);
  if (meta.vignette !== undefined) style.vignette = on(meta.vignette);
  if (meta['max-hold'] !== undefined) style.maxHold = Math.max(0, parseFloat(meta['max-hold']) || 0);
  if (meta['j-cut'] !== undefined) style.jcut = Math.min(0.4, Math.max(0, parseFloat(meta['j-cut']) || 0));
  return applyMotion(style, meta.motion || (look && look.motion));
}

// Pixel art (style: pixel) draws each art pixel as an 8x8 block, so the camera can only zoom by
// whole eighths (9/8 makes every pixel 9px, 10/8 makes it 10px) without some pixels coming out a
// screen pixel wider than others (references/visual-design.md, "Pixel art"). This snaps a punch to
// the nearest whole step, at least one. Low motion gets none: the smallest crisp punch is 12.5%.
const PIXEL = 8;
function pixelPunch(punch, motion) {
  if (!(punch > 1) || motion === 'low') return 0;
  return 1 + Math.max(1, Math.round((punch - 1) * PIXEL)) / PIXEL;
}

// The camera layer's animations, as one CSS animation list for <div class="cam">: the visual
// hook in the first half second (frame 0 stays clean), and a hit on the drop. Keyword punch-ins
// are added at render time, once the words are timed (render.js). Each animation starts and ends
// at rest, so they never fight. A photo's fast-zoom hook is on its first slot (hk-zoom); a drawn
// style has no slots, so its camera does it. In pixel art the camera jumps instead of gliding
// (steps), so the picture never passes through an in-between zoom, and it shakes without rotating.
function cameraAnimation({ hook = 'none', dropFx = 'none', drop = 0, drawn = false, pixel = false } = {}) {
  const ease = (curve) => (pixel ? 'steps(1, end)' : curve);
  const shake = pixel ? 'camShakePx' : 'camShake';
  const list = [];
  if (drawn && (hook === 'zoom' || hook === 'flash')) list.push(`camKw 1.1s ${ease('cubic-bezier(.2,.9,.3,1)')} .02s`);
  if (hook === 'shake') list.push(`${shake} .5s ${ease('linear')} .04s`);
  if (hook === 'glitch') list.push('camGlitch .46s steps(1, end) .08s');
  if (drop > 0.3) {
    if (dropFx === 'punch') list.push(`camPunch .34s ${ease('cubic-bezier(.2,.8,.2,1)')} ${drop}s`);
    // the shake first, so the punch's zoom (later in the list) wins while both run
    if (dropFx === 'shake') list.push(`${shake} .45s ${ease('linear')} ${drop}s`, `camPunch .34s ${ease('cubic-bezier(.2,.8,.2,1)')} ${drop}s`);
  }
  return list.join(', ');
}

// Slot timing for a run of shots with transitions: when slot i comes in and when it may go.
// shots: [{ start, end, transition }]; returns [{ into, out, dur, leave }] (out null for the last;
// leave is what leaving() says about the transition that follows it). `ahead` lands every cut that
// takes any time at all that much before its moment, and a camera move on it, where it's fastest.
function slotTimes(shots, { ahead = 0 } = {}) {
  const lead = (s) => {
    const t = TRANSITIONS[s.transition];
    return Math.min(t.lead && t.leaves === undefined ? t.lead + ahead : t.lead, Math.max(0, (s.end - s.start) / 3));
  };
  return shots.map((s, i) => {
    const last = i === shots.length - 1;
    const next = shots[i + 1];
    const into = i === 0 ? 0 : r2(s.start - lead(s));
    let out = null;
    let leave = null;
    if (!last) {
      const t = TRANSITIONS[next.transition];
      const nextIn = r2(next.start - lead(next));
      out = t.covers ? r2(nextIn + t.dur + 0.06) : r2(nextIn + 0.05); // a crossfade: this one goes as that one comes
      leave = leaving(next.transition, nextIn);
    }
    const dur = r2((last ? s.end : (out ?? s.end) + 0.45) - into);
    return { into, out, dur, leave };
  });
}

// What the outgoing slot does under a whip or a spin that brings the next one in at `nextIn`:
// { cls, go }, a class for it and when it starts moving (its --go), or null when it stays put.
function leaving(name, nextIn) {
  const t = TRANSITIONS[name];
  return t.leaves === undefined ? null : { cls: `o-${name}`, go: r2(Math.max(0, nextIn - t.leaves)) };
}

// The class a transition puts on its slot ('' for the default crossfade).
const transitionClass = (name) => (name === 'fade' ? '' : `t-${TRANSITIONS[name].cls || name}`);

// The full-frame overlay a transition drops on its cut, as markup ('' for none).
function overlayAt(name, t) {
  const tr = TRANSITIONS[name];
  const o = tr && tr.overlay;
  if (!o) return '';
  const pre = tr.pre !== undefined ? tr.pre : o === 'flash' ? 0 : 0.12;
  return `  <div class="${o}" style="--in:${r2(Math.max(0, t - pre))}s" data-lint="off">${OVERLAY_INNER[o] ? OVERLAY_INNER[o]() : ''}</div>`;
}

// The closing line on screen, already escaped: "book a table · link in bio" breaks at its dot when it's too long
// for one line, instead of starting the second line with it. `width` is the frame's.
function closingLine(html, width = 1080) {
  const letters = html.replace(/&[^;\s]+;/g, '-').length;
  return letters > width / 48 ? html.replace(/\s+[·•|]\s+/g, '<br>') : html;
}

const r2 = (t) => Math.round(t * 100) / 100;

module.exports = { TRANSITIONS, EXITS, SEEN_AFTER, MOVES, HOOK_FX, DROP_FX, CAPTION_FX, EDIT_STYLES, MOTION, applyMotion, transitionFor, autoStyle, resolveStyle, parsePunch, pixelPunch, cameraAnimation, slotTimes, leaving, transitionClass, overlayAt, closingLine };
