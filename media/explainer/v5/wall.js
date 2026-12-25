#!/usr/bin/env node
'use strict';
// The "Film." shot: films thirty moments of the plugin's own templates (render.js --part) into assets/wall/,
// and writes shots/wall.html, which plays them side by side. Run it again to film only what's missing, or
// older than its template.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const VIDEO = path.join(__dirname, '../../../scripts/video');
const LONG = 3.3; // the shot is six beats
// template@second, a row at a time: no two neighbors in the same color, wide or tall, and none that ends the
// shot halfway through a cut
const ROWS = [
  '3d@0 promo@.6 3d@3.1 rating@1.4 promo@14 post-card@3.8 this-or-that@1.1 pixel@2.7 starter-pack@1 pixel@12.1',
  'announcement@11.9 notifications@1.2 announcement@3.4 text-chat@3 3d@6.6 faq@3 tier-list@4 how-to@6.6 countdown@5 flags@1',
  'before-after@3.4 3d@13.6 expectation-reality@3 hot-take@4.9 pixel@7 quiz@1.4 loading@4 promo@4.6 3d@10.4 nobody-me@3.6',
].map((row) => row.split(' ').map((x) => x.split('@')));
const SHARP = ['3d@6.6', 'text-chat@3', 'faq@3']; // the ones the shot opens on, filmed at full size

const out = path.join(__dirname, 'assets/wall');
fs.mkdirSync(out, { recursive: true });
const name = ([t, at]) => `${t}-${String(at).replace('.', '_')}.mp4`;

const film = ([t, at]) => new Promise((done) => {
  const file = path.join(out, name([t, at]));
  const template = path.join(VIDEO, 'templates', `${t}.html`);
  if (fs.existsSync(file) && fs.statSync(file).mtimeMs > fs.statSync(template).mtimeMs) return done();
  const from = Number(at);
  const size = SHARP.includes(`${t}@${at}`) ? [] : ['--draft', '--fps', '30'];
  const args = [path.join(VIDEO, 'render.js'), template, file, '--part', `${from}-${+(from + LONG).toFixed(2)}`, '--silent', '--workers', '1', ...size];
  const run = spawn(process.execPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let said = '';
  run.stderr.on('data', (d) => { said += d; });
  run.on('close', (code) => { console.log(code ? `${t}@${at} failed: ${said.split('\n').filter(Boolean).pop()}` : `${t}@${at}`); done(); });
});

(async () => {
  const jobs = ROWS.flat();
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await film(jobs.shift()); }));
  const tile = (x) => `<video src="../assets/wall/${name(x)}"${SHARP.includes(x.join('@')) ? ' data-res="native"' : ''} data-loop="false"></video>`;
  fs.writeFileSync(path.join(__dirname, 'shots/wall.html'), `<!-- written by wall.js: the plugin's templates, playing -->
<style>
  /* ten across for a wide frame (2876x1504); five across, 1446x2992, for a tall one, dealt so the shot
     still opens on the same one in the middle */
  :scope { background: #0c0c0e; border-radius: 0; display: grid; grid-template-columns: repeat(10, 270px); gap: 16px; padding: 16px; }
  video { width: 270px; height: 480px; object-fit: cover; border-radius: 10px; }
  @media (orientation: portrait) { :scope { grid-template-columns: repeat(5, 270px); } video:nth-child(-n+2) { order: 1; } }
</style>
${ROWS.flat().map(tile).join('\n')}
`);
  console.log('Wrote shots/wall.html');
})();
