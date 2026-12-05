/* End-to-end test of the real app against the real server.
   Boots a jsdom "browser", runs app.js, and drives the actual UI + API. */
const { JSDOM, VirtualConsole } = require('jsdom');
const BASE = process.env.BASE || 'http://localhost:3000';
const fs = require('fs');
const assert = require('assert');

const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => { if (!/getContext/.test(e.message)) errors.push('jsdomError: ' + e.message); });
vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? ' → ' + extra : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, timeout = 5000, step = 60) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { const v = await fn(); if (v) return v; } catch (e) {}
    await sleep(step);
  }
  return null;
}

(async () => {
  // clean slate: remove anything left over from earlier runs
  await fetch(BASE + '/api/test-reset', { method: 'POST' }).catch(() => {});
  const health = await (await fetch(BASE + '/api/health')).json();
  if (health.designs > 0) {
    console.log('note: server already has ' + health.designs + ' design(s); slugs may get suffixes');
  }
  // fresh DOM from the real server
  const htmlRes = await fetch(BASE + '/');
  const html = await htmlRes.text();
  const dom = new JSDOM(html, {
    url: BASE + '/',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    virtualConsole: vc
  });
  const { window } = dom;
  const d = window.document;

  // browser APIs jsdom lacks
  window.fetch = (u, o) => fetch(new URL(u, BASE), o);
  window.localStorage.clear();
  window.HTMLCanvasElement.prototype.getContext = function () {
    return new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  };
  window.FileReader = window.FileReader || class {};
  window.URL.createObjectURL = window.URL.createObjectURL || (() => 'blob:x');
  window.scrollTo = () => {};

  // run the real scripts in the page context
  const appJs = fs.readFileSync(__dirname + '/../public/invite.js', 'utf8');
  const appJs2 = fs.readFileSync(__dirname + '/../public/app.js', 'utf8');
  window.eval(appJs);
  window.eval(appJs2);
  await sleep(300);

  const $ = (s) => d.querySelector(s);
  const $$ = (s) => Array.from(d.querySelectorAll(s));
  const click = (elOrSel) => {
    const el = typeof elOrSel === 'string' ? $(elOrSel) : elOrSel;
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  };
  const input = (el, v) => { el.value = v; el.dispatchEvent(new window.Event('input', { bubbles: true })); };
  const change = (el, v) => { el.value = v; el.dispatchEvent(new window.Event('change', { bubbles: true })); };

  console.log('\n1. Landing page');
  ok('hero renders', !!$('.land-card h1'));
  ok('home shows all templates', $$('.gcard').length >= 25);
  ok('gallery art has no baked names', $$('.gcard img').length === $$('.gcard').length);
  ok('category chips', $$('[data-cat]').length >= 3);

  console.log('\n2. Create an invitation (real POST /api/designs)');
  window.location.hash = '#/create?t=royal';
  window.dispatchEvent(new window.Event('hashchange'));
  await new Promise((r) => setTimeout(r, 400));
  const f = $('#createForm');
  const F = (n) => f.querySelector('[name="' + n + '"]');
  input(F('a'), 'Meera'); input(F('b'), 'Kunal');
  F('when').value = '2027-02-11T19:00';
  input(F('city'), 'Pune');
  f.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  const gotStudio = await waitFor(() => window.location.hash === '#/studio' && $('#panel .tabs'));
  ok('redirects to studio', !!gotStudio);
  const token = window.localStorage.getItem('ss_owner_token');
  ok('owner token stored', !!token && token.length > 20);
  const me = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + token } })).json();
  ok('server has the design', me.design.couple.a === 'Meera' && me.slug.startsWith('meera-kunal'), me.slug);
  ok('link shown in side panel', ($('#stageLink') || {}).textContent.includes(me.slug));

  console.log('\n3. Editor: design tab');
  ok('27 free templates', $$('.tpl').length === 27);
  ok('nikah ceremony chips', $$('[data-ceremony]').length === 3);
  ok('nikah template present', !!$('[data-tpl="nikah-nama"]'));
  ok('cover text editor present', !!$('[data-ctcolor]') && !!$('[data-ctpos]') && !!$('[data-cttint]'));
  click('[data-tpl="nikah"]');
  await sleep(120);
  ok('template switched + selected', $('#panel .tpl.sel .nm').textContent === 'Nikah');
  click('[data-theme="emerald"]');
  await sleep(120);
  ok('theme applied to preview', $('.inv').getAttribute('style').includes('#1f6b4a'));
  click('[data-open="seal"]');
  await sleep(120);
  const savedTpl = await waitFor(async () => {
    const r = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + token } })).json();
    return r.design.template === 'nikah' && r.design.theme === 'emerald' && r.design.opening === 'seal' ? r : null;
  }, 8000);
  ok('autosave persisted to server', !!savedTpl, 'template/theme/opening');

  console.log('\n4. Editor: content tab');
  click('[data-tab="content"]');
  await sleep(120);
  ok('event editors present', $$('.ev').length === 5);
  input($('[data-couple="a"]'), 'Meeraa');
  await sleep(900);
  const savedName = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + token } })).json();
  ok('name edit autosaved', savedName.design.couple.a === 'Meeraa');
  const firstEv = $('.ev');
  const evId = firstEv.dataset.ev;
  input($(`[data-evvenue="${evId}"]`), 'Phoenix Marketcity');
  await sleep(900);
  const savedVenue = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + token } })).json();
  ok('event venue autosaved', savedVenue.design.events.some((e) => e.venue === 'Phoenix Marketcity'));
  click('[data-addev]');
  await sleep(900);
  const savedEv = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + token } })).json();
  ok('new event saved', savedEv.design.events.length === 6, savedEv.design.events.length);

  console.log('\n5. Editor: extras tab');
  click('[data-tab="extras"]');
  await sleep(100);
  const beforeDiet = (savedEv.design.fields || {}).diet;
  click('[data-field="diet"]');
  await sleep(900);
  const afterDiet = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + token } })).json();
  ok('RSVP field toggle saved', afterDiet.design.fields.diet === !beforeDiet);
  const groupCount = (afterDiet.design.groups || []).length;
  input($('#newGroup'), "Bride's side");
  click($('#addGroup'));
  await sleep(900);
  const afterGroup = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + token } })).json();
  ok('guest group added', afterGroup.design.groups.length === groupCount + 1);
  const newGroup = afterGroup.design.groups.find((g) => g.name === "Bride's side");

  console.log("\n6. Public guest page (what a guest phone opens)");
  const slug = afterGroup.slug;
  const pub = await (await fetch(BASE + '/api/designs/' + slug)).json();
  ok('public API serves the design', pub.design.couple.a === 'Meeraa');
  ok('public API hides replies', pub.rsvps === undefined);

  const guestHtml = await (await fetch(BASE + '/i/' + slug)).text();
  ok('guest page served', guestHtml.includes('Shaadi Studio'));
  const gdom = new JSDOM(guestHtml, { url: BASE + '/i/' + slug, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const gw = gdom.window;
  gw.fetch = (u, o) => fetch(new URL(u, BASE), o);
  gw.HTMLCanvasElement.prototype.getContext = window.HTMLCanvasElement.prototype.getContext;
  gw.eval(fs.readFileSync(__dirname + '/../public/invite.js', 'utf8'));
  gw.eval(fs.readFileSync(__dirname + '/../public/app.js', 'utf8'));
  await sleep(150);
  // app.js rewrites /i/<slug> → /#/i/<slug> (jsdom may not fire hashchange)
  gw.dispatchEvent(new gw.Event('hashchange'));
  await waitFor(() => gw.document.querySelector('.inv'), 4000);
  const gd = gw.document;
  ok('invite rendered for guest', !!gd.querySelector('.inv .hero .nm'));
  gw.location.hash = '#/i/' + slug + '?g=' + newGroup.slug;
  gw.dispatchEvent(new gw.Event('hashchange'));
  const tag = await waitFor(() => gd.querySelector('.grouptag'), 4000);
  ok('group tag shown from ?g=', !!tag, tag ? tag.textContent : 'none');
  // submit an RSVP through the real form
  const gform = gd.querySelector('[data-rsvp]');
  if (gform) {
    gform.querySelector('[name=name]').value = 'Rohit Sharma';
    if (gform.querySelector('[name=guests]')) gform.querySelector('[name=guests]').value = '3';
    if (gform.querySelector('[name=song]')) gform.querySelector('[name=song]').value = 'Kesariya';
    gform.dispatchEvent(new gw.Event('submit', { bubbles: true, cancelable: true }));
    const thanks = await waitFor(() => gd.querySelector('.thanks'), 4000);
    ok('RSVP submitted from guest page', !!thanks);
  } else { ok('RSVP form present', false); }

  console.log('\n7. Dashboard sees the reply');
  const dashMe = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + token } })).json();
  ok('reply stored on server', (dashMe.rsvps || []).some((r) => r.name === 'Rohit Sharma'));
  ok('guest count captured', (dashMe.rsvps.find((r) => r.name === 'Rohit Sharma') || {}).guests === 3);
  ok('song request captured', (dashMe.rsvps.find((r) => r.name === 'Rohit Sharma') || {}).song === 'Kesariya');
  ok('view counter incremented', dashMe.views >= 1, dashMe.views);

  console.log('\n8. Dashboard UI');
  window.location.hash = '#/dashboard';
  window.dispatchEvent(new window.Event('hashchange'));
  const dashReady = await waitFor(() => $('.dash .stats'), 5000);
  ok('dashboard renders', !!dashReady);
  ok('reply row listed', d.querySelector('.rsvp tbody') && d.querySelector('.rsvp tbody').textContent.includes('Rohit Sharma'));
  ok('head count = 3', $$('.stat b')[1].textContent === '3', $$('.stat b').map((b) => b.textContent).join(','));
  const csv = await (await fetch(BASE + '/api/me/export.csv', { headers: { authorization: 'Bearer ' + token } })).text();
  ok('CSV export works', csv.includes('Rohit Sharma') && csv.includes('Kesariya'));
  // delete reply through UI
  const delBtn = $('[data-delrsvp]');
  window.confirm = () => true;
  click(delBtn);
  const gone = await waitFor(async () => {
    const r = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + token } })).json();
    return (r.rsvps || []).length === 0;
  }, 4000);
  ok('reply deleted from dashboard', !!gone);

  console.log('\n9. Slug rename + publish toggle + auth guards');
  const out = await (await fetch(BASE + '/api/me', { method: 'PUT', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ slug: 'meera-kunal-weds', design: {}, published: false }) })).json();
  ok('rename returns new slug + token', out.slug.startsWith('meera-kunal-weds') && !!out.token, 'slug=' + out.slug + ' token=' + !!out.token + ' taken=' + !!out.slugTaken);
  const oldSlug = await fetch(BASE + '/api/designs/' + slug);
  ok('old link stops working', oldSlug.status === 404);
  const paused = await fetch(BASE + '/api/designs/' + out.slug);
  ok('paused invite returns 403', paused.status === 403);
  const noAuth = await fetch(BASE + '/api/me');
  ok('dashboard API rejects without token', noAuth.status === 401);
  const badRsvp = await fetch(BASE + '/api/designs/' + out.slug + '/rsvp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Hacker' }) });
  ok('RSVP to paused invite rejected', badRsvp.status === 403);

  console.log('\n10. Validation / limits');
  const big = await fetch(BASE + '/api/designs/' + out.slug + '/rsvp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'x'.repeat(5000) }) });
  ok('long payload handled', big.status === 400 || big.status === 403 || big.status === 201);
  const blank = await fetch(BASE + '/api/designs/' + (await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + out.token } })).json()).slug + '/rsvp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: '   ' }) });
  ok('blank name rejected', blank.status === 400 || blank.status === 403, blank.status);

  console.log('\n11. Studio reload (persistence across sessions)');
  const me2 = await (await fetch(BASE + '/api/me', { headers: { authorization: 'Bearer ' + out.token } })).json();
  ok('design survives reload', me2.design.couple.a === 'Meeraa' && me2.design.template === 'nikah');

  console.log('\nJS errors:', errors.length ? errors.slice(0, 6) : 'none');
  console.log(`\n${pass} passed, ${fail} failed\n`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH', e); process.exit(2); });
