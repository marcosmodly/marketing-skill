#!/usr/bin/env node
'use strict';
// Films the moments of the plugin's own templates that this film cuts between into assets/ (render.js --part).
// Run it again to film only what's missing, or older than its template.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const VIDEO = path.join(__dirname, '../../../scripts/video');
const CLIPS = 'promo@.6 how-to@6.6 text-chat@3 quiz@1.4 3d@13.6 pixel@7'
  .split(' ').map((x) => x.split('@'));
const out = path.join(__dirname, 'assets');
fs.mkdirSync(out, { recursive: true });
const film = ([t, at]) => new Promise((done) => {
  const file = path.join(out, `${t}.mp4`);
  const template = path.join(VIDEO, 'templates', `${t}.html`);
  if (fs.existsSync(file) && fs.statSync(file).mtimeMs > fs.statSync(template).mtimeMs) return done();
  const run = spawn(process.execPath, [path.join(VIDEO, 'render.js'), template, file, '--part', `${at}-${+(Number(at) + 2.4).toFixed(2)}`,
    '--silent', '--workers', '1'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let said = '';
  run.stderr.on('data', (d) => { said += d; });
  run.on('close', (code) => { console.log(code ? `${t} failed: ${said.split('\n').filter(Boolean).pop()}` : t); done(); });
});
(async () => {
  const jobs = [...CLIPS];
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await film(jobs.shift()); }));
})();
