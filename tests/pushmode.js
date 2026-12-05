// verifies that push-to-render.js uploads a local design to another server
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const fake = '/tmp/pushfake';
fs.rmSync(fake, { recursive: true, force: true });
fs.mkdirSync(path.join(fake, 'data'), { recursive: true });
fs.writeFileSync(path.join(fake, 'data', 'db.json'), JSON.stringify({
  designs: {
    'aarav-shayana': { design: { couple: { a: 'x', b: 'y' } } },
    'ayan-sana': { design: { couple: { a: 'ayan', b: 'sana' }, theme: 'maroon' } }
  }
}, null, 2));
const out = spawnSync(process.execPath, [path.join(ROOT, 'push-to-render.js'), 'http://localhost:3000'],
  { encoding: 'utf8', cwd: fake, env: { ...process.env, LOCAL_DB: path.join(fake, 'data', 'db.json') } });
console.log(out.stdout.trim());
const url = 'http://localhost:3000/api/designs/ayan-sana';
(async () => {
  const r = await (await fetch(url)).json();
  console.log('remote couple:', r.design && r.design.couple, '| theme:', r.design && r.design.theme);
  const link = fs.readFileSync(path.join(ROOT, 'RENDER-LINK.txt'), 'utf8');
  console.log('link file:', link.split('\n')[1]);
})();
