#!/usr/bin/env node
'use strict';
// Films the presenter: one page of 3D shots built from the plugin's own 3D template, then each shot as a clip
// in assets/ (render.js --part). Give it names to film only those: node clips.js wave dance
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const VIDEO = path.join(__dirname, '../../../scripts/video');
const LONG = 3.6;
const SHOTS = {
  shy: 'data-do="shrug" data-set="room" data-face="sad" data-talk="no"',
  walk: 'data-do="walk" data-set="city" data-talk="no"',
  wave: 'data-do="wave" data-set="room"',
  point: 'data-do="point" data-prop="screen" data-src="assets/screen.jpg" data-set="stage"',
  hold: 'data-do="talk" data-prop="phone" data-src="assets/phone.jpg" data-set="studio"',
  dance: 'data-do="dance" data-set="night" data-talk="no"',
  yours: 'data-do="wave" data-set="park" data-character="assets/RobotExpressive.glb" data-talk="no"',
  cheer: 'data-do="cheer" data-set="city" data-talk="no"',
};
const names = Object.keys(SHOTS);
const template = fs.readFileSync(path.join(VIDEO, 'templates/3d.html'), 'utf8');
const head = template.slice(0, template.indexOf('</head>') + 8).replace(/--accent: #[0-9a-f]+/i, '--accent: #ff5a3c');
const wide = '<style>body, .stage { width: 1920px; height: 1080px; } canvas.art { width: 1920px; height: 1080px; }</style>\n</head>';
fs.writeFileSync(path.join(__dirname, 'stage.html'), `${head.replace('</head>', wide)}<body class="fyp" data-size="1920x1080" data-duration="${(names.length * LONG).toFixed(1)}" data-music="none">
  <canvas class="art" width="1920" height="1080" data-lint="off"></canvas>
${names.map((n, i) => `  <div class="shot" data-shot="mascot" style="--in:${+(i * LONG).toFixed(1)}s" ${SHOTS[n]}></div>`).join('\n')}
</body>
</html>
`);
const film = (n) => new Promise((done) => {
  const from = names.indexOf(n) * LONG;
  const run = spawn(process.execPath, [path.join(VIDEO, 'render.js'), path.join(__dirname, 'stage.html'), path.join(__dirname, 'assets', `${n}.mp4`),
    '--part', `${+from.toFixed(2)}-${+(from + LONG - 0.02).toFixed(2)}`, '--silent', '--workers', '1', ...(process.env.DRAFT ? ['--draft', '--fps', '30'] : [])], { stdio: ['ignore', 'ignore', 'pipe'] });
  let said = '';
  run.stderr.on('data', (d) => { said += d; });
  run.on('close', (code) => { console.log(code ? `${n} failed: ${said.split('\n').filter(Boolean).slice(-3).join(' ')}` : n); done(); });
});
(async () => {
  const jobs = process.argv.length > 2 ? process.argv.slice(2) : [...names];
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await film(jobs.shift()); }));
})();
