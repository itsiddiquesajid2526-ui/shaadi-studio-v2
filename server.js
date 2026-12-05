/* =====================================================================
   Shaadi Studio — server
   Zero dependencies. Real database (JSON file). Real RSVPs. Real links.
   Run:  node server.js        (PORT env optional)
   ===================================================================== */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PORT = process.env.PORT || 3000;

// Phones on the same Wi-Fi open the app via the laptop's LAN address,
// not "localhost" — so we print those addresses at startup.
// The public (mobile-working) address of this app. Set it once in
// public-url.txt (e.g. https://shaadi-studio-41sg.onrender.com) and the local
// copy will hand out THAT link instead of localhost.
function readPublicUrl() {
  let v = process.env.PUBLIC_URL || '';
  if (!v) {
    try { v = fs.readFileSync(path.join(ROOT, 'public-url.txt'), 'utf8'); } catch (e) { v = ''; }
  }
  v = String(v).trim().split('\n')[0].trim().replace(/\/+$/, '');
  return /^https?:\/\/[^\s]+$/i.test(v) ? v : '';
}

function lanAddresses() {
  const out = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) out.push(net.address);
    }
  }
  return out;
}

/* ----------------------------- database ----------------------------- */
function ensureDB() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ designs: {}, users: {} }, null, 2));
  }
}
let dbCache = null;
let dbMtime = 0;

// Optional free cloud storage (Upstash Redis REST API). Set these two env
// vars and the database survives restarts/redeploys on free hosts:
//   UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
const UPSTASH_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const UPSTASH_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const REMOTE = !!(UPSTASH_URL && UPSTASH_TOKEN);
const REMOTE_KEY = process.env.UPSTASH_KEY || 'shaadi-studio:db';

function blankDB() { return { designs: {}, users: {} }; }

function db() {
  if (dbCache) return dbCache;
  if (REMOTE) { dbCache = blankDB(); return dbCache; }   // filled by initDB()
  ensureDB();
  const st = fs.statSync(DB_FILE);
  if (st.mtimeMs !== dbMtime) dbMtime = st.mtimeMs;
  dbCache = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  dbCache.designs = dbCache.designs || {};
  dbCache.users = dbCache.users || {};
  return dbCache;
}

async function remoteGet() {
  const r = await fetch(`${UPSTASH_URL}/get/${encodeURIComponent(REMOTE_KEY)}`, {
    headers: { authorization: `Bearer ${UPSTASH_TOKEN}` }
  });
  if (!r.ok) throw new Error('upstash get ' + r.status);
  const j = await r.json();
  return j.result ? JSON.parse(j.result) : null;
}

async function remoteSet(obj) {
  const r = await fetch(`${UPSTASH_URL}/set/${encodeURIComponent(REMOTE_KEY)}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${UPSTASH_TOKEN}`, 'content-type': 'text/plain' },
    body: JSON.stringify(obj)
  });
  if (!r.ok) throw new Error('upstash set ' + r.status);
  return true;
}

// Loads the DB from wherever it lives before the server starts listening.
async function initDB() {
  if (!REMOTE) { ensureDB(); db(); return; }
  try {
    const remote = await remoteGet();
    dbCache = remote || blankDB();
    dbCache.designs = dbCache.designs || {};
    dbCache.users = dbCache.users || {};
    console.log(`  Database: Upstash (${UPSTASH_URL}) key=${REMOTE_KEY}`);
  } catch (e) {
    console.error('  WARNING: could not reach Upstash —', e.message);
    console.error('  Running with an in-memory DB; nothing will persist until it is fixed.');
    dbCache = blankDB();
  }
}

let writeQueue = Promise.resolve();
function writeDB(fn) {
  // serialise writes so two RSVPs at once never clobber each other
  writeQueue = writeQueue.then(async () => {
    const d = db();
    fn(d);
    if (REMOTE) {
      await remoteSet(d);
      return;
    }
    const tmp = DB_FILE + '.tmp';
    await fs.promises.writeFile(tmp, JSON.stringify(d, null, 2));
    await fs.promises.rename(tmp, DB_FILE);
    dbMtime = (await fs.promises.stat(DB_FILE)).mtimeMs;
  });
  return writeQueue;
}

/* ------------------------------ helpers ----------------------------- */
const uid = (n = 10) => crypto.randomBytes(n).toString('hex').slice(0, n * 2);
const now = () => Date.now();

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);
}

function uniqueSlug(base) {
  const d = db();
  let s = slugify(base) || 'our-wedding';
  let n = 1;
  while (d.designs[s]) {
    n += 1;
    s = `${slugify(base)}-${n}`;
  }
  return s;
}

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
  });
  res.end(body);
}

function readBody(req, limit = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('payload too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (e) {
        reject(new Error('invalid json'));
      }
    });
    req.on('error', reject);
  });
}

/* ------------------------- design sanitation ------------------------ */
const ALLOWED_THEMES = ['ivory', 'blush', 'emerald', 'maroon', 'midnight', 'sage', 'paper', 'noir'];
const ALLOWED_TEMPLATES = [
  'royal', 'pichwai', 'nikah', 'cinematic', 'classic', 'botanical', 'editorial', 'newspaper',
  'haveli', 'marigold', 'peacock', 'lotus', 'temple', 'alpana', 'marble', 'velvet', 'tropical', 'desert', 'stars', 'roses',
  'nikah-nama', 'masjid', 'geo-gold', 'crescent', 'arabesque', 'oud-rose', 'alpona-light'
];
const ALLOWED_OPENINGS = ['foil', 'seal', 'film'];
const ALLOWED_LANGS = ['en', 'hi', 'mr'];

function cleanDesign(input, existing) {
  const d = Object.assign({}, existing || {}, input || {});
  const couple = d.couple || {};
  const events = Array.isArray(d.events) ? d.events : [];
  const groups = Array.isArray(d.groups) ? d.groups : [];

  return {
    template: (ALLOWED_TEMPLATES.includes(d.template) || /^my-[a-z0-9]+$/i.test(String(d.template || ''))) ? d.template : 'royal',
    ceremony: ['wedding', 'nikah', 'walima'].includes(d.ceremony) ? d.ceremony : 'wedding',
    coverText: (() => {
      const c = (d.coverText && typeof d.coverText === 'object') ? d.coverText : {};
      const hex = (v, def) => (typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v.trim()) ? v.trim() : def);
      const num = (v, def, lo, hi) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
      };
      return {
        color: hex(c.color, ''),
        tintColor: hex(c.tintColor, '#000000'),
        font: ['serif', 'sans', 'mono'].includes(c.font) ? c.font : 'serif',
        pos: ['top', 'middle', 'bottom'].includes(c.pos) ? c.pos : 'top',
        align: ['left', 'center', 'right'].includes(c.align) ? c.align : 'center',
        scale: num(c.scale, 1, 0.6, 2),
        tint: num(c.tint, 0, 0, 0.8)
      };
    })(),
    customArts: (Array.isArray(d.customArts) ? d.customArts : [])
      .filter((a) => a && typeof a.id === 'string' && typeof a.cover === 'string' && a.cover.length < 1_500_000)
      .slice(0, 6)
      .map((a) => ({ id: String(a.id).slice(0, 40), name: String(a.name || 'My art').slice(0, 40), tag: 'Your upload', cover: a.cover, home: 'top', custom: true })),
    theme: ALLOWED_THEMES.includes(d.theme) ? d.theme : 'maroon',
    opening: ALLOWED_OPENINGS.includes(d.opening) ? d.opening : 'foil',
    lang: ALLOWED_LANGS.includes(d.lang) ? d.lang : 'en',
    music: d.music !== false,
    cover: typeof d.cover === 'string' && /^data:image\//.test(d.cover) ? d.cover.slice(0, 3_000_000) : (d.cover || ''),
    couple: {
      a: String(couple.a || 'Aarav').slice(0, 60),
      b: String(couple.b || 'Shayana').slice(0, 60)
    },
    when: typeof d.when === 'string' ? d.when.slice(0, 24) : '',
    city: String(d.city || '').slice(0, 120),
    quote: String(d.quote || '').slice(0, 240),
    story: String(d.story || '').slice(0, 4000),
    photos: (Array.isArray(d.photos) ? d.photos : [])
      .filter((p) => typeof p === 'string' && p.length < 3_000_000)
      .slice(0, 8),
    events: events.slice(0, 20).map((ev) => ({
      id: String(ev.id || uid(6)).slice(0, 24),
      name: String(ev.name || '').slice(0, 80),
      date: String(ev.date || '').slice(0, 24),
      time: String(ev.time || '').slice(0, 32),
      venue: String(ev.venue || '').slice(0, 160),
      address: String(ev.address || '').slice(0, 240),
      dress: String(ev.dress || '').slice(0, 120)
    })),
    fields: {
      events: !!(d.fields && d.fields.events),
      guests: !!(d.fields && d.fields.guests),
      diet: !!(d.fields && d.fields.diet),
      song: !!(d.fields && d.fields.song),
      message: !!(d.fields && d.fields.message),
      credit: !!(d.fields && d.fields.credit)
    },
    groups: groups.slice(0, 20).map((g) => ({
      id: String(g.id || uid(6)).slice(0, 24),
      name: String(g.name || 'Group').slice(0, 60),
      slug: slugify(g.slug || g.name) || uid(4)
    }))
  };
}

function sanitizeRsvp(body) {
  const pick = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  return {
    name: pick(body.name, 80),
    attending: body.attending === 'no' ? 'no' : 'yes',
    events: Array.isArray(body.events) ? body.events.slice(0, 20).map((e) => pick(e, 60)) : [],
    guests: Math.min(50, Math.max(1, parseInt(body.guests, 10) || 1)),
    diet: pick(body.diet, 40),
    song: pick(body.song, 120),
    message: pick(body.message, 600)
  };
}

/* ------------------------------- auth ------------------------------- */
// Demo-friendly auth: the owner token IS the key. Stored in the browser,
// sent as a Bearer token. Swap in Clerk/Supabase Auth for multi-user.
function tokenFor(slug) {
  const secret = process.env.EDIT_SECRET || 'shaadi-studio-local-dev-secret';
  return crypto.createHmac('sha256', secret).update(slug).digest('hex').slice(0, 40);
}

function authSlug(req) {
  const h = req.headers.authorization || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const token = m[1].trim();
  const d = db();
  for (const slug of Object.keys(d.designs)) {
    if (tokenFor(slug) === token) return slug;
  }
  return null;
}

/* ------------------------------- routes ------------------------------ */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const parts = url.pathname.split('/').filter(Boolean);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'content-type, authorization',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
    });
    return res.end();
  }

  try {
    /* ---------------- API ---------------- */
    if (parts[0] === 'api') {
      // POST /api/test-reset — only when the server is started with TEST_RESET=1
      if (parts[1] === 'test-reset' && req.method === 'POST') {
        if (process.env.TEST_RESET !== '1') return json(res, 403, { error: 'disabled' });
        await writeDB((d) => { d.designs = {}; });
        return json(res, 200, { ok: true });
      }

      // GET /api/config → tells the UI whether a public address is configured
      if (parts[1] === 'config') {
        return json(res, 200, { publicUrl: readPublicUrl() });
      }

      // GET /api/health
      if (parts[1] === 'health') return json(res, 200, { ok: true, designs: Object.keys(db().designs).length });

      // POST /api/designs  → create a design, returns { slug, token, design }
      if (parts[1] === 'designs' && parts.length === 2 && req.method === 'POST') {
        const body = await readBody(req);
        const design = cleanDesign(body.design || body, null);
        const base = body.slug || `${design.couple.a}-${design.couple.b}`;
        const slug = uniqueSlug(base);
        const record = {
          slug,
          design,
          published: body.published !== false,
          createdAt: now(),
          updatedAt: now(),
          rsvps: [],
          views: 0
        };
        await writeDB((d) => {
          d.designs[slug] = record;
        });
        return json(res, 201, { slug, token: tokenFor(slug), design, published: record.published });
      }

      // GET /api/designs/:slug → public invite data (no replies)
      if (parts[1] === 'designs' && parts[2] && parts.length === 3 && req.method === 'GET') {
        const d = db().designs[parts[2]];
        if (!d) return json(res, 404, { error: 'not_found' });
        if (!d.published) return json(res, 403, { error: 'not_published' });
        writeDB((dbx) => {
          const rec = dbx.designs[parts[2]];
          if (rec) rec.views = (rec.views || 0) + 1;
        }).catch(() => {});
        return json(res, 200, { slug: d.slug, design: d.design, published: d.published, createdAt: d.createdAt });
      }

      // GET /api/me → owner's own design + replies (the dashboard)
      if (parts[1] === 'me' && req.method === 'GET') {
        const slug = authSlug(req);
        if (!slug) return json(res, 401, { error: 'unauthorized' });
        const d = db().designs[slug];
        if (!d) return json(res, 404, { error: 'not_found' });
        return json(res, 200, {
          slug: d.slug,
          design: d.design,
          published: d.published,
          views: d.views || 0,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
          rsvps: d.rsvps || []
        });
      }

      // PUT /api/me → save design (autosave target)
      if (parts[1] === 'me' && req.method === 'PUT') {
        const slug = authSlug(req);
        if (!slug) return json(res, 401, { error: 'unauthorized' });
        const body = await readBody(req);
        let out;
        await writeDB((d) => {
          const rec = d.designs[slug];
          if (!rec) return;
          rec.design = cleanDesign(body.design || body, rec.design);
          if (typeof body.published === 'boolean') rec.published = body.published;
          const want = typeof body.slug === 'string' ? slugify(body.slug) : '';
          if (want && want !== slug) {
            if (!d.designs[want]) {
              delete d.designs[slug];
              rec.slug = want;
              d.designs[want] = rec;
              out = { renamed: want };
            } else {
              out = { taken: want };
            }
          }
          rec.updatedAt = now();
        });
        const newSlug = out && out.renamed ? out.renamed : slug;
        return json(res, 200, {
          ok: true,
          slug: newSlug,
          token: newSlug === slug ? tokenFor(slug) : tokenFor(newSlug),
          slugTaken: !!(out && out.taken) || undefined
        });
      }

      // POST /api/designs/:slug/rsvp → public RSVP submit
      if (parts[1] === 'designs' && parts[2] && parts[3] === 'rsvp' && req.method === 'POST') {
        const rec = db().designs[parts[2]];
        if (!rec) return json(res, 404, { error: 'not_found' });
        if (!rec.published) return json(res, 403, { error: 'not_published' });
        const body = await readBody(req, 64 * 1024);
        const rsvp = sanitizeRsvp(body);
        if (!rsvp.name) return json(res, 400, { error: 'name_required' });
        const groupSlug = slugify(body.group || '');
        const group = rec.design.groups.find((g) => g.slug === groupSlug);
        const entry = Object.assign(rsvp, {
          id: uid(8),
          group: group ? group.name : '',
          groupSlug: group ? group.slug : '',
          at: now()
        });
        // de-dupe: same name within 10 minutes replaces the earlier reply
        await writeDB((d) => {
          const r = d.designs[parts[2]];
          r.rsvps = (r.rsvps || []).filter(
            (x) => !(x.name.toLowerCase() === entry.name.toLowerCase() && now() - x.at < 10 * 60 * 1000)
          );
          r.rsvps.push(entry);
          r.updatedAt = now();
        });
        return json(res, 201, { ok: true, rsvp: { name: entry.name, attending: entry.attending } });
      }

      // DELETE /api/me/rsvp/:id → remove one reply
      if (parts[1] === 'me' && parts[2] === 'rsvp' && parts[3] && req.method === 'DELETE') {
        const slug = authSlug(req);
        if (!slug) return json(res, 401, { error: 'unauthorized' });
        await writeDB((d) => {
          const rec = d.designs[slug];
          if (rec) rec.rsvps = (rec.rsvps || []).filter((r) => r.id !== parts[3]);
        });
        return json(res, 200, { ok: true });
      }

      // GET /api/me/export.csv
      if (parts[1] === 'me' && parts[2] === 'export.csv' && req.method === 'GET') {
        let slug = authSlug(req);
        if (!slug && url.searchParams.get('token')) {
          const t = url.searchParams.get('token');
          slug = Object.keys(db().designs).find((k) => tokenFor(k) === t) || null;
        }
        if (!slug) return json(res, 401, { error: 'unauthorized' });
        const rec = db().designs[slug];
        const rows = [['Name', 'Group', 'Attending', 'Events', 'Guests', 'Food', 'Song', 'Message', 'Replied at']];
        (rec.rsvps || []).forEach((r) =>
          rows.push([
            r.name, r.group || '', r.attending, (r.events || []).join(' | '), r.guests || '',
            r.diet || '', r.song || '', r.message || '',
            new Date(r.at).toLocaleString('en-IN')
          ])
        );
        const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="rsvps-${slug}.csv"`
        });
        return res.end('\uFEFF' + csv);
      }

      return json(res, 404, { error: 'no_route' });
    }

    /* ---------------- static files ---------------- */
    let filePath = path.join(PUBLIC_DIR, decodeURIComponent(url.pathname));
    // invite links are pretty: /i/<slug> → single-page app
    let isInvite = false;
    if (parts[0] === 'i' && parts[1]) isInvite = true;
    if (isInvite || url.pathname === '/' ) filePath = path.join(PUBLIC_DIR, 'index.html');
    if (!filePath.startsWith(PUBLIC_DIR)) return json(res, 403, { error: 'forbidden' });

    fs.stat(filePath, (err, st) => {
      if (err || !st.isFile()) {
        // SPA fallback for /studio, /dashboard, /share …
        filePath = path.join(PUBLIC_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      const types = {
        '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
        '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
        '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
      };
      let body;
      try { body = fs.readFileSync(filePath); }
      catch (e) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('ui build missing — expected public/index.html');
      }
      res.writeHead(200, {
        'Content-Type': types[ext] || 'application/octet-stream',
        'Content-Length': body.length,
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
      });
      if (req.method === 'HEAD') return res.end();
      res.end(body);
    });
  } catch (e) {
    const code = /large/i.test(e.message) ? 413 : /json/i.test(e.message) ? 400 : 500;
    json(res, code, { error: e.message });
  }
});


/* ------------------------- demo invite on boot ------------------------ */
// One published example so the "see a live invite" link works on a fresh
// install. Set SEED_DEMO=false to skip it.
function seedDemo() {
  if (process.env.SEED_DEMO === 'false') return;
  const d = db();
  if (Object.keys(d.designs).length) return;
  const demo = {
    template: 'royal', theme: 'maroon', opening: 'foil', lang: 'en', music: true, cover: '',
    couple: { a: 'Aarav', b: 'Shayana' },
    when: '2026-12-14T19:30',
    city: 'Mumbai, Maharashtra',
    quote: 'Do souls, one forever.',
    story: "It started with a wrong-number WhatsApp message in 2019 and somehow never stopped. Six years, four cities, countless cutting chais and one very persistent dog later, we're finally getting married - and we'd love nothing more than to have you there.",
    photos: [],
    events: [
      { id: 'ev1', name: 'Haldi', date: '2026-12-12', time: '10:00 AM', venue: "Aarav's residence, Dadar", address: 'Dadar West, Mumbai', dress: 'Yellow & white' },
      { id: 'ev2', name: 'Mehendi', date: '2026-12-12', time: '5:00 PM', venue: 'Terrace, Sea Princess', address: 'Juhu, Mumbai', dress: 'Green & gold' },
      { id: 'ev3', name: 'Sangeet', date: '2026-12-13', time: '7:30 PM', venue: 'Grand Ballroom, Taj', address: 'Colaba, Mumbai', dress: 'Indo-western' },
      { id: 'ev4', name: 'Wedding', date: '2026-12-14', time: '7:30 PM', venue: 'Shreeji Banquets', address: 'Bandra East, Mumbai', dress: 'Traditional' },
      { id: 'ev5', name: 'Reception', date: '2026-12-15', time: '8:00 PM', venue: 'Rooftop, The St. Regis', address: 'Lower Parel, Mumbai', dress: 'Black tie' }
    ],
    fields: { events: true, guests: true, diet: true, song: true, message: true, credit: false },
    groups: [ { id: 'g1', name: 'Family', slug: 'family' }, { id: 'g2', name: 'Friends', slug: 'friends' } ]
  };
  d.designs['aarav-shayana'] = {
    slug: 'aarav-shayana',
    design: cleanDesign(demo, null),
    published: true,
    createdAt: now(),
    updatedAt: now(),
    rsvps: [],
    views: 0,
    demo: true
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(d, null, 2));
  console.log('  Seeded example invite → /i/aarav-shayana');
}

initDB().then(() => {
  seedDemo();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n  Shaadi Studio running → http://localhost:${PORT}`);
    console.log(`  Studio   http://localhost:${PORT}/studio`);
    const pub = readPublicUrl();
    if (pub) {
      console.log(`\n  PUBLIC (mobile) link → ${pub}`);
      console.log(`     ${pub}/i/<naam>`);
    } else {
      console.log('\n  Tip: public-url.txt me apna Render link likho (jaise https://shaadi-studio-41sg.onrender.com)');
      console.log('       tab Share tab me localhost ki jagah mobile-wala link aayega.');
    }
    const lan = lanAddresses();
    if (lan.length) {
      console.log('\n  MOBILE / same Wi-Fi (phone par ye address kholo):');
      lan.forEach((ip) => console.log(`     http://${ip}:${PORT}/        (studio)`));
      lan.forEach((ip) => console.log(`     http://${ip}:${PORT}/i/<naam>  (invite)`));
      console.log('  Note: laptop aur phone SAME Wi-Fi par hone chahiye.');
    } else {
      console.log('\n  (No Wi-Fi/LAN address found — mobile ke liye SHARE-LINK.bat use karo.)');
    }
    if (!REMOTE) console.log(`\n  Database ${DB_FILE}`);
    console.log('');
  });
});
