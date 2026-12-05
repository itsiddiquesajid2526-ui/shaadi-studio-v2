/*
 * Ek hi kaam: laptop ke data/db.json se design uthao aur Render par bhej do.
 * Koi file download / import nahi.  node push-to-render.js
 */
const fs = require('fs');
const path = require('path');

function findUp(name, start) {
  let dir = start;
  for (let i = 0; i < 4; i++) {
    const p = path.join(dir, name);
    if (fs.existsSync(p)) return p;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

(async () => {
  const here = __dirname;
  const dbPath = process.env.LOCAL_DB && fs.existsSync(process.env.LOCAL_DB)
    ? process.env.LOCAL_DB
    : (findUp(path.join('data', 'db.json'), process.cwd()) || findUp(path.join('data', 'db.json'), here));
  const urlPath = findUp('public-url.txt', here) || findUp('public-url.txt', process.cwd());

  if (!dbPath) {
    console.log('\n  data\\db.json nahi mila.');
    console.log('  Is file ko shaadi-studio folder me rakho (jahan server.js hai) aur dobara chalao.\n');
    process.exit(1);
  }
  let base = process.argv[2] || process.env.PUSH_BASE || '';
  if (!base && urlPath) base = fs.readFileSync(urlPath, 'utf8').split('\n')[0].trim();
  base = base.replace(/\/+$/, '');
  if (!/^https?:\/\//.test(base)) {
    console.log('\n  public-url.txt me Render link nahi mila.');
    console.log('  Ya to SET-PUBLIC-LINK.bat chalao, ya seedha yahan do:');
    console.log('    node push-to-render.js https://shaadi-studio-41sg.onrender.com\n');
    process.exit(1);
  }

  const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  const designs = db.designs || {};
  const names = Object.keys(designs).filter((s) => s !== 'aarav-shayana');
  if (!names.length) {
    console.log('\n  Local database me koi design nahi mila.\n');
    process.exit(1);
  }

  console.log('\n  Bhej raha hoon → ' + base);
  const done = [];
  for (const slug of names) {
    const rec = designs[slug];
    const body = { slug, design: rec.design };
    try {
      const r = await fetch(base + '/api/designs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body)
      });
      const out = await r.json();
      if (!out.token) {
        console.log('  ✗ ' + slug + ' → ' + JSON.stringify(out).slice(0, 120));
        continue;
      }
      // publish + rename check
      await fetch(base + '/api/me', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + out.token },
        body: JSON.stringify({ published: true })
      });
      done.push({ local: slug, remote: out.slug, token: out.token });
      console.log('  ✓ ' + slug + '  →  ' + base + '/i/' + out.slug);
    } catch (e) {
      console.log('  ✗ ' + slug + ' → ' + e.message);
    }
  }

  if (done.length) {
    const last = done[done.length - 1];
    fs.writeFileSync(path.join(here, 'RENDER-LINK.txt'),
      'Mobile / public link:\n' + base + '/i/' + last.remote +
      '\n\nDashboard:\n' + base + '/#/dashboard' +
      '\n\n(Owner token — ise sambhal ke rakho)\n' + last.token + '\n');
    console.log('\n  Ho gaya! Ye tumhara public link hai:');
    console.log('     ' + base + '/i/' + last.remote);
    console.log('\n  (Yahi RENDER-LINK.txt me bhi save kar diya hai.)');
  } else {
    console.log('\n  Kuch bhi nahi gaya — Render link check karo.');
  }
  console.log('');
})();
