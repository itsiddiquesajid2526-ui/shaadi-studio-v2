/* =====================================================================
   app.js — router, landing, studio editor, dashboard, guest page
   Talks to the Node server. Everything real: designs, autosave, RSVPs.
   ===================================================================== */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const view = $('#view');
  const TOK_KEY = 'ss_owner_token';
  const LAST_KEY = 'ss_last_slug';

  /* ------------------------------ api ------------------------------ */
  const api = {
    async call(path, opts = {}) {
      const headers = { 'content-type': 'application/json' };
      if (opts.auth) headers.authorization = 'Bearer ' + (localStorage.getItem(TOK_KEY) || '');
      const res = await fetch(path, {
        method: opts.method || 'GET',
        headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined
      });
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('json') ? await res.json() : await res.text();
      if (!res.ok) {
        const err = new Error((data && data.error) || 'Request failed');
        err.status = res.status; err.data = data;
        throw err;
      }
      return data;
    },
    create(payload) { return this.call('/api/designs', { method: 'POST', body: payload }); },
    me() { return this.call('/api/me', { auth: true }); },
    save(payload) { return this.call('/api/me', { method: 'PUT', body: payload, auth: true }); },
    publicDesign(slug) { return this.call('/api/designs/' + encodeURIComponent(slug)); },
    rsvp(slug, body) { return this.call('/api/designs/' + encodeURIComponent(slug) + '/rsvp', { method: 'POST', body }); },
    deleteRsvp(id) { return this.call('/api/me/rsvp/' + encodeURIComponent(id), { method: 'DELETE', auth: true }); }
  };

  /* ----------------------------- helpers --------------------------- */
  let toastT;
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2400);
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  // Where guest links should point. On the hosted copy that's the same origin;
  // on the laptop copy it's whatever public-url.txt says (so the link a user
  // copies actually opens on a phone).
  let PUBLIC_BASE = '';
  const base = () => PUBLIC_BASE || location.origin;
  const linkFor = (slug) => `${base()}/i/${slug}`;
  async function loadConfig() {
    try {
      const r = await fetch('/api/config');
      const j = await r.json();
      PUBLIC_BASE = (j && j.publicUrl) || '';
      if (PUBLIC_BASE) {
        try { localStorage.setItem('ss_public_base', PUBLIC_BASE); } catch (e) {}
      }
    } catch (e) {
      PUBLIC_BASE = localStorage.getItem('ss_public_base') || '';
    }
    return PUBLIC_BASE;
  }
  function copy(txt, msg) {
    const done = () => toast(msg || 'Copied');
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done).catch(() => prompt('Copy this:', txt));
    else prompt('Copy this:', txt);
  }
  function pills(show, text, cls) {
    const p = $('#savePill');
    p.classList.toggle('hide', !show);
    if (text) $('#saveText').textContent = text;
    p.classList.remove('saving', 'saved', 'err');
    if (cls) p.classList.add(cls);
  }
  function setNav(opts) {
    const ed = $('#editLink');
    if (ed) ed.classList.toggle('hide', !opts.edit);
    $('#dashLink').classList.toggle('hide', !opts.dashboard);
    $('#shareLink').classList.toggle('hide', !opts.share);
    $('#shareLink').setAttribute('href', '#/share');
    pills(!!opts.save, opts.save ? 'Saved' : '', 'saved');
  }
  function shortDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return isNaN(d) ? iso : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  function fmtWhen(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  }
  async function pushToLive() {
    const box = $('#pushTarget');
    const st = $('#pushStatus');
    const target = (box && box.value || PUBLIC_BASE || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\//.test(target)) { if (st) st.textContent = 'Pehle live site ka link daalo (https:// se shuru).'; return; }
    if (st) st.textContent = 'Bhej raha hoon… (pehli baar 40 second lag sakte hain)';
    try {
      const r = await fetch(target + '/api/designs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug: ME.slug, design: S })
      });
      const out = await r.json();
      if (!out.token) throw new Error(out.error || 'upload failed');
      await fetch(target + '/api/me', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + out.token },
        body: JSON.stringify({ published: true })
      });
      localStorage.setItem('ss_remote_token_' + out.slug, out.token);
      const link = target + '/i/' + out.slug;
      if (st) st.innerHTML = 'Ho gaya ✅ Live link: <a href="' + esc(link) + '" target="_blank">' + esc(link) + '</a>';
      toast('Live site par chala gaya — ' + link);
    } catch (e) {
      if (st) st.textContent = 'Nahi gaya: ' + e.message + ' — link check karo, phir dobara dabao.';
    }
  }
  function exportDesign() {
    if (!S) return;
    const payload = { type: 'shaadi-studio-design', version: 2, slug: ME.slug, exportedAt: new Date().toISOString(), design: S };
    const name = 'shaadi-design-' + ME.slug + '.json';
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      toast('Design file downloaded → Downloads folder me ' + name);
    } catch (e) {
      // last resort: fetch the file straight from the server
      toast('Download nahi hua — thodi der me dobara try karo');
    }
  }
  async function importDesignFile(file) {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const design = parsed.design || parsed;
      if (!design || !design.couple) throw new Error('Ye design file nahi lagti');
      const out = await api.create({ slug: parsed.slug || (design.couple.a + '-' + design.couple.b), design });
      localStorage.setItem(TOK_KEY, out.token);
      localStorage.setItem(LAST_KEY, out.slug);
      toast('Import ho gaya — link: /i/' + out.slug);
      location.hash = '#/studio';
      setTimeout(() => location.reload(), 300);
    } catch (err) {
      toast('Import fail: ' + err.message);
    }
  }
  function hasOwner() { return !!localStorage.getItem(TOK_KEY); }

  /* ------------------------------- seed ---------------------------- */
  function demoDesign() {
    return {
      template: 'royal', theme: 'maroon', opening: 'foil', lang: 'en', music: true, cover: '',
      couple: { a: 'Aarav', b: 'Shayana' },
      when: '2026-12-14T19:30',
      city: 'Mumbai, Maharashtra',
      quote: 'Do souls, one forever.',
      story: "It started with a wrong-number WhatsApp message in 2019 and somehow never stopped. Six years, four cities, countless cutting chais and one very persistent dog later, we're finally getting married — and we'd love nothing more than to have you there.",
      photos: [],
      events: [
        { id: uid(), name: 'Haldi', date: '2026-12-12', time: '10:00 AM', venue: "Aarav's residence, Dadar", address: 'Dadar West, Mumbai', dress: 'Yellow & white' },
        { id: uid(), name: 'Mehendi', date: '2026-12-12', time: '5:00 PM', venue: 'Terrace, Sea Princess', address: 'Juhu, Mumbai', dress: 'Green & gold' },
        { id: uid(), name: 'Sangeet', date: '2026-12-13', time: '7:30 PM', venue: 'Grand Ballroom, Taj', address: 'Colaba, Mumbai', dress: 'Indo-western' },
        { id: uid(), name: 'Wedding', date: '2026-12-14', time: '7:30 PM', venue: 'Shreeji Banquets', address: 'Bandra East, Mumbai', dress: 'Traditional' },
        { id: uid(), name: 'Reception', date: '2026-12-15', time: '8:00 PM', venue: 'Rooftop, The St. Regis', address: 'Lower Parel, Mumbai', dress: 'Black tie' }
      ],
      fields: { events: true, guests: true, diet: true, song: true, message: true, credit: false },
      groups: [
        { id: uid(), name: 'Family', slug: 'family' },
        { id: uid(), name: 'Friends', slug: 'friends' },
        { id: uid(), name: 'Colleagues', slug: 'work' }
      ]
    };
  }

  /* ================================================================
     ROUTER
     ================================================================ */
  const routes = [
    [/^\/?$/, landing],
    [/^\/create$/, (_a, qs) => create(qs)],
    [/^\/studio$/, studio],
    [/^\/dashboard$/, dashboard],
    [/^\/share$/, share],
    [/^\/print$/, printView],
    [/^\/i\/([^/]+)$/, guest]
  ];

  function route() {
    const hash = location.hash.replace(/^#/, '') || '/';
    const [pathPart, queryPart] = hash.split('?');
    const qs = new URLSearchParams(queryPart || '');
    document.body.classList.remove('guest-mode');
    view.innerHTML = '';
    const run = async () => {
      for (const [re, fn] of routes) {
        const m = pathPart.match(re);
        if (m) { await fn(m[1] ? decodeURIComponent(m[1]) : null, qs); return; }
      }
      await landing(null, qs);
    };
    run();
  }
  window.addEventListener('hashchange', route);

  // Pretty invite links (/i/aarav-shayana) arrive with no hash — hand the
  // path over to the hash router so the guest page is what loads first.
  function boot() {
    const m = location.pathname.match(/^\/i\/([^/]+)/);
    if (m && !location.hash) {
      // keep the pretty URL, but let the hash router take it from here
      try { history.replaceState(null, '', '/#/i/' + m[1] + location.search); } catch (e) { location.hash = '#/i/' + m[1] + location.search; }
    }
    route();
  }

  /* ================================================================
     LANDING
     ================================================================ */
  function landing() {
    setNav({});
    document.title = 'Shaadi Studio — Free Wedding Invitation Websites';
    const all = Invite.allTemplates(S);
    const CATS = [
      { id: 'all', name: 'Sab' },
      { id: 'wedding', name: 'Hindu / general' },
      { id: 'nikah', name: 'Muslim' },
      { id: 'mine', name: 'Meri uploads' }
    ];
    const cat = sessionStorage.getItem('ss_gallery_cat') || 'all';

    view.innerHTML = `
      <div class="landing">
        <div class="land-card">
          <div class="land-pills">
            <span>₹0 forever</span><span>Unlimited guests</span><span>Live RSVPs</span><span>No watermark</span>
          </div>
          <h1>Pick a design.<br>Make it yours in 2 minutes.</h1>
          <p class="lead">${all.length} free templates — Muslim Nikah, Hindu, royal, cinematic aur zyada.
            Koi template kharidna nahi, koi watermark nahi. Ek link, jise tum apna bana lo.</p>

          <div class="chips" id="galleryCats" style="margin:4px 0 14px">
            ${CATS.filter((c) => c.id !== 'mine' || all.some((t) => t.custom)).map((c) =>
              `<button class="chip ${cat === c.id ? 'sel' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`).join('')}
          </div>

          <div class="gal" id="galGrid">
            ${all.filter((t) => cat === 'all'
                || (cat === 'mine' ? t.custom : (cat === 'nikah' ? t.style === 'nikah' : t.style !== 'nikah')))
              .map((t) => `
              <button class="gcard" data-pick="${esc(t.id)}" title="${esc(t.name)}">
                <img src="${esc(t.cover)}" alt="${esc(t.name)}" loading="lazy">
                <span class="gnm">${esc(t.name)}</span>
              </button>`).join('')}
          </div>

          <div class="land-foot" style="margin-top:18px">
            <div><b>${all.length}</b>free templates</div>
            <div><b>∞</b>guests, no charge</div>
            <div><b>1</b>link, yours</div>
          </div>

          <p class="note" style="margin-top:14px">
            Pehle se invite hai? <a href="#/studio" id="resumeLink">Open my studio</a> ·
            <a href="#/dashboard">See replies</a>
          </p>
        </div>
      </div>`;

    view.querySelectorAll('[data-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        sessionStorage.setItem('ss_gallery_cat', b.dataset.cat);
        landing();
      });
    });
    view.querySelectorAll('[data-pick]').forEach((b) => {
      b.addEventListener('click', () => {
        location.hash = '#/create?t=' + encodeURIComponent(b.dataset.pick);
      });
    });
    const rl = $('#resumeLink');
    if (rl) rl.addEventListener('click', (e) => {
      if (!hasOwner()) { e.preventDefault(); toast('Is device par abhi invite nahi hai — pehle ek template chuno'); }
    });
  }

  /* ================================================================
     CREATE  (details form — after a template is picked)
     ================================================================ */
  function create(qs) {
    setNav({});
    const tplId = (qs && qs.get('t')) || 'royal';
    const t = Invite.allTemplates(S).find((x) => x.id === tplId) || Invite.allTemplates(S)[0];
    const isNikah = t.style === 'nikah';
    document.title = 'New invitation — ' + t.name;
    view.innerHTML = `
      <div class="landing">
        <div class="land-card" style="max-width:560px">
          <button class="btn sm" id="backGal" style="margin-bottom:14px">← Sab templates</button>
          <div class="row" style="gap:16px;align-items:flex-start;margin-bottom:6px">
            <img src="${esc(t.cover)}" alt="${esc(t.name)}"
              style="width:104px;aspect-ratio:3/4;object-fit:cover;border-radius:10px;border:1px solid #e6dccb;flex:0 0 auto">
            <div>
              <div class="k" style="color:#8a7550;font-size:11px;letter-spacing:.14em;text-transform:uppercase">Selected design</div>
              <h2 class="h" style="margin:4px 0 2px">${esc(t.name)}</h2>
              <p class="sub" style="margin:0">${esc(t.tag)}</p>
            </div>
          </div>

          <form id="createForm" style="margin-top:16px">
            <div class="row">
              <label class="f"><span>Name one</span><input type="text" name="a" placeholder="Ayan" required maxlength="40"></label>
              <label class="f"><span>Name two</span><input type="text" name="b" placeholder="Sara" required maxlength="40"></label>
            </div>
            <div class="row">
              <label class="f"><span>Wedding date &amp; time</span><input type="datetime-local" name="when" required></label>
              <label class="f"><span>City</span><input type="text" name="city" placeholder="Mumbai, Maharashtra" maxlength="80"></label>
            </div>
            <div class="cta" style="margin-top:6px">
              <button class="btn primary" type="submit" style="flex:1;justify-content:center">Create my invitation — free</button>
            </div>
            <p class="note" style="margin-top:10px">Naam, date, photos, events — sab agle screen me badal sakte ho.</p>
          </form>
        </div>
      </div>`;

    $('#backGal').addEventListener('click', () => { location.hash = '#/'; });

    const form = $('#createForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = 'Creating…';
      try {
        const d = demoDesign();
        d.template = t.id;
        d.ceremony = isNikah ? 'nikah' : 'wedding';
        if (isNikah) d.theme = 'emerald';
        d.couple = { a: String(fd.get('a')).trim(), b: String(fd.get('b')).trim() };
        d.when = fd.get('when') || d.when;
        d.city = fd.get('city') || '';
        const out = await api.create({ slug: `${d.couple.a}-${d.couple.b}`, design: d });
        localStorage.setItem(TOK_KEY, out.token);
        localStorage.setItem(LAST_KEY, out.slug);
        location.hash = '#/studio';
        toast('Invitation ready — ab apna banao');
      } catch (err) {
        btn.disabled = false; btn.textContent = 'Create my invitation — free';
        toast('Could not create: ' + err.message);
      }
    });
  }

  /* ================================================================
     STUDIO  (editor)
     ================================================================ */
  let S = null;          // design object being edited
  let ME = null;         // { slug, published, rsvps, views }
  let tab = 'design';
  let saveTimer = null;
  let saving = false;

  let previewInv = null;

  async function studio() {
    if (!hasOwner()) { location.hash = '#/'; return; }
    setNav({ dashboard: true, share: true, save: true });
    view.innerHTML = `
      <div class="app">
        <aside class="panel" id="panel"><div class="sub" style="padding:20px">Loading your studio…</div></aside>
        <section class="stage">
          <div class="phone"><div class="screen"><div class="notch"></div><div class="scroll" id="screenScroll"></div></div></div>
          <div class="stage-side">
            <h4>How it opens</h4>
            <p>Pick how guests get in.</p>
            <div class="switch-opening" id="openingSwitch" style="display:flex;flex-direction:column;gap:7px"></div>
            <div class="k">Live preview</div>
            <p>This is exactly what guests see. Edits save automatically.</p>
            <div class="k">Your link</div>
            <p><a id="stageLink" href="#" target="_blank">open invite →</a></p>
            <div id="localWarn" class="hide" style="background:rgba(201,162,39,.14);border:1px solid #6a5527;border-radius:9px;padding:8px;font-size:11px;color:#f0dba4;line-height:1.5">
              Ye laptop ka link hai — phone par nahi khulega. Mobile link ke liye <b>public-url.txt</b> me apna Render address likho (<code style="font-size:10.5px">https://shaadi-studio-41sg.onrender.com</code>).
            </div>
          </div>
          <div class="hint-chip">Everything free — no locked templates</div>
        </section>
      </div>`;

    try {
      ME = await api.me();
    } catch (err) {
      if (err.status === 401) {
        localStorage.removeItem(TOK_KEY);
        toast('Owner key not valid on this server — create a new invite');
        location.hash = '#/';
        return;
      }
      toast('Could not load your invite: ' + err.message);
      return;
    }
    S = ME.design;
    localStorage.setItem(LAST_KEY, ME.slug);
    if (!document.getElementById('panel')) return;   // user navigated away mid-load
    const sl = $('#stageLink');
    if (sl) { sl.href = linkFor(ME.slug); sl.textContent = linkFor(ME.slug); }
    const warn = $('#localWarn');
    if (warn) warn.classList.toggle('hide', !!PUBLIC_BASE);
    const pc = $('#pushCard');
    if (pc) pc.classList.toggle('hide', !PUBLIC_BASE || PUBLIC_BASE === location.origin);
    renderPanel();
    renderPhone();
  }

  function scheduleSave() {
    pills(true, 'Saving…', 'saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(doSave, 700);
  }
  async function doSave() {
    if (saving) { scheduleSave(); return; }
    saving = true;
    try {
      const out = await api.save({ design: S, published: ME.published });
      if (out.slug && out.slug !== ME.slug) {
        ME.slug = out.slug;
        if (out.token) localStorage.setItem(TOK_KEY, out.token);
        const sl = $('#stageLink'); if (sl) { sl.href = linkFor(ME.slug); sl.textContent = `/i/${ME.slug}`; }
      }
      pills(true, 'Saved · ' + new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }), 'saved');
    } catch (err) {
      pills(true, 'Not saved — retrying', 'err');
      setTimeout(() => { saving = false; scheduleSave(); }, 2500);
      saving = false;
      return;
    }
    saving = false;
  }
  function saveNow() { clearTimeout(saveTimer); doSave(); }

  /* ---------------- panel ---------------- */
  function renderPanel() {
    const p = $('#panel');
    if (!p) return;
    const tabs = [['design', 'Design'], ['content', 'Content'], ['extras', 'Extras'], ['publish', 'Publish']];
    p.innerHTML = `<div class="tabs">${tabs.map(([k, l]) => `<button class="tab ${tab === k ? 'active' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`
      + ({ design: panelDesign, content: panelContent, extras: panelExtras, publish: panelPublish }[tab] || panelDesign)();
    wirePanel();
    renderOpeningSwitch();
  }

  function panelDesign() {
    return `
      <h2 class="h">Design your invite</h2>
      <p class="sub">Every template is free. No “Luxe” upgrade, no watermark, no per-guest fee.</p>

      <div class="sec">
        <div class="sec-title">Template · ${Invite.allTemplates(S).length} free</div>
        <div class="tpl-grid">${Invite.allTemplates(S).map((x) => `
          <button class="tpl ${S.template === x.id ? 'sel' : ''}" data-tpl="${x.id}">
            <span class="check">✓</span>
            <img class="art" src="${x.cover}" alt="${esc(x.name)}" loading="lazy">
            <div class="meta">
              <div class="nm">${esc(x.name)}</div>
              <div class="tag"><span>${esc(x.tag)}</span><span class="pill-free">${x.custom ? 'MINE' : 'FREE'}</span></div>
            </div>
          </button>`).join('')}</div>
        <div class="row" style="margin-top:10px">
          <label class="btn sm" style="justify-content:center;font-size:11.5px;padding:7px 10px">+ Apni image (upload)<input type="file" accept="image/*" data-tpladd hidden></label>
          ${Invite.getCustom().length ? `<button class="btn sm danger" data-tpldel="${esc(S.template)}" style="font-size:11px;padding:7px 9px;${Invite.getCustom().some((c) => c.id === S.template) ? '' : 'opacity:.45'}" ${Invite.getCustom().some((c) => c.id === S.template) ? '' : 'disabled'}>Delete</button>` : ''}
        </div>
        <p class="note" style="margin-top:6px;font-size:10.5px">JPG/PNG upload karo → template ban jayegi (max ${Invite.CUSTOM_LIMIT}).</p>
      </div>

      <div class="sec">
        <div class="sec-title">Colour theme</div>
        <div class="sw">${Object.entries(Invite.THEMES).map(([k, v]) => `
          <button data-theme="${k}" class="${S.theme === k ? 'sel' : ''}" title="${esc(v.name)}"
            style="background:linear-gradient(135deg,${v.bg} 0 46%, ${v.acc} 46% 78%, ${v.acc2} 78% 100%)"></button>`).join('')}</div>
        <p class="note" style="margin-top:10px">${esc(Invite.theme(S.theme).name)} — used for headings, buttons and RSVP.</p>
      </div>

      <div class="sec">
        <div class="sec-title">Ceremony type</div>
        <p class="sub" style="margin-bottom:8px">Wording badal jayegi — Nikah, Nikah + Walima, ya general wedding.</p>
        <div class="chips">${Invite.STYLES.map((x) => `<button class="chip ${(S.ceremony || 'wedding') === x.id ? 'sel' : ''}" data-ceremony="${x.id}">${esc(x.name)}</button>`).join('')}</div>
        ${(S.ceremony === 'nikah' || S.ceremony === 'walima') ? `<p class="note" style="margin:8px 0 0">Nikah templates list me sabse neeche hain — Nikah Nama, Masjid, Emerald Geometry, Crescent, Arabesque, Oud &amp; Roses.</p>` : ''}
      </div>

      <div class="sec">
        <div class="sec-title">Opening style</div>
        <div class="chips">${Invite.OPENINGS.map((o) => `<button class="chip ${S.opening === o.id ? 'sel' : ''}" data-open="${o.id}">${esc(o.name)}</button>`).join('')}</div>
      </div>

      <div class="sec">
        <div class="sec-title">Language</div>
        <div class="chips">
          <button class="chip ${S.lang === 'en' ? 'sel' : ''}" data-lang="en">English</button>
          <button class="chip ${S.lang === 'hi' ? 'sel' : ''}" data-lang="hi">हिंदी</button>
          <button class="chip ${S.lang === 'mr' ? 'sel' : ''}" data-lang="mr">मराठी</button>
        </div>
      </div>

      <div class="sec">
        <div class="sec-title">Cover text · colour &amp; style</div>
        <p class="sub" style="margin-bottom:10px">Jo naam cover (background) par dikhta hai — uska colour, font, size aur jagah yahan se badlo.</p>
        ${(() => {
          const ct = S.coverText || {};
          const ink = Invite.TEMPLATES.concat(Invite.getCustom()).find((t) => t.id === S.template) || {};
          const cur = ct.color || (ink.ink === 'dark' ? '#2a2118' : '#ffffff');
          const swatches = ['#ffffff', '#f5e6c8', '#e8c979', '#c9a227', '#7d1a14', '#1f4d3d', '#141a2e', '#2a2118'];
          return `
        <label class="f"><span>Text colour</span>
          <div class="row" style="align-items:center;gap:8px;flex-wrap:wrap">
            <input type="color" data-ctcolor value="${esc(cur)}" style="width:52px;height:34px;border:1px solid #4a3b1e;border-radius:8px;background:#1b1614;padding:2px">
            ${swatches.map((c) => `<button class="chip" data-ctswatch="${c}" title="${c}" style="width:26px;height:26px;padding:0;border-radius:50%;background:${c};border:2px solid ${c === cur ? '#e8c979' : 'rgba(255,255,255,.25)'}"></button>`).join('')}
          </div>
        </label>
        <label class="f"><span>Font</span>
          <div class="chips">
            ${[['serif', 'Serif · classic'], ['sans', 'Sans · modern'], ['mono', 'Mono · editorial']].map(([v, n]) => `<button class="chip ${(ct.font || 'serif') === v ? 'sel' : ''}" data-ctfont="${v}">${n}</button>`).join('')}
          </div>
        </label>
        <label class="f"><span>Name size · ${Math.round((Number(ct.scale) || 1) * 100)}%</span>
          <input type="range" min="0.7" max="1.7" step="0.05" value="${Number(ct.scale) || 1}" data-ctscale style="width:100%">
        </label>
        <label class="f"><span>Position on the card</span>
          <div class="chips">
            ${[['top', 'Upar'], ['middle', 'Beech'], ['bottom', 'Neeche']].map(([v, n]) => `<button class="chip ${(ct.pos || 'top') === v ? 'sel' : ''}" data-ctpos="${v}">${n}</button>`).join('')}
          </div>
        </label>
        <label class="f"><span>Text alignment</span>
          <div class="chips">
            ${[['left', 'Left'], ['center', 'Center'], ['right', 'Right']].map(([v, n]) => `<button class="chip ${(ct.align || 'center') === v ? 'sel' : ''}" data-ctalign="${v}">${n}</button>`).join('')}
          </div>
        </label>
        <label class="f"><span>Card shade (background par halka rang) · ${Math.round((Number(ct.tint) || 0) * 100)}%</span>
          <div class="row" style="align-items:center;gap:8px">
            <input type="color" data-cttintcolor value="${esc(ct.tintColor || '#000000')}" style="width:52px;height:34px;border:1px solid #4a3b1e;border-radius:8px;background:#1b1614;padding:2px">
            <input type="range" min="0" max="0.7" step="0.05" value="${Number(ct.tint) || 0}" data-cttint style="flex:1">
          </div>
        </label>
        <button class="btn sm" data-ctreset style="justify-content:center">Reset cover text</button>`;
        })()}
      </div>

      <div class="sec">
        <div class="sec-title">Cover art</div>
        <p class="sub" style="margin-bottom:8px">Use your own photo as the cover instead of the template art.</p>
        <div class="row">
          <label class="btn sm" style="justify-content:center">Upload cover<input type="file" accept="image/*" data-coverfile hidden></label>
          ${S.cover ? '<button class="btn sm danger" data-coverclear>Remove cover</button>' : '<span class="note" style="margin:0">Template art in use</span>'}
        </div>
      </div>

      <div class="sec">
        <div class="sec-title">Music</div>
        <div class="tog"><span>Generated shehnai-style ambience<br><small style="color:var(--muted)">No licence, no upload needed</small></span>
          <button class="switch" data-music="${S.music !== false}" aria-checked="${S.music !== false}"></button></div>
      </div>`;
  }

  function panelContent() {
    return `
      <h2 class="h">Content</h2>
      <p class="sub">Type here — the phone updates as you go, and saves itself.</p>

      <div class="sec">
        <div class="sec-title">The couple</div>
        <div class="row">
          <label class="f"><span>Name one</span><input type="text" data-couple="a" value="${esc(S.couple.a)}" maxlength="40"></label>
          <label class="f"><span>Name two</span><input type="text" data-couple="b" value="${esc(S.couple.b)}" maxlength="40"></label>
        </div>
        <label class="f"><span>Wedding date &amp; time</span><input type="datetime-local" data-when value="${esc(S.when)}"></label>
        <label class="f"><span>City</span><input type="text" data-city value="${esc(S.city)}" maxlength="100"></label>
        <label class="f"><span>One-line quote</span><input type="text" data-quote value="${esc(S.quote)}" maxlength="200"></label>
      </div>

      <div class="sec">
        <div class="sec-title">Our story</div>
        <textarea data-story placeholder="How you met, the proposal, the inside joke…">${esc(S.story)}</textarea>
      </div>

      <div class="sec">
        <div class="sec-title">Photos · ${S.photos.length}/8</div>
        <div class="photo-grid">
          ${S.photos.map((ph, i) => `<div class="p"><img src="${ph}" alt=""><button data-delphoto="${i}">×</button></div>`).join('')}
          ${S.photos.length < 8 ? `<label class="p" style="display:grid;place-items:center;cursor:pointer;border:1px dashed #d6c6a5"><span style="font-size:20px;color:#b09a6e">+</span><input type="file" accept="image/*" multiple data-photo hidden></label>` : ''}
        </div>
        <p class="note">Photos upload to your server and show on every guest's phone. They're resized to 1000px before upload.</p>
      </div>

      <div class="sec">
        <div class="sec-title">Events</div>
        ${S.events.map((ev) => `
          <div class="ev" data-ev="${ev.id}">
            <div class="ev-head">
              <input type="text" data-evname="${ev.id}" value="${esc(ev.name)}" placeholder="Event name" maxlength="60">
              <button class="x" data-delev="${ev.id}" title="Remove">×</button>
            </div>
            <div class="row" style="margin-bottom:8px">
              <input type="date" data-evdate="${ev.id}" value="${esc(ev.date)}">
              <input type="text" data-evtime="${ev.id}" value="${esc(ev.time)}" placeholder="7:30 PM" maxlength="24">
            </div>
            <label class="f" style="margin-bottom:8px"><span>Venue</span><input type="text" data-evvenue="${ev.id}" value="${esc(ev.venue)}" maxlength="120"></label>
            <label class="f" style="margin-bottom:8px"><span>Address</span><input type="text" data-evaddr="${ev.id}" value="${esc(ev.address)}" maxlength="200"></label>
            <label class="f" style="margin-bottom:0"><span>Dress code</span><input type="text" data-evdress="${ev.id}" value="${esc(ev.dress)}" maxlength="80"></label>
          </div>`).join('')}
        <button class="btn sm" data-addev>+ Add another event</button>
      </div>`;
  }

  function panelExtras() {
    const f = S.fields || {};
    const toggles = [
      ['events', 'Ask which events they’ll attend'],
      ['guests', 'Ask number of guests'],
      ['diet', 'Ask food preference'],
      ['song', 'Let guests request a song (DJ list)'],
      ['message', 'Let guests leave a message'],
      ['credit', 'Show “Made with Shaadi Studio” footer']
    ];
    const groups = S.groups || [];
    return `
      <h2 class="h">Extras</h2>
      <p class="sub">Everyone else charges for these. Here they're switches.</p>

      <div class="sec">
        <div class="sec-title">RSVP questions</div>
        ${toggles.map(([k, l]) => `<div class="tog"><span>${l}</span><button class="switch" data-field="${k}" aria-checked="${!!f[k]}"></button></div>`).join('')}
      </div>

      <div class="sec">
        <div class="sec-title">Guest groups · ${groups.length}</div>
        <p class="sub" style="margin-bottom:10px">Each group gets its own link to the same invite. Guests only see their group's tag — never the group name list.</p>
        ${groups.map((g) => `
          <div class="group-row" style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px dashed var(--line)">
            <div style="flex:1;font-size:12.5px">${esc(g.name)}<small style="display:block;color:var(--muted);font-family:var(--mono)">?g=${esc(g.slug)}</small></div>
            <button class="btn sm" data-copylink="${esc(g.slug)}">Copy</button>
            <button class="x" data-delgroup="${g.id}">×</button>
          </div>`).join('') || '<p class="empty" style="padding:12px">No groups yet — add one to send different links to family and friends.</p>'}
        <div class="row" style="margin-top:10px">
          <input type="text" id="newGroup" placeholder="Group name" maxlength="40">
          <button class="btn sm" id="addGroup">Add group</button>
        </div>
      </div>

      <div class="sec">
        <div class="sec-title">Print card</div>
        <p class="sub" style="margin-bottom:10px">A phone-sized card for relatives who'd rather get a file. Free, no watermark.</p>
        <button class="btn sm" id="printBtn">Open print / PDF</button>
      </div>`;
  }

  function panelPublish() {
    const link = linkFor(ME.slug);
    return `
      <h2 class="h">Publish</h2>
      <p class="sub">No checkout, no ₹1,899. Your invite is live at a link you own. <strong>Backup / transfer</strong> neeche hai — design file download karo.</p>

      <div class="sec">
        <div class="sec-title">Your link</div>
        <div class="linkrow"><div class="url">${esc(link)}</div><button class="btn sm" data-copy="${esc(link)}">Copy</button></div>
        <div class="chips" style="margin-bottom:10px">
          <a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">Open invite ↗</a>
          <a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`${S.couple.a} & ${S.couple.b} are getting married — open the invite: ${link}`)}">WhatsApp</a>
          <button class="btn sm" id="waShare">Share…</button>
        </div>
        <label class="f" style="margin-bottom:6px"><span>Change your link address</span>
          <div class="linkrow" style="margin:0"><input type="text" id="slugInput" value="${esc(ME.slug)}" style="font-family:var(--mono);font-size:12px"><button class="btn sm" id="slugSave">Update</button></div>
        </label>
        <p class="note">Old links stop working when you rename. The link is your friends' bookmark — rename before you share, not after.</p>
      </div>

      <div class="sec">
        <div class="sec-title">Backup / transfer</div>
        <p class="sub" style="margin-bottom:10px">Apna poora design ek file me save karo. Naye server (jaise Render) par import karke wahi invite wahan bhi bana lo — photos, events, theme, sab saath aata hai.</p>
        <div class="row">
          <button class="btn sm" id="exportBtn" style="justify-content:center">Download design (.json)</button>
          <label class="btn sm" style="justify-content:center">Import design<input type="file" accept=".json,application/json" data-import hidden></label>
        </div>
      </div>

      <div class="sec hide" id="pushCard">
        <div class="sec-title">Send to live site</div>
        <p class="sub" style="margin-bottom:10px">Ye design tumhare internet wale link par bhej do. Ek click — koi file download/import nahi. Uske baad wahi link har phone par chalega.</p>
        <input type="text" id="pushTarget" value="${esc(PUBLIC_BASE)}" placeholder="https://shaadi-studio-41sg.onrender.com" style="width:100%;background:#1b1614;border:1px solid #4a3b1e;border-radius:8px;padding:8px;color:#f5ecdc;font-size:11.5px;font-family:var(--mono);margin-bottom:8px">
        <button class="btn sm" id="pushLive" style="justify-content:center">Send to live site →</button>
        <p class="note" id="pushStatus"></p>
      </div>

      <div class="sec">
        <div class="sec-title">Live status</div>
        <div class="tog"><span>Invitation is public<br><small style="color:var(--muted)">Turn off to pause replies without deleting anything</small></span>
          <button class="switch" id="publishToggle" aria-checked="${!!ME.published}"></button></div>
        <div class="row" style="margin-top:10px">
          <a class="btn sm" href="#/dashboard" style="justify-content:center">See replies</a>
          <a class="btn sm" href="#/share" style="justify-content:center">Share screen</a>
        </div>
      </div>

      <div class="sec">
        <div class="sec-title">Guest group links</div>
        ${(S.groups || []).map((g) => `
          <div class="linkrow"><div class="url">/i/${esc(ME.slug)}?g=${esc(g.slug)}</div>
            <button class="btn sm" data-copy="${esc(link)}?g=${esc(g.slug)}">Copy</button></div>`).join('') || '<p class="note">Add groups in Extras to send different links.</p>'}
      </div>

    </div>`;
  }

  function renderOpeningSwitch() {
    const w = $('#openingSwitch');
    if (!w) return;
    w.innerHTML = Invite.OPENINGS.map((o) => `
      <button data-open="${o.id}" style="text-align:left;padding:8px 10px;font-size:12px;font-weight:700;border-radius:9px;cursor:pointer;
        border:1px solid ${S.opening === o.id ? '#c9a227' : '#3b3126'};background:${S.opening === o.id ? 'rgba(201,162,39,.16)' : 'rgba(255,255,255,.05)'};
        color:${S.opening === o.id ? '#f4e0aa' : '#e6dac5'}">${esc(o.name)}</button>`).join('');
    $$('#openingSwitch button').forEach((b) => b.addEventListener('click', () => {
      S.opening = b.dataset.open; touch(); renderPanel();
    }));
  }

  /* ---------------- panel wiring ---------------- */
  function touch() { renderPhone(); scheduleSave(); }

  function wirePanel() {
    const p = $('#panel');
    if (!p) return;
    p.onclick = (e) => {
      const el = e.target.closest('[data-tab],[data-tpl],[data-theme],[data-open],[data-lang],[data-music],[data-field],[data-delev],[data-delgroup],[data-copylink],[data-delphoto],[data-copy],[data-coverclear],[data-addev],#addGroup,#printBtn,#slugSave,#publishToggle,#waShare,#exportBtn,#exportBtn2,#pushLive,[data-tpladd],[data-tpldel],[data-ceremony],[data-ctswatch],[data-ctfont],[data-ctpos],[data-ctalign],[data-ctreset]');
      if (!el) return;
      const d = el.dataset;
      if (d.tab) { tab = d.tab; renderPanel(); return; }
      if (d.tpl) { S.template = d.tpl; renderPanel(); touch(); return; }
      if (d.theme) { S.theme = d.theme; renderPanel(); touch(); return; }
      if (d.open) { S.opening = d.open; renderPanel(); touch(); return; }
      if (d.lang) { S.lang = d.lang; renderPanel(); touch(); return; }
      if (d.music !== undefined) { S.music = !(S.music !== false); renderPanel(); touch(); return; }
      if (d.field) { S.fields[d.field] = !S.fields[d.field]; renderPanel(); touch(); return; }
      if (d.delev) { S.events = S.events.filter((x) => x.id !== d.delev); renderPanel(); touch(); return; }
      if (d.delgroup) { S.groups = S.groups.filter((g) => g.id !== d.delgroup); renderPanel(); touch(); return; }
      if (d.delphoto) { S.photos.splice(Number(d.delphoto), 1); renderPanel(); touch(); return; }
      if (d.coverclear) { S.cover = ''; renderPanel(); touch(); return; }
      const ctSet = (patch) => {
        S.coverText = Object.assign({}, S.coverText || {}, patch);
        renderPanel(); renderPhone(); touch();
      };
      if (d.ctswatch) { ctSet({ color: d.ctswatch }); return; }
      if (d.ctfont) { ctSet({ font: d.ctfont }); return; }
      if (d.ctpos) { ctSet({ pos: d.ctpos }); return; }
      if (d.ctalign) { ctSet({ align: d.ctalign }); return; }
      if (d.ctreset !== undefined) { S.coverText = {}; renderPanel(); renderPhone(); touch(); return; }
      if (d.ceremony) {
        S.ceremony = d.ceremony;
        const t = Invite.TEMPLATES.find((x) => x.id === S.template);
        if (d.ceremony !== 'wedding' && (!t || t.style !== 'nikah')) S.template = 'nikah-nama';
        if (d.ceremony === 'wedding' && t && t.style === 'nikah') S.template = 'royal';
        renderPanel(); renderPhone(); touch();
        return;
      }
      if (d.tpldel) {
        const id = d.tpldel;
        if (Invite.getCustom().some((c) => c.id === id)) {
          Invite.removeCustom(id);
          S.customArts = (S.customArts || []).filter((c) => c.id !== id);
          if (S.template === id) S.template = 'royal';
          renderPanel(); renderPhone(); touch();
          toast('Template hata diya');
        }
        return;
      }
      if (d.copylink) { copy(`${linkFor(ME.slug)}?g=${d.copylink}`, 'Group link copied'); return; }
      if (d.copy) { copy(d.copy, 'Link copied'); return; }
      if (el.hasAttribute('data-addev')) {
        S.events.push({ id: uid(), name: 'New event', date: (S.when || '').slice(0, 10), time: '7:00 PM', venue: '', address: '', dress: '' });
        renderPanel(); touch(); return;
      }
      if (el.id === 'addGroup') {
        const v = ($('#newGroup') || {}).value || '';
        const name = v.trim(); if (!name) return;
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        S.groups.push({ id: uid(), name, slug: slug || uid(4) });
        renderPanel(); touch(); toast('Group added');
        return;
      }
      if (el.id === 'printBtn') { window.open('/print.html?s=' + encodeURIComponent(ME.slug) + '&t=' + encodeURIComponent(localStorage.getItem(TOK_KEY)), '_blank'); return; }
      if (el.id === 'slugSave') {
        const v = ($('#slugInput') || {}).value || '';
        api.save({ slug: v, design: S, published: ME.published }).then((out) => {
          if (out.slug) { ME.slug = out.slug; if (out.token) localStorage.setItem(TOK_KEY, out.token); }
          const sl = $('#stageLink'); if (sl) { sl.href = linkFor(ME.slug); sl.textContent = '/i/' + ME.slug; }
          toast(out.slugTaken ? 'That address is taken — try another' : 'Link updated');
          renderPanel();
        }).catch((err) => toast(err.status === 409 ? 'That link is taken' : 'Could not rename: ' + err.message));
        return;
      }
      if (el.id === 'publishToggle') {
        ME.published = !ME.published;
        api.save({ design: S, published: ME.published }).then(() => { renderPanel(); toast(ME.published ? 'Invitation is live' : 'Invitation paused'); });
        return;
      }
      if (el.id === 'exportBtn' || el.id === 'exportBtn2') { exportDesign(); return; }
      if (el.id === 'pushLive') { pushToLive(); return; }
      if (el.id === 'waShare') {
        const text = `${S.couple.a} & ${S.couple.b} are getting married — open the invite: ${linkFor(ME.slug)}`;
        if (navigator.share) navigator.share({ title: 'You are invited', text, url: linkFor(ME.slug) }).catch(() => {});
        else copy(text, 'Invite text copied');
        return;
      }
    };

    p.oninput = (e) => {
      const d = e.target.dataset;
      const v = e.target.value;
      if (d.ctcolor !== undefined) { S.coverText = Object.assign({}, S.coverText || {}, { color: v }); renderPhone(); scheduleSave(); return; }
      if (d.ctscale !== undefined) { S.coverText = Object.assign({}, S.coverText || {}, { scale: Number(v) }); renderPhone(); scheduleSave(); return; }
      if (d.cttint !== undefined) { S.coverText = Object.assign({}, S.coverText || {}, { tint: Number(v) }); renderPhone(); scheduleSave(); return; }
      if (d.cttintcolor !== undefined) { S.coverText = Object.assign({}, S.coverText || {}, { tintColor: v }); renderPhone(); scheduleSave(); return; }
      if (d.couple) { S.couple[d.couple] = v; renderPhone(); scheduleSave(); }
      else if (e.target.hasAttribute('data-when')) { S.when = v; renderPhone(); scheduleSave(); }
      else if (e.target.hasAttribute('data-city')) { S.city = v; renderPhone(); scheduleSave(); }
      else if (e.target.hasAttribute('data-quote')) { S.quote = v; renderPhone(); scheduleSave(); }
      else if (e.target.hasAttribute('data-story')) { S.story = v; renderPhone(); scheduleSave(); }
      else if (d.evname) evField(d.evname, 'name', v);
      else if (d.evdate) evField(d.evdate, 'date', v);
      else if (d.evtime) evField(d.evtime, 'time', v);
      else if (d.evvenue) evField(d.evvenue, 'venue', v);
      else if (d.evaddr) evField(d.evaddr, 'address', v);
      else if (d.evdress) evField(d.evdress, 'dress', v);
    };

    p.onchange = async (e) => {
      if (e.target.hasAttribute('data-photo')) {
        const files = Array.from(e.target.files || []).slice(0, 8 - S.photos.length);
        if (!files.length) return;
        toast('Uploading ' + files.length + ' photo' + (files.length > 1 ? 's' : '') + '…');
        for (const f of files) {
          try {
            const data = await shrink(f, 1000, .8);
            S.photos.push(data);
          } catch (err) { toast('Could not read ' + f.name); }
        }
        renderPanel(); touch();
      }
      if (e.target.hasAttribute('data-import')) { importDesignFile(e.target.files && e.target.files[0]); return; }
      if (e.target.hasAttribute('data-tpladd')) {
        const f = (e.target.files || [])[0];
        if (!f) return;
        if (Invite.getCustom().length >= Invite.CUSTOM_LIMIT) { toast('Max ' + Invite.CUSTOM_LIMIT + ' uploads — pehle ek delete karo'); return; }
        try {
          toast('Image add ho rahi hai…');
          const src = await shrink(f, 1200, .8);
          const id = Invite.addCustom(f.name.replace(/\.[a-z0-9]+$/i, ''), src);
          // keep a copy inside the design so guests on the live link see it too
          S.customArts = (S.customArts || []).filter((c) => c.id !== id)
            .concat([{ id, name: f.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 40), tag: 'Your upload', cover: src, home: 'top', custom: true }]);
          S.template = id;
          renderPanel(); renderPhone(); touch();
          toast('Naya template ready — select ho gaya');
        } catch (err) {
          toast('Image add nahi hui: ' + err.message);
        }
        return;
      }
      if (e.target.hasAttribute('data-coverfile')) {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try { S.cover = await shrink(f, 1400, .82); renderPanel(); touch(); toast('Cover updated'); }
        catch (err) { toast('Could not read that image'); }
      }
    };
  }

  function evField(id, k, v) {
    const ev = S.events.find((x) => x.id === id);
    if (!ev) return;
    ev[k] = v; renderPhone(); scheduleSave();
  }

  function shrink(file, max, quality) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          const sc = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = r.result;
      };
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  /* ---------------- phone preview ---------------- */
  let previewTimer = null;
  function renderPhone() {
    const scr = $('#screenScroll');
    if (!scr || !S) return;
    const y = scr.scrollTop;
    if (previewInv && previewInv.destroy) previewInv.destroy();
    scr.innerHTML = Invite.html(S, { skipCover: true });
    previewInv = Invite.mount(scr, {
      skipCover: true,
      onSubmit: async (rec) => { /* preview RSVPs are not saved */ throw new Error('Preview only — open the real link to RSVP'); },
      onError: (m) => toast(m)
    });
    scr.scrollTop = y;
  }
  let softTimer = null;
  function softRender() { /* reserved */ }

  /* ================================================================
     DASHBOARD
     ================================================================ */
  let dashState = { q: '', filter: 'all' };

  async function dashboard() {
    if (!hasOwner()) { location.hash = '#/'; return; }
    setNav({ edit: true, share: true, save: false });
    view.innerHTML = `<div class="dash"><p class="sub">Loading replies…</p></div>`;
    let me;
    try { me = await api.me(); } catch (e) { view.innerHTML = `<div class="dash"><div class="empty">Could not load: ${esc(e.message)}</div></div>`; return; }
    ME = me; S = me.design;

    const rsvps = me.rsvps || [];
    const yes = rsvps.filter((r) => r.attending === 'yes');
    const head = yes.reduce((n, r) => n + (Number(r.guests) || 1), 0);
    const link = linkFor(me.slug);

    // per-event counts
    const evCounts = (S.events || []).map((ev) => {
      const n = yes.filter((r) => (r.events || []).includes(ev.name)).reduce((s, r) => s + (Number(r.guests) || 1), 0);
      return { name: ev.name, date: shortDate(ev.date), n };
    });
    const maxEv = Math.max(1, ...evCounts.map((e) => e.n));

    // diets
    const diets = {};
    yes.forEach((r) => { if (r.diet) diets[r.diet] = (diets[r.diet] || 0) + 1; });

    const q = dashState.q.toLowerCase();
    const list = rsvps
      .filter((r) => dashState.filter === 'all' || (dashState.filter === 'yes' ? r.attending === 'yes' : r.attending === 'no'))
      .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.group || '').toLowerCase().includes(q))
      .sort((a, b) => b.at - a.at);

    view.innerHTML = `
      <div class="dash">
        <div class="dash-head">
          <div>
            <h1>${esc(S.couple.a)} &amp; ${esc(S.couple.b)}</h1>
            <p>${esc(S.when ? new Date(S.when).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : 'Date not set')}${S.city ? ' · ' + esc(S.city) : ''} · ${me.published ? '<span style="color:var(--ok);font-weight:700">Live</span>' : '<span style="color:var(--bad);font-weight:700">Paused</span>'}</p>
          </div>
          <div class="dash-actions">
            <a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">Open link ↗</a>
            <button class="btn sm" id="copyBtn">Copy link</button>
            <button class="btn sm" id="csvTop">Export CSV</button>
            <a class="btn sm primary" href="#/share">Share</a>
          </div>
        </div>

        <div class="stats">
          <div class="stat"><b>${rsvps.length}</b><span>Replies</span></div>
          <div class="stat"><b>${head}</b><span>Head count</span></div>
          <div class="stat"><b>${yes.length}</b><span>Attending</span></div>
          <div class="stat"><b>${me.views || 0}</b><span>Link opens</span></div>
        </div>

        <div class="dash-two">
          <div>
            <div class="card">
              <h2>Guest replies <small>${list.length} shown</small></h2>
              <div class="filters no-print">
                <input type="text" id="qInput" placeholder="Search name or group" value="${esc(dashState.q)}">
                <select id="fFilter">
                  <option value="all"${dashState.filter === 'all' ? ' selected' : ''}>Everyone</option>
                  <option value="yes"${dashState.filter === 'yes' ? ' selected' : ''}>Coming</option>
                  <option value="no"${dashState.filter === 'no' ? ' selected' : ''}>Can't come</option>
                </select>
                <button class="btn sm" id="csvBtn">Export CSV</button>
                <button class="btn sm" id="printListBtn">Print list</button>
              </div>
              ${list.length ? `<div class="tbl-wrap"><table class="rsvp">
                <thead><tr><th>Guest</th><th>Coming</th><th>Events</th><th>Ppl</th><th>Food</th><th>Notes</th><th>When</th><th></th></tr></thead>
                <tbody>${list.map((r) => `
                  <tr>
                    <td class="b">${esc(r.name)}${r.group ? `<br><span class="tag-grp">${esc(r.group)}</span>` : ''}</td>
                    <td>${r.attending === 'yes' ? '<span class="tag-yes">Yes</span>' : '<span class="tag-no">No</span>'}</td>
                    <td>${(r.events || []).length ? esc(r.events.join(', ')) : '<small>All</small>'}</td>
                    <td>${r.attending === 'yes' ? (r.guests || 1) : '—'}</td>
                    <td>${esc(r.diet || '—')}</td>
                    <td>${r.song ? `<small>🎵 ${esc(r.song)}</small>` : ''}${r.message ? `<div><small>“${esc(r.message)}”</small></div>` : ''}${!r.song && !r.message ? '<small>—</small>' : ''}</td>
                    <td><small>${esc(fmtWhen(r.at))}</small></td>
                    <td><button class="x" data-delrsvp="${esc(r.id)}" title="Delete">×</button></td>
                  </tr>`).join('')}</tbody>
              </table></div>`
                : `<div class="empty">${rsvps.length ? 'No replies match that search.' : 'No replies yet. Open your invite link and send one — it lands here instantly.'}</div>`}
            </div>

            <div class="card">
              <h2>Head count by event</h2>
              ${evCounts.length ? evCounts.map((e) => `
                <div style="margin-bottom:11px">
                  <div class="brow"><span>${esc(e.name)} <small style="color:var(--muted)">${esc(e.date || '')}</small></span><b>${e.n}</b></div>
                  <div class="bar"><i style="width:${Math.round(e.n / maxEv * 100)}%"></i></div>
                </div>`).join('') : '<div class="empty">Add events in the editor and they show up here.</div>'}
            </div>
          </div>

          <div>
            <div class="card">
              <h2>Your link</h2>
              <div class="linkrow"><div class="url">/i/${esc(me.slug)}</div><button class="btn sm" data-copy="${esc(link)}">Copy</button></div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`${S.couple.a} & ${S.couple.b} are getting married — open the invite: ${link}`)}">WhatsApp</a>
                <button class="btn sm" id="qrBtn">QR code</button>
              </div>
              <div id="qrBox" class="hide" style="margin-top:12px;text-align:center">
                <img id="qrImg" alt="QR code" style="width:180px;height:180px;border-radius:12px;border:1px solid #e6dccb">
                <div class="sub" style="margin:6px 0 0">Print it on the card or shaadi stickers.</div>
              </div>
            </div>

            <div class="card">
              <h2>Guest groups</h2>
              ${(S.groups || []).length ? S.groups.map((g) => {
                const n = rsvps.filter((r) => r.group === g.name).length;
                return `<div class="linkrow"><div class="url">?g=${esc(g.slug)} ${n ? '· ' + n : ''}</div>
                  <button class="btn sm" data-copy="${esc(link)}?g=${esc(g.slug)}">Copy</button></div>`;
              }).join('') : '<div class="empty">No groups. Add them in the editor.</div>'}
            </div>

            <div class="card">
              <h2>Food</h2>
              ${Object.keys(diets).length ? Object.entries(diets).map(([k, v]) => `<div class="brow" style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px"><span>${esc(k)}</span><b>${v}</b></div>`).join('') : '<div class="empty">Collects once guests reply.</div>'}
            </div>

            <div class="card">
              <h2>Song requests</h2>
              ${yes.filter((r) => r.song).length ? yes.filter((r) => r.song).map((r) => `<div style="font-size:12.5px;margin-bottom:6px">🎵 ${esc(r.song)} <small style="color:var(--muted)">— ${esc(r.name)}</small></div>`).join('') : '<div class="empty">No requests yet.</div>'}
            </div>
          </div>
        </div>
      </div>`;

    const copyBtn = $('#copyBtn'); if (copyBtn) copyBtn.addEventListener('click', () => copy(link, 'Link copied'));
    const csvTop = $('#csvTop'); if (csvTop) csvTop.addEventListener('click', () => $('#csvBtn').click());
    $$('[data-copy]').forEach((b) => b.addEventListener('click', () => copy(b.dataset.copy, 'Link copied')));
    $('#csvBtn').addEventListener('click', () => {
      const url = '/api/me/export.csv';
      fetch(url, { headers: { authorization: 'Bearer ' + localStorage.getItem(TOK_KEY) } })
        .then((r) => r.blob()).then((b) => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(b); a.download = 'rsvps-' + me.slug + '.csv'; a.click();
        });
    });
    $('#printListBtn').addEventListener('click', () => window.print());
    $('#qrBtn').addEventListener('click', () => {
      const box = $('#qrBox'); box.classList.toggle('hide');
      $('#qrImg').src = 'https://quickchart.io/qr?size=360&margin=1&text=' + encodeURIComponent(link);
    });
    const qInput = $('#qInput');
    qInput.addEventListener('input', () => {
      dashState.q = qInput.value;
      const pos = qInput.selectionStart;
      dashboard().then(() => { const n = $('#qInput'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } });
    });
    $('#fFilter').addEventListener('change', (e) => { dashState.filter = e.target.value; dashboard(); });
    $$('[data-delrsvp]').forEach((b) => b.addEventListener('click', async () => {
      if (!confirm('Delete this reply?')) return;
      await api.deleteRsvp(b.dataset.delrsvp);
      toast('Reply deleted'); dashboard();
    }));
  }

  /* ================================================================
     SHARE SCREEN
     ================================================================ */
  async function share() {
    if (!hasOwner()) { location.hash = '#/'; return; }
    setNav({ edit: true, save: false });
    let me;
    try { me = await api.me(); } catch (e) { location.hash = '#/'; return; }
    ME = me; S = me.design;
    const link = linkFor(me.slug);
    const msg = `${S.couple.a} & ${S.couple.b} are getting married — open the invite: ${link}`;
    view.innerHTML = `
      <div class="dash" style="max-width:760px">
        <div class="dash-head"><div><h1>Share your invite</h1><p>One link. Unlimited guests. No charge, ever.</p></div>
          <div class="dash-actions"><a class="btn sm" href="#/studio">Back to editor</a><a class="btn sm" href="#/dashboard">Dashboard</a></div>
        </div>

        <div class="card">
          <h2>Main link</h2>
          <div class="linkrow"><div class="url">${esc(link)}</div><button class="btn sm primary" data-copy="${esc(link)}">Copy</button></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
            <a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">WhatsApp</a>
            <a class="btn sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(msg)}">Telegram</a>
            <a class="btn sm" target="_blank" rel="noopener" href="sms:?&body=${encodeURIComponent(msg)}">SMS</a>
            <a class="btn sm" target="_blank" rel="noopener" href="mailto:?subject=${encodeURIComponent('You are invited')}&body=${encodeURIComponent(msg)}">Email</a>
            <button class="btn sm" id="nativeShare">Share sheet…</button>
            <a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">Preview ↗</a>
          </div>
        </div>

        <div class="card">
          <h2>WhatsApp message <small>tap to copy</small></h2>
          <div class="linkbox" id="waMsg" style="cursor:pointer;background:#f7f2e6;border:1px dashed #d6c6a5;border-radius:11px;padding:12px;font-size:12.5px;line-height:1.6;font-family:var(--sans)">
            ${esc(`${S.couple.a} & ${S.couple.b} are getting married! 🎉`)}<br><br>
            ${esc("We'd love for you to be with us. Ek chhota sa link, poora invite aur RSVP —")}<br>
            <b>${esc(link)}</b><br><br>
            ${esc(S.when ? new Date(S.when).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '')}${S.city ? ' · ' + esc(S.city) : ''}
          </div>
        </div>

        <div class="card">
          <h2>Group links</h2>
          <p class="sub" style="margin:-4px 0 12px">Same invite, different tag. Handy for tracking who replies from which side.</p>
          ${(S.groups || []).length ? S.groups.map((g) => `
            <div class="linkrow"><div class="url">${esc(link)}?g=${esc(g.slug)}</div><button class="btn sm" data-copy="${esc(link)}?g=${esc(g.slug)}">Copy</button></div>`).join('') : '<div class="empty">No groups yet — add them in the editor under Extras.</div>'}
        </div>

        <div class="card">
          <h2>Backup / transfer</h2>
          <p class="sub" style="margin:-4px 0 12px">Naye server (jaise Render) par wahi invite bana lo — design file download karo, wahan import karo.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn sm" id="exportBtn2">Download design (.json)</button>
            <label class="btn sm">Import design<input type="file" accept=".json,application/json" data-import hidden></label>
          </div>
        </div>

        <div class="card">
          <h2>QR code</h2>
          <p class="sub" style="margin:-4px 0 12px">For the printed card, the mandap welcome board or shaadi stickers.</p>
          <img src="https://quickchart.io/qr?size=380&margin=1&text=${encodeURIComponent(link)}" alt="QR" style="width:190px;height:190px;border-radius:12px;border:1px solid #e6dccb">
          <p class="note" style="margin-top:12px">Needs internet to generate. Right-click → Save image.</p>
        </div>
      </div>`;
    $$('[data-copy]').forEach((b) => b.addEventListener('click', () => copy(b.dataset.copy, 'Copied')));
    const ex2 = $('#exportBtn2');
    if (ex2) ex2.addEventListener('click', exportDesign);
    const imp2 = document.querySelector('[data-import]');
    if (imp2) imp2.addEventListener('change', (e) => importDesignFile(e.target.files && e.target.files[0]));
    const wa = $('#waMsg');
    wa.addEventListener('click', () => copy(wa.innerText, 'Message copied — paste in WhatsApp'));
    $('#nativeShare').addEventListener('click', () => {
      if (navigator.share) navigator.share({ title: 'You are invited', text: msg, url: link }).catch(() => {});
      else copy(msg, 'Copied');
    });
  }

  /* ================================================================
     PRINT
     ================================================================ */
  async function printView() {
    if (!hasOwner()) { location.hash = '#/'; return; }
    setNav({});
    try { ME = await api.me(); } catch (e) { location.hash = '#/'; return; }
    S = ME.design;
    document.body.classList.add('guest-mode');
    view.innerHTML = `<div style="max-width:430px;margin:0 auto;background:#fff">${Invite.html(S, { skipCover: true })}</div>`;
    setTimeout(() => window.print(), 500);
  }

  /* ================================================================
     PUBLIC GUEST PAGE  /i/<slug>
     ================================================================ */
  async function guest(slug, qs) {
    document.body.classList.add('guest-mode');
    const bar = document.querySelector('.topbar');
    if (bar) bar.style.display = 'none';
    setNav({});
    document.title = 'You are invited';
    view.innerHTML = `<div style="min-height:100dvh;display:grid;place-items:center;background:#0d0a07;color:#cbbfa9;font-size:13px">Opening your invitation…</div>`;
    let data;
    try {
      data = await api.publicDesign(slug);
    } catch (err) {
      const msg = err.status === 403
        ? 'This invitation has been paused by the couple.'
        : err.status === 404 ? 'This invitation link does not exist.' : 'Could not open the invitation.';
      view.innerHTML = `<div class="errwrap"><div><h1>Invite not available</h1><p>${esc(msg)}</p>
        <a class="btn" href="#/">See what Shaadi Studio is</a></div></div>`;
      document.querySelector('.topbar').style.display = '';
      return;
    }
    const design = data.design;
    const groupSlug = qs.get('g') || '';
    const group = (design.groups || []).find((g) => g.slug === groupSlug);
    document.title = `${design.couple.a} & ${design.couple.b} — invitation`;
    view.innerHTML = Invite.html(design, { groupName: group ? group.name : '' });
    Invite.mount(view, {
      group: groupSlug,
      lang: design.lang,
      coupleLabel: `${design.couple.a} & ${design.couple.b}`,
      onSubmit: (rec) => api.rsvp(slug, rec),
      onError: (m) => toast(m)
    });
    // a small "make your own" line, once the page has been read
    const promo = document.createElement('div');
    promo.innerHTML = `<div style="text-align:center;padding:16px;background:#0d0a07;color:#8a7a63;font-family:-apple-system,sans-serif;font-size:11px">
      Invitation made free with <a href="/" style="color:#e2c579;text-decoration:none">Shaadi Studio</a> · make yours in 5 minutes</div>`;
    view.appendChild(promo);
  }

  /* ================================================================
     BOOT
     ================================================================ */
  $('#mobPreview').addEventListener('click', () => document.body.classList.toggle('preview-open'));
  window.addEventListener('beforeunload', () => { if (S && hasOwner() && saving === false && saveTimer) { /* best-effort */ } });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (S && hasOwner()) { saveNow(); toast('Saved'); } }
  });
  loadConfig().then(boot);
})();
